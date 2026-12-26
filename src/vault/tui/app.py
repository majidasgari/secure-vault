"""Textual TUI for Secure Vault (``sv tui``).

Connects to the running headless daemon over its local Unix socket using ``role="ui"``
(``admin.token``) and manages Remote MCP Bearer tokens & OAuth 2.1 clients directly via
:class:`RemoteAuthStore`.
"""

from __future__ import annotations

from typing import Any

from textual.app import App, ComposeResult
from textual.binding import Binding
from textual.containers import Horizontal, Vertical, VerticalScroll
from textual.screen import ModalScreen
from textual.widgets import (
    Button,
    Checkbox,
    DataTable,
    Footer,
    Header,
    Input,
    Label,
    Static,
    TabbedContent,
    TabPane,
)

from ..api.client import RefreshingClient
from ..api.remote_auth import RemoteAuthStore
from ..errors import VaultError


class PasswordModal(ModalScreen[str | None]):
    """Masked password prompt modal."""

    def __init__(self, title: str, prompt: str = "Password:") -> None:
        super().__init__()
        self._title = title
        self._prompt = prompt

    def compose(self) -> ComposeResult:
        with Vertical(classes="modal-box"):
            yield Label(self._title, classes="section-title")
            yield Label(self._prompt)
            yield Input(password=True, placeholder="Enter password", id="pw-input")
            with Horizontal(classes="action-row"):
                yield Button("Confirm", variant="primary", id="ok")
                yield Button("Cancel", id="cancel")

    def on_mount(self) -> None:
        self.query_one("#pw-input", Input).focus()

    def on_input_submitted(self, event: Input.Submitted) -> None:
        self.dismiss(event.value)

    def on_button_pressed(self, event: Button.Pressed) -> None:
        if event.button.id == "ok":
            self.dismiss(self.query_one("#pw-input", Input).value)
        else:
            self.dismiss(None)


class NewTokenModal(ModalScreen[dict[str, Any] | None]):
    """Prompt for creating a new static Bearer token."""

    def compose(self) -> ComposeResult:
        with Vertical(classes="modal-box"):
            yield Label("Create Bearer Token", classes="section-title")
            yield Input(placeholder="Client name (e.g. hermes, antigravity)", id="tok-name")
            yield Checkbox("Read-only (disable write tools)", id="tok-ro")
            yield Checkbox("Hide secret/secretfile names", id="tok-hide")
            with Horizontal(classes="action-row"):
                yield Button("Create", variant="primary", id="create")
                yield Button("Cancel", id="cancel")

    def on_mount(self) -> None:
        self.query_one("#tok-name", Input).focus()

    def on_button_pressed(self, event: Button.Pressed) -> None:
        if event.button.id == "create":
            name = self.query_one("#tok-name", Input).value.strip()
            if not name:
                self.notify("Client name is required", severity="warning")
                return
            self.dismiss(
                {
                    "name": name,
                    "read_only": self.query_one("#tok-ro", Checkbox).value,
                    "hide_secrets": self.query_one("#tok-hide", Checkbox).value,
                }
            )
        else:
            self.dismiss(None)


class TokenRevealModal(ModalScreen[None]):
    """Display a newly created plaintext Bearer token once."""

    def __init__(self, name: str, raw_token: str) -> None:
        super().__init__()
        self._name = name
        self._raw_token = raw_token

    def compose(self) -> ComposeResult:
        with Vertical(classes="modal-box"):
            yield Label(f"Token Created: {self._name}", classes="section-title")
            yield Label("Copy this token now — it will NOT be shown again:")
            yield Input(value=self._raw_token, id="tok-reveal")
            with Horizontal(classes="action-row"):
                yield Button("Done", variant="primary", id="done")

    def on_button_pressed(self, event: Button.Pressed) -> None:
        self.dismiss(None)


