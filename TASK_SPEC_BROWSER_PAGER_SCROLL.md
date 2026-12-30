# تسک: صفحه‌بندی و اسکرول و سرعت بخش «مرورگر» گاوصندوق

این تسک را کامل در همان درخت کاری موجود (uncommitted) اعمال کن. **کامیت/تگ/پوش/ری‌استارت نکن.** فایل‌های بک‌اند/SPA/تست‌ها در همین درخت تغییرات کامیت‌نشدهٔ تسک قبلی (بخش مرورگر) دارند — آن‌ها را نگه دار و رویشان بساز. `TASK_SPEC_BROWSER_DATA.md` و `TASK_SPEC_BROWSER_UI.md` ریشه را برای قرارداد قبلی بخوان. `styles.css` یک hunk کوچک اسپات‌لایت (`flex: 0 0 auto` در `.spotlight-results li`) دارد؛ دست نزن. فایل‌های mcp (`src/vault/api/mcp_server.py`، `tests/test_mcp_protocol.py`، `TASK_SPEC_chat_schema_gemini.md`) مال تسک دیگری است.

## مشکلی که کاربر گزارش داده
- بخش «مرورگر» گاوصندوق (بوک‌مارک‌ها و تاریخچه) صفحه‌بندی ندارد (بوک‌مارک‌ها همه را با هم می‌آورد و رندر می‌کند)، خیلی کند است (مخصوصا تاریخچه) و اسکرول نمی‌خورد.
- علت تأییدشدهٔ اسکرول: `#view-browser` در قاعدهٔ اسکرول ویوها در `styles.css` (حدود خط ۲۱۲۴: `#view-welcome, ..., #view-learn { flex: 1 1 auto; min-height: 0; overflow: auto; }`) نیست؛ `#panel-center` هم `overflow: hidden` است → محتوا بریده می‌شود و `scrollTop` صفر می‌ماند (اندازه‌گیری شد: `scrollHeight == clientHeight == 15179`).

## قرارداد بسته

### ۱) بک‌اند — صفحه‌بندی بوک‌مارک‌ها
- `src/vault/core/session.py` → `list_bookmarks(self, query="", category=None, sort="updated_desc", limit=100, offset=0)`:
  - مثل `list_history`: `lim = max(1, min(int(limit), 500))` و `off = max(0, int(offset))`؛ ورودی نامعتبر → `BadRequest("invalid_limit")` / `BadRequest("invalid_offset")` (همان الگوی `list_history`).
  - فیلتر/مرتب‌سازی مثل الان روی همهٔ ردیف‌ها، `total` = تعداد کل مطابق فیلتر (نه طول صفحه)، `categories` و `uncategorized` مثل الان روی همهٔ ردیف‌ها، و `bookmarks` = برش `matched[off:off+lim]`.
- `src/vault/api/service.py` → `_h_bookmark_list`: `limit`/`offset` را از params با پیش‌فرض 100/0 پاس بده (اگر None بود پیش‌فرض).
- تست‌های `tests/test_browser_data.py`: صفحه‌بندی بوک‌مارک (صفحات ۱ و ۲ با limit=2، total ثابت، offset آخر، خارج از بازه = خالی، limit/offset نامعتبر خطا، categories/uncategorized مستقل از صفحه). تست‌های موجود دست‌نخورده بمانند.

### ۲) SPA — صفحه‌بندی، اسکرول، سرعت
**ـ CSS (`src/vault/webui/styles.css`):**
- `#view-browser` را به قاعدهٔ اسکرول ویوها (خط ~۲۱۲۴) اضافه کن.
- `content-visibility: auto; contain-intrinsic-size: auto 64px;` به `.bm-card` و `.hist-row` اضافه کن.
- CSS تازهٔ صفحه‌بندی لازم نیست؛ کلاس‌های `.chats-pagination`, `.chats-page-info`, `.chats-page-controls`, `.chats-page-btn`, `.chats-page-ellipsis` را استفاده کن (کلاس `chats-pagination` را به divهای پدجر بده).

**ـ HTML (`src/vault/webui/index.html`):**
- دکمهٔ `#history-more` را **حذف** کن و به‌جای آن در انتهای `#browser-history-pane` (بعد از `#history-list`) بگذار:
```html
            <div id="history-pagination" class="chats-pagination" hidden>
              <span id="history-page-info" class="chats-page-info muted"></span>
              <div id="history-page-controls" class="chats-page-controls"></div>
            </div>
```
- در انتهای `#browser-bookmarks-pane` (بعد از `#bookmarks-list`) همین را با idهای `bookmarks-pagination`، `bookmarks-page-info`، `bookmarks-page-controls`.

