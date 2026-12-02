"""The credential template is the contract between the phone and the desktop.

Both clients write the same body (`CredentialTemplate.kt` on Android); this test pins the desktop side
to what its own parser — and therefore the credential card, field search and the browser add-on — reads.
"""

from __future__ import annotations

import unittest

from vault.core.credentials import build_body, credential_path, parse_body


class CredentialTemplateTest(unittest.TestCase):
    def test_template_round_trips_through_the_parser(self) -> None:
        body = build_body(
            site="جیمیل",
            category="ایمیل",
            username="me@example.com",
            password="s3cret",
            url="https://mail.google.com",
            otp="otpauth://totp/x?secret=ABC",
        )
        fields = parse_body(body)
        self.assertEqual(fields["username"], "me@example.com")
        self.assertEqual(fields["password"], "s3cret")
        self.assertEqual(fields["url"], "https://mail.google.com")
        self.assertEqual(fields["otp"], "otpauth://totp/x?secret=ABC")
        self.assertEqual(fields["category"], "ایمیل")
        self.assertEqual(fields["site"], "جیمیل")
        self.assertLess(body.index("گذرواژه"), body.index("## یادداشت"))

    def test_empty_fields_are_omitted(self) -> None:
        body = build_body(site="بانک", username="u")
        self.assertNotIn("گذرواژه", body)
        self.assertNotIn("آدرس", body)
        self.assertEqual(parse_body(body)["username"], "u")

    def test_path_stays_under_the_credential_root(self) -> None:
        self.assertEqual(credential_path("جیمیل", "ایمیل"), "/رمزها/ایمیل/جیمیل.md")
        self.assertEqual(credential_path("بانک"), "/رمزها/عمومی/بانک.md")
        self.assertEqual(credential_path("a/b"), "/رمزها/عمومی/a-b.md")


class CredentialFieldDelimiterTest(unittest.TestCase):
    """A ``|`` is a field separator only in the meta line, never inside a value.

    A KeePass-generated password routinely contains a bar (``a|b|c``). Splitting every line on
    ``|`` cut such a password at the first bar, so the viewer showed a shorter secret that looked
    truncated — copying it handed out the wrong value too.
    """

    BODY = (
        "# نمونه\n\n"
        "سایت: example.com | دسته: ایمیل\n\n"
        "نام کاربری: me@example.com\n"
        "گذرواژه: alp|ha|bravo\n"
        "آدرس: https://example.com/a|b\n"
    )

    def test_a_value_with_a_bar_is_not_truncated(self) -> None:
        from vault.core.credentials import parse_body

        parsed = parse_body(self.BODY)
        self.assertEqual(parsed["password"], "alp|ha|bravo")
        self.assertEqual(parsed["url"], "https://example.com/a|b")
        self.assertTrue(parsed["has_password"])

    def test_the_meta_line_still_splits_into_two_fields(self) -> None:
        from vault.core.credentials import parse_body

        parsed = parse_body(self.BODY)
        self.assertEqual(parsed["site"], "example.com")
        self.assertEqual(parsed["category"], "ایمیل")

    def test_a_second_field_on_a_value_line_still_splits(self) -> None:
        from vault.core.credentials import parse_body

        parsed = parse_body("گذرواژه: p@ss | نام کاربری: u\n")
        self.assertEqual(parsed["password"], "p@ss")
        self.assertEqual(parsed["username"], "u")

    def test_colons_and_bars_survive_a_write_and_a_read(self) -> None:
        from vault.core.credentials import build_body, parse_body

        value = "a:b|c:d|e"
        parsed = parse_body(build_body(site="s", password=value))
        self.assertEqual(parsed["password"], value)

    def test_split_fields_only_breaks_before_a_known_label(self) -> None:
        from vault.core.credentials import split_fields

        self.assertEqual(split_fields("گذرواژه: a|b"), ["گذرواژه: a|b"])
        self.assertEqual(len(split_fields("سایت: x | دسته: y")), 2)
        self.assertEqual(len(split_fields("x | توضیح دلخواه: y")), 1)


if __name__ == "__main__":
    unittest.main()
