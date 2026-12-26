"""Headless CLI for Secure Vault (``sv`` / ``python -m vault.cli``).

Talks to the running daemon over its Unix socket using the ``ui`` role token
(``runtime_dir()/admin.token``). Token/OAuth management commands operate directly on
``user_config_dir()/remote_auth.json`` so they work even before the daemon starts.
"""

from __future__ import annotations

import argparse
import getpass
import json
import os
import sys
import time
from typing import Any

from .api.client import RefreshingClient
from .api.remote_auth import RemoteAuthStore
from .errors import VaultError


def _admin_client() -> RefreshingClient:
    return RefreshingClient(role="ui")


def _print_json(data: Any) -> None:
    print(json.dumps(data, ensure_ascii=False, indent=2))


def _print_table(headers: list[str], rows: list[list[str]]) -> None:
    try:
        from rich.console import Console  # noqa: PLC0415
        from rich.table import Table  # noqa: PLC0415

        table = Table(show_header=True, header_style="bold cyan")
        for h in headers:
            table.add_column(h)
        for row in rows:
            table.add_row(*[str(c) for c in row])
        Console().print(table)
        return
    except Exception:  # noqa: BLE001 - plain fallback
        pass
    print(" | ".join(headers))
    for row in rows:
        print(" | ".join(str(c) for c in row))


def _cmd_status(args: argparse.Namespace) -> int:
    client = _admin_client()
    status = client.call("vault.status", {})
    sync = client.call("vault.sync_status", {})
    conflicts = client.call("vault.conflicts", {})
    remote = client.call("vault.remote_status", {})
    payload = {
        "status": status,
        "sync": sync,
        "conflicts": conflicts,
        "remote_mcp": remote,
    }
    if args.json:
        _print_json(payload)
        return 0
    locked = "LOCKED" if status.get("locked") else "UNLOCKED"
    by_level = status.get("by_level") or {}
    auto = sync.get("auto_sync") or {}
    print(f"Vault:      {status.get('home')}  [{locked}]")
    print(
        f"Entries:    {status.get('files', 0)} files, {status.get('folders', 0)} folders "
        f"(normal={by_level.get('normal', 0)}, secret={by_level.get('secret', 0)}, "
        f"secretfile={by_level.get('secretfile', 0)})"
    )
    print(
        f"Sync:       mode={sync.get('sync', {}).get('mode', '?')} "
        f"pending={conflicts.get('pending', 0)} conflicts={conflicts.get('count', 0)}"
    )
    if auto:
        print(
            f"Auto-Sync:  enabled={auto.get('enabled')} interval={auto.get('interval_seconds')}s "
            f"errors={auto.get('consecutive_errors', 0)} last_error={auto.get('last_error') or 'none'}"
        )
    if remote.get("running"):
        print(f"Remote MCP: {', '.join(remote.get('endpoints') or [])}")
        print(
            f"Auth:       tokens={remote.get('token_count', 0)} "
            f"oauth_clients={remote.get('oauth_client_count', 0)} "
            f"admin_pw={'set' if remote.get('has_admin_password') else 'UNSET'}"
        )
    else:
        print("Remote MCP: disabled")
    return 0


def _cmd_unlock(args: argparse.Namespace) -> int:
    password = os.environ.get("SV_PW")
    if password is None:
        password = getpass.getpass("Master password: ")
    client = _admin_client()
    result = client.call("vault.unlock", {"password": password})
    if args.json:
        _print_json(result)
    else:
        print("Vault unlocked.")
    return 0


def _cmd_lock(args: argparse.Namespace) -> int:
    result = _admin_client().call("vault.lock", {})
    if args.json:
        _print_json(result)
    else:
        print("Vault locked.")
    return 0


def _cmd_sync(args: argparse.Namespace) -> int:
    client = _admin_client()
    if args.publish_snapshot:
        result = client.call("vault.publish_snapshot", {})
        _print_json(result)
        return 0
    started = client.call("vault.sync_journal_start", {})
    if not args.wait:
        _print_json(started)
        return 0
    while True:
        state = client.call("vault.sync_status", {}).get("job") or {}
        if not state.get("running"):
            _print_json(state)
            return 1 if state.get("error") else 0
        time.sleep(0.4)


