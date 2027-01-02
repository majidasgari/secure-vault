"""Tests for the browser-autofill bridge (``core/credentials.py`` + ``api/browser.py``).

Three layers:

* pure helpers — body parsing, host normalisation, registrable domain and match ranking;
* the bridge itself — the credential index, the reveal rules (path containment, host match,
  switch, lock, rate limit) and the "scan is silent, reveal is audited" contract;
* the loopback HTTP surface — the two tokens stay separate, ``/api/autofill/*`` answers only the
  browser token, and every reveal lands in the access log with ``source="browser"``.

The credential bodies below are data under test (the same shape
``tools/keepass-migration/apply.py`` writes); a separate test asserts that shape has not drifted.
"""

from __future__ import annotations

import http.client
import json
import queue
import re
import socket
import sqlite3
import threading
import unicodedata
import unittest
from pathlib import Path
from unittest import mock

from support import assert_private_mode, tmp_vault
from vault.api import browser as browser_module
from vault.api.browser import BrowserBridge
from vault.api.service import Service
from vault.core import browser_data as bd
from vault.core import credentials as creds
from vault.core import journal
from vault.core import semantics
from vault.core.credentials import BROWSER_CATEGORY, CREDENTIAL_ROOT
from vault.core.security import BROWSER_CREATABLE_LEVELS, SOURCE_BROWSER, Policy
from vault.core.session import VaultSession
from vault.errors import BadRequest, PermissionDenied, VaultLocked
from vault.web.api import MUTATING_METHODS
from vault.web.server import WebServer, _bridge_route

REPO_ROOT = Path(__file__).resolve().parents[1]
IMPORTER = REPO_ROOT / "tools" / "keepass-migration" / "apply.py"

GITHUB_BODY = """# GitHub

سایت: github.com | دسته: برنامه‌نویسی

نام کاربری: max@example.com
گذرواژه: github-pass-1
آدرس: https://github.com/login
کد یکبارمصرف (otp): JBSWY3DPEHPK3PXP
برچسب‌ها: dev, code

## یادداشت
این یادداشت است، نه فیلد.
password: do-not-parse
"""

GIST_BODY = """# Gist mirror

سایت: گیت‌هاب گیست | دسته: برنامه‌نویسی

نام کاربری: gist-user
گذرواژه: gist-pass
آدرس: https://gist.github.com/
"""

BANK_BODY = """# بانک نمونه

سایت: bank.example | دسته: بانکی

نام کاربری: 1234567890
گذرواژه: bank-pass
شماره کارت: 6037-0000-0000-0000
"""

EMPTY_PASSWORD_BODY = """# No password here

سایت: notes.example | دسته: متفرقه

نام کاربری: someone
گذرواژه: —
"""


def seed(session: VaultSession, path: str, body: str, *, level: str = "secretfile") -> str:
    """Write one credential file (creating parents) and return its logical path."""
    logical = path.strip("/")
    parts = logical.split("/")
    for index in range(1, len(parts)):
        try:
            session.mkdir("/".join(parts[:index]), source="ui")
        except Exception:  # noqa: BLE001 - the folder may already exist
            pass
    session.write_file(logical, body.encode("utf-8"), source="ui", sensitivity=level)
    return "/" + logical


class ParseBodyTest(unittest.TestCase):
    """The credential body parser."""

    def test_full_body(self) -> None:
        """Every documented field is parsed and the notes section is ignored."""
        parsed = creds.parse_body(GITHUB_BODY)
        self.assertEqual(parsed["title"], "GitHub")
        self.assertEqual(parsed["site"], "github.com")
        self.assertEqual(parsed["category"], "برنامه‌نویسی")
        self.assertEqual(parsed["username"], "max@example.com")
        self.assertEqual(parsed["password"], "github-pass-1")
        self.assertEqual(parsed["url"], "https://github.com/login")
        self.assertTrue(parsed["has_otp"])
        self.assertEqual(parsed["otp"], "JBSWY3DPEHPK3PXP")
        self.assertIn("github.com", parsed["hosts"])
        self.assertTrue(parsed["has_password"])

    def test_notes_are_not_fields(self) -> None:
        """A ``label: value`` line inside the notes section is never a field."""
        parsed = creds.parse_body(GITHUB_BODY)
        self.assertNotIn("do-not-parse", json.dumps(parsed, ensure_ascii=False))

    def test_empty_password_marker(self) -> None:
        """The em-dash empty marker means "no password"."""
        parsed = creds.parse_body(EMPTY_PASSWORD_BODY)
        self.assertEqual(parsed["password"], "")
        self.assertFalse(parsed["has_password"])
        self.assertEqual(parsed["username"], "someone")

    def test_persian_site_name_still_matches_by_url(self) -> None:
        """A Persian site folder with a real URL still yields a host candidate."""
        parsed = creds.parse_body(GIST_BODY, fallback_site="گیت‌هاب گیست")
        self.assertEqual(parsed["site"], "گیت‌هاب گیست")
        self.assertEqual(parsed["hosts"], ["gist.github.com"])

    def test_fallbacks(self) -> None:
        """Missing title/site fall back to the file name and its parent folder."""
        parsed = creds.parse_body("نام کاربری: u\nگذرواژه: p\n", fallback_title="entry.md", fallback_site="arusha.dev")
        self.assertEqual(parsed["title"], "entry.md")
        self.assertEqual(parsed["site"], "arusha.dev")
        self.assertEqual(parsed["hosts"], ["arusha.dev"])

    def test_heading_wins_over_the_file_name(self) -> None:
        """The entry's own heading names it — the file name must not shadow a real title."""
        parsed = creds.parse_body(GITHUB_BODY, fallback_title="github-login.md", fallback_site="برنامه‌نویسی")
        self.assertEqual(parsed["title"], "GitHub")
        self.assertIn("github.com", parsed["hosts"])

    def test_the_file_name_stays_a_host_candidate(self) -> None:
        """A file named after its site still matches that site, heading or not."""
        # The index passes the file *stem* (extension already stripped) as the fallback title.
        parsed = creds.parse_body("# نام دلخواه\n\nنام کاربری: u\nگذرواژه: p\n", fallback_title="github.com")
        self.assertEqual(parsed["title"], "نام دلخواه")
        self.assertIn("github.com", parsed["hosts"])


class HostHelpersTest(unittest.TestCase):
    """Host normalisation, registrable domains and match ranking."""

    def test_normalize_host(self) -> None:
        """Schemes, paths, ports, userinfo and a leading ``www.`` are stripped."""
        cases = {
            "https://www.GitHub.com/login?x=1": "github.com",
            "github.com:443": "github.com",
            "https://user:pw@panel.iranicard.ir/x": "panel.iranicard.ir",
            "  Example.COM.  ": "example.com",
            "localhost": "localhost",
            "127.0.0.1:8788": "127.0.0.1",
            "بانک ملت": "",
            "": "",
            "Bitbarg": "",
        }
        for raw, expected in cases.items():
            with self.subTest(raw=raw):
                self.assertEqual(creds.normalize_host(raw), expected)

    def test_registrable_domain(self) -> None:
        """Two-label suffixes are handled without a public-suffix list."""
        cases = {
            "accounts.google.com": "google.com",
            "mail.najm.ac": "najm.ac",
            "student.iust.ac.ir": "iust.ac.ir",
            "panel.iranicard.ir": "iranicard.ir",
            "localhost": "localhost",
            "127.0.0.1": "127.0.0.1",
        }
        for raw, expected in cases.items():
            with self.subTest(raw=raw):
                self.assertEqual(creds.registrable_domain(raw), expected)

    def test_match_ranking(self) -> None:
        """Exact beats parent-domain beats same-registrable beats candidate subdomain."""
        exact = creds.match_score("github.com", "github.com")
        parent = creds.match_score("accounts.google.com", "google.com")
        same_registrable = creds.match_score("github.com", "gist.github.com")
        self.assertEqual(exact, 100)
        self.assertGreater(parent, same_registrable)
        self.assertGreater(same_registrable, 0)
        self.assertEqual(creds.match_score("github.com", "example.com"), 0)
        self.assertEqual(creds.match_score("", "github.com"), 0)
        self.assertEqual(creds.match_score("github.com", "not-a-host"), 0)

    def test_case_and_scheme_insensitive(self) -> None:
        """A URL candidate matches a bare page host."""
        self.assertEqual(creds.match_score("GitHub.com", "https://github.com/login"), 100)


