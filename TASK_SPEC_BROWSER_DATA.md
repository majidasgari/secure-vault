# تسک: بخش «مرورگر» گاوصندوق امن — لایهٔ داده، ژورنال، API و پل همگام‌سازی (بوک‌مارک‌ها + تاریخچهٔ مرورگر)

**قبل از هر کاری، `AGENTS.md` ریشه را کامل بخوان — این قاعده برای هر پیام این نشست است، نه فقط پیام اول.** (این ریپو `AGENTS.md` ندارد؛ به جای آن `README.md` ریشه، `docs/SECURITY.md` و همین فایل `TASK_SPEC_BROWSER_DATA.md` را کامل بخوان و به آن‌ها عمل کن.)

## ممنوعیت‌ها (خط اول)

- **کامیت نکن، تگ نزن، پوش نکن.**
- در `git status` الان دو فایل تغییر uncommitted دارند (`src/vault/api/mcp_server.py`، `tests/test_mcp_protocol.py`) و `TASK_SPEC_chat_schema_gemini.md` untracked است — مال تسک دیگری است: **دست نزن، برنگردان، `git checkout`/`git reset` نزن** و در این تسک اصلاً سراغ MCP tools نرو (ابزار MCP تازه اضافه نمی‌شود).
- فقط این فایل‌ها را تغییر بده:
  - جدید: `src/vault/core/browser_data.py`، `tests/test_browser_data.py`
  - ویرایش: `src/vault/core/store.py`، `src/vault/core/session.py`، `src/vault/core/journal.py`، `src/vault/api/service.py`، `src/vault/api/browser.py`، `src/vault/web/api.py`، `src/vault/web/server.py`، `tests/test_browser_autofill.py`
  - هیچ فایل دیگری نه: نه `webui/*`، نه `ui/*`، نه `i18n/*`، نه `mcp_server.py`، نه `test_mcp_protocol.py`، نه `docs/MCP.md` (رابط وب در تسک جداگانه‌ای می‌آید).
- کد موجود را «تمیزکاری» نکن؛ فقط قرارداد زیر را پیاده کن. تست‌های موجود باید سبز بمانند.

## مسئله

گاوصندوق می‌خواهد دو بخش تازه داشته باشد: **بوک‌مارک‌ها** (لینک + عنوان + توضیحات اختیاری + دسته‌بندی) و
**تاریخچهٔ مرورگر** (زمان + لینک + عنوان صفحه). منبع اصلی، همگام‌سازی خودکار از هرمس براوزر است
(پل مرورگر) و کاربر هم می‌تواند در گاوصندوق بوک‌مارک بسازد/ویرایش کند. داده‌ها باید مثل «لاگ چت‌ها»
در `secure.store` ( رمزنگاری‌شده) باشند، در ژورنال چنددستگاهه سینک شوند و روی گوشی (که فقط
`secure.store` را به‌صورت snapshot می‌خواند) دیده شوند. این تسک فقط لایهٔ داده/API/پل است؛ رابط وب
در تسک بعدی (`TASK_SPEC_BROWSER_UI.md`) می‌آید.

## قرارداد بسته (دقیقاً همین)

### ۱) `src/vault/core/browser_data.py` (تازه؛ مثل `core/chats.py` و `core/learning.py` بدون Qt و SQLite)

همهٔ نرمال‌سازی/اعتبارسنجی مشترک store/session/bridge این‌جاست و تست واحد دارد:

- `normalize_bookmark_url(value) -> str`: باید `str` باشد؛ `strip()`؛ ۱..۲۰۴۸ نویسه؛ الگوی
  `^[A-Za-z][A-Za-z0-9+.\-]*:\S+$` (scheme دارد و فاصله/کاراکتر کنترلی ندارد)؛ وگرنه
  `BadRequest("bookmark_url_invalid")`. کاراکترهای کنترلی (`ord < 32`) اول حذف/رد.
- `normalize_bookmark_title(value) -> str`: `unicodedata.normalize("NFC", ...)`، `strip()`، حذف
  کاراکترهای کنترلی، جمع‌کردن فاصله‌ها (`" ".join(split())`)؛ ۱..۳۰۰ نویسه؛ وگرنه
  `BadRequest("bookmark_title_invalid")`.
