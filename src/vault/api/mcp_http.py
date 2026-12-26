"""Remote MCP Streamable HTTP server with OAuth 2.1 (PKCE + DCR) and Bearer tokens.

Serves two endpoints on the same authenticated listener:
- ``/mcp``         — Secure Vault headless MCP (desktop-only tools disabled)
- ``/mcp/profile`` — ``max-profile`` MCP (optional, enabled by default)

Uses pure stdlib ``ThreadingHTTPServer`` (HTTP/1.1 with explicit ``Content-Length`` on every
non-streaming response) and dispatches in-process against :class:`Service` with per-client
attribution in ``access_log`` (``source="mcp:<client_name>"``).
"""

from __future__ import annotations

import base64
import html
import json
import logging
import secrets
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

from ..util import is_loopback
from ..web.auth import LoginThrottle
from .mcp_server import MCPServer
from .profile_mcp import ProfileMCPServer
from .remote_auth import SUPPORTED_SCOPES, AuthPrincipal, RemoteAuthStore
from .service import ROLE_MCP, Service

LOG = logging.getLogger(__name__)


class ServiceVaultClient:
    """In-process ``VaultClient`` adapter calling :class:`Service.dispatch` directly."""

    def __init__(
        self,
        service: Service,
        *,
        role: str = ROLE_MCP,
        session_id: str = "remote",
        source: str = "mcp:remote",
    ) -> None:
        self._service = service
        self._role = role
        self._session_id = session_id
        self._source = source

    def call(self, method: str, params: dict | None = None) -> dict:
        return self._service.dispatch(
            method,
            params or {},
            role=self._role,
            session_id=self._session_id,
            source=self._source,
        )

    def ping(self) -> dict:
        return self.call("vault.ping", {})

    def close(self) -> None:
        return None


def _render_authorize_html(
    *,
    client_name: str,
    redirect_host: str,
    scope: str,
    hidden_fields: dict[str, str],
    error: str = "",
    has_password: bool = True,
) -> str:
    inputs = "\n".join(
        f'<input type="hidden" name="{html.escape(k)}" value="{html.escape(v)}">'
        for k, v in hidden_fields.items()
    )
    err_html = (
        f'<p style="color:#b91c1c;background:#fee2e2;padding:10px;border-radius:8px;">'
        f"{html.escape(error)}</p>"
        if error
        else ""
    )
    if not has_password:
        form_html = (
            '<p style="color:#b45309;background:#fef3c7;padding:12px;border-radius:8px;">'
            "No OAuth admin password is set yet. Run <code>sv oauth set-password</code> "
            "on the server first.</p>"
        )
    else:
        form_html = f"""
        <form method="POST" action="/oauth/authorize">
          {inputs}
          <label style="display:block;margin-bottom:6px;font-weight:600;">Admin Password</label>
          <input type="password" name="password" required autofocus
                 style="width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;box-sizing:border-box;margin-bottom:14px;">
          <div style="display:flex;gap:10px;">
            <button type="submit" name="decision" value="allow"
                    style="flex:1;padding:10px;background:#0f766e;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:600;">
              Approve
            </button>
            <button type="submit" name="decision" value="deny" formnovalidate
                    style="flex:1;padding:10px;background:#e2e8f0;color:#0f172a;border:none;border-radius:8px;cursor:pointer;">
              Deny
            </button>
          </div>
        </form>
        """
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Authorize Secure Vault MCP</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px;">
  <div style="background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:28px;max-width:420px;width:100%;box-shadow:0 8px 30px rgba(15,23,42,.08);">
    <h1 style="margin:0 0 8px;font-size:20px;">Authorize MCP Access</h1>
    <p style="margin:0 0 16px;color:#475569;font-size:14px;">
      <strong>{html.escape(client_name)}</strong> is requesting access to Secure Vault MCP.
    </p>
    <div style="background:#f1f5f9;padding:10px 12px;border-radius:8px;font-size:13px;margin-bottom:16px;">
      <div><strong>Redirect:</strong> {html.escape(redirect_host)}</div>
      <div><strong>Scopes:</strong> {html.escape(scope)}</div>
    </div>
    {err_html}
    {form_html}
  </div>