class IndexTest(unittest.TestCase):
    """The credential index built over a scratch vault."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        seed(self.session, "/رمزها/برنامه‌نویسی/github.com/GitHub.md", GITHUB_BODY)
        seed(self.session, "/رمزها/برنامه‌نویسی/gist.github.com/Gist mirror.md", GIST_BODY)
        seed(self.session, "/رمزها/بانکی/bank.example/بانک نمونه.md", BANK_BODY)
        seed(self.session, "/رمزها/متفرقه/notes.example/No password here.md", EMPTY_PASSWORD_BODY)
        seed(self.session, "/رمزها/برنامه‌نویسی/github.com/normal.md", "just a note\n", level="normal")

    def tearDown(self) -> None:
        self.session.close()

    def test_build_counts(self) -> None:
        """Every file under the credential root is parsed, whatever its level."""
        index = creds.CredentialIndex(self.session)
        status = index.build()
        self.assertTrue(status["ready"])
        self.assertEqual(status["entries"], 5)
        self.assertEqual(status["passwords"], 3)
        self.assertEqual(status["usernames"], 4)
        self.assertEqual(status["files"], 5)

    def test_match_exact_first(self) -> None:
        """An exact host match outranks a same-registrable cousin."""
        index = creds.CredentialIndex(self.session)
        results = index.match("github.com")
        self.assertGreaterEqual(len(results), 2)
        self.assertEqual(results[0]["path"], "/رمزها/برنامه‌نویسی/github.com/GitHub.md")
        self.assertEqual(results[0]["score"], 100)
        self.assertEqual(results[0]["username"], "max@example.com")

    def test_match_payload_has_no_password(self) -> None:
        """Matching is metadata only: no candidate ever carries a password value."""
        index = creds.CredentialIndex(self.session)
        blob = json.dumps(index.match("github.com"), ensure_ascii=False)
        for secret in ("github-pass-1", "gist-pass", "bank-pass"):
            with self.subTest(secret=secret):
                self.assertNotIn(secret, blob)
        self.assertNotIn('"password"', blob)
        self.assertNotIn('"otp"', blob)

    def test_match_unknown_host_is_empty(self) -> None:
        """An unrelated host matches nothing; a junk host is refused by the bridge."""
        index = creds.CredentialIndex(self.session)
        self.assertEqual(index.match("totally-other.example"), [])
        self.assertEqual(index.match(""), [])

    def test_rebuild_after_write(self) -> None:
        """The cache notices a newly written entry (signature-based, no TTL guess)."""
        index = creds.CredentialIndex(self.session)
        self.assertEqual(len(index.match("bank.example")), 1)
        seed(self.session, "/رمزها/بانکی/bank.example/دوم.md", BANK_BODY.replace("bank-pass", "bank-pass-2"))
        self.assertEqual(len(index.match("bank.example")), 2)


class BridgeTest(unittest.TestCase):
    """The bridge rules: containment, host match, switch, lock, rate limit, auditing."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.service = Service(self.session)
        self.path = seed(self.session, "/رمزها/برنامه‌نویسی/github.com/GitHub.md", GITHUB_BODY)
        seed(self.session, "/رمزها/بانکی/bank.example/بانک نمونه.md", BANK_BODY)
        seed(self.session, "/notes/plain.md", "a normal note\n", level="normal")
        self.bridge = BrowserBridge(self.service, runtime_dir=self.session._runtime)
        self.service.attach_browser(self.bridge)
        self.bridge.start()
        self.activity: list[dict] = []
        self.session.on_activity = self.activity.append

    def tearDown(self) -> None:
        self.bridge.stop()
        self.session.close()

    def logs(self) -> list[dict]:
        """Return the access-log rows, newest first."""
        return self.session.access_log(limit=200)

    def test_token_file_written_and_removed(self) -> None:
        """The token file lives in the runtime dir with mode 0600 and goes away on stop."""
        self.assertTrue(self.bridge.token_file.exists())
        assert_private_mode(self.bridge.token_file)
        document = json.loads(self.bridge.token_file.read_text(encoding="utf-8"))
        self.assertEqual(document["token"], self.bridge.token)
        self.bridge.stop()
        self.assertFalse(self.bridge.token_file.exists())

    def test_reveal_returns_fields(self) -> None:
        """A reveal returns the fields of exactly that entry."""
        data = self.bridge.reveal(self.path, host="github.com")
        self.assertEqual(data["username"], "max@example.com")
        self.assertEqual(data["password"], "github-pass-1")
        self.assertEqual(data["otp"], "JBSWY3DPEHPK3PXP")
        self.assertEqual(data["url"], "https://github.com/login")

    def test_reveal_requires_a_matching_host(self) -> None:
        """A page can only receive an entry that actually belongs to it."""
        with self.assertRaises(PermissionDenied) as ctx:
            self.bridge.reveal(self.path, host="evil.example")
        self.assertEqual(ctx.exception.message, "host_mismatch")

    def test_reveal_outside_the_credential_root_is_refused(self) -> None:
        """No path outside ``/رمزها`` can be revealed, whatever the level."""
        for path in ("/notes/plain.md", "/", "/رمزها"):
            with self.subTest(path=path):
                with self.assertRaises(PermissionDenied) as ctx:
                    self.bridge.reveal(path, host="github.com")
                self.assertIn(ctx.exception.message, ("path_outside_credentials", "is_directory"))

    def test_disabled_switch_refuses_everything(self) -> None:
        """Turning the setting off refuses match and reveal alike."""
        settings = self.session.meta.settings
        settings.setdefault("browser", {})["enabled"] = False
        self.session.meta.save()
        with self.assertRaises(PermissionDenied):
            self.bridge.match("github.com")
        with self.assertRaises(PermissionDenied):
            self.bridge.reveal(self.path, host="github.com")
        status = self.bridge.status()
        self.assertFalse(status["enabled"])
        self.assertNotIn("index", status)

    def test_locked_vault_refuses(self) -> None:
        """A locked vault refuses a match with VAULT_LOCKED (the add-on shows "unlock it")."""
        self.session.lock()
        with self.assertRaises(VaultLocked):
            self.bridge.match("github.com")
        status = self.bridge.status()
        self.assertTrue(status["locked"])
        self.assertNotIn("index", status)

    def test_match_needs_a_host(self) -> None:
        """A request without a usable host is a bad request, not an empty answer."""
        with self.assertRaises(BadRequest):
            self.bridge.match("")
        self.assertIn("github.com", self.bridge.match("https://github.com/login")["host"])

    def test_rate_limit(self) -> None:
        """The rolling per-minute reveal limit refuses a runaway caller."""
        bridge = BrowserBridge(
            self.service, runtime_dir=self.session._runtime, reveal_limit=3
        )
        self.service.attach_browser(bridge)
        for _ in range(3):
            bridge.reveal(self.path, host="github.com")
        with self.assertRaises(PermissionDenied) as ctx:
            bridge.reveal(self.path, host="github.com")
        self.assertEqual(ctx.exception.message, "too_many_reveals")
        self.assertEqual(bridge.reveals_last_minute(), 3)

    def test_scan_is_silent_but_the_reveal_is_audited(self) -> None:
        """Building the index writes no per-file row, and neither scan nor match emit an event;
        the audited path is the dispatched reveal (one row with ``source=browser``)."""
        self.activity.clear()
        self.service.dispatch(
            "vault.browser_match",
            {"host": "github.com"},
            role="browser",
            session_id="brw-1",
            source="browser",
        )
        self.assertEqual(self.activity, [])
        tools = [row["tool"] for row in self.logs()]
        self.assertIn("vault.browser_match", tools)
        self.assertNotIn("read_file", tools)

        result = self.service.dispatch(
            "vault.browser_reveal",
            {"path": self.path, "host": "github.com"},
            role="browser",
            session_id="brw-2",
            source="browser",
        )
        self.assertEqual(result["password"], "github-pass-1")
        rows = [row for row in self.logs() if row["tool"] == "vault.browser_reveal"]
        self.assertTrue(rows, "the reveal must be audited")
        self.assertEqual(rows[0]["target_path"], self.path)
        self.assertEqual(rows[0]["source"], "browser")
        self.assertEqual(rows[0]["role"], "browser")
        self.assertEqual(rows[0]["outcome"], "allow")
        reads = [event for event in self.activity if event.get("kind") == "read"]
        self.assertEqual(len(reads), 1)
        self.assertEqual(reads[0]["source"], "browser")
        self.assertEqual(reads[0]["path"], self.path.lstrip("/"))
        self.assertEqual(reads[0]["outcome"], "allow")

    def test_activity_is_not_flooded_by_the_scan(self) -> None:
        """A rebuild over many entries emits no allowed-read events at all."""
        for index in range(5):
            seed(self.session, f"/رمزها/بانکی/bank.example/ورودی {index}.md", BANK_BODY)
        self.activity.clear()
        self.service.dispatch(
            "vault.browser_match",
            {"host": "bank.example", "limit": 50},
            role="browser",
            session_id="brw-1",
        )
        self.assertEqual([e for e in self.activity if e.get("outcome") == "allow"], [])

    # -------------------------------------------------------------------- saving
    def test_save_check_reports_same_changed_and_new(self) -> None:
        """The verdict is the whole point: an unchanged password must write nothing."""
        same = self.bridge.save_check(
            "github.com", username="max@example.com", password="github-pass-1"
        )
        self.assertEqual(same["state"], "same")
        self.assertEqual(same["path"], self.path)
        changed = self.bridge.save_check(
            "github.com", username="max@example.com", password="something-else"
        )
        self.assertEqual(changed["state"], "changed")
        self.assertEqual(changed["path"], self.path)
        fresh = self.bridge.save_check(
            "newsite.example", username="someone@newsite.example", password="pw"
        )
        self.assertEqual(fresh["state"], "new")
        self.assertEqual(
            fresh["path"],
            f"/{creds.CREDENTIAL_ROOT}/{creds.BROWSER_CATEGORY}/newsite.example/newsite.example.md",
        )

    def test_a_same_verdict_writes_nothing_at_all(self) -> None:
        """A successful sign-in with the stored password leaves no trace in the vault."""
        before = self.session.read_file(self.path, source="ui")
        rows_before = len(self.logs())
        verdict = self.bridge.save(
            "github.com", username="max@example.com", password="github-pass-1"
        )
        self.assertEqual(verdict["state"], "same")
        self.assertFalse(verdict["saved"])
        fresh = self.logs()[: len(self.logs()) - rows_before]
        self.assertEqual([row["tool"] for row in fresh], [], "a `same` verdict must not write")
        self.assertEqual(self.session.read_file(self.path, source="ui"), before)

    def test_a_changed_password_rewrites_only_that_one_line(self) -> None:
        """The update keeps the heading, the meta line, the OTP and the notes section."""
        verdict = self.bridge.save(
            "github.com", username="max@example.com", password="github-pass-2"
        )
        self.assertEqual(verdict["state"], "updated")
        self.assertTrue(verdict["saved"])
        self.assertEqual(verdict["path"], self.path)
        body = self.session.read_file(self.path, source="ui").decode("utf-8")
        self.assertIn("گذرواژه: github-pass-2", body)
        self.assertNotIn("github-pass-1", body)
        for kept in ("# GitHub", "سایت: github.com | دسته: برنامه‌نویسی", "نام کاربری: max@example.com"):
            with self.subTest(kept=kept):
                self.assertIn(kept, body)
        self.assertIn("کد یکبارمصرف (otp): JBSWY3DPEHPK3PXP", body)
        self.assertIn("## یادداشت", body)
        self.assertIn("این یادداشت است، نه فیلد.", body)
        self.assertIn("password: do-not-parse", body)          # the notes' own text is data
        row = self.session.index.require_file(self.path.lstrip("/"))
        self.assertEqual(row["sensitivity"], "secretfile")

    def test_a_new_credential_is_created_like_the_treasure_writes_them(self) -> None:
        """A brand-new login lands as a `secretfile` in the browser category, with notes."""
        verdict = self.bridge.save(
            "mail.example",
            username="someone@mail.example",
            password="fresh-pass",
            url="https://mail.example/login",
            title="Mail Example",
        )
        self.assertEqual(verdict["state"], "created")
        self.assertTrue(verdict["saved"])
        expected = f"/{creds.CREDENTIAL_ROOT}/{creds.BROWSER_CATEGORY}/mail.example/mail.example.md"
        self.assertEqual(verdict["path"], expected)
        row = self.session.index.require_file(expected.lstrip("/"))
        self.assertEqual(row["sensitivity"], "secretfile")
        body = self.session.read_file(expected, source="ui").decode("utf-8")
        for line in (
            "# Mail Example",
            f"سایت: mail.example | دسته: {creds.BROWSER_CATEGORY}",
            "نام کاربری: someone@mail.example",
            "گذرواژه: fresh-pass",
            "آدرس: https://mail.example/login",
        ):
            with self.subTest(line=line):
                self.assertIn(line, body)
        self.assertTrue(self.session.file_note(expected))
        self.assertTrue(
            self.session.store.get_folder_note(
                f"{creds.CREDENTIAL_ROOT}/{creds.BROWSER_CATEGORY}/mail.example"
            )
        )
        # …and the vault's own matching now offers it for that host.
        entries = self.bridge.entries(force=True)
        self.assertTrue(any(entry.path == expected for entry in entries))

    def test_a_second_account_gets_its_own_file(self) -> None:
        """Two user names for one host are two entries, named the way the category already is."""
        first = self.bridge.save("mail.example", username="a@mail.example", password="pw-a")
        second = self.bridge.save("mail.example", username="b@mail.example", password="pw-b")
        self.assertNotEqual(first["path"], second["path"])
        self.assertEqual(
            second["path"],
            f"/{creds.CREDENTIAL_ROOT}/{creds.BROWSER_CATEGORY}/mail.example/mail.example (2).md",
        )

    def test_save_refuses_a_path_that_is_not_this_host_s(self) -> None:
        """The add-on may name an entry, but only one that really belongs to the page's host."""
        with self.assertRaises(PermissionDenied) as ctx:
            self.bridge.save(
                "evil.example",
                username="max@example.com",
                password="pw",
                path=self.path,
            )
        self.assertEqual(ctx.exception.message, "path_not_for_host")
        with self.assertRaises(PermissionDenied):
            self.bridge.save(
                "github.com", username="max@example.com", password="pw", path="/notes/plain.md"
            )

    def test_save_refuses_a_value_a_credential_body_cannot_hold(self) -> None:
        """A newline in a password would silently split the label line, so it is refused."""
        with self.assertRaises(BadRequest) as ctx:
            self.bridge.save("mail.example", username="a", password="one\ntwo")
        self.assertEqual(ctx.exception.message, "unstorable_value")
        with self.assertRaises(BadRequest):
            self.bridge.save("mail.example", username="a" * 300, password="pw")
        with self.assertRaises(BadRequest):
            self.bridge.save("mail.example", username="a", password="")
        with self.assertRaises(BadRequest):
            self.bridge.save("", username="a", password="pw")

    def test_saving_can_be_switched_off_without_touching_filling(self) -> None:
        """``save_enabled`` off refuses the two save calls and leaves match/reveal alone."""
        settings = self.session.meta.settings
        settings.setdefault("browser", {})["save_enabled"] = False
        self.session.meta.save()
        with self.assertRaises(PermissionDenied) as ctx:
            self.bridge.save_check("github.com", username="max@example.com", password="x")
        self.assertEqual(ctx.exception.message, "browser_save_disabled")
        with self.assertRaises(PermissionDenied):
            self.bridge.save("github.com", username="max@example.com", password="x")
        self.assertEqual(self.bridge.reveal(self.path, host="github.com")["password"], "github-pass-1")
        self.assertFalse(self.bridge.status()["save_enabled"])

    def test_a_locked_vault_refuses_a_save(self) -> None:
        """Nothing may be written while locked (the add-on offers to unlock instead)."""
        self.session.lock()
        with self.assertRaises(VaultLocked):
            self.bridge.save("mail.example", username="a", password="pw")
        with self.assertRaises(VaultLocked):
            self.bridge.save_check("mail.example", username="a", password="pw")

    def test_the_save_limit_stops_a_runaway_caller(self) -> None:
        """A page cannot write into the credential folder over and over in one minute."""
        bridge = BrowserBridge(self.service, runtime_dir=self.session._runtime, save_limit=2)
        self.service.attach_browser(bridge)
        bridge.save("one.example", username="a", password="pw")
        bridge.save("two.example", username="a", password="pw")
        with self.assertRaises(PermissionDenied) as ctx:
            bridge.save("three.example", username="a", password="pw")
        self.assertEqual(ctx.exception.message, "too_many_saves")
        self.assertEqual(bridge.saves_last_minute(), 2)

    def test_a_save_is_audited_once_and_writes_no_read_rows(self) -> None:
        """The dispatch row is the whole audit trail; the internal compare reads stay silent."""
        self.activity.clear()
        result = self.service.dispatch(
            "vault.browser_save",
            {"host": "github.com", "username": "max@example.com", "password": "github-pass-9"},
            role="browser",
            session_id="brw-9",
            source="browser",
        )
        self.assertEqual(result["state"], "updated")
        rows = [row for row in self.logs() if row["tool"] == "vault.browser_save"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["source"], "browser")
        self.assertEqual(rows[0]["role"], "browser")
        self.assertEqual(rows[0]["outcome"], "allow")
        self.assertNotIn("read_file", [row["tool"] for row in self.logs()][:3])
        writes = [event for event in self.activity if event.get("kind") == "write"]
        self.assertTrue(writes)
        self.assertTrue(all(event["source"] == SOURCE_BROWSER for event in writes))


