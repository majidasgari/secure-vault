"""MCP over stdio with no external dependencies (SPEC/02 §4).

Implements JSON-RPC 2.0 for the ``stdio`` transport used by Claude/Hermes: it accepts
newline-delimited JSON and LSP-style ``Content-Length`` framing, and always emits
newline-delimited JSON on stdout. Diagnostics go to stderr only.
"""

from __future__ import annotations

import json
import sys
import urllib.parse
from typing import Any, BinaryIO, Callable

from .. import __version__
from ..errors import PermissionDenied, VaultError, VaultLocked, VaultNotRunning
from .client import VaultClient

SUPPORTED_PROTOCOL_VERSIONS = ("2024-11-05", "2025-03-26", "2025-06-18")
DEFAULT_PROTOCOL_VERSION = "2025-06-18"

INSTRUCTIONS = (
    "Personal encrypted vault. The content of secret/secretfile files is never returned "
    "to agents by read_file/read_lines/search. To read a secretfile, call "
    "request_open_secret with for_agent=true; the user approves on their desktop and the "
    "decrypted text is then written to one short-lived temp file (mode 0600, deleted after "
    "five minutes, on lock, or when a newer approval replaces it) — poll "
    "secret_request_status for its temp_path and read that path with your own file tools; "
    "never expect the text through this API. Without for_agent the approval only opens "
    "the file on the user's desktop and nothing is delivered to you. "
    "Credential (secretfile) structure: line 1 is '# <title>'; line 2 is "
    "'سایت: <site> | دسته: <category>'; then one 'label: value' line per field in this "
    "order when present: نام کاربری (username), گذرواژه (password), آدرس (url), "
    "کد یکبارمصرف (otp). Bank-card entries instead carry: بانک, شماره کارت, تاریخ انقضا, "
    "CVV2, رمز دوم, شماره حساب, شبا, صاحب حساب. English labels (username/password/url/otp, "
    "site/category, bank/card number/expiry/cvv2/pin2/account/sheba/holder) mean the same. "
    "A '##' line starts the free-form notes section. Empty fields are omitted, never blank. "
    "Knowledge graph: people, companies, projects and other entities are ordinary notes under "
    "'/گراف دانش/' (one subfolder per kind — e.g. افراد، شرکت ها، موضوعات). An entity note is a "
    "'# title' line, one abstract paragraph, then the body. Its infobox is structured data, never "
    "a markdown table: set_relations(path, [{label: 'نقش', target: '/path/to/company.md'}, "
    "{label: 'متولد', value: '۱۳۶۰'}]) writes the rows (label = the relation type; value = plain "
    "text; target = another note), relations(path) reads them back and graph() returns every edge. "
    "search_entities(query) finds an entity by its name or any field — call it before creating an "
    "entity and whenever a person or company comes up, so the same one is never duplicated. "
    "Chat logs: use save_chat (with chat_time set to when the conversation happened, source set "
    "to the agent/platform name, and optional per-message thinking) and append_chat_messages to "
    "archive text conversations so they can be shared across agents. Use list_chats, get_chat, "
    "and search_chats to recall prior conversations."
)

HEADLESS_INSTRUCTIONS = (
    "Personal encrypted vault (headless/remote mode). The content of secret/secretfile "
    "files is never returned to agents by read_file/read_lines/search, and desktop-only "
    "approval tools are disabled in headless mode. "
    "Knowledge graph: people, companies, projects and other entities are ordinary notes under "
    "'/گراف دانش/' (one subfolder per kind — e.g. افراد، شرکت ها، موضوعات). An entity note is a "
    "'# title' line, one abstract paragraph, then the body. Its infobox is structured data, never "
    "a markdown table: set_relations(path, [{label: 'نقش', target: '/path/to/company.md'}, "
    "{label: 'متولد', value: '۱۳۶۰'}]) writes the rows (label = the relation type; value = plain "
    "text; target = another note), relations(path) reads them back and graph() returns every edge. "
    "search_entities(query) finds an entity by its name or any field — call it before creating an "
    "entity and whenever a person or company comes up, so the same one is never duplicated. "
    "Chat logs: use save_chat (with chat_time set to when the conversation happened, source set "
    "to the agent/platform name, and optional per-message thinking) and append_chat_messages to "
    "archive text conversations so they can be shared across agents. Use list_chats, get_chat, "
    "and search_chats to recall prior conversations."
)

#: Tools that require a local desktop GUI or local tmpfs file handoff.
DESKTOP_ONLY_TOOLS: frozenset[str] = frozenset(
    {"request_open_secret", "secret_request_status", "show_learning_card"}
)

