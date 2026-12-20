"""The desktop window: the web UI, hosted in Qt (SPEC/03 §1).

The page in ``src/vault/webui`` is the *only* interface. It is served over the ``vault://app``
scheme (no port, no token) with the API bridged in-process; the window keeps the few things a
page cannot do — the system tray, the secret viewer page, the native image viewer, settings and
import dialogs, the menu bar and its shortcuts, the geometry.

Secret content never enters this window: ``vault.read_file``/``vault.read_secret`` refuse the
``secret``/``secretfile`` levels here (see ``LocalAPI``), and the page asks for the shell's
separate viewer document instead (``native("open", …)``).
"""

from __future__ import annotations

import json
import logging
import platform
from pathlib import Path
from typing import Any, Callable

from PySide6.QtCore import QByteArray, QEvent, QTimer, QUrl, Signal, Qt
from PySide6.QtGui import QAction, QColor, QGuiApplication, QIcon, QImage, QKeySequence
from PySide6.QtWebChannel import QWebChannel
from PySide6.QtWebEngineCore import (
    QWebEnginePage,
    QWebEngineProfile,
    QWebEngineSettings,
    QWebEngineUrlRequestInfo,
    QWebEngineUrlRequestInterceptor,
)
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import (
    QFileDialog,
    QMainWindow,
    QMessageBox,
    QStatusBar,
)

from .. import __version__
from ..config import app_paths, user_state_dir
from ..util import normalize_logical_path
from ..ui import i18n, notifications, theme
from . import scheme
from .bridge import VaultBridge
from .localapi import LocalAPI

LOG = logging.getLogger(__name__)

#: Base URL of the embedded page.
APP_URL = "vault://app/index.html"

#: Preferences key for the window geometry in ``ui.json``.
GEOMETRY_KEY = "shell_geometry"

#: Preferences key for "no system title bar" in ``ui.json`` (on by default: the page draws the
#: window, as in the other desktop apps). Settings → General turns it off.
FRAMELESS_KEY = "frameless"

#: Corner radius of the frameless window, in CSS pixels. The page rounds itself with it.
WINDOW_RADIUS = 12

#: File-dialog filters for downloads made from the page.
DOWNLOAD_FILTER = "All files (*)"


def _pyside_version() -> str:
    """Return the Qt binding's version for the About page."""
    try:
        import PySide6

        return str(PySide6.__version__)
    except Exception:  # noqa: BLE001 - cosmetic
        return "?"


def _edge_flags(spec: str) -> Qt.Edge:
    """Turn ``"left top"`` (from the page) into the edges a system resize starts from."""
    flags = Qt.Edge(0)
    for name, edge in (
        ("left", Qt.Edge.LeftEdge),
        ("top", Qt.Edge.TopEdge),
        ("right", Qt.Edge.RightEdge),
        ("bottom", Qt.Edge.BottomEdge),
    ):
        if name in spec:
            flags |= edge
    return flags


class UrlGuard(QWebEngineUrlRequestInterceptor):
    """Block every request that is not served by us.

    The page renders vault notes, so a stray ``http(s)`` reference (a pasted image, a link) must
    never reach the network. Links still work because clicking one is handled by the page and
    opened in the system browser, which is a user action, not a subresource load.
    """

    ALLOWED = frozenset({"vault", "data", "blob", "about"})

    def interceptRequest(self, info: QWebEngineUrlRequestInfo) -> None:  # noqa: N802 - Qt API
        """Refuse anything outside the app's own scheme."""
        url = info.requestUrl()
        if url.scheme() not in self.ALLOWED:
            LOG.warning("blocked a non-local request from the shell: %s", url.toString())
            info.block(True)


class ShellPage(QWebEnginePage):
    """The page class that forwards console output to the app log."""

    def javaScriptConsoleMessage(  # noqa: N802 - Qt API
        self, level: Any, message: str, line: int, source: str
    ) -> None:
        """Keep page console output in the app log (never in a dialog)."""
        LOG.debug("page console (%s) %s:%s %s", level, source, line, message)


