"""The browser-autofill bridge: a narrow credential surface for a browser add-on.

The Firefox add-on talks to this bridge over the **loopback** HTTP API (the browser cannot read
``web.token`` from the snap-sandboxed profile, and a native-messaging host spawned by the snap
browser cannot reach ``/data`` or ``/run/user/…`` at all), so the bridge owns its own token:
``runtime_dir()/browser.token`` (mode ``0600``), handed out only by the loopback ``claim`` flow.

What the token buys is deliberately small. The ``browser`` role's method table in
:mod:`vault.api.service` holds nine methods — ``vault.browser_status``, ``vault.browser_match``,
``vault.browser_reveal``, ``vault.browser_cards``, ``vault.browser_reveal_card``,
``vault.browser_save_check``, ``vault.browser_save``, ``vault.browser_folders`` and
``vault.browser_note_save`` — so a browser (or anything else holding this token) can never call
``vault.read_file``, ``vault.write_file`` or any other command, and every credential path it
*can* name has to live under the credential root. Matching answers metadata only; a reveal
returns the fields of **one already-matched entry** and is always audited (one access-log row
with ``source="browser"`` plus one activity event, so the tray shows it).

Credential saving is one write this bridge owns, and it is as small as the read: the add-on may
propose a credential it just watched the user type (host, user name, password, page title — never
a path of its own choosing) and the vault decides what that means. ``save_check`` only reports
the verdict — ``new`` (no entry for this host + user name), ``changed`` (that user name holds
another password) or ``same`` — so a *successful login with the stored password* writes nothing
at all.
``save`` then either rewrites the ``گذرواژه`` line of exactly that one entry (leaving every other
line, including the notes, untouched) or creates a new ``secretfile`` in the browser category.
Both are refused while the vault is locked, while the bridge or the saving switch is off, past a
per-minute limit, and for a value a line-based body cannot hold.

The quick-note surface is the bridge's other write: ``folders`` lists the ordinary folders (the
credential tree is left out) and ``note_save`` creates one ``normal`` note in an existing folder
the user picked — it never creates a folder, refuses a vault whose default sensitivity is not
``normal``, and is capped by ``NOTE_RATE``.

The bridge never logs a password and never returns one to a caller that did not name the entry.
"""

from __future__ import annotations

import json
import logging
import os
import secrets
import threading
import time
import unicodedata
from collections import deque
from pathlib import Path
from typing import Any, NamedTuple

from .. import __version__
from ..config import runtime_dir as default_runtime_dir
from ..core import browser_data
from ..core.credentials import (
    BROWSER_CATEGORY,
    CARD_CATEGORY,
    CREDENTIAL_ROOT,
    PASSWORD_LABELS,
    USERNAME_LABELS,
    CredentialIndex,
    match_score,
    normalize_host,
    parse_body,
    parse_entry,
    quiet_scan,
    render_body,
    safe_name,
    set_field,
    storable,
)
from ..core.security import SOURCE_BROWSER
from ..errors import BadRequest, PermissionDenied, VaultError, VaultLocked
from ..util import atomic_write_bytes, normalize_vault_path, now_ms

LOG = logging.getLogger(__name__)

#: Token file name inside the runtime directory (``0600``, like ``web.token``).
TOKEN_FILENAME = "browser.token"

#: Reveals allowed per rolling minute; a loop asking for far more than a human can click is
#: either a broken client or a page scraping the vault through a compromised extension.
REVEALS_PER_MINUTE = 40

#: ``save_check`` lookups allowed per rolling minute (one per real login attempt, at most).
CHECKS_PER_MINUTE = 30

#: Saves allowed per rolling minute — writing to the vault is the most consequential call here.
SAVES_PER_MINUTE = 12

#: Quick-note writes allowed per rolling minute (the picker is for a human, not a bulk importer).
class _NoteRate(NamedTuple):
    """Rolling-window budget for quick-note writes (``limit`` calls per ``window`` seconds)."""

    limit: int
    window: float


NOTE_RATE = _NoteRate(limit=30, window=60.0)
SYNC_HISTORY_RATE = _NoteRate(limit=30, window=60.0)
SYNC_BOOKMARKS_RATE = _NoteRate(limit=30, window=60.0)
SYNC_CHATS_RATE = _NoteRate(limit=120, window=60.0)
SYNC_NOW_RATE = _NoteRate(limit=6, window=300.0)
SYNC_PULL_RATE = _NoteRate(limit=120, window=60.0)

#: Longest quick note the bridge accepts (characters, not bytes).
NOTE_MAX_CHARS = 200_000

#: Longest quick-note title used for the file name and its one-line note.
_NOTE_TITLE_MAX = 120

#: Default and maximum number of candidates a match call returns.
DEFAULT_LIMIT = 25
MAX_LIMIT = 100

#: Longest values the bridge will store (a login form cannot make the vault grow without bound).
MAX_USERNAME = 256
MAX_PASSWORD = 512
MAX_TITLE = 200
MAX_URL = 1024
MAX_PATH = 512

#: Note texts the vault's own convention asks for (what it is + when to reach for it).
FOLDER_NOTE = (
    "**«{host}» — زیرپوشهٔ دستهٔ «مرورگر — ورودهای ذخیره‌شده».** ورودهایی که از مرورگر "
    "ذخیره شده‌اند.\n\nکی استفاده شود: وقتی گذرواژه یا نام کاربری {host} لازم شد."
)
FILE_NOTE = (
    "ورود «{host}» که از مرورگر ذخیره شده — نام کاربری و گذرواژه. برای دیدن مقدار "
    "(کپی نام کاربری/گذرواژه) همین فایل را باز کن."
)