- `normalize_bookmark_description(value) -> str`: `None`→`""`؛ نه `str` → `BadRequest("invalid_field",
  details={"field": "description"})`؛ حذف کاراکترهای کنترلی؛ `strip()`؛ برش به ۴۰۰۰ نویسه (بدون خطا).
- `normalize_bookmark_category(value) -> str`: `None`→`""`؛ نه `str` → `BadRequest("invalid_field",
  details={"field": "category"})`؛ `strip()`، جمع‌کردن فاصله‌ها، حذف کنترل‌ها؛ برش به ۶۰ نویسه؛ خالی = بدون دسته.
- `normalize_history_url(value) -> str`: مثل URL بوک‌مارک ولی سقف ۴۰۹۶ نویسه؛ خطا `BadRequest("history_url_invalid")`.
- `normalize_history_title(value, *, limit=500) -> str`: هر چیزی → رشته؛ حذف کنترل‌ها؛ `strip()`؛ جمع‌کردن فاصله‌ها؛ برش به `limit`.
- `normalize_visit_count(value) -> int`: `int` (نه bool) و ≥۱؛ نامعتبر → ۱؛ سقف ۱_۰۰۰_۰۰۰.
- `BOOKMARK_SORTS = ("updated_desc", "title_asc", "created_desc")`
- `fold(text) -> str`: `normalize_fa(text).casefold()` (برای جست‌وجو).
- `matches_query(query, *fields) -> bool`: query خالی → True؛ وگرنه همهٔ توکن‌های فاصله‌ای `fold(query)`
  باید در اجتماع `fold` همهٔ فیلدها باشند.
- `hermes_bookmark_id(url) -> str`: `"bm_hermes_" + sha1(url.encode("utf-8")).hexdigest()[:16]` —
  شناسهٔ قطعی (idempotent) بوک‌مارک‌های همگام‌شده از هرمس.
- `MAX_SYNC_HISTORY_ENTRIES = 500`، `MAX_SYNC_BOOKMARKS = 500`، `MAX_SYNC_REMOVE = 500`،
  `MAX_SYNC_CHATS = 50`، `MAX_SYNC_CHAT_CHARS = 4_000_000`.

### ۲) `src/vault/core/store.py` — جدول‌ها و متدها

به `_SCHEMA` اضافه کن (مثل `chats`؛ `CREATE TABLE IF NOT EXISTS` روی `secure.store` موجود خودش اجرا می‌شود):

```sql
CREATE TABLE IF NOT EXISTS bookmarks(
  bookmark_id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bookmarks_updated ON bookmarks(updated_at DESC);
CREATE TABLE IF NOT EXISTS browser_history(
  url TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  visited_at INTEGER NOT NULL,
  visit_count INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_browser_history_visited ON browser_history(visited_at DESC);
```

متدهای `SecureStore` (نام‌ها قطعی؛ همه خواندن/نوشتن DB داخلی، بدون commit در سطح store مثل بقیه):

- `_bookmark_row(row) -> dict` (شکل خروجی: `{id, url, title, description, category, source, created_at, updated_at}`
  که `id` از `bookmark_id` می‌آید).
- `upsert_bookmark(record: dict) -> dict`: `INSERT ... ON CONFLICT(bookmark_id) DO UPDATE SET
  url=excluded.url, title=excluded.title, description=excluded.description, category=excluded.category,
  source=excluded.source, updated_at=excluded.updated_at` (یعنی `created_at` محلی حفظ می‌شود). خروجی ردیف کامل.
