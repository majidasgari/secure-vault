"""The HTTP server for the web UI (SPEC/07 §1, §3).

Serves the SPA and its static assets without a token, and the JSON API + SSE stream
with the ``X-Vault-Token`` header. ``ThreadingHTTPServer`` with daemon threads: vault
work serialises on the ``Service`` lock, while slow SSE connections never block the
API.
"""

from __future__ import annotations

import hmac
import json
import logging
import queue
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlsplit

from ..api.browser import BrowserBridge
from ..config import app_paths
from ..util import is_loopback, now_ms
from .api import Response, WebAPI, json_response
from .auth import LoginThrottle, TokenAuth, cookie_header
from .events import EventBus, Subscription

LOG = logging.getLogger(__name__)

WEBUI_DIR = Path(__file__).resolve().parents[1] / "webui"

_STATIC_TYPES = {
    "index.html": "text/html; charset=utf-8",
    "app.js": "application/javascript; charset=utf-8",
    "styles.css": "text/css; charset=utf-8",
    "icons.svg": "image/svg+xml",
    # The vendored visual editor (SPEC/10): one ES module, built by tools/build_milkdown.sh.
    "vendor/milkdown-editor.js": "application/javascript; charset=utf-8",
    # The vendored knowledge graph engine: one ES module, built by tools/build_cytoscape.sh.
    "vendor/cytoscape-graph.js": "application/javascript; charset=utf-8",
}

FONT_FILENAME = "Vazirmatn-Regular.ttf"
FONT_ROUTE = f"/api/fonts/{FONT_FILENAME}"

#: Origins a browser add-on is served from. Only these are answered cross-origin: a page cannot
#: forge its own `Origin`, so echoing it cannot leak vault data to a site the user visits.
WE_ORIGIN_PREFIXES = ("moz-extension://", "chrome-extension://", "safari-web-extension://")


def _bridge_route(method: str, path: str) -> bool:
    """Return True for the only routes a bridge-only server carries: the add-on's.

    ``/api/i18n`` is public everywhere and is how the add-on recognises a vault listener on a
    port it is probing, so it stays; ``claim`` is answered only for the ``browser`` scope (the
    handler refuses the others). Nothing else exists on this listener.
    """
    if path.startswith("/api/autofill/"):
        return True
    if path.startswith("/api/notes/"):
        return True
    if path.startswith("/api/sync/"):
        return True
    if method in ("GET", "HEAD") and path == "/api/i18n":
        return True
    return method == "POST" and path == "/api/session/claim"


class _ThreadingHTTPServer(ThreadingHTTPServer):
    """Threading HTTP server carrying a back-reference to the :class:`WebServer`."""

    daemon_threads = True
    allow_reuse_address = True
    web: "WebServer"


