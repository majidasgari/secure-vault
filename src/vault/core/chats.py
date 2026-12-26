"""Pure data validation, timestamp parsing, and search helpers for encrypted chat logs.

Free of Qt and SQLite dependencies (like ``core/learning.py``) so validation, timestamp
handling, Persian normalization, and match excerpting can be shared and tested independently.
"""

from __future__ import annotations

import json
import re
import secrets
from datetime import datetime, timezone
from typing import Any

from ..errors import BadRequest
from ..util import normalize_fa, now_ms

ALLOWED_ROLES: tuple[str, ...] = ("user", "assistant", "system")

_ROLE_ALIASES: dict[str, str] = {
    "human": "user",
    "me": "user",
    "ai": "assistant",
    "model": "assistant",
    "bot": "assistant",
    "agent": "assistant",
}

_CHAT_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$")
_INT_STR_RE = re.compile(r"^-?\d+$")
_DATA_URI_RE = re.compile(r"data:[a-zA-Z0-9.+/-]+;base64,[A-Za-z0-9+/=\s]{64,}")

MAX_TITLE_CHARS = 300
MAX_SOURCE_CHARS = 80
MAX_PROJECT_CHARS = 120
MAX_MODEL_CHARS = 120
MAX_PREVIEW_CHARS = 220
MAX_SNIPPET_CHARS = 240
MAX_INDEX_CHARS = 200_000

SORT_MODES: tuple[str, ...] = (
    "time_desc",
    "time_asc",
    "messages_desc",
    "title_asc",
    "relevance",
)


def _indexable_text(text: str) -> str:
    cleaned = _DATA_URI_RE.sub(" ", text or "")
    if len(cleaned) > MAX_INDEX_CHARS:
        cleaned = cleaned[:MAX_INDEX_CHARS]
    return cleaned


def _epoch_to_ms(value: int | float) -> int:
    val = int(value)
    if 0 < abs(val) < 10_000_000_000:
        return val * 1000
    return val


def parse_timestamp(value: Any, *, default: int | None = None) -> int:
    """Parse an ISO-8601 string or epoch seconds/milliseconds into epoch milliseconds.

    Raises:
        BadRequest: when ``value`` is not a valid timestamp representation.
    """
    if value is None or value == "":
        return now_ms() if default is None else int(default)
    if isinstance(value, bool):
        raise BadRequest("invalid_timestamp", details={"value": str(value)})
    if isinstance(value, (int, float)):
        return _epoch_to_ms(value)
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return now_ms() if default is None else int(default)
        if _INT_STR_RE.match(raw):
            return _epoch_to_ms(int(raw))
        try:
            iso = raw[:-1] + "+00:00" if raw.endswith(("Z", "z")) else raw
            dt = datetime.fromisoformat(iso)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return int(dt.timestamp() * 1000)
        except ValueError as exc:
            raise BadRequest(
                "invalid_timestamp", details={"value": raw[:80]}
            ) from exc
    raise BadRequest("invalid_timestamp", details={"value": str(value)[:80]})


def validate_chat_id(chat_id: str | None) -> str:
    """Return a validated chat id or generate a fresh unique one when omitted."""
    if chat_id is None:
        return f"chat_{now_ms()}_{secrets.token_hex(4)}"
    if not isinstance(chat_id, str):
        raise BadRequest("invalid_chat_id")
    cleaned = chat_id.strip()
    if not cleaned:
        return f"chat_{now_ms()}_{secrets.token_hex(4)}"
    if not _CHAT_ID_RE.match(cleaned):
        raise BadRequest("invalid_chat_id", details={"id": cleaned[:80]})
    return cleaned


def normalize_title(title: Any) -> str:
    """Collapse whitespace and enforce a non-empty bounded title."""
    if not isinstance(title, str):
        raise BadRequest("empty_title")
    cleaned = " ".join(title.replace("\x00", "").split())
    if not cleaned:
        raise BadRequest("empty_title")
    return cleaned[:MAX_TITLE_CHARS]


def normalize_source(source: Any) -> str:
    """Normalize an optional source/agent label."""
    if source is None:
        return ""
    return " ".join(str(source).replace("\x00", "").split())[:MAX_SOURCE_CHARS]


def normalize_project(project: Any) -> str:
    """Normalize an optional project label."""
    if project is None:
        return ""
    return " ".join(str(project).replace("\x00", "").split())[:MAX_PROJECT_CHARS]


def normalize_model(model: Any) -> str:
    """Normalize an optional model label."""
    if model is None:
        return ""
    return " ".join(str(model).replace("\x00", "").split())[:MAX_MODEL_CHARS]


