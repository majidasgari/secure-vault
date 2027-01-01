"""Application controller and startup wiring (SPEC/03 §1, §2.5).

:class:`VaultApplication` owns the :class:`~vault.api.service.Service`, the socket
server, the windows, the tray and the auto-lock timer. All vault data operations go
through ``Service.dispatch(..., role="ui")``; the session object it is given is used
only for locking, the auto-lock clock and the agent secret-request flow.
"""

from __future__ import annotations

import base64
import json
import logging
import threading
import time
from pathlib import Path
from typing import Any, Callable
from urllib.parse import quote

from PySide6.QtCore import QObject, Qt, QTimer, QUrl, Signal
from PySide6.QtGui import QDesktopServices
from PySide6.QtWidgets import (
    QDialog,
    QLabel,
    QMessageBox,
    QProgressDialog,
    QPushButton,
    QVBoxLayout,
)

from .. import __version__
from ..api.service import ActivityFeed, Service
from ..api.socket_server import VaultSocketServer
from ..errors import AlreadyExists
from ..util import now_ms
from .import_vault import megabytes
from .conflicts_dialog import ConflictsDialog
from ..config import runtime_dir, user_config, user_state_dir
from ..core.meta import DEFAULT_IMPORT_MIRROR
from ..errors import Unauthorized, VaultError
from ..util import normalize_vault_path
from ..web.auth import TOKEN_FILENAME
from ..web.server import WebServer
from . import i18n, image_view, notif_icons, notifications, theme, viewer

LOG = logging.getLogger("vault.ui.app")

WEB_DEFAULTS: dict[str, Any] = {
    "enabled": True,
    "host": "127.0.0.1",
    "port": 8788,
    "allow_lan": False,
    "open_browser_on_start": False,
}
from .external import ExternalEditor
from .main_window import MainWindow
from .models import DataHub
from .settings_dialog import SettingsDialog
from .tray import TrayIcon
from .unlock import UnlockScreen
from .versions import VersionsDialog

AUTO_LOCK_TICK_MS = 1000
#: How long the automatic fingerprint scan waits after the unlock screen appears, so the
#: window is painted and focused before ``fprintd`` starts waiting for a finger.
AUTO_SCAN_DELAY_MS = 400
#: How long to wait before offering the sensor again after a scan nobody answered.
AUTO_SCAN_RETRY_MS = 2500
#: Scan outcomes that mean "the finger was not there / not recognised" rather than a real
#: error, so an automatic scan may simply wait again.
AUTO_SCAN_RETRY_REASONS = frozenset({"timeout", "no_match"})
#: How often the external-editor helper looks for changes to save back into the vault.
EXTERNAL_POLL_MS = 1500
#: How many journal ops one step of the multi-device sync publishes. The service lock is held for
#: the whole call, so a first push of thousands of ops runs in slices from the event loop instead of
#: freezing the window (and blocking every other call) for minutes.
JOURNAL_SYNC_STEP = 30
#: How often the multi-device sync's progress bar refreshes from the worker's counters.
JOURNAL_PROGRESS_POLL_MS = 250
#: How often the import dialog refreshes its percentage from the importer's progress state.
IMPORT_POLL_MS = 400
#: How often the GUI polls the background S3 sync job for progress.
SYNC_POLL_MS = 500

#: Importer phase name -> i18n key (used by the progress dialog).
_PHASE_KEYS = {
    "folders": "import.phase_folders",
    "notes": "import.phase_notes",
    "assets": "import.phase_assets",
    "strays": "import.phase_strays",
    "reindex": "import.phase_reindex",
}

#: Activity kind -> i18n key (a static table so no runtime-built key escapes the catalogue).
_ACTIVITY_KIND_KEYS = {
    "read": "web.activity_kind_read",
    "write": "web.activity_kind_write",
    "delete": "web.activity_kind_delete",
    "move": "web.activity_kind_move",
    "mkdir": "web.activity_kind_mkdir",
    "list": "web.activity_kind_list",
    "search": "web.activity_kind_search",
}


class ReindexProgress:
    """Adapts :meth:`VaultSession.reindex_search` progress to the import dialog's shape."""

    def __init__(self) -> None:
        """Start with an empty progress state."""
        self.progress: dict[str, Any] = {
            "phase": "reindex",
            "phase_done": 0,
            "phase_total": 0,
            "done": 0,
            "total": 0,
            "percent": 0,
            "finished": False,
        }

    def __call__(self, phase: str, done: int, total: int) -> None:
        """Record one tick (called from the worker thread)."""
        total = max(1, int(total))
        self.progress.update(
            phase=phase,
            phase_done=int(done),
            phase_total=total,
            done=int(done),
            total=total,
            percent=int(round(100.0 * done / total)),
        )


class SemanticProgress:
    """Adapts :meth:`VaultSession.index_semantics` progress to the progress dialog's shape."""

    def __init__(self) -> None:
        """Start with an empty progress state."""
        self.progress: dict[str, Any] = {
            "phase": "semantic",
            "phase_done": 0,
            "phase_total": 0,
            "done": 0,
            "total": 0,
            "percent": 0,
            "finished": False,
        }

    def __call__(self, done: int, total: int) -> None:
        """Record one tick (called from the worker thread)."""
        total = max(1, int(total))
        self.progress.update(
            phase="semantic",
            phase_done=int(done),
            phase_total=total,
            done=int(done),
            total=total,
            percent=int(round(100.0 * done / total)),
        )


def _format_duration(seconds: float) -> str:
    """Return a short, localized "time left" string."""
    total = int(max(0, round(seconds)))
    if total < 60:
        return i18n.tr("import.unit_seconds", count=total)
    minutes = int(round(total / 60))
    if minutes < 60:
        return i18n.tr("import.unit_minutes", count=minutes)
    return i18n.tr("import.unit_hours", count=int(round(minutes / 60)))


def error_message(exc: Exception) -> str:
    """Render a :class:`VaultError` as a translated message, never a traceback."""
    code = getattr(exc, "code", None)
    if isinstance(code, str):
        key = f"error.{code}"
        translated = i18n.tr(key)
        if not translated.startswith("\u27e6"):
            return translated
    return str(exc)


class SecretRequestDialog(QDialog):
    """The non-modal agent secret-request dialog (SPEC/03 §2.5)."""

    def __init__(
        self,
        parent: Any,
        request: dict,
        on_decision: Callable[[dict, bool], None],
    ) -> None:
        """Build the dialog for ``request`` and call ``on_decision`` when answered."""
        super().__init__(parent)
        self.request = request
        self._on_decision = on_decision
        self.setModal(False)
        path = "/" + str(request.get("path", "")).lstrip("/")
        #: A request that came from the browser is answered into that browser (its own view
        #: shows the text); an agent's request opens the native viewer here. Only the wording
        #: differs — the gate is the same dialog.
        self.from_web = str(request.get("origin") or "") == "web"
        #: An agent may ask for the text itself (``for_agent``): approving writes one short-
        #: lived temp copy it can read as a plain file, and the native viewer stays shut.
        self.for_agent = bool(request.get("for_agent"))

        layout = QVBoxLayout(self)
        if self.for_agent:
            message_key = "request.message_agent"
        elif self.from_web:
            message_key = "request.message_web"
        else:
            message_key = "request.message"
        self.message = QLabel(i18n.tr(message_key, path=path), self)
        self.message.setWordWrap(True)
        layout.addWidget(self.message)
        if self.for_agent:
            button_key = "request.show_agent"
        elif self.from_web:
            button_key = "request.show_web"
        else:
            button_key = "request.show_copy"
        self.show_button = QPushButton(i18n.tr(button_key), self)
        self.show_button.clicked.connect(lambda: self._decide(True))
        self.deny_button = QPushButton(i18n.tr("request.deny"), self)
        self.deny_button.clicked.connect(lambda: self._decide(False))
        layout.addWidget(self.show_button)
        layout.addWidget(self.deny_button)
        self.setWindowTitle(i18n.tr("request.title"))

    def _decide(self, approved: bool) -> None:
        """Forward the decision and close the dialog."""
        self._on_decision(self.request, approved)
        self.close()


