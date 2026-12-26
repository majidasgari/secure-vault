# Secure Vault — MCP interface

Secure Vault exposes an MCP server over **stdio** so agents (Hermes, Claude, …) can see
the vault's structure, read and write `normal` files, and ask the user to display a
`secretfile`. Confidential content is never returned to the agent.

## 1. Registration with Hermes

The bridge is `bin/secure-vault-mcp`. Use an **absolute** path; the agent runtime may
have a different working directory. The app must be running and unlocked for content
tools to work.

`mcp_servers` JSON configuration:

```json
{
  "mcp_servers": {
    "secure-vault": {
      "command": "/data/Codes/secure-vault/bin/secure-vault-mcp",
      "args": [],
      "env": {}
    }
  }
}
```

Equivalent CLI form:

```bash
hermes config set mcp_servers.secure-vault.command "/data/Codes/secure-vault/bin/secure-vault-mcp"
hermes config set mcp_servers.secure-vault.args "[]"
```

Some Hermes versions spell the key `mcpServers`; use whichever your version expects. The
`bin/secure-vault-mcp` launcher execs `python -m vault.mcp` without touching stdout, so
it is safe as a stdio server. Set `SECURE_VAULT_DEBUG=1` in `env` to pass `--debug`
(diagnostics go to stderr; stdout stays pure JSON-RPC).

## 2. Handshake and protocol

* Transport: JSON-RPC 2.0, one object per line. The server accepts both newline-delimited
  JSON and LSP-style `Content-Length` framing, and always **emits** newline-delimited
  JSON. Nothing but protocol JSON is ever written to stdout.
* `initialize` negotiates one of `2024-11-05`, `2025-03-26`, `2025-06-18` (default
  `2025-06-18`) and returns capabilities `{tools, resources, prompts}`, `serverInfo`
  `{name: "secure-vault", version: …}` and usage instructions.
* `notifications/initialized` (and any notification) produces **no** response.
* `ping` → `{}`.
* `prompts/list` → `{"prompts": []}`; `logging/setLevel` → `{}`;
  `resources/subscribe` → JSON-RPC `-32601` (not supported).

## 3. Error conventions

There are two distinct failure channels:

* **Protocol-level errors** use JSON-RPC `error` codes and no `result`:
  * `-32700` parse error (invalid JSON line);
  * `-32601` unknown method;
  * `-32602` unknown tool or missing required arguments;
  * `-32000` server error — used for `VAULT_NOT_RUNNING` and `VAULT_LOCKED`, with
    `data = {"code", "message", "details"}`.
* **Tool-level failures** return a normal `tools/call` result with `isError: true`:

  ```json
  {
    "content": [{"type": "text", "text": "PERMISSION_DENIED: content_forbidden"}],
    "isError": true,
    "structuredContent": {"code": "PERMISSION_DENIED", "message": "…", "details": {}}
  }
  ```

  This is used for policy failures such as `PERMISSION_DENIED`,
  `SENSITIVITY_DOWNGRADE_FORBIDDEN`, `NOT_FOUND`, `BAD_REQUEST`, etc.

A successful `tools/call` result is:

```json
{"content": [{"type": "text", "text": "<pretty JSON payload>"}],
 "structuredContent": <the payload object>,
 "isError": false}
```

## 4. Tools

All tools accept a JSON object and return an object. Paths use the vault-absolute form
(`/notes/a.md`); the server normalizes them.

