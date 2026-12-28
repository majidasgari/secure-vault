# TASK_SPEC_WINDOW_EDGE.md — a clearly visible edge for the frameless desktop window

## چارچوب (بخوان قبل از هر کاری)

- فقط دو فایل را تغییر بده: `src/vault/webui/styles.css` و `tests/test_shell_chrome.py`.
- **کامیت نکن، تگ نزن، پوش نکن.**
- این فایل‌ها کارِ در جریانِ کسِ دیگری‌اند؛ دست نزن: `src/vault/api/mcp_server.py`،
  `tests/test_mcp_protocol.py`، `TASK_SPEC_chat_schema_gemini.md`.
- فایل‌های i18n، کد پایتون پنجره (`src/vault/shell/window.py`)، `webui/shell.js` و بقیه‌ی CSS
  را دست نزن. هیچ رشته‌ی متنی جدیدی لازم نیست.
- راه‌اندازی/ری‌استارت اپ واقعی روی میزکارِ کاربر انجام نده (قفل گاوصندوق باز است) — تست‌ها را
  offscreen اجرا کن.

## مشکل (اندازه‌گیری‌شده)

پنجرهٔ دسکتاپ (`ShellWindow`) بی‌قاب و گوشه‌گرد است و تنها لبه‌اش یک حلقهٔ ۱ پیکسلی است:

```css
html.frameless body::after {
  content: ""; position: fixed; inset: 0; z-index: 9999; pointer-events: none;
  border: 1px solid var(--border); border-radius: var(--window-radius, 12px);
}
```

`--border` یک توکنِ آلفای بسیار کم‌رنگ است (`rgba(15, 23, 42, 0.08)` در روشن،
`rgba(255, 255, 255, 0.08)` در تیره). روی اسکرین‌شاتِ واقعی، پیکسلِ لبه `rgb(230, 232, 235)` بود
روی زمینهٔ سفید `#f9fafc` — کنتراست حدود ۱٫۱:۱؛ یعنی مرز پنجره دیده نمی‌شود و پنجره روی هرچه
پشتش است («هرمس لایت» روشن یا دیواره) گم می‌شود. کاربر خواسته: «رنگ دور پنجره به شکلی هست که
پنجره خوب مشخص نمیشه؛ با سایه یا بردر این مشکل رو برطرف کن».

## قرارداد بسته (دقیقاً همین)

### ۱) دو توکن تازه در هر بلوکِ تم

در `:root {` (تیرهٔ پیش‌فرض) و هر بلوکِ `:root[data-preset="…"] {` (تیره‌ی midnight/paper/forest/nord):

```css
--window-edge: <hex>;
--window-shadow: rgba(0, 0, 0, 0.42);
```

در `[data-theme="light"] {` و هر بلوکِ `[data-theme="light"][data-preset="…"] {`:

```css
--window-edge: <hex>;
--window-shadow: rgba(15, 23, 42, 0.18);
```

مقدار `--window-edge` برای هر بلوک (رنگِ مات و آماده، عیناً همین hex):

| بلوک | `--window-edge` |
|---|---|
| `:root` (تیره) | `#66696e` |
| `[data-theme="light"]` | `#9c9ea3` |
| `:root[data-preset="midnight"]` | `#626773` |
| `[data-theme="light"][data-preset="midnight"]` | `#9a9fac` |
| `:root[data-preset="paper"]` | `#6c6963` |
| `[data-theme="light"][data-preset="paper"]` | `#a39f99` |
| `:root[data-preset="forest"]` | `#646c69` |
| `[data-theme="light"][data-preset="forest"]` | `#9aa39f` |
| `:root[data-preset="nord"]` | `#71767f` |
| `[data-theme="light"][data-preset="nord"]` | `#9ea2aa` |

(`--window-shadow` را در بلوک‌های تیره با rgba مشکیِ ۰٫۴۲ و در بلوک‌های روشن با
`rgba(15, 23, 42, 0.18)` بگذار — همان دو مقدار بالا، بدون مقدار دیگر.)