class VaultApplication(QObject):
    """Owns the service, the socket server, the windows and the timers."""

    secret_requested = Signal(object)
    # Emitted from any thread with a metadata-only activity event (SPEC/09 §7).
    activity_reported = Signal(object)
    # Emitted from the importer worker thread with the report dict (SPEC/03 §4 Importer).
    import_finished = Signal(object)
    # Emitted from the reindex worker thread with the rebuild result.
    reindex_finished = Signal(object)
    # Emitted from the semantic-index worker thread with the ``indexed``/``skipped`` result.
    semantic_finished = Signal(object)
    # Emitted from the verify worker thread with ``{checked, bad}`` (or an error).
    verify_finished = Signal(object)
    # Emitted from the multi-device sync worker thread with one slice's counters (or an error).
    journal_sync_finished = Signal(object)
    # Emitted from the fingerprint worker thread with the scan outcome / payload.
    fingerprint_finished = Signal(object)

    def __init__(
        self,
        qapp: Any,
        *,
        home: Path,
        language: str = "fa",
        no_tray: bool = False,
        self_test: bool = False,
        ui_mode: str = "classic",
        session_loader: Callable[[Path], Any] | None = None,
        vault_creator: Callable[[Path, str], Any] | None = None,
        vault_importer: Callable[..., Any] | None = None,
        parent: Any = None,
    ) -> None:
        """Create the controller for ``home`` (no session yet).

        ``ui_mode`` picks the window: ``"shell"`` embeds the web UI in Qt (the default in the
        app), ``"classic"`` builds the widget window (kept for ``--classic`` and the self-test).
        """
        super().__init__(parent)
        self.qapp = qapp
        self.home = Path(home)
        self.no_tray = no_tray
        self.self_test = self_test
        self.ui_mode = "shell" if str(ui_mode) == "shell" else "classic"
        self._session_loader = session_loader
        self._vault_creator = vault_creator
        self._vault_importer = vault_importer
        self.config = user_config()
        self.language = language
        self.start_minimized = bool(self.config.data.get("start_minimized", False))
        # Appearance is a client preference: "system" follows the desktop, "dark"/"light"
        # force it (the desktop's scheme is not always reported to the process).
        theme.set_preference(self.config.data.get("theme", "system"))

        self.session: Any = None
        self.service: Service | None = None
        self.server: VaultSocketServer | None = None
        #: Why the daemon socket could not be started (shown once the tray exists).
        self.daemon_conflict: Exception | None = None
        #: Throttle for agent-access notifications: (source, kind, path) -> last ts.
        self._agent_notified: dict[tuple[str, str, str], int] = {}
        self.web: WebServer | None = None
        #: The add-on's loopback listener in shell mode (no page, no web token).
        self.bridge: WebServer | None = None
        self.web_conflict = False
        self.activity = ActivityFeed()
        self.hub = DataHub()
        self.window: MainWindow | None = None
        #: The shell's HTML secret viewer (kept alive so re-opening reuses its web view).
        self.shell_viewer: Any = None
        #: The shell's HTML settings page (same reason).
        self.shell_settings: Any = None
        self.unlock_screen: UnlockScreen | None = None
        #: Last quick-unlock state read for the unlock screen (sensor + record).
        self.quick_unlock_state: dict[str, Any] = {}
        #: The running fingerprint scan worker, if any (one scan at a time).
        self._fingerprint_worker: threading.Thread | None = None
        self.fingerprint_finished.connect(self._on_fingerprint_finished)
        self.tray: TrayIcon | None = None
        self.current_screen = "none"
        self.confirm_hook: Callable[[str, str], bool] | None = None
        self._secret_dialogs: list[SecretRequestDialog] = []
        # Joplin import (SPEC/03 §4 "Importer"): the report of the last run, exposed so the
        # smoke tests can assert the UI path without a modal dialog.
        self.last_import_report: dict[str, Any] | None = None
        self.last_import_mirror: str | None = None
        self.last_import_error: str | None = None
        self._external: ExternalEditor | None = None
        self._external_timer: QTimer | None = None
        self._web_error: str | None = None
        self._import_importer: Any | None = None
        self._import_timer: QTimer | None = None
        self._import_started_at: float = 0.0
        self._last_browser_open: tuple[str, float] = ("", 0.0)
        self.import_running = False
        self._import_progress: QProgressDialog | None = None
        # S3 sync runs in the core background thread; the GUI only polls its job state.
        #: The running multi-device sync (``pushed``/``applied``/``conflicts``) or None. It is driven
        #: from the event loop in slices, so a first push cannot freeze the window.
        self._journal_sync: dict[str, Any] | None = None
        #: True while a slice is running on its worker thread (one slice at a time).
        self._journal_busy = False
        #: Progress dialog + the counters the sync worker writes (``phase``/``done``/``total``).
        self._journal_progress: QProgressDialog | None = None
        self._journal_progress_timer: QTimer | None = None
        self._journal_progress_state: dict[str, Any] = {}
        #: Set by the dialog's Cancel button; the current slice finishes, the next one never starts.
        self._journal_cancel = False
        #: The running integrity check's progress dialog/timer (one at a time).
        self._verify_dialog: QProgressDialog | None = None
        self._verify_timer: QTimer | None = None
        self._journal_sync_timer = QTimer(self)
        self._journal_sync_timer.setSingleShot(True)
        self._journal_sync_timer.setInterval(0)
        self._journal_sync_timer.timeout.connect(self._journal_sync_step)
        self._sync_progress: QProgressDialog | None = None
        self._sync_timer: QTimer | None = None

        i18n.set_language(language)
        theme.apply(qapp, language)
        self.secret_requested.connect(self._show_secret_request)
        self.activity_reported.connect(self._handle_activity)
        self.import_finished.connect(self._on_import_finished)
        self.reindex_finished.connect(self._on_reindex_finished)
        self.semantic_finished.connect(self._on_semantic_finished)
        self.verify_finished.connect(self._on_verify_finished)
        self.journal_sync_finished.connect(self._on_journal_step_done)

        self._auto_lock_timer = QTimer(self)
        self._auto_lock_timer.setInterval(AUTO_LOCK_TICK_MS)
        self._auto_lock_timer.timeout.connect(self._auto_lock_tick)

        #: Single-shot timer that starts an automatic fingerprint scan (see `_arm_auto_scan`).
        self._auto_scan_timer = QTimer(self)
        self._auto_scan_timer.setSingleShot(True)
        self._auto_scan_timer.timeout.connect(self._auto_scan_fire)
        #: True while a scan is scheduled but has not started yet.
        self._auto_scan_armed = False
        #: Cancellation event of the running scan, if any (``fingerprint.verify``).
        self._fingerprint_cancel: threading.Event | None = None

    # ------------------------------------------------------------------ screen
    @property
    def vault_home(self) -> Path:
        """The active vault home directory."""
        if self.session is not None:
            return Path(self.session.home)
        return self.home

    def show_unlock(self, *, auto_scan: bool = True) -> UnlockScreen:
        """Create (once) and show the unlock screen.

        With ``auto_scan`` (the default) and quick unlock enabled, a fingerprint scan
        starts on its own shortly after the screen appears, so launching the app goes
        straight to "put your finger on the sensor".
        """
        if self.unlock_screen is None:
            self.unlock_screen = UnlockScreen()
            self.unlock_screen.unlock_requested.connect(self.unlock)
            self.unlock_screen.open_vault_requested.connect(self.choose_vault)
            self.unlock_screen.create_vault_requested.connect(self.create_vault)
            self.unlock_screen.import_vault_requested.connect(self.import_vault)
            self.unlock_screen.language_selected.connect(self.set_language)
            self.unlock_screen.fingerprint_requested.connect(self.unlock_with_fingerprint)
            self.unlock_screen.fingerprint_enable_requested.connect(
                self.enable_fingerprint_unlock
            )
            self.unlock_screen.password_edited.connect(self.cancel_fingerprint_scan)
        self.unlock_screen.set_vault_info(i18n.tr("app.title"), str(self.home))
        self.unlock_screen.set_language(self.language)
        self.refresh_fingerprint_state()
        if self.window is not None:
            self.window.hide()
        self.unlock_screen.show()
        self.current_screen = "unlock"
        if self.tray is not None:
            self.tray.set_locked(True)
        if auto_scan:
            self._arm_auto_scan(AUTO_SCAN_DELAY_MS)
        return self.unlock_screen

    def auto_scan_armed(self) -> bool:
        """True while an automatic fingerprint scan is scheduled (unlock screen waiting)."""
        return bool(self._auto_scan_armed)

    def _arm_auto_scan(self, delay_ms: int) -> bool:
        """Schedule an automatic scan when quick unlock is enabled and the screen shows."""
        state = self.quick_unlock_state or {}
        if not (state.get("available") and state.get("enabled")):
            return False
        if self.unlock_screen is None or not self.unlock_screen.isVisible():
            return False
        self._auto_scan_armed = True
        self._auto_scan_timer.start(max(0, int(delay_ms)))
        return True

    def cancel_auto_scan(self) -> None:
        """Stop waiting for a finger (the user is typing the password instead)."""
        self._auto_scan_timer.stop()
        self._auto_scan_armed = False

    def cancel_fingerprint_scan(self) -> None:
        """Stop waiting for a finger *and* end a running scan (its client is killed).

        Used when the user types the password instead, when the vault opens, and on
        shutdown — a scan that outlives the app would keep the sensor claimed.
        """
        self.cancel_auto_scan()
        cancel = self._fingerprint_cancel
        self._fingerprint_cancel = None
        if cancel is not None:
            cancel.set()

    def _auto_scan_fire(self) -> None:
        """Start the scheduled scan unless the user took over in the meantime."""
        self._auto_scan_armed = False
        if self.current_screen != "unlock" or self.unlock_screen is None:
            return
        if self.unlock_screen.password.text():
            return
        self.unlock_with_fingerprint(auto=True)

    def refresh_fingerprint_state(self) -> dict[str, Any]:
        """Read the quick-unlock state and push it into the unlock screen.

        Never raises: an uninitialised vault or a broken sensor simply reports an
        unavailable state, because the unlock screen must always be able to show up.
        """
        from ..core import fingerprint

        state: dict[str, Any] = {"available": False, "enabled": False, "reason": "error"}
        try:
            if self.session is not None and not self.session.is_locked:
                state = self.session.quick_unlock_status()
            else:
                state = fingerprint.quick_unlock_state(self.home)
        except Exception as exc:  # noqa: BLE001 - the screen must never fail to appear
            LOG.debug("quick unlock state unavailable: %s", exc)
        self.quick_unlock_state = dict(state)
        if self.unlock_screen is not None:
            self.unlock_screen.set_fingerprint_state(state)
        return state

    def attach_session(self, session: Any) -> MainWindow:
        """Bind ``session``, start the socket server and build the main window."""
        self.session = session
        self.home = Path(session.home)
        self.config.data["last_vault_home"] = str(self.home)
        try:
            self.config.save()
        except Exception:  # noqa: BLE001 - persistence is best effort
            pass
        session.data_changed = self.hub
        if self.service is None:
            self.service = Service(session, on_secret_request=self._on_secret_request)
            session.on_activity = self._on_activity
            self._start_server()
            # The standalone web UI existed for a browser tab. The desktop app now embeds the
            # same page in-process, so there is no web listener, no web token and no second UI
            # to keep in sync; only the classic widget window still offers it (--classic).
            # The browser *add-on* still needs a listener, though: a web extension can reach
            # nothing but HTTP, so the shell starts the bridge-only one.
            if self.ui_mode == "classic":
                self._start_web()
            else:
                self._start_browser_bridge()
        self._build_tray()
        self._build_main_window()
        self._sync_editor_web()
        self._auto_lock_timer.start()
        self.current_screen = "main"
        if self.tray is not None:
            self.tray.set_locked(False)
        return self.window  # type: ignore[return-value]

    def _build_main_window(self) -> None:
        """Create the main window once (the embedded web UI, or the classic widget window)."""
        if self.window is None:
            if self.ui_mode == "shell":
                from ..shell.window import ShellWindow

                self.window = ShellWindow(self)
                self.hub.subscribe(self.window.refresh)
                self.window.restore_layout(self.config.window)
                self.window.load()
            else:
                self.window = MainWindow(self)
                self.hub.subscribe(self.window.browser.refresh)
                self.hub.subscribe(self.window.log_panel.refresh_soon)
                self.window.editor.open_in_browser.connect(self.open_in_browser)
                self.window.editor.note_changed.connect(self.set_file_note)
                self.window.editor.history_requested.connect(self.open_versions)
                # The arrangement the user left behind (window geometry, the four panel docks and
                # which one is raised) is theirs: restore it before the window is shown.
                self.window.restore_layout(self.config.window)
            if self.start_minimized and self.tray_available():
                self.window.hide()
            else:
                self.window.show()
            return
        if self.ui_mode == "shell":
            # Re-unlocking starts the page clean: nothing secret was ever in its DOM, but a fresh
            # document is the simplest correct state after a lock.
            self.window.load()
        else:
            self.window.refresh()
        self.window.show()

    def _build_tray(self) -> None:
        """Create the tray icon when allowed and available."""
        if self.no_tray or self.tray is not None:
            return
        from ..config import app_paths

        self.tray = TrayIcon(
            icon_path=app_paths().assets_dir / "icon.svg",
            on_show=self._show_window,
            on_quit=self.quit,
        )
        self.tray.set_locked(not (self.session is None or self.session.is_locked))
        sync = self.sync_status()
        if self.tray.available:
            self.tray.set_sync_readonly(bool(sync.get("readonly")))
        if self.tray.available:
            self.tray.set_activity(self.activity.events())
        if self.daemon_conflict is not None:
            notifications.notify(
                i18n.tr("notification.daemon_conflict_title"),
                i18n.tr(
                    "notification.daemon_conflict_body",
                    socket=str(getattr(self.daemon_conflict, "details", {}).get("socket", "")),
                ),
                tray=self.tray,
            )

    def _show_window(self) -> None:
        """Bring the window the user needs to the front (unlock screen while locked)."""
        if self.current_screen == "unlock" and self.unlock_screen is not None:
            self.unlock_screen.show()
            self.unlock_screen.raise_()
            self.unlock_screen.activateWindow()
            return
        if self.window is not None:
            self.window.show()
            self.window.raise_()

    def _show_search(self) -> None:
        """Show the main window on the search panel and focus its box."""
        self._show_window()
        if self.window is not None:
            self.window.show_search()

    # ------------------------------------------------------------------ unlock
    def unlock(self, password: str) -> bool:
        """Unlock the vault, returning True on success."""
        if self.session is None:
            if self._session_loader is None:
                return False
            self.session = self._session_loader(self.home)
        try:
            self.session.unlock(password)
        except Unauthorized:
            if self.unlock_screen is not None:
                self.unlock_screen.notify_failure()
                self.unlock_screen.show_error(i18n.tr("unlock.wrong_password"))
            return False
        except VaultError as exc:
            if self.unlock_screen is not None:
                self.unlock_screen.show_error(error_message(exc))
            return False
        self._finish_unlock()
        return True

    def _finish_unlock(self) -> None:
        """Hide the unlock screen and attach the (now open) session."""
        self.cancel_fingerprint_scan()
        if self.unlock_screen is not None:
            self.unlock_screen.reset_failures()
            self.unlock_screen.set_fingerprint_busy(False)
            self.unlock_screen.hide()
        self.attach_session(self.session)

    # ------------------------------------------------------------- quick unlock
    def unlock_with_fingerprint(self, *, auto: bool = False) -> bool:
        """Run a fingerprint scan off the GUI thread; unlock the vault on a match.

        The password is never needed here: the wrapped master key is released by
        ``vault.core.fingerprint`` only after ``fprintd`` reports a match. ``auto`` marks a
        scan that started by itself when the unlock screen appeared (see
        :meth:`_arm_auto_scan`), so its result can quietly keep waiting instead of
        reporting a failure.
        """
        from ..core import fingerprint

        if self._fingerprint_worker is not None:
            return False
        if not (self.quick_unlock_state or {}).get("enabled"):
            if self.unlock_screen is not None:
                self.unlock_screen.show_error(i18n.tr("unlock.fingerprint_not_enabled"))
            return False
        self.cancel_auto_scan()          # a scan the user asked for replaces the wait
        self._start_fingerprint_worker(
            self._fingerprint_unlock_worker,
            {"action": "unlock", "fingerprint": fingerprint, "auto": auto},
        )
        return True

    def enable_fingerprint_unlock(self) -> bool:
        """Enable quick unlock from the unlock screen: typed password + one scan."""
        if self._fingerprint_worker is not None:
            return False
        password = self.unlock_screen.password.text() if self.unlock_screen is not None else ""
        if not password:
            if self.unlock_screen is not None:
                self.unlock_screen.show_error(i18n.tr("unlock.fingerprint_password_required"))
            return False
        from ..core import fingerprint

        self._start_fingerprint_worker(
            self._fingerprint_enable_worker,
            {"action": "enable", "fingerprint": fingerprint, "password": password},
        )
        return True

    def _start_fingerprint_worker(
        self, target: Callable[..., None], args: dict[str, Any]
    ) -> None:
        """Show the scanning state and run ``target`` in a daemon thread."""
        if self.unlock_screen is not None:
            self.unlock_screen.clear_error()
            self.unlock_screen.set_fingerprint_busy(True)
        cancel = threading.Event()
        args = dict(args)
        args["cancel"] = cancel
        self._fingerprint_cancel = cancel
        worker = threading.Thread(
            target=target, args=(args,), name="vault-fingerprint", daemon=True
        )
        self._fingerprint_worker = worker
        worker.start()

    def _fingerprint_unlock_worker(self, args: dict[str, Any]) -> None:
        """Scan a finger and unwrap the master key (worker thread)."""
        fingerprint = args["fingerprint"]
        payload: dict[str, Any] = {
            "action": "unlock",
            "ok": False,
            "reason": "error",
            "key": None,
            "auto": bool(args.get("auto")),
        }
        try:
            verification = fingerprint.verify(cancel=args.get("cancel"))
            payload["reason"] = verification.reason
            payload["message"] = verification.message
            payload["fingers"] = list(verification.fingers)
            if verification.matched:
                payload["key"] = fingerprint.release_master_key(self.home, verification)
                payload["ok"] = True
        except VaultError as exc:
            payload["reason"] = str(exc.details.get("reason") or exc.code)
            payload["message"] = error_message(exc)
        except Exception as exc:  # noqa: BLE001 - a scan must never crash the app
            payload["message"] = error_message(exc)
        self.fingerprint_finished.emit(payload)

    def _fingerprint_enable_worker(self, args: dict[str, Any]) -> None:
        """Verify the password, scan a finger and store the wrapped key (worker thread)."""
        fingerprint = args["fingerprint"]
        payload: dict[str, Any] = {
            "action": "enable",
            "ok": False,
            "unlocked": False,
            "reason": "error",
            "key": None,
        }
        session = self.session
        try:
            if session is None:
                session = self._session_loader(self.home) if self._session_loader else None
            if session is None:
                payload["reason"] = "no_session"
                self.fingerprint_finished.emit(payload)
                return
            if session.is_locked:
                session.unlock(args["password"])
            self.session = session
            payload["unlocked"] = True
            verification = fingerprint.verify(cancel=args.get("cancel"))
            payload["reason"] = verification.reason
            payload["message"] = verification.message
            payload["fingers"] = list(verification.fingers)
            if verification.matched:
                payload["state"] = session.quick_unlock_enable(verification)
                payload["ok"] = True
        except Unauthorized:
            payload["reason"] = "bad_password"
        except VaultError as exc:
            payload["reason"] = str(exc.details.get("reason") or exc.code)
            payload["message"] = error_message(exc)
        except Exception as exc:  # noqa: BLE001 - a scan must never crash the app
            payload["message"] = error_message(exc)
        self.fingerprint_finished.emit(payload)

    def _on_fingerprint_finished(self, payload: dict[str, Any]) -> None:
        """Handle a finished scan on the GUI thread (unlock, enable or explain)."""
        self._fingerprint_worker = None
        self._fingerprint_cancel = None
        action = str(payload.get("action") or "unlock")
        if action == "enable":
            self._on_fingerprint_enable_finished(payload)
            return
        if payload.get("ok") and payload.get("key") is not None:
            try:
                self._adopt_master_key(payload["key"])
            except Exception as exc:  # noqa: BLE001 - a slot must never leave the UI stuck
                LOG.exception("quick unlock failed unexpectedly")
                if self.unlock_screen is not None:
                    self.unlock_screen.set_fingerprint_busy(False, error_message(exc))
            return
        reason = str(payload.get("reason") or "error")
        # This result belongs to the scan that just finished, so any pending automatic
        # scan is superseded (the retry branch below decides whether to arm a new one).
        self._auto_scan_armed = False
        if payload.get("auto") and reason in AUTO_SCAN_RETRY_REASONS:
            # An automatic scan nobody answered: keep the sensor offered instead of
            # reporting a failure the user never caused.
            if self.unlock_screen is not None:
                self.unlock_screen.set_fingerprint_busy(
                    False, i18n.tr("unlock.fingerprint_scanning")
                )
            self._arm_auto_scan(AUTO_SCAN_RETRY_MS)
            return
        message = i18n.tr(
            "unlock.fingerprint_not_verified", reason=self._fingerprint_reason_text(reason)
        )
        if self.unlock_screen is not None:
            self.unlock_screen.set_fingerprint_busy(False, message)
        else:  # pragma: no cover - the screen exists whenever a scan can start
            LOG.warning("fingerprint scan failed (%s)", reason)

    def _on_fingerprint_enable_finished(self, payload: dict[str, Any]) -> None:
        """Finish the enable flow: open the vault, then report the scan outcome."""
        if payload.get("unlocked"):
            # The password was right, so the vault opens either way; only the stored
            # record depends on the scan.
            self._finish_unlock()
            self._log_unlock("vault.unlock", "allow")
        if payload.get("ok"):
            self.refresh_fingerprint_state()
            self._notify(i18n.tr("notification.fingerprint_enabled"))
            return
        reason = str(payload.get("reason") or "error")
        if reason == "bad_password":
            if self.unlock_screen is not None:
                self.unlock_screen.notify_failure()
                self.unlock_screen.set_fingerprint_busy(False)
                self.unlock_screen.show_error(i18n.tr("unlock.wrong_password"))
            return
        message = i18n.tr(
            "unlock.fingerprint_enable_failed", reason=self._fingerprint_reason_text(reason)
        )
        if self.unlock_screen is not None:
            self.unlock_screen.set_fingerprint_busy(False, message)
        self.refresh_fingerprint_state()
        if payload.get("unlocked"):
            self._notify(message)

    def _adopt_master_key(self, key: Any) -> bool:
        """Unlock the vault with a released master key (fingerprint quick unlock)."""
        from ..util import wipe

        if self.session is None:
            if self._session_loader is None:
                if self.unlock_screen is not None:
                    self.unlock_screen.set_fingerprint_busy(False)
                return False
            self.session = self._session_loader(self.home)
        try:
            self.session.unlock_with_master_key(key)
        except VaultError as exc:
            if self.unlock_screen is not None:
                self.unlock_screen.set_fingerprint_busy(False, error_message(exc))
            LOG.warning("quick unlock refused: %s", exc.code)
            return False
        except Exception as exc:  # noqa: BLE001 - unexpected failures must release the UI
            LOG.exception("quick unlock failed unexpectedly")
            if self.unlock_screen is not None:
                self.unlock_screen.set_fingerprint_busy(False, error_message(exc))
            return False
        finally:
            if isinstance(key, bytearray):
                wipe(key)
        self._finish_unlock()
        self._log_unlock("vault.quick_unlock", "allow", source="fingerprint")
        return True

    def _log_unlock(
        self, tool: str, outcome: str, *, source: str | None = None
    ) -> None:
        """Write one access-log row for an unlock that happened outside the service."""
        if self.service is None:
            return
        self.service._log(  # noqa: SLF001 - the service owns the access log
            role="ui",
            tool=tool,
            target=None,
            outcome=outcome,
            source=source or "ui",
        )

    def _notify(self, message: str) -> None:
        """Notify through the tray when there is one (no modal dialogs here)."""
        notifications.notify(i18n.tr("app.title"), message, tray=self.tray)

    @staticmethod
    def _fingerprint_reason_text(reason: str) -> str:
        """Translate a machine-readable scan reason for the user."""
        return i18n.reason_text(reason)

    def choose_vault(self) -> None:
        """Ask for another vault folder and switch to its unlock screen."""
        from PySide6.QtWidgets import QFileDialog

        chosen = QFileDialog.getExistingDirectory(
            self.unlock_screen, i18n.tr("unlock.open_another"), str(self.home)
        )
        if not chosen:
            return
        self.home = Path(chosen)
        self.session = None
        if self.unlock_screen is not None:
            self.unlock_screen.set_vault_info(i18n.tr("app.title"), str(self.home))
            self.unlock_screen.clear_error()
        self.refresh_fingerprint_state()

    def create_vault(self) -> None:
        """Open the new-vault wizard and create the vault on success."""
        from .new_vault import NewVaultDialog

        dialog = NewVaultDialog(self.unlock_screen)
        if dialog.exec() != QDialog.Accepted:
            return
        home, password, structure = dialog.values()
        if self._vault_creator is None:
            return
        try:
            session = self._vault_creator(home, password)
        except VaultError as exc:
            if self.unlock_screen is not None:
                self.unlock_screen.show_error(error_message(exc))
            return
        if structure:
            self._create_structure(session)
        self.session = session
        if self.unlock_screen is not None:
            self.unlock_screen.hide()
        self.attach_session(session)

    def local_vault_id(self) -> str:
        """Return the id of the vault already in :attr:`home` (``""`` when there is none)."""
        from ..core.session import VaultSession

        try:
            if not VaultSession.is_initialised(self.home):
                return ""
            return str(VaultSession(self.home).meta.vault_id or "")
        except Exception:  # noqa: BLE001 - an unreadable identity just means "no vault"
            return ""

    def import_vault(self) -> None:
        """Restore the vault that already lives in the bucket (the pull path).

        This is the counterpart of :meth:`create_vault`: instead of creating an empty vault
        and syncing it (which would push that vault's identity and empty index over the
        bucket's), it adopts the bucket's own ``.vault-meta.json``/``meta.sqlite``/
        ``secure.store`` and reuses every blob the local folder already holds.
        """
        from ..config import load_sync_config
        from ..core import remote_import
        from ..core.s3 import S3Client
        from ..core.session import VaultSession
        from .import_vault import ImportJob, ImportVaultDialog, progress_text

        dialog = ImportVaultDialog(
            self.unlock_screen,
            home=self.home,
            credentials=load_sync_config(),
            existing_vault_id=self.local_vault_id(),
        )
        if dialog.exec() != QDialog.Accepted:
            return
        home, config, password, replace = dialog.values()
        client = S3Client(config)

        progress = QProgressDialog(
            i18n.tr("importvault.importing"),
            i18n.tr("common.cancel"),
            0,
            100,
            self.unlock_screen,
        )
        progress.setWindowTitle(i18n.tr("importvault.window_title"))
        progress.setWindowModality(Qt.WindowModal)
        progress.setMinimumDuration(0)
        progress.setAutoClose(False)
        progress.setAutoReset(False)
        progress.setValue(0)

        importer = self._vault_importer or remote_import.import_vault
        holder: dict[str, Any] = {}

        def work(state: dict[str, Any], cancel: Any) -> Any:
            """Run the import in the worker thread."""
            return importer(
                client,
                config,
                home,
                password=password,
                progress=holder["job"].report,
                cancel=cancel.is_set,
                replace=replace,
            )

        job = ImportJob(work)
        holder["job"] = job
        job.start()

        def tick() -> None:
            """Mirror the worker's progress onto the dialog (GUI thread only)."""
            state = job.state
            if state["phase"] == "files" and state["total"]:
                progress.setMaximum(int(state["total"]))
                progress.setValue(int(state["done"]))
            progress.setLabelText(
                progress_text(str(state["phase"]), int(state["done"]), int(state["total"]))
            )
            if progress.wasCanceled():
                job.cancel.set()

        job.pump(self.qapp, tick=tick)
        progress.close()

        if job.state["error"] is not None:
            exc = job.state["error"]
            reason = str(getattr(exc, "message", "") or exc)
            text = i18n.sync_reason(reason)
            QMessageBox.warning(
                self.unlock_screen,
                i18n.tr("importvault.window_title"),
                text if text != reason else error_message(exc),
            )
            return

        report = job.state["result"]
        try:
            remote_import.persist_sync_credentials(config)
        except Exception:  # noqa: BLE001 - the vault is already restored
            logging.getLogger(__name__).warning("could not store the S3 credentials", exc_info=True)

        self.home = Path(home)
        if password:
            session = VaultSession(self.home)
            session.unlock(password)
            self.session = session
            if self.unlock_screen is not None:
                self.unlock_screen.hide()
            self.attach_session(session)
            notifications.notify(
                i18n.tr("importvault.done_title"),
                i18n.tr("importvault.opened"),
                tray=self.tray,
            )
            return

        self.session = None
        if self.unlock_screen is not None:
            self.unlock_screen.set_vault_info(i18n.tr("app.title"), str(self.home))
            self.unlock_screen.clear_error()
        self.refresh_fingerprint_state()
        notifications.notify(
            i18n.tr("importvault.done_title"),
            i18n.tr(
                "importvault.done_body",
                files=int(getattr(report, "files", 0)),
                size=megabytes(int(getattr(report, "payload_bytes", 0))),
            ),
            tray=self.tray,
        )

    def _create_structure(self, session: Any) -> None:
        """Create the recommended top-level folders in a new vault."""
        service = Service(session)
        for folder in ("notes", "journal", "secrets", "attachments"):
            try:
                service.dispatch(
                    "vault.mkdir", {"path": f"/{folder}"}, role="ui", session_id="ui"
                )
            except Exception:  # noqa: BLE001 - best effort
                pass

    def lock(self) -> None:
        """Lock the vault and return to the unlock screen.

        The unlock screen arms an automatic fingerprint scan again, because the click that
        locked the vault means the user is sitting in front of it.
        """
        self._lock_and_show(auto_scan=True)

    def _lock_and_show(self, *, auto_scan: bool) -> None:
        """Lock the vault and show the unlock screen (``auto_scan`` arms the sensor)."""
        if self.session is None:
            return
        try:
            self.dispatch_ui("vault.lock", {})
        except Exception:  # noqa: BLE001 - still show the unlock screen
            pass
        if self.window is not None:
            editor = getattr(self.window, "editor", None)
            if editor is not None:
                editor.clear()
            self.window.set_current_path(None)
            push = getattr(self.window, "push_event", None)
            if callable(push):
                # The page clears its DOM on the event: nothing rendered before the lock stays
                # behind the unlock screen.
                push({"event": "lock", "locked": True})
        if self._external is not None:
            self._external.close_all()          # never leave a decrypted copy behind
        self._hide_shell_panels()
        self.show_unlock(auto_scan=auto_scan)
        self._sync_editor_web()

    def _auto_lock_tick(self) -> None:
        """Lock the vault when the session reports the idle timeout elapsed."""
        if self.session is None or self.session.is_locked:
            return
        try:
            if self.session.auto_lock_due():
                # The idle timeout means nobody is at the keyboard, so the sensor is not
                # offered here: a scan would sit waiting and steal the next touch meant
                # for the screen lock. The fingerprint button stays available.
                self._lock_and_show(auto_scan=False)
        except Exception:  # noqa: BLE001 - never let the timer crash the app
            pass
        if self.window is not None and self._journal_sync is None:
            # A running multi-device sync holds the service lock inside its slice; polling status
            # here would queue on that lock and stall the window instead of painting it.
            self.window.refresh_status()
        if self.tray is not None:
            self.tray.set_activity(self.activity.events())

    # ------------------------------------------------------------------ service
    def dispatch_ui(self, method: str, params: dict) -> dict:
        """Dispatch one UI-role command through the in-process service."""
        if self.service is None:
            raise VaultError("vault_not_ready")
        return self.service.dispatch(method, params, role="ui", session_id="ui")

    def get_settings(self) -> dict:
        """Return the vault settings."""
        try:
            return self.dispatch_ui("vault.get_settings", {})
        except Exception:  # noqa: BLE001
            return {}

    def set_settings(self, payload: dict) -> dict:
        """Persist vault settings through the service."""
        result = self.dispatch_ui("vault.set_settings", payload)
        self.hub.notify()
        return result

    def connection_count(self) -> int:
        """Return the number of live socket connections (0 when no server)."""
        if self.server is None:
            return 0
        try:
            return int(self.server.connection_count())
        except Exception:  # noqa: BLE001
            return 0

    # ------------------------------------------------------------- data helpers
    @staticmethod
    def _api(path: str) -> str:
        """Normalize a path to the API-absolute form."""
        if not path or path == "/":
            return "/"
        return "/" + path.lstrip("/")

    def list_entries(self, path: str) -> list[dict]:
        """List the direct children of ``path`` (metadata works while locked)."""
        result = self.dispatch_ui("vault.list_folder", {"path": self._api(path)})
        return list(result.get("entries", []))

    def _current_folder(self) -> str:
        """The folder the user is in, from whichever window is showing it."""
        if self.window is None:
            return "/"
        folder = getattr(self.window, "current_folder", None)
        if isinstance(folder, str) and folder:
            return folder
        browser = getattr(self.window, "browser", None)
        if browser is not None:
            return str(getattr(browser, "current_folder", "/") or "/")
        return "/"

    def stat(self, path: str) -> dict:
        """Return the listing entry for ``path``."""
        api = self._api(path)
        if api == "/":
            return {"path": "/", "is_dir": True, "sensitivity": "normal",
                    "size": 0, "mtime": 0}
        parent = api.rsplit("/", 1)[0] or "/"
        for entry in self.list_entries(parent):
            if entry.get("path") == api:
                return entry
        raise VaultError("not_found", details={"path": api})

    def read(self, path: str) -> str:
        """Read a file's text content as the UI role."""
        result = self.dispatch_ui("vault.read_file", {"path": self._api(path)})
        return str(result.get("content", ""))

    def read_bytes(self, path: str) -> bytes:
        """Read a file's exact bytes (pictures and other binaries) as the UI role."""
        result = self.dispatch_ui(
            "vault.read_file", {"path": self._api(path), "binary": True}
        )
        return base64.b64decode(str(result.get("content_base64") or ""))

    def folder_note(self, path: str) -> str | None:
        """Return the note attached to ``path``."""
        result = self.dispatch_ui("vault.folder_note", {"path": self._api(path)})
        return result.get("note")

    def set_folder_note(self, path: str, text: str) -> None:
        """Persist the note attached to ``path``."""
        self.dispatch_ui(
            "vault.set_folder_note", {"path": self._api(path), "text": text}
        )
        self.hub.notify()

    def file_note(self, path: str) -> str | None:
        """Return the short note attached to a file."""
        result = self.dispatch_ui("vault.file_note", {"path": self._api(path)})
        return result.get("note")

    def set_file_note(self, path: str, text: str) -> None:
        """Persist the short note attached to a file."""
        try:
            self.dispatch_ui(
                "vault.set_file_note", {"path": self._api(path), "text": text}
            )
        except VaultError as exc:
            if self.window is not None:
                QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return
        self.hub.notify()

    def versions(self, path: str) -> dict:
        """Return the stored versions of ``path`` (UI only)."""
        return self.dispatch_ui("vault.versions", {"path": self._api(path)})

    def diff(self, path: str, from_version: int, to_version: int) -> dict:
        """Return a git-style diff between two versions (UI only)."""
        return self.dispatch_ui(
            "vault.diff",
            {
                "path": self._api(path),
                "from_version": int(from_version),
                "to_version": int(to_version),
            },
        )

    def open_versions(self, path: str) -> None:
        """Open the version-history/diff dialog for ``path``."""
        if self.window is None:
            return
        dialog = VersionsDialog(self, path, self.window)
        dialog.exec()

    def open_path(self, path: str) -> bool:
        """Open a file honoring the sensitivity rules (SPEC/03 §2.4)."""
        if self.ui_mode == "shell":
            return self.open_from_shell(path) != "error"
        api = self._api(path)
        try:
            entry = self.stat(api)
        except VaultError as exc:
            if self.window is not None:
                QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return False
        level = str(entry.get("sensitivity", "normal"))
        try:
            note = self.file_note(api)
        except VaultError:
            note = None
        if image_view.looks_like_image(api):
            # A picture is shown natively (never through the text editor or a web engine),
            # which keeps `secret`/`secretfile` pictures inside the same rule as their text.
            if level != "normal" and not self._confirm(level, api):
                return False
            data = self.read_bytes(api)
            if image_view.decode(data) is None:
                if self.window is not None:
                    QMessageBox.warning(
                        self.window, i18n.tr("image.title"), i18n.tr("image.unsupported")
                    )
                return False
            self.window.open_image(api, data, sensitivity=level, note=note or "")
            if level == "secret":
                notifications.notify(
                    i18n.tr("notification.secret_opened"), api, tray=self.tray
                )
            elif level != "normal":
                self._log_secretfile(api)
            return True
        if level == "normal":
            content = self.read(api)
            self.window.editor.set_content(api, content)
            self.window.editor.set_note(note or "")
        elif level == "secret":
            if not self._confirm(level, api):
                return False
            content = self.read(api)
            self.window.editor.set_content(api, content)
            self.window.editor.set_note(note or "")
            notifications.notify(
                i18n.tr("notification.secret_opened"), api, tray=self.tray
            )
        else:
            if not self._confirm(level, api):
                return False
            content = self.read(api)
            viewer.open_viewer(
                self.window, api, content, tray=self.tray, controller=self
            )
            self._log_secretfile(api)
        return True

    def open_from_shell(self, path: str) -> str:
        """Open ``path`` for the embedded page and say who shows it.

        Returns ``"native"`` when the shell handled it (secret levels and pictures: the secret
        viewer page or the native image viewer), ``"page"`` when the page should render it, and
        ``"error"`` when the path is unknown. The page's own click flow asks this before reading,
        which is what keeps ``secret``/``secretfile`` bytes out of the main document.
        """
        api = self._api(path)
        try:
            entry = self.stat(api)
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return "error"
        level = str(entry.get("sensitivity", "normal"))
        if entry.get("is_dir"):
            self.window.open_folder(api)
            return "page"
        try:
            note = self.file_note(api)
        except VaultError:
            note = None
        if image_view.looks_like_image(api):
            if level != "normal" and not self._confirm(level, api):
                return "native"
            data = self.read_bytes(api)
            if image_view.decode(data) is None:
                QMessageBox.warning(
                    self.window, i18n.tr("image.title"), i18n.tr("image.unsupported")
                )
                return "native"
            self.window.open_image(api, data, sensitivity=level, note=note or "")
            if level == "secret":
                notifications.notify(
                    i18n.tr("notification.secret_opened"), api, tray=self.tray
                )
            elif level != "normal":
                self._log_secretfile(api)
            return "native"
        if level != "normal":
            # Both secret levels are shown by the shell's own page here, never in the main SPA.
            if not self._confirm(level, api):
                return "native"
            content = self.read(api)
            if not self.show_secret_viewer(api, content):
                return "native"
            self._log_secretfile(api)
            return "native"
        self.window.open_page(api)
        return "page"

    def show_secret_viewer(self, path: str, text: str) -> bool:
        """Show one secret entry in the shell's HTML viewer (one window, reused)."""
        from ..shell.viewerwindow import ViewerWindow

        if self.shell_viewer is None:
            self.shell_viewer = ViewerWindow(self, self.window, tray=self.tray)
        return bool(self.shell_viewer.show_entry(path, text))

    def _hide_shell_panels(self) -> None:
        """Hide the shell's viewer/settings pages and drop the secret from the viewer DOM.

        A lock must not leave a password page behind the unlock screen. The viewer page is asked
        to re-render from an empty body before it is hidden, so the value is not just covered by
        a hidden window.
        """
        viewer_window = getattr(self, "shell_viewer", None)
        if viewer_window is not None:
            try:
                viewer_window.bridge.load("", "")
                viewer_window.run("window.__viewerRefresh && window.__viewerRefresh()")
                viewer_window.hide()
            except Exception:  # noqa: BLE001 - a closing web view is not an error
                pass
        settings_window = getattr(self, "shell_settings", None)
        if settings_window is not None:
            try:
                settings_window.hide()
            except Exception:  # noqa: BLE001
                pass

    def _shutdown_shell_panels(self) -> None:
        """Release the viewer/settings pages before Qt tears the application down."""
        for name in ("shell_viewer", "shell_settings"):
            panel = getattr(self, name, None)
            if panel is None:
                continue
            teardown = getattr(panel, "shutdown", None)
            if callable(teardown):
                try:
                    teardown()
                except Exception:  # noqa: BLE001 - teardown must never block quitting
                    pass

    def _confirm(self, level: str, path: str) -> bool:
        """Ask the user to confirm opening a confidential file."""
        if self.confirm_hook is not None:
            return bool(self.confirm_hook(level, path))
        if self.window is None:
            return False
        choice = QMessageBox.question(
            self.window,
            i18n.tr("dialog.confirm_open"),
            i18n.tr("dialog.confirm_open_text", path=path),
            QMessageBox.Yes | QMessageBox.No,
            QMessageBox.No,
        )
        return choice == QMessageBox.Yes

    def _log_secretfile(self, path: str) -> None:
        """Append the dedicated ``ui.read_secretfile`` audit row."""
        if self.service is None:
            return
        try:
            self.service._log(
                role="ui",
                tool="ui.read_secretfile",
                target=path.lstrip("/"),
                outcome="allow",
                session_id="ui",
            )
        except Exception:  # noqa: BLE001 - audit logging is best effort
            pass

    def save_file(self, path: str, text: str) -> None:
        """Write editor content back to the vault."""
        self.dispatch_ui(
            "vault.write_file", {"path": self._api(path), "content": text}
        )
        self.hub.notify()

    # ------------------------------------------------------------------ actions
    def new_note(self) -> None:
        """Create a note where the last one was — the same rule as the phone's notification action.

        No dialog: the name is the first free «یادداشت N» in that folder, so one click (or one tray
        tap) produces a note you can type into immediately.
        """
        folder = self._last_note_folder() or (
            self._current_folder()
        )
        path = self._free_note_path(folder)
        try:
            self.dispatch_ui(
                "vault.write_file",
                {"path": path, "content": "", "sensitivity": "normal"},
            )
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return
        self._remember_note_folder(folder)
        self.hub.notify()
        self.window.open_file(path)

    def new_credential(self, values: dict[str, str] | None = None) -> str | None:
        """Create a standard credential entry under ``/رمزها`` and return its path.

        ``values`` come from the page's own form; without them the desktop dialog asks (``--classic``
        and the tray). The body is always built here, so one rule decides what an entry looks like.
        """
        if values is None:
            from .credential_dialog import prompt_credential

            values = prompt_credential(self.window)
            if values is None:
                return None
        from ..core.credentials import build_body, credential_path

        fields = {
            key: str(values.get(key) or "")
            for key in ("site", "category", "username", "password", "url", "otp", "notes")
        }
        folder, name = credential_path(fields["site"], fields["category"]).rsplit("/", 1)
        path = self._unique_path(folder, name)
        try:
            self.dispatch_ui(
                "vault.write_file",
                {"path": path, "content": build_body(**fields), "sensitivity": "secretfile"},
            )
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return None
        self.hub.notify()
        self.window.open_file(path)
        return path

    def new_card(self, values: dict[str, str] | None = None) -> str | None:
        """Create a Shetab card entry in the current folder and return its path.

        ``values`` come from the page's own form; without them the desktop dialog asks.
        """
        if values is None:
            from .card_dialog import prompt_card

            values = prompt_card(self.window)
            if values is None:
                return None
        from ..core.credentials import build_card_body, parse_body, safe_name

        fields = {
            key: str(values.get(key) or "")
            for key in ("bank", "number", "expiry", "cvv2", "pin2", "account", "sheba", "holder", "notes")
        }
        body = build_card_body(**fields)
        # The body's own heading is the entry's name (``<بانک> — کارت <۴ رقم آخر>``): deriving it
        # from the body keeps the file name and the title the viewer shows one single rule.
        title = str(parse_body(body)["title"]) or i18n.tr("card.new_title")
        # The user's folder is where the card goes: "new card" is a new *file* in the folder they
        # are standing in, not a trip to a canned category folder.
        folder = self._current_folder().rstrip("/")
        name = safe_name(title, fallback=i18n.tr("card.new_title")) + ".md"
        path = self._unique_path(folder, name)
        try:
            self.dispatch_ui(
                "vault.write_file",
                {"path": path, "content": body, "sensitivity": "secretfile"},
            )
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return None
        self.hub.notify()
        self.window.open_file(path)
        return path

    def _unique_path(self, folder: str, name: str) -> str:
        """Return ``folder/name``, numbered ``(2)``, ``(3)``… while that path already exists."""
        path = folder + "/" + name
        suffix = 2
        while self._exists(path):
            stem = name[:-3] if name.endswith(".md") else name
            path = f"{folder}/{stem} ({suffix}).md"
            suffix += 1
        return path


    def _exists(self, path: str) -> bool:
        try:
            self.stat(self._api(path))
            return True
        except VaultError:
            return False

    def _free_note_path(self, folder: str) -> str:
        base = folder.rstrip("/")
        number = 1
        while self._exists(f"{base}/یادداشت {number}.md"):
            number += 1
        return self._api(f"{base}/یادداشت {number}.md")

    def _last_note_folder(self) -> str:
        """Where the last note was created, kept in the state directory (never in the vault)."""
        try:
            return (user_state_dir() / "last_note_folder").read_text(encoding="utf-8").strip()
        except OSError:
            return ""

    def _remember_note_folder(self, folder: str) -> None:
        try:
            (user_state_dir() / "last_note_folder").write_text(folder or "/", encoding="utf-8")
        except OSError:
            pass

    def new_folder(self) -> None:
        """Create a folder — its name and its emoji in one dialog."""
        from .folder_dialog import prompt_folder

        folder = self._current_folder()
        try:
            groups = self.dispatch_ui("vault.emoji_palette", {}).get("groups", [])
        except Exception:  # noqa: BLE001 - an empty palette still allows typing one
            groups = []
        result = prompt_folder(
            self.window,
            title=i18n.tr("dialog.new_folder"),
            prompt=i18n.tr("dialog.new_folder_prompt"),
            groups=groups,
        )
        if result is None:
            return
        name, emoji = result
        if not name:
            return
        path = self._api(folder.rstrip("/") + "/" + name)
        try:
            self.dispatch_ui("vault.mkdir", {"path": path})
            if emoji:
                self.dispatch_ui("vault.set_emoji", {"path": path, "emoji": emoji})
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return
        self.hub.notify()

    def import_joplin(
        self,
        *,
        wait: bool = False,
        mirror_root: str | None = None,
        globs: list[str] | None = None,
    ) -> dict[str, Any] | None:
        """Run the Joplin importer against the configured mirror (SPEC/04).

        In the GUI this runs on a worker thread with a busy indicator, because the real
        mirror takes minutes; ``wait=True`` (used by the smoke tests and the headless
        self-test) runs it inline instead. The vault must be unlocked, and the importer
        itself refuses a vault home that overlaps the mirror.
        """
        if self.session is None:
            return None
        settings = self.get_settings() or {}
        import_settings = dict(settings.get("import_joplin") or {})
        mirror = Path(
            mirror_root
            or import_settings.get("mirror_root")
            or DEFAULT_IMPORT_MIRROR
        )
        globs = list(globs if globs is not None else import_settings.get("sensitive_globs") or [])
        # Exposed for the tests and the log: the path the importer will actually read, so a
        # wrong setting is never silently replaced by the built-in default.
        self.last_import_mirror = str(mirror)
        if self.session.is_locked:
            self._show_import_error(i18n.tr("error.VAULT_LOCKED"))
            return None
        if self.import_running:
            return None
        from ..importers.joplin_mirror import JoplinMirrorImporter

        if not mirror.is_dir():
            self._show_import_error(i18n.tr("import.mirror_missing", path=str(mirror)))
            return None
        importer = JoplinMirrorImporter(mirror, mark_secret_globs=globs)
        self.import_running = True
        if wait or self.self_test:
            try:
                report = importer.run(self.session).to_dict()
            except Exception as exc:  # noqa: BLE001 - surface any importer failure in the UI
                self.import_running = False
                self._show_import_error(error_message(exc))
                return None
            self.import_running = False
            self._on_import_finished(report)
            return report
        self._show_import_progress(importer)
        worker = threading.Thread(
            target=self._run_import_worker, args=(importer,), name="vault-import", daemon=True
        )
        worker.start()
        return None

    def _run_import_worker(self, importer: Any) -> None:
        """Run the importer off the GUI thread and hand the report back via a signal."""
        try:
            payload = importer.run(self.session).to_dict()
        except Exception as exc:  # noqa: BLE001
            payload = {"error": error_message(exc)}
        self.import_finished.emit(payload)

    def _show_import_progress(self, importer: Any | None = None) -> None:
        """Show a percentage bar while the importer runs (no-op when headless).

        The bar is determinate: the importer publishes ``progress`` (phase, done, total,
        percent) and this polls it, so a long import of 876 notes never looks stuck.
        """
        if self.self_test:
            return
        dialog = QProgressDialog(self.window)
        dialog.setWindowTitle(i18n.tr("menu.import"))
        dialog.setLabelText(i18n.tr("import.running"))
        dialog.setRange(0, 100)
        dialog.setValue(0)
        dialog.setMinimumDuration(0)
        dialog.setCancelButton(None)
        dialog.setWindowModality(Qt.WindowModality.WindowModal)
        dialog.show()
        self._import_progress = dialog
        self._import_importer = importer
        self._import_started_at = time.monotonic()
        timer = QTimer(self)
        timer.setInterval(IMPORT_POLL_MS)
        timer.timeout.connect(self._poll_import_progress)
        timer.start()
        self._import_timer = timer

    def _poll_import_progress(self) -> None:
        """Show the importer's own percentage, with a rough "time left" estimate."""
        dialog, importer = self._import_progress, self._import_importer
        if dialog is None or importer is None:
            return
        state = getattr(importer, "progress", None) or {}
        percent = max(0, min(100, int(state.get("percent") or 0)))
        done = int(state.get("done") or 0)
        total = int(state.get("total") or 0)
        phase = _PHASE_KEYS.get(str(state.get("phase") or ""), "import.phase_notes")
        dialog.setValue(percent)
        text = i18n.tr(
            "import.progress",
            phase=i18n.tr(phase),
            percent=percent,
            done=done,
            total=total,
        )
        started = self._import_started_at or time.monotonic()
        elapsed = max(0.001, time.monotonic() - started)
        if 0 < done < total:
            remaining = (elapsed / done) * (total - done)
            text += " · " + i18n.tr("import.remaining", value=_format_duration(remaining))
        dialog.setLabelText(text)

    def _close_import_progress(self) -> None:
        """Close the busy indicator if it is open."""
        timer, self._import_timer = self._import_timer, None
        if timer is not None:
            timer.stop()
            timer.deleteLater()
        self._import_importer = None
        dialog, self._import_progress = self._import_progress, None
        if dialog is not None:
            dialog.close()
            dialog.deleteLater()

    def reindex_search(self) -> bool:
        """Rebuild the search index in the background (one-time housekeeping).

        A store written before the indexer stopped storing inline base64 keeps hundreds of
        megabytes of useless tokens; this reclaims them (measured: 253 MB → 68 MB on a real
        vault) without touching a single file.
        """
        if self.self_test:
            return True
        if self.session is None or self.session.is_locked:
            self._notify_web_problem(i18n.tr("error.VAULT_LOCKED"))
            return False
        if self.import_running:
            return False
        self.import_running = True
        adapter = ReindexProgress()
        self._show_import_progress(adapter)
        thread = threading.Thread(
            target=self._reindex_worker, args=(adapter,), name="vault-reindex", daemon=True
        )
        thread.start()
        return True

    def _reindex_worker(self, adapter: ReindexProgress) -> None:
        """Run the rebuild off the GUI thread and report the result."""
        try:
            result = self.session.reindex_search(progress=adapter)
        except Exception as exc:  # noqa: BLE001 - report, never crash the UI
            payload: dict[str, Any] = {"error": error_message(exc)}
        else:
            payload = dict(result)
        adapter.progress["finished"] = True
        self.reindex_finished.emit(payload)

    def _on_reindex_finished(self, payload: Any) -> None:
        """Close the dialog and tell the user what the rebuild reclaimed."""
        self._close_import_progress()
        self.import_running = False
        data = dict(payload or {})
        if data.get("error"):
            self._show_import_error(str(data["error"]))
            return
        self.hub.notify()
        size = 0
        try:
            size = int(self.session.store.stats().get("bytes", 0))
        except Exception:  # noqa: BLE001 - the size is informational only
            size = 0
        notifications.notify(
            i18n.tr("reindex.done_title"),
            i18n.tr(
                "reindex.done_body",
                indexed=int(data.get("indexed", 0)),
                size=f"{size / 1048576:.0f} MB",
            ),
            tray=self.tray,
        )

    def _on_import_finished(self, payload: Any) -> None:
        """Record the report and show it to the user (never a modal in self-test mode)."""
        self._close_import_progress()
        self.import_running = False
        report = dict(payload or {})
        self.last_import_report = report
        if report.get("error"):
            self._show_import_error(str(report["error"]))
            return
        if self.self_test:
            return
        counts = {
            key: report.get(key, 0)
            for key in (
                "notes_created",
                "notes_updated",
                "notes_skipped",
                "folders_created",
                "assets_imported",
            )
        }
        counts["errors"] = len(report.get("errors") or [])
        QMessageBox.information(
            self.window, i18n.tr("import.done_title"), i18n.tr("import.done_text", **counts)
        )

    def _show_import_error(self, message: str) -> None:
        """Tell the user why the import did not run."""
        if self.self_test:
            self.last_import_error = message
            return
        self.last_import_error = message
        QMessageBox.warning(self.window, i18n.tr("menu.import"), message)

    def rename_path(self, src: str, dst: str) -> dict:
        """Move/rename a path; the result carries how many notes were repointed."""
        try:
            result = self.dispatch_ui(
                "vault.file_ops", {"op": "move", "src": self._api(src), "dst": self._api(dst)}
            )
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return {}
        self.hub.notify()
        return dict(result or {})

    def delete_path(self, path: str) -> None:
        """Delete a path recursively."""
        try:
            self.dispatch_ui(
                "vault.file_ops",
                {"op": "delete", "src": self._api(path), "recursive": True},
            )
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return
        self.hub.notify()

    def set_level(self, path: str, level: str) -> None:
        """Change a file's sensitivity level (lowering requires confirmation)."""
        try:
            current = self.stat(path).get("sensitivity", "normal")
        except VaultError:
            return
        order = {"normal": 0, "secret": 1, "secretfile": 2}
        if order.get(level, 0) < order.get(str(current), 0):
            choice = QMessageBox.question(
                self.window,
                i18n.tr("dialog.lower_level"),
                i18n.tr("dialog.lower_level_text", path=path, level=level),
                QMessageBox.Yes | QMessageBox.No,
                QMessageBox.No,
            )
            if choice != QMessageBox.Yes:
                return
        try:
            self.dispatch_ui(
                "vault.set_sensitivity", {"path": self._api(path), "level": level}
            )
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return
        self.hub.notify()

    def edit_tags(self, path: str) -> None:
        """Edit a file's tags through a simple comma-separated prompt."""
        from PySide6.QtWidgets import QInputDialog

        try:
            entry = self.stat(path)
        except VaultError:
            return
        current = ", ".join(entry.get("tags", []) or [])
        text, ok = QInputDialog.getText(
            self.window, i18n.tr("dialog.tags"), i18n.tr("dialog.tags_prompt"),
            text=current,
        )
        if not ok:
            return
        tags = [part.strip() for part in text.split(",") if part.strip()]
        try:
            self.dispatch_ui("vault.set_tags", {"path": self._api(path), "tags": tags})
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return
        self.hub.notify()

    def edit_emoji(self, path: str) -> None:
        """Pick an emoji label for one folder or file (empty clears it)."""
        from .emoji_dialog import EmojiDialog

        try:
            entry = self.stat(path)
        except VaultError:
            return
        try:
            groups = self.dispatch_ui("vault.emoji_palette", {}).get("groups", [])
        except Exception:  # noqa: BLE001 - an empty palette still allows the text field
            groups = []
        dialog = EmojiDialog(
            groups,
            current=entry.get("emoji"),
            name=str(entry.get("name") or path.rsplit("/", 1)[-1]),
            parent=self.window,
        )
        if dialog.exec() != QDialog.Accepted:
            return
        try:
            self.dispatch_ui(
                "vault.set_emoji", {"path": self._api(path), "emoji": dialog.value()}
            )
        except VaultError as exc:
            QMessageBox.warning(self.window, i18n.tr("app.title"), error_message(exc))
            return
        self.hub.notify()

    def remember_folder(self, path: str) -> None:
        """Persist the last selected folder in ``ui.json``."""
        self.config.last_folder = path
        self.config.save()

    def set_ui_option(self, key: str, value: Any) -> None:
        """Persist a UI-only preference (e.g. ``start_minimized``) in ``ui.json``."""
        self.config.data[key] = value
        try:
            self.config.save()
        except Exception:  # noqa: BLE001 - persistence is best effort
            pass
        if key == "start_minimized":
            self.start_minimized = bool(value)
        elif key == "icon_set":
            setter = getattr(self.window, "set_icon_set", None)
            if callable(setter):
                setter(str(value))
        elif key == "frameless":
            apply_chrome = getattr(self.window, "apply_chrome", None)
            if callable(apply_chrome):
                apply_chrome()

    def verify_integrity(self) -> None:
        """Verify every blob off the GUI thread: decrypting the whole vault takes minutes.

        A dispatch would hold the service lock for the whole run, so the worker calls the session
        directly (like the reindex/semantic workers) and the window keeps painting.
        """
        if self.self_test or self.session is None or self.session.is_locked:
            return
        if self._verify_dialog is not None:
            return
        progress: dict[str, Any] = {"done": 0, "total": 0, "finished": False}
        dialog = QProgressDialog(self.window)
        dialog.setWindowTitle(i18n.tr("menu.verify"))
        dialog.setLabelText(i18n.tr("verify.running"))
        dialog.setRange(0, 0)  # the count is only known once the walk starts
        dialog.setCancelButton(None)
        dialog.setMinimumDuration(0)
        dialog.setWindowModality(Qt.WindowModality.WindowModal)
        dialog.show()
        timer = QTimer(self)
        timer.setInterval(IMPORT_POLL_MS)

        def poll() -> None:
            total = int(progress.get("total") or 0)
            if not total:
                return
            dialog.setRange(0, total)
            dialog.setValue(int(progress.get("done") or 0))
            dialog.setLabelText(
                i18n.tr(
                    "verify.progress",
                    done=int(progress.get("done") or 0),
                    total=total,
                )
            )

        timer.timeout.connect(poll)
        timer.start()
        self._verify_dialog = dialog
        self._verify_timer = timer
        thread = threading.Thread(
            target=self._verify_worker, args=(progress,), name="vault-verify", daemon=True
        )
        thread.start()

    def _verify_worker(self, progress: dict[str, Any]) -> None:
        """Run the verification off the GUI thread and hand the result back by signal."""
        try:
            payload: dict[str, Any] = dict(self.session.verify_blobs(progress=progress) or {})
        except Exception as exc:  # noqa: BLE001 - report, never crash the UI
            payload = {"error": error_message(exc)}
        self.verify_finished.emit(payload)

    def _on_verify_finished(self, payload: Any) -> None:
        """Close the indicator and report what the check found."""
        if self._verify_timer is not None:
            self._verify_timer.stop()
            self._verify_timer = None
        if self._verify_dialog is not None:
            self._verify_dialog.close()
            self._verify_dialog = None
        data = dict(payload or {})
        if data.get("error"):
            QMessageBox.warning(self.window, i18n.tr("menu.verify"), str(data["error"]))
            return
        bad = [str(item) for item in data.get("bad") or []]
        message = i18n.tr(
            "settings.verify_result", checked=int(data.get("checked", 0)), bad=len(bad)
        )
        if bad:
            message += "\n\n" + "\n".join(bad[:10])
        QMessageBox.information(self.window, i18n.tr("menu.verify"), message)

    def semantic_index_now(self) -> bool:
        """Rebuild the semantic index in the background (SPEC/01 §11).

        Embedding every note can take minutes, so it runs off the GUI thread with a busy
        indicator, exactly like the full-text rebuild.
        """
        if self.self_test:
            return True
        if self.session is None or self.session.is_locked:
            self._notify_web_problem(i18n.tr("error.VAULT_LOCKED"))
            return False
        if self.import_running:
            return False
        self.import_running = True
        adapter = SemanticProgress()
        self._show_semantic_progress(adapter)
        thread = threading.Thread(
            target=self._semantic_index_worker,
            args=(adapter,),
            name="vault-semantic",
            daemon=True,
        )
        thread.start()
        return True

    def _semantic_index_worker(self, adapter: SemanticProgress) -> None:
        """Run the semantic build off the GUI thread and report the result.

        The provider is resolved and the corpus embedded directly on the session (like
        the full-text rebuild), so the worker owns the progress callback and the GUI
        thread only polls it.
        """
        try:
            result = self.session.index_semantics(force=True, progress=adapter)
        except Exception as exc:  # noqa: BLE001 - report, never crash the UI
            payload: dict[str, Any] = {"error": error_message(exc)}
        else:
            payload = dict(result)
        adapter.progress["finished"] = True
        self.semantic_finished.emit(payload)

    def _show_semantic_progress(self, adapter: SemanticProgress) -> None:
        """Show a determinate progress bar while the embeddings are computed."""
        if self.self_test:
            return
        dialog = QProgressDialog(self.window)
        dialog.setWindowTitle(i18n.tr("menu.semantic_index"))
        dialog.setLabelText(i18n.tr("semantic.running"))
        dialog.setRange(0, 100)
        dialog.setValue(0)
        dialog.setCancelButton(None)
        dialog.setMinimumDuration(0)
        dialog.setWindowModality(Qt.WindowModality.WindowModal)
        dialog.show()
        self._import_progress = dialog
        self._import_importer = adapter
        self._import_started_at = time.monotonic()
        timer = QTimer(self)
        timer.setInterval(IMPORT_POLL_MS)
        timer.timeout.connect(self._poll_semantic_progress)
        timer.start()
        self._import_timer = timer

    def _poll_semantic_progress(self) -> None:
        """Show the embedding count/percentage plus a rough "time left" estimate."""
        dialog, importer = self._import_progress, self._import_importer
        if dialog is None or importer is None:
            return
        state = getattr(importer, "progress", None) or {}
        percent = max(0, min(100, int(state.get("percent") or 0)))
        done = int(state.get("done") or 0)
        total = int(state.get("total") or 0)
        dialog.setValue(percent)
        text = i18n.tr("semantic.progress", percent=percent, done=done, total=total)
        started = self._import_started_at or time.monotonic()
        elapsed = max(0.001, time.monotonic() - started)
        if 0 < done < total:
            remaining = (elapsed / done) * (total - done)
            text += " · " + i18n.tr("import.remaining", value=_format_duration(remaining))
        dialog.setLabelText(text)

    def _on_semantic_finished(self, payload: Any) -> None:
        """Close the indicator and tell the user how many files were indexed."""
        self._close_import_progress()
        self.import_running = False
        data = dict(payload or {})
        if data.get("error"):
            if self.self_test:
                self.last_import_error = str(data["error"])
            else:
                QMessageBox.warning(
                    self.window, i18n.tr("menu.semantic_index"), str(data["error"])
                )
            return
        self.hub.notify()
        message = i18n.tr(
            "settings.semantic_indexed", count=int(data.get("indexed", 0))
        )
        if not data.get("ok", True):
            message += " · " + i18n.tr(
                "semantic.layout_refused", reason=str(data.get("reason") or "")
            )
        elif data.get("reset"):
            reason = str((data.get("last_reset") or {}).get("reason") or "")
            message += " · " + i18n.tr("semantic.reset_body", reason=reason)
        notifications.notify(i18n.tr("menu.semantic_index"), message, tray=self.tray)

    # ----------------------------------------------------------------------- sync
    def sync_status(self) -> dict[str, Any]:
        """Return the S3 sync/lock state (or a safe empty state on failure)."""
        try:
            return dict(self.dispatch_ui("vault.sync_status", {}).get("sync") or {})
        except Exception:  # noqa: BLE001 - status is informational only
            return {}

    def sync_now(self) -> bool:
        """Start the two-way S3 mirror in the core background thread and poll progress."""
        if self.session is None or self.session.is_locked:
            self._notify_web_problem(i18n.tr("error.VAULT_LOCKED"))
            return False
        if self.session.sync_mode() == "journal":
            # Journal mode must not mirror the index; the same click means the op-log sync.
            return bool(self.sync_journal_now().get("ok"))
        manager = self.session.sync_manager()
        if not manager.config.configured:
            notifications.notify(
                i18n.tr("notification.sync_title"),
                i18n.tr("sync.not_configured"),
                tray=self.tray,
            )
            return False
        if not manager.is_write_allowed():
            notifications.notify(
                i18n.tr("notification.sync_title"),
                i18n.tr("error.SYNC_READONLY"),
                tray=self.tray,
            )
            return False
        try:
            result = self.dispatch_ui("vault.sync_now", {})
        except Exception as exc:  # noqa: BLE001 - show a friendly error
            notifications.notify(
                i18n.tr("notification.sync_title"),
                error_message(exc),
                tray=self.tray,
            )
            return False
        if not result.get("started") and not self.self_test:
            notifications.notify(
                i18n.tr("notification.sync_title"),
                i18n.tr("sync.syncing"),
                tray=self.tray,
            )
        self._start_sync_poll()
        return True

    def _start_sync_poll(self) -> None:
        """Show a determinate progress dialog and poll the core job state."""
        if self.self_test:
            return
        if self._sync_progress is None:
            dialog = QProgressDialog(self.window)
            dialog.setWindowTitle(i18n.tr("notification.sync_title"))
            dialog.setLabelText(i18n.tr("sync.syncing"))
            dialog.setRange(0, 0)
            dialog.setCancelButton(None)
            dialog.setMinimumDuration(0)
            dialog.setWindowModality(Qt.WindowModality.WindowModal)
            dialog.show()
            self._sync_progress = dialog
        if self._sync_timer is None:
            timer = QTimer(self)
            timer.setInterval(SYNC_POLL_MS)
            timer.timeout.connect(self._poll_sync)
            timer.start()
            self._sync_timer = timer

    def _poll_sync(self) -> None:
        """Update the progress dialog from ``vault.sync_status`` (never blocks on sync)."""
        sync = self.sync_status()
        job = dict(sync.get("job") or {})
        dialog = self._sync_progress
        if dialog is not None and not job.get("finished"):
            upload = job.get("upload") or {}
            download = job.get("download") or {}
            delete = job.get("delete") or {}
            total = int(upload.get("total", 0)) + int(download.get("total", 0)) + int(
                delete.get("total", 0)
            )
            done = int(upload.get("done", 0)) + int(download.get("done", 0)) + int(
                delete.get("done", 0)
            )
            if total > 0:
                dialog.setRange(0, total)
                dialog.setValue(done)
            else:
                dialog.setRange(0, 0)
            dialog.setLabelText(self._sync_progress_text(job))
        if not job.get("finished"):
            return
        self._stop_sync_poll()
        self._on_sync_finished(job)

    @staticmethod
    def _sync_progress_text(job: dict[str, Any]) -> str:
        """Render the current phase/counters for the progress dialog."""
        upload = job.get("upload") or {}
        download = job.get("download") or {}
        delete = job.get("delete") or {}
        text = i18n.tr(
            "sync.progress_line",
            up_done=int(upload.get("done", 0)),
            up_total=int(upload.get("total", 0)),
            down_done=int(download.get("done", 0)),
            down_total=int(download.get("total", 0)),
            del_done=int(delete.get("done", 0)),
            del_total=int(delete.get("total", 0)),
        )
        current = job.get("current")
        if current:
            text += "\n" + str(current)
        return text

    def _stop_sync_poll(self) -> None:
        """Stop and clear the progress dialog/timer."""
        timer, self._sync_timer = self._sync_timer, None
        if timer is not None:
            timer.stop()
            timer.deleteLater()
        dialog, self._sync_progress = self._sync_progress, None
        if dialog is not None:
            dialog.close()
            dialog.deleteLater()

    def _on_sync_finished(self, job: dict[str, Any]) -> None:
        """Refresh the UI and tell the user what the mirror did."""
        self.hub.notify()
        if not job.get("ok"):
            notifications.notify(
                i18n.tr("notification.sync_title"),
                i18n.tr(
                    "notification.sync_failed",
                    reason=i18n.sync_reason(str(job.get("error") or "")),
                ),
                tray=self.tray,
            )
            return
        data = dict(job.get("result") or {})
        message = i18n.tr(
            "notification.sync_done",
            up=int(data.get("uploaded", 0)),
            down=int(data.get("downloaded", 0)),
        )
        conflicts = list(data.get("conflicts") or [])
        if conflicts:
            message += " · " + i18n.tr("sync.conflicts", count=len(conflicts))
        notifications.notify(i18n.tr("notification.sync_title"), message, tray=self.tray)

    def migrate_sync(self) -> dict[str, Any]:
        """Adopt the operation log after telling the user what it uploads the first time."""
        answer = QMessageBox.question(
            self.window,
            i18n.tr("migrate.title"),
            i18n.tr("migrate.question"),
            QMessageBox.Yes | QMessageBox.No,
            QMessageBox.No,
        )
        if answer != QMessageBox.Yes:
            return {"ok": False, "cancelled": True}
        try:
            result = dict(self.dispatch_ui("vault.migrate_journal", {}).get("result") or {})
        except Exception as exc:  # noqa: BLE001 - report, never crash the window
            notifications.notify(
                i18n.tr("migrate.title"), i18n.tr("conflicts.failed", reason=str(exc)), tray=self.tray
            )
            return {"ok": False, "error": str(exc)}
        message = (
            i18n.tr("migrate.already")
            if result.get("already")
            else i18n.tr(
                "migrate.done",
                files=int(result.get("files", 0)),
                notes=int(result.get("notes", 0)),
                learning=int(result.get("learning", 0)),
                pending=int(result.get("pending", 0)),
            )
        )
        notifications.notify(i18n.tr("migrate.title"), message, tray=self.tray)
        self.hub.notify()
        return {"ok": True, **result}

    def publish_snapshot(self) -> dict[str, Any]:
        """Publish the current index for the phone (a reader cannot apply the op log itself)."""
        if self.session is None or self.session.is_locked:
            self._notify_web_problem(i18n.tr("error.VAULT_LOCKED"))
            return {"ok": False, "error": "locked"}
        try:
            result = self.dispatch_ui("vault.publish_snapshot", {}).get("result") or {}
        except VaultError as exc:
            notifications.notify(
                i18n.tr("notification.sync_title"), error_message(exc), tray=self.tray
            )
            return {"ok": False, "error": exc.code}
        uploaded = list(result.get("uploaded") or [])
        message = (
            i18n.tr("notification.snapshot_uploaded", count=len(uploaded))
            if uploaded
            else i18n.tr("notification.snapshot_current")
        )
        notifications.notify(i18n.tr("snapshot.title"), message, tray=self.tray)
        return {"ok": True, "uploaded": uploaded}

    def sync_journal_now(self) -> dict[str, Any]:
        """Run the lock-free multi-client sync, in slices, then ask about anything that conflicts."""
        if self._journal_sync is not None:
            notifications.notify(
                i18n.tr("notification.sync_title"), i18n.tr("sync.syncing"), tray=self.tray
            )
            return {"ok": False, "running": True}
        if self.session is None or self.session.is_locked:
            self._notify_web_problem(i18n.tr("error.VAULT_LOCKED"))
            return {"ok": False, "error": "locked"}
        self._journal_sync = {"pushed": 0, "applied": 0, "conflicts": 0, "pending": 0, "more": True}
        self._journal_cancel = False
        if self.window is not None:
            self.window.statusBar().showMessage(i18n.tr("sync.syncing"))
        self._start_journal_progress()
        self._journal_sync_timer.start()
        return {"ok": True, "started": True}

    def _start_journal_progress(self) -> None:
        """Show the sync's progress bar and start polling the worker's counters."""
        self._journal_progress_state = {"phase": "", "done": 0, "total": 0}
        if self.self_test or self.window is None:
            return
        if self._journal_progress is None:
            dialog = QProgressDialog(self.window)
            dialog.setWindowTitle(i18n.tr("notification.sync_title"))
            dialog.setLabelText(i18n.tr("sync.preparing"))
            dialog.setRange(0, 0)
            dialog.setCancelButtonText(i18n.tr("common.cancel"))
            dialog.setMinimumDuration(0)
            dialog.setWindowModality(Qt.WindowModality.WindowModal)
            dialog.canceled.connect(self._request_journal_cancel)
            dialog.show()
            self._journal_progress = dialog
        if self._journal_progress_timer is None:
            timer = QTimer(self)
            timer.setInterval(JOURNAL_PROGRESS_POLL_MS)
            timer.timeout.connect(self._poll_journal_progress)
            timer.start()
            self._journal_progress_timer = timer

    def _poll_journal_progress(self) -> None:
        """Redraw the bar from the counters the sync worker is writing (never blocks)."""
        dialog = self._journal_progress
        if dialog is None:
            return
        state = self._journal_progress_state
        phase = str(state.get("phase") or "")
        done = int(state.get("done") or 0)
        total = int(state.get("total") or 0)
        text = i18n.tr("sync.preparing")
        if phase:
            if total > 0:
                dialog.setRange(0, total)
                dialog.setValue(max(0, min(done, total)))
                key = "sync.pushing" if phase == "push" else "sync.pulling"
                text = i18n.tr(key, done=done, total=total)
            else:
                dialog.setRange(0, 0)
                text = i18n.tr("sync.syncing")
        else:
            dialog.setRange(0, 0)
        job = self._journal_sync or {}
        if job:
            text += "\n" + i18n.tr(
                "sync.totals",
                pushed=int(job.get("pushed", 0)),
                applied=int(job.get("applied", 0)),
                pending=int(job.get("pending", 0)),
            )
        if self._journal_cancel:
            text = i18n.tr("sync.cancelling")
        dialog.setLabelText(text)

    def _close_journal_progress(self) -> None:
        """Tear the bar down (called on finish, error or cancel)."""
        timer, self._journal_progress_timer = self._journal_progress_timer, None
        if timer is not None:
            timer.stop()
            timer.deleteLater()
        dialog, self._journal_progress = self._journal_progress, None
        if dialog is not None:
            dialog.close()
            dialog.deleteLater()
        self._journal_progress_state = {}

    def _request_journal_cancel(self) -> None:
        """Ask the running sync to stop after the slice that is already in flight."""
        if self._journal_sync is None:
            self._close_journal_progress()
            return
        self._journal_cancel = True
        if self._journal_progress is not None:
            self._journal_progress.setLabelText(i18n.tr("sync.cancelling"))

    def _journal_sync_step(self) -> None:
        """Start the next slice on a worker thread; the GUI thread only waits for it.

        A slice is up to ``JOURNAL_SYNC_STEP`` pushes plus the pull, and every push is an S3
        round-trip: on a slow link (Iran → ArvanCloud, ~2-3 s per request) that is minutes of
        socket time. Running it from the event loop — which this timer used to do — froze the
        whole window for the length of the slice, so the app looked hung.
        """
        if self._journal_sync is None or self._journal_busy:
            return
        if self.session is None or self.session.is_locked:
            self._journal_sync = None
            return
        self._journal_busy = True
        thread = threading.Thread(
            target=self._journal_sync_worker, name="vault-journal-sync", daemon=True
        )
        thread.start()

    def _journal_sync_worker(self) -> None:
        """Run one sync slice off the GUI thread and hand the result back by signal."""
        state = self._journal_progress_state

        def report(phase: str, done: int, total: int) -> None:
            """Publish the transport's counters; the GUI's poll timer reads them.

            Called from the transport's own threads, so it only touches this dict (no Qt).
            """
            if isinstance(state, dict):
                state["phase"] = phase
                state["done"] = done
                state["total"] = total

        try:
            payload: dict[str, Any] = dict(
                self.session.sync_journal(max_ops=JOURNAL_SYNC_STEP, progress=report) or {}
            )
        except Exception as exc:  # noqa: BLE001 - report, never crash the window
            #: The message alone is not enough to tell a transport failure from a bug: the traceback
            #: (with the thread name) is what lands in gui.log and settles a crash report.
            LOG.exception("journal sync slice failed")
            payload = {"error": error_message(exc)}
        self.journal_sync_finished.emit(payload)

    def _on_journal_step_done(self, payload: Any) -> None:
        """Book-keeping for one finished slice (GUI thread), then schedule the next."""
        self._journal_busy = False
        data = dict(payload or {})
        job = self._journal_sync
        if job is None:
            return
        if data.get("error"):
            self._journal_sync = None
            self._close_journal_progress()
            if self.window is not None:
                self.window.statusBar().clearMessage()
            notifications.notify(
                i18n.tr("notification.sync_title"),
                i18n.tr(
                    "notification.sync_failed", reason=i18n.sync_reason(str(data["error"]))
                ),
                tray=self.tray,
            )
            return
        pushed = int(data.get("pushed", 0) or 0)
        applied = int(data.get("applied", 0) or 0)
        duplicates = int(data.get("duplicates", 0) or 0)
        job["pushed"] += pushed
        job["applied"] += applied
        job["conflicts"] = int(data.get("conflicts", 0) or 0)
        job["pending"] = int(data.get("pending", 0) or 0)
        job["more"] = bool(data.get("more"))
        if self._journal_cancel:
            # Cancel lands between slices: this one's work is counted, nothing new is started.
            self._journal_sync = None
            self._close_journal_progress()
            if self.window is not None:
                self.window.statusBar().clearMessage()
            notifications.notify(
                i18n.tr("notification.sync_title"), i18n.tr("sync.cancelled"), tray=self.tray
            )
            self.hub.notify()
            return
        if job["more"]:
            if not pushed and not applied and not job["pending"]:
                if duplicates:
                    # Only duplicates: the history still on the bucket is already in this index
                    # (a restored vault's own journal_out). Nothing left to do — finish quietly.
                    job["more"] = False
                else:
                    # Nothing moved and nothing is queued: report it instead of spinning the timer.
                    self._journal_sync = None
                    self._close_journal_progress()
                    if self.window is not None:
                        self.window.statusBar().clearMessage()
                    notifications.notify(
                        i18n.tr("notification.sync_title"),
                        i18n.tr("sync.push_failed"),
                        tray=self.tray,
                    )
                    return
        if job["more"]:
            if self.window is not None:
                self.window.statusBar().showMessage(
                    i18n.tr(
                        "sync.step_progress",
                        pushed=job["pushed"],
                        remaining=job["pending"],
                    )
                )
            self._journal_sync_timer.start()
            return
        self._journal_sync = None
        self._close_journal_progress()
        if self.window is not None:
            self.window.statusBar().clearMessage()
        message = i18n.tr(
            "notification.sync_journal_done",
            pushed=job["pushed"],
            applied=job["applied"],
        )
        conflicts = int(job["conflicts"] or 0)
        if conflicts:
            message += " · " + i18n.tr("sync.conflicts", count=conflicts)
        notifications.notify(i18n.tr("notification.sync_title"), message, tray=self.tray)
        self.hub.notify()
        if conflicts:
            self.show_conflicts()

    def show_conflicts(self) -> int:
        """Ask the user about every pending sync conflict (never answers one for them)."""
        try:
            data = self.dispatch_ui("vault.conflicts", {})
        except Exception as exc:  # noqa: BLE001
            notifications.notify(
                i18n.tr("sync.conflicts"), i18n.tr("conflicts.failed", reason=str(exc)), tray=self.tray
            )
            return 0
        pending = list(data.get("conflicts") or [])
        if not pending:
            notifications.notify(
                i18n.tr("sync.conflicts"), i18n.tr("conflicts.none"), tray=self.tray
            )
            return 0
        dialog = ConflictsDialog(pending, self._resolve_conflict, self.window)
        dialog.exec()
        if dialog.resolved:
            self.hub.notify()
            notifications.notify(
                i18n.tr("sync.conflicts"),
                i18n.tr("conflicts.resolved", count=int(dialog.resolved)),
                tray=self.tray,
            )
        return int(dialog.resolved)

    def _resolve_conflict(self, conflict_id: int, choice: str) -> dict[str, Any]:
        """Answer one conflict through the service (the decision becomes an op)."""
        return dict(
            self.dispatch_ui(
                "vault.resolve_conflict", {"id": int(conflict_id), "choice": choice}
            ).get("result")
            or {}
        )

    def test_sync_connection(self) -> dict[str, Any]:
        """Test the S3 connection and show the result (Settings button)."""
        try:
            result = self.dispatch_ui("vault.sync_test", {}).get("connection") or {}
        except Exception as exc:  # noqa: BLE001 - show a friendly error
            result = {"ok": False, "error": error_message(exc)}
        if self.window is not None:
            if result.get("ok"):
                QMessageBox.information(
                    self.window,
                    i18n.tr("settings.sync_test"),
                    i18n.tr(
                        "sync.test_ok", objects=int(result.get("objects", 0))
                    ),
                )
            else:
                QMessageBox.warning(
                    self.window,
                    i18n.tr("settings.sync_test"),
                    i18n.tr(
                        "sync.test_failed",
                        reason=str(result.get("error") or ""),
                    ),
                )
        return result

    def take_write_access(self) -> bool:
        """Force-acquire the S3 write lock so this client may edit."""
        try:
            result = self.dispatch_ui("vault.sync_acquire", {"force": True})
        except Exception as exc:  # noqa: BLE001 - show a friendly error
            if self.window is not None:
                QMessageBox.warning(
                    self.window, i18n.tr("notification.sync_title"), error_message(exc)
                )
            return False
        self.hub.notify()
        sync = result.get("sync") or {}
        if self.tray is not None and self.tray.available:
            self.tray.set_sync_readonly(bool(sync.get("readonly")))
        if sync.get("readonly"):
            notifications.notify(
                i18n.tr("notification.sync_title"),
                i18n.tr("error.SYNC_READONLY"),
                tray=self.tray,
            )
            return False
        return True

    def release_write_access(self) -> bool:
        """Release the S3 write lock so another device may edit."""
        try:
            self.dispatch_ui("vault.sync_release", {})
        except Exception:  # noqa: BLE001 - best effort
            return False
        self.hub.notify()
        if self.tray is not None and self.tray.available:
            self.tray.set_sync_readonly(bool(self.sync_status().get("readonly")))
        return True

    def open_settings(self) -> None:
        """Open the settings (a view of the page in shell mode, the dialog with ``--classic``)."""
        if self.window is None:
            return
        if self.ui_mode == "shell":
            opener = getattr(self.window, "show_settings", None)
            if callable(opener):
                opener()
                return
            from ..shell.settingswindow import SettingsWindow

            if self.shell_settings is None:
                self.shell_settings = SettingsWindow(self, self.window)
            self.shell_settings.show_panel()
            return
        dialog = SettingsDialog(self, self.window)
        dialog.exec()
        self.hub.notify()

    def open_log_file(self) -> None:
        """Open the daemon log file with the desktop handler."""
        path = user_state_dir() / "daemon.log"
        QDesktopServices.openUrl(QUrl.fromLocalFile(str(path)))

    def about(self) -> None:
        """Show the About dialog."""
        QMessageBox.about(
            self.window,
            i18n.tr("about.title"),
            i18n.tr("about.text", version=__version__),
        )

    # ------------------------------------------------------------------ language
    def set_language(self, lang: str) -> None:
        """Switch the UI language live and persist it."""
        self.language = lang
        i18n.set_language(lang)
        theme.apply(self.qapp, lang)
        self.config.language = lang
        try:
            self.config.save()
        except Exception:  # noqa: BLE001
            pass
        if self.unlock_screen is not None:
            self.unlock_screen.set_language(lang)
        if self.tray is not None:
            self.tray.retranslate()
        if self.window is not None:
            # Menus and the embedded page follow the language; the page's own selector calls back
            # here too, so both directions stay in step.
            self.window.retranslate()

    # ------------------------------------------------------------- secret flow
    def _on_secret_request(self, request: dict) -> str:
        """Called from the socket thread: marshal onto the Qt thread."""
        self.secret_requested.emit(dict(request))
        return "pending"

    def _show_secret_request(self, request: dict) -> None:
        """Show the non-modal secret-request dialog."""
        dialog = SecretRequestDialog(self.window, request, self._resolve_request)
        self._secret_dialogs.append(dialog)
        path = "/" + str(request.get("path", "")).lstrip("/")
        from_web = str(request.get("origin") or "") == "web"
        notifications.notify(
            i18n.tr(
                "notification.secret_request_agent"
                if request.get("for_agent")
                else "notification.secret_request_web"
                if from_web
                else "notification.secret_request"
            ),
            path,
            tray=self.tray,
        )
        dialog.show()

    def _resolve_request(self, request: dict, approved: bool) -> None:
        """Answer one secret request: show it natively, or hand the approval to the browser.

        An agent's request (the tray shell is the only place its content may appear) opens the
        native viewer. A request that came from the web UI does **not**: approving it releases
        the text for that one path and the browser renders it in its own plain-text view, so
        nothing pops up over the page the user is already reading.
        """
        path = "/" + str(request.get("path", "")).lstrip("/")
        from_web = str(request.get("origin") or "") == "web"
        for_agent = bool(request.get("for_agent"))
        # An agent that asked to read the file itself gets one short-lived temp copy
        # (written by the session on resolve); the native viewer stays shut for it.
        if approved and not from_web and not for_agent:
            try:
                content = self.read(path)
                shown = True
                if self.ui_mode == "shell":
                    shown = self.show_secret_viewer(path, content)
                else:
                    viewer.open_viewer(
                        self.window, path, content, tray=self.tray, controller=self
                    )
                if shown:
                    self._log_secretfile(path)
            except VaultError as exc:
                if self.window is not None:
                    QMessageBox.warning(
                        self.window, i18n.tr("app.title"), error_message(exc)
                    )
        try:
            self.dispatch_ui(
                "vault.resolve_open_secret",
                {"request_id": request.get("request_id"), "approved": approved},
            )
        except Exception:  # noqa: BLE001 - the request may already be gone
            pass

    # ------------------------------------------------------------------ startup
    def _start_server(self) -> None:
        """Start the local socket server in the background."""
        try:
            runtime = runtime_dir()
            self.server = VaultSocketServer(self.service, runtime_dir=runtime)
            self.server.start()
        except AlreadyExists as exc:
            # Another process owns the socket: MCP calls go there and its activity never reaches
            # this tray. Say so instead of failing silently.
            self.server = None
            self.daemon_conflict = exc
            LOG.warning("daemon socket already served by another process: %s", exc)
        except Exception:  # noqa: BLE001 - no socket; the UI still works
            self.server = None

    # ---------------------------------------------------------------- web shell
    def web_settings(self) -> dict[str, Any]:
        """Return the effective ``web`` settings (defaults merged)."""
        settings = dict(WEB_DEFAULTS)
        try:
            raw = self.get_settings().get("web")
        except Exception:  # noqa: BLE001 - locked/absent vault uses the defaults
            raw = None
        if isinstance(raw, dict):
            settings.update(raw)
        return settings

    def _start_browser_bridge(self) -> None:
        """Serve the browser add-on's loopback listener (the shell itself opens no port).

        Only the autofill contract and the browser claim live here — no page, no web token. The
        ports walk the range the add-on probes, so it finds the bridge without configuration;
        the last resort is no bridge at all, which the add-on reports as "vault not running".
        """
        if self.service is None or self.bridge is not None:
            return
        for port in range(8788, 8799):  # the add-on's probe range
            try:
                server = WebServer(
                    self.service, port=port, runtime_dir=runtime_dir(), bridge_only=True
                )
                server.start()
            except OSError:
                continue
            self.bridge = server
            LOG.info("browser bridge listening on port %s", server.port)
            return
        LOG.warning("browser bridge: every port in 8788-8798 is taken")

    def _start_web(self) -> None:
        """Start the web UI in-process on the same session (SPEC/09 §A.1).

        Conflicts are never taken over: an existing ``web.token`` or a taken port
        leaves :attr:`web` as None and :attr:`web_conflict` True, and the tray's
        "open web UI" points at the already-running instance instead.
        """
        if self.service is None or self.web is not None:
            return
        settings = self.web_settings()
        if not bool(settings.get("enabled", True)):
            return
        host = str(settings.get("host") or "127.0.0.1")
        try:
            port = int(settings.get("port", 8788))
        except (TypeError, ValueError):
            port = 8788
        if self.self_test:
            # Headless self-tests must never fight over the default port.
            port = 0
        runtime = runtime_dir()
        stale = runtime / TOKEN_FILENAME
        if stale.exists():
            # A token file may be left behind by a crashed/stopped server: only treat it as a
            # live peer when its port actually answers, otherwise start our own server (and
            # remove the stale file, which would block us forever).
            if self._web_peer_alive():
                self.web_conflict = True
                LOG.warning(
                    "another web UI is already serving this vault (%s); not starting a second one",
                    stale,
                )
                return
            LOG.warning("removing a stale web token file: %s", stale)
            try:
                stale.unlink()
            except OSError:
                pass
        try:
            self.web = WebServer(self.service, host=host, port=port, runtime_dir=runtime)
            self.web.start()
        except OSError as exc:
            LOG.warning("could not start the in-process web UI on port %s: %s", port, exc)
            self.web = None
            self._web_error = i18n.tr("web.reason_port_busy", port=port)
            if port:
                # The configured port is taken by something that is not our web UI (a live
                # peer is handled above). Giving up here made both "open in browser" buttons
                # unusable, so take any free port instead.
                try:
                    self.web = WebServer(self.service, host=host, port=0, runtime_dir=runtime)
                    self.web.start()
                except OSError as exc2:
                    LOG.warning("could not start the in-process web UI at all: %s", exc2)
                    self.web = None
                    self._web_error = i18n.tr("web.reason_no_start")
                else:
                    self._web_error = None
                    LOG.info(
                        "web UI started on free port %s because %s was busy",
                        self.web.port,
                        port,
                    )
        if self.web is not None and bool(settings.get("open_browser_on_start")):
            self.open_web()

    def _sync_editor_web(self) -> None:
        """Tell the classic editor the effective web port and lock state."""
        if self.window is None or not hasattr(self.window, "editor"):
            return
        locked = self.session is None or bool(self.session.is_locked)
        self.window.editor.web_port = self.web.port if self.web is not None else None
        self.window.editor.set_locked(locked)

    # ------------------------------------------------------- external editor
    def _external_editor(self) -> ExternalEditor | None:
        """Return (creating it lazily) the external-editor helper for this session."""
        if self.session is None:
            return None
        if self._external is None:
            self._external = ExternalEditor(
                self.session,
                runtime_dir=runtime_dir(),
                on_saved=self._on_external_saved,
                on_error=self._on_external_error,
            )
            self._external_timer = QTimer(self)
            self._external_timer.setInterval(EXTERNAL_POLL_MS)
            self._external_timer.timeout.connect(self._poll_external)
            self._external_timer.start()
        return self._external

    def _poll_external(self) -> None:
        """Push back edits made in the external editor (SPEC/08 §B.7b)."""
        if self._external is None:
            return
        saved = self._external.poll()
        if saved:
            self.hub.notify()

    def _on_external_saved(self, path: str) -> None:
        """Tell the user that the external editor's change went into the vault."""
        notifications.notify(
            i18n.tr("editor.open_text_editor"),
            i18n.tr("editor.external_saved") + " " + path,
            tray=self.tray,
        )

    def _on_external_error(self, message: str) -> None:
        """Show why the external editor could not be used."""
        notifications.notify(
            i18n.tr("editor.open_text_editor"), message, tray=self.tray
        )

    def open_in_text_editor(self, path: str) -> bool:
        """Open ``path`` in the OS default text editor with automatic write-back.

        Only ``normal`` files: a ``secret``/``secretfile`` path is refused with an explanation
        (its content is displayed solely by the native viewer with the Copy button).
        """
        if self.self_test:
            return True
        if self.session is None or self.session.is_locked:
            self._notify_web_problem(i18n.tr("editor.browser_locked"))
            return False
        helper = self._external_editor()
        if helper is None:
            return False
        # Read the level from the metadata index (never assume "normal": guessing wrong would
        # hand a secret file to an external process). The UI passes the API form ("/folder/x")
        # while the index stores the canonical form, so normalize first — without this every
        # click reported "not found".
        try:
            logical = normalize_vault_path(path)
            row = self.session.index.require_file(logical)
            sensitivity = str(row.get("sensitivity") or "normal")
        except Exception as exc:  # noqa: BLE001 - unknown path: refuse rather than guess
            LOG.warning("open_in_text_editor: %r is not in the index (%s)", path, exc)
            self._on_external_error(i18n.tr("editor.external_not_found", path=path))
            return False
        target = helper.open(logical, sensitivity=sensitivity)
        if target is None:
            return False
        notifications.notify(
            i18n.tr("editor.open_text_editor"),
            i18n.tr("editor.external_started") + "\n" + str(target),
            tray=self.tray,
        )
        return True

    def _web_peer_alive(self, timeout: float = 0.4) -> bool:
        """True when the token file points at a web UI that actually answers."""
        path = runtime_dir() / TOKEN_FILENAME
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            port = int(data.get("port") or WEB_DEFAULTS["port"])
            host = str(data.get("host") or WEB_DEFAULTS["host"])
        except (OSError, ValueError, TypeError):
            return False
        import socket as _socket

        try:
            with _socket.create_connection((host, port), timeout=timeout):
                return True
        except OSError:
            return False

    def web_link(self) -> str | None:
        """Return the token URL of the running (or already-running) web UI.

        Never logged; the token is only ever handed to the clipboard/browser.
        """
        if self.web is not None:
            return f"{self.web.url}?token={self.web.token}"
        path = runtime_dir() / TOKEN_FILENAME
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None
        token = data.get("token")
        if not isinstance(token, str) or not token:
            return None
        port = data.get("port") or WEB_DEFAULTS["port"]
        host = WEB_DEFAULTS["host"]
        return f"http://{host}:{port}/?token={token}"

    def open_web(self) -> bool:
        """Open the web UI in the default browser (starting it if needed)."""
        if self.web is None and not self.web_conflict:
            self._start_web()
        link = self.web_link()
        if not link:
            notifications.notify(
                i18n.tr("tray.open_web"), i18n.tr("tray.web_unavailable"),
                tray=self.tray,
            )
            return False
        if self.self_test:
            return True
        QDesktopServices.openUrl(QUrl(link))
        return True

    def copy_web_link(self) -> bool:
        """Copy the token URL to the clipboard (one-time convenience, never logged)."""
        link = self.web_link()
        if not link:
            return False
        from PySide6.QtWidgets import QApplication

        QApplication.clipboard().setText(link)
        notifications.notify(
            i18n.tr("tray.copy_link"), i18n.tr("notification.copied"), tray=self.tray
        )
        return True

    def open_in_browser(self, path: str) -> bool:
        """Open ``path`` in the web UI at its note route (SPEC/08 §B.7).

        The token must survive: the deep-link is ``<link>#/note/<path>`` where ``link`` already
        carries ``?token=…``. Dropping the token (as the first version did, by splitting on
        ``?``) opened a page that could not authenticate, which looked like "nothing happens".
        Failures are always reported — a silent ``False`` was the other half of that complaint.
        """
        if self.self_test:
            return True
        if self.session is None or self.session.is_locked:
            self._notify_web_problem(i18n.tr("editor.browser_locked"))
            return False
        if self.web is None and not self.web_conflict:
            self._start_web()
        link = self.web_link()
        if not link:
            self._notify_web_problem(self._web_unavailable_message())
            return False
        # Never open the same note twice from a double click (or a duplicated signal wiring).
        now = time.monotonic()
        if self._last_browser_open[0] == path and now - self._last_browser_open[1] < 1.5:
            return True
        self._last_browser_open = (str(path), now)
        url = link + "#/note/" + quote(str(path), safe="")
        if QDesktopServices.openUrl(QUrl(url)):
            return True
        from PySide6.QtWidgets import QApplication

        QApplication.clipboard().setText(url)
        self._notify_web_problem(i18n.tr("editor.browser_copied"))
        return False

    def _web_unavailable_message(self) -> str:
        """Explain why the web UI could not be opened (with the recorded reason)."""
        reason = self._web_error or i18n.tr("web.reason_no_start")
        return i18n.tr("web.unavailable_reason", reason=reason)

    def _notify_web_problem(self, message: str) -> None:
        """Tell the user why the browser view did not open (never fail silently)."""
        LOG.info("web UI unavailable: %s", message)
        notifications.notify(i18n.tr("tray.open_web"), message, tray=self.tray)
        if self.window is not None and not self.self_test:
            QMessageBox.warning(self.window, i18n.tr("tray.open_web"), message)

    # ----------------------------------------------------------------- activity
    def _on_activity(self, event: dict) -> None:
        """Called from any thread: marshal the metadata event onto the Qt thread."""
        self.activity_reported.emit(dict(event))

    #: Minimum gap between two identical agent notifications (same source/kind/path).
    AGENT_NOTIFY_INTERVAL_MS = 1500

    def _notify_agent_access(self, event: dict) -> None:
        """Raise a desktop notification for an MCP/socket call (SPEC/09 §7)."""
        source = str(event.get("source", ""))
        kind = str(event.get("kind", ""))
        raw_path = event.get("path")
        path = "/" + str(raw_path).lstrip("/") if raw_path else ""
        query = str(event.get("query") or "").strip()
        key = (source, kind, path, query)
        now = now_ms()
        if now - self._agent_notified.get(key, 0) < self.AGENT_NOTIFY_INTERVAL_MS:
            return
        self._agent_notified[key] = now
        action_key = _ACTIVITY_KIND_KEYS.get(kind)
        action = i18n.tr(action_key) if action_key else kind
        body = i18n.tr("notification.agent_body", action=action, path=path)
        if query:
            body = i18n.tr(
                "notification.agent_search",
                tool=str(event.get("tool") or kind),
                query=query[:160],
            )
        elif event.get("tool"):
            body = i18n.tr("notification.agent_body_tool", tool=str(event["tool"]), path=path)
        notifications.notify(
            i18n.tr("notification.agent_title", source=source),
            body,
            tray=self.tray,
            icon=notif_icons.kind_icon(kind),
        )

    def _handle_activity(self, event: dict) -> None:
        """Update the feed, the tray badge/tooltip and the window status line."""
        self.activity.add(event)
        events = self.activity.events()
        if self.tray is not None:
            self.tray.set_activity(events)
        if (
            event.get("kind") == "read"
            and event.get("sensitivity") in ("secret", "secretfile")
        ):
            path = "/" + str(event.get("path", "")).lstrip("/")
            notifications.notify(
                i18n.tr("notification.secret_read"),
                i18n.tr(
                    "notification.secret_read_body",
                    path=path,
                    source=str(event.get("source", "")),
                ),
                tray=self.tray,
                icon=notif_icons.kind_icon("secret"),
            )
        elif (
            str(event.get("source")) in ActivityFeed.AGENT_SOURCES
            and str(event.get("outcome", "allow")) != "error"
        ):
            self._notify_agent_access(event)
        if self.window is not None and event.get("kind") == "read":
            self.window.set_last_read(event)

    def set_theme(self, preference: str) -> str:
        """Switch the appearance live and persist it in ``ui.json`` (SPEC/03 §2.1).

        A picture or note already on screen is brought along: the palette changes for every
        window, and the image viewer repaints its canvas so no white slab is left behind.
        """
        choice = theme.set_preference(preference)
        theme.refresh(self.qapp)
        for widget in (self.window, self.unlock_screen):
            if widget is not None and hasattr(widget, "apply_theme"):
                try:
                    widget.apply_theme()
                except Exception:  # noqa: BLE001 - cosmetic
                    pass
        if self.window is not None and hasattr(self.window, "refresh_theme"):
            try:
                self.window.refresh_theme()
            except Exception:  # noqa: BLE001 - cosmetic
                pass
        self.config.data["theme"] = choice
        try:
            self.config.save()
        except Exception:  # noqa: BLE001 - persistence is best effort
            pass
        return choice

    def calendar_preference(self) -> str:
        """Return ``jalali`` or ``gregorian`` for the dates in the UI."""
        value = str(self.config.data.get("calendar") or "")
        if value not in ("jalali", "gregorian"):
            value = "jalali" if self.language == "fa" else "gregorian"
        return value

    def font_preference(self) -> str:
        """Return the interface font family chosen in Settings ("" = the built-in stack)."""
        return str(self.config.data.get("font") or "").strip()

    def set_font(self, family: str) -> str:
        """Apply an interface font and persist it in ``ui.json``.

        The family is any font the device has; an empty value goes back to the bundled
        Vazirmatn stack. Only the page's typography changes — the native dialogs keep the
        platform font, which is what Qt draws them with.
        """
        choice = str(family or "").strip()
        self.config.data["font"] = choice
        try:
            self.config.save()
        except Exception:  # noqa: BLE001 - persistence is best effort
            pass
        window = self.window
        setter = getattr(window, "set_font", None)
        if callable(setter):
            try:
                setter(choice)
            except Exception:  # noqa: BLE001 - cosmetic
                pass
        return choice

    def set_calendar(self, mode: str) -> str:
        """Switch the UI's calendar and persist it (the page reformats every date)."""
        choice = mode if mode in ("jalali", "gregorian") else "gregorian"
        self.config.data["calendar"] = choice
        try:
            self.config.save()
        except Exception:  # noqa: BLE001 - persistence is best effort
            pass
        window = self.window
        setter = getattr(window, "set_calendar", None)
        if callable(setter):
            try:
                setter(choice)
            except Exception:  # noqa: BLE001 - cosmetic
                pass
        return choice

    def tray_available(self) -> bool:
        """Return True when a system tray icon is active."""
        return bool(self.tray is not None and self.tray.available)

    def quit(self) -> None:
        """Shut everything down and quit the application (asking about unsaved text)."""
        window = self.window
        guard = getattr(window, "confirm_discard", None)
        if callable(guard):
            try:
                if not guard():
                    return
            except Exception:  # noqa: BLE001 - the guard must not block quitting
                pass
        self.shutdown()
        self.qapp.quit()

    def shutdown(self) -> None:
        """Stop timers, the server and the session."""
        self._auto_lock_timer.stop()
        self.cancel_fingerprint_scan()   # no scan may outlive the app: it would claim the sensor
        # Last chance to remember the window arrangement the user set.
        if self.window is not None:
            self.window.save_layout()
        if self.server is not None:
            try:
                self.server.stop()
            except Exception:  # noqa: BLE001
                pass
            self.server = None
        if self.web is not None:
            try:
                self.web.stop()
            except Exception:  # noqa: BLE001
                pass
            self.web = None
        if self.bridge is not None:
            try:
                self.bridge.stop()
            except Exception:  # noqa: BLE001
                pass
            self.bridge = None
        if self.tray is not None:
            self.tray.hide()
        if self.unlock_screen is not None:
            # It owns a WebEngine page/profile now; release it explicitly for a clean tray quit.
            teardown = getattr(self.unlock_screen, "shutdown", None)
            if callable(teardown):
                try:
                    teardown()
                except Exception:  # noqa: BLE001 - teardown must never block quitting
                    pass
        if self.window is not None:
            self.window.set_quitting(True)
            self._shutdown_shell_panels()
            teardown = getattr(self.window, "shutdown", None)
            if callable(teardown):
                try:
                    teardown()
                except Exception:  # noqa: BLE001 - teardown must never block quitting
                    pass
        if self.session is not None:
            try:
                self.session.close()
            except Exception:  # noqa: BLE001
                pass


__all__ = [
    "VaultApplication",
    "SecretRequestDialog",
    "error_message",
    "AUTO_LOCK_TICK_MS",
    "AUTO_SCAN_DELAY_MS",
    "AUTO_SCAN_RETRY_MS",
    "AUTO_SCAN_RETRY_REASONS",
]