- `get_bookmark(bookmark_id) -> dict | None`
- `find_bookmark_by_source(source: str, url: str) -> dict | None`
- `all_bookmarks() -> list[dict]`: مرتب `updated_at DESC, bookmark_id ASC`.
- `delete_bookmark(bookmark_id) -> bool` (`rowcount > 0`).
- `_history_row(row) -> dict` (`{url, title, visited_at, visit_count, source, created_at, updated_at}`).
- `upsert_history_entry(entry: dict) -> None`:
  ```sql
  INSERT INTO browser_history(url,title,visited_at,visit_count,source,created_at,updated_at)
  VALUES(?,?,?,?,?,?,?)
  ON CONFLICT(url) DO UPDATE SET
    title=excluded.title,
    visited_at=MAX(browser_history.visited_at, excluded.visited_at),
    visit_count=MAX(browser_history.visit_count, excluded.visit_count),
    source=excluded.source,
    updated_at=MAX(browser_history.updated_at, excluded.updated_at)
  ```
- `get_history_entry(url) -> dict | None`
- `all_history() -> list[dict]`: مرتب `visited_at DESC, url ASC`.
- `delete_history_entry(url) -> bool` (`rowcount > 0`).
- `clear_history(before_ms: int | None = None) -> list[str]`: URLهای حذف‌شده را برمی‌گرداند
  (اگر `before_ms` داده شد فقط `visited_at < before_ms`).
- `count_bookmarks() -> int` / `count_history() -> int` (برای تست/گزارش، اختیاری).

### ۳) `src/vault/core/session.py` — متدها و ژورنال

همه با `_require_unlocked()` (داده در `secure.store` است) و نوشتن‌ها با `_require_writable("<tool>")`.
الگوی `save_chat`/`_journal_op`/`_log`/`_emit_activity` را کپی کن. **هیچ URL/عنوان/توضیحی در ستون‌های
`access_log`، `activity` یا payload ژورنالِ خام نرود** (جز داخل payload رمزشده).

- `save_bookmark(*, url, title, description="", category="", bookmark_id=None, source="", actor=SOURCE_UI, emit_op=True) -> dict`:
  - اعتبارسنجی با `browser_data`؛ `bookmark_id` اگر داده شد باید معتبر (`str` ۱..۱۲۰ نویسه از
    `[A-Za-z0-9._-]`) و اگر موجود نبود **تازه با همان id** ساخته شود؛ اگر تکراری بود به‌روزرسانی (created_at و source قبلی حفظ؛ updated_at=now).
  - ساخت تازه بدون id: `id = f"bm_{now_ms()}_{secrets.token_hex(2)}"`، `source` همان آرگومان (پیش‌فرض `""`).
  - `store.upsert_bookmark(...)`، `flush()`.
  - اگر `emit_op`: یک `_journal_op("bookmark", f"bookmarks/{id}", bump=False, action="upsert", bookmark_id=id, sealed=self._seal_note(json.dumps(record_fields, ensure_ascii=False, sort_keys=True)))`
    که `record_fields` = `{bookmark_id,url,title,description,category,source,created_at,updated_at}`.
  - `_log(source=actor, tool="save_bookmark", target_path=f"bookmarks/{id}", outcome="allow")` و
    `_emit_activity(kind="write", tool="save_bookmark", path=f"bookmarks/{id}", sensitivity="normal", outcome="allow")` (بدون عنوان/URL).
  - خروجی `{"bookmark": <dict کامل>, "created": bool}`.
- `delete_bookmark(bookmark_id, *, actor=SOURCE_UI, emit_op=True) -> bool`:
  - `bookmark_id` باید `str` غیرخالی ≤۱۲۰ نویسه؛ نبودش `NotFound("bookmark_not_found")`؟ نه: خروجی
    `{"deleted": bool}` ساده؛ اگر ردیف نبود `deleted=False` و بدون op. اگر حذف شد: `flush()`،
    `_journal_op("bookmark", f"bookmarks/{id}", bump=False, action="delete", bookmark_id=id)`، log/activity.
  - خروجی `{"deleted": bool}`.
