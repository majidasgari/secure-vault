"""The encrypted content store ``secure.store`` (SPEC/01 §8).

The store is a single encrypted blob whose plaintext is a small SQLite database holding
the FTS5 content index, folder notes and embedding vectors. At unlock it is decrypted to
``<runtime_dir>/store.dec`` (mode 0600); every mutation calls :meth:`flush`, which
re-encrypts the database back into ``secure.store``; on close the decrypted file is removed.
"""

from __future__ import annotations

import atexit
import json
import os
import re
import sqlite3
import uuid
from pathlib import Path
from typing import Any, Iterable

from ..config import runtime_dir as default_runtime_dir
from ..errors import NotFound
from ..util import atomic_write_bytes, normalize_fa, now_ms, process_alive, sha256_hex
from . import chats as chats_mod
from .crypto import decrypt_blob, encrypt_blob

STORE_FILENAME = "secure.store"
STORE_BLOB_ID = "secure.store"

#: ``data:`` URIs (inline images) are gigabytes of base64 that no search should ever index.
#: Measured on a real vault: 31 MB of base64 produced a 253 MB store (136 MB of content +
#: 117 MB of index structures) because every base64 "word" became a unique token.
_DATA_URI_RE = re.compile(r"data:[a-zA-Z0-9.+/-]+;base64,[A-Za-z0-9+/=\s]{64,}")
#: Hard cap on how much of one file goes into the FTS index (characters).
MAX_INDEX_CHARS = 200_000


def indexable_text(text: str) -> str:
    """Return the searchable part of ``text``: no inline base64, no unbounded blobs."""
    cleaned = _DATA_URI_RE.sub(" ", text)
    if len(cleaned) > MAX_INDEX_CHARS:
        cleaned = cleaned[:MAX_INDEX_CHARS]
    return cleaned


def _dec_path(runtime: Path) -> Path:
    """Return a per-store-instance path for the decrypted store inside ``runtime``.

    The name is process- and instance-unique on purpose: two vault sessions in one process
    (a test, a second tool) or two processes must never share one decrypted database file —
    doing so lets one of them unlink the file the other still has open.
    """
    return Path(runtime) / f"store.{os.getpid()}.{uuid.uuid4().hex[:8]}.dec"


def cleanup_stale(runtime: Path, *, keep: Path | None = None) -> list[Path]:
    """Delete decrypted store files left behind by processes that are no longer alive.

    A killed process (SIGKILL, a crash, a ``timeout``) never reaches :meth:`SecureStore.close`,
    so its plaintext store would otherwise sit on the runtime tmpfs — and, after a big import,
    that can be hundreds of megabytes of readable notes. Files owned by a live process are
    kept (a second vault process is legitimate); ``keep`` is never touched.

    Returns the list of removed paths.
    """
    runtime = Path(runtime)
    removed: list[Path] = []
    if not runtime.is_dir():
        return removed
    for candidate in runtime.glob("store.*.dec"):
        if keep is not None and candidate == keep:
            continue
        parts = candidate.name.split(".")
        try:
            pid = int(parts[1]) if len(parts) > 2 else -1
        except (IndexError, ValueError):
            pid = -1
        if pid == os.getpid():
            continue  # a live store of ours (another instance in this process)
        if pid > 0 and process_alive(pid):
            continue  # the owning process is alive — leave it alone
        try:
            candidate.unlink()
            removed.append(candidate)
        except FileNotFoundError:
            pass
    return removed

_SCHEMA = """
CREATE VIRTUAL TABLE IF NOT EXISTS fts_content USING fts5(
  body, file_id UNINDEXED, tokenize="unicode61 remove_diacritics 2");
CREATE TABLE IF NOT EXISTS content_meta(
  file_id INTEGER PRIMARY KEY, sha256 TEXT, indexed_at INTEGER);
CREATE TABLE IF NOT EXISTS folder_notes(
  folder_path TEXT PRIMARY KEY, note_text TEXT NOT NULL, updated_at INTEGER);
CREATE TABLE IF NOT EXISTS file_notes(
  file_id INTEGER PRIMARY KEY, note_text TEXT NOT NULL, updated_at INTEGER);
CREATE TABLE IF NOT EXISTS vectors(
  file_id INTEGER PRIMARY KEY, model TEXT NOT NULL, dim INTEGER NOT NULL, vec BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS chats(
  chat_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  chat_time INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  project TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  messages_json TEXT NOT NULL,
  message_count INTEGER NOT NULL DEFAULT 0,
  has_thinking INTEGER NOT NULL DEFAULT 0,
  preview TEXT NOT NULL DEFAULT '',
  blob_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chats_time ON chats(chat_time DESC);
CREATE INDEX IF NOT EXISTS idx_chats_source ON chats(source);
CREATE VIRTUAL TABLE IF NOT EXISTS fts_chats USING fts5(
  title, body, thinking, source, project, tags, chat_id UNINDEXED,
  tokenize="unicode61 remove_diacritics 2"
);
CREATE TABLE IF NOT EXISTS bookmarks(
  bookmark_id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bookmarks_updated ON bookmarks(updated_at DESC);
CREATE TABLE IF NOT EXISTS browser_history(
  url TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  visited_at INTEGER NOT NULL,
  visit_count INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_browser_history_visited ON browser_history(visited_at DESC);
"""


