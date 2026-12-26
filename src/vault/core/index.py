"""The plaintext ``meta.sqlite`` metadata index (SPEC/01 §6).

This DB deliberately contains only names, levels, tags, relation labels, path labels, the learning
schedule and the append-only access log — never file content, folder-note text or FTS rows (the
tests scan it for plaintext markers).
"""

from __future__ import annotations

import csv
import io
import sqlite3
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from ..errors import AlreadyExists, BadRequest, NotFound
from ..util import atomic_write_bytes, normalize_logical_path, now_ms
from .security import LEVELS

SCHEMA_VERSION = 7

_SCHEMA = """
CREATE TABLE IF NOT EXISTS schema_meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS files(
  id INTEGER PRIMARY KEY,
  logical_path TEXT NOT NULL UNIQUE COLLATE NOCASE,
  blob_id TEXT,
  is_dir INTEGER NOT NULL DEFAULT 0,
  size INTEGER NOT NULL DEFAULT 0,
  encrypted INTEGER NOT NULL DEFAULT 1,
  sensitivity TEXT NOT NULL DEFAULT 'normal'
      CHECK(sensitivity IN ('normal','secret','secretfile')),
  mtime INTEGER NOT NULL,
  created INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT 'ui',
  emoji TEXT,
  icon TEXT,
  rev INTEGER NOT NULL DEFAULT 0,
  last_writer TEXT
);
CREATE INDEX IF NOT EXISTS idx_files_parent ON files(logical_path);
CREATE TABLE IF NOT EXISTS journal_out(
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  op_id TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL,
  json TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_journal_out_unpublished ON journal_out(published, seq);
CREATE TABLE IF NOT EXISTS journal_in(
  op_id TEXT PRIMARY KEY,
  client TEXT NOT NULL,
  seq INTEGER NOT NULL,
  ts INTEGER NOT NULL,
  applied INTEGER NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_journal_in_client ON journal_in(client, seq);
CREATE TABLE IF NOT EXISTS conflicts(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  path TEXT NOT NULL,
  kind TEXT NOT NULL,
  mine TEXT,
  theirs TEXT NOT NULL,
  their_client TEXT NOT NULL,
  my_rev INTEGER NOT NULL,
  their_rev INTEGER NOT NULL,
  created INTEGER NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0,
  their_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_conflicts_open ON conflicts(resolved, id);
CREATE TABLE IF NOT EXISTS tombstones(
  path TEXT PRIMARY KEY COLLATE NOCASE,
  rev INTEGER NOT NULL,
  writer TEXT,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS file_versions(
  id INTEGER PRIMARY KEY,
  file_id INTEGER NOT NULL,
  version INTEGER NOT NULL,
  blob_id TEXT NOT NULL,
  size INTEGER NOT NULL,
  encrypted INTEGER NOT NULL DEFAULT 1,
  sensitivity TEXT NOT NULL DEFAULT 'normal',
  mtime INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT 'ui',
  digest TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_versions_file ON file_versions(file_id, version);
CREATE INDEX IF NOT EXISTS idx_versions_blob ON file_versions(blob_id);
CREATE TABLE IF NOT EXISTS tags(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS file_tags(
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY(file_id, tag_id)
);
-- One row is one infobox field / one graph edge: ``label`` is the relation's type («نقش»,
-- «همکار»), ``target`` the note it points at (empty for a plain-text value) and ``value`` the
-- text (a date, a role, or the note's own name). A path, not an id, so a journal op from
-- another device can carry it without that device's ids.
CREATE TABLE IF NOT EXISTS relations(
  id INTEGER PRIMARY KEY,
  src_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  target TEXT NOT NULL COLLATE NOCASE DEFAULT '',
  value TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_relations_edge ON relations(src_id, label, target, value);
CREATE INDEX IF NOT EXISTS idx_relations_target ON relations(target);
CREATE TABLE IF NOT EXISTS access_log(
  id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, source TEXT NOT NULL,
  role TEXT NOT NULL, tool TEXT NOT NULL, target_path TEXT, outcome TEXT NOT NULL,
  code TEXT, details TEXT, session TEXT
);
CREATE TABLE IF NOT EXISTS kv(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS learning(
  file_id INTEGER PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
  stage INTEGER NOT NULL DEFAULT 0,
  due INTEGER NOT NULL,
  started INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_learning_due ON learning(due);
CREATE TABLE IF NOT EXISTS learning_excerpts(
  id INTEGER PRIMARY KEY,
  path TEXT NOT NULL COLLATE NOCASE,
  heading TEXT,
  seal_id TEXT NOT NULL,
  seal_enc TEXT NOT NULL,
  created INTEGER NOT NULL,
  stage INTEGER NOT NULL DEFAULT 0,
  due INTEGER NOT NULL,
  started INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_learning_excerpts_due ON learning_excerpts(due);
CREATE INDEX IF NOT EXISTS idx_learning_excerpts_path ON learning_excerpts(path);
"""


def _parent_of(logical_path: str) -> str:
    """Return the parent logical path (``"/"`` for a top-level entry)."""
    if logical_path == "/":
        return "/"
    parent, _, _ = logical_path.rpartition("/")
    return parent or "/"


