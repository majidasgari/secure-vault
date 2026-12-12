"""UI smoke test (SPEC/06 §2 test_ui_smoke), run headless under offscreen Qt."""

from __future__ import annotations

import os
import unittest
from typing import Any
from unittest import mock

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

try:
    from PySide6.QtCore import QtMsgType, qInstallMessageHandler

    HAVE_QT = True
except ImportError:  # pragma: no cover - environment without PySide6
    HAVE_QT = False

# Messages emitted by Qt itself in the offscreen platform that are not our concern.
_BENIGN = (
    "Vulkan",
    "createPlatformVulkanInstance",
    "propagateSizeHints",
    "QStandardPaths",
    "WebEngine",
)


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
def _block_direction(fmt):
    """Return a block's direction, whichever name this PySide6 version uses.

    Qt 6 renamed ``QTextBlockFormat.textDirection`` to ``layoutDirection``; PySide6 6.11 only
    has the new name, older versions only the old one.
    """
    getter = getattr(fmt, "layoutDirection", None) or getattr(fmt, "textDirection")
    return getter()


class UiSmokeTest(unittest.TestCase):
    """Build the whole UI against a scratch vault and assert the flows."""

    @classmethod
    def setUpClass(cls) -> None:
        """Install a Qt message recorder and run the self-test once."""
        cls.messages: list[tuple[object, str]] = []

        def handler(mode: object, context: object, message: str) -> None:
            cls.messages.append((mode, message))

        cls._old_handler = qInstallMessageHandler(handler)
        from vault.gui import run_self_test

        cls.result = run_self_test(language="fa", no_tray=True)
        cls.checks = cls.result.checks

    @classmethod
    def tearDownClass(cls) -> None:
        """Shut the app down and restore the environment/handler."""
        try:
            cls.result.controller.shutdown()
        finally:
            qInstallMessageHandler(cls._old_handler)
            if cls.result.previous_xdg is None:
                os.environ.pop("XDG_RUNTIME_DIR", None)
            else:
                os.environ["XDG_RUNTIME_DIR"] = cls.result.previous_xdg
            if cls.result.previous_config is None:
                os.environ.pop("XDG_CONFIG_HOME", None)
            else:
                os.environ["XDG_CONFIG_HOME"] = cls.result.previous_config
            if cls.result.previous_data is None:
                os.environ.pop("XDG_DATA_HOME", None)
            else:
                os.environ["XDG_DATA_HOME"] = cls.result.previous_data

    def test_package_importable(self) -> None:
        """The package and the GUI entry point import."""
        import vault
        import vault.gui

        self.assertTrue(hasattr(vault, "__version__"))
        self.assertTrue(callable(vault.gui.main))

    def test_tree_has_expected_folders(self) -> None:
        """The browser tree shows the scratch vault's folders."""
        self.assertGreaterEqual(self.result.window.tree_model.rowCount(), 2)
        self.assertGreater(self.checks["tree_rows"], 0)

    def test_normal_file_opens_in_source_editor(self) -> None:
        """A normal file opens in the editor, which has no preview pane at all."""
        self.assertTrue(self.checks["open_normal"])
        self.assertTrue(self.checks["editor_has_no_preview"])
        self.assertTrue(self.checks["note_field_below_source"])
        self.assertTrue(self.checks["normal_content"])
        self.assertTrue(self.checks["direction_always_auto"])

    def test_four_panels_are_separate_docks(self) -> None:
        """Browser, search, learning and log are four docks that start as one tab group."""
        self.assertTrue(self.checks["four_panel_docks"])
        self.assertTrue(self.checks["panels_start_tabbed"])
        self.assertTrue(self.checks["panels_movable"])
        self.assertTrue(self.checks["view_menu_browser_panel"])

    def test_tree_menu_offers_rename_and_delete(self) -> None:
        """The folder tree reaches rename/delete, like the file list already did."""
        from vault.ui import i18n

        window = self.result.window
        menu = window.tree_menu("/تحقیقات")
        labels = [action.text() for action in menu.actions() if action.text()]
        for key in ("menu.open", "menu.rename", "menu.delete_folder", "menu.copy_path"):
            self.assertIn(i18n.tr(key), labels, f"{key} missing from the tree menu")

        calls: list[tuple[str, str]] = []
        window._rename = lambda path: calls.append(("rename", path))
        window._delete = lambda path, **kw: calls.append(("delete", path))
        for action in menu.actions():
            if action.text() in (i18n.tr("menu.rename"), i18n.tr("menu.delete_folder")):
                action.trigger()
        self.assertEqual(calls, [("rename", "/تحقیقات"), ("delete", "/تحقیقات")])

    def test_layout_persists_and_restores(self) -> None:
        """The arrangement the user sets survives a restart (save → change → restore)."""
        window = self.result.window
        controller = self.result.controller
        original = window.layout_state()

        # 1. Arrange it: a size of its own, the access-log panel raised, one panel closed. The
        # arranged size must fit the screen — `restoreGeometry` clamps to it, and offscreen runs
        # get 800x600, which is narrower than this window's own minimum (the docks have a floor).
        available = window.screen().availableGeometry()
        window.resize(min(900, available.width()), min(640, available.height()))
        window.show_panel("log")
        window.docks["learning"].setVisible(False)
        window.save_layout()
        saved = dict(controller.config.data.get("window") or {})
        self.assertTrue(saved.get("geometry"), "no window geometry was saved")
        self.assertTrue(saved.get("state"), "no dock state was saved")
        self.assertEqual(saved.get("dock_raised"), "log")
        self.assertFalse(saved["docks"]["learning"])
        self.assertTrue(saved["docks"]["browser"])
        arranged_size = (window.width(), window.height())

        # 2. Change everything the user can change, then restore the saved arrangement.
        window.resize(640, 480)
        self.assertNotEqual(
            (window.width(), window.height()),
            arranged_size,
            "the window did not actually change",
        )
        window.show_panel("browser")
        window.docks["learning"].setVisible(True)
        window.docks["browser"].setVisible(False)
        self.assertTrue(window.restore_layout(saved))
        self.assertTrue(window.docks["learning"].isHidden())
        # The position is the window manager's business; the size is ours (a dock splitter handle
        # can shave a pixel or two off the restored width, so compare with a small tolerance).
        self.assertLessEqual(
            abs(window.width() - arranged_size[0]), 4, "the window width did not come back"
        )
        self.assertLessEqual(
            abs(window.height() - arranged_size[1]), 4, "the window height did not come back"
        )
        # ``isHidden()`` and not ``isVisible()``: the shared window is hidden to the tray at the
        # end of the self-test, which makes every child invisible without anyone closing it.
        self.assertFalse(window.docks["browser"].isHidden())
        self.assertEqual(window._raised_panel, "log")

        # 3. Leave the shared window the way the rest of the class expects to find it.
        window.restore_layout(original)

    def test_secret_file_opens_in_editor(self) -> None:
        """A secret file opens after confirmation in the editor (which cannot render anything)."""
        self.assertTrue(self.checks["open_secret"])
        self.assertTrue(self.checks["secret_content"])

    def test_secretfile_uses_native_viewer(self) -> None:
        """A secretfile uses the native viewer and never a web view."""
        self.assertTrue(self.checks["open_secretfile"])
        self.assertEqual(self.checks["viewer_text"], "token=alpha-secret")
        self.assertFalse(self.checks["viewer_uses_web"])
        self.assertTrue(self.checks["secretfile_logged"])

    def test_secretfile_otp_code_shown(self) -> None:
        """A credential body with an OTP field shows a live code and never a web view."""
        self.assertTrue(self.checks["open_secretfile_otp"])
        self.assertTrue(self.checks["viewer_otp_live"])
        self.assertEqual(self.checks["viewer_otp_digits"], 6)
        self.assertTrue(self.checks["viewer_otp_grouped"])
        self.assertTrue(self.checks["viewer_otp_countdown"])

    def test_search_three_kinds(self) -> None:
        """All three search kinds return results (semantic via the stub)."""
        self.assertGreater(self.checks["search_filename"], 0)
        self.assertGreater(self.checks["search_text"], 0)
        self.assertGreater(self.checks["search_semantic"], 0)
        self.assertEqual(
            len(self.result.search_panel.last_results("filename")),
            self.checks["last_results_filename"],
        )

    def test_log_panel_grows(self) -> None:
        """The access-log panel grows after an action."""
        self.assertTrue(self.checks["log_grows"])
        self.assertGreater(self.checks["log_rows"], 0)

    def test_language_switch_and_rtl(self) -> None:
        """Switching to en retranslates a label; fa flips the layout RTL."""
        from vault.ui import i18n

        self.assertTrue(self.checks["label_changed"])
        self.assertEqual(self.checks["lang_en"], "en")
        self.assertEqual(self.checks["lang_fa"], "fa")
        self.assertTrue(self.checks["ltr"])
        self.assertTrue(self.checks["rtl"])
        self.assertEqual(i18n.lang, "fa")
        from PySide6.QtCore import Qt

        self.assertEqual(self.result.qapp.layoutDirection(), Qt.RightToLeft)

    def test_settings_dialog_opens(self) -> None:
        """The settings dialog opens and closes without touching a real vault."""
        self.assertTrue(self.checks["settings_ok"])

    def test_tray_and_notifications_degrade(self) -> None:
        """Tray/notification use degrades gracefully with no tray daemon."""
        from vault.ui import notifications
        from vault.ui.tray import TrayIcon

        tray = TrayIcon()
        tray.notify("title", "body")
        entry = notifications.notify("Title", "Body", tray=tray)
        self.assertEqual(entry["title"], "Title")
        self.assertTrue(notifications.recent())
        tray.hide()

    def test_tray_context_menu_has_only_show_and_quit(self) -> None:
        """The right-click menu is exactly Show + Quit, wired to their callbacks."""
        from unittest import mock

        from vault.ui.tray import TrayIcon

        shown = mock.Mock()
        quit_ = mock.Mock()
        tray = TrayIcon(on_show=shown, on_quit=quit_)
        if tray.available and tray.tray is not None:
            # Offscreen here has no system tray, so the live menu cannot be built; on a real
            # desktop the context menu must contain exactly the two actions.
            self.assertEqual(set(tray.actions), {"show", "quit"})
            menu = tray.tray.contextMenu()
            texts = [action.text() for action in menu.actions() if not action.isSeparator()]
            self.assertEqual(len(texts), 2, texts)
            tray.actions["show"].trigger()
            tray.actions["quit"].trigger()
            self.assertEqual(shown.call_count, 1)
            self.assertEqual(quit_.call_count, 1)
        else:
            # Degraded mode is still honest: no tray, no actions, nothing to trigger.
            self.assertEqual(tray.actions, {})
        self.assertFalse(hasattr(tray, "recent_menu"))
        tray.hide()

    def test_lock_returns_to_unlock(self) -> None:
        """Locking returns the app to the unlock screen."""
        self.assertTrue(self.checks["locked_screen"])
        self.assertEqual(self.result.controller.current_screen, "unlock")
        self.assertTrue(self.checks["session_locked"])

    def test_no_exception_reaches_message_handler(self) -> None:
        """No critical/fatal or unexpected Qt message was recorded."""
        unexpected = []
        for mode, message in self.messages:
            if any(token in message for token in _BENIGN):
                continue
            if mode in (QtMsgType.QtCriticalMsg, QtMsgType.QtFatalMsg):
                unexpected.append(message)
            elif "Traceback" in message or "Exception" in message:
                unexpected.append(message)
        self.assertEqual(unexpected, [], f"unexpected Qt messages: {unexpected}")


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class EditorBidiTest(unittest.TestCase):
    """The Qt markdown editor applies per-block directions (SPEC/08 §A)."""

    @classmethod
    def setUpClass(cls) -> None:
        """Ensure a single offscreen QApplication exists."""
        from PySide6.QtWidgets import QApplication

        cls.app = QApplication.instance() or QApplication(["editor-bidi-test"])

    def test_per_block_directions_and_monospace(self) -> None:
        """Persian → RTL/right, English → LTR, fence → LTR + monospace."""
        from PySide6.QtCore import Qt
        from PySide6.QtGui import QTextCursor

        from vault.ui.editor import EditorPanel

        editor = EditorPanel()
        editor.set_content(
            "/notes/x.md",
            "متن فارسی\n\nEnglish text\n\n```\n# یادداشت\n```",
        )
        document = editor.source.document()
        by_text = {}
        block = document.begin()
        while block.isValid():
            by_text.setdefault(block.text(), block)
            block = block.next()
        # Blocks are picked by their text: a blank separator block simply inherits the
        # direction of the block before it, so counting `next()` steps is not meaningful.
        first = by_text["متن فارسی"]
        self.assertEqual(_block_direction(first.blockFormat()), Qt.RightToLeft)
        # Qt keeps the absolute bit alongside the logical alignment (AlignRight|AlignAbsolute).
        self.assertTrue(first.blockFormat().alignment() & Qt.AlignRight)
        english = by_text["English text"]
        self.assertEqual(_block_direction(english.blockFormat()), Qt.LeftToRight)
        fence = by_text["```"]
        self.assertEqual(_block_direction(fence.blockFormat()), Qt.LeftToRight)
        # A highlighter writes its formats into the block *layout*, not into the character
        # format the cursor reports: read them where they are.
        self.app.processEvents()
        layout = fence.layout()
        ranges = list(layout.formats()) if layout is not None else []
        families = [str(name) for item in ranges for name in item.format.fontFamilies()]
        self.assertTrue(
            any("mono" in name.lower() for name in families),
            f"fenced code is not monospace: {families}",
        )
        colours = [item.format.background().color().name() for item in ranges]
        self.assertTrue(colours, "fenced code carries no background colour")
        self.assertFalse(editor.is_dirty())

    def test_direction_is_always_automatic(self) -> None:
        """There is no direction control left: every block follows its own text."""
        from PySide6.QtCore import Qt

        from vault.ui.editor import EditorPanel

        editor = EditorPanel()
        self.assertFalse(hasattr(editor, "direction_combo"), "a direction control still exists")
        editor.set_content("/n.md", "متن فارسی\n\nEnglish")
        by_text = {}
        block = editor.source.document().begin()
        while block.isValid():
            by_text.setdefault(block.text(), block)
            block = block.next()
        self.assertEqual(_block_direction(by_text["متن فارسی"].blockFormat()), Qt.RightToLeft)
        self.assertEqual(_block_direction(by_text["English"].blockFormat()), Qt.LeftToRight)

    def test_browser_url(self) -> None:
        """``browser_url`` encodes the note path and is None while locked."""
        from vault.ui.editor import EditorPanel

        editor = EditorPanel()
        editor.set_content("/notes/hello.md", "x")
        editor.locked = False
        editor.web_port = 8788
        self.assertEqual(
            editor.browser_url,
            "http://127.0.0.1:8788/#/note/%2Fnotes%2Fhello.md",
        )
        editor.locked = True
        self.assertIsNone(editor.browser_url)


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class EditorLayoutTest(unittest.TestCase):
    """The editor is source-only: no preview widget, the short note on the bottom line."""

    @classmethod
    def setUpClass(cls) -> None:
        """Ensure a single offscreen QApplication exists."""
        from PySide6.QtWidgets import QApplication

        cls.app = QApplication.instance() or QApplication(["editor-layout-test"])

    def test_no_preview_widget_remains(self) -> None:
        """Every preview leftover is gone (the browser is where a note is read)."""
        from vault.ui.editor import EditorPanel

        editor = EditorPanel()
        for gone in ("preview", "splitter", "preview_button", "preview_allowed"):
            self.assertFalse(hasattr(editor, gone), f"{gone} still on the editor")

    def test_note_field_moved_to_the_bottom(self) -> None:
        """The file note is a field on the editor's bottom line, not a caption row on top."""
        from vault.ui import i18n
        from vault.ui.editor import EditorPanel

        editor = EditorPanel()
        editor.resize(600, 400)
        editor.show()
        self.app.processEvents()
        self.assertEqual(
            editor.note_edit.placeholderText(), i18n.tr("editor.file_note_placeholder")
        )
        self.assertFalse(hasattr(editor, "note_label"), "the caption label is still there")
        self.assertGreater(
            editor.note_edit.mapTo(editor, editor.note_edit.rect().topLeft()).y(),
            editor.source.mapTo(editor, editor.source.rect().bottomLeft()).y(),
        )
        editor.close()

    def test_editing_only_formats_the_current_block(self) -> None:
        """The per-keystroke bidi pass keeps the caret and leaves other blocks alone."""
        from PySide6.QtCore import Qt

        from vault.ui.editor import EditorPanel

        editor = EditorPanel()
        editor.set_content(
            "/notes/x.md",
            "متن فارسی\n\nEnglish text\n\nمتن دیگر",
        )
        document = editor.source.document()
        untouched = document.begin().next().next()
        before = untouched.blockFormat().layoutDirection()
        cursor = editor.source.textCursor()
        cursor.setPosition(document.begin().next().position() + 2)
        editor.source.setTextCursor(cursor)
        editor._apply_current_block_bidi()
        self.assertEqual(editor.source.textCursor().position(), cursor.position())
        self.assertEqual(untouched.blockFormat().layoutDirection(), before)
        self.assertEqual(
            editor.source.textCursor().block().blockFormat().layoutDirection(),
            Qt.LeftToRight,
        )


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class SemanticProgressUiTest(unittest.TestCase):
    """The semantic build shows a determinate, count-based progress bar."""

    @classmethod
    def setUpClass(cls) -> None:
        """Ensure a single offscreen QApplication exists."""
        from PySide6.QtWidgets import QApplication

        cls.app = QApplication.instance() or QApplication(["sv-semantic-progress"])

    def test_progress_dialog_is_determinate_and_polled(self) -> None:
        """The bar has a 0..100 range and tracks the adapter's count/percentage."""
        import tempfile
        from pathlib import Path

        from vault.ui.app import SemanticProgress, VaultApplication

        controller = VaultApplication(
            self.app,
            home=Path(tempfile.mkdtemp(prefix="sv-semprog-")),
            no_tray=True,
            self_test=False,
        )
        try:
            adapter = SemanticProgress()
            controller._show_semantic_progress(adapter)
            dialog = controller._import_progress
            self.assertIsNotNone(dialog)
            self.assertEqual(dialog.minimum(), 0)
            self.assertEqual(dialog.maximum(), 100)
            self.assertEqual(dialog.value(), 0)

            adapter(3, 12)
            controller._poll_semantic_progress()
            self.assertEqual(dialog.value(), 25)
            self.assertIn("3", dialog.labelText())
            self.assertIn("12", dialog.labelText())

            controller._on_semantic_finished({"indexed": 12, "skipped": 0})
            self.assertIsNone(controller._import_progress)
            self.assertFalse(controller.import_running)
        finally:
            controller.shutdown()


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class SemanticSettingsUiTest(unittest.TestCase):
    """The Settings → Semantic folder tree and select/deselect-all buttons."""

    @classmethod
    def setUpClass(cls) -> None:
        """Ensure a single offscreen QApplication exists."""
        from PySide6.QtWidgets import QApplication

        cls.app = QApplication.instance() or QApplication(["sv-semantic-settings"])

    @staticmethod
    def _items(tree):
        """Yield every item in ``tree`` depth-first."""

        def walk(parent):
            for index in range(parent.childCount()):
                child = parent.child(index)
                yield child
                yield from walk(child)

        return list(walk(tree.invisibleRootItem()))

    def test_folder_scope_checkboxes(self) -> None:
        """Stored folder states drive the tree; select/deselect all rewrite them."""
        import os
        import tempfile
        from pathlib import Path

        from PySide6.QtCore import Qt

        from support import tmp_vault
        from vault.ui.app import VaultApplication
        from vault.ui.settings_dialog import SettingsDialog

        previous_config = os.environ.get("XDG_CONFIG_HOME")
        os.environ["XDG_CONFIG_HOME"] = tempfile.mkdtemp(prefix="sv-semcfg-")
        session = tmp_vault(
            settings={
                "web": {"enabled": False},
                "semantic": {
                    "enabled": True,
                    "provider": "stub",
                    "model": "stub",
                    "folder_states": {"private": False},
                },
            }
        )
        session.write_file("notes/a.md", b"alpha")
        session.write_file("private/b.md", b"beta")
        controller = VaultApplication(
            self.app, home=session.home, no_tray=True, self_test=True
        )
        try:
            controller.attach_session(session)
            dialog = SettingsDialog(controller, controller.window)
            keys = {item.data(0, Qt.ItemDataRole.UserRole) for item in self._items(dialog.folder_tree)}
            self.assertIn("notes", keys)
            self.assertIn("private", keys)
            by_key = {
                item.data(0, Qt.ItemDataRole.UserRole): item
                for item in self._items(dialog.folder_tree)
            }
            self.assertEqual(by_key["private"].checkState(0), Qt.CheckState.Unchecked)
            self.assertEqual(by_key["notes"].checkState(0), Qt.CheckState.Checked)

            dialog._set_all_folders(False)
            self.assertEqual(dialog._folder_states, {"*": False})
            self.assertTrue(
                all(
                    item.checkState(0) == Qt.CheckState.Unchecked
                    for item in self._items(dialog.folder_tree)
                )
            )
            dialog._set_all_folders(True)
            self.assertEqual(dialog._folder_states, {})
            self.assertTrue(
                all(
                    item.checkState(0) == Qt.CheckState.Checked
                    for item in self._items(dialog.folder_tree)
                )
            )
            dialog.close()
        finally:
            controller.shutdown()
            session.close()
            if previous_config is None:
                os.environ.pop("XDG_CONFIG_HOME", None)
            else:
                os.environ["XDG_CONFIG_HOME"] = previous_config


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class WebShellSmokeTest(unittest.TestCase):
    """The in-process web shell starts with the app (SPEC/09 §A, §D)."""

    @classmethod
    def setUpClass(cls) -> None:
        """Ensure a single offscreen QApplication exists."""
        from PySide6.QtWidgets import QApplication

        cls.app = QApplication.instance() or QApplication(["web-shell-test"])

    def test_web_started_and_link(self) -> None:
        """The self-test controller exposes a running web server and a token URL."""
        import os

        from vault.gui import run_self_test

        result = run_self_test(language="fa", no_tray=True)
        try:
            controller = result.controller
            self.assertIsNotNone(controller.web)
            self.assertGreater(int(controller.web.port), 0)
            link = controller.web_link()
            self.assertIsNotNone(link)
            self.assertIn("token=", link)
            controller.copy_web_link()
            from PySide6.QtGui import QGuiApplication

            self.assertEqual(QGuiApplication.clipboard().text(), link)
        finally:
            result.controller.shutdown()
            if result.previous_xdg is None:
                os.environ.pop("XDG_RUNTIME_DIR", None)
            else:
                os.environ["XDG_RUNTIME_DIR"] = result.previous_xdg
            if result.previous_config is None:
                os.environ.pop("XDG_CONFIG_HOME", None)
            else:
                os.environ["XDG_CONFIG_HOME"] = result.previous_config
            if result.previous_data is None:
                os.environ.pop("XDG_DATA_HOME", None)
            else:
                os.environ["XDG_DATA_HOME"] = result.previous_data

    def test_web_disabled_starts_nothing(self) -> None:
        """``web.enabled=false`` leaves ``VaultApplication.web`` as None."""
        import os
        import tempfile
        from pathlib import Path

        from support import tmp_vault
        from vault.ui.app import VaultApplication

        previous_config = os.environ.get("XDG_CONFIG_HOME")
        config_home = Path(tempfile.mkdtemp(prefix="sv-webcfg-"))
        os.environ["XDG_CONFIG_HOME"] = str(config_home)
        session = tmp_vault(settings={"web": {"enabled": False}})
        controller = VaultApplication(
            self.app, home=session.home, no_tray=True, self_test=True
        )
        try:
            controller.attach_session(session)
            self.assertIsNone(controller.web)
        finally:
            controller.shutdown()
            session.close()
            if previous_config is None:
                os.environ.pop("XDG_CONFIG_HOME", None)
            else:
                os.environ["XDG_CONFIG_HOME"] = previous_config


