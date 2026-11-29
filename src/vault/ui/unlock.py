"""Web-based unlock screen (SPEC/03 §2.1).

The startup screen is the same kind of page as the rest of the app: HTML/CSS/JS in a
``QWebEngineView``, with a QWebChannel bridge in place of the old Qt form. The native
features around it (open/create/restore, language, fingerprint quick unlock and its
backoff) stay in Python; the page only asks and renders.
"""

from __future__ import annotations

import json
import logging
import os
from typing import Any

from PySide6.QtCore import QFile, QIODevice, QObject, QTimer, QUrl, Signal, Slot
from PySide6.QtGui import QColor, QGuiApplication, QIcon
from PySide6.QtWebChannel import QWebChannel
from PySide6.QtWebEngineCore import (
    QWebEnginePage,
    QWebEngineProfile,
    QWebEngineScript,
    QWebEngineSettings,
    QWebEngineUrlRequestInfo,
    QWebEngineUrlRequestInterceptor,
)
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import QMainWindow

from ..config import app_paths
from . import i18n, theme

LOG = logging.getLogger(__name__)

_BACKOFF_AFTER = 5
_BACKOFF_STEP_SECONDS = 5

#: The QWebChannel client library, injected at document creation (a ``file://`` page
#: cannot be relied on to fetch a ``qrc:`` script on every platform).
_CHANNEL_RESOURCE = ":/qtwebchannel/qwebchannel.js"

#: Environment switch for debugging/headless setups; ``offscreen`` skips WebEngine by itself.
_WEB_DISABLED = os.environ.get("SECURE_VAULT_UNLOCK_WEB", "1").strip() == "0"


class _ButtonState(QObject):
    """A visibility/enabled/text model for a page button.

    The old screen exposed real ``QPushButton`` attributes; the controller and the
    self-test keep using the same tiny API while the page owns the pixels.
    """

    def __init__(self, parent: QObject) -> None:
        super().__init__(parent)
        self._visible = True
        self._enabled = True
        self._text = ""

    def setVisible(self, visible: bool) -> None:  # noqa: N802 - Qt naming
        self._visible = bool(visible)

    def isVisible(self) -> bool:  # noqa: N802 - Qt naming
        return self._visible

    def isHidden(self) -> bool:  # noqa: N802 - Qt naming
        return not self._visible

    def setEnabled(self, enabled: bool) -> None:  # noqa: N802 - Qt naming
        self._enabled = bool(enabled)

    def isEnabled(self) -> bool:  # noqa: N802 - Qt naming
        return self._enabled

    def setText(self, text: str) -> None:  # noqa: N802 - Qt naming
        self._text = str(text)

    def text(self) -> str:
        return self._text


class _LabelState(QObject):
    """Text/visibility model for the fingerprint status line."""

    def __init__(self, parent: QObject) -> None:
        super().__init__(parent)
        self._text = ""
        self._visible = False

    def setText(self, text: str) -> None:  # noqa: N802 - Qt naming
        self._text = str(text)

    def text(self) -> str:
        return self._text

    def setVisible(self, visible: bool) -> None:  # noqa: N802 - Qt naming
        self._visible = bool(visible)

    def isVisible(self) -> bool:  # noqa: N802 - Qt naming
        return self._visible

    def isHidden(self) -> bool:  # noqa: N802 - Qt naming
        return not self._visible


class _PasswordField(QObject):
    """The password model shared by the page and the controller.

    ``textEdited`` is kept for callers that drive the screen directly (the self-test
    does); edits made in the page arrive through the bridge and emit the same signal.
    """

    textEdited = Signal(str)

    def __init__(self, screen: "UnlockScreen") -> None:
        super().__init__(screen)
        self.screen = screen
        self._text = ""
        self._enabled = True

    def text(self) -> str:
        return self._text

    def setText(self, text: str) -> None:  # noqa: N802 - Qt naming
        self._text = str(text)
        self.screen._push_password(self._text)

    def clear(self) -> None:
        self._text = ""

    def setEnabled(self, enabled: bool) -> None:  # noqa: N802 - Qt naming
        self._enabled = bool(enabled)

    def isEnabled(self) -> bool:  # noqa: N802 - Qt naming
        return self._enabled

    def setFocus(self) -> None:  # noqa: N802 - Qt naming
        self.screen._focus_password()

    def setPlaceholderText(self, _text: str) -> None:  # noqa: N802 - Qt naming
        pass

    def setEchoMode(self, _mode: Any) -> None:  # noqa: N802 - Qt naming
        pass


