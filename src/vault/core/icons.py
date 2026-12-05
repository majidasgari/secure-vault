"""A site icon (favicon) label for a path (SPEC/01 §6, beside the emoji label).

A favicon is *public* artwork, unlike the entry it labels: the viewer fetches it from the site's
``/favicon.ico``, normalises it to a small PNG and stores it as a data URI in the plaintext
metadata row. It is a label, not content — the same rule as ``emoji``: visible while the vault is
locked and synced with the path.

The cap is deliberately small (96 KB decoded, 140 KB as a URI): a favicon belongs in the same row
as a name, and a huge image there would bloat every listing that renders the row.
"""

from __future__ import annotations

import base64
import binascii
from typing import Any

from ..errors import BadRequest

#: Decoded image bytes a label may carry.
MAX_BYTES = 96 * 1024

#: The encoded data URI cap (the base64 form is ~4/3 of the bytes plus the prefix).
MAX_URI = 140 * 1024

#: Image media types accepted from a client. The desktop viewer always writes PNG.
PREFIXES = (
    "data:image/png;base64,",
    "data:image/x-icon;base64,",
    "data:image/vnd.microsoft.icon;base64,",
    "data:image/jpeg;base64,",
    "data:image/webp;base64,",
)


def normalize(value: Any) -> str | None:
    """Validate ``value`` as an icon data URI and return it, or ``None`` to clear it.

    Raises:
        BadRequest: when the value is not a base64 ``data:image/…`` URI, or is too large.
    """
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    if len(text) > MAX_URI:
        raise BadRequest("icon_too_large", details={"max": MAX_URI})
    prefix = next((item for item in PREFIXES if text.startswith(item)), "")
    if not prefix:
        raise BadRequest("icon_invalid")
    encoded = text[len(prefix):]
    try:
        payload = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise BadRequest("icon_invalid") from exc
    if not payload:
        raise BadRequest("icon_invalid")
    if len(payload) > MAX_BYTES:
        raise BadRequest("icon_too_large", details={"max": MAX_BYTES})
    return text


__all__ = ["MAX_BYTES", "MAX_URI", "PREFIXES", "normalize"]
