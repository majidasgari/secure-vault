"""Background auto-sync scheduler for multi-writer (``journal``) vaults.

Runs on a daemon thread attached to the headless daemon (or any caller that creates it):
- Periodic pull/push every ``interval_seconds`` to stay current with remote peers.
- Debounced push/sync ``debounce_seconds`` after a local write (coalescing bursts).
- Exponential backoff on consecutive errors, capped at ``max_backoff_seconds``.

Skips quietly when disabled, locked, not in ``journal`` mode, or when S3 is unconfigured.
"""

from __future__ import annotations

import logging
import threading
import time
from typing import Any

from ..util import now_ms

LOG = logging.getLogger(__name__)


class AutoSyncScheduler:
    """Periodic + debounced background runner over ``session.journal_sync_job()``."""

    def __init__(
        self,
        session: Any,
        *,
        enabled: bool = True,
        interval_seconds: float = 45.0,
        debounce_seconds: float = 3.0,
        max_backoff_seconds: float = 300.0,
    ) -> None:
        self.session = session
        self._lock = threading.Lock()
        self._cond = threading.Condition(self._lock)
        self._stop = False
        self._thread: threading.Thread | None = None

        self._enabled = bool(enabled)
        self._interval_seconds = max(5.0, float(interval_seconds))
        self._debounce_seconds = max(0.2, float(debounce_seconds))
        self._max_backoff_seconds = max(self._interval_seconds, float(max_backoff_seconds))

        self._dirty = False
        self._dirty_deadline: float | None = None
        self._force_now = False
        self._next_periodic = 0.0

        self._last_run_at: int | None = None
        self._last_ok_at: int | None = None
        self._last_error: str | None = None
        self._consecutive_errors = 0
        self._last_result: dict[str, Any] = {}

    # ------------------------------------------------------------------ lifecycle
    def start(self) -> None:
        """Start the scheduler thread (idempotent)."""
        with self._cond:
            if self._thread is not None and self._thread.is_alive():
                return
            self._stop = False
            self._next_periodic = time.monotonic() + self._interval_seconds
            self._thread = threading.Thread(
                target=self._loop, name="vault-auto-sync", daemon=True
            )
            self._thread.start()
        LOG.info(
            "auto-sync started (enabled=%s interval=%.1fs debounce=%.1fs)",
            self._enabled,
            self._interval_seconds,
            self._debounce_seconds,
        )

    def stop(self, timeout: float = 3.0) -> None:
        """Stop the scheduler thread cleanly."""
        with self._cond:
            self._stop = True
            thread = self._thread
            self._cond.notify_all()
        if thread is not None and thread is not threading.current_thread():
            thread.join(timeout=timeout)
        with self._cond:
            self._thread = None

    # ------------------------------------------------------------------ signals
    def notify_dirty(self) -> None:
        """Mark local state dirty and schedule a debounced sync."""
        with self._cond:
            if not self._enabled:
                return
            self._dirty = True
            self._dirty_deadline = time.monotonic() + self._debounce_seconds
            self._cond.notify_all()

    def trigger_now(self) -> None:
        """Wake the scheduler immediately and reset error backoff."""
        with self._cond:
            self._force_now = True
            self._consecutive_errors = 0
            self._cond.notify_all()

    def configure(
        self,
        *,
        enabled: bool | None = None,
        interval_seconds: float | None = None,
        debounce_seconds: float | None = None,
    ) -> dict[str, Any]:
        """Update scheduler parameters live and wake the loop."""
        with self._cond:
            if enabled is not None:
                self._enabled = bool(enabled)
            if interval_seconds is not None:
                self._interval_seconds = max(5.0, float(interval_seconds))
                self._max_backoff_seconds = max(
                    self._interval_seconds, self._max_backoff_seconds
                )
            if debounce_seconds is not None:
                self._debounce_seconds = max(0.2, float(debounce_seconds))
            self._next_periodic = time.monotonic() + self._interval_seconds
            self._cond.notify_all()
        return self.status()

    def status(self) -> dict[str, Any]:
        """Return a JSON-serializable snapshot of scheduler state."""
        with self._lock:
            running = bool(self._thread is not None and self._thread.is_alive())
            return {
                "enabled": self._enabled,
                "running": running,
                "interval_seconds": self._interval_seconds,
                "debounce_seconds": self._debounce_seconds,
                "dirty": self._dirty,
                "last_run_at": self._last_run_at,
                "last_ok_at": self._last_ok_at,
                "last_error": self._last_error,
                "consecutive_errors": self._consecutive_errors,
                "last_result": dict(self._last_result),
            }

    # ------------------------------------------------------------------ worker
    def _current_backoff(self) -> float:
        """Return current sleep interval accounting for consecutive errors."""
        if self._consecutive_errors <= 0:
            return self._interval_seconds
        factor = 2 ** min(self._consecutive_errors, 10)
        return min(self._interval_seconds * factor, self._max_backoff_seconds)

    def _can_sync(self) -> bool:
        """True when the session is unlocked, in journal mode, and S3-configured."""
        if getattr(self.session, "is_locked", True):
            return False
        if getattr(self.session, "sync_mode", lambda: "legacy")() != "journal":
            return False
        try:
            from .s3 import S3Config  # noqa: PLC0415

            return bool(S3Config.from_session(self.session).configured)
        except Exception:  # noqa: BLE001 - config check must never crash the loop
            return False

    def _run_once(self) -> None:
        """Run one journal sync job cycle and record counters/errors."""
        job = self.session.journal_sync_job()
        job.start()
        while job.running:
            with self._cond:
                if self._stop:
                    job.cancel()
                    return
                self._cond.wait(timeout=0.1)
        state = job.status() or {}
        err = state.get("error")
        ts = now_ms()
        with self._cond:
            self._last_run_at = ts
            self._last_result = {
                "pushed": int(state.get("pushed") or 0),
                "push_failed": int(state.get("push_failed") or 0),
                "applied": int(state.get("applied") or 0),
                "duplicates": int(state.get("duplicates") or 0),
                "conflicts": int(state.get("conflicts") or 0),
                "pending": state.get("pending"),
                "cancelled": bool(state.get("cancelled")),
            }
            if err:
                self._last_error = str(err)
                self._consecutive_errors += 1
            else:
                self._last_error = None
                self._last_ok_at = ts
                self._consecutive_errors = 0
                if not state.get("pending"):
                    self._dirty = False

    def _loop(self) -> None:
        """Main wait/trigger loop using a Condition (no busy waiting)."""
        while True:
            with self._cond:
                if self._stop:
                    return
                now = time.monotonic()
                if not self._enabled and not self._force_now:
                    self._cond.wait(timeout=5.0)
                    continue
                if self._force_now:
                    self._force_now = False
                    self._dirty_deadline = None
                    self._next_periodic = now + self._interval_seconds
                    should_run = True
                elif self._dirty_deadline is not None and now >= self._dirty_deadline:
                    self._dirty_deadline = None
                    self._next_periodic = now + self._interval_seconds
                    should_run = True
                elif now >= self._next_periodic:
                    self._next_periodic = now + self._current_backoff()
                    should_run = True
                else:
                    wake = self._next_periodic
                    if self._dirty_deadline is not None and self._dirty_deadline < wake:
                        wake = self._dirty_deadline
                    timeout = max(0.05, wake - now)
                    self._cond.wait(timeout=timeout)
                    continue

            if not should_run:
                continue
            if not self._can_sync():
                continue
            try:
                self._run_once()
            except Exception as exc:  # noqa: BLE001 - never terminate the scheduler thread
                LOG.exception("auto-sync cycle failed")
                with self._cond:
                    self._last_run_at = now_ms()
                    self._last_error = f"{type(exc).__name__}: {exc}"
                    self._consecutive_errors += 1
                    self._next_periodic = time.monotonic() + self._current_backoff()


__all__ = ["AutoSyncScheduler"]