- `list_bookmarks(query="", category=None, sort="updated_desc") -> dict`:
  - `query` رشته (پیش‌فرض "")؛ `category`: `None` = همه، `""` = فقط بدون دسته، غیرخالی = آن دسته (مقایسهٔ folded)؛
    `sort` باید در `BOOKMARK_SORTS` باشد وگرنه `BadRequest("invalid_sort")`.
  - فیلتر با `browser_data.matches_query(query, title, url, description)`.
  - مرتب‌سازی: `updated_desc` = `(-updated_at, id)`، `created_desc` = `(-created_at, id)`،
    `title_asc` = `(fold(title), -updated_at, id)`.
  - خروجی: `{"bookmarks": [...], "total": len, "categories": [{"name": str, "count": int}, ...], "uncategorized": int}`
    که `categories` روی همهٔ ردیف‌های ذخیره‌شده (نه فقط فیلترشده) ساخته می‌شود، فقط دسته‌های غیرخالی،
    مرتب بر اساس `fold(name)`، و `uncategorized` تعداد همهٔ ردیف‌های بدون دسته.
- `apply_meta_history(models...)` نه — نام‌های تاریخچه:
- `record_history(entries: list[dict], *, source="", actor=SOURCE_UI, emit_op=True) -> int`:
  - `entries` باید `list` (اگر نه → `BadRequest("invalid_entries")`)؛ هر آیتم dict با `url`/`title`/
    `visited_at`/`visit_count` و اختیاری `updated_at`؛ آیتم نامعتبر (URL خطای `BadRequest`) **رد شود** و
    شمارش نشود (بعداً همه یا هیچ نیست؛ دانه‌دانه). `visited_at` و `updated_at` باید int/float مثبتِ ms
    باشند (اگر ثانیه‌ای < 10^10 بود ×۱۰۰۰ مثل `chats.parse_timestamp`؛ از `chats_mod.parse_timestamp` استفاده کن).
    `source`: آرگومان (پیش‌فرض `""`).
  - هیچ ردیف جدیدی با `visited_at < موجود` بازنویسی نمی‌شود (`upsert_history_entry` خودش MAX دارد).
  - `flush()` یک بار. اگر ≥۱ ردیف نوشته شد و `emit_op`: یک op واحد
    `_journal_op("webhistory", "browser/history", bump=False, sealed=self._seal_note(json.dumps({"entries": [{url,title,visited_at,visit_count,source,updated_at}...], "removed": []}, ...)))`
    (فقط ردیف‌های واقعاً معتبر/نوشته‌شده).
  - log یک‌بار: `_log(source=actor, tool="record_history", target_path="browser/history", outcome="allow")`؛
    activity یک‌بار: `kind="write", tool="record_history", path="browser/history", sensitivity="normal"`.
  - خروجی: تعداد ردیف‌های نوشته‌شده (int).
- `list_history(query="", from_ms=None, to_ms=None, limit=100, offset=0) -> dict`:
  - فیلتر `matches_query(query, title, url)`؛ `from_ms`/`to_ms` روی `visited_at` (شامل دو سر)؛
    `limit` برش به بازهٔ 1..500 (پیش‌فرض ۱۰۰)، `offset` ≥۰.
  - مرتب `visited_at DESC, url ASC`.
  - خروجی: `{"entries": [{url,title,visited_at,visit_count,source}, ...], "total": <تعداد کل قبل از page>}`.
- `delete_history(url, *, actor=SOURCE_UI, emit_op=True) -> dict`:
  - `url` باید `str` غیرخالی ≤۴۰۹۶؛ نبودش `{"deleted": False}`. اگر حذف شد: `flush()`، op
    `_journal_op("webhistory", "browser/history", bump=False, sealed=self._seal_note(json.dumps({"entries": [], "removed": [{"url": url, "updated_at": now_ms()}]})))`، log/activity؛ خروجی `{"deleted": True}`.
- `clear_history(before_ms=None, *, emit_op=True) -> dict`:
  - `removed_urls = store.clear_history(before_ms)`؛ اگر خالی: `{"removed": 0}`. وگرنه `flush()`؛ op با
    payload رمزشده `{"entries": [], "removed": [{"url": u, "updated_at": now} ...]}` وقتی `before_ms` داده شد،
    یا `{"entries": [], "remove_all": True, "updated_at": now}` وقتی `before_ms is None`؛ log/activity؛
    خروجی `{"removed": len}`.