def _cmd_conflicts(args: argparse.Namespace) -> int:
    client = _admin_client()
    if args.action == "resolve":
        result = client.call(
            "vault.resolve_conflict", {"id": int(args.id), "choice": args.choice}
        )
        _print_json(result)
        return 0
    data = client.call("vault.conflicts", {})
    items = data.get("conflicts") or []
    if args.json:
        _print_json(data)
        return 0
    if not items:
        print(f"No unresolved conflicts (pending ops: {data.get('pending', 0)}).")
        return 0
    _print_table(
        ["ID", "Path", "Kind", "Remote"],
        [
            [
                str(c.get("id", "")),
                str(c.get("path", "")),
                str(c.get("kind", "")),
                str(c.get("remote_client", "")),
            ]
            for c in items
        ],
    )
    return 0


def _cmd_log(args: argparse.Namespace) -> int:
    params: dict[str, Any] = {"limit": int(args.limit)}
    if args.source:
        params["source"] = args.source
    if args.outcome:
        params["outcome"] = args.outcome
    data = _admin_client().call("vault.access_log", params)
    if args.json:
        _print_json(data)
        return 0
    entries = data.get("entries") or []
    _print_table(
        ["Time", "Source", "Tool", "Target", "Outcome", "Code"],
        [
            [
                str(e.get("iso", ""))[:19],
                str(e.get("source", "")),
                str(e.get("tool", "")),
                str(e.get("target_path") or ""),
                str(e.get("outcome", "")),
                str(e.get("code") or ""),
            ]
            for e in entries
        ],
    )
    return 0


def _cmd_verify(args: argparse.Namespace) -> int:
    result = _admin_client().call("vault.verify_blobs", {})
    _print_json(result)
    return 0 if not result.get("bad") else 1


def _cmd_s3(args: argparse.Namespace) -> int:
    client = _admin_client()
    if args.action == "test":
        result = client.call("vault.sync_test", {})
        _print_json(result)
        return 0 if (result.get("connection") or {}).get("ok") else 1
    if args.action == "show":
        _print_json(client.call("vault.s3_config_get", {}))
        return 0
    if args.action == "configure":
        params: dict[str, Any] = {}
        for key in ("bucket", "prefix", "endpoint", "region"):
            val = getattr(args, key, None)
            if val is not None:
                params[key] = val
        if args.enabled is not None:
            params["enabled"] = bool(args.enabled)
        access_key = os.environ.get("SV_S3_ACCESS_KEY")
        secret_key = os.environ.get("SV_S3_SECRET_KEY")
        if args.prompt_keys:
            access_key = getpass.getpass("S3 access key (leave blank to keep): ").strip() or None
            secret_key = getpass.getpass("S3 secret key (leave blank to keep): ").strip() or None
        if access_key:
            params["access_key"] = access_key
        if secret_key:
            params["secret_key"] = secret_key
        _print_json(client.call("vault.s3_config_set", params))
        return 0
    return 2


def _cmd_token(args: argparse.Namespace) -> int:
    store = RemoteAuthStore()
    if args.action == "create":
        record, raw = store.create_token(
            args.name,
            read_only=bool(args.read_only),
            hide_secrets=bool(args.hide_secrets),
        )
        if args.json:
            _print_json({"token": raw, **record})
        else:
            print(f"Created token {record['id']} for '{record['name']}'.")
            print(f"Bearer Token (shown once — save it now!):\n\n  {raw}\n")
        return 0
    if args.action == "list":
        tokens = store.list_tokens()
        if args.json:
            _print_json({"tokens": tokens})
            return 0
        if not tokens:
            print("No Bearer tokens configured.")
            return 0
        _print_table(
            ["ID", "Name", "Prefix", "ReadOnly", "HideSecrets", "Revoked"],
            [
                [
                    str(t.get("id", "")),
                    str(t.get("name", "")),
                    str(t.get("prefix", "")),
                    "yes" if t.get("read_only") else "no",
                    "yes" if t.get("hide_secrets") else "no",
                    "yes" if t.get("revoked") else "no",
                ]
                for t in tokens
            ],
        )
        return 0
    if args.action == "revoke":
        ok = store.revoke_token(args.id)
        if not ok:
            print(f"Token not found or already revoked: {args.id}", file=sys.stderr)
            return 1
        print(f"Revoked token {args.id}.")
        return 0
    return 2


