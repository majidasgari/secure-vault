"""Tests for the web UI (SPEC/07 §6).

Black-box tests against a real :class:`~vault.web.server.WebServer` on a scratch vault
and an ephemeral port, driven with ``http.client``. No browser is needed.
"""

from __future__ import annotations

import http.client
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from support import DEFAULT_PASSWORD, tmp_vault
from vault.api.service import Service
from vault.core import semantics
from vault.web.auth import LoginThrottle
from vault.web.server import WebServer

REPO_ROOT = Path(__file__).resolve().parents[1]
WEBUI_DIR = REPO_ROOT / "src" / "vault" / "webui"

#: A 1x1 PNG, used as a favicon label in the metadata tests.
FAVICON = (
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ"
    "AAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)
I18N_DIR = REPO_ROOT / "i18n"


class _WebTestCase(unittest.TestCase):
    """Shared fixture: a scratch vault, a server on port 0 and an HTTP helper."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.set_semantic_provider(semantics.StubProvider())
        self.service = Service(self.session)
        self.sleeps: list[float] = []
        self.throttle = LoginThrottle(sleep=self.sleeps.append)
        self.server = WebServer(
            self.service,
            host="127.0.0.1",
            port=0,
            runtime_dir=self.session._runtime,
            throttle=self.throttle,
            keepalive=1.0,
        )
        self.server.start()
        self.port = self.server.port
        self.token = self.server.token

    def tearDown(self) -> None:
        self.server.stop()
        self.session.close()

    # ------------------------------------------------------------------ helpers
    def request(
        self,
        method: str,
        path: str,
        *,
        token: str | None | bool = True,
        body: dict | None = None,
        headers: dict[str, str] | None = None,
        timeout: float = 5.0,
    ) -> tuple[int, dict[str, str], bytes]:
        """Perform one HTTP request and return ``(status, headers, body)``."""
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=timeout)
        send_headers = dict(headers or {})
        if token is True:
            send_headers["X-Vault-Token"] = self.token
        elif isinstance(token, str):
            send_headers["X-Vault-Token"] = token
        payload = None
        if body is not None:
            send_headers["Content-Type"] = "application/json"
            payload = json.dumps(body).encode("utf-8")
        try:
            conn.request(method, path, body=payload, headers=send_headers)
            response = conn.getresponse()
            data = response.read()
            return response.status, dict(response.getheaders()), data
        finally:
            conn.close()

    def json_request(self, method: str, path: str, **kwargs) -> tuple[int, dict]:
        """Perform a request and decode the JSON body."""
        status, _headers, body = self.request(method, path, **kwargs)
        try:
            return status, json.loads(body.decode("utf-8"))
        except ValueError:
            self.fail(f"{method} {path} did not return JSON: {body[:200]!r}")

    def call(self, method: str, params: dict | None = None, **kwargs) -> tuple[int, dict]:
        """POST one ``/api/call`` and decode the envelope."""
        return self.json_request(
            "POST", "/api/call", body={"method": method, "params": params or {}}, **kwargs
        )

    def unlock(self) -> None:
        """Unlock the scratch vault through the session endpoint."""
        status, data = self.json_request(
            "POST", "/api/session/unlock", body={"password": DEFAULT_PASSWORD}
        )
        self.assertEqual(status, 200, data)
        self.assertTrue(data.get("ok"))


class StaticTest(_WebTestCase):
    """Static assets are served without a token."""

    def test_index(self) -> None:
        """GET / returns the SPA HTML."""
        status, headers, body = self.request("GET", "/", token=False)
        self.assertEqual(status, 200)
        self.assertIn("text/html", headers["Content-Type"])
        self.assertIn(b"<html", body.lower())

    def test_app_js(self) -> None:
        """GET /static/app.js returns JavaScript."""
        status, headers, _body = self.request("GET", "/static/app.js", token=False)
        self.assertEqual(status, 200)
        self.assertIn("javascript", headers["Content-Type"])

    def test_styles_css(self) -> None:
        """GET /static/styles.css returns CSS."""
        status, headers, _body = self.request("GET", "/static/styles.css", token=False)
        self.assertEqual(status, 200)
        self.assertIn("text/css", headers["Content-Type"])

    def test_unknown_static(self) -> None:
        """An unknown static path is a 404."""
        status, _headers, _body = self.request("GET", "/static/nope.js", token=False)
        self.assertEqual(status, 404)


class AuthTest(_WebTestCase):
    """The token contract (SPEC/07 §2)."""

    def test_no_token(self) -> None:
        """An API call without a token is 401."""
        status, _headers, body = self.request("GET", "/api/session", token=False)
        self.assertEqual(status, 401)
        self.assertEqual(json.loads(body)["error"]["code"], "UNAUTHORIZED")

    def test_wrong_token(self) -> None:
        """A wrong token is 401 and leaves a deny row with source web."""
        status, _headers, body = self.request("GET", "/api/session", token="0" * 64)
        self.assertEqual(status, 401)
        self.assertEqual(json.loads(body)["error"]["code"], "UNAUTHORIZED")
        rows = self.session.access_log(limit=20, source="web")
        self.assertTrue(any(row["outcome"] == "deny" for row in rows))

    def test_query_token_sets_cookie_and_redirects(self) -> None:
        """GET /?token=… sets the cookie and 302-redirects to /."""
        status, headers, _body = self.request(
            "GET", f"/?token={self.token}", token=False
        )
        self.assertEqual(status, 302)
        self.assertEqual(headers.get("Location"), "/")
        self.assertTrue(headers.get("Set-Cookie", "").startswith("vault_token="))
        self.assertIn("HttpOnly", headers.get("Set-Cookie", ""))

    def test_query_token_wrong_is_401(self) -> None:
        """GET /?token=<wrong> does not set a cookie."""
        status, headers, _body = self.request("GET", "/?token=bad", token=False)
        self.assertEqual(status, 401)
        self.assertNotIn("Set-Cookie", headers)

    def test_login_sets_cookie(self) -> None:
        """POST /api/session/login with the right token succeeds."""
        status, headers, body = self.request(
            "POST", "/api/session/login", token=False, body={"token": self.token}
        )
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body), {"ok": True})
        self.assertTrue(headers.get("Set-Cookie", "").startswith("vault_token="))

    def test_login_wrong_token(self) -> None:
        """POST /api/session/login with a wrong token is 401."""
        status, _headers, body = self.request(
            "POST", "/api/session/login", token=False, body={"token": "nope"}
        )
        self.assertEqual(status, 401)
        self.assertEqual(json.loads(body)["error"]["code"], "UNAUTHORIZED")

    def test_cookie_alone_does_not_authorise(self) -> None:
        """The cookie alone must never authorise an API call (CSRF defence)."""
        status, _headers, body = self.request(
            "GET",
            "/api/session",
            token=False,
            headers={"Cookie": f"vault_token={self.token}"},
        )
        self.assertEqual(status, 401)
        self.assertEqual(json.loads(body)["error"]["code"], "UNAUTHORIZED")

    def test_api_no_store(self) -> None:
        """Every API response is ``Cache-Control: no-store``."""
        status, headers, _body = self.request("GET", "/api/session")
        self.assertEqual(status, 200)
        self.assertEqual(headers.get("Cache-Control"), "no-store")


class SessionTest(_WebTestCase):
    """The session snapshot and unlock/lock flow."""

    def test_session_locked_hides_counts(self) -> None:
        """While locked the snapshot reports locked and no counts."""
        self.json_request("POST", "/api/session/lock")
        status, data = self.json_request("GET", "/api/session")
        self.assertEqual(status, 200)
        self.assertTrue(data["locked"])
        self.assertIsNone(data["counts"])
        self.assertIn("version", data)
        self.assertIn("ui", data)

    def test_unlock_wrong_password_and_throttle(self) -> None:
        """A wrong password is 401 bad_password, logs a deny and throttles at 5."""
        for attempt in range(5):
            status, data = self.json_request(
                "POST", "/api/session/unlock", body={"password": "wrong"}
            )
            self.assertEqual(status, 401)
            self.assertEqual(data["error"]["code"], "UNAUTHORIZED")
            self.assertEqual(data["error"]["details"]["reason"], "bad_password")
            if attempt < 4:
                self.assertEqual(self.sleeps, [])
        self.assertTrue(self.throttle.is_throttled("127.0.0.1"))
        self.assertEqual(self.sleeps, [5.0])
        rows = self.session.access_log(limit=50, source="web")
        denied = [
            row
            for row in rows
            if row["tool"] == "vault.unlock" and row["outcome"] == "deny"
        ]
        self.assertEqual(len(denied), 5)
        self.assertTrue(all(row["code"] == "UNAUTHORIZED" for row in denied))
        # The password must never appear in the access log.
        for row in rows:
            self.assertNotIn("wrong", json.dumps(row, ensure_ascii=False))

    def test_unlock_success_resets_throttle(self) -> None:
        """The right password unlocks and clears the failure counter."""
        for _ in range(5):
            self.json_request(
                "POST", "/api/session/unlock", body={"password": "wrong"}
            )
        self.unlock()
        self.assertFalse(self.throttle.is_throttled("127.0.0.1"))
        status, data = self.json_request("GET", "/api/session")
        self.assertEqual(status, 200)
        self.assertFalse(data["locked"])
        self.assertIsNotNone(data["counts"])

    def test_lock(self) -> None:
        """POST /api/session/lock locks the vault."""
        self.unlock()
        status, data = self.json_request("POST", "/api/session/lock")
        self.assertEqual(status, 200)
        self.assertTrue(data["locked"])
        status, session = self.json_request("GET", "/api/session")
        self.assertTrue(session["locked"])


class CallTest(_WebTestCase):
    """The ``/api/call`` round-trip and its allow-list."""

    def setUp(self) -> None:
        super().setUp()
        self.unlock()

    def test_round_trip(self) -> None:
        """The documented methods work through /api/call with role ui."""
        status, data = self.call(
            "vault.write_file", {"path": "/notes/a.md", "content": "alpha beta"}
        )
        self.assertEqual(status, 200, data)
        self.assertTrue(data["result"]["created"])

        status, data = self.call("vault.list_folder", {"path": "/"})
        names = [entry["name"] for entry in data["result"]["entries"]]
        self.assertIn("notes", names)

        status, data = self.call("vault.read_file", {"path": "/notes/a.md"})
        self.assertEqual(data["result"]["content"], "alpha beta")

        status, data = self.call(
            "vault.write_lines",
            {"path": "/notes/a.md", "text": "gamma", "mode": "append"},
        )
        self.assertIn("lines", data["result"])

        status, data = self.call("vault.mkdir", {"path": "/notes/sub"})
        self.assertTrue(data["result"]["created"])

        status, data = self.call(
            "vault.file_ops",
            {"op": "copy", "src": "/notes/a.md", "dst": "/notes/copy.md"},
        )
        self.assertEqual(data["result"]["op"], "copy")

        status, data = self.call(
            "vault.set_tags", {"path": "/notes/a.md", "tags": ["x", "y"]}
        )
        self.assertEqual(data["result"]["tags"], ["x", "y"])

        status, data = self.call("vault.set_emoji", {"path": "/notes", "emoji": "🗂️"})
        self.assertEqual(data["result"]["emoji"], "🗂️")
        self.assertEqual(data["result"]["name"], "notes")
        status, data = self.call("vault.emoji_palette", {})
        self.assertTrue(data["result"]["groups"])
        status, data = self.call("vault.set_emoji", {"path": "/notes", "emoji": ""})
        self.assertIsNone(data["result"]["emoji"])

        status, data = self.call(
            "vault.set_folder_note", {"path": "/notes", "text": "a note"}
        )
        self.assertTrue(data["result"]["updated"])
        status, data = self.call("vault.folder_note", {"path": "/notes"})
        self.assertEqual(data["result"]["note"], "a note")

        status, data = self.call(
            "vault.search_filenames", {"query": "a.md"}
        )
        self.assertGreaterEqual(data["result"]["count"], 1)
        status, data = self.call("vault.search_text", {"query": "alpha"})
        self.assertGreaterEqual(data["result"]["count"], 1)
        self.call("vault.semantic_index", {})
        status, data = self.call("vault.search_semantic", {"query": "alpha"})
        self.assertGreaterEqual(data["result"]["count"], 1)

        status, data = self.call("vault.stats", {})
        self.assertIn("by_level", data["result"])
        status, data = self.call("vault.access_log", {"limit": 5})
        self.assertIn("entries", data["result"])

    def test_sensitivity_raise_and_downgrade(self) -> None:
        """The UI may raise and lower levels through /api/call."""
        self.call("vault.write_file", {"path": "/notes/s.md", "content": "body"})
        status, data = self.call(
            "vault.set_sensitivity", {"path": "/notes/s.md", "level": "secret"}
        )
        self.assertEqual(data["result"]["to"], "secret")
        status, data = self.call(
            "vault.set_sensitivity", {"path": "/notes/s.md", "level": "normal"}
        )
        self.assertEqual(data["result"]["to"], "normal")

    def test_forbidden_methods(self) -> None:
        """unlock/lock are not reachable through /api/call."""
        for method in ("vault.unlock", "vault.lock"):
            with self.subTest(method=method):
                status, data = self.call(method, {"path": "/notes/a.md"})
                self.assertEqual(status, 400)
                self.assertEqual(data["error"]["code"], "BAD_REQUEST")

    def test_unknown_method(self) -> None:
        """An unknown method is a 400 BAD_REQUEST."""
        status, data = self.call("vault.nope", {})
        self.assertEqual(status, 400)
        self.assertEqual(data["error"]["code"], "BAD_REQUEST")

    def test_traversal_is_rejected(self) -> None:
        """A traversal path is rejected with INVALID_PATH and reads nothing."""
        status, data = self.call(
            "vault.list_folder", {"path": "../../etc/passwd"}
        )
        self.assertEqual(data["error"]["code"], "INVALID_PATH")

    def test_locked_content_denied_metadata_allowed(self) -> None:
        """After locking, content calls fail with VAULT_LOCKED but metadata works."""
        self.json_request("POST", "/api/session/lock")
        status, data = self.call("vault.read_file", {"path": "/notes/a.md"})
        self.assertEqual(data["error"]["code"], "VAULT_LOCKED")
        status, data = self.call("vault.search_filenames", {"query": "a"})
        self.assertTrue(data["ok"])
        status, data = self.call("vault.list_folder", {"path": "/"})
        self.assertTrue(data["ok"])


class BlobTest(_WebTestCase):
    """``/api/blob`` returns raw bytes for normal files only."""

    def setUp(self) -> None:
        super().setUp()
        self.unlock()
        self.call("vault.write_file", {"path": "/notes/a.txt", "content": "hello"})
        self.call(
            "vault.write_file",
            {"path": "/notes/s.txt", "content": "hidden", "sensitivity": "secret"},
        )

    def test_normal_blob(self) -> None:
        """A normal file's bytes come back verbatim."""
        status, headers, body = self.request(
            "GET", "/api/blob?path=/notes/a.txt"
        )
        self.assertEqual(status, 200)
        self.assertEqual(body, b"hello")
        self.assertEqual(headers.get("Cache-Control"), "no-store")

    def test_secret_blob_forbidden(self) -> None:
        """A secret file is 403 (never returned to an HTML-rendering path)."""
        status, _headers, body = self.request(
            "GET", "/api/blob?path=/notes/s.txt"
        )
        self.assertEqual(status, 403)
        self.assertEqual(json.loads(body)["error"]["code"], "PERMISSION_DENIED")

    def test_blob_traversal(self) -> None:
        """A traversal path is rejected."""
        status, _headers, body = self.request(
            "GET", "/api/blob?path=../../etc/passwd"
        )
        self.assertEqual(status, 400)
        self.assertEqual(json.loads(body)["error"]["code"], "INVALID_PATH")


class ExportTest(_WebTestCase):
    """The access-log CSV export."""

    def test_export_csv(self) -> None:
        """GET /api/export/access-log.csv is text/csv with a header row."""
        status, headers, body = self.request("GET", "/api/export/access-log.csv")
        self.assertEqual(status, 200)
        self.assertIn("text/csv", headers["Content-Type"])
        first_line = body.split(b"\n", 1)[0].decode("utf-8")
        self.assertTrue(first_line.startswith("id,ts,source,role,tool"))


class EventsTest(_WebTestCase):
    """The SSE stream."""

    def test_first_event_within_two_seconds(self) -> None:
        """The first SSE line arrives quickly and is valid JSON with an event."""
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=2.0)
        try:
            conn.request("GET", "/api/events", headers={"X-Vault-Token": self.token})
            response = conn.getresponse()
            self.assertEqual(response.status, 200)
            self.assertIn("text/event-stream", response.getheader("Content-Type", ""))
            line = response.fp.readline()
            self.assertTrue(line.startswith(b"data: "), line)
            payload = json.loads(line[len(b"data: "):].decode("utf-8"))
            self.assertIn("event", payload)
        finally:
            conn.close()


