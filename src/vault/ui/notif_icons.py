"""Pick the desktop-notification icon for an activity kind (applied by the tray)."""

from __future__ import annotations

from pathlib import Path

#: Activity kind (plus "secret" for the secret-read notification) -> asset stem.
KIND_ICON_NAMES = {
    "read": "read",
    "write": "write",
    "delete": "delete",
    "move": "move",
    "mkdir": "mkdir",
    "list": "list",
    "search": "search",
    "secret": "secret",
}


def kind_icon(kind: str, *, assets_dir: Path | None = None) -> Path | None:
    """Return the SVG icon path for ``kind`` (None for an unknown/missing icon)."""
    name = KIND_ICON_NAMES.get(str(kind or "").strip())
    if not name:
        return None
    base = Path(assets_dir) if assets_dir is not None else _assets_dir()
    path = base / "notif" / f"{name}.svg"
    return path if path.is_file() else None


def _assets_dir() -> Path:
    from ..config import app_paths

    return app_paths().assets_dir
