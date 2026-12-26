"""Stdlib MCP JSON-RPC 2.0 server for ``max-profile``, backed by any ``VaultClient``.

Mirrors the exact tool surface of ``tools/max_profile_mcp.py`` without needing the
external ``mcp`` SDK, so the headless daemon can serve ``/mcp/profile`` right alongside
``/mcp`` over the same Streamable HTTP + OAuth/Bearer auth layer.
"""

from __future__ import annotations

import json
import os
from typing import Any, Callable

from .. import __version__
from ..errors import PermissionDenied, VaultError, VaultLocked, VaultNotRunning
from .mcp_server import (
    DEFAULT_PROTOCOL_VERSION,
    INVALID_PARAMS,
    INVALID_REQUEST,
    METHOD_NOT_FOUND,
    SERVER_ERROR,
    SUPPORTED_PROTOCOL_VERSIONS,
    _RPCError,
    _tool_error,
)

SIDES = ("max_auto_bio", "hermes_knowing_from_max")
GATEWAY = "_index.md"
SENSITIVE = {"04_desires-shadows.md"}

PROFILE_INSTRUCTIONS = (
    "Self-knowledge profile stored inside Secure Vault under /max-profile "
    "(two sides: max_auto_bio and hermes_knowing_from_max). Always call get_index "
    "first, then read only the relevant chapter with read_section. "
    "04_desires-shadows.md is sensitive."
)


def _default_root() -> str:
    return "/" + os.environ.get("SECURE_VAULT_PROFILE_ROOT", "max-profile").strip("/")


