"""The SPA's API inside the desktop process (no listener, no token file, no browser).

The desktop shell hosts the same page the standalone web server serves, but it must not open a
port to do it: the page is loaded from the ``vault://app`` scheme and every write goes through a
:class:`~PySide6.QtWebChannel.QWebChannel` bridge. Reads (assets, index, search, blobs, fonts)
are served by the scheme handler. Both paths end in the *same* :class:`~vault.web.api.WebAPI`,
so there is one implementation of the vault contract and one access-log format.

Two deliberate differences from the standalone server:

* the transport source is ``shell`` (the log must not claim a browser was involved);
* ``secret``/``secretfile`` content is refused outright (``native_only``): the desktop shows it
  in a dedicated viewer document, so those bytes never enter the SPA this API serves.
"""

from __future__ import annotations

import json
from typing import Any, Callable

from ..web.api import Response, WebAPI, json_response
from ..web.auth import LoginThrottle
from ..web.events import EventBus

#: The token the page claims over the bridge. It never leaves the process and is not a secret:
#: the bridge itself is the authorization (only the page we loaded can call it).
SHELL_TOKEN = "shell-local"

#: Levels whose bytes the page must never receive (the native viewer owns them).
NATIVE_ONLY_LEVELS = frozenset({"secret", "secretfile"})


class LocalAuth:
    """A token check for the in-process transport.

    There is no network between the page and this object, so the token is a formality that
    keeps the SPA's existing claim/login code path working unchanged. It accepts the shell
    token, and ``None`` only because a GET served by the scheme handler carries no header.
    """

    def __init__(self, token: str = SHELL_TOKEN) -> None:
        """Create the auth object with the fixed in-process token."""
        self.token = token

    def check(self, token: str | None) -> bool:
        """Accept the shell token (or no token at all)."""
        return token in (None, "", self.token)


class LocalEvents(EventBus):
    """An event bus that also calls a listener for every published event.

    The shell forwards these to the page (``window.vaultShell.event``) instead of streaming
    Server-Sent Events, which a custom URL scheme cannot deliver.
    """

    def __init__(self) -> None:
        """Create a bus with no listener yet."""
        super().__init__()
        self.listener: Callable[[dict[str, Any]], None] | None = None

    def publish(self, event: str, data: dict[str, Any] | None = None) -> dict[str, Any]:
        """Broadcast as usual, then hand the payload to the listener."""
        payload = super().publish(event, data)
        listener = self.listener
        if listener is not None:
            try:
                listener(payload)
            except Exception:  # noqa: BLE001 - a broken listener must not break the event
                pass
        return payload


class LocalAPI:
    """The routes of ``SPEC/07 §3`` without HTTP: POST via the bridge, GET via the scheme."""

    def __init__(self, service: Any) -> None:
        """Bind the API to the service that owns the session."""
        self.service = service
        self.events = LocalEvents()
        self.throttle = LoginThrottle()
        #: Called after the page's own lock button succeeded: the native app must show its unlock
        #: screen (the page is not the place the vault is unlocked).
        self.on_lock: Callable[[], None] | None = None
        self.api = WebAPI(
            service,
            LocalAuth(),
            self.events,
            throttle=self.throttle,
            source="shell",
            session_prefix="shell",
            native_secret_levels=NATIVE_ONLY_LEVELS,
        )

    # ------------------------------------------------------------------ lifecycle
    def attach_activity(self, session: Any | None = None) -> None:
        """Relay session activity events to the page (chaining any existing hook)."""
        target = session if session is not None else self.service.session
        previous = getattr(target, "on_activity", None)

        def _relay(event: dict[str, Any]) -> None:
            if previous is not None:
                try:
                    previous(event)
                except Exception:  # noqa: BLE001 - never break the reader
                    pass
            try:
                self.events.publish("activity", dict(event))
            except Exception:  # noqa: BLE001
                pass

        target.on_activity = _relay

    # --------------------------------------------------------------------- routes
    def post(
        self, path: str, payload: Any = None, headers: dict[str, str] | None = None
    ) -> Response:
        """Route one POST the page made over the bridge."""
        headers = headers or {}
        if path == "/api/call":
            return self.api.handle_call(payload)
        if path == "/api/session/login":
            return self.api.login(payload)
        if path == "/api/session/claim":
            return self.api.claim(headers, "127.0.0.1", 0, payload)
        if path == "/api/session/unlock":
            return self.api.unlock(payload, "127.0.0.1")
        if path == "/api/session/lock":
            response = self.api.lock()
            if response.status == 200 and self.on_lock is not None:
                try:
                    self.on_lock()
                except Exception:  # noqa: BLE001 - the lock itself already happened
                    pass
            return response
        if path == "/api/session/unlock-fingerprint":
            return self.api.quick_unlock_unlock("127.0.0.1")
        if path == "/api/session/quick-unlock/enable":
            return self.api.quick_unlock_enable("127.0.0.1")
        if path == "/api/session/quick-unlock/disable":
            return self.api.quick_unlock_disable("127.0.0.1")
        return json_response(
            404,
            {"ok": False, "error": {"code": "NOT_FOUND", "message": "unknown_endpoint"}},
        )

    def get(self, path: str, query: dict[str, list[str]] | None = None) -> Response:
        """Route one GET served by the scheme handler (assets are handled elsewhere)."""
        query = query or {}
        arg = lambda name: (query.get(name) or [None])[0]  # noqa: E731 - tiny helper
        if path == "/api/session":
            return self.api.session_info()
        if path == "/api/session/web-config":
            return json_response(200, {"ok": True, "remote_web": False})
        if path == "/api/i18n":
            return self.api.i18n(arg("lang"))
        if path == "/api/index":
            return self.api.index()
        if path == "/api/search":
            return self.api.search(arg("q"), arg("tag"), arg("limit"))
        if path == "/api/blob":
            return self.api.blob(arg("path"))
        if path == "/api/raw":
            return self.api.raw(arg("path"))
        if path == "/api/session/quick-unlock":
            return self.api.quick_unlock_info()
        if path == "/api/export/access-log.csv":
            return self.api.export_csv()
        return json_response(
            404,
            {"ok": False, "error": {"code": "NOT_FOUND", "message": "unknown_endpoint"}},
        )

    # --------------------------------------------------------------------- bridge
    def bridge_response(self, response: Response) -> str:
        """Encode a :class:`Response` for the QWebChannel reply (one JSON string)."""
        try:
            body = response.body.decode("utf-8")
        except UnicodeDecodeError:
            body = response.body.decode("utf-8", "replace")
        return json.dumps(
            {"status": response.status, "body": body, "content_type": response.content_type},
            ensure_ascii=False,
        )


__all__ = ["LocalAPI", "LocalAuth", "LocalEvents", "NATIVE_ONLY_LEVELS", "SHELL_TOKEN"]
