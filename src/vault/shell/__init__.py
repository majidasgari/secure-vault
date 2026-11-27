"""The desktop shell: the web UI hosted in Qt, with no HTTP listener.

``VaultApplication`` builds :class:`~vault.shell.window.ShellWindow` instead of the widget
window when ``ui_mode == "shell"``. The page, the API and the events are the same objects the
standalone web server used; the transport is a custom scheme plus a QWebChannel bridge.
"""

from __future__ import annotations

from .bridge import VaultBridge
from .localapi import LocalAPI, LocalAuth, LocalEvents
from .scheme import install, register_scheme
from .window import ShellWindow, UrlGuard

__all__ = [
    "LocalAPI",
    "LocalAuth",
    "LocalEvents",
    "ShellWindow",
    "UrlGuard",
    "VaultBridge",
    "install",
    "register_scheme",
]