class BrowserBridge:
    """Owns the browser token, the credential index and the bridge's narrow commands."""

    def __init__(
        self,
        service: Any,
        *,
        runtime_dir: Path | str | None = None,
        token: str | None = None,
        index: CredentialIndex | None = None,
        reveal_limit: int = REVEALS_PER_MINUTE,
        check_limit: int = CHECKS_PER_MINUTE,
        save_limit: int = SAVES_PER_MINUTE,
        note_limit: int = NOTE_RATE.limit,
        sync_history_limit: int = SYNC_HISTORY_RATE.limit,
        sync_bookmarks_limit: int = SYNC_BOOKMARKS_RATE.limit,
        sync_chats_limit: int = SYNC_CHATS_RATE.limit,
        sync_now_limit: int = SYNC_NOW_RATE.limit,
        sync_pull_limit: int = SYNC_PULL_RATE.limit,
        clock: Any = time.monotonic,
    ) -> None:
        """Bind the bridge to ``service``; nothing is created until :meth:`start`."""
        self.service = service
        self.runtime_dir = (
            Path(runtime_dir) if runtime_dir is not None else default_runtime_dir()
        )
        self.token = token or secrets.token_hex(32)
        self.token_file = self.runtime_dir / TOKEN_FILENAME
        self.index = index if index is not None else CredentialIndex(service.session)
        self.reveal_limit = max(1, int(reveal_limit))
        self.check_limit = max(1, int(check_limit))
        self.save_limit = max(1, int(save_limit))
        self.note_limit = max(1, int(note_limit))
        self.sync_history_limit = max(1, int(sync_history_limit))
        self.sync_bookmarks_limit = max(1, int(sync_bookmarks_limit))
        self.sync_chats_limit = max(1, int(sync_chats_limit))
        self.sync_now_limit = max(1, int(sync_now_limit))
        self.sync_pull_limit = max(1, int(sync_pull_limit))
        self._clock = clock
        self._reveals: deque[float] = deque()
        self._checks: deque[float] = deque()
        self._saves: deque[float] = deque()
        self._notes: deque[float] = deque()
        self._sync_history: deque[float] = deque()
        self._sync_bookmarks: deque[float] = deque()
        self._sync_chats: deque[float] = deque()
        self._sync_now: deque[float] = deque()
        self._sync_pull: deque[float] = deque()
        self._lock = threading.RLock()
        self._started = False
        self.started_ms = 0

    # ------------------------------------------------------------------ lifecycle
    def start(self) -> None:
        """Write the token file (``0600``); safe to call twice."""
        self.runtime_dir.mkdir(parents=True, exist_ok=True)
        try:
            os.chmod(self.runtime_dir, 0o700)
        except OSError:  # pragma: no cover - best effort on exotic filesystems
            pass
        payload = json.dumps(
            {"token": self.token, "created_at": now_ms()}, ensure_ascii=False
        ).encode("utf-8")
        atomic_write_bytes(self.token_file, payload)
        try:
            os.chmod(self.token_file, 0o600)
        except OSError:  # pragma: no cover - best effort
            pass
        self._started = True
        self.started_ms = now_ms()

    def stop(self) -> None:
        """Remove the token file (best effort) — a stopped bridge cannot be talked to."""
        self._started = False
        try:
            self.token_file.unlink()
        except FileNotFoundError:
            pass

    @property
    def session(self) -> Any:
        """The vault session the bridge serves."""
        return self.service.session

    # ------------------------------------------------------------------- settings
    def settings(self) -> dict[str, Any]:
        """Return the ``browser`` settings block (empty when the vault cannot be read)."""
        try:
            raw = self.session.meta.settings.get("browser")
        except Exception:  # noqa: BLE001 - a locked/absent vault uses the defaults
            return {}
        return dict(raw) if isinstance(raw, dict) else {}

    def enabled(self) -> bool:
        """Whether browser autofill is switched on (default: on)."""
        return bool(self.settings().get("enabled", True))

    def save_enabled(self) -> bool:
        """Whether the add-on may *offer to save* a credential it saw the user type (default: on)."""
        return bool(self.settings().get("save_enabled", True))

    def _require_usable(self) -> None:
        """Raise when the bridge is switched off or the vault is locked."""
        if not self.enabled():
            raise PermissionDenied("browser_autofill_disabled")
        if self.session.is_locked:
            raise VaultLocked("vault_locked")

    def _require_saving(self) -> None:
        """Raise when this vault may not accept a credential from the browser at all."""
        self._require_usable()
        if not self.save_enabled():
            raise PermissionDenied("browser_save_disabled")

    # ---------------------------------------------------------------- rate limiting
    def _note(
        self,
        bucket: deque[float],
        limit: int,
        code: str,
        window: float = 60.0,
    ) -> None:
        """Record one call in ``bucket`` and refuse it when the rolling limit is exhausted."""
        window = float(window)
        with self._lock:
            stamp = self._clock()
            while bucket and stamp - bucket[0] > window:
                bucket.popleft()
            if len(bucket) >= limit:
                raise PermissionDenied(
                    code,
                    details={
                        "limit": limit,
                        "window_seconds": (
                            int(window) if window.is_integer() else window
                        ),
                    },
                )
            bucket.append(stamp)

    def _note_reveal(self) -> None:
        """Record one reveal and refuse the call when the rolling limit is exhausted."""
        self._note(self._reveals, self.reveal_limit, "too_many_reveals")

    def _note_check(self) -> None:
        """Record one ``save_check`` and refuse the call when the rolling limit is exhausted."""
        self._note(self._checks, self.check_limit, "too_many_checks")

    def _note_save(self) -> None:
        """Record one save and refuse the call when the rolling limit is exhausted."""
        self._note(self._saves, self.save_limit, "too_many_saves")

    def _note_quick(self) -> None:
        """Record one quick note and refuse the call when the rolling limit is exhausted."""
        self._note(
            self._notes, self.note_limit, "too_many_notes", NOTE_RATE.window
        )

    def _recent(self, bucket: deque[float]) -> int:
        """Return how many calls of ``bucket`` happened in the last rolling minute."""
        with self._lock:
            stamp = self._clock()
            while bucket and stamp - bucket[0] > 60.0:
                bucket.popleft()
            return len(bucket)

    def reveals_last_minute(self) -> int:
        """Return how many reveals happened in the last rolling minute."""
        return self._recent(self._reveals)

    def saves_last_minute(self) -> int:
        """Return how many saves happened in the last rolling minute."""
        return self._recent(self._saves)

    def _notes_last_minute(self) -> int:
        """Return how many quick notes were written in the last rolling minute."""
        return self._recent(self._notes)

    # ---------------------------------------------------------------------- status
    def status(self) -> dict[str, Any]:
        """Return the bridge state the add-on shows in its popup (metadata only).

        Works while locked (the add-on needs to say *why* it cannot fill); the index numbers are
        withheld in that case, exactly like the rest of the app withholds counts while locked.
        """
        locked = bool(self.session.is_locked)
        data: dict[str, Any] = {
            "enabled": self.enabled(),
            "save_enabled": self.save_enabled(),
            "locked": locked,
            "started": self._started,
            "started_ms": self.started_ms,
            "root": "/" + CREDENTIAL_ROOT,
            "app_version": __version__,
            "reveals_last_minute": self.reveals_last_minute(),
            "reveal_limit": self.reveal_limit,
            "saves_last_minute": self.saves_last_minute(),
            "save_limit": self.save_limit,
        }
        if not locked and self.enabled():
            # Build (when stale) so the popup can show an honest entry count instead of "0"
            # right after the app started. The scan reads metadata only and audits nothing.
            with quiet_scan(self.session):
                data["index"] = self.index.build()
        return data

    # ----------------------------------------------------------------------- match
    def match(self, host: str, *, url: str | None = None, limit: int | None = None) -> dict[str, Any]:
        """Return the credential candidates for one page (metadata only, never a password).

        Raises:
            PermissionDenied: when autofill is switched off.
            VaultLocked: when the vault is locked.
            BadRequest: when no usable host was supplied.
        """
        self._require_usable()
        page = normalize_host(host) or normalize_host(url or "")
        if not page:
            raise BadRequest("missing_host")
        try:
            value = int(limit) if limit is not None else DEFAULT_LIMIT
        except (TypeError, ValueError):
            value = DEFAULT_LIMIT
        value = max(1, min(MAX_LIMIT, value))
        with quiet_scan(self.session):
            self.index.build()
            candidates = self.index.match(page, limit=value)
        return {
            "host": page,
            "url": url or "",
            "count": len(candidates),
            "candidates": candidates,
            "index": self.index.status(),
            "ts": now_ms(),
        }

    # ---------------------------------------------------------------------- reveal
    def reveal(self, path: str, *, host: str | None = None, session_id: str = "") -> dict[str, Any]:
        """Return the fields of one credential entry (the only call that yields a password).

        The entry must live under the credential root and, when ``host`` is supplied (the add-on
        always supplies it), it must actually match that host — so a page can only ever receive
        an entry that belongs to it.

        Raises:
            PermissionDenied: autofill off, path outside the credential root, a host mismatch or
                too many reveals in the last minute.
            VaultLocked: the vault is locked.
            NotFound: no such entry.
        """
        self._require_usable()
        logical = normalize_vault_path(path)
        if not self._in_root(logical):
            raise PermissionDenied(
                "path_outside_credentials",
                details={"path": "/" + logical if logical else path, "root": "/" + CREDENTIAL_ROOT},
            )
        row = self.session.index.require_file(logical)
        if int(row.get("is_dir", 0)):
            raise BadRequest("is_directory", details={"path": "/" + logical})
        self._note_reveal()
        data = self.session.read_file("/" + logical, source=SOURCE_BROWSER, session=session_id)
        parsed = parse_body(
            data.decode("utf-8", errors="replace"),
            fallback_title=logical.rsplit("/", 1)[-1],
            fallback_site=(logical.rsplit("/", 1)[0] if "/" in logical else "").rsplit("/", 1)[-1],
        )
        page = normalize_host(host or "")
        if page:
            score = max((match_score(page, candidate) for candidate in parsed["hosts"]), default=0)
            if not score:
                raise PermissionDenied(
                    "host_mismatch", details={"host": page, "path": "/" + logical}
                )
        return {
            "path": "/" + logical,
            "title": parsed["title"],
            "site": parsed["site"],
            "username": parsed["username"],
            "password": parsed["password"],
            "otp": parsed["otp"],
            "url": parsed["url"],
            "has_password": parsed["has_password"],
            "has_otp": parsed["has_otp"],
            "ts": now_ms(),
        }

    # ------------------------------------------------------------------------ cards
    def cards(self) -> dict[str, Any]:
        """List the card entries that can be filled into a payment page (metadata only).

        The add-on shows ``بانک`` and the last four digits; the number, the CVV2 and the second
        password never leave the vault until the user picks one card (:meth:`reveal_card`).
        """
        self._require_usable()
        with quiet_scan(self.session):
            found = self.index.cards()
        return {
            "count": len(found),
            "cards": found,
            "index": self.index.status(),
            "ts": now_ms(),
        }

    def reveal_card(self, path: str, *, session_id: str = "") -> dict[str, Any]:
        """Return one card's fields — the only call that yields a card number and a CVV2.

        Payment pages live on the gateway's own domain, so there is no host to match against:
        the guarantee here is that only an entry inside the card folder answers, that the call
        is loopback-only (the route enforces it), rate-limited like a reveal and always audited.

        Raises:
            PermissionDenied: autofill off, path outside the card folder, too many reveals.
            VaultLocked: the vault is locked.
            NotFound: no such entry. BadRequest: the entry is not a card.
        """
        self._require_usable()
        logical = normalize_vault_path(path)
        folder = f"{CREDENTIAL_ROOT}/{CARD_CATEGORY}/"
        if not logical.startswith(folder):
            raise PermissionDenied(
                "path_outside_cards",
                details={
                    "path": "/" + logical if logical else path,
                    "root": "/" + folder.rstrip("/"),
                },
            )
        row = self.session.index.require_file(logical)
        if int(row.get("is_dir", 0)):
            raise BadRequest("is_directory", details={"path": "/" + logical})
        self._note_reveal()
        data = self.session.read_file("/" + logical, source=SOURCE_BROWSER, session=session_id)
        parsed = parse_entry(
            data.decode("utf-8", errors="replace"),
            logical=logical,
            fallback_title=logical.rsplit("/", 1)[-1],
            fallback_site=(logical.rsplit("/", 1)[0] if "/" in logical else "").rsplit("/", 1)[-1],
        )
        if not parsed["is_card"]:
            raise BadRequest("not_a_card", details={"path": "/" + logical})
        card = parsed["card"]
        return {
            "path": "/" + logical,
            "title": parsed["title"],
            "bank": card.get("bank", ""),
            "number": card.get("number", ""),
            "expiry": card.get("expiry", ""),
            "cvv2": card.get("cvv2", ""),
            "pin2": card.get("pin2", ""),
            "account": card.get("account", ""),
            "sheba": card.get("sheba", ""),
            "holder": card.get("holder", ""),
            "ts": now_ms(),
        }

    # ----------------------------------------------------------------- save: check
    def save_check(
        self,
        host: str,
        *,
        username: str = "",
        password: str = "",
        url: str = "",
        title: str = "",
    ) -> dict[str, Any]:
        """Answer what saving this credential *would* mean — without writing anything.

        The add-on calls this right after a login looks successful. ``state`` is ``same`` when the
        entry that belongs to this host and user name already holds exactly this password (then
        nothing is written and the user is told so), ``changed`` when that entry holds another
        password, and ``new`` when no entry matches.

        Raises:
            PermissionDenied: the bridge or the saving switch is off, or too many checks a minute.
            VaultLocked: the vault is locked.
            BadRequest: no usable host, or a value too long to store.
        """
        self._require_saving()
        page = normalize_host(host) or normalize_host(url or "")
        if not page:
            raise BadRequest("missing_host")
        self._validate(username=username, password=password, title=title, url=url)
        self._note_check()
        with quiet_scan(self.session):
            entry, state = self._resolve(
                page, username=username, password=password, hint=""
            )
        return self._verdict(page, entry, state, username=username, title=title)

    # ------------------------------------------------------------------- save: write
    def save(
        self,
        host: str,
        *,
        username: str = "",
        password: str = "",
        url: str = "",
        title: str = "",
        path: str = "",
        session_id: str = "",
    ) -> dict[str, Any]:
        """Store one credential the add-on watched the user type.

        The target is chosen here, never by the caller: with ``path`` the entry must still be a
        credential of *this* host, otherwise the entry of this host whose user name matches (a new
        file in the browser category when none does). An update rewrites the ``گذرواژه`` line of
        that one file and nothing else. ``same`` writes nothing at all.

        Raises:
            PermissionDenied: saving is off, the path is outside the credential root or belongs to
                another host, or too many saves in the last minute.
            VaultLocked: the vault is locked.
            BadRequest: no usable host, no password, or a value too long/unsuitable to store.
        """
        self._require_saving()
        page = normalize_host(host) or normalize_host(url or "")
        if not page:
            raise BadRequest("missing_host")
        if not password:
            raise BadRequest("missing_password")
        self._validate(
            username=username, password=password, title=title, url=url, path=path
        )
        hint = normalize_vault_path(path) if path else ""
        if hint and not self._in_root(hint):
            raise PermissionDenied(
                "path_outside_credentials",
                details={"path": path, "root": "/" + CREDENTIAL_ROOT},
            )
        self._note_save()
        with quiet_scan(self.session):
            entry, state = self._resolve(
                page, username=username, password=password, hint=hint
            )
        if entry is not None and state == "same":
            # The vault already holds exactly this password: a save here would be a no-op write,
            # so it is reported as such (the add-on tells the user instead of pretending).
            return self._verdict(page, entry, "same", username=username, title=title)
        if entry is not None:
            body = set_field(self._read_text(entry.path), PASSWORD_LABELS, password)
            if not (entry.username or "").strip() and (username or "").strip():
                # Only an entry that has no user name at all takes the one that was typed: a
                # *different* user name is a different account, which is created next to it.
                body = set_field(body, USERNAME_LABELS, username)
            self.session.write_file(
                entry.path.lstrip("/"), body.encode("utf-8"), source=SOURCE_BROWSER
            )
            with quiet_scan(self.session):
                self.index.build(force=True)
            return self._verdict(page, entry, "updated", username=username, title=title, saved=True)
        logical = self._free_path(page)
        folder = logical.rsplit("/", 1)[0]
        existed = self.session.index.get_file(folder) is not None
        body = render_body(
            title=title or page,
            site=page,
            category=BROWSER_CATEGORY,
            username=username,
            password=password,
            url=url,
        )
        self.session.write_file(
            logical,
            body.encode("utf-8"),
            source=SOURCE_BROWSER,
            sensitivity="secretfile",
        )
        self._annotate(logical, page, folder_is_new=not existed)
        with quiet_scan(self.session):
            self.index.build(force=True)
        return self._verdict(
            page,
            None,
            "created",
            username=username,
            title=title,
            path="/" + logical,
            saved=True,
        )

    # -------------------------------------------------------------------- save: helpers
    def _validate(
        self,
        *,
        username: str = "",
        password: str = "",
        title: str = "",
        url: str = "",
        path: str = "",
    ) -> None:
        """Refuse a value the bridge will not store (too long, or breaking the line format)."""
        for name, value, limit in (
            ("username", username, MAX_USERNAME),
            ("password", password, MAX_PASSWORD),
            ("title", title, MAX_TITLE),
            ("url", url, MAX_URL),
            ("path", path, MAX_PATH),
        ):
            if value is None:
                continue
            if not isinstance(value, str):
                raise BadRequest("invalid_field", details={"field": name})
            if len(value) > limit:
                raise BadRequest("field_too_long", details={"field": name, "limit": limit})
        for name, value in (("username", username), ("password", password), ("title", title)):
            if value and not storable(value):
                # A newline (or another control character) would silently split the label line;
                # storing a *changed* password instead of the real one is worse than refusing.
                raise BadRequest("unstorable_value", details={"field": name})

    def _resolve(
        self, page: str, *, username: str, password: str, hint: str
    ) -> tuple[Any | None, str]:
        """Return ``(entry, state)`` for a credential submitted for ``page``.

        ``hint`` is the entry the add-on believes the user chose (the bar's "update this one");
        it is only honoured when that entry really is a credential of ``page``. Without it, the
        entry whose user name matches is meant — except when the page's entries carry exactly one
        user name-less credential, which is then the obvious target.
        """
        scored: list[tuple[int, Any]] = []
        for entry in self.entries():
            score = max((match_score(page, candidate) for candidate in entry.hosts), default=0)
            if score and entry.has_password:
                scored.append((score, entry))
        scored.sort(key=lambda item: (-item[0], item[1].path))
        entries = [entry for _, entry in scored]
        user = (username or "").strip().casefold()
        chosen = None
        if hint:
            chosen = next((entry for entry in entries if entry.path == "/" + hint), None)
            if chosen is None:
                raise PermissionDenied(
                    "path_not_for_host", details={"path": "/" + hint, "host": page}
                )
        elif user:
            chosen = next(
                (entry for entry in entries if (entry.username or "").strip().casefold() == user),
                None,
            )
        elif len(entries) == 1:
            chosen = entries[0]
        if chosen is None:
            return None, "new"
        state = "same" if self._read_password(chosen.path) == password else "changed"
        return chosen, state

    def _verdict(
        self,
        page: str,
        entry: Any | None,
        state: str,
        *,
        username: str = "",
        title: str = "",
        path: str = "",
        saved: bool = False,
    ) -> dict[str, Any]:
        """Shape the answer both save calls return (never a password, never another entry's)."""
        target = path or (entry.path if entry is not None else "/" + self._free_path(page))
        return {
            "host": page,
            "state": state,
            "saved": bool(saved),
            "path": target,
            "title": entry.title if entry is not None else (title or page),
            "site": entry.site if entry is not None else page,
            "username": entry.username if entry is not None else username,
            "has_otp": bool(entry.has_otp) if entry is not None else False,
            "ts": now_ms(),
        }

    def _free_path(self, page: str) -> str:
        """Return the logical path a *new* entry for ``page`` gets.

        The shape is the browser category's own: ``<دسته>/<سایت>/<سایت>.md``, then
        ``<سایت> (2).md`` and so on — exactly how the entries already in that category are named.
        """
        folder = safe_name(page, fallback="entry")
        stem = safe_name(folder, fallback="entry")
        base = f"{CREDENTIAL_ROOT}/{BROWSER_CATEGORY}/{folder}"
        index = 0
        while index < 200:                    # a page cannot make the vault spin forever
            name = f"{stem}.md" if not index else f"{stem} ({index + 1}).md"
            logical = f"{base}/{name}"
            if self.session.index.get_file(logical) is None:
                return logical
            index += 1
        raise BadRequest("too_many_entries", details={"path": "/" + base})

    def _read_text(self, path: str) -> str:
        """Read one credential body *inside* the vault (never handed back to the caller)."""
        with quiet_scan(self.session):
            data = self.session.read_file(path, source=SOURCE_BROWSER)
        return data.decode("utf-8", errors="replace")

    def _read_password(self, path: str) -> str:
        """Return one entry's stored password — used only for the same/changed verdict."""
        return parse_body(self._read_text(path))["password"]

    def _annotate(self, logical: str, page: str, *, folder_is_new: bool) -> None:
        """Give a new entry (and a folder the vault just created) the convention's one-line note."""
        if folder_is_new:
            folder = logical.rsplit("/", 1)[0]
            self.session.set_folder_note(
                "/" + folder, FOLDER_NOTE.format(host=page), source=SOURCE_BROWSER
            )
        self.session.set_file_note(
            "/" + logical, FILE_NOTE.format(host=page), source=SOURCE_BROWSER
        )

    # --------------------------------------------------------------------- sync
    def sync_history(self, entries: Any) -> dict[str, Any]:
        """Merge a batch of browser-history entries (invalid items are skipped)."""
        self._require_saving()
        if not isinstance(entries, list):
            raise BadRequest("invalid_batch")
        if len(entries) > browser_data.MAX_SYNC_HISTORY_ENTRIES:
            raise BadRequest("sync_too_large")
        self._note(
            self._sync_history,
            self.sync_history_limit,
            "too_many_sync",
            SYNC_HISTORY_RATE.window,
        )
        valid: list[dict[str, Any]] = []
        for item in entries:
            if not isinstance(item, dict):
                continue
            try:
                url = browser_data.normalize_history_url(item.get("url"))
            except VaultError:
                continue
            entry: dict[str, Any] = {
                "url": url,
                "title": browser_data.normalize_history_title(item.get("title")),
            }
            for key in ("visited_at", "visit_count", "updated_at"):
                if key in item:
                    entry[key] = item[key]
            valid.append(entry)
        with quiet_scan(self.session):
            written = int(
                self.session.record_history(valid, source=SOURCE_BROWSER)
            )
        return {"upserted": written, "skipped": len(entries) - written}

    def sync_bookmarks(self, bookmarks: Any, remove: Any) -> dict[str, Any]:
        """Merge Hermes bookmarks/removals; manual vault bookmarks are never touched."""
        self._require_saving()
        if bookmarks is None:
            bookmarks = []
        if remove is None:
            remove = []
        if not isinstance(bookmarks, list) or not isinstance(remove, list):
            raise BadRequest("invalid_batch")
        if (
            len(bookmarks) > browser_data.MAX_SYNC_BOOKMARKS
            or len(remove) > browser_data.MAX_SYNC_REMOVE
        ):
            raise BadRequest("sync_too_large")
        self._note(
            self._sync_bookmarks,
            self.sync_bookmarks_limit,
            "too_many_sync",
            SYNC_BOOKMARKS_RATE.window,
        )
        valid: list[dict[str, Any]] = []
        skipped = 0
        for item in bookmarks:
            if not isinstance(item, dict):
                skipped += 1
                continue
            try:
                url = browser_data.normalize_bookmark_url(item.get("url"))
                title = browser_data.normalize_bookmark_title(item.get("title"))
                category = browser_data.normalize_bookmark_category(
                    item.get("category")
                )
            except VaultError:
                skipped += 1
                continue
            valid.append({"url": url, "title": title, "category": category})
        remove_urls = [
            item.strip()
            for item in remove
            if isinstance(item, str) and item.strip()
        ]
        with quiet_scan(self.session):
            result = self.session.sync_hermes_bookmarks(
                valid, remove_urls, actor=SOURCE_BROWSER
            )
        return {
            "upserted": int(result["upserted"]),
            "removed": int(result["removed"]),
            "skipped": skipped,
        }

    def sync_chats(self, chats: Any) -> dict[str, Any]:
        """Merge up to ``MAX_SYNC_CHATS`` Hermes chats, isolating per-chat errors."""
        self._require_saving()
        if not isinstance(chats, list):
            raise BadRequest("invalid_batch")
        if len(chats) > browser_data.MAX_SYNC_CHATS:
            raise BadRequest("sync_too_large")
        if not chats:
            raise BadRequest("invalid_batch")
        self._note(
            self._sync_chats,
            self.sync_chats_limit,
            "too_many_sync",
            SYNC_CHATS_RATE.window,
        )
        total_chars = 0
        for chat in chats:
            if not isinstance(chat, dict):
                continue
            messages = chat.get("messages")
            if not isinstance(messages, list):
                continue
            for message in messages:
                if isinstance(message, dict) and isinstance(
                    message.get("content"), str
                ):
                    total_chars += len(message["content"])
                    if total_chars > browser_data.MAX_SYNC_CHAT_CHARS:
                        raise BadRequest("sync_too_large")
        saved = 0
        skipped = 0
        failed: list[dict[str, Any]] = []
        with quiet_scan(self.session):
            for chat in chats:
                if not isinstance(chat, dict):
                    skipped += 1
                    continue
                chat_id = chat.get("id")
                try:
                    self.session.save_chat(
                        title=chat.get("title"),
                        messages=chat.get("messages"),
                        chat_time=chat.get("chat_time"),
                        source=chat.get("source"),
                        project=chat.get("project"),
                        model=chat.get("model"),
                        tags=chat.get("tags"),
                        chat_id=chat_id,
                        actor=SOURCE_BROWSER,
                    )
                except VaultError as exc:
                    failed.append({"id": chat_id, "code": exc.code})
                    continue
                saved += 1
        return {"saved": saved, "skipped": skipped, "failed": failed}

    def sync_history_pull(self, limit: Any = 500, offset: Any = 0) -> dict[str, Any]:
        """Return a paginated slice of stored browser history for two-way sync."""
        self._require_usable()
        self._note(
            self._sync_pull,
            self.sync_pull_limit,
            "too_many_sync",
            SYNC_PULL_RATE.window,
        )
        try:
            lim = max(1, min(int(limit), 500))
        except (TypeError, ValueError):
            raise BadRequest("invalid_limit") from None
        try:
            off = max(0, int(offset))
        except (TypeError, ValueError):
            raise BadRequest("invalid_offset") from None
        with quiet_scan(self.session):
            res = self.session.list_history(limit=lim, offset=off)
        return {
            "entries": res["entries"],
            "total": res["total"],
            "limit": lim,
            "offset": off,
        }

    def sync_bookmarks_pull(self, limit: Any = 500, offset: Any = 0) -> dict[str, Any]:
        """Return a paginated slice of bookmarks without descriptions for two-way sync."""
        self._require_usable()
        self._note(
            self._sync_pull,
            self.sync_pull_limit,
            "too_many_sync",
            SYNC_PULL_RATE.window,
        )
        try:
            lim = max(1, min(int(limit), 500))
        except (TypeError, ValueError):
            raise BadRequest("invalid_limit") from None
        try:
            off = max(0, int(offset))
        except (TypeError, ValueError):
            raise BadRequest("invalid_offset") from None
        with quiet_scan(self.session):
            res = self.session.list_bookmarks(limit=lim, offset=off)
        items = [
            {
                "id": row["id"],
                "url": row["url"],
                "title": row["title"],
                "category": row["category"],
                "source": row["source"],
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
            }
            for row in res["bookmarks"]
        ]
        return {
            "bookmarks": items,
            "total": res["total"],
            "limit": lim,
            "offset": off,
        }

    def sync_chats_pull(self, limit: Any = 200, offset: Any = 0) -> dict[str, Any]:
        """Return paginated lightweight summaries of ``source="hermes"`` chats only."""
        self._require_usable()
        self._note(
            self._sync_pull,
            self.sync_pull_limit,
            "too_many_sync",
            SYNC_PULL_RATE.window,
        )
        try:
            lim = max(1, min(int(limit), 200))
        except (TypeError, ValueError):
            raise BadRequest("invalid_limit") from None
        try:
            off = max(0, int(offset))
        except (TypeError, ValueError):
            raise BadRequest("invalid_offset") from None
        with quiet_scan(self.session):
            res = self.session.list_chats(
                limit=lim,
                offset=off,
                source="hermes",
                sort="time_desc",
                actor=SOURCE_BROWSER,
            )
        items = [
            {
                "id": row["id"],
                "title": row["title"],
                "chat_time": row["chat_time"],
                "source": row["source"],
                "project": row["project"],
                "model": row["model"],
                "tags": row["tags"],
                "message_count": row["message_count"],
                "has_thinking": row["has_thinking"],
                "updated_at": row["updated_at"],
            }
            for row in res["chats"]
        ]
        return {
            "chats": items,
            "total": res["total"],
            "limit": lim,
            "offset": off,
        }

    def sync_chats_fetch(
        self, ids: Any, include_thinking: Any = False
    ) -> dict[str, Any]:
        """Fetch full ``source="hermes"`` chats by id (without ``preview``)."""
        self._require_usable()
        if not isinstance(ids, list):
            raise BadRequest("invalid_batch")
        if len(ids) > browser_data.MAX_SYNC_CHATS:
            raise BadRequest("sync_too_large")
        self._note(
            self._sync_pull,
            self.sync_pull_limit,
            "too_many_sync",
            SYNC_PULL_RATE.window,
        )
        if not ids:
            return {"chats": []}
        want_thinking = bool(include_thinking)
        out: list[dict[str, Any]] = []
        with quiet_scan(self.session):
            for cid in ids:
                if not isinstance(cid, str):
                    continue
                clean = cid.strip()
                if not clean:
                    continue
                chat = self.session.store.get_chat(clean)
                if chat is None:
                    continue
                if str(chat.get("source") or "").strip().lower() != "hermes":
                    continue
                pub = self.session._public_chat(chat, include_thinking=want_thinking)
                pub.pop("preview", None)
                out.append(pub)
        return {"chats": out}

    def sync_now(self) -> dict[str, Any]:
        """Start one background journal sync unless one is running or throttled."""
        self._require_usable()
        if self.session.journal_sync_job().status().get("running"):
            return {"started": False, "reason": "running"}
        try:
            self._note(
                self._sync_now,
                self.sync_now_limit,
                "too_many_sync",
                SYNC_NOW_RATE.window,
            )
        except PermissionDenied as exc:
            if getattr(exc, "message", "") == "too_many_sync":
                return {"started": False, "reason": "throttled"}
            raise
        threading.Thread(
            target=self._run_sync_now, name="browser-sync-now", daemon=True
        ).start()
        return {"started": True, "reason": None}

    def _run_sync_now(self) -> None:
        """Worker loop for :meth:`sync_now` (runs outside the dispatch lock)."""
        try:
            while True:
                result = self.session.sync_journal() or {}
                if not result.get("more"):
                    break
            self.session.publish_reader_snapshot()
        except Exception:  # noqa: BLE001 - a background sync must never crash the app
            LOG.exception("browser-triggered sync failed")

    # ------------------------------------------------------------------ quick notes
    def folders(self) -> dict[str, Any]:
        """Return the folders a quick note may be filed into (metadata only).

        The credential tree is left out on purpose: its folders are the password manager's
        private layout, not a place a page's quick-note picker offers. The result carries only
        paths and names — never any file content.

        Raises:
            PermissionDenied: autofill is switched off.
            VaultLocked: the vault is locked.
        """
        self._require_usable()
        folders: list[dict[str, str]] = []
        for row in self.session.index.walk("/"):
            if not int(row.get("is_dir", 0)):
                continue
            logical = str(row.get("logical_path") or "").strip("/")
            if not logical or self._in_credential_tree(logical):
                continue
            path = "/" + logical
            folders.append({"path": path, "name": path.rsplit("/", 1)[-1]})
        folders.sort(key=lambda item: item["path"])
        return {"folders": folders, "root": "/"}

    def note_save(
        self,
        folder: str,
        title: str,
        content: str,
        learning: bool = False,
    ) -> dict[str, Any]:
        """Store one quick note as a fresh ``normal`` file in the folder the user picked.

        The folder must already exist (this call never creates one) and must not be inside the
        credential tree. A mandatory one-line file note is attached and, when asked, the note
        joins the learning cycle. Both annotations are best effort once the file itself is
        written: a rule/permission refusal there is recorded as an event, never by losing the
        note. A real storage error still propagates after being logged.

        Raises:
            PermissionDenied: saving is off, the folder is in the credential tree, or too many
                notes were written in the last minute.
            VaultLocked: the vault is locked.
            BadRequest: the folder is missing/not a directory, the title is unusable, the
                content is empty or too long, or ``learning`` is not a boolean.
        """
        self._require_saving()
        logical_folder = self._note_folder(folder)
        clean_title = self._note_title(title)
        if not isinstance(content, str) or not content:
            raise BadRequest("note_empty")
        if len(content) > NOTE_MAX_CHARS:
            raise BadRequest("note_too_long", details={"limit": NOTE_MAX_CHARS})
        if not isinstance(learning, bool):
            raise BadRequest("invalid_field", details={"field": "learning"})
        default_level = self.session.meta.settings.get("default_sensitivity", "normal")
        if default_level != "normal":
            raise BadRequest(
                "note_requires_normal_default",
                details={"default": default_level},
            )
        self._note_quick()
        logical = normalize_vault_path(
            self._note_free_path(logical_folder, clean_title)
        )
        path = "/" + logical
        learning_state = False
        learning_error: str | None = None
        # The file write, its note and the learning row are internal details of one audited
        # call: keep their paths (which contain the title) out of the activity feed.
        with quiet_scan(self.session):
            self.session.write_file(
                logical,
                content.encode("utf-8"),
                source=SOURCE_BROWSER,
                create_parents=False,
                sensitivity="normal",
            )
            try:
                self.session.set_file_note(
                    path, f"یادداشت سریع — {clean_title}", source=SOURCE_BROWSER
                )
            except VaultError as exc:
                self._note_failure("set_file_note", logical_folder, exc)
            except Exception:
                LOG.exception("quick note: set_file_note failed for %s", logical_folder)
                raise
            if learning:
                try:
                    self.session.learning_start(path, source=SOURCE_BROWSER)
                    learning_state = True
                except VaultError as exc:
                    self._note_failure("learning_start", logical_folder, exc)
                    learning_error = exc.code
                except Exception:
                    LOG.exception(
                        "quick note: learning_start failed for %s", logical_folder
                    )
                    raise
        result: dict[str, Any] = {
            "path": path,
            "created": True,
            "learning": learning_state,
        }
        if learning_error is not None:
            result["learning_error"] = learning_error
        return result

    def _note_folder(self, folder: Any) -> str:
        """Validate the absolute folder path a quick note is filed into (logical form)."""
        if not isinstance(folder, str) or not folder.startswith("/"):
            raise BadRequest("folder_not_found", details={"folder": folder})
        if folder != "/":
            parts = folder[1:].split("/")
            if any(part in ("", ".", "..") for part in parts):
                raise BadRequest("folder_not_found", details={"folder": folder})
            if any(ord(ch) < 32 or ch == "\\" for ch in folder):
                raise BadRequest("folder_not_found", details={"folder": folder})
        try:
            logical = normalize_vault_path(folder)
        except VaultError:
            raise BadRequest("folder_not_found", details={"folder": folder}) from None
        if self._in_credential_tree(logical):
            raise PermissionDenied(
                "note_in_credential_tree", details={"folder": folder}
            )
        if logical != "/":
            row = self.session.index.get_file(logical)
            if row is None or not int(row.get("is_dir", 0)):
                raise BadRequest("folder_not_found", details={"folder": folder})
        return logical

    @staticmethod
    def _note_title(title: Any) -> str:
        """Return the title as a safe file stem, or refuse a blank/unusable one."""
        if not isinstance(title, str):
            raise BadRequest("note_title_invalid")
        text = unicodedata.normalize("NFC", title).strip()
        if not text:
            raise BadRequest("note_title_invalid")
        # A title becomes a file name: drop path separators and control characters rather than
        # letting them build a path (and a title of only separators is not a title at all).
        text = "".join(
            ch for ch in text if ch not in "/\\" and ord(ch) >= 32
        ).strip()
        if not text or len(text) > _NOTE_TITLE_MAX:
            raise BadRequest("note_title_invalid", details={"limit": _NOTE_TITLE_MAX})
        return text

    def _note_free_path(self, folder: str, title: str) -> str:
        """Return the logical path a new quick note gets inside ``folder``."""
        base = "" if folder == "/" else folder
        index = 0
        while index < 200:                    # a title cannot make the vault spin forever
            name = f"{title}.md" if not index else f"{title} ({index + 1}).md"
            logical = f"{base}/{name}" if base else name
            if self.session.index.get_file(logical) is None:
                return logical
            index += 1
        raise BadRequest("too_many_entries", details={"path": "/" + base})

    def _note_failure(self, tool: str, folder: str, exc: VaultError) -> None:
        """Record a refused optional note annotation without losing the saved note."""
        LOG.warning("quick note: %s refused for %s: %s", tool, folder, exc.code)
        try:
            self.session._emit_activity(
                kind="write",
                tool=tool,
                path=folder,
                sensitivity=None,
                outcome="error",
            )
        except Exception:  # noqa: BLE001 - an event must never undo a saved note
            pass

    # ---------------------------------------------------------------------- helper
    @staticmethod
    def _in_root(logical: str) -> bool:
        """Return True when ``logical`` is the credential root or a descendant of it."""
        if logical == CREDENTIAL_ROOT:
            return False                      # the root itself is a folder, never an entry
        return logical.startswith(CREDENTIAL_ROOT + "/")

    @staticmethod
    def _in_credential_tree(logical: str) -> bool:
        """Return True for the credential root itself and any folder beneath it."""
        path = logical.strip("/")
        if not path:
            return False
        return path == CREDENTIAL_ROOT or path.startswith(CREDENTIAL_ROOT + "/")

    def entries(self, *, force: bool = False) -> list[Any]:
        """Return the credential index entries, rebuilding it when stale (internal/testing)."""
        with quiet_scan(self.session):
            return self.index.entries(force=force)


__all__ = [
    "BrowserBridge",
    "CHECKS_PER_MINUTE",
    "NOTE_MAX_CHARS",
    "NOTE_RATE",
    "REVEALS_PER_MINUTE",
    "SAVES_PER_MINUTE",
    "SYNC_BOOKMARKS_RATE",
    "SYNC_CHATS_RATE",
    "SYNC_HISTORY_RATE",
    "SYNC_NOW_RATE",
    "TOKEN_FILENAME",
    "quiet_scan",
]