class ShellWindow(QMainWindow):
    """The embedded web UI plus the native shell around it."""

    #: Emitted from any thread with an API event; delivered to the page on the Qt thread.
    api_event = Signal(object)

    def __init__(self, controller: Any, parent: Any = None) -> None:
        """Build the window, the profile, the scheme handler and the bridge."""
        super().__init__(parent)
        self.controller = controller
        self._quitting = False
        #: No system title bar: the page draws the window (and its rounded corners) itself.
        self.frameless = bool(controller.config.data.get(FRAMELESS_KEY, True))
        self._current_path: str | None = None
        #: Built on the first settings-visit (the form lives in the page, its bridge lives here).
        self._settings_api: Any = None
        #: Last folder the page reported (used by "new note" from the menu/tray).
        self.current_folder = "/"
        self._downloads: dict[int, Any] = {}
        self.setWindowTitle(i18n.tr("app.title"))
        self.setWindowIcon(QIcon(str(app_paths().assets_dir / "icon.svg")))
        self.resize(1180, 820)

        self.api = LocalAPI(controller.service)
        self.api.attach_activity(controller.session)
        self.api.on_lock = lambda: QTimer.singleShot(0, controller.lock)
        self._build_web()
        self._build_menus()
        self.api_event.connect(self.bridge.push, Qt.ConnectionType.QueuedConnection)
        self.api.events.listener = self.api_event.emit
        self.restore_layout(controller.config.window)

    # ---------------------------------------------------------------------- web
    def _build_web(self) -> None:
        """Create the off-the-record profile, the guarded page and the channel."""
        self.view = QWebEngineView(self)
        profile = QWebEngineProfile(self.view)
        #: No disk storage: no HTTP cache, no cookies, no local storage for note content.
        profile.setHttpCacheType(QWebEngineProfile.HttpCacheType.NoCache)
        profile.setPersistentCookiesPolicy(
            QWebEngineProfile.PersistentCookiesPolicy.NoPersistentCookies
        )
        self.page = ShellPage(profile, self.view)
        self.view.setPage(self.page)
        self.setCentralWidget(self.view)
        #: A renderer that dies (Chromium out-of-memory, a GPU/sandbox failure) leaves the window
        #: black with nothing in any log — and, under ``pythonw.exe``, not even a stderr line.
        if hasattr(self.page, "renderProcessTerminated"):
            self.page.renderProcessTerminated.connect(self._on_renderer_terminated)

        settings = self.page.settings()
        settings.setAttribute(QWebEngineSettings.WebAttribute.LocalContentCanAccessRemoteUrls, False)
        settings.setAttribute(QWebEngineSettings.WebAttribute.LocalContentCanAccessFileUrls, False)
        settings.setAttribute(QWebEngineSettings.WebAttribute.JavascriptCanOpenWindows, False)
        settings.setAttribute(QWebEngineSettings.WebAttribute.PluginsEnabled, False)

        self._guard = UrlGuard(self)
        profile.setUrlRequestInterceptor(self._guard)
        self._scheme = scheme.install(profile, self.api)
        profile.downloadRequested.connect(self._on_download)
        self.page.printRequested.connect(self._on_print_requested)

        #: Frameless or not decides whether anything may paint behind the page (see
        #: ``_apply_chrome``); the theme colour is re-applied there too, on every theme change.
        self._apply_chrome()

        self.bridge = VaultBridge(self.api, self._native, self)
        self.channel = QWebChannel(self.page)
        self.channel.registerObject("vault", self.bridge)
        self.page.setWebChannel(self.channel)

        self.setStatusBar(QStatusBar(self))
        self.statusBar().setVisible(False)
        self.page.loadFinished.connect(self._on_loaded)
        #: A dirty editor is the page's own state; the shell polls it so closing the window can
        #: ask before throwing the text away.
        self.page_dirty = False
        self._dirty_timer = QTimer(self)
        self._dirty_timer.setInterval(1500)
        self._dirty_timer.timeout.connect(self._poll_dirty)
        self._dirty_timer.start()

    def load(self) -> None:
        """Load the embedded page."""
        self.view.load(QUrl(APP_URL))

    def set_font(self, family: str) -> None:
        """Apply the interface font chosen in Settings to the page."""
        self._js(
            "window.vaultShellApp && window.vaultShellApp.setFont(%s)" % json.dumps(family or "")
        )

    def set_icon_set(self, name: str) -> str:
        """Apply the icon set the settings page chose (a page preference, kept in ui.json)."""
        chosen = name if name in ("line", "bold", "duotone") else "line"
        self._js("window.vaultShellApp && window.vaultShellApp.setIconSet(%s)" % json.dumps(chosen))
        return chosen

    def set_appearance(self, preset: str, accent: str) -> None:
        """Apply the saved theme preset and accent color to the page."""
        self._js(
            "window.vaultShellApp && window.vaultShellApp.setAppearance(%s, %s)"
            % (json.dumps(preset or "obsidian"), json.dumps(accent or "cobalt"))
        )

    def set_calendar(self, mode: str) -> None:
        """Apply the application's calendar choice to the page."""
        self._js(
            "window.vaultShellApp && window.vaultShellApp.setCalendar(%s)" % json.dumps(mode)
        )

    def _on_renderer_terminated(self, status: Any, code: int) -> None:
        """Log a dead render process and give the page one chance to come back.

        Without this the window is simply blank: the page is gone, so every ``runJavaScript``
        silently does nothing and the user reads it as a crash or a freeze.
        """
        LOG.error(
            "the shell page's render process terminated (status=%s code=%s)", status, code
        )
        attempts = getattr(self, "_renderer_restarts", 0)
        if attempts >= 2:
            return
        self._renderer_restarts = attempts + 1
        self.page_dirty = False
        QTimer.singleShot(200, self.view.reload)

    def _on_loaded(self, ok: bool) -> None:
        """Report a page that failed to load instead of showing an empty window."""
        if not ok:
            LOG.error("the shell page failed to load: %s", APP_URL)
            QMessageBox.critical(
                self,
                i18n.tr("app.title"),
                i18n.tr("web.reason_no_start"),
            )
            return
        self.page.runJavaScript(
            "window.vaultShellApp && window.vaultShellApp.setTheme(%s)"
            % json.dumps("dark" if theme.is_dark() else "light")
        )
        #: Language and calendar live in the app's settings dialog now, not in the page header.
        self.page.runJavaScript(
            "window.vaultShellApp && window.vaultShellApp.setLanguage(%s)"
            % json.dumps(i18n.lang)
        )
        preference = getattr(self.controller, "calendar_preference", None)
        if callable(preference):
            self.set_calendar(preference())
        font = getattr(self.controller, "font_preference", None)
        if callable(font):
            self.set_font(font())
        #: The editor mode the user last chose (the page's own storage does not survive restarts).
        visual = bool((self.controller.config.data.get("visual") or False))
        self._js(
            "window.vaultShellApp && window.vaultShellApp.setVisualEditorDefault(%s)"
            % ("true" if visual else "false")
        )
        preview = (self.controller.config.data.get("preview") or {})
        self.page.runJavaScript(
            "window.vaultShellApp && window.vaultShellApp.setPreviewPrefs(%s, %s, %s, %s, %s, %s)"
            % (
                "true" if preview.get("open", True) else "false",
                int(preview.get("width") or 0),
                int(preview.get("noteHeight") or 0),
                "true" if preview.get("sidebarPinned", True) else "false",
                "true" if preview.get("pinned", True) else "false",
                "true" if preview.get("sidebarCollapsed", False) else "false",
            )
        )
        self.set_icon_set(str(self.controller.config.data.get("icon_set", "line")))
        self.set_appearance(
            str(self.controller.config.data.get("theme_preset", "obsidian") or "obsidian"),
            str(self.controller.config.data.get("accent", "cobalt") or "cobalt"),
        )
        self._push_chrome()

    def _poll_dirty(self) -> None:
        """Keep the page's unsaved-changes flag in sync (closing the window must ask)."""
        try:
            self.page.runJavaScript(
                "window.vaultShellApp ? !!window.vaultShellApp.isDirty() : false",
                self._set_dirty,
            )
        except Exception:  # noqa: BLE001 - a closed page is not an error
            pass

    def _set_dirty(self, value: Any) -> None:
        """Store the page's dirty flag."""
        self.page_dirty = bool(value)

    def confirm_discard(self) -> bool:
        """Ask before losing unsaved text; True when it is fine to close."""
        if self._quitting or not self.page_dirty:
            return True
        choice = QMessageBox.question(
            self,
            i18n.tr("editor.unsaved_title"),
            i18n.tr("editor.unsaved_text"),
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )
        return choice == QMessageBox.StandardButton.Yes

    def _on_print_requested(self) -> None:
        """Print the page to a PDF and open it (QtWebEngine has no Chromium print dialog)."""
        import tempfile
        import time

        from PySide6.QtGui import QDesktopServices
        from PySide6.QtCore import QUrl as _QUrl

        target = Path(tempfile.gettempdir()) / f"secure-vault-{int(time.time())}.pdf"

        def done(data: Any) -> None:
            try:
                payload = bytes(data) if data is not None else b""
                target.write_bytes(payload)
                notifications.notify(
                    i18n.tr("web.print"),
                    str(target),
                    tray=self.controller.tray,
                )
                QDesktopServices.openUrl(_QUrl.fromLocalFile(str(target)))
            except Exception:  # noqa: BLE001 - a failed print must not crash the app
                LOG.exception("could not write the printed PDF")

        try:
            self.page.printToPdf(done)
        except Exception:  # noqa: BLE001
            LOG.exception("printToPdf failed")

    def push_event(self, event: dict[str, Any]) -> None:
        """Send one API-shaped event to the page (lock/unlock/activity)."""
        self.bridge.push(dict(event))

    # ------------------------------------------------------------------- native
    def _native(self, name: str, args: dict[str, Any]) -> Any:
        """Run one native action requested by the page."""
        if name == "window":
            return self._window_action(args)
        if name == "logs":
            return self._native_logs(args)
        if name in ("settings_state", "settings_save", "settings_action"):
            return self._native_settings(name, args)
        if name == "open":
            return self._native_open(str(args.get("path") or ""))
        if name == "folder":
            self.current_folder = str(args.get("path") or "/") or "/"
            return {"ok": True}
        if name == "language":
            lang = str(args.get("lang") or "")
            if lang:
                QTimer.singleShot(0, lambda: self.controller.set_language(lang))
            return {"ok": bool(lang)}
        if name == "theme":
            mode = str(args.get("theme") or "")
            if mode in ("dark", "light", "system"):
                QTimer.singleShot(0, lambda: self.controller.set_theme(mode))
            return {"ok": mode in ("dark", "light", "system")}
        if name == "appearance":
            preset = str(args.get("preset") or "")
            accent = str(args.get("accent") or "")
            if preset:
                self.controller.set_ui_option("theme_preset", preset)
            if accent:
                self.controller.set_ui_option("accent", accent)
            return {"ok": True}
        if name == "get_recents":
            items = self.controller.config.data.get("recents") or []
            if not isinstance(items, list):
                items = []
            return {"ok": True, "items": items[:30]}
        if name == "recents":
            items = args.get("items")
            if isinstance(items, list):
                clean = []
                for item in items[:30]:
                    if isinstance(item, dict) and isinstance(item.get("path"), str) and item["path"]:
                        clean.append({"path": item["path"], "ts": int(item.get("ts") or 0)})
                self.controller.config.data["recents"] = clean
                try:
                    self.controller.config.save()
                except Exception:  # noqa: BLE001 - persistence is best effort
                    pass
            return {"ok": True}
        if name == "visual":
            #: Remember the editor mode across restarts: the page profile keeps no storage.
            self.controller.config.data["visual"] = bool(args.get("on"))
            try:
                self.controller.config.save()
            except Exception:  # noqa: BLE001 - persistence is best effort
                pass
            return {"ok": True}
        if name == "copy_image":
            return self._copy_image(str(args.get("path") or ""))
        if name == "preview":
            #: The page's own storage is off-the-record (the shell profile keeps nothing), so the
            #: preview's state and width are remembered in ui.json.
            preview = self.controller.config.data.setdefault("preview", {})
            if "open" in args:
                preview["open"] = bool(args.get("open"))
            width = args.get("width")
            if isinstance(width, (int, float)) and width > 0:
                preview["width"] = int(width)
            note_height = args.get("noteHeight")
            if isinstance(note_height, (int, float)) and note_height > 0:
                preview["noteHeight"] = int(note_height)
            if isinstance(args.get("sidebarPinned"), bool):
                preview["sidebarPinned"] = bool(args.get("sidebarPinned"))
            if isinstance(args.get("pinned"), bool):
                preview["pinned"] = bool(args.get("pinned"))
            if isinstance(args.get("sidebarCollapsed"), bool):
                preview["sidebarCollapsed"] = bool(args.get("sidebarCollapsed"))
            try:
                self.controller.config.save()
            except Exception:  # noqa: BLE001 - persistence is best effort
                pass
            return {"ok": True}
        if name == "touch":
            session = getattr(self.controller, "session", None)
            if session is not None and not getattr(session, "is_locked", True):
                session.touch()
            return {"ok": True}
        if name == "new_note":
            QTimer.singleShot(0, self.controller.new_note)
            return {"ok": True}
        if name == "new_folder":
            QTimer.singleShot(0, self.controller.new_folder)
            return {"ok": True}
        if name == "quit":
            QTimer.singleShot(0, self.controller.quit)
            return {"ok": True}
        if name == "verify":
            QTimer.singleShot(0, self.controller.verify_integrity)
            return {"ok": True}
        if name == "semantic":
            QTimer.singleShot(0, self.controller.semantic_index_now)
            return {"ok": True}
        if name == "sync":
            QTimer.singleShot(0, self.controller.sync_now)
            return {"ok": True}
        if name == "conflicts":
            QTimer.singleShot(0, self.controller.show_conflicts)
            return {"ok": True}
        if name == "settings":
            QTimer.singleShot(0, self.controller.open_settings)
            return {"ok": True}
        if name == "import":
            QTimer.singleShot(0, self.controller.import_vault)
            return {"ok": True}
        if name == "about":
            #: The page draws its own About screen; it only needs the facts.
            return {
                "ok": True,
                "version": __version__,
                "python": platform.python_version(),
                "qt": _pyside_version(),
                "home": str(getattr(self.controller, "home", "") or ""),
            }
        if name in ("new_credential", "new_card"):
            creator = getattr(self.controller, name, None)
            if not callable(creator):
                return {"ok": False, "error": "unsupported"}
            values = dict(args or {})
            try:
                #: No fields means "ask the desktop dialog" (the tray and the native menu).
                path = creator(values or None)
            except Exception:  # noqa: BLE001 - report in the page, never crash the shell
                LOG.exception("could not create a %s entry", name)
                return {"ok": False, "error": "failed"}
            return {"ok": bool(path), "path": path or ""}
        if name == "log":
            QTimer.singleShot(0, self.controller.open_log_file)
            return {"ok": True}
        if name == "external":
            return {
                "ok": self.controller.open_in_text_editor(str(args.get("path") or ""))
            }
        if name == "versions":
            path = str(args.get("path") or "")
            QTimer.singleShot(0, lambda: self.controller.open_versions(path))
            return {"ok": True}
        if name == "conflicts":
            QTimer.singleShot(0, self.controller.show_conflicts)
            return {"ok": True}
        if name == "lock":
            QTimer.singleShot(0, self.controller.lock)
            return {"ok": True}
        if name == "notify":
            notifications.notify(
                str(args.get("title") or i18n.tr("app.title")),
                str(args.get("body") or ""),
                tray=self.controller.tray,
            )
            return {"ok": True}
        if name == "openUrl":
            url = str(args.get("url") or "")
            if url.startswith(("http://", "https://")):
                from PySide6.QtGui import QDesktopServices

                return {"ok": bool(QDesktopServices.openUrl(QUrl(url)))}
            return {"ok": False}
        return {"ok": False, "error": "unknown_action"}

    def _settings_bridge(self) -> Any:
        """The settings page's own bridge, reused: only its close()/window belong to a panel."""
        bridge = getattr(self, "_settings_api", None)
        if bridge is None:
            from .settingswindow import SettingsBridge

            bridge = SettingsBridge(self.controller, self)
            self._settings_api = bridge
        return bridge

    def _native_settings(self, name: str, args: dict[str, Any]) -> dict[str, Any]:
        """Answer the settings form hosted inside this page (settings.html in an iframe)."""
        bridge = self._settings_bridge()
        try:
            if name == "settings_state":
                return json.loads(bridge.state())
            if name == "settings_save":
                return json.loads(bridge.save(str(args.get("payload") or "{}")))
            return json.loads(
                bridge.action(str(args.get("name") or ""), str(args.get("args") or "{}"))
            )
        except Exception:  # noqa: BLE001 - report in the form, never crash the shell
            LOG.exception("the settings form failed (%s)", name)
            return {"ok": False, "error": "failed"}

    def show_settings(self) -> None:
        """Open the settings view in this page (the tray and the native menu land here too)."""
        self._js("window.vaultShellApp && window.vaultShellApp.openSettings()")

    def _native_logs(self, args: dict[str, Any]) -> dict[str, Any]:
        """Return the tail of one log file so the page can show it (the file stays native).

        The page has no filesystem access at all, so this is the only way to see the log inside the
        app; the level here is the app's own log, which the «open log file» action already exposes.
        """
        name = "daemon" if str(args.get("file") or "") == "daemon" else "gui"
        try:
            lines = max(50, min(5000, int(args.get("lines") or 500)))
        except (TypeError, ValueError):
            lines = 500
        path = user_state_dir() / f"{name}.log"
        try:
            with path.open("rb") as handle:
                handle.seek(0, 2)
                handle.seek(max(0, handle.tell() - 256 * 1024))
                chunk = handle.read().decode("utf-8", "replace")
        except OSError:
            return {"ok": False, "error": "missing"}
        return {"ok": True, "name": path.name, "text": "\n".join(chunk.splitlines()[-lines:])}

    def _native_open(self, path: str) -> dict[str, Any]:
        """Open ``path`` for the page: the native viewer for secret levels, the page otherwise."""
        if not path:
            return {"ok": False}
        verdict = self.controller.open_from_shell(path)
        return {"ok": verdict != "error", "handled": verdict == "native"}

    def _copy_image(self, path: str) -> dict[str, Any]:
        """Put one normal image from the vault on the system clipboard.

        The page's own `navigator.clipboard.write` is the first attempt; this is the fallback for
        the engine builds that refuse it. Only `normal` files are ever read: a secret level stays
        in the native viewer and never reaches the system clipboard through the page.
        """
        if not path:
            return {"ok": False}
        session = getattr(self.controller, "session", None)
        if session is None:
            return {"ok": False}
        try:
            # The page speaks API paths ("/assets/pin.png"); the core speaks logical ones.
            logical = normalize_logical_path(path.lstrip("/"))
            row = session.index.require_file(logical)
            if int(row["is_dir"]) or str(row["sensitivity"]) != "normal":
                return {"ok": False}
            data = session.read_file(logical, source="ui")
        except Exception:  # noqa: BLE001 - a copy that fails is a refused copy, not a crash
            LOG.warning("copy_image: could not read %s", path, exc_info=True)
            return {"ok": False}
        image = QImage.fromData(bytes(data))
        if image.isNull():
            return {"ok": False}
        QGuiApplication.clipboard().setImage(image)
        return {"ok": True}

    # ----------------------------------------------------------------- downloads
    def _on_download(self, item: Any) -> None:
        """Ask where to save a file the page downloaded, then accept it."""
        suggested = Path(item.downloadFileName() or "download")
        target, _ = QFileDialog.getSaveFileName(
            self, i18n.tr("web.download"), str(Path.home() / suggested.name), DOWNLOAD_FILTER
        )
        if not target:
            item.cancel()
            return
        item.setPath(target)
        self._downloads[id(item)] = item
        item.finished.connect(lambda: self._download_finished(item))
        item.accept()

    def _download_finished(self, item: Any) -> None:
        """Tell the user where the file went (or that it failed)."""
        self._downloads.pop(id(item), None)
        if item.isFinished() and not item.isCanceled():
            notifications.notify(
                i18n.tr("web.download"),
                str(item.path()),
                tray=self.controller.tray,
            )

    # --------------------------------------------------------------------- menus
    def _build_menus(self) -> None:
        """Build the menu bar (the page has no native menus of its own)."""
        self.actions: dict[str, QAction] = {}
        self._menus: dict[str, Any] = {}

        def add(menu: Any, name: str, key: str, slot: Callable[[], Any],
                shortcut: str | None = None) -> QAction:
            action = QAction(i18n.tr(key), self)
            if shortcut:
                action.setShortcut(QKeySequence(shortcut))
            action.triggered.connect(slot)
            menu.addAction(action)
            self.actions[name] = action
            return action

        file_menu = self.menuBar().addMenu(i18n.tr("menu.file"))
        self._menus["file"] = file_menu
        add(file_menu, "new_note", "menu.new_note", self.controller.new_note, "Ctrl+N")
        add(file_menu, "new_credential", "menu.new_credential", self.controller.new_credential)
        add(file_menu, "new_card", "menu.new_card", self.controller.new_card)
        add(file_menu, "new_folder", "menu.new_folder", self.controller.new_folder, "Ctrl+Shift+N")
        file_menu.addSeparator()
        add(file_menu, "import", "menu.import", self.controller.import_vault)
        add(file_menu, "settings", "menu.settings", self.controller.open_settings, "Ctrl+,")
        file_menu.addSeparator()
        add(file_menu, "lock", "menu.lock", self.controller.lock)
        add(file_menu, "quit", "menu.quit", self.controller.quit, "Ctrl+Q")

        edit_menu = self.menuBar().addMenu(i18n.tr("menu.edit"))
        self._menus["edit"] = edit_menu
        add(edit_menu, "find", "menu.find", self._show_search, "Ctrl+F")

        view_menu = self.menuBar().addMenu(i18n.tr("menu.view"))
        self._menus["view"] = view_menu
        add(view_menu, "refresh", "web.refresh", self.refresh, "Ctrl+R")

        tools_menu = self.menuBar().addMenu(i18n.tr("menu.tools"))
        self._menus["tools"] = tools_menu
        add(tools_menu, "verify", "menu.verify", self.controller.verify_integrity)
        add(tools_menu, "semantic_index", "menu.semantic_index", self.controller.semantic_index_now)
        add(tools_menu, "sync", "menu.sync", self.controller.sync_now)
        add(tools_menu, "conflicts", "menu.conflicts", self.controller.show_conflicts)

        help_menu = self.menuBar().addMenu(i18n.tr("menu.help"))
        self._menus["help"] = help_menu
        add(help_menu, "open_log", "menu.open_log", self.controller.open_log_file)
        add(help_menu, "about", "menu.about", self.controller.about)
        #: The menu bar itself is hidden: the page's header has the "menu" button now. The
        #: QActions (and their shortcuts) still live on the window.
        self.menuBar().setVisible(False)

    def _show_search(self) -> None:
        """Focus the page's search box."""
        self._js("window.vaultShellApp && window.vaultShellApp.focusSearch()")

    # -------------------------------------------------------------------- helpers
    def _js(self, script: str) -> None:
        """Run ``script`` in the page (never raises: the page may not be ready)."""
        try:
            self.page.runJavaScript(script)
        except Exception:  # noqa: BLE001 - a closed page is not an error
            pass

    def open_page(self, path: str) -> None:
        """Navigate the page to a note route (the page loads the content itself)."""
        self._current_path = path
        self._js("window.vaultShellApp && window.vaultShellApp.openPath(%s)" % json.dumps(path))

    def open_folder(self, path: str) -> None:
        """Navigate the page to a folder route."""
        self._js(
            "window.vaultShellApp && window.vaultShellApp.openFolder(%s)" % json.dumps(path)
        )

    def open_file(self, path: str) -> bool:
        """Open a file from the controller (menu, tray, search results)."""
        return bool(self.controller.open_path(path))

    def open_image(self, path: str, data: bytes, *, sensitivity: str = "normal",
                   note: str = "") -> None:
        """Show a picture in the native viewer (the same one the classic window uses)."""
        from ..ui import image_view

        previous = getattr(self, "image_viewer", None)
        if previous is not None:
            try:
                previous.close()
            except RuntimeError:  # noqa: BLE001 - already gone
                pass
        self.image_viewer = image_view.open_image(
            self, path, data, sensitivity=sensitivity, tray=self.controller.tray
        )
        if note:
            try:
                self.image_viewer.set_note(note)
            except Exception:  # noqa: BLE001 - a note is decorative
                pass

    def refresh(self) -> None:
        """Refresh the page's index and status line."""
        self._js("window.vaultShellApp && window.vaultShellApp.refresh()")

    def refresh_status(self) -> None:
        """Refresh the page's status line."""
        self._js("window.vaultShellApp && window.vaultShellApp.status()")

    def set_current_path(self, path: str | None) -> None:
        """Remember the file the user is looking at."""
        self._current_path = path

    def set_last_read(self, event: dict) -> None:
        """A read event changes nothing visual here (the page has its own activity banner)."""
        return

    def show_search(self) -> None:
        """Focus the search box."""
        self._show_search()

    def show_panel(self, name: str) -> None:
        """The page has no docks; keep the controller's calls harmless."""
        return

    def refresh_theme(self) -> None:
        """Apply the application theme to the page **and the native surface around it**."""
        self._apply_chrome()
        menu = self.menuBar()
        if menu is not None:
            menu.setAutoFillBackground(True)
            menu.update()
        self._js(
            "window.vaultShellApp && window.vaultShellApp.setTheme(%s)"
            % json.dumps("dark" if theme.is_dark() else "light")
        )

    def retranslate(self) -> None:
        """Re-apply the language to the menus and the page."""
        self.setWindowTitle(i18n.tr("app.title"))
        titles = {"file": "menu.file", "edit": "menu.edit", "view": "menu.view",
                  "tools": "menu.tools", "help": "menu.help"}
        for name, key in titles.items():
            menu = self._menus.get(name)
            if menu is not None:
                menu.setTitle(i18n.tr(key))
        labels = {
            "new_note": "menu.new_note",
            "new_credential": "menu.new_credential",
            "new_card": "menu.new_card",
            "new_folder": "menu.new_folder",
            "import": "menu.import",
            "settings": "menu.settings",
            "lock": "menu.lock",
            "quit": "menu.quit",
            "find": "menu.find",
            "refresh": "web.refresh",
            "verify": "menu.verify",
            "semantic_index": "menu.semantic_index",
            "sync": "menu.sync",
            "conflicts": "menu.conflicts",
            "open_log": "menu.open_log",
            "about": "menu.about",
        }
        for name, key in labels.items():
            action = self.actions.get(name)
            if action is not None:
                action.setText(i18n.tr(key))
        self._js(
            "window.vaultShellApp && window.vaultShellApp.setLanguage(%s)"
            % json.dumps(i18n.lang)
        )

    # ------------------------------------------------------------------- layout
    def save_layout(self) -> None:
        """Persist the window geometry into ``ui.json``."""
        try:
            config = getattr(self.controller, "config", None)
            if config is None:
                return
            data = dict(config.window or {})
            data[GEOMETRY_KEY] = bytes(self.saveGeometry().toBase64()).decode("ascii")
            config.window = data
            config.save()
        except Exception:  # noqa: BLE001 - persistence is best effort
            pass

    def restore_layout(self, saved: Any) -> bool:
        """Restore the remembered geometry."""
        if not isinstance(saved, dict):
            return False
        raw = saved.get(GEOMETRY_KEY)
        if not isinstance(raw, str) or not raw:
            return False
        try:
            return bool(self.restoreGeometry(QByteArray.fromBase64(raw.encode("ascii"))))
        except Exception:  # noqa: BLE001 - a corrupt geometry is not fatal
            return False

    # --------------------------------------------------------------------- chrome
    def _apply_chrome(self) -> None:
        """Pick the OS frame or the frameless card: flags, transparency, page background."""
        if bool(self.windowFlags() & Qt.WindowType.FramelessWindowHint) != self.frameless:
            #: Changing a window flag recreates the native window and hides it, so only when it
            #: really differs (``refresh_theme`` calls this on every theme change).
            self.setWindowFlag(Qt.WindowType.FramelessWindowHint, self.frameless)
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground, self.frameless)
        #: Frameless: nothing paints behind the page. The rounding is the page's own CSS radius,
        #: so the corners are only round where the window itself is transparent. With the OS
        #: frame the page is the theme colour instead — a transparent page there shows whatever
        #: the window painted at construction (a dark band survived a switch to light).
        background = "transparent" if self.frameless else theme.colors().get("bg", "#17181c")
        self.setStyleSheet(f"QMainWindow {{ background: {background}; }}")
        try:
            self.page.setBackgroundColor(
                QColor(Qt.GlobalColor.transparent) if self.frameless else QColor(background)
            )
        except Exception:  # noqa: BLE001 - cosmetic
            pass

    def apply_chrome(self) -> None:
        """Switch the frame from Settings, without a restart."""
        self.frameless = bool(self.controller.config.data.get(FRAMELESS_KEY, True))
        maximized = self.isMaximized()
        self._apply_chrome()
        if self.isVisible():
            self.show()  # the new flags only take effect on the next show
            if maximized:
                self.showMaximized()
        self._push_chrome()

    def _push_chrome(self) -> None:
        """Tell the page it draws the window itself (radius in CSS) and whether it is maximized."""
        self._js(
            "window.vaultShellChrome && window.vaultShellChrome.apply(%s)"
            % json.dumps(
                {
                    "frameless": self.frameless,
                    "maximized": self.isMaximized(),
                    "radius": WINDOW_RADIUS,
                }
            )
        )

    def _window_action(self, args: dict[str, Any]) -> dict[str, Any]:
        """Move, resize, minimize, maximize or close the window for the page's title strip.

        The page is the only thing that sees the mouse, so dragging is started from the page:
        ``startSystemMove``/``startSystemResize`` hand the drag to the compositor, which is also
        the only way a Wayland client may move itself.
        """
        action = str(args.get("action") or "")
        handle = self.windowHandle()
        if action == "move" and handle is not None:
            handle.startSystemMove()
        elif action == "resize" and handle is not None:
            edges = _edge_flags(str(args.get("edges") or ""))
            if edges:
                handle.startSystemResize(edges)
        elif action == "minimize":
            self.showMinimized()
        elif action == "maximize":
            self.showNormal() if self.isMaximized() else self.showMaximized()
        elif action == "close":
            self.close()
        else:
            return {"ok": False}
        return {"ok": True}

    def changeEvent(self, event: Any) -> None:  # noqa: N802 - Qt API
        """Keep the page's maximize button in step with the window state."""
        if event.type() == QEvent.Type.WindowStateChange and getattr(self, "page", None) is not None:
            self._push_chrome()
        super().changeEvent(event)

    # --------------------------------------------------------------------- close
    def hideEvent(self, event: Any) -> None:  # noqa: N802 - Qt API
        """Remember the geometry whenever the window goes away."""
        self.save_layout()
        super().hideEvent(event)

    def set_quitting(self, quitting: bool) -> None:
        """Mark that the app is quitting (so close is not a hide-to-tray)."""
        self._quitting = bool(quitting)

    def closeEvent(self, event: Any) -> None:  # noqa: N802 - Qt API
        """Hide to the tray unless the app is quitting."""
        if not self.confirm_discard():
            event.ignore()
            return
        if not self._quitting and self.controller.tray_available():
            self.hide()
            event.ignore()
            return
        event.accept()

    def shutdown(self) -> None:
        """Release the page and the profile before the application quits.

        QtWebEngine warns (and can crash on teardown) when a profile is destroyed while its page
        still exists, so the page is deleted explicitly here rather than left to the interpreter.
        """
        try:
            self.page.deleteLater()
            self.view.deleteLater()
            from PySide6.QtCore import QCoreApplication, QEvent

            QCoreApplication.sendPostedEvents(None, QEvent.Type.DeferredDelete)
        except Exception:  # noqa: BLE001 - teardown must never raise
            pass


__all__ = ["APP_URL", "ShellWindow", "UrlGuard"]
