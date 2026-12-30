# تسک: رابط وب گاوصندوق — بخش «مرورگر» (بوک‌مارک‌ها و تاریخچهٔ مرورگر)

**قبل از هر کاری، `AGENTS.md` ریشه را کامل بخوان — این قاعده برای هر پیام این نشست است، نه فقط پیام اول.** (این ریپو `AGENTS.md` ندارد؛ به جای آن `README.md` ریشه، `docs/WEBUI.md` و همین فایل `TASK_SPEC_BROWSER_UI.md` را کامل بخوان و به آن‌ها عمل کن.)

## ممنوعیت‌ها (خط اول)

- **کامیت نکن، تگ نزن، پوش نکن.**
- این تسک به لایهٔ داده/API تسک `TASK_SPEC_BROWSER_DATA.md` تکیه دارد (باید قبلاً پیاده شده باشد:
  `vault.bookmark_list/save/delete`, `vault.history_list/delete/clear`). اگر متدها نبودند، آن تسک را پیاده نکن — در گزارش بگو و متوقف شو.
- فقط این فایل‌ها را تغییر بده: `src/vault/webui/index.html`، `src/vault/webui/app.js`، `src/vault/webui/styles.css`، `i18n/fa.json`، `i18n/en.json`، `tests/test_web.py`، `tools/ui_probe.py`، `tools/ui_probe_browser.js` (تازه).
- به `mcp_server.py`، `test_mcp_protocol.py`، `TASK_SPEC_chat_schema_gemini.md` و فایل‌های تسک داده (`src/vault/core/*`، `src/vault/api/*`، `src/vault/web/*`، `tests/test_browser_data.py`، `tests/test_browser_autofill.py`، `TASK_SPEC_BROWSER_DATA.md`) دست نزن: **یک نشست dsh دیگر همزمان روی تسک لایهٔ داده در همین درخت کار می‌کند** (در حال اصلاح چند مورد کوچک در همان فایل‌هاست).
- در `src/vault/webui/styles.css` یک تغییر uncommitted کوچک از تسک دیگری هست (خط `flex: 0 0 auto;` داخل `.spotlight-results li` حدود خط ۲۲۴۷) — آن hunk را دست نزن/برنگردان؛ CSS تازهٔ خودت را فقط در انتهای فایل اضافه کن.
- ماکت تأییدشده: `~/.hermes/cache/scratch/vault-sync-mock/vault-browser-mock-dark.html` (اگر از مخزن قابل خواندن نبود، همین فایل قرارداد مرجع است). **طرح، کلاس‌ها و متن‌ها را تغییر نده.**

## قرارداد بسته

### ۱) ناوبری و مسیرها

- در `src/vault/webui/index.html` در `<nav class="nav">` بعد از دکمهٔ `data-nav="chats"`:

```html
          <button type="button" class="nav-item" data-nav="browser">
            <span class="nav-ic" data-icon="globe" aria-hidden="true"></span>
            <span data-i18n="browser.title"></span>
          </button>
```
- در `ICONS` داخل `app.js` یک آیکون تازه: `globe: '<circle cx="12" cy="12" r="8.4"/><path d="M3.8 12h16.4M12 3.6c2.6 2.4 4 5.2 4 8.4s-1.4 6-4 8.4c-2.6-2.4-4-5.2-4-8.4s1.4-6 4-8.4z"/>'` و `bookmark: '<path class="f" d="M6.6 3.8h10.8v16.4l-5.4-3.5-5.4 3.5z"/>'`.
- مسیرها (hash route مثل بقیه): `#/browser/bookmarks` و `#/browser/history`؛ `#/browser` → بوک‌مارک‌ها.
- `navGo("browser")` → `openBrowser("bookmarks")`؛ `markNav`: `if (view === "browser") active = "browser"`؛ در `applyRoute()` هر دو مسیر را هندل کن (به `loadBrowser(tab)`).

### ۲) HTML ویو (بعد از `#view-chat`، داخل `#panel-center`)