#: Mutating tools disabled when a caller holds a read-only token.
READ_ONLY_EXCLUDED_TOOLS: frozenset[str] = frozenset(
    {
        "write_file",
        "write_lines",
        "mkdir",
        "file_ops",
        "set_sensitivity",
        "write_folder_note",
        "write_file_note",
        "set_relations",
        "learning_start",
        "learning_seen",
        "learning_stop",
        "semantic_reindex",
        "sync_journal",
        "save_chat",
        "append_chat_messages",
        "delete_chat",
        "delete_chats",
    }
)

# JSON-RPC error codes.
PARSE_ERROR = -32700
INVALID_REQUEST = -32600
METHOD_NOT_FOUND = -32601
INVALID_PARAMS = -32602
SERVER_ERROR = -32000


class _RPCError(Exception):
    """A JSON-RPC level error (never a tool-level failure)."""

    def __init__(self, code: int, message: str, data: dict | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.data = data


# --------------------------------------------------------------------------- tools
def _forward(method: str) -> Callable[[VaultClient, dict], dict]:
    """Build a tool caller that forwards its arguments to ``method`` unchanged."""

    def call(client: VaultClient, arguments: dict) -> dict:
        return client.call(method, arguments)

    return call


def _vault_status(client: VaultClient, arguments: dict) -> dict:
    """Return the status payload with the daemon liveness marker."""
    payload = dict(client.call("vault.status", {}))
    payload["daemon"] = {"running": True}
    return payload


def _show_learning_card(client: VaultClient, arguments: dict) -> dict:
    """Open the learning-card window on the desktop (lazy import: no Qt in this process)."""
    from ..learning_card import ensure_window

    return ensure_window(client)


def _tool(
    name: str,
    description: str,
    properties: dict[str, Any],
    required: list[str],
    call: Callable[[VaultClient, dict], dict],
) -> dict[str, Any]:
    """Build an internal tool specification (``call`` is stripped from the wire form)."""
    return {
        "name": name,
        "description": description,
        "inputSchema": {
            "type": "object",
            "properties": properties,
            "required": required,
            "additionalProperties": False,
        },
        "call": call,
    }


_TOOL_SPECS: list[dict[str, Any]] = [
    _tool(
        "vault_status",
        "Return vault status and daemon liveness. Works while locked (metadata only).",
        {},
        [],
        _vault_status,
    ),
    _tool(
        "list_folder",
        "List the direct children of a vault folder. Names and sensitivity levels are "
        "visible for every level; content is not returned.",
        {"path": {"type": "string", "default": "/"}},
        [],
        _forward("vault.list_folder"),
    ),
    _tool(
        "read_file",
        "Read the content of a normal file. secret/secretfile content is denied to agents. "
        "Set binary=true for a file that has no text form (a picture, a PDF): the payload is "
        "then content_base64 with encoding=\"base64\".",
        {
            "path": {"type": "string"},
            "encoding": {"type": "string", "default": "utf-8"},
            "binary": {"type": "boolean", "default": False},
        },
        ["path"],
        _forward("vault.read_file"),
    ),
    _tool(
        "read_lines",
        "Read a range of lines from a normal file. secret/secretfile content is denied.",
        {
            "path": {"type": "string"},
            "start": {"type": "integer", "default": 1},
            "count": {"type": "integer", "default": 200},
        },
        ["path"],
        _forward("vault.read_lines"),
    ),
    _tool(
        "write_file",
        "Write a file. Agents may only create normal files; raising the level of an "
        "existing file is allowed, lowering is not.",
        {
            "path": {"type": "string"},
            "content": {"type": "string"},
            "encoding": {"type": "string", "default": "utf-8"},
            "sensitivity": {
                "type": "string",
                "enum": ["normal", "secret", "secretfile"],
                "default": "normal",
            },
        },
        ["path", "content"],
        _forward("vault.write_file"),
    ),
    _tool(
        "write_lines",
        "Append, prepend or insert lines into a file. Agents may only create normal files.",
        {
            "path": {"type": "string"},
            "text": {"type": "string"},
            "mode": {
                "type": "string",
                "enum": ["append", "prepend", "insert"],
                "default": "append",
            },
            "at_line": {"type": "integer"},
        },
        ["path", "text"],
        _forward("vault.write_lines"),
    ),
    _tool(
        "mkdir",
        "Create a folder (and any missing parents).",
        {"path": {"type": "string"}},
        ["path"],
        _forward("vault.mkdir"),
    ),
    _tool(
        "file_ops",
        "Move, copy, delete or create a folder. Deleting a non-empty folder needs "
        "recursive=true.",
        {
            "op": {"type": "string", "enum": ["move", "copy", "delete", "mkdir"]},
            "src": {"type": "string"},
            "dst": {"type": "string"},
            "recursive": {"type": "boolean", "default": False},
        },
        ["op", "src"],
        _forward("vault.file_ops"),
    ),
    _tool(
        "set_sensitivity",
        "Raise the sensitivity of a file. Agents may raise but never lower a level; "
        "lowering returns SENSITIVITY_DOWNGRADE_FORBIDDEN.",
        {
            "path": {"type": "string"},
            "level": {"type": "string", "enum": ["normal", "secret", "secretfile"]},
        },
        ["path", "level"],
        _forward("vault.set_sensitivity"),
    ),
    _tool(
        "search_filenames",
        "Search file and folder names (all levels, including secret). Works while locked.",
        {
            "query": {"type": "string"},
            "limit": {"type": "integer", "default": 50},
            "path_prefix": {
                "type": "string",
                "description": "Restrict to this folder subtree (e.g. /notes).",
            },
        },
        ["query"],
        _forward("vault.search_filenames"),
    ),
    _tool(
        "search_text",
        "Search literal content of normal files only. secret/secretfile content is never "
        "searchable. Each hit returns the matching line and character offset.",
        {
            "query": {"type": "string"},
            "limit": {"type": "integer", "default": 50},
            "path_prefix": {
                "type": "string",
                "description": "Restrict to this folder subtree (e.g. /notes).",
            },
        },
        ["query"],
        _forward("vault.search_text"),
    ),
    _tool(
        "search_semantic",
        "Semantic search over normal files only (requires an embedding provider).",
        {
            "query": {"type": "string"},
            "limit": {"type": "integer", "default": 50},
            "path_prefix": {
                "type": "string",
                "description": "Restrict to this folder subtree (e.g. /notes).",
            },
        },
        ["query"],
        _forward("vault.search_semantic"),
    ),
    _tool(
        "read_folder_note",
        "Read the note attached to a folder.",
        {"path": {"type": "string"}},
        ["path"],
        _forward("vault.folder_note"),
    ),
    _tool(
        "write_folder_note",
        "Attach or replace the note on a folder.",
        {"path": {"type": "string"}, "text": {"type": "string"}},
        ["path", "text"],
        _forward("vault.set_folder_note"),
    ),
    _tool(
        "read_file_note",
        "Read the short note attached to a file.",
        {"path": {"type": "string"}},
        ["path"],
        _forward("vault.file_note"),
    ),
    _tool(
        "write_file_note",
        "Attach or replace the short note on a file.",
        {"path": {"type": "string"}, "text": {"type": "string"}},
        ["path", "text"],
        _forward("vault.set_file_note"),
    ),
    _tool(
        "set_emoji",
        "Set the emoji label of a folder or file (it shows beside its name in both UIs; it is "
        "metadata on the path, never content). Pass an empty string to clear it.",
        {"path": {"type": "string"}, "emoji": {"type": "string"}},
        ["path", "emoji"],
        _forward("vault.set_emoji"),
    ),
    _tool(
        "emoji_palette",
        "Return the built-in emoji palette, grouped. Use it instead of inventing labels.",
        {},
        [],
        _forward("vault.emoji_palette"),
    ),
    _tool(
        "learning_list",
        "List the notes in the learning cycle: the cards due now (including any the user missed) "
        "and the ones ahead. Metadata only (paths, levels, stage, due date).",
        {},
        [],
        _forward("vault.learning_list"),
    ),
    _tool(
        "learning_start",
        "Put a note into the learning cycle (it comes back as a card after 1, 2, 4, 8, 16 and 32 "
        "days). Idempotent: a note already in learning keeps its schedule.",
        {"path": {"type": "string"}},
        ["path"],
        _forward("vault.learning_start"),
    ),
    _tool(
        "learning_seen",
        "Record that the user reviewed a learning card: it moves to the next interval, and the "
        "sixth review finishes the cycle. Use it when the user says they read the due cards.",
        {"path": {"type": "string"}},
        ["path"],
        _forward("vault.learning_seen"),
    ),
    _tool(
        "learning_stop",
        "Take a note out of the learning cycle.",
        {"path": {"type": "string"}},
        ["path"],
        _forward("vault.learning_stop"),
    ),
    _tool(
        "show_learning_card",
        "Open the learning-card window on the desktop: it shows the cards due now one at a time, "
        "its «کافی» button records the review (vault.learning_seen) and moves to the next card, "
        "and it congratulates and closes itself when nothing is left. Use it when the user asks "
        "for his learning card or wants to review. Returns what is due (paths and stages) and "
        "whether the window opened.",
        {},
        [],
        _show_learning_card,
    ),
    _tool(
        "digest",
        "One compact overview of a folder or file: its note plus, for each child, name, "
        "size, sensitivity, tags, note and (normal files) the first line. Use instead of "
        "many list/read calls.",
        {
            "path": {"type": "string", "default": "/"},
            "depth": {"type": "integer", "default": 1},
        },
        [],
        _forward("vault.digest"),
    ),
    _tool(
        "all_tags",
        "List every tag with its usage count (metadata only).",
        {},
        [],
        _forward("vault.all_tags"),
    ),
    _tool(
        "files_by_tag",
        "List every file carrying a tag (metadata only).",
        {"tag": {"type": "string"}},
        ["tag"],
        _forward("vault.files_by_tag"),
    ),
    _tool(
        "set_relations",
        "Replace a note's fields: its infobox rows and its graph edges. Each row is a relation "
        "type (label) plus either a value (plain text — a date, a role) or the path of another "
        "note (an edge in the graph), or both. Write the target note first; an unknown path is "
        "an error. This replaces the whole set — read it with relations first if you only mean "
        "to add one row.",
        {
            "path": {"type": "string"},
            "relations": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "label": {"type": "string"},
                        "value": {"type": "string"},
                        "target": {"type": "string"},
                    },
                    "required": ["label"],
                    "additionalProperties": False,
                },
            },
        },
        ["path", "relations"],
        _forward("vault.set_relations"),
    ),
    _tool(
        "relations",
        "Return a note's fields in both directions: its infobox rows (type + value or note) and "
        "the notes that point here.",
        {"path": {"type": "string"}},
        ["path"],
        _forward("vault.relations"),
    ),
    _tool(
        "graph",
        "Return every note that takes part in at least one relation, plus the labelled edges "
        "between them: the whole knowledge graph in one call.",
        {},
        [],
        _forward("vault.graph"),
    ),
    _tool(
        "search_entities",
        "Find an entity (a person, company, project — any note with infobox fields) by name or by "
        "any field: its relation types, its values, or the notes it links to. Each hit carries its "
        "infobox rows; read the note itself with read_file for the full text. Use this before "
        "creating an entity, and whenever a name comes up in a task.",
        {
            "query": {"type": "string"},
            "limit": {"type": "integer", "default": 20},
        },
        ["query"],
        _forward("vault.search_entities"),
    ),
    _tool(
        "semantic_status",
        "Return the semantic index status: model, chunking, chunk/file counts.",
        {},
        [],
        _forward("vault.semantic_status"),
    ),
    _tool(
        "semantic_reindex",
        "Re-embed the vault, or just one folder/file subtree, into the semantic index.",
        {
            "path": {
                "type": "string",
                "description": "Limit the rebuild to this folder/file subtree.",
            },
            "force": {"type": "boolean", "default": True},
        },
        [],
        _forward("vault.semantic_reindex"),
    ),
    _tool(
        "request_open_secret",
        "Ask the user on their desktop about a secretfile (secretfile only; secret and "
        "normal are refused). Default: the approval only displays the file on the user's "
        "desktop and the content is never returned to the agent. Set for_agent=true to ask "
        "for the text itself: after the user approves, the decrypted text is written to one "
        "short-lived temp file (mode 0600, deleted after five minutes or when a newer "
        "approval replaces it) — poll secret_request_status for its temp_path and read that "
        "path with your own file tools. Returns {request_id, status: pending}.",
        {
            "path": {"type": "string"},
            "for_agent": {"type": "boolean", "default": False},
        },
        ["path"],
        _forward("vault.request_open_secret"),
    ),
    _tool(
        "secret_request_status",
        "Poll a request_open_secret request: pending / shown / denied / expired / unknown. "
        "Quiet (no access-log row) — safe to poll. For an approved for_agent request it also "
        "returns temp_path (the short-lived decrypted copy to read with your own file tools; "
        "null once expired or denied) and temp_expires_at (epoch ms).",
        {"request_id": {"type": "string"}},
        ["request_id"],
        _forward("vault.secret_status"),
    ),
    _tool(
        "sync_journal",
        "Run the multi-device sync now (the lock-free operation log): publish this device's "
        "pending changes and apply every other device's. Call it after writing to the vault "
        "so the phone and the other machines see the change. Returns how many operations "
        "were pushed/applied, the unresolved conflict count and the operations still pending "
        "(`more: true` means call again). Journal-mode vaults only; a legacy mirror answers "
        "SYNC_MODE_LEGACY. A long first sync (a whole vault) needs `max_ops` slices — the "
        "bridge gives up after 30 s.",
        {"max_ops": {"type": "integer"}},
        [],
        _forward("vault.sync_journal"),
    ),
    _tool(
        "get_access_log",
        "Read the append-only access log (newest first).",
        {
            "limit": {"type": "integer", "default": 100},
            "offset": {"type": "integer", "default": 0},
            "source": {"type": "string", "enum": ["ui", "mcp", "socket"]},
            "outcome": {"type": "string", "enum": ["allow", "deny", "error"]},
        },
        [],
        _forward("vault.access_log"),
    ),
    _tool(
        "save_chat",
        "Save or update an encrypted text chat log with its original historical timestamp "
        "(chat_time as ISO-8601 string or epoch seconds/ms). Each message has role, content, "
        "optional thinking trace, and optional per-message timestamp. Encrypted at rest and "
        "searchable across agents.",
        {
            "title": {"type": "string"},
            "chat_time": {
                "type": "string",
                "description": "When the chat occurred (ISO-8601 e.g. '2026-05-12T14:30:00+03:30' or epoch s/ms).",
            },
            "source": {
                "type": "string",
                "description": "Agent/platform name (e.g. 'claude', 'gemini', 'chatgpt', 'antigravity', 'hermes').",
            },
            "project": {
                "type": "string",
                "description": "Optional project/repo name this chat belongs to (e.g. 'secure-vault', 'najm-portal').",
            },
            "model": {"type": "string", "description": "Optional model identifier."},
            "tags": {
                "type": "array",
                "items": {"type": "string"},
                "description": "Optional tags for categorizing the chat.",
            },
            "id": {
                "type": "string",
                "description": "Optional stable chat id to update an existing log idempotently.",
            },
            "messages": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "role": {"type": "string", "enum": ["user", "assistant", "system"]},
                        "content": {"type": "string"},
                        "thinking": {
                            "type": "string",
                            "description": "Optional reasoning/thinking trace for this message.",
                        },
                        "timestamp": {
                            "type": "string",
                            "description": "Optional per-message timestamp (ISO-8601 or epoch s/ms).",
                        },
                    },
                    "required": ["role", "content"],
                    "additionalProperties": False,
                },
            },
        },
        ["title", "messages"],
        _forward("vault.chat_save"),
    ),
    _tool(
        "append_chat_messages",
        "Append one or more text messages to an existing encrypted chat log.",
        {
            "id": {"type": "string"},
            "title": {"type": "string"},
            "chat_time": {
                "type": "string",
                "description": "When the chat occurred: ISO-8601 (e.g. '2026-05-12T14:30:00+03:30') "
                               "or epoch seconds/ms as a string.",
            },
            "project": {"type": "string"},
            "tags": {"type": "array", "items": {"type": "string"}},
            "messages": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "role": {"type": "string", "enum": ["user", "assistant", "system"]},
                        "content": {"type": "string"},
                        "thinking": {"type": "string"},
                        "timestamp": {
                            "type": "string",
                            "description": "Optional per-message timestamp (ISO-8601 or epoch s/ms as a string).",
                        },
                    },
                    "required": ["role", "content"],
                    "additionalProperties": False,
                },
            },
        },
        ["id", "messages"],
        _forward("vault.chat_append"),
    ),
    _tool(
        "list_chats",
        "List saved encrypted chat log summaries with filters, sorting, facets, and pagination.",
        {
            "limit": {"type": "integer", "default": 50},
            "offset": {"type": "integer", "default": 0},
            "source": {"type": "string"},
            "project": {"type": "string", "description": "Filter by project name, or '__none__' for chats with no project."},
            "model": {"type": "string"},
            "tag": {"type": "string"},
            "has_thinking": {"type": "boolean"},
            "sort": {"type": "string", "enum": ["time_desc", "time_asc", "messages_desc", "title_asc"]},
            "from_time": {
                "type": "string",
                "description": "Lower bound: ISO-8601 or epoch seconds/ms as a string.",
            },
            "to_time": {
                "type": "string",
                "description": "Upper bound: ISO-8601 or epoch seconds/ms as a string.",
            },
        },
        [],
        _forward("vault.chat_list"),
    ),
    _tool(
        "get_chat",
        "Fetch a full saved chat log (messages and optional thinking traces) by id.",
        {
            "id": {"type": "string"},
            "include_thinking": {"type": "boolean", "default": True},
        },
        ["id"],
        _forward("vault.chat_get"),
    ),
    _tool(
        "search_chats",
        "Full-text search across saved encrypted chat logs (titles, projects, message text, "
        "and optionally thinking traces), with filters, sorting, facets, and pagination.",
        {
            "query": {"type": "string"},
            "limit": {"type": "integer", "default": 50},
            "offset": {"type": "integer", "default": 0},
            "source": {"type": "string"},
            "project": {"type": "string"},
            "model": {"type": "string"},
            "tag": {"type": "string"},
            "has_thinking": {"type": "boolean"},
            "include_thinking": {"type": "boolean", "default": True},
            "sort": {"type": "string", "enum": ["relevance", "time_desc", "time_asc", "messages_desc", "title_asc"]},
            "from_time": {
                "type": "string",
                "description": "Lower bound: ISO-8601 or epoch seconds/ms as a string.",
            },
            "to_time": {
                "type": "string",
                "description": "Upper bound: ISO-8601 or epoch seconds/ms as a string.",
            },
        },
        ["query"],
        _forward("vault.chat_search"),
    ),
    _tool(
        "delete_chat",
        "Delete an encrypted chat log by id.",
        {"id": {"type": "string"}},
        ["id"],
        _forward("vault.chat_delete"),
    ),
    _tool(
        "delete_chats",
        "Delete multiple encrypted chat logs by id list.",
        {
            "ids": {
                "type": "array",
                "items": {"type": "string"},
            }
        },
        ["ids"],
        _forward("vault.chat_delete_many"),
    ),
]