**ـ JS (`src/vault/webui/app.js`):**
- ثابت‌های صفحه: `var BOOKMARK_PAGE_SIZE = 50; var HISTORY_PAGE_SIZE = 50;`
- `state.browser`: به‌جای `historyLimit`/append، `bookmarksPage: 1`, `bookmarksPageSize: 50`, `historyPage: 1`, `historyPageSize: 50`؛ `items` فقط ردیف‌های صفحهٔ جاری تاریخچه؛ `total`/`historyTotal` تعداد کل.
- `loadBookmarks()`: `call("vault.bookmark_list", {query, category, sort, limit: 50, offset: (page-1)*50})` → `b.bookmarks، b.categories، b.uncategorized، b.total`؛ سپس `renderBookmarks()` و `renderBookmarksPager()`.
- `loadHistory()`: `call("vault.history_list", {query, from, to, limit: 50, offset: (page-1)*50})` → `b.items` (جایگزین کامل)، `b.historyTotal`؛ سپس `renderHistory()` و `renderHistoryPager()`. `append`/`history-more`/`offset` تجمعی حذف؛ هر «صفحه» یک برش.
- `renderBookmarksPager()`/`renderHistoryPager()` هم‌الگو با `renderChatsPagination` (خط ~۴۸۱۴): `hidden = total === 0`؛ متن `#…-page-info` با `t("chats.page_info", {start, end, total})`؛ دکمه‌های `قبلی`/شماره‌ها (با `…` اگر >۷ صفحه)/`بعدی` با `t("chats.page_prev")`/`t("chats.page_next")`؛ کلیک روی شماره → `state.browser.bookmarksPage = p` (یا history) و `loadBookmarks()`/`loadHistory()`؛ صفحهٔ جاری `.is-active`.
- با تغییر فیلتر/جست‌وجو/دسته/مرتب‌سازی/بازه: صفحه را ۱ کن و بارگذاری کن.
- حذف بوک‌مارک/ردیف تاریخچه: بعد از موفق، اگر `page > 1` و بعد از ریلود `items.length === 0` بود یک صفحه برگرد (`page -= 1`) و دوباره بارگذاری کن؛ «پاک کردن همهٔ تاریخچه» → `historyPage = 1`.
- بعد از هر رندر: اگر ردیف‌ها خالی بود `hidden` حالت خالی را درست کن (مثل الان).
- **سرعت رندر**: ساخت لیست با `DocumentFragment`؛ فرمتر `Intl.DateTimeFormat` برای برچسب روز و `toLocaleTimeString` را یک‌بار در ابتدای هر `renderHistory` بساز (نه در هر ردیف) و در طول رندر استفاده کن (بر اساس `state.lang`)؛ `historyDayLabel(ms, fmt)` را طوری تغییر بده که فرمتر آماده را بگیرد یا دوبار استفاده نکند.
- `showView("browser")` هنگام ورود `scrollTop` ویو صفر شود (اگر الگوی `enteringPane.scrollTop = 0` خودش این را انجام می‌دهد، مطمئن شو `#view-browser` هم شامل باشد). با تغییر تب (`loadBrowser`) `scrollTop` ویو را صفر کن.

**ـ i18n:** کلید تازه‌ای لازم نیست؛ از `chats.page_prev`، `chats.page_next`، `chats.page_info` استفاده کن. `browser.load_more` می‌تواند در هر دو فایل بماند (بی‌استفاده) یا از هر دو حذف شود؛ مجموعهٔ کلیدهای fa/en باید یکسان بماند.

### ۳) تست‌ها و پروب
- `tests/test_web.py` (`BrowserSpaTest`): assertهای مربوط به `history-more`/`load_more` را با assertهای پدجر تازه جایگزین کن (وجود idهای پدجر، ثابت‌های ۵۰، فراخوانی با `limit`/`offset`، وجود `#view-browser` در قاعدهٔ اسکرول CSS).
- `tools/ui_probe.py`: در `build_vault` تاریخچه را بزرگ‌تر کن: علاوه بر ۳ ورودی فعلی، ۵۵ ورودی قدیمی‌تر (۲ تا ۴۰ روز قبل، دامنه‌ها/عنوان‌های یکتا، مثلا `https://old{i}.example.com/page/{i}` با عنوان `صفحهٔ آرشیوی {i}`) با `record_history` اضافه کن → `history total = 58` و صفحه‌بندی ۲ صفحه‌ای. عنوان‌های قدیمی نباید با کوئری‌های جست‌وجوی پروب («قورمه»، «مستندات» و…) تصادفی مطابقت کنند.
- `tools/ui_probe_browser.js`: انتظارهای تاریخچه را به ۵۸ به‌روز کن و اضافه کن:
  1. `getComputedStyle($("#view-browser")).overflowY === "auto"`؛
  2. صفحهٔ اول ۵۰ ردیف دارد و `#history-page-info` «نمایش ۱ تا ۵۰ از ۵۸» را نشان می‌دهد؛
  3. کلیک روی شمارهٔ صفحهٔ ۲ (دکمهٔ `.chats-page-btn` با متن `۲`) → ۸ ردیف و info «۵۱ تا ۵۸»؛ برگشت با «قبلی» → ۵۰ ردیف؛
  4. با ۵۰ ردیف، `#view-browser` قابل اسکرول است: `vb.scrollTop = 300; vb.scrollTop > 0`؛
  5. پدجر بوک‌مارک با ۴/۵ بوک‌مارک مخفی است؛ بعد از جست‌وجو/حذف هم رفتار درست (چک سبک).
- سرعت: در پایان probe، زمان رندر صفحهٔ تاریخچه را چاپ کن (اختیاری، حداقل اندازه‌گیری کن که با ۵۰ ردیف زیر ~۱۵۰ms در کروم headless است).

## پذیرش
```
cd /data/Codes/secure-vault
./.venv/bin/python tests/run_tests.py --only browser_data -q
./.venv/bin/python tests/run_tests.py --only web -q
./.venv/bin/python tests/run_tests.py --only i18n -q
./.venv/bin/python tools/ui_probe.py /tmp/browser.png tools/ui_probe_browser.js
```
همه باید سبز/`PASS` باشند. خروجی خام را در گزارش بگذار. کامیت/پوش/ری‌استارت نکن.