```html
        <div id="view-browser" class="view-pane browser-view" hidden>
          <div class="view-head browser-head">
            <nav class="breadcrumbs">
              <span class="crumb" data-i18n="browser.title"></span>
              <span class="crumb-sep">/</span>
              <span class="crumb current" id="browser-crumb" dir="auto"></span>
            </nav>
            <span id="browser-total" class="meta muted"></span>
            <span class="spacer"></span>
            <button id="btn-browser-clear-history" type="button" class="chats-clear-filters" hidden
                    data-i18n="browser.clear_all"></button>
            <button id="btn-bookmark-new" type="button" class="primary chats-new-btn" hidden>
              <span class="nav-ic" data-icon="plus" aria-hidden="true"></span>
              <span data-i18n="browser.new"></span>
            </button>
          </div>
          <div class="browser-tabs" role="tablist">
            <button id="tab-bookmarks" class="browser-tab" type="button" role="tab"
                    data-i18n="browser.tab_bookmarks"></button>
            <button id="tab-history" class="browser-tab" type="button" role="tab"
                    data-i18n="browser.tab_history"></button>
          </div>
          <div id="browser-bookmarks-pane" class="browser-pane">
            <div class="chats-panel">
              <div class="chats-search-row">
                <form id="bookmarks-search-form" class="search-box" role="search">
                  <span class="search-box__icon nav-ic" data-icon="search" aria-hidden="true"></span>
                  <input id="bookmarks-search" type="search" dir="auto" autocomplete="off"
                         data-i18n-placeholder="browser.search_bookmarks_ph">
                </form>
                <select id="bookmarks-category" class="chat-filter-select"
                        data-i18n-title="browser.category_label" data-i18n-aria="browser.category_label"></select>
                <select id="bookmarks-sort" class="chat-filter-select"
                        data-i18n-title="browser.sort_label" data-i18n-aria="browser.sort_label">
                  <option value="updated_desc" data-i18n="browser.sort_updated_desc"></option>
                  <option value="created_desc" data-i18n="browser.sort_created_desc"></option>
                  <option value="title_asc" data-i18n="browser.sort_title_asc"></option>
                </select>
              </div>
            </div>
            <p id="bookmarks-empty" class="muted chats-empty" data-i18n="browser.bookmarks_empty" hidden></p>
            <ul id="bookmarks-list" class="bm-list" role="list"></ul>
          </div>
          <div id="browser-history-pane" class="browser-pane" hidden>
            <div class="chats-panel">
              <div class="chats-search-row">
                <form id="history-search-form" class="search-box" role="search">
                  <span class="search-box__icon nav-ic" data-icon="search" aria-hidden="true"></span>
                  <input id="history-search" type="search" dir="auto" autocomplete="off"
                         data-i18n-placeholder="browser.search_history_ph">
                </form>
                <select id="history-range" class="chat-filter-select"
                        data-i18n-title="browser.range_label" data-i18n-aria="browser.range_label">
                  <option value="" data-i18n="browser.range_all"></option>
                  <option value="today" data-i18n="browser.range_today"></option>
                  <option value="7d" data-i18n="browser.range_7d"></option>
                  <option value="30d" data-i18n="browser.range_30d"></option>
                </select>
              </div>
            </div>
            <p id="history-empty" class="muted chats-empty" data-i18n="browser.history_empty" hidden></p>
            <div id="history-list" class="hist-list"></div>
            <button id="history-more" type="button" class="chats-page-btn" hidden
                    data-i18n="browser.load_more"></button>
          </div>
        </div>
```

### ۳) CSS تازه (عیناً به انتهای `styles.css` اضافه کن — از ماکت)