class I18nTest(_WebTestCase):
    """The catalogue endpoint and the SPA's ``data-i18n`` attributes."""

    @staticmethod
    def _catalogue(lang: str) -> dict:
        return json.loads((I18N_DIR / f"{lang}.json").read_text(encoding="utf-8"))

    def test_i18n_endpoint_matches_catalogue(self) -> None:
        """GET /api/i18n?lang=fa returns the file's key set plus the private `_languages` hint."""
        status, data = self.json_request("GET", "/api/i18n?lang=fa")
        self.assertEqual(status, 200)
        self.assertEqual({k for k in data if not k.startswith("_")}, set(self._catalogue("fa")))
        self.assertIn("_languages", data)

    def test_i18n_en(self) -> None:
        """GET /api/i18n?lang=en returns the file's key set plus the private `_languages` hint."""
        status, data = self.json_request("GET", "/api/i18n?lang=en")
        self.assertEqual(status, 200)
        self.assertEqual({k for k in data if not k.startswith("_")}, set(self._catalogue("en")))
        self.assertIn("_languages", data)

    def test_data_i18n_keys_exist(self) -> None:
        """Every data-i18n attribute in index.html exists in both catalogues."""
        html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")
        keys = set(
            re.findall(r'data-i18n(?:-placeholder|-title)?="([^"]+)"', html)
        )
        self.assertTrue(keys)
        for lang in ("fa", "en"):
            catalogue = self._catalogue(lang)
            missing = sorted(key for key in keys if key not in catalogue)
            self.assertEqual(missing, [], f"{lang} is missing {missing}")

    def test_no_literal_ui_strings_in_js(self) -> None:
        """The SPA has no http(s) literal and uses the catalogue for UI text."""
        js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        self.assertNotIn("http://", js)
        self.assertNotIn("https://", js)
        self.assertIn("/api/i18n", js)


class SecretApprovalTest(_WebTestCase):
    """The web secret gate (SPEC/09 §5/§B): approval first, text second."""

    def setUp(self) -> None:
        super().setUp()
        self.unlock()
        self.call("vault.write_file", {"path": "/notes/plain.md", "content": "plain body"})
        self.call(
            "vault.write_file",
            {"path": "/secrets/hidden.md", "content": "secret body", "sensitivity": "secret"},
        )
        self.call(
            "vault.write_file",
            {"path": "/secrets/card.md", "content": "card body", "sensitivity": "secretfile"},
        )

    def _request(self, path: str) -> str:
        """Ask for ``path`` through the web API and return the request id."""
        status, data = self.call("vault.request_open_secret", {"path": path})
        self.assertEqual(status, 200, data)
        self.assertTrue(data["ok"], data)
        return str(data["result"]["request_id"])

    def test_read_file_secret_requires_approval(self) -> None:
        """A plain read of a secret file is gated and never carries the body."""
        status, data = self.call("vault.read_file", {"path": "/secrets/hidden.md"})
        self.assertEqual(status, 200)
        self.assertFalse(data["ok"])
        self.assertEqual(data["error"]["code"], "PERMISSION_DENIED")
        self.assertTrue(data["error"]["details"]["requires_approval"])
        self.assertNotIn("secret body", json.dumps(data))

        rows = self.session.access_log(limit=100)
        pairs = {(row["tool"], row["outcome"]) for row in rows}
        # The log records the tool name the call arrived under.
        self.assertIn(("read_file", "deny"), pairs)

    def test_read_secret_without_an_approval_is_refused(self) -> None:
        """``vault.read_secret`` on its own is not a way in: it needs a live approval."""
        status, data = self.call("vault.read_secret", {"path": "/secrets/hidden.md"})
        self.assertEqual(status, 200)
        self.assertFalse(data["ok"])
        self.assertEqual(data["error"]["code"], "PERMISSION_DENIED")
        self.assertTrue(data["error"]["details"]["requires_approval"])
        self.assertNotIn("secret body", json.dumps(data))
        rows = self.session.access_log(limit=100)
        self.assertIn(("read_secret", "deny"), {(r["tool"], r["outcome"]) for r in rows})

    def test_approved_request_releases_the_text(self) -> None:
        """The whole browser flow: ask → (the app answers) → read the text."""
        request_id = self._request("/secrets/card.md")
        status, data = self.call("vault.secret_status", {"request_id": request_id})
        self.assertEqual(data["result"]["status"], "pending")

        status, data = self.call(
            "vault.resolve_open_secret", {"request_id": request_id, "approved": True}
        )
        self.assertTrue(data["ok"], data)

        status, data = self.call("vault.secret_status", {"request_id": request_id})
        self.assertEqual(data["result"]["status"], "shown")

        status, data = self.call("vault.read_secret", {"path": "/secrets/card.md"})
        self.assertTrue(data["ok"], data)
        self.assertEqual(data["result"]["content"], "card body")
        rows = self.session.access_log(limit=100)
        self.assertIn(("vault.read_secret", "allow"), {(r["tool"], r["outcome"]) for r in rows})

    def test_a_denied_request_never_releases_the_text(self) -> None:
        """Denying the dialog leaves the path closed."""
        request_id = self._request("/secrets/card.md")
        self.call(
            "vault.resolve_open_secret", {"request_id": request_id, "approved": False}
        )
        status, data = self.call("vault.secret_status", {"request_id": request_id})
        self.assertEqual(data["result"]["status"], "denied")
        status, data = self.call("vault.read_secret", {"path": "/secrets/card.md"})
        self.assertFalse(data["ok"])
        self.assertTrue(data["error"]["details"]["requires_approval"])

    def test_an_approval_is_a_window_not_a_permission(self) -> None:
        """The release expires after its window, and a lock drops it immediately."""
        # An approval minted with an already-past expiry is not a way in.
        request_id = self._request("/secrets/card.md")
        self.session.SECRET_GRANT_TTL_MS = -1000
        self.call(
            "vault.resolve_open_secret", {"request_id": request_id, "approved": True}
        )
        status, data = self.call("vault.read_secret", {"path": "/secrets/card.md"})
        self.assertFalse(data["ok"])
        self.assertTrue(data["error"]["details"]["requires_approval"])

        # A live approval releases the text, and locking forgets it.
        self.session.SECRET_GRANT_TTL_MS = 120_000
        request_id = self._request("/secrets/card.md")
        self.call(
            "vault.resolve_open_secret", {"request_id": request_id, "approved": True}
        )
        status, data = self.call("vault.read_secret", {"path": "/secrets/card.md"})
        self.assertTrue(data["ok"], data)

        self.session.lock()
        self.session.unlock(DEFAULT_PASSWORD)
        status, data = self.call("vault.read_secret", {"path": "/secrets/card.md"})
        self.assertFalse(data["ok"])
        self.assertTrue(data["error"]["details"]["requires_approval"])

    def test_the_waiting_poll_is_quiet(self) -> None:
        """``vault.secret_status`` writes no access-log row — a per-second poll must not bury it."""
        request_id = self._request("/secrets/card.md")
        before = len(self.session.access_log(limit=500))
        for _ in range(3):
            self.call("vault.secret_status", {"request_id": request_id})
        self.assertEqual(len(self.session.access_log(limit=500)), before)

    def test_the_request_names_its_transport(self) -> None:
        """A request made from the browser is marked ``web``, so the app knows who answers."""
        status, data = self.call("vault.request_open_secret", {"path": "/secrets/card.md"})
        self.assertEqual(data["result"]["origin"], "web")
        self.assertTrue(data["result"]["handler"] is False)

    def test_normal_read_is_not_gated(self) -> None:
        """A normal file still reads through vault.read_file."""
        status, data = self.call("vault.read_file", {"path": "/notes/plain.md"})
        self.assertTrue(data["ok"])
        self.assertEqual(data["result"]["content"], "plain body")
        self.assertIn("mtime", data["result"])
        self.assertIn("tags", data["result"])


class FolderDeleteTest(_WebTestCase):
    """Deleting a folder through the web API, recursively (the web UI's 🗑 row action)."""

    def _tree(self) -> None:
        """A folder tree whose leaves include a secretfile."""
        self.unlock()
        for folder in ("/tree", "/tree/sub", "/tree/sub/deep"):
            self.call("vault.mkdir", {"path": folder})
        self.call("vault.write_file", {"path": "/tree/plain.md", "content": "plain"})
        self.call("vault.write_file", {"path": "/tree/sub/note.md", "content": "note"})
        self.call(
            "vault.write_file",
            {"path": "/tree/sub/deep/hidden.md", "content": "hidden", "sensitivity": "secretfile"},
        )

    def test_recursive_delete_removes_the_whole_subtree(self) -> None:
        """``recursive`` takes the folder, its folders and its secretfiles out in one call."""
        self._tree()
        status, data = self.call(
            "vault.file_ops", {"op": "delete", "src": "/tree", "recursive": True}
        )
        self.assertEqual(status, 200)
        self.assertEqual(data["result"]["affected"], 6)
        status, data = self.call("vault.list_folder", {"path": "/"})
        self.assertNotIn("tree", [entry["name"] for entry in data["result"]["entries"]])
        status, data = self.call("vault.read_file", {"path": "/tree/sub/deep/hidden.md"})
        self.assertEqual(data["error"]["code"], "NOT_FOUND")

    def test_non_recursive_delete_refuses_a_folder_with_children(self) -> None:
        """Without ``recursive`` a folder that still has children is refused, not emptied."""
        self._tree()
        status, data = self.call("vault.file_ops", {"op": "delete", "src": "/tree/sub"})
        self.assertEqual(data["error"]["code"], "BAD_REQUEST")
        status, data = self.call("vault.list_folder", {"path": "/tree/sub"})
        self.assertEqual(
            sorted(entry["name"] for entry in data["result"]["entries"]), ["deep", "note.md"]
        )

    def test_root_can_never_be_deleted(self) -> None:
        """``/`` itself is not deletable, recursive or not, and nothing under it is touched."""
        self._tree()
        for payload in (
            {"op": "delete", "src": "/", "recursive": True},
            {"op": "delete", "src": "/", "recursive": False},
        ):
            status, data = self.call("vault.file_ops", payload)
            self.assertFalse(data["ok"], payload)
            self.assertIn(data["error"]["code"], ("BAD_REQUEST", "NOT_FOUND"), payload)
        status, data = self.call("vault.list_folder", {"path": "/"})
        names = sorted(entry["name"] for entry in data["result"]["entries"])
        self.assertIn("tree", names)


class ActivitySseTest(_WebTestCase):
    """Activity events reach the SSE stream (SPEC/09 §9)."""

    def test_activity_event_within_two_seconds(self) -> None:
        """A read triggers an ``activity`` frame on an open stream."""
        self.unlock()
        self.call("vault.write_file", {"path": "/notes/a.md", "content": "alpha"})
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=2.0)
        try:
            conn.request("GET", "/api/events", headers={"X-Vault-Token": self.token})
            response = conn.getresponse()
            self.assertEqual(response.status, 200)
            self.call("vault.read_file", {"path": "/notes/a.md"})
            found = None
            for _ in range(60):
                line = response.fp.readline()
                if not line:
                    break
                if not line.startswith(b"data: "):
                    continue
                payload = json.loads(line[len(b"data: "):].decode("utf-8"))
                if payload.get("event") == "activity":
                    found = payload
                    break
            self.assertIsNotNone(found, "no activity event on the stream")
            self.assertEqual(found.get("source"), "web")
            self.assertNotIn("content", found)
        finally:
            conn.close()