class SecureStore:
    """Encrypted-at-rest SQLite store for searchable content, notes and vectors."""

    def __init__(
        self,
        home: Path,
        master_key: bytes,
        runtime: Path,
        dec_path: Path,
        conn: sqlite3.Connection,
    ) -> None:
        """Wrap an open decrypted database; use :meth:`create_new`/:meth:`open` instead."""
        self.home = Path(home)
        self.master_key = master_key
        self.runtime_dir = Path(runtime)
        self._dec_path = Path(dec_path)
        self._store_path = self.home / STORE_FILENAME
        self._conn: sqlite3.Connection | None = conn
        self._dirty = False
        atexit.register(self._remove_dec_on_exit)

    def _remove_dec_on_exit(self) -> None:
        """Best-effort removal of the decrypted store when the interpreter exits."""
        for suffix in ("", "-journal", "-wal", "-shm"):
            try:
                Path(str(self._dec_path) + suffix).unlink()
            except OSError:
                pass

    def mark_dirty(self) -> None:
        """Flag the store as mutated so the next :meth:`flush` rewrites the blob."""
        self._dirty = True

    # ------------------------------------------------------------------ lifecycle
    @classmethod
    def _connect(cls, dec_path: Path) -> sqlite3.Connection:
        """Open the decrypted SQLite database with plain (non-WAL) journaling."""
        # ``check_same_thread=False``: the socket API dispatches on handler threads; SQLite
        # is serialized in this environment and access is serialised by ``Service``.
        conn = sqlite3.connect(str(dec_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=DELETE")
        conn.execute("PRAGMA foreign_keys=ON")
        conn.executescript(_SCHEMA)
        cls._migrate_chats(conn)
        conn.commit()
        return conn

    @staticmethod
    def _migrate_chats(conn: sqlite3.Connection) -> None:
        """Upgrade pre-project ``chats`` and ``fts_chats`` tables in place (idempotent)."""
        cols = {str(r["name"]) for r in conn.execute("PRAGMA table_info(chats)").fetchall()}
        if cols and "project" not in cols:
            conn.execute("ALTER TABLE chats ADD COLUMN project TEXT NOT NULL DEFAULT ''")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_chats_project ON chats(project)")
        fts_cols = {
            str(r["name"]) for r in conn.execute("PRAGMA table_info(fts_chats)").fetchall()
        }
        if fts_cols and "project" not in fts_cols:
            conn.execute("DROP TABLE fts_chats")
            conn.execute(
                "CREATE VIRTUAL TABLE fts_chats USING fts5("
                "title, body, thinking, source, project, tags, chat_id UNINDEXED, "
                'tokenize="unicode61 remove_diacritics 2")'
            )
            rows = conn.execute("SELECT * FROM chats").fetchall()
            for row in rows:
                cid = str(row["chat_id"])
                try:
                    msgs = json.loads(str(row["messages_json"] or "[]"))
                    if not isinstance(msgs, list):
                        msgs = []
                except ValueError:
                    msgs = []
                try:
                    tags = json.loads(str(row["tags_json"] or "[]"))
                    if not isinstance(tags, list):
                        tags = []
                except ValueError:
                    tags = []
                fields = chats_mod.chat_search_fields(
                    str(row["title"]),
                    msgs,
                    str(row["source"] or ""),
                    [str(t) for t in tags],
                    str(row["project"] or ""),
                )
                conn.execute(
                    "INSERT INTO fts_chats(title, body, thinking, source, project, tags, chat_id) "
                    "VALUES(?,?,?,?,?,?,?)",
                    (
                        fields["title"],
                        fields["body"],
                        fields["thinking"],
                        fields["source"],
                        fields["project"],
                        fields["tags"],
                        cid,
                    ),
                )

    @classmethod
    def create_new(
        cls, home: Path, master_key: bytes, *, sensitivity: str = "normal"
    ) -> "SecureStore":
        """Create a brand new (empty) store, write ``secure.store`` and return it open."""
        home = Path(home)
        home.mkdir(parents=True, exist_ok=True)
        runtime = default_runtime_dir()
        runtime.mkdir(parents=True, exist_ok=True)
        dec_path = _dec_path(runtime)
        cleanup_stale(runtime, keep=dec_path)
        conn = cls._connect(dec_path)
        try:
            os.chmod(dec_path, 0o600)
        except OSError:  # pragma: no cover - best effort
            pass
        store = cls(home, master_key, runtime, dec_path, conn)
        store.mark_dirty()
        store.flush()
        return store

    @classmethod
    def open(cls, home: Path, master_key: bytes, runtime_dir: Path) -> "SecureStore":
        """Decrypt ``secure.store`` into ``runtime_dir/store.dec`` and open it.

        Raises:
            NotFound: when ``secure.store`` does not exist.
            TamperDetected: when the store blob fails authentication.
        """
        home = Path(home)
        runtime = Path(runtime_dir)
        runtime.mkdir(parents=True, exist_ok=True)
        try:
            os.chmod(runtime, 0o700)
        except OSError:  # pragma: no cover
            pass
        store_path = home / STORE_FILENAME
        if not store_path.exists():
            raise NotFound("store_missing", details={"path": str(store_path)})
        blob = store_path.read_bytes()
        plaintext = decrypt_blob(master_key, STORE_BLOB_ID, blob, sensitivity="normal")
        dec_path = _dec_path(runtime)
        cleanup_stale(runtime, keep=dec_path)
        atomic_write_bytes(dec_path, plaintext)
        try:
            os.chmod(dec_path, 0o600)
        except OSError:  # pragma: no cover
            pass
        conn = cls._connect(dec_path)
        return cls(home, master_key, runtime, dec_path, conn)

    def flush(self) -> None:
        """Commit and re-encrypt the decrypted database back into ``secure.store``.

        Nothing is written when the store has not been mutated since the last flush: an
        unlock/lock cycle with no edits must not rewrite the blob, otherwise every open
        would push a fresh copy of it to the user's cloud folder.
        """
        if self._conn is None:
            return
        self._conn.commit()
        if not self._dirty:
            return
        plaintext = self._materialize_dec().read_bytes()
        blob = encrypt_blob(
            self.master_key, STORE_BLOB_ID, plaintext, sensitivity="normal"
        )
        atomic_write_bytes(self._store_path, blob)
        self._dirty = False

    def _materialize_dec(self) -> Path:
        """Return the decrypted DB path, rebuilding the file when it vanished.

        The decrypted file can disappear under us (a crashed peer, an aggressive cleaner).
        Recovering with ``VACUUM INTO`` keeps the live connection's data, so a flush never
        loses the user's notes just because a file was unlinked.
        """
        if self._dec_path.exists():
            return self._dec_path
        assert self._conn is not None
        rescue = self._dec_path.with_name(self._dec_path.name + ".rescue")
        if rescue.exists():
            rescue.unlink()
        self._conn.commit()
        self._conn.execute("VACUUM INTO ?", (str(rescue),))
        os.replace(rescue, self._dec_path)
        try:
            os.chmod(self._dec_path, 0o600)
        except OSError:  # pragma: no cover - best effort
            pass
        return self._dec_path

    def close(self) -> None:
        """Flush, close the connection and remove the decrypted file and its journals."""
        if self._conn is None:
            return
        try:
            self.flush()
        finally:
            self._conn.close()
            self._conn = None
            for suffix in ("", "-wal", "-shm", "-journal"):
                try:
                    Path(str(self._dec_path) + suffix).unlink()
                except FileNotFoundError:
                    pass

    @property
    def is_open(self) -> bool:
        """Whether the decrypted database is currently open."""
        return self._conn is not None

    # --------------------------------------------------------------- content index
    def index_text(self, file_id: int, text: str, note: str = "") -> None:
        """Replace the FTS row for ``file_id`` with the normalized form of ``text``.

        Only the searchable part is stored (see :func:`indexable_text`); the digest is taken over
        the *whole* text so a change is still detected. ``note`` (the user's short file note) is
        indexed alongside the body so a note is discoverable from literal search.
        """
        if self._conn is None:
            raise NotFound("store_closed")
        searchable = indexable_text(text)
        if note:
            searchable = f"{searchable}\n{indexable_text(note)}"
        normalized = normalize_fa(searchable)
        self._conn.execute("DELETE FROM fts_content WHERE rowid=?", (int(file_id),))
        self._conn.execute(
            "INSERT INTO fts_content(rowid, body, file_id) VALUES(?,?,?)",
            (int(file_id), normalized, int(file_id)),
        )
        digest = sha256_hex(text.encode("utf-8"))
        self._conn.execute(
            "INSERT INTO content_meta(file_id, sha256, indexed_at) VALUES(?,?,?) "
            "ON CONFLICT(file_id) DO UPDATE SET sha256=excluded.sha256, "
            "indexed_at=excluded.indexed_at",
            (int(file_id), digest, now_ms()),
        )
        self._dirty = True
        self._conn.commit()

    def remove_file(self, file_id: int) -> None:
        """Remove the FTS row, content metadata and vectors for ``file_id``."""
        if self._conn is None:
            return
        fid = int(file_id)
        self._conn.execute("DELETE FROM fts_content WHERE rowid=?", (fid,))
        self._conn.execute("DELETE FROM content_meta WHERE file_id=?", (fid,))
        self._conn.execute("DELETE FROM file_notes WHERE file_id=?", (fid,))
        self._conn.execute("DELETE FROM vectors WHERE file_id=?", (fid,))
        self._dirty = True
        self._conn.commit()

    def search_text(self, query: str, *, limit: int = 50) -> list[tuple[int, float]]:
        """Return ``(file_id, bm25_score)`` hits ordered by relevance (best first)."""
        if self._conn is None:
            return []
        normalized = normalize_fa(query)
        tokens = [tok for tok in normalized.split(" ") if tok]
        if not tokens:
            return []
        match = " ".join('"' + tok.replace('"', '""') + '"' for tok in tokens)
        rows = self._conn.execute(
            "SELECT rowid AS file_id, bm25(fts_content) AS score FROM fts_content "
            "WHERE fts_content MATCH ? ORDER BY score LIMIT ?",
            (match, int(limit)),
        ).fetchall()
        return [(int(r["file_id"]), float(r["score"])) for r in rows]

    def content_meta(self, file_id: int) -> dict[str, Any] | None:
        """Return the content metadata row for ``file_id`` or None."""
        if self._conn is None:
            return None
        row = self._conn.execute(
            "SELECT * FROM content_meta WHERE file_id=?", (int(file_id),)
        ).fetchone()
        return dict(row) if row is not None else None

    # ---------------------------------------------------------------- folder notes
    def set_folder_note(self, folder_path: str, text: str) -> None:
        """Insert or replace the note attached to a folder."""
        if self._conn is None:
            raise NotFound("store_closed")
        self._conn.execute(
            "INSERT INTO folder_notes(folder_path, note_text, updated_at) VALUES(?,?,?) "
            "ON CONFLICT(folder_path) DO UPDATE SET note_text=excluded.note_text, "
            "updated_at=excluded.updated_at",
            (folder_path, text, now_ms()),
        )
        self._dirty = True
        self._conn.commit()

    def get_folder_note(self, folder_path: str) -> str | None:
        """Return the note attached to ``folder_path`` or None."""
        if self._conn is None:
            return None
        row = self._conn.execute(
            "SELECT note_text FROM folder_notes WHERE folder_path=?", (folder_path,)
        ).fetchone()
        return str(row["note_text"]) if row is not None else None

    def all_folder_notes(self) -> list[dict[str, Any]]:
        """Return every folder note as a dict."""
        if self._conn is None:
            return []
        rows = self._conn.execute(
            "SELECT * FROM folder_notes ORDER BY folder_path"
        ).fetchall()
        return [dict(r) for r in rows]

    # ------------------------------------------------------------------- file notes
    def set_file_note(self, file_id: int, text: str) -> None:
        """Insert or replace the short note attached to a file."""
        if self._conn is None:
            raise NotFound("store_closed")
        conn = self._conn
        conn.execute(
            "INSERT INTO file_notes(file_id, note_text, updated_at) VALUES(?,?,?) "
            "ON CONFLICT(file_id) DO UPDATE SET note_text=excluded.note_text, "
            "updated_at=excluded.updated_at",
            (int(file_id), text, now_ms()),
        )
        self._dirty = True
        conn.commit()

    def clear_file_note(self, file_id: int) -> None:
        """Remove the note attached to a file, if any."""
        if self._conn is None:
            return
        conn = self._conn
        conn.execute("DELETE FROM file_notes WHERE file_id=?", (int(file_id),))
        self._dirty = True
        conn.commit()

    def get_file_note(self, file_id: int) -> str | None:
        """Return the note attached to ``file_id`` or None."""
        if self._conn is None:
            return None
        row = self._conn.execute(
            "SELECT note_text FROM file_notes WHERE file_id=?", (int(file_id),)
        ).fetchone()
        return str(row["note_text"]) if row is not None else None

    def get_file_notes(self, file_ids: Iterable[int]) -> dict[int, str]:
        """Return ``{file_id: note}`` for the ids that have a note."""
        if self._conn is None:
            return {}
        ids = [int(value) for value in file_ids]
        if not ids:
            return {}
        marks = ",".join("?" * len(ids))
        rows = self._conn.execute(
            f"SELECT file_id, note_text FROM file_notes WHERE file_id IN ({marks})", ids
        ).fetchall()
        return {int(r["file_id"]): str(r["note_text"]) for r in rows}

    # --------------------------------------------------------------------- vectors
    def set_vector(self, file_id: int, model: str, vec: bytes) -> None:
        """Store a float32 embedding for ``file_id`` under ``model``."""
        if self._conn is None:
            raise NotFound("store_closed")
        self._conn.execute(
            "INSERT OR REPLACE INTO vectors(file_id, model, dim, vec) VALUES(?,?,?,?)",
            (int(file_id), model, len(vec) // 4, bytes(vec)),
        )
        self._dirty = True
        self._conn.commit()

    def get_vectors(self, model: str) -> list[tuple[int, bytes]]:
        """Return ``(file_id, vec)`` pairs stored for ``model``."""
        if self._conn is None:
            return []
        rows = self._conn.execute(
            "SELECT file_id, vec FROM vectors WHERE model=? ORDER BY file_id", (model,)
        ).fetchall()
        return [(int(r["file_id"]), bytes(r["vec"])) for r in rows]

    def clear_vectors(self) -> int:
        """Delete all vectors and return the number removed."""
        if self._conn is None:
            return 0
        cur = self._conn.execute("DELETE FROM vectors")
        self._dirty = True
        self._conn.commit()
        return int(cur.rowcount if cur.rowcount is not None else 0)

    def reset_index(self) -> int:
        """Drop every FTS row and content digest so the index can be rebuilt from scratch.

        Used by the "rebuild search index" action: a store written before data URIs were
        filtered still carries megabytes of base64 tokens that only a rebuild can reclaim.
        """
        if self._conn is None:
            return 0
        rows = int(self._conn.execute("SELECT COUNT(*) FROM fts_content").fetchone()[0])
        self._conn.execute("DELETE FROM fts_content")
        self._conn.execute("DELETE FROM content_meta")
        self._dirty = True
        self._conn.commit()
        return rows

    # ---------------------------------------------------------------------- chats
    @staticmethod
    def _chat_summary(row: sqlite3.Row) -> dict[str, Any]:
        tags_raw = str(row["tags_json"] or "[]")
        try:
            tags = json.loads(tags_raw)
            if not isinstance(tags, list):
                tags = []
        except ValueError:
            tags = []
        return {
            "id": str(row["chat_id"]),
            "title": str(row["title"]),
            "chat_time": int(row["chat_time"]),
            "source": str(row["source"] or ""),
            "project": str(row["project"] or "") if "project" in row.keys() else "",
            "model": str(row["model"] or ""),
            "tags": [str(t) for t in tags],
            "message_count": int(row["message_count"] or 0),
            "has_thinking": bool(row["has_thinking"]),
            "preview": str(row["preview"] or ""),
            "blob_id": str(row["blob_id"]) if row["blob_id"] else None,
            "created_at": int(row["created_at"]),
            "updated_at": int(row["updated_at"]),
        }

    @classmethod
    def _chat_full(cls, row: sqlite3.Row) -> dict[str, Any]:
        out = cls._chat_summary(row)
        raw_msgs = str(row["messages_json"] or "[]")
        try:
            messages = json.loads(raw_msgs)
            if not isinstance(messages, list):
                messages = []
        except ValueError:
            messages = []
        out["messages"] = messages
        return out

    def _index_chat_row(
        self,
        chat_id: str,
        title: str,
        messages: list[dict[str, Any]],
        source: str,
        tags: list[str],
        project: str = "",
    ) -> None:
        assert self._conn is not None
        fields = chats_mod.chat_search_fields(title, messages, source, tags, project)
        self._conn.execute("DELETE FROM fts_chats WHERE chat_id=?", (chat_id,))
        self._conn.execute(
            "INSERT INTO fts_chats(title, body, thinking, source, project, tags, chat_id) "
            "VALUES(?,?,?,?,?,?,?)",
            (
                fields["title"],
                fields["body"],
                fields["thinking"],
                fields["source"],
                fields["project"],
                fields["tags"],
                chat_id,
            ),
        )

    def upsert_chat(self, record: dict[str, Any]) -> dict[str, Any]:
        """Insert or update a chat log row and refresh its FTS5 entry."""
        if self._conn is None:
            raise NotFound("store_closed")
        cid = str(record["id"])
        title = str(record["title"])
        chat_time = int(record["chat_time"])
        source = str(record.get("source") or "")
        project = str(record.get("project") or "")
        model = str(record.get("model") or "")
        tags = [str(t) for t in (record.get("tags") or [])]
        messages = list(record.get("messages") or [])
        message_count = len(messages)
        has_thinking = 1 if any(bool(m.get("thinking")) for m in messages) else 0
        preview = chats_mod.build_preview(messages)
        blob_id = str(record["blob_id"]) if record.get("blob_id") else None
        created_at = int(record.get("created_at") or now_ms())
        updated_at = int(record.get("updated_at") or created_at)
        tags_json = json.dumps(tags, ensure_ascii=False)
        messages_json = json.dumps(messages, ensure_ascii=False)

        self._conn.execute(
            "INSERT INTO chats("
            "  chat_id, title, chat_time, source, project, model, tags_json, messages_json, "
            "  message_count, has_thinking, preview, blob_id, created_at, updated_at"
            ") VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) "
            "ON CONFLICT(chat_id) DO UPDATE SET "
            "  title=excluded.title, chat_time=excluded.chat_time, "
            "  source=excluded.source, project=excluded.project, model=excluded.model, "
            "  tags_json=excluded.tags_json, messages_json=excluded.messages_json, "
            "  message_count=excluded.message_count, has_thinking=excluded.has_thinking, "
            "  preview=excluded.preview, blob_id=excluded.blob_id, "
            "  updated_at=excluded.updated_at",
            (
                cid,
                title,
                chat_time,
                source,
                project,
                model,
                tags_json,
                messages_json,
                message_count,
                has_thinking,
                preview,
                blob_id,
                created_at,
                updated_at,
            ),
        )
        self._index_chat_row(cid, title, messages, source, tags, project)
        self._dirty = True
        self._conn.commit()
        row = self._conn.execute("SELECT * FROM chats WHERE chat_id=?", (cid,)).fetchone()
        assert row is not None
        return self._chat_full(row)

    def get_chat(self, chat_id: str) -> dict[str, Any] | None:
        """Return a single full chat dict (including messages) or None."""
        if self._conn is None:
            return None
        row = self._conn.execute(
            "SELECT * FROM chats WHERE chat_id=?", (str(chat_id),)
        ).fetchone()
        return self._chat_full(row) if row is not None else None

    @staticmethod
    def _chat_matches_filters(
        summary: dict[str, Any],
        *,
        source: str | None = None,
        project: str | None = None,
        model: str | None = None,
        tag: str | None = None,
        has_thinking: bool | None = None,
        from_time: int | None = None,
        to_time: int | None = None,
    ) -> bool:
        if source:
            want_src = normalize_fa(source).casefold()
            if normalize_fa(summary["source"]).casefold() != want_src:
                return False
        if project:
            if project == "__none__":
                if str(summary.get("project") or "").strip():
                    return False
            else:
                want_proj = normalize_fa(project).casefold()
                if normalize_fa(str(summary.get("project") or "")).casefold() != want_proj:
                    return False
        if model:
            want_mod = normalize_fa(model).casefold()
            if normalize_fa(str(summary.get("model") or "")).casefold() != want_mod:
                return False
        if tag:
            want_tag = normalize_fa(tag).casefold()
            have_tags = {normalize_fa(t).casefold() for t in summary["tags"]}
            if want_tag not in have_tags:
                return False
        if has_thinking is not None:
            if bool(summary.get("has_thinking")) != bool(has_thinking):
                return False
        if from_time is not None and int(summary["chat_time"]) < int(from_time):
            return False
        if to_time is not None and int(summary["chat_time"]) > int(to_time):
            return False
        return True

    @staticmethod
    def _sort_chats(items: list[dict[str, Any]], sort: str) -> list[dict[str, Any]]:
        mode = str(sort or "time_desc").strip().lower()
        if mode == "time_asc":
            return sorted(items, key=lambda c: (int(c["chat_time"]), int(c.get("updated_at") or 0)))
        if mode == "messages_desc":
            return sorted(items, key=lambda c: (-int(c.get("message_count") or 0), -int(c["chat_time"])))
        if mode == "title_asc":
            return sorted(items, key=lambda c: (normalize_fa(str(c.get("title") or "")).casefold(), -int(c["chat_time"])))
        if mode == "relevance":
            return items
        # default: time_desc
        return sorted(items, key=lambda c: (-int(c["chat_time"]), -int(c.get("updated_at") or 0)))

    def list_chats(
        self,
        *,
        limit: int = 50,
        offset: int = 0,
        source: str | None = None,
        project: str | None = None,
        model: str | None = None,
        tag: str | None = None,
        has_thinking: bool | None = None,
        from_time: int | None = None,
        to_time: int | None = None,
        sort: str = "time_desc",
    ) -> tuple[list[dict[str, Any]], int]:
        """Return lightweight chat summaries sorted & filtered, plus total count."""
        if self._conn is None:
            return [], 0
        rows = self._conn.execute(
            "SELECT chat_id, title, chat_time, source, project, model, tags_json, "
            "message_count, has_thinking, preview, blob_id, created_at, updated_at "
            "FROM chats ORDER BY chat_time DESC, updated_at DESC"
        ).fetchall()
        matched: list[dict[str, Any]] = []
        for row in rows:
            summary = self._chat_summary(row)
            if self._chat_matches_filters(
                summary,
                source=source,
                project=project,
                model=model,
                tag=tag,
                has_thinking=has_thinking,
                from_time=from_time,
                to_time=to_time,
            ):
                matched.append(summary)
        matched = self._sort_chats(matched, sort if sort != "relevance" else "time_desc")
        total = len(matched)
        start = max(0, int(offset))
        end = start + max(1, int(limit))
        return matched[start:end], total

    def chat_sources(self) -> list[dict[str, Any]]:
        """Return distinct non-empty chat sources with counts."""
        if self._conn is None:
            return []
        rows = self._conn.execute(
            "SELECT source, COUNT(*) AS n FROM chats "
            "WHERE source != '' GROUP BY source ORDER BY n DESC, source ASC"
        ).fetchall()
        return [{"source": str(r["source"]), "count": int(r["n"])} for r in rows]

    def chat_facets(self) -> dict[str, list[dict[str, Any]]]:
        """Return facet counts for sources, projects, models, and tags."""
        if self._conn is None:
            return {"sources": [], "projects": [], "models": [], "tags": []}
        rows = self._conn.execute(
            "SELECT source, project, model, tags_json FROM chats"
        ).fetchall()
        sources: dict[str, int] = {}
        projects: dict[str, int] = {}
        models: dict[str, int] = {}
        tags: dict[str, int] = {}
        for r in rows:
            src = str(r["source"] or "").strip()
            if src:
                sources[src] = sources.get(src, 0) + 1
            proj = str(r["project"] or "").strip() if "project" in r.keys() else ""
            if proj:
                projects[proj] = projects.get(proj, 0) + 1
            mod = str(r["model"] or "").strip()
            if mod:
                models[mod] = models.get(mod, 0) + 1
            try:
                t_list = json.loads(str(r["tags_json"] or "[]"))
                if isinstance(t_list, list):
                    for tg in t_list:
                        t_clean = str(tg or "").strip()
                        if t_clean:
                            tags[t_clean] = tags.get(t_clean, 0) + 1
            except ValueError:
                pass

        def _fmt(bucket: dict[str, int]) -> list[dict[str, Any]]:
            return [
                {"name": name, "count": count}
                for name, count in sorted(bucket.items(), key=lambda kv: (-kv[1], kv[0].casefold()))
            ]

        return {
            "sources": _fmt(sources),
            "projects": _fmt(projects),
            "models": _fmt(models),
            "tags": _fmt(tags),
        }

    def delete_chat(self, chat_id: str) -> bool:
        """Delete a chat and its FTS5 index row; returns True when removed."""
        if self._conn is None:
            return False
        cid = str(chat_id)
        cur = self._conn.execute("DELETE FROM chats WHERE chat_id=?", (cid,))
        self._conn.execute("DELETE FROM fts_chats WHERE chat_id=?", (cid,))
        removed = int(cur.rowcount or 0) > 0
        if removed:
            self._dirty = True
        self._conn.commit()
        return removed

    def delete_chats(self, chat_ids: list[str]) -> list[str]:
        """Delete multiple chats in one transaction; return the IDs actually removed."""
        if self._conn is None or not chat_ids:
            return []
        unique = list(dict.fromkeys(str(cid) for cid in chat_ids if str(cid)))
        if not unique:
            return []
        marks = ",".join("?" for _ in unique)
        existing = [
            str(r["chat_id"])
            for r in self._conn.execute(
                f"SELECT chat_id FROM chats WHERE chat_id IN ({marks})", unique
            ).fetchall()
        ]
        if not existing:
            return []
        ex_marks = ",".join("?" for _ in existing)
        self._conn.execute(f"DELETE FROM chats WHERE chat_id IN ({ex_marks})", existing)
        self._conn.execute(f"DELETE FROM fts_chats WHERE chat_id IN ({ex_marks})", existing)
        self._dirty = True
        self._conn.commit()
        return existing

    def search_chats(
        self,
        query: str,
        *,
        limit: int = 50,
        offset: int = 0,
        source: str | None = None,
        project: str | None = None,
        model: str | None = None,
        tag: str | None = None,
        has_thinking: bool | None = None,
        include_thinking: bool = True,
        from_time: int | None = None,
        to_time: int | None = None,
        sort: str = "relevance",
    ) -> tuple[list[dict[str, Any]], int]:
        """Search encrypted chats via FTS5 prefix tokens with substring fallback and pagination."""
        if self._conn is None:
            return [], 0
        normalized = normalize_fa(query)
        tokens = [tok for tok in normalized.split(" ") if tok]
        if not tokens:
            return [], 0
        token_expr = " ".join('"' + tok.replace('"', '""') + '"*' for tok in tokens)
        if include_thinking:
            match = token_expr
        else:
            match = f"{{title body source project tags}} : ({token_expr})"

        hits: list[dict[str, Any]] = []
        seen: set[str] = set()
        try:
            rows = self._conn.execute(
                "SELECT chat_id, bm25(fts_chats, 5.0, 2.0, 1.0, 2.0, 2.5, 2.0) AS score "
                "FROM fts_chats WHERE fts_chats MATCH ? ORDER BY score LIMIT 1000",
                (match,),
            ).fetchall()
        except sqlite3.OperationalError:
            rows = []

        for hit in rows:
            cid = str(hit["chat_id"])
            if cid in seen:
                continue
            full_row = self._conn.execute(
                "SELECT * FROM chats WHERE chat_id=?", (cid,)
            ).fetchone()
            if full_row is None:
                continue
            full = self._chat_full(full_row)
            if not self._chat_matches_filters(
                full,
                source=source,
                project=project,
                model=model,
                tag=tag,
                has_thinking=has_thinking,
                from_time=from_time,
                to_time=to_time,
            ):
                continue
            match_info = chats_mod.find_chat_match(
                full["title"],
                full["messages"],
                full["source"],
                full["tags"],
                query,
                include_thinking=include_thinking,
                project=full["project"],
            )
            seen.add(cid)
            hits.append(
                {
                    "id": full["id"],
                    "title": full["title"],
                    "chat_time": full["chat_time"],
                    "source": full["source"],
                    "project": full["project"],
                    "model": full["model"],
                    "tags": full["tags"],
                    "message_count": full["message_count"],
                    "has_thinking": full["has_thinking"],
                    "preview": full["preview"],
                    "updated_at": full["updated_at"],
                    "score": float(hit["score"]),
                    **match_info,
                }
            )

        # Substring fallback for infix terms / identifiers that FTS5 prefix match misses.
        needle = normalized.casefold()
        tok_low = [tok.casefold() for tok in tokens]
        all_rows = self._conn.execute(
            "SELECT * FROM chats ORDER BY chat_time DESC, updated_at DESC"
        ).fetchall()
        for full_row in all_rows:
            cid = str(full_row["chat_id"])
            if cid in seen:
                continue
            full = self._chat_full(full_row)
            if not self._chat_matches_filters(
                full,
                source=source,
                project=project,
                model=model,
                tag=tag,
                has_thinking=has_thinking,
                from_time=from_time,
                to_time=to_time,
            ):
                continue
            parts = [full["title"], full["source"], full["project"], " ".join(full["tags"])]
            for msg in full["messages"]:
                if msg.get("content"):
                    parts.append(str(msg["content"]))
                if include_thinking and msg.get("thinking"):
                    parts.append(str(msg["thinking"]))
            haystack = normalize_fa("\n".join(parts)).casefold()
            if needle in haystack or all(tok in haystack for tok in tok_low):
                match_info = chats_mod.find_chat_match(
                    full["title"],
                    full["messages"],
                    full["source"],
                    full["tags"],
                    query,
                    include_thinking=include_thinking,
                    project=full["project"],
                )
                seen.add(cid)
                hits.append(
                    {
                        "id": full["id"],
                        "title": full["title"],
                        "chat_time": full["chat_time"],
                        "source": full["source"],
                        "project": full["project"],
                        "model": full["model"],
                        "tags": full["tags"],
                        "message_count": full["message_count"],
                        "has_thinking": full["has_thinking"],
                        "preview": full["preview"],
                        "updated_at": full["updated_at"],
                        "score": 0.0,
                        **match_info,
                    }
                )

        hits = self._sort_chats(hits, sort)
        total = len(hits)
        start = max(0, int(offset))
        end = start + max(1, int(limit))
        return hits[start:end], total

    def all_chats_raw(self) -> list[dict[str, Any]]:
        """Return every full chat record (used by journal migration and reindex)."""
        if self._conn is None:
            return []
        rows = self._conn.execute(
            "SELECT * FROM chats ORDER BY chat_time DESC, updated_at DESC"
        ).fetchall()
        return [self._chat_full(r) for r in rows]

    def reindex_chats(self) -> int:
        """Rebuild ``fts_chats`` from every row in ``chats``."""
        if self._conn is None:
            return 0
        self._conn.execute("DELETE FROM fts_chats")
        rows = self._conn.execute("SELECT * FROM chats").fetchall()
        for row in rows:
            full = self._chat_full(row)
            self._index_chat_row(
                full["id"],
                full["title"],
                full["messages"],
                full["source"],
                full["tags"],
                full["project"],
            )
        self._dirty = True
        self._conn.commit()
        return len(rows)

    # ------------------------------------------------------------------- bookmarks
    @staticmethod
    def _bookmark_row(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": str(row["bookmark_id"]),
            "url": str(row["url"]),
            "title": str(row["title"]),
            "description": str(row["description"] or ""),
            "category": str(row["category"] or ""),
            "source": str(row["source"] or ""),
            "created_at": int(row["created_at"]),
            "updated_at": int(row["updated_at"]),
        }

    def upsert_bookmark(self, record: dict[str, Any]) -> dict[str, Any]:
        """Insert or update a bookmark row, preserving the local ``created_at``."""
        if self._conn is None:
            raise NotFound("store_closed")
        raw_id = record.get("bookmark_id")
        if raw_id is None:
            raw_id = record.get("id")
        if raw_id is None:
            raise KeyError("bookmark_id")
        bookmark_id = str(raw_id)
        url = str(record["url"])
        title = str(record["title"])
        description = str(record.get("description") or "")
        category = str(record.get("category") or "")
        source = str(record.get("source") or "")
        created_at = int(record.get("created_at") or now_ms())
        updated_at = int(record.get("updated_at") or created_at)
        self._conn.execute(
            "INSERT INTO bookmarks("
            "  bookmark_id, url, title, description, category, source, created_at, updated_at"
            ") VALUES(?,?,?,?,?,?,?,?) "
            "ON CONFLICT(bookmark_id) DO UPDATE SET "
            "  url=excluded.url, title=excluded.title, description=excluded.description, "
            "  category=excluded.category, source=excluded.source, "
            "  updated_at=excluded.updated_at",
            (
                bookmark_id,
                url,
                title,
                description,
                category,
                source,
                created_at,
                updated_at,
            ),
        )
        self._dirty = True
        self._conn.commit()
        row = self._conn.execute(
            "SELECT * FROM bookmarks WHERE bookmark_id=?", (bookmark_id,)
        ).fetchone()
        assert row is not None
        return self._bookmark_row(row)

    def get_bookmark(self, bookmark_id: str) -> dict[str, Any] | None:
        """Return one bookmark row or None."""
        if self._conn is None:
            return None
        row = self._conn.execute(
            "SELECT * FROM bookmarks WHERE bookmark_id=?", (str(bookmark_id),)
        ).fetchone()
        return self._bookmark_row(row) if row is not None else None

    def find_bookmark_by_source(self, source: str, url: str) -> dict[str, Any] | None:
        """Return the bookmark a given source owns for ``url``, if any."""
        if self._conn is None:
            return None
        row = self._conn.execute(
            "SELECT * FROM bookmarks WHERE source=? AND url=? "
            "ORDER BY updated_at DESC, bookmark_id ASC LIMIT 1",
            (str(source), str(url)),
        ).fetchone()
        return self._bookmark_row(row) if row is not None else None

    def all_bookmarks(self) -> list[dict[str, Any]]:
        """Return every bookmark, newest update first."""
        if self._conn is None:
            return []
        rows = self._conn.execute(
            "SELECT * FROM bookmarks ORDER BY updated_at DESC, bookmark_id ASC"
        ).fetchall()
        return [self._bookmark_row(row) for row in rows]

    def delete_bookmark(self, bookmark_id: str) -> bool:
        """Delete one bookmark; return True when a row was removed."""
        if self._conn is None:
            return False
        cur = self._conn.execute(
            "DELETE FROM bookmarks WHERE bookmark_id=?", (str(bookmark_id),)
        )
        removed = int(cur.rowcount or 0) > 0
        if removed:
            self._dirty = True
        self._conn.commit()
        return removed

    def count_bookmarks(self) -> int:
        """Return how many bookmarks are stored."""
        if self._conn is None:
            return 0
        row = self._conn.execute("SELECT COUNT(*) AS n FROM bookmarks").fetchone()
        return int(row["n"] or 0) if row is not None else 0

    # ------------------------------------------------------------- browser history
    @staticmethod
    def _history_row(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "url": str(row["url"]),
            "title": str(row["title"] or ""),
            "visited_at": int(row["visited_at"]),
            "visit_count": int(row["visit_count"] or 1),
            "source": str(row["source"] or ""),
            "created_at": int(row["created_at"]),
            "updated_at": int(row["updated_at"]),
        }

    def upsert_history_entry(self, entry: dict[str, Any]) -> None:
        """Insert or merge one history row; visited_at/visit_count/updated_at only move up."""
        if self._conn is None:
            raise NotFound("store_closed")
        url = str(entry["url"])
        title = str(entry.get("title") or "")
        visited_at = int(entry["visited_at"])
        visit_count = int(entry.get("visit_count") or 1)
        source = str(entry.get("source") or "")
        created_at = int(entry.get("created_at") or now_ms())
        updated_at = int(entry.get("updated_at") or created_at)
        self._conn.execute(
            "INSERT INTO browser_history("
            "  url, title, visited_at, visit_count, source, created_at, updated_at"
            ") VALUES(?,?,?,?,?,?,?) "
            "ON CONFLICT(url) DO UPDATE SET "
            "  title=excluded.title, "
            "  visited_at=MAX(browser_history.visited_at, excluded.visited_at), "
            "  visit_count=MAX(browser_history.visit_count, excluded.visit_count), "
            "  source=excluded.source, "
            "  updated_at=MAX(browser_history.updated_at, excluded.updated_at)",
            (url, title, visited_at, visit_count, source, created_at, updated_at),
        )
        self._dirty = True
        self._conn.commit()

    def get_history_entry(self, url: str) -> dict[str, Any] | None:
        """Return one history row or None."""
        if self._conn is None:
            return None
        row = self._conn.execute(
            "SELECT * FROM browser_history WHERE url=?", (str(url),)
        ).fetchone()
        return self._history_row(row) if row is not None else None

    def all_history(self) -> list[dict[str, Any]]:
        """Return every history row, most recent visit first."""
        if self._conn is None:
            return []
        rows = self._conn.execute(
            "SELECT * FROM browser_history ORDER BY visited_at DESC, url ASC"
        ).fetchall()
        return [self._history_row(row) for row in rows]

    def delete_history_entry(self, url: str) -> bool:
        """Delete one history row; return True when a row was removed."""
        if self._conn is None:
            return False
        cur = self._conn.execute(
            "DELETE FROM browser_history WHERE url=?", (str(url),)
        )
        removed = int(cur.rowcount or 0) > 0
        if removed:
            self._dirty = True
        self._conn.commit()
        return removed

    def clear_history(self, before_ms: int | None = None) -> list[str]:
        """Delete history rows (optionally only visits before ``before_ms``); return URLs."""
        if self._conn is None:
            return []
        if before_ms is None:
            rows = self._conn.execute(
                "SELECT url FROM browser_history ORDER BY visited_at DESC, url ASC"
            ).fetchall()
        else:
            rows = self._conn.execute(
                "SELECT url FROM browser_history WHERE visited_at < ? "
                "ORDER BY visited_at DESC, url ASC",
                (int(before_ms),),
            ).fetchall()
        urls = [str(row["url"]) for row in rows]
        if not urls:
            return []
        if before_ms is None:
            self._conn.execute("DELETE FROM browser_history")
        else:
            self._conn.execute(
                "DELETE FROM browser_history WHERE visited_at < ?", (int(before_ms),)
            )
        self._dirty = True
        self._conn.commit()
        return urls

    def count_history(self) -> int:
        """Return how many history rows are stored."""
        if self._conn is None:
            return 0
        row = self._conn.execute("SELECT COUNT(*) AS n FROM browser_history").fetchone()
        return int(row["n"] or 0) if row is not None else 0

    def vacuum(self) -> None:
        """Compact the decrypted database (reclaims the pages left by rewritten rows)."""
        if self._conn is None:
            return
        self._conn.commit()
        self._conn.execute("VACUUM")
        self._conn.commit()
        self._dirty = True

    # ----------------------------------------------------------------------- stats
    def stats(self) -> dict[str, Any]:
        """Return counts of FTS rows, notes and vectors plus the encrypted store size."""
        if self._conn is None:
            return {"fts_rows": 0, "notes": 0, "vectors": 0, "bytes": 0}
        fts = int(self._conn.execute("SELECT COUNT(*) FROM fts_content").fetchone()[0])
        notes = int(self._conn.execute("SELECT COUNT(*) FROM folder_notes").fetchone()[0])
        vectors = int(self._conn.execute("SELECT COUNT(*) FROM vectors").fetchone()[0])
        size = self._store_path.stat().st_size if self._store_path.exists() else 0
        return {"fts_rows": fts, "notes": notes, "vectors": vectors, "bytes": int(size)}


__all__ = ["SecureStore", "STORE_FILENAME", "STORE_BLOB_ID"]
