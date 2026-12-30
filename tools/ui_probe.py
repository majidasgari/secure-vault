#!/usr/bin/env python3
"""Drive the real web UI in headless Chrome: breadcrumbs, dialogs, search, tags, mobile.

    ./.venv/bin/python tools/ui_probe.py [screenshot.png] [extra-test.js]
    PROBE_W=390 PROBE_H=844 ./.venv/bin/python tools/ui_probe.py /tmp/phone.png

Builds a throwaway vault in /tmp, starts the web server on a free port, and runs
``tools/ui_probe_driver.py`` (which needs the *system* python3 with ``websockets`` plus
``google-chrome-stable``) over the Chrome DevTools protocol. Not part of the unit suite: Max
tests the UI by hand, this is for agent verification and regression checks.
"""
from __future__ import annotations

import base64
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "src"))

from vault.api.service import Service  # noqa: E402
from vault.core.session import VaultSession  # noqa: E402
from vault.util import now_ms  # noqa: E402
from vault.web.server import WebServer  # noqa: E402

PASSWORD = "ui-probe-pass-123"
DRIVER = Path(__file__).with_name("ui_probe_driver.py")


_EDITOR_NOTE = (
    "# ادیتور بصری\n"
    "\n"
    "متن فارسی برای بررسی راست‌چین بودن، با **پررنگ** و `کد` درون‌خطی.\n"
    "\n"
    "An English paragraph that has to stay left to right.\n"
    "\n"
    "## فهرست\n"
    "\n"
    "- مورد نخست\n"
    "- مورد دوم\n"
    "\n"
    "### english list\n"
    "\n"
    "- english first item\n"
    "- english second item\n"
    "\n"
    "### کارها\n"
    "\n"
    "- [x] کار انجام‌شده\n"
    "- [ ] کار باقی‌مانده\n"
    "\n"
    "> نقل قول فارسی برای آزمایش بلوک نقل قول.\n"
    "\n"
    "| ستون اول | ستون دوم |\n"
    "| --- | --- |\n"
    "| خانه یک | خانه دو |\n"
    "\n"
    "| first | second |\n"
    "| --- | --- |\n"
    "| alpha | beta |\n"
    "\n"
    "```js\n"
    "const x = 1;\n"
    "console.log(x);\n"
    "```\n"
    "\n"
    "![نقطه](vault:/attachments/dot.png)\n"
)

def _sample_png(width: int = 320, height: int = 200) -> bytes:
    """A plain-colour PNG with a real size (stdlib only), so a thumbnail has something to scale."""
    import struct
    import zlib

    raw = b"".join(b"\x00" + bytes([30, 60, 120] * width) for _ in range(height))

    def chunk(tag: bytes, payload: bytes) -> bytes:
        body = tag + payload
        return (
            struct.pack(">I", len(payload))
            + body
            + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)
        )

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


#: 1×1 transparent PNG — enough to prove a `vault:` image becomes an object URL in the editor.
_DOT_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg=="
)


#: Mirrors the shape of Max's real notes (a Persian note with English table cells, numbering and a
#: lone English paragraph) — the display probe measures this note's rendering (see ui_probe_display.js).
_DISPLAY_NOTE = (
    "# مقایسه نهایی\n"
    "\n"
    "متن فارسی با English در میان آن.\n"
    "\n"
    "Quality over quantity: 3 نتیجه یا یکی ضعیف\n"
    "\n"
    "plain english line only\n"
    "\n"
    "| گزینه | مدل‌ها | مزایا |\n"
    "| --- | --- | --- |\n"
    "| فعلی | RotatE + ComplEx | قوی‌ترین نتایج |\n"
    "| alternative | TransE + RotatE | پوشش بیشتر |\n"
    "\n"
    "1. با 132% بهبود یک الماس است\n"
    "2. English only numbered item\n"
    "3. دو معماری متفاوت کافی است\n"
    "\n"
    "- مورد فارسی\n"
    "- english bullet only\n"
    "\n"
    "> نقل قول فارسی برای آزمایش\n"
    "\n"
    "```js\n"
    "const x = 1;\n"
    "```\n"
)