class ParityTest(_WebTestCase):
    """The Joplin-mirror parity surface (SPEC/07b)."""

    def setUp(self) -> None:
        super().setUp()
        self.unlock()
        self.call("vault.write_file", {"path": "/notes/alpha-title.md", "content": "nothing here"})
        self.call("vault.write_file", {"path": "/notes/body.md", "content": "unique-body-token appears"})
        self.call("vault.write_file", {"path": "/notes/tagged.md", "content": "tagged note"})
        self.call("vault.set_tags", {"path": "/notes/tagged.md", "tags": ["mytag"]})
        self.call("vault.mkdir", {"path": "/notes/sub"})
        self.call("vault.write_file", {"path": "/notes/sub/deep.md", "content": "deep"})
        self.call(
            "vault.write_file",
            {"path": "/secrets/hidden.md", "content": "secretbodytoken", "sensitivity": "secret"},
        )
        self.call("vault.set_tags", {"path": "/secrets/hidden.md", "tags": ["mytag"]})

    def test_index_tree_and_tags(self) -> None:
        """GET /api/index returns the tree with counts and tags with counts."""
        status, data = self.json_request("GET", "/api/index")
        self.assertEqual(status, 200)
        roots = {node["name"]: node for node in data["tree"]}
        self.assertIn("notes", roots)
        self.assertTrue(roots["notes"]["is_dir"])
        self.assertGreaterEqual(roots["notes"]["note_count"], 2)
        sub = [child for child in roots["notes"]["children"] if child["name"] == "sub"]
        self.assertTrue(sub and sub[0]["note_count"] >= 1)
        tags = {tag["name"]: tag["count"] for tag in data["tags"]}
        self.assertEqual(tags.get("mytag"), 2)
        self.assertIn("files", data["counts"])

    def test_search_matches_name_tag_body(self) -> None:
        """The parity search finds name, tag and body matches with snippets."""
        status, data = self.json_request("GET", "/api/search?q=alpha-title")
        self.assertEqual(status, 200)
        hit = next(r for r in data["results"] if r["path"] == "/notes/alpha-title.md")
        self.assertEqual(hit["match"], "name")

        status, data = self.json_request("GET", "/api/search?q=unique-body-token")
        hit = next(r for r in data["results"] if r["path"] == "/notes/body.md")
        self.assertEqual(hit["match"], "body")
        self.assertIn("unique-body-token", hit["snippet"])
        self.assertLessEqual(len(hit["snippet"]), 220)

        status, data = self.json_request("GET", "/api/search?tag=mytag")
        paths = {r["path"] for r in data["results"]}
        self.assertIn("/notes/tagged.md", paths)

        status, data = self.json_request("GET", "/api/search?q=tag%3Amytag")
        self.assertEqual(data["tag"], "mytag")
        paths = {r["path"] for r in data["results"]}
        self.assertIn("/secrets/hidden.md", paths)

    def test_read_payload_carries_both_dates(self) -> None:
        """The note view needs the updated and created timestamps."""
        status, data = self.call("vault.read_file", {"path": "/notes/alpha-title.md"})
        self.assertTrue(data["ok"])
        self.assertIn("mtime", data["result"])
        self.assertIn("created", data["result"])

    def test_search_never_leaks_secret_body(self) -> None:
        """A secret file may match by name/tag but never by body."""
        status, data = self.json_request("GET", "/api/search?q=secretbodytoken")
        self.assertFalse(
            any(r["path"] == "/secrets/hidden.md" and r["match"] == "body" for r in data["results"])
        )
        status, data = self.json_request("GET", "/api/search?q=hidden")
        hit = next(r for r in data["results"] if r["path"] == "/secrets/hidden.md")
        self.assertEqual(hit["match"], "name")

    def test_raw_normal_secret_and_traversal(self) -> None:
        """GET /api/raw is text/plain for normal files, 403 for secrets."""
        status, headers, body = self.request("GET", "/api/raw?path=/notes/body.md")
        self.assertEqual(status, 200)
        self.assertIn("text/plain", headers["Content-Type"])
        self.assertIn(b"unique-body-token", body)

        for path in ("/notes/tagged.md", "/secrets/hidden.md"):
            if path == "/notes/tagged.md":
                self.call("vault.set_sensitivity", {"path": path, "level": "secretfile"})
            status, _headers, body = self.request("GET", f"/api/raw?path={path}")
            self.assertEqual(status, 403, path)
            self.assertEqual(json.loads(body)["error"]["code"], "PERMISSION_DENIED")

        status, _headers, body = self.request("GET", "/api/raw?path=../../etc/passwd")
        self.assertEqual(status, 400)
        self.assertEqual(json.loads(body)["error"]["code"], "INVALID_PATH")