class ProfileMCPServer:
    """In-process / HTTP-mountable MCP handler for Max's profile folder."""

    def __init__(
        self,
        client: Any,
        *,
        root: str | None = None,
        read_only: bool = False,
    ) -> None:
        self.client = client
        self.root = ("/" + root.strip("/")) if root else _default_root()
        self.read_only = bool(read_only)
        self._tool_specs = self._build_tools()
        self._tool_map = {spec["name"]: spec for spec in self._tool_specs}

    # ------------------------------------------------------------------ helpers
    def _vault_path(self, side: str, name: str = "") -> str:
        if side not in SIDES:
            raise ValueError(f"side باید یکی از: {', '.join(SIDES)} باشد")
        return f"{self.root}/{side}" + (f"/{name}" if name else "")

    def _entries(self, side: str) -> list[dict[str, Any]]:
        try:
            listing = self.client.call("vault.list_folder", {"path": self._vault_path(side)})
        except VaultError as exc:
            if exc.code == "NOT_FOUND":
                return []
            raise
        return [
            e
            for e in listing.get("entries", [])
            if not e.get("is_dir") and str(e.get("name", "")).endswith(".md")
        ]

    @staticmethod
    def _info(entry: dict[str, Any], side: str) -> dict[str, Any]:
        return {
            "name": entry["name"],
            "side": side,
            "path": entry["path"],
            "vault_path": entry["path"],
            "sensitive": entry["name"] in SENSITIVE,
            "chars": int(entry.get("size") or 0),
            "gateway": entry["name"] == GATEWAY,
            "sensitivity": entry.get("sensitivity", "normal"),
            "mtime": entry.get("mtime"),
        }

    def _files(self, side: str) -> list[dict[str, Any]]:
        return [self._info(e, side) for e in sorted(self._entries(side), key=lambda e: e["name"])]

    def _resolve_file(self, side: str, file: str) -> dict[str, Any]:
        stem = file.strip()
        if stem.endswith(".md"):
            stem = stem[:-3]
        files = self._files(side)
        for entry in files:
            if entry["name"][:-3] == stem:
                return entry
        if stem.isdigit() and len(stem) == 2:
            for entry in files:
                if entry["name"].startswith(stem + "_"):
                    return entry
        for entry in files:
            if stem in entry["name"]:
                return entry
        raise ValueError(
            f"فایلی مثل '{file}' در {side} پیدا نشد. فایل‌ها: "
            + ", ".join(e["name"] for e in files)
        )

    def _read(self, path: str) -> str:
        return str(self.client.call("vault.read_file", {"path": path}).get("content", ""))

    @staticmethod
    def _hit(path: str, snippet: str, score: float | None, source: str) -> dict[str, Any]:
        name = path.rsplit("/", 1)[-1]
        parts = path.split("/")
        side = parts[-2] if len(parts) >= 2 else ""
        return {
            "name": name,
            "side": side,
            "path": path,
            "vault_path": path,
            "sensitive": name in SENSITIVE,
            "snippet": snippet,
            "score": score,
            "source": source,
        }

    def _scan_sides(self, query: str, sides: tuple[str, ...], limit: int) -> list[dict[str, Any]]:
        needle = query.casefold()
        hits: list[dict[str, Any]] = []
        for side in sides:
            for entry in self._files(side):
                text = self._read(entry["path"])
                if needle not in text.casefold():
                    continue
                snippet = next(
                    (ln.strip()[:220] for ln in text.splitlines() if needle in ln.casefold()),
                    "",
                )
                hits.append(self._hit(entry["path"], snippet, None, "text-scan"))
                if len(hits) >= limit:
                    return hits
        return hits

    # ------------------------------------------------------------------ tools
    def _t_get_index(self, args: dict[str, Any]) -> dict[str, Any]:
        sides: dict[str, dict[str, Any]] = {}
        for side in SIDES:
            files = self._files(side)
            gateway = next((e for e in files if e["gateway"]), None)
            sides[side] = {
                "vault_path": self._vault_path(side),
                "files": files,
                "index": self._read(gateway["path"]) if gateway else None,
            }
        return {
            "root": self.root,
            "backend": "secure-vault",
            "vault_home": self.client.call("vault.status", {}).get("home"),
            "sides": list(SIDES),
            "indexes": sides,
            "note": (
                "اول _index.md (دروازه) را بخوان، سپس فقط فصل مرتبط؛ "
                "04_desires-shadows.md حساس است."
            ),
        }

    def _t_list_files(self, args: dict[str, Any]) -> dict[str, Any]:
        side = str(args.get("side") or "")
        sides = SIDES if not side else (side,)
        for s in sides:
            if s not in SIDES:
                raise ValueError(f"side باید یکی از: {', '.join(SIDES)} باشد")
        return {"root": self.root, "files": {s: self._files(s) for s in sides}}

    def _t_read_section(self, args: dict[str, Any]) -> dict[str, Any]:
        side = str(args.get("side") or "")
        file = str(args.get("file") or "")
        if side == "both":
            chapters: dict[str, Any] = {}
            for s in SIDES:
                entry = self._resolve_file(s, file)
                chapters[s] = {**entry, "content": self._read(entry["path"])}
            return {
                "side": "both",
                "file": file,
                "sensitive": any(c["sensitive"] for c in chapters.values()),
                "chapters": chapters,
            }
        entry = self._resolve_file(side, file)
        return {**entry, "side": side, "content": self._read(entry["path"])}

    def _t_search(self, args: dict[str, Any]) -> dict[str, Any]:
        query = str(args.get("query") or "")
        side = str(args.get("side") or "")
        limit = int(args.get("limit") or 20)
        mode = str(args.get("mode") or "auto")
        sides = SIDES if not side else (side,)
        for s in sides:
            if s not in SIDES:
                raise ValueError(f"side باید یکی از: {', '.join(SIDES)} باشد")
        prefixes = tuple(self._vault_path(s) + "/" for s in sides)
        results: list[dict[str, Any]] = []
        seen: set[str] = set()
        window = max(limit * 5, 50)

        def absorb(raw: dict[str, Any], source: str) -> None:
            for hit in raw.get("results", []):
                path = hit.get("logical_path") or hit.get("path") or ""
                if not path.startswith(prefixes) or path in seen:
                    continue
                seen.add(path)
                results.append(self._hit(path, hit.get("snippet", ""), hit.get("score"), source))

        prefix_arg = self._vault_path(side) if side else self.root
        if mode in ("auto", "index"):
            absorb(
                self.client.call(
                    "vault.search_text",
                    {"query": query, "limit": window, "path_prefix": prefix_arg},
                ),
                "index",
            )
        if mode in ("auto", "semantic"):
            try:
                absorb(
                    self.client.call(
                        "vault.search_semantic",
                        {"query": query, "limit": window, "path_prefix": prefix_arg},
                    ),
                    "semantic",
                )
            except VaultError:
                pass
        if mode in ("auto", "text") and len(results) < limit:
            for hit in self._scan_sides(query, sides, limit):
                if hit["path"] not in seen:
                    seen.add(hit["path"])
                    results.append(hit)
        return {
            "query": query,
            "mode": mode,
            "count": len(results[:limit]),
            "results": results[:limit],
        }

    def _t_write_section(self, args: dict[str, Any]) -> dict[str, Any]:
        side = str(args.get("side") or "")
        file = str(args.get("file") or "")
        content = str(args.get("content") or "")
        if not file.endswith(".md"):
            file = file + ".md"
        if "/" in file or file.startswith("."):
            raise ValueError("نام فایل باید ساده باشد (بدون مسیر)")
        entry = self._resolve_file(side, file) if self._entries(side) else None
        target = entry["path"] if entry else self._vault_path(side, file)
        result = self.client.call(
            "vault.write_file",
            {"path": target, "content": content, "sensitivity": "normal"},
        )
        return {
            "path": target,
            "vault_path": target,
            "sensitive": file in SENSITIVE,
            "created": bool(result.get("created")),
            "size": result.get("size"),
        }

    def _t_get_stats(self, args: dict[str, Any]) -> dict[str, Any]:
        status = self.client.call("vault.status", {})
        sides: dict[str, Any] = {}
        for side in SIDES:
            files = self._files(side)
            sides[side] = {
                "vault_path": self._vault_path(side),
                "files": len(files),
                "total_chars": sum(e["chars"] for e in files),
            }
        return {
            "root": self.root,
            "backend": "secure-vault",
            "vault_home": status.get("home"),
            "locked": status.get("locked"),
            "vault_files": status.get("files"),
            "sides": sides,
        }

    def _build_tools(self) -> list[dict[str, Any]]:
        def spec(
            name: str,
            description: str,
            properties: dict[str, Any],
            required: list[str],
            call: Callable[[dict[str, Any]], dict[str, Any]],
        ) -> dict[str, Any]:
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

        return [
            spec(
                "get_index",
                "نقشهٔ کل شناخت مکس (متن هر دو _index.md + فهرست فایل‌ها). اولین صدا همیشه این باشد.",
                {},
                [],
                self._t_get_index,
            ),
            spec(
                "list_files",
                "فهرست فایل‌های یک شاخه (max_auto_bio یا hermes_knowing_from_max؛ خالی = هر دو).",
                {"side": {"type": "string", "default": ""}},
                [],
                self._t_list_files,
            ),
            spec(
                "read_section",
                "خواندن یک فصل. side = max_auto_bio | hermes_knowing_from_max | both.",
                {"side": {"type": "string"}, "file": {"type": "string"}},
                ["side", "file"],
                self._t_read_section,
            ),
            spec(
                "search",
                "جستجو در پروفایل. mode = auto | index | semantic | text.",
                {
                    "query": {"type": "string"},
                    "side": {"type": "string", "default": ""},
                    "limit": {"type": "integer", "default": 20},
                    "mode": {"type": "string", "default": "auto"},
                },
                ["query"],
                self._t_search,
            ),
            spec(
                "write_section",
                "نوشتن/به‌روزرسانی یک فصل داخل والت (فقط فایل‌های normal).",
                {
                    "side": {"type": "string"},
                    "file": {"type": "string"},
                    "content": {"type": "string"},
                },
                ["side", "file", "content"],
                self._t_write_section,
            ),
            spec(
                "get_stats",
                "آمار کلی: تعداد فایل‌ها و حجم هر شاخه.",
                {},
                [],
                self._t_get_stats,
            ),
        ]

    # ------------------------------------------------------------------ JSON-RPC
    def handle_message(self, message: Any) -> dict[str, Any] | None:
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
            return None
        try:
            result = self._dispatch(method, message.get("params") or {})
        except _RPCError as exc:
            return self._error_envelope(request_id, exc.code, exc.message, exc.data)
        except Exception as exc:  # noqa: BLE001 - never leak tracebacks
            return self._error_envelope(
                request_id, SERVER_ERROR, f"{type(exc).__name__}: {exc}", {"code": "ERROR"}
            )
        return {"jsonrpc": "2.0", "id": request_id, "result": result}

    def _dispatch(self, method: str, params: Any) -> Any:
        if not isinstance(params, dict):
            params = {}
        if method == "initialize":
            requested = params.get("protocolVersion")
            version = (
                requested
                if requested in SUPPORTED_PROTOCOL_VERSIONS
                else DEFAULT_PROTOCOL_VERSION
            )
            return {
                "protocolVersion": version,
                "capabilities": {"tools": {}, "resources": {}, "prompts": {}},
                "serverInfo": {"name": "max-profile", "version": __version__},
                "instructions": PROFILE_INSTRUCTIONS,
            }
        if method == "ping":
            return {}
        if method == "tools/list":
            tools = [
                {k: v for k, v in s.items() if k != "call"}
                for s in self._tool_specs
                if not (self.read_only and s["name"] == "write_section")
            ]
            return {"tools": tools}
        if method == "tools/call":
            return self._tools_call(params)
        if method == "resources/list":
            return {"resources": []}
        if method == "resources/templates/list":
            return {"resourceTemplates": []}
        if method == "prompts/list":
            return {"prompts": []}
        if method == "logging/setLevel":
            return {}
        raise _RPCError(METHOD_NOT_FOUND, f"unknown method: {method}")

    def _tools_call(self, params: dict[str, Any]) -> dict[str, Any]:
        name = params.get("name")
        arguments = params.get("arguments")
        if not isinstance(arguments, dict):
            arguments = {}
        spec = self._tool_map.get(name) if isinstance(name, str) else None
        if spec is None:
            raise _RPCError(INVALID_PARAMS, f"unknown tool: {name}")
        if self.read_only and name == "write_section":
            return _tool_error(PermissionDenied("read_only_token", details={"tool": name}))
        required = spec["inputSchema"].get("required", [])
        missing = [k for k in required if k not in arguments or arguments[k] is None]
        if missing:
            raise _RPCError(
                INVALID_PARAMS, f"missing required argument(s): {', '.join(missing)}"
            )
        try:
            payload = spec["call"](arguments)
        except VaultNotRunning as exc:
            raise _RPCError(SERVER_ERROR, exc.message, exc.to_dict()) from exc
        except VaultLocked as exc:
            raise _RPCError(SERVER_ERROR, exc.message, exc.to_dict()) from exc
        except VaultError as exc:
            return _tool_error(exc)
        except ValueError as exc:
            return {
                "content": [{"type": "text", "text": f"BAD_REQUEST: {exc}"}],
                "isError": True,
                "structuredContent": {"code": "BAD_REQUEST", "message": str(exc), "details": {}},
            }
        text = json.dumps(payload, ensure_ascii=False, indent=2)
        return {
            "content": [{"type": "text", "text": text}],
            "structuredContent": payload,
            "isError": False,
        }

    @staticmethod
    def _error_envelope(
        request_id: Any, code: int, message: str, data: dict | None = None
    ) -> dict[str, Any]:
        error: dict[str, Any] = {"code": code, "message": message}
        if data is not None:
            error["data"] = data
        return {"jsonrpc": "2.0", "id": request_id, "error": error}


__all__ = ["ProfileMCPServer", "PROFILE_INSTRUCTIONS", "SIDES"]