- `sync_hermes_bookmarks(bookmarks: list[dict], remove: list[str], *, actor=SOURCE_BROWSER) -> dict`:
  - فقط برای پل: `bookmarks` لیست `{url,title,category}` (اعتبارسنجی در bridge)؛ برای هر کدام:
    `existing = store.find_bookmark_by_source("hermes-browser", url)`؛
    اگر بود: `save_bookmark(..., bookmark_id=existing["id"], url=url, title=title,
    description=existing["description"], category=category, actor=actor)` (توضیحات گاوصندوق حفظ می‌شود)؛
    اگر نبود: `save_bookmark(bookmark_id=browser_data.hermes_bookmark_id(url), url=url, title=title,
    description="", category=category, source="hermes-browser", actor=actor)`.
  - `remove`: برای هر url اگر `find_bookmark_by_source("hermes-browser", url)` بود → `delete_bookmark(id, actor=actor)`.
  - خروجی `{"upserted": n, "removed": m}`. (این متد خودش log/activity جدا نمی‌نویسد — فراخواننده‌ی
    bridge داخل `quiet_scan` صدا می‌زند تا فقط یک سطر لاگ برای کل درخواست بماند؛ اما `_journal_op` باید
    برای هر تغییر ثبت شود چون `quiet_scan` فقط log/activity را خفه می‌کند — رفتار `quiet_scan` را در
    `core/credentials.py` بخوان و مطمئن شو `_journal_op` زیر آن از کار نمی‌افتد؛ اگر می‌افتد، پارامتر
    جدا برای خفه‌کردن لاگ بده یا `quiet_scan` را دور فقط فراخوانی‌های `_log/_emit_activity` بگذار.)

**اعمال opهای دوردست** در `apply_journal_op` (کنار شاخهٔ `chat`):
- `kind == "bookmark"`: `payload = op["payload"]`؛ `bookmark_id = payload.get("bookmark_id")`؛ اگر
  `action == "delete"` → `store.delete_bookmark(id)`؛ وگرنه `sealed = payload.get("sealed")` → `self._open_note(sealed)` → JSON → `store.upsert_bookmark(record)`؛ `self.flush()`؛ `return "applied"` (هیچ op تازه‌ای نسازد).
- `kind == "webhistory"`: `data = json.loads(self._open_note(payload.get("sealed") or {}))`؛
  - برای هر entry در `data.get("entries", [])`: `existing = store.get_history_entry(url)`؛ اگر
    `existing` و `existing["updated_at"] > incoming.get("updated_at", 0)` → رد (نسخهٔ محلی تازه‌تر)؛
    وگرنه `store.upsert_history_entry(entry)`.
  - برای هر `removed` در `data.get("removed", [])`: اگر `existing` و `existing["updated_at"] <= removed.get("updated_at", 0)` → `store.delete_history_entry(url)`.
  - اگر `data.get("remove_all")`: همهٔ ردیف‌هایی که `updated_at <= data.get("updated_at", 0)` حذف شوند.
  - `self.flush()`؛ `return "applied"`.
- در `src/vault/core/journal.py`: `OP_KINDS` → افزودن `"bookmark"`, `"webhistory"`؛ و در `_apply_one`
  تاپل `if kind in ("tag", "emoji", "icon", "level", "note", "learning", "rel", "chat", ...)` هر دو اضافه شوند
  (پس اگر handler نبود، به‌جای شاخهٔ delete، branches متادیتا اجرا می‌شود).

### ۴) `src/vault/api/service.py` — متدها و مسیرها

هندلرها (الگوی `_h_chat_*`/`_h_browser_*`، با `self._require(...)` و `_text` موجود):