```css
/* ------------------------------------------------------------ browser section */
.browser-view { width: 100%; max-width: none; margin: 0; }
#view-browser > * { flex-shrink: 0; max-width: 960px; width: 100%; margin-inline: auto; }
.browser-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.browser-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--border); }
.browser-tab { display: inline-flex; align-items: center; gap: 7px; min-height: 36px; padding: 7px 12px;
  background: transparent; border: 0; border-bottom: 2px solid transparent; border-radius: 0;
  color: var(--muted); font: inherit; font-size: 0.9rem; cursor: pointer; }
.browser-tab:hover { color: var(--text); }
.browser-tab.active { color: var(--accent); border-bottom-color: var(--accent); font-weight: 600; }
.browser-tab .nav-count { margin-inline-start: 0; }
.browser-pane { display: flex; flex-direction: column; gap: 10px; }
.bm-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.bm-card { display: flex; flex-direction: column; gap: 5px; padding: 12px 15px; border-radius: var(--radius);
  border: 1px solid var(--border); background: var(--panel); }
.bm-card:hover { border-color: var(--accent-border); background: var(--panel2); }
.bm-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.bm-title { font-weight: 600; font-size: 0.95rem; color: var(--text); text-decoration: none; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; }
.bm-title:hover { color: var(--accent); text-decoration: underline; }
.bm-url { font-size: 0.8rem; color: var(--muted); word-break: break-all; }
.bm-desc { font-size: 0.86rem; color: var(--text); line-height: 1.85; }
.bm-foot { display: flex; align-items: center; gap: 8px; }
.bm-cat { display: inline-block; padding: 1px 9px; border-radius: 999px; background: var(--accent-soft);
  color: var(--accent); font-size: 0.74rem; }
.bm-cat--none { background: var(--panel2); color: var(--muted); }
.bm-actions { margin-inline-start: auto; display: inline-flex; gap: 4px; }
.bm-actions .row-action { opacity: 0.55; }
.bm-card:hover .row-action { opacity: 1; }
.hist-list { display: flex; flex-direction: column; gap: 2px; }
.hist-day { display: flex; align-items: center; gap: 8px; margin: 10px 2px 4px; font-size: 0.82rem;
  font-weight: 600; color: var(--muted); }
.hist-day::after { content: ""; flex: 1 1 auto; height: 1px; background: var(--border); }
.hist-row { display: flex; align-items: baseline; gap: 10px; padding: 7px 12px; border-radius: 9px;
  border: 1px solid transparent; }
.hist-row:hover { background: var(--panel2); border-color: var(--border); }
.hist-time { flex: 0 0 auto; color: var(--muted); font-size: 0.78rem; font-variant-numeric: tabular-nums; }
.hist-body { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; gap: 2px; }
.hist-title { color: var(--text); text-decoration: none; font-size: 0.9rem; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; }
.hist-title:hover { color: var(--accent); text-decoration: underline; }
.hist-url { color: var(--muted); font-size: 0.78rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hist-count { flex: 0 0 auto; color: var(--muted); font-size: 0.74rem; background: var(--panel2);
  border: 1px solid var(--border); border-radius: 999px; padding: 0 7px; }
.bm-cats { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.bm-cat-chip { border: 1px solid var(--border); background: var(--panel2); color: var(--text); border-radius: 999px;
  padding: 3px 10px; font-size: 0.78rem; min-height: 28px; }
.bm-cat-chip:hover { border-color: var(--accent); color: var(--accent); }
.bm-cat-chip.is-active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
```

### ۴) i18n (هر دو فایل `i18n/fa.json` و `i18n/en.json`؛ کلیدها یکسان، ترتیب موجود فایل‌ها حفظ شود)