def normalize_tags(tags: Any) -> list[str]:
    """Normalize tags from None, a list/tuple, or a comma-separated string."""
    if tags is None:
        return []
    if isinstance(tags, str):
        raw_items = tags.split(",")
    elif isinstance(tags, (list, tuple)):
        raw_items = [str(item) for item in tags]
    else:
        raise BadRequest("invalid_tags")
    result: list[str] = []
    seen: set[str] = set()
    for item in raw_items:
        cleaned = " ".join(item.replace("\x00", "").split())
        if not cleaned:
            continue
        key = normalize_fa(cleaned).casefold()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


def normalize_role(role: Any) -> str:
    """Normalize a message role name using common aliases."""
    if not isinstance(role, str):
        raise BadRequest("invalid_role", details={"role": str(role)[:40]})
    cleaned = role.strip().lower()
    mapped = _ROLE_ALIASES.get(cleaned, cleaned)
    if mapped not in ALLOWED_ROLES:
        raise BadRequest("invalid_role", details={"role": cleaned[:40]})
    return mapped


def normalize_messages(messages: Any) -> list[dict[str, Any]]:
    """Validate and normalize a list of chat messages.

    Each message dict has:
    - ``role``: ``"user"`` | ``"assistant"`` | ``"system"``
    - ``content``: text string (may be empty only when ``thinking`` is non-empty)
    - ``thinking``: omitted when empty/blank, otherwise cleaned text string
    - ``timestamp``: optional epoch ms (omitted when not provided)
    """
    if not isinstance(messages, list):
        raise BadRequest("invalid_messages")
    out: list[dict[str, Any]] = []
    for idx, item in enumerate(messages):
        if not isinstance(item, dict):
            raise BadRequest("invalid_message", details={"index": idx})
        role = normalize_role(item.get("role"))
        raw_content = item.get("content")
        if raw_content is None:
            content = ""
        elif isinstance(raw_content, str):
            content = raw_content.replace("\x00", "")
        else:
            raise BadRequest("invalid_message_content", details={"index": idx})

        raw_thinking = item.get("thinking")
        thinking = ""
        if raw_thinking is not None:
            if not isinstance(raw_thinking, str):
                raise BadRequest("invalid_thinking", details={"index": idx})
            cleaned_thinking = raw_thinking.replace("\x00", "")
            if cleaned_thinking.strip():
                thinking = cleaned_thinking

        if not content.strip() and not thinking:
            raise BadRequest("empty_message", details={"index": idx})

        entry: dict[str, Any] = {"role": role, "content": content}
        if thinking:
            entry["thinking"] = thinking
        raw_ts = item.get("timestamp")
        if raw_ts is not None and raw_ts != "":
            entry["timestamp"] = parse_timestamp(raw_ts)
        out.append(entry)
    return out


def build_preview(messages: list[dict[str, Any]]) -> str:
    """Return a short single-line preview from the first non-empty message content."""
    for msg in messages:
        content = str(msg.get("content") or "")
        collapsed = " ".join(content.split())
        if collapsed:
            return collapsed[:MAX_PREVIEW_CHARS]
    return ""


def chat_search_fields(
    title: str,
    messages: list[dict[str, Any]],
    source: str,
    tags: list[str],
    project: str = "",
) -> dict[str, str]:
    """Return FTS5-normalized field strings for a chat."""
    body_parts = [str(m.get("content") or "") for m in messages if m.get("content")]
    thinking_parts = [str(m.get("thinking") or "") for m in messages if m.get("thinking")]
    return {
        "title": normalize_fa(_indexable_text(title)),
        "body": normalize_fa(_indexable_text("\n".join(body_parts))),
        "thinking": normalize_fa(_indexable_text("\n".join(thinking_parts))),
        "source": normalize_fa(_indexable_text(source)),
        "project": normalize_fa(_indexable_text(project)),
        "tags": normalize_fa(_indexable_text(" ".join(tags))),
    }


def _excerpt(text: str, tokens: list[str]) -> str:
    """Return a short excerpt of ``text`` centered around the first matching token."""
    collapsed = " ".join(text.split())
    if not collapsed:
        return ""
    norm = normalize_fa(collapsed).casefold()
    pos = -1
    for tok in tokens:
        idx = norm.find(tok)
        if idx >= 0:
            pos = idx
            break
    if pos < 0:
        return collapsed[:MAX_SNIPPET_CHARS]
    start = max(0, pos - 60)
    return collapsed[start : start + MAX_SNIPPET_CHARS]


def _matches_all_tokens(haystack: str, needle: str, tokens: list[str]) -> bool:
    norm = normalize_fa(haystack).casefold()
    if needle and needle in norm:
        return True
    return bool(tokens) and all(tok in norm for tok in tokens)