### ۲) قاعده‌ی لبه در `styles.css` (حدود خط ۳۰۱۳ تا ۳۰۱۸)

```css
  /* A frameless window on any desktop needs a real edge: one 1px ring in --window-edge
     (a token picked to hold >= 2:1 contrast against the page) plus a soft inner shadow so
     the window reads as a surface even over another light window. Pointer-transparent, so
     nothing below it stops working. */
  html.frameless body::after {
    content: ""; position: fixed; inset: 0; z-index: 9999; pointer-events: none;
    border: 1px solid var(--window-edge); border-radius: var(--window-radius, 12px);
    box-shadow: inset 0 0 20px var(--window-shadow);
  }
  /* Maximized: the window is the screen, so neither the radius, the ring nor the shadow belongs there. */
  html.frameless.maximized body::after { border: 0; box-shadow: none; }
```

- هیچ قاعده‌ی دیگری اضافه/حذف نکن؛ رینگِ فعلی روی `--border` عوض می‌شود، نه اینکه قاعده‌ی دومی
  کنارش بیاید. `--border` و بقیه‌ی توکن‌ها دست‌نخورده بمانند.
- فقط داخل `@media screen` و با کلاس `html.frameless` کار می‌کند؛ SPA در مرورگر و چاپ نباید
  تغییری ببیند (شرط `html.frameless` را نگه دار).

### ۳) تست (در `tests/test_shell_chrome.py`)

یک کلاس تست تازه اضافه کن (مثلاً `WindowEdgeTokenTest`) که `src/vault/webui/styles.css` را
می‌خواند و ادعا می‌کند:

1. هر ۱۰ بلوکِ تم (همان ده کلید جدول بالا) هر دو توکن `--window-edge` و `--window-shadow` را دارند.
2. `--window-edge` هر بلوک **دقیقاً** همان hexِ جدول است و `--window-shadow` تیره‌ها
   `rgba(0, 0, 0, 0.42)` و روشن‌ها `rgba(15, 23, 42, 0.18)`.
3. کنتراست WCAG (روشنایی نسبی استاندارد) هر `--window-edge` روی `--bg` همان بلوک **≥ 2.2** باشد
   و روی `--panel` همان بلوک هم **≥ 2.2**. (مقدارهای جدول همه ۲٫۳ تا ۳٫۴ می‌دهند.)
4. قاعده‌ی `html.frameless body::after` شامل `border: 1px solid var(--window-edge)` و
   `box-shadow: inset 0 0 20px var(--window-shadow)` است و دیگر `var(--border)` در `border` آن نیست.
5. قاعده‌ی `html.frameless.maximized body::after` هم `border: 0` و هم `box-shadow: none` دارد.

خواندن بلوک‌ها را ساده و مقاوم بنویس: بلوک‌های تم در ۸۵ خط اول `styles.css` هستند و هر بلوک با
سلکتور در خط اول و `}` پایانی مشخص است؛ با یک تابع کوچک `block(selector)` متن بین
`selector {` و اولین `}` بعدش را برگردان (یا regex ای که همین را تضمین کند) و از
`os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")` بالای فایل پیروی کن.

## پذیرش (واقعاً اجرا کن و خروجی واقعی را در گزارش بیاور)

```bash
cd /data/Codes/secure-vault/tests && QT_QPA_PLATFORM=offscreen ../.venv/bin/python -m unittest test_shell_chrome
cd /data/Codes/secure-vault && QT_QPA_PLATFORM=offscreen ./.venv/bin/python -m vault --self-test
```

- هر دو باید سبز باشند. در `--self-test` خروجی JSON را چاپ کن و `selftest_ok` را بررسی کن
  (چاپ‌شدن «SELFTEST OK» به‌تنهایی ملاک نیست).
- خروجی واقعی دستورها را در گزارش پایانی بیاور. تست‌های دیگر را حذف/ضعیف نکن.

## گزارش پایانی

فایل‌های تغییرکرده، دیفِ کامل `git diff`، خروجی واقعی دستورهای پذیرش، و هر انحراف از این اسپک.
