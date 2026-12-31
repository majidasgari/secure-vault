"""The shared, transport-independent command surface (SPEC/02 §1).

:class:`Service` wraps a :class:`~vault.core.session.VaultSession` and routes the exact
commands the two transports (the local socket and the in-process UI) need. ``role`` is
supplied by the transport — never by client data — and decides both policy enforcement
and the ``source`` recorded in the append-only access log.
"""

from __future__ import annotations

import base64
import binascii
import json
import threading
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Iterable

from ..core.chunking import CHUNK_MODES
from ..core import emoji as emoji_mod
from ..core import icons as icon_mod
from ..core.semantics import normalize_folder_key
from ..core.security import LEVELS, SOURCE_BROWSER, SOURCE_MCP, SOURCE_UI
from ..errors import (
    BadRequest,
    DowngradeForbidden,
    PermissionDenied,
    ProviderUnavailable,
    VaultError,
    VaultLocked,
)
from ..util import is_within, normalize_vault_path, now_ms

ROLE_UI = SOURCE_UI
ROLE_MCP = SOURCE_MCP
#: The browser-autofill bridge. Its method table below is deliberately three entries long: a
#: hostile browser holding the browser token must not be able to reach a generic read/write.
ROLE_BROWSER = SOURCE_BROWSER
ROLES = (ROLE_UI, ROLE_MCP, ROLE_BROWSER)

#: Read-only telemetry that must never write an access-log row.
#:
#: The status bar and the log panel poll these while the UI is open. Logging a poll writes a row
#: per poll (measured: ~1000 rows in 18 minutes — 40 % of the whole log, i.e. the log filled
#: itself), and the DB grows for as long as anything watches the vault. Refusals and errors are
#: still logged: only the "allow" row of a pure telemetry read is dropped. ``vault.browser_status``
#: is here because the add-on refreshes its badge from it; ``browser_match`` and
#: ``browser_reveal`` — the calls that look something up or hand out a password — are never quiet.
QUIET_METHODS = frozenset(
    {
        "vault.status",
        "vault.access_log",
        "vault.access_log_count",
        "vault.ping",
        "vault.recent",
        "vault.secret_status",
        "vault.i18n",
        "vault.emoji_palette",
        "vault.sync_status",
        "vault.remote_status",
        "vault.browser_status",
    }
)

#: Write methods that mark the vault dirty for the background auto-sync scheduler.
_MUTATING_METHODS = frozenset(
    {
        "vault.write_file",
        "vault.write_lines",
        "vault.mkdir",
        "vault.file_ops",
        "vault.set_sensitivity",
        "vault.set_tags",
        "vault.set_emoji",
        "vault.set_icon",
        "vault.set_folder_note",
        "vault.set_file_note",
        "vault.set_relations",
        "vault.learning_start",
        "vault.learning_seen",
        "vault.learning_reset",
        "vault.learning_stop",
        "vault.learning_excerpt_add",
        "vault.learning_excerpt_seen",
        "vault.learning_excerpt_reset",
        "vault.learning_excerpt_stop",
        "vault.resolve_conflict",
        "vault.chat_save",
        "vault.chat_append",
        "vault.chat_delete",
        "vault.chat_delete_many",
    }
)

SecretRequestCallback = Callable[[dict[str, Any]], Any]