class PreviewSpaTest(unittest.TestCase):
    """The preview sidebar (live with the arrow keys) and the Jalali calendar."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        cls.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")
        cls.css = (WEBUI_DIR / "styles.css").read_text(encoding="utf-8")

    def test_the_panel_and_its_controls_exist(self) -> None:
        for marker in ('id="panel-right"', 'id="preview-body"', 'id="preview-refs"',
                       'id="btn-preview"', 'id="preview-resizer"', 'id="multi-bar"'):
            self.assertIn(marker, self.html)
        #: Language and calendar moved into the app's settings dialog: no header selects.
        self.assertNotIn('id="calendar-select"', self.html)
        self.assertNotIn('id="lang-select"', self.html)
        self.assertIn("setCalendar: setCalendar", self.js)

    def test_the_selection_drives_the_preview(self) -> None:
        body = _spa_function(self.js, "selectIndex")
        self.assertIn("previewEntry(", body)
        self.assertIn("previewRows()", body)

    def test_the_preview_is_collapsible_and_remembers_it(self) -> None:
        self.assertIn("preview-collapsed", self.css)
        self.assertIn("PREVIEW_KEY", self.js)
        body = _spa_function(self.js, "setPreviewOpen")
        self.assertIn("syncPreviewLayout()", body)

    def test_secret_levels_are_not_previewed(self) -> None:
        body = _spa_function(self.js, "showPreview")
        self.assertIn('ref.sensitivity !== "normal"', body)
        self.assertIn("preview.locked", body)
        #: No read of a secret level is even attempted: the body check returns before read_file.
        self.assertLess(body.index('ref.sensitivity !== "normal"'), body.index('call("vault.read_file"'))

    def test_the_calendar_switch_formats_dates(self) -> None:
        body = _spa_function(self.js, "formatDate")
        self.assertIn("state.calendar", body)
        self.assertIn("gregorianToJalali", body)
        jalali = _spa_function(self.js, "gregorianToJalali")
        self.assertIn("12053", jalali)     # the 33-year cycle of the standard algorithm

    def test_selected_rows_are_visible(self) -> None:
        #: The keyboard moved the selection, so the row has to show it (and the list is focusable).
        self.assertIn(".notes-list li.selected", self.css)
        self.assertIn('id="notes-list" class="notes-list" role="listbox" tabindex="0"', self.html)

    def test_a_click_only_selects(self) -> None:
        body = _spa_function(self.js, "rowClicked")
        self.assertIn("selectIndex(", body)
        self.assertNotIn("navigateNote(", body)
        #: A double click is the way to open, and the keyboard can walk the whole list.
        self.assertIn('addEventListener("dblclick"', self.js)
        self.assertIn('ev.key === "Home"', self.js)
        self.assertIn('ev.key === "End"', self.js)

    def test_multi_selection_and_the_batch_delete(self) -> None:
        for marker in ('id="multi-bar"', 'id="btn-multi-delete"', 'id="btn-multi-clear"'):
            self.assertIn(marker, self.html)
        body = _spa_function(self.js, "deleteSelected")
        self.assertIn('"vault.file_ops"', body)
        self.assertIn("purge_orphans: true", body)
        #: Ctrl/Cmd+click toggles a row; a plain click clears the batch first.
        clicked = _spa_function(self.js, "rowClicked")
        self.assertIn("ev.ctrlKey", clicked)
        self.assertIn("ev.shiftKey", clicked)
        self.assertIn("toggleMulti(", clicked)

    def test_normal_rows_have_no_lock_and_a_title_column(self) -> None:
        #: The open-padlock glyph was on every row; only gated files carry a (closed) lock now.
        icon = _spa_function(self.js, "levelIcon")
        self.assertIn('"🔒"', icon)
        self.assertNotIn("🔓", icon)
        #: The title is the row: no dedicated 42ch track for the file note (it squeezed it to 0).
        self.assertNotIn("minmax(0, 42ch)", self.css)
        self.assertIn("displayName(", self.js)
        #: A note's `.md` suffix is hidden in the row and the preview meta.
        name = _spa_function(self.js, "displayName")
        self.assertIn("(md|markdown)", name)

    def test_recents_and_spotlight(self) -> None:
        #: A "recently opened" page (a sidebar entry, like every place) and Ctrl+K quick search.
        for marker in ('id="view-recents"', 'id="recents-list"', 'data-nav="recents"',
                       'id="spotlight"', 'id="spotlight-input"'):
            self.assertIn(marker, self.html)
        self.assertIn("rememberRecent(", self.js)
        self.assertIn('"get_recents"', self.js)
        self.assertIn('call("vault.search_filenames"', _spa_function(self.js, "spotlightSearch"))
        self.assertIn('call("vault.search_text"', _spa_function(self.js, "spotlightSearch"))
        self.assertIn("ctrlKey || ev.metaKey) && ev.key.toLowerCase() === \"k\"", self.js)
        shell = (REPO_ROOT / "src" / "vault" / "shell" / "window.py").read_text(encoding="utf-8")
        self.assertIn('name == "get_recents"', shell)
    def test_the_note_view_has_a_contents_tree(self) -> None:
        #: The sidebar lists the document's headings (nested, expanded) instead of repeating it.
        for marker in ('id="toc-pane"', 'id="toc-list"', 'id="side-title"'):
            self.assertIn(marker, self.html)
        body = _spa_function(self.js, "renderToc")
        self.assertIn('querySelectorAll("h1,h2,h3,h4,h5,h6")', body)
        self.assertIn("children.hidden = !open", body)
        self.assertIn('t("toc.empty")', body)

    def test_opening_a_note_starts_at_the_top(self) -> None:
        show = _spa_function(self.js, "showView")
        self.assertIn("scrollTop = 0", show)

    def test_the_breadcrumb_pins_to_the_top(self) -> None:
        #: Each view scrolls, not the centre pane, so the sticky bar can pin to the view's top.
        self.assertIn("#panel-center { overflow: hidden; }", self.css)
        self.assertIn("#view-folder > .breadcrumbs", self.css)
        self.assertIn("position: sticky", self.css)
        crumbs = self.css.split(".breadcrumbs {")[1].split("}")[0]
        self.assertIn("flex: 0 0 auto", crumbs)

    def test_the_toc_tree_follows_the_document_direction(self) -> None:
        #: The tree indents from the document's side: a Persian note in an English interface must
        #: still nest from the right, and a Latin note from the left — the interface's own `dir`
        #: cannot answer that, so the list carries the note's.
        body = _spa_function(self.js, "renderToc")
        self.assertIn("list.dir = blockDir(", body)
        self.assertIn("state.file", body.split("list.dir = blockDir(")[1][:120])

    def test_a_note_opens_at_its_first_line(self) -> None:
        #: The views scroll themselves, so the note pane would otherwise keep the previous note's
        #: position (the "it opens in the middle" bug).
        body = _spa_function(self.js, "showNoteResult")
        self.assertIn('$("#view-note")', body)
        self.assertIn("scrollTop = 0", body)

    def test_the_editor_lives_inside_the_note_view(self) -> None:
        #: Editing is a state of the note view, not a separate page: the sidebar stays put.
        note_start = self.html.index('id="view-note"')
        edit_at = self.html.index('id="view-edit"')
        note_end = self.html.index('id="view-tag"')
        self.assertLess(note_start, edit_at)
        self.assertLess(edit_at, note_end)
        body = _spa_function(self.js, "enterEditMode")
        self.assertIn("setNoteEditingVisual(true)", body)
        self.assertNotIn('showView("edit")', body)
        toggle = _spa_function(self.js, "setNoteEditingVisual")
        self.assertIn('$("#view-edit")', toggle)
        self.assertIn("editing", toggle)

    def test_the_editor_level_picker_has_two_levels(self) -> None:
        start = self.html.index('id="level-select"')
        block = self.html[start:self.html.index("</select>", start)]
        self.assertIn('value="normal"', block)
        self.assertIn('value="secret"', block)
        self.assertNotIn('value="secretfile"', block)

    def test_the_tree_counts_sit_in_their_own_column(self) -> None:
        #: The count is a fixed track at the end of the row and the name takes the slack, so the
        #: numbers line up under each other whatever the name length.
        self.assertIn(".tree-row .tree-name { flex: 1 1 auto;", self.css)
        block = self.css.split(".tree-row .tree-count {")[1].split("}")[0]
        self.assertIn("min-width: 3.4ch", block)
        self.assertIn("text-align: center", block)
        self.assertIn("margin-inline-start: 0", block)

    def test_list_titles_align_by_their_own_text(self) -> None:
        #: An English title starts at the left of its column inside the RTL list, a Persian one at
        #: the right: the cell carries its own direction, since the row's `start` is already right.
        body = _spa_function(self.js, "alignTitle")
        self.assertIn("blockDir(", body)
        self.assertIn("row-title", body)
        self.assertIn('.row-title[dir="ltr"]', self.css)
        self.assertIn("text-align: left", self.css.split('.row-title[dir="ltr"]')[1].split("}")[0])
        self.assertIn('.row-title[dir="rtl"]', self.css)
        for func in ("renderFolderView", "renderRecents"):
            self.assertIn("alignTitle(", _spa_function(self.js, func))

    def test_navigation_is_the_sidebar_and_the_breadcrumbs(self) -> None:
        #: Back/forward buttons are gone: the sidebar switches place and the crumbs walk a path.
        self.assertNotIn('id="btn-back"', self.html)
        for marker in ('id="app-sidebar"', 'data-nav="folders"', 'data-nav="recents"',
                       'id="folder-crumbs"', 'id="note-crumbs"'):
            self.assertIn(marker, self.html)
        self.assertIn("renderBreadcrumbs(", self.js)
    def test_a_learning_card_opens_its_note_in_a_dialog(self) -> None:
        body = _spa_function(self.js, "openLearnReader")
        self.assertIn('call("vault.read_file"', body)
        self.assertIn("renderMarkdown(", body)
        self.assertIn("learn-reader", self.css)
        self.assertIn("openLearnReader(card)", _spa_function(self.js, "renderLearnRows"))
        self.assertIn("openLearnReader(card)", _spa_function(self.js, "renderExcerptCards"))

    def test_a_passage_can_become_a_learning_card(self) -> None:
        #: A selection in a note is offered as a card of its own — not the whole note.
        self.assertIn('id="learn-excerpts"', self.html)
        bubble = _spa_function(self.js, "showExcerptBubble")
        self.assertIn("noteSelection()", bubble)
        self.assertIn("learning_excerpt_add", self.js)
        self.assertIn("selection-action", self.css)
        self.assertIn("excerpt-card", self.css)
        self.assertIn("learning_excerpts", self.js)

    def test_an_image_can_be_saved_and_copied(self) -> None:
        body = _spa_function(self.js, "openImageModal")
        self.assertIn('t("image.save")', body)
        self.assertIn('t("image.copy")', body)
        self.assertIn("image-modal", self.css)
        shell = (Path(__file__).resolve().parents[1] / "src/vault/shell/window.py").read_text(
            encoding="utf-8"
        )
        self.assertIn('"copy_image"', shell)
        self.assertIn("clipboard().setImage", shell)

    def test_the_interface_font_is_a_setting(self) -> None:
        #: Any device font, applied through a CSS variable (the bundled Vazirmatn stays the
        #: fallback); an empty choice goes back to the built-in stack.
        self.assertIn("var(--font-ui", self.css)
        body = _spa_function(self.js, "setFont")
        self.assertIn("--font-ui", body)
        self.assertIn('localStorage.setItem(FONT_KEY', body)
        dialog = (Path(__file__).resolve().parents[1] / "src/vault/ui/settings_dialog.py").read_text(
            encoding="utf-8"
        )
        self.assertIn("QFontDatabase.families()", dialog)
        self.assertIn("self.font_combo", dialog)
        self.assertIn("def set_font", (
            Path(__file__).resolve().parents[1] / "src/vault/shell/window.py"
        ).read_text(encoding="utf-8"))

    def test_the_editor_saves_in_place_or_goes_back(self) -> None:
        #: Two exits: «ذخیره» stays in the editor, «ذخیره و بازگشت» writes and lands on the
        #: folder the file lives in, so the next note is one click away.
        self.assertIn('id="btn-save-back"', self.html)
        self.assertIn('data-i18n-title="web.save_back"', self.html)
        self.assertIn("saveFile(true)", self.js)
        self.assertIn("saveFile(false)", self.js)
        body = _spa_function(self.js, "saveFile")
        self.assertIn("leaveEditorForFolder()", body)
        leave = _spa_function(self.js, "leaveEditorForFolder")
        self.assertIn("navigateFolder(", leave)
        self.assertIn("#/folder", leave)
        self.assertIn("exitEditMode()", leave)
        #: A route that does not change fires no hashchange: the folder is loaded directly then.
        self.assertIn("loadFolder(folder)", leave)
        root = Path(__file__).resolve().parents[1]
        for lang in ("fa", "en"):
            catalogue = json.loads((root / "i18n" / f"{lang}.json").read_text(encoding="utf-8"))
            self.assertIn("web.save_back", catalogue)

    def test_opening_another_note_leaves_the_editor(self) -> None:
        #: Editing is a state of the note view, so every route change must close it. Leaving only
        #: the visual DOM behind kept the *previous* file's editor pane on screen after a
        #: double-click on another note — and Save would have written that text into the new path.
        show = _spa_function(self.js, "showView")
        self.assertIn("exitEditMode()", show)
        exit_edit = _spa_function(self.js, "exitEditMode")
        self.assertIn("closeVisualEditor()", exit_edit)
        self.assertIn("setNoteEditingVisual(false)", exit_edit)
        self.assertIn("state.editing = false", exit_edit)
        for opener in ("showNoteResult", "showBinary", "cancelEdit"):
            self.assertIn("exitEditMode()", _spa_function(self.js, opener))
        #: The remembered «ادیتور بصری» choice is not what gets cleared here.
        self.assertNotIn("rememberVisualPreference", exit_edit)
        #: Entering the editor still honours that choice.
        self.assertIn("savedVisualPreference()", _spa_function(self.js, "enterEditMode"))
        self.assertIn("openVisualEditor()", _spa_function(self.js, "enterEditMode"))
        #: The auto-open and a click can overlap while the bundle loads; the second call joins the
        #: running mount instead of mounting twice on the same root.
        self.assertIn("visual.opening", _spa_function(self.js, "openVisualEditor"))
        #: An async read that resolves after the user moved on must not replace the view (it could
        #: show the file they left), and a re-read must not throw away the editor's unsaved text.
        self.assertIn("noteOpens", _spa_function(self.js, "openFileInPage"))
        self.assertIn("noteOpens += 1", _spa_function(self.js, "showView"))
        self.assertIn("state.editing && state.file", _spa_function(self.js, "showNoteResult"))

    def test_the_preview_has_its_own_pin(self) -> None:
        #: The panel pins like the sidebar: docked (a grid column) or floating over the page.
        self.assertIn('id="btn-pin-preview"', self.html)
        body = _spa_function(self.js, "setPreviewPinned")
        self.assertIn("previewPinned", body)
        self.assertIn("vault_preview_pinned", body)
        self.assertIn("preview-unpinned", self.css)
        self.assertIn("setPreviewPinned(!state.previewPinned)", self.js)
        self.assertIn("previewPinned", _spa_function(self.js, "applyPreviewMode"))

    def test_the_preview_pin_strings_exist_in_both_languages(self) -> None:
        root = Path(__file__).resolve().parents[1]
        for lang in ("fa", "en"):
            catalogue = json.loads((root / "i18n" / f"{lang}.json").read_text(encoding="utf-8"))
            self.assertIn("preview.pin", catalogue)
            self.assertIn("preview.unpin", catalogue)

    def test_the_preview_pin_is_persisted_for_the_shell(self) -> None:
        body = _spa_function(self.js, "tellShellPreview")
        self.assertIn("pinned:", body)
        shell = (Path(__file__).resolve().parents[1] / "src/vault/shell/window.py").read_text(
            encoding="utf-8"
        )
        self.assertIn('preview["pinned"]', shell)

    def test_the_note_page_shows_its_emoji(self) -> None:
        body = _spa_function(self.js, "showNoteResult")
        self.assertIn("emoji: result.emoji", body)

    def test_list_rows_are_not_text_selectable(self) -> None:
        self.assertIn("user-select: none", self.css)

    def test_the_breadcrumb_is_one_scrolling_line(self) -> None:
        crumbs = self.css.split(".breadcrumbs {")[1].split("}")[0]
        self.assertIn("flex-wrap: nowrap", crumbs)
        self.assertIn("overflow-x: auto", crumbs)
        self.assertIn(".breadcrumbs::-webkit-scrollbar { display: none; }", self.css)
        body = _spa_function(self.js, "scrollBreadcrumbsToEnd")
        self.assertIn("nav.scrollLeft = rtl ? -nav.scrollWidth : nav.scrollWidth", body)
        self.assertIn('addEventListener("wheel"', self.js)

    def test_the_sidebar_toggle_applies_in_every_view(self) -> None:
        #: The note view used to force the sidebar open; the header's toggle governs it now.
        body = _spa_function(self.js, "syncPreviewLayout")
        self.assertIn('toggle("preview-collapsed", !state.previewOpen)', body)
        self.assertNotIn("state.previewOpen || state.view", body)

    def test_the_note_view_shows_only_the_file_note(self) -> None:
        #: The note itself is in the centre; the sidebar carries its file note, no preview.
        self.assertIn("#panel-right.note-only", self.css)
        body = _spa_function(self.js, "syncPreviewLayout")
        self.assertIn('classList.toggle("note-only"', body)

    def test_notes_and_notebooks_share_one_column(self) -> None:
        #: Notebook names and note titles start at the same edge, and neither is bold.
        self.assertIn(".notebook .notebook-name { grid-column: 3", self.css)
        self.assertIn("grid-template-columns: 34px 1.1em minmax(0, 1fr) 5ch auto", self.css)
        self.assertNotIn("font-weight: 600", self.css.split(".file-row .col-name")[-1][:80])

    def test_a_note_can_have_an_icon(self) -> None:
        self.assertIn('id="btn-note-emoji"', self.html)
        self.assertIn('editEmoji(', self.js)
        #: And the row renders it in the same slot as the folder's emoji.
        self.assertIn("emojiSpan(entry)", _spa_function(self.js, "renderFolderView"))

    def test_a_click_selects_and_a_double_click_opens(self) -> None:
        body = _spa_function(self.js, "rowClicked")
        self.assertNotIn("navigateNote(", body)
        self.assertIn("selectIndex(", body)
        drag = _spa_function(self.js, "bindDragSelect")
        self.assertIn('addEventListener("pointerdown"', drag)
        self.assertIn('addEventListener("pointermove"', drag)
        self.assertIn("multi-selected", drag)
        self.assertIn("bindDragSelect()", self.js)

    def test_the_note_menu_has_icons(self) -> None:
        menu_html = self.html.split('id="note-menu"')[1].split('id="view-edit"')[0]
        for icon in ("learn", "edit", "history", "raw", "download", "print", "link", "palette", "rename", "trash"):
            self.assertIn(f'data-icon="{icon}"', menu_html)
        self.assertIn(".menu-icon", self.css)
        #: The edit entry was white-on-white: it is a plain row now.
        self.assertIn(".note-menu button.primary { background: transparent", self.css)

    def test_the_note_menu_items_are_flat(self) -> None:
        self.assertIn(".note-menu button, .note-menu select", self.css)
        self.assertIn("background: transparent; border-color: transparent;", self.css)
        self.assertIn('id="btn-note-menu"', self.html)
        self.assertIn("note-menu-btn svg", self.css)

    def test_the_note_pane_uses_the_visual_editor(self) -> None:
        #: The folder/file note is markdown: same editor as the notes, with a textarea fallback.
        self.assertIn('id="note-visual"', self.html)
        body = _spa_function(self.js, "openNoteVisual")
        self.assertIn("createVisualEditor", body)
        self.assertIn("saveNoteText", body)
        save = _spa_function(self.js, "saveNoteText")
        self.assertIn('"vault.set_folder_note"', save)
        self.assertIn('"vault.set_file_note"', save)

    def test_the_header_keeps_only_its_own_actions(self) -> None:
        #: Sync lives in the sidebar footer and in the menu, not in the header.
        self.assertNotIn('id="btn-sync"', self.html)
        self.assertIn('data-nav="sync"', self.html)
        head = self.html.split('class="app-header"')[1].split("</header>")[0]
        for own in ('id="btn-theme"', 'id="btn-settings"', 'id="win-controls"'):
            self.assertIn(own, head)
        #: Creating belongs to the browsing row (beside «پوشه جدید»), not to the header.
        self.assertNotIn('id="btn-new"', head)
    def test_the_sidebar_is_the_menu(self) -> None:
        #: The native menu bar stays hidden and every action is an entry of the sidebar.
        self.assertNotIn('id="btn-app-menu"', self.html)
        for nav in ("folders", "recents", "tags", "search", "learn", "conflicts", "logs",
                    "reindex", "settings", "lock", "about", "semantic", "sync", "quit"):
            self.assertIn('data-nav="%s"' % nav, self.html)
        shell = (REPO_ROOT / "src" / "vault" / "shell" / "window.py").read_text(encoding="utf-8")
        self.assertIn("self.menuBar().setVisible(False)", shell)
    def test_every_named_handler_is_defined(self) -> None:
        #: A handler passed by name that was never defined costs nothing until the click: the tag
        #: crumbs called `showTagBrowser`, which does not exist, and every tag click showed the
        #: generic "unexpected error" toast.
        names = set(re.findall(r'addEventListener\(\s*"[a-z]+",\s*([A-Za-z_$][\w$]*)\s*\)', self.js))
        names |= set(re.findall(r'\.onclick\s*=\s*([A-Za-z_$][\w$]*)\s*;', self.js))
        defined = set(re.findall(r"function ([A-Za-z_$][\w$]*)\(", self.js))
        defined |= set(re.findall(r"var ([A-Za-z_$][\w$]*) = function", self.js))
        self.assertEqual(sorted(names - defined), [])

    def test_the_new_menu_sits_beside_the_new_folder_button(self) -> None:
        #: One button in the folder view's row, three entries: no floating action button any more.
        self.assertIn('id="btn-new"', self.html)
        self.assertIn('id="new-menu"', self.html)
        for item in ("new_note", "new_credential", "new_card"):
            self.assertIn('data-fab="%s"' % item, self.html)
        self.assertNotIn('id="btn-fab"', self.html)
        #: Beside «پوشه جدید», not in the header: its row is the folder view's own.
        head = self.html.split('id="view-folder"')[1].split('id="view-note"')[0]
        self.assertIn('id="btn-new"', head)
        self.assertIn('id="btn-folder-new"', head)
        self.assertIn(".new-menu {\n  position: absolute", self.css)
    def test_search_is_a_sidebar_page(self) -> None:
        self.assertIn('data-nav="search"', self.html)
        self.assertIn('id="view-search"', self.html)
        #: The form lives in that page now, not in the header.
        head = self.html.split('id="view-search"')[0]
        self.assertNotIn('id="global-search-form"', head)
    def test_the_name_filter_is_gone(self) -> None:
        #: The header search is the one search; the sidebar's name filter was removed.
        self.assertNotIn('id="filter-input"', self.html)
        self.assertNotIn('"#filter-input"', self.js)

    def test_the_sidebar_carries_every_place(self) -> None:
        for marker in ('id="app-sidebar"', 'id="btn-nav-collapse"', 'data-nav="folders"',
                       'data-nav="tags"', 'id="tag-list"', 'id="tag-search"'):
            self.assertIn(marker, self.html)
        self.assertNotIn('id="tag-chips"', self.html)
        #: Every tag is a row with its count in its own column (no dialog any more).
        self.assertIn(".tag-row", self.css)
        self.assertIn("grid-template-columns: minmax(0, 1fr) 5ch", self.css)
    def test_the_note_pane_sits_under_the_preview(self) -> None:
        for marker in ('id="panel-note"', 'id="note-splitter"', 'id="note-pane-label"',
                       'id="folder-note-input"', 'id="file-note-input"'):
            self.assertIn(marker, self.html)
        #: Both editors moved out of the centre panes into the sidebar.
        self.assertNotIn('id="folder-note-input"', self.html.split('id="panel-right"')[0])
        body = _spa_function(self.js, "syncNotePane")
        self.assertIn('state.view === "folder"', body)
        self.assertIn('browser.folder_note', body)
        self.assertIn('browser.file_note', body)

    def test_the_width_drag_is_not_mirrored(self) -> None:
        #: The handle sits on the centre side: LTR grows dragging left, RTL grows dragging right.
        drag = _spa_function(self.js, "bindResizer")
        self.assertIn('rtl ? (ev.clientX - drag.x) : (drag.x - ev.clientX)', drag)
        self.assertIn('rtl ? ev.key === "ArrowRight" : ev.key === "ArrowLeft"', drag)

    def test_the_list_never_draws_a_focus_ring(self) -> None:
        #: Moving with the keyboard focuses the <ul>; Chromium's platform ring showed up orange.
        self.assertIn(".notes-list:focus", self.css)
        self.assertIn("outline: none !important", self.css)

    def test_the_hover_preview_is_gone(self) -> None:
        #: The floating picture that followed the pointer was replaced by row thumbnails.
        self.assertNotIn("image-preview", self.js)
        self.assertNotIn("image-preview", self.css)
        self.assertNotIn("attachImagePreview", self.js)

    def test_image_rows_have_a_thumbnail(self) -> None:
        self.assertIn("thumbCell(", self.js)
        self.assertIn("IntersectionObserver", self.js)
        self.assertIn(".row-thumb", self.css)

    def test_the_preview_heading_is_the_document_title(self) -> None:
        body = _spa_function(self.js, "documentTitle")
        self.assertIn("#\\s+", body)
        show = _spa_function(self.js, "showPreview")
        self.assertIn("documentTitle(", show)
        self.assertIn("prettyMeta(", show)

    def test_references_are_listed_with_a_jump_button(self) -> None:
        fetch = _spa_function(self.js, "renderPreviewReferences")
        self.assertIn('call("vault.references"', fetch)
        self.assertIn("state.refCache", fetch)
        paint = _spa_function(self.js, "paintReferences")
        self.assertIn("navigateNote(", paint)
        self.assertIn("preview-ref", paint)
        self.assertIn("preview.references", self.js)


class ParitySpaTest(unittest.TestCase):
    """Static assertions over the SPA for the parity features (SPEC/07b §7)."""

    def test_spa_markers(self) -> None:
        """The SPA contains the toolbar actions, counts, dir=auto and no network."""
        js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")
        for action in ("bold", "italic", "strike", "code", "heading", "quote",
                       "ul", "ol", "link", "image", "hr"):
            self.assertIn(f'"{action}"', js, f"toolbar action {action} missing")
        self.assertIn("note_count", js)
        self.assertIn("count", js)
        self.assertIn("subtreeNoteCounts", js)
        self.assertIn('dir="auto"', html)
        self.assertIn('setAttribute("dir"', js)
        for endpoint in ("/api/index", "/api/call", "/api/raw", "/api/blob"):
            self.assertIn(endpoint, js)
        self.assertNotIn("http://", js)
        self.assertNotIn("https://", js)
        # The theme is a client preference and is stored (index.html says so); the access token,
        # the language and any vault content must never go to localStorage.
        self.assertNotIn("localStorage.setItem(TOKEN_KEY", js)
        self.assertNotIn("localStorage.setItem(LANG_KEY", js)
        self.assertNotIn("localStorage.getItem(TOKEN_KEY", js)


class FolderDeleteSpaTest(unittest.TestCase):
    """Every folder listing carries the folder delete action (web UI)."""

    def setUp(self) -> None:
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")

    def _function(self, name: str) -> str:
        """Return the source of ``function <name>(…​) { … }`` by brace matching."""
        start = self.js.index(f"function {name}(")
        index = self.js.index("{", start)
        depth = 0
        for offset in range(index, len(self.js)):
            if self.js[offset] == "{":
                depth += 1
            elif self.js[offset] == "}":
                depth -= 1
                if depth == 0:
                    return self.js[start : offset + 1]
        raise AssertionError(f"unbalanced braces in {name}")

    def test_notebook_rows_have_the_row_actions(self) -> None:
        """The centre folder list keeps its own actions plus the row menu."""
        body = self._function("renderFolderView")
        self.assertIn("rowActions(entry)", body)
        self.assertIn("bindRowMenu(li, entry)", body)

    def test_folder_delete_is_labelled_and_recursive(self) -> None:
        """The action and the confirmation both speak about a folder and its contents."""
        self.assertIn('entry.is_dir ? t("menu.delete_folder")', self.js)
        self.assertIn('t("dialog.delete_folder_confirm"', self.js)
        self.assertIn("recursive: isDir", self._function("performDelete"))

    def test_context_menu_offers_the_folder_actions(self) -> None:
        """Right-clicking a folder lists open / rename / delete / copy path — never note-only items."""
        body = self._function("showContextMenu")
        self.assertIn('item(t("menu.delete_folder")', body)
        self.assertLess(body.index("if (entry.is_dir)"), body.index('t("menu.tags")'))


def _spa_function(js: str, name: str) -> str:
    """Return the source of ``function <name>(…) { … }`` by brace matching."""
    start = js.index(f"function {name}(")
    index = js.index("{", start)
    depth = 0
    for offset in range(index, len(js)):
        if js[offset] == "{":
            depth += 1
        elif js[offset] == "}":
            depth -= 1
            if depth == 0:
                return js[start : offset + 1]
    raise AssertionError(f"unbalanced braces in {name}")


class SecretFlowSpaTest(unittest.TestCase):
    """The SPA's secret flow: the desktop app approves, the text lands in a plain-text modal."""

    @classmethod
    def setUpClass(cls) -> None:
        """Read the SPA sources once."""
        cls.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        cls.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")

    def test_a_click_asks_the_desktop_app(self) -> None:
        """Opening a secret level asks the app; the browser never reads it on its own."""
        body = _spa_function(self.js, "requestSecretDisplay")
        self.assertIn('call("vault.request_open_secret"', body)
        self.assertIn("result.handler === false", body)

    def test_the_tab_waits_for_the_answer(self) -> None:
        """The wait polls the quiet status method and reads only on ``shown``."""
        body = _spa_function(self.js, "waitForSecretDisplay")
        self.assertIn('call("vault.secret_status"', body)
        self.assertIn('status === "shown"', body)
        self.assertIn("readSecretInto(", body)

    def test_both_secret_levels_take_the_same_route(self) -> None:
        """`secret` and `secretfile` share one path in the file list."""
        body = _spa_function(self.js, "openFileInPage")
        self.assertIn(
            'entry.sensitivity === "secretfile" || entry.sensitivity === "secret"', body
        )
        self.assertIn("return requestSecretDisplay(entry.path)", body)
        # Inside the desktop shell the native viewer owns both levels: the page must never ask
        # for their text (the API refuses it anyway, with `native_only`).
        self.assertIn("window.__VAULT_SHELL__", body)

    def test_the_approval_comes_before_the_read(self) -> None:
        """In the no-desktop fallback the resolution must precede the read (it is the release)."""
        body = _spa_function(self.js, "openApprovalModal")
        self.assertLess(
            body.index("vault.resolve_open_secret"), body.index("readSecretInto(")
        )

    def test_the_text_is_shown_as_plain_text(self) -> None:
        """Whatever the approval releases is rendered as text with a copy button — never markdown."""
        body = _spa_function(self.js, "showPlainModal")
        self.assertIn("textContent", body)
        self.assertIn('setAttribute("dir", "ltr")', body)
        self.assertIn('t("viewer.copy")', body)

    def test_the_old_native_handoff_is_gone(self) -> None:
        """The desktop viewer is no longer opened from the web UI."""
        self.assertNotIn("requestNative", self.js)
        self.assertNotIn("openPlainViewer", self.js)

    def test_the_context_menu_uses_the_same_route(self) -> None:
        """Right-clicking a secret row goes through the same request, not the old viewer."""
        body = _spa_function(self.js, "showContextMenu")
        self.assertIn("requestSecretDisplay(entry.path)", body)
        self.assertNotIn("requestNative", body)