_TOOL_MAP: dict[str, dict[str, Any]] = {spec["name"]: spec for spec in _TOOL_SPECS}


def _wire_tools(*, headless: bool = False, read_only: bool = False) -> list[dict[str, Any]]:
    """Return the tool specifications without the internal ``call`` key."""
    tools: list[dict[str, Any]] = []
    for spec in _TOOL_SPECS:
        name = spec["name"]
        if headless and name in DESKTOP_ONLY_TOOLS:
            continue
        if read_only and name in READ_ONLY_EXCLUDED_TOOLS:
            continue
        tools.append({key: value for key, value in spec.items() if key != "call"})
    return tools


def _filter_secret_items(items: Any) -> list[dict[str, Any]]:
    """Drop entries whose sensitivity is not ``normal`` (used by ``hide_secrets``)."""
    if not isinstance(items, list):
        return []
    kept: list[dict[str, Any]] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        level = item.get("sensitivity")
        if level is not None and level != "normal":
            continue
        if item.get("secret") is True:
            continue
        kept.append(item)
    return kept


def _strip_secrets_from_digest(node: dict[str, Any]) -> dict[str, Any]:
    """Recursively strip non-``normal`` entries from a ``digest`` tree."""
    out = dict(node)
    if isinstance(out.get("entries"), list):
        cleaned: list[dict[str, Any]] = []
        for child in out["entries"]:
            if not isinstance(child, dict):
                continue
            level = child.get("sensitivity")
            if level is not None and level != "normal":
                continue
            cleaned.append(
                _strip_secrets_from_digest(child) if isinstance(child.get("entries"), list) else child
            )
        out["entries"] = cleaned
    return out


