"""Serve the SPA (and its read-only API) to the shell over ``vault://app``.

A custom URL scheme is used instead of a loopback HTTP server so the desktop app opens **no
port**: nothing outside this process can reach the page or the vault, and there is no token
file to protect or leak. Static files come from ``src/vault/webui``; ``GET /api/*`` calls go to
:class:`~vault.shell.localapi.LocalAPI`. Writes cannot use this transport (Chromium does not
deliver a POST body reliably over custom schemes), so they go through the QWebChannel bridge.
"""

from __future__ import annotations

import mimetypes
import posixpath
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlsplit

from PySide6.QtCore import QBuffer, QByteArray, QFile, QIODevice
from PySide6.QtWebEngineCore import (
    QWebEngineUrlRequestJob,
    QWebEngineUrlScheme,
    QWebEngineUrlSchemeHandler,
)

from ..config import app_paths

#: The scheme name (``vault://app/...``).
SCHEME = b"vault"

#: The host the page is served under: ``vault://app/index.html``.
APP_HOST = "app"

#: The Qt resource that provides the QWebChannel client library.
CHANNEL_RESOURCE = ":/qtwebchannel/qwebchannel.js"

_EXTRA_TYPES = {
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".ttf": "font/ttf",
    ".ico": "image/x-icon",
    ".wasm": "application/wasm",
}


def register_scheme() -> None:
    """Register ``vault://`` with the flags the page needs (call before ``QApplication``).

    ``SecureScheme`` makes it a secure context (needed for the clipboard API and the visual
    editor), ``LocalScheme`` keeps it out of the network stack, and ``FetchApiAllowed`` lets the
    page talk to its own scheme with ``fetch`` for the read-only endpoints.
    """
    rule = QWebEngineUrlScheme(SCHEME)
    rule.setSyntax(QWebEngineUrlScheme.Syntax.Host)
    rule.setFlags(
        QWebEngineUrlScheme.Flag.SecureScheme
        | QWebEngineUrlScheme.Flag.LocalScheme
        | QWebEngineUrlScheme.Flag.LocalAccessAllowed
        | QWebEngineUrlScheme.Flag.FetchApiAllowed
        | QWebEngineUrlScheme.Flag.CorsEnabled
    )
    QWebEngineUrlScheme.registerScheme(rule)