class RowActionsSpaTest(unittest.TestCase):
    """Every listing offers rename *and* delete — the pair Max asked for, in every list."""

    @classmethod
    def setUpClass(cls) -> None:
        """Read the SPA sources once."""
        cls.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        cls.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")

    def test_every_listing_renders_the_action_cell(self) -> None:
        """Folder tree, notebook list, note list, tag listing and search hits alike."""
        for builder in ("renderFolderView", "renderSearchResults", "loadTag"):
            body = _spa_function(self.js, builder)
            self.assertIn("rowActions(", body, f"{builder} has no row actions")

    def test_the_action_cell_carries_both_buttons(self) -> None:
        """One cell, two buttons: rename and delete."""
        body = _spa_function(self.js, "rowActions")
        self.assertIn("rowRenameButton(ref)", body)
        self.assertIn("rowDeleteButton(ref)", body)

    def test_rename_uses_the_shared_modal_and_a_move(self) -> None:
        """Rename is a real move through the shared name dialog (no browser prompt)."""
        body = _spa_function(self.js, "renameEntry")
        self.assertIn("askName(", body)
        self.assertIn('op: "move"', body)
        self.assertNotIn("window.prompt", body)

    def test_a_hit_without_a_name_is_normalised(self) -> None:
        """Search/tag hits carry ``logical_path`` only, so the cell normalises it once."""
        body = _spa_function(self.js, "entryRef")
        self.assertIn("entry.path || entry.logical_path", body)
        self.assertIn("entry.name || String(path).split", body)

    def test_the_note_head_offers_rename_beside_delete(self) -> None:
        """The open note's own action row has both, like the desktop list menu."""
        self.assertIn('id="btn-note-rename-top"', self.html)
        self.assertIn('id="btn-note-delete-top"', self.html)
        self.assertIn('$("#btn-note-rename-top")', self.js)

    def test_the_click_row_and_the_menu_are_both_wired(self) -> None:
        """A row navigates on click and offers its actions on right-click."""
        body = _spa_function(self.js, "bindRowMenu")
        self.assertIn("showContextMenu(", body)
        menu = _spa_function(self.js, "showContextMenu")
        self.assertIn('t("menu.rename")', menu)
        self.assertIn('t("menu.delete")', menu)


NODE_RENDER = r'''
const fs = require("fs");
const payload = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const src = fs.readFileSync(payload.appjs, "utf8");
const code = src.slice(src.indexOf("  function escapeHtml(text) {"),
                       src.indexOf("  function hydrateImages(root) {"));
const build = new Function("window", "TextEncoder", "Blob", "URL", "navigator",
  code + "\nreturn { renderMarkdown };");
const api = build({}, TextEncoder, Blob,
  { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }, {});
process.stdout.write(JSON.stringify(payload.cases.map((c) => api.renderMarkdown(c, "/note.md"))));
'''


def render_markdown(*sources: str) -> list[str]:
    """Render each markdown source through the real ``renderMarkdown`` in Node.

    Skips the calling test when Node is unavailable; the SPA functions are sliced out of
    ``app.js`` (see the harness note in the ops skill) so no browser is needed.
    """
    node = shutil.which("node")
    if not node:
        raise unittest.SkipTest("node is not installed")
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "render.js"
        payload = Path(tmp) / "payload.json"
        script.write_text(NODE_RENDER, encoding="utf-8")
        payload.write_text(
            json.dumps({"appjs": str(WEBUI_DIR / "app.js"), "cases": list(sources)}),
            encoding="utf-8",
        )
        proc = subprocess.run(
            [node, str(script), str(payload)], capture_output=True, text=True, timeout=60
        )
    if proc.returncode != 0:
        raise AssertionError(f"node failed: {proc.stderr[-800:]}")
    return json.loads(proc.stdout)


class MarkdownCodeBlockTest(unittest.TestCase):
    """Fenced code renders as a code block — the real ``renderMarkdown`` driven in Node.

    ``tools/ui_probe.py`` proves the pixels in a browser; this proves the function itself, so a
    fence that is indented under a list item (the common way to write one) cannot regress into
    literal ``` text again.
    """

    def _render(self, *sources: str) -> list[str]:
        """Render each source through app.js (skipping when node is missing)."""
        return render_markdown(*sources)

    def test_indented_fence_inside_a_list_item(self) -> None:
        """A fence indented under a step loses its ``` lines and its extra indentation."""
        (html,) = self._render(
            "1.  **تنظیم:** فایل را بساز:\n"
            "        ```\n"
            "        /srv/shared_folder   IP_CLIENT(rw,sync)\n"
            "        ```\n"
            "        ادامهٔ متن.\n"
        )
        self.assertNotIn("```", html)
        self.assertIn('<div class="code-block"><pre><code dir="ltr">', html)
        self.assertIn("/srv/shared_folder   IP_CLIENT(rw,sync)", html)
        self.assertIn("</code></pre></div>", html)
        self.assertIn("ادامهٔ متن.", html)

    def test_language_from_the_info_string(self) -> None:
        """```bash becomes a data-lang + language-bash class (the header badge reads it)."""
        (html,) = self._render("    ```bash\n    sudo mount /mnt/x\n    ```\n")
        self.assertIn('<div class="code-block" data-lang="bash">', html)
        self.assertIn('class="language-bash"', html)
        self.assertIn("sudo mount /mnt/x", html)
        self.assertNotIn("    sudo", html)

    def test_tilde_fence_and_unterminated_block(self) -> None:
        """~~~ closes like ``` and a fence left open at the end still closes its markup."""
        tilde, open_end = self._render("~~~python\nprint(1)\n~~~\n", "```\nlast line\n")
        self.assertIn('data-lang="python"', tilde)
        self.assertNotIn("~~~", tilde)
        self.assertTrue(open_end.rstrip().endswith("</code></pre></div>"), open_end[-60:])

    def test_code_content_is_escaped_not_executed(self) -> None:
        """Markup inside a code block stays text."""
        (html,) = self._render("```html\n<script>alert(1)</script>\n```\n")
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", html)
        self.assertNotIn("<script>", html)

    def test_block_starts_with_its_first_line(self) -> None:
        """No newline right after <code>: <pre> would paint it as an empty first line."""
        (html,) = self._render("```bash\nsudo mount /mnt/x\nsudo mount -a\n```\n")
        self.assertIn(
            '<pre><code dir="ltr" class="language-bash">sudo mount /mnt/x\nsudo mount -a</code>',
            html,
        )

    def test_inline_code_is_untouched(self) -> None:
        """A single backtick pair is still inline code, not a block."""
        (html,) = self._render("متن با `inline code` ادامه.\n")
        self.assertNotIn("code-block", html)
        self.assertIn('<code dir="ltr">inline code</code>', html)


class MarkdownDirectionTest(unittest.TestCase):
    """Per-block direction: any Persian/Arabic letter makes the block RTL *and* right-aligned.

    Max's rule (Sep 2026): «هر جایی اعم از enum ها یا سلولهای جدول یا شمارهگذاریها حتی یک کاراکتر
    فارسی یا عربی بود کلا هم direction بشه RTL هم alignment بشه right to left». So every block —
    paragraph, heading, list item, table cell, quote — carries its own explicit ``dir`` decided from
    its own text; a block without a single RTL letter is LTR and left-aligned. ``dir="auto"`` cannot
    express this: it follows the *first strong* character (a Latin-first line inside a Persian note
    stayed left-aligned) and it ignores the direction of descendants. The alignment itself comes
    from the stylesheet's ``[dir="rtl"]``/``[dir="ltr"]`` rules; here the markup is asserted.
    """

    def test_persian_list_is_rtl_english_list_is_ltr(self) -> None:
        """Bullets follow the content, and each item carries its own direction."""
        persian, english = render_markdown(
            "- مستنداتش همه استاندارد و تیمزند (TASK_SPEC, AGENTS.md)\n- نحوهی حرف زدنش\n",
            "- file entries and English first item\n- attachments\n",
        )
        self.assertIn('<ul dir="rtl">', persian)
        self.assertIn('<li dir="rtl">مستنداتش', persian)
        self.assertIn('<ul dir="ltr">', english)
        self.assertIn('<li dir="ltr">file entries', english)
        self.assertNotIn('<ul dir="rtl">', english)

    def test_mixed_list_keeps_the_persian_item_rtl(self) -> None:
        """One Persian line is enough for a right-hand marker; the Latin item keeps its own LTR."""
        (html,) = render_markdown("- file entries first\n- مستنداتش فارسی است\n")
        self.assertIn('<ul dir="rtl">', html)
        self.assertIn('<li dir="ltr">file entries first</li>', html)
        self.assertIn('<li dir="rtl">مستنداتش فارسی است</li>', html)

    def test_numbered_and_task_items_carry_dir(self) -> None:
        """Ordered lists and task lists are per-line too."""
        numbered, tasks = render_markdown("1. یک\n2. دو\n", "- [x] انجام شد\n- [ ] باقی\n")
        self.assertIn('<ol dir="rtl">', numbered)
        self.assertIn('<li dir="rtl">یک</li>', numbered)
        self.assertIn('<ul dir="rtl">', tasks)
        self.assertIn('<li dir="rtl" class="task done">', tasks)

    def test_table_direction_follows_its_cells(self) -> None:
        """A Persian table starts its first column on the right; an English one on the left."""
        persian, english = render_markdown(
            "| ستون اول | ستون دوم |\n| --- | --- |\n| خانهٔ یک | خانهٔ دو |\n",
            "| first | second |\n| --- | --- |\n| alpha | beta |\n",
        )
        self.assertIn('<table dir="rtl"><tbody>', persian)
        self.assertIn('<td dir="rtl">ستون اول</td>', persian)
        self.assertIn('<table dir="ltr"><tbody>', english)

    def test_english_cell_inside_a_persian_table_stays_ltr(self) -> None:
        """The cell's own text wins: an English model name is LTR *inside* an RTL table."""
        (html,) = render_markdown(
            "| گزینه | مدلها |\n| --- | --- |\n| فعلی | RotatE + ComplEx |\n"
        )
        self.assertIn('<table dir="rtl"><tbody>', html)
        self.assertIn('<td dir="rtl">گزینه</td>', html)
        self.assertIn('<td dir="ltr">RotatE + ComplEx</td>', html)

    def test_quote_direction_follows_its_lines(self) -> None:
        """The quote's border side follows its own content, not the note body."""
        persian, english = render_markdown("> نقل قول فارسی\n", "> quoted in english\n")
        self.assertIn('<blockquote dir="rtl">', persian)
        self.assertIn('<blockquote dir="ltr">', english)

    def test_paragraphs_and_headings_follow_their_own_text(self) -> None:
        """A Latin-first mixed line is RTL — the case ``dir="auto"`` got wrong."""
        html, english_only = render_markdown(
            "# عنوان\n\nمتن انگلیسی mixed with فارسی\n\nQuality over quantity: 3 نتایج\n",
            "# English heading\n\nplain english paragraph\n",
        )
        self.assertIn('<h1 dir="rtl">عنوان</h1>', html)
        self.assertIn('<p dir="rtl">متن انگلیسی mixed with فارسی</p>', html)
        self.assertIn('<p dir="rtl">Quality over quantity: 3 نتایج</p>', html)
        self.assertIn('<h1 dir="ltr">English heading</h1>', english_only)
        self.assertIn('<p dir="ltr">plain english paragraph</p>', english_only)

    def test_no_block_is_left_to_the_browser(self) -> None:
        """``dir="auto"`` must not come back: it is what the rule replaced."""
        (html,) = render_markdown(
            "# عنوان\n\n- یک\n- two\n\n> نقل\n\n| a |\n| --- |\n| ب |\n\n```\ncode\n```\n"
        )
        self.assertNotIn('dir="auto"', html)
        self.assertIn('<code dir="ltr"', html)