</body>
</html>"""


class _ThreadingMCPHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    owner: "RemoteMCPServer"


class _MCPHTTPHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "SecureVaultMCP/0.1"
    sys_version = ""

    def log_message(self, fmt: str, *args: Any) -> None:
        LOG.debug("%s - %s", self.address_string(), fmt % args)

    # ------------------------------------------------------------------ response helpers
    def _cors_headers(self) -> dict[str, str]:
        return {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": (
                "Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version"
            ),
            "Access-Control-Expose-Headers": "Mcp-Session-Id",
        }

    def _send_bytes(
        self,
        status: int,
        body: bytes,
        *,
        content_type: str = "application/json; charset=utf-8",
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in self._cors_headers().items():
            self.send_header(k, v)
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        if body and self.command != "HEAD":
            self.wfile.write(body)

    def _send_json(
        self,
        status: int,
        payload: Any,
        *,
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self._send_bytes(
            status,
            body,
            content_type="application/json; charset=utf-8",
            extra_headers=extra_headers,
        )

    def _send_empty(
        self, status: int, *, extra_headers: dict[str, str] | None = None
    ) -> None:
        self.send_response(status)
        self.send_header("Content-Length", "0")
        self.send_header("Cache-Control", "no-store")
        for k, v in self._cors_headers().items():
            self.send_header(k, v)
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()

    def _read_body(self, limit: int = 8 * 1024 * 1024) -> bytes:
        try:
            length = int(self.headers.get("Content-Length") or "0")
        except ValueError:
            length = 0
        if length <= 0:
            return b""
        if length > limit:
            raise ValueError("request_body_too_large")
        return self.rfile.read(length)

    def _public_url(self) -> str:
        owner = self.server.owner  # type: ignore[attr-defined]
        if owner.public_url:
            return owner.public_url
        host = self.headers.get("Host") or f"{owner.host}:{owner.port}"
        scheme = self.headers.get("X-Forwarded-Proto") or "http"
        return f"{scheme}://{host}".rstrip("/")

    # ------------------------------------------------------------------ HTTP verbs
    def do_OPTIONS(self) -> None:  # noqa: N802
        self._send_empty(204)

    def do_GET(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]

        if path == "/healthz":
            endpoints = ["/mcp"] + (["/mcp/profile"] if owner.enable_profile else [])
            self._send_json(
                200,
                {
                    "ok": True,
                    "locked": bool(owner.service.session.is_locked),
                    "endpoints": endpoints,
                },
            )
            return

        if path in (
            "/.well-known/oauth-protected-resource",
            "/.well-known/oauth-protected-resource/mcp",
            "/.well-known/oauth-protected-resource/mcp/profile",
        ):
            base = self._public_url()
            resource = base + (path[len("/.well-known/oauth-protected-resource") :] or "/mcp")
            self._send_json(
                200,
                {
                    "resource": resource,
                    "authorization_servers": [base],
                    "bearer_methods_supported": ["header"],
                    "scopes_supported": list(SUPPORTED_SCOPES),
                },
            )
            return

        if path == "/.well-known/oauth-authorization-server":
            base = self._public_url()
            self._send_json(
                200,
                {
                    "issuer": base,
                    "authorization_endpoint": f"{base}/oauth/authorize",
                    "token_endpoint": f"{base}/oauth/token",
                    "registration_endpoint": f"{base}/oauth/register",
                    "revocation_endpoint": f"{base}/oauth/revoke",
                    "response_types_supported": ["code"],
                    "grant_types_supported": ["authorization_code", "refresh_token"],
                    "code_challenge_methods_supported": ["S256"],
                    "token_endpoint_auth_methods_supported": [
                        "none",
                        "client_secret_post",
                        "client_secret_basic",
                    ],
                    "scopes_supported": list(SUPPORTED_SCOPES),
                },
            )
            return

        if path == "/oauth/authorize":
            self._handle_authorize_get(urllib.parse.parse_qs(parsed.query))
            return

        if path in ("/mcp", "/mcp/profile"):
            if path == "/mcp/profile" and not owner.enable_profile:
                self._send_json(404, {"error": "not_found"})
                return
            self._send_empty(405, extra_headers={"Allow": "POST, DELETE, OPTIONS"})
            return

        self._send_json(404, {"error": "not_found"})

    def do_DELETE(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlsplit(self.path)
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]
        if parsed.path in ("/mcp", "/mcp/profile"):
            sid = self.headers.get("Mcp-Session-Id")
            if sid:
                owner.remove_session(sid)
            self._send_empty(204)
            return
        self._send_json(404, {"error": "not_found"})

    def do_POST(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]

        if path == "/oauth/register":
            self._handle_oauth_register()
            return
        if path == "/oauth/authorize":
            self._handle_authorize_post()
            return
        if path == "/oauth/token":
            self._handle_oauth_token()
            return
        if path == "/oauth/revoke":
            self._handle_oauth_revoke()
            return
        if path == "/mcp":
            self._handle_mcp_post(endpoint="/mcp", is_profile=False)
            return
        if path == "/mcp/profile":
            if not owner.enable_profile:
                self._send_json(404, {"error": "not_found"})
                return
            self._handle_mcp_post(endpoint="/mcp/profile", is_profile=True)
            return
        self._send_json(404, {"error": "not_found"})

    # ------------------------------------------------------------------ OAuth handlers
    def _parse_form_or_json(self) -> dict[str, str]:
        raw = self._read_body()
        if not raw:
            return {}
        ctype = (self.headers.get("Content-Type") or "").lower()
        if "application/json" in ctype:
            obj = json.loads(raw.decode("utf-8"))
            return {str(k): str(v) for k, v in obj.items()} if isinstance(obj, dict) else {}
        parsed = urllib.parse.parse_qs(raw.decode("utf-8"), keep_blank_values=True)
        return {k: (v[0] if v else "") for k, v in parsed.items()}

    def _handle_oauth_register(self) -> None:
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]
        try:
            raw = self._read_body()
            payload = json.loads(raw.decode("utf-8")) if raw else {}
            if not isinstance(payload, dict):
                raise ValueError("body must be JSON object")
            registered = owner.auth.register_oauth_client(payload)
        except ValueError as exc:
            self._send_json(
                400, {"error": "invalid_client_metadata", "error_description": str(exc)}
            )
            return
        self._send_json(201, registered)

    def _handle_authorize_get(self, qs: dict[str, list[str]]) -> None:
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]

        def q(name: str) -> str:
            vals = qs.get(name)
            return vals[0] if vals else ""

        client_id = q("client_id")
        redirect_uri = q("redirect_uri")
        response_type = q("response_type")
        code_challenge = q("code_challenge")
        code_challenge_method = q("code_challenge_method") or "S256"
        state = q("state")
        scope = q("scope") or " ".join(SUPPORTED_SCOPES)
        resource = q("resource")

        client = owner.auth.get_oauth_client(client_id)
        if not client:
            self._send_json(400, {"error": "invalid_client"})
            return
        if redirect_uri not in client.get("redirect_uris", []):
            self._send_json(400, {"error": "invalid_redirect_uri"})
            return
        if response_type != "code":
            self._send_json(400, {"error": "unsupported_response_type"})
            return
        if code_challenge_method != "S256" or not code_challenge:
            self._send_json(
                400,
                {
                    "error": "invalid_request",
                    "error_description": "PKCE S256 code_challenge required",
                },
            )
            return

        csrf = owner.auth.create_csrf_token()
        hidden = {
            "csrf": csrf,
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "code_challenge": code_challenge,
            "code_challenge_method": code_challenge_method,
            "state": state,
            "scope": scope,
            "resource": resource,
        }
        body = _render_authorize_html(
            client_name=str(client.get("client_name") or "MCP Client"),
            redirect_host=urllib.parse.urlsplit(redirect_uri).netloc,
            scope=scope,
            hidden_fields=hidden,
            has_password=owner.auth.has_admin_password(),
        ).encode("utf-8")
        self._send_bytes(200, body, content_type="text/html; charset=utf-8")

    def _redirect(self, uri: str, params: dict[str, str]) -> None:
        parsed = urllib.parse.urlsplit(uri)
        existing = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
        merged = {k: v[0] for k, v in existing.items() if v}
        merged.update({k: v for k, v in params.items() if v})
        target = urllib.parse.urlunsplit(
            (parsed.scheme, parsed.netloc, parsed.path, urllib.parse.urlencode(merged), "")
        )
        self._send_empty(302, extra_headers={"Location": target})

    def _handle_authorize_post(self) -> None:
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]
        form = self._parse_form_or_json()
        client_id = form.get("client_id", "")
        redirect_uri = form.get("redirect_uri", "")
        state = form.get("state", "")
        scope = form.get("scope", "") or " ".join(SUPPORTED_SCOPES)
        resource = form.get("resource", "")
        code_challenge = form.get("code_challenge", "")
        code_challenge_method = form.get("code_challenge_method", "S256")
        decision = form.get("decision", "allow")
        csrf = form.get("csrf", "")

        client = owner.auth.get_oauth_client(client_id)
        if not client or redirect_uri not in client.get("redirect_uris", []):
            self._send_json(400, {"error": "invalid_request"})
            return
        if not owner.auth.consume_csrf_token(csrf):
            self._send_json(400, {"error": "invalid_csrf"})
            return
        if decision == "deny":
            self._redirect(redirect_uri, {"error": "access_denied", "state": state})
            return

        ip = self.client_address[0] if self.client_address else "unknown"
        password = form.get("password", "")
        if not owner.auth.has_admin_password() or not owner.auth.verify_admin_password(
            password
        ):
            owner.throttle.register_failure(ip)
            new_csrf = owner.auth.create_csrf_token()
            hidden = {
                "csrf": new_csrf,
                "client_id": client_id,
                "redirect_uri": redirect_uri,
                "code_challenge": code_challenge,
                "code_challenge_method": code_challenge_method,
                "state": state,
                "scope": scope,
                "resource": resource,
            }
            body = _render_authorize_html(
                client_name=str(client.get("client_name") or "MCP Client"),
                redirect_host=urllib.parse.urlsplit(redirect_uri).netloc,
                scope=scope,
                hidden_fields=hidden,
                error="Invalid admin password.",
                has_password=owner.auth.has_admin_password(),
            ).encode("utf-8")
            self._send_bytes(401, body, content_type="text/html; charset=utf-8")
            return

        owner.throttle.reset(ip)
        try:
            code = owner.auth.create_auth_code(
                client_id=client_id,
                redirect_uri=redirect_uri,
                code_challenge=code_challenge,
                code_challenge_method=code_challenge_method,
                scope=scope,
                resource=resource,
            )
        except ValueError as exc:
            self._redirect(
                redirect_uri,
                {"error": "invalid_request", "error_description": str(exc), "state": state},
            )
            return
        self._redirect(redirect_uri, {"code": code, "state": state})

    def _extract_client_creds(self, form: dict[str, str]) -> tuple[str, str | None]:
        auth_header = self.headers.get("Authorization") or ""
        if auth_header.lower().startswith("basic "):
            try:
                decoded = base64.b64decode(auth_header[6:].strip()).decode("utf-8")
                cid, secret = decoded.split(":", 1)
                return urllib.parse.unquote(cid), urllib.parse.unquote(secret)
            except Exception:  # noqa: BLE001
                pass
        return form.get("client_id", ""), form.get("client_secret") or None

    def _handle_oauth_token(self) -> None:
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]
        form = self._parse_form_or_json()
        grant_type = form.get("grant_type", "")
        client_id, client_secret = self._extract_client_creds(form)

        if grant_type == "authorization_code":
            if not client_id or not owner.auth.verify_client_secret(client_id, client_secret):
                self._send_json(401, {"error": "invalid_client"})
                return
            try:
                tokens = owner.auth.exchange_auth_code(
                    code=form.get("code", ""),
                    client_id=client_id,
                    redirect_uri=form.get("redirect_uri", ""),
                    code_verifier=form.get("code_verifier", ""),
                )
            except ValueError as exc:
                self._send_json(
                    400, {"error": "invalid_grant", "error_description": str(exc)}
                )
                return
            self._send_json(200, tokens)
            return

        if grant_type == "refresh_token":
            if client_id and not owner.auth.verify_client_secret(client_id, client_secret):
                self._send_json(401, {"error": "invalid_client"})
                return
            try:
                tokens = owner.auth.refresh_oauth_token(
                    refresh_token=form.get("refresh_token", ""),
                    client_id=client_id or None,
                )
            except ValueError as exc:
                self._send_json(
                    400, {"error": "invalid_grant", "error_description": str(exc)}
                )
                return
            self._send_json(200, tokens)
            return

        self._send_json(400, {"error": "unsupported_grant_type"})

    def _handle_oauth_revoke(self) -> None:
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]
        form = self._parse_form_or_json()
        token = form.get("token", "")
        if token:
            owner.auth.revoke_oauth_token(token)
        self._send_json(200, {})

    # ------------------------------------------------------------------ MCP Streamable HTTP
    def _authenticate_bearer(self, endpoint: str) -> AuthPrincipal | None:
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]
        auth_header = self.headers.get("Authorization") or ""
        if auth_header.lower().startswith("bearer "):
            token = auth_header[7:].strip()
            principal = owner.auth.verify_bearer(token)
            if principal is not None:
                return principal
        meta_url = f"{self._public_url()}/.well-known/oauth-protected-resource{endpoint}"
        self._send_json(
            401,
            {"error": "unauthorized", "error_description": "Valid Bearer token required"},
            extra_headers={
                "WWW-Authenticate": f'Bearer resource_metadata="{meta_url}"',
            },
        )
        return None

    def _handle_mcp_post(self, *, endpoint: str, is_profile: bool) -> None:
        owner: RemoteMCPServer = self.server.owner  # type: ignore[attr-defined]
        principal = self._authenticate_bearer(endpoint)
        if principal is None:
            return
        try:
            raw = self._read_body()
            payload = json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            self._send_json(
                400,
                {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32700, "message": "Parse error"},
                },
            )
            return

        session_id = self.headers.get("Mcp-Session-Id") or ""
        is_init = (
            isinstance(payload, dict) and payload.get("method") == "initialize"
        ) or (
            isinstance(payload, list)
            and any(isinstance(m, dict) and m.get("method") == "initialize" for m in payload)
        )
        if is_init and not session_id:
            session_id = secrets.token_hex(16)
            owner.register_session(session_id, principal.name, endpoint)

        client = ServiceVaultClient(
            owner.service,
            role=ROLE_MCP,
            session_id=f"remote:{principal.id}",
            source=f"mcp:{principal.name}",
        )
        if is_profile:
            handler: Any = ProfileMCPServer(client, read_only=principal.read_only)
        else:
            handler = MCPServer(
                client,
                headless=True,
                read_only=principal.read_only,
                hide_secrets=principal.hide_secrets,
            )

        extra_headers: dict[str, str] = {}
        if session_id:
            extra_headers["Mcp-Session-Id"] = session_id

        if isinstance(payload, list):
            responses = [
                resp
                for msg in payload
                if (resp := handler.handle_message(msg)) is not None
            ]
            if not responses:
                self._send_empty(202, extra_headers=extra_headers)
                return
            out_obj: Any = responses
        else:
            resp = handler.handle_message(payload)
            if resp is None:
                self._send_empty(202, extra_headers=extra_headers)
                return
            out_obj = resp

        accept = (self.headers.get("Accept") or "").lower()
        wants_only_sse = (
            "text/event-stream" in accept and "application/json" not in accept
        )
        if wants_only_sse:
            frames = out_obj if isinstance(out_obj, list) else [out_obj]
            sse = "".join(
                f"event: message\ndata: {json.dumps(item, ensure_ascii=False)}\n\n"
                for item in frames
            ).encode("utf-8")
            self._send_bytes(
                200,
                sse,
                content_type="text/event-stream; charset=utf-8",
                extra_headers=extra_headers,
            )
            return

        self._send_json(200, out_obj, extra_headers=extra_headers)


class RemoteMCPServer:
    """Owns the Streamable HTTP listener and OAuth 2.1/Bearer auth for remote MCP."""

    def __init__(
        self,
        service: Service,
        *,
        host: str = "127.0.0.1",
        port: int = 8765,
        public_url: str = "",
        enable_profile: bool = True,
        allow_non_loopback: bool = False,
        auth_store: RemoteAuthStore | None = None,
        throttle: LoginThrottle | None = None,
    ) -> None:
        if not allow_non_loopback and not is_loopback(host):
            raise ValueError(
                f"refusing to bind remote MCP to non-loopback host {host!r} "
                "without --remote-allow-lan"
            )
        self.service = service
        self.host = host
        self.port = int(port)
        self.public_url = public_url.rstrip("/")
        self.enable_profile = bool(enable_profile)
        self.allow_non_loopback = bool(allow_non_loopback)
        self.auth = auth_store if auth_store is not None else RemoteAuthStore()
        self.throttle = throttle if throttle is not None else LoginThrottle()
        self._server: _ThreadingMCPHTTPServer | None = None
        self._thread: threading.Thread | None = None
        self._sessions: dict[str, dict[str, str]] = {}
        self._sessions_lock = threading.Lock()

    def start(self) -> None:
        if self._server is not None:
            return
        self._server = _ThreadingMCPHTTPServer((self.host, self.port), _MCPHTTPHandler)
        self._server.owner = self  # type: ignore[attr-defined]
        self.host, self.port = self._server.server_address[:2]
        self._thread = threading.Thread(
            target=self._server.serve_forever, name="vault-remote-mcp", daemon=True
        )
        self._thread.start()
        LOG.info(
            "remote MCP server listening on http://%s:%d/mcp (profile=%s)",
            self.host,
            self.port,
            self.enable_profile,
        )

    def stop(self) -> None:
        if self._server is not None:
            self._server.shutdown()
            self._server.server_close()
            self._server = None
        if self._thread is not None:
            self._thread.join(timeout=5.0)
            self._thread = None

    def register_session(self, sid: str, client_name: str, endpoint: str) -> None:
        with self._sessions_lock:
            self._sessions[sid] = {"client": client_name, "endpoint": endpoint}

    def remove_session(self, sid: str) -> None:
        with self._sessions_lock:
            self._sessions.pop(sid, None)

    def status(self) -> dict[str, Any]:
        stats = self.auth.stats()
        base = self.public_url or f"http://{self.host}:{self.port}"
        endpoints = [f"{base}/mcp"]
        if self.enable_profile:
            endpoints.append(f"{base}/mcp/profile")
        with self._sessions_lock:
            active_sessions = len(self._sessions)
        return {
            "enabled": True,
            "running": self._server is not None,
            "host": self.host,
            "port": self.port,
            "public_url": self.public_url,
            "endpoints": endpoints,
            "enable_profile": self.enable_profile,
            "active_sessions": active_sessions,
            **stats,
        }


__all__ = ["RemoteMCPServer", "ServiceVaultClient"]
