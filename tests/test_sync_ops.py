"""Bucket transport for the op log: push/pull, gaps, identity, retries (SPEC/01 §10)."""

from __future__ import annotations

import json
import tempfile
import threading
import time
import unittest
from pathlib import Path

from support import tmp_vault
from vault.core import journal, sync_ops
from vault.errors import SyncError


class FakeBucket:
    """A dict-backed stand-in for an S3 client (get/put/delete/list)."""

    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}
        self.fail_puts = 0

    def get(self, key: str) -> bytes | None:
        return self.objects.get(key)

    def put(self, key: str, data: bytes, *, if_none_match: bool = False) -> bool:
        if self.fail_puts:
            self.fail_puts -= 1
            return False
        self.objects[key] = data
        return True

    def delete(self, key: str) -> None:
        self.objects.pop(key, None)

    def list(self, prefix: str) -> list[dict[str, object]]:
        return [
            {"key": key, "size": len(value), "etag": None, "modified": 0}
            for key, value in sorted(self.objects.items())
            if key.startswith(prefix)
        ]

    def list_prefixes(self, prefix: str) -> list[str]:
        found: set[str] = set()
        for key in self.objects:
            if not key.startswith(prefix):
                continue
            rest = key[len(prefix) :]
            name, separator, _tail = rest.partition("/")
            if separator and name:
                found.add(f"{prefix}{name}/")
        return sorted(found)


class _PreconditionBucket(FakeBucket):
    """A bucket that answers like S3: an existing object under ``IfNoneMatch`` is a 412 (False)."""

    def put(self, key: str, data: bytes, *, if_none_match: bool = False) -> bool:
        if if_none_match and key in self.objects:
            return False
        return super().put(key, data, if_none_match=if_none_match)


class _CountingBucket(FakeBucket):
    """A bucket that counts reads, to prove a pull fetched nothing."""

    def __init__(self, source: FakeBucket) -> None:
        super().__init__()
        self.objects = source.objects
        self.gets = 0

    def get(self, key: str) -> bytes | None:
        if key.endswith(".json"):
            self.gets += 1
        return super().get(key)


class _RecordingBucket(FakeBucket):
    """A bucket that records the calls a transport makes through it."""

    def __init__(self, source: FakeBucket) -> None:
        super().__init__()
        self.objects = source.objects
        self.list_calls: list[str] = []
        self.gets: list[str] = []

    def get(self, key: str) -> bytes | None:
        self.gets.append(key)
        return super().get(key)

    def list(self, prefix: str) -> list[dict[str, object]]:
        self.list_calls.append(prefix)
        return super().list(prefix)


class _SlowBucket(FakeBucket):
    """A bucket whose GETs take a while, so overlapping reads can be observed."""

    def __init__(self, source: FakeBucket, delay: float = 0.05) -> None:
        super().__init__()
        self.objects = source.objects
        self.delay = delay
        self._lock = threading.Lock()
        self._in_flight = 0
        self.max_in_flight = 0

    def get(self, key: str) -> bytes | None:
        with self._lock:
            self._in_flight += 1
            self.max_in_flight = max(self.max_in_flight, self._in_flight)
        try:
            time.sleep(self.delay)
            return super().get(key)
        finally:
            with self._lock:
                self._in_flight -= 1


