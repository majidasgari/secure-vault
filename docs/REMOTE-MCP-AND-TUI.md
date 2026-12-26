# Secure Vault — Headless Linux, Auto-Sync, Remote MCP & TUI

This guide covers running Secure Vault as a headless Linux daemon with:

- **No Qt/GUI dependencies** (`PySide6` is now optional under `[desktop]`).
- **Continuous S3 multi-writer (`journal`) auto-sync** (periodic pull + debounced push after writes).
- **Remote MCP over Streamable HTTP** serving both `/mcp` (`secure-vault`, desktop-only tools disabled) and `/mcp/profile` (`max-profile`).
- **Dual authentication**:
  - **OAuth 2.1 + PKCE (`S256`) + DCR** for cloud AI connectors (**ChatGPT**, **Gemini**, **Claude.ai**).
  - **Per-client static Bearer tokens** for CLI/desktop harnesses (**Hermes**, **Antigravity**, **Gemini CLI**, **Claude Code**).
- **CLI (`sv`) and Textual TUI (`sv tui`)** talking to the daemon over its local `0600` admin Unix socket (`admin.token`).

---

## 1. Install (headless Linux)

```bash
python3 -m venv .venv
.venv/bin/pip install -e ".[tui]"
```

(On a desktop machine with the Qt GUI, install `.[desktop,tui]` or `.[all]`.)

---

## 2. Restore your existing journal vault from S3

```bash
.venv/bin/secure-vault-import \
  --home /var/lib/secure-vault/vault \
  --bucket my-bucket \
  --prefix sync \
  --endpoint https://s3.example.com \
  --region us-east-1
```

---

## 3. Configure Remote MCP authentication

1. Set the **OAuth 2.1 admin password** (used only on `/oauth/authorize` when approving ChatGPT/Gemini):

   ```bash
   sv oauth set-password
   ```

2. Create per-client **Bearer tokens** for local/desktop harnesses (plaintext is shown once; only SHA-256 hashes are stored in `remote_auth.json` with mode `0600`):

   ```bash
   sv token create hermes
   sv token create antigravity
   # Optional scoping:
   sv token create gemini-cli --read-only --hide-secrets
   ```

---

## 4. Run the daemon (or install systemd service)

Manual test:

```bash
sv daemon \
  --home /var/lib/secure-vault/vault \
  --remote-mcp \
  --remote-host 127.0.0.1 \
  --remote-port 8765 \
  --public-url https://vault.example.com
```

Production deployment templates are in `deploy/`:

- `deploy/secure-vault.service` (systemd unit with `tmpfs` `RuntimeDirectory` and hardening)
- `deploy/Caddyfile.example` (automatic HTTPS reverse proxy)
- `deploy/cloudflared-config.yml.example` (Cloudflare Tunnel with zero inbound open ports)

After starting the service, SSH into the server and unlock in RAM:

```bash
sv unlock
# or open the full Textual TUI:
sv tui
```

---

## 5. Connecting clients

- **ChatGPT / Gemini web connectors (OAuth 2.1 + DCR):**
  - Vault MCP URL: `https://vault.example.com/mcp`
  - Profile MCP URL: `https://vault.example.com/mcp/profile`
  - When prompted, enter the OAuth admin password you set with `sv oauth set-password`.
- **Hermes / Antigravity / Claude Code (Bearer token):**
  - Send header `Authorization: Bearer sv_...` to `https://vault.example.com/mcp` and/or `https://vault.example.com/mcp/profile`.

---

## 6. Security checklist

1. **Never pass `--unlock-file` on an internet-facing VPS.** Leave the daemon locked after reboot and unlock interactively via SSH (`sv unlock` or `sv tui`) so the master key lives only in RAM.
2. **Keep `XDG_RUNTIME_DIR` on `tmpfs`** (so `store.*.dec` and `admin.token` never hit persistent disk) and disable or encrypt swap.
3. **Keep Remote MCP bound to `127.0.0.1`** behind Caddy or Cloudflare Tunnel (HTTPS required).
4. **Enable S3 Bucket Versioning** so you always have an immutable rollback history.
5. **Desktop-only tools are disabled remotely**: `request_open_secret`, `secret_request_status`, and `show_learning_card` are hidden from `tools/list` and rejected on `tools/call`. `secret` and `secretfile` content remains blocked in the vault core.
