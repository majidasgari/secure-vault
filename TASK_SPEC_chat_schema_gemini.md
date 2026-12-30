# TASK_SPEC — سازگار کردن اسکیمای ابزارهای چت MCP با Google Gemini (اتصال جمنای)

**ممنوع:** کامیت نکن، تگ نزن. به `/data/Vault` دست نزن. فقط دو فایل زیر را تغییر بده و هیچ
فایل دیگری را:
- `src/vault/api/mcp_server.py`
- `tests/test_mcp_protocol.py`

## نشانه (اثبات‌شده روی همین ماشین)

جمنای (کانکتور Custom MCP به `https://vault.maxv.ir/mcp`) ابزارهای چت را در لیست کانکتور نشان
می‌دهد ولی مدل می‌گوید `save_chat` «در ابزارهای من در دسترس نیست». علت: Google Gemini API آرایهٔ
نوع در JSON Schema را قبول نمی‌کند. با `GOOGLE_API_KEY` واقعی، `tools/list` سرور عیناً به
`generateContent` مدل `gemini-3-flash-preview` داده شد (بعد از حذف کلیدهای غیرمجاز مثل
`additionalProperties`) و خطای ۴۰۰ برگشت:

```
Invalid JSON payload received. Unknown name "type" at
'tools[0].function_declarations[33].parameters.properties[1].value':
Proto field is not repeating, cannot start list.
...
function_declarations[33] (save_chat), [34] (append_chat_messages),
[35] (list_chats), [37] (search_chats)
```

وقتی همان آرایه‌ها به `"type": "string"` تبدیل شوند، همان درخواست ۲۰۰ OK می‌شود.

## ریشه در `src/vault/api/mcp_server.py`

در `_TOOL_SPECS`، فقط چهار ابزار چت از یونین تایپ استفاده می‌کنند (۸ مورد):
- خط ۵۵۴: `save_chat` → `chat_time`
- خط ۵۸۷: `save_chat` → `messages.items.properties.timestamp`
- خط ۶۰۵: `append_chat_messages` → `chat_time`
- خط ۶۱۶: `append_chat_messages` → `messages.items.properties.timestamp`
- خط ۶۳۸ و ۶۳۹: `list_chats` → `from_time`, `to_time`
- خط ۶۶۹ و ۶۷۰: `search_chats` → `from_time`, `to_time`

همه به شکل `{"type": ["string", "integer", "number"]}` هستند.

## اصلاح — فقط در `src/vault/api/mcp_server.py`

هر ۸ مورد را با `"type": "string"` عوض کن و در جایی که توضیح نداشت، توضیح کوتاه اضافه کن که
رشتهٔ ISO-8601 یا عدد epoch (ثانیه/میلی‌ثانیه) به صورت رشته پذیرفته می‌شود. مثلا:

```python
"chat_time": {
    "type": "string",
    "description": "When the chat occurred: ISO-8601 (e.g. '2026-05-12T14:30:00+03:30') "
                   "or epoch seconds/ms as a string.",
},
```

```python
"timestamp": {
    "type": "string",
    "description": "Optional per-message timestamp (ISO-8601 or epoch s/ms as a string).",
},
```

```python
"from_time": {
    "type": "string",
    "description": "Lower bound: ISO-8601 or epoch seconds/ms as a string.",
},
"to_time": {
    "type": "string",
    "description": "Upper bound: ISO-8601 or epoch seconds/ms as a string.",
},
```

قواعد:
- نام ابزارها، ترتیب `_TOOL_SPECS`، `required`ها و بقیهٔ اسکیما دست نخورد.
- سمت سرور تغییری لازم نیست: `chats.parse_timestamp` از قبل رشتهٔ عددی epoch
  (`_INT_STR_RE`) و ISO-8601 را می‌پذیرد؛ توابع `chat_time`/`timestamp` را از بدنهٔ
  JSON-RPC می‌گیرند و تبدیل عدد/رشته آن‌جا انجام می‌شود. هیچ تغییر رفتاری در
  `core/chats.py`، `service.py` یا `session.py` نده.
- `description`های موجود `save_chat`/`append_chat_messages` در مورد «chat_time as ISO-8601
  string or epoch seconds/ms» درست‌اند؛ لازم نیست عوض شوند (می‌توانی بمانند).

## تست رگرسیون — در `tests/test_mcp_protocol.py`

یک تست اضافه کن (هم‌سبک تست‌های موجود همان فایل) که `tools/list` یا `_wire_tools()` را
بگیرد و اسکن کند که **هیچ** `parameters` (در هر عمقی از `properties`/`items`) مقدار `type`
به صورت list نداشته باشد؛ توضیح بده که Gemini API آرایهٔ type را رد می‌کند و این گارد
جلوی تکرار را می‌گیرد. تست را طوری بنویس که با `_wire_tools()` مستقیم کار کند (بدون نیاز
به شبکه/سوکت).

## پذیرش

```bash
cd /data/Codes/secure-vault
PYTHONPATH=src .venv/bin/python -c "from vault.api.mcp_server import _wire_tools; print('tools:', len(_wire_tools()))"
.venv/bin/python tests/run_tests.py --only mcp_protocol
```

(خط آخر صرفاً import smoke است.) در پایان گزارش بده: کدام خطوط عوض شد، تست جدید چه نام
دارد، و خروجی `--only mcp_protocol` سبز است یا نه. کامیت نکن.
