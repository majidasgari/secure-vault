"""The page's journal sync runs off the GUI thread (``core/journal_job.py``).

The bug this covers: the page drove ``vault.sync_journal`` slices itself, and the page is served
by the process that draws the window — so every slice froze the GUI for its whole S3 round-trip
(2-3 s per request from Iran; 30 ops per slice) and a frozen window got force-closed, which leaves
no crash record at all. These tests pin the contract the page relies on: ``start`` returns at once,
counters accumulate until ``more`` is false, a failure is reported in ``error`` rather than raised,
``cancel`` stops after the slice in flight, and only the ``ui`` role may start the job.
"""

from __future__ import annotations

import threading
import time
import unittest

from vault.api.service import QUIET_METHODS, ROLE_MCP, ROLE_UI, Service
from vault.core.journal_job import JournalSyncJob
from vault.errors import SyncError


class _FakeSession:
    """A session stand-in that answers ``sync_journal`` with prepared slices."""

    def __init__(self, results: list[dict], *, delay: float = 0.0) -> None:
        """Store the slices to hand out (in order)."""
        self.results = list(results)
        self.calls: list[int | None] = []
        self.threads: list[str] = []
        self.delay = delay

    def sync_journal(self, *, max_ops: int | None = None, progress: object = None) -> dict:
        """Return the next prepared slice, recording the caller's thread."""
        self.calls.append(max_ops)
        self.threads.append(threading.current_thread().name)
        if self.delay:
            time.sleep(self.delay)
        if progress is not None:
            progress("push", len(self.calls), len(self.results))  # type: ignore[operator]
        return self.results.pop(0)


class JournalSyncJobTest(unittest.TestCase):
    """The worker loop, its counters and its failure path."""

    def _wait(self, job: JournalSyncJob, timeout: float = 5.0) -> None:
        """Join the job's worker and fail loudly when it never ends."""
        thread = job._thread
        self.assertIsNotNone(thread)
        thread.join(timeout)
        self.assertFalse(thread.is_alive(), "the job did not finish")

    def test_start_returns_before_the_work_finishes(self) -> None:
        session = _FakeSession([{"pushed": 1, "more": False}], delay=0.4)
        job = JournalSyncJob(session)
        started = job.start()
        self.assertTrue(started["running"])
        self.assertEqual(started["slices"], 0)
        self._wait(job)
        self.assertFalse(job.running)
        self.assertEqual(job.status()["pushed"], 1)

    def test_counters_accumulate_until_more_is_false(self) -> None:
        session = _FakeSession(
            [
                {"pushed": 30, "more": True},
                {"pushed": 12, "applied": 5, "conflicts": 2, "gaps": ["g1"], "more": False},
            ]
        )
        job = JournalSyncJob(session, slice_ops=30)
        job.start()
        self._wait(job)
        state = job.status()
        self.assertEqual(session.calls, [30, 30])
        self.assertEqual(state["slices"], 2)
        self.assertEqual(state["pushed"], 42)
        self.assertEqual(state["applied"], 5)
        self.assertEqual(state["conflicts"], 2)
        self.assertEqual(state["gaps"], ["g1"])
        self.assertIsNone(state["error"])
        self.assertFalse(state["running"])
        self.assertEqual(state["phase"], "done")

    def test_the_work_runs_on_a_worker_thread(self) -> None:
        session = _FakeSession([{"pushed": 1, "more": False}])
        job = JournalSyncJob(session)
        job.start()
        self._wait(job)
        self.assertNotEqual(session.threads[0], threading.current_thread().name)
        self.assertEqual(session.threads[0], "vault-journal-job")

    def test_a_failing_slice_is_reported_not_raised(self) -> None:
        class Boom(_FakeSession):
            def sync_journal(self, *, max_ops: int | None = None, progress: object = None) -> dict:
                raise RuntimeError("s3 down")

        job = JournalSyncJob(Boom([]))
        job.start()  # must not raise: the failure belongs in the counters
        self._wait(job)
        state = job.status()
        self.assertFalse(state["running"])
        self.assertIn("s3 down", str(state["error"]))

    def test_sync_error_details_are_reported_in_the_error(self) -> None:
        class DetailedFailure(_FakeSession):
            def sync_journal(self, *, max_ops: int | None = None, progress: object = None) -> dict:
                raise SyncError("s3_request_failed", details={"key": "k", "reason": "timed out"})

        job = JournalSyncJob(DetailedFailure([]))
        job.start()
        self._wait(job)
        self.assertEqual(
            job.status()["error"],
            "SyncError: s3_request_failed (key=k, reason=timed out)",
        )

    def test_cancel_stops_after_the_slice_in_flight(self) -> None:
        gate = threading.Event()

        class Slow(_FakeSession):
            def sync_journal(self, *, max_ops: int | None = None, progress: object = None) -> dict:
                gate.wait(2.0)
                return {"pushed": 1, "more": True}

        job = JournalSyncJob(Slow([]))
        job.start()
        job.cancel()
        gate.set()
        self._wait(job)
        state = job.status()
        self.assertTrue(state["cancelled"])
        self.assertFalse(state["running"])

    def test_start_while_running_is_a_no_op(self) -> None:
        gate = threading.Event()

        class Slow(_FakeSession):
            def sync_journal(self, *, max_ops: int | None = None, progress: object = None) -> dict:
                self.calls.append(max_ops)
                gate.wait(2.0)
                return {"pushed": 1, "more": False}

        session = Slow([])
        job = JournalSyncJob(session)
        job.start()
        first = job._thread
        job.start()
        self.assertIs(job._thread, first)
        gate.set()
        self._wait(job)
        self.assertEqual(len(session.calls), 1)


class JournalSyncRouteTest(unittest.TestCase):
    """The new route is the UI's door; the agent's synchronous call keeps working."""

    def test_start_is_ui_only(self) -> None:
        route = Service._ROUTES["vault.sync_journal_start"]
        self.assertEqual(set(route[1]), {ROLE_UI})

    def test_the_synchronous_call_stays_open_to_agents(self) -> None:
        route = Service._ROUTES["vault.sync_journal"]
        self.assertIn(ROLE_MCP, set(route[1]))

    def test_the_poll_the_page_uses_is_quiet(self) -> None:
        # The page polls sync_status every 700 ms; a logged poll would flood the access log.
        self.assertIn("vault.sync_status", QUIET_METHODS)


if __name__ == "__main__":  # pragma: no cover
    unittest.main()
