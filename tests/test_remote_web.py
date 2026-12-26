"""Integration tests for the hardened remote Web UI mounted on RemoteMCPServer."""

from __future__ import annotations

import asyncio
import json
import os
import tempfile
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from vault.api.client import VaultClient
from vault.api.mcp_http import RemoteMCPServer
from vault.api.remote_auth import RemoteAuthStore
from vault.api.service import Service
from vault.api.socket_server import VaultSocketServer
from vault.core.session import VaultSession
from vault.core.totp import TotpSpec, code_for
from vault.tui.app import VaultTUIApp
from vault.web.auth import LoginThrottle


class RemoteWebUITest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="sv-remote-web-test-")
        self._orig_env = {
            k: os.environ.get(k)
            for k in ("XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME", "XDG_RUNTIME_DIR")
        }
        base = Path(self._tmp.name)
        os.environ["XDG_CONFIG_HOME"] = str(base / "config")
        os.environ["XDG_DATA_HOME"] = str(base / "data")
        os.environ["XDG_STATE_HOME"] = str(base / "state")
        os.environ["XDG_RUNTIME_DIR"] = str(base / "run")

        self.auth_path = base / "config" / "secure-vault" / "remote_auth.json"
        self.session = VaultSession.create(base / "vault", "vault-master-pass")
        self.session.write_file("/hello.md", b"# Hello\nnormal body", source="ui", sensitivity="normal")
        self.session.write_file("/pw.md", b"TOP-SECRET-PASSWORD", source="ui", sensitivity="secretfile")
        self.session.write_file("/sec.md", b"SECRET-NOTE", source="ui", sensitivity="secret")
        self.service = Service(self.session)
        self.auth = RemoteAuthStore(self.auth_path)
        self.throttle = LoginThrottle(threshold=3, base_seconds=0.01, sleep=lambda _s: None)
        self.server = RemoteMCPServer(
            self.service,
            host="127.0.0.1",
            port=0,
            enable_profile=True,
            auth_store=self.auth,
            throttle=self.throttle,
        )
        self.server.start()
        self.base_url = f"http://127.0.0.1:{self.server.port}"

    def tearDown(self) -> None:
        self.server.stop()
        self.session.close()
        for k, v in self._orig_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self._tmp.cleanup()

    def _req(
        self,
        method: str,
        path: str,
        *,
        body: dict | None = None,
        headers: dict[str, str] | None = None,
    ) -> tuple[int, dict[str, str], bytes]:
        hdrs = dict(headers or {})
        data = None
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            hdrs.setdefault("Content-Type", "application/json")
        req = urllib.request.Request(self.base_url + path, data=data, method=method, headers=hdrs)
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return resp.status, dict(resp.headers.items()), resp.read()
        except urllib.error.HTTPError as err:
            return err.code, dict(err.headers.items()), err.read()

    def test_disabled_by_default_and_requires_password(self) -> None:
        st, _, _ = self._req("GET", "/")
        self.assertEqual(st, 404)
        with self.assertRaises(ValueError):
            self.auth.set_web_enabled(True)

    def test_live_enable_totp_auth_secret_blocking_and_logout(self) -> None:
        # Configure from a separate RemoteAuthStore instance (simulating `sv tui`)
        external = RemoteAuthStore(self.auth_path)
        external.set_web_password("strong-web-pass")
        gen = external.generate_web_totp()
        now = time.time()
        valid_code, _ = code_for(TotpSpec(secret=gen["secret"]), at=now)
        with self.assertRaises(ValueError):
            external.enable_web_totp(gen["secret"], "000000", at=now)
        external.enable_web_totp(gen["secret"], valid_code, at=now)
        external.set_web_enabled(True)

        # Live on running server with NO restart:
        st, hdrs, raw = self._req("GET", "/")
        self.assertEqual(st, 200)
        self.assertIn(b"otp-input", raw)
        self.assertNotIn("Access-Control-Allow-Origin", hdrs)

        st, _, raw = self._req("GET", "/api/session/web-config")
        self.assertEqual(st, 200)
        cfg = json.loads(raw)
        self.assertTrue(cfg["remote_web"])
        self.assertTrue(cfg["totp_required"])
        self.assertFalse(cfg["vault_locked"])

        # Dangerous local routes must be 403 even from 127.0.0.1
        for method, p in (
            ("POST", "/api/session/claim"),
            ("POST", "/api/session/login"),
            ("POST", "/api/session/unlock"),
            ("GET", "/api/session/quick-unlock"),
            ("GET", "/api/autofill/status"),
        ):
            st, _, _ = self._req(method, p, headers={"X-Vault-Claim": "1"})
            self.assertEqual(st, 403, f"expected 403 on {method} {p}")

        # Login failures
        st, _, raw = self._req("POST", "/api/session/web-login", body={"password": "wrong"})
        self.assertEqual(st, 401)
        self.assertEqual(json.loads(raw)["error"]["details"]["reason"], "bad_password")

        st, _, raw = self._req("POST", "/api/session/web-login", body={"password": "strong-web-pass"})
        self.assertEqual(st, 401)
        self.assertEqual(json.loads(raw)["error"]["details"]["reason"], "otp_required")

        st, _, raw = self._req(
            "POST", "/api/session/web-login", body={"password": "strong-web-pass", "otp": "000000"}
        )
        self.assertEqual(st, 401)
        self.assertEqual(json.loads(raw)["error"]["details"]["reason"], "bad_otp")

        # Valid password + TOTP succeeds
        fresh_code, _ = code_for(TotpSpec(secret=gen["secret"]), at=time.time())
        st, _, raw = self._req(
            "POST",
            "/api/session/web-login",
            body={"password": "strong-web-pass", "otp": fresh_code},
        )
        self.assertEqual(st, 200)
        web_tok = json.loads(raw)["token"]
        self.assertTrue(web_tok.startswith("svw_"))

        # Replay of the exact same TOTP step is rejected
        st, _, raw = self._req(
            "POST",
            "/api/session/web-login",
            body={"password": "strong-web-pass", "otp": fresh_code},
        )
        self.assertEqual(st, 401)
        self.assertEqual(json.loads(raw)["error"]["details"]["reason"], "bad_otp")

        # Token isolation: MCP Bearer rejected on Web API; Web token rejected on /mcp
        _, mcp_tok = external.create_token("hermes")
        st, _, _ = self._req("GET", "/api/session", headers={"X-Vault-Token": mcp_tok})
        self.assertEqual(st, 401)
        st, _, _ = self._req(
            "POST",
            "/mcp",
            body={"jsonrpc": "2.0", "id": 1, "method": "ping"},
            headers={"Authorization": f"Bearer {web_tok}"},
        )
        self.assertEqual(st, 401)

        # Normal note works
        wh = {"X-Vault-Token": web_tok}
        st, _, raw = self._req("GET", "/api/session", headers=wh)
        self.assertEqual(st, 200)
        self.assertFalse(json.loads(raw)["locked"])

        st, _, raw = self._req(
            "POST",
            "/api/call",
            body={"method": "vault.read_file", "params": {"path": "/hello.md"}},
            headers=wh,
        )
        self.assertEqual(st, 200)
        self.assertIn("normal body", json.loads(raw)["result"]["content"])

        st, _, raw = self._req("GET", "/api/raw?path=" + urllib.parse.quote("/hello.md"), headers=wh)
        self.assertEqual(st, 200)
        self.assertIn(b"normal body", raw)

        # Secrets and secretfiles are completely blocked
        for sec_path in ("/pw.md", "/sec.md"):
            st, _, raw = self._req(
                "POST",
                "/api/call",
                body={"method": "vault.read_file", "params": {"path": sec_path}},
                headers=wh,
            )
            data = json.loads(raw)
            self.assertFalse(data["ok"])
            self.assertEqual(data["error"]["message"], "native_only")

            st, _, _ = self._req("GET", "/api/raw?path=" + urllib.parse.quote(sec_path), headers=wh)
            self.assertEqual(st, 403)
            st, _, _ = self._req("GET", "/api/blob?path=" + urllib.parse.quote(sec_path), headers=wh)
            self.assertEqual(st, 403)

        for blocked_method in ("vault.read_secret", "vault.request_open_secret", "vault.pending_requests"):
            st, _, raw = self._req(
                "POST",
                "/api/call",
                body={"method": blocked_method, "params": {"path": "/pw.md"}},
                headers=wh,
            )
            data = json.loads(raw)
            self.assertFalse(data["ok"])
            self.assertEqual(data["error"]["message"], "remote_secret_blocked")

        # Logout revokes browser session WITHOUT locking the daemon
        st, _, _ = self._req("POST", "/api/session/logout", headers=wh)
        self.assertEqual(st, 200)
        self.assertFalse(self.session.is_locked)
        st, _, _ = self._req("GET", "/api/session", headers=wh)
        self.assertEqual(st, 401)

        # Disabling live turns / back into 404 immediately
        external.set_web_enabled(False)
        st, _, _ = self._req("GET", "/")
        self.assertEqual(st, 404)

    def test_i18n_keys_match(self) -> None:
        root = Path(__file__).resolve().parents[1] / "i18n"
        fa = json.loads((root / "fa.json").read_text(encoding="utf-8"))
        en = json.loads((root / "en.json").read_text(encoding="utf-8"))
        self.assertEqual(set(fa.keys()), set(en.keys()))

    def test_tui_web_tab_renders(self) -> None:
        sock = VaultSocketServer(
            self.service,
            runtime_dir=Path(os.environ["XDG_RUNTIME_DIR"]) / "secure-vault",
            enable_admin_token=True,
        )
        sock.start()
        try:
            async def _run() -> None:
                client = VaultClient.from_runtime(role="ui")
                app = VaultTUIApp(client=client, auth_store=self.auth)
                async with app.run_test() as pilot:
                    await pilot.pause()
                    card = str(app.query_one("#web-status-card").content)
                    self.assertIn("DISABLED", card)
                    self.assertIn("BLOCKED", card)
                    await pilot.press("q")

            asyncio.run(_run())
        finally:
            sock.stop()


if __name__ == "__main__":
    unittest.main()