class BrowserPolicyTest(unittest.TestCase):
    """The one permission the read-only bridge gained, and everything it must not gain."""

    def test_the_bridge_may_create_a_credential_and_nothing_else(self) -> None:
        """`normal → secretfile` only: no `secret`, no raising an existing file, no lowering."""
        self.assertTrue(Policy.can_raise("normal", "secretfile", SOURCE_BROWSER))
        for pair in (("normal", "secret"), ("normal", "normal"), ("secretfile", "secretfile")):
            with self.subTest(pair=pair):
                self.assertFalse(Policy.can_raise(pair[0], pair[1], SOURCE_BROWSER))
        with self.assertRaises(BadRequest):
            Policy.can_lower("secretfile", "normal", SOURCE_BROWSER)

    def test_the_bridge_levels_are_the_credential_level(self) -> None:
        """The level a browser-saved credential is born at is the treasure's own."""
        self.assertEqual(BROWSER_CREATABLE_LEVELS, ("secretfile",))
        self.assertEqual(Policy.can_read_content("secretfile", SOURCE_BROWSER), True)


class AutofillHttpTest(unittest.TestCase):
    """The loopback HTTP surface and the two-token separation."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.set_semantic_provider(semantics.StubProvider())
        self.service = Service(self.session)
        self.path = seed(self.session, "/رمزها/برنامه‌نویسی/github.com/GitHub.md", GITHUB_BODY)
        self.server = WebServer(
            self.service,
            host="127.0.0.1",
            port=0,
            runtime_dir=self.session._runtime,
            keepalive=1.0,
        )
        self.server.start()
        self.port = self.server.port
        self.web_token = self.server.token
        self.browser_token = self.server.browser.token

    def tearDown(self) -> None:
        self.server.stop()
        self.session.close()

    def request(
        self,
        method: str,
        path: str,
        *,
        token: str | None = None,
        body: dict | None = None,
        headers: dict[str, str] | None = None,
    ) -> tuple[int, dict]:
        """Perform one HTTP request and return ``(status, parsed_json)``."""
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5.0)
        send = dict(headers or {})
        if token is not None:
            send["X-Vault-Token"] = token
        payload = json.dumps(body).encode("utf-8") if body is not None else None
        try:
            conn.request(method, path, body=payload, headers=send)
            response = conn.getresponse()
            raw = response.read()
            return response.status, json.loads(raw.decode("utf-8") or "{}")
        finally:
            conn.close()

    def claim(self, scope: str | None = None) -> tuple[int, dict]:
        """Ask for a token the way the add-on does (loopback + X-Vault-Claim)."""
        body = {"scope": scope} if scope else {}
        return self.request(
            "POST", "/api/session/claim", body=body, headers={"X-Vault-Claim": "1"}
        )

    def test_claim_scopes_are_separate_secrets(self) -> None:
        """The browser scope returns the browser token and never the web one."""
        status, payload = self.claim("browser")
        self.assertEqual(status, 200)
        self.assertEqual(payload["scope"], "browser")
        self.assertEqual(payload["token"], self.browser_token)
        self.assertNotEqual(payload["token"], self.web_token)
        status, payload = self.claim()
        self.assertEqual(status, 200)
        self.assertEqual(payload["scope"], "vault")
        self.assertEqual(payload["token"], self.web_token)

    def test_claim_without_the_header_is_forbidden(self) -> None:
        """The claim endpoint still requires the loopback-only ``X-Vault-Claim`` marker."""
        status, payload = self.request("POST", "/api/session/claim", body={"scope": "browser"})
        self.assertEqual(status, 403)
        self.assertEqual(payload["error"]["code"], "FORBIDDEN")

    def test_autofill_requires_the_browser_token(self) -> None:
        """Neither an absent token nor the web token opens ``/api/autofill/*``."""
        for token in (None, self.web_token, "deadbeef"):
            with self.subTest(token=token):
                status, payload = self.request("GET", "/api/autofill/status", token=token)
                self.assertEqual(status, 401)
                self.assertEqual(payload["error"]["code"], "UNAUTHORIZED")

    def test_browser_token_cannot_call_the_web_api(self) -> None:
        """The browser token is refused everywhere else, including ``/api/call``."""
        status, _ = self.request("GET", "/api/session", token=self.browser_token)
        self.assertEqual(status, 401)
        status, _ = self.request(
            "POST",
            "/api/call",
            token=self.browser_token,
            body={"method": "vault.read_file", "params": {"path": self.path}},
        )
        self.assertEqual(status, 401)

    def test_web_token_is_refused_by_the_browser_role(self) -> None:
        """The generic API cannot reach the browser methods, even with the vault token."""
        status, payload = self.request(
            "POST",
            "/api/call",
            token=self.web_token,
            body={"method": "vault.browser_reveal", "params": {"path": self.path}},
        )
        self.assertEqual(status, 200)
        self.assertFalse(payload["ok"])
        self.assertEqual(payload["error"]["code"], "PERMISSION_DENIED")

    def test_status_match_and_reveal_over_http(self) -> None:
        """The full add-on round trip works and every reveal is logged with source=browser."""
        status, payload = self.request("GET", "/api/autofill/status", token=self.browser_token)
        self.assertEqual(status, 200)
        self.assertTrue(payload["result"]["enabled"])
        self.assertFalse(payload["result"]["locked"])
        self.assertEqual(payload["result"]["index"]["entries"], 1)

        status, payload = self.request(
            "GET", "/api/autofill/status", token=self.web_token
        )
        self.assertEqual(status, 401)

        status, payload = self.request(
            "POST",
            "/api/autofill/match",
            token=self.browser_token,
            body={"host": "accounts.github.com"},
        )
        self.assertEqual(status, 200)
        candidates = payload["result"]["candidates"]
        self.assertEqual(len(candidates), 1)
        self.assertEqual(candidates[0]["path"], self.path)
        self.assertNotIn("github-pass-1", json.dumps(candidates, ensure_ascii=False))
        self.assertNotIn('"password"', json.dumps(candidates, ensure_ascii=False))

        status, payload = self.request(
            "POST",
            "/api/autofill/reveal",
            token=self.browser_token,
            body={"path": self.path, "host": "accounts.github.com"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"]["password"], "github-pass-1")

        rows = [
            row
            for row in self.session.access_log(limit=100)
            if row["tool"] == "vault.browser_reveal"
        ]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["source"], "browser")
        self.assertEqual(rows[0]["role"], "browser")
        self.assertEqual(rows[0]["outcome"], "allow")
        self.assertEqual(rows[0]["target_path"], self.path)
        self.assertTrue(str(rows[0]["session"]).startswith("brw-"))

    def test_reveal_failures_are_logged_as_deny(self) -> None:
        """A refused reveal writes one deny row and answers 403."""
        status, payload = self.request(
            "POST",
            "/api/autofill/reveal",
            token=self.browser_token,
            body={"path": self.path, "host": "evil.example"},
        )
        self.assertEqual(status, 403)
        self.assertEqual(payload["error"]["message"], "host_mismatch")
        rows = [
            row
            for row in self.session.access_log(limit=100)
            if row["tool"] == "vault.browser_reveal"
        ]
        self.assertEqual([row["outcome"] for row in rows], ["deny"])

    def test_locked_vault_answers_423(self) -> None:
        """A locked vault answers 423 with VAULT_LOCKED so the add-on can say why."""
        self.session.lock()
        status, payload = self.request("GET", "/api/autofill/status", token=self.browser_token)
        self.assertEqual(status, 200)
        self.assertTrue(payload["result"]["locked"])
        status, payload = self.request(
            "POST",
            "/api/autofill/match",
            token=self.browser_token,
            body={"host": "github.com"},
        )
        self.assertEqual(status, 423)
        self.assertEqual(payload["error"]["code"], "VAULT_LOCKED")

    def test_save_check_and_save_over_http(self) -> None:
        """The whole save round trip works over the bridge and lands in the credential folder."""
        status, payload = self.request(
            "POST",
            "/api/autofill/save-check",
            token=self.browser_token,
            body={
                "host": "github.com",
                "username": "max@example.com",
                "password": "github-pass-1",
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"]["state"], "same")

        status, payload = self.request(
            "POST",
            "/api/autofill/save-check",
            token=self.browser_token,
            body={
                "host": "github.com",
                "username": "max@example.com",
                "password": "a-new-one",
            },
        )
        self.assertEqual(payload["result"]["state"], "changed")
        self.assertEqual(payload["result"]["path"], self.path)
        self.assertNotIn('"password"', json.dumps(payload["result"], ensure_ascii=False))

        status, payload = self.request(
            "POST",
            "/api/autofill/save",
            token=self.browser_token,
            body={
                "host": "github.com",
                "username": "max@example.com",
                "password": "a-new-one",
                "path": self.path,
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"]["state"], "updated")
        self.assertTrue(payload["result"]["saved"])
        stored = self.session.read_file(self.path, source="ui").decode("utf-8")
        self.assertIn("گذرواژه: a-new-one", stored)

        status, payload = self.request(
            "POST",
            "/api/autofill/save",
            token=self.browser_token,
            body={
                "host": "fresh.example",
                "username": "someone@fresh.example",
                "password": "pw",
                "title": "Fresh",
                "unknown_field": "ignored",
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"]["state"], "created")
        self.assertEqual(
            payload["result"]["path"],
            f"/{CREDENTIAL_ROOT}/{BROWSER_CATEGORY}/fresh.example/fresh.example.md",
        )
        rows = [
            row
            for row in self.session.access_log(limit=100)
            if row["tool"].startswith("vault.browser_save")
        ]
        self.assertEqual(len(rows), 4)                 # two checks, two saves
        self.assertTrue(all(row["source"] == "browser" for row in rows))
        self.assertTrue(all(row["outcome"] == "allow" for row in rows))

    def test_the_web_token_cannot_save(self) -> None:
        """Saving needs the browser token: the vault's own token is refused on the same route."""
        status, payload = self.request(
            "POST",
            "/api/autofill/save",
            token=self.web_token,
            body={"host": "github.com", "username": "max@example.com", "password": "x"},
        )
        self.assertEqual(status, 401)
        self.assertNotIn(
            "گذرواژه: x", self.session.read_file(self.path, source="ui").decode("utf-8")
        )

    def test_an_oversized_or_broken_save_payload_is_a_bad_request(self) -> None:
        """A page cannot push an unbounded value (or a non-string) into the vault."""
        for body in (
            {"host": "github.com", "username": "max@example.com", "password": "x" * 900},
            {"host": "github.com", "username": "m" * 900, "password": "x"},
            {"host": "github.com", "username": "max@example.com"},
            {"username": "max@example.com", "password": "x"},
            {"host": "github.com", "username": "max@example.com", "password": "one\ntwo"},
        ):
            with self.subTest(body={key: str(value)[:20] for key, value in body.items()}):
                status, payload = self.request(
                    "POST", "/api/autofill/save", token=self.browser_token, body=body
                )
                self.assertEqual(status, 400)
                self.assertEqual(payload["error"]["code"], "BAD_REQUEST")
        rows = [
            row
            for row in self.session.access_log(limit=100)
            if row["tool"] == "vault.browser_save"
        ]
        self.assertEqual([row["outcome"] for row in rows], ["error"] * 5)


class SaveLoopbackTest(unittest.TestCase):
    """A save has to come from this machine, even for a client holding the browser token.

    The other autofill calls are fine from anywhere the listener is reachable (they only read, and
    every one is audited); saving writes, so ``web/server.py`` refuses it off loopback.
    """

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.service = Service(self.session)
        # Bound beyond loopback on purpose: this is the configuration the guard exists for.
        self.server = WebServer(
            self.service, host="0.0.0.0", port=0, runtime_dir=self.session._runtime, keepalive=1.0
        )
        self.server.start()
        self.browser_token = self.server.browser.token

    def tearDown(self) -> None:
        self.server.stop()
        self.session.close()

    @staticmethod
    def lan_address() -> str:
        """Return a non-loopback address of this machine (``""`` when there is none)."""
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        except OSError:  # pragma: no cover - no IPv4 at all
            return ""
        try:
            # Nothing is sent: a UDP connect only asks the routing table which source to use.
            sock.connect(("192.0.2.1", 9))
            address = str(sock.getsockname()[0])
        except OSError:
            return ""
        finally:
            sock.close()
        return "" if not address or address.startswith("127.") else address

    def test_a_remote_client_cannot_save_but_may_still_read(self) -> None:
        """403 on the save route, 200 on the read routes — from the same non-loopback client."""
        address = self.lan_address()
        if not address:
            self.skipTest("this machine has no non-loopback IPv4 address to connect from")
        connection = http.client.HTTPConnection(address, self.server.port, timeout=5.0)
        try:
            body = json.dumps(
                {"host": "github.com", "username": "a", "password": "pw"}
            ).encode("utf-8")
            connection.request(
                "POST",
                "/api/autofill/save",
                body=body,
                headers={"X-Vault-Token": self.browser_token, "Content-Type": "application/json"},
            )
            response = connection.getresponse()
            payload = json.loads(response.read().decode("utf-8") or "{}")
            self.assertEqual(response.status, 403)
            self.assertEqual(payload["error"]["message"], "loopback_only")
            connection.close()
            connection = http.client.HTTPConnection(address, self.server.port, timeout=5.0)
            connection.request(
                "GET", "/api/autofill/status", headers={"X-Vault-Token": self.browser_token}
            )
            response = connection.getresponse()
            payload = json.loads(response.read().decode("utf-8") or "{}")
            self.assertEqual(response.status, 200)
            self.assertTrue(payload["result"]["enabled"])
        finally:
            connection.close()
        denied = [
            row
            for row in self.session.access_log(limit=50)
            if row["tool"] == "/api/autofill/save" and row["outcome"] == "deny"
        ]
        self.assertTrue(denied, "the refusal must be in the access log")


class NotesTest(unittest.TestCase):
    """The quick-note surface: folder picker, save, learning and the audit trail."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.set_semantic_provider(semantics.StubProvider())
        self.session.mkdir("تحقیقات", source="ui")
        self.session.mkdir("تحقیقات/ترجمه", source="ui")
        self.session.mkdir("یادداشت‌ها", source="ui")
        seed(self.session, "/رمزها/برنامه‌نویسی/github.com/GitHub.md", GITHUB_BODY)
        self.service = Service(self.session)
        self.activity: list[dict] = []
        self.session.on_activity = self.activity.append
        self.server = WebServer(
            self.service,
            host="127.0.0.1",
            port=0,
            runtime_dir=self.session._runtime,
            keepalive=1.0,
        )
        self.server.start()
        self.port = self.server.port
        self.web_token = self.server.token
        self.browser_token = self.server.browser.token

    def tearDown(self) -> None:
        self.server.stop()
        self.session.close()

    def request(
        self,
        method: str,
        path: str,
        *,
        token: str | None = None,
        body: dict | None = None,
    ) -> tuple[int, dict]:
        """Perform one request and return ``(status, parsed_json)``."""
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5.0)
        send = {"Content-Type": "application/json"}
        if token is not None:
            send["X-Vault-Token"] = token
        payload = json.dumps(body).encode("utf-8") if body is not None else None
        try:
            connection.request(method, path, body=payload, headers=send)
            response = connection.getresponse()
            raw = response.read()
            return response.status, json.loads(raw.decode("utf-8") or "{}")
        finally:
            connection.close()

    def save_note(self, **fields: object) -> tuple[int, dict]:
        """POST one quick note with sensible defaults for any field left out."""
        body: dict = {
            "folder": "/تحقیقات/ترجمه",
            "title": "یادداشت",
            "content": "متن یادداشت",
        }
        body.update(fields)
        return self.request(
            "POST", "/api/notes/save", token=self.browser_token, body=body
        )

    def learning_row(self, path: str) -> dict | None:
        """Read the ``learning`` row that belongs to ``path`` straight from meta.sqlite."""
        connection = sqlite3.connect(self.session.home / "meta.sqlite")
        try:
            connection.row_factory = sqlite3.Row
            row = connection.execute(
                "SELECT l.* FROM learning l JOIN files f ON f.id=l.file_id "
                "WHERE f.logical_path=?",
                (path.lstrip("/"),),
            ).fetchone()
            return dict(row) if row is not None else None
        finally:
            connection.close()

    # -------------------------------------------------------------------- folders
    def test_folders_returns_only_non_credential_folders(self) -> None:
        """Every folder is listed with path/name; the credential tree is left out."""
        status, payload = self.request(
            "GET", "/api/notes/folders", token=self.web_token
        )
        self.assertEqual(status, 401)
        self.assertEqual(payload["error"]["code"], "UNAUTHORIZED")

        status, payload = self.request(
            "GET", "/api/notes/folders", token=self.browser_token
        )
        self.assertEqual(status, 200)
        result = payload["result"]
        self.assertEqual(result["root"], "/")
        folders = result["folders"]
        paths = [item["path"] for item in folders]
        self.assertIn("/تحقیقات", paths)
        self.assertIn("/تحقیقات/ترجمه", paths)
        self.assertIn("/یادداشت‌ها", paths)
        self.assertEqual(paths, sorted(paths))
        by_path = {item["path"]: item["name"] for item in folders}
        self.assertEqual(by_path["/تحقیقات/ترجمه"], "ترجمه")
        self.assertTrue(all(set(item) == {"path", "name"} for item in folders))
        self.assertFalse(
            any(path == "/رمزها" or path.startswith("/رمزها/") for path in paths)
        )
        self.assertNotIn(GITHUB_BODY, json.dumps(result, ensure_ascii=False))
        rows = [
            row
            for row in self.session.access_log(limit=100)
            if row["tool"] == "vault.browser_folders"
        ]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["outcome"], "allow")
        self.assertEqual(rows[0]["source"], "browser")

    # ---------------------------------------------------------------------- save
    def test_note_save_creates_the_file_in_the_chosen_folder(self) -> None:
        """The content is stored byte-for-byte at ``normal``, with the mandatory file note."""
        content = "  # یادداشت\n\nمتن دقیق — خط دوم\n\tفاصله‌ها و خطوط حفظ می‌شوند  \n"
        status, payload = self.request(
            "POST",
            "/api/notes/save",
            token=self.browser_token,
            body={
                "folder": "/تحقیقات/ترجمه",
                "title": "ترجمهٔ فصل",
                "content": content,
                "learning": False,
                "unknown_field": "ignored",
            },
        )
        self.assertEqual(status, 200)
        result = payload["result"]
        expected = "/تحقیقات/ترجمه/ترجمهٔ فصل.md"
        self.assertEqual(result["path"], expected)
        self.assertTrue(result["created"])
        self.assertFalse(result["learning"])
        self.assertNotIn("learning_error", result)
        self.assertEqual(
            self.session.read_file(expected, source="ui"), content.encode("utf-8")
        )
        row = self.session.index.require_file(expected.lstrip("/"))
        self.assertEqual(row["sensitivity"], "normal")
        self.assertEqual(
            self.session.file_note(expected), "یادداشت سریع — ترجمهٔ فصل"
        )
        self.assertIsNone(self.learning_row(expected))

    def test_an_nfd_title_is_stored_and_returned_under_the_same_nfc_path(self) -> None:
        """Normalising the title keeps ``result["path"]`` byte-for-byte the stored path."""
        title = unicodedata.normalize("NFD", "آزمایش")
        status, payload = self.save_note(
            folder="/تحقیقات", title=title, content="متن آزمایش"
        )
        self.assertEqual(status, 200)
        result = payload["result"]
        expected = "/تحقیقات/" + unicodedata.normalize("NFC", "آزمایش") + ".md"
        self.assertEqual(result["path"], expected)
        self.assertEqual(
            self.session.read_file(result["path"], source="ui"),
            "متن آزمایش".encode("utf-8"),
        )
        row = self.session.index.get_file(result["path"].lstrip("/"))
        self.assertIsNotNone(row)
        self.assertEqual("/" + row["logical_path"], result["path"])

    def test_note_save_needs_a_normal_vault_default(self) -> None:
        """A vault whose default level is not ``normal`` refuses the note before writing."""
        settings = self.session.meta.settings
        settings["default_sensitivity"] = "secret"
        self.session.meta.save()
        status, payload = self.save_note(
            folder="/تحقیقات", title="نباید نوشته شود", content="متن"
        )
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["code"], "BAD_REQUEST")
        self.assertEqual(
            payload["error"]["message"], "note_requires_normal_default"
        )
        self.assertEqual(payload["error"]["details"]["default"], "secret")
        self.assertIsNone(
            self.session.index.get_file("تحقیقات/نباید نوشته شود.md")
        )

    def test_learning_true_records_the_row_and_answers_true(self) -> None:
        """``learning: true`` puts the new note into the learning table."""
        status, payload = self.request(
            "POST",
            "/api/notes/save",
            token=self.browser_token,
            body={
                "folder": "/تحقیقات",
                "title": "کارت مرور",
                "content": "پرسش و پاسخ",
                "learning": True,
            },
        )
        self.assertEqual(status, 200)
        result = payload["result"]
        self.assertTrue(result["learning"])
        self.assertNotIn("learning_error", result)
        row = self.learning_row(result["path"])
        self.assertIsNotNone(row)
        self.assertGreater(int(row["due"]), 0)

    def test_a_duplicate_title_gets_a_numbered_file(self) -> None:
        """A second note with the same title lands beside the first, which stays intact."""
        status, payload = self.save_note(title="تکرار", content="متن اول")
        self.assertEqual(status, 200)
        first = payload["result"]["path"]
        status, payload = self.save_note(title="تکرار", content="متن دوم")
        self.assertEqual(status, 200)
        second = payload["result"]["path"]
        self.assertEqual(second, "/تحقیقات/ترجمه/تکرار (2).md")
        self.assertEqual(
            self.session.read_file(first, source="ui").decode("utf-8"), "متن اول"
        )
        self.assertEqual(
            self.session.read_file(second, source="ui").decode("utf-8"), "متن دوم"
        )

    def test_note_save_at_the_vault_root_is_allowed(self) -> None:
        """The root is a valid folder and the file lands at ``/<title>.md``."""
        status, payload = self.save_note(folder="/", title="در ریشه")
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"]["path"], "/در ریشه.md")
        self.assertTrue(
            self.session.read_file("/در ریشه.md", source="ui")
        )

    def test_note_save_rejects_bad_inputs(self) -> None:
        """Missing/credential folders, unusable titles, empty/too-long text and bad types."""
        too_long = "x" * (200_000 + 1)
        cases = [
            ("missing folder", {"folder": "/ناموجود"}, 400, "BAD_REQUEST", "folder_not_found"),
            ("relative folder", {"folder": "تحقیقات"}, 400, "BAD_REQUEST", "folder_not_found"),
            ("dotdot folder", {"folder": "/تحقیقات/../تحقیقات"}, 400, "BAD_REQUEST", "folder_not_found"),
            ("empty segment", {"folder": "/تحقیقات//ترجمه"}, 400, "BAD_REQUEST", "folder_not_found"),
            ("dot segment", {"folder": "/تحقیقات/./ترجمه"}, 400, "BAD_REQUEST", "folder_not_found"),
            ("credential root", {"folder": "/رمزها"}, 403, "PERMISSION_DENIED", "note_in_credential_tree"),
            (
                "credential child",
                {"folder": "/رمزها/برنامه‌نویسی"},
                403,
                "PERMISSION_DENIED",
                "note_in_credential_tree",
            ),
            ("empty title", {"title": ""}, 400, "BAD_REQUEST", "note_title_invalid"),
            ("blank title", {"title": "   "}, 400, "BAD_REQUEST", "note_title_invalid"),
            ("slash title", {"title": "/"}, 400, "BAD_REQUEST", "note_title_invalid"),
            ("backslash title", {"title": "\\"}, 400, "BAD_REQUEST", "note_title_invalid"),
            ("long title", {"title": "a" * 121}, 400, "BAD_REQUEST", "note_title_invalid"),
            ("empty content", {"content": ""}, 400, "BAD_REQUEST", "note_empty"),
            ("long content", {"content": too_long}, 400, "BAD_REQUEST", "note_too_long"),
            ("non-bool learning", {"learning": "yes"}, 400, "BAD_REQUEST", "invalid_field"),
            ("non-string content", {"content": 7}, 400, "BAD_REQUEST", "note_empty"),
        ]
        for name, override, expected_status, expected_code, expected_message in cases:
            with self.subTest(case=name):
                status, payload = self.save_note(**override)
                self.assertEqual(status, expected_status)
                self.assertEqual(payload["error"]["code"], expected_code)
                self.assertEqual(payload["error"]["message"], expected_message)

    def test_a_missing_folder_is_not_created(self) -> None:
        """``folder_not_found`` refuses the note without creating the folder on the way."""
        def folders() -> list[dict]:
            status, payload = self.request(
                "GET", "/api/notes/folders", token=self.browser_token
            )
            self.assertEqual(status, 200)
            return payload["result"]["folders"]

        before = folders()
        status, payload = self.save_note(folder="/تازه/هنوزنه")
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["message"], "folder_not_found")
        self.assertEqual(folders(), before)
        self.assertIsNone(self.session.index.get_file("تازه"))

    # --------------------------------------------------------------- rate limit
    def test_the_note_rate_limit_stops_a_runaway_caller(self) -> None:
        """A page cannot create quick notes without bound in one minute."""
        bridge = BrowserBridge(
            self.service, runtime_dir=self.session._runtime, note_limit=2
        )
        self.service.attach_browser(bridge)
        bridge.note_save("/تحقیقات", "یکی", "متن")
        bridge.note_save("/تحقیقات", "دو", "متن")
        with self.assertRaises(PermissionDenied) as ctx:
            bridge.note_save("/تحقیقات", "سه", "متن")
        self.assertEqual(ctx.exception.message, "too_many_notes")
        self.assertEqual(bridge._notes_last_minute(), 2)

    def test_the_note_limit_honours_the_configured_window(self) -> None:
        """``NOTE_RATE.window`` is the window the quick-note limiter actually prunes with."""
        now = [100.0]
        bridge = BrowserBridge(
            self.service,
            runtime_dir=self.session._runtime,
            note_limit=2,
            clock=lambda: now[0],
        )
        self.service.attach_browser(bridge)
        with mock.patch.object(
            browser_module,
            "NOTE_RATE",
            browser_module.NOTE_RATE._replace(window=5.0),
        ):
            bridge.note_save("/تحقیقات", "اول", "متن")
            bridge.note_save("/تحقیقات", "دوم", "متن")
            with self.assertRaises(PermissionDenied) as ctx:
                bridge.note_save("/تحقیقات", "سوم", "متن")
            self.assertEqual(ctx.exception.message, "too_many_notes")
            now[0] += 6.0
            result = bridge.note_save("/تحقیقات", "سوم", "متن")
        self.assertTrue(result["created"])

    # --------------------------------------------------------------------- audit
    def events_for(self, call) -> tuple[tuple[int, dict], list[dict]]:
        """Run one request while collecting the SSE events it publishes."""
        subscription = self.server.events.subscribe()
        try:
            outcome = call()
            events: list[dict] = []
            while True:
                try:
                    events.append(subscription.queue.get_nowait())
                except queue.Empty:
                    break
            return outcome, events
        finally:
            self.server.events.unsubscribe(subscription)

    def test_note_save_announces_data_changed_but_autofill_save_does_not(self) -> None:
        """The SPA is told about a quick note; a credential save stays silent on the bus."""
        (status, payload), note_events = self.events_for(
            lambda: self.save_note(title="اعلان", content="متن")
        )
        self.assertEqual(status, 200)
        self.assertTrue(payload["result"]["created"])
        note_changes = [
            event for event in note_events if event.get("event") == "data_changed"
        ]
        self.assertEqual(len(note_changes), 1)
        self.assertEqual(note_changes[0]["method"], "vault.browser_note_save")

        (status, payload), save_events = self.events_for(
            lambda: self.request(
                "POST",
                "/api/autofill/save",
                token=self.browser_token,
                body={
                    "host": "silent.example",
                    "username": "someone@silent.example",
                    "password": "pw",
                },
            )
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"]["state"], "created")
        self.assertEqual(
            [event for event in save_events if event.get("event") == "data_changed"],
            [],
        )

    def test_audit_has_one_row_and_no_note_title_or_text(self) -> None:
        """Exactly one allow row per call, and neither the title nor the text leaks anywhere."""
        self.activity.clear()
        title = "عنوان محرمانهٔ یکتا"
        content = "متن محرمانهٔ یادداشت سریع"
        status, payload = self.request(
            "POST",
            "/api/notes/save",
            token=self.browser_token,
            body={"folder": "/تحقیقات", "title": title, "content": content},
        )
        self.assertEqual(status, 200)
        saved_path = payload["result"]["path"]
        status, _ = self.request(
            "GET", "/api/notes/folders", token=self.browser_token
        )
        self.assertEqual(status, 200)
        rows = self.session.access_log(limit=200)
        note_rows = [row for row in rows if row["tool"] == "vault.browser_note_save"]
        self.assertEqual(len(note_rows), 1)
        self.assertEqual(note_rows[0]["source"], "browser")
        self.assertEqual(note_rows[0]["role"], "browser")
        self.assertEqual(note_rows[0]["outcome"], "allow")
        folder_rows = [row for row in rows if row["tool"] == "vault.browser_folders"]
        self.assertEqual(len(folder_rows), 1)
        self.assertEqual(folder_rows[0]["source"], "browser")
        self.assertEqual(folder_rows[0]["outcome"], "allow")
        logged = json.dumps(rows, ensure_ascii=False)
        self.assertNotIn(title, logged)
        self.assertNotIn(content, logged)
        self.assertNotIn(saved_path, logged)
        events = json.dumps(self.activity, ensure_ascii=False)
        self.assertNotIn(title, events)
        self.assertNotIn(content, events)

    # --------------------------------------------------------- annotation failure
    def test_refused_note_annotations_do_not_lose_the_file(self) -> None:
        """A rule/permission refusal of the file note or learning row keeps the saved note."""
        bridge = self.service.browser
        with mock.patch.object(
            self.session, "set_file_note", side_effect=PermissionDenied("note_denied")
        ):
            result = bridge.note_save("/تحقیقات", "بدون یادداشت", "متن")
        self.assertTrue(result["created"])
        self.assertFalse(result["learning"])
        self.assertIsNotNone(
            self.session.index.get_file(result["path"].lstrip("/"))
        )
        with mock.patch.object(
            self.session,
            "learning_start",
            side_effect=PermissionDenied("learning_denied"),
        ):
            result = bridge.note_save(
                "/تحقیقات", "بدون یادگیری", "متن", learning=True
            )
        self.assertTrue(result["created"])
        self.assertFalse(result["learning"])
        self.assertEqual(result["learning_error"], "PERMISSION_DENIED")
        errors = [event for event in self.activity if event.get("outcome") == "error"]
        self.assertTrue(errors)
        self.assertNotIn(
            "بدون یادداشت", json.dumps(self.activity, ensure_ascii=False)
        )

    def test_a_real_annotation_failure_propagates_and_keeps_the_file(self) -> None:
        """Only rule/permission refusals are swallowed; a real storage error still escapes."""
        bridge = self.service.browser
        with mock.patch.object(
            self.session,
            "set_file_note",
            side_effect=RuntimeError("sqlite is gone"),
        ):
            with self.assertRaises(RuntimeError):
                bridge.note_save("/تحقیقات", "خطای واقعی", "متن")
        saved = "/تحقیقات/خطای واقعی.md"
        self.assertEqual(
            self.session.read_file(saved, source="ui").decode("utf-8"), "متن"
        )
        self.assertIsNotNone(self.session.index.get_file(saved.lstrip("/")))

    # --------------------------------------------------------------- bridge-only
    def test_bridge_only_serves_notes_but_not_the_web_api(self) -> None:
        """The shell's listener carries ``/api/notes/*``; ``/api/call`` stays absent."""
        session = tmp_vault()
        session.set_semantic_provider(semantics.StubProvider())
        session.mkdir("تحقیقات", source="ui")
        server = WebServer(
            Service(session),
            host="127.0.0.1",
            port=0,
            runtime_dir=session._runtime,
            bridge_only=True,
        )
        server.start()

        def call(
            method: str,
            target: str,
            body: dict | None = None,
            token: str | None = None,
            headers: dict[str, str] | None = None,
        ) -> tuple[int, dict]:
            """One request against the bridge-only listener."""
            connection = http.client.HTTPConnection(
                "127.0.0.1", server.port, timeout=5.0
            )
            send = dict(headers or {})
            if token:
                send["X-Vault-Token"] = token
            try:
                connection.request(
                    method,
                    target,
                    body=json.dumps(body).encode("utf-8") if body is not None else None,
                    headers=send,
                )
                response = connection.getresponse()
                return response.status, json.loads(
                    response.read().decode("utf-8") or "{}"
                )
            finally:
                connection.close()

        try:
            status, payload = call(
                "POST",
                "/api/session/claim",
                {"scope": "browser"},
                headers={"X-Vault-Claim": "1"},
            )
            self.assertEqual(status, 200)
            token = payload["token"]
            status, payload = call("GET", "/api/notes/folders", token=token)
            self.assertEqual(status, 200)
            self.assertIn(
                "/تحقیقات",
                [item["path"] for item in payload["result"]["folders"]],
            )
            status, payload = call(
                "POST",
                "/api/notes/save",
                {"folder": "/تحقیقات", "title": "از دسکتاپ", "content": "متن"},
                token=token,
            )
            self.assertEqual(status, 200)
            self.assertTrue(payload["result"]["created"])
            status, _ = call(
                "POST",
                "/api/call",
                {"method": "vault.status", "params": {}},
                token=token,
            )
            self.assertEqual(status, 404)
            status, _ = call("GET", "/api/session", token=token)
            self.assertEqual(status, 404)
        finally:
            server.stop()
            session.close()


class NotesLoopbackTest(unittest.TestCase):
    """Both quick-note routes are loopback-only, like the credential save routes."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.mkdir("تحقیقات", source="ui")
        self.server = WebServer(
            Service(self.session),
            host="0.0.0.0",
            port=0,
            runtime_dir=self.session._runtime,
            keepalive=1.0,
        )
        self.server.start()
        self.browser_token = self.server.browser.token

    def tearDown(self) -> None:
        self.server.stop()
        self.session.close()

    def test_a_remote_client_cannot_list_folders_or_save_a_note(self) -> None:
        """403 FORBIDDEN off loopback for both the folder picker and the save."""
        address = SaveLoopbackTest.lan_address()
        if not address:
            self.skipTest("this machine has no non-loopback IPv4 address to connect from")
        for method, path, body in (
            ("GET", "/api/notes/folders", None),
            (
                "POST",
                "/api/notes/save",
                {"folder": "/تحقیقات", "title": "راه دور", "content": "متن"},
            ),
        ):
            with self.subTest(path=path):
                connection = http.client.HTTPConnection(
                    address, self.server.port, timeout=5.0
                )
                try:
                    connection.request(
                        method,
                        path,
                        body=json.dumps(body).encode("utf-8") if body is not None else None,
                        headers={
                            "X-Vault-Token": self.browser_token,
                            "Content-Type": "application/json",
                        },
                    )
                    response = connection.getresponse()
                    payload = json.loads(response.read().decode("utf-8") or "{}")
                    self.assertEqual(response.status, 403)
                    self.assertEqual(payload["error"]["code"], "FORBIDDEN")
                    self.assertEqual(payload["error"]["message"], "loopback_only")
                finally:
                    connection.close()
        denied = [
            row
            for row in self.session.access_log(limit=50)
            if row["tool"] in ("/api/notes/folders", "/api/notes/save")
            and row["outcome"] == "deny"
        ]
        self.assertEqual(len(denied), 2)
        self.assertTrue(all(row["code"] == "FORBIDDEN" for row in denied))


class _FakeSyncJob:
    """Minimal stand-in for ``journal_sync_job`` in sync-now tests."""

    def __init__(self, running: bool = False) -> None:
        self.running = running

    def status(self) -> dict:
        return {"running": self.running}


class BrowserSyncBridgeTest(unittest.TestCase):
    """The Hermes sync bridge methods: history, bookmarks, chats and sync-now."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.service = Service(self.session)
        self.bridge = BrowserBridge(self.service, runtime_dir=self.session._runtime)
        self.service.attach_browser(self.bridge)
        self.bridge.start()
        self.activity: list[dict] = []
        self.session.on_activity = self.activity.append

    def tearDown(self) -> None:
        self.bridge.stop()
        self.session.close()

    def test_sync_history_skips_invalid_items_and_still_journals(self) -> None:
        result = self.bridge.sync_history(
            [
                {
                    "url": "https://history-marker.example/page",
                    "title": "  عنوان   صفحه  ",
                    "visited_at": 1_700_000_001_000,
                    "visit_count": 3,
                },
                {"url": "not-a-url", "title": "بد", "visited_at": 1_700_000_002_000},
                "junk",
                {"url": "https://no-time.example/", "title": "بدون زمان"},
            ]
        )
        self.assertEqual(result, {"upserted": 1, "skipped": 3})
        row = self.session.store.get_history_entry(
            "https://history-marker.example/page"
        )
        self.assertIsNotNone(row)
        self.assertEqual(row["title"], "عنوان صفحه")
        self.assertEqual(row["visit_count"], 3)
        self.assertEqual(row["source"], "browser")
        ops = [
            op
            for op in journal.pending(self.session.index)
            if op["kind"] == "webhistory"
        ]
        self.assertEqual(len(ops), 1, "quiet_scan must not silence the journal op")
        self.assertNotIn(
            "history-marker.example",
            json.dumps(ops[0], ensure_ascii=False),
        )
        self.assertEqual(
            [event for event in self.activity if event.get("tool") == "record_history"],
            [],
        )
        logs = [
            row
            for row in self.session.access_log(limit=100)
            if row["tool"] == "record_history"
        ]
        self.assertEqual(logs, [], "quiet_scan suppresses the per-row audit log")

    def test_sync_bookmarks_flow_keeps_vault_description_and_manual_row(self) -> None:
        manual = self.session.save_bookmark(
            url="https://manual.example/",
            title="بوک‌مارک دستی",
            description="توضیح دستی",
            category="خودم",
        )["bookmark"]
        url = "https://hermes-bookmark.example/a"
        first = self.bridge.sync_bookmarks(
            [
                {"url": url, "title": "هرمس", "category": "کار"},
                {"url": "not-a-url", "title": "بد"},
                "junk",
            ],
            [],
        )
        self.assertEqual(first, {"upserted": 1, "removed": 0, "skipped": 2})
        hermes_id = bd.hermes_bookmark_id(url)
        row = self.session.store.get_bookmark(hermes_id)
        self.assertIsNotNone(row)
        self.assertEqual(row["title"], "هرمس")
        self.assertEqual(row["category"], "کار")
        self.assertEqual(row["description"], "")
        self.assertEqual(row["source"], "hermes-browser")
        self.assertEqual(self.session.store.count_bookmarks(), 2)

        # The vault user edits the description; Hermes may change title/category only.
        self.session.save_bookmark(
            bookmark_id=hermes_id,
            url=url,
            title="هرمس",
            description="توضیح گاوصندوق",
            category="کار",
        )
        second = self.bridge.sync_bookmarks(
            [{"url": url, "title": "عنوان تازه", "category": "دسته تازه"}], []
        )
        self.assertEqual(second, {"upserted": 1, "removed": 0, "skipped": 0})
        row = self.session.store.get_bookmark(hermes_id)
        self.assertEqual(row["title"], "عنوان تازه")
        self.assertEqual(row["category"], "دسته تازه")
        self.assertEqual(row["description"], "توضیح گاوصندوق")
        self.assertEqual(row["source"], "hermes-browser")

        # Remove only deletes Hermes-owned bookmarks, never the manual vault row.
        third = self.bridge.sync_bookmarks(
            [], [url, "https://manual.example/", "https://absent.example/"]
        )
        self.assertEqual(third, {"upserted": 0, "removed": 1, "skipped": 0})
        self.assertIsNone(self.session.store.get_bookmark(hermes_id))
        self.assertIsNotNone(self.session.store.get_bookmark(manual["id"]))
        self.assertEqual(self.session.store.count_bookmarks(), 1)

    def test_sync_bookmarks_noop_is_silent_and_changed_row_adds_one_op(self) -> None:
        url = "https://hermes-bookmark-noop.example/a"
        items = [{"url": url, "title": "هرمس", "category": "کار"}]
        hermes_id = bd.hermes_bookmark_id(url)

        def bookmark_ops() -> list[dict]:
            rows = self.session.index.conn.execute(
                "SELECT json FROM journal_out"
            ).fetchall()
            ops: list[dict] = []
            for row in rows:
                op = json.loads(str(row["json"]))
                if op.get("kind") == "bookmark":
                    ops.append(op)
            return ops

        first = self.bridge.sync_bookmarks(items, [])
        self.assertEqual(first, {"upserted": 1, "removed": 0, "skipped": 0})
        created = self.session.store.get_bookmark(hermes_id)
        self.assertIsNotNone(created)
        self.assertEqual(len(bookmark_ops()), 1)

        before = len(bookmark_ops())
        second = self.bridge.sync_bookmarks(items, [])
        self.assertEqual(second, {"upserted": 1, "removed": 0, "skipped": 0})
        self.assertEqual(len(bookmark_ops()), before)
        unchanged = self.session.store.get_bookmark(hermes_id)
        self.assertEqual(unchanged["updated_at"], created["updated_at"])

        changed = self.bridge.sync_bookmarks(
            [{"url": url, "title": "عنوان تازه", "category": "دسته تازه"}], []
        )
        self.assertEqual(changed, {"upserted": 1, "removed": 0, "skipped": 0})
        self.assertEqual(len(bookmark_ops()), before + 1)
        updated = self.session.store.get_bookmark(hermes_id)
        self.assertEqual(updated["title"], "عنوان تازه")
        self.assertEqual(updated["category"], "دسته تازه")

    def test_sync_chats_updates_same_id_and_isolates_bad_chat(self) -> None:
        chat = {
            "id": "hermes-chat-1",
            "title": "گفتگوی هرمس",
            "chat_time": 1_700_000_000_000,
            "source": "hermes",
            "project": "پروژه",
            "model": "مدل",
            "tags": ["تگ"],
            "messages": [
                {"role": "user", "content": "سلام"},
                {"role": "assistant", "content": "درود"},
            ],
            "unknown_key": "ignored",
        }
        first = self.bridge.sync_chats([chat])
        self.assertEqual(first, {"saved": 1, "skipped": 0, "failed": []})
        stored = self.session.get_chat("hermes-chat-1")
        self.assertEqual(stored["title"], "گفتگوی هرمس")
        self.assertEqual(stored["project"], "پروژه")
        self.assertEqual(stored["model"], "مدل")
        self.assertEqual(stored["tags"], ["تگ"])
        self.assertFalse(stored["has_thinking"])
        self.assertEqual(stored["message_count"], 2)
        self.assertEqual(self.session.list_chats()["total"], 1)

        second = self.bridge.sync_chats(
            [
                {
                    **chat,
                    "title": "گفتگوی به‌روزشده",
                    "messages": [{"role": "user", "content": "پیام دوم"}],
                }
            ]
        )
        self.assertEqual(second, {"saved": 1, "skipped": 0, "failed": []})
        listed = self.session.list_chats()
        self.assertEqual(listed["total"], 1)
        self.assertEqual(listed["chats"][0]["title"], "گفتگوی به‌روزشده")
        stored = self.session.get_chat("hermes-chat-1")
        self.assertEqual(stored["message_count"], 1)
        self.assertFalse(stored["has_thinking"])

        third = self.bridge.sync_chats(
            [
                {
                    "id": "bad-chat",
                    "title": "بد",
                    "messages": [{"role": "wizard", "content": "x"}],
                },
                "junk",
                {
                    "id": "good-chat",
                    "title": "خوب",
                    "messages": [{"role": "user", "content": "ok"}],
                },
            ]
        )
        self.assertEqual(third["saved"], 1)
        self.assertEqual(third["skipped"], 1)
        self.assertEqual(third["failed"], [{"id": "bad-chat", "code": "BAD_REQUEST"}])
        self.assertIsNone(self.session.store.get_chat("bad-chat"))
        self.assertIsNotNone(self.session.store.get_chat("good-chat"))

    def test_sync_limits_and_rate_limits(self) -> None:
        with self.assertRaises(BadRequest) as ctx:
            self.bridge.sync_history(
                [{}] * (bd.MAX_SYNC_HISTORY_ENTRIES + 1)
            )
        self.assertEqual(ctx.exception.message, "sync_too_large")
        with self.assertRaises(BadRequest) as ctx:
            self.bridge.sync_bookmarks([{}] * (bd.MAX_SYNC_BOOKMARKS + 1), [])
        self.assertEqual(ctx.exception.message, "sync_too_large")
        with self.assertRaises(BadRequest) as ctx:
            self.bridge.sync_bookmarks(
                [], ["https://x.example/"] * (bd.MAX_SYNC_REMOVE + 1)
            )
        self.assertEqual(ctx.exception.message, "sync_too_large")
        with self.assertRaises(BadRequest) as ctx:
            self.bridge.sync_chats([{}] * (bd.MAX_SYNC_CHATS + 1))
        self.assertEqual(ctx.exception.message, "sync_too_large")
        for call, argument in (
            (self.bridge.sync_history, "not-a-list"),
            (self.bridge.sync_chats, "not-a-list"),
        ):
            with self.subTest(call=call.__name__):
                with self.assertRaises(BadRequest) as ctx:
                    call(argument)
                self.assertEqual(ctx.exception.message, "invalid_batch")
        with self.assertRaises(BadRequest) as ctx:
            self.bridge.sync_bookmarks("not-a-list", [])
        self.assertEqual(ctx.exception.message, "invalid_batch")
        with self.assertRaises(BadRequest) as ctx:
            self.bridge.sync_chats([])
        self.assertEqual(ctx.exception.message, "invalid_batch")

        with mock.patch.object(bd, "MAX_SYNC_CHAT_CHARS", 5):
            with self.assertRaises(BadRequest) as ctx:
                self.bridge.sync_chats(
                    [
                        {
                            "id": "too-big",
                            "title": "بزرگ",
                            "messages": [{"role": "user", "content": "123456"}],
                        }
                    ]
                )
            self.assertEqual(ctx.exception.message, "sync_too_large")

        history_bridge = BrowserBridge(
            self.service, runtime_dir=self.session._runtime, sync_history_limit=1
        )
        history_bridge.sync_history([])
        with self.assertRaises(PermissionDenied) as ctx:
            history_bridge.sync_history([])
        self.assertEqual(ctx.exception.message, "too_many_sync")
        bookmarks_bridge = BrowserBridge(
            self.service, runtime_dir=self.session._runtime, sync_bookmarks_limit=1
        )
        bookmarks_bridge.sync_bookmarks([], [])
        with self.assertRaises(PermissionDenied) as ctx:
            bookmarks_bridge.sync_bookmarks([], [])
        self.assertEqual(ctx.exception.message, "too_many_sync")

    def test_sync_chats_rate_limit_honours_configured_window(self) -> None:
        now = [100.0]
        bridge = BrowserBridge(
            self.service,
            runtime_dir=self.session._runtime,
            sync_chats_limit=1,
            clock=lambda: now[0],
        )
        chat = {
            "id": "window-chat",
            "title": "پنجره",
            "messages": [{"role": "user", "content": "x"}],
        }
        with mock.patch.object(
            browser_module,
            "SYNC_CHATS_RATE",
            browser_module.SYNC_CHATS_RATE._replace(window=5.0),
        ):
            self.assertEqual(bridge.sync_chats([chat])["saved"], 1)
            with self.assertRaises(PermissionDenied) as ctx:
                bridge.sync_chats([chat])
            self.assertEqual(ctx.exception.message, "too_many_sync")
            now[0] += 6.0
            self.assertEqual(bridge.sync_chats([chat])["saved"], 1)

    def test_sync_now_started_running_throttled_and_more_loop(self) -> None:
        calls: list[str] = []
        finished = threading.Event()

        def fake_sync() -> dict:
            calls.append("sync")
            return {"more": len(calls) < 2}

        def fake_publish() -> dict:
            finished.set()
            return {}

        with mock.patch.object(
            self.session, "journal_sync_job", return_value=_FakeSyncJob(False)
        ), mock.patch.object(
            self.session, "sync_journal", side_effect=fake_sync
        ), mock.patch.object(
            self.session, "publish_reader_snapshot", side_effect=fake_publish
        ):
            result = self.bridge.sync_now()
            self.assertEqual(result, {"started": True, "reason": None})
            self.assertTrue(finished.wait(3.0))
        self.assertEqual(len(calls), 2, "a more=True answer must loop until done")

        with mock.patch.object(
            self.session, "journal_sync_job", return_value=_FakeSyncJob(True)
        ), mock.patch.object(self.session, "sync_journal") as sync:
            result = self.bridge.sync_now()
            self.assertEqual(result, {"started": False, "reason": "running"})
            sync.assert_not_called()

        throttled = BrowserBridge(
            self.service, runtime_dir=self.session._runtime, sync_now_limit=1
        )
        done = threading.Event()
        sync_calls: list[int] = []

        def quick_sync() -> dict:
            sync_calls.append(1)
            return {"more": False}

        def quick_publish() -> dict:
            done.set()
            return {}

        with mock.patch.object(
            self.session, "journal_sync_job", return_value=_FakeSyncJob(False)
        ), mock.patch.object(
            self.session, "sync_journal", side_effect=quick_sync
        ) as sync_mock, mock.patch.object(
            self.session, "publish_reader_snapshot", side_effect=quick_publish
        ):
            self.assertEqual(
                throttled.sync_now(), {"started": True, "reason": None}
            )
            self.assertTrue(done.wait(3.0))
            self.assertEqual(sync_mock.call_count, 1)
            with mock.patch.object(
                browser_module.threading, "Thread"
            ) as thread_cls:
                self.assertEqual(
                    throttled.sync_now(), {"started": False, "reason": "throttled"}
                )
                thread_cls.assert_not_called()
            self.assertEqual(sync_mock.call_count, 1)
            self.assertEqual(len(sync_calls), 1)


class BrowserSyncHttpTest(unittest.TestCase):
    """The loopback ``/api/sync/*`` surface, its auth, whitelist and audit trail."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.set_semantic_provider(semantics.StubProvider())
        self.service = Service(self.session)
        self.activity: list[dict] = []
        self.session.on_activity = self.activity.append
        self.server = WebServer(
            self.service,
            host="127.0.0.1",
            port=0,
            runtime_dir=self.session._runtime,
            keepalive=1.0,
        )
        self.server.start()
        self.port = self.server.port
        self.web_token = self.server.token
        self.browser_token = self.server.browser.token

    def tearDown(self) -> None:
        self.server.stop()
        self.session.close()

    def request(
        self,
        method: str,
        path: str,
        *,
        token: str | None = None,
        body: dict | None = None,
    ) -> tuple[int, dict]:
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5.0)
        send = {"Content-Type": "application/json"}
        if token is not None:
            send["X-Vault-Token"] = token
        payload = json.dumps(body).encode("utf-8") if body is not None else None
        try:
            connection.request(method, path, body=payload, headers=send)
            response = connection.getresponse()
            raw = response.read()
            return response.status, json.loads(raw.decode("utf-8") or "{}")
        finally:
            connection.close()

    def logs(self, tool: str, outcome: str = "allow") -> list[dict]:
        return [
            row
            for row in self.session.access_log(limit=300)
            if row["tool"] == tool and row["outcome"] == outcome
        ]

    def test_sync_routes_require_the_browser_token(self) -> None:
        # The auth checks hit vault-now too; keep its worker thread off the real sync code.
        self.session.journal_sync_job = lambda: _FakeSyncJob(False)
        self.session.sync_journal = lambda *a, **k: {"more": False}
        self.session.publish_reader_snapshot = lambda *a, **k: {}
        cases = (
            ("/api/sync/history", {"entries": []}),
            ("/api/sync/bookmarks", {"bookmarks": [], "remove": []}),
            ("/api/sync/chats", {"chats": []}),
            ("/api/sync/vault-now", {}),
        )
        for path, body in cases:
            with self.subTest(path=path):
                status, payload = self.request(
                    "POST", path, token=self.browser_token, body=body
                )
                # Empty chats is a batch error, but auth passed and the route exists.
                if path == "/api/sync/chats":
                    self.assertEqual(status, 400)
                    self.assertEqual(payload["error"]["message"], "invalid_batch")
                else:
                    self.assertEqual(status, 200)
                status, payload = self.request(
                    "POST", path, token=self.web_token, body=body
                )
                self.assertEqual(status, 401)
                self.assertEqual(payload["error"]["code"], "UNAUTHORIZED")
                status, payload = self.request("POST", path, body=body)
                self.assertEqual(status, 401)
                self.assertEqual(payload["error"]["code"], "UNAUTHORIZED")

        status, _ = self.request(
            "GET", "/api/sync/vault-now", token=self.browser_token
        )
        self.assertEqual(status, 404)
        status, _ = self.request(
            "POST", "/api/sync/unknown", token=self.browser_token, body={}
        )
        self.assertEqual(status, 404)
        status, _ = self.request(
            "POST",
            "/api/call",
            token=self.browser_token,
            body={"method": "vault.status", "params": {}},
        )
        self.assertEqual(status, 401)
        status, payload = self.request(
            "POST",
            "/api/call",
            token=self.web_token,
            body={"method": "vault.browser_sync_history", "params": {"entries": []}},
        )
        self.assertEqual(status, 200)
        self.assertFalse(payload["ok"])
        self.assertEqual(payload["error"]["code"], "PERMISSION_DENIED")

    def test_sync_payload_whitelist_and_audit_has_no_content(self) -> None:
        history_url = "https://history-audit-marker.example/secret-path"
        history_title = "عنوان-تاریخچه-محرمانه-۶۶"
        bookmark_url = "https://bookmark-audit-marker.example/x"
        bookmark_title = "عنوان-بوک‌مارک-محرمانه-۶۶"
        chat_content = "محتوای-گفتگوی-محرمانه-۶۶"
        original_dispatch = self.service.dispatch
        captured: list[tuple[str, dict]] = []

        def spy(method: str, params: dict, **kwargs: object) -> dict:
            captured.append((method, dict(params)))
            return original_dispatch(method, params, **kwargs)

        def sync_post(path: str, body: dict) -> tuple[int, dict, dict]:
            captured.clear()
            with mock.patch.object(self.service, "dispatch", side_effect=spy):
                status, payload = self.request(
                    "POST", path, token=self.browser_token, body=body
                )
            return status, payload, captured[0][1] if captured else {}

        status, payload, sent = sync_post(
            "/api/sync/history",
            {
                "entries": [
                    {
                        "url": history_url,
                        "title": history_title,
                        "visited_at": 1_700_000_001_000,
                    }
                ],
                "unknown_key": "ignored",
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"], {"upserted": 1, "skipped": 0})
        self.assertEqual(set(sent), {"entries"})
        status, payload = self.request(
            "POST",
            "/api/sync/history",
            token=self.browser_token,
            body={"entries": "not-a-list"},
        )
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["message"], "invalid_batch")

        status, payload, sent = sync_post(
            "/api/sync/bookmarks",
            {
                "bookmarks": [
                    {
                        "url": bookmark_url,
                        "title": bookmark_title,
                        "category": "دسته-محرمانه",
                    }
                ],
                "remove": [],
                "unknown_key": "ignored",
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(
            payload["result"], {"upserted": 1, "removed": 0, "skipped": 0}
        )
        self.assertEqual(set(sent), {"bookmarks", "remove"})
        status, payload = self.request(
            "POST",
            "/api/sync/bookmarks",
            token=self.browser_token,
            body={"bookmarks": "not-a-list"},
        )
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["message"], "invalid_batch")

        status, payload, sent = sync_post(
            "/api/sync/chats",
            {
                "chats": [
                    {
                        "id": "sync-http-chat",
                        "title": "گفتگوی HTTP",
                        "messages": [{"role": "user", "content": chat_content}],
                    }
                ],
                "unknown_key": "ignored",
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(
            payload["result"], {"saved": 1, "skipped": 0, "failed": []}
        )
        self.assertEqual(set(sent), {"chats"})
        status, payload = self.request(
            "POST",
            "/api/sync/chats",
            token=self.browser_token,
            body={"chats": "not-a-list"},
        )
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["message"], "invalid_batch")

        for tool in (
            "vault.browser_sync_history",
            "vault.browser_sync_bookmarks",
            "vault.browser_sync_chats",
        ):
            rows = self.logs(tool)
            self.assertEqual(len(rows), 1, tool)
            self.assertEqual(rows[0]["source"], "browser")
            self.assertEqual(rows[0]["role"], "browser")
        rows = self.session.access_log(limit=300)
        logged = json.dumps(rows, ensure_ascii=False)
        for marker in (
            history_url,
            history_title,
            bookmark_url,
            bookmark_title,
            "دسته-محرمانه",
            chat_content,
            "گفتگوی HTTP",
        ):
            self.assertNotIn(marker, logged)
        events = json.dumps(self.activity, ensure_ascii=False)
        for marker in (
            history_url,
            history_title,
            bookmark_url,
            bookmark_title,
            chat_content,
        ):
            self.assertNotIn(marker, events)

    def test_bookmark_and_history_web_methods_log_one_row_without_content(self) -> None:
        marker_url = "https://call-audit-marker.example/secret"
        marker_title = "عنوان-فراخوانی-محرمانه"
        marker_description = "توضیح-فراخوانی-محرمانه"
        status, payload = self.request(
            "POST",
            "/api/call",
            token=self.web_token,
            body={
                "method": "vault.bookmark_save",
                "params": {
                    "url": marker_url,
                    "title": marker_title,
                    "description": marker_description,
                    "category": "دسته",
                },
            },
        )
        self.assertEqual(status, 200)
        self.assertTrue(payload["ok"])
        bookmark_id = payload["result"]["bookmark"]["id"]
        status, payload = self.request(
            "POST",
            "/api/call",
            token=self.web_token,
            body={"method": "vault.bookmark_list", "params": {"query": "محرمانه"}},
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"]["total"], 1)
        status, payload = self.request(
            "POST",
            "/api/call",
            token=self.web_token,
            body={
                "method": "vault.history_delete",
                "params": {"url": "https://missing.example/"},
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"], {"deleted": False})
        status, payload = self.request(
            "POST",
            "/api/call",
            token=self.web_token,
            body={
                "method": "vault.bookmark_delete",
                "params": {"id": bookmark_id},
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["result"], {"deleted": True})

        rows = self.logs("vault.bookmark_save")
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["source"], "web")
        self.assertEqual(rows[0]["outcome"], "allow")
        self.assertEqual(len(self.logs("vault.bookmark_list")), 1)
        self.assertEqual(len(self.logs("vault.history_delete")), 1)
        self.assertEqual(len(self.logs("vault.bookmark_delete")), 1)
        logged = json.dumps(self.session.access_log(limit=300), ensure_ascii=False)
        for marker in (marker_url, marker_title, marker_description):
            self.assertNotIn(marker, logged)

    def test_bookmark_audit_target_paths_use_the_bookmarks_prefix(self) -> None:
        self.assertEqual(
            Service._target_path({"id": "bm-1"}, "vault.bookmark_save"),
            "bookmarks/bm-1",
        )
        self.assertEqual(
            Service._target_path({"id": "bm-1"}, "vault.bookmark_delete"),
            "bookmarks/bm-1",
        )
        self.assertEqual(
            Service._target_path({"id": "chat-1"}, "vault.chat_save"),
            "chats/chat-1",
        )
        self.assertEqual(Service._target_path({"id": "chat-1"}), "chats/chat-1")
        self.assertEqual(Service._target_path({"path": "/a/b.md"}), "/a/b.md")

        status, payload = self.request(
            "POST",
            "/api/call",
            token=self.web_token,
            body={
                "method": "vault.bookmark_save",
                "params": {
                    "id": "audit-bm-1",
                    "url": "https://audit-target.example/",
                    "title": "برچسب",
                },
            },
        )
        self.assertEqual(status, 200)
        self.assertTrue(payload["ok"])
        save_rows = self.logs("vault.bookmark_save")
        self.assertEqual(len(save_rows), 1)
        self.assertEqual(save_rows[0]["target_path"], "bookmarks/audit-bm-1")

        status, payload = self.request(
            "POST",
            "/api/call",
            token=self.web_token,
            body={
                "method": "vault.bookmark_delete",
                "params": {"id": "audit-bm-1"},
            },
        )
        self.assertEqual(status, 200)
        self.assertTrue(payload["ok"])
        delete_rows = self.logs("vault.bookmark_delete")
        self.assertEqual(len(delete_rows), 1)
        self.assertEqual(delete_rows[0]["target_path"], "bookmarks/audit-bm-1")

    def test_sync_vault_now_over_http(self) -> None:
        done = threading.Event()
        published = threading.Event()

        def fake_sync() -> dict:
            return {"more": False}

        def fake_publish() -> dict:
            published.set()
            done.set()
            return {}

        with mock.patch.object(
            self.session, "journal_sync_job", return_value=_FakeSyncJob(False)
        ), mock.patch.object(
            self.session, "sync_journal", side_effect=fake_sync
        ), mock.patch.object(
            self.session, "publish_reader_snapshot", side_effect=fake_publish
        ):
            status, payload = self.request(
                "POST", "/api/sync/vault-now", token=self.browser_token, body={}
            )
            self.assertEqual(status, 200)
            self.assertEqual(
                payload["result"], {"started": True, "reason": None}
            )
            self.assertTrue(published.wait(3.0))
        self.assertTrue(done.is_set())
        self.assertEqual(len(self.logs("vault.browser_sync_now")), 1)

    def test_bridge_only_serves_sync_but_not_the_web_api(self) -> None:
        for path in (
            "/api/sync/history",
            "/api/sync/bookmarks",
            "/api/sync/chats",
            "/api/sync/vault-now",
        ):
            with self.subTest(path=path):
                self.assertTrue(_bridge_route("POST", path))
        self.assertFalse(_bridge_route("POST", "/api/call"))

        session = tmp_vault()
        session.set_semantic_provider(semantics.StubProvider())
        server = WebServer(
            Service(session),
            host="127.0.0.1",
            port=0,
            runtime_dir=session._runtime,
            bridge_only=True,
        )
        server.start()

        def call(
            method: str,
            target: str,
            body: dict | None = None,
            token: str | None = None,
            headers: dict[str, str] | None = None,
        ) -> tuple[int, dict]:
            connection = http.client.HTTPConnection("127.0.0.1", server.port, timeout=5.0)
            send = dict(headers or {})
            if token:
                send["X-Vault-Token"] = token
            try:
                connection.request(
                    method,
                    target,
                    body=json.dumps(body).encode("utf-8") if body is not None else None,
                    headers=send,
                )
                response = connection.getresponse()
                return response.status, json.loads(
                    response.read().decode("utf-8") or "{}"
                )
            finally:
                connection.close()

        try:
            status, payload = call(
                "POST",
                "/api/session/claim",
                {"scope": "browser"},
                headers={"X-Vault-Claim": "1"},
            )
            self.assertEqual(status, 200)
            token = payload["token"]
            status, payload = call(
                "POST",
                "/api/sync/history",
                {
                    "entries": [
                        {
                            "url": "https://bridge-only.example/",
                            "title": "از پل",
                            "visited_at": 1_700_000_001_000,
                        }
                    ]
                },
                token=token,
            )
            self.assertEqual(status, 200)
            self.assertEqual(payload["result"]["upserted"], 1)
            status, _ = call(
                "POST",
                "/api/call",
                {"method": "vault.status", "params": {}},
                token=token,
            )
            self.assertEqual(status, 404)
            status, _ = call("GET", "/api/session", token=token)
            self.assertEqual(status, 404)
        finally:
            server.stop()
            session.close()

    def test_mutating_methods_cover_the_new_browser_data_routes(self) -> None:
        expected = {
            "vault.bookmark_save",
            "vault.bookmark_delete",
            "vault.history_delete",
            "vault.history_clear",
            "vault.browser_sync_history",
            "vault.browser_sync_bookmarks",
            "vault.browser_sync_chats",
            "vault.browser_sync_now",
        }
        self.assertTrue(expected <= MUTATING_METHODS)


class BrowserSyncLoopbackTest(unittest.TestCase):
    """All ``/api/sync/*`` routes are loopback-only, like credential saves and quick notes."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.server = WebServer(
            Service(self.session),
            host="0.0.0.0",
            port=0,
            runtime_dir=self.session._runtime,
            keepalive=1.0,
        )
        self.server.start()
        self.browser_token = self.server.browser.token

    def tearDown(self) -> None:
        self.server.stop()
        self.session.close()

    def test_a_remote_client_is_refused_with_forbidden(self) -> None:
        address = SaveLoopbackTest.lan_address()
        if not address:
            self.skipTest("this machine has no non-loopback IPv4 address to connect from")
        connection = http.client.HTTPConnection(address, self.server.port, timeout=5.0)
        try:
            connection.request(
                "POST",
                "/api/sync/history",
                body=json.dumps({"entries": []}).encode("utf-8"),
                headers={
                    "X-Vault-Token": self.browser_token,
                    "Content-Type": "application/json",
                },
            )
            response = connection.getresponse()
            payload = json.loads(response.read().decode("utf-8") or "{}")
            self.assertEqual(response.status, 403)
            self.assertEqual(payload["error"]["code"], "FORBIDDEN")
            self.assertEqual(payload["error"]["message"], "loopback_only")
        finally:
            connection.close()
        denied = [
            row
            for row in self.session.access_log(limit=50)
            if row["tool"] == "/api/sync/history"
            and row["outcome"] == "deny"
        ]
        self.assertEqual(len(denied), 1)
        self.assertEqual(denied[0]["code"], "FORBIDDEN")

    def test_pull_routes_require_browser_token_and_stay_private(self) -> None:
        # Seed history, bookmarks (with description), a hermes chat (with thinking), and a non-hermes chat.
        self.session.record_history(
            [
                {"url": "https://one.example/", "title": "One", "visited_at": 1_700_000_001_000, "visit_count": 2},
                {"url": "https://two.example/", "title": "Two", "visited_at": 1_700_000_002_000, "visit_count": 5},
                {"url": "https://three.example/", "title": "Three", "visited_at": 1_700_000_003_000, "visit_count": 1},
            ],
            source="browser",
        )
        self.session.save_bookmark(
            url="https://bm1.example/",
            title="BM One",
            description="private-desc-secret",
            category="work",
            source="hermes-browser",
        )
        self.session.save_bookmark(
            url="https://bm2.example/",
            title="BM Two",
            description="another-private-desc",
            category="",
            source="",
        )
        self.session.save_chat(
            title="Hermes Sync Chat",
            chat_id="hermes-s1",
            source="hermes",
            project="hermes-lite",
            model="m1",
            tags=["دسکتاپ"],
            messages=[
                {"role": "user", "content": "secret-hermes-question", "timestamp": 1_700_000_010_000},
                {"role": "assistant", "content": "secret-hermes-answer", "timestamp": 1_700_000_011_000, "thinking": "secret-thinking"},
            ],
        )
        self.session.save_chat(
            title="Claude Private Chat",
            chat_id="claude-c1",
            source="claude",
            messages=[
                {"role": "user", "content": "must-never-leak"},
                {"role": "assistant", "content": "nope"},
            ],
        )

        def call(method: str, path: str, token: str | None = None, body: dict | None = None) -> tuple[int, dict]:
            conn = http.client.HTTPConnection("127.0.0.1", self.server.port, timeout=5.0)
            headers: dict[str, str] = {}
            if token:
                headers["X-Vault-Token"] = token
            raw = None
            if body is not None:
                headers["Content-Type"] = "application/json"
                raw = json.dumps(body).encode("utf-8")
            try:
                conn.request(method, path, body=raw, headers=headers)
                resp = conn.getresponse()
                return resp.status, json.loads(resp.read().decode("utf-8") or "{}")
            finally:
                conn.close()

        web_token = self.server.auth.token
        # Auth checks
        for method, path, body in (
            ("GET", "/api/sync/history?limit=2&offset=0", None),
            ("GET", "/api/sync/bookmarks?limit=1&offset=0", None),
            ("GET", "/api/sync/chats?limit=10&offset=0", None),
            ("POST", "/api/sync/chats/fetch", {"ids": ["hermes-s1"]}),
        ):
            with self.subTest(method=method, path=path):
                s_web, p_web = call(method, path, token=web_token, body=body)
                self.assertEqual(s_web, 401)
                self.assertEqual(p_web["error"]["code"], "UNAUTHORIZED")
                s_none, p_none = call(method, path, token=None, body=body)
                self.assertEqual(s_none, 401)
                self.assertEqual(p_none["error"]["code"], "UNAUTHORIZED")

        # Web token cannot call browser-only sync pull methods via /api/call
        s_rpc, p_rpc = call(
            "POST",
            "/api/call",
            token=web_token,
            body={"method": "vault.browser_sync_history_pull", "params": {}},
        )
        self.assertEqual(s_rpc, 200)
        self.assertFalse(p_rpc["ok"])
        self.assertEqual(p_rpc["error"]["code"], "PERMISSION_DENIED")

        # History pagination
        st, p1 = call("GET", "/api/sync/history?limit=2&offset=0", token=self.browser_token)
        self.assertEqual(st, 200)
        self.assertEqual(p1["result"]["total"], 3)
        self.assertEqual(len(p1["result"]["entries"]), 2)
        st, p2 = call("GET", "/api/sync/history?limit=2&offset=2", token=self.browser_token)
        self.assertEqual(st, 200)
        self.assertEqual(len(p2["result"]["entries"]), 1)

        # Bookmarks pagination & description stripped
        st, bm = call("GET", "/api/sync/bookmarks?limit=1&offset=0", token=self.browser_token)
        self.assertEqual(st, 200)
        self.assertEqual(bm["result"]["total"], 2)
        self.assertEqual(len(bm["result"]["bookmarks"]), 1)
        st, bm_all = call("GET", "/api/sync/bookmarks?limit=10&offset=0", token=self.browser_token)
        self.assertEqual(st, 200)
        for item in bm_all["result"]["bookmarks"]:
            self.assertNotIn("description", item)

        # Chats pull only returns source="hermes" and omits preview
        st, ch = call("GET", "/api/sync/chats?limit=10&offset=0", token=self.browser_token)
        self.assertEqual(st, 200)
        self.assertEqual(ch["result"]["total"], 1)
        self.assertEqual(ch["result"]["chats"][0]["id"], "hermes-s1")
        self.assertNotIn("preview", ch["result"]["chats"][0])

        # Chats fetch filters out non-hermes chats and respects include_thinking
        st, f_no = call(
            "POST",
            "/api/sync/chats/fetch",
            token=self.browser_token,
            body={"ids": ["hermes-s1", "claude-c1"], "include_thinking": False},
        )
        self.assertEqual(st, 200)
        self.assertEqual(len(f_no["result"]["chats"]), 1)
        self.assertEqual(f_no["result"]["chats"][0]["id"], "hermes-s1")
        self.assertNotIn("preview", f_no["result"]["chats"][0])
        self.assertNotIn("thinking", f_no["result"]["chats"][0]["messages"][1])

        st, f_yes = call(
            "POST",
            "/api/sync/chats/fetch",
            token=self.browser_token,
            body={"ids": ["hermes-s1"], "include_thinking": True},
        )
        self.assertEqual(st, 200)
        self.assertEqual(f_yes["result"]["chats"][0]["messages"][1]["thinking"], "secret-thinking")

        # Audit log contains zero private content
        dump = json.dumps(self.session.access_log(limit=100), ensure_ascii=False)
        for marker in ("one.example", "bm1.example", "private-desc-secret", "secret-hermes-question", "secret-thinking", "must-never-leak"):
            self.assertNotIn(marker, dump)


class WriterDriftTest(unittest.TestCase):
    """The field labels this module parses must be the ones the importer writes."""

    def test_labels_match_the_importer(self) -> None:
        """``apply.py``'s ``build_body`` writes the labels ``credentials.py`` looks for."""
        source = IMPORTER.read_text(encoding="utf-8")
        for label in ("نام کاربری", "گذرواژه", "آدرس", "سایت", "دسته", "کد یکبارمصرف"):
            with self.subTest(label=label):
                self.assertIn(label, source, f"{label} is no longer written by the importer")
        for label in ("نام کاربری", "گذرواژه", "آدرس"):
            with self.subTest(label=label):
                self.assertIn(
                    label,
                    creds.USERNAME_LABELS + creds.PASSWORD_LABELS + creds.URL_LABELS,
                    f"{label} is no longer parsed by credentials.py",
                )

    def test_reveal_labels_are_the_parsed_ones(self) -> None:
        """The OTP label written by the importer is recognised by the parser."""
        parsed = creds.parse_body(GITHUB_BODY)
        self.assertTrue(re.search("کد یکبارمصرف", GITHUB_BODY))
        self.assertTrue(parsed["has_otp"])


class BridgeOnlyTest(unittest.TestCase):
    """The shell's listener carries the add-on's contract and nothing else."""

    def test_bridge_only_serves_the_addon_only(self) -> None:
        """No page and no web token; the add-on's claim, status and match still answer."""
        session = tmp_vault()
        session.set_semantic_provider(semantics.StubProvider())
        path = seed(session, "/رمزها/برنامه‌نویسی/github.com/GitHub.md", GITHUB_BODY)
        server = WebServer(
            Service(session),
            host="127.0.0.1",
            port=0,
            runtime_dir=session._runtime,
            bridge_only=True,
        )
        server.start()

        def call(
            method: str,
            target: str,
            body: dict | None = None,
            token: str | None = None,
            headers: dict[str, str] | None = None,
        ) -> tuple[int, dict]:
            """One request against the bridge-only listener."""
            connection = http.client.HTTPConnection("127.0.0.1", server.port, timeout=5.0)
            send = dict(headers or {})
            if token:
                send["X-Vault-Token"] = token
            try:
                connection.request(
                    method,
                    target,
                    body=json.dumps(body).encode("utf-8") if body is not None else None,
                    headers=send,
                )
                response = connection.getresponse()
                return response.status, json.loads(response.read().decode("utf-8") or "{}")
            finally:
                connection.close()

        try:
            # Discovery: the add-on recognises a vault listener by this public catalogue.
            status, payload = call("GET", "/api/i18n?lang=fa")
            self.assertEqual(status, 200)
            self.assertIn("app.title", payload)

            status, payload = call(
                "POST", "/api/session/claim", {"scope": "browser"}, headers={"X-Vault-Claim": "1"}
            )
            self.assertEqual(status, 200)
            self.assertEqual(payload["scope"], "browser")
            token = payload["token"]

            # No web UI exists here, so there is no web token to hand out.
            status, _ = call("POST", "/api/session/claim", {}, headers={"X-Vault-Claim": "1"})
            self.assertEqual(status, 403)

            self.assertEqual(call("GET", "/")[0], 404)
            self.assertEqual(call("GET", "/api/session", token=token)[0], 404)

            status, payload = call("GET", "/api/autofill/status", token=token)
            self.assertEqual(status, 200)
            self.assertTrue(payload["result"]["enabled"])
            status, payload = call("POST", "/api/autofill/match", {"host": "github.com"}, token=token)
            self.assertEqual(status, 200)
            self.assertEqual(payload["result"]["candidates"][0]["path"], path)

            self.assertFalse((session._runtime / "web.token").exists())
            self.assertTrue((session._runtime / "browser.token").exists())
        finally:
            server.stop()
            session.close()


if __name__ == "__main__":
    unittest.main()
