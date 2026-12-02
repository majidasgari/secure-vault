"""Random password generation (:mod:`vault.core.password`).

The properties that matter to a password manager: the requested length, at least one character
from every enabled class, no look-alike letters when asked, no value that a line-based body could
mis-read, and no use of the global ``random`` module.
"""

from __future__ import annotations

import string
import unittest
from unittest import mock

from vault.core import password as pw


class PasswordGeneratorTest(unittest.TestCase):
    def test_length_is_honoured(self) -> None:
        for length in (pw.MIN_LENGTH, 20, 33, pw.MAX_LENGTH):
            self.assertEqual(len(pw.generate_password(length)), length)

    def test_every_enabled_class_is_present(self) -> None:
        for _attempt in range(25):
            value = pw.generate_password(16)
            self.assertTrue(set(value) & set(pw.LOWER))
            self.assertTrue(set(value) & set(pw.UPPER))
            self.assertTrue(set(value) & set(pw.DIGITS))
            self.assertTrue(set(value) & set(pw.SYMBOLS))

    def test_a_disabled_class_never_appears(self) -> None:
        for _attempt in range(25):
            value = pw.generate_password(24, symbols=False, upper=False)
            self.assertTrue(set(value) <= set(pw.LOWER + pw.DIGITS))
            self.assertFalse(set(value) & set(pw.SYMBOLS))
            self.assertFalse(set(value) & set(pw.UPPER))

    def test_readable_drops_look_alikes(self) -> None:
        for _attempt in range(25):
            value = pw.generate_password(32, readable=True)
            self.assertFalse(set(value) & pw.AMBIGUOUS)

    def test_no_character_a_body_line_cannot_carry(self) -> None:
        """``|`` and ``:`` stay out: the body format and the other clients split on them."""
        forbidden = set("|:\\\"' \n\r\t")
        for _attempt in range(50):
            self.assertFalse(set(pw.generate_password(48)) & forbidden)

    def test_values_differ(self) -> None:
        values = {pw.generate_password(20) for _ in range(50)}
        self.assertEqual(len(values), 50)

    def test_no_character_class_is_an_error(self) -> None:
        with self.assertRaises(ValueError):
            pw.generate_password(
                20, lower=False, upper=False, digits=False, symbols=False
            )

    def test_length_is_clamped_to_the_supported_range(self) -> None:
        self.assertEqual(len(pw.generate_password(1)), pw.MIN_LENGTH)
        self.assertEqual(len(pw.generate_password(500)), pw.MAX_LENGTH)

    def test_each_class_is_a_valid_alphabet(self) -> None:
        self.assertTrue(set(pw.LOWER) <= set(string.ascii_lowercase))
        self.assertTrue(set(pw.UPPER) <= set(string.ascii_uppercase))
        self.assertTrue(set(pw.DIGITS) <= set(string.digits))

    def test_the_random_module_is_never_used(self) -> None:
        """A generated password must come from :mod:`secrets`, not the seedable PRNG."""
        with mock.patch("random.choice", side_effect=AssertionError("random.choice used")):
            with mock.patch("random.shuffle", side_effect=AssertionError("random.shuffle used")):
                self.assertTrue(pw.generate_password(20))


if __name__ == "__main__":
    unittest.main()