- `vault.bookmark_list` (`_BOTH`): `{query?, category?, sort?}` → `session.list_bookmarks(...)`. `category` اگر در params نبود `None`.
- `vault.bookmark_save` (`_BOTH`): `{id?, url, title, description?, category?}` → `session.save_bookmark(url=..., title=..., description=..., category=..., bookmark_id=params.get("id") or params.get("bookmark_id"), actor=role)`.
- `vault.bookmark_delete` (`_BOTH`): `{id}` → `session.delete_bookmark(...)`.
- `vault.history_list` (`_BOTH`): `{query?, from?, to?, limit?, offset?}` → `session.list_history(query=..., from_ms=params.get("from"), to_ms=params.get("to"), limit=..., offset=...)` (`from`/`to` نام‌های API هستند؛ داخل به `from_ms/to_ms`).
- `vault.history_delete` (`_BOTH`): `{url}` → `session.delete_history(...)`.
- `vault.history_clear` (`_BOTH`): `{before?}` → `session.clear_history(before_ms=params.get("before"))`.
- پل (همه `_BROWSER_ONLY`):
  - `vault.browser_sync_history`: `{entries}` → `self._require_browser().sync_history(params.get("entries"))`
  - `vault.browser_sync_bookmarks`: `{bookmarks, remove}` → `...sync_bookmarks(params.get("bookmarks"), params.get("remove"))`
  - `vault.browser_sync_chats`: `{chats}` → `...sync_chats(params.get("chats"))`
  - `vault.browser_sync_now`: `{}` → `...sync_now()`

### ۵) `src/vault/api/browser.py` — متدهای پل (با سقف نرخ و `quiet_scan`)

ثابت‌های نرخ (کنار `NOTE_RATE`):
`SYNC_HISTORY_RATE = _NoteRate(limit=30, window=60.0)`، `SYNC_BOOKMARKS_RATE = _NoteRate(limit=30, window=60.0)`،
`SYNC_CHATS_RATE = _NoteRate(limit=120, window=60.0)`، `SYNC_NOW_RATE = _NoteRate(limit=6, window=300.0)`.
در `BrowserBridge.__init__` برای هر کدام آرگومان اختیاری (`sync_history_limit=...`, `sync_bookmarks_limit=...`,
`sync_chats_limit=...`, `sync_now_limit=...`) و دک `self._sync_history`/`_sync_bookmarks`/`_sync_chats`/`_sync_now`
بگذار (تست‌ها با limit کوچک مثل الگوی `save_rate` تست می‌کنند). در `_note` از `window` استفاده کن:
`self._note(self._sync_chats, self.sync_chats_limit, "too_many_sync", SYNC_CHATS_RATE.window)` و برای
`sync_now` window = ۳۰۰.

- `sync_history(entries: Any) -> dict`: `self._require_saving()`؛ `entries` باید `list` باشد
  (`BadRequest("invalid_batch")`)؛ `len > MAX_SYNC_HISTORY_ENTRIES` → `BadRequest("sync_too_large")`؛
  `_note` سقف نرخ؛ با `quiet_scan(self.session)` → `n = self.session.record_history(valid_entries, source=SOURCE_BROWSER)`.
  اعتبارسنجی هر آیتم در این‌جا یا در session: آیتم‌های بی‌اعتبار `skipped` شمرده شوند نه خطای کل؛
  خروجی `{"upserted": n, "skipped": m}`. (حداقل یکی از url/title معتبر باشد.)
- `sync_bookmarks(bookmarks: Any, remove: Any) -> dict`: `self._require_saving()`؛ هر دو باید list
  (None = [])؛ سقف‌ها (`MAX_SYNC_BOOKMARKS`, `MAX_SYNC_REMOVE`) → `BadRequest("sync_too_large")`؛ نرخ؛
  هر بوک‌مارک `{url,title,category}` با `browser_data` اعتبارسنجی (بی‌اعتبارها skip)؛ `remove` = لیست urlها؛
  `with quiet_scan`: `res = self.session.sync_hermes_bookmarks(valid, remove_urls, actor=SOURCE_BROWSER)`؛
  خروجی `{"upserted": res["upserted"], "removed": res["removed"], "skipped": skipped}`.