class TotpSetupModal(ModalScreen[bool]):
    """Display a new TOTP secret & otpauth URI and verify a 6-digit code before enabling."""

    def __init__(self, auth_store: RemoteAuthStore) -> None:
        super().__init__()
        self._auth = auth_store
        self._generated = auth_store.generate_web_totp()

    def compose(self) -> ComposeResult:
        with Vertical(classes="modal-box"):
            yield Label("Setup Web UI 2FA (TOTP)", classes="section-title")
            yield Label("1. Add this Base32 key (or URI) to Google Authenticator / Aegis:")
            yield Input(value=self._generated["secret_display"], id="totp-secret")
            yield Input(value=self._generated["uri"], id="totp-uri")
            yield Label("2. Enter the 6-digit code from your app to confirm:")
            yield Input(placeholder="6-digit code", id="totp-code")
            with Horizontal(classes="action-row"):
                yield Button("Verify & Enable", variant="primary", id="totp-verify")
                yield Button("Cancel", id="cancel")

    def on_mount(self) -> None:
        self.query_one("#totp-code", Input).focus()

    def on_button_pressed(self, event: Button.Pressed) -> None:
        if event.button.id == "totp-verify":
            code = self.query_one("#totp-code", Input).value.strip()
            try:
                self._auth.enable_web_totp(self._generated["secret"], code)
                self.dismiss(True)
            except ValueError as exc:
                self.notify(f"Invalid code: {exc}", severity="error")
        else:
            self.dismiss(False)


