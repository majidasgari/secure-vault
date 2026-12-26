"""Unit tests for AutoSyncScheduler and the session.py pending-ops logging fix."""

from __future__ import annotations

import os
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import MagicMock

from vault.api.service import ROLE_MCP, Service
from vault.core.auto_sync import AutoSyncScheduler
from vault.core.s3 import S3Config
from vault.core.session import VaultSession


class _FakeJob:
    def __init__(self, *, fail_times: int = 0, pushed: int = 1, applied: int = 0) -> None:
        self.calls = 0
        self.fail_times = fail_times
        self.pushed = pushed
        self.applied = applied
        self.running = False
        self._state: dict = {}
        self.event = threading.Event()

    def start(self) -> dict:
        self.calls += 1
        if self.calls <= self.fail_times:
            self._state = {"running": False, "error": "boom", "pending": 1}
        else:
            self._state = {
                "running": False,
                "error": None,
                "pushed": self.pushed,
                "applied": self.applied,
                "conflicts": 0,
                "pending": 0,
            }
        self.event.set()
        return dict(self._state)

    def cancel(self) -> dict:
        return dict(self._state)

    def status(self) -> dict:
        return dict(self._state)


class _FakeSession:
    def __init__(self, job: _FakeJob, *, locked: bool = False, mode: str = "journal") -> None:
        self.is_locked = locked
        self._mode = mode
        self._job = job

    def sync_mode(self) -> str:
        return self._mode

    def journal_sync_job(self) -> _FakeJob:
        return self._job


class AutoSyncTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="sv-autosync-test-")
        self._orig_env = {
            k: os.environ.get(k)
            for k in ("XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME", "XDG_RUNTIME_DIR")
        }
        base = Path(self._tmp.name)
        os.environ["XDG_CONFIG_HOME"] = str(base / "config")
        os.environ["XDG_DATA_HOME"] = str(base / "data")
        os.environ["XDG_STATE_HOME"] = str(base / "state")
        os.environ["XDG_RUNTIME_DIR"] = str(base / "run")

    def tearDown(self) -> None:
        for k, v in self._orig_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self._tmp.cleanup()

    def test_debounced_dirty_and_backoff_recovery(self) -> None:
        job = _FakeJob(fail_times=1, pushed=2, applied=1)
        session = _FakeSession(job)
        sched = AutoSyncScheduler(
            session, enabled=True, interval_seconds=60.0, debounce_seconds=0.25
        )
        orig_from_session = S3Config.from_session
        S3Config.from_session = staticmethod(
            lambda _s: S3Config(
                enabled=True,
                bucket="b",
                prefix="p",
                endpoint="https://s3.example.com",
                region="us-east-1",
                access_key="ak",
                secret_key="sk",
            )
        )
        try:
            sched.start()
            # First dirty burst triggers once after debounce.
            sched.notify_dirty()
            sched.notify_dirty()
            self.assertTrue(job.event.wait(timeout=3.0))
            time.sleep(0.1)
            st = sched.status()
            self.assertEqual(job.calls, 1)
            self.assertEqual(st["consecutive_errors"], 1)
            self.assertEqual(st["last_error"], "boom")

            # trigger_now resets backoff and succeeds.
            job.event.clear()
            sched.trigger_now()
            self.assertTrue(job.event.wait(timeout=3.0))
            time.sleep(0.1)
            st = sched.status()
            self.assertEqual(job.calls, 2)
            self.assertEqual(st["consecutive_errors"], 0)
            self.assertIsNone(st["last_error"])
            self.assertEqual(st["last_result"]["pushed"], 2)
        finally:
            sched.stop()
            S3Config.from_session = orig_from_session

    def test_skips_when_locked_or_legacy(self) -> None:
        job = _FakeJob()
        locked_sched = AutoSyncScheduler(
            _FakeSession(job, locked=True), interval_seconds=5.0, debounce_seconds=0.2
        )
        locked_sched.start()
        locked_sched.trigger_now()
        time.sleep(0.3)
        locked_sched.stop()
        self.assertEqual(job.calls, 0)

        legacy_sched = AutoSyncScheduler(
            _FakeSession(job, locked=False, mode="legacy"),
            interval_seconds=5.0,
            debounce_seconds=0.2,
        )
        legacy_sched.start()
        legacy_sched.trigger_now()
        time.sleep(0.3)
        legacy_sched.stop()
        self.assertEqual(job.calls, 0)

    def test_service_notifies_auto_sync_on_write(self) -> None:
        home = Path(self._tmp.name) / "vault"
        session = VaultSession.create(home, "test-pass-123")
        try:
            svc = Service(session)
            mock_sched = MagicMock()
            svc.attach_auto_sync(mock_sched)
            svc.dispatch(
                "vault.write_file",
                {"path": "/note.md", "content": "hello"},
                role=ROLE_MCP,
                session_id="t1",
            )
            mock_sched.notify_dirty.assert_called_once()
        finally:
            session.close()

    def test_sync_journal_slice_logging_pending_int(self) -> None:
        """Regression test: ``pending`` is an int, so slice logging must not call len(pending)."""
        home = Path(self._tmp.name) / "vault2"
        session = VaultSession.create(home, "test-pass-123")
        try:
            session.set_sync_mode("journal")
            meta = session._require_meta()
            meta.settings["sync"] = {
                "mode": "journal",
                "enabled": True,
                "bucket": "b",
                "prefix": "p",
                "endpoint": "https://s3.example.com",
                "region": "us-east-1",
            }
            meta.save()
            # Create two pending journal writes.
            session.write_file("/a.md", b"one", source="ui")
            session.write_file("/b.md", b"two", source="ui")
            self.assertGreaterEqual(session.pending_ops(), 2)

            fake_s3 = MagicMock()
            fake_s3.put_bytes.return_value = None
            fake_s3.head_object.return_value = None
            fake_s3.get_bytes.return_value = b""
            fake_s3.list_objects.return_value = []

            from vault.config import save_sync_config

            save_sync_config({"access_key": "ak", "secret_key": "sk"})
            # Passing max_ops=1 triggers the slice return path that used len(pending).
            result = session.sync_journal(client=fake_s3, max_ops=1)
            self.assertTrue(result["more"])
            self.assertIsInstance(result["pending"], int)
        finally:
            session.close()


if __name__ == "__main__":
    unittest.main()