| tool | parameters | result |
|---|---|---|
| `vault_status` | — | `{"locked","home","files","folders","by_level","semantic","auto_lock_seconds","store","daemon":{"running":true}}` |
| `list_folder` | `path` (default `/`) | `{"path","note","entries":[{name,path,is_dir,size,mtime,sensitivity,tags,note,secret}]}` |
| `digest` | `path` (default `/`), `depth` (default 1) | one overview: `{name,path,is_dir,note,entries:[{name,path,size,sensitivity,tags,note,first_line}]}` (recursive to `depth`); replaces N+1 list/read calls |
| `read_file` | `path` (req), `encoding?`, `binary?` | `{"path","content","sensitivity","size"}` — with `binary` the payload is `content_base64` + `encoding="base64"` |
| `read_lines` | `path` (req), `start` (1-based, default 1), `count` (default 200) | `{"path","start","count","text","total_lines"}` |
| `write_file` | `path` (req), `content` (req), `encoding`, `sensitivity` (`normal`/`secret`/`secretfile`) | `{"path","size","sensitivity","created"}` |
| `write_lines` | `path` (req), `text` (req), `mode` (`append`/`prepend`/`insert`), `at_line` | `{"path","size","lines"}` |
| `mkdir` | `path` (req) | `{"path","created":true}` |
| `file_ops` | `op` (`move`/`copy`/`delete`/`mkdir`), `src` (req), `dst`, `recursive` | `{"op","src","dst","affected","references_updated"}` — a `move` rewrites the `normal` notes that pointed at the old path (a `vault:/…` link or a relative link ending in the same name) and reports how many |
| `set_sensitivity` | `path` (req), `level` (req) | `{"path","from","to"}` — agents may only raise; lowering → `SENSITIVITY_DOWNGRADE_FORBIDDEN` |
| `search_filenames` | `query` (req), `limit` (default 50), `path_prefix` | `{"query","count","results":[{"logical_path","is_dir","sensitivity","size","mtime","match"}]}` |
| `search_text` | `query` (req), `limit` (default 50), `path_prefix` | same shape plus `snippet` (≤240 chars), `score`, `line` and `offset` (jump straight to the match with `read_lines`); `normal` files only |
| `search_semantic` | `query` (req), `limit` (default 50), `path_prefix` | same as `search_text`; needs an embedding provider |
| `read_folder_note` | `path` (req) | `{"path","note"}` |
| `write_folder_note` | `path` (req), `text` (req) | `{"path","updated":true}` |
| `read_file_note` | `path` (req) | `{"path","note"}` |
| `write_file_note` | `path` (req), `text` (req) | `{"path","updated":true}` |
| `all_tags` | — | `{"tags":[{name,count}]}` (metadata) |
| `files_by_tag` | `tag` (req) | `{"tag","count","results":[…]}` (metadata) |
| `set_relations` | `path` (req), `relations`: `[{label, target}]` (req) | `{path, out:[{label,path,name,emoji}], in:[…]}` — replaces the note's outgoing edges; an unknown target is `BAD_REQUEST` |
| `relations` | `path` (req) | `{path, out:[…], in:[…]}` — the note's labelled edges in both directions (metadata) |
| `graph` | — | `{nodes:[{path,name,emoji}], edges:[{from,to,label}]}` — every note with at least one edge (metadata) |
| `search_entities` | `query` (req), `limit` (default 20) | `{query,count,results:[{path,name,emoji,fields:[{label,value,path,name}]}]}` — name, relation type, value or linked note all match (metadata) |
| `learning_list` | — | `{"now","due":[…],"upcoming":[…],"count","intervals":[1,2,4,8,16,32]}`; each card is `{name,path,sensitivity,emoji,stage,total,due,started,seen,completed,overdue_days}` (metadata) |
| `learning_start` | `path` (req) | the card entry — idempotent: a note already in learning keeps its schedule |
| `learning_seen` | `path` (req) | the card entry after one review, or `{"path","stage","total","due":0,"completed":true}` when the sixth review ends the cycle |
| `learning_stop` | `path` (req) | `{"path","removed"}` |
| `show_learning_card` | — | opens the learning-card window on the desktop and returns `{"displayed","due","cards":[{path,stage,total,overdue_days}],"pid"}` (plus `already_open` / `display_error`) |
| `semantic_status` | — | `{"semantic":{enabled,available,reason,model,chunking,chunks,indexed_files,db_path}}` |
| `semantic_reindex` | `path` (optional subtree), `force` (default true) | `{"indexed","skipped","chunks"}` — re-embed all or just one subtree |
| `request_open_secret` | `path` (req), `for_agent` (optional, default false) | `{"request_id","status":"pending","note":"…"}` — `secretfile` only; content is never returned. With `for_agent=true` an approval instead writes one short-lived temp copy (see below) |
| `secret_request_status` | `request_id` (req) | `{"request_id","status":"pending"\|"shown"\|"denied"\|"expired"\|"unknown","path","temp_path","temp_expires_at"}` — quiet poll (no access-log row); `temp_path` is the approved-for-agent copy, `null` otherwise |
| `get_access_log` | `limit` (default 100), `offset`, `source` (`ui`/`mcp`/`socket`), `outcome` (`allow`/`deny`/`error`) | `{"count","entries":[{ts,iso,source,role,tool,target_path,outcome,code,details,session}]}` |
| `sync_journal` | `max_ops` (optional slice size) | `{"pushed","push_failed","applied","duplicates","gaps","conflicts","pending","more"}` — the multi-device (operation log) sync: publishes this device's pending changes and applies every peer's; call it after writing so the other devices see the change. Journal-mode vaults only (`SYNC_MODE_LEGACY` otherwise); `more: true` means call again |
| `save_chat` | `title` (req), `messages` (req: `[{role,content,thinking?,timestamp?}]`), `chat_time?` (ISO-8601 or epoch s/ms), `source?`, `project?`, `model?`, `tags?`, `id?` | saves or updates an encrypted chat log with historical timestamp; returns full chat plus `created` |
| `append_chat_messages` | `id` (req), `messages` (req), `title?`, `chat_time?`, `project?`, `tags?` | appends messages to an existing chat log; returns updated chat plus `appended` |
| `list_chats` | `limit?` (default 50), `offset?`, `source?`, `project?`, `model?`, `tag?`, `has_thinking?`, `sort?`, `from_time?`, `to_time?` | `{"chats":[…],"total","limit","offset","sources":[…],"facets":{sources,projects,models,tags}}` |
| `get_chat` | `id` (req), `include_thinking?` (default true) | full chat dict including messages (and optional `thinking` traces) |
| `search_chats` | `query` (req), `limit?`, `offset?`, `source?`, `project?`, `model?`, `tag?`, `has_thinking?`, `include_thinking?` (default true), `sort?`, `from_time?`, `to_time?` | `{"query","count","total","limit","offset","results":[…],"facets":{…}}` |
| `delete_chat` | `id` (req) | `{"deleted":true,"id"}` |
| `delete_chats` | `ids` (req: array of chat ids) | `{"deleted":[…],"not_found":[…],"count"}` |