class VaultTUIApp(App[None]):
    """Secure Vault headless management TUI."""

    CSS_PATH = "styles.tcss"
    TITLE = "Secure Vault — Headless Manager"
    BINDINGS = [
        Binding("u", "unlock", "Unlock"),
        Binding("l", "lock", "Lock"),
        Binding("s", "sync_now", "Sync"),
        Binding("r", "refresh", "Refresh"),
        Binding("q", "quit", "Quit"),
    ]

    def __init__(
        self,
        *,
        client: Any | None = None,
        auth_store: RemoteAuthStore | None = None,
    ) -> None:
        super().__init__()
        self._client = client if client is not None else RefreshingClient(role="ui")
        self._auth = auth_store if auth_store is not None else RemoteAuthStore()
        self._log_filter: str | None = None
        self._log_outcome: str | None = None
        self._conflicts: list[dict[str, Any]] = []
        self._auto_sync_enabled: bool = True

    def compose(self) -> ComposeResult:
        yield Header()
        yield Static("", id="banner")
        with TabbedContent(id="tabs"):
            with TabPane("Dashboard", id="tab-dashboard"):
                with VerticalScroll():
                    yield Static("Status: loading…", id="dash-lock", classes="card")
                    yield Static("Stats: —", id="dash-stats", classes="card")
                    yield Static("Auto-Sync: —", id="dash-sync", classes="card")
                    yield Static("Remote MCP: —", id="dash-remote", classes="card")
                    with Horizontal(classes="action-row"):
                        yield Button("Unlock", variant="primary", id="btn-unlock")
                        yield Button("Lock", variant="warning", id="btn-lock")
                        yield Button("Sync Now", id="btn-sync")
                        yield Button("Refresh", id="btn-refresh")

            with TabPane("Sync & Conflicts", id="tab-sync"):
                yield Static("Sync info: —", id="sync-summary", classes="card")
                with Horizontal(classes="action-row"):
                    yield Button("Sync Now", variant="primary", id="sync-now")
                    yield Button("Test S3", id="sync-test")
                    yield Button("Publish Snapshot", id="sync-snapshot")
                    yield Button("Toggle Auto-Sync", id="sync-toggle-auto")
                yield Label("Unresolved Conflicts", classes="section-title")
                yield DataTable(id="tbl-conflicts")
                with Horizontal(classes="action-row"):
                    yield Button("Keep Mine", id="conf-mine")
                    yield Button("Keep Theirs", id="conf-theirs")
                    yield Button("Keep Both", id="conf-both")

            with TabPane("Remote MCP & Auth", id="tab-remote"):
                yield Static("Endpoints: —", id="remote-snippet", classes="card")
                yield Label("Static Bearer Tokens (Hermes / Antigravity / CLI)", classes="section-title")
                yield DataTable(id="tbl-tokens")
                with Horizontal(classes="action-row"):
                    yield Button("New Token", variant="primary", id="tok-new")
                    yield Button("Revoke Token", variant="error", id="tok-revoke")
                    yield Button("Set OAuth Password", id="oauth-pw")
                yield Label("OAuth 2.1 Clients (ChatGPT / Gemini)", classes="section-title")
                yield DataTable(id="tbl-oauth")
                with Horizontal(classes="action-row"):
                    yield Button("Revoke OAuth Client", variant="error", id="oauth-revoke")

            with TabPane("Web UI", id="tab-web"):
                with VerticalScroll():
                    yield Static("Web UI: loading…", id="web-status-card", classes="card")
                    with Horizontal(classes="action-row"):
                        yield Button("Enable Web UI", variant="primary", id="web-toggle")
                        yield Button("Set Web Password", id="web-set-pw")
                        yield Button("Setup 2FA (TOTP)", id="web-totp-setup")
                    with Horizontal(classes="action-row"):
                        yield Button("Disable 2FA", variant="warning", id="web-totp-disable")
                        yield Button("Revoke Web Sessions", variant="error", id="web-revoke-sessions")

            with TabPane("Access Log", id="tab-log"):
                with Horizontal(classes="action-row"):
                    yield Button("All", variant="primary", id="log-all")
                    yield Button("MCP Only", id="log-mcp")
                    yield Button("Denied", id="log-deny")
                    yield Button("Errors", id="log-error")
                yield DataTable(id="tbl-log")

            with TabPane("Settings & Maintenance", id="tab-settings"):
                with VerticalScroll():
                    yield Label("Auto-Sync", classes="section-title")
                    with Horizontal(classes="form-row"):
                        yield Label("Interval (s)")
                        yield Input(value="45", id="cfg-interval")
                    with Horizontal(classes="form-row"):
                        yield Label("Debounce (s)")
                        yield Input(value="3", id="cfg-debounce")
                    yield Button("Save Auto-Sync Settings", variant="primary", id="cfg-save-auto")

                    yield Label("S3 Coordinates", classes="section-title")
                    yield Static("S3: —", id="s3-current", classes="card")
                    with Horizontal(classes="form-row"):
                        yield Label("Bucket")
                        yield Input(id="s3-bucket")
                    with Horizontal(classes="form-row"):
                        yield Label("Prefix")
                        yield Input(id="s3-prefix")
                    with Horizontal(classes="form-row"):
                        yield Label("Endpoint")
                        yield Input(id="s3-endpoint")
                    with Horizontal(classes="form-row"):
                        yield Label("Region")
                        yield Input(id="s3-region")
                    yield Button("Save S3 Coordinates", variant="primary", id="s3-save")

                    yield Label("Maintenance", classes="section-title")
                    with Horizontal(classes="action-row"):
                        yield Button("Verify Blobs", id="maint-verify")
                        yield Button("Purge Orphans", id="maint-purge")
                        yield Button("Reindex FTS", id="maint-reindex")
        yield Footer()

    def on_mount(self) -> None:
        self.query_one("#tbl-conflicts", DataTable).add_columns("ID", "Path", "Kind", "Remote")
        self.query_one("#tbl-conflicts", DataTable).cursor_type = "row"
        self.query_one("#tbl-tokens", DataTable).add_columns(
            "ID", "Name", "Prefix", "ReadOnly", "HideSecrets", "Revoked"
        )
        self.query_one("#tbl-tokens", DataTable).cursor_type = "row"
        self.query_one("#tbl-oauth", DataTable).add_columns(
            "Client ID", "Name", "Method", "Revoked"
        )
        self.query_one("#tbl-oauth", DataTable).cursor_type = "row"
        self.query_one("#tbl-log", DataTable).add_columns(
            "Time", "Source", "Tool", "Target", "Outcome", "Code"
        )
        self.refresh_all()
        self.set_interval(3.0, self.refresh_all)

    # ------------------------------------------------------------------ refresh
    def refresh_all(self) -> None:
        banner = self.query_one("#banner", Static)
        try:
            status = self._client.call("vault.status", {})
            sync = self._client.call("vault.sync_status", {})
            remote = self._client.call("vault.remote_status", {})
            conflicts = self._client.call("vault.conflicts", {})
            banner.update("")
        except VaultError as exc:
            banner.update(f"Daemon error [{exc.code}]: {exc.message}")
            self._refresh_auth_tables()
            return

        locked = bool(status.get("locked"))
        lock_widget = self.query_one("#dash-lock", Static)
        lock_widget.update(
            f"Vault: {status.get('home')}\nState: {'LOCKED' if locked else 'UNLOCKED'}"
        )
        lock_widget.set_class(locked, "status-locked")
        lock_widget.set_class(not locked, "status-unlocked")

        by_level = status.get("by_level") or {}
        store = status.get("store") or {}
        self.query_one("#dash-stats", Static).update(
            f"Files: {status.get('files', 0)}  |  Folders: {status.get('folders', 0)}\n"
            f"Levels: normal={by_level.get('normal', 0)}  "
            f"secret={by_level.get('secret', 0)}  secretfile={by_level.get('secretfile', 0)}\n"
            f"Store size: {store.get('bytes', 0)} bytes"
        )

        auto = sync.get("auto_sync") or {}
        job = sync.get("job") or {}
        self._auto_sync_enabled = bool(auto.get("enabled", True))
        self.query_one("#dash-sync", Static).update(
            f"Mode: {(sync.get('sync') or {}).get('mode', '?')}  |  "
            f"Pending ops: {conflicts.get('pending', 0)}  |  Conflicts: {conflicts.get('count', 0)}\n"
            f"Auto-Sync: enabled={auto.get('enabled')}  interval={auto.get('interval_seconds')}s  "
            f"errors={auto.get('consecutive_errors', 0)}\n"
            f"Job running: {bool(job.get('running'))}  last_error: {auto.get('last_error') or 'none'}"
        )

        if remote.get("running"):
            endpoints = "\n".join(remote.get("endpoints") or [])
            web_cfg = remote.get("web_ui") or {}
            web_line = (
                f"Web UI: {'ENABLED' if web_cfg.get('enabled') else 'DISABLED'} "
                f"(2FA: {'ON' if web_cfg.get('totp_enabled') else 'OFF'})"
            )
            self.query_one("#dash-remote", Static).update(
                f"Remote MCP: RUNNING\n{endpoints}\n"
                f"Tokens: {remote.get('token_count', 0)}  |  "
                f"OAuth Clients: {remote.get('oauth_client_count', 0)}  |  "
                f"OAuth Password: {'SET' if remote.get('has_admin_password') else 'UNSET'}\n"
                f"{web_line}"
            )
            self.query_one("#remote-snippet", Static).update(
                f"OAuth 2.1 URL (ChatGPT / Gemini): {endpoints}\n"
                "Bearer Header (Hermes / Antigravity): Authorization: Bearer <sv_token>"
            )
        else:
            self.query_one("#dash-remote", Static).update("Remote MCP: stopped / disabled")
            self.query_one("#remote-snippet", Static).update(
                "Remote MCP is not enabled. Start daemon with: sv daemon --remote-mcp --public-url https://..."
            )

        self.query_one("#sync-summary", Static).update(
            f"Pending ops: {conflicts.get('pending', 0)}  |  "
            f"Conflicts: {conflicts.get('count', 0)}  |  "
            f"Auto-Sync: {'ON' if auto.get('enabled') else 'OFF'} "
            f"(every {auto.get('interval_seconds', '?')}s, debounce {auto.get('debounce_seconds', '?')}s)"
        )

        self._conflicts = list(conflicts.get("conflicts") or [])
        ctbl = self.query_one("#tbl-conflicts", DataTable)
        ctbl.clear()
        for c in self._conflicts:
            ctbl.add_row(
                str(c.get("id", "")),
                str(c.get("path", "")),
                str(c.get("kind", "")),
                str(c.get("remote_client", "")),
                key=str(c.get("id", "")),
            )

        self._refresh_auth_tables()
        self._refresh_log_table()
        self._refresh_s3_summary()

    def _refresh_auth_tables(self) -> None:
        self._auth.reload()
        ttbl = self.query_one("#tbl-tokens", DataTable)
        ttbl.clear()
        for t in self._auth.list_tokens():
            ttbl.add_row(
                str(t.get("id", "")),
                str(t.get("name", "")),
                str(t.get("prefix", "")),
                "yes" if t.get("read_only") else "no",
                "yes" if t.get("hide_secrets") else "no",
                "yes" if t.get("revoked") else "no",
                key=str(t.get("id", "")),
            )
        otbl = self.query_one("#tbl-oauth", DataTable)
        otbl.clear()
        for c in self._auth.list_oauth_clients():
            otbl.add_row(
                str(c.get("client_id", "")),
                str(c.get("client_name", "")),
                str(c.get("token_endpoint_auth_method", "")),
                "yes" if c.get("revoked") else "no",
                key=str(c.get("client_id", "")),
            )
        wcfg = self._auth.web_ui_config()
        web_card = self.query_one("#web-status-card", Static)
        web_card.update(
            f"Status: {'ENABLED' if wcfg.get('enabled') else 'DISABLED'}\n"
            f"Web Password: {'SET' if wcfg.get('has_password') else 'UNSET'}\n"
            f"2FA (TOTP): {'ENABLED' if wcfg.get('totp_enabled') else 'DISABLED'}\n"
            f"Session TTL: {int(wcfg.get('session_ttl_seconds') or 0) // 3600}h  |  "
            f"Secrets: BLOCKED (normal notes only)"
        )
        toggle_btn = self.query_one("#web-toggle", Button)
        if wcfg.get("enabled"):
            toggle_btn.label = "Disable Web UI"
            toggle_btn.variant = "error"
        else:
            toggle_btn.label = "Enable Web UI"
            toggle_btn.variant = "primary"

    def _refresh_log_table(self) -> None:
        params: dict[str, Any] = {"limit": 60}
        if self._log_filter:
            params["source"] = self._log_filter
        if self._log_outcome:
            params["outcome"] = self._log_outcome
        try:
            data = self._client.call("vault.access_log", params)
        except VaultError:
            return
        ltbl = self.query_one("#tbl-log", DataTable)
        ltbl.clear()
        for e in data.get("entries") or []:
            ltbl.add_row(
                str(e.get("iso", ""))[:19],
                str(e.get("source", "")),
                str(e.get("tool", "")),
                str(e.get("target_path") or ""),
                str(e.get("outcome", "")),
                str(e.get("code") or ""),
            )

    def _refresh_s3_summary(self) -> None:
        try:
            cfg = self._client.call("vault.s3_config_get", {})
        except VaultError:
            return
        self.query_one("#s3-current", Static).update(
            f"Mode: {cfg.get('mode')}  |  Enabled: {cfg.get('enabled')}\n"
            f"Bucket: {cfg.get('bucket')}  |  Prefix: {cfg.get('prefix')}\n"
            f"Endpoint: {cfg.get('endpoint')}  |  Region: {cfg.get('region')}\n"
            f"Keys: access={cfg.get('access_key_masked') or 'unset'}  "
            f"secret={'set' if cfg.get('has_secret_key') else 'unset'}"
        )

    # ------------------------------------------------------------------ actions
    def action_refresh(self) -> None:
        self.refresh_all()

    def action_unlock(self) -> None:
        def _after(pw: str | None) -> None:
            if not pw:
                return
            try:
                self._client.call("vault.unlock", {"password": pw})
                self.notify("Vault unlocked", severity="information")
            except VaultError as exc:
                self.notify(f"Unlock failed: {exc.message}", severity="error")
            self.refresh_all()

        self.push_screen(PasswordModal("Unlock Vault", "Enter master password:"), _after)

    def action_lock(self) -> None:
        try:
            self._client.call("vault.lock", {})
            self.notify("Vault locked", severity="information")
        except VaultError as exc:
            self.notify(f"Lock failed: {exc.message}", severity="error")
        self.refresh_all()

    def action_sync_now(self) -> None:
        try:
            self._client.call("vault.sync_journal_start", {})
            self.notify("Journal sync started", severity="information")
        except VaultError as exc:
            self.notify(f"Sync failed: {exc.message}", severity="error")
        self.refresh_all()

    def _resolve_selected_conflict(self, choice: str) -> None:
        tbl = self.query_one("#tbl-conflicts", DataTable)
        if tbl.cursor_row is None or tbl.cursor_row >= len(self._conflicts):
            self.notify("Select a conflict row first", severity="warning")
            return
        cid = int(self._conflicts[tbl.cursor_row]["id"])
        try:
            self._client.call("vault.resolve_conflict", {"id": cid, "choice": choice})
            self.notify(f"Conflict #{cid} resolved: {choice}", severity="information")
        except VaultError as exc:
            self.notify(f"Resolve failed: {exc.message}", severity="error")
        self.refresh_all()

    def _selected_row_key(self, table_id: str) -> str | None:
        tbl = self.query_one(table_id, DataTable)
        if tbl.row_count == 0 or tbl.cursor_row is None:
            return None
        row = tbl.get_row_at(tbl.cursor_row)
        return str(row[0]) if row else None

    def on_button_pressed(self, event: Button.Pressed) -> None:
        bid = event.button.id
        if bid == "btn-unlock":
            self.action_unlock()
        elif bid == "btn-lock":
            self.action_lock()
        elif bid in ("btn-sync", "sync-now"):
            self.action_sync_now()
        elif bid == "btn-refresh":
            self.refresh_all()
        elif bid == "sync-test":
            try:
                res = self._client.call("vault.sync_test", {})
                ok = bool((res.get("connection") or {}).get("ok"))
                self.notify(
                    "S3 connection OK" if ok else f"S3 test failed: {res}",
                    severity="information" if ok else "error",
                )
            except VaultError as exc:
                self.notify(f"S3 test failed: {exc.message}", severity="error")
        elif bid == "sync-snapshot":
            try:
                self._client.call("vault.publish_snapshot", {})
                self.notify("Reader snapshot published", severity="information")
            except VaultError as exc:
                self.notify(f"Snapshot failed: {exc.message}", severity="error")
        elif bid == "sync-toggle-auto":
            try:
                self._client.call(
                    "vault.auto_sync_config", {"enabled": not self._auto_sync_enabled}
                )
                self.refresh_all()
            except VaultError as exc:
                self.notify(str(exc), severity="error")
        elif bid == "conf-mine":
            self._resolve_selected_conflict("mine")
        elif bid == "conf-theirs":
            self._resolve_selected_conflict("theirs")
        elif bid == "conf-both":
            self._resolve_selected_conflict("both")
        elif bid == "tok-new":
            def _created(payload: dict[str, Any] | None) -> None:
                if not payload:
                    return
                rec, raw = self._auth.create_token(
                    payload["name"],
                    read_only=payload["read_only"],
                    hide_secrets=payload["hide_secrets"],
                )
                self._refresh_auth_tables()
                self.push_screen(TokenRevealModal(rec["name"], raw))

            self.push_screen(NewTokenModal(), _created)
        elif bid == "tok-revoke":
            tid = self._selected_row_key("#tbl-tokens")
            if tid and self._auth.revoke_token(tid):
                self.notify(f"Revoked token {tid}", severity="information")
                self._refresh_auth_tables()
        elif bid == "oauth-revoke":
            cid = self._selected_row_key("#tbl-oauth")
            if cid and self._auth.revoke_oauth_client(cid):
                self.notify(f"Revoked OAuth client {cid}", severity="information")
                self._refresh_auth_tables()
        elif bid == "oauth-pw":
            def _set_pw(pw: str | None) -> None:
                if not pw:
                    return
                try:
                    self._auth.set_admin_password(pw)
                    self.notify("OAuth admin password updated", severity="information")
                except ValueError as exc:
                    self.notify(str(exc), severity="error")

            self.push_screen(
                PasswordModal("Set OAuth Admin Password", "New password (min 6 chars):"),
                _set_pw,
            )
        elif bid == "web-toggle":
            cfg = self._auth.web_ui_config()
            try:
                updated = self._auth.set_web_enabled(not cfg.get("enabled"))
                self.notify(
                    "Web UI enabled" if updated.get("enabled") else "Web UI disabled",
                    severity="information",
                )
                self._refresh_auth_tables()
            except ValueError:
                self.notify("Set a Web password first (min 8 chars)", severity="warning")
        elif bid == "web-set-pw":
            def _set_web_pw(pw: str | None) -> None:
                if not pw:
                    return
                try:
                    self._auth.set_web_password(pw)
                    self.notify("Web UI password updated (existing sessions revoked)", severity="information")
                    self._refresh_auth_tables()
                except ValueError as exc:
                    self.notify(str(exc), severity="error")

            self.push_screen(
                PasswordModal("Set Web UI Password", "New password (min 8 chars):"),
                _set_web_pw,
            )
        elif bid == "web-totp-setup":
            def _after_totp(ok: bool | None) -> None:
                if ok:
                    self.notify("Web UI 2FA (TOTP) enabled", severity="information")
                    self._refresh_auth_tables()

            self.push_screen(TotpSetupModal(self._auth), _after_totp)
        elif bid == "web-totp-disable":
            self._auth.disable_web_totp()
            self.notify("Web UI 2FA disabled", severity="information")
            self._refresh_auth_tables()
        elif bid == "web-revoke-sessions":
            self._auth.revoke_all_web_sessions()
            self.notify("All Web UI sessions revoked", severity="information")
            self._refresh_auth_tables()
        elif bid == "log-all":
            self._log_filter, self._log_outcome = None, None
            self._refresh_log_table()
        elif bid == "log-mcp":
            self._log_filter, self._log_outcome = "mcp", None
            self._refresh_log_table()
        elif bid == "log-deny":
            self._log_filter, self._log_outcome = None, "deny"
            self._refresh_log_table()
        elif bid == "log-error":
            self._log_filter, self._log_outcome = None, "error"
            self._refresh_log_table()
        elif bid == "cfg-save-auto":
            try:
                interval = float(self.query_one("#cfg-interval", Input).value)
                debounce = float(self.query_one("#cfg-debounce", Input).value)
                self._client.call(
                    "vault.auto_sync_config",
                    {"interval_seconds": interval, "debounce_seconds": debounce},
                )
                self.notify("Auto-sync settings saved", severity="information")
                self.refresh_all()
            except Exception as exc:  # noqa: BLE001
                self.notify(f"Save failed: {exc}", severity="error")
        elif bid == "s3-save":
            params: dict[str, Any] = {}
            for key in ("bucket", "prefix", "endpoint", "region"):
                val = self.query_one(f"#s3-{key}", Input).value.strip()
                if val:
                    params[key] = val
            if params:
                try:
                    self._client.call("vault.s3_config_set", params)
                    self.notify("S3 coordinates saved", severity="information")
                    self._refresh_s3_summary()
                except VaultError as exc:
                    self.notify(f"S3 save failed: {exc.message}", severity="error")
        elif bid == "maint-verify":
            try:
                res = self._client.call("vault.verify_blobs", {})
                self.notify(
                    f"Checked {res.get('checked', 0)}, bad={len(res.get('bad') or [])}",
                    severity="information" if not res.get("bad") else "error",
                )
            except VaultError as exc:
                self.notify(str(exc), severity="error")
        elif bid == "maint-purge":
            try:
                res = self._client.call("vault.purge_orphans", {})
                self.notify(f"Purged: {res}", severity="information")
            except VaultError as exc:
                self.notify(str(exc), severity="error")
        elif bid == "maint-reindex":
            try:
                self._client.call("vault.semantic_reindex", {"force": True})
                self.notify("Reindex triggered", severity="information")
            except VaultError as exc:
                self.notify(str(exc), severity="error")


def run_tui() -> int:
    """Launch the Textual TUI."""
    VaultTUIApp().run()
    return 0


__all__ = ["VaultTUIApp", "run_tui"]