فارسی:
```
browser.title: «مرورگر»
browser.tab_bookmarks: «بوک‌مارک‌ها»
browser.tab_history: «تاریخچه»
browser.new: «بوک‌مارک جدید»
browser.edit_title: «ویرایش بوک‌مارک»
browser.search_bookmarks_ph: «جست‌وجو در عنوان، لینک و توضیحات…»
browser.search_history_ph: «جست‌وجو در عنوان و لینک…»
browser.category_label: «دسته‌بندی»
browser.category_all: «همهٔ دسته‌ها ({n})»
browser.category_none: «بدون دسته ({n})»
browser.sort_label: «مرتب‌سازی»
browser.sort_updated_desc: «تازه‌ترین»
browser.sort_created_desc: «قدیمی‌ترین»
browser.sort_title_asc: «عنوان (الفبا)»
browser.bookmarks_empty: «هنوز بوک‌مارکی نداری. از هرمس براوزر همگام می‌شود یا با «بوک‌مارک جدید» بساز.»
browser.history_empty: «هنوز تاریخچه‌ای همگام نشده است.»
browser.load_more: «بیشتر»
browser.total_bookmarks: «{n} بوک‌مارک»
browser.total_history: «{n} بازدید»
browser.range_label: «بازهٔ زمانی»
browser.range_all: «همهٔ زمان‌ها»
browser.range_today: «امروز»
browser.range_7d: «۷ روز گذشته»
browser.range_30d: «۳۰ روز گذشته»
browser.clear_all: «پاک کردن همهٔ تاریخچه»
browser.today: «امروز»
browser.yesterday: «دیروز»
browser.confirm_delete_bookmark: «این بوک‌مارک حذف شود؟»
browser.confirm_delete_history: «این مورد از تاریخچه حذف شود؟»
browser.confirm_clear_history: «همهٔ تاریخچه پاک شود؟ این کار برگشت‌پذیر نیست.»
browser.field_title: «عنوان»
browser.field_url: «لینک»
browser.field_desc: «توضیحات (اختیاری)»
browser.field_category: «دسته‌بندی»
browser.category_hint: «از دسته‌های موجود انتخاب کن یا دستهٔ تازه بنویس؛ خالی = بدون دسته.»
browser.save: «ذخیره»
browser.cancel: «انصراف»
browser.delete: «حذف»
browser.copy_link: «رونوشت لینک»
browser.edit: «ویرایش»
browser.open: «باز کردن»
browser.saved: «بوک‌مارک ذخیره شد.»
browser.deleted: «بوک‌مارک حذف شد.»
browser.history_deleted: «از تاریخچه حذف شد.»
browser.history_cleared: «{n} بازدید پاک شد.»
browser.visits_count: «{n} بار»
browser.copied: «لینک رونوشت شد.»
error.bookmark_url_invalid: «لینک معتبر نیست.»
error.bookmark_title_invalid: «عنوان لازم است.»
error.bookmark_not_found: «بوک‌مارک پیدا نشد.»
```
انگلیسی معادل روان همین‌ها (Browser / Bookmarks / History / New bookmark / … / {n} bookmarks / {n} visits / Copy link / …).
از `tool`های موجود برای افزودن کلیدها استفاده کن یا با اسکریپت کوچک هر دو فایل را با هم بنویس؛ بعد با `tests/test_i18n_keys.py` بسنج.

### ۵) رفتار JS (نام تابع‌ها پیشنهادی؛ رفتار قرارداد است)

- `state.browser = {tab: "bookmarks", query: "", category: null, sort: "updated_desc", range: "", historyQuery: "", historyLimit: 200, bookmarks: [], categories: [], uncategorized: 0, total: 0, items: [], history: [], historyTotal: 0}`.
- `#tab-bookmarks` / `#tab-history` → `location.hash = "#/browser/bookmarks"` / `"#/browser/history"`.
- `loadBrowser(tab)`: `showView("browser")` (یا `showView` موجود را برای این view اضافه کن)، تب فعال `.active` + `aria-selected`، کرامب `#browser-crumb` = `t("browser.tab_bookmarks"|"browser.tab_history")`، دکمه‌های head (نو / پاک کردن همه) فقط در تب خودشان نشان داده شوند.
- **بوک‌مارک‌ها**: `vault.bookmark_list {query, category, sort}` → `result.bookmarks/categories/uncategorized/total`.
  - `<select id="bookmarks-category">` با گزینه‌ها: `""` = همه (`t("browser.category_all",{n:total — total کل بوک‌مارک‌ها})`)، `"__none__"` = بدون دسته (`browser.category_none` با `uncategorized`)، و هر دستهٔ `categories` با `"{name} ({count})"`. مقدار فعلی `state.browser.category` حفظ شود.
  - رندر هر کارت با DOM API (نه innerHTML با دادهٔ کاربر — عنوان/لینک/توضیح از کاربر است؛ `textContent` بگذار):
    `<li class="bm-card">` + `.bm-head` (`<a class="bm-title" href=url target="_blank" rel="noopener noreferrer" dir="auto">title</a>` + `.bm-actions` سه دکمهٔ `.row-action`: رونوشت لینک (`browser.copy_link`)، ویرایش (`browser.edit`)، حذف با کلاس `row-action--danger` (`browser.delete`))، `.bm-url` (dir=ltr)، `.bm-desc` اگر non-empty، `.bm-foot` با `<span class="bm-cat">category</span>` یا `<span class="bm-cat bm-cat--none">t("browser.category_none",{n:"?"})` — برای چیپ داخل کارت فقط `t("browser.category_none")` بدون شمارش کافی است؛ می‌توان یک کلید `browser.uncategorized: «بدون دسته»` هم به دو دیکشنری اضافه کرد.
  - جست‌وجو: submit فرم → `state.browser.query = input.value` → بارگذاری دوباره. فیلتر دسته/مرتب‌سازی در `onchange` هم بارگذاری دوباره. (می‌توان فیلتر را client-side هم کرد؛ ولی مسیر قطعی `vault.bookmark_list` با پارامترهاست.)
  - دکمهٔ رونوشت: `navigator.clipboard.writeText(url)` + `showToast(t("browser.copied"), "ok")` (fallback قدیمیِ کپی موجود را استفاده کن).
  - خالی: `#bookmarks-empty` وقتی `bookmarks.length === 0`.