class _Bridge(QObject):
    """The small callable surface the page gets (``channel.objects.unlock``)."""

    def __init__(self, screen: "UnlockScreen") -> None:
        super().__init__(screen)
        self.screen = screen

    @Slot()
    def ready(self) -> None:
        self.screen._on_page_ready()

    @Slot(str)
    def passwordChanged(self, value: str) -> None:  # noqa: N802 - JS naming
        self.screen._on_password_changed(value)

    @Slot(str)
    def unlock(self, value: str) -> None:
        self.screen._on_unlock(value)

    @Slot()
    def openVault(self) -> None:  # noqa: N802 - JS naming
        self.screen.open_vault_requested.emit()

    @Slot()
    def createVault(self) -> None:  # noqa: N802 - JS naming
        self.screen.create_vault_requested.emit()

    @Slot()
    def importVault(self) -> None:  # noqa: N802 - JS naming
        self.screen.import_vault_requested.emit()

    @Slot()
    def fingerprint(self) -> None:
        self.screen.fingerprint_requested.emit()

    @Slot()
    def enableFingerprint(self) -> None:  # noqa: N802 - JS naming
        self.screen.fingerprint_enable_requested.emit()

    @Slot()
    def cancelScan(self) -> None:  # noqa: N802 - JS naming
        # The controller stops the sensor on this signal; it is also what typing does.
        self.screen.password_edited.emit()

    @Slot(str)
    def setLanguage(self, lang: str) -> None:  # noqa: N802 - JS naming
        self.screen._on_language(lang)


class _UnlockPage(QWebEnginePage):
    """Forward page console output to the app log so a broken bridge is visible."""

    def javaScriptConsoleMessage(  # noqa: N802 - Qt API
        self, level: Any, message: str, line: int, source: str
    ) -> None:
        LOG.debug("unlock page: %s (%s:%s)", message, source, line)


class _Guard(QWebEngineUrlRequestInterceptor):
    """Allow only the local files the unlock page owns; no network from this window."""

    ALLOWED = frozenset({"file", "qrc", "data", "blob", "about"})

    def interceptRequest(self, info: QWebEngineUrlRequestInfo) -> None:  # noqa: N802 - Qt API
        if info.requestUrl().scheme() not in self.ALLOWED:
            LOG.warning("blocked a non-local request from the unlock page: %s", info.requestUrl().toString())
            info.block(True)


def _web_available() -> bool:
    """Return True when this run should use the HTML screen (not the offscreen self-test)."""
    if _WEB_DISABLED:
        return False
    return os.environ.get("QT_QPA_PLATFORM", "").strip().lower() not in ("offscreen", "minimal")


