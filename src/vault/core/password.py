"""Random password generation.

The one place a secret is *invented*: :func:`generate_password` uses :mod:`secrets` (never
:mod:`random`), guarantees at least one character from every enabled class and shuffles the
result so the guaranteed characters are not stuck at fixed positions.

The symbol set deliberately leaves out ``|``, ``:``, quotes, backslash and spaces. A credential
body is line-based and the parser splits the meta line on ``|``; generating a character that the
*other* clients (the phone template, the browser add-on) may treat as a delimiter would produce a
password that looks fine here and stops early somewhere else. Everything else a site accepts is
fair game.
"""

from __future__ import annotations

import secrets

#: The length the form starts with: long enough for a generated secret, short for a site that
#: caps the field.
DEFAULT_LENGTH = 20
MIN_LENGTH = 8
MAX_LENGTH = 64

#: Character classes, one string per checkbox in the dialog.
LOWER = "abcdefghijklmnopqrstuvwxyz"
UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
DIGITS = "0123456789"
SYMBOLS = "!@#$%^&*()-_=+[]{}?.,~"

#: Characters that look alike in most fonts, dropped when the caller asks for a readable secret.
AMBIGUOUS = frozenset("Il1O0o")


def generate_password(
    length: int = DEFAULT_LENGTH,
    *,
    lower: bool = True,
    upper: bool = True,
    digits: bool = True,
    symbols: bool = True,
    readable: bool = False,
) -> str:
    """Return a random password of ``length`` characters using the enabled classes.

    Raises :class:`ValueError` when every class is disabled — a password with no alphabet is not
    something the caller should silently get as an empty string.
    """
    pools = [
        pool
        for enabled, pool in (
            (lower, LOWER),
            (upper, UPPER),
            (digits, DIGITS),
            (symbols, SYMBOLS),
        )
        if enabled
    ]
    if readable:
        pools = ["".join(char for char in pool if char not in AMBIGUOUS) for pool in pools]
    pools = [pool for pool in pools if pool]
    if not pools:
        raise ValueError("no_character_class")

    size = max(MIN_LENGTH, min(MAX_LENGTH, int(length)))
    alphabet = "".join(pools)
    chars = [secrets.choice(pool) for pool in pools]
    chars.extend(secrets.choice(alphabet) for _ in range(size - len(chars)))
    secrets.SystemRandom().shuffle(chars)
    return "".join(chars)


__all__ = [
    "AMBIGUOUS",
    "DEFAULT_LENGTH",
    "DIGITS",
    "LOWER",
    "MAX_LENGTH",
    "MIN_LENGTH",
    "SYMBOLS",
    "UPPER",
    "generate_password",
]