- **دیالوگ بوک‌مارک** (`openBookmarkDialog(existing|null)`): با `buildModal(t(existing ? "browser.edit_title" : "browser.new"))` + `openModal`:
  - بدنه: چهار `.field-row` با `.field-label` (`browser.field_title`، `browser.field_url`، `browser.field_desc`، `browser.field_category`) و `.field-line > input/textarea`؛ idها: `#bm-title` (dir=auto)، `#bm-url` (dir=ltr)، `#bm-desc` (textarea rows=2، dir=auto)، `#bm-category` (input با `list="bm-cat-list"`؛ یک `<datalist id="bm-cat-list">` از دسته‌های موجود). زیر دسته‌بندی: `<span class="hint">` متن `browser.category_hint` و `<div class="bm-cats">` چیپ‌های دسته‌های موجود (`.bm-cat-chip`؛ کلیک = پر کردن `#bm-category` و `.is-active`).
  - دکمه‌ها در `modal.actions`: برای ویرایش یک دکمهٔ `حذف` (`class="danger"`) در سمت چپ (`margin-inline-end:auto` روی آن)؛ سپس `ذخیره` (`class="primary"`) و `انصراف`.
  - ذخیره: `vault.bookmark_save {id?(فقط ویرایش), url, title, description, category}` → موفق: بستن دیالوگ، `showToast(t("browser.saved"), "ok")`، بارگذاری دوبارهٔ فهرست؛ خطا: متن `errorText(err)` را زیر فیلدها (`<p class="error">`) نشان بده و دیالوگ باز بماند.
  - حذف: `confirmDialog(t("browser.confirm_delete_bookmark"), t("browser.delete"))` → `vault.bookmark_delete {id}` → toast + reload.
- **تاریخچه**: `vault.history_list {query, from, to, limit: 200, offset: 0}`. `range` → `from`: `today` = نیمه‌شب محلی امروز (`new Date(); setHours(0,0,0,0)` → ms)، `7d`/`30d` = `Date.now() - n*86400000`. `#history-more` اگر `items.length < historyTotal` دیده شود؛ کلیک = `offset += 200` و افزودن.
  - گروه‌بندی روزانه client-side (روز محلی): برچسب سربرگ `.hist-day`: اگر همان روز امروز است `t("browser.today") + " — " + fmt`، دیروز `t("browser.yesterday") + " — " + fmt`، وگرنه فقط `fmt`؛ `fmt = new Intl.DateTimeFormat("fa-IR", {weekday:"long", day:"numeric", month:"long"}).format(new Date(ms))` (برای `en` اینترفیس، همان با لوکال `en` — از `state.lang` استفاده کن یا `fa-IR`/`en-US`).
  - هر ردیف `.hist-row`: `<span class="hist-time" dir="ltr">HH:MM</span>` (با `toLocaleTimeString(state.lang === "fa" ? "fa-IR" : "en-US", {hour:"2-digit", minute:"2-digit"})` یا معادل)، `.hist-body` با `<a class="hist-title" href target=_blank rel=noopener noreferrer dir=auto>` و `<span class="hist-url" dir="ltr">`، و اگر `visit_count > 1` چیپ `<span class="hist-count">t("browser.visits_count",{n})</span>`، و دکمهٔ حذف `.row-action.row-action--danger` (title=`browser.delete`). همه با `textContent` (بدون innerHTML از دادهٔ کاربر).
  - حذف ردیف: `confirmDialog(t("browser.confirm_delete_history"), t("browser.delete"))` → `vault.history_delete {url}` → toast `browser.history_deleted` + reload.
  - «پاک کردن همهٔ تاریخچه»: `confirmDialog(t("browser.confirm_clear_history"), t("browser.clear_all"))` → `vault.history_clear {}` → toast `browser.history_cleared` با `{n: result.removed}` + reload.
