"""The desktop shell's in-process API (SPEC/03 §0).

No Qt and no web view here: these tests pin the contract the page relies on — the same
``/api/call`` envelope the standalone server produces, ``source="shell"`` in the access log, and
the hard rule that secret levels are refused to the page (the native viewer owns them).
"""

from __future__ import annotations

import json
import unittest
from pathlib import Path

from support import REPO_ROOT, tmp_vault
from vault.api.service import Service
from vault.shell.localapi import LocalAPI, LocalAuth, SHELL_TOKEN

WEBUI_DIR = REPO_ROOT / "src" / "vault" / "webui"


class LocalAuthTest(unittest.TestCase):
    """The in-process token is a formality, but it must still not accept a wrong one."""

    def test_accepts_the_shell_token(self) -> None:
        self.assertTrue(LocalAuth().check(SHELL_TOKEN))

    def test_rejects_an_unknown_token(self) -> None:
        self.assertFalse(LocalAuth().check("not-the-token"))


class LocalAPITest(unittest.TestCase):
    """The transport the embedded page talks to."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.write_file("notes/hello.md", b"# Hello\n\nalpha world\n")
        self.session.write_file("secrets/key.txt", b"token=alpha-secret")
        self.session.set_sensitivity("secrets/key.txt", "secretfile")
        self.service = Service(self.session)
        self.api = LocalAPI(self.service)

    def call(self, method: str, **params) -> dict:
        """POST /api/call and return the decoded envelope."""
        response = self.api.post("/api/call", {"method": method, "params": params})
        self.assertEqual(response.status, 200)
        return json.loads(response.body.decode("utf-8"))

    def test_list_folder_matches_the_web_envelope(self) -> None:
        data = self.call("vault.list_folder", path="/")
        self.assertTrue(data["ok"])
        names = [entry["name"] for entry in data["result"]["entries"]]
        self.assertIn("notes", names)

    def test_write_round_trips(self) -> None:
        data = self.call("vault.write_file", path="/notes/new.md", content="# new")
        self.assertTrue(data["ok"])
        self.assertEqual(self.session.read_file("notes/new.md"), b"# new")

    def test_access_log_names_the_shell(self) -> None:
        """Rows written by the shell's API carry its source (allow rows stay role ``ui``)."""
        self.call("vault.read_file", path="/secrets/key.txt")   # a refuse row from WebAPI
        rows = self.session.access_log(limit=20, source="shell")
        self.assertTrue(rows)
        self.assertEqual(rows[0]["outcome"], "deny")
        self.assertTrue(str(rows[0]["session"]).startswith("shell-"))
        self.call("vault.list_folder", path="/")
        allowed = [row for row in self.session.access_log(limit=20)
                   if row["tool"] == "vault.list_folder"]
        self.assertTrue(allowed)
        self.assertEqual(allowed[0]["role"], "ui")

    def test_secretfile_is_refused_to_the_page(self) -> None:
        data = self.call("vault.read_file", path="/secrets/key.txt")
        self.assertFalse(data["ok"])
        self.assertEqual(data["error"]["code"], "PERMISSION_DENIED")
        self.assertTrue(data["error"]["details"]["native_only"])
        self.assertEqual(data["error"]["details"]["sensitivity"], "secretfile")

    def test_secretfile_read_secret_is_refused_even_with_an_approval(self) -> None:
        self.session._grant_secret_display("secrets/key.txt")
        data = self.call("vault.read_secret", path="/secrets/key.txt")
        self.assertFalse(data["ok"])
        self.assertTrue(data["error"]["details"]["native_only"])

    def test_normal_note_is_returned(self) -> None:
        data = self.call("vault.read_file", path="/notes/hello.md")
        self.assertTrue(data["ok"])
        self.assertIn("alpha world", data["result"]["content"])

    def test_unknown_endpoint_is_a_404(self) -> None:
        response = self.api.post("/api/nope", {})
        self.assertEqual(response.status, 404)

    def test_events_reach_the_listener(self) -> None:
        seen: list[dict] = []
        self.api.events.listener = seen.append
        self.call("vault.write_file", path="/notes/x.md", content="x")
        self.assertTrue(any(event.get("event") == "data_changed" for event in seen))


class ShellSpaTest(unittest.TestCase):
    """The page knows how to behave inside the shell."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        cls.shell = (WEBUI_DIR / "shell.js").read_text(encoding="utf-8")
        cls.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")

    def test_the_transport_switches_on_the_shell_flag(self) -> None:
        self.assertIn("window.__VAULT_SHELL__", self.js)
        self.assertIn("window.vaultShell.post", self.js)

    def test_the_bootstrap_creates_the_bridge(self) -> None:
        self.assertIn("__vaultBridgeReady", self.shell)
        self.assertIn('"/vendor/qwebchannel.js"', self.shell)
        self.assertIn("window.__vaultShellEvent", self.shell)

    def test_the_native_open_precedes_any_read(self) -> None:
        self.assertIn('vaultShell.native("open"', self.js)

    def test_the_native_viewer_message_exists_in_both_catalogues(self) -> None:
        for name in ("fa.json", "en.json"):
            catalogue = json.loads((REPO_ROOT / "i18n" / name).read_text(encoding="utf-8"))
            self.assertIn("web.secret_native_only", catalogue)

    def test_the_settings_button_is_hidden_until_the_shell_says_so(self) -> None:
        self.assertIn('id="btn-settings"', self.html)
        self.assertIn('btn-settings', self.js)

    def test_remote_web_config_short_circuits_in_shell(self) -> None:
        """The desktop shell must never hang waiting on /api/session/web-config."""
        block = self.js.split("function loadRemoteWebConfig()", 1)[1].split("function applyRemoteLoginUi()", 1)[0]
        self.assertIn("if (window.__VAULT_SHELL__)", block)
        self.assertIn("return Promise.resolve(null);", block)
        api_py = (REPO_ROOT / "src" / "vault" / "shell" / "localapi.py").read_text(encoding="utf-8")
        self.assertIn('"/api/session/web-config"', api_py)
        self.assertIn('"remote_web": False', api_py)


class ShellEntryTest(unittest.TestCase):
    """``python -m vault`` builds the shell unless the user asks for the old window."""

    def test_gui_defaults_to_the_shell(self) -> None:
        source = (REPO_ROOT / "src" / "vault" / "gui.py").read_text(encoding="utf-8")
        self.assertIn('"--classic"', source)
        self.assertIn('ui_mode="classic" if args.classic else "shell"', source)
        self.assertIn("register_scheme()", source)

    def test_no_web_server_in_shell_mode(self) -> None:
        source = (REPO_ROOT / "src" / "vault" / "ui" / "app.py").read_text(encoding="utf-8")
        self.assertIn('if self.ui_mode == "classic":', source)


if __name__ == "__main__":  # pragma: no cover
    unittest.main()