def find_chat_match(
    title: str,
    messages: list[dict[str, Any]],
    source: str,
    tags: list[str],
    query: str,
    *,
    include_thinking: bool = True,
    project: str = "",
) -> dict[str, Any]:
    """Locate which part of a chat best matches ``query`` and return match metadata."""
    normalized_query = normalize_fa(query).casefold()
    tokens = [tok for tok in normalized_query.split(" ") if tok]

    if _matches_all_tokens(title, normalized_query, tokens):
        return {
            "match_field": "title",
            "message_index": None,
            "message_role": None,
            "snippet": title,
        }

    for i, msg in enumerate(messages):
        content = str(msg.get("content") or "")
        if content and _matches_all_tokens(content, normalized_query, tokens):
            return {
                "match_field": "message",
                "message_index": i,
                "message_role": str(msg.get("role") or ""),
                "snippet": _excerpt(content, tokens),
            }

    if include_thinking:
        for i, msg in enumerate(messages):
            thinking = str(msg.get("thinking") or "")
            if thinking and _matches_all_tokens(thinking, normalized_query, tokens):
                return {
                    "match_field": "thinking",
                    "message_index": i,
                    "message_role": str(msg.get("role") or ""),
                    "snippet": _excerpt(thinking, tokens),
                }

    if project and _matches_all_tokens(project, normalized_query, tokens):
        return {
            "match_field": "project",
            "message_index": None,
            "message_role": None,
            "snippet": build_preview(messages),
        }

    if source and _matches_all_tokens(source, normalized_query, tokens):
        return {
            "match_field": "source",
            "message_index": None,
            "message_role": None,
            "snippet": build_preview(messages),
        }

    if tags and _matches_all_tokens(" ".join(tags), normalized_query, tokens):
        return {
            "match_field": "tag",
            "message_index": None,
            "message_role": None,
            "snippet": build_preview(messages),
        }

    return {
        "match_field": "message",
        "message_index": None,
        "message_role": None,
        "snippet": build_preview(messages),
    }


def serialize_chat_blob(record: dict[str, Any]) -> bytes:
    """Serialize a chat record to canonical UTF-8 JSON bytes for encrypted blob storage."""
    payload = {
        "id": str(record["id"]),
        "title": str(record["title"]),
        "chat_time": int(record["chat_time"]),
        "source": str(record.get("source") or ""),
        "project": str(record.get("project") or ""),
        "model": str(record.get("model") or ""),
        "tags": list(record.get("tags") or []),
        "messages": list(record.get("messages") or []),
        "created_at": int(record.get("created_at") or now_ms()),
        "updated_at": int(record.get("updated_at") or now_ms()),
    }
    return json.dumps(payload, ensure_ascii=False, sort_keys=True).encode("utf-8")


def parse_chat_blob(data: bytes) -> dict[str, Any]:
    """Parse and validate a chat record from encrypted blob JSON bytes."""
    raw = json.loads(data.decode("utf-8"))
    if not isinstance(raw, dict):
        raise BadRequest("invalid_chat_blob")
    cid = validate_chat_id(raw.get("id"))
    title = normalize_title(raw.get("title"))
    chat_time = parse_timestamp(raw.get("chat_time"))
    source = normalize_source(raw.get("source"))
    project = normalize_project(raw.get("project"))
    model = normalize_model(raw.get("model"))
    tags = normalize_tags(raw.get("tags"))
    messages = normalize_messages(raw.get("messages") or [])
    created_at = parse_timestamp(raw.get("created_at"), default=chat_time)
    updated_at = parse_timestamp(raw.get("updated_at"), default=created_at)
    return {
        "id": cid,
        "title": title,
        "chat_time": chat_time,
        "source": source,
        "project": project,
        "model": model,
        "tags": tags,
        "messages": messages,
        "message_count": len(messages),
        "has_thinking": any(bool(m.get("thinking")) for m in messages),
        "preview": build_preview(messages),
        "created_at": created_at,
        "updated_at": updated_at,
    }


__all__ = [
    "ALLOWED_ROLES",
    "MAX_MODEL_CHARS",
    "MAX_PREVIEW_CHARS",
    "MAX_PROJECT_CHARS",
    "MAX_SNIPPET_CHARS",
    "MAX_SOURCE_CHARS",
    "MAX_TITLE_CHARS",
    "SORT_MODES",
    "build_preview",
    "chat_search_fields",
    "find_chat_match",
    "normalize_messages",
    "normalize_model",
    "normalize_project",
    "normalize_role",
    "normalize_source",
    "normalize_tags",
    "normalize_title",
    "parse_chat_blob",
    "parse_timestamp",
    "serialize_chat_blob",
    "validate_chat_id",
]