- عنوان‌ها/مقادیر `#browser-total`: تب بوک‌مارک `t("browser.total_bookmarks",{n: total})`؛ تب تاریخچه `t("browser.total_history",{n: historyTotal})`.
- `applyI18n` خودش `data-i18n` را پر می‌کند؛ `#browser-crumb` و گزینه‌های select که در JS ساخته می‌شوند را خودت با `t()` پر کن. یادت باشد `applyLang` بعد از تغییر زبان این ویو را دوباره رندر کند (اگر `applyLang` ویو فعال را reload می‌کند، مسیر browser را هم اضافه کن).

### ۶) تست‌ها و پذیرش

- `tests/test_web.py`: یک کلاس `BrowserSpaTest` با خواندن `webui/app.js`/`index.html`/`styles.css` و assertهای منبعی (الگوی `FolderDeleteSpaTest`): وجود nav/دکمه‌ها/ویو با همان idها، کلاس‌های CSS قراردادی (`.bm-card`, `.browser-tab.active`, `.hist-day`), توابع `openBrowser`, `loadBrowser`, `openBookmarkDialog`, فراخوانی‌های `vault.bookmark_list`/`vault.bookmark_save`/`vault.bookmark_delete`/`vault.history_list`/`vault.history_delete`/`vault.history_clear`, و نبود `innerHTML` برای دادهٔ بوک‌مارک/تاریخچه.
- `tools/ui_probe.py`: در `build_vault()` یک بوک‌مارک دسته‌دار، یکی بدون دسته، و ۳ بازدید تاریخچه (دو امروز، یکی دیروز) با `session.save_bookmark(...)` و `session.record_history([...])` بکار (امضاها را از تسک داده بخوان).
- `tools/ui_probe_browser.js` (تازه) — با `./.venv/bin/python tools/ui_probe.py /tmp/browser.png tools/ui_probe_browser.js` اجرا شود و همهٔ خطوط `PASS` باشند:
  1. آیتم «مرورگر» در سایدبار هست و با کلیک ویو باز می‌شود؛ تب‌ها و شمارش‌ها درست‌اند.
  2. کارت‌های بوک‌مارک (۳)، عنوان/لینک/دسته/توضیحات؛ فیلتر دسته («بدون دسته» فقط ۱ کارت)؛ جست‌وجو (یک کارت)؛
  3. دیالوگ «بوک‌مارک جدید» باز می‌شود، فیلدها پر و ذخیره می‌شود → کارت چهارم ظاهر می‌شود؛ ویرایش عنوان → متن کارت عوض می‌شود؛ حذف با تأیید → کارت کم می‌شود.
  4. تب تاریخچه: سربرگ‌های روز («امروز»، «دیروز»)، ردیف‌ها با ساعت/عنوان؛ حذف یک ردیف؛ «پاک کردن همهٔ تاریخچه» با تأیید → حالت خالی.
  5. تغییر زبان به en (اگر ویو بعدش می‌ماند) یا حداقل `data-i18n`ها کلید `browser.` دارند.
- `./.venv/bin/python tests/run_tests.py --only web -q` و `--only i18n -q` سبز (خروجی را در گزارش بگذار).

## گزارش پایانی

فارسی کوتاه: فایل‌ها، خروجی خام تست‌ها و probe، انحراف‌ها. کامیت/تگ/ری‌استارت نکن.