def build_vault() -> VaultSession:
    """A small nested vault that mirrors the structure the UI has to handle."""
    home = Path(tempfile.mkdtemp()) / "vault"
    home.mkdir(parents=True)
    session = VaultSession.create(home, PASSWORD)
    for folder in ("/الف", "/الف/ب", "/الف/ب/ج", "/الف/ب/ج/د", "/شخصی", "/attachments"):
        session.mkdir(folder)
    session.write_file("/الف/ب/ج/یادداشت.md", "# یادداشت\n\nمتن نمونه با **پررنگ**.\n".encode())
    session.write_file("/الف/ب/ج/ادیتور.md", _EDITOR_NOTE.encode())
    session.write_file("/الف/ب/ج/نمایش.md", _DISPLAY_NOTE.encode())
    session.write_file("/attachments/dot.png", _DOT_PNG)
    session.write_file("/attachments/sample.png", _sample_png())
    session.write_file("/الف/ب/ج/د/عمیق.md", "deep\n".encode())
    session.set_tags("/الف/ب/ج/یادداشت.md", ["تست", "نمونه"])
    # enough tags that the sidebar preview has to defer to the tag browser
    for index in range(12):
        path = f"/شخصی/یادداشت {index}.md"
        session.write_file(path, f"# یادداشت {index}\n".encode())
        session.set_tags(path, [f"بتا{index}", "تست"])
    # The learning cycle: one card three days late, one due tomorrow — the view has to split them.
    now = now_ms()
    note = session.index.require_file("الف/ب/ج/یادداشت.md")
    session.index.learning_set(
        int(note["id"]),
        stage=1,
        due=now - 3 * 86_400_000,
        started=now - 9 * 86_400_000,
        seen=now - 5 * 86_400_000,
    )
    session.learning_start("/الف/ب/ج/د/عمیق.md")
    # The browser section: two categorized bookmarks, one without a category, one unsafe
    # ``javascript:`` link that must never become an anchor, and three history entries
    # (two today, one yesterday) so the view has both day headings.
    session.save_bookmark(
        bookmark_id="bm-probe-qt",
        url="https://doc.qt.io/qt-6/qtwebengine-overview.html",
        title="مستندات Qt 6 — QWebEngine",
        description="مرجع صفحه‌های وب درون‌برنامه‌ای و پرچم‌های تنظیماتش",
        category="کاری",
    )
    session.save_bookmark(
        bookmark_id="bm-probe-farsbase",
        url="https://farsbase.net/",
        title="FarsBase — دانشنامهٔ فارس‌بیس",
        description="پایگاه دانش فارسی؛ برای مقایسهٔ ساختار موجودیت‌ها",
        category="تحقیق",
    )
    session.save_bookmark(
        bookmark_id="bm-probe-recipe",
        url="https://example.com/recipes/ghormeh",
        title="دستور پخت قورمه‌سبزی",
        description="نسخهٔ مادربزرگ: لوبیا قرمز، لیمو عمانی",
        category="",
    )
    session.save_bookmark(
        bookmark_id="bm-probe-unsafe",
        url="javascript:alert(1)",
        title="آزمایش امنیت لینک",
        description="این لینک نباید قابل کلیک باشد",
        category="ناامن",
    )
    today_start = int(
        datetime.now().replace(hour=0, minute=0, second=0, microsecond=0).timestamp() * 1000
    )
    session.record_history([
        {
            "url": "https://doc.qt.io/qt-6/qtwebengine-overview.html",
            "title": "مستندات Qt 6 — QWebEngine",
            "visited_at": now,
            "visit_count": 3,
        },
        {
            "url": "https://farsbase.net/",
            "title": "FarsBase — دانشنامهٔ فارس‌بیس",
            "visited_at": max(today_start + 1000, now - 60_000),
            "visit_count": 1,
        },
        {
            "url": "https://example.com/recipes/ghormeh",
            "title": "دستور پخت قورمه‌سبزی",
            "visited_at": today_start - 3_600_000,
            "visit_count": 2,
        },
    ])
    # Older archive visits so the history spans two pages (58 rows total at page size 50).
    session.record_history([
        {
            "url": f"https://old{index}.example.com/page/{index}",
            "title": f"صفحهٔ آرشیوی {index}",
            "visited_at": now - (2 + index % 39) * 86_400_000,
            "visit_count": 1,
        }
        for index in range(1, 56)
    ])
    return session


def main() -> None:
    """Start the server and run the browser probe against it."""
    session = build_vault()
    server = WebServer(Service(session), host="127.0.0.1", port=0)
    server.start()
    url = f"http://127.0.0.1:{server.port}/"
    print(f"server: {url}")
    shot = sys.argv[1] if len(sys.argv) > 1 else "/tmp/ui_probe.png"
    try:
        subprocess.run(  # noqa: S603
            ["python3", str(DRIVER), url, PASSWORD, shot] + sys.argv[2:],
            check=False, timeout=300,
        )
    finally:
        server.stop()
        session.close()


if __name__ == "__main__":
    main()
