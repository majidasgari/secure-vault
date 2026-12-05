#!/usr/bin/env python3
"""Drive the desktop shell end to end: unlock → page → bridge → native decisions.

Runs offscreen against a scratch vault (never the real one):

    QT_QPA_PLATFORM=offscreen ./.venv/bin/python tools/shell_probe.py

It exits non-zero when a check fails, so it works as a smoke test on a machine without a
display. What it proves, in order:

* the unlock screen unlocks into the shell (``ShellWindow``), not the widget window;
* the SPA boots from ``vault://app``, in RTL, with the token claimed over the QWebChannel bridge;
* a POST round-trips into the vault (``list_folder``, ``write_file``) and a GET is served by the
  scheme handler (``/api/index``);
* a note opened by the controller renders in the page (``#/note/<path>``);
* ``secret``/``secretfile`` are refused to the main page (``native_only``) and open in the
  shell's separate viewer page instead, which is hidden and cleared on lock;
* the page's lock button locks the process, hides the window and shows the unlock screen.
"""

from __future__ import annotations

import base64
import json
import os
import sys
import tempfile
from pathlib import Path

BASE = Path(tempfile.mkdtemp(prefix="sv-shell-probe-"))
RUNTIME = BASE / "runtime"
RUNTIME.mkdir(parents=True, exist_ok=True)
os.environ["XDG_RUNTIME_DIR"] = str(RUNTIME)
os.environ["XDG_CONFIG_HOME"] = str(BASE / "config")
os.environ["XDG_DATA_HOME"] = str(BASE / "data")

from PySide6.QtCore import QTimer  # noqa: E402
from PySide6.QtGui import QGuiApplication  # noqa: E402
from PySide6.QtWidgets import QApplication  # noqa: E402

from vault.core.session import VaultSession  # noqa: E402
from vault.shell import register_scheme  # noqa: E402
from vault.ui.app import VaultApplication  # noqa: E402

PASSWORD = "shell-probe-password"
results: dict[str, object] = {}


def check(name: str, value: object, expected: object = True) -> None:
    """Record one check and print its outcome."""
    ok = value == expected
    results[name] = ok
    print(("PASS " if ok else "FAIL ") + name + " = " + repr(value)[:120], flush=True)


