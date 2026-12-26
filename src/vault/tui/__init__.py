"""Textual TUI for headless Secure Vault management."""

from __future__ import annotations

__all__ = ["VaultTUIApp", "run_tui"]


def __getattr__(name: str):
    if name in ("VaultTUIApp", "run_tui"):
        from .app import VaultTUIApp, run_tui  # noqa: PLC0415

        return VaultTUIApp if name == "VaultTUIApp" else run_tui
    raise AttributeError(name)