class OpsTransportTest(unittest.TestCase):
    """What a sync must guarantee, without a real bucket."""

    def setUp(self) -> None:
        self.bucket = FakeBucket()
        self.home = tmp_vault()
        self.index = self.home.index
        self.transport = sync_ops.OpsTransport(
            self.bucket, prefix="sync/", vault_id="vault-1", client_id="phone"
        )
        self.phone = journal.client_id("vault-1", base=None)  # not used: fixed ids below

    def tearDown(self) -> None:
        self.home.close()

    # ------------------------------------------------------------------ push
    def test_push_publishes_pending_ops_once(self) -> None:
        journal.record(self.index, "put", "a.md", client="phone", payload={"blob_id": "b1", "size": 1})
        journal.record(self.index, "put", "b.md", client="phone", payload={"blob_id": "b2", "size": 1})

        first = self.transport.push(self.index)
        self.assertEqual(first["pushed"], 2)
        self.assertEqual(first["failed"], 0)
        self.assertIsNotNone(self.bucket.get("sync/ops/phone/000001.json"))
        self.assertIsNotNone(self.bucket.get("sync/ops/phone/HEAD"))

        second = self.transport.push(self.index)
        self.assertEqual(second["pushed"], 0, "an op is never pushed twice")

    def test_a_blob_already_in_the_bucket_is_not_a_failure(self) -> None:
        """A 412 on an existing blob is success — the legacy mirror leaves every blob behind."""
        bucket = _PreconditionBucket()
        blob = Path(tempfile.mkdtemp()) / "b1.enc"
        blob.write_bytes(b"ciphertext")
        bucket.objects["sync/files/b1/b1.enc"] = b"ciphertext"  # already there
        transport = sync_ops.OpsTransport(
            bucket, prefix="sync/", vault_id="vault-1", client_id="phone",
            blob_path=lambda _blob_id: blob,
        )
        journal.record(
            self.index, "put", "a.md", client="phone", payload={"blob_id": "b1", "size": 1}
        )

        result = transport.push(self.index)

        self.assertEqual(result["failed"], 0)
        self.assertEqual(result["pushed"], 1)
        self.assertEqual(len(journal.pending(self.index)), 0, "the op must be marked published")

    def test_max_ops_publishes_a_slice_and_leaves_the_rest(self) -> None:
        """A caller with a long backlog drives the push a few ops at a time."""
        for number in range(5):
            journal.record(
                self.index, "put", f"n{number}.md", client="phone",
                payload={"blob_id": f"b{number}", "size": 1},
            )

        first = self.transport.push(self.index, max_ops=2)

        self.assertEqual(first["pushed"], 2)
        self.assertEqual(len(journal.pending(self.index)), 3, "the rest waits for the next slice")
        second = self.transport.push(self.index, max_ops=2)
        self.assertEqual(second["pushed"], 2)
        self.assertEqual(len(journal.pending(self.index)), 1)

    def test_a_failed_put_leaves_the_op_unpublished(self) -> None:
        journal.record(self.index, "put", "a.md", client="phone", payload={"blob_id": "b1", "size": 1})
        self.bucket.fail_puts = 1

        result = self.transport.push(self.index)

        self.assertEqual(result["pushed"], 0)
        self.assertEqual(result["failed"], 1)
        self.assertEqual(len(journal.pending(self.index)), 1, "an unpushed op must stay queued")

        retry = self.transport.push(self.index)
        self.assertEqual(retry["pushed"], 1)

    def test_the_pushed_object_carries_the_vault_id(self) -> None:
        journal.record(self.index, "put", "a.md", client="phone", payload={"blob_id": "b1", "size": 1})
        self.transport.push(self.index)
        raw = self.bucket.get("sync/ops/phone/000001.json")
        self.assertIsNotNone(raw)
        body = json.loads(raw)
        self.assertEqual(body["vault_id"], "vault-1")

    def test_a_metadata_only_push_does_not_list_the_blob_folder(self) -> None:
        """A page of bookmark ops never asks the bucket for its blobs."""
        for number in range(30):
            journal.record(
                self.index,
                "bookmark",
                f"bookmark-{number}.md",
                client="phone",
                payload={"url": f"https://example.com/{number}", "title": f"n{number}"},
            )
        bucket = _RecordingBucket(self.bucket)
        transport = sync_ops.OpsTransport(
            bucket, prefix="sync/", vault_id="vault-1", client_id="phone"
        )

        result = transport.push(self.index)

        self.assertEqual(result["pushed"], 30)
        self.assertNotIn("sync/files/", bucket.list_calls)

    def test_remote_clients_uses_prefix_listing_without_listing_keys(self) -> None:
        """Client ids come from CommonPrefixes, not from a full listing of every op."""
        self.bucket.objects["sync/ops/desktop/000001.json"] = b"{}"
        self.bucket.objects["sync/ops/phone/HEAD"] = b"{}"
        self.bucket.objects["sync/files/aa/x.enc"] = b"x"
        bucket = _RecordingBucket(self.bucket)
        transport = sync_ops.OpsTransport(
            bucket, prefix="sync/", vault_id="vault-1", client_id="phone"
        )

        self.assertEqual(transport.remote_clients(), ["desktop", "phone"])
        self.assertEqual(bucket.list_calls, [], "list_prefixes replaces the key listing")

    def test_remote_clients_falls_back_for_a_client_without_list_prefixes(self) -> None:
        """An old/fake client that cannot list prefixes keeps using the full listing."""

        class _NoPrefixBucket(FakeBucket):
            list_prefixes = None

        self.bucket.objects["sync/ops/desktop/000001.json"] = b"{}"
        bucket = _NoPrefixBucket()
        bucket.objects = self.bucket.objects
        transport = sync_ops.OpsTransport(
            bucket, prefix="sync/", vault_id="vault-1", client_id="phone"
        )

        self.assertEqual(transport.remote_clients(), ["desktop"])

    def test_a_restored_index_does_not_replay_the_bucket_history(self) -> None:
        """Restoring adopts a peer's index: its ops are already local (journal_out), not "unseen".

        Without this the pull re-fetched the whole history one object at a time and the window
        answered «فرستادن تغییرها ناتمام ماند» after a slice that moved nothing.
        """
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            for number in range(3):
                journal.record(
                    other.index, "put", f"n{number}.md", client="desktop",
                    payload={"blob_id": f"bd{number}", "size": 1},
                )
            desktop.push(other.index)

            # The restore adopted that index: the same three ops sit in journal_out, published.
            published: list[str] = []
            for number in range(3):
                op = journal.record(
                    self.index, "put", f"n{number}.md", client="desktop",
                    payload={"blob_id": f"bd{number}", "size": 1},
                )
                published.append(str(op["op_id"]))
            journal.mark_published(self.index, published)

            counting = _CountingBucket(self.bucket)
            transport = sync_ops.OpsTransport(
                counting, prefix="sync/", vault_id="vault-1", client_id="phone"
            )
            result = transport.pull(self.index)

            self.assertEqual(result["duplicates"], 0, "the history must not be fetched again")
            self.assertEqual(result["applied"], 0)
            self.assertEqual(counting.gets, 0, "not even one op object is read")
        finally:
            other.close()

    def test_push_and_pull_report_progress(self) -> None:
        """The transport narrates ``(phase, done, total)`` so a UI can draw a real bar."""
        events: list[tuple[str, int, int]] = []
        transport = sync_ops.OpsTransport(
            self.bucket,
            prefix="sync/",
            vault_id="vault-1",
            client_id="phone",
            progress=lambda phase, done, total: events.append((phase, done, total)),
        )
        for number in range(3):
            journal.record(
                self.index, "put", f"n{number}.md", client="phone",
                payload={"blob_id": f"b{number}", "size": 1},
            )

        transport.push(self.index, max_ops=3)

        pushes = [event for event in events if event[0] == "push"]
        self.assertTrue(pushes, "a push must report progress")
        self.assertEqual(pushes[-1][1], 3, "every op of the slice is counted")
        self.assertEqual(pushes[-1][2], 3, "the denominator is the slice size")
        self.assertEqual(
            [done for _phase, done, _total in pushes],
            sorted(done for _phase, done, _total in pushes),
            "progress never goes backwards",
        )

        other = tmp_vault()
        try:
            events.clear()
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            for number in range(2):
                journal.record(
                    other.index, "put", f"p{number}.md", client="desktop",
                    payload={"blob_id": f"bp{number}", "size": 1},
                )
            desktop.push(other.index)

            transport.pull(self.index)

            pulls = [event for event in events if event[0] == "pull"]
            self.assertTrue(pulls, "a pull must report progress")
            self.assertEqual(pulls[0], ("pull", 0, 2), "the bar starts with a real denominator")
            self.assertEqual(pulls[-1][1], 2)
            self.assertEqual(pulls[-1][2], 2)
        finally:
            other.close()

    # ------------------------------------------------------------------ pull
    def test_pull_in_slices_says_when_there_is_more(self) -> None:
        """A caller can keep the pull out of its event loop: each call applies a slice."""
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            for number in range(3):
                journal.record(
                    other.index, "put", f"n{number}.md", client="desktop",
                    payload={"blob_id": f"bd{number}", "size": 1},
                )
            desktop.push(other.index)

            first = self.transport.pull(self.index, max_ops=2)
            self.assertEqual(first["applied"], 2)
            self.assertTrue(first["more"], "one op is still waiting")

            second = self.transport.pull(self.index, max_ops=2)
            self.assertEqual(second["applied"], 1)
            self.assertFalse(second["more"])
        finally:
            other.close()

    def test_pull_applies_the_other_clients_ops(self) -> None:
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            journal.record(
                other.index, "put", "note.md", client="desktop", payload={"blob_id": "bd", "size": 5}
            )
            desktop.push(other.index)

            result = self.transport.pull(self.index)

            self.assertEqual(result["applied"], 1)
            self.assertEqual(result["conflicts"], 0)
            row = self.index.get_file("note.md")
            self.assertIsNotNone(row)
            self.assertEqual(row["blob_id"], "bd")

            again = self.transport.pull(self.index)
            self.assertEqual(again["applied"], 0, "a second pull is a no-op")
            self.assertEqual(again["duplicates"], 0)
        finally:
            other.close()

    def test_pull_stops_at_a_gap(self) -> None:
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            for number in range(1, 4):
                journal.record(
                    other.index,
                    "put",
                    f"n{number}.md",
                    client="desktop",
                    payload={"blob_id": f"b{number}", "size": 1},
                )
            desktop.push(other.index)
            self.bucket.delete("sync/ops/desktop/000002.json")

            result = self.transport.pull(self.index)

            self.assertEqual(result["applied"], 1, "only the op before the hole may be applied")
            self.assertEqual(result["gaps"][0]["client"], "desktop")
            self.assertEqual(result["gaps"][0]["missing"], [2])
            self.assertIsNone(self.index.get_file("n2.md"))
            self.assertIsNone(self.index.get_file("n3.md"))

            # The missing object arrives (a retried push) → the rest applies.
            self.bucket.objects["sync/ops/desktop/000002.json"] = json.dumps(
                {
                    "op_id": "desktop-000002",
                    "client": "desktop",
                    "seq": 2,
                    "ts": journal.now_ms(),
                    "kind": "put",
                    "path": "n2.md",
                    "base_rev": 0,
                    "rev": 1,
                    "payload": {"blob_id": "b2", "size": 1},
                    "vault_id": "vault-1",
                },
                ensure_ascii=False,
            ).encode("utf-8")
            healed = self.transport.pull(self.index)
            self.assertEqual(healed["applied"], 2)
            self.assertIsNotNone(self.index.get_file("n3.md"))
        finally:
            other.close()

    def test_pull_starts_at_a_restored_clients_first_published_op(self) -> None:
        """A device restored from another device's index numbers from the counter it inherited.

        Its first op can be 7030 with nothing below it, and that base is not a gap: insisting on op
        1 would drop every op that device ever writes.
        """
        for seq in (7030, 7031):
            self.bucket.objects[f"sync/ops/restored/{seq:06d}.json"] = json.dumps(
                {
                    "op_id": f"restored-{seq:06d}",
                    "client": "restored",
                    "seq": seq,
                    "ts": journal.now_ms(),
                    "kind": "put",
                    "path": f"n{seq}.md",
                    "base_rev": 0,
                    "rev": 1,
                    "payload": {"blob_id": f"b{seq}", "size": 1},
                    "vault_id": "vault-1",
                },
                ensure_ascii=False,
            ).encode("utf-8")

        result = self.transport.pull(self.index)

        self.assertEqual(result["gaps"], [], "the stream's base is not a hole")
        self.assertEqual(result["applied"], 2)
        self.assertIsNotNone(self.index.get_file("n7031.md"))

    def test_a_partial_pull_after_the_cursor_reads_head_instead_of_listing(self) -> None:
        """With a cursor and a healthy HEAD, no per-client key listing is needed."""
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            for number in range(1, 4):
                journal.record(
                    other.index,
                    "put",
                    f"n{number}.md",
                    client="desktop",
                    payload={"blob_id": f"b{number}", "size": 1},
                )
            desktop.push(other.index)
            self.assertEqual(self.transport.pull(self.index, max_ops=1)["applied"], 1)

            bucket = _RecordingBucket(self.bucket)
            transport = sync_ops.OpsTransport(
                bucket, prefix="sync/", vault_id="vault-1", client_id="phone"
            )
            result = transport.pull(self.index, max_ops=1)

            self.assertEqual(result["applied"], 1, "op 2 is the next contiguous op")
            self.assertTrue(result["more"], "op 3 is still waiting")
            self.assertEqual(bucket.list_calls, [], "a healthy HEAD replaces every listing")
            self.assertEqual(
                bucket.gets.count("sync/ops/desktop/HEAD"), 1, "HEAD is read once per pull"
            )
        finally:
            other.close()

    def test_a_pull_fetches_the_slice_in_parallel(self) -> None:
        """The independent op reads overlap instead of running one after the other."""
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            for number in range(8):
                journal.record(
                    other.index,
                    "put",
                    f"n{number}.md",
                    client="desktop",
                    payload={"blob_id": f"b{number}", "size": 1},
                )
            desktop.push(other.index)

            bucket = _SlowBucket(self.bucket)
            transport = sync_ops.OpsTransport(
                bucket, prefix="sync/", vault_id="vault-1", client_id="phone"
            )
            result = transport.pull(self.index)

            self.assertEqual(result["applied"], 8)
            self.assertGreaterEqual(
                bucket.max_in_flight, 2, "op reads overlap instead of fetching one at a time"
            )
        finally:
            other.close()

    def test_a_pull_without_a_head_falls_back_to_listing_after_the_cursor(self) -> None:
        """A peer with a cursor but no HEAD is read through the old listing path."""
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            for number in range(1, 4):
                journal.record(
                    other.index,
                    "put",
                    f"n{number}.md",
                    client="desktop",
                    payload={"blob_id": f"b{number}", "size": 1},
                )
            desktop.push(other.index)
            self.assertEqual(self.transport.pull(self.index, max_ops=1)["applied"], 1)
            self.bucket.delete("sync/ops/desktop/HEAD")

            bucket = _RecordingBucket(self.bucket)
            transport = sync_ops.OpsTransport(
                bucket, prefix="sync/", vault_id="vault-1", client_id="phone"
            )
            result = transport.pull(self.index)

            self.assertEqual(result["applied"], 2, "the fallback listing finds the remaining ops")
            self.assertEqual(result["gaps"], [])
            self.assertIn("sync/ops/desktop/", bucket.list_calls)
            self.assertIsNotNone(self.index.get_file("n3.md"))
        finally:
            other.close()

    def test_a_head_without_a_sequence_falls_back_to_listing(self) -> None:
        """A HEAD carrying no ``seq`` is unusable; the peer's objects are listed instead."""
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            for number in range(1, 4):
                journal.record(
                    other.index,
                    "put",
                    f"n{number}.md",
                    client="desktop",
                    payload={"blob_id": f"b{number}", "size": 1},
                )
            desktop.push(other.index)
            self.assertEqual(self.transport.pull(self.index, max_ops=1)["applied"], 1)
            self.bucket.objects["sync/ops/desktop/HEAD"] = json.dumps(
                {"client": "desktop", "vault_id": "vault-1"}
            ).encode("utf-8")

            bucket = _RecordingBucket(self.bucket)
            transport = sync_ops.OpsTransport(
                bucket, prefix="sync/", vault_id="vault-1", client_id="phone"
            )
            result = transport.pull(self.index)

            self.assertEqual(result["applied"], 2, "the fallback listing finds the remaining ops")
            self.assertIn("sync/ops/desktop/", bucket.list_calls)
            self.assertIsNotNone(self.index.get_file("n3.md"))
        finally:
            other.close()

    def test_a_stale_head_is_only_a_guide(self) -> None:
        """A HEAD behind the real stream delays the unseen tail; it never skips or corrupts it."""
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            for number in range(1, 4):
                journal.record(
                    other.index,
                    "put",
                    f"n{number}.md",
                    client="desktop",
                    payload={"blob_id": f"b{number}", "size": 1},
                )
            desktop.push(other.index)
            self.assertEqual(self.transport.pull(self.index, max_ops=1)["applied"], 1)

            # HEAD now claims only two ops exist, while op 3 is still in the bucket.
            self.bucket.objects["sync/ops/desktop/HEAD"] = json.dumps(
                {"client": "desktop", "seq": 2, "vault_id": "vault-1", "at": journal.now_ms()}
            ).encode("utf-8")

            first = self.transport.pull(self.index)

            self.assertEqual(first["applied"], 1, "only op 2 is inside the HEAD's range")
            self.assertFalse(first["more"])
            self.assertIsNone(self.index.get_file("n3.md"), "op 3 is not listed while HEAD says 2")

            second = self.transport.pull(self.index)

            self.assertEqual(second["applied"], 0)
            self.assertIsNone(self.index.get_file("n3.md"), "op 3 stays blocked until HEAD moves")
        finally:
            other.close()

    def test_an_op_whose_blob_is_gone_is_skipped_not_a_stall(self) -> None:
        """One lost blob must not freeze the rest of that client's stream for good."""
        directory = Path(tempfile.mkdtemp())
        transport = sync_ops.OpsTransport(
            self.bucket,
            prefix="sync/",
            vault_id="vault-1",
            client_id="phone",
            blob_path=lambda blob_id: directory / f"{blob_id}.enc",
        )
        self.bucket.objects["sync/files/b1/b1.enc"] = b"one"
        self.bucket.objects["sync/files/b3/b3.enc"] = b"three"
        for seq, blob in ((1, "b1"), (2, "gone"), (3, "b3")):
            self.bucket.objects[f"sync/ops/desktop/{seq:06d}.json"] = json.dumps(
                {
                    "op_id": f"desktop-{seq:06d}",
                    "client": "desktop",
                    "seq": seq,
                    "ts": journal.now_ms(),
                    "kind": "put",
                    "path": f"n{seq}.md",
                    "base_rev": 0,
                    "rev": 1,
                    "payload": {"blob_id": blob, "size": 1},
                    "vault_id": "vault-1",
                },
                ensure_ascii=False,
            ).encode("utf-8")

        result = transport.pull(self.index)

        self.assertEqual(result["skipped"], [{"client": "desktop", "seq": 2, "blob": "gone"}])
        self.assertEqual(result["applied"], 2, "the ops after the lost content still apply")
        self.assertIsNotNone(self.index.get_file("n3.md"))

    def test_a_foreign_vault_is_refused(self) -> None:
        self.bucket.objects["sync/ops/desktop/000001.json"] = json.dumps(
            {
                "op_id": "desktop-000001",
                "client": "desktop",
                "seq": 1,
                "ts": 1,
                "kind": "put",
                "path": "x.md",
                "base_rev": 0,
                "rev": 1,
                "payload": {"blob_id": "bx", "size": 1},
                "vault_id": "another-vault",
            }
        ).encode("utf-8")
        with self.assertRaises(SyncError):
            self.transport.pull(self.index)
        self.assertIsNone(self.index.get_file("x.md"))

    # ------------------------------------------------------------------ together
    def test_two_clients_exchange_edits_and_one_conflict(self) -> None:
        other = tmp_vault()
        try:
            desktop = sync_ops.OpsTransport(
                self.bucket, prefix="sync/", vault_id="vault-1", client_id="desktop"
            )
            # Both start from the same file, revision 1.
            for index in (self.index, other.index):
                index.upsert_file("shared.md", blob_id="base", size=4)
                index.conn.execute("UPDATE files SET rev=1 WHERE logical_path='shared.md'")
                index.conn.commit()

            # Offline: both edit it, and each adds one note of its own. A local edit writes the row
            # and records the op on top of the revision both sides had (phase 3 wires this).
            for index, client, blob in (
                (self.index, "phone", "from-phone"),
                (other.index, "desktop", "from-desktop"),
            ):
                index.upsert_file("shared.md", blob_id=blob, size=9)
                index.conn.execute("UPDATE files SET rev=rev+1 WHERE logical_path='shared.md'")
                index.conn.commit()
                journal.record(
                    index,
                    "put",
                    "shared.md",
                    client=client,
                    payload={"blob_id": blob, "size": 9},
                    base_rev=1,
                )
            journal.record(
                self.index, "put", "phone.md", client="phone", payload={"blob_id": "p1", "size": 1}
            )
            journal.record(
                other.index, "put", "desk.md", client="desktop", payload={"blob_id": "d1", "size": 1}
            )

            self.transport.push(self.index)
            desktop.push(other.index)
            phone_pull = self.transport.pull(self.index)
            desktop_pull = desktop.pull(other.index)

            self.assertEqual(phone_pull["applied"], 1, "the desktop's new file lands on the phone")
            self.assertEqual(phone_pull["conflicts"], 1, "the shared edit is a question, not a choice")
            self.assertEqual(desktop_pull["applied"], 1)
            self.assertEqual(desktop_pull["conflicts"], 1)
            self.assertIsNotNone(self.index.get_file("desk.md"))
            self.assertIsNotNone(other.index.get_file("phone.md"))
        finally:
            other.close()