class UnlockScreen(QMainWindow):
    """The pre-unlock window: an HTML page with a QWebChannel bridge."""

    unlock_requested = Signal(str)
    open_vault_requested = Signal()
    create_vault_requested = Signal()
    import_vault_requested = Signal()
    language_selected = Signal(str)
    fingerprint_requested = Signal()
    fingerprint_enable_requested = Signal()
    password_edited = Signal()

    def __init__(self, parent: Any = None) -> None:
        """Build the state models, the page and the bridge."""
        super().__init__(parent)
        self.failed_attempts = 0
        self._locked_until = 0
        self._scanning = False
        self._password_busy = False
        self._backoff_active = False
        self._fingerprint_state: dict[str, Any] = {}
        self._fingerprint_hint = ""
        self._fingerprint_status_text = ""
        self._error = ""
        self._lockout_text = ""
        self._vault_title = ""
        self._vault_path = ""
        self._page_ready = False
        self._page_loaded = False
        self._web = False
        self._centered = False
        self.view: QWebEngineView | None = None
        self.page: _UnlockPage | None = None
        self.channel: QWebChannel | None = None
        self._bridge: _Bridge | None = None
        self._guard: _Guard | None = None

        #: Kept as attributes because the controller and tests read them.
        self.password = _PasswordField(self)
        self.unlock_button = _ButtonState(self)
        self.fingerprint_button = _ButtonState(self)
        self.fingerprint_enable_button = _ButtonState(self)
        self.fingerprint_status = _LabelState(self)

        self.password.textEdited.connect(lambda _text: self.password_edited.emit())

        self.setObjectName("unlock-screen")
        self.setWindowTitle(i18n.tr("unlock.window_title"))
        try:
            self.setWindowIcon(QIcon(str(app_paths().assets_dir / "icon.svg")))
        except Exception:  # noqa: BLE001 - an icon is cosmetic
            pass

        self._backoff_timer = QTimer(self)
        self._backoff_timer.setSingleShot(True)
        self._backoff_timer.timeout.connect(self._end_backoff)

        self.setMinimumSize(460, 600)
        self.resize(500, 700)
        self._build_web()
        self._apply_theme()
        i18n.bind(self, self.retranslate)

    # ------------------------------------------------------------------ the page
    def _build_web(self) -> None:
        """Create the web view, inject QWebChannel and load the local page."""
        if not _web_available():
            return
        webui = app_paths().webui_dir
        html = (webui / "unlock.html").resolve()
        if not html.is_file():
            LOG.error("unlock page is missing: %s", html)
            return

        view = QWebEngineView(self)
        profile = QWebEngineProfile(view)
        profile.setHttpCacheType(QWebEngineProfile.HttpCacheType.NoCache)
        profile.setPersistentCookiesPolicy(
            QWebEngineProfile.PersistentCookiesPolicy.NoPersistentCookies
        )
        page = _UnlockPage(profile, view)
        view.setPage(page)
        self.setCentralWidget(view)

        settings = page.settings()
        settings.setAttribute(
            QWebEngineSettings.WebAttribute.LocalContentCanAccessRemoteUrls, False
        )
        settings.setAttribute(
            QWebEngineSettings.WebAttribute.LocalContentCanAccessFileUrls, True
        )
        settings.setAttribute(
            QWebEngineSettings.WebAttribute.JavascriptCanOpenWindows, False
        )
        settings.setAttribute(QWebEngineSettings.WebAttribute.PluginsEnabled, False)

        guard = _Guard(self)
        profile.setUrlRequestInterceptor(guard)
        self._guard = guard

        bg = theme.colors().get("bg", "#17181c")
        page.setBackgroundColor(QColor(bg))

        bridge = _Bridge(self)
        channel = QWebChannel(page)
        channel.registerObject("unlock", bridge)
        page.setWebChannel(channel)
        self._bridge = bridge
        self.channel = channel

        script = QWebEngineScript()
        resource = QFile(_CHANNEL_RESOURCE)
        if resource.open(QIODevice.OpenModeFlag.ReadOnly):
            try:
                source = bytes(resource.readAll()).decode("utf-8")
            finally:
                resource.close()
            script.setName("qwebchannel")
            script.setSourceCode(source)
            script.setInjectionPoint(QWebEngineScript.InjectionPoint.DocumentCreation)
            script.setWorldId(QWebEngineScript.ScriptWorldId.MainWorld)
            page.scripts().insert(script)
        else:
            LOG.error("could not read %s", _CHANNEL_RESOURCE)

        self.view = view
        self.page = page
        self._web = True
        page.loadFinished.connect(self._on_loaded)

        url = QUrl.fromLocalFile(str(html))
        url.setQuery(
            "lang=%s&theme=%s"
            % (
                "fa" if i18n.lang == "fa" else "en",
                "dark" if theme.is_dark() else "light",
            )
        )
        page.load(url)

    def _on_loaded(self, ok: bool) -> None:
        """Push the current state once the local page has loaded."""
        self._page_loaded = bool(ok)
        if not ok:
            LOG.error("the unlock page failed to load")
            return
        self._push_state()

    def _on_page_ready(self) -> None:
        """The page has connected over QWebChannel; send the initial state."""
        self._page_ready = True
        self._push_state()
        self._focus_password()

    def _apply_theme(self) -> None:
        """Keep the native surface and the page background in the same theme."""
        bg = theme.colors().get("bg", "#17181c")
        if self.page is not None:
            self.page.setBackgroundColor(QColor(bg))
        self.setStyleSheet(f"QMainWindow {{ background: {bg}; }}")

    def _state(self) -> dict[str, Any]:
        """Build the JSONable view of the screen for the page."""
        available = bool(self._fingerprint_state.get("available"))
        enabled = bool(self._fingerprint_state.get("enabled"))
        strings = {
            "title": i18n.tr("unlock.title"),
            "subtitle": i18n.tr("web.subtitle_password"),
            "password": i18n.tr("unlock.password"),
            "password_placeholder": i18n.tr("unlock.password_placeholder"),
            "unlock": i18n.tr("unlock.unlock"),
            "unlocking": i18n.tr("web.unlocking"),
            "caps_lock": i18n.tr("unlock.caps_lock"),
            "password_required": i18n.tr("unlock.password_required"),
            "open_another": i18n.tr("unlock.open_another"),
            "create_new": i18n.tr("unlock.create_new"),
            "import_s3": i18n.tr("unlock.import"),
            "fingerprint": i18n.tr("unlock.fingerprint"),
            "fingerprint_enable": i18n.tr("unlock.fingerprint_enable"),
            "fingerprint_waiting": i18n.tr("web.fingerprint_scanning"),
            "cancel": i18n.tr("web.cancel"),
            "or": i18n.tr("web.or"),
            "footer": i18n.tr("web.login_footer"),
            "language": i18n.tr("web.language"),
            "password_show": i18n.tr("web.password_show"),
            "password_hide": i18n.tr("web.password_hide"),
            "languages": [
                {"code": "fa", "label": i18n.tr("language.fa")},
                {"code": "en", "label": i18n.tr("language.en")},
            ],
        }
        disabled = not self._controls_enabled()
        return {
            "lang": "fa" if i18n.lang == "fa" else "en",
            "dir": "rtl" if i18n.lang == "fa" else "ltr",
            "theme": "dark" if theme.is_dark() else "light",
            "strings": strings,
            "vault_path": self._vault_path,
            "error": self._error,
            "lockout": self._lockout_text,
            "password_busy": self._password_busy,
            "password_disabled": disabled,
            "unlock_disabled": disabled,
            "busy": self._scanning,
            "fingerprint": {
                "available": available,
                "enabled": enabled,
                "hint": self._fingerprint_hint,
                "status": self._fingerprint_status_text,
            },
        }

    def _push_state(self) -> None:
        """Run one state update in the page (safe before the page is ready)."""
        if not (self._web and self._page_ready and self.page is not None):
            return
        payload = json.dumps(self._state(), ensure_ascii=False)
        try:
            self.page.runJavaScript(
                "window.vaultUnlock && window.vaultUnlock.applyState(%s)" % payload
            )
        except Exception:  # noqa: BLE001 - a torn-down page is not an error
            LOG.debug("could not push unlock state", exc_info=True)
        self._fit_height()

    def _fit_height(self) -> None:
        """Grow the window to the page so the unlock form never shows a scrollbar."""
        if not (self._web and self.page is not None):
            return
        self._fit_round = 0
        self._measure_page()

    def _measure_page(self) -> None:
        """Ask the page for its content height (one measurement per round)."""
        if self.page is None:
            return
        try:
            self.page.runJavaScript(
                "document.documentElement.scrollHeight", self._apply_page_height
            )
        except Exception:  # noqa: BLE001 - a torn-down page is not an error
            LOG.debug("could not measure the unlock page", exc_info=True)

    def _apply_page_height(self, value: Any) -> None:
        """Resize to the measured content height (frame included) within the screen."""
        view = self.view
        if view is None:
            return
        try:
            needed = int(value)
        except (TypeError, ValueError):
            return
        chrome = max(self.height() - view.height(), 0)  # title bar + frame
        target = max(self.minimumHeight(), needed + chrome)
        screen = self.screen()
        if screen is not None:
            target = min(target, screen.availableGeometry().height())
        if abs(self.height() - target) <= 4:
            return
        self.resize(self.width(), target)
        # one resize can reflow the page, and the web font lands a beat later: measure again
        self._fit_round += 1
        if self._fit_round < 6:
            QTimer.singleShot(120, self._measure_page)

    # ------------------------------------------------------------------ helpers
    def _controls_enabled(self) -> bool:
        """True when neither a scan, a password attempt nor a backoff is in charge."""
        return not (self._password_busy or self._scanning or self._backoff_active)

    def _push_password(self, value: str) -> None:
        """Mirror a programmatic password value into the page."""
        if not (self._web and self._page_ready and self.page is not None):
            return
        try:
            self.page.runJavaScript(
                "window.vaultUnlock && window.vaultUnlock.setPassword(%s)"
                % json.dumps(str(value), ensure_ascii=False)
            )
        except Exception:  # noqa: BLE001
            LOG.debug("could not set the page password", exc_info=True)

    def _focus_password(self) -> None:
        """Move focus to the password field in the page."""
        if not (self._web and self._page_ready and self.page is not None):
            return
        try:
            self.page.runJavaScript(
                "window.vaultUnlock && window.vaultUnlock.focusPassword()"
            )
        except Exception:  # noqa: BLE001
            LOG.debug("could not focus the page password", exc_info=True)

    def _clear_password(self) -> None:
        """Drop the typed password from the page and the Python model."""
        self.password.clear()
        if not (self._web and self.page is not None):
            return
        try:
            self.page.runJavaScript(
                "window.vaultUnlock && window.vaultUnlock.clearPassword()"
            )
        except Exception:  # noqa: BLE001
            LOG.debug("could not clear the page password", exc_info=True)

    # ------------------------------------------------------------ page -> python
    def _on_password_changed(self, value: str) -> None:
        """Mirror page typing into the model and let the controller cancel the scan."""
        self.password._text = str(value)  # noqa: SLF001 - the model is this class's field
        if self._error:
            self._error = ""
            self._push_state()
        self.password_edited.emit()

    def _on_unlock(self, value: str) -> None:
        """Ask the controller to verify the password; the page shows a spinner meanwhile."""
        self.password._text = str(value)  # noqa: SLF001
        self._error = ""
        self._password_busy = True
        self._push_state()
        self.unlock_requested.emit(value)

    def _on_language(self, lang: str) -> None:
        """Switch the UI language and notify the controller."""
        if lang not in ("fa", "en"):
            return
        i18n.set_language(lang)
        self.language_selected.emit(lang)

    # ------------------------------------------------------------ public state
    def set_vault_info(self, title: str, path: str) -> None:
        """Show the vault title and the full home path."""
        self._vault_title = str(title)
        self._vault_path = str(path)
        self._push_state()

    def show_error(self, message: str) -> None:
        """Show one inline error (never a modal)."""
        self._error = str(message)
        self._password_busy = False
        self._push_state()
        self._focus_password()

    def clear_error(self) -> None:
        """Clear the inline error."""
        self._error = ""
        self._password_busy = False
        self._push_state()

    def notify_failure(self) -> None:
        """Record a failed attempt and start the backoff once the threshold is hit."""
        self.failed_attempts += 1
        self._password_busy = False
        if self.failed_attempts >= _BACKOFF_AFTER:
            seconds = _BACKOFF_STEP_SECONDS * self.failed_attempts
            self._locked_until = self.failed_attempts
            self._backoff_active = True
            self._lockout_text = i18n.tr("unlock.locked_out", seconds=seconds)
            self.unlock_button.setEnabled(False)
            self.password.setEnabled(False)
            self._backoff_timer.start(seconds * 1000)
        self._push_state()

    def _end_backoff(self) -> None:
        """Re-enable input after the backoff window."""
        self._backoff_active = False
        self._lockout_text = ""
        if self._scanning:
            self._push_state()
            return
        self.unlock_button.setEnabled(True)
        self.password.setEnabled(True)
        self._error = ""
        self._push_state()
        self._focus_password()

    def reset_failures(self) -> None:
        """Forget failed attempts after a successful unlock."""
        self.failed_attempts = 0
        self._locked_until = 0
        self._backoff_active = False
        self._lockout_text = ""
        self._password_busy = False
        self._backoff_timer.stop()
        self._push_state()

    # ----------------------------------------------------------- quick unlock
    def set_fingerprint_state(self, state: dict[str, Any]) -> None:
        """Reflect the quick-unlock state: sensor availability and a stored record."""
        self._fingerprint_state = dict(state or {})
        available = bool(self._fingerprint_state.get("available"))
        enabled = bool(self._fingerprint_state.get("enabled"))
        self.fingerprint_button.setVisible(enabled)
        self.fingerprint_button.setEnabled(enabled and self._controls_enabled())
        self.fingerprint_enable_button.setVisible(available and not enabled)
        self.fingerprint_enable_button.setEnabled(
            available and not enabled and self._controls_enabled()
        )
        reason = str(self._fingerprint_state.get("reason") or "")
        hint = ""
        if enabled:
            fingers = ", ".join(self._fingerprint_state.get("fingers") or [])
            if fingers:
                hint = i18n.tr("unlock.fingerprint_enabled", fingers=fingers)
        elif available:
            hint = i18n.tr("unlock.fingerprint_enable_hint")
        elif reason == "no_enrolled_finger":
            hint = i18n.tr("unlock.fingerprint_no_enrolment")
        elif reason in ("fprintd_missing", "no_device"):
            hint = i18n.tr("unlock.fingerprint_no_sensor")
        self._fingerprint_hint = hint
        if not enabled:
            self._scanning = False
            self._fingerprint_status_text = ""
            self.fingerprint_status.setText("")
            self.fingerprint_status.setVisible(False)
        self._push_state()

    def set_fingerprint_busy(self, busy: bool, message: str | None = None) -> None:
        """Show a scan in progress (controls disabled) or the outcome ``message``."""
        self._scanning = bool(busy)
        self._password_busy = False
        self.fingerprint_button.setEnabled(
            not busy and self.fingerprint_button.isVisible() and not self._backoff_active
        )
        self.fingerprint_enable_button.setEnabled(
            not busy
            and self.fingerprint_enable_button.isVisible()
            and not self._backoff_active
        )
        self.unlock_button.setEnabled(not busy and not self._backoff_active)
        self.password.setEnabled(not busy and not self._backoff_active)
        text = message or (i18n.tr("unlock.fingerprint_scanning") if busy else "")
        self._fingerprint_status_text = text
        self.fingerprint_status.setText(text)
        self.fingerprint_status.setVisible(bool(text))
        self._push_state()

    def fingerprint_state(self) -> dict[str, Any]:
        """Return the last state handed to :meth:`set_fingerprint_state`."""
        return dict(self._fingerprint_state)

    # ------------------------------------------------------------------ i18n
    def set_language(self, lang: str) -> None:
        """Apply the language choice (the page rebuilds its strings from the state)."""
        if not lang:
            return
        self.setWindowTitle(i18n.tr("unlock.window_title"))
        self._apply_theme()
        self._push_state()

    def retranslate(self) -> None:
        """Re-apply translated strings after a language switch."""
        self.setWindowTitle(i18n.tr("unlock.window_title"))
        self._state()  # touches every key so a missing translation is visible early
        self._push_state()

    # ----------------------------------------------------------------- window
    def showEvent(self, event: Any) -> None:  # noqa: N802 - Qt naming
        """Center once, apply the theme and focus the page field."""
        super().showEvent(event)
        self._apply_theme()
        if not self._centered:
            screen = self.screen() or QGuiApplication.primaryScreen()
            if screen is not None:
                geo = screen.availableGeometry()
                self.move(geo.center() - self.rect().center())
            self._centered = True
        if self.view is not None:
            self.view.setFocus()
        self._push_state()

    def hideEvent(self, event: Any) -> None:  # noqa: N802 - Qt naming
        """Never leave a typed password or a stale error behind."""
        super().hideEvent(event)
        self._clear_password()
        self._error = ""
        self._password_busy = False
        self._scanning = False
        self._fingerprint_status_text = ""
        self.fingerprint_status.setText("")
        self.fingerprint_status.setVisible(False)
        self._push_state()

    def shutdown(self) -> None:
        """Release the page and its profile before the application quits.

        QtWebEngine warns (and can crash) when a profile is destroyed while its page still
        exists. The shell window already does this explicitly; the unlock page needs the same
        treatment because it now owns a WebEngine profile too.
        """
        self._backoff_timer.stop()
        try:
            if self.page is not None:
                self.page.deleteLater()
            if self.view is not None:
                self.view.deleteLater()
            from PySide6.QtCore import QCoreApplication, QEvent

            QCoreApplication.sendPostedEvents(None, QEvent.Type.DeferredDelete)
        except Exception:  # noqa: BLE001 - teardown must never raise
            LOG.debug("unlock page teardown failed", exc_info=True)


__all__ = ["UnlockScreen"]
