"""Tests for admin.token isolation, CLI (sv), Textual TUI, and headless import purity."""

from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from vault import cli
from vault.api.client import VaultClient
from vault.api.remote_auth import RemoteAuthStore
from vault.api.service import Service
from vault.api.socket_server import ADMIN_TOKEN_FILENAME, TOKENS_FILENAME, VaultSocketServer
from vault.core.session import VaultSession
from vault.tui.app import VaultTUIApp


class CLIAndTUITest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="sv-cli-tui-test-")
        self._orig_env = {
            k: os.environ.get(k)
            for k in (
                "XDG_CONFIG_HOME",
                "XDG_DATA_HOME",
                "XDG_STATE_HOME",
                "XDG_RUNTIME_DIR",
                "SV_PW",
                "SV_OAUTH_PASSWORD",
            )
        }
        base = Path(self._tmp.name)
        os.environ["XDG_CONFIG_HOME"] = str(base / "config")
        os.environ["XDG_DATA_HOME"] = str(base / "data")
        os.environ["XDG_STATE_HOME"] = str(base / "state")
        os.environ["XDG_RUNTIME_DIR"] = str(base / "run")

        self.session = VaultSession.create(base / "vault", "cli-test-pass")
        self.service = Service(self.session)
        self.server = VaultSocketServer(
            self.service,
            runtime_dir=base / "run" / "secure-vault",
            enable_admin_token=True,
        )
        self.server.start()

    def tearDown(self) -> None:
        self.server.stop()
        self.session.close()
        for k, v in self._orig_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self._tmp.cleanup()

    def test_admin_token_keeps_tokens_json_mcp_only(self) -> None:
        rundir = Path(os.environ["XDG_RUNTIME_DIR"]) / "secure-vault"
        mcp_data = json.loads((rundir / TOKENS_FILENAME).read_text(encoding="utf-8"))
        self.assertEqual(set(mcp_data.keys()), {"mcp", "created_at"})
        self.assertEqual((rundir / TOKENS_FILENAME).stat().st_mode & 0o777, 0o600)

        admin_path = rundir / ADMIN_TOKEN_FILENAME
        self.assertTrue(admin_path.exists())
        self.assertEqual(admin_path.stat().st_mode & 0o777, 0o600)
        admin_data = json.loads(admin_path.read_text(encoding="utf-8"))
        self.assertIn("ui", admin_data)

    def test_cli_lock_unlock_status_token_oauth(self) -> None:
        self.assertEqual(cli.main(["lock"]), 0)
        self.assertTrue(self.session.is_locked)

        os.environ["SV_PW"] = "cli-test-pass"
        self.assertEqual(cli.main(["unlock"]), 0)
        self.assertFalse(self.session.is_locked)

        self.assertEqual(cli.main(["status", "--json"]), 0)
        self.assertEqual(cli.main(["token", "create", "hermes", "--json"]), 0)
        self.assertEqual(cli.main(["token", "list"]), 0)

        os.environ["SV_OAUTH_PASSWORD"] = "oauth-admin-123"
        self.assertEqual(cli.main(["oauth", "set-password"]), 0)
        self.assertEqual(cli.main(["oauth", "clients"]), 0)

    def test_textual_tui_headless_pilot(self) -> None:
        async def _run() -> None:
            client = VaultClient.from_runtime(role="ui")
            auth = RemoteAuthStore()
            auth.create_token("antigravity")
            app = VaultTUIApp(client=client, auth_store=auth)
            async with app.run_test() as pilot:
                await pilot.pause()
                dash_lock = str(app.query_one("#dash-lock").content)
                self.assertIn("UNLOCKED", dash_lock)
                await pilot.press("r")
                await pilot.pause()
                await pilot.press("q")

        asyncio.run(_run())

    def test_headless_imports_do_not_load_pyside6(self) -> None:
        cmd = [
            sys.executable,
            "-c",
            (
                "import sys, vault.daemon, vault.cli, vault.api.mcp_http, "
                "vault.api.profile_mcp, vault.core.auto_sync; "
                "assert 'PySide6' not in sys.modules, 'PySide6 leaked!'; "
                "print('HEADLESS_IMPORT_OK')"
            ),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=True)
        self.assertIn("HEADLESS_IMPORT_OK", res.stdout)


if __name__ == "__main__":
    unittest.main()
