# تسک: پل مرورگر گاوصندوق — سطح «یادداشت سریع» (فهرست پوشه‌ها + ذخیرهٔ یادداشت + یادگیری)

**قبل از هر کاری، `AGENTS.md` ریشه را کامل بخوان — این قاعده برای هر پیام این نشست است، نه فقط پیام اول.** (این ریپو `AGENTS.md` ندارد؛ به جای آن `README.md` ریشه و همین فایل `TASK_SPEC_BROWSER_NOTES.md` را کامل بخوان و به آن‌ها عمل کن.)

## ممنوعیت‌ها (خط اول)

- **کامیت نکن، تگ نزن، پوش نکن.**
- `README.md` ریشه و `docs/SECURITY.md` را بخوان.
- فقط این فایل‌ها را تغییر بده: `src/vault/api/browser.py`، `src/vault/api/service.py`،
  `src/vault/web/api.py`، `src/vault/web/server.py`، `tests/test_browser_autofill.py`.
  هیچ فایل دیگری را تغییر نده (نه `ui/*`، نه `core/*`، نه `webui/*`).
- در `git status` تغییرات uncommitted (`src/vault/api/mcp_server.py`،
  `tests/test_mcp_protocol.py`، `TASK_SPEC_chat_schema_gemini.md`) مال تسک دیگری است: دست نزن،
  برنگردان، `git checkout`/`git reset` نزن.
- پیمان فعلی پل مرورگر را پهن نکن جز همان دو متد زیر؛ هیچ route یا متد عمومی‌تری اضافه نکن.

## مسئله

هرمس‌لایت می‌خواهد از «انتخاب متن صفحه / جواب چت / کل چت» یک یادداشت در گاوصندوق بسازد
(با انتخاب پوشه از بین ۵ پوشهٔ اخیر یا هر پوشهٔ دیگر، و اختیاری «افزودن به یادگیری»).
پل مرورگر گاوصندوق (`/api/autofill/*`) امروز فقط سطح رمز/کارت است و هیچ راهی برای دیدن
پوشه‌ها یا نوشتن یادداشت ندارد. این تسک آن سطح را **کوچک و بسته** اضافه می‌کند.

## قرارداد بسته (دقیقاً همین)

### دو متد جدید نقش `browser` (فقط توکن مرورگر)

در `api/service.py` در جدول `_ROUTES` کنار بقیهٔ `vault.browser_*` (همه با `_BROWSER_ONLY`):

```
"vault.browser_folders":   (_h_browser_folders, _BROWSER_ONLY),
"vault.browser_note_save": (_h_browser_note_save, _BROWSER_ONLY),
```

هندلرها مثل بقیه `_require_browser()` را صدا می‌زنند و به `BrowserBridge` می‌سپارند.

### `BrowserBridge.folders()`

- خروجی: `{"folders": [{"path": "/تحقیقات/ترجمه", "name": "ترجمه"}, ...], "root": "/"}`
  - همهٔ پوشه‌های گاوصندوق از `session.index.walk("/")` (فقط `is_dir`)؛ `path` با `/` آغاز
    می‌شود، `name` آخرین جزء. مرتب‌سازی: `path` صعودی.
  - اگر گاوصندوق قفل باشد `VaultLocked` (مثل `status`/`match`؛ metadata است).
  - پوشه‌های زیر `/رمزها` حذف شوند (درخت اعتبارنامه در فهرست انتخاب پوشهٔ یادداشت نمی‌آید).
  - این متد quiet نیست (یک سطر access_log با tool=`vault.browser_folders` مثل بقیه، خود
    `Service.dispatch` می‌نویسد).

### `BrowserBridge.note_save(folder, title, content, learning=False)`

ورودی‌ها (رشته‌ها؛ اعتبارسنجی سخت‌گیرانه مثل `save_check`/`save`):

- `folder`: مسیر مطلق پوشه با `/` آغازین. باید وجود داشته باشد و `is_dir` باشد
  (اگر نبود `BAD_REQUEST` با کد `folder_not_found`). `/` مجاز است. اگر درخت زیر
  `/رمزها` باشد → `PERMISSION_DENIED` با کد `note_in_credential_tree`.
  هیچ `..` یا جزء خالی/`.` مجاز نیست.
