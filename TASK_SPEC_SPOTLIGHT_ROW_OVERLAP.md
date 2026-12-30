# تسک: ردیف‌های Spotlight (Ctrl+K) در گاوصندوق امن روی هم می‌افتند

**قبل از هر کاری، `README.md` ریشه، `docs/SECURITY.md` و همین فایل را کامل بخوان.**

## ممنوعیت‌ها (خط اول)

- **کامیت نکن، تگ نزن، پوش نکن.**
- در `git status` الان چند فایل uncommitted و چند `TASK_SPEC_*.md` untracked از تسک‌های دیگر هستند
  (`M src/vault/api/mcp_server.py`، `M tests/test_mcp_protocol.py`، `TASK_SPEC_BROWSER_DATA.md`،
  `TASK_SPEC_chat_schema_gemini.md`) — **مال تسک دیگری‌اند: دست نزن، برنگردان، `git checkout`/`git reset` نزن.**
- فقط صاحب این تغییر: `src/vault/webui/styles.css`. هیچ فایل دیگری را تغییر نده (نه `app.js`، نه `ui/*`، نه `i18n/*`).
- کد مجاور را «تمیزکاری» نکن؛ تست‌های موجود باید سبز بمانند.

## مسئله

در رابط وب گاوصندوق، پنجرهٔ Spotlight (کلید `Ctrl+K`) وقتی تعداد یافته‌ها زیاد است، دو خط هر ردیف
(نام فایل و مسیر پوشه زیرش) روی هم و روی ردیف بعدی می‌افتند («موارد توی هم می‌روند»).

ریشه (اندازه‌گیری‌شده در همین ریپو با `tools/ui_probe.py` و پنجرهٔ ۱۵۰۰×۹۵۰ و ۱۲ نتیجه):

- `.spotlight-results` در `src/vault/webui/styles.css` هم `display: flex; flex-direction: column; gap: 2px`
  است و هم `max-height: 44vh; overflow: auto`؛ یعنی یک ستون فلکس با ارتفاع محدود.
- `.spotlight-results li` هم `min-height: 40px` دارد و `flex-shrink` پیش‌فرض (`1`) دارد.
- محتوای هر ردیف (`.spotlight-name` + `.spotlight-path` + `padding: 8px 12px` + `gap: 2px`) حدود
  ۵۳–۶۷ پیکسل جا می‌خواهد. با ۱۲ نتیجه (سقف `limit: 12` در `spotlightSearch`) و ارتفاع ۹۵۰ پیکسل،
  ارتفاع درخواستی از `44vh` بیشتر است، فلکس هر آیتم را تا `min-height: 40px` کوچک می‌کند و محتوای
  ردیف از جعبه‌اش سرریز می‌کند: ۱۲ از ۱۲ ردیف سرریز داشتند و ۱۱ مسیر روی نام ردیف بعدی افتاده بود
  (اندازه‌گیری‌شده: `liH: 40`، `liNeed: 53`، `flexShrink: 1`).

## قرارداد بسته (دقیقاً همین)

1. در `src/vault/webui/styles.css`، در بلوک `.spotlight-results li` که الان این است:

```css
.spotlight-results li {
  display: flex; flex-direction: column; gap: 2px; padding: 8px 12px; border-radius: 9px;
  cursor: pointer; min-height: 40px; justify-content: center;
  border: 1px solid transparent; transition: background-color 0.12s ease;
}
```

   یک اعلان اضافه کن: `flex: 0 0 auto;` (یعنی آیتم‌های لیست Spotlight هرگز فشرده نشوند).
   هیچ چیز دیگری در این بلوک عوض نشود.

2. رفتار مورد انتظار: وقتی تعداد نتایج از ارتفاع `44vh` بیشتر شود، **لیست اسکرول می‌شود** و هر ردیف
   ارتفاع کامل محتوایش (نام + مسیر + پدینگ) را نگه می‌دارد؛ هیچ مسیری داخل جعبهٔ ردیف بریده نمی‌شود
   و روی ردیف بعدی نمی‌افتد. با تعداد کم نتایج ظاهر یکسان با قبل بماند.

3. `min-height: 40px` و `justify-content: center` سر جایشان بمانند؛ ردیف خالی (`.spotlight-empty`) هم
   دست‌نخورده بماند.

## پذیرش

```bash
cd /data/Codes/secure-vault
./.venv/bin/python tools/ui_probe.py /tmp/sv_spot_fix.png /tmp/sv_spotlight_probe.js
```

(فایل `/tmp/sv_spotlight_probe.js` یک پروب موقت است که خودم قبل از این تسک نوشتم؛ اگر موجود نبود
همان را از اینجا بساز — محتوایش در بخش «پروب» پایین آمده.)
خروجی باید این خط‌ها را `PASS` بدهد:

```
PASS | enough hits to overflow the list | 12
PASS | every path sits inside its own row | 0 of 12 overflow their row
PASS | no path overlaps the next row's name | 0 overlaps
```

و در خط `list box` باید `liH` بزرگ‌تر یا مساوی `liNeed` باشد و `scrollH > clientH` (اسکرول، نه فشردگی).

قبل از تغییر، همان پروب `FAIL` می‌دهد (۱۲ ردیف سرریز، ۱۱ هم‌پوشانی) — اگر این FAIL را ندیدی یعنی
تغییر اعمال نشده یا پروب اشتباه اجرا شده.

## پروب (اگر `/tmp/sv_spotlight_probe.js` نبود)

```js
async function (lines, log, until, sleep) {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", code: "KeyK", ctrlKey: true, bubbles: true }));
  await until(() => $("#spotlight") && !$("#spotlight").hidden, "spotlight box");
  const input = $("#spotlight-input");
  input.value = "یادداشت";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await until(() => $$("#spotlight-results li").length >= 3 && !$("#spotlight-results li.spotlight-empty"), "spotlight hits");
  await sleep(150);
  const list = $("#spotlight-results");
  const lis = $$("#spotlight-results li");
  log(lis.length >= 10, "enough hits to overflow the list", lis.length);
  const measure = lis.map((li) => {
    const r = li.getBoundingClientRect();
    const nm = li.querySelector(".spotlight-name").getBoundingClientRect();
    const pt = li.querySelector(".spotlight-path").getBoundingClientRect();
    return { h: +r.height.toFixed(1), need: +(pt.bottom - r.top + 8).toFixed(1) };
  });
  const cs = getComputedStyle(lis[0]);
  log(true, "list box", JSON.stringify({ clientH: list.clientHeight, scrollH: list.scrollHeight,
      liH: measure[0].h, liNeed: measure[0].need, flexShrink: cs.flexShrink, minHeight: cs.minHeight }));
  let shrunk = 0, overlap = 0;
  for (let i = 0; i < lis.length; i++) {
    const r = lis[i].getBoundingClientRect();
    const pt = lis[i].querySelector(".spotlight-path").getBoundingClientRect();
    if (pt.bottom > r.bottom - 2) { shrunk++; }
    if (i + 1 < lis.length) {
      const next = lis[i + 1].querySelector(".spotlight-name").getBoundingClientRect();
      if (pt.bottom > next.top) { overlap++; }
    }
  }
  log(shrunk === 0, "every path sits inside its own row", shrunk + " of " + lis.length + " overflow their row");
  log(overlap === 0, "no path overlaps the next row's name", overlap + " overlaps");
}
```

## گزارش پایانی

تغییر (فایل + خط)، خروجی واقعی هر دو اجرای پروب (قبل/بعد) و اینکه تست واحد یا `--self-test` را لازم
ندید چون تغییر فقط CSS است.