RESOURCES: list[dict[str, Any]] = [
    {"uri": "vault://status", "name": "Vault status", "mimeType": "application/json"},
    {"uri": "vault://root", "name": "Vault root", "mimeType": "application/json"},
    {"uri": "vault://recent", "name": "Recent files", "mimeType": "application/json"},
]

RESOURCE_TEMPLATES: list[dict[str, Any]] = [
    {
        "uriTemplate": "vault://folder/{path}",
        "name": "Folder listing",
        "mimeType": "application/json",
    },
    {
        "uriTemplate": "vault://note/{path}",
        "name": "Note content",
        "mimeType": "text/markdown",
    },
    {
        "uriTemplate": "vault://search?q={query}",
        "name": "Content search",
        "mimeType": "application/json",
    },
    {
        "uriTemplate": "vault://log?limit={n}",
        "name": "Access log",
        "mimeType": "application/json",
    },
]


def _tool_error(exc: VaultError) -> dict[str, Any]:
    """Build the MCP tool-level error payload (``isError: true``)."""
    return {
        "content": [{"type": "text", "text": f"{exc.code}: {exc.message}"}],
        "isError": True,
        "structuredContent": {
            "code": exc.code,
            "message": exc.message,
            "details": exc.details,
        },
    }


class MCPServer:
    """MCP stdio server that forwards every request to a :class:`VaultClient`."""

    def __init__(
        self,
        client: VaultClient,
        *,
        stdin: BinaryIO | None = None,
        stdout: BinaryIO | None = None,
        stderr: Any | None = None,
        debug: bool = False,
        headless: bool = False,
        read_only: bool = False,
        hide_secrets: bool = False,
    ) -> None:
        """Bind the server to ``client`` and the stdio streams."""
        self.client = client
        self._in = stdin if stdin is not None else sys.stdin.buffer
        self._out = stdout if stdout is not None else sys.stdout.buffer
        self._err = stderr if stderr is not None else sys.stderr
        self.debug = debug
        self.headless = bool(headless)
        self.read_only = bool(read_only)
        self.hide_secrets = bool(hide_secrets)

    # ------------------------------------------------------------------ transport
    def serve(self) -> int:
        """Read messages until EOF and return the process exit code."""
        while True:
            raw = self._read_message()
            if raw is None:
                return 0
            try:
                message = json.loads(raw.decode("utf-8"))
            except (ValueError, UnicodeDecodeError) as exc:
                self._diag(f"parse error: {exc!r}")
                self._write(
                    self._error_envelope(None, PARSE_ERROR, "Parse error")
                )
                continue
            response = self.handle_message(message)
            if response is not None:
                self._write(response)

    def _read_message(self) -> bytes | None:
        """Read one message, accepting newline JSON or LSP ``Content-Length`` framing."""
        while True:
            line = self._in.readline()
            if not line:
                return None
            stripped = line.strip()
            if not stripped:
                continue
            if stripped.lower().startswith(b"content-length:"):
                try:
                    length = int(stripped.split(b":", 1)[1].strip())
                except (ValueError, IndexError):
                    return stripped
                while True:
                    header = self._in.readline()
                    if not header or header.strip() == b"":
                        break
                return self._in.read(length)
            return stripped

    def _write(self, obj: dict[str, Any]) -> None:
        """Emit one newline-delimited JSON object on stdout."""
        data = json.dumps(obj, ensure_ascii=False) + "\n"
        self._out.write(data.encode("utf-8"))
        self._out.flush()

    def _diag(self, text: str) -> None:
        """Write a diagnostic line to stderr (never stdout)."""
        try:
            self._err.write(f"[secure-vault-mcp] {text}\n")
            self._err.flush()
        except Exception:  # noqa: BLE001 - diagnostics must never break the protocol
            pass

    # ------------------------------------------------------------------ protocol
    def handle_message(self, message: Any) -> dict[str, Any] | None:
        """Handle one decoded JSON-RPC message; return a response or None."""
        if not isinstance(message, dict):
            return self._error_envelope(None, INVALID_REQUEST, "Invalid request")
        has_id = "id" in message
        request_id = message.get("id")
        method = message.get("method")
        if not isinstance(method, str):
            if has_id:
                return self._error_envelope(request_id, INVALID_REQUEST, "Invalid request")
            return None
        if not has_id:
            self._handle_notification(method, message.get("params") or {})
            return None
        try:
            result = self._dispatch(method, message.get("params") or {})
        except _RPCError as exc:
            return self._error_envelope(request_id, exc.code, exc.message, exc.data)
        except Exception as exc:  # noqa: BLE001 - never leak a traceback to the client
            self._diag(f"internal error in {method}: {exc!r}")
            return self._error_envelope(
                request_id, SERVER_ERROR, "internal_error", {"code": "ERROR"}
            )
        return {"jsonrpc": "2.0", "id": request_id, "result": result}

    def _handle_notification(self, method: str, params: Any) -> None:
        """Handle notifications (no response is ever sent)."""
        if method == "notifications/initialized":
            self._diag("client initialized")
        else:
            self._diag(f"ignored notification: {method}")

    def _dispatch(self, method: str, params: Any) -> Any:
        """Route a request method to its handler."""
        if not isinstance(params, dict):
            params = {}
        if method == "initialize":
            return self._initialize(params)
        if method == "ping":
            return {}
        if method == "tools/list":
            return {"tools": _wire_tools(headless=self.headless, read_only=self.read_only)}
        if method == "tools/call":
            return self._tools_call(params)
        if method == "resources/list":
            return {"resources": RESOURCES}
        if method == "resources/templates/list":
            return {"resourceTemplates": RESOURCE_TEMPLATES}
        if method == "resources/read":
            return self._resources_read(params)
        if method == "resources/subscribe":
            raise _RPCError(METHOD_NOT_FOUND, "resources/subscribe is not supported")
        if method == "prompts/list":
            return {"prompts": []}
        if method == "logging/setLevel":
            return {}
        raise _RPCError(METHOD_NOT_FOUND, f"unknown method: {method}")

    def _initialize(self, params: dict) -> dict:
        """Build the ``initialize`` result, negotiating the protocol version."""
        requested = params.get("protocolVersion")
        version = (
            requested
            if requested in SUPPORTED_PROTOCOL_VERSIONS
            else DEFAULT_PROTOCOL_VERSION
        )
        return {
            "protocolVersion": version,
            "capabilities": {
                "tools": {},
                "resources": {"listChanged": False},
                "prompts": {},
            },
            "serverInfo": {"name": "secure-vault", "version": __version__},
            "instructions": HEADLESS_INSTRUCTIONS if self.headless else INSTRUCTIONS,
        }

    def _tools_call(self, params: dict) -> dict:
        """Handle ``tools/call``: tool failures are ``isError``, protocol ones -32602."""
        name = params.get("name")
        arguments = params.get("arguments")
        if not isinstance(arguments, dict):
            arguments = {}
        spec = _TOOL_MAP.get(name) if isinstance(name, str) else None
        if spec is None or (self.headless and name in DESKTOP_ONLY_TOOLS):
            raise _RPCError(INVALID_PARAMS, f"unknown tool: {name}")
        if self.read_only and name in READ_ONLY_EXCLUDED_TOOLS:
            return _tool_error(PermissionDenied("read_only_token", details={"tool": name}))
        required = spec["inputSchema"].get("required", [])
        missing = [key for key in required if key not in arguments or arguments[key] is None]
        if missing:
            raise _RPCError(
                INVALID_PARAMS, f"missing required argument(s): {', '.join(missing)}"
            )
        try:
            payload = spec["call"](self.client, arguments)
        except VaultNotRunning as exc:
            raise _RPCError(SERVER_ERROR, exc.message, exc.to_dict()) from exc
        except VaultLocked as exc:
            raise _RPCError(SERVER_ERROR, exc.message, exc.to_dict()) from exc
        except VaultError as exc:
            return _tool_error(exc)
        if not isinstance(payload, dict):
            payload = {"result": payload}
        if self.hide_secrets:
            payload = self._apply_hide_secrets(str(name), payload)
        text = json.dumps(payload, ensure_ascii=False, indent=2)
        return {
            "content": [{"type": "text", "text": text}],
            "structuredContent": payload,
            "isError": False,
        }

    def _resources_read(self, params: dict) -> dict:
        """Handle ``resources/read`` for the ``vault://`` URI scheme."""
        uri = params.get("uri")
        if not isinstance(uri, str) or not uri:
            raise _RPCError(INVALID_PARAMS, "missing uri")
        parsed = urllib.parse.urlsplit(uri)
        if parsed.scheme != "vault":
            raise _RPCError(INVALID_PARAMS, f"unsupported uri scheme: {uri}")
        kind = parsed.netloc
        path = urllib.parse.unquote(parsed.path)
        query = urllib.parse.parse_qs(parsed.query)
        try:
            if kind == "status":
                payload = dict(self.client.call("vault.status", {}))
                payload.setdefault("daemon", {"running": True})
                mime = "application/json"
            elif kind == "root":
                payload = self.client.call("vault.list_folder", {"path": "/"})
                mime = "application/json"
            elif kind == "recent":
                payload = self.client.call("vault.recent", {"limit": 20})
                mime = "application/json"
            elif kind == "folder":
                payload = self.client.call("vault.list_folder", {"path": path or "/"})
                mime = "application/json"
            elif kind == "note":
                payload = self.client.call("vault.read_file", {"path": path})
                mime = "text/markdown" if path.endswith(".md") else "text/plain"
            elif kind == "search":
                payload = self.client.call(
                    "vault.search_text", {"query": (query.get("q") or [""])[0]}
                )
                mime = "application/json"
            elif kind == "log":
                try:
                    limit = int((query.get("limit") or ["100"])[0])
                except ValueError:
                    limit = 100
                payload = self.client.call("vault.access_log", {"limit": limit})
                mime = "application/json"
            else:
                raise _RPCError(INVALID_PARAMS, f"unknown resource: {uri}")
        except VaultNotRunning as exc:
            raise _RPCError(SERVER_ERROR, exc.message, exc.to_dict()) from exc
        except VaultError as exc:
            raise _RPCError(SERVER_ERROR, exc.message, exc.to_dict()) from exc
        if self.hide_secrets and kind in ("root", "recent", "folder"):
            key = "entries" if isinstance(payload.get("entries"), list) else "results"
            if isinstance(payload.get(key), list):
                payload = dict(payload)
                payload[key] = _filter_secret_items(payload[key])
        text = (
            json.dumps(payload, ensure_ascii=False, indent=2)
            if mime == "application/json"
            else str(payload.get("content", ""))
        )
        return {"contents": [{"uri": uri, "mimeType": mime, "text": text}]}

    @staticmethod
    def _apply_hide_secrets(tool_name: str, payload: dict[str, Any]) -> dict[str, Any]:
        """Filter non-``normal`` entries out of metadata tool responses."""
        if tool_name == "list_folder" and isinstance(payload.get("entries"), list):
            out = dict(payload)
            out["entries"] = _filter_secret_items(out["entries"])
            return out
        if tool_name == "digest":
            return _strip_secrets_from_digest(payload)
        if tool_name in ("search_filenames", "files_by_tag") and isinstance(
            payload.get("results"), list
        ):
            out = dict(payload)
            filtered = _filter_secret_items(out["results"])
            out["results"] = filtered
            if "count" in out:
                out["count"] = len(filtered)
            return out
        return payload

    @staticmethod
    def _error_envelope(
        request_id: Any, code: int, message: str, data: dict | None = None
    ) -> dict[str, Any]:
        """Build a JSON-RPC error response envelope."""
        error: dict[str, Any] = {"code": code, "message": message}
        if data is not None:
            error["data"] = data
        return {"jsonrpc": "2.0", "id": request_id, "error": error}


__all__ = [
    "MCPServer",
    "SUPPORTED_PROTOCOL_VERSIONS",
    "DEFAULT_PROTOCOL_VERSION",
    "INSTRUCTIONS",
    "HEADLESS_INSTRUCTIONS",
    "DESKTOP_ONLY_TOOLS",
    "READ_ONLY_EXCLUDED_TOOLS",
]
