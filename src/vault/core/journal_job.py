"""Run the lock-free journal sync on a worker thread.

The page's sync button used to drive ``session.sync_journal`` slices itself, and the page is
served by the same process that draws the window: every slice therefore blocked the GUI thread
for its whole S3 round-trip time. From Iran a request takes 2-3 s, so one 30-op slice froze the
window for a minute and a large first push froze it for tens of minutes — a window that stops
responding is what a user closes from Task Manager, which leaves no crash record at all (no WER
entry, no ``ui.json`` write, process gone; measured on 2026-11-28 and 2026-12-02).

This job owns the loop instead. The API starts it and returns immediately; the page polls
``vault.sync_status`` (already a quiet method, so polling writes no access-log rows) and only
reads counters. The work is the *same* ``session.sync_journal`` the desktop dialog runs, sliced
exactly as the page used to slice it.
"""

from __future__ import annotations

import logging
import threading
from typing import Any

LOG = logging.getLogger(__name__)

#: Operations per slice. Small enough that a cancel and the progress bar are responsive, large
#: enough that a normal vault syncs in a handful of round-trips.
DEFAULT_SLICE_OPS = 30

#: Safety net: a pull that keeps answering ``more`` must not spin forever on a worker thread.
MAX_SLICES = 10_000


class JournalSyncJob:
    """A background loop of journal-sync slices with pollable progress.

    The state dict is written by the worker and read (copied) by the API thread; only plain
    values live in it, and every key is present from :meth:`start` so a poll never has to guess.
    """

    def __init__(self, session: Any, *, slice_ops: int = DEFAULT_SLICE_OPS) -> None:
        """Bind the job to the session that owns the vault."""
        self.session = session
        self.slice_ops = max(1, int(slice_ops or DEFAULT_SLICE_OPS))
        self._thread: threading.Thread | None = None
        self._stop = threading.Event()
        self._guard = threading.Lock()
        self._state: dict[str, Any] = {}

    # ---------------------------------------------------------------------- public
    def start(self) -> dict[str, Any]:
        """Start the loop (a no-op while it runs) and return the fresh state."""
        with self._guard:
            if self._running():
                return self.status()
            self._stop.clear()
            self._state = {
                "running": True,
                "phase": "push",
                "done": 0,
                "total": 0,
                "slices": 0,
                "pushed": 0,
                "push_failed": 0,
                "applied": 0,
                "duplicates": 0,
                "conflicts": 0,
                "gaps": [],
                "pending": None,
                "more": True,
                "cancelled": False,
                "error": None,
            }
            self._thread = threading.Thread(
                target=self._run, name="vault-journal-job", daemon=True
            )
            self._thread.start()
        LOG.info("journal sync job started (slice=%d ops)", self.slice_ops)
        return self.status()

    def cancel(self) -> dict[str, Any]:
        """Ask the loop to stop after the slice already in flight."""
        self._stop.set()
        LOG.info("journal sync job cancel requested")
        return self.status()

    def stop(self, timeout: float = 3.0) -> None:
        """Ask the loop to stop and wait a moment (used by ``lock``/shutdown)."""
        thread = self._thread
        if thread is None:
            return
        self._stop.set()
        if thread is not threading.current_thread():
            thread.join(timeout=timeout)

    @property
    def running(self) -> bool:
        """True while the worker thread is alive."""
        return self._running()

    def status(self) -> dict[str, Any]:
        """Return a copy of the counters (``{}`` before the first run)."""
        state = dict(self._state)
        if state:
            state["running"] = self._running()
        return state

    # ---------------------------------------------------------------------- worker
    def _running(self) -> bool:
        """True while the worker thread is alive."""
        thread = self._thread
        return bool(thread is not None and thread.is_alive())

    def _report(self, phase: str, done: int, total: int) -> None:
        """Publish the transport's counters (called from the transport's own threads)."""
        try:
            self._state["phase"] = str(phase)
            self._state["done"] = int(done or 0)
            self._state["total"] = int(total or 0)
        except Exception:  # noqa: BLE001 - progress is decorative, never fatal
            pass

    def _run(self) -> None:
        """Push what is pending and apply the peers' ops, slice by slice."""
        try:
            for _ in range(MAX_SLICES):
                if self._stop.is_set():
                    self._state["cancelled"] = True
                    break
                result = (
                    self.session.sync_journal(max_ops=self.slice_ops, progress=self._report) or {}
                )
                self._state["slices"] = int(self._state.get("slices", 0)) + 1
                for key in ("pushed", "push_failed", "applied", "duplicates"):
                    self._state[key] = int(self._state.get(key, 0)) + int(result.get(key) or 0)
                self._state["conflicts"] = int(result.get("conflicts") or 0)
                self._state["pending"] = result.get("pending")
                self._state["more"] = bool(result.get("more"))
                gaps = list(result.get("gaps") or [])
                if gaps and isinstance(self._state.get("gaps"), list):
                    self._state["gaps"].extend(gaps)
                if not self._state["more"]:
                    break
            else:  # pragma: no cover - only a stuck peer transport can get here
                self._state["error"] = "sync_too_many_slices"
        except Exception as exc:  # noqa: BLE001 - the job reports, it never crashes the app
            LOG.exception("journal sync job failed")
            details = getattr(exc, "details", None)
            if isinstance(details, dict) and details:
                detail_text = ", ".join(
                    f"{key}={value}" for key, value in sorted(details.items())
                )
                self._state["error"] = f"{type(exc).__name__}: {exc} ({detail_text})"
            else:
                self._state["error"] = f"{type(exc).__name__}: {exc}"
        finally:
            self._state["running"] = False
            self._state["phase"] = "done"
            LOG.info(
                "journal sync job finished: sliced=%s pushed=%s applied=%s cancelled=%s error=%s",
                self._state.get("slices"),
                self._state.get("pushed"),
                self._state.get("applied"),
                self._state.get("cancelled"),
                self._state.get("error"),
            )


__all__ = ["DEFAULT_SLICE_OPS", "MAX_SLICES", "JournalSyncJob"]