class Index:
    """SQLite-backed metadata index with normalized logical paths."""

    def __init__(self, path: Path) -> None:
        """Open (creating/migrating as needed) the metadata DB at ``path``."""
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        # The socket API serves requests on per-connection threads; SQLite is compiled in
        # serialized mode here (``sqlite3.threadsafety == 3``) so one shared connection is
        # safe. Callers serialise logical access through ``Service``.
        self._conn = sqlite3.connect(str(self.path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._conn.execute("PRAGMA foreign_keys=ON")
        self._conn.executescript(_SCHEMA)
        self._migrate()
        self._conn.commit()

    def _migrate(self) -> None:
        """Bring an older ``meta.sqlite`` up to the current schema (idempotent).

        ``CREATE TABLE IF NOT EXISTS`` cannot add a column to a table that already exists, so
        every column added after the first release needs its own ``ALTER`` on each open — and
        the stored ``schema_meta.schema_version`` is rewritten to the code's version, because
        the old value would otherwise lie about what the file contains.
        """
        columns = {str(row["name"]) for row in self._conn.execute("PRAGMA table_info(files)")}
        if "emoji" not in columns:
            # An emoji label on a path (SPEC/01 §6). NULL = no label.
            self._conn.execute("ALTER TABLE files ADD COLUMN emoji TEXT")
        if "icon" not in columns:
            # A favicon label on a path (public image data URI; precedence over the emoji).
            self._conn.execute("ALTER TABLE files ADD COLUMN icon TEXT")
        if "rev" not in columns:
            # Per-path revision, bumped by every op that lands on it (core/journal.py).
            self._conn.execute("ALTER TABLE files ADD COLUMN rev INTEGER NOT NULL DEFAULT 0")
        if "last_writer" not in columns:
            # Which client wrote the current revision — shown in the conflict dialog.
            self._conn.execute("ALTER TABLE files ADD COLUMN last_writer TEXT")
        relation_columns = {
            str(row["name"]) for row in self._conn.execute("PRAGMA table_info(relations)")
        }
        if relation_columns and "value" not in relation_columns:
            # An infobox row may carry plain text instead of a note, so the column and the
            # uniqueness of a row now include it (see _SCHEMA).
            self._conn.execute("ALTER TABLE relations ADD COLUMN value TEXT NOT NULL DEFAULT ''")
            self._conn.execute("DROP INDEX IF EXISTS idx_relations_edge")
            self._conn.execute(
                "CREATE UNIQUE INDEX IF NOT EXISTS idx_relations_edge "
                "ON relations(src_id, label, target, value)"
            )
        self._conn.execute(
            "INSERT INTO schema_meta(key, value) VALUES('schema_version', ?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (str(SCHEMA_VERSION),),
        )

    # ------------------------------------------------------------------ plumbing
    @property
    def conn(self) -> sqlite3.Connection:
        """The underlying sqlite connection (used by tests and later phases)."""
        return self._conn

    def checkpoint(self) -> None:
        """Fold the WAL back into ``meta.sqlite`` so the single file is self-contained.

        Called before an S3 sync: syncing the ``-wal``/``-shm`` side files inconsistently
        is what corrupts a naive cloud copy, so we make the main DB complete and upload
        only it.
        """
        try:
            self._conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            self._conn.commit()
        except sqlite3.Error:  # pragma: no cover - housekeeping is best effort
            pass

    def close(self) -> None:
        """Close the underlying database connection."""
        try:
            self._conn.close()
        except sqlite3.Error:  # pragma: no cover - already closed
            pass

    @staticmethod
    def _row(row: sqlite3.Row | None) -> dict[str, Any] | None:
        """Convert a sqlite row into a plain dict (or None)."""
        return dict(row) if row is not None else None

    @staticmethod
    def _norm(logical_path: str) -> str:
        """Normalize a logical path, mapping the empty string to the root."""
        return normalize_logical_path(logical_path)

    def _children(self, logical_path: str) -> list[sqlite3.Row]:
        """Return direct children rows of a canonical directory path."""
        if logical_path == "/":
            cur = self._conn.execute(
                "SELECT * FROM files WHERE instr(logical_path,'/')=0 "
                "ORDER BY is_dir DESC, logical_path COLLATE NOCASE"
            )
        else:
            prefix = logical_path + "/"
            cur = self._conn.execute(
                "SELECT * FROM files WHERE substr(logical_path,1,?)=? "
                "AND instr(substr(logical_path,?+1),'/')=0 "
                "ORDER BY is_dir DESC, logical_path COLLATE NOCASE",
                (len(prefix), prefix, len(prefix)),
            )
        return list(cur.fetchall())

    # --------------------------------------------------------------------- files
    def upsert_file(
        self,
        logical_path: str,
        *,
        blob_id: str | None = None,
        is_dir: bool = False,
        size: int = 0,
        encrypted: int = 1,
        sensitivity: str = "normal",
        mtime: int | None = None,
        created: int | None = None,
        source: str = "ui",
    ) -> int:
        """Insert or update a file/directory row and return its id."""
        path = self._norm(logical_path)
        if sensitivity not in LEVELS:
            raise BadRequest("unknown_level", details={"level": sensitivity})
        now = now_ms()
        existing = self._conn.execute(
            "SELECT id, created FROM files WHERE logical_path=? COLLATE NOCASE", (path,)
        ).fetchone()
        if existing is None:
            cur = self._conn.execute(
                "INSERT INTO files(logical_path, blob_id, is_dir, size, encrypted, "
                "sensitivity, mtime, created, source) VALUES(?,?,?,?,?,?,?,?,?)",
                (
                    path,
                    blob_id,
                    int(bool(is_dir)),
                    int(size),
                    int(encrypted),
                    sensitivity,
                    int(mtime if mtime is not None else now),
                    int(created if created is not None else now),
                    source,
                ),
            )
            self._conn.commit()
            return int(cur.lastrowid)
        created_value = int(created if created is not None else existing["created"])
        self._conn.execute(
            "UPDATE files SET blob_id=?, is_dir=?, size=?, encrypted=?, sensitivity=?, "
            "mtime=?, created=?, source=? WHERE id=?",
            (
                blob_id,
                int(bool(is_dir)),
                int(size),
                int(encrypted),
                sensitivity,
                int(mtime if mtime is not None else now),
                created_value,
                source,
                existing["id"],
            ),
        )
        self._conn.commit()
        return int(existing["id"])

    def get_file(self, logical_path: str) -> dict[str, Any] | None:
        """Return the row for ``logical_path`` or None when absent."""
        path = self._norm(logical_path)
        row = self._conn.execute(
            "SELECT * FROM files WHERE logical_path=? COLLATE NOCASE", (path,)
        ).fetchone()
        return self._row(row)

    def get_file_by_id(self, file_id: int) -> dict[str, Any] | None:
        """Return the row with primary key ``file_id`` or None when absent."""
        row = self._conn.execute("SELECT * FROM files WHERE id=?", (int(file_id),)).fetchone()
        return self._row(row)

    def require_file(self, logical_path: str) -> dict[str, Any]:
        """Like :meth:`get_file` but raises :class:`NotFound` when absent."""
        row = self.get_file(logical_path)
        if row is None:
            raise NotFound("path_not_found", details={"path": logical_path})
        return row

    def delete_file(self, logical_path: str, *, recursive: bool = False) -> list[dict[str, Any]]:
        """Delete a row (and, when ``recursive``, its descendants); return removed rows."""
        path = self._norm(logical_path)
        row = self.require_file(path)
        if path == "/":
            raise BadRequest("cannot_delete_root")
        if int(row["is_dir"]) and not recursive:
            if self._children(path):
                raise BadRequest("directory_not_empty", details={"path": path})
        if recursive:
            prefix = path + "/"
            cur = self._conn.execute(
                "SELECT * FROM files WHERE logical_path=? COLLATE NOCASE "
                "OR substr(logical_path,1,?)=? COLLATE NOCASE ORDER BY logical_path",
                (path, len(prefix), prefix),
            )
            rows = [self._row(r) for r in cur.fetchall()]
        else:
            rows = [row]
        ids = [int(r["id"]) for r in rows if r is not None]
        if ids:
            # Edges *into* a deleted path dangle forever otherwise — and come back to life if the
            # same name is created again. Deleting the row is what deletes the edge.
            for removed in rows:
                if removed is not None:
                    self._conn.execute(
                        "DELETE FROM relations WHERE target=? COLLATE NOCASE",
                        (str(removed["logical_path"]),),
                    )
            placeholders = ",".join("?" for _ in ids)
            self._conn.execute(
                f"DELETE FROM file_versions WHERE file_id IN ({placeholders})", ids
            )
            self._conn.execute(f"DELETE FROM files WHERE id IN ({placeholders})", ids)
            self._conn.commit()
        return [r for r in rows if r is not None]

    # ------------------------------------------------------------------- versions
    def record_version(
        self,
        file_id: int,
        *,
        blob_id: str,
        size: int,
        encrypted: int = 1,
        sensitivity: str = "normal",
        mtime: int | None = None,
        source: str = "ui",
        digest: str | None = None,
    ) -> int:
        """Append a version row for ``file_id`` and return its 1-based version number."""
        fid = int(file_id)
        row = self._conn.execute(
            "SELECT MAX(version) AS last FROM file_versions WHERE file_id=?", (fid,)
        ).fetchone()
        version = int(row["last"] or 0) + 1
        self._conn.execute(
            "INSERT INTO file_versions(file_id, version, blob_id, size, encrypted, "
            "sensitivity, mtime, source, digest) VALUES(?,?,?,?,?,?,?,?,?)",
            (
                fid,
                version,
                str(blob_id),
                int(size),
                int(encrypted),
                str(sensitivity),
                int(mtime if mtime is not None else now_ms()),
                str(source),
                digest,
            ),
        )
        self._conn.commit()
        return version

    def version_count(self, file_id: int) -> int:
        """Return how many versions are stored for ``file_id``."""
        row = self._conn.execute(
            "SELECT COUNT(*) AS n FROM file_versions WHERE file_id=?", (int(file_id),)
        ).fetchone()
        return int(row["n"])

    def list_versions(self, file_id: int) -> list[dict[str, Any]]:
        """Return every version of ``file_id``, newest first."""
        cur = self._conn.execute(
            "SELECT * FROM file_versions WHERE file_id=? ORDER BY version DESC",
            (int(file_id),),
        )
        return [dict(r) for r in cur.fetchall()]

    def latest_version(self, file_id: int) -> dict[str, Any] | None:
        """Return the newest version row for ``file_id`` or None."""
        row = self._conn.execute(
            "SELECT * FROM file_versions WHERE file_id=? ORDER BY version DESC LIMIT 1",
            (int(file_id),),
        ).fetchone()
        return dict(row) if row is not None else None

    def get_version(self, file_id: int, version: int) -> dict[str, Any] | None:
        """Return one version row or None."""
        row = self._conn.execute(
            "SELECT * FROM file_versions WHERE file_id=? AND version=?",
            (int(file_id), int(version)),
        ).fetchone()
        return dict(row) if row is not None else None

    def all_version_blob_ids(self) -> set[str]:
        """Return every blob id referenced by a version (for blob GC)."""
        cur = self._conn.execute("SELECT DISTINCT blob_id FROM file_versions")
        return {str(r["blob_id"]) for r in cur.fetchall()}

    def list_dir(self, logical_path: str) -> list[dict[str, Any]]:
        """Return the direct children of a directory, directories first, name-sorted."""
        path = self._norm(logical_path)
        if path != "/":
            row = self.get_file(path)
            if row is None or not int(row["is_dir"]):
                raise NotFound("directory_not_found", details={"path": logical_path})
            path = row["logical_path"]
        return [self._row(r) for r in self._children(path) if r is not None]

    def walk(self, logical_path: str = "/") -> Iterator[dict[str, Any]]:
        """Yield every row at or below ``logical_path`` in path order."""
        path = self._norm(logical_path)
        if path != "/":
            row = self.get_file(path)
            if row is None:
                raise NotFound("path_not_found", details={"path": logical_path})
            path = row["logical_path"]
            prefix = path + "/"
            cur = self._conn.execute(
                "SELECT * FROM files WHERE logical_path=? COLLATE NOCASE "
                "OR substr(logical_path,1,?)=? COLLATE NOCASE ORDER BY logical_path",
                (path, len(prefix), prefix),
            )
        else:
            cur = self._conn.execute("SELECT * FROM files ORDER BY logical_path")
        for row in cur.fetchall():
            yield self._row(row)  # type: ignore[misc]

    def move(self, src: str, dst: str) -> None:
        """Move ``src`` to ``dst``, rewriting descendant paths."""
        source = self._norm(src)
        dest = self._norm(dst)
        if source == "/":
            raise BadRequest("cannot_move_root")
        self.require_file(source)
        if self.get_file(dest) is not None:
            raise AlreadyExists("destination_exists", details={"path": dest})
        if dest == source or dest.startswith(source + "/"):
            raise BadRequest("cannot_move_into_itself", details={"src": source, "dst": dest})
        prefix = source + "/"
        cur = self._conn.execute(
            "SELECT id, logical_path FROM files WHERE logical_path=? COLLATE NOCASE "
            "OR substr(logical_path,1,?)=? COLLATE NOCASE ORDER BY length(logical_path)",
            (source, len(prefix), prefix),
        )
        updates = []
        for row in cur.fetchall():
            old = row["logical_path"]
            new = dest + old[len(source):]
            updates.append((new, int(row["id"])))
        for new, row_id in updates:
            self._conn.execute("UPDATE files SET logical_path=? WHERE id=?", (new, row_id))
        # An edge target is a path, so the move has to travel through the edges too — otherwise
        # every relation that pointed at the old name is a dead link nobody can see.
        self._conn.execute(
            "UPDATE OR REPLACE relations SET target=? WHERE target=? COLLATE NOCASE",
            (dest, source),
        )
        self._conn.execute(
            "UPDATE OR REPLACE relations SET target=?||substr(target,?) "
            "WHERE substr(target,1,?)=? COLLATE NOCASE",
            (dest, len(source) + 1, len(prefix), prefix),
        )
        self._conn.commit()

    def count(self) -> dict[str, Any]:
        """Return ``{"files", "dirs", "by_level"}`` counts."""
        files = self._conn.execute("SELECT COUNT(*) FROM files WHERE is_dir=0").fetchone()[0]
        dirs = self._conn.execute("SELECT COUNT(*) FROM files WHERE is_dir=1").fetchone()[0]
        by_level = {level: 0 for level in LEVELS}
        for row in self._conn.execute(
            "SELECT sensitivity, COUNT(*) AS n FROM files GROUP BY sensitivity"
        ).fetchall():
            by_level[row["sensitivity"]] = int(row["n"])
        return {"files": int(files), "dirs": int(dirs), "by_level": by_level}

    # -------------------------------------------------------------------- levels
    def set_sensitivity(self, logical_path: str, level: str) -> None:
        """Update the sensitivity level of an existing row."""
        if level not in LEVELS:
            raise BadRequest("unknown_level", details={"level": level})
        path = self._norm(logical_path)
        self.require_file(path)
        self._conn.execute(
            "UPDATE files SET sensitivity=? WHERE logical_path=? COLLATE NOCASE",
            (level, path),
        )
        self._conn.commit()

    def sensitive_paths(self, level: str | None = None) -> list[str]:
        """Return paths that are ``secret``/``secretfile`` (or exactly ``level``)."""
        if level is None:
            cur = self._conn.execute(
                "SELECT logical_path FROM files WHERE sensitivity!='normal' "
                "ORDER BY logical_path"
            )
        else:
            if level not in LEVELS:
                raise BadRequest("unknown_level", details={"level": level})
            cur = self._conn.execute(
                "SELECT logical_path FROM files WHERE sensitivity=? ORDER BY logical_path",
                (level,),
            )
        return [str(r["logical_path"]) for r in cur.fetchall()]

    # --------------------------------------------------------------------- emoji
    def set_emoji(self, logical_path: str, emoji: str | None) -> None:
        """Set (or clear, with ``None``) the emoji label of an existing row.

        The label is plaintext metadata on the path, so it survives a rename, an upsert or a
        level change of the file itself; only deleting the row drops it.
        """
        path = self._norm(logical_path)
        self.require_file(path)
        self._conn.execute(
            "UPDATE files SET emoji=? WHERE logical_path=? COLLATE NOCASE",
            (emoji, path),
        )
        self._conn.commit()

    def emoji_map(self) -> dict[str, str]:
        """Return ``{logical_path: emoji}`` for every labelled row (used by exports/tests)."""
        cur = self._conn.execute(
            "SELECT logical_path, emoji FROM files WHERE emoji IS NOT NULL AND emoji != ''"
        )
        return {str(r["logical_path"]): str(r["emoji"]) for r in cur.fetchall()}

    # ---------------------------------------------------------------------- icon
    def set_icon(self, logical_path: str, icon: str | None) -> None:
        """Set (or clear, with ``None``) the favicon label of an existing row.

        The icon is public image data (a ``data:image/…`` URI) in the same plaintext metadata
        row as the emoji; it is synced and visible while locked, like the name it labels.
        """
        path = self._norm(logical_path)
        self.require_file(path)
        self._conn.execute(
            "UPDATE files SET icon=? WHERE logical_path=? COLLATE NOCASE",
            (icon, path),
        )
        self._conn.commit()

    def icon_map(self) -> dict[str, str]:
        """Return ``{logical_path: icon}`` for every row that has a favicon (tests/exports)."""
        cur = self._conn.execute(
            "SELECT logical_path, icon FROM files WHERE icon IS NOT NULL AND icon != ''"
        )
        return {str(r["logical_path"]): str(r["icon"]) for r in cur.fetchall()}

    # ------------------------------------------------------------------ learning
    def learning_get(self, file_id: int) -> dict[str, Any] | None:
        """Return the learning row for ``file_id`` (``None`` when the file is not in learning)."""
        row = self._conn.execute(
            "SELECT * FROM learning WHERE file_id=?", (int(file_id),)
        ).fetchone()
        return self._row(row)

    def learning_set(
        self, file_id: int, *, stage: int, due: int, started: int, seen: int
    ) -> None:
        """Insert or update the learning row of ``file_id``."""
        self._conn.execute(
            "INSERT INTO learning(file_id, stage, due, started, seen) VALUES(?,?,?,?,?) "
            "ON CONFLICT(file_id) DO UPDATE SET stage=excluded.stage, due=excluded.due, "
            "started=excluded.started, seen=excluded.seen",
            (int(file_id), int(stage), int(due), int(started), int(seen)),
        )
        self._conn.commit()

    def learning_delete(self, file_id: int) -> None:
        """Drop ``file_id`` out of learning."""
        self._conn.execute("DELETE FROM learning WHERE file_id=?", (int(file_id),))
        self._conn.commit()

    # ------------------------------------------------------- learning excerpts
    #: A card made from a *passage* of a note (not the whole note). The passage is sealed: the
    #: index is plaintext metadata, so only the schedule and the source path live here in clear.
    def learning_excerpt_add(
        self,
        path: str,
        heading: str,
        seal_id: str,
        seal_enc: str,
        *,
        stage: int,
        due: int,
        started: int,
        now: int,
    ) -> int:
        """Insert one excerpt card and return its id."""
        cur = self._conn.execute(
            "INSERT INTO learning_excerpts(path, heading, seal_id, seal_enc, created, stage, due,"
            " started, seen) VALUES(?,?,?,?,?,?,?,?,0)",
            (normalize_logical_path(path), heading or "", seal_id, seal_enc, int(now),
             int(stage), int(due), int(started)),
        )
        self._conn.commit()
        return int(cur.lastrowid or 0)

    def learning_excerpts(self) -> list[dict[str, Any]]:
        """Every excerpt card, soonest due first."""
        rows = self._conn.execute(
            "SELECT * FROM learning_excerpts ORDER BY due, id"
        ).fetchall()
        return [dict(row) for row in rows]

    def learning_excerpt(self, card_id: int) -> dict[str, Any] | None:
        """One excerpt card (``None`` when it was removed)."""
        row = self._conn.execute(
            "SELECT * FROM learning_excerpts WHERE id=?", (int(card_id),)
        ).fetchone()
        return dict(row) if row is not None else None

    def learning_excerpt_update(
        self, card_id: int, *, stage: int, due: int, started: int, seen: int
    ) -> None:
        """Advance one excerpt card's schedule."""
        self._conn.execute(
            "UPDATE learning_excerpts SET stage=?, due=?, started=?, seen=? WHERE id=?",
            (int(stage), int(due), int(started), int(seen), int(card_id)),
        )
        self._conn.commit()

    def learning_excerpt_delete(self, card_id: int) -> None:
        """Drop one excerpt card."""
        self._conn.execute("DELETE FROM learning_excerpts WHERE id=?", (int(card_id),))
        self._conn.commit()

    def learning_excerpts_for_path(self, path: str) -> list[dict[str, Any]]:
        """The cards whose passage came from ``path``."""
        rows = self._conn.execute(
            "SELECT * FROM learning_excerpts WHERE path=? COLLATE NOCASE", (normalize_logical_path(path),)
        ).fetchall()
        return [dict(row) for row in rows]

    def learning_excerpts_move(self, old: str, new: str) -> int:
        """Follow a rename/move: the cards point at the note where the passage now lives."""
        old_path = normalize_logical_path(old)
        new_path = normalize_logical_path(new)
        cur = self._conn.execute(
            "UPDATE learning_excerpts SET path=? WHERE path=? COLLATE NOCASE",
            (new_path, old_path),
        )
        #: A folder moved takes its notes' cards with it.
        prefix = old_path.rstrip("/") + "/"
        rows = self._conn.execute(
            "SELECT id, path FROM learning_excerpts WHERE path LIKE ? ESCAPE '\\'",
            (prefix.replace("\\", "\\\\").replace("%", "\\%") + "%",),
        ).fetchall()
        for row in rows:
            moved = new_path.rstrip("/") + "/" + str(row["path"])[len(prefix):]
            self._conn.execute("UPDATE learning_excerpts SET path=? WHERE id=?", (moved, int(row["id"])))
        self._conn.commit()
        return int(cur.rowcount or 0) + len(rows)

    def learning_excerpts_delete(self, path: str) -> int:
        """Remove the cards of a deleted note (and, for a folder, of everything under it)."""
        logical = normalize_logical_path(path)
        like = logical.replace("\\", "\\\\").replace("%", "\\%").rstrip("/") + "/%"
        cur = self._conn.execute(
            "DELETE FROM learning_excerpts WHERE path=? COLLATE NOCASE"
            " OR path LIKE ? ESCAPE '\\'",
            (logical, like),
        )
        self._conn.commit()
        return int(cur.rowcount or 0)

    def learning_records(self) -> list[dict[str, Any]]:
        """Return every learning card as the file row plus its ``stage``/``due``/``started``/``seen``.

        One query, because a caller that lists cards needs the name, level and label of each —
        and a per-card lookup would be N more round trips through the same connection.
        """
        cur = self._conn.execute(
            "SELECT f.*, l.stage AS stage, l.due AS due, l.started AS started, l.seen AS seen "
            "FROM learning l JOIN files f ON f.id=l.file_id WHERE f.is_dir=0 ORDER BY l.due"
        )
        return [dict(row) for row in cur.fetchall()]

    def learning_record(self, file_id: int) -> dict[str, Any] | None:
        """Return one card in the :meth:`learning_records` shape (or ``None``)."""
        row = self._conn.execute(
            "SELECT f.*, l.stage AS stage, l.due AS due, l.started AS started, l.seen AS seen "
            "FROM learning l JOIN files f ON f.id=l.file_id WHERE l.file_id=?",
            (int(file_id),),
        ).fetchone()
        return dict(row) if row is not None else None

    # ---------------------------------------------------------------------- tags
    def set_tags(self, logical_path: str, tags: list[str]) -> None:
        """Replace the tag set of a file."""
        path = self._norm(logical_path)
        row = self.require_file(path)
        file_id = int(row["id"])
        self._conn.execute("DELETE FROM file_tags WHERE file_id=?", (file_id,))
        seen: set[str] = set()
        for tag in tags:
            name = str(tag).strip()
            if not name or name in seen:
                continue
            seen.add(name)
            self._conn.execute("INSERT OR IGNORE INTO tags(name) VALUES(?)", (name,))
            tag_row = self._conn.execute(
                "SELECT id FROM tags WHERE name=?", (name,)
            ).fetchone()
            self._conn.execute(
                "INSERT OR IGNORE INTO file_tags(file_id, tag_id) VALUES(?,?)",
                (file_id, int(tag_row["id"])),
            )
        self._conn.commit()

    def get_tags(self, logical_path: str) -> list[str]:
        """Return the sorted tags of a file."""
        path = self._norm(logical_path)
        row = self.require_file(path)
        cur = self._conn.execute(
            "SELECT t.name FROM tags t JOIN file_tags ft ON ft.tag_id=t.id "
            "WHERE ft.file_id=? ORDER BY t.name COLLATE NOCASE",
            (int(row["id"]),),
        )
        return [str(r["name"]) for r in cur.fetchall()]

    def files_by_tag(self, tag: str) -> list[dict[str, Any]]:
        """Return all file rows carrying ``tag``."""
        cur = self._conn.execute(
            "SELECT f.* FROM files f JOIN file_tags ft ON ft.file_id=f.id "
            "JOIN tags t ON t.id=ft.tag_id WHERE t.name=? ORDER BY f.logical_path",
            (tag,),
        )
        return [self._row(r) for r in cur.fetchall()]  # type: ignore[misc]

    def all_tags(self) -> list[dict[str, Any]]:
        """Return every tag with its usage count."""
        cur = self._conn.execute(
            "SELECT t.id AS id, t.name AS name, COUNT(ft.file_id) AS count "
            "FROM tags t LEFT JOIN file_tags ft ON ft.tag_id=t.id "
            "GROUP BY t.id, t.name ORDER BY t.name COLLATE NOCASE"
        )
        return [dict(r) for r in cur.fetchall()]

    # ----------------------------------------------------------------- relations
    def set_relations(self, logical_path: str, relations: list[dict[str, Any]]) -> None:
        """Replace the outgoing fields of a file.

        A row is ``{"label": ..., "target": <note path>}`` (an edge) or
        ``{"label": ..., "value": <text>}`` (a plain infobox row); both may be given, in which
        case the text is a caption for the link.
        """
        row = self.require_file(logical_path)
        file_id = int(row["id"])
        self._conn.execute("DELETE FROM relations WHERE src_id=?", (file_id,))
        seen: set[tuple[str, str, str]] = set()
        for rel in relations:
            label = str(rel.get("label") or "").strip()
            raw_target = str(rel.get("target") or "").strip()
            target = self._norm(raw_target) if raw_target else ""
            value = str(rel.get("value") or "").strip()
            if not label or (not target and not value):
                continue
            if target in ("", "/") and not value:
                continue
            if (label, target, value) in seen:
                continue
            seen.add((label, target, value))
            self._conn.execute(
                "INSERT OR IGNORE INTO relations(src_id, label, target, value) VALUES(?,?,?,?)",
                (file_id, label, target, value),
            )
        self._conn.commit()

    def get_relations(self, logical_path: str) -> list[dict[str, str]]:
        """Return the outgoing fields of a file as ``label``/``target``/``value`` triples."""
        row = self.require_file(logical_path)
        cur = self._conn.execute(
            "SELECT label, target, value FROM relations WHERE src_id=? "
            "ORDER BY label COLLATE NOCASE, target COLLATE NOCASE, value COLLATE NOCASE",
            (int(row["id"]),),
        )
        return [
            {"label": str(r["label"]), "target": str(r["target"]), "value": str(r["value"])}
            for r in cur.fetchall()
        ]

    def relations_of(self, logical_path: str) -> dict[str, Any]:
        """Return a note's fields in both directions.

        ``out`` keeps every row (a link resolves to its file, a plain value has no ``path``);
        ``in`` is only links, because a text value cannot point here. A link whose file is gone
        is skipped rather than reported: the edge is dead, and the caller asked about this note.
        """
        path = self._norm(logical_path)
        row = self.require_file(path)
        file_id = int(row["id"])
        outgoing = self._conn.execute(
            "SELECT r.label AS label, r.value AS value, f.logical_path AS path, "
            "f.emoji AS emoji, f.sensitivity AS sensitivity, "
            "CASE WHEN f.id IS NULL THEN 0 ELSE 1 END AS linked "
            "FROM relations r LEFT JOIN files f ON f.logical_path=r.target COLLATE NOCASE "
            "WHERE r.src_id=? "
            "ORDER BY r.label COLLATE NOCASE, f.logical_path COLLATE NOCASE, r.value",
            (file_id,),
        ).fetchall()
        incoming = self._conn.execute(
            "SELECT r.label AS label, r.value AS value, s.logical_path AS path, "
            "s.emoji AS emoji, s.sensitivity AS sensitivity "
            "FROM relations r JOIN files s ON s.id=r.src_id "
            "WHERE r.target=? COLLATE NOCASE ORDER BY s.logical_path COLLATE NOCASE",
            (path,),
        ).fetchall()
        return {
            "path": path,
            "out": [dict(r) for r in outgoing],
            "in": [dict(r) for r in incoming],
        }

    def search_entities(self, query: str, *, limit: int = 20) -> list[dict[str, Any]]:
        """Find notes by name or by any of their fields, with the fields attached.

        A row matches on the note's name, a field's type, a field's text value, or the name of
        the note a field points at — so «نجم» finds the company note even from a person's field.
        """
        like = "%" + str(query).strip() + "%"
        cur = self._conn.execute(
            "SELECT f.id AS id, f.logical_path AS logical_path, f.emoji AS emoji, "
            "r.label AS label, r.value AS value, r.target AS target, "
            "t.logical_path AS target_path, t.emoji AS target_emoji "
            "FROM files f "
            "LEFT JOIN relations r ON r.src_id=f.id "
            "LEFT JOIN files t ON t.logical_path=r.target COLLATE NOCASE "
            "WHERE f.is_dir=0 AND (f.logical_path LIKE ? OR r.label LIKE ? OR r.value LIKE ? "
            "OR t.logical_path LIKE ?) "
            "ORDER BY f.logical_path COLLATE NOCASE",
            (like, like, like, like),
        )
        found: dict[int, dict[str, Any]] = {}
        for row in cur.fetchall():
            key = int(row["id"])
            entry = found.setdefault(
                key,
                {
                    "path": str(row["logical_path"]),
                    "name": str(row["logical_path"]).rsplit("/", 1)[-1],
                    "emoji": row["emoji"],
                    "fields": [],
                },
            )
            if row["label"]:
                entry["fields"].append(
                    {
                        "label": str(row["label"]),
                        "value": str(row["value"] or ""),
                        "path": str(row["target_path"] or ""),
                        "name": (str(row["target_path"]).rsplit("/", 1)[-1]
                                 if row["target_path"] else ""),
                        "emoji": row["target_emoji"],
                    }
                )
        return list(found.values())[: int(limit)]

    def graph(
        self,
        *,
        limit: int | None = None,
        seeds: list[str] | None = None,
        exclude: list[str] | None = None,
    ) -> dict[str, Any]:
        """Return live graph edges and nodes, optionally filtered incrementally.

        With no arguments, returns the full live graph (every note with at least one edge).
        When ``limit`` / ``seeds`` / ``exclude`` are given:
        - Without ``seeds``: returns the top ``limit`` nodes by total relation degree
          (excluding ``exclude``) and the edges connecting them.
        - With ``seeds``: returns up to ``limit`` new nodes (not in ``exclude``) that are
          directly connected to at least one node in ``seeds``, ranked by total relation
          degree, plus all edges connecting those new nodes to ``exclude | new``.
        """
        cur = self._conn.execute(
            "SELECT r.label AS label, "
            "s.logical_path AS source, s.emoji AS source_emoji, "
            "t.logical_path AS target, t.emoji AS target_emoji "
            "FROM relations r JOIN files s ON s.id=r.src_id "
            "JOIN files t ON t.logical_path=r.target COLLATE NOCASE "
            "WHERE r.target <> '' "
            "ORDER BY r.label COLLATE NOCASE"
        )
        all_nodes: dict[str, dict[str, Any]] = {}
        all_edges: list[dict[str, str]] = []
        degree: dict[str, int] = {}
        adj: dict[str, set[str]] = {}
        for row in cur.fetchall():
            src = str(row["source"])
            dst = str(row["target"])
            for path, emoji in ((src, row["source_emoji"]), (dst, row["target_emoji"])):
                if path not in all_nodes:
                    folder = path.rsplit("/", 1)[0] if "/" in path else ""
                    entity_type = folder.rsplit("/", 1)[-1] if folder else ""
                    all_nodes[path] = {
                        "path": path,
                        "name": path.rsplit("/", 1)[-1],
                        "emoji": emoji,
                        "type": entity_type,
                    }
                    degree[path] = 0
                    adj[path] = set()
            degree[src] += 1
            degree[dst] += 1
            adj[src].add(dst)
            adj[dst].add(src)
            all_edges.append({"from": src, "to": dst, "label": str(row["label"])})

        total_nodes = len(all_nodes)
        total_edges = len(all_edges)

        if limit is None and seeds is None and exclude is None:
            nodes = [{**node, "degree": degree[path]} for path, node in all_nodes.items()]
            return {
                "nodes": nodes,
                "edges": all_edges,
                "total_nodes": total_nodes,
                "total_edges": total_edges,
                "has_more": False,
            }

        exclude_set = set(exclude or ())
        if seeds is not None:
            seed_set = set(seeds)
            candidates = [
                p for p in all_nodes
                if p not in exclude_set and any(n in seed_set for n in adj[p])
            ]
        else:
            candidates = [p for p in all_nodes if p not in exclude_set]

        candidates.sort(key=lambda p: (-degree[p], p))
        selected_list = candidates[: max(1, int(limit))] if limit is not None else candidates
        selected_set = set(selected_list)
        loaded_set = exclude_set | selected_set
        edges = [
            e for e in all_edges
            if e["from"] in loaded_set
            and e["to"] in loaded_set
            and (e["from"] in selected_set or e["to"] in selected_set)
        ]
        nodes = [{**all_nodes[p], "degree": degree[p]} for p in selected_list]
        has_more = len(loaded_set & set(all_nodes)) < total_nodes
        return {
            "nodes": nodes,
            "edges": edges,
            "total_nodes": total_nodes,
            "total_edges": total_edges,
            "has_more": has_more,
        }

    # ----------------------------------------------------------------------- log
    def log_access(
        self,
        *,
        source: str,
        role: str,
        tool: str,
        target_path: str | None = None,
        outcome: str,
        code: str | None = None,
        details: str | None = None,
        session: str | None = None,
    ) -> None:
        """Append one access-log row (append-only: never updated or deleted)."""
        self._conn.execute(
            "INSERT INTO access_log(ts, source, role, tool, target_path, outcome, code, "
            "details, session) VALUES(?,?,?,?,?,?,?,?,?)",
            (
                now_ms(),
                source,
                role,
                tool,
                target_path,
                outcome,
                code,
                details,
                session,
            ),
        )
        self._conn.commit()

    def access_log(
        self,
        *,
        limit: int = 200,
        offset: int = 0,
        source: str | None = None,
        outcome: str | None = None,
    ) -> list[dict[str, Any]]:
        """Return access-log rows, newest first, with optional filters."""
        clauses: list[str] = []
        params: list[Any] = []
        if source is not None:
            if source == "mcp":
                clauses.append("(source=? OR source LIKE ?)")
                params.extend(["mcp", "mcp:%"])
            else:
                clauses.append("source=?")
                params.append(source)
        if outcome is not None:
            clauses.append("outcome=?")
            params.append(outcome)
        where = (" WHERE " + " AND ".join(clauses)) if clauses else ""
        params.extend([int(limit), int(offset)])
        cur = self._conn.execute(
            f"SELECT * FROM access_log{where} ORDER BY id DESC LIMIT ? OFFSET ?", params
        )
        return [dict(r) for r in cur.fetchall()]

    def access_log_count(self) -> int:
        """Return the total number of access-log rows."""
        return int(self._conn.execute("SELECT COUNT(*) FROM access_log").fetchone()[0])

    def export_access_log_csv(self, dest: Path) -> int:
        """Write the full access log as CSV to ``dest`` atomically; return the row count."""
        rows = self._conn.execute("SELECT * FROM access_log ORDER BY id").fetchall()
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(
            ["id", "ts", "source", "role", "tool", "target_path", "outcome", "code",
             "details", "session"]
        )
        for row in rows:
            writer.writerow([row[key] for key in row.keys()])
        atomic_write_bytes(Path(dest), buffer.getvalue().encode("utf-8"))
        return len(rows)

    # ------------------------------------------------------------------------ kv
    def kv_get(self, key: str, default: Any = None) -> Any:
        """Return the value stored under ``key`` or ``default``."""
        row = self._conn.execute("SELECT value FROM kv WHERE key=?", (key,)).fetchone()
        return row["value"] if row is not None else default

    def kv_set(self, key: str, value: str) -> None:
        """Store ``value`` under ``key`` (insert or replace)."""
        self._conn.execute(
            "INSERT INTO kv(key, value) VALUES(?,?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, value),
        )
        self._conn.commit()


__all__ = ["Index", "SCHEMA_VERSION"]
