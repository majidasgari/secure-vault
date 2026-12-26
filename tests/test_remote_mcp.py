"""Integration tests for Remote MCP Streamable HTTP, OAuth 2.1 (PKCE + DCR), Bearer & profile."""

from __future__ import annotations

import base64
import hashlib
import json
import os
import tempfile
import unittest
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from vault.api.mcp_http import RemoteMCPServer
from vault.api.mcp_server import DESKTOP_ONLY_TOOLS
from vault.api.remote_auth import RemoteAuthStore
from vault.api.service import Service
from vault.core.session import VaultSession
from vault.web.auth import LoginThrottle


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class RemoteMCPTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="sv-remote-mcp-test-")
        self._orig_env = {
            k: os.environ.get(k)
            for k in ("XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME", "XDG_RUNTIME_DIR")
        }
        base = Path(self._tmp.name)
        os.environ["XDG_CONFIG_HOME"] = str(base / "config")
        os.environ["XDG_DATA_HOME"] = str(base / "data")
        os.environ["XDG_STATE_HOME"] = str(base / "state")
        os.environ["XDG_RUNTIME_DIR"] = str(base / "run")

        self.session = VaultSession.create(base / "vault", "vault-password-123")
        self.session.write_file("/public.md", b"hello public", source="ui", sensitivity="normal")
        self.session.write_file(
            "/secret_pw.md", b"super-secret-value", source="ui", sensitivity="secretfile"
        )
        self.service = Service(self.session)
        self.auth = RemoteAuthStore(base / "config" / "secure-vault" / "remote_auth.json")
        self.auth.set_admin_password("admin-pass-123")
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
        self.opener = urllib.request.build_opener(_NoRedirect)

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
        body: bytes | None = None,
        headers: dict[str, str] | None = None,
    ) -> tuple[int, dict[str, str], bytes]:
        req = urllib.request.Request(
            self.base_url + path, data=body, method=method, headers=headers or {}
        )
        try:
            with self.opener.open(req, timeout=10) as resp:
                return resp.status, dict(resp.headers.items()), resp.read()
        except urllib.error.HTTPError as err:
            return err.code, dict(err.headers.items()), err.read()

    def _mcp(self, path: str, token: str, payload: dict) -> tuple[int, dict]:
        status, _, raw = self._req(
            "POST",
            path,
            body=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
                "Accept": "application/json, text/event-stream",
            },
        )
        return status, json.loads(raw.decode("utf-8"))

    def test_health_and_discovery(self) -> None:
        st, _, raw = self._req("GET", "/healthz")
        self.assertEqual(st, 200)
        data = json.loads(raw)
        self.assertTrue(data["ok"])
        self.assertIn("/mcp", data["endpoints"])
        self.assertIn("/mcp/profile", data["endpoints"])

        st, hdrs, _ = self._req(
            "POST", "/mcp", body=b"{}", headers={"Content-Type": "application/json"}
        )
        self.assertEqual(st, 401)
        self.assertIn("resource_metadata=", hdrs.get("WWW-Authenticate", ""))

        st, _, raw = self._req("GET", "/.well-known/oauth-authorization-server")
        self.assertEqual(st, 200)
        meta = json.loads(raw)
        self.assertIn("S256", meta["code_challenge_methods_supported"])

    def test_bearer_headless_and_scoping(self) -> None:
        rec, raw_tok = self.auth.create_token("hermes")
        st, resp = self._mcp("/mcp", raw_tok, {"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
        self.assertEqual(st, 200)
        names = {t["name"] for t in resp["result"]["tools"]}
        for desktop_tool in DESKTOP_ONLY_TOOLS:
            self.assertNotIn(desktop_tool, names)

        # Calling a desktop-only tool fails with INVALID_PARAMS.
        st, resp = self._mcp(
            "/mcp",
            raw_tok,
            {
                "jsonrpc": "2.0",
                "id": 2,
                "method": "tools/call",
                "params": {"name": "request_open_secret", "arguments": {"path": "/secret_pw.md"}},
            },
        )
        self.assertEqual(resp["error"]["code"], -32602)

        # Reading secretfile content is denied.
        st, resp = self._mcp(
            "/mcp",
            raw_tok,
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {"name": "read_file", "arguments": {"path": "/secret_pw.md"}},
            },
        )
        self.assertTrue(resp["result"]["isError"])

        # Reading normal file succeeds and attributes source=mcp:hermes in access_log.
        st, resp = self._mcp(
            "/mcp",
            raw_tok,
            {
                "jsonrpc": "2.0",
                "id": 4,
                "method": "tools/call",
                "params": {"name": "read_file", "arguments": {"path": "/public.md"}},
            },
        )
        self.assertFalse(resp["result"]["isError"])
        self.assertEqual(resp["result"]["structuredContent"]["content"], "hello public")

        log_rows = self.session.index.access_log(source="mcp")
        self.assertTrue(any(r["source"] == "mcp:hermes" for r in log_rows))

        # Scoped token: read_only + hide_secrets.
        _, scoped_tok = self.auth.create_token("gemini-ro", read_only=True, hide_secrets=True)
        _, listing = self._mcp(
            "/mcp",
            scoped_tok,
            {
                "jsonrpc": "2.0",
                "id": 5,
                "method": "tools/call",
                "params": {"name": "list_folder", "arguments": {"path": "/"}},
            },
        )
        entry_names = [e["name"] for e in listing["result"]["structuredContent"]["entries"]]
        self.assertIn("public.md", entry_names)
        self.assertNotIn("secret_pw.md", entry_names)

        _, wr = self._mcp(
            "/mcp",
            scoped_tok,
            {
                "jsonrpc": "2.0",
                "id": 6,
                "method": "tools/call",
                "params": {
                    "name": "write_file",
                    "arguments": {"path": "/blocked.md", "content": "nope"},
                },
            },
        )
        self.assertTrue(wr["result"]["isError"])

        # Revocation blocks subsequent calls.
        self.assertTrue(self.auth.revoke_token(rec["id"]))
        st, _, _ = self._req(
            "POST",
            "/mcp",
            body=json.dumps({"jsonrpc": "2.0", "id": 7, "method": "ping"}).encode(),
            headers={"Authorization": f"Bearer {raw_tok}", "Content-Type": "application/json"},
        )
        self.assertEqual(st, 401)

    def test_oauth_dcr_pkce_refresh_and_profile(self) -> None:
        # 1. Dynamic Client Registration
        st, _, raw = self._req(
            "POST",
            "/oauth/register",
            body=json.dumps(
                {
                    "client_name": "ChatGPT",
                    "redirect_uris": ["https://chatgpt.com/connector/oauth/cb"],
                    "token_endpoint_auth_method": "none",
                }
            ).encode(),
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(st, 201)
        client_id = json.loads(raw)["client_id"]

        # 2. PKCE challenge
        verifier = "v" * 48
        challenge = (
            base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest())
            .rstrip(b"=")
            .decode("ascii")
        )
        qs = urllib.parse.urlencode(
            {
                "client_id": client_id,
                "redirect_uri": "https://chatgpt.com/connector/oauth/cb",
                "response_type": "code",
                "code_challenge": challenge,
                "code_challenge_method": "S256",
                "state": "xyz",
            }
        )
        st, _, html_body = self._req("GET", f"/oauth/authorize?{qs}")
        self.assertEqual(st, 200)
        html_text = html_body.decode("utf-8")
        marker = 'name="csrf" value="'
        csrf = html_text.split(marker, 1)[1].split('"', 1)[0]

        # 3. Wrong password returns 401
        bad_form = urllib.parse.urlencode(
            {
                "csrf": csrf,
                "client_id": client_id,
                "redirect_uri": "https://chatgpt.com/connector/oauth/cb",
                "code_challenge": challenge,
                "code_challenge_method": "S256",
                "state": "xyz",
                "password": "wrong",
                "decision": "allow",
            }
        ).encode()
        st, _, html_body = self._req(
            "POST",
            "/oauth/authorize",
            body=bad_form,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        self.assertEqual(st, 401)
        csrf2 = html_body.decode("utf-8").split(marker, 1)[1].split('"', 1)[0]

        # 4. Correct password redirects with code + state
        good_form = urllib.parse.urlencode(
            {
                "csrf": csrf2,
                "client_id": client_id,
                "redirect_uri": "https://chatgpt.com/connector/oauth/cb",
                "code_challenge": challenge,
                "code_challenge_method": "S256",
                "state": "xyz",
                "password": "admin-pass-123",
                "decision": "allow",
            }
        ).encode()
        st, hdrs, _ = self._req(
            "POST",
            "/oauth/authorize",
            body=good_form,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        self.assertEqual(st, 302)
        loc_q = urllib.parse.parse_qs(urllib.parse.urlsplit(hdrs["Location"]).query)
        self.assertEqual(loc_q["state"][0], "xyz")
        code = loc_q["code"][0]

        # 5. Token exchange with valid PKCE verifier
        tok_form = urllib.parse.urlencode(
            {
                "grant_type": "authorization_code",
                "code": code,
                "client_id": client_id,
                "redirect_uri": "https://chatgpt.com/connector/oauth/cb",
                "code_verifier": verifier,
            }
        ).encode()
        st, _, raw = self._req(
            "POST",
            "/oauth/token",
            body=tok_form,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        self.assertEqual(st, 200)
        tokens = json.loads(raw)
        access = tokens["access_token"]
        refresh = tokens["refresh_token"]

        # 6. Call /mcp/profile with OAuth token
        st, wr = self._mcp(
            "/mcp/profile",
            access,
            {
                "jsonrpc": "2.0",
                "id": 10,
                "method": "tools/call",
                "params": {
                    "name": "write_section",
                    "arguments": {
                        "side": "max_auto_bio",
                        "file": "01_test",
                        "content": "hello profile world",
                    },
                },
            },
        )
        self.assertEqual(st, 200)
        self.assertFalse(wr["result"]["isError"])

        st, rd = self._mcp(
            "/mcp/profile",
            access,
            {
                "jsonrpc": "2.0",
                "id": 11,
                "method": "tools/call",
                "params": {
                    "name": "read_section",
                    "arguments": {"side": "max_auto_bio", "file": "01"},
                },
            },
        )
        self.assertEqual(st, 200)
        self.assertEqual(rd["result"]["structuredContent"]["content"], "hello profile world")

        # 7. Refresh token rotation
        ref_form = urllib.parse.urlencode(
            {
                "grant_type": "refresh_token",
                "refresh_token": refresh,
                "client_id": client_id,
            }
        ).encode()
        st, _, raw = self._req(
            "POST",
            "/oauth/token",
            body=ref_form,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        self.assertEqual(st, 200)
        new_access = json.loads(raw)["access_token"]

        # 8. Revoke client invalidates tokens
        self.assertTrue(self.auth.revoke_oauth_client(client_id))
        st, _, _ = self._req(
            "POST",
            "/mcp",
            body=json.dumps({"jsonrpc": "2.0", "id": 12, "method": "ping"}).encode(),
            headers={"Authorization": f"Bearer {new_access}", "Content-Type": "application/json"},
        )
        self.assertEqual(st, 401)

    def test_gemini_wildcard_redirect_and_confidential_no_pkce(self) -> None:
        # Register a confidential client with Gemini's wildcard redirect URI
        reg = self.auth.register_oauth_client(
            {
                "client_name": "Gemini",
                "redirect_uris": [
                    "https://oauth-redirect.googleusercontent.com/r/*",
                    "https://vertexaisearch.cloud.google.com/oauth-redirect",
                ],
                "token_endpoint_auth_method": "client_secret_post",
            }
        )
        cid = reg["client_id"]
        csec = reg["client_secret"]
        dynamic_cb = "https://oauth-redirect.googleusercontent.com/r/user_bound_custom_mcp-123"

        # Unrelated host must still be rejected
        bad_qs = urllib.parse.urlencode(
            {
                "client_id": cid,
                "redirect_uri": "https://evil.example.com/r/123",
                "response_type": "code",
            }
        )
        st, _, _ = self._req("GET", f"/oauth/authorize?{bad_qs}")
        self.assertEqual(st, 400)

        # Public client without PKCE must still be rejected
        pub = self.auth.register_oauth_client(
            {
                "client_name": "PublicNoPkce",
                "redirect_uris": ["https://oauth-redirect.googleusercontent.com/r/*"],
                "token_endpoint_auth_method": "none",
            }
        )
        pub_qs = urllib.parse.urlencode(
            {"client_id": pub["client_id"], "redirect_uri": dynamic_cb, "response_type": "code"}
        )
        st, _, _ = self._req("GET", f"/oauth/authorize?{pub_qs}")
        self.assertEqual(st, 400)

        # Confidential Gemini client without PKCE succeeds with dynamic callback URI
        qs = urllib.parse.urlencode(
            {
                "client_id": cid,
                "redirect_uri": dynamic_cb,
                "response_type": "code",
                "state": "gem1",
            }
        )
        st, _, html_body = self._req("GET", f"/oauth/authorize?{qs}")
        self.assertEqual(st, 200)
        marker = 'name="csrf" value="'
        csrf = html_body.decode("utf-8").split(marker, 1)[1].split('"', 1)[0]

        form = urllib.parse.urlencode(
            {
                "csrf": csrf,
                "client_id": cid,
                "redirect_uri": dynamic_cb,
                "state": "gem1",
                "password": "admin-pass-123",
                "decision": "allow",
            }
        ).encode()
        st, hdrs, _ = self._req(
            "POST",
            "/oauth/authorize",
            body=form,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        self.assertEqual(st, 302)
        loc_q = urllib.parse.parse_qs(urllib.parse.urlsplit(hdrs["Location"]).query)
        self.assertEqual(loc_q["state"][0], "gem1")
        code = loc_q["code"][0]

        # Wrong secret fails
        bad_tok = urllib.parse.urlencode(
            {
                "grant_type": "authorization_code",
                "code": code,
                "client_id": cid,
                "client_secret": "wrong",
                "redirect_uri": dynamic_cb,
            }
        ).encode()
        st, _, _ = self._req(
            "POST",
            "/oauth/token",
            body=bad_tok,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        self.assertEqual(st, 401)

        # Valid secret succeeds
        good_tok = urllib.parse.urlencode(
            {
                "grant_type": "authorization_code",
                "code": code,
                "client_id": cid,
                "client_secret": csec,
                "redirect_uri": dynamic_cb,
            }
        ).encode()
        st, _, raw = self._req(
            "POST",
            "/oauth/token",
            body=good_tok,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        self.assertEqual(st, 200)
        self.assertTrue(json.loads(raw)["access_token"].startswith("sva_"))

    def test_chat_tools_available_and_scoped_remote(self) -> None:
        _, rw_tok = self.auth.create_token("rw-agent", read_only=False)
        _, ro_tok = self.auth.create_token("ro-agent", read_only=True)

        # Read-only token sees read tools but not write tools.
        st, resp = self._mcp("/mcp", ro_tok, {"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
        self.assertEqual(st, 200)
        ro_names = {t["name"] for t in resp["result"]["tools"]}
        self.assertIn("list_chats", ro_names)
        self.assertIn("get_chat", ro_names)
        self.assertIn("search_chats", ro_names)
        self.assertNotIn("save_chat", ro_names)
        self.assertNotIn("append_chat_messages", ro_names)
        self.assertNotIn("delete_chat", ro_names)
        self.assertNotIn("delete_chats", ro_names)

        # Read-write token can save, search, and read a chat over HTTP.
        st, resp = self._mcp(
            "/mcp",
            rw_tok,
            {
                "jsonrpc": "2.0",
                "id": 2,
                "method": "tools/call",
                "params": {
                    "name": "save_chat",
                    "arguments": {
                        "id": "remote-chat-1",
                        "title": "Remote chat test",
                        "chat_time": "2025-08-01T12:00:00Z",
                        "source": "gemini",
                        "messages": [
                            {"role": "user", "content": "hello remote"},
                            {"role": "assistant", "content": "hi back", "thinking": "brief note"},
                        ],
                    },
                },
            },
        )
        self.assertEqual(st, 200)
        self.assertFalse(resp["result"]["isError"])

        st, resp = self._mcp(
            "/mcp",
            ro_tok,
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {"name": "search_chats", "arguments": {"query": "remote"}},
            },
        )
        self.assertEqual(st, 200)
        self.assertEqual(resp["result"]["structuredContent"]["count"], 1)


if __name__ == "__main__":
    unittest.main()