class BlobTransferTest(unittest.TestCase):
    """Content travels with the op that names it — an op alone is not a readable file."""

    def setUp(self) -> None:
        self.bucket = FakeBucket()
        self.a_home = tmp_vault()
        self.b_home = tmp_vault()
        self.a_dir = tempfile.mkdtemp(prefix="blobs-a-")
        self.b_dir = tempfile.mkdtemp(prefix="blobs-b-")

    def tearDown(self) -> None:
        self.a_home.close()
        self.b_home.close()

    def _path(self, directory):
        return lambda blob_id: Path(directory) / f"{blob_id}.enc"

    def _transport(self, home, client, directory):
        return sync_ops.OpsTransport(
            self.bucket,
            prefix="sync/",
            vault_id="vault-1",
            client_id=client,
            blob_path=self._path(directory),
        )

    def test_push_uploads_the_blob_before_the_op(self) -> None:
        blob = Path(self.a_dir) / "deadbeef.enc"
        blob.write_bytes(b"payload!")
        journal.record(
            self.a_home.index,
            "put",
            "note.md",
            client="a",
            payload={"blob_id": "deadbeef", "size": 8},
        )

        self._transport(self.a_home, "a", self.a_dir).push(self.a_home.index)

        self.assertEqual(self.bucket.get("sync/files/de/deadbeef.enc"), b"payload!")
        self.assertIsNotNone(self.bucket.get("sync/ops/a/000001.json"))

    def test_pull_writes_the_blob_next_to_the_row(self) -> None:
        blob = Path(self.a_dir) / "cafebabe.enc"
        blob.write_bytes(b"content")
        journal.record(
            self.a_home.index,
            "put",
            "note.md",
            client="a",
            payload={"blob_id": "cafebabe", "size": 7},
        )
        self._transport(self.a_home, "a", self.a_dir).push(self.a_home.index)

        self._transport(self.b_home, "b", self.b_dir).pull(self.b_home.index)

        self.assertEqual((Path(self.b_dir) / "cafebabe.enc").read_bytes(), b"content")
        self.assertIsNotNone(self.b_home.index.get_file("note.md"))

    def test_an_op_whose_blob_is_missing_is_skipped_and_reported(self) -> None:
        """A published op whose blob is gone cannot be applied — and must not freeze the stream."""
        journal.record(
            self.b_home.index,
            "put",
            "other.md",
            client="a",
            payload={"blob_id": "00112233", "size": 3},
        )
        # The op is in the bucket, its blob is not (a crashed upload).
        self.bucket.objects["sync/ops/a/000001.json"] = json.dumps(
            {
                "op_id": "a-000001",
                "client": "a",
                "seq": 1,
                "ts": 1,
                "kind": "put",
                "path": "note.md",
                "base_rev": 0,
                "rev": 1,
                "payload": {"blob_id": "00112233", "size": 3},
                "vault_id": "vault-1",
            }
        ).encode("utf-8")

        result = self._transport(self.a_home, "b", self.b_dir).pull(self.a_home.index)

        self.assertEqual(result["applied"], 0)
        self.assertIsNone(self.a_home.index.get_file("note.md"))
        self.assertEqual(
            [entry["seq"] for entry in result["skipped"]], [1], "the caller is told what was lost"
        )


if __name__ == "__main__":
    unittest.main()