- `sync_chats(chats: Any) -> dict`: `self._require_saving()`؛ list ۱..`MAX_SYNC_CHATS`؛ نرخ؛
  مجموع طول `content` همهٔ پیام‌ها > `MAX_SYNC_CHAT_CHARS` → `BadRequest("sync_too_large")`؛
  با `quiet_scan(self.session)`: برای هر chat:
  - فیلدهای مجاز فقط `id,title,chat_time,source,project,model,tags,messages` (کلید ناشناس نادیده)؛
  - `self.session.save_chat(title=..., messages=..., chat_time=..., source=..., project=..., model=..., tags=..., chat_id=chat.get("id"), actor=SOURCE_BROWSER)`؛
    خطای `VaultError` روی یک گفتگو → آن را در `failed` با `{"id": id, "code": exc.code}` بنویس و ادامه بده
    (کل درخواست fail نشود)؛ خطای غیر `VaultError` را بالا بفرست.
  - خروجی `{"saved": n, "skipped": m, "failed": [...]}`.
- `sync_now() -> dict`: `self._require_usable()` (روشن بودن پل و باز بودن قفل لازم است)؛
  - اگر یک همگام‌سازی ژورنال همین حالا در حال اجراست (`self.session.journal_sync_job().status().get("running")`)
    → `{"started": False, "reason": "running"}`.
  - سقف نرخ `SYNC_NOW_RATE` → اگر رد شد به‌جای خطا `{"started": False, "reason": "throttled"}` برگردان (این
    درخواست عادی است؛ `_note` خطا می‌دهد پس قبل از `_note` خودت بررسی کن یا try/except روی
    `PermissionDenied` با code `too_many_sync` → همین خروجی).
  - وگرنه `self._note(self._sync_now, self.sync_now_limit, "too_many_sync", SYNC_NOW_RATE.window)` و یک
    thread daemon (`threading.Thread(name="browser-sync-now", daemon=True)`) که:
    ```python
    try:
        while True:
            res = self.session.sync_journal() or {}
            if not res.get("more"):
                break
        self.session.publish_reader_snapshot()
    except Exception:
        LOG.exception("browser-triggered sync failed")
    ```
    (مهم: به‌خاطر snapshot گوشی؛ `sync_journal()` بدون `max_ops` خودش تا انتها می‌رود اگر همان‌طور کار می‌کند —
    کد `sync_journal` را بخوان و همان حلقهٔ `journal_sync_job` را الگو کن.) خروجی `{"started": True, "reason": None}`.
    چون این thread خارج از `service._lock` اجرا می‌شود، هیچ قفل dispatch را نگه نمی‌دارد.

### ۶) `src/vault/web/api.py` + `src/vault/web/server.py` — مسیرهای HTTP

- در `web/api.py` (کنار `notes_folders`/`notes_save`/`_notes_call`):
  - `sync_history(payload)`، `sync_bookmarks(payload)`، `sync_chats(payload)`، `sync_vault_now(payload)`
    که payload را با whitelist سخت‌گیرانه (فقط کلیدهای `entries` / `bookmarks`,`remove` / `chats`؛ نوع
    باید list باشد وگرنه `BadRequest` از bridge) به `_autofill_call("vault.browser_sync_*", params, announce_change=True)`
    بفرستند. `_sync_call` اختیاری مثل `_notes_call`.
  - `MUTATING_METHODS` (ابتدای فایل): نام‌های `vault.bookmark_save`, `vault.bookmark_delete`,
    `vault.history_delete`, `vault.history_clear` و چهار `vault.browser_sync_*` را اضافه کن تا SPA تازه شود.
- در `web/server.py`:
  - `_bridge_route`: `if path.startswith("/api/sync/"): return True`.
  - در `_handle` کنار `/api/notes/`: `if path.startswith("/api/sync/"): if not self._authorized_browser(): return; self._route_sync(method, path); return`.
  - `_route_sync(method, path)` مثل `_route_notes`: اول loopback (غیر لوپ‌بک → 403 `FORBIDDEN` + `log_bad_browser_token(code="FORBIDDEN")`)، سپس:
    - `POST /api/sync/history` → `self._send(api.sync_history(self._read_json()))`
    - `POST /api/sync/bookmarks` → `api.sync_bookmarks(...)`
    - `POST /api/sync/chats` → `api.sync_chats(...)`
    - `POST /api/sync/vault-now` → `api.sync_vault_now(...)`
    - غیر آن → 404.
  - توکن وب روی این مسیرها باید ۴۰۱ بدهد (چون `_authorized_browser` است)، و توکن مرورگر روی `/api/call` همچنان نه.