- `title`: پس از `strip()` نباید خالی باشد؛ حداکثر ۱۲۰ نویسه؛ کاراکترهای `/`، `\` و
  کنترلی (`ord < 32`) حذف یا به `-` تبدیل شوند (مثل `_safe_name` خودتان)؛ اگر خالی شد
  `BAD_REQUEST` کد `note_title_invalid`.
- `content`: تمیزنشده ذخیره می‌شود (همان‌طور که آمده)؛ نباید خالی باشد (خالی →
  `BAD_REQUEST` کد `note_empty`); حداکثر `NOTE_MAX_CHARS = 200_000` نویسه
  (`BAD_REQUEST` کد `note_too_long`).
- `learning`: بولین (پیش‌فرض false).

رفتار:

1. `_require_usable()` + `_require_saving()` (همان دو مجوز موجود: پل روشن و ذخیرهٔ مرورگر
   مجاز).
2. نام فایل نهایی در همان پوشه: `<title>.md`؛ اگر وجود داشت ` (2)»، ` (3)» … (همان
   منطق `_free_path` اما در پوشهٔ انتخابی، نه `رمزها/مرورگر`). پوشه را نساز — نبودش خطاست.
3. نوشتن با `session.write_file(path, content, ...)` در سطح `normal` (همان صدایی که
   `write_file` برای فایل تازه می‌نویسد؛ هیچ `set_sensitivity` لازم نیست).
4. یادداشت فایل اجباری (قاعدهٔ ثابت پروژه): `session.set_file_note(path, f"یادداشت سریع — {title}")`.
   اگر خطای **قاعده‌ای/مجوزی** خورد (نه خطای SQLite)، نوشتن یادداشت را قربانی نکن؛ فقط
   رویداد را ثبت کن و ادامه بده. خطای واقعی بنویس/بازگردان.
5. اگر `learning` درست بود: `session.learning_start(path)` (idempotent). خطای آن هم مثل
   بند ۴: پاسخ صادقانه `{"learning": false}` با `learning_error` بده، ولی نوشتن فایل را
   خراب نکن.
6. خروجی: `{"path": "<path نهایی مطلق>", "created": true, "learning": <bool>}`.
7. پادزهر سوءاستفاده: سقف نرخ مثل saveها — یک deque جدید در `BrowserBridge.__init__` و
   ثابت `NOTE_RATE = (limit=30, window=60.0)`؛ فراتر از آن `RATE_LIMITED` با کد
   `too_many_notes`. (الگوی `self._note(...)` و `_recent` را کپی کن.)
8. audit: خود `Service.dispatch` تک‌سطر با tool=`vault.browser_note_save` و
   `source=browser` می‌نویسد؛ هیچ محتوایی از یادداشت یا عنوان در access_log یا فعالیت
   ترای نرود.

### مسیرهای HTTP (`web/api.py` + `web/server.py`)

در `web/api.py` (الگوی `autofill_*` و `_autofill_call` کنار هم):

- `GET  /api/notes/folders` → `vault.browser_folders` {} (فیلدهای پاسخ نباید محتوای فایل
  داشته باشند).
- `POST /api/notes/save` → `vault.browser_note_save` با
  `{"folder", "title", "content", "learning"}` (بررسی نوع سخت‌گیرانه مثل `_autofill_credential`؛
  کلید ناشناس رد شود یا نادیده گرفته شود — یکی را انتخاب و تست کن).

در `web/server.py`:

- `_bridge_route(method, path)` باید `/api/notes/` را هم برگرداند تا در حالت
  `bridge_only` (دسکتاپ shell) هم کار کند.
- احراز هویت مثل `/api/autofill/*`: `_authorized_browser()` (توکن مرورگر، نه توکن وب).
  توکن وب روی این مسیرها باید 401 بدهد.
- `loopback_only` مثل `reveal-card`/`save`: `POST /api/notes/save` فقط از
  `127.0.0.1`/`::1` پذیرفته شود (بقیه `FORBIDDEN` + `log_bad_browser_token(code="FORBIDDEN")`).
  `GET /api/notes/folders` هم فقط loopback.
- `web/api.py`: `vault.browser_note_save` در `MUTATING_METHODS` نیست (روتین `/api/call`
  بالای فایل را ببین؛ این مسیر از `/api/call` نمی‌آید و رویداد `data_changed` باید در
  `_notes_call`/هندلر خودش publish شود تا SPA تازه کند — اگر الگوی `_autofill_call`
  این کار را نمی‌کند، هم‌سبک همان بمان و در پاسخ بگو).

## تست‌ها (`tests/test_browser_autofill.py`)

یک `NotesTest` اضافه کن (با همان fixture/helps موجود برای ساختن گاوصندوق موقت):

1. `folders`: پوشه‌های ساخته‌شده با `path`/`name` برمی‌گردند، `/رمزها` و زیرش نیست،
   با توکن وب 401، با توکن مرورگر 200.
2. `note_save`: فایل در پوشهٔ انتخابی ساخته می‌شود، محتوا بایت‌به‌بایت یکی است،
   `learning: false` نباید سطر learning بسازد.
3. `learning: true`: سطر learning در `meta.sqlite` هست و پاسخ `learning: true`.
4. نام تکراری: دو بار با یک عنوان → فایل دوم `... (2).md`، اولی دست‌نخورده.
5. پوشهٔ ناموجود → `BAD_REQUEST` (`folder_not_found`)؛ `/رمزها/...` →
   `PERMISSION_DENIED` (`note_in_credential_tree`)؛ عنوان خالی یا فقط `/` →
   `note_title_invalid`؛ محتوای خالی → `note_empty`؛ > 200k → `note_too_long`.
6. سقف نرخ: با گذاشتن ساعت/شمارنده غلبه کن (مثل تست‌های save_rate موجود) → `too_many_notes`.
7. access_log: دقیقاً یک سطر allow با tool=`vault.browser_note_save` و هیچ نشتی از متن
   یادداشت/عنوان در ستون‌های لاگ نباشد؛ و یک سطر برای `vault.browser_folders`.
8. `bridge_only` (اگر تست موجود برای listener bridge-only هست): `/api/notes/*` روی آن
   listener سرو می‌شود و `/api/call` همچنان 404/403 می‌ماند.
9. `/api/autofill/*` قدیمی دست‌نخورده‌اند (تست‌های قبلی سبز بمانند).

اجرا: `./.venv/bin/python tests/run_tests.py --only browser_autofill -q` (خروجی را به فایل
بده و `grep -E '^(FAIL|ERROR): '` را ببین؛ خودت پشت سر هم لوپ نزن).

## پایان کار

- `git diff --stat` را بده و بگو کدام تست‌ها اجرا و سبز شدند.
- بیلد/کامیت/ری‌استارت اپ وظیفهٔ من است: نه اپ گاوصندوق را ری‌استارت کن، نه کامیت.
