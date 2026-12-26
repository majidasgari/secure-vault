# TASK_SPEC — رفع گیر کردن برنامه بعد از اثر انگشت (خطای `no such column: project` هنگام باز کردن استور)

**ممنوع:** کامیت نکن، تگ نزن. به `/data/Vault` (والت واقعی کاربر) دست نزن. تست موجود را حذف یا
سست نکن. فقط فایل‌های زیر را تغییر بده، هیچ فایل دیگری را.

## نشانه (اندازه‌گیری‌شده روی همین ماشین)

بعد از اسکن اثر انگشت، پنجرهٔ باز کردن روی «در انتظار اثر انگشت...» می‌ماند و پروسه با یک هسته
۱۰۰٪ CPU می‌چرخد. در `~/.local/state/secure-vault/gui.log`:

```
CRITICAL vault.gui: unhandled exception in the main thread:
  File "src/vault/ui/app.py", line 750, in _on_fingerprint_finished
    self._adopt_master_key(payload["key"])
  File "src/vault/ui/app.py", line 809, in _adopt_master_key
    self.session.unlock_with_master_key(key)
  File "src/vault/core/session.py", line 210, in unlock_with_master_key
    self._open_with_master_key(candidate)
  File "src/vault/core/session.py", line 223, in _open_with_master_key
    self._store = SecureStore.open(self._home, master_key, self._runtime)
  File "src/vault/core/store.py", line 274, in open
    conn = cls._connect(dec_path)
  File "src/vault/core/store.py", line 168, in _connect
    conn.executescript(_SCHEMA)
sqlite3.OperationalError: no such column: project
```

## ریشهٔ اصلی (در `src/vault/core/store.py`)

`_SCHEMA` شامل این خط است:

```sql
CREATE INDEX IF NOT EXISTS idx_chats_project ON chats(project);
```

`_connect` اول `conn.executescript(_SCHEMA)` را اجرا می‌کند و **بعد** `cls._migrate_chats(conn)`.
برای استوری که جدول `chats` آن از نسخهٔ قبلی (قبل از ستون `project`) است، `CREATE TABLE IF NOT
EXISTS chats` کاری نمی‌کند و بعدش ساخت ایندکس روی ستون ناموجود می‌ترکد. نتیجه: `SecureStore.open`
استثنا می‌دهد و والت با هیچ روشی (اثر انگشت یا گذرواژه) باز نمی‌شود. تست موجود
(`tests/test_chats.py::test_store_migrates_pre_project_chats_schema`) فقط `_migrate_chats` را
مستقیم صدا می‌زند و از `_connect`/`_SCHEMA` عبور نمی‌کند، برای همین این باگ را ندیده است.

## اصلاح ۱ — `src/vault/core/store.py`

- خط `CREATE INDEX IF NOT EXISTS idx_chats_project ON chats(project);` را از `_SCHEMA` بردار.
- در `_migrate_chats`، بعد از بلوک `if cols and "project" not in cols:` (یعنی در هر دو حالت:
  هم وقتی `ALTER TABLE` اجرا شد و هم وقتی ستون از قبل بود) این را بدون شرط اجرا کن:

```python
conn.execute("CREATE INDEX IF NOT EXISTS idx_chats_project ON chats(project)")
```

بقیهٔ `_SCHEMA` و `_migrate_chats` بدون تغییر. استور نوساخته هم باید بعد از `_connect` ایندکس
`idx_chats_project` را داشته باشد (چون `_migrate_chats` همیشه صدا زده می‌شود).

## اصلاح ۲ — `src/vault/ui/app.py`

نیمهٔ دوم نشانه: استثنای غیر `VaultError` (مثل همین `sqlite3.OperationalError`) از اسلات Qt در
`_on_fingerprint_finished` بیرون می‌زند، صفحهٔ باز کردن در حالت مشغول («در انتظار اثر انگشت...»)
قفل می‌ماند و برنامه با CPU کامل می‌چرخد.

- در `_adopt_master_key` علاوه بر `except VaultError`، `except Exception` هم بگیر: خطا را با
  `LOG.exception` (یا `LOG.warning` با متن استثنا) ثبت کن، با
  `self.unlock_screen.set_fingerprint_busy(False, error_message(exc))` حالت مشغول را پاک کن و
  `False` برگردان. (در `finally` پاک‌سازی `key` مثل الان بماند.)
- در `_on_fingerprint_finished` شاخهٔ `if payload.get("ok") and payload.get("key") is not None:`
  را طوری صدا بزن که هیچ استثنایی از اسلات بیرون نزند (مثلاً `try/except Exception` دور فراخوانی
  `_adopt_master_key` با `LOG.exception` و `set_fingerprint_busy(False, ...)`). بعد از هر شکست،
  `self._scanning` نباید `True` بماند و فیلد گذرواژه باید دوباره قابل استفاده باشد.

هیچ تغییر رفتاری دیگری در جریان اثر انگشت نده (حالت‌های auto-scan و retry دست‌نخورده).

## تست رگرسیون — `tests/test_chats.py`

یک تست جدید کنار `test_store_migrates_pre_project_chats_schema` اضافه کن که **از مسیر واقعی
`_connect`** عبور کند:

1. یک استور/سشن با یک چت بساز.
2. مثل تست موجود، شکل قدیمی جدول‌ها را بساز: `chats` بدون ستون `project` و `fts_chats` قدیمی
   بدون `project`، با همان یک ردیف.
3. اتصال را ببند (یا استور را close کن) و بعد `SecureStore.open(home, master_key, runtime)` (یا
   حداقل `SecureStore._connect(dec_path)`) را صدا بزن — باید **بدون استثنا** برگردد.
4. نتیجه: ستون `project` در `chats` و `fts_chats` هست، ایندکس `idx_chats_project` وجود دارد،
   ردیف قدیمی سالم است (`get_chat` همان عنوان را می‌دهد و `project == ""`) و جست‌وجوی متنی روی
   همان چت جواب می‌دهد.

## پذیرش (خروجی واقعی را در گزارش بیاور)

```bash
cd tests && ../.venv/bin/python -m unittest test_chats
cd .. && ./.venv/bin/python tests/test_store.py
```

هر دو باید کامل سبز باشند. در پایان گزارش بده: فایل‌های تغییریافته، خروجی واقعی دو دستور بالا،
و فهرست انحراف‌ها (اگر بود).
