"""Client for the local daemon JSON-RPC server (SPEC/02 §3).

Used by the MCP bridge and by any external agent. One short-lived connection per call
keeps the client stateless; responses are newline-delimited JSON.

The transport is a Unix socket on POSIX and a loopback TCP port on Windows (CPython has no
``AF_UNIX`` there); :mod:`vault.api.transport` publishes which one is live, so this module
does not care which platform it runs on.
"""

from __future__ import annotations

import json
import socket
from pathlib import Path
from typing import Any

from .. import errors
from ..config import runtime_dir
from ..errors import VaultError, VaultNotRunning
from .socket_server import ADMIN_TOKEN_FILENAME, SOCKET_FILENAME, TOKENS_FILENAME
from .transport import Endpoint, resolve_endpoint

_DEFAULT_TIMEOUT = 30.0


def _error_class(code: str) -> type[VaultError]:
    """Return the :class:`VaultError` subclass carrying ``code`` (or the base class)."""
    for name in errors.__all__:
        obj = getattr(errors, name)
        if isinstance(obj, type) and issubclass(obj, VaultError) and obj.code == code:
            return obj
    return VaultError


class VaultClient:
    """Thin JSON-RPC client for the daemon endpoint published in the runtime dir."""

    def __init__(
        self,
        *,
        socket_path: Path | str | None = None,
        token: str | None = None,
        timeout: float = _DEFAULT_TIMEOUT,
        endpoint: Endpoint | dict[str, Any] | str | None = None,
    ) -> None:
        """Create a client for the daemon endpoint presenting ``token``.

        ``socket_path`` keeps the original POSIX meaning (a Unix socket path); ``endpoint``
        may be an :class:`~vault.api.transport.Endpoint`, its JSON mapping or ``host:port``.
        When neither is given the endpoint is resolved from the runtime dir.
        """
        if endpoint is not None:
            self.endpoint = Endpoint.parse(endpoint)
        elif socket_path is not None:
            self.endpoint = Endpoint.unix(socket_path)
        else:
            self.endpoint = resolve_endpoint(runtime_dir())
        #: The Unix socket path, kept for callers that only ever run on POSIX.
        self.socket_path = (
            Path(socket_path)
            if socket_path is not None
            else runtime_dir() / SOCKET_FILENAME
        )
        self.token = token
        self.timeout = float(timeout)

    @classmethod
    def from_runtime(cls, *, role: str = "mcp") -> "VaultClient":
        """Build a client by reading the token from ``runtime_dir()``.

        ``role="mcp"`` reads ``tokens.json`` (key ``mcp``); ``role="ui"`` reads
        ``admin.token`` (key ``ui``), written only by the headless daemon.

        Raises:
            VaultNotRunning: when the daemon has not written its runtime files.
        """
        runtime = runtime_dir()
        filename = ADMIN_TOKEN_FILENAME if role == "ui" else TOKENS_FILENAME
        token_file = runtime / filename
        try:
            data = json.loads(token_file.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            raise VaultNotRunning(
                "daemon is not running — start `secure-vault`",
                details={"socket": str(resolve_endpoint(runtime).display())},
            ) from exc
        token = data.get(role) if isinstance(data, dict) else None
        return cls(token=token, endpoint=resolve_endpoint(runtime))

    # ---------------------------------------------------------------------- calls
    def call(self, method: str, params: dict | None = None) -> dict:
        """Send one request and return its result.

        Raises:
            VaultNotRunning: when the socket is missing or refuses the connection.
            VaultError: the subclass matching the server's error ``code``.
        """
        request = {
            "id": 1,
            "token": self.token,
            "method": method,
            "params": params or {},
        }
        response = self._roundtrip(request)
        if not isinstance(response, dict):
            raise VaultError("bad_response", details={"method": method})
        if response.get("ok"):
            result = response.get("result")
            return result if isinstance(result, dict) else {}
        error = response.get("error") or {}
        code = str(error.get("code", "ERROR"))
        message = str(error.get("message", code))
        details = error.get("details")
        exc_type = _error_class(code)
        raise exc_type(message, details=details if isinstance(details, dict) else {})

    def ping(self) -> dict:
        """Call ``vault.ping`` and return the liveness payload."""
        return self.call("vault.ping", {})

    def close(self) -> None:
        """Release resources (connections are per-call, so this is a no-op)."""
        return None

    # ------------------------------------------------------------------- internal
    def _roundtrip(self, request: dict) -> dict:
        """Open a connection, send one request line and read one response line."""
        payload = json.dumps(request, ensure_ascii=False).encode("utf-8") + b"\n"
        try:
            sock = self.endpoint.connect(self.timeout)
        except OSError as exc:
            raise VaultNotRunning(
                "daemon is not running — start `secure-vault`",
                details={"socket": self.endpoint.display(), "reason": str(exc)},
            ) from exc
        try:
            try:
                sock.sendall(payload)
                line = self._read_line(sock)
            except OSError as exc:
                # The connection died mid-request — the daemon was killed, crashed, or the
                # socket was reset while we were talking to it (both seen after a hard
                # ``terminate()`` on Windows). That is "the app is not running", not an
                # Internal error: agents must be able to tell the two apart.
                raise VaultNotRunning(
                    "daemon is not running — start `secure-vault`",
                    details={"socket": self.endpoint.display(), "reason": str(exc)},
                ) from exc
        finally:
            sock.close()
        if not line:
            raise VaultNotRunning(
                "daemon closed the connection",
                details={"socket": self.endpoint.display()},
            )
        try:
            return json.loads(line.decode("utf-8"))
        except (ValueError, UnicodeDecodeError) as exc:
            raise VaultError("bad_response", details={"reason": str(exc)}) from exc

    @staticmethod
    def _read_line(sock: socket.socket) -> bytes:
        """Read bytes from ``sock`` until the first newline."""
        buffer = bytearray()
        while True:
            try:
                chunk = sock.recv(4096)
            except socket.timeout:
                return bytes(buffer)
            if not chunk:
                return bytes(buffer)
            buffer.extend(chunk)
            if b"\n" in buffer:
                line, _, _ = bytes(buffer).partition(b"\n")
                return line
            if len(buffer) > 8 * 1024 * 1024:  # pragma: no cover - defensive
                raise VaultError("response_too_large")


class RefreshingClient(VaultClient):
    """Lazy ``VaultClient`` that re-reads the runtime token after the app restarts.

    The app rotates ``runtime_dir()/tokens.json`` on every start, so a bridge spawned by
    an agent runtime (Hermes/Claude, a long-lived gateway) is left holding a dead token
    after the user restarts the app — every call then answers ``UNAUTHORIZED: invalid_token``
    until the agent itself restarts. This subclass resolves the token on first use and
    re-resolves it (then retries once) when the daemon rejects the one it holds, so no
    denied row is ever written to the access log.
    """

    def __init__(self, *, role: str = "mcp") -> None:
        """Start without credentials; they are read from the runtime dir on first use."""
        super().__init__(socket_path=None, token=None)
        self._role = role
        self._resolved = False

    def _resolve(self) -> None:
        """Copy endpoint and token out of ``runtime_dir()`` (raises VaultNotRunning)."""
        fresh = VaultClient.from_runtime(role=self._role)
        self.socket_path = fresh.socket_path
        self.endpoint = fresh.endpoint
        self.token = fresh.token
        self._resolved = True

    def call(self, method: str, params: dict | None = None) -> dict:
        """Forward one call, re-reading the token once if the daemon rotated it."""
        if not self._resolved:
            self._resolve()
        try:
            return super().call(method, params)
        except VaultError as exc:
            if exc.code != "UNAUTHORIZED":
                raise
            self._resolved = False
            self._resolve()
            return super().call(method, params)


__all__ = ["RefreshingClient", "VaultClient"]