## تست‌ها (`tests/test_browser_data.py` تازه + `tests/test_browser_autofill.py`)

از fixtureهای موجود (`tests/support.py` و `NotesTest` در `test_browser_autofill.py`) برای ساختن گاوصندوق موقت استفاده کن. تست‌های لازم (نام‌ها آزاد، پوشش این بندها اجباری):

1. `browser_data`: نرمال‌سازی/اعتبارسنجی‌ها + `hermes_bookmark_id` قطعی + `matches_query` با نویسه‌های فارسی/ZWNJ.
2. store/session: ساخت/ویرایش/حذف بوک‌مارک، `created_at` در ویرایش حفظ می‌شود و `source`؛ `list_bookmarks` با query/category/sort/categories (شامل «بدون دسته»).
3. تاریخچه: `record_history` چند ردیف، upsert با MAX برای visited_at/visit_count، `list_history` با query/from/to/page، `delete_history`، `clear_history(before)` و `clear_history()`.
4. ژورنال: `save_bookmark` یک op `bookmark` با sealed رمزشده می‌سازد (هیچ URL/عنوانی خام در JSON op نیست)؛ `record_history` یک op `webhistory` می‌سازد؛ اعمال همان opها با `apply_journal_op` روی session دوم (یا مستقیم با `store`) ردیف‌ها را می‌آورد؛ حذف/remove_all هم اعمال می‌شود؛ `OP_KINDS` شامل هر دو.
5. پل: `sync_history`/`sync_bookmarks`/`sync_chats` با توکن مرورگر (شروع از fixture `BrowserBridge`) — بوک‌مارک تازه id `bm_hermes_…` می‌گیرد، ویرایش عنوان/دسته توضیحات گاوصندوق را نگه می‌دارد، remove حذف می‌کند، بوک‌مارک دستی گاوصندوق دست‌نخورده می‌ماند؛ sync_chats گفتگو را با همان id ذخیره می‌کند و بار دوم به‌روزرسانی می‌کند (تعداد کل یکی می‌ماند)؛ `thinking` خاموش = `has_thinking` صفر؛ سقف‌ها و سقف نرخ (`too_many_sync`)؛ `sync_now` وقتی ژورنال در حال اجرا نیست `started:true` (می‌شود با mock کردن `journal_sync_job`/`sync_journal` یا تزریق `blocking` تست کرد؛ مهم: حالت `throttled` و `running` هم تست شوند).
6. مسیرهای HTTP (الگوی تست‌های notes در `test_browser_autofill.py`): با توکن مرورگر ۲۰۰، با توکن وب ۴۰۱، غیرلوپ‌بک ۴۰۳؛ `bridge_only` بودن `/api/sync/*` در `_bridge_route`؛ access_log دقیقاً یک سطر allow برای هر درخواست و **هیچ URL/عنوان/متنی در ستون‌های لاگ**؛ `/api/call` همچنان ۴۰۴/۴۰۳.
7. `tests/test_i18n_keys.py` و بقیهٔ تست‌های موجود سبز بمانند.

## پذیرش

```
cd /data/Codes/secure-vault
./.venv/bin/python tests/run_tests.py --only browser_data -q
./.venv/bin/python tests/run_tests.py --only browser_autofill -q
./.venv/bin/python tests/run_tests.py --only chats -q
./.venv/bin/python tests/run_tests.py --only journal -q
./.venv/bin/python tests/run_tests.py --only i18n -q
```
خروجی هر دستور را در گزارش بگذار (اگر تست موجودی از قبل قرمز بود، در worktree جدا ثابت کن که از قبل قرمز بوده).

## گزارش پایانی

فارسی کوتاه: فایل‌های تغییرکرده، خروجی تست‌ها، تصمیم‌ها/انحراف‌ها. کامیت/تگ/ری‌استارت نکن. رابط وب در تسک بعدی می‌آید؛ به `webui/*` دست نزن.