def _cmd_oauth(args: argparse.Namespace) -> int:
    store = RemoteAuthStore()
    if args.action == "set-password":
        pw = os.environ.get("SV_OAUTH_PASSWORD")
        if pw is None:
            pw = getpass.getpass("New OAuth admin password: ")
            confirm = getpass.getpass("Confirm password: ")
            if pw != confirm:
                print("Passwords do not match.", file=sys.stderr)
                return 1
        try:
            store.set_admin_password(pw)
        except ValueError as exc:
            print(str(exc), file=sys.stderr)
            return 1
        print("OAuth admin password updated.")
        return 0
    if args.action == "clients":
        clients = store.list_oauth_clients()
        if args.json:
            _print_json({"clients": clients})
            return 0
        if not clients:
            print("No OAuth clients registered.")
            return 0
        _print_table(
            ["Client ID", "Name", "Method", "Revoked"],
            [
                [
                    str(c.get("client_id", "")),
                    str(c.get("client_name", "")),
                    str(c.get("token_endpoint_auth_method", "")),
                    "yes" if c.get("revoked") else "no",
                ]
                for c in clients
            ],
        )
        return 0
    if args.action == "create-client":
        uris = list(args.redirect_uri or [])
        if args.preset == "gemini":
            for u in (
                "https://oauth-redirect.googleusercontent.com/r/*",
                "https://oauth-redirect-sandbox.googleusercontent.com/r/*",
                "https://oauth-redirect-test.googleusercontent.com/r/*",
                "https://vertexaisearch.cloud.google.com/oauth-redirect",
            ):
                if u not in uris:
                    uris.append(u)
        if not uris:
            print("Provide at least one --redirect-uri or --preset gemini.", file=sys.stderr)
            return 2
        auth_method = args.auth_method or (
            "client_secret_post" if args.preset == "gemini" else "none"
        )
        try:
            reg = store.register_oauth_client(
                {
                    "client_name": args.name,
                    "redirect_uris": uris,
                    "token_endpoint_auth_method": auth_method,
                }
            )
        except ValueError as exc:
            print(f"ERROR: {exc}", file=sys.stderr)
            return 1
        _print_json(reg)
        return 0
    if args.action == "revoke":
        ok = store.revoke_oauth_client(args.client_id)
        if not ok:
            print(f"OAuth client not found: {args.client_id}", file=sys.stderr)
            return 1
        print(f"Revoked OAuth client {args.client_id} and its tokens.")
        return 0
    return 2


def _cmd_web(args: argparse.Namespace) -> int:
    store = RemoteAuthStore()
    action = args.action
    if action == "status":
        cfg = store.web_ui_config()
        if args.json:
            _print_json(cfg)
        else:
            print(f"Web UI:   {'ENABLED' if cfg.get('enabled') else 'DISABLED'}")
            print(f"Password: {'set' if cfg.get('has_password') else 'UNSET'}")
            print(f"2FA TOTP: {'ENABLED' if cfg.get('totp_enabled') else 'DISABLED'}")
            print(f"TTL:      {int(cfg.get('session_ttl_seconds') or 0) // 3600}h")
            print("Secrets:  BLOCKED (normal notes only)")
        return 0
    if action == "enable":
        try:
            _print_json(store.set_web_enabled(True))
        except ValueError as exc:
            print(f"ERROR: {exc} — run `sv web set-password` first.", file=sys.stderr)
            return 1
        return 0
    if action == "disable":
        _print_json(store.set_web_enabled(False))
        return 0
    if action == "set-password":
        pw = os.environ.get("SV_WEB_PASSWORD")
        if pw is None:
            pw = getpass.getpass("New Web UI password (min 8 chars): ")
            confirm = getpass.getpass("Confirm password: ")
            if pw != confirm:
                print("Passwords do not match.", file=sys.stderr)
                return 1
        try:
            store.set_web_password(pw)
        except ValueError as exc:
            print(str(exc), file=sys.stderr)
            return 1
        print("Web UI password updated (existing sessions revoked).")
        return 0
    if action == "totp-setup":
        gen = store.generate_web_totp()
        print("Add this key to Google Authenticator / Aegis:\n")
        print(f"  Key: {gen['secret_display']}")
        print(f"  URI: {gen['uri']}\n")
        code = input("Enter 6-digit verification code: ").strip()
        try:
            store.enable_web_totp(gen["secret"], code)
        except ValueError as exc:
            print(f"ERROR: {exc}", file=sys.stderr)
            return 1
        print("Web UI 2FA (TOTP) enabled.")
        return 0
    if action == "totp-disable":
        store.disable_web_totp()
        print("Web UI 2FA (TOTP) disabled.")
        return 0
    if action == "revoke-sessions":
        store.revoke_all_web_sessions()
        print("All Web UI sessions revoked.")
        return 0
    return 2