def main() -> int:
    """Run the probe and return the process exit code."""
    register_scheme()
    app = QApplication(["shell-probe"])
    home = BASE / "vault"
    VaultSession.create(home, PASSWORD).close()

    controller = VaultApplication(
        app,
        home=home,
        language="fa",
        no_tray=True,
        self_test=True,
        ui_mode="shell",
        session_loader=lambda target: VaultSession(target),
    )
    controller.confirm_hook = lambda level, path: True
    controller.show_unlock()
    check("unlock_screen", type(controller.unlock_screen).__name__, "UnlockScreen")
    check("unlock", controller.unlock(PASSWORD))
    window = controller.window
    check("shell_window", type(window).__name__, "ShellWindow")
    #: The native menu bar is hidden: the page's header carries the menu now.
    check("native_menu_hidden", not window.menuBar().isVisible())
    session = controller.session
    session.write_file("notes/hello.md", b"# Hello\n\nalpha world\n")
    session.write_file("secrets/key.txt", b"token=alpha-secret")
    session.set_sensitivity("secrets/key.txt", "secretfile")
    #: A picture and a note that embeds it: the preview lists "used in" with a jump button.
    session.mkdir("assets")
    session.write_file(
        "assets/pin.png",
        base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGA"
            "hKmMIQAAAABJRU5ErkJggg=="
        ),
    )
    session.write_file("notes/uses-pic.md", b"![pin](vault:/assets/pin.png)\n")
    #: A nested folder for the tree reveal: open the deep note and the tree must show the path.
    session.mkdir("a")
    session.mkdir("a/b")
    session.write_file("a/b/deep.md", b"# deep note\n\nbody\n")
    #: Two tags so the tags tab has rows to show.
    session.set_tags("notes/hello.md", ["کار", "مهم"])
    session.set_tags("notes/uses-pic.md", ["کار"])
    session.set_folder_note("notes", "یادداشت پوشه برای آزمایش")
    session.write_file(
        "notes/outline.md",
        "# عنوان\n\nمقدمه.\n\n## بخش اول\n\nمتن.\n\n### زیربخش\n\nمتن.\n\n## بخش دوم\n\nمتن.\n".encode(),
    )
    #: Titles align by their own text: one English and one Persian name, and a folder of each.
    session.mkdir("notes/English Folder")
    session.mkdir("notes/پوشهٔ فارسی")
    session.write_file("notes/An English Title.md", b"# An English Title\n\nbody\n")
    session.write_file("notes/یادداشت فارسی.md", "# یادداشت فارسی\n\nمتن\n".encode())
    #: A note long enough to scroll: reopening it must not keep the previous note's position.
    session.write_file("notes/long.md", ("# Long\n\n" + "paragraph\n\n" * 90).encode())
    #: The same shape in English: the tree must indent from the *other* side in an RTL interface.
    session.write_file(
        "notes/outline-en.md",
        b"# Title\n\nIntro.\n\n## First section\n\nText.\n\n### Subsection\n\nText.\n\n## Second\n",
    )
    page = window.page

    def js(expr: str, then) -> None:
        page.runJavaScript(expr, then)

    def later(ms: int, fn) -> None:
        QTimer.singleShot(ms, fn)

    def call_js(expr: str, out: str, then, wait: int = 900) -> None:
        js(expr + ".then(function(v){ window.%s = JSON.stringify(v); })" % out, lambda _: None)
        later(wait, lambda: js("window.%s || null" % out, then))

    def spa() -> None:
        js(
            "JSON.stringify({shell:!!window.__VAULT_SHELL__,app:!document.getElementById('app-view').hidden,"
            "dir:document.documentElement.dir,tree:document.getElementById('folder-tree').textContent})",
            lambda raw: (
                check("page_shell", json.loads(raw)["shell"]),
                check("page_app_view", json.loads(raw)["app"]),
                check("page_rtl", json.loads(raw)["dir"], "rtl"),
                check("page_tree", "notes" in json.loads(raw)["tree"]),
                auto_folder(),
            ),
        )

    def post() -> None:
        call_js(
            "window.vaultShell.post('/api/call',{method:'vault.list_folder',params:{path:'/'}})",
            "__post",
            lambda raw: (
                check("bridge_post", '"status":200' in (raw or "")),
                get(),
            ),
        )

    def get() -> None:
        js(
            "fetch('/api/index').then(function(r){return r.text();})"
            ".then(function(t){ window.__get = t; }).catch(function(e){ window.__get = 'ERR ' + e; })",
            lambda _: None,
        )
        later(900, lambda: js("window.__get || null", lambda raw: (
            check("scheme_get", "hello.md" in (raw or "")),
            write(),
        )))

    def write() -> None:
        call_js(
            "window.vaultShell.post('/api/call',{method:'vault.write_file',"
            "params:{path:'/notes/from-page.md',content:'# from the page\\n\\nwritten through the bridge'}})",
            "__write",
            lambda raw: (
                check("bridge_write", '"status":200' in (raw or "")),
                check("bridge_write_landed", session.read_file("notes/from-page.md"),
                      b"# from the page\n\nwritten through the bridge"),
                open_note(),
            ),
        )

    def wait_for(expr: str, then, tries: int = 40) -> None:
        """Poll a JS expression (no fixed sleep as synchronisation) and continue when truthy."""

        def tick(remaining: int) -> None:
            def got(value) -> None:
                if value:
                    then()
                elif remaining > 0:
                    later(150, lambda: tick(remaining - 1))
                else:
                    check("wait_for:" + expr[:40], False)

            js(expr, got)

        tick(tries)

    def open_note() -> None:
        # The preview sidebar belongs to list views: stand on the folder, wait for the rows, then
        # walk them with a real key event and check that the preview follows the selection.
        js("location.hash = '#/folder/notes'", lambda _: None)
        wait_for(
            "window.vaultShellApp.viewName()==='folder' &&"
            " document.querySelectorAll('#notes-list li').length>1",
            preview,
        )

    def preview() -> None:
        # A DOM key event (QTest.keyClick does not reach the page in an offscreen window, so the
        # keyboard itself is a hand-check on a real screen; the handler under it is this one).
        # The list takes focus the way a Tab/click does, so the focus ring (or its absence) is real.
        js("document.getElementById('notes-list').focus()", lambda _: None)
        js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown'}))", lambda _: None)
        wait_for(
            "document.querySelectorAll('#notes-list li.selected').length===1 &&"
            " (document.getElementById('preview-body')||{}).textContent.length>0",
            first_row,
        )

    def auto_folder() -> None:
        #: A fresh start opens the first folder instead of an empty root.
        wait_for(
            "window.localStorage && window.location.hash.indexOf('#/folder/')===0 &&"
            " window.location.hash !== '#/folder/'",
            lambda: js(
                "JSON.stringify({hash:decodeURIComponent(location.hash),"
                "crumbs:(document.getElementById('folder-crumbs')||{}).textContent||''})",
                lambda raw: (
                    check("auto_opens_first_folder",
                          json.loads(raw)["hash"] not in ("#/folder/", "#/folder")),
                    check("auto_folder_breadcrumb", bool(json.loads(raw)["crumbs"])),
                    post(),
                ),
            ),
        )

    def first_row() -> None:
        js(
            "JSON.stringify({name:(document.getElementById('preview-name')||{}).textContent,"
            "body:(document.getElementById('preview-body')||{}).textContent.slice(0,200),"
            "shown:getComputedStyle(document.getElementById('panel-right')).display!=='none',"
            "date:(document.querySelector('#notes-list .col-date')||{}).textContent,"
            "outline:getComputedStyle(document.getElementById('notes-list')).outlineStyle,"
            "shadow:getComputedStyle(document.getElementById('notes-list')).boxShadow})",
            lambda raw: (
                #: The heading is the document's own `# title`; the file name is the fallback.
                check("preview_follows_selection", json.loads(raw)["name"] in
                      ("from the page", "Hello", "from-page.md", "hello.md",
                       "An English Title")),
                check("preview_body_rendered", bool(json.loads(raw)["body"].strip())),
                check("preview_shown", json.loads(raw)["shown"]),
                check("calendar_jalali", str(json.loads(raw)["date"]).startswith("14")),
                check("list_has_no_ring", json.loads(raw)["outline"], "none"),
                check("list_has_no_shadow", json.loads(raw)["shadow"], "none"),
                note_pane(json.loads(raw)["name"]),
            ),
        )

    def back_button(first_name: str) -> None:
        #: The header's back arrow is the browser's own history.
        js("location.hash = '#/note/notes/hello.md'", lambda _: wait_for(
            "window.vaultShellApp.viewName()==='note'",
            lambda: js("document.getElementById('btn-back').click()", lambda _: wait_for(
                "window.vaultShellApp.viewName()==='folder'",
                lambda: (check("back_button_returns", True), menus(first_name)),
            )),
        ))

    def menus(first_name: str) -> None:
        #: The tree's one "new" button opens its four entries above itself...
        js("document.getElementById('btn-new-menu').click()", lambda _: None)
        later(300, lambda: js(
            "JSON.stringify({open:!document.getElementById('new-menu').hidden,"
            "items:document.querySelectorAll('#new-menu button').length})",
            lambda raw: (
                check("new_menu_opens", json.loads(raw)["open"]),
                check("new_menu_items", json.loads(raw)["items"], 4),
                js("document.getElementById('btn-app-menu').click()", lambda _: None),
                later(300, lambda: app_menu(first_name)),
            ),
        ))

    def app_menu(first_name: str) -> None:
        js(
            "JSON.stringify({open:!document.getElementById('app-menu').hidden,"
            "items:document.querySelectorAll('#app-menu [data-menu-action]').length})",
            lambda raw: (
                check("app_menu_opens", json.loads(raw)["open"]),
                check("app_menu_items", json.loads(raw)["items"] >= 10),
                js("document.getElementById('tab-search').click()", lambda _: None),
                later(300, lambda: js(
                    "JSON.stringify({pane:!document.getElementById('pane-search').hidden,"
                    "form:!!document.querySelector('#pane-search #global-search-form')})",
                    lambda raw2: (
                        check("search_is_a_tab", json.loads(raw2)["pane"]),
                        check("search_form_in_tab", json.loads(raw2)["form"]),
                        js("document.getElementById('tab-folders').click()", lambda _: None),
                        later(250, lambda: second_row(first_name)),
                    ),
                )),
            ),
        )

    def note_pane(first_name: str) -> None:
        #: The folder note moved into the sidebar's lower half.
        js(
            "JSON.stringify({pane:!document.getElementById('panel-note').hidden,"
            "folder:!document.getElementById('folder-note-input').hidden,"
            "file:!document.getElementById('file-note-input').hidden,"
            "visual:!!document.querySelector('#note-visual .ProseMirror'),"
            "label:document.getElementById('note-pane-label').textContent})",
            lambda raw: (
                check("note_pane_visible", json.loads(raw)["pane"]),
                #: The note is shown by the visual editor once it mounts; the textarea is the
                #: fallback before that.
                check("folder_note_in_sidebar",
                      json.loads(raw)["folder"] or json.loads(raw)["visual"]),
                check("file_note_hidden_here", not json.loads(raw)["file"]),
                check("note_pane_label", json.loads(raw)["label"] == "یادداشت پوشه"),
                sticky_breadcrumb(first_name),
            ),
        )

    def note_editor(first_name: str) -> None:
        #: The folder note is rendered by the same visual editor as the notes (Milkdown/Crepe).
        wait_for(
            "!!document.querySelector('#note-visual .ProseMirror') &&"
            " document.getElementById('note-visual').textContent.indexOf('یادداشت پوشه')>=0",
            lambda: (
                check("note_uses_visual_editor", True),
                second_row(first_name),
            ),
            tries=60,
        )

    def second_row(first_name: str) -> None:
        js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown'}))", lambda _: None)
        wait_for(
            "(document.getElementById('preview-name')||{}).textContent!==%s" % json.dumps(first_name),
            lambda: js(
                "(document.getElementById('preview-name')||{}).textContent",
                lambda name: (check("preview_moves", name != first_name), click_previews()),
            ),
        )

    def click_previews() -> None:
        # With the preview open, one click only selects — the file must not open under the user.
        js(
            "document.querySelector('#notes-list li.selected')"
            ".dispatchEvent(new MouseEvent('click',{bubbles:true}))",
            lambda _: None,
        )
        later(700, lambda: js(
            "JSON.stringify({view:window.vaultShellApp.viewName(),hash:location.hash})",
            lambda raw: (
                check("click_keeps_the_list", json.loads(raw)["view"], "folder"),
                check("click_does_not_open", "/note/" not in json.loads(raw)["hash"]),
                drag_select(),
            ),
        ))

    def drag_select() -> None:
        #: Dragging across rows takes the range for the batch delete (and never opens a note).
        js(
            "(function(){var rows=document.querySelectorAll('#notes-list li');"
            "rows[0].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}));"
            "rows[2].dispatchEvent(new PointerEvent('pointermove',{bubbles:true,button:0}));"
            "document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0}));})()",
            lambda _: None,
        )
        later(400, lambda: js(
            "JSON.stringify({selected:document.querySelectorAll('#notes-list li.multi-selected').length,"
            "bar:!document.getElementById('multi-bar').hidden,"
            "view:window.vaultShellApp.viewName()})",
            lambda raw: (
                check("drag_selects_range", json.loads(raw)["selected"], 3),
                check("drag_shows_bar", json.loads(raw)["bar"]),
                check("drag_does_not_open", json.loads(raw)["view"], "folder"),
                js("document.getElementById('btn-multi-clear').click()", lambda _: None),
                later(250, double_click),
            ),
        ))

    def double_click() -> None:
        js(
            "document.querySelector('#notes-list li')"
            ".dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))",
            lambda _: None,
        )
        wait_for(
            "window.vaultShellApp.viewName()==='note'",
            lambda: (check("double_click_opens", True), back_to_list()),
        )

    def back_to_list() -> None:
        js("location.hash = '#/folder/notes'", lambda _: None)
        wait_for(
            "window.vaultShellApp.viewName()==='folder' &&"
            " document.querySelectorAll('#notes-list li').length>1",
            lambda: js(
                "document.dispatchEvent(new KeyboardEvent('keydown',{key:'End'}))",
                lambda _: None,
            ),
        )
        wait_for(
            "document.querySelectorAll('#notes-list li.selected').length===1 &&"
            " (function(){var r=document.querySelectorAll('#notes-list li');"
            "return r[r.length-1].classList.contains('selected');})()",
            lambda: js(
                "(document.getElementById('preview-name')||{}).textContent",
                lambda name: (check("keyboard_end_jumps", bool(name)), toggle_preview()),
            ),
        )

    def toggle_preview() -> None:
        js("document.getElementById('btn-preview').click()", lambda _: None)
        wait_for(
            "document.querySelector('.layout').classList.contains('preview-collapsed')",
            lambda: js(
                "getComputedStyle(document.getElementById('panel-right')).display!=='none'",
                lambda shown: (
                    check("preview_hidden", not shown),
                    calendar(),
                ),
            ),
        )

    def calendar() -> None:
        #: The switch lives in the app's settings dialog; the page exposes the same call.
        js("window.vaultShellApp.setCalendar('gregorian')", lambda _: None)
        wait_for(
            "/^\\d{4}-/.test((document.querySelector('#notes-list .col-date')||{}).textContent||'')",
            lambda: (
                check("calendar_gregorian", True),
                replay(),
            ),
        )

    def multi_select() -> None:
        #: Ctrl+click marks rows and the bar above the list offers the batch delete.
        js("location.hash = '#/folder/notes'", lambda _: None)
        wait_for(
            "window.vaultShellApp.viewName()==='folder' &&"
            " document.querySelectorAll('#notes-list li').length>1",
            lambda: js(
                "(function(){var rows=document.querySelectorAll('#notes-list li');"
                "rows[0].dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:true}));"
                "rows[1].dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:true}));})()",
                lambda _: None,
            ),
        )
        wait_for(
            "!document.getElementById('multi-bar').hidden",
            lambda: js(
                "JSON.stringify({buttons:document.querySelectorAll('#notes-list li.multi-selected').length,"
                "label:document.getElementById('multi-label').textContent})",
                lambda raw: (
                    check("multi_selects", json.loads(raw)["buttons"] == 2),
                    check("multi_bar_label", "2" in json.loads(raw)["label"]),
                    resizer(),
                ),
            ),
        )

    def resizer() -> None:
        js("window.vaultShellApp.setPreviewPrefs(true, 420, 220)", lambda _: None)
        later(500, lambda: js(
            "Math.round(document.getElementById('panel-right').getBoundingClientRect().width)",
            lambda width: (
                check("preview_resized", 400 <= int(width or 0) <= 440),
                drag_width(),
            ),
        ))

    def drag_width() -> None:
        #: In RTL the preview is on the left: dragging the divider right must widen it.
        js(
            "(function(){var h=document.getElementById('preview-resizer');"
            "window.__w0=document.getElementById('panel-right').getBoundingClientRect().width;"
            "h.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:500,clientY:300,pointerId:1}));"
            "h.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:560,clientY:300,pointerId:1}));"
            "h.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:560,clientY:300,pointerId:1}));"
            "window.__w1=document.getElementById('panel-right').getBoundingClientRect().width;})()",
            lambda _: None,
        )
        later(400, lambda: js(
            "JSON.stringify({w0:Math.round(window.__w0),w1:Math.round(window.__w1),"
            "note:Math.round(document.getElementById('panel-note').getBoundingClientRect().height)})",
            lambda raw: (
                check("drag_right_widens_in_rtl", json.loads(raw)["w1"] > json.loads(raw)["w0"]),
                check("note_height_applied", 200 <= json.loads(raw)["note"] <= 240),
                js("document.getElementById('btn-multi-clear').click()", lambda _: None),
                later(300, lambda: js(
                    "document.getElementById('multi-bar').hidden",
                    lambda hidden: (check("multi_cleared", bool(hidden)), tree_reveal()),
                )),
            ),
        ))

    def replay() -> None:
        js("document.getElementById('btn-preview').click()", lambda _: None)
        wait_for(
            "getComputedStyle(document.getElementById('panel-right')).display!=='none'",
            lambda: (check("preview_reopened", True), multi_select()),
        )

    def tree_reveal() -> None:
        #: Opening a deep note expands its ancestors, marks the folder and shows the file row.
        window.open_page("/a/b/deep.md")
        wait_for(
            "!!document.querySelector('#folder-tree .tree-file.current')",
            lambda: js(
                "JSON.stringify({file:document.querySelector('#folder-tree .tree-file.current').textContent.trim(),"
                "selected:(document.querySelector('#folder-tree .tree-row.selected')||{}).textContent||'',"
                "expanded:document.querySelectorAll('#folder-tree .tree-children:not([hidden])').length})",
                lambda raw: (
                    check("tree_shows_open_note", "deep" in json.loads(raw)["file"]),
                    check("tree_marks_its_folder", "b" in json.loads(raw)["selected"]),
                    check("tree_expanded_ancestors", json.loads(raw)["expanded"] >= 1),
                    tags_tab(),
                ),
            ),
        )

    def tags_tab() -> None:
        #: The sidebar switches between the folder tree and *all* the tags (no dialog).
        js("document.getElementById('tab-tags').click()", lambda _: None)
        wait_for(
            "!document.getElementById('pane-tags').hidden",
            lambda: js(
                "JSON.stringify({tree:document.getElementById('pane-folders').hidden,"
                "rows:document.querySelectorAll('#tag-list .tag-row').length,"
                "first:(document.querySelector('#tag-list .tag-row')||{}).textContent||'',"
                "counts:Array.prototype.map.call(document.querySelectorAll('#tag-list .tag-count'),function(e){return e.textContent;})})",
                lambda raw: (
                    check("tags_tab_hides_tree", json.loads(raw)["tree"]),
                    check("tags_tab_rows", json.loads(raw)["rows"], 2),
                    check("tags_tab_counts", json.loads(raw)["counts"], ["2", "1"]),
                    tags_filter(),
                ),
            ),
        )

    def tags_filter() -> None:
        js(
            "var f=document.getElementById('tag-search');f.value='m';f.dispatchEvent(new Event('input'))",
            lambda _: None,
        )
        later(300, lambda: js(
            "document.querySelectorAll('#tag-list .tag-row').length",
            lambda rows: (
                check("tags_filter_works", int(rows or 0) <= 1),
                js("document.getElementById('tab-folders').click()", lambda _: None),
                later(200, lambda: references()),
            ),
        ))

    def references() -> None:
        # An image's preview lists the notes that use it, each one a jump button.
        js("location.hash = '#/folder/assets'", lambda _: None)
        wait_for(
            "document.getElementById('folder-crumbs').textContent.indexOf('assets')>=0 &&"
            " document.querySelectorAll('#notes-list li').length>0",
            lambda: js(
                "document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown'}))",
                lambda _: None,
            ),
        )
        wait_for(
            "!document.getElementById('preview-refs').hidden &&"
            " document.getElementById('preview-refs').textContent.indexOf('uses-pic.md')>=0",
            lambda: js(
                "JSON.stringify({refs:document.getElementById('preview-refs').textContent,"
                "buttons:document.querySelectorAll('#preview-refs .preview-ref').length})",
                lambda raw: (
                    check("references_listed", "uses-pic.md" in json.loads(raw)["refs"]),
                    check("references_have_button", json.loads(raw)["buttons"] == 1),
                    jump(),
                ),
            ),
        )

    def jump() -> None:
        js("document.querySelector('#preview-refs .preview-ref').click()", lambda _: None)
        wait_for(
            "(document.getElementById('note-title')||{}).textContent==='uses-pic.md'",
            lambda: (check("reference_jumps_to_note", True), image_actions()),
        )

    def image_actions() -> None:
        #: A picture in a note opens its actions: save to disk, or copy it to the clipboard.
        wait_for(
            "!!document.querySelector('#note-body img[data-image-path]')",
            lambda: js(
                "document.querySelector('#note-body img[data-image-path]').click()",
                lambda _: later(500, lambda: image_modal()),
            ),
        )

    def image_modal() -> None:
        js(
            "JSON.stringify({picture:!!document.querySelector('.image-modal'),"
            "buttons:document.querySelectorAll('#modal-root .actions button').length,"
            "label:document.querySelector('#modal-root .actions').textContent})",
            lambda raw: (
                check("image_modal_opens", json.loads(raw)["picture"]),
                check("image_actions_present", json.loads(raw)["buttons"] >= 3),
                check("image_save_action", "ذخیره" in json.loads(raw)["label"]),
                check("image_copy_action", "کپی" in json.loads(raw)["label"]),
                js("document.querySelector('#modal-root .actions .primary').click()", lambda _: None),
                later(900, lambda: image_copied()),
            ),
        )

    def image_copied() -> None:
        #: The page's clipboard API or the shell's native fallback: the system clipboard has it.
        image = QGuiApplication.clipboard().image()
        check("image_copy_to_clipboard", not image.isNull())
        js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))", lambda _: None)
        later(300, lambda: open_note_page())

    def open_note_page() -> None:
        #: A note's emoji shows in the note page as well.
        js("window.vaultShell.post('/api/call',{method:'vault.set_emoji',"
           "params:{path:'/notes/hello.md',emoji:'📝'}})", lambda _: None)
        later(600, open_hello)

    def open_hello() -> None:
        #: A list scrolled far down must not leave the note opened mid-page.
        js("document.getElementById('view-folder').scrollTop = 400", lambda _: None)
        window.open_page("/notes/hello.md")
        later(1600, lambda: js(
            "JSON.stringify({title:(document.getElementById('note-title')||{}).textContent,"
            "body:(document.getElementById('note-body')||{}).textContent.slice(0,120),"
            "wrap:getComputedStyle(document.getElementById('note-crumbs')).flexWrap,"
            "root:(document.querySelector('#note-crumbs .crumb')||{}).textContent,"
            "menu:(document.getElementById('btn-note-menu')||{}).getBoundingClientRect().width})",
            lambda raw: (
                check("page_renders_note", "alpha world" in (raw or "")),
                check("page_note_title", "Hello" in json.loads(raw)["title"]),
                check("note_shows_its_emoji", "📝" in json.loads(raw)["title"]),
                #: The note path wraps instead of hiding its start, and the actions menu stays
                #: in the head beside it (the sideways scroller used to push it out of view).
                check("note_breadcrumb_wraps", json.loads(raw)["wrap"], "wrap"),
                check("note_breadcrumb_has_root", json.loads(raw)["root"], "ریشه"),
                check("note_menu_visible", json.loads(raw)["menu"] > 0),
                file_note(),
            ),
        ))

    def note_menu() -> None:
        #: The note's actions live behind one button now.
        js("document.getElementById('btn-note-menu').click()", lambda _: None)
        later(400, lambda: js(
            "JSON.stringify({open:!document.getElementById('note-menu').hidden,"
            "items:document.querySelectorAll('#note-menu button').length})",
            lambda raw: (
                check("note_menu_opens", json.loads(raw)["open"]),
                check("note_menu_has_actions", json.loads(raw)["items"] >= 6),
                js("document.getElementById('btn-note-menu').click()", lambda _: None),
                later(200, edit_save_modes),
            ),
        ))

    def edit_save_modes() -> None:
        #: The editor has two exits: «ذخیره» stays for more writing, «ذخیره و بازگشت» writes and
        #: lands on the note. Both write exactly once.
        js("document.getElementById('btn-note-edit-top').click()", lambda _: None)
        wait_for(
            "window.vaultShellApp.viewName()==='note' &&"
            " document.getElementById('view-note').classList.contains('editing') &&"
            " !document.getElementById('view-edit').hidden",
            lambda: js(
                "var e=document.getElementById('editor');"
                "e.value=e.value+'\\n\\nخط تازهٔ آزمایشی';e.dispatchEvent(new Event('input'));'ok'",
                lambda _: later(350, lambda: js("document.getElementById('btn-save').click()",
                                                lambda _: later(1100, after_plain_save))),
            ),
        )

    def after_plain_save() -> None:
        js(
            "JSON.stringify({view:window.vaultShellApp.viewName(),"
            "editing:document.getElementById('view-note').classList.contains('editing'),"
            "dirty:document.getElementById('dirty-indicator').hidden,"
            "text:document.getElementById('editor').value.indexOf('خط تازهٔ آزمایشی')>=0})",
            lambda raw: (
                check("editor_save_stays", json.loads(raw)["editing"]),
                check("editor_is_in_place", json.loads(raw)["view"], "note"),
                check("editor_save_clears_dirty", json.loads(raw)["dirty"]),
                check("editor_keeps_the_text", json.loads(raw)["text"]),
                js("var e=document.getElementById('editor');"
                   "e.value=e.value+' و بازگشت';e.dispatchEvent(new Event('input'))", lambda _: None),
                later(300, lambda: js("document.getElementById('btn-save-back').click()",
                                      lambda _: later(1100, after_save_back))),
            ),
        )

    def after_save_back() -> None:
        #: «ذخیره و بازگشت» lands on the folder the file lives in, not on the note itself.
        js(
            "JSON.stringify({view:window.vaultShellApp.viewName(),"
            "editing:document.getElementById('view-note').classList.contains('editing'),"
            "editor:!document.getElementById('view-edit').hidden,"
            "folder:!document.getElementById('view-folder').hidden,"
            "files:document.getElementById('notes-list').textContent.indexOf('hello')>=0})",
            lambda raw: (
                check("editor_save_back_returns", json.loads(raw)["view"], "folder"),
                check("editor_leave_closes", not json.loads(raw)["editing"]),
                check("editor_pane_closed", not json.loads(raw)["editor"]),
                check("editor_save_back_shows_the_folder", json.loads(raw)["folder"]),
                check("editor_save_back_lists_its_files", json.loads(raw)["files"]),
                window.open_page("/notes/long.md"),
                later(1200, reopened_after_save),
            ),
        )

    def reopened_after_save() -> None:
        #: The write landed: reopening the note (the editor was editing long.md) shows the text.
        saved = session.read_file("notes/long.md").decode("utf-8")
        js("JSON.stringify({view:window.vaultShellApp.viewName(),"
           "body:document.getElementById('note-body').innerText})",
           lambda raw: (
               check("editor_save_back_wrote_file", "و بازگشت" in saved),
               check("editor_save_back_reopened", json.loads(raw)["view"], "note"),
               check("editor_save_back_wrote", "و بازگشت" in json.loads(raw)["body"]),
               visual_default(),
           ))

    def visual_default() -> None:
        #: Choosing the visual editor once makes it the default for the next edit (the shell keeps
        #: the choice in ui.json; the page profile keeps no storage).
        js("document.getElementById('btn-note-edit-top').click()", lambda _: None)
        wait_for(
            "document.getElementById('view-note').classList.contains('editing')",
            lambda: js("document.getElementById('btn-visual').click()", lambda _: None),
        )
        wait_for(
            "!!document.querySelector('#visual-editor .ProseMirror') &&"
            " !document.getElementById('visual-editor').hidden",
            lambda: (
                check("visual_editor_opens", True),
                #: Opening another note while the editor is up must show *that* note: the old
                #: editor pane is torn down instead of covering the new file with stale text.
                window.open_page("/notes/outline.md"),
                later(1400, visual_switches_note),
            ),
            tries=80,
        )

    def visual_switches_note() -> None:
        js(
            "JSON.stringify({view:window.vaultShellApp.viewName(),"
            "editing:document.getElementById('view-note').classList.contains('editing'),"
            "editor:!document.getElementById('view-edit').hidden,"
            "visual:!!document.querySelector('#visual-editor .ProseMirror'),"
            "title:document.getElementById('note-title').textContent,"
            "toc:document.querySelectorAll('#toc-list .toc-item').length})",
            lambda raw: (
                check("opening_a_file_leaves_the_editor", not json.loads(raw)["editor"]),
                check("opening_a_file_closes_the_visual_dom", not json.loads(raw)["visual"]),
                check("opening_a_file_shows_its_own_title", "عنوان" in json.loads(raw)["title"]),
                #: The contents tree follows the file that is actually open (a stale editor left
                #: it empty, because it belonged to another document).
                check("opening_a_file_fills_the_toc", json.loads(raw)["toc"] >= 3),
                js("document.getElementById('btn-note-edit-top').click()", lambda _: None),
                later(1400, visual_again),
            ),
        )

    def visual_again() -> None:
        js(
            "JSON.stringify({editing:document.getElementById('view-note').classList.contains('editing'),"
            "visual:!document.getElementById('visual-editor').hidden &&"
            " !!document.querySelector('#visual-editor .ProseMirror'),"
            "saved:!!(window.__VAULT_SHELL__ && true)})",
            lambda raw: (
                check("visual_editor_is_the_default", json.loads(raw)["visual"]),
                check("visual_default_saved", controller.config.data.get("visual"), True),
                js("document.getElementById('btn-cancel').click()", lambda _: None),
                later(400, sidebar_float),
            ),
        )

    def sidebar_float() -> None:
        js("document.getElementById('btn-pin-sidebar').click()", lambda _: None)
        later(500, lambda: js(
            "JSON.stringify({float:document.querySelector('.layout').classList.contains('sidebar-unpinned'),"
            "open:document.getElementById('panel-left').classList.contains('open')})",
            lambda raw: (
                check("sidebar_floats", json.loads(raw)["float"]),
                check("sidebar_floating_open", json.loads(raw)["open"]),
                #: A click on the page dismisses the floating sidebar.
                js("document.getElementById('panel-center').click()", lambda _: None),
                later(250, lambda: js(
                    "document.getElementById('panel-left').classList.contains('open')",
                    lambda still: (
                        check("floating_sidebar_closes", not still),
                        js("document.getElementById('btn-pin-sidebar').click()", lambda _: None),
                        later(300, pin_back),
                    ),
                )),
            ),
        ))

    def pin_back() -> None:
        js(
            "document.querySelector('.layout').classList.contains('sidebar-unpinned')",
            lambda floated: (check("sidebar_pinned_again", not floated), preview_pin()),
        )

    def preview_pin() -> None:
        #: The preview panel has the sidebar's pin as well, and it means the same in the note view
        #: (the contents tree) and in a folder (the file preview): unpinned it floats over the
        #: page, the header button shows it again, a click outside puts it away, pinning docks it.
        js("document.getElementById('btn-pin-preview').click()", lambda _: None)
        later(400, lambda: js(
            "JSON.stringify({float:document.querySelector('.layout').classList.contains('preview-unpinned'),"
            "pos:getComputedStyle(document.getElementById('panel-right')).position,"
            "shown:getComputedStyle(document.getElementById('panel-right')).display!=='none'})",
            lambda raw: (
                check("preview_floats_in_note_view", json.loads(raw)["float"]),
                check("floating_preview_is_over_the_page", json.loads(raw)["pos"] == "fixed"),
                check("floating_preview_shown", json.loads(raw)["shown"]),
                js("document.getElementById('note-body').click()", lambda _: None),
                later(350, lambda: js(
                    "document.querySelector('.layout').classList.contains('preview-collapsed')",
                    lambda closed: (
                        check("floating_preview_closes", bool(closed)),
                        js("document.getElementById('btn-preview').click()", lambda _: None),
                        later(350, lambda: js(
                            "getComputedStyle(document.getElementById('panel-right')).display!=='none'",
                            lambda shown: (
                                check("floating_preview_reopens", bool(shown)),
                                js("location.hash = '#/folder/notes'", lambda _: None),
                                later(900, lambda: preview_pin_in_folder()),
                            ),
                        )),
                    ),
                )),
            ),
        ))

    def preview_pin_in_folder() -> None:
        js(
            "JSON.stringify({view:window.vaultShellApp.viewName(),"
            "float:document.querySelector('.layout').classList.contains('preview-unpinned'),"
            "pos:getComputedStyle(document.getElementById('panel-right')).position})",
            lambda raw: (
                check("folder_keeps_the_pin", json.loads(raw)["float"]),
                check("folder_preview_floats", json.loads(raw)["pos"] == "fixed"),
                js("document.getElementById('folder-crumbs').click()", lambda _: None),
                later(350, lambda: js(
                    "document.querySelector('.layout').classList.contains('preview-collapsed')",
                    lambda closed: (
                        check("folder_click_outside_closes", bool(closed)),
                        js("document.getElementById('btn-pin-preview').click()", lambda _: None),
                        later(400, lambda: js(
                            "JSON.stringify({float:document.querySelector('.layout')"
                            ".classList.contains('preview-unpinned'),"
                            "pos:getComputedStyle(document.getElementById('panel-right')).position})",
                            lambda raw2: (
                                check("preview_pinned_again", not json.loads(raw2)["float"]),
                                check("preview_docked_again", json.loads(raw2)["pos"] != "fixed"),
                                font_setting(),
                            ),
                        )),
                    ),
                )),
            ),
        )


    def sticky_breadcrumb(first_name: str) -> None:
        #: The breadcrumb pins to the top of the view and covers what scrolls under it.
        js("document.getElementById('view-folder').scrollTop = 300", lambda _: None)
        later(300, lambda: js(
            "JSON.stringify({top:Math.round(document.querySelector('#view-folder > .breadcrumbs').getBoundingClientRect().top),"
            "view:Math.round(document.getElementById('view-folder').getBoundingClientRect().top),"
            "h:Math.round(document.querySelector('#view-folder > .breadcrumbs').getBoundingClientRect().height)})",
            lambda raw: (
                check("breadcrumb_sticks", json.loads(raw)["top"] == json.loads(raw)["view"]),
                check("breadcrumb_not_squashed", json.loads(raw)["h"] >= 30),
                js("document.getElementById('view-folder').scrollTop = 0", lambda _: None),
                later(200, lambda: title_alignment(first_name)),
            ),
        ))

    def title_alignment(first_name: str) -> None:
        #: In the same RTL list, an English title starts at the left of its column and a Persian
        #: one at the right — the interface's direction is not the title's.
        js(
            "(function(){var out={};document.querySelectorAll('#notes-list li, #notebook-list li')"
            ".forEach(function(li){var n=li.querySelector('.col-name, .notebook-name');if(!n){return;}"
            "var cs=getComputedStyle(n);var key=n.textContent.indexOf('یادداشت فارسی')>=0?'fa':"
            "(n.textContent.indexOf('An English Title')>=0?'en':null);if(!key){return;}"
            "out[key]={dir:n.getAttribute('dir'),align:cs.textAlign};});return JSON.stringify(out);})()",
            lambda raw: (
                check("title_english_left", json.loads(raw)["en"]["align"], "left"),
                check("title_english_ltr", json.loads(raw)["en"]["dir"], "ltr"),
                check("title_persian_right", json.loads(raw)["fa"]["align"], "right"),
                check("title_persian_rtl", json.loads(raw)["fa"]["dir"], "rtl"),
                back_button(first_name),
            ),
        )

    def file_note() -> None:
        js(
            "JSON.stringify({pane:!document.getElementById('panel-note').hidden,"
            "file:!document.getElementById('file-note-input').hidden,"
            "folder:!document.getElementById('folder-note-input').hidden,"
            "visual:!!document.querySelector('#note-visual .ProseMirror'),"
            "label:document.getElementById('note-pane-label').textContent})",
            lambda raw: (
                check("file_note_in_sidebar", json.loads(raw)["file"] or json.loads(raw)["visual"]),
                check("folder_note_hidden_here", not json.loads(raw)["folder"]),
                check("file_note_label", json.loads(raw)["label"] == "یادداشت فایل"),
                toc(),
            ),
        )

    TOC_SHAPE = (
        "(function(){var list=document.getElementById('toc-list');"
        "var top=list.querySelector(':scope > li > .toc-row .toc-link');"
        "var sub=list.querySelector(':scope > li > ul > li > .toc-row .toc-link');"
        "function r(el){if(!el){return null;}var b=el.getBoundingClientRect();"
        "return {l:Math.round(b.left),r:Math.round(b.right)};}"
        "var a=r(top),b=r(sub);"
        "return JSON.stringify({dir:getComputedStyle(list).direction,"
        "links:list.querySelectorAll('.toc-link').length,"
        "title:(document.getElementById('side-title')||{}).textContent,"
        "scroll:document.getElementById('panel-center').scrollTop,"
        "nested:list.querySelectorAll('ul ul').length,"
        "padStart:sub?getComputedStyle(sub.closest('ul')).paddingInlineStart:null,"
        "top:a,sub:b});})()"
    )

    def toc() -> None:
        #: The sidebar holds the contents tree, expanded by default, and a click folds a branch.
        window.open_page("/notes/outline.md")
        wait_for(
            "document.querySelectorAll('#toc-list .toc-link').length>=3",
            lambda: js(TOC_SHAPE, lambda raw: toc_persian(raw)),
        )

    def toc_persian(raw: str) -> None:
        shape = json.loads(raw)
        check("toc_has_the_headings", shape["links"] >= 3)
        check("toc_title", shape["title"] == "فهرست مطالب")
        check("toc_is_nested", shape["nested"] >= 1)
        check("note_opens_at_top", shape["scroll"] == 0)
        #: A Persian note in a Persian interface: the child sits to the *left* of its parent.
        check("toc_persian_rtl", shape["dir"] == "rtl")
        check("toc_persian_indents_inward", shape["sub"]["r"] < shape["top"]["r"])
        window.open_page("/notes/outline-en.md")
        wait_for(
            "document.getElementById('note-title').textContent.indexOf('Title')>=0 &&"
            " document.querySelectorAll('#toc-list .toc-link').length>=3",
            lambda: js(TOC_SHAPE, lambda raw: toc_english(raw)),
        )

    def toc_english(raw: str) -> None:
        #: An English note keeps the interface's RTL shell but its own tree is left-to-right:
        #: the direction comes from the document, and with it the side the children indent from.
        shape = json.loads(raw)
        check("toc_english_ltr", shape["dir"] == "ltr")
        check("toc_english_indents_inward", shape["sub"]["l"] > shape["top"]["l"])
        check("toc_english_keeps_its_text", shape["links"] >= 3)
        window.open_page("/notes/outline.md")
        wait_for(
            "document.getElementById('note-title').textContent.indexOf('عنوان')>=0 &&"
            " document.querySelectorAll('#toc-list .toc-link').length>=3",
            lambda: toc_collapse(),
        )

    def toc_collapse() -> None:
        js("document.querySelector('#toc-list .toc-caret').click()", lambda _: None)
        later(300, lambda: js(
            "document.querySelector('#toc-list li > ul').hidden",
            lambda hidden: (check("toc_collapses", bool(hidden)), excerpt_card()),
        ))

    def excerpt_card() -> None:
        #: A passage of the open note becomes its own learning card (not the whole note).
        js(
            "(function(){var b=document.getElementById('note-body');var p=b.querySelector('p');"
            "if(!p){return 'no-p';}var r=document.createRange();r.selectNodeContents(p);"
            "var s=window.getSelection();s.removeAllRanges();s.addRange(r);"
            "document.dispatchEvent(new Event('selectionchange'));return s.toString().trim();})()",
            lambda picked: later(400, lambda: js(
                "JSON.stringify({bubble:!!document.querySelector('.selection-action'),"
                "label:(document.querySelector('.selection-action')||{}).textContent||''})",
                lambda raw: (
                    check("excerpt_bubble_on_selection", json.loads(raw)["bubble"]),
                    check("excerpt_bubble_label", "یادگیری" in json.loads(raw)["label"]),
                    js("document.querySelector('.selection-action').click()", lambda _: None),
                    later(1000, excerpt_saved),
                ),
            )),
        )

    def excerpt_saved() -> None:
        js("location.hash = '#/learn'", lambda _: None)
        wait_for(
            "document.querySelectorAll('#learn-excerpts li').length > 0",
            lambda: js(
                "JSON.stringify({rows:document.querySelectorAll('#learn-excerpts li').length,"
                "text:document.getElementById('learn-excerpts').textContent,"
                "empty:document.getElementById('learn-excerpts-empty').hidden})",
                lambda raw: (
                    check("excerpt_card_listed", json.loads(raw)["rows"] >= 1),
                    check("excerpt_card_has_the_text", "مقدمه" in json.loads(raw)["text"]),
                    check("excerpt_card_has_the_source", "outline" in json.loads(raw)["text"]),
                    js("JSON.stringify({buttons:document.querySelectorAll('#learn-excerpts li button').length,"
                       "labels:document.getElementById('learn-excerpts').textContent})",
                       lambda more: (
                           check("excerpt_card_four_actions", json.loads(more)["buttons"] >= 4),
                           check("excerpt_card_has_seen", "خوندم" in json.loads(more)["labels"]),
                           check("excerpt_card_has_reset", "از اول" in json.loads(more)["labels"]),
                           check("excerpt_card_has_stop", "خروج از یادگیری" in json.loads(more)["labels"]),
                           #: Reading a card opens the note in a dialog (so it can be read in place).
                           js("document.querySelector('#learn-excerpts .excerpt-text').click()", lambda _: None),
                           later(1200, lambda: js(
                               "JSON.stringify({reader:!!document.querySelector('.learn-reader'),"
                               "text:(document.querySelector('.learn-reader')||{}).textContent||'',"
                               "buttons:document.querySelectorAll('#modal-root .actions button').length})",
                               lambda reader: (
                                   check("learn_reader_opens", json.loads(reader)["reader"]),
                                   check("learn_reader_has_the_note", "مقدمه" in json.loads(reader)["text"]),
                                   check("learn_reader_has_seen", json.loads(reader)["buttons"] >= 2),
                                   js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))",
                                      lambda _: None),
                                   later(300, lambda: review_card()),
                               ),
                           )),
                       )),
                ),
            ),
        )

    def review_card() -> None:
        #: «خوندم» advances this card only; «از اول» puts it back at the first interval.
        js("document.querySelector('#learn-excerpts .excerpt-seen').click()", lambda _: None)
        later(1000, lambda: js(
            "document.getElementById('learn-excerpts').textContent",
            lambda text: (
                check("excerpt_card_reviewed", "2 روز" in str(text)),
                js("document.querySelector('#learn-excerpts .excerpt-reset').click()", lambda _: None),
                later(1000, lambda: js(
                    "document.getElementById('learn-excerpts').textContent",
                    lambda reset: (
                        check("excerpt_card_reset", "1 روز" in str(reset)),
                        js("document.querySelector('#learn-excerpts .excerpt-stop').click()", lambda _: None),
                        later(1000, lambda: js(
                            "JSON.stringify({rows:document.querySelectorAll('#learn-excerpts li').length,"
                            "empty:!document.getElementById('learn-excerpts-empty').hidden})",
                            lambda after: (
                                check("excerpt_card_removed", json.loads(after)["rows"] == 0),
                                check("excerpt_list_empty_hint", json.loads(after)["empty"]),
                                window.open_page("/notes/outline.md"),
                                later(1400, note_sidebar_toggle),
                            ),
                        )),
                    ),
                )),
            ),
        ))

    def note_sidebar_toggle() -> None:
        #: The header toggle hides the sidebar in the note view too (it is not forced open).
        js("document.getElementById('btn-preview').click()", lambda _: None)
        later(300, lambda: js(
            "JSON.stringify({collapsed:document.querySelector('.layout').classList.contains('preview-collapsed'),"
            "shown:getComputedStyle(document.getElementById('panel-right')).display!=='none'})",
            lambda raw: (
                check("note_sidebar_hides", json.loads(raw)["collapsed"]),
                check("note_sidebar_hidden", not json.loads(raw)["shown"]),
                js("document.getElementById('btn-preview').click()", lambda _: None),
                later(300, lambda: js(
                    "getComputedStyle(document.getElementById('panel-right')).display!=='none'",
                    lambda shown: (check("note_sidebar_back", shown), note_opens_at_top_from_list()),
                )),
            ),
        ))

    def note_opens_at_top_from_list() -> None:
        #: Read a long note scrolled far down, go back to the folder, open it again from the list
        #: (the double click the user does): the note pane must be at its first line.
        window.open_page("/notes/long.md")
        wait_for(
            "document.getElementById('view-note').scrollHeight > 1200",
            lambda: js("document.getElementById('view-note').scrollTop = 600", lambda _: later(
                200,
                lambda: js("location.hash = '#/folder/notes'", lambda _: wait_for(
                    "document.querySelectorAll('#notes-list li').length > 0",
                    lambda: js(
                        "(function(){var rows=document.querySelectorAll('#notes-list li');"
                        "for (var i=0;i<rows.length;i++){var e=rows[i].__entry;"
                        "if (e && e.path.indexOf('long.md')>=0){rows[i].dispatchEvent("
                        "new MouseEvent('dblclick',{bubbles:true}));return 'clicked';}}"
                        "return 'missing';})()",
                        lambda hit: later(1200, lambda: js(
                            "JSON.stringify({hit:" + json.dumps(str(hit)) + ","
                            "title:(document.getElementById('note-title')||{}).textContent,"
                            "top:document.getElementById('view-note').scrollTop})",
                            lambda raw: (
                                check("note_reopened_from_list", "Long" in json.loads(raw)["title"]),
                                check("note_reopens_at_top", json.loads(raw)["top"] == 0),
                                note_menu(),
                            ),
                        )),
                    ),
                )),
            )),
        )

    def spotlight() -> None:
        #: Ctrl+K opens the quick search; typing finds a note; Escape closes it.
        js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true}))", lambda _: None)
        later(400, lambda: js(
            "!document.getElementById('spotlight').hidden",
            lambda opened: (
                check("spotlight_opens", opened),
                js("var i=document.getElementById('spotlight-input');i.value='hello';"
                   "i.dispatchEvent(new Event('input'))", lambda _: None),
                later(900, lambda: js(
                    "document.querySelectorAll('#spotlight-results li .spotlight-name').length",
                    lambda count: (
                        check("spotlight_finds", int(count or 0) >= 1),
                        js("document.getElementById('spotlight-input')"
                           ".dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))",
                           lambda _: None),
                        later(200, lambda: js(
                            "document.getElementById('spotlight').hidden",
                            lambda closed: (check("spotlight_closes", bool(closed)), recents_startup()),
                        )),
                    ),
                )),
            ),
        ))

    def recents_startup() -> None:
        #: The recents list is remembered by the shell; a fresh start shows it. hello.md is opened
        #: last so it is the newest entry, whatever else this run touched.
        window.open_page("/notes/hello.md")
        #: A page global does not survive a reload, so it marks the moment the fresh page is up:
        #: without it the recents check can pass on the *old* page, before the reload lands.
        later(900, lambda: js(
            "window.__pre_reload = true; location.hash = '#';",
            lambda _: later(200, lambda: window.view.reload()),
        ))
        wait_for(
            "!window.__pre_reload && !document.getElementById('app-view').hidden &&"
            " !document.getElementById('view-recents').hidden",
            lambda: js(
                "JSON.stringify({rows:document.querySelectorAll('#recents-list li').length,"
                "text:document.getElementById('recents-list').textContent.slice(0,120)})",
                lambda raw: (
                    check("startup_shows_recents", json.loads(raw)["rows"] >= 1),
                    check("recents_lists_the_note", "hello" in json.loads(raw)["text"]),
                    js("location.hash = '#/note/notes/hello.md'", lambda _: None),
                    wait_for(
                        "!document.getElementById('view-note').hidden &&"
                        " document.getElementById('note-title').textContent.indexOf('Hello') >= 0",
                        restart_visual,
                        tries=60,
                    ),
                ),
            ),
            tries=60,
        )

    def restart_visual() -> None:
        #: The chosen editor mode is kept in ui.json, so it survives the page restart (the shell's
        #: profile keeps no storage): the editor opens in the mode picked before the reload.
        js("JSON.stringify({visualDefault:window.vaultShellApp.visualEditorDefault()})",
           lambda raw: check("visual_default_after_reload", json.loads(raw)["visualDefault"]))
        js("document.getElementById('btn-note-edit-top').click()", lambda _: None)
        wait_for(
            "!!document.querySelector('#visual-editor .ProseMirror') &&"
            " !document.getElementById('visual-editor').hidden",
            lambda: (
                check("visual_default_survives_restart", True),
                js("document.getElementById('btn-cancel').click()", lambda _: None),
                later(400, lock),
            ),
            tries=80,
        )

    def font_setting() -> None:
        #: The settings dialog can pick any device font; the page applies it through `--font-ui`.
        controller.set_font("DejaVu Sans")
        later(400, lambda: js(
            "JSON.stringify({family:getComputedStyle(document.body).fontFamily,"
            "variable:getComputedStyle(document.documentElement).getPropertyValue('--font-ui')})",
            lambda raw: (
                check("font_applied", "DejaVu Sans" in json.loads(raw)["family"]),
                check("font_variable_set", "DejaVu Sans" in json.loads(raw)["variable"]),
                check("font_saved", controller.config.data.get("font"), "DejaVu Sans"),
                controller.set_font(""),
                later(400, lambda: js(
                    "JSON.stringify({family:getComputedStyle(document.body).fontFamily,"
                    "variable:getComputedStyle(document.documentElement).getPropertyValue('--font-ui')})",
                    lambda reset: (
                        check("font_back_to_default", "Vazirmatn" in json.loads(reset)["family"]),
                        check("font_variable_cleared", json.loads(reset)["variable"].strip() == ""),
                        secret(),
                    ),
                )),
            ),
        ))

    def secret() -> None:
        call_js(
            "window.vaultShell.post('/api/call',{method:'vault.read_file',"
            "params:{path:'/secrets/key.txt'}})",
            "__secret",
            lambda raw: (
                check("page_secret_refused", "native_only" in (raw or "")),
                open_secret(),
            ),
        )

    def open_secret() -> None:
        call_js(
            "window.vaultShell.native('open',{path:'/secrets/key.txt'})",
            "__native",
            lambda raw: (
                check("native_open_handled", json.loads(raw or "{}").get("handled")),
                check(
                    "viewer_page_text",
                    controller.shell_viewer.bridge.text,
                    "token=alpha-secret",
                ),
                check("viewer_page_visible", controller.shell_viewer.isVisible()),
                settings_page(),
            ),
        )

    def settings_page() -> None:
        controller.open_settings()

        def inspect() -> None:
            panel = controller.shell_settings
            panel.page.runJavaScript(
                "document.querySelectorAll('.rail-item').length",
                lambda count: (
                    check("settings_page_opens", panel.isVisible()),
                    check("settings_rail_sections", int(count or 0), 8),
                    panel.try_close(),
                    check("settings_page_hides", not panel.isVisible()),
                    spotlight(),
                ),
            )

        later(1500, inspect)

    def lock() -> None:
        js("window.vaultShell.post('/api/session/lock', {})", lambda _: None)
        later(1200, lambda: (
            check("page_lock_locked", session.is_locked),
            check("page_lock_screen", controller.current_screen, "unlock"),
            check("page_lock_hidden", window.isHidden()),
            check("viewer_hidden_on_lock", not controller.shell_viewer.isVisible()),
            check("viewer_cleared_on_lock", controller.shell_viewer.bridge.text, ""),
            finish(),
        ))

    def finish() -> None:
        failed = [name for name, ok in results.items() if not ok]
        print("SUMMARY %d checks, %d failed" % (len(results), len(failed)), flush=True)
        controller.shutdown()
        later(200, lambda: app.exit(1 if failed else 0))

    later(3000, spa)
    later(180000, finish)
    return int(app.exec())


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