class _Handler(BaseHTTPRequestHandler):
    """One request handler; every method is read-only or explicitly routed."""

    protocol_version = "HTTP/1.0"
    server_version = "SecureVaultWeb/0.1"
    sys_version = ""

    # ------------------------------------------------------------------ plumbing
    def log_message(self, fmt: str, *args: Any) -> None:
        """Route the access log through ``logging`` instead of stderr prints."""
        LOG.debug("%s - %s", self.address_string(), fmt % args)

    def do_GET(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
        """Handle GET requests."""
        self._handle("GET")

    def do_HEAD(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
        """Handle HEAD requests."""
        self._handle("HEAD")

    def do_POST(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
        """Handle POST requests."""
        self._handle("POST")

    def do_OPTIONS(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
        """Answer the browser add-on's CORS preflight.

        A web-extension page that calls the bridge sends `X-Vault-Claim` / `X-Vault-Token`,
        which makes its `fetch` a non-simple request: without this answer the browser never
        sends the real request (and the add-on reported "the vault is not running" while the
        vault was in fact running).
        """
        cors = self._cors()
        if not cors:
            self._send_json(403, {"error": {"code": "FORBIDDEN", "message": "origin_not_allowed"}})
            return
        self.send_response(204)
        for key, value in cors.items():
            self.send_header(key, value)
        self.send_header("Access-Control-Allow-Methods", "GET, HEAD, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "content-type, x-vault-claim, x-vault-token")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _cors(self) -> dict[str, str]:
        """Return the CORS headers for a web-extension origin, else an empty mapping.

        Only an add-on origin is echoed: its `Origin` header cannot be forged by a web page,
        so answering it cannot hand vault data to a site the user happens to visit.
        """
        origin = self.headers.get("Origin") or ""
        if not origin.startswith(WE_ORIGIN_PREFIXES):
            return {}
        return {"Access-Control-Allow-Origin": origin, "Vary": "Origin"}

    def _handle(self, method: str) -> None:
        """Route one request, swallowing client disconnects."""
        parsed = urlsplit(self.path)
        path = parsed.path
        query = parse_qs(parsed.query)
        try:
            web = self.server.web
            if web.bridge_only and not _bridge_route(method, path):
                # A bridge-only server carries the add-on and nothing else: no page, no /api/*.
                self._send_json(404, {"error": {"code": "NOT_FOUND", "message": "not_found"}})
                return
            if method in ("GET", "HEAD") and path in ("/", "/index.html"):
                token = (query.get("token") or [None])[0]
                if token:
                    self._token_link(token)
                else:
                    self._serve_static("index.html")
                return
            if method in ("GET", "HEAD") and path.startswith("/static/"):
                self._serve_static(path[len("/static/") :])
                return
            if method in ("GET", "HEAD") and path == "/favicon.ico":
                self._serve_favicon()
                return
            if method == "POST" and path == "/api/session/login":
                self._send(self.server.web.api.login(self._read_json()))
                return
            if method in ("GET", "HEAD") and path == "/api/i18n":
                # Public on purpose: the unlock screen needs its labels *before* a token exists
                # (asking for a token first left every field and button on that screen blank).
                # The payload is the UI catalogue from i18n/*.json — never vault content.
                self._send(self.server.web.api.i18n((query.get("lang") or [None])[0]))
                return
            if method == "POST" and path == "/api/session/claim":
                # Loopback-only convenience: a browser on this machine gets the token instead of
                # asking the user to copy it out of runtime_dir()/web.token. A body of
                # {"scope": "browser"} asks for the narrow browser-autofill token instead.
                payload = self._read_json()
                if web.bridge_only and (
                    str(payload.get("scope") or "").strip().lower() != "browser"
                ):
                    # The add-on's scope is the only token this server has to give.
                    self._send_json(
                        403,
                        {
                            "ok": False,
                            "error": {
                                "code": "FORBIDDEN",
                                "message": "claim_denied",
                                "details": {"reason": "browser_scope_only"},
                            },
                        },
                    )
                    return
                self._send(
                    self.server.web.api.claim(
                        self.headers,
                        self.client_address[0],
                        self.server.web.port,
                        payload,
                    )
                )
                return
            if path.startswith("/api/autofill/"):
                # Authenticated with the browser token, never the web token.
                if not self._authorized_browser():
                    return
                self._route_autofill(method, path)
                return
            if path.startswith("/api/notes/"):
                # Quick notes are part of the browser bridge too, not the web UI's surface.
                if not self._authorized_browser():
                    return
                self._route_notes(method, path)
                return
            if path.startswith("/api/sync/"):
                # Bulk Hermes sync is part of the browser bridge too.
                if not self._authorized_browser():
                    return
                self._route_sync(method, path, query)
                return
            if path.startswith("/api/"):
                if not self._authorized():
                    return
                self._route_api(method, path, query)
                return
            self._send_json(404, {"error": {"code": "NOT_FOUND", "message": "not_found"}})
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass
        except Exception:  # noqa: BLE001 - never crash a handler thread
            LOG.exception("unhandled error for %s %s", method, self.path)
            try:
                self._send_json(
                    500, {"error": {"code": "ERROR", "message": "internal_error"}}
                )
            except OSError:
                pass

    def _route_api(self, method: str, path: str, query: dict[str, list[str]]) -> None:
        """Route an authenticated ``/api/*`` request."""
        web = self.server.web
        if method in ("GET", "HEAD") and path == "/api/session":
            self._send(web.api.session_info())
            return
        if method in ("GET", "HEAD") and path == "/api/i18n":
            self._send(web.api.i18n((query.get("lang") or [None])[0]))
            return
        if method in ("GET", "HEAD") and path == "/api/events":
            self._stream_events()
            return
        if method in ("GET", "HEAD") and path == "/api/blob":
            self._send(web.api.blob((query.get("path") or [None])[0]))
            return
        if method in ("GET", "HEAD") and path == "/api/raw":
            self._send(web.api.raw((query.get("path") or [None])[0]))
            return
        if method in ("GET", "HEAD") and path == "/api/index":
            self._send(web.api.index())
            return
        if method in ("GET", "HEAD") and path == "/api/search":
            self._send(
                web.api.search(
                    (query.get("q") or [None])[0],
                    (query.get("tag") or [None])[0],
                    (query.get("limit") or [None])[0],
                )
            )
            return
        if method in ("GET", "HEAD") and path == "/api/export/access-log.csv":
            self._send(web.api.export_csv())
            return
        if method in ("GET", "HEAD") and path == FONT_ROUTE:
            self._serve_font()
            return
        if method == "POST" and path == "/api/call":
            self._send(web.api.handle_call(self._read_json()))
            return
        if method == "POST" and path == "/api/session/unlock":
            self._send(web.api.unlock(self._read_json(), self.client_address[0]))
            return
        if method == "POST" and path == "/api/session/lock":
            self._send(web.api.lock())
            return
        if method in ("GET", "HEAD") and path == "/api/session/quick-unlock":
            self._send(web.api.quick_unlock_info())
            return
        if method == "POST" and path == "/api/session/unlock-fingerprint":
            self._send(web.api.quick_unlock_unlock(self.client_address[0]))
            return
        if method == "POST" and path == "/api/session/quick-unlock/enable":
            self._send(web.api.quick_unlock_enable(self.client_address[0]))
            return
        if method == "POST" and path == "/api/session/quick-unlock/disable":
            self._send(web.api.quick_unlock_disable(self.client_address[0]))
            return
        self._send_json(404, {"error": {"code": "NOT_FOUND", "message": "unknown_endpoint"}})

    # --------------------------------------------------------------------- auth
    def _authorized(self) -> bool:
        """Require a valid ``X-Vault-Token`` header; cookies never authorise."""
        token = self.headers.get("X-Vault-Token")
        if self.server.web.auth.check(token):
            return True
        self.server.web.api.log_bad_token(self.path.split("?", 1)[0])
        self._send_json(
            401,
            {
                "ok": False,
                "error": {
                    "code": "UNAUTHORIZED",
                    "message": "invalid_token",
                    "details": {},
                },
            },
        )
        return False

    def _authorized_browser(self) -> bool:
        """Require the browser token for ``/api/autofill/*`` and ``/api/notes/*``.

        The web token is deliberately *not* accepted here and the browser token is not accepted
        anywhere else: the two secrets stay separate, so a compromised browser profile can only
        reach the narrow bridge methods behind the token it holds.
        """
        bridge = getattr(self.server.web, "browser", None)
        token = self.headers.get("X-Vault-Token")
        if (
            bridge is not None
            and isinstance(token, str)
            and token
            and hmac.compare_digest(token, bridge.token)
        ):
            return True
        self.server.web.api.log_bad_browser_token(self.path.split("?", 1)[0])
        self._send_json(
            401,
            {
                "ok": False,
                "error": {
                    "code": "UNAUTHORIZED",
                    "message": "invalid_token",
                    "details": {"scope": "browser"},
                },
            },
        )
        return False

    def _route_autofill(self, method: str, path: str) -> None:
        """Route one authenticated ``/api/autofill/*`` request."""
        api = self.server.web.api
        if method in ("GET", "HEAD") and path == "/api/autofill/status":
            self._send(api.autofill_status())
            return
        if method == "POST" and path == "/api/autofill/match":
            self._send(api.autofill_match(self._read_json()))
            return
        if method == "POST" and path == "/api/autofill/reveal":
            self._send(api.autofill_reveal(self._read_json()))
            return
        if method == "POST" and path == "/api/autofill/cards":
            self._send(api.autofill_cards())
            return
        if method == "POST" and path in (
            "/api/autofill/reveal-card",
            "/api/autofill/save-check",
            "/api/autofill/save",
        ):
            # Saving is the one call that writes, so it also has to come from this machine: the
            # browser token is already required, and this keeps a *remote* holder of it out of
            # the credential folder even when the listener is bound beyond loopback.
            if not is_loopback(str(self.client_address[0])):
                api.log_bad_browser_token(path, code="FORBIDDEN")
                self._send_json(
                    403,
                    {
                        "ok": False,
                        "error": {
                            "code": "FORBIDDEN",
                            "message": "loopback_only",
                            "details": {},
                        },
                    },
                )
                return
            if path == "/api/autofill/reveal-card":
                self._send(api.autofill_reveal_card(self._read_json()))
            elif path.endswith("save-check"):
                self._send(api.autofill_save_check(self._read_json()))
            else:
                self._send(api.autofill_save(self._read_json()))
            return
        self._send_json(404, {"error": {"code": "NOT_FOUND", "message": "not_found"}})

    def _route_notes(self, method: str, path: str) -> None:
        """Route one authenticated ``/api/notes/*`` request (loopback only)."""
        api = self.server.web.api
        if not is_loopback(str(self.client_address[0])):
            api.log_bad_browser_token(path, code="FORBIDDEN")
            self._send_json(
                403,
                {
                    "ok": False,
                    "error": {
                        "code": "FORBIDDEN",
                        "message": "loopback_only",
                        "details": {},
                    },
                },
            )
            return
        if method in ("GET", "HEAD") and path == "/api/notes/folders":
            self._send(api.notes_folders())
            return
        if method == "POST" and path == "/api/notes/save":
            self._send(api.notes_save(self._read_json()))
            return
        self._send_json(404, {"error": {"code": "NOT_FOUND", "message": "not_found"}})

    def _route_sync(
        self, method: str, path: str, query: dict[str, list[str]]
    ) -> None:
        """Route one authenticated ``/api/sync/*`` request (loopback only)."""
        api = self.server.web.api
        if not is_loopback(str(self.client_address[0])):
            api.log_bad_browser_token(path, code="FORBIDDEN")
            self._send_json(
                403,
                {
                    "ok": False,
                    "error": {
                        "code": "FORBIDDEN",
                        "message": "loopback_only",
                        "details": {},
                    },
                },
            )
            return
        if method in ("GET", "HEAD") and path == "/api/sync/history":
            self._send(
                api.sync_history_pull(
                    (query.get("limit") or [None])[0],
                    (query.get("offset") or [None])[0],
                )
            )
            return
        if method in ("GET", "HEAD") and path == "/api/sync/bookmarks":
            self._send(
                api.sync_bookmarks_pull(
                    (query.get("limit") or [None])[0],
                    (query.get("offset") or [None])[0],
                )
            )
            return
        if method in ("GET", "HEAD") and path == "/api/sync/chats":
            self._send(
                api.sync_chats_pull(
                    (query.get("limit") or [None])[0],
                    (query.get("offset") or [None])[0],
                )
            )
            return
        if method == "POST" and path == "/api/sync/history":
            self._send(api.sync_history(self._read_json()))
            return
        if method == "POST" and path == "/api/sync/bookmarks":
            self._send(api.sync_bookmarks(self._read_json()))
            return
        if method == "POST" and path == "/api/sync/chats":
            self._send(api.sync_chats(self._read_json()))
            return
        if method == "POST" and path == "/api/sync/chats/fetch":
            self._send(api.sync_chats_fetch(self._read_json()))
            return
        if method == "POST" and path == "/api/sync/vault-now":
            self._send(api.sync_vault_now(self._read_json()))
            return
        self._send_json(404, {"error": {"code": "NOT_FOUND", "message": "not_found"}})

    def _token_link(self, token: str) -> None:
        """``GET /?token=…``: set the cookie and redirect to ``/``."""
        web = self.server.web
        if not web.auth.check(token):
            web.api.log_bad_token("session.link")
            self._send_json(
                401,
                {
                    "ok": False,
                    "error": {
                        "code": "UNAUTHORIZED",
                        "message": "invalid_token",
                        "details": {},
                    },
                },
            )
            return
        self.send_response(302)
        self.send_header("Location", "/")
        self.send_header("Set-Cookie", cookie_header(web.auth.token))
        self.send_header("Content-Length", "0")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    # ------------------------------------------------------------------- writing
    def _read_json(self) -> dict[str, Any]:
        """Read and decode a small JSON object body (``{}`` on any problem)."""
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except (TypeError, ValueError):
            return {}
        if length <= 0 or length > 8_000_000:
            return {}
        raw = self.rfile.read(length)
        try:
            obj = json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return {}
        return obj if isinstance(obj, dict) else {}

    def _send(self, response: Response) -> None:
        """Send a prepared :class:`Response` (``no-store`` for API answers)."""
        self.send_response(response.status)
        self.send_header("Content-Type", response.content_type)
        self.send_header("Content-Length", str(len(response.body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        for key, value in self._cors().items():
            self.send_header(key, value)
        for key, value in response.headers.items():
            self.send_header(key, value)
        self.end_headers()
        if response.body and self.command != "HEAD":
            self.wfile.write(response.body)

    def _send_json(self, status: int, obj: Any) -> None:
        """Send a JSON object with the given status."""
        self._send(json_response(status, obj))

    def _send_bytes(
        self,
        status: int,
        body: bytes,
        content_type: str,
        *,
        cache: str = "no-store",
        extra: dict[str, str] | None = None,
    ) -> None:
        """Send raw bytes with an explicit content type and cache policy."""
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        for key, value in self._cors().items():
            self.send_header(key, value)
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    # -------------------------------------------------------------------- static
    def _serve_static(self, name: str) -> None:
        """Serve one of the known SPA assets (never a token-protected resource)."""
        if name in ("", "/"):
            name = "index.html"
        content_type = _STATIC_TYPES.get(name)
        if content_type is None:
            self._send_json(
                404,
                {"error": {"code": "NOT_FOUND", "message": "static_not_found", "details": {"name": name}}},
            )
            return
        path = self.server.web.webui_dir / name
        if not path.is_file():
            self._send_json(
                404,
                {"error": {"code": "NOT_FOUND", "message": "static_missing", "details": {"name": name}}},
            )
            return
        self._send_bytes(200, path.read_bytes(), content_type, cache="no-store")

    def _serve_favicon(self) -> None:
        """Serve the app icon as the favicon (or 404 when the asset is absent)."""
        icon = self.server.web.assets_dir / "icon.svg"
        if icon.is_file():
            self._send_bytes(
                200, icon.read_bytes(), "image/svg+xml", cache="max-age=86400"
            )
        else:
            self._send_json(404, {"error": {"code": "NOT_FOUND", "message": "no_favicon"}})

    def _serve_font(self) -> None:
        """Serve the bundled Vazirmatn font (token-protected, like all ``/api/*``)."""
        font = self.server.web.assets_dir / FONT_FILENAME
        if font.is_file():
            self._send_bytes(200, font.read_bytes(), "font/ttf", cache="max-age=86400")
        else:
            self._send_json(404, {"error": {"code": "NOT_FOUND", "message": "font_missing"}})

    # ----------------------------------------------------------------------- SSE
    def _stream_events(self) -> None:
        """Stream Server-Sent Events until the client disconnects."""
        web = self.server.web
        sub: Subscription = web.events.subscribe()
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "keep-alive")
            self.send_header("X-Accel-Buffering", "no")
            self.end_headers()
            self._sse_write({"event": "ping", "ts": now_ms()})
            while True:
                try:
                    event = sub.get(web.keepalive)
                except queue.Empty:
                    event = {"event": "ping", "ts": now_ms()}
                self._sse_write(event)
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass
        finally:
            web.events.unsubscribe(sub)

    def _sse_write(self, event: dict[str, Any]) -> None:
        """Write one ``data:``-only SSE frame (the JSON carries the event name)."""
        data = json.dumps(event, ensure_ascii=False)
        self.wfile.write(f"data: {data}\n\n".encode("utf-8"))
        self.wfile.flush()


class WebServer:
    """Owns the HTTP listener, the token, the event bus and the API."""

    def __init__(
        self,
        service: Any,
        *,
        host: str = "127.0.0.1",
        port: int = 8788,
        runtime_dir: Path | str | None = None,
        token: str | None = None,
        webui_dir: Path | str | None = None,
        i18n_dir: Path | str | None = None,
        assets_dir: Path | str | None = None,
        throttle: LoginThrottle | None = None,
        keepalive: float = 10.0,
        bridge_only: bool = False,
    ) -> None:
        """Create the server; nothing is bound until :meth:`start`.

        ``bridge_only`` starts the listener the browser add-on needs without the web UI: no
        token file, no page, no ``/api/*`` — only ``/api/autofill/*``, ``/api/notes/*`` and the
        browser claim. The desktop shell hosts the page in-process and still needs this, because
        a web extension can reach nothing but loopback HTTP.
        """
        self.service = service
        self.host = host
        self.bridge_only = bool(bridge_only)
        self.port = int(port)
        self.auth = TokenAuth(runtime_dir=runtime_dir, token=token)
        self.events = EventBus()
        self.throttle = throttle if throttle is not None else LoginThrottle()
        #: The browser bridge: its own token and a narrow method table (``api/browser.py``).
        #: The add-on reaches it over this same loopback listener.
        self.browser = BrowserBridge(service, runtime_dir=runtime_dir)
        attach = getattr(service, "attach_browser", None)
        if callable(attach):
            attach(self.browser)
        self.api = WebAPI(
            service,
            self.auth,
            self.events,
            throttle=self.throttle,
            i18n_dir=i18n_dir,
            browser=self.browser,
        )
        self.webui_dir = Path(webui_dir) if webui_dir is not None else WEBUI_DIR
        self.assets_dir = (
            Path(assets_dir) if assets_dir is not None else app_paths().assets_dir
        )
        self.keepalive = float(keepalive)
        self._httpd: _ThreadingHTTPServer | None = None
        self._thread: threading.Thread | None = None
        self._stopping = threading.Event()
        self._autolock_thread: threading.Thread | None = None

    # ------------------------------------------------------------------ lifecycle
    @property
    def token(self) -> str:
        """The access token (never logged, never placed in an HTML response)."""
        return self.auth.token

    @property
    def url(self) -> str:
        """The base URL the server is reachable at."""
        return f"http://{self.host}:{self.port}/"

    def attach_activity(self, session: Any | None = None) -> None:
        """Relay ``VaultSession.on_activity`` events onto the SSE bus (SPEC/09 §9).

        Chains any existing callback (the Qt app installs one first) so both the tray
        and the browser see the same metadata-only feed.
        """
        target = session if session is not None else self.service.session
        previous = getattr(target, "on_activity", None)

        def _relay(event: dict[str, Any]) -> None:
            """Forward one activity event to the previous hook and the SSE bus."""
            if previous is not None:
                try:
                    previous(event)
                except Exception:  # noqa: BLE001 - never break the reader
                    pass
            try:
                self.events.publish("activity", dict(event))
            except Exception:  # noqa: BLE001 - a dead subscriber must not matter
                pass

        target.on_activity = _relay

    def start(self) -> None:
        """Bind ``host:port``, serve in a background thread, and start the bridge."""
        self.attach_activity()
        self._httpd = _ThreadingHTTPServer((self.host, self.port), _Handler)
        self._httpd.web = self
        self.port = int(self._httpd.server_address[1])
        if not self.bridge_only:
            self.auth.write_token_file(extra={"port": self.port})
        self.browser.start()
        self._thread = threading.Thread(
            target=self._httpd.serve_forever, name="vault-web", daemon=True
        )
        self._thread.start()
        self._stopping.clear()
        if not self.bridge_only:
            # The shell keeps the only page and its own idle timer; a second one is noise.
            self._autolock_thread = threading.Thread(
                target=self._autolock_loop, name="vault-web-autolock", daemon=True
            )
            self._autolock_thread.start()

    def stop(self) -> None:
        """Stop serving, close the listener and remove the token file."""
        self._stopping.set()
        if self._autolock_thread is not None:
            self._autolock_thread.join(timeout=2.0)
            self._autolock_thread = None
        if self._httpd is not None:
            self._httpd.shutdown()
            self._httpd.server_close()
            self._httpd = None
        if self._thread is not None:
            self._thread.join(timeout=5.0)
            self._thread = None
        if not self.bridge_only:
            self.auth.remove_token_file()
        self.browser.stop()

    def _autolock_loop(self) -> None:
        """Lock the vault once the UI idle time passes ``auto_lock_seconds``."""
        while not self._stopping.wait(1.0):
            try:
                if self.service.session.auto_lock_due():
                    with self.service._lock:
                        self.service.session.lock()
                    self.service._log(
                        role="ui",
                        tool="vault.lock",
                        target=None,
                        outcome="allow",
                        session_id=self.api.session_id(),
                        source="web",
                    )
                    self.events.publish("lock", {"locked": True})
            except Exception:  # noqa: BLE001 - a tick must never kill the thread
                LOG.debug("auto-lock tick failed", exc_info=True)

    def serve_forever(self) -> None:
        """Serve in the current thread (used by the entry point)."""
        if self._httpd is None:
            raise RuntimeError("server not started")
        self._httpd.serve_forever()


__all__ = ["WebServer", "WEBUI_DIR", "FONT_ROUTE"]