def _cmd_tui(args: argparse.Namespace) -> int:
    try:
        from .tui.app import run_tui  # noqa: PLC0415
    except ImportError:
        print(
            "Textual is not installed. Install with: pip install 'secure-vault[tui]'",
            file=sys.stderr,
        )
        return 2
    return run_tui()


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="sv", description="Secure Vault headless CLI & TUI.")
    sub = parser.add_subparsers(dest="command", required=True)

    p_status = sub.add_parser("status", help="Show vault, sync, conflict, and remote MCP status")
    p_status.add_argument("--json", action="store_true")
    p_status.set_defaults(func=_cmd_status)

    p_unlock = sub.add_parser("unlock", help="Unlock the running daemon (prompts password)")
    p_unlock.add_argument("--json", action="store_true")
    p_unlock.set_defaults(func=_cmd_unlock)

    p_lock = sub.add_parser("lock", help="Lock the running daemon")
    p_lock.add_argument("--json", action="store_true")
    p_lock.set_defaults(func=_cmd_lock)

    p_sync = sub.add_parser("sync", help="Trigger journal sync (or publish reader snapshot)")
    p_sync.add_argument("--wait", action="store_true", help="Wait for sync job completion")
    p_sync.add_argument("--publish-snapshot", action="store_true")
    p_sync.set_defaults(func=_cmd_sync)

    p_conf = sub.add_parser("conflicts", help="List or resolve journal conflicts")
    conf_sub = p_conf.add_subparsers(dest="action")
    p_conf.set_defaults(action="list", json=False, func=_cmd_conflicts)
    p_conf_list = conf_sub.add_parser("list", help="List unresolved conflicts")
    p_conf_list.add_argument("--json", action="store_true")
    p_conf_list.set_defaults(action="list", func=_cmd_conflicts)
    p_conf_res = conf_sub.add_parser("resolve", help="Resolve one conflict")
    p_conf_res.add_argument("id", type=int)
    p_conf_res.add_argument("choice", choices=["mine", "theirs", "both"])
    p_conf_res.set_defaults(action="resolve", func=_cmd_conflicts)

    p_log = sub.add_parser("log", help="View recent access log entries")
    p_log.add_argument("--limit", type=int, default=30)
    p_log.add_argument("--source", default=None)
    p_log.add_argument("--outcome", default=None)
    p_log.add_argument("--json", action="store_true")
    p_log.set_defaults(func=_cmd_log)

    p_verify = sub.add_parser("verify", help="Verify blob integrity")
    p_verify.set_defaults(func=_cmd_verify)

    p_s3 = sub.add_parser("s3", help="Inspect, test, or configure S3 sync")
    s3_sub = p_s3.add_subparsers(dest="action", required=True)
    s3_sub.add_parser("test", help="Test S3 connection").set_defaults(func=_cmd_s3)
    s3_sub.add_parser("show", help="Show S3 configuration").set_defaults(func=_cmd_s3)
    p_s3_cfg = s3_sub.add_parser("configure", help="Update S3 coordinates/keys")
    p_s3_cfg.add_argument("--bucket", default=None)
    p_s3_cfg.add_argument("--prefix", default=None)
    p_s3_cfg.add_argument("--endpoint", default=None)
    p_s3_cfg.add_argument("--region", default=None)
    p_s3_cfg.add_argument("--enabled", type=lambda v: v.lower() in ("1", "true", "yes"), default=None)
    p_s3_cfg.add_argument("--prompt-keys", action="store_true")
    p_s3_cfg.set_defaults(func=_cmd_s3)

    p_tok = sub.add_parser("token", help="Manage static Bearer tokens for Remote MCP")
    tok_sub = p_tok.add_subparsers(dest="action", required=True)
    p_tok_new = tok_sub.add_parser("create", help="Create a new Bearer token")
    p_tok_new.add_argument("name")
    p_tok_new.add_argument("--read-only", action="store_true")
    p_tok_new.add_argument("--hide-secrets", action="store_true")
    p_tok_new.add_argument("--json", action="store_true")
    p_tok_new.set_defaults(func=_cmd_token)
    p_tok_ls = tok_sub.add_parser("list", help="List Bearer tokens")
    p_tok_ls.add_argument("--json", action="store_true")
    p_tok_ls.set_defaults(func=_cmd_token)
    p_tok_rv = tok_sub.add_parser("revoke", help="Revoke a Bearer token")
    p_tok_rv.add_argument("id")
    p_tok_rv.set_defaults(func=_cmd_token)

    p_oa = sub.add_parser("oauth", help="Manage OAuth 2.1 admin password and clients")
    oa_sub = p_oa.add_subparsers(dest="action", required=True)
    oa_sub.add_parser("set-password", help="Set/rotate OAuth authorization password").set_defaults(
        func=_cmd_oauth
    )
    p_oa_ls = oa_sub.add_parser("clients", help="List registered OAuth clients")
    p_oa_ls.add_argument("--json", action="store_true")
    p_oa_ls.set_defaults(func=_cmd_oauth)
    p_oa_cc = oa_sub.add_parser("create-client", help="Register an OAuth client manually")
    p_oa_cc.add_argument("name")
    p_oa_cc.add_argument("--preset", choices=["gemini"], default=None)
    p_oa_cc.add_argument("--redirect-uri", action="append", default=[])
    p_oa_cc.add_argument(
        "--auth-method",
        choices=["none", "client_secret_post", "client_secret_basic"],
        default=None,
    )
    p_oa_cc.set_defaults(func=_cmd_oauth)
    p_oa_rv = oa_sub.add_parser("revoke", help="Revoke an OAuth client and its tokens")
    p_oa_rv.add_argument("client_id")
    p_oa_rv.set_defaults(func=_cmd_oauth)

    p_web = sub.add_parser("web", help="Configure remote Web UI (enable/disable, password, 2FA)")
    web_sub = p_web.add_subparsers(dest="action", required=True)
    p_web_st = web_sub.add_parser("status", help="Show remote Web UI status")
    p_web_st.add_argument("--json", action="store_true")
    p_web_st.set_defaults(func=_cmd_web)
    web_sub.add_parser("enable", help="Enable remote Web UI live").set_defaults(func=_cmd_web)
    web_sub.add_parser("disable", help="Disable remote Web UI live").set_defaults(func=_cmd_web)
    web_sub.add_parser("set-password", help="Set/rotate Web UI password").set_defaults(func=_cmd_web)
    web_sub.add_parser("totp-setup", help="Setup TOTP 2FA for Web UI").set_defaults(func=_cmd_web)
    web_sub.add_parser("totp-disable", help="Disable TOTP 2FA for Web UI").set_defaults(func=_cmd_web)
    web_sub.add_parser("revoke-sessions", help="Revoke all active Web UI sessions").set_defaults(
        func=_cmd_web
    )

    p_tui = sub.add_parser("tui", help="Launch the Textual terminal UI")
    p_tui.set_defaults(func=_cmd_tui)

    return parser


def main(argv: list[str] | None = None) -> int:
    raw = list(sys.argv[1:] if argv is None else argv)
    # Forward `sv daemon ...` straight to vault.daemon.main so all daemon flags pass through.
    if raw and raw[0] == "daemon":
        from .daemon import main as daemon_main  # noqa: PLC0415

        return daemon_main(raw[1:])
    parser = _build_parser()
    args = parser.parse_args(raw)
    try:
        return int(args.func(args))
    except VaultError as exc:
        print(f"ERROR [{exc.code}]: {exc.message}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