class NetworkFreeTest(unittest.TestCase):
    """The SPA must never reference the network (SPEC/07 §5)."""

    def test_webui_has_no_external_urls(self) -> None:
        """No ``http://`` or ``https://`` literal anywhere under webui/."""
        for path in sorted(WEBUI_DIR.glob("*")):
            if not path.is_file():
                continue
            text = path.read_text(encoding="utf-8")
            self.assertNotIn("http://", text, str(path))
            self.assertNotIn("https://", text, str(path))


class HostGuardTest(unittest.TestCase):
    """A non-loopback bind requires ``--allow-lan`` (SPEC/07 §1)."""

    def test_non_loopback_without_allow_lan_exits_nonzero(self) -> None:
        """``--host 0.0.0.0`` without ``--allow-lan`` exits non-zero with a message."""
        import os

        env = dict(os.environ)
        env["PYTHONPATH"] = str(REPO_ROOT / "src")
        proc = subprocess.run(
            [
                sys.executable,
                "-m",
                "vault.web",
                "--host",
                "0.0.0.0",
                "--port",
                "0",
            ],
            cwd=str(REPO_ROOT),
            env=env,
            capture_output=True,
            text=True,
            timeout=60,
        )
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("allow-lan", proc.stderr)
        self.assertNotIn("Access token", proc.stdout)


if __name__ == "__main__":  # pragma: no cover - manual run
    unittest.main()


class EmojiTest(_WebTestCase):
    """The emoji label surface (SPEC/07 §9)."""

    def setUp(self) -> None:
        super().setUp()
        self.session.mkdir("notes")
        self.session.write_file("notes/a.md", b"# a\n")

    def test_palette_is_quiet_and_readable_before_unlocking(self) -> None:
        """The picker list is static metadata: no unlock, no content, no state change."""
        status, data = self.call("vault.emoji_palette")
        self.assertEqual(status, 200, data)
        groups = data["result"]["groups"]
        self.assertTrue(groups)
        self.assertTrue(all(group["items"] for group in groups))
        self.assertTrue(all(str(g["group"]).startswith("emoji.group.") for g in groups))

    def test_set_label_on_a_folder_and_read_it_back(self) -> None:
        """The label reaches the listing row the browser renders."""
        self.unlock()
        status, data = self.call("vault.set_emoji", {"path": "/notes", "emoji": "🗂️"})
        self.assertEqual(status, 200, data)
        self.assertEqual(data["result"]["emoji"], "🗂️")
        self.assertEqual(data["result"]["name"], "notes")

        status, data = self.call("vault.list_folder", {"path": "/"})
        entry = next(e for e in data["result"]["entries"] if e["name"] == "notes")
        self.assertEqual(entry["emoji"], "🗂️")

    def test_set_label_on_a_file_and_read_it_back(self) -> None:
        """The note payload carries it too, so the note head can show it."""
        self.unlock()
        status, data = self.call("vault.set_emoji", {"path": "/notes/a.md", "emoji": "📝"})
        self.assertEqual(status, 200, data)
        status, data = self.call("vault.read_file", {"path": "/notes/a.md"})
        self.assertEqual(data["result"]["emoji"], "📝")
        status, data = self.call("vault.search_filenames", {"query": "a.md"})
        hits = data["result"]["results"]
        self.assertEqual(hits[0]["emoji"], "📝")

    def test_clearing_a_label(self) -> None:
        """An empty string clears it and the listing stops showing a prefix."""
        self.unlock()
        self.call("vault.set_emoji", {"path": "/notes", "emoji": "🗂️"})
        status, data = self.call("vault.set_emoji", {"path": "/notes", "emoji": ""})
        self.assertEqual(status, 200, data)
        self.assertIsNone(data["result"]["emoji"])

    def test_a_favicon_label_round_trips_in_every_payload(self) -> None:
        """Set, list, read and clear a public site icon (a data URI)."""
        self.unlock()
        status, data = self.call("vault.set_icon", {"path": "/notes/a.md", "icon": FAVICON})
        self.assertEqual(status, 200, data)
        self.assertEqual(data["result"]["icon"], FAVICON)
        status, data = self.call("vault.list_folder", {"path": "/notes"})
        entry = next(e for e in data["result"]["entries"] if e["name"] == "a.md")
        self.assertEqual(entry["icon"], FAVICON)
        status, data = self.call("vault.read_file", {"path": "/notes/a.md"})
        self.assertEqual(data["result"]["icon"], FAVICON)
        status, data = self.call("vault.search_filenames", {"query": "a.md"})
        self.assertEqual(data["result"]["results"][0]["icon"], FAVICON)
        status, data = self.call("vault.set_icon", {"path": "/notes/a.md", "icon": None})
        self.assertEqual(status, 200, data)
        self.assertIsNone(data["result"]["icon"])

    def test_a_favicon_must_be_a_small_image_data_uri(self) -> None:
        """A word, an oversized value and a non-base64 payload are BAD_REQUEST."""
        self.unlock()
        for bad in ("notes", "data:image/png;base64," + "A" * (200 * 1024)):
            status, data = self.call("vault.set_icon", {"path": "/notes/a.md", "icon": bad})
            self.assertEqual(status, 400, data)
            self.assertEqual(data["error"]["code"], "BAD_REQUEST")

    def test_labels_are_refused_when_they_are_not_glyphs(self) -> None:
        """A word and an over-long value are both BAD_REQUEST."""
        self.unlock()
        for bad in ("notes", "📁" * 20):
            status, data = self.call("vault.set_emoji", {"path": "/notes", "emoji": bad})
            self.assertEqual(status, 400, data)
            self.assertEqual(data["error"]["code"], "BAD_REQUEST")

    def test_unknown_path_is_not_found(self) -> None:
        """Labelling a path that does not exist is NOT_FOUND."""
        self.unlock()
        status, data = self.call("vault.set_emoji", {"path": "/ghost", "emoji": "⭐"})
        self.assertEqual(data["error"]["code"], "NOT_FOUND")

    def test_a_locked_browser_cannot_relabel(self) -> None:
        """It is a write: a locked vault refuses it rather than queueing it."""
        self.unlock()
        self.session.lock()
        status, data = self.call("vault.set_emoji", {"path": "/notes", "emoji": "🗂️"})
        self.assertEqual(data["error"]["code"], "VAULT_LOCKED")


class EmojiSpaTest(unittest.TestCase):
    """Both listings of the browser render the label beside the name (web UI)."""

    def setUp(self) -> None:
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")

    def _function(self, name: str) -> str:
        """Return the source of ``function <name>(…​) { … }`` by brace matching."""
        start = self.js.index(f"function {name}(")
        index = self.js.index("{", start)
        depth = 0
        for offset in range(index, len(self.js)):
            if self.js[offset] == "{":
                depth += 1
            elif self.js[offset] == "}":
                depth -= 1
                if depth == 0:
                    return self.js[start : offset + 1]
        raise AssertionError(f"unbalanced braces in {name}")

    def test_the_folder_list_uses_the_label_with_a_folder_fallback(self) -> None:
        """A labelled folder shows its glyph (or favicon); an unlabelled one shows 📁."""
        body = self._function("renderFolderView")
        self.assertIn('emojiSpan(entry, "📁")', body)

    def test_a_favicon_wins_over_the_emoji(self) -> None:
        """The shared helper paints an <img> when the path has an icon, else the emoji."""
        body = self._function("emojiSpan")
        self.assertIn("entry.icon", body)
        self.assertIn('className = "row-icon"', body)
        self.assertIn("entry.emoji", body)

    def test_the_note_and_folder_rows_carry_the_label(self) -> None:
        """Files and note rows render it as their own span, beside the name."""
        self.assertIn("emojiSpan(entry)", self._function("renderFolderView"))
        self.assertIn("emojiSpan(hit)", self._function("renderSearchResults"))
        self.assertIn("emojiSpan(state.file)", self._function("renderNoteView"))

    def test_the_picker_posts_the_label_and_refreshes(self) -> None:
        """Saving calls ``vault.set_emoji`` and re-renders the surfaces on screen."""
        body = self._function("editEmoji")
        self.assertIn('call("vault.set_emoji"', body)
        self.assertLess(body.index("EMOJI_MAX"), body.index('call("vault.set_emoji"'))
        self.assertIn("refreshAfterEmoji()", body)

    def test_the_context_menu_offers_the_picker(self) -> None:
        """Right-clicking any row offers the emoji action."""
        body = self._function("showContextMenu")
        self.assertIn('t("menu.emoji")', body)
        self.assertIn("editEmoji(entry)", body)

    def test_the_palette_comes_from_the_service(self) -> None:
        """The SPA never hard-codes the groups, and a failed fetch still opens the dialog."""
        body = self._function("loadEmojiPalette")
        self.assertIn('call("vault.emoji_palette"', body)
        self.assertIn(".catch(", body)


class EmojiUiTest(unittest.TestCase):
    """The desktop picker reads the same palette and keeps the name untouched."""

    def test_display_name_prefixes_only_when_labelled(self) -> None:
        """``display_name`` is a pure prefix helper; no label means no change at all."""
        from vault.ui.models import display_name

        self.assertEqual(display_name("notes"), "notes")
        self.assertEqual(display_name("notes", ""), "notes")
        self.assertEqual(display_name("notes", None), "notes")
        self.assertEqual(display_name("notes", "🗂️"), "🗂️ notes")
        self.assertEqual(display_name("notes", "  🗂️ "), "🗂️ notes")

    def test_the_dialog_offers_the_palette_and_an_explicit_clearing(self) -> None:
        """The picker carries the hint and a "no emoji" action; its value can be empty."""
        import inspect

        from vault.ui import emoji_dialog

        source = inspect.getsource(emoji_dialog)
        self.assertIn("emoji.clear", source)
        self.assertIn("emoji.hint", source)
        self.assertTrue(callable(emoji_dialog.EmojiDialog.value))

    def test_the_controller_reads_the_palette_from_the_service(self) -> None:
        """``edit_emoji`` never hard-codes glyphs: it asks the service, then posts the label."""
        import inspect

        from vault.ui import app as app_module

        source = inspect.getsource(app_module.VaultApplication.edit_emoji)
        self.assertIn("vault.emoji_palette", source)
        self.assertIn("vault.set_emoji", source)


class PrintSpaTest(unittest.TestCase):
    """Printing a note: only the document reaches paper, in full, and the paper can be turned.

    The layout claims of the print block are measured in a real browser (headless Chrome, print
    media) during the change that added them; these tests pin the rules that make it work, so a
    later edit cannot quietly put the header back on the page or clip a long note at the fold.
    """

    def setUp(self) -> None:
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        self.css = (WEBUI_DIR / "styles.css").read_text(encoding="utf-8")
        self.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")
        self.print_block = self.css[self.css.index("@media print {") :]

    def _function(self, name: str) -> str:
        """Return the source of ``function <name>(…) { … }`` by brace matching."""
        start = self.js.index(f"function {name}(")
        index = self.js.index("{", start)
        depth = 0
        for offset in range(index, len(self.js)):
            if self.js[offset] == "{":
                depth += 1
            elif self.js[offset] == "}":
                depth -= 1
                if depth == 0:
                    return self.js[start : offset + 1]
        raise AssertionError(f"unbalanced braces in {name}")

    def test_the_print_block_repaints_the_page_for_paper(self) -> None:
        """Paper is white with dark text, whatever theme the interface is wearing."""
        for selector in (
            ".app-header", ".statusbar", ".panel-left", ".note-actions", ".note-input",
            "#note-crumbs", "#note-tags", "#note-source", "#modal-root", "#toast-root",
            ".view-pane:not(#view-note)",
        ):
            self.assertIn(selector, self.print_block, selector)
        for rule in ("--bg: #ffffff", "--text: #111111", "background: #fff !important",
                     "color: #111 !important"):
            self.assertIn(rule, self.print_block, rule)

    def test_the_shell_stops_clipping_the_document_at_one_viewport(self) -> None:
        """`#app-view` is a `100dvh` column with scrolling panels on screen — not on paper."""
        self.assertIn(
            "#app-view { display: block !important; height: auto !important; "
            "overflow: visible !important; }",
            self.print_block,
        )
        self.assertIn(".panel { overflow: visible !important", self.print_block)
        self.assertIn(".layout { display: block !important", self.print_block)
        # a long code line must wrap instead of being clipped by `overflow: auto`
        self.assertIn("white-space: pre-wrap !important", self.print_block)
        self.assertIn("@page { margin:", self.print_block)
        for rule in ("break-inside: avoid", "break-after: avoid", "display: table-header-group"):
            self.assertIn(rule, self.print_block, rule)
        # the file note is metadata on paper, and only when the file has one
        self.assertIn("#file-note-print:not([hidden]) { display: block !important; }",
                      self.print_block)

    def test_the_note_view_carries_the_print_controls(self) -> None:
        """A print button, and the paper orientation next to it — both in the note's own row."""
        self.assertIn('id="btn-note-print"', self.html)
        self.assertIn('data-i18n="web.print"', self.html)
        self.assertIn('id="print-orientation"', self.html)
        self.assertIn('<option value="portrait" data-i18n="web.print_portrait">', self.html)
        self.assertIn('<option value="landscape" data-i18n="web.print_landscape">', self.html)
        self.assertIn('id="file-note-print"', self.html)

    def test_the_button_hands_over_to_the_browser_dialog(self) -> None:
        """No export endpoint and no server round-trip: the page *is* the document."""
        self.assertIn("window.print()", self.js)

    def test_the_paper_orientation_is_written_into_the_document(self) -> None:
        """Ctrl+P must honour the choice too, so it goes in as an `@page` rule, not a button state."""
        body = self._function("applyPrintOrientation")
        self.assertIn('"@media print { @page { size: A4 " + value', body)
        # session storage, like the language and the theme: this interface writes nothing to disk
        self.assertIn("sessionStorage.setItem(PRINT_KEY", body)
        self.assertIn("sessionStorage.getItem(PRINT_KEY", self._function("savedPrintOrientation"))
        self.assertIn('mode === "landscape" ? "landscape" : "portrait"', body)
        self.assertIn("applyPrintOrientation(savedPrintOrientation())", self.js)
        self.assertIn('"#print-orientation"', self.js)

    def test_printing_is_offered_only_when_there_is_something_to_print(self) -> None:
        """A secret's text never reaches the browser, and a non-image blob has only a placeholder."""
        body = self._function("renderNoteView")
        self.assertIn('state.file.sensitivity === "normal"', body)
        self.assertIn('"#btn-note-print"', body)
        self.assertIn('"#print-orientation"', body)
        self.assertIn("fileNotePrint", body)
        # a file note is mirrored for paper only when the file has one — otherwise the print block
        # would leave an empty line of metadata on the page
        self.assertIn("fileNotePrint.hidden = !notePrintText", body)
        self.assertIn('"#file-note-print"', body)

    def test_the_print_labels_exist_in_every_language(self) -> None:
        keys = ("web.print", "web.print_title", "web.print_orientation",
                "web.print_portrait", "web.print_landscape")
        languages = sorted(I18N_DIR.glob("*.json"))
        self.assertTrue(languages, "no interface languages found")
        for path in languages:
            data = json.loads(path.read_text(encoding="utf-8"))
            for key in keys:
                self.assertIn(key, data, f"{key} missing in {path.name}")
                self.assertTrue(str(data[key]).strip(), f"{key} empty in {path.name}")