class _SchemeHandler(QWebEngineUrlSchemeHandler):
    """Answer ``vault://app/*`` requests from disk, Qt resources and the local API."""

    def __init__(self, api: Any, *, webui_dir: Path | None = None) -> None:
        """Bind the handler to ``api`` and the SPA directory."""
        super().__init__()
        paths = app_paths()
        self.api = api
        self.webui_dir = Path(webui_dir) if webui_dir is not None else paths.webui_dir
        self.assets_dir = paths.assets_dir
        #: Strong references to the reply devices (a collected QBuffer truncates the reply).
        self._buffers: dict[int, QBuffer] = {}

    # ------------------------------------------------------------------ entry point
    def requestStarted(self, job: QWebEngineUrlRequestJob) -> None:  # noqa: N802 - Qt API
        """Serve one request; never raise into Qt's network stack."""
        try:
            self._serve(job)
        except Exception:  # noqa: BLE001 - a broken request must not kill the process
            job.fail(QWebEngineUrlRequestJob.Error.RequestFailed)

    def _serve(self, job: QWebEngineUrlRequestJob) -> None:
        url = job.requestUrl()
        path = unquote(url.path() or "/")
        method = bytes(job.requestMethod() or b"GET").decode("ascii", "replace")
        if method not in ("GET", "HEAD"):
            job.fail(QWebEngineUrlRequestJob.Error.RequestInvalid)
            return
        if path in ("/", ""):
            path = "/index.html"
        if path == "/vendor/qwebchannel.js":
            self._reply_resource(job, CHANNEL_RESOURCE, "text/javascript; charset=utf-8")
            return
        if path.startswith("/api/fonts/"):
            name = posixpath.basename(path)
            font = self.assets_dir / name
            if font.is_file() and name.lower().endswith(".ttf"):
                self._reply_bytes(job, font.read_bytes(), "font/ttf", cache=True)
            else:
                self._reply_json(job, 404, {"ok": False, "error": {"code": "NOT_FOUND"}})
            return
        if path.startswith("/api/"):
            query = parse_qs(urlsplit(url.toString()).query)
            response = self.api.get(path, query)
            self._reply_bytes(
                job,
                response.body,
                response.content_type,
                status=response.status,
            )
            return
        if path == "/favicon.ico":
            icon = self.assets_dir / "secure-vault.ico"
            if icon.is_file():
                self._reply_bytes(job, icon.read_bytes(), "image/x-icon", cache=True)
            else:
                job.fail(QWebEngineUrlRequestJob.Error.UrlNotFound)
            return
        self._reply_static(job, path)

    # ---------------------------------------------------------------------- static
    def _reply_static(self, job: QWebEngineUrlRequestJob, path: str) -> None:
        """Serve one file from ``webui_dir`` (``/static/x`` is the same as ``/x``)."""
        relative = path[len("/static/"):] if path.startswith("/static/") else path.lstrip("/")
        root = self.webui_dir.resolve()
        target = (root / relative).resolve()
        if root not in target.parents and target != root:
            job.fail(QWebEngineUrlRequestJob.Error.RequestDenied)
            return
        if not target.is_file():
            job.fail(QWebEngineUrlRequestJob.Error.UrlNotFound)
            return
        data = target.read_bytes()
        if relative == "index.html":
            # The page learns it is inside the shell *before* app.js runs: one injected script
            # owns the bridge, and nothing in a browser ever sees it.
            data = data.replace(
                b"</head>",
                b'  <script src="/static/shell.js"></script>\n</head>',
                1,
            )
        suffix = target.suffix.lower()
        content_type = _EXTRA_TYPES.get(suffix) or mimetypes.guess_type(str(target))[0]
        self._reply_bytes(
            job,
            data,
            content_type or "application/octet-stream",
            # No caching: the SPA is read from the working tree, and a stale app.js is the kind
            # of bug that hides itself.
            cache=False,
        )

    # ----------------------------------------------------------------------- replies
    def _reply_resource(self, job: QWebEngineUrlRequestJob, name: str, content_type: str) -> None:
        """Serve a Qt resource (``qwebchannel.js`` is shipped inside Qt, not vendored)."""
        handle = QFile(name)
        if not handle.open(QIODevice.OpenModeFlag.ReadOnly):
            job.fail(QWebEngineUrlRequestJob.Error.UrlNotFound)
            return
        data = bytes(handle.readAll())
        handle.close()
        self._reply_bytes(job, data, content_type, cache=False)

    def _reply_json(self, job: QWebEngineUrlRequestJob, status: int, obj: dict[str, Any]) -> None:
        """Send a small JSON body."""
        import json

        self._reply_bytes(
            job,
            json.dumps(obj, ensure_ascii=False).encode("utf-8"),
            "application/json; charset=utf-8",
            status=status,
        )

    def _reply_bytes(
        self,
        job: QWebEngineUrlRequestJob,
        data: bytes,
        content_type: str,
        *,
        status: int = 200,
        cache: bool = False,
    ) -> None:
        """Send ``data`` with the right type; ``status`` is carried in a header the page ignores."""
        if status >= 400:
            # Chromium has no status line for custom schemes, so a failure is a request error
            # with the JSON body dropped. The page's writes never come through here anyway.
            job.fail(QWebEngineUrlRequestJob.Error.UrlNotFound)
            return
        buffer = QBuffer(job)
        buffer.setData(QByteArray(data))
        buffer.open(QIODevice.OpenModeFlag.ReadOnly)
        self._buffers[id(job)] = buffer
        job.destroyed.connect(lambda *_: self._buffers.pop(id(job), None))
        job.setAdditionalResponseHeaders(
            {
                QByteArray(b"Cache-Control"): QByteArray(
                    b"max-age=86400" if cache else b"no-store"
                ),
                QByteArray(b"Content-Type"): QByteArray(content_type.encode("ascii")),
            }
        )
        job.reply(QByteArray(content_type.encode("ascii")), buffer)


def install(profile: Any, api: Any, *, webui_dir: Path | None = None) -> _SchemeHandler:
    """Install the handler on ``profile`` and return it (keep the reference alive)."""
    handler = _SchemeHandler(api, webui_dir=webui_dir)
    profile.installUrlSchemeHandler(SCHEME, handler)
    return handler


__all__ = ["APP_HOST", "CHANNEL_RESOURCE", "SCHEME", "install", "register_scheme"]
