"""The QWebChannel bridge between the page and the desktop shell.

Writes cannot use the custom scheme (Chromium does not deliver POST bodies over one), so the
page sends them here instead: one string in, one JSON string out. The bridge also carries the
small set of actions only a native window can do (open a file in the OS editor, save a download,
show settings) and the event signal that replaces Server-Sent Events.

The page reaches this object through ``QWebChannel``, which means only the document we loaded
can call it: there is no socket, no port and no token to steal.
"""

from __future__ import annotations

import json
import logging
from typing import Any, Callable

from PySide6.QtCore import QObject, Signal, Slot

LOG = logging.getLogger(__name__)


class VaultBridge(QObject):
    """Slots the page calls: ``post``, ``native`` and the ``event`` signal."""

    #: Emitted (Python → page) for every event the API bus publishes.
    event = Signal(str)

    def __init__(
        self,
        api: Any,
        native: Callable[[str, dict[str, Any]], Any],
        parent: QObject | None = None,
    ) -> None:
        """Bind the bridge to the local API and the native-action handler."""
        super().__init__(parent)
        self.api = api
        self.native = native

    # --------------------------------------------------------------------- the API
    @Slot(str, str, result=str)
    def post(self, path: str, payload_json: str) -> str:
        """Handle one ``POST`` and return ``{"status", "body"}`` as a JSON string."""
        try:
            payload = json.loads(payload_json) if payload_json else None
        except ValueError:
            return json.dumps(
                {
                    "status": 400,
                    "body": json.dumps(
                        {"ok": False, "error": {"code": "BAD_REQUEST", "message": "invalid_json"}}
                    ),
                }
            )
        headers: dict[str, str] = {}
        if isinstance(payload, dict) and isinstance(payload.get("headers"), dict):
            headers = {str(k): str(v) for k, v in payload["headers"].items()}
        body = payload.get("body") if isinstance(payload, dict) else None
        try:
            response = self.api.post(path, body, headers)
        except Exception:  # noqa: BLE001 - never let a handler error reach the page as a crash
            LOG.exception("shell API error for %s", path)
            return json.dumps(
                {
                    "status": 500,
                    "body": json.dumps(
                        {"ok": False, "error": {"code": "ERROR", "message": "internal_error"}}
                    ),
                }
            )
        return self.api.bridge_response(response)

    # ------------------------------------------------------------- native actions
    @Slot(str, str, result=str)
    def native_call(self, name: str, args_json: str) -> str:
        """Run one native action (settings, open external, download, …) and return JSON."""
        try:
            args = json.loads(args_json) if args_json else {}
        except ValueError:
            args = {}
        if not isinstance(args, dict):
            args = {}
        try:
            result = self.native(str(name), args)
        except Exception as exc:  # noqa: BLE001 - report, never crash the page
            LOG.exception("native action %s failed", name)
            return json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False)
        if result is None:
            result = {"ok": True}
        if not isinstance(result, dict):
            result = {"ok": bool(result), "value": result}
        return json.dumps(result, ensure_ascii=False)

    # --------------------------------------------------------------------- events
    def push(self, payload: dict[str, Any]) -> None:
        """Forward one API event to the page (called on the Qt thread)."""
        try:
            self.event.emit(json.dumps(payload, ensure_ascii=False))
        except Exception:  # noqa: BLE001 - a closed page is not an error
            pass


__all__ = ["VaultBridge"]
