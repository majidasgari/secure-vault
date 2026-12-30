"""Shared validation and search helpers for browser bookmarks and history.

Everything here is free of Qt and SQLite (like ``core/chats.py`` and ``core/learning.py``)
so the store, the session and the browser bridge validate the same data the same way.
"""

from __future__ import annotations

import hashlib
import re
import unicodedata
from typing import Any

from ..errors import BadRequest
from ..util import normalize_fa

BOOKMARK_SORTS: tuple[str, ...] = ("updated_desc", "title_asc", "created_desc")

MAX_SYNC_HISTORY_ENTRIES = 500
MAX_SYNC_BOOKMARKS = 500
MAX_SYNC_REMOVE = 500
MAX_SYNC_CHATS = 50
MAX_SYNC_CHAT_CHARS = 4_000_000

_URL_RE = re.compile(r"^[A-Za-z][A-Za-z0-9+.\-]*:\S+$")


def _strip_controls(text: str) -> str:
    """Return ``text`` without C0 control characters (``ord < 32``)."""
    return "".join(ch for ch in text if ord(ch) >= 32)


def _collapse(text: str) -> str:
    """Drop control characters first, then collapse whitespace runs."""
    return " ".join(_strip_controls(text).split()).strip()


def _normalize_url(value: Any, *, limit: int, code: str) -> str:
    """Validate and return a URL: scheme required, no whitespace/control characters."""
    if not isinstance(value, str):
        raise BadRequest(code)
    text = _strip_controls(value).strip()
    if not (1 <= len(text) <= limit) or not _URL_RE.match(text):
        raise BadRequest(code)
    return text


def normalize_bookmark_url(value: Any) -> str:
    """Validate a bookmark URL, raising ``bookmark_url_invalid`` when unusable."""
    return _normalize_url(value, limit=2048, code="bookmark_url_invalid")


def normalize_bookmark_title(value: Any) -> str:
    """Normalize a bookmark title (NFC, collapsed spaces) and require 1..300 chars."""
    if not isinstance(value, str):
        raise BadRequest("bookmark_title_invalid")
    text = unicodedata.normalize("NFC", value)
    text = _collapse(text)
    if not (1 <= len(text) <= 300):
        raise BadRequest("bookmark_title_invalid")
    return text


def normalize_bookmark_description(value: Any) -> str:
    """Normalize an optional bookmark description (truncated, never rejected)."""
    if value is None:
        return ""
    if not isinstance(value, str):
        raise BadRequest("invalid_field", details={"field": "description"})
    text = _strip_controls(value).strip()
    return text[:4000]


def normalize_bookmark_category(value: Any) -> str:
    """Normalize an optional bookmark category; an empty string means uncategorized."""
    if value is None:
        return ""
    if not isinstance(value, str):
        raise BadRequest("invalid_field", details={"field": "category"})
    text = _collapse(value)
    return text[:60]


def normalize_history_url(value: Any) -> str:
    """Validate a history URL (same rules as bookmarks, longer limit)."""
    return _normalize_url(value, limit=4096, code="history_url_invalid")


def normalize_history_title(value: Any, *, limit: int = 500) -> str:
    """Coerce any value to a clean, bounded history page title."""
    if value is None:
        text = ""
    elif isinstance(value, str):
        text = value
    else:
        text = str(value)
    text = _collapse(text)
    return text[: max(0, int(limit))]


def normalize_visit_count(value: Any) -> int:
    """Return a positive visit count, defaulting invalid values to 1 (capped)."""
    if isinstance(value, bool) or not isinstance(value, int) or value < 1:
        return 1
    return min(value, 1_000_000)


def fold(text: Any) -> str:
    """Return the Persian-normalized, case-folded form used for comparisons."""
    if text is None:
        return ""
    return normalize_fa(text if isinstance(text, str) else str(text)).casefold()


def matches_query(query: Any, *fields: Any) -> bool:
    """True when every whitespace token of ``query`` occurs in the folded fields."""
    if query is None:
        return True
    folded_query = fold(query)
    tokens = [token for token in folded_query.split() if token]
    if not tokens:
        return True
    haystack = " ".join(fold(field) for field in fields)
    return all(token in haystack for token in tokens)


def hermes_bookmark_id(url: str) -> str:
    """Return the deterministic bookmark id for a URL synced from Hermes."""
    digest = hashlib.sha1(str(url).encode("utf-8")).hexdigest()[:16]
    return "bm_hermes_" + digest


__all__ = [
    "BOOKMARK_SORTS",
    "MAX_SYNC_BOOKMARKS",
    "MAX_SYNC_CHATS",
    "MAX_SYNC_CHAT_CHARS",
    "MAX_SYNC_HISTORY_ENTRIES",
    "MAX_SYNC_REMOVE",
    "fold",
    "hermes_bookmark_id",
    "matches_query",
    "normalize_bookmark_category",
    "normalize_bookmark_description",
    "normalize_bookmark_title",
    "normalize_bookmark_url",
    "normalize_history_title",
    "normalize_history_url",
    "normalize_visit_count",
]