Agent-facing rules:

* `read_file`/`read_lines`/`search_text`/`search_semantic` never return `secret` or
  `secretfile` content.
* `write_file`/`write_lines` may create only `normal` files; raising an existing file's
  level is allowed (after which the agent can no longer read it).
* `request_open_secret` works only for `secretfile`; the user sees a desktop dialog and
  the native viewer, and the agent gets `{"status":"pending"}` with no content. With
  `for_agent=true` the approval instead writes the decrypted text to one short-lived temp
  file under the daemon's runtime directory (`agent-temp/<request_id>.tmp`, mode `0600`,
  directory `0700`, deleted after 5 minutes, on lock, or when a newer approval replaces
  it); the agent polls `secret_request_status` for `temp_path` and reads that path with
  its own file tools — the text itself never travels through this API.
* Credential (secretfile) body structure the agent can rely on: line 1 `# <title>`; line 2
  `سایت: <site> | دسته: <category>`; then one `label: value` line per field, in this order
  when present: نام کاربری, گذرواژه, آدرس, کد یکبارمصرف. Bank-card entries instead carry
  بانک, شماره کارت, تاریخ انقضا, CVV2, رمز دوم, شماره حساب, شبا, صاحب حساب. English
  labels mean the same; a `##` line starts the free-form notes section; empty fields are
  omitted, never blank.
* `search_filenames` sees names of **all** levels (names are metadata).
* The learning schedule (`learning_*`) is plaintext metadata on a path: reading the queue works
  while locked, but starting a card, recording a review or stopping one is a write and needs an
  unlocked, writable vault.
* `search_filenames`/`search_text`/`search_semantic` accept `path_prefix` to scope the
  search to one folder subtree — cheaper and immune to a huge folder crowding out a small
  one.
* `read_file_note`/`write_file_note`/`digest` expose the short per-file notes and a folder
  overview; notes are user-authored metadata (both roles), file content never is.

## 5. Resources

`resources/list` advertises concrete resources:

* `vault://status` — the status payload (`application/json`).
* `vault://root` — top-level listing (`application/json`).
* `vault://recent` — the 20 most recently modified files (`application/json`).

`resources/templates/list` advertises:

* `vault://folder/{path}` — folder listing;
* `vault://note/{path}` — note content (`text/markdown` for `.md`, else `text/plain`);
* `vault://search?q={query}` — literal content search;
* `vault://log?limit={n}` — access log.

`resources/read` returns `{"contents":[{"uri","mimeType","text"}]}`. Paths are
percent-encoded in the URI and decoded with `urllib.parse.unquote`. Reading a
`secret`/`secretfile` note returns JSON-RPC `-32000` with `data.code =
"PERMISSION_DENIED"`. `resources/subscribe` is not supported (`-32601`).

## 6. Locked-mode behaviour

When the vault is locked (or the daemon is not running):

| works while locked | fails while locked |
|---|---|
| `vault_status`, `list_folder`, `search_filenames`, `all_tags`, `files_by_tag`, `relations`, `graph`, `semantic_status`, `get_access_log`, `resources/read` of `vault://status` | every content tool, `set_relations`, `read_folder_note`, `read_file_note`, `digest`, `request_open_secret`, `resources/read` of a note, and all chat tools (`save_chat`, `append_chat_messages`, `list_chats`, `get_chat`, `search_chats`, `delete_chat`, `delete_chats`) |

Failure is `-32000` with `data.code = "VAULT_LOCKED"` when locked, or `-32000` with
`data.code = "VAULT_NOT_RUNNING"` when no app is running. The bridge never starts the
GUI automatically.

## 7. Manual smoke check

The repository ships an acceptance test that drives the real bridge over real stdio
against a scratch vault:

```bash
./.venv/bin/python tools/smoke_mcp.py
```

For an in-process fake daemon (no running app), the bridge also supports:

```bash
printf '' | ./bin/secure-vault-mcp --selftest
```