class QuickUnlockAutoScanTest(unittest.TestCase):
    """With quick unlock enabled the unlock screen offers the sensor by itself."""

    @classmethod
    def setUpClass(cls) -> None:
        """Ensure a single offscreen QApplication exists."""
        from PySide6.QtWidgets import QApplication

        cls.app = QApplication.instance() or QApplication(["sv-quick-unlock"])

    def setUp(self) -> None:
        """Build a scratch vault with quick unlock enabled and a fake sensor."""
        from support import tmp_vault
        from vault.core import fingerprint
        from vault.ui.app import VaultApplication

        self.session = tmp_vault()
        self.addCleanup(self.session.close)
        self.session.quick_unlock_enable(
            fingerprint.VerifyResult(True, "match", "0.0s", ("test-finger",))
        )
        device = mock.patch.object(
            fingerprint,
            "device_info",
            return_value={
                "available": True,
                "device": "Test Sensor",
                "fingers": ["right-index-finger"],
                "username": "tester",
                "reason": "ok",
            },
        )
        device.start()
        self.addCleanup(device.stop)
        self.controller = VaultApplication(
            self.app, home=self.session.home, no_tray=True, self_test=True
        )
        self.addCleanup(self.controller.shutdown)

    def test_enabled_quick_unlock_arms_the_scan(self) -> None:
        """Showing the unlock screen schedules a scan and keeps the button reachable."""
        screen = self.controller.show_unlock()
        self.assertTrue(self.controller.auto_scan_armed())
        self.assertFalse(screen.fingerprint_button.isHidden())

    def test_armed_scan_starts_by_itself(self) -> None:
        """The scheduled scan calls the unlock path with ``auto`` set."""
        self.controller.show_unlock()
        with mock.patch.object(
            self.controller, "unlock_with_fingerprint", return_value=True
        ) as scan:
            self.controller._auto_scan_fire()
        scan.assert_called_once_with(auto=True)
        self.assertFalse(self.controller.auto_scan_armed())

    def test_typing_the_password_cancels_the_scan(self) -> None:
        """A typed password takes over: the sensor is not offered any more."""
        screen = self.controller.show_unlock()
        screen.password.setText("master-phrase")
        screen.password.textEdited.emit("master-phrase")
        self.assertFalse(self.controller.auto_scan_armed())
        with mock.patch.object(
            self.controller, "unlock_with_fingerprint", return_value=True
        ) as scan:
            self.controller._auto_scan_fire()
        scan.assert_not_called()

    def test_unanswered_scan_keeps_waiting(self) -> None:
        """A scan nobody answered re-arms instead of reporting a failure."""
        from vault.ui import i18n

        screen = self.controller.show_unlock()
        self.controller._on_fingerprint_finished(
            {"action": "unlock", "ok": False, "reason": "timeout", "auto": True}
        )
        self.assertTrue(self.controller.auto_scan_armed())
        self.assertIn(i18n.tr("unlock.fingerprint_scanning"), screen.fingerprint_status.text())

    def test_manual_failure_is_reported(self) -> None:
        """A scan the user asked for reports its reason and does not re-arm."""
        from vault.ui import i18n

        screen = self.controller.show_unlock()
        self.controller._on_fingerprint_finished(
            {"action": "unlock", "ok": False, "reason": "no_match", "auto": False}
        )
        self.assertFalse(self.controller.auto_scan_armed())
        self.assertIn(i18n.tr("fingerprint.reason.no_match"), screen.fingerprint_status.text())

    def test_disabled_quick_unlock_does_not_arm(self) -> None:
        """Without a record the screen waits for the password only."""
        self.session.quick_unlock_disable()
        screen = self.controller.show_unlock()
        self.assertFalse(self.controller.auto_scan_armed())
        self.assertTrue(screen.fingerprint_button.isHidden())


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class SecretRequestRoutingTest(unittest.TestCase):
    """Who answers a secret request: a browser approval, or the native viewer (agents only)."""

    @classmethod
    def setUpClass(cls) -> None:
        """One offscreen QApplication and the fa catalogue."""
        from PySide6.QtWidgets import QApplication

        from vault.ui import i18n

        cls.app = QApplication.instance() or QApplication(["sv-secret-request"])
        i18n.set_language("fa")

    def _controller(self) -> Any:
        """A stub with the three collaborators `_resolve_request` uses."""
        class _Stub:
            window = None
            tray = None

            def __init__(self) -> None:
                self.calls: list[tuple[str, Any]] = []

            def read(self, path: str) -> str:
                self.calls.append(("read", path))
                return "body"

            def dispatch_ui(self, method: str, params: dict) -> dict:
                self.calls.append((method, params))
                return {}

            def _log_secretfile(self, path: str) -> None:
                self.calls.append(("ui.read_secretfile", path))

        return _Stub()

    def test_a_web_request_is_approved_without_opening_the_viewer(self) -> None:
        """The browser asked: approve it and let that browser read the text itself."""
        from vault.ui import app as ui_app

        controller = self._controller()
        with mock.patch.object(ui_app.viewer, "open_viewer") as opener:
            ui_app.VaultApplication._resolve_request(
                controller, {"request_id": "r1", "path": "/x.md", "origin": "web"}, True
            )
        self.assertFalse(opener.called, "the native viewer must not open for a web request")
        self.assertEqual(
            controller.calls,
            [("vault.resolve_open_secret", {"request_id": "r1", "approved": True})],
        )

    def test_a_web_denial_is_recorded_without_reading(self) -> None:
        """Denying also never touches the content."""
        from vault.ui import app as ui_app

        controller = self._controller()
        with mock.patch.object(ui_app.viewer, "open_viewer") as opener:
            ui_app.VaultApplication._resolve_request(
                controller, {"request_id": "r2", "path": "/x.md", "origin": "web"}, False
            )
        self.assertFalse(opener.called)
        self.assertEqual([c[0] for c in controller.calls], ["vault.resolve_open_secret"])

    def test_an_agent_request_still_opens_the_viewer(self) -> None:
        """An agent's request keeps the desktop as the only place its content appears."""
        from vault.ui import app as ui_app

        controller = self._controller()
        with mock.patch.object(ui_app.viewer, "open_viewer") as opener:
            ui_app.VaultApplication._resolve_request(
                controller, {"request_id": "r3", "path": "/x.md", "origin": "native"}, True
            )
        self.assertTrue(opener.called)
        self.assertIn(("read", "/x.md"), controller.calls)
        self.assertIn(("ui.read_secretfile", "/x.md"), controller.calls)

    def test_an_agent_read_request_never_opens_the_viewer(self) -> None:
        """for_agent: the session writes the temp copy; the viewer must stay shut."""
        from vault.ui import app as ui_app

        controller = self._controller()
        with mock.patch.object(ui_app.viewer, "open_viewer") as opener:
            ui_app.VaultApplication._resolve_request(
                controller,
                {"request_id": "r4", "path": "/x.md", "origin": "native", "for_agent": True},
                True,
            )
        self.assertFalse(opener.called, "the native viewer must not open for for_agent")
        self.assertEqual(
            controller.calls,
            [("vault.resolve_open_secret", {"request_id": "r4", "approved": True})],
        )

    def test_an_agent_read_dialog_names_the_agent(self) -> None:
        """The for_agent dialog says the agent will read a five-minute temp copy."""
        from vault.ui.app import SecretRequestDialog

        agent = SecretRequestDialog(
            None, {"path": "/x.md", "origin": "native", "for_agent": True}, lambda *a: None
        )
        try:
            self.assertTrue(agent.for_agent)
            self.assertFalse(agent.from_web)
            self.assertIn("/x.md", agent.message.text())
            self.assertNotIn("⟦", agent.message.text() + agent.show_button.text())
            # Distinct from the plain display wording for both transports.
            plain = SecretRequestDialog(None, {"path": "/x.md"}, lambda *a: None)
            try:
                self.assertNotEqual(agent.message.text(), plain.message.text())
                self.assertNotEqual(agent.show_button.text(), plain.show_button.text())
            finally:
                plain.deleteLater()
        finally:
            agent.deleteLater()

    def test_the_dialog_wording_follows_the_transport(self) -> None:
        """The web dialog offers «نمایش در رابط وب»; the agent one keeps the native wording."""
        from vault.ui.app import SecretRequestDialog

        web = SecretRequestDialog(None, {"path": "/x.md", "origin": "web"}, lambda *a: None)
        agent = SecretRequestDialog(None, {"path": "/x.md"}, lambda *a: None)
        try:
            self.assertTrue(web.from_web)
            self.assertFalse(agent.from_web)
            self.assertIn("/x.md", web.message.text())
            self.assertNotIn("⟦", web.message.text() + web.show_button.text())
            self.assertNotEqual(web.show_button.text(), agent.show_button.text())
        finally:
            web.deleteLater()
            agent.deleteLater()


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class FolderDialogTest(unittest.TestCase):
    """A folder is created and renamed with its emoji in the same dialog."""

    @classmethod
    def setUpClass(cls) -> None:
        from PySide6.QtWidgets import QApplication

        from vault.ui import i18n

        cls.app = QApplication.instance() or QApplication(["sv-folder-dialog"])
        i18n.set_language("fa")

    def test_name_and_emoji_come_back_together(self) -> None:
        from vault.ui import folder_dialog

        dialog = folder_dialog.FolderDialog(
            None, title="پوشهٔ جدید", prompt="نام پوشه", name="کارها", emoji="🏠"
        )
        try:
            self.assertEqual(dialog.values(), ("کارها", "🏠"))
            dialog.emoji_edit.setText("")
            self.assertEqual(dialog.values(), ("کارها", None))
            dialog.name_edit.setText("   ")
            ok = dialog.buttons.button(folder_dialog.QDialogButtonBox.StandardButton.Ok)
            self.assertFalse(ok.isEnabled())
        finally:
            dialog.close()


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class CardDialogTest(unittest.TestCase):
    """The new-card form shows the card it is describing, and any bank can be typed in."""

    @classmethod
    def setUpClass(cls) -> None:
        from PySide6.QtWidgets import QApplication

        from vault.ui import i18n

        cls.app = QApplication.instance() or QApplication(["sv-card-dialog"])
        i18n.set_language("fa")

    def test_the_preview_follows_the_form(self) -> None:
        from vault.ui import card_dialog

        dialog = card_dialog.CardDialog(None)
        try:
            dialog.bank_combo.setCurrentText("بانک ملی ایران")
            dialog.edits["number"].setText("6037991234567890")
            dialog.edits["holder"].setText("محمد آزمون")
            preview = dialog.preview
            self.assertEqual(preview.bank_name, "بانک ملی ایران")
            self.assertEqual(preview.color, "#b3122f")
            self.assertTrue(preview.number.startswith("6037"))
            self.assertTrue(preview.number.endswith("7890"))
            self.assertEqual(preview.holder, "محمد آزمون")
        finally:
            dialog.close()

    def test_a_bank_outside_the_list_is_allowed(self) -> None:
        from vault.ui import card_dialog

        dialog = card_dialog.CardDialog(None)
        try:
            names = [dialog.bank_combo.itemText(i) for i in range(dialog.bank_combo.count())]
            self.assertIn("بانک ملت", names)
            dialog.bank_combo.setCurrentText("بانک نمونهٔ من")
            dialog.edits["number"].setText("6037991234567890")
            self.assertEqual(dialog.values()["bank"], "بانک نمونهٔ من")
            self.assertEqual(dialog.preview.bank_name, "بانک نمونهٔ من")
        finally:
            dialog.close()


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class PasswordGeneratorUiTest(unittest.TestCase):
    """«ساخت رمز» in the new-credential form, and the generator's own dialog."""

    @classmethod
    def setUpClass(cls) -> None:
        from PySide6.QtWidgets import QApplication

        from vault.ui import i18n

        cls.app = QApplication.instance() or QApplication(["sv-password-ui"])
        i18n.set_language("fa")

    def test_the_generator_honours_the_chosen_length_and_classes(self) -> None:
        from vault.ui import password_dialog

        dialog = password_dialog.PasswordDialog(None)
        try:
            dialog.length_box.setValue(12)
            value = dialog.password()
            self.assertEqual(len(value), 12)
            dialog.upper_box.setChecked(False)
            self.assertEqual(len(dialog.password()), 12)
            self.assertNotEqual(dialog.password(), value)
        finally:
            dialog.close()

    def test_no_character_class_blocks_the_use_button(self) -> None:
        from PySide6.QtWidgets import QDialogButtonBox

        from vault.ui import password_dialog

        dialog = password_dialog.PasswordDialog(None)
        try:
            for box in (dialog.lower_box, dialog.upper_box, dialog.digits_box, dialog.symbols_box):
                box.setChecked(False)
            self.assertEqual(dialog.password(), "")
            self.assertFalse(
                dialog.buttons.button(QDialogButtonBox.StandardButton.Ok).isEnabled()
            )
            self.assertTrue(dialog.hint.text())
        finally:
            dialog.close()

    def test_the_credential_form_fills_the_password_field(self) -> None:
        from unittest.mock import patch

        from PySide6.QtWidgets import QLineEdit

        from vault.ui import credential_dialog

        dialog = credential_dialog.CredentialDialog(None)
        try:
            self.assertTrue(dialog.generate_password_button.isVisibleTo(dialog))
            with patch(
                "vault.ui.credential_dialog.prompt_password", return_value="Gen3rated!Pass"
            ):
                dialog.generate_password_button.click()
            self.assertEqual(dialog.values()["password"], "Gen3rated!Pass")
            #: The field stays masked until the eye is pressed.
            self.assertEqual(
                dialog.edits["password"].echoMode(), QLineEdit.EchoMode.Password
            )
            dialog.reveal_password_button.setChecked(True)
            self.assertEqual(
                dialog.edits["password"].echoMode(), QLineEdit.EchoMode.Normal
            )
        finally:
            dialog.close()


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class CredentialViewTest(unittest.TestCase):
    """The native viewer reads a credential as a form, and a card as a card."""

    BODY = (
        "# GitHub\n\nسایت: github.com\n\n"
        "نام کاربری: demo\nگذرواژه: demo-pass\n\n## یادداشت\n"
        "این حساب فقط برای کار است.\n"
    )
    CARD = (
        "# کارت ملی\n\nبانک: بانک ملی ایران\nشماره کارت: 6037991234567890\n"
        "تاریخ انقضا: 1407/09\nCVV2: 1234\nصاحب حساب: محمد آزمون\n"
    )

    @classmethod
    def setUpClass(cls) -> None:
        from PySide6.QtWidgets import QApplication

        from vault.ui import i18n

        cls.app = QApplication.instance() or QApplication(["sv-credential-view"])
        i18n.set_language("fa")

    def test_fields_are_shown_in_a_form(self) -> None:
        from vault.ui import viewer

        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", self.BODY)
        try:
            values = {label.text(): label.text() for label, _v, _s in dialog._field_values}
            shown = [label.text() for label, _v, _s in dialog._field_values]
            self.assertIn("demo", shown)
            #: A password is masked until the eye is pressed; the raw value stays in the row.
            self.assertIn("demo-pass", [raw for _l, raw, secret in dialog._field_values if secret])
            self.assertNotIn("demo-pass", shown)
            #: The free text under `##` is its own tab (read-only), not mixed into the fields.
            self.assertEqual(dialog.tabs.count(), 2)
            self.assertIn("فقط برای کار", dialog.notes_label.text())
        finally:
            dialog.close()

    def test_reveal_shows_the_password(self) -> None:
        from vault.ui import viewer

        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", self.BODY)
        try:
            button, label, value = dialog._reveal_buttons[0]
            self.assertEqual(value, "demo-pass")
            button.setChecked(True)
            self.assertEqual(label.text(), "demo-pass")
            button.setChecked(False)
            self.assertNotEqual(label.text(), "demo-pass")
        finally:
            dialog.close()

    def test_a_long_password_is_shown_in_full(self) -> None:
        from PySide6.QtWidgets import QApplication

        from vault.ui import viewer

        secret = "Xk9#mQ2$vL7@pR4!wZ8&nB3*cF6^hJ1_D" * 2
        body = "# e\n\nسایت: example.com\nنام کاربری: me\nگذرواژه: " + secret + "\n"
        dialog = viewer.SecretViewer(None, "/رمزها/x.md", body)
        try:
            dialog.resize(640, 420)
            dialog.show()
            QApplication.processEvents()
            button, label, value = dialog._reveal_buttons[0]
            button.setChecked(True)
            QApplication.processEvents()
            self.assertEqual(value, secret)
            self.assertEqual(label.property("rawValue"), secret)
            #: Break points are invisible: the visible text is the whole value.
            self.assertEqual(viewer.unwrap(label.text()), secret)
            #: And the row grew downwards instead of being cut off at the edge.
            self.assertGreater(label.height(), dialog.fontMetrics().height())
        finally:
            dialog.close()

    def test_a_password_with_a_bar_is_not_cut(self) -> None:
        from vault.ui import viewer

        body = "# e\n\nنام کاربری: u\nگذرواژه: alp|ha|bravo\n"
        dialog = viewer.SecretViewer(None, "/رمزها/x.md", body)
        try:
            self.assertEqual(dialog.password, "alp|ha|bravo")
            _button, label, value = dialog._reveal_buttons[0]
            self.assertEqual(value, "alp|ha|bravo")
            self.assertEqual(label.property("rawValue"), "alp|ha|bravo")
        finally:
            dialog.close()

    def test_the_viewer_can_generate_a_new_password(self) -> None:
        from unittest.mock import patch

        from vault.ui import viewer

        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", self.BODY)
        try:
            label = [shown for shown, _value, secret in dialog._field_values if secret][0]
            with patch(
                "vault.ui.viewer.prompt_password", return_value="Fresh|Secret#42"
            ):
                self.assertTrue(dialog.generate_password_field(label))
            self.assertEqual(label.property("rawValue"), "Fresh|Secret#42")
            self.assertEqual(dialog.password, "Fresh|Secret#42")
            self.assertIn("گذرواژه: Fresh|Secret#42", dialog.edit.toPlainText())
            self.assertNotIn("demo-pass", dialog.edit.toPlainText())
        finally:
            dialog._dirty = False
            dialog.close()

    def test_a_card_gets_a_card_preview(self) -> None:
        from vault.ui import viewer

        dialog = viewer.SecretViewer(None, "/رمزها/بانک و پرداخت/بانک ملی/x.md", self.CARD)
        try:
            self.assertIsNotNone(dialog.card_preview)
            preview = dialog.card_preview
            assert preview is not None
            self.assertEqual(preview.bank_name, "بانک ملی ایران")
            self.assertEqual(preview.color, "#b3122f")
            #: The number is grouped and its middle stays hidden.
            self.assertTrue(preview.number.startswith("6037"))
            self.assertTrue(preview.number.endswith("7890"))
            self.assertIn("••••", preview.number)
            self.assertEqual(preview.holder, "محمد آزمون")
        finally:
            dialog.close()

    def test_editing_a_field_rewrites_the_body_and_the_row(self) -> None:
        from unittest.mock import patch

        from vault.ui import viewer

        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", self.BODY)
        try:
            label, _value, _secret = dialog._field_values[0]
            with patch(
                "vault.ui.viewer.QInputDialog.getText",
                return_value=("new-user", True),
            ):
                self.assertTrue(
                    dialog.edit_field(label, viewer.credentials.USERNAME_LABELS, "viewer.username")
                )
            self.assertEqual(label.property("rawValue"), "new-user")
            self.assertEqual(label.text(), "new-user")
            self.assertIn("نام کاربری: new-user", dialog.edit.toPlainText())
            self.assertNotIn("نام کاربری: demo", dialog.edit.toPlainText())
        finally:
            dialog._dirty = False
            dialog.close()

    def test_changing_the_otp_replaces_the_field(self) -> None:
        from unittest.mock import patch

        from vault.ui import viewer

        body = self.BODY.replace(
            "\n\n## یادداشت",
            "\nکد یکبارمصرف: OLDSEED\n\n## یادداشت",
        )
        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", body)
        try:
            self.assertTrue(dialog.change_otp_button.isVisibleTo(dialog))
            with patch(
                "vault.ui.viewer.QInputDialog.getText",
                return_value=("NEWSEED", True),
            ):
                self.assertTrue(dialog.change_otp())
            text = dialog.edit.toPlainText()
            self.assertEqual(text.count("کد یکبارمصرف:"), 1)
            self.assertIn("کد یکبارمصرف: NEWSEED", text)
            self.assertNotIn("OLDSEED", text)
        finally:
            dialog._dirty = False
            dialog.close()

    def test_the_note_is_its_own_tab(self) -> None:
        from vault.ui import viewer

        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", self.BODY)
        try:
            self.assertEqual(dialog.tabs.count(), 2)
            self.assertEqual(dialog.tabs.tabText(1), "یادداشت")
            dialog.tabs.setCurrentIndex(1)
            self.assertTrue(dialog.notes_box.isVisibleTo(dialog))
            self.assertIn("فقط برای کار", dialog.notes_label.text())

            plain = viewer.SecretViewer(None, "/رمزها/x.md", "# x\n\nنام کاربری: a\n")
            try:
                plain.tabs.setCurrentIndex(1)
                self.assertTrue(plain.empty_note.isVisibleTo(plain))
            finally:
                plain.close()
        finally:
            dialog.close()

    def test_the_raw_body_is_behind_a_toggle(self) -> None:
        from vault.ui import viewer

        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", self.BODY)
        try:
            #: KeePassXC's shape: the form is what the dialog shows; the raw body is advanced.
            self.assertFalse(dialog.edit.isVisibleTo(dialog))
            self.assertTrue(dialog.raw_button.isCheckable())
            dialog.raw_button.setChecked(True)
            self.assertTrue(dialog.edit.isVisibleTo(dialog))
            dialog.raw_button.setChecked(False)
            self.assertFalse(dialog.edit.isVisibleTo(dialog))
        finally:
            dialog.close()

    def test_an_otp_can_be_added_to_the_body(self) -> None:
        from vault.ui import viewer

        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", self.BODY)
        try:
            self.assertIsNone(dialog.otp)
            self.assertTrue(dialog.add_otp_button.isVisibleTo(dialog))
            uri = "otpauth://totp/x?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
            self.assertTrue(dialog.add_otp(uri))
            self.assertIn("کد یکبارمصرف", dialog.edit.toPlainText())
            self.assertIn(uri, dialog.edit.toPlainText())
            self.assertIsNotNone(dialog.otp)
            self.assertTrue(dialog.otp_box.isVisibleTo(dialog))
            self.assertFalse(dialog.add_otp_button.isVisibleTo(dialog))
        finally:
            #: Adding the field makes the body dirty on purpose; a dirty editor asks before
            #: closing, and a modal question has no one to answer it in a headless test.
            dialog._dirty = False
            dialog.close()


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class SecretViewerOtpTest(unittest.TestCase):
    """The native viewer renders a live code for a credential body (desktop-only surface)."""

    BODY = (
        "# GitHub\n\nسایت: github.com | دسته: برنامه‌نویسی\n\n"
        "نام کاربری: demo\nگذرواژه: demo-pass\n"
        "کد یکبارمصرف (otp): otpauth://totp/github.com:demo"
        "?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=GitHub\n"
    )
    PLAIN_BODY = "# بانک نمونه\n\nسایت: bank.ir\n\nشماره کارت: 6037991234567890\n"

    @classmethod
    def setUpClass(cls) -> None:
        """Ensure a single offscreen QApplication exists and the fa catalogue is active."""
        from PySide6.QtWidgets import QApplication

        from vault.ui import i18n

        cls.app = QApplication.instance() or QApplication(["sv-viewer-otp"])
        i18n.set_language("fa")

    def test_live_code_countdown_and_copy(self) -> None:
        """The code comes from the RFC algorithm, the countdown tracks the step, copy is code-only."""
        from PySide6.QtGui import QGuiApplication

        from vault.ui import notifications, viewer

        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", self.BODY)
        try:
            dialog.refresh_otp(at=59)          # 8-digit vector 94287082 → 6 digits 287082
            self.assertEqual(dialog.otp_code.text(), "287 082")
            assert dialog.otp is not None
            self.assertEqual(dialog.otp.code, "287082")      # what the copy button puts out
            self.assertTrue(dialog.otp_box.isVisibleTo(dialog))
            self.assertEqual(dialog.otp_remaining.text(), "1 ثانیه مانده")
            self.assertEqual(dialog.otp_bar.maximum(), 30)
            self.assertEqual(dialog.otp_bar.value(), 1)
            self.assertTrue(dialog.otp_code.layoutDirection().name == "LeftToRight")

            dialog.refresh_otp(at=60)          # next step: a different code, full countdown
            self.assertNotEqual(dialog.otp_code.text(), "287 082")
            self.assertEqual(dialog.otp_bar.value(), 30)

            dialog.copy_otp()
            self.assertEqual(QGuiApplication.clipboard().text(), dialog.otp_code.text().replace(" ", ""))
            self.assertIn(dialog.path, notifications.recent()[-1]["body"])
            self.assertNotIn(dialog.otp_code.text(), notifications.recent()[-1]["body"])
            self.assertFalse(viewer.uses_web_engine)
        finally:
            dialog.close()

    def test_body_without_otp_shows_no_row(self) -> None:
        """A card entry has nothing to count down, and offers the card's own copy buttons."""
        from vault.ui import viewer

        dialog = viewer.SecretViewer(None, "/رمزها/بانک/bank.md", self.PLAIN_BODY)
        try:
            self.assertIsNone(dialog.otp)
            self.assertFalse(dialog.otp_box.isVisibleTo(dialog))
            # A card number is neither a user name nor a password, so those two stay hidden —
            # but the card row is exactly what a payment form needs, so it is shown.
            self.assertTrue(dialog.field_actions.isVisibleTo(dialog))
            self.assertTrue(dialog.copy_card_button.isVisibleTo(dialog))
            self.assertFalse(dialog.copy_username_button.isVisibleTo(dialog))
            self.assertFalse(dialog.copy_password_button.isVisibleTo(dialog))
        finally:
            dialog.close()

    def test_username_and_password_copy_buttons(self) -> None:
        """Each field gets its own copy button and copies only that value."""
        from PySide6.QtGui import QGuiApplication

        from vault.ui import notifications, viewer

        dialog = viewer.SecretViewer(None, "/رمزها/گیت‌هاب/github.com.md", self.BODY)
        try:
            self.assertTrue(dialog.field_actions.isVisibleTo(dialog))
            self.assertTrue(dialog.copy_username_button.isVisibleTo(dialog))
            self.assertTrue(dialog.copy_password_button.isVisibleTo(dialog))
            self.assertEqual(dialog.copy_username_button.text(), "رونوشت نام کاربری")
            self.assertEqual(dialog.copy_password_button.text(), "رونوشت رمز عبور")

            dialog.copy_username()
            self.assertEqual(QGuiApplication.clipboard().text(), "demo")
            dialog.copy_password()
            self.assertEqual(QGuiApplication.clipboard().text(), "demo-pass")

            # The notice names the file and the field, never the value.
            body = notifications.recent()[-1]["body"]
            self.assertIn(dialog.path, body)
            self.assertNotIn("demo-pass", body)

            recorded = viewer.open_viewer(None, dialog.path, self.BODY)
            try:
                self.assertEqual(
                    viewer.last_actions, {"username": True, "password": True, "otp": True}
                )
            finally:
                recorded.close()
        finally:
            dialog.close()

    def test_field_buttons_absent_for_a_plain_note(self) -> None:
        """A note with no credential fields offers no copy button at all."""
        from vault.ui import viewer

        dialog = viewer.open_viewer(None, "/memory/dream.md", "# رویا\n\nمتن ساده\n")
        try:
            self.assertFalse(dialog.field_actions.isVisibleTo(dialog))
            self.assertEqual(viewer.last_actions, {"username": False, "password": False, "otp": False})
        finally:
            dialog.close()

    def test_backup_code_is_shown_without_a_countdown(self) -> None:
        """A pasted code is displayed as-is, with the static hint and no progress bar."""
        from vault.ui import viewer

        body = self.BODY.replace(
            "otpauth://totp/github.com:demo?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=GitHub",
            "987654",
        )
        dialog = viewer.SecretViewer(None, "/x/backup.md", body)
        try:
            self.assertIsNotNone(dialog.otp)
            self.assertFalse(dialog.otp.live)
            self.assertEqual(dialog.otp_code.text(), "987654")
            self.assertFalse(dialog.otp_bar.isVisibleTo(dialog))
            self.assertEqual(dialog.otp_remaining.text(), "کد پشتیبان (بدون شمارش)")
        finally:
            dialog.close()

    def test_open_viewer_records_the_code_for_the_self_test(self) -> None:
        """``open_viewer`` records a seed-free descriptor (the code, never the secret)."""
        from vault.ui import viewer

        dialog = viewer.open_viewer(None, "/x/demo.md", self.BODY)
        try:
            recorded = viewer.last_otp
            self.assertIsNotNone(recorded)
            assert recorded is not None
            self.assertEqual(len(recorded["code"]), 6)
            self.assertTrue(recorded["live"])
            self.assertNotIn("secret", recorded)
            self.assertNotIn("GEZDGNBVGY3TQOJQ", str(recorded))
        finally:
            dialog.close()

    def test_secret_viewer_editing_and_saving(self) -> None:
        """SecretViewer is editable, tracks dirty state and saves back."""
        from vault.ui import viewer

        saved_path = None
        saved_text = None

        def on_save(path: str, text: str) -> None:
            nonlocal saved_path, saved_text
            saved_path = path
            saved_text = text

        dialog = viewer.SecretViewer(
            None, "/secrets/creds.md", "password: old_pass", on_save=on_save
        )
        try:
            self.assertFalse(dialog.edit.isReadOnly())
            self.assertFalse(dialog._dirty)
            self.assertFalse(dialog.save_button.isEnabled())

            dialog.edit.setPlainText("password: new_pass\nusername: maxv")
            self.assertTrue(dialog._dirty)
            self.assertTrue(dialog.save_button.isEnabled())
            self.assertIn("*", dialog.windowTitle())

            # Live parsing should update the username and password copy buttons
            self.assertTrue(dialog.copy_username_button.isVisibleTo(dialog))
            self.assertTrue(dialog.copy_password_button.isVisibleTo(dialog))
            self.assertEqual(dialog.password, "new_pass")
            self.assertEqual(dialog.username, "maxv")

            # Save
            self.assertTrue(dialog.save())
            self.assertEqual(saved_path, "/secrets/creds.md")
            self.assertEqual(saved_text, "password: new_pass\nusername: maxv")
            self.assertFalse(dialog._dirty)
            self.assertFalse(dialog.save_button.isEnabled())
            self.assertNotIn("*", dialog.windowTitle())
            self.assertEqual(viewer.last_text, "password: new_pass\nusername: maxv")
        finally:
            dialog.close()


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class JournalSyncThreadTest(unittest.TestCase):
    """One multi-device sync slice must run off the GUI thread, not in the event loop."""

    @classmethod
    def setUpClass(cls) -> None:
        """Ensure a single offscreen QApplication exists."""
        from PySide6.QtWidgets import QApplication

        cls.app = QApplication.instance() or QApplication(["sv-journal-thread"])

    def test_slice_is_handed_to_a_worker_thread(self) -> None:
        """Pressing the menu returns at once; the S3 slice is executed by a worker.

        Regression: ``_journal_sync_step`` used to dispatch ``vault.sync_journal`` from the
        QTimer slot, so every S3 round-trip (2-3 s each on a slow link, 30 per slice) ran in
        the event loop and the window stopped painting.
        """
        import tempfile
        import threading
        import time
        from pathlib import Path

        from vault.ui.app import JOURNAL_SYNC_STEP, VaultApplication

        seen: dict[str, object] = {}

        class FakeSession:
            """Stands in for VaultSession: records which thread ran the slice."""

            is_locked = False

            def sync_journal(self, *, max_ops: int | None = None, progress=None) -> dict:
                seen["thread"] = threading.current_thread().name
                seen["main"] = threading.current_thread() is threading.main_thread()
                seen["max_ops"] = max_ops
                seen["progress"] = callable(progress)
                if callable(progress):
                    progress("push", 1, 1)
                time.sleep(0.2)
                return {"pushed": 1, "applied": 0, "conflicts": 0, "pending": 0, "more": False}

        class FakeService:
            """The old code path dispatched through the service; keep it working for the test."""

            def __init__(self, session: FakeSession) -> None:
                self.session = session

            def dispatch(self, method: str, params: dict, *, role: str, session_id: str) -> dict:
                seen["service"] = True
                return {"result": self.session.sync_journal(max_ops=params.get("max_ops"))}

        session = FakeSession()
        controller = VaultApplication(
            self.app,
            home=Path(tempfile.mkdtemp(prefix="sv-jsync-")),
            no_tray=True,
            self_test=True,
        )
        try:
            controller.session = session
            controller.service = FakeService(session)
            controller._journal_sync = {
                "pushed": 0,
                "applied": 0,
                "conflicts": 0,
                "pending": 0,
                "more": True,
            }
            started = time.monotonic()
            state = controller._journal_progress_state
            controller._journal_sync_step()
            self.assertLess(time.monotonic() - started, 0.1, "the GUI thread must not wait")
            self.assertTrue(controller._journal_busy)
            deadline = time.monotonic() + 5
            while controller._journal_sync is not None and time.monotonic() < deadline:
                self.app.processEvents()
                time.sleep(0.01)
            self.assertEqual(seen.get("max_ops"), JOURNAL_SYNC_STEP)
            self.assertTrue(seen.get("progress"), "the slice must be given a progress sink")
            self.assertEqual(
                state.get("phase"), "push", "the counters the bar reads are written by the worker"
            )
            self.assertTrue(seen.get("thread"), "the slice never ran")
            self.assertFalse(seen.get("main"), "the slice ran on the GUI thread")
            self.assertIsNone(controller._journal_sync)
            self.assertFalse(controller._journal_busy)
        finally:
            controller.shutdown()


if __name__ == "__main__":
    unittest.main()