class DownloadTest(unittest.TestCase):
    """Downloading a note: the file's own bytes, saved under the file's own name.

    The bytes come from /api/blob (the only reader that hands out a `normal` file), and a plain
    `<a download href="/api/blob?…">` cannot be used — the token only rides on a fetch header.
    """

    def setUp(self) -> None:
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        self.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")

    def test_the_note_view_carries_a_download_button(self) -> None:
        self.assertIn('id="btn-note-download"', self.html)
        self.assertIn('data-i18n="web.download"', self.html)
        self.assertIn('"#btn-note-download"', self.js)

    def test_the_saved_name_is_the_files_own_name(self) -> None:
        body = self.js[self.js.index('var downloadHandler = function') :]
        body = body[: body.index("};\n") + 2]
        self.assertIn("link.download = name", body)
        self.assertIn("var name = state.file.name", body)
        # the button is only offered where /api/blob will answer
        self.assertIn('state.file.sensitivity !== "normal"', body)

    def test_the_download_labels_exist_in_every_language(self) -> None:
        for path in sorted(I18N_DIR.glob("*.json")):
            data = json.loads(path.read_text(encoding="utf-8"))
            for key in ("web.download", "web.download_title"):
                self.assertIn(key, data, f"{key} missing in {path.name}")
                self.assertTrue(str(data[key]).strip(), f"{key} empty in {path.name}")


class LearningTest(_WebTestCase):
    """The learning cycle over the web API: the four actions and the due/upcoming split."""

    def setUp(self) -> None:
        super().setUp()
        self.session.mkdir("notes")
        self.session.write_file("notes/card.md", b"# card\n")

    def test_start_list_review_reset_stop(self) -> None:
        """One round trip through every action, over ``/api/call``."""
        self.unlock()
        status, data = self.call("vault.learning_start", {"path": "/notes/card.md"})
        self.assertEqual(status, 200, data)
        self.assertEqual(data["result"]["stage"], 0)
        self.assertEqual(data["result"]["total"], 6)

        status, data = self.call("vault.learning_list")
        self.assertEqual([card["path"] for card in data["result"]["upcoming"]],
                         ["/notes/card.md"])
        self.assertEqual(data["result"]["due"], [])
        self.assertEqual(data["result"]["intervals"], [1, 2, 4, 8, 16, 32])

        status, data = self.call("vault.learning_seen", {"path": "/notes/card.md"})
        self.assertEqual(data["result"]["stage"], 1)

        status, data = self.call("vault.learning_reset", {"path": "/notes/card.md"})
        self.assertEqual(data["result"]["stage"], 0)

        status, data = self.call("vault.learning_stop", {"path": "/notes/card.md"})
        self.assertTrue(data["result"]["removed"])
        self.assertEqual(self.call("vault.learning_list")[1]["result"]["upcoming"], [])

    def test_a_folder_is_not_a_card(self) -> None:
        """The cycle is for notes; a folder is refused, not silently accepted."""
        self.unlock()
        status, data = self.call("vault.learning_start", {"path": "/notes"})
        self.assertEqual(data["error"]["code"], "BAD_REQUEST")

    def test_reviewing_a_note_that_is_not_in_learning(self) -> None:
        """Nothing to advance: NOT_FOUND rather than a quiet new card."""
        self.unlock()
        status, data = self.call("vault.learning_seen", {"path": "/notes/card.md"})
        self.assertEqual(data["error"]["code"], "NOT_FOUND")

    def test_a_locked_browser_reads_the_queue_but_cannot_review(self) -> None:
        """The schedule is metadata (readable while locked); recording a review is a write."""
        self.unlock()
        self.call("vault.learning_start", {"path": "/notes/card.md"})
        self.session.lock()
        status, data = self.call("vault.learning_list")
        self.assertEqual(status, 200, data)
        self.assertEqual(len(data["result"]["upcoming"]), 1)
        status, data = self.call("vault.learning_seen", {"path": "/notes/card.md"})
        self.assertEqual(data["error"]["code"], "VAULT_LOCKED")


class LearningSpaTest(unittest.TestCase):
    """The SPA's learning surface: one sidebar entry, one hash route, the card and its actions."""

    def setUp(self) -> None:
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        self.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")

    def _function(self, name: str) -> str:
        """Return the source of ``function <name>(…​) { … }`` by brace matching."""
        start = self.js.index(f"function {name}(")
        index = self.js.index("{", start)
        depth = 0
        for offset in range(index, len(self.js)):
            if self.js[offset] == "{":
                depth += 1
            elif self.js[offset] == "}":
                depth -= 1
                if depth == 0:
                    return self.js[start : offset + 1]
        raise AssertionError(f"unbalanced braces in {name}")

    def test_the_sidebar_carries_one_entry_and_a_count(self) -> None:
        """A destination of its own, with the number of cards waiting today."""
        self.assertIn('id="btn-learn"', self.html)
        self.assertIn('id="learn-count"', self.html)
        self.assertIn("renderLearnBadge()", self._function("refreshLearning"))

    def test_the_view_is_a_hash_route(self) -> None:
        """Back/Forward and a reload return to the cycle, like every other destination."""
        self.assertIn('hash.indexOf("#/learn")', self._function("applyRoute"))
        self.assertIn('window.location.hash = "#/learn"', self._function("navigateLearn"))

    def test_the_card_starts_hidden_and_renders_the_note(self) -> None:
        """A flashcard, not a page: the text is behind «نمایش متن» and is the note's own render."""
        show = self._function("showLearnCard")
        self.assertIn("body.hidden = true", show)
        self.assertIn('t("learn.secret_note")', show)
        load = self._function("loadLearnBody")
        for marker in ("renderMarkdown(", "hydrateCodeBlocks(", "hydrateImages("):
            self.assertIn(marker, load)

    def test_the_four_actions_are_wired(self) -> None:
        """Reveal, review, restart, leave — each one a handler, none a dead button."""
        for selector, handler in (
            ("#btn-learn-reveal", "toggleReveal"),
            ("#btn-learn-seen", "markLearnSeen"),
            ("#btn-learn-reset", "resetLearnCard"),
            ("#btn-learn-stop", "stopLearnCard"),
        ):
            self.assertIn(f'"{selector}"', self.js)
            self.assertIn(f"function {handler}(", self.js)

    def test_reset_and_stop_ask_before_they_act(self) -> None:
        """A mis-click must not restart or drop a schedule."""
        self.assertIn('confirmDialog(t("learn.reset_confirm")', self._function("resetLearnCard"))
        self.assertIn('confirmDialog(t("learn.stop_confirm")', self._function("stopLearnCard"))

    def test_the_note_offers_the_cycle_and_names_its_state(self) -> None:
        """One button on the note head: add it, or open the cycle it is already in."""
        self.assertIn('id="btn-note-learn-top"', self.html)
        body = self._function("renderNoteView")
        self.assertIn('t("learn.in_progress")', body)
        self.assertIn('t("learn.start")', body)
        self.assertIn("toggleNoteLearning", self.js)

    def test_a_reviewed_card_gives_way_to_the_next_one(self) -> None:
        """Reviewing with more cards waiting shows the next card, not an empty pane."""
        body = self._function("markLearnSeen")
        self.assertIn("vault.learning_seen", body)
        self.assertIn("showLearnCard(due[0])", body)

    def test_the_learning_labels_exist_in_every_language(self) -> None:
        """Every label the page asks for is translated — no ‹learn.*› leaks into the UI."""
        used = set(re.findall(r't\("(learn\.[a-z_]+)"', self.js)) | set(
            re.findall(r'data-i18n="(learn\.[a-z_]+)"', self.html)
        )
        self.assertTrue(used)
        for path in sorted(I18N_DIR.glob("*.json")):
            data = json.loads(path.read_text(encoding="utf-8"))
            missing = sorted(key for key in used if key not in data)
            self.assertEqual(missing, [], f"{path.name}: {missing}")


class GraphIncrementalTest(_WebTestCase):
    """The web API for incremental knowledge-graph loading."""

    def test_graph_incremental_via_api(self) -> None:
        """POST /api/call vault.graph supports limit, seeds, and exclude."""
        for name in ("hub", "mid", "leaf1", "leaf2"):
            self.call("vault.write_file", {"path": f"/graph/{name}.md", "content": f"# {name}"})
        self.call(
            "vault.set_relations",
            {
                "path": "/graph/hub.md",
                "relations": [
                    {"label": "r", "target": "/graph/mid.md"},
                    {"label": "r", "target": "/graph/leaf1.md"},
                ],
            },
        )
        self.call(
            "vault.set_relations",
            {"path": "/graph/mid.md", "relations": [{"label": "r", "target": "/graph/leaf2.md"}]},
        )

        status, first = self.call("vault.graph", {"limit": 2})
        self.assertEqual(status, 200)
        res1 = first["result"]
        self.assertEqual([n["path"] for n in res1["nodes"]], ["/graph/hub.md", "/graph/mid.md"])
        self.assertEqual(res1["total_nodes"], 4)
        self.assertTrue(res1["has_more"])

        status, second = self.call(
            "vault.graph",
            {"limit": 2, "seeds": ["/graph/mid.md"], "exclude": ["/graph/hub.md", "/graph/mid.md"]},
        )
        self.assertEqual(status, 200)
        res2 = second["result"]
        self.assertEqual([n["path"] for n in res2["nodes"]], ["/graph/leaf2.md"])
        self.assertTrue(res2["has_more"])


class GraphIncrementalSpaTest(unittest.TestCase):
    """The SPA's Cytoscape.js knowledge graph: offline bundle, full-graph fetch, filters, local view."""

    def setUp(self) -> None:
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")

    def _function(self, name: str) -> str:
        start = self.js.index(f"function {name}(")
        index = self.js.index("{", start)
        depth = 0
        for offset in range(index, len(self.js)):
            if self.js[offset] == "{":
                depth += 1
            elif self.js[offset] == "}":
                depth -= 1
                if depth == 0:
                    return self.js[start : offset + 1]
        raise AssertionError(f"unbalanced braces in {name}")

    def test_loads_cytoscape_bundle_and_fetches_full_graph(self) -> None:
        self.assertIn('var GRAPH_MODULE = "/static/vendor/cytoscape-graph.js";', self.js)
        load = self._function("loadGraph")
        self.assertIn("ensureGraphEngine()", load)
        self.assertIn('call("vault.graph", {})', load)

    def test_edge_labels_hidden_until_highlight_or_toggle(self) -> None:
        style_fn = self._function("buildGraphStyle")
        self.assertIn('"label": ""', style_fn)
        self.assertIn("edge.show-label, edge.highlighted", style_fn)
        self.assertIn('"curve-style": "bezier"', style_fn)

    def test_filters_and_local_graph_exist(self) -> None:
        filters = self._function("applyGraphFilters")
        self.assertIn("filtered-out", filters)
        self.assertIn("graphView.localRoot", filters)
        local_fn = self._function("focusLocalGraph")
        self.assertIn("graphView.localRoot = path", local_fn)
        self.assertIn("applyGraphFilters()", local_fn)

    def test_entity_type_and_folder_color(self) -> None:
        self.assertIn("GRAPH_PALETTE", self.js)
        render_fn = self._function("renderGraph")
        self.assertIn("graphFolderColor(", render_fn)
        info_fn = self._function("renderGraphInfo")
        self.assertIn("graph-info__type", info_fn)
        self.assertIn("focusLocalGraph(", info_fn)

class AppearanceThemeSpaTest(unittest.TestCase):
    """Header appearance popover, curated theme presets, accent colors, and i18n parity."""

    def setUp(self) -> None:
        self.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")

    def test_header_carries_appearance_popover_and_title(self) -> None:
        head = self.html.split('class="app-header"')[1].split("</header>")[0]
        for marker in ('id="header-title"', 'id="btn-appearance"', 'id="appearance-menu"',
                       'id="btn-theme"', 'id="btn-settings"', 'id="win-controls"'):
            self.assertIn(marker, head)

    def test_presets_and_accents_wired_in_spa(self) -> None:
        for marker in ("THEME_PRESETS", "ACCENT_COLORS", "function setThemePreset(",
                       "function setAccent(", "function renderAppearanceMenu("):
            self.assertIn(marker, self.js)
        self.assertNotIn("localStorage.setItem(TOKEN_KEY", self.js)
        self.assertNotIn("localStorage.setItem(LANG_KEY", self.js)

    def test_i18n_keys_match_exactly(self) -> None:
        fa = json.loads((REPO_ROOT / "i18n" / "fa.json").read_text(encoding="utf-8"))
        en = json.loads((REPO_ROOT / "i18n" / "en.json").read_text(encoding="utf-8"))
        self.assertEqual(set(fa.keys()), set(en.keys()))