def _decode_content(content: str, encoding: str) -> bytes:
    """Turn a JSON string into the bytes to store.

    ``base64`` is not a Python text codec, so ``"…".encode("base64")`` raises — the web editor
    uploads pasted images that way, so binary payloads are decoded here instead.
    """
    name = str(encoding or "utf-8").strip().lower()
    if name in ("base64", "b64"):
        try:
            return base64.b64decode(content, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValueError("invalid_base64") from exc
    if name in ("hex", "hexadecimal"):
        try:
            return bytes.fromhex(content)
        except ValueError as exc:
            raise ValueError("invalid_hex") from exc
    return content.encode(encoding, errors="strict")

#: Maximum number of activity events kept by the UI feed (SPEC/09 §D).
ACTIVITY_LIMIT = 200


class ActivityFeed:
    """A bounded, newest-first activity feed (metadata only; SPEC/09 §7).

    Pure Python so it can be unit-tested without Qt. The feed never stores file
    content — events are the metadata dicts emitted by ``VaultSession.on_activity``.

    Only **agent** traffic is kept (``mcp``/``socket``) plus every secret-level event from any
    source: the feed drives the tray's "what is being read right now" indicator, and status
    polls, imports or a human clicking around in the GUI would drown it.
    """

    #: Sources that mean "an agent is touching the vault right now".
    AGENT_SOURCES = ("mcp", "socket")
    #: Sensitivity levels that always make it into the feed, whatever the source.
    ALWAYS_LEVELS = ("secret", "secretfile")

    def __init__(self, limit: int = ACTIVITY_LIMIT) -> None:
        """Create an empty feed bounded to ``limit`` entries."""
        self.limit = max(1, int(limit))
        self._items: deque[dict[str, Any]] = deque(maxlen=self.limit)

    def add(self, event: dict[str, Any]) -> dict[str, Any]:
        """Append one event, dropping the oldest once the limit is reached.

        Events that are neither agent traffic nor a secret/deny signal are returned unchanged
        but **not stored** — that keeps the tray honest about who is reading what.
        """
        item = dict(event or {})
        source = str(item.get("source") or "")
        kind = str(item.get("kind") or "")
        level = str(item.get("sensitivity") or "")
        if source not in self.AGENT_SOURCES and level not in self.ALWAYS_LEVELS and kind != "deny":
            return item
        self._items.append(item)
        return item

    def events(self, limit: int | None = None) -> list[dict[str, Any]]:
        """Return the newest-first events (optionally capped at ``limit``)."""
        items = list(reversed(self._items))
        return items[:limit] if limit else items

    def last_read(self) -> dict[str, Any] | None:
        """Return the most recent ``kind == "read"`` event, if any."""
        for event in reversed(self._items):
            if event.get("kind") == "read":
                return event
        return None

    def clear(self) -> None:
        """Drop every stored event."""
        self._items.clear()

    def __len__(self) -> int:
        """Return the number of stored events."""
        return len(self._items)

    def extend(self, events: Iterable[dict[str, Any]]) -> None:
        """Append several events in order."""
        for event in events:
            self.add(event)

# Methods callable by each role. Anything absent from the table is unknown (``-32601``).
_UI_ONLY: frozenset[str] = frozenset({ROLE_UI})
_MCP_ONLY: frozenset[str] = frozenset({ROLE_MCP})
_BOTH: frozenset[str] = frozenset(ROLES)
# The multi-device sync is also an agent action: an agent that just wrote to the vault runs it.
_UI_MCP: frozenset[str] = frozenset({ROLE_UI, ROLE_MCP})
_BROWSER_ONLY: frozenset[str] = frozenset({ROLE_BROWSER})


def _api_path(logical: str) -> str:
    """Render a canonical logical path in the vault-absolute form clients use."""
    return "/" if logical == "/" else "/" + logical


def _text_or_empty(value: Any) -> str:
    """Return ``value`` when it is a string, else ``""`` (client data is never trusted blindly)."""
    return value if isinstance(value, str) else ""


def _iso(ts: int) -> str:
    """Return an ISO-8601 UTC timestamp for a millisecond epoch value."""
    return datetime.fromtimestamp(int(ts) / 1000.0, tz=timezone.utc).isoformat()


def _default_source(role: str) -> str:
    """Return the activity ``source`` for a role when the transport passes none."""
    if role == ROLE_MCP:
        return SOURCE_MCP
    if role == ROLE_BROWSER:
        return SOURCE_BROWSER
    return "gui"


class Service:
    """Wraps :class:`VaultSession` and exposes exactly the commands the transports need."""

    def __init__(
        self,
        session: Any,
        *,
        on_secret_request: SecretRequestCallback | None = None,
    ) -> None:
        """Bind the service to ``session`` and register the secret-request callback."""
        self.session = session
        self._lock = threading.RLock()
        #: The browser-autofill bridge, attached by the transport that serves it (the web
        #: server). ``None`` leaves the three ``vault.browser_*`` methods unavailable.
        self.browser: Any | None = None
        #: Optional background auto-sync scheduler (headless daemon).
        self.auto_sync: Any | None = None
        #: Optional remote MCP HTTP server (headless daemon).
        self.remote_mcp: Any | None = None
        if on_secret_request is not None:
            session.on_secret_request = on_secret_request

    def attach_browser(self, bridge: Any) -> None:
        """Attach the browser-autofill bridge that serves the ``browser`` role."""
        self.browser = bridge

    def attach_auto_sync(self, scheduler: Any) -> None:
        """Attach the background auto-sync scheduler notified after writes."""
        self.auto_sync = scheduler

    def attach_remote_mcp(self, server: Any) -> None:
        """Attach the remote MCP HTTP server for status reporting."""
        self.remote_mcp = server

    def _require_browser(self) -> Any:
        """Return the attached browser bridge or raise when none is attached."""
        if self.browser is None:
            raise ProviderUnavailable("browser_bridge_unavailable")
        return self.browser

    # ------------------------------------------------------------------ dispatch
    def dispatch(
        self,
        method: str,
        params: dict,
        *,
        role: str,
        session_id: str,
        source: str | None = None,
    ) -> dict:
        """Route one command and return its result dict.

        Every call appends exactly one access-log row (``source`` from ``role``,
        ``tool`` = ``method``, ``outcome`` = ``allow|deny|error``). Errors are re-raised
        as :class:`~vault.errors.VaultError` subclasses for the transport to map.

        Raises:
            BadRequest: for an unknown method or malformed parameters.
            PermissionDenied: when ``role`` may not call ``method``.
        """
        if role not in ROLES:
            raise BadRequest("unknown_role", details={"role": role})
        if not isinstance(params, dict):
            raise BadRequest("params_must_be_object")
        route = self._ROUTES.get(method)
        target = self._target_path(params, method)
        with self._lock:
            if route is None:
                self._log(
                    role=role, tool=method, target=target, outcome="error",
                    code=BadRequest.code, session_id=session_id,
                )
                raise BadRequest("unknown_method", details={"method": method})
            handler, scope = route
            if role not in scope:
                self._log(
                    role=role, tool=method, target=target, outcome="deny",
                    code=PermissionDenied.code, session_id=session_id,
                    source=source,
                )
                raise PermissionDenied(
                    "method_not_allowed", details={"method": method, "role": role}
                )
            previous_source = getattr(self.session, "_activity_source", None)
            self.session._activity_source = source or _default_source(role)
            previous_suppress = getattr(self.session, "_suppress_log", False)
            self.session._suppress_log = True      # this layer writes the one row for the call
            try:
                result = handler(self, params, role, session_id)
            except PermissionDenied as exc:
                self._log(
                    role=role, tool=method, target=target, outcome="deny",
                    code=exc.code, session_id=session_id, source=source,
                )
                raise
            except (DowngradeForbidden, VaultLocked) as exc:
                self._log(
                    role=role, tool=method, target=target, outcome="deny",
                    code=exc.code, session_id=session_id, source=source,
                )
                raise
            except VaultError as exc:
                self._log(
                    role=role, tool=method, target=target, outcome="error",
                    code=exc.code, session_id=session_id, source=source,
                )
                raise
            finally:
                self.session._activity_source = previous_source
                self.session._suppress_log = previous_suppress
            if method not in QUIET_METHODS:
                self._log(
                    role=role, tool=method, target=target, outcome="allow",
                    session_id=session_id, source=source,
                )
            if method in _MUTATING_METHODS and self.auto_sync is not None:
                try:
                    self.auto_sync.notify_dirty()
                except Exception:  # noqa: BLE001 - auto-sync signaling must never fail a write
                    pass
            return result

    # ------------------------------------------------------------------ helpers
    def _log(
        self,
        *,
        role: str,
        tool: str,
        target: str | None,
        outcome: str,
        code: str | None = None,
        session_id: str | None = None,
        source: str | None = None,
    ) -> None:
        """Append one access-log row; logging must never mask the operation."""
        try:
            self.session.index.log_access(
                source=source or role,
                role=role,
                tool=tool,
                target_path=target,
                outcome=outcome,
                code=code,
                session=session_id,
            )
        except Exception:  # noqa: BLE001 - best effort logging
            pass

    @staticmethod
    def _target_path(params: dict, method: str | None = None) -> str | None:
        """Pick the most relevant target path from a params mapping."""
        for key in ("path", "src", "target"):
            value = params.get(key)
            if isinstance(value, str) and value:
                return value
        prefix = (
            "bookmarks"
            if method in ("vault.bookmark_save", "vault.bookmark_delete")
            else "chats"
        )
        for key in ("id", "chat_id"):
            value = params.get(key)
            if isinstance(value, str) and value:
                return f"{prefix}/{value}"
        return None

    @staticmethod
    def _require(params: dict, key: str) -> Any:
        """Return ``params[key]`` or raise :class:`BadRequest` when absent/None."""
        if key not in params or params[key] is None:
            raise BadRequest("missing_param", details={"param": key})
        return params[key]

    @staticmethod
    def _text(value: Any, *, param: str) -> str:
        """Coerce a parameter to ``str`` or raise :class:`BadRequest`."""
        if not isinstance(value, str):
            raise BadRequest("param_must_be_string", details={"param": param})
        return value

    def _entry(self, row: dict[str, Any]) -> dict[str, Any]:
        """Shape a raw index row into the documented listing entry."""
        logical = row["logical_path"]
        name = "/" if logical == "/" else logical.rsplit("/", 1)[-1]
        try:
            tags = self.session.index.get_tags(logical)
        except Exception:  # noqa: BLE001 - tags are best effort metadata
            tags = []
        return {
            "name": name,
            "path": _api_path(logical),
            "is_dir": bool(row["is_dir"]),
            "size": int(row["size"]),
            "mtime": int(row["mtime"]),
            "sensitivity": row["sensitivity"],
            "tags": tags,
            "emoji": row.get("emoji"),
            "icon": row.get("icon"),
            "secret": row["sensitivity"] != "normal",
        }

    def _read_payload(self, logical: str, data: bytes, encoding: str) -> dict[str, Any]:
        """Build a read result from raw bytes and an encoding."""
        try:
            content = data.decode(encoding, errors="strict")
        except (UnicodeDecodeError, LookupError) as exc:
            raise BadRequest("decode_error", details={"encoding": encoding}) from exc
        row = self.session.index.require_file(logical)
        try:
            tags = self.session.index.get_tags(logical)
        except Exception:  # noqa: BLE001 - tags are best-effort metadata
            tags = []
        source_url = next(
            (tag[len("source:") :] for tag in tags if tag.startswith("source:")),
            None,
        )
        return {
            "path": _api_path(logical),
            "name": logical.rsplit("/", 1)[-1],
            "emoji": row.get("emoji"),
            "icon": row.get("icon"),
            "content": content,
            "sensitivity": row["sensitivity"],
            "size": int(row["size"]),
            "mtime": int(row["mtime"]),
            "created": int(row.get("created", row["mtime"])),
            "tags": tags,
            "source_url": source_url,
        }

    # -------------------------------------------------------------- handlers: vault
    def _h_status(self, params: dict, role: str, session_id: str) -> dict:
        return self.session.status()

    def _h_locked(self, params: dict, role: str, session_id: str) -> dict:
        return {"locked": bool(self.session.is_locked)}

    def _h_unlock(self, params: dict, role: str, session_id: str) -> dict:
        password = self._text(self._require(params, "password"), param="password")
        self.session.unlock(password)
        return {"locked": False, "status": self.session.status()}

    def _h_lock(self, params: dict, role: str, session_id: str) -> dict:
        self.session.lock()
        return {"locked": True}

    def _h_ping(self, params: dict, role: str, session_id: str) -> dict:
        return {"pong": True, "locked": bool(self.session.is_locked), "ts": now_ms()}

    # ------------------------------------------------------------ handlers: files
    def _h_list_folder(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(params.get("path", "/"), param="path"))
        result = self.session.list_folder(logical, source=role)
        note = None
        entries = [self._entry(row) for row in result["entries"]]
        if not self.session.is_locked:
            note = self.session.folder_note(logical, source=role)
            self._attach_notes(result["entries"], entries)
        return {
            "path": _api_path(result["path"]),
            "note": note,
            "entries": entries,
        }

    def _attach_notes(
        self, rows: list[dict[str, Any]], entries: list[dict[str, Any]]
    ) -> None:
        """Attach each child's note (file or folder) to its listing entry."""
        if self.session._store is None:
            return
        file_ids = [int(row["id"]) for row in rows if not int(row["is_dir"])]
        file_notes = self.session.store.get_file_notes(file_ids) if file_ids else {}
        for row, entry in zip(rows, entries):
            if int(row["is_dir"]):
                entry["note"] = self.session.store.get_folder_note(
                    str(row["logical_path"])
                )
            else:
                entry["note"] = file_notes.get(int(row["id"]))

    def _h_read_file(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        encoding = self._text(params.get("encoding", "utf-8"), param="encoding")
        data = self.session.read_file(logical, source=role, session=session_id)
        if bool(params.get("binary")) or encoding.lower() in ("base64", "b64"):
            # Pictures and other binaries have no text form: hand them over as base64 so the
            # caller (a Qt image viewer, an importer) gets the exact bytes back.
            payload = self._binary_read_payload(logical, data)
        else:
            payload = self._read_payload(logical, data, encoding)
        try:
            payload["note"] = self.session.file_note(logical, source=role)
        except VaultError:  # noqa: BLE001 - the note is optional
            payload["note"] = None
        return payload

    def _binary_read_payload(self, logical: str, data: bytes) -> dict[str, Any]:
        """Build a read result carrying base64 bytes instead of decoded text."""
        row = self.session.index.require_file(logical)
        try:
            tags = self.session.index.get_tags(logical)
        except Exception:  # noqa: BLE001 - tags are best-effort metadata
            tags = []
        source_url = next(
            (tag[len("source:") :] for tag in tags if tag.startswith("source:")),
            None,
        )
        return {
            "path": _api_path(logical),
            "name": logical.rsplit("/", 1)[-1],
            "emoji": row.get("emoji"),
            "icon": row.get("icon"),
            "encoding": "base64",
            "content_base64": base64.b64encode(data).decode("ascii"),
            "sensitivity": row["sensitivity"],
            "size": len(data),
            "mtime": int(row["mtime"]),
            "created": int(row.get("created", row["mtime"])),
            "tags": tags,
            "source_url": source_url,
        }

    def _h_read_lines(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        encoding = self._text(params.get("encoding", "utf-8"), param="encoding")
        start = int(params.get("start", 1))
        count = int(params.get("count", 200))
        data = self.session.read_file(logical, source=role, session=session_id)
        try:
            text = data.decode(encoding, errors="strict")
        except (UnicodeDecodeError, LookupError) as exc:
            raise BadRequest("decode_error", details={"encoding": encoding}) from exc
        lines = text.splitlines()
        start = max(1, start)
        chunk = lines[start - 1 : start - 1 + max(0, count)]
        return {
            "path": _api_path(logical),
            "start": start,
            "count": count,
            "text": "\n".join(chunk),
            "total_lines": len(lines),
        }

    def _h_write_file(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        content = self._text(self._require(params, "content"), param="content")
        encoding = self._text(params.get("encoding", "utf-8"), param="encoding")
        sensitivity = params.get("sensitivity")
        if sensitivity is not None:
            sensitivity = self._text(sensitivity, param="sensitivity")
        try:
            data = _decode_content(content, encoding)
        except ValueError as exc:
            raise BadRequest("encode_error", details={"encoding": encoding}) from exc
        created = self.session.index.get_file(logical) is None
        row = self.session.write_file(
            logical, data, source=role, sensitivity=sensitivity
        )
        return {
            "path": _api_path(logical),
            "size": int(row["size"]),
            "sensitivity": row["sensitivity"],
            "created": created,
        }

    def _h_write_lines(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        text = self._text(self._require(params, "text"), param="text")
        mode = self._text(params.get("mode", "append"), param="mode")
        at_line = params.get("at_line")
        row = self.session.write_lines(
            logical, text, mode=mode, at_line=at_line, source=role
        )
        return {
            "path": _api_path(logical),
            "size": int(row["size"]),
            "lines": len(text.splitlines()),
        }

    def _h_mkdir(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        self.session.mkdir(logical, source=role)
        return {"path": _api_path(logical), "created": True}

    def _h_file_ops(self, params: dict, role: str, session_id: str) -> dict:
        op = self._text(self._require(params, "op"), param="op")
        src = normalize_vault_path(self._text(self._require(params, "src"), param="src"))
        dst_raw = params.get("dst")
        dst = normalize_vault_path(dst_raw) if isinstance(dst_raw, str) else None
        recursive = bool(params.get("recursive", False))
        references = 0
        purged = 0
        if op == "move":
            if dst is None:
                raise BadRequest("missing_param", details={"param": "dst"})
            moved = self.session.move(src, dst, source=role)
            references = int(moved.get("references_updated") or 0)
            affected = 1
        elif op == "copy":
            if dst is None:
                raise BadRequest("missing_param", details={"param": "dst"})
            self.session.copy(src, dst, source=role)
            affected = 1
        elif op == "delete":
            exclusive: list[str] = []
            if bool(params.get("purge_orphans", False)) and not recursive:
                #: "Delete this note and the pictures only it used" — collected before the rows
                #: (and the note's text) are gone.
                exclusive = self.session.attachments_only_used_by(src)
            result = self.session.delete(src, source=role, recursive=recursive)
            affected = int(result["deleted"])
            for attachment in exclusive:
                try:
                    self.session.delete(attachment, source=role)
                    purged += 1
                except VaultError:
                    continue
        elif op == "mkdir":
            self.session.mkdir(src, source=role)
            affected = 1
        else:
            raise BadRequest("unknown_op", details={"op": op})
        return {
            "op": op,
            "src": _api_path(src),
            "dst": _api_path(dst) if dst is not None else None,
            "affected": affected,
            #: How many notes were rewritten to point at the new name (a rename travels).
            "references_updated": references,
            #: Attachments that went with a note because no other note used them.
            "purged": purged,
        }

    def _h_set_sensitivity(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        level = self._text(self._require(params, "level"), param="level")
        old = self.session.index.require_file(logical)["sensitivity"]
        self.session.set_sensitivity(logical, level, source=role)
        return {"path": _api_path(logical), "from": old, "to": level}

    def _h_set_tags(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        tags = self._require(params, "tags")
        if not isinstance(tags, list):
            raise BadRequest("tags_must_be_list")
        self.session.set_tags(logical, [str(tag) for tag in tags], source=role)
        return {"path": _api_path(logical), "tags": [str(tag) for tag in tags]}

    def _h_set_emoji(self, params: dict, role: str, session_id: str) -> dict:
        """Set or clear the emoji label of a folder/file (``emoji: null`` clears it).

        Returns the whole entry (name, level, size, mtime, tags, emoji) because the caller
        usually re-renders exactly one row from the answer instead of re-listing the folder.
        """
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        label = emoji_mod.normalize(params.get("emoji"))
        row = self.session.set_emoji(logical, label, source=role)
        entry = self._entry(row)
        entry["emoji"] = label
        return entry

    def _h_set_icon(self, params: dict, role: str, session_id: str) -> dict:
        """Set or clear the favicon label of a folder/file (``icon: null`` clears it).

        The value is a small ``data:image/…`` URI; the reply is the whole entry, so the caller
        can repaint one row (or the viewer's header badge) without re-listing anything.
        """
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        label = icon_mod.normalize(params.get("icon"))
        row = self.session.set_icon(logical, label, source=role)
        entry = self._entry(row)
        entry["icon"] = label
        return entry

    def _h_emoji_palette(self, params: dict, role: str, session_id: str) -> dict:
        """Return the built-in emoji palette (grouped; ``group`` is an i18n key)."""
        return {"groups": emoji_mod.palette()}

    def _h_learning_list(self, params: dict, role: str, session_id: str) -> dict:
        """Return the learning cards due now (plus any missed) and the ones ahead."""
        return self.session.learning_list()

    def _h_learning_start(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        return self.session.learning_start(logical, source=role)

    def _h_learning_seen(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        return self.session.learning_seen(logical, source=role)

    def _h_learning_reset(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        return self.session.learning_reset(logical, source=role)

    def _h_learning_stop(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        return self.session.learning_stop(logical, source=role)

    def _h_learning_excerpts(self, params: dict, role: str, session_id: str) -> dict:
        """The text cards (a passage of a note): due first, then the ones ahead."""
        return self.session.learning_excerpts()

    def _h_learning_excerpt_add(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        text = self._text(self._require(params, "text"), param="text")
        heading = params.get("heading")
        return self.session.learning_excerpt_add(
            logical,
            text,
            None if heading is None else self._text(heading, param="heading"),
            source=role,
        )

    def _h_learning_excerpt_seen(self, params: dict, role: str, session_id: str) -> dict:
        card_id = int(self._require(params, "id"))
        return self.session.learning_excerpt_seen(card_id, source=role)

    def _h_learning_excerpt_reset(self, params: dict, role: str, session_id: str) -> dict:
        card_id = int(self._require(params, "id"))
        return self.session.learning_excerpt_reset(card_id, source=role)

    def _h_learning_excerpt_stop(self, params: dict, role: str, session_id: str) -> dict:
        card_id = int(self._require(params, "id"))
        return self.session.learning_excerpt_stop(card_id, source=role)

    def _h_folder_note(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        note = self.session.folder_note(logical, source=role)
        return {"path": _api_path(logical), "note": note}

    def _h_set_folder_note(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        text = self._text(self._require(params, "text"), param="text")
        self.session.set_folder_note(logical, text, source=role)
        return {"path": _api_path(logical), "updated": True}

    def _h_file_note(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        note = self.session.file_note(logical, source=role)
        return {"path": _api_path(logical), "note": note}

    def _h_set_file_note(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        text = self._text(self._require(params, "text"), param="text")
        self.session.set_file_note(logical, text, source=role)
        return {"path": _api_path(logical), "updated": True}

    def _h_digest(self, params: dict, role: str, session_id: str) -> dict:
        """One compact overview of a folder/file (notes + first lines), not N calls."""
        logical = normalize_vault_path(self._text(params.get("path", "/"), param="path"))
        depth = int(params.get("depth", 1))
        return self.session.digest(logical, depth=depth, source=role)

    def _h_versions(self, params: dict, role: str, session_id: str) -> dict:
        """List every stored version of a file (UI only; history is never exposed to MCP)."""
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        return self.session.versions(logical, source=role)

    def _h_version_text(self, params: dict, role: str, session_id: str) -> dict:
        """Return the text of one historical version (UI only)."""
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        version = int(self._require(params, "version"))
        encoding = self._text(params.get("encoding", "utf-8"), param="encoding")
        content = self.session.version_text(
            logical, version, source=role, encoding=encoding
        )
        return {
            "path": _api_path(logical),
            "version": version,
            "content": content,
        }

    def _h_orphan_attachments(self, params: dict, role: str, session_id: str) -> dict:
        """List the attachments no note references (UI only; the purge button's count)."""
        orphans = self.session.orphan_attachments()
        return {"count": len(orphans), "paths": [_api_path(path) for path in orphans]}

    def _h_purge_orphans(self, params: dict, role: str, session_id: str) -> dict:
        """Delete every attachment no note references (UI only)."""
        result = self.session.purge_orphan_attachments(source=role)
        return {
            "deleted": int(result["deleted"]),
            "paths": [_api_path(path) for path in result["paths"]],
        }

    def _h_references(self, params: dict, role: str, session_id: str) -> dict:
        """List the notes that point at one file (UI only; the preview's "used in" list).

        Only ``normal`` notes are scanned, and only the path plus a metadata row leaves this
        method: the referencing note's body is never returned.
        """
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        result = self.session.find_references(logical, source=role)
        references = [
            {
                "path": _api_path(item["path"]),
                "name": item.get("name") or str(item["path"]).rsplit("/", 1)[-1],
                "mtime": int(item.get("mtime") or 0),
                "sensitivity": item.get("sensitivity") or "normal",
            }
            for item in result.get("references", [])
        ]
        return {
            "path": _api_path(logical),
            "count": len(references),
            "references": references,
        }

    def _h_diff(self, params: dict, role: str, session_id: str) -> dict:
        """Return a git-style diff between two versions (UI only)."""
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        from_version = int(self._require(params, "from_version"))
        to_version = int(self._require(params, "to_version"))
        result = self.session.diff(
            logical, from_version, to_version, source=role
        )
        result["path"] = _api_path(logical)
        return result

    # ------------------------------------------------------------ handlers: browser
    def _h_browser_status(self, params: dict, role: str, session_id: str) -> dict:
        """Return the autofill bridge state (metadata only; works while locked)."""
        return self._require_browser().status()

    def _h_browser_match(self, params: dict, role: str, session_id: str) -> dict:
        """Return the credential candidates for one page host (never a password)."""
        host = params.get("host")
        url = params.get("url")
        return self._require_browser().match(
            host if isinstance(host, str) else "",
            url=url if isinstance(url, str) else None,
            limit=params.get("limit"),
        )

    def _h_browser_reveal(self, params: dict, role: str, session_id: str) -> dict:
        """Return the fields of one matched credential entry (the audited reveal)."""
        path = self._text(self._require(params, "path"), param="path")
        host = params.get("host")
        return self._require_browser().reveal(
            path, host=host if isinstance(host, str) else None, session_id=session_id
        )

    def _h_browser_cards(self, params: dict, role: str, session_id: str) -> dict:
        """List the card entries a payment page can be filled from (metadata only)."""
        return self._require_browser().cards()

    def _h_browser_reveal_card(self, params: dict, role: str, session_id: str) -> dict:
        """Return one card's fields (the audited reveal used by a payment page)."""
        path = self._text(self._require(params, "path"), param="path")
        return self._require_browser().reveal_card(path, session_id=session_id)

    def _h_browser_save_check(self, params: dict, role: str, session_id: str) -> dict:
        """Say what saving this credential would mean (new / changed / same) — write nothing."""
        return self._require_browser().save_check(
            _text_or_empty(params.get("host")),
            username=_text_or_empty(params.get("username")),
            password=_text_or_empty(params.get("password")),
            url=_text_or_empty(params.get("url")),
            title=_text_or_empty(params.get("title")),
        )

    def _h_browser_save(self, params: dict, role: str, session_id: str) -> dict:
        """Store one credential the add-on watched the user type (the audited write)."""
        return self._require_browser().save(
            _text_or_empty(params.get("host")),
            username=_text_or_empty(params.get("username")),
            password=_text_or_empty(params.get("password")),
            url=_text_or_empty(params.get("url")),
            title=_text_or_empty(params.get("title")),
            path=_text_or_empty(params.get("path")),
            session_id=session_id,
        )

    def _h_browser_folders(self, params: dict, role: str, session_id: str) -> dict:
        """Return the folders a quick note may be filed into (metadata only)."""
        return self._require_browser().folders()

    def _h_browser_note_save(self, params: dict, role: str, session_id: str) -> dict:
        """Store one quick note from the browser bridge in the chosen folder."""
        return self._require_browser().note_save(
            _text_or_empty(params.get("folder")),
            _text_or_empty(params.get("title")),
            _text_or_empty(params.get("content")),
            learning=params.get("learning", False),
        )

    # ------------------------------------------------------------ handlers: search
    @staticmethod
    def _prefix(params: dict) -> str | None:
        """Return the optional normalized ``path_prefix`` search scope."""
        raw = params.get("path_prefix") or params.get("path")
        if not isinstance(raw, str) or not raw.strip():
            return None
        return normalize_vault_path(raw)

    def _h_search_filenames(self, params: dict, role: str, session_id: str) -> dict:
        query = self._text(self._require(params, "query"), param="query")
        limit = int(params.get("limit", 50))
        # Field search reads the metadata of every credential entry, so it stays a UI-only
        # affordance: an agent gets the name-only answer even if it asks for more.
        results = self.session.search_filenames(
            query,
            limit=limit,
            path_prefix=self._prefix(params),
            only_secret=bool(params.get("only_secret")),
            fields=bool(params.get("fields")) and role == SOURCE_UI,
            source=role,
        )
        return {"query": query, "count": len(results), "results": results}

    def _h_search_text(self, params: dict, role: str, session_id: str) -> dict:
        query = self._text(self._require(params, "query"), param="query")
        limit = int(params.get("limit", 50))
        results = self.session.search_text(
            query, limit=limit, path_prefix=self._prefix(params), source=role
        )
        return {"query": query, "count": len(results), "results": results}

    def _h_search_semantic(self, params: dict, role: str, session_id: str) -> dict:
        query = self._text(self._require(params, "query"), param="query")
        limit = int(params.get("limit", 50))
        results = self.session.search_semantic(
            query, limit=limit, path_prefix=self._prefix(params), source=role
        )
        return {"query": query, "count": len(results), "results": results}

    # ----------------------------------------------------------- handlers: secrets
    def _h_request_open_secret(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        source = ROLE_MCP if role == ROLE_MCP else ROLE_UI
        # The transport that asked decides what an approval does: a browser reads the text back
        # into the web UI, an agent's approval opens the native viewer on the user's desktop.
        # ``for_agent`` (MCP only) asks instead for a short-lived temp copy the agent may read
        # as a plain file; the session still refuses it for any other source.
        origin = "web" if str(session_id or "").startswith("web-") else "native"
        result = self.session.request_open_secret(
            logical,
            source=source,
            session=session_id,
            origin=origin,
            for_agent=bool(params.get("for_agent", False)) and role == ROLE_MCP,
        )
        # ``handler`` is False when no desktop app is attached (headless web/daemon), so the
        # browser can say "open the app" instead of silently doing nothing.
        result["handler"] = self.session.on_secret_request is not None
        result["origin"] = origin
        result["for_agent"] = bool(params.get("for_agent", False)) and role == ROLE_MCP
        result["note"] = (
            "The user is asked to display it on their desktop; the content is never "
            "returned to the agent."
        )
        return result

    def _h_resolve_open_secret(self, params: dict, role: str, session_id: str) -> dict:
        request_id = self._text(
            self._require(params, "request_id"), param="request_id"
        )
        approved = bool(params.get("approved", False))
        return self.session.resolve_open_secret(request_id, approved=approved)

    def _h_secret_status(self, params: dict, role: str, session_id: str) -> dict:
        request_id = self._text(
            self._require(params, "request_id"), param="request_id"
        )
        return self.session.secret_request_status(request_id)

    def _h_pending_requests(self, params: dict, role: str, session_id: str) -> dict:
        return {"requests": self.session.pending_requests()}

    def _h_read_secret(self, params: dict, role: str, session_id: str) -> dict:
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        encoding = self._text(params.get("encoding", "utf-8"), param="encoding")
        data = self.session.read_file(logical, source=ROLE_UI)
        return self._read_payload(logical, data, encoding)

    # ----------------------------------------------------------------- handlers: log
    def _h_access_log(self, params: dict, role: str, session_id: str) -> dict:
        limit = int(params.get("limit", 100))
        offset = int(params.get("offset", 0))
        source = params.get("source")
        outcome = params.get("outcome")
        rows = self.session.access_log(
            limit=limit,
            offset=offset,
            source=source if isinstance(source, str) else None,
            outcome=outcome if isinstance(outcome, str) else None,
        )
        entries = []
        for row in rows:
            entry = dict(row)
            entry["iso"] = _iso(row["ts"])
            entries.append(entry)
        return {"count": len(entries), "entries": entries}

    # -------------------------------------------------------------- handlers: misc
    def _h_get_settings(self, params: dict, role: str, session_id: str) -> dict:
        settings = json.loads(json.dumps(self.session.meta.settings))
        return settings

    def _h_set_settings(self, params: dict, role: str, session_id: str) -> dict:
        settings = self.session.meta.settings
        if "language" in params:
            settings["language"] = self._text(params["language"], param="language")
        if "auto_lock_seconds" in params:
            settings["auto_lock_seconds"] = int(params["auto_lock_seconds"])
        if "default_sensitivity" in params:
            level = self._text(params["default_sensitivity"], param="default_sensitivity")
            if level not in LEVELS:
                raise BadRequest("unknown_level", details={"level": level})
            settings["default_sensitivity"] = level
        semantic = params.get("semantic")
        if isinstance(semantic, dict):
            current = settings.setdefault("semantic", {})
            if "enabled" in semantic:
                current["enabled"] = bool(semantic["enabled"])
            if semantic.get("model"):
                current["model"] = self._text(semantic["model"], param="semantic.model")
            chunking = semantic.get("chunking")
            if chunking is not None:
                mode = self._text(chunking, param="semantic.chunking")
                if mode not in CHUNK_MODES:
                    raise BadRequest("unknown_chunking", details={"value": mode})
                current["chunking"] = mode
            db_path = semantic.get("db_path")
            if db_path is not None:
                text = self._text(db_path, param="semantic.db_path").strip()
                # Vectors are derived data and must never sit inside the synced vault.
                if text and is_within(Path(text).expanduser(), self.session.home):
                    raise BadRequest(
                        "semantic_path_inside_vault", details={"path": text}
                    )
                current["db_path"] = text
            states = semantic.get("folder_states")
            if states is not None:
                if not isinstance(states, dict):
                    raise BadRequest("folder_states_must_be_object")
                clean_states: dict[str, bool] = {}
                for key, value in states.items():
                    clean_states[normalize_folder_key(str(key))] = bool(value)
                current["folder_states"] = clean_states
        importer = params.get("import_joplin")
        if isinstance(importer, dict):
            current = settings.setdefault("import_joplin", {})
            if importer.get("mirror_root"):
                current["mirror_root"] = self._text(
                    importer["mirror_root"], param="import_joplin.mirror_root"
                )
            globs = importer.get("sensitive_globs")
            if isinstance(globs, list):
                current["sensitive_globs"] = [
                    self._text(str(item), param="import_joplin.sensitive_globs")
                    for item in globs
                    if str(item).strip()
                ]
        web = params.get("web")
        if isinstance(web, dict):
            current = settings.setdefault("web", {})
            if "enabled" in web:
                current["enabled"] = bool(web["enabled"])
            if "host" in web:
                current["host"] = self._text(web["host"], param="web.host")
            if "port" in web:
                try:
                    current["port"] = max(0, min(65535, int(web["port"])))
                except (TypeError, ValueError) as exc:
                    raise BadRequest("param_must_be_int", details={"param": "web.port"}) from exc
            if "allow_lan" in web:
                current["allow_lan"] = bool(web["allow_lan"])
            if "open_browser_on_start" in web:
                current["open_browser_on_start"] = bool(web["open_browser_on_start"])
        browser = params.get("browser")
        if isinstance(browser, dict):
            # The browser-autofill bridge switch (the add-on reads this in its status call).
            current = settings.setdefault("browser", {})
            if "enabled" in browser:
                current["enabled"] = bool(browser["enabled"])
            # Whether the add-on may offer to *save* a credential it watched the user type.
            if "save_enabled" in browser:
                current["save_enabled"] = bool(browser["save_enabled"])
        sync = params.get("sync")
        if isinstance(sync, dict):
            current = settings.setdefault("sync", {})
            if "enabled" in sync:
                current["enabled"] = bool(sync["enabled"])
            for key in ("bucket", "prefix", "endpoint", "region"):
                if key in sync:
                    current[key] = self._text(sync[key], param=f"sync.{key}").strip()
            # Credentials never go into the synced vault: persist them machine-locally.
            if "access_key" in sync or "secret_key" in sync:
                from ..config import load_sync_config, save_sync_config  # noqa: PLC0415

                credentials = load_sync_config()
                if "access_key" in sync:
                    credentials["access_key"] = self._text(
                        sync["access_key"], param="sync.access_key"
                    ).strip()
                if "secret_key" in sync:
                    credentials["secret_key"] = self._text(
                        sync["secret_key"], param="sync.secret_key"
                    ).strip()
                save_sync_config(credentials)
        self.session.meta.save()
        if isinstance(sync, dict):
            self.session.apply_sync_settings()
        if isinstance(semantic, dict):
            self.session.refresh_semantic_provider()
            if "db_path" in semantic:
                self.session.reload_semantic_store()
            if "folder_states" in semantic:
                self.session.prune_semantic_folders()
        return {"updated": True, "settings": json.loads(json.dumps(settings))}

    def _h_semantic_index(self, params: dict, role: str, session_id: str) -> dict:
        force = bool(params.get("force", False))
        # Only an explicit rebuild may reset a mismatched layout (with a snapshot).
        return self.session.index_semantics(
            force=force, allow_reset=True, reason="user_rebuild"
        )

    def _h_semantic_status(self, params: dict, role: str, session_id: str) -> dict:
        """Return the semantic index status (model, chunks, availability)."""
        return {"semantic": self.session.status()["semantic"]}

    def _h_semantic_reindex(self, params: dict, role: str, session_id: str) -> dict:
        """Re-embed everything, or just one folder/file subtree (``path``)."""
        prefix = self._prefix(params)
        force = bool(params.get("force", True))
        return self.session.index_semantics(
            force=force, prefix=prefix, allow_reset=True, reason="user_reindex"
        )

    def _h_semantic_cache_clear(self, params: dict, role: str, session_id: str) -> dict:
        """Delete the local embedding cache (rebuildable; never synced)."""
        return {"removed": self.session.clear_semantic_cache()}

    # --------------------------------------------------------------- handlers: sync
    def _h_sync_status(self, params: dict, role: str, session_id: str) -> dict:
        """Return the S3 sync/lock state (no network I/O), plus the background job's counters."""
        state: dict[str, Any] = {"sync": self.session.sync_manager().status()}
        try:
            #: Quiet method on purpose: the page polls this every 700 ms while a sync runs, so the
            #: job's progress rides along here instead of costing an access-log row per poll.
            state["job"] = (
                {}
                if self.session.is_locked
                else self.session.journal_sync_job().status()
            )
        except Exception:  # noqa: BLE001 - status must answer even mid-lock
            state["job"] = {}
        state["auto_sync"] = (
            self.auto_sync.status() if self.auto_sync is not None else None
        )
        return state

    def _h_auto_sync_config(self, params: dict, role: str, session_id: str) -> dict:
        """Read or update background auto-sync settings on the headless daemon."""
        if self.auto_sync is None:
            return {"auto_sync": None}
        kwargs: dict[str, Any] = {}
        if "enabled" in params and params["enabled"] is not None:
            kwargs["enabled"] = bool(params["enabled"])
        if "interval_seconds" in params and params["interval_seconds"] is not None:
            kwargs["interval_seconds"] = float(params["interval_seconds"])
        if "debounce_seconds" in params and params["debounce_seconds"] is not None:
            kwargs["debounce_seconds"] = float(params["debounce_seconds"])
        if kwargs:
            self.auto_sync.configure(**kwargs)
        if params.get("trigger_now"):
            self.auto_sync.trigger_now()
        return {"auto_sync": self.auto_sync.status()}

    def _h_remote_status(self, params: dict, role: str, session_id: str) -> dict:
        """Return remote MCP HTTP server status without exposing secrets."""
        if self.remote_mcp is None:
            return {"enabled": False, "running": False}
        return self.remote_mcp.status()

    def _h_s3_config_get(self, params: dict, role: str, session_id: str) -> dict:
        """Return S3 coordinates and masked credential presence (never secret_key)."""
        from ..config import load_sync_config  # noqa: PLC0415

        saved = load_sync_config()
        sync_settings: dict[str, Any] = {}
        try:
            sync_settings = dict((self.session._require_meta().settings.get("sync") or {}))
        except Exception:  # noqa: BLE001 - tolerate uninitialised settings
            sync_settings = {}
        access_key = str(saved.get("access_key") or "")
        masked = (
            f"{access_key[:4]}…{access_key[-4:]}"
            if len(access_key) > 8
            else ("***" if access_key else "")
        )
        return {
            "mode": str(sync_settings.get("mode") or "legacy"),
            "enabled": bool(sync_settings.get("enabled", False)),
            "bucket": str(sync_settings.get("bucket") or ""),
            "prefix": str(sync_settings.get("prefix") or ""),
            "endpoint": str(sync_settings.get("endpoint") or ""),
            "region": str(sync_settings.get("region") or ""),
            "access_key_masked": masked,
            "has_access_key": bool(access_key),
            "has_secret_key": bool(saved.get("secret_key")),
        }

    def _h_s3_config_set(self, params: dict, role: str, session_id: str) -> dict:
        """Update S3 coordinates in vault settings and credentials in local s3.json."""
        from ..config import load_sync_config, save_sync_config  # noqa: PLC0415

        saved = load_sync_config()
        creds_changed = False
        if "access_key" in params and isinstance(params["access_key"], str):
            val = params["access_key"].strip()
            if val:
                saved["access_key"] = val
                creds_changed = True
        if "secret_key" in params and isinstance(params["secret_key"], str):
            val = params["secret_key"].strip()
            if val:
                saved["secret_key"] = val
                creds_changed = True
        if creds_changed:
            save_sync_config(saved)

        meta = self.session._require_meta()
        current = dict(meta.settings.get("sync") or {})
        for key in ("bucket", "prefix", "endpoint", "region"):
            if key in params and params[key] is not None:
                current[key] = str(params[key]).strip()
        if "enabled" in params and params["enabled"] is not None:
            current["enabled"] = bool(params["enabled"])
        meta.settings["sync"] = current
        meta.save()
        if creds_changed or any(k in params for k in ("bucket", "prefix", "endpoint", "region", "enabled")):
            self.session._sync_manager = None
        return self._h_s3_config_get({}, role, session_id)

    def _h_sync_now(self, params: dict, role: str, session_id: str) -> dict:
        """Start the two-way S3 mirror in the background and return immediately.

        The client polls ``vault.sync_status`` for progress; the worker never holds the
        service lock, so polling and normal reads stay responsive.
        """
        self.session._require_unlocked()
        return self.session.sync_manager().start_sync()

    def _h_sync_test(self, params: dict, role: str, session_id: str) -> dict:
        """Test the S3 connection/credentials without starting a sync."""
        return {"connection": self.session.sync_manager().test_connection()}

    def _h_sync_journal(self, params: dict, role: str, session_id: str) -> dict:
        """Push this client's ops and apply every peer's (the lock-free sync)."""
        max_ops = int(params.get("max_ops") or 0)
        return {"result": self.session.sync_journal(max_ops=max_ops or None)}

    def _h_sync_journal_start(self, params: dict, role: str, session_id: str) -> dict:
        """Start (or cancel) the background journal sync and return at once.

        The page is served by the process that draws the window, so the UI must never run the
        slices itself — a slice is one S3 round-trip per op and froze the whole window. The
        caller polls ``vault.sync_status`` for ``job`` counters. ``vault.sync_journal`` stays
        synchronous for agents, which run in their own process.
        """
        self.session._require_unlocked()
        job = self.session.journal_sync_job()
        if params.get("cancel"):
            return {"job": job.cancel()}
        return {"job": job.start()}

    def _h_publish_snapshot(self, params: dict, role: str, session_id: str) -> dict:
        """Publish this index for a reader that cannot apply the operation log (the phone)."""
        self.session._require_unlocked()
        return {"result": self.session.publish_reader_snapshot()}

    def _h_migrate_journal(self, params: dict, role: str, session_id: str) -> dict:
        """Adopt the operation log for this vault (idempotent; the legacy mirror stays readable)."""
        return {"result": self.session.migrate_to_journal()}

    def _h_conflicts(self, params: dict, role: str, session_id: str) -> dict:
        """List the conflicts waiting for the user's decision (never resolved automatically)."""
        items = self.session.conflicts()
        return {"count": len(items), "conflicts": items, "pending": self.session.pending_ops()}

    def _h_resolve_conflict(self, params: dict, role: str, session_id: str) -> dict:
        """Answer one conflict: ``mine``, ``theirs`` or ``both``."""
        cid = int(self._require(params, "id"))
        choice = self._text(self._require(params, "choice"), param="choice")
        return {"result": self.session.resolve_conflict(cid, choice)}

    def _h_sync_acquire(self, params: dict, role: str, session_id: str) -> dict:
        """Acquire the write lock; ``force`` takes it from another client."""
        force = bool(params.get("force", False))
        return {"sync": self.session.sync_manager().acquire(force=force)}

    def _h_sync_release(self, params: dict, role: str, session_id: str) -> dict:
        """Release the write lock (if this client holds it)."""
        return {"sync": self.session.sync_manager().release()}

    def _h_stats(self, params: dict, role: str, session_id: str) -> dict:
        status = self.session.status()
        return {
            "files": status["files"],
            "folders": status["folders"],
            "by_level": status["by_level"],
            "store": status["store"],
        }

    def _h_verify_blobs(self, params: dict, role: str, session_id: str) -> dict:
        return self.session.verify_blobs()

    def _h_recent(self, params: dict, role: str, session_id: str) -> dict:
        limit = int(params.get("limit", 20))
        files = [
            row
            for row in self.session.index.walk("/")
            if not int(row["is_dir"])
        ]
        files.sort(key=lambda row: (int(row["mtime"]), row["logical_path"]), reverse=True)
        return {"entries": [self._entry(row) for row in files[: max(0, limit)]]}

    # --------------------------------------------------- handlers: aggregates (web)
    def _h_tree(self, params: dict, role: str, session_id: str) -> dict:
        """Return the folder tree with per-subtree note counts (metadata only).

        Used by the browser UI's sidebar; works while the vault is locked because it
        only reads names/levels from the plaintext index.
        """
        rows = list(self.session.index.walk("/"))
        nodes: dict[str, dict[str, Any]] = {}
        for row in rows:
            logical = row["logical_path"]
            if logical == "/":
                continue
            nodes[logical] = {
                "path": _api_path(logical),
                "name": logical.rsplit("/", 1)[-1],
                "is_dir": bool(row["is_dir"]),
                "sensitivity": row["sensitivity"],
                "size": int(row["size"]),
                "mtime": int(row["mtime"]),
                "emoji": row.get("emoji"),
                "icon": row.get("icon"),
                "note": None,
                "_id": int(row["id"]),
                "note_count": 0,
                "children": [],
            }
        roots: list[dict[str, Any]] = []
        for logical, node in nodes.items():
            parent = logical.rsplit("/", 1)[0] if "/" in logical else ""
            if parent and parent in nodes and nodes[parent]["is_dir"]:
                nodes[parent]["children"].append(node)
            else:
                roots.append(node)

        def _count(node: dict[str, Any]) -> int:
            """Return the number of note files in ``node``'s subtree."""
            if not node["is_dir"]:
                node["note_count"] = 0
                return 1
            total = 0
            for child in node["children"]:
                total += _count(child)
            node["note_count"] = total
            return total

        for root in roots:
            _count(root)

        def _sort(items: list[dict[str, Any]]) -> None:
            items.sort(key=lambda item: (not item["is_dir"], item["name"].lower()))
            for item in items:
                _sort(item["children"])

        _sort(roots)
        if not self.session.is_locked and self.session._store is not None:
            file_ids = [
                int(node["_id"]) for node in nodes.values() if not node["is_dir"]
            ]
            file_notes = self.session.store.get_file_notes(file_ids) if file_ids else {}
            for logical, node in nodes.items():
                if node["is_dir"]:
                    node["note"] = self.session.store.get_folder_note(logical)
                else:
                    node["note"] = file_notes.get(int(node["_id"]))
        for node in nodes.values():
            node.pop("_id", None)
        counts = self.session.index.count()
        return {
            "tree": roots,
            "counts": {
                "files": int(counts["files"]),
                "folders": int(counts["dirs"]),
                "by_level": counts["by_level"],
            },
        }

    def _h_all_tags(self, params: dict, role: str, session_id: str) -> dict:
        """Return every tag with its usage count."""
        rows = self.session.index.all_tags()
        return {
            "tags": [
                {"name": str(row["name"]), "count": int(row["count"])} for row in rows
            ]
        }

    def _h_files_by_tag(self, params: dict, role: str, session_id: str) -> dict:
        """Return every file carrying ``tag`` (metadata only)."""
        tag = self._text(self._require(params, "tag"), param="tag")
        rows = self.session.index.files_by_tag(tag)
        return {
            "tag": tag,
            "count": len(rows),
            "results": [self._entry(row) for row in rows],
        }

    def _h_set_relations(self, params: dict, role: str, session_id: str) -> dict:
        """Replace the outgoing relations of a note (label + target note path)."""
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        relations = self._require(params, "relations")
        if not isinstance(relations, list):
            raise BadRequest("param_must_be_list", details={"param": "relations"})
        result = self.session.set_relations(logical, relations, source=role)
        return self._relations_payload(result)

    def _h_relations(self, params: dict, role: str, session_id: str) -> dict:
        """Return the edges of one note in both directions (metadata only)."""
        logical = normalize_vault_path(self._text(self._require(params, "path"), param="path"))
        return self._relations_payload(self.session.relations(logical, source=role))

    def _h_graph(self, params: dict, role: str, session_id: str) -> dict:
        """Return notes with at least one relation and their edges, optionally incremental."""
        raw_limit = params.get("limit")
        limit = int(raw_limit) if raw_limit is not None else None
        if limit is not None and limit <= 0:
            raise BadRequest("invalid_param", details={"param": "limit"})
        raw_seeds = params.get("seeds")
        if raw_seeds is not None and not isinstance(raw_seeds, list):
            raise BadRequest("param_must_be_list", details={"param": "seeds"})
        raw_exclude = params.get("exclude")
        if raw_exclude is not None and not isinstance(raw_exclude, list):
            raise BadRequest("param_must_be_list", details={"param": "exclude"})
        seeds = [normalize_vault_path(str(p)) for p in raw_seeds] if raw_seeds is not None else None
        exclude = (
            [normalize_vault_path(str(p)) for p in raw_exclude]
            if raw_exclude is not None
            else None
        )
        result = self.session.graph(limit=limit, seeds=seeds, exclude=exclude, source=role)
        return {
            "nodes": [
                {
                    "path": _api_path(str(node["path"])),
                    "name": str(node["name"]),
                    "emoji": node.get("emoji"),
                    "type": str(node.get("type") or ""),
                    "degree": int(node.get("degree", 0)),
                }
                for node in result.get("nodes", [])
            ],
            "edges": [
                {
                    "from": _api_path(str(edge["from"])),
                    "to": _api_path(str(edge["to"])),
                    "label": str(edge["label"]),
                }
                for edge in result.get("edges", [])
            ],
            "total_nodes": int(result.get("total_nodes", len(result.get("nodes", [])))),
            "total_edges": int(result.get("total_edges", len(result.get("edges", [])))),
            "has_more": bool(result.get("has_more", False)),
        }

    def _relations_payload(self, result: dict) -> dict:
        """Shape a note's two field lists into the documented api paths."""
        return {
            "path": _api_path(str(result["path"])),
            "out": [self._field_payload(item) for item in result.get("out", [])],
            "in": [self._field_payload(item) for item in result.get("in", [])],
        }

    @staticmethod
    def _field_payload(item: dict) -> dict:
        """One infobox row: its type, its text value and/or the note it points at."""
        path = str(item.get("path") or "")
        return {
            "label": str(item["label"]),
            "value": str(item.get("value") or ""),
            "path": _api_path(path) if path else "",
            "name": path.rsplit("/", 1)[-1] if path else "",
            "emoji": item.get("emoji"),
            "sensitivity": item.get("sensitivity") or "normal",
        }

    def _h_search_entities(self, params: dict, role: str, session_id: str) -> dict:
        """Find notes by name or by any field; each hit carries its infobox rows (metadata)."""
        query = self._text(self._require(params, "query"), param="query")
        result = self.session.search_entities(
            query, limit=int(params.get("limit", 20)), source=role
        )
        return {
            "query": result["query"],
            "count": result["count"],
            "results": [
                {
                    "path": _api_path(str(hit["path"])),
                    "name": str(hit["name"]),
                    "emoji": hit.get("emoji"),
                    "fields": [self._field_payload(field) for field in hit.get("fields", [])],
                }
                for hit in result.get("results", [])
            ],
        }

    # ------------------------------------------------------------------ chat logs
    def _chat_id_param(self, params: dict) -> str:
        raw = params.get("id")
        if raw is None or raw == "":
            raw = params.get("chat_id")
        if not isinstance(raw, str) or not raw.strip():
            raise BadRequest("missing_param", details={"param": "id"})
        return raw

    @staticmethod
    def _opt_bool(params: dict, key: str) -> bool | None:
        if key not in params or params[key] is None or params[key] == "":
            return None
        val = params[key]
        if isinstance(val, bool):
            return val
        if isinstance(val, str):
            low = val.strip().lower()
            if low in ("true", "1", "yes"):
                return True
            if low in ("false", "0", "no"):
                return False
            return None
        return bool(val)

    def _h_chat_save(self, params: dict, role: str, session_id: str) -> dict:
        """Create or update an encrypted text chat log with historical timestamp."""
        title = self._text(self._require(params, "title"), param="title")
        messages = self._require(params, "messages")
        chat_time = params.get("chat_time")
        if chat_time is None or chat_time == "":
            chat_time = params.get("timestamp")
        chat_id = params.get("id")
        if chat_id is None or chat_id == "":
            chat_id = params.get("chat_id")
        return self.session.save_chat(
            title=title,
            messages=messages,
            chat_time=chat_time,
            source=str(params.get("source") or ""),
            project=str(params.get("project") or ""),
            model=str(params.get("model") or ""),
            tags=params.get("tags"),
            chat_id=str(chat_id) if chat_id is not None and chat_id != "" else None,
            actor=role,
        )

    def _h_chat_append(self, params: dict, role: str, session_id: str) -> dict:
        """Append messages to an existing encrypted chat log."""
        chat_id = self._chat_id_param(params)
        messages = self._require(params, "messages")
        title = params.get("title")
        if title is not None:
            title = self._text(title, param="title")
        project = params.get("project")
        if project is not None:
            project = str(project)
        return self.session.append_chat_messages(
            chat_id,
            messages,
            title=title,
            chat_time=params.get("chat_time"),
            project=project,
            tags=params.get("tags"),
            actor=role,
        )

    def _h_chat_list(self, params: dict, role: str, session_id: str) -> dict:
        """List saved chat log summaries with rich filters, sorting, and pagination."""
        return self.session.list_chats(
            limit=int(params.get("limit", 50)),
            offset=int(params.get("offset", 0)),
            source=str(params.get("source") or "") or None,
            project=str(params.get("project") or "") or None,
            model=str(params.get("model") or "") or None,
            tag=str(params.get("tag") or "") or None,
            has_thinking=self._opt_bool(params, "has_thinking"),
            from_time=params.get("from_time"),
            to_time=params.get("to_time"),
            sort=str(params.get("sort") or "time_desc"),
            actor=role,
        )

    def _h_chat_get(self, params: dict, role: str, session_id: str) -> dict:
        """Return a single full chat log by id."""
        chat_id = self._chat_id_param(params)
        include_thinking = bool(params.get("include_thinking", True))
        return self.session.get_chat(
            chat_id,
            include_thinking=include_thinking,
            actor=role,
        )

    def _h_chat_search(self, params: dict, role: str, session_id: str) -> dict:
        """Search encrypted chat logs by title, project, message text, and optional thinking."""
        query = self._text(self._require(params, "query"), param="query")
        return self.session.search_chats(
            query,
            limit=int(params.get("limit", 50)),
            offset=int(params.get("offset", 0)),
            source=str(params.get("source") or "") or None,
            project=str(params.get("project") or "") or None,
            model=str(params.get("model") or "") or None,
            tag=str(params.get("tag") or "") or None,
            has_thinking=self._opt_bool(params, "has_thinking"),
            include_thinking=bool(params.get("include_thinking", True)),
            from_time=params.get("from_time"),
            to_time=params.get("to_time"),
            sort=str(params.get("sort") or "relevance"),
            actor=role,
        )

    def _h_chat_delete(self, params: dict, role: str, session_id: str) -> dict:
        """Delete an encrypted chat log by id."""
        chat_id = self._chat_id_param(params)
        return self.session.delete_chat(chat_id, actor=role)

    def _h_chat_delete_many(self, params: dict, role: str, session_id: str) -> dict:
        """Delete multiple encrypted chat logs by id list."""
        ids = self._require(params, "ids")
        return self.session.delete_chats(ids, actor=role)

    # --------------------------------------------------------------- browser data
    def _h_bookmark_list(self, params: dict, role: str, session_id: str) -> dict:
        """List encrypted bookmarks with text/category filters and facets."""
        category = params.get("category") if "category" in params else None
        limit = params.get("limit", 100)
        offset = params.get("offset", 0)
        return self.session.list_bookmarks(
            query=_text_or_empty(params.get("query")),
            category=category,
            sort=str(params.get("sort") or "updated_desc"),
            limit=100 if limit is None else limit,
            offset=0 if offset is None else offset,
        )

    def _h_bookmark_save(self, params: dict, role: str, session_id: str) -> dict:
        """Create or update one encrypted bookmark."""
        url = self._text(self._require(params, "url"), param="url")
        title = self._text(self._require(params, "title"), param="title")
        bookmark_id = params.get("id") or params.get("bookmark_id")
        return self.session.save_bookmark(
            url=url,
            title=title,
            description=params.get("description", ""),
            category=params.get("category", ""),
            bookmark_id=bookmark_id,
            actor=role,
        )

    def _h_bookmark_delete(self, params: dict, role: str, session_id: str) -> dict:
        """Delete one encrypted bookmark by id."""
        raw = params.get("id")
        if raw is None or raw == "":
            raw = params.get("bookmark_id")
        if not isinstance(raw, str) or not raw.strip():
            raise BadRequest("missing_param", details={"param": "id"})
        return self.session.delete_bookmark(raw, actor=role)

    def _h_history_list(self, params: dict, role: str, session_id: str) -> dict:
        """List browser history with text/time filters and pagination."""
        limit = params.get("limit", 100)
        offset = params.get("offset", 0)
        return self.session.list_history(
            query=_text_or_empty(params.get("query")),
            from_ms=params.get("from"),
            to_ms=params.get("to"),
            limit=100 if limit is None else limit,
            offset=0 if offset is None else offset,
        )

    def _h_history_delete(self, params: dict, role: str, session_id: str) -> dict:
        """Delete one browser-history URL."""
        url = self._text(self._require(params, "url"), param="url")
        return self.session.delete_history(url, actor=role)

    def _h_history_clear(self, params: dict, role: str, session_id: str) -> dict:
        """Clear all (or older-than-``before``) browser history."""
        return self.session.clear_history(
            before_ms=params.get("before"), actor=role
        )

    def _h_browser_sync_history(self, params: dict, role: str, session_id: str) -> dict:
        """Merge one batch of browser-history entries from the Hermes bridge."""
        return self._require_browser().sync_history(params.get("entries"))

    def _h_browser_sync_bookmarks(self, params: dict, role: str, session_id: str) -> dict:
        """Merge one batch of Hermes bookmarks (and removals) from the bridge."""
        return self._require_browser().sync_bookmarks(
            params.get("bookmarks"), params.get("remove")
        )

    def _h_browser_sync_chats(self, params: dict, role: str, session_id: str) -> dict:
        """Merge one batch of Hermes chat logs from the bridge."""
        return self._require_browser().sync_chats(params.get("chats"))

    def _h_browser_sync_history_pull(self, params: dict, role: str, session_id: str) -> dict:
        """Return a paginated slice of browser history for two-way sync."""
        return self._require_browser().sync_history_pull(
            params.get("limit", 500), params.get("offset", 0)
        )

    def _h_browser_sync_bookmarks_pull(self, params: dict, role: str, session_id: str) -> dict:
        """Return a paginated slice of bookmarks for two-way sync."""
        return self._require_browser().sync_bookmarks_pull(
            params.get("limit", 500), params.get("offset", 0)
        )

    def _h_browser_sync_chats_pull(self, params: dict, role: str, session_id: str) -> dict:
        """Return paginated lightweight summaries of Hermes chats for two-way sync."""
        return self._require_browser().sync_chats_pull(
            params.get("limit", 200), params.get("offset", 0)
        )

    def _h_browser_sync_chats_fetch(self, params: dict, role: str, session_id: str) -> dict:
        """Fetch full Hermes chats by id for two-way sync."""
        return self._require_browser().sync_chats_fetch(
            params.get("ids"), params.get("include_thinking", False)
        )

    def _h_browser_sync_now(self, params: dict, role: str, session_id: str) -> dict:
        """Ask the bridge to start a background journal sync, if none is running."""
        return self._require_browser().sync_now()

    # ------------------------------------------------------------------- routing
    _ROUTES: dict[str, tuple[Any, frozenset[str]]] = {
        "vault.status": (_h_status, _BOTH),
        "vault.locked": (_h_locked, _BOTH),
        "vault.unlock": (_h_unlock, _UI_ONLY),
        "vault.lock": (_h_lock, _UI_ONLY),
        "vault.ping": (_h_ping, _BOTH),
        "vault.list_folder": (_h_list_folder, _BOTH),
        "vault.read_file": (_h_read_file, _BOTH),
        "vault.read_lines": (_h_read_lines, _BOTH),
        "vault.write_file": (_h_write_file, _BOTH),
        "vault.write_lines": (_h_write_lines, _BOTH),
        "vault.mkdir": (_h_mkdir, _BOTH),
        "vault.file_ops": (_h_file_ops, _BOTH),
        "vault.set_sensitivity": (_h_set_sensitivity, _BOTH),
        "vault.set_tags": (_h_set_tags, _BOTH),
        "vault.set_emoji": (_h_set_emoji, _BOTH),
        "vault.set_icon": (_h_set_icon, _BOTH),
        "vault.emoji_palette": (_h_emoji_palette, _BOTH),
        "vault.learning_list": (_h_learning_list, _BOTH),
        "vault.learning_start": (_h_learning_start, _BOTH),
        "vault.learning_seen": (_h_learning_seen, _BOTH),
        "vault.learning_reset": (_h_learning_reset, _BOTH),
        "vault.learning_stop": (_h_learning_stop, _BOTH),
        "vault.learning_excerpts": (_h_learning_excerpts, _BOTH),
        "vault.learning_excerpt_add": (_h_learning_excerpt_add, _BOTH),
        "vault.learning_excerpt_seen": (_h_learning_excerpt_seen, _BOTH),
        "vault.learning_excerpt_reset": (_h_learning_excerpt_reset, _BOTH),
        "vault.learning_excerpt_stop": (_h_learning_excerpt_stop, _BOTH),
        "vault.folder_note": (_h_folder_note, _BOTH),
        "vault.set_folder_note": (_h_set_folder_note, _BOTH),
        "vault.file_note": (_h_file_note, _BOTH),
        "vault.set_file_note": (_h_set_file_note, _BOTH),
        "vault.digest": (_h_digest, _BOTH),
        "vault.versions": (_h_versions, _UI_ONLY),
        "vault.version_text": (_h_version_text, _UI_ONLY),
        "vault.diff": (_h_diff, _UI_ONLY),
        "vault.references": (_h_references, _UI_ONLY),
        "vault.orphan_attachments": (_h_orphan_attachments, _UI_ONLY),
        "vault.purge_orphans": (_h_purge_orphans, _UI_ONLY),
        "vault.search_filenames": (_h_search_filenames, _BOTH),
        "vault.search_text": (_h_search_text, _BOTH),
        "vault.search_semantic": (_h_search_semantic, _BOTH),
        "vault.request_open_secret": (_h_request_open_secret, _BOTH),
        "vault.resolve_open_secret": (_h_resolve_open_secret, _UI_ONLY),
        "vault.secret_status": (_h_secret_status, _UI_MCP),
        "vault.pending_requests": (_h_pending_requests, _UI_ONLY),
        "vault.read_secret": (_h_read_secret, _UI_ONLY),
        "vault.access_log": (_h_access_log, _BOTH),
        "vault.get_settings": (_h_get_settings, _BOTH),
        "vault.set_settings": (_h_set_settings, _UI_ONLY),
        "vault.semantic_index": (_h_semantic_index, _UI_ONLY),
        "vault.semantic_status": (_h_semantic_status, _BOTH),
        "vault.semantic_reindex": (_h_semantic_reindex, _BOTH),
        "vault.semantic_cache_clear": (_h_semantic_cache_clear, _UI_ONLY),
        "vault.sync_status": (_h_sync_status, _BOTH),
        "vault.auto_sync_config": (_h_auto_sync_config, _UI_ONLY),
        "vault.remote_status": (_h_remote_status, _UI_ONLY),
        "vault.s3_config_get": (_h_s3_config_get, _UI_ONLY),
        "vault.s3_config_set": (_h_s3_config_set, _UI_ONLY),
        "vault.sync_test": (_h_sync_test, _UI_ONLY),
        "vault.sync_now": (_h_sync_now, _UI_ONLY),
        "vault.sync_journal": (_h_sync_journal, _UI_MCP),
        "vault.sync_journal_start": (_h_sync_journal_start, _UI_ONLY),
        "vault.publish_snapshot": (_h_publish_snapshot, _UI_ONLY),
        "vault.migrate_journal": (_h_migrate_journal, _UI_ONLY),
        "vault.conflicts": (_h_conflicts, _BOTH),
        "vault.resolve_conflict": (_h_resolve_conflict, _UI_ONLY),
        "vault.sync_acquire": (_h_sync_acquire, _UI_ONLY),
        "vault.sync_release": (_h_sync_release, _UI_ONLY),
        "vault.stats": (_h_stats, _BOTH),
        "vault.verify_blobs": (_h_verify_blobs, _UI_ONLY),
        "vault.chat_save": (_h_chat_save, _BOTH),
        "vault.chat_append": (_h_chat_append, _BOTH),
        "vault.chat_list": (_h_chat_list, _BOTH),
        "vault.chat_get": (_h_chat_get, _BOTH),
        "vault.chat_search": (_h_chat_search, _BOTH),
        "vault.chat_delete": (_h_chat_delete, _BOTH),
        "vault.chat_delete_many": (_h_chat_delete_many, _BOTH),
        "vault.bookmark_list": (_h_bookmark_list, _BOTH),
        "vault.bookmark_save": (_h_bookmark_save, _BOTH),
        "vault.bookmark_delete": (_h_bookmark_delete, _BOTH),
        "vault.history_list": (_h_history_list, _BOTH),
        "vault.history_delete": (_h_history_delete, _BOTH),
        "vault.history_clear": (_h_history_clear, _BOTH),
        "vault.recent": (_h_recent, _BOTH),
        "vault.tree": (_h_tree, _UI_ONLY),
        "vault.all_tags": (_h_all_tags, _BOTH),
        "vault.files_by_tag": (_h_files_by_tag, _BOTH),
        "vault.set_relations": (_h_set_relations, _BOTH),
        "vault.relations": (_h_relations, _BOTH),
        "vault.graph": (_h_graph, _BOTH),
        "vault.search_entities": (_h_search_entities, _BOTH),
        # Browser autofill: reachable only with the browser token (role ``browser``), never by
        # the web UI or an agent — see ``api/browser.py`` for what each one may return. The two
        # ``browser_save*`` entries are the bridge's whole write surface: a verdict without a
        # write, and a write confined to one credential under the credential root.
        "vault.browser_status": (_h_browser_status, _BROWSER_ONLY),
        "vault.browser_match": (_h_browser_match, _BROWSER_ONLY),
        "vault.browser_reveal": (_h_browser_reveal, _BROWSER_ONLY),
        "vault.browser_cards": (_h_browser_cards, _BROWSER_ONLY),
        "vault.browser_reveal_card": (_h_browser_reveal_card, _BROWSER_ONLY),
        "vault.browser_save_check": (_h_browser_save_check, _BROWSER_ONLY),
        "vault.browser_save": (_h_browser_save, _BROWSER_ONLY),
        "vault.browser_folders": (_h_browser_folders, _BROWSER_ONLY),
        "vault.browser_note_save": (_h_browser_note_save, _BROWSER_ONLY),
        "vault.browser_sync_history": (_h_browser_sync_history, _BROWSER_ONLY),
        "vault.browser_sync_bookmarks": (_h_browser_sync_bookmarks, _BROWSER_ONLY),
        "vault.browser_sync_chats": (_h_browser_sync_chats, _BROWSER_ONLY),
        "vault.browser_sync_history_pull": (_h_browser_sync_history_pull, _BROWSER_ONLY),
        "vault.browser_sync_bookmarks_pull": (_h_browser_sync_bookmarks_pull, _BROWSER_ONLY),
        "vault.browser_sync_chats_pull": (_h_browser_sync_chats_pull, _BROWSER_ONLY),
        "vault.browser_sync_chats_fetch": (_h_browser_sync_chats_fetch, _BROWSER_ONLY),
        "vault.browser_sync_now": (_h_browser_sync_now, _BROWSER_ONLY),
    }


__all__ = [
    "Service",
    "ROLE_UI",
    "ROLE_MCP",
    "ROLE_BROWSER",
    "ROLES",
    "ActivityFeed",
    "ACTIVITY_LIMIT",
]
