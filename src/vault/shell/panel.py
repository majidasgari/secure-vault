"""A small ``QWebEngineView`` window for a page that is *not* the main SPA (SPEC/03 §0).

The unlock screen, the secret viewer and the settings page are HTML pages that live beside the
SPA but must not share its document: a note body is untrusted text, and a password or a sync key
should never be readable from the DOM that renders it. Each page gets its own off-the-record
profile and one QWebChannel object, is loaded from ``file://`` (the same mechanism the unlock
window uses), and is allowed to fetch nothing outside the local document.
"""

from __future__ import annotations

import logging
from typing import Any

from PySide6.QtCore import QFile, QIODevice, QObject, QUrl
from PySide6.QtGui import QColor, QIcon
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
from PySide6.QtWidgets import QDialog, QVBoxLayout

from ..config import app_paths
from ..ui import i18n, theme

LOG = logging.getLogger(__name__)

#: The QWebChannel client library, injected at document creation (as the unlock page does).
CHANNEL_RESOURCE = ":/qtwebchannel/qwebchannel.js"


class _PanelPage(QWebEnginePage):
    """Forward page console output to the app log."""

    def javaScriptConsoleMessage(  # noqa: N802 - Qt API
        self, level: Any, message: str, line: int, source: str
    ) -> None:
        """Log a page message instead of dropping it."""
        LOG.debug("panel page (%s:%s): %s", source, line, message)


class _Guard(QWebEngineUrlRequestInterceptor):
    """Refuse every request that is not part of the local document."""

    ALLOWED = frozenset({"file", "data", "blob", "about", "vault", "qrc"})

    def interceptRequest(self, info: QWebEngineUrlRequestInfo) -> None:  # noqa: N802 - Qt API
        """Block network access from a page that only needs its own files."""
        scheme = info.requestUrl().scheme()
        if scheme not in self.ALLOWED:
            LOG.warning(
                "blocked a non-local request from a panel: %s",
                info.requestUrl().toString(),
            )
            info.block(True)


class WebPanel(QDialog):
    """A resizable dialog whose whole surface is one local HTML page."""

    def __init__(
        self,
        parent: Any,
        *,
        page_name: str,
        bridge: QObject,
        object_name: str,
        title: str,
        width: int = 760,
        height: int = 620,
        minimum: tuple[int, int] = (420, 360),
    ) -> None:
        """Build the profile, the guarded page and the channel for ``page_name``."""
        super().__init__(parent)
        self.setWindowTitle(title)
        self.setModal(False)
        self.resize(width, height)
        self.setMinimumSize(*minimum)
        try:
            self.setWindowIcon(QIcon(str(app_paths().assets_dir / "icon.svg")))
        except Exception:  # noqa: BLE001 - an icon is cosmetic
            pass

        layout = QVBoxLayout(self)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)

        self.view = QWebEngineView(self)
        profile = QWebEngineProfile(self.view)
        profile.setHttpCacheType(QWebEngineProfile.HttpCacheType.NoCache)
        profile.setPersistentCookiesPolicy(
            QWebEngineProfile.PersistentCookiesPolicy.NoPersistentCookies
        )
        self.page = _PanelPage(profile, self.view)
        self.view.setPage(self.page)
        layout.addWidget(self.view)

        settings = self.page.settings()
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
        settings.setAttribute(QWebEngineSettings.WebAttribute.LocalStorageEnabled, False)

        self._guard = _Guard(self)
        profile.setUrlRequestInterceptor(self._guard)
        self._profile = profile

        background = theme.colors().get("bg", "#17181c")
        self.page.setBackgroundColor(QColor(background))

        self.channel = QWebChannel(self.page)
        self.channel.registerObject(object_name, bridge)
        self.page.setWebChannel(self.channel)
        self.bridge = bridge

        script = QWebEngineScript()
        resource = QFile(CHANNEL_RESOURCE)
        if resource.open(QIODevice.OpenModeFlag.ReadOnly):
            try:
                source = bytes(resource.readAll()).decode("utf-8")
            finally:
                resource.close()
            script.setName("qwebchannel")
            script.setSourceCode(source)
            script.setInjectionPoint(QWebEngineScript.InjectionPoint.DocumentCreation)
            script.setWorldId(QWebEngineScript.ScriptWorldId.MainWorld)
            self.page.scripts().insert(script)
        else:
            LOG.error("could not read %s", CHANNEL_RESOURCE)

        html = (app_paths().webui_dir / page_name).resolve()
        if not html.is_file():
            LOG.error("the %s page is missing: %s", page_name, html)
        url = QUrl.fromLocalFile(str(html))
        url.setQuery(
            "lang=%s&dir=%s&theme=%s"
            % (
                i18n.lang if i18n.lang in ("fa", "en") else "fa",
                "rtl" if i18n.lang != "en" else "ltr",
                "dark" if theme.is_dark() else "light",
            )
        )
        self.page.load(url)

    def run(self, script: str) -> None:
        """Run a small script in the page (never raises: the page may be gone)."""
        try:
            self.page.runJavaScript(script)
        except Exception:  # noqa: BLE001 - a closed page is not an error
            pass

    def set_title(self, title: str) -> None:
        """Set the native window title."""
        self.setWindowTitle(title or i18n.tr("app.title"))

    def shutdown(self) -> None:
        """Release the page and the profile before the application quits.

        QtWebEngine warns (and can crash on teardown) when a profile is destroyed while its page
        still exists, so the page is deleted explicitly here — the same rule the shell window
        follows for its own page.
        """
        try:
            self.page.deleteLater()
            self.view.deleteLater()
            from PySide6.QtCore import QCoreApplication, QEvent

            QCoreApplication.sendPostedEvents(None, QEvent.Type.DeferredDelete)
        except Exception:  # noqa: BLE001 - teardown must never raise
            pass


__all__ = ["CHANNEL_RESOURCE", "WebPanel"]