class ChatApiTest(_WebTestCase):
    """Web /api/call endpoints for encrypted chat logs."""

    def setUp(self) -> None:
        super().setUp()
        self.unlock()

    def test_chat_crud_and_search_over_api(self) -> None:
        st, data = self.call(
            "vault.chat_save",
            {
                "id": "web-chat-1",
                "title": "گفتگو وب",
                "chat_time": "2025-09-01T15:00:00Z",
                "source": "chatgpt",
                "tags": ["وب"],
                "messages": [
                    {"role": "user", "content": "سلام از وب"},
                    {"role": "assistant", "content": "سلام عزیز", "thinking": "نکته داخلی وب"},
                ],
            },
        )
        self.assertEqual(st, 200)
        self.assertTrue(data["ok"])
        saved = data["result"]
        self.assertTrue(saved["created"])
        self.assertEqual(saved["id"], "web-chat-1")

        _, data = self.call("vault.chat_list", {})
        self.assertEqual(data["result"]["total"], 1)

        _, data = self.call("vault.chat_search", {"query": "داخلی", "include_thinking": True})
        self.assertEqual(data["result"]["count"], 1)
        self.assertEqual(data["result"]["results"][0]["match_field"], "thinking")

        _, data = self.call(
            "vault.chat_append",
            {"id": "web-chat-1", "messages": [{"role": "user", "content": "پیام دوم"}]},
        )
        self.assertEqual(data["result"]["appended"], 1)

        _, data = self.call("vault.chat_get", {"id": "web-chat-1"})
        self.assertEqual(data["result"]["message_count"], 3)

        _, data = self.call("vault.chat_delete", {"id": "web-chat-1"})
        self.assertTrue(data["result"]["deleted"])

        self.call(
            "vault.chat_save",
            {
                "id": "web-bulk-1",
                "title": "Bulk 1",
                "project": "secure-vault",
                "messages": [{"role": "user", "content": "one"}],
            },
        )
        self.call(
            "vault.chat_save",
            {
                "id": "web-bulk-2",
                "title": "Bulk 2",
                "project": "najm-portal",
                "messages": [{"role": "user", "content": "two"}],
            },
        )
        _, listed_p = self.call("vault.chat_list", {"project": "secure-vault"})
        self.assertEqual(listed_p["result"]["total"], 1)
        _, del_many = self.call("vault.chat_delete_many", {"ids": ["web-bulk-1", "web-bulk-2"]})
        self.assertEqual(del_many["result"]["count"], 2)


class ChatSpaTest(unittest.TestCase):
    """Static assertions for the chat logs SPA views, routing, and i18n."""

    def setUp(self) -> None:
        self.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        self.css = (WEBUI_DIR / "styles.css").read_text(encoding="utf-8")

    def test_chat_markup_and_nav_wiring(self) -> None:
        for marker in (
            'data-nav="chats"',
            'id="chats-nav-count"',
            'id="view-chats"',
            'id="chats-search-form"',
            'id="btn-chats-search-thinking"',
            'id="chats-filter-project"',
            'id="chats-filter-source"',
            'id="chats-filter-model"',
            'id="chats-filter-tag"',
            'id="chats-filter-thinking"',
            'id="chats-filter-date"',
            'id="chats-sort"',
            'id="chats-bulk-bar"',
            'id="btn-chats-bulk-delete"',
            'id="chats-pagination"',
            'id="chats-list"',
            'id="view-chat"',
            'id="chat-detail-title"',
            'id="chat-messages"',
            'id="btn-chat-toggle-thinking"',
        ):
            self.assertIn(marker, self.html, marker)

    def test_chat_routes_and_markdown_rendering(self) -> None:
        self.assertIn('if (view === "chat") { active = "chats"; }', _spa_function(self.js, "markNav"))
        self.assertIn('if (name === "chats") { openChats(); return; }', _spa_function(self.js, "navGo"))
        route = _spa_function(self.js, "applyRoute")
        self.assertIn("#/chat/", route)
        self.assertIn("#/chats", route)
        show = _spa_function(self.js, "showView")
        self.assertIn('"chats"', show)
        self.assertIn('"chat"', show)
        detail = _spa_function(self.js, "renderChatDetail")
        self.assertIn("renderMarkdown(msg.thinking", detail)
        self.assertIn("renderMarkdown(msg.content", detail)
        self.assertIn("hydrateCodeBlocks(", detail)
        self.assertIn(".chat-thinking", self.css)
        self.assertIn("#view-chats, #view-chat", self.css)
        self.assertIn("#view-chats > *, #view-chat > *", self.css)


class BrowserSpaTest(unittest.TestCase):
    """Static assertions for the browser (bookmarks + history) SPA section."""

    def setUp(self) -> None:
        self.html = (WEBUI_DIR / "index.html").read_text(encoding="utf-8")
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")
        self.css = (WEBUI_DIR / "styles.css").read_text(encoding="utf-8")

    def test_browser_markup_and_nav_wiring(self) -> None:
        for marker in (
            'data-nav="browser"',
            'data-icon="globe"',
            'id="view-browser"',
            'id="browser-crumb"',
            'id="browser-total"',
            'id="tab-bookmarks"',
            'id="tab-history"',
            'id="browser-bookmarks-pane"',
            'id="browser-history-pane"',
            'id="bookmarks-search-form"',
            'id="bookmarks-search"',
            'id="bookmarks-category"',
            'id="bookmarks-sort"',
            'id="bookmarks-empty"',
            'id="bookmarks-list"',
            'id="history-search-form"',
            'id="history-search"',
            'id="history-range"',
            'id="history-empty"',
            'id="history-list"',
            'id="bookmarks-pagination"',
            'id="bookmarks-page-info"',
            'id="bookmarks-page-controls"',
            'id="history-pagination"',
            'id="history-page-info"',
            'id="history-page-controls"',
            'id="btn-bookmark-new"',
            'id="btn-browser-clear-history"',
        ):
            self.assertIn(marker, self.html, marker)
        self.assertNotIn('id="history-more"', self.html)
        self.assertNotIn("browser.load_more", self.html)
        for pager_class in ("chats-pagination", "chats-page-info", "chats-page-controls"):
            self.assertIn(pager_class, self.html, pager_class)

    def test_browser_routes_and_navigation(self) -> None:
        self.assertIn('if (name === "browser") { openBrowser("bookmarks"); return; }',
                      _spa_function(self.js, "navGo"))
        self.assertIn('if (view === "browser") { active = "browser"; }',
                      _spa_function(self.js, "markNav"))
        route = _spa_function(self.js, "applyRoute")
        self.assertIn('hash === "#/browser"', route)
        self.assertIn('#/browser/history', route)
        self.assertIn('loadBrowser(', route)
        show = _spa_function(self.js, "showView")
        self.assertIn('"browser"', show)
        self.assertIn('"#/browser/"',
                      _spa_function(self.js, "openBrowser"))

    def test_browser_actions_use_the_vault_browser_methods(self) -> None:
        for name in ("openBrowser", "loadBrowser", "openBookmarkDialog"):
            self.assertIn(f"function {name}(", self.js)
        for method in (
            "vault.bookmark_list",
            "vault.bookmark_save",
            "vault.bookmark_delete",
            "vault.history_list",
            "vault.history_delete",
            "vault.history_clear",
        ):
            self.assertIn(f'call("{method}"', self.js, method)
        self.assertIn('showView("browser")', _spa_function(self.js, "loadBrowser"))
        dialog = _spa_function(self.js, "openBookmarkDialog")
        self.assertIn('id = "bm-title"', dialog)
        self.assertIn('id = "bm-url"', dialog)
        self.assertIn('id = "bm-desc"', dialog)
        self.assertIn('id = "bm-category"', dialog)
        self.assertIn('"bm-cat-list"', dialog)
        history = _spa_function(self.js, "loadHistory")
        self.assertIn('"vault.history_list"', history)
        self.assertIn("offset", history)
        self.assertIn("from", history)

    def test_user_browser_data_is_rendered_as_text(self) -> None:
        for name in (
            "renderBookmarks",
            "buildBookmarkCard",
            "renderHistory",
            "buildHistoryRow",
            "openBookmarkDialog",
            "renderBookmarkCategoryOptions",
        ):
            body = _spa_function(self.js, name)
            self.assertNotIn("innerHTML", body, name)
        self.assertIn("textContent", _spa_function(self.js, "buildBookmarkCard"))
        self.assertIn("textContent", _spa_function(self.js, "buildHistoryRow"))
        self.assertIn('setAttribute("rel", "noopener noreferrer")',
                      _spa_function(self.js, "buildBookmarkCard"))
        self.assertIn('setAttribute("rel", "noopener noreferrer")',
                      _spa_function(self.js, "buildHistoryRow"))

    def test_browser_links_only_follow_safe_http_urls(self) -> None:
        safe = _spa_function(self.js, "safeHttpUrl")
        self.assertIn("new URL(", safe)
        self.assertIn('parsed.protocol === "http:"', safe)
        self.assertIn('parsed.protocol === "https:"', safe)
        for name, source in (
            ("buildBookmarkCard", "bookmark.url"),
            ("buildHistoryRow", "entry.url"),
        ):
            body = _spa_function(self.js, name)
            self.assertIn(f"safeHttpUrl({source})", body, name)
            self.assertIn('title.setAttribute("href", safeUrl)', body, name)
            self.assertIn('createElement(safeUrl ? "a" : "span")', body, name)
            self.assertIn("is-disabled", body, name)
            self.assertNotIn(f'title.setAttribute("href", {source}', body, name)
        self.assertIn(".bm-title.is-disabled", self.css)
        self.assertIn(".hist-title.is-disabled", self.css)

    def test_browser_list_params_are_explicit(self) -> None:
        bookmarks = _spa_function(self.js, "loadBookmarks")
        self.assertIn("category: b.category === null ? null", bookmarks)
        self.assertIn("limit: pageSize", bookmarks)
        self.assertIn("offset: (page - 1) * pageSize", bookmarks)
        history = _spa_function(self.js, "loadHistory")
        self.assertIn("from: from", history)
        self.assertIn("to: null", history)
        self.assertIn("limit: pageSize", history)
        self.assertIn("offset: (page - 1) * pageSize", history)
        self.assertNotIn("history-more", self.js)
        self.assertNotIn("loadHistory(true)", self.js)
        self.assertIn("var BOOKMARK_PAGE_SIZE = 50;", self.js)
        self.assertIn("var HISTORY_PAGE_SIZE = 50;", self.js)
        self.assertIn("bookmarksPage: 1", self.js)
        self.assertIn("bookmarksPageSize: 50", self.js)
        self.assertIn("historyPage: 1", self.js)
        self.assertIn("historyPageSize: 50", self.js)
        for name in ("renderBookmarksPager", "renderHistoryPager"):
            body = _spa_function(self.js, name)
            self.assertIn("chats.page_prev", body, name)
            self.assertIn("chats.page_next", body, name)
            self.assertIn("chats.page_info", body, name)
        self.assertIn("content-visibility: auto", self.css)
        self.assertIn("contain-intrinsic-size: auto 64px", self.css)

    def test_browser_view_is_in_the_scrollable_view_rule(self) -> None:
        self.assertRegex(
            self.css,
            r"#view-welcome,[^{]*#view-browser[^{]*\{\s*flex:\s*1 1 auto;\s*min-height:\s*0;\s*overflow:\s*auto;",
        )

    def test_api_errors_keep_the_server_message(self) -> None:
        self.assertIn("this.message = message || code", _spa_function(self.js, "ApiError"))
        self.assertIn("err.details || {}, err.message", _spa_function(self.js, "call"))
        error_text = _spa_function(self.js, "errorText")
        self.assertIn('state.catalogue["error." + err.message]', error_text)
        self.assertLess(error_text.index("err.message"), error_text.index("err.code"))

    def test_browser_css_contract(self) -> None:
        for selector in (
            ".bm-card",
            ".browser-tab.active",
            ".hist-day",
            ".hist-row",
            ".bm-cat--none",
            "#view-browser > *",
        ):
            self.assertIn(selector, self.css, selector)


class FoldersRootSpaTest(unittest.TestCase):
    """The folders nav entry always routes to the folder root."""

    def setUp(self) -> None:
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")

    def test_folders_nav_goes_to_root(self) -> None:
        nav = _spa_function(self.js, "navGo")
        for marker in (
            'if (name === "folders") {',
            'window.location.hash !== "#/folder/"',
            'window.location.hash = "#/folder/";',
            'loadFolder("/");',
        ):
            self.assertIn(marker, nav, marker)
        start = nav.index('if (name === "folders") {')
        end = nav.index('if (name === "recents")')
        self.assertNotIn("state.cwd", nav[start:end])




class GraphAbstractSpaTest(unittest.TestCase):
    """The graph's floating card shows the clicked entity's abstract, loaded lazily and cached."""

    def setUp(self) -> None:
        self.js = (WEBUI_DIR / "app.js").read_text(encoding="utf-8")

    def test_spa_source_contract(self) -> None:
        graph_view = self.js[self.js.index("var graphView = {") : self.js.index("};", self.js.index("var graphView = {"))]
        self.assertIn("abstracts: {}", graph_view)
        render = _spa_function(self.js, "renderGraph")
        self.assertIn("graphView.abstracts = {};", render)
        info = _spa_function(self.js, "renderGraphInfo")
        self.assertIn("renderGraphAbstract(", info)
        self.assertIn("graph-info__type", info)
        self.assertIn("focusLocalGraph(", info)
        abstract = _spa_function(self.js, "renderGraphAbstract")
        self.assertIn('call("vault.read_file"', abstract)
        self.assertIn("graphView.selected !== node", abstract)
        self.assertIn('graphView.abstracts[node.path] = ""', abstract)
        for name in ("renderGraphInfo", "renderGraphAbstract", "insertGraphAbstract"):
            self.assertNotIn("request_open_secret", _spa_function(self.js, name), name)

    def test_graph_entity_abstract_behavior(self) -> None:
        node = shutil.which("node")
        if not node:
            raise unittest.SkipTest("node is not installed")
        fn = _spa_function(self.js, "graphEntityAbstract")
        cases = [
            (
                "# نجم\n\nشرکت **نورآوران** جلوه‌های معنایی نجم است.\n\n## بخش\n\n- آیتم\n",
                "شرکت نورآوران جلوه‌های معنایی نجم است.",
            ),
            (
                "\n\n# عنوان\n\nخط اول با `کد` و [پیوند](https://x.y) همراه __تاکید__.\nخط دوم همان پاراگراف.",
                "خط اول با کد و پیوند همراه تاکید. خط دوم همان پاراگراف.",
            ),
            ("فقط یک خط بدون تیتر.", "فقط یک خط بدون تیتر."),
            ("# فقط تیتر\n\n## بخش", ""),
            ("", ""),
            ("ا" * 500, "ا" * 400 + "…"),
        ]
        script = (
            "const fs = require('fs');\n"
            "const payload = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));\n"
            "const fn = new Function('return (' + payload.fn + ')')();\n"
            "process.stdout.write(JSON.stringify(payload.cases.map((c) => fn(c))));\n"
        )
        with tempfile.TemporaryDirectory() as tmp:
            script_path = Path(tmp) / "abstract.js"
            payload_path = Path(tmp) / "payload.json"
            script_path.write_text(script, encoding="utf-8")
            payload_path.write_text(
                json.dumps({"fn": fn, "cases": [source for source, _ in cases]}),
                encoding="utf-8",
            )
            proc = subprocess.run(
                [node, str(script_path), str(payload_path)],
                capture_output=True,
                text=True,
                timeout=60,
            )
        if proc.returncode != 0:
            raise AssertionError(f"node failed: {proc.stderr[-800:]}")
        results = json.loads(proc.stdout)
        for (source, expected), actual in zip(cases, results):
            self.assertEqual(actual, expected, source[:60])
        self.assertEqual(len(results[-1]), 401)
        self.assertTrue(results[-1].endswith("…"))
