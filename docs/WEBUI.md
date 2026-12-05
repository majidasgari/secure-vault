# Secure Vault — Web UI

> **The desktop app no longer serves this page.** Since the shell landed, `python -m vault` loads
> the same SPA inside Qt over `vault://app` with an in-process bridge (see `SPEC/03 §0`): no port,
> no token, no browser tab. This document describes the **standalone** server
> (`python -m vault.web` / `bin/secure-vault-web`), which still exists for the browser-autofill
> bridge and the web test suite, and the `--classic` widget window's "open in browser" action.

The web UI (`python -m vault.web`, launcher `bin/secure-vault-web`) serves a
browser SPA and a small JSON API from a process that **owns the vault session** —
the web process is the key holder, exactly like the Qt GUI. The master password is
typed in the browser, but the derived keys never leave the daemon process and the
browser never receives the decrypted content store.

## 1. Running it

```bash
# scratch vault (never your real one), pick a free port and print the token
printf '%s' 'correct horse battery staple' > /tmp/sv.pw && chmod 600 /tmp/sv.pw
PYTHONPATH=src ./.venv/bin/python -m vault.web \
    --home /tmp/scratch-vault --port 8788 --unlock-file /tmp/sv.pw

# or with the launcher
./bin/secure-vault-web --home /path/to/vault
```

Options:

| flag | meaning |
|---|---|
| `--home PATH` | vault home; default resolution order is the same as `vault.daemon` (`--home` → `SECURE_VAULT_HOME` → `ui.json:last_vault_home` → `DEFAULT_VAULT_HOME`) |
| `--host ADDR` | bind address, default `127.0.0.1` |
| `--port N` | TCP port, default `8788`; `0` picks a free one and prints it |
| `--allow-lan` | required to bind a non-loopback host (see §4) |
| `--unlock-file PATH` | `0600` file with the master password; unlocks at startup |
| `--no-mcp` | do not start the local MCP Unix socket server |
| `--json-events` | print a machine-readable `{"event":"ready", ...}` line on **stdout** |
| `--debug` | verbose logging on stderr |

Without `--unlock-file` the vault starts **locked**; unlock it from the browser.
The token is printed **once to stderr** when the server starts; it is never written
to stdout, an HTML page, a JS file, or the access log.

By default the web process also starts the local MCP socket server (so agents can
reach the same session). If another process already owns the socket, the web server
logs a warning and continues serving the browser. Use `--no-mcp` to skip it.

## 2. The token flow

1. Start the server; stderr shows:

   ```
   Secure Vault web UI: http://127.0.0.1:8788/
   Access token: <64 hex chars>
   ```

2. Open the URL. The login screen asks for the **access token** (paste the printed
   one) and the **master password**. Both are submitted to the server; the password
   is verified in-process against the vault canary and is never stored or logged.

3. `GET /?token=<token>` (the "click the printed link" flow) sets a cookie
   `vault_token` (`HttpOnly; SameSite=Strict; Path=/`) and 302-redirects to `/`.
   `POST /api/session/login {"token": …}` does the same. The SPA also accepts the
   token in the URL fragment (`/#<token>`), which it strips from the address bar.

**The cookie is never used to authorise anything.** Every `/api/*` request must
carry the token in the `X-Vault-Token` header. That is deliberate: a cookie would
be sent automatically by the browser and would open the door to CSRF; the header
cannot be set cross-origin without a CORS preflight, which the server never allows.

Wrong or missing token → `401 {"error": {"code": "UNAUTHORIZED"}}` plus a `deny` row
in the access log (`source="web"`). Wrong master password → `401` with
`details.reason = "bad_password"`, a `deny` row, and an in-memory per-IP delay
(`5 s × failures` past the fifth attempt, capped at `60 s`). The password is never
logged, echoed or stored.

## 3. API

* `POST /api/call` — `{"method": "vault.list_folder", "params": {…}}` →
  `{"ok": true, "result": {…}}` or `{"ok": false, "error": {"code", "message",
  "details"}}`. The method/param/result shapes are exactly `SPEC/02 §1`; the call is
  `Service.dispatch(…, role="ui", session_id="web-<n>", source="web")`.
  `vault.unlock` and `vault.lock` are **not** reachable through `/api/call`. A plain
  `vault.read_file` on a `secret`/`secretfile` path is refused with
  `PERMISSION_DENIED` + `details.requires_approval: true`, and `vault.read_secret` answers the
  same way until that path has been approved (the SPA asks, the desktop app answers, the tab
  polls `vault.secret_status`). See §6.
* `GET /api/index` — `{"tree": […], "tags": [{name, count}], "counts": {…}}` in one
  round-trip for the sidebar (parity with the mirror browser).
* `GET /api/search?q=&tag=&limit=` — one-box search over title, tags and (normal)
  bodies, with a matching-line snippet; `tag:<name>` inside `q` filters too. Secret
  files may match by name/tag but never by body.
* `GET /api/raw?path=…` — a `normal` file as `text/plain` (traversal-checked; 403
  for secret levels), used by the SPA's «متن خام» button.
* `GET /api/session` — locked state, home, language, auto-lock seconds, version,
  and counts **only while unlocked** (locked mode leaks no counts).
* `GET /api/session/quick-unlock` — `{available, enabled, device, fingers, reason}` for the
  fingerprint button; `POST /api/session/unlock-fingerprint` runs one scan and unlocks on a
  match; `POST /api/session/quick-unlock/enable` and `.../disable` enrol or drop the record
  (they need an unlocked vault). Answering **loopback clients only** keeps a phone on the
  LAN from triggering a scan at your desk. See `docs/SECURITY.md` §11.
* `GET /api/i18n?lang=fa|en` — the catalogue (`i18n/*.json`, single source of truth).
* `GET /api/events` — Server-Sent Events (`log`, `lock`, `unlock`,
  `secret_request`, `data_changed`, `ping` keepalive ≤ 10 s). The browser consumes
  it with `fetch()` streaming because `EventSource` cannot send the token header.
* `GET /api/fonts/Vazirmatn-Regular.ttf` — the bundled font (token-protected).
* `GET /api/export/access-log.csv` — the CSV export (`text/csv`).
* `GET /api/blob?path=…` — raw bytes of a **normal** file; `secret`/`secretfile`
  → `403`. The SPA fetches blobs with the token and turns them into object URLs.

All `/api/*` responses are `Cache-Control: no-store`. `GET /` and `/static/*` are
served without a token because they contain no vault data.

## 3a. The SPA at a glance (Joplin-mirror parity)

The single page mirrors the standalone mirror browser and adds the vault's levels:

* **Dark by default** with the mirror palette, plus a light/dark toggle persisted in
  `sessionStorage` (never vault data). Persian/RTL first, Vazirmatn, `dir="auto"` on sidebar
  names, explicit per-block `dir` on note content and the note title, LTR code blocks and
  plain-text viewer.
* **Sticky header** with one global search box (focused by `/` or `Ctrl+F`) and a
  status line: lock state · file count · agents · auto-lock countdown.
* **Sidebar**: a collapsible folder tree from `/api/index` where every row shows the
  note count of its whole subtree and a 🔓/🔒/🔑 level badge; tag chips below it carry
  counts and run `tag:<name>` on click. Every tree row also carries the **🗑 حذف پوشه**
  row action (faint until hover, always visible on touch widths), so a folder — including
  a direct child of `/`, which the tree is the only place to list — can be deleted without
  opening its parent first. Right-clicking a row (tree or notebook list) opens the folder's
  menu: باز کردن · تغییر نام · حذف پوشه · رونوشت مسیر.
* **Views**: welcome state; folder view with breadcrumbs, sub-notebooks **with
  counts**, notes with their updated date; note view with title, `📅 ویرایش` /
  `🕓 ساخت` dates, clickable tag chips, `🔗 منبع` when `source:` metadata exists, and
  rendered markdown (headings, emphasis, strike, inline/fenced LTR code, quotes,
  bullet/numbered/**task** lists with disabled checkboxes, tables, rules, links with
  `rel=noopener`, and images resolved through `/api/blob`); a «متن خام» button that
  opens `/api/raw` as plain text in a new tab; and an edit view with a formatting
  toolbar (bold, italic, strike, code, heading, quote, bullet, numbered, link, image,
  rule), Save/Cancel, `Ctrl+S` and a dirty guard.
* **Code is previewed, not dumped.** A fenced block (` ``` ` or `~~~`, with or without a language,
  indented under a list step or at column 0) renders as a box with its own header: the fence's
  language on the inline-start side and a «رونوشت کد» copy button on the other, code LTR and
  monospace inside. The fence's own indentation is stripped like CommonMark does, so a block written
  inside a numbered step does not keep the list's eight spaces; a fence left open at the end of the
  note still closes its markup.
* **Direction is decided per block from that block's own text** (Max's rule, Oct 2026: «هر جایی …
  حتی یک کاراکتر فارسی یا عربی بود کلا هم direction بشه RTL هم alignment بشه right to left»).
  `renderMarkdown` puts an explicit `dir="rtl"`/`dir="ltr"` on **every** block it emits — headings,
  paragraphs, list items (bullet, numbered and task), `td`/`th`, blockquote lines, plus the
  containers `<ul>`/`<ol>`/`<table>`/`<blockquote>`, which take the direction of any line inside
  them (that is what moves a bullet/number column and flips table column order). Code is always
  `dir="ltr"`. `dir="auto"` is gone: it obeys the *first strong* character, so a line like
  `Quality over quantity: 3 نتیجه` inside a Persian note stayed left-aligned, and it ignores the
  direction of descendants. The alignment itself is CSS — `#note-body [dir="rtl"]` /
  `#preview [dir="rtl"]` set `direction: rtl; text-align: right` (and the mirror for `ltr`), the
  list padding swaps per direction, and `unicode-bidi: plaintext` must never be added to those
  blocks (it would override `dir` again). `#note-body`/`#preview` themselves follow the note's own
  language, and the note title is set the same way.
  Verified by measurement, not by eye: `tools/ui_probe_display.js` (run through `tools/ui_probe.py`)
  checks computed `direction` + `text-align` and that each block's first line is flush with the
  matching edge of its own content box, and re-renders the same markup with `dir="auto"` as a
  control that must fail.
* Deleting a folder is recursive: the confirmation says so («… و همهٔ محتویات داخلش حذف شود؟»)
  and the call is `vault.file_ops {op: delete, recursive: true}`, which takes the folder,
  its subfolders, its notes and its secretfiles (and their blobs) out in one step. Deleting a
  folder that still has children without `recursive` is refused, and `/` itself is never
  deletable.
* Secret/secretfile files never reach the markdown renderer: a plain read is refused, the
  **desktop app's dialog** approves that one path (the tab asks with `request_open_secret` and
  waits on `secret_status`), and the text then opens in the plain-text modal — the native viewer
  is *not* opened for a web request.

## 3b. The tray shell starts the web UI automatically

The Qt app (`python -m vault`, `bin/secure-vault`) is now the always-on shell: after
unlock it starts the same `WebServer` **in-process on the same `VaultSession`** (never
a second process/key holder) unless `web.enabled` is false. The effective port is
`VaultApplication.web.port`. The tray menu is:

* **باز کردن رابط وب** — opens the token URL in the default browser;
* **کپی لینک رابط وب** — copies `http://host:port/?token=…` (never logged);
* **قفل فوری** (`Ctrl+L`) — locks the vault; the web UI falls back to its unlock
  screen (the token/port stay up so the browser can unlock);
* **آخرین خواندهها** — the last reads; clicking one opens it in the browser;
* **تنظیمات / خروج**.

The tray tooltip always shows the last read path and its age, and gets a 🔑 badge
when a `secret`/`secretfile` was read in the last 60 s. The same metadata-only
activity feed is streamed to the browser as `{"event":"activity", …}` SSE frames
(path/level/source/outcome/bytes only — never content) and shown as a live banner
plus an "Activity" section in the Log tab.

If the configured port is taken or another instance already owns
`runtime_dir()/secure-vault/web.token`, the app does **not** take over the vault: it
logs a warning, leaves its web server off, and the tray's open/copy items point at
the already-running instance (the token file now also records the port).

### Editing in the browser from the app

The Qt editor toolbar has **«ویرایش در مرورگر»** (and the File menu has the same
item). For a `normal` note it opens
`http://127.0.0.1:<port>/#/note/<url-encoded path>`; it is disabled while the vault
is locked. In offscreen/self-test mode only `EditorPanel.browser_url` is computed and
nothing is launched. The token is never printed into the app log.

## 3c. Layout: two columns, search and language in the header

The browser is the primary interface, so the shell stays deliberately small:

> **The desktop window** adds a third column, the preview sidebar (`#panel-right`) — see §3e.

* **One search path.** The header form calls `runSearch()` → `vault.search_filenames|text|semantic`
  only. The older `GET /api/search` route (names + tags + bodies) is still served for other clients
  but is **not** used by the SPA: both ran on submit and printed two different counts («۲ نتیجه» above
  «۱ نتیجه»). The heading is a label; a single `#search-status` line carries the count.
* **Row actions.** Folder rows, note rows (folder view and tag page) and the open note carry a trash
  button (`.row-action`, quiet until hover). Deleting goes through a modal `confirmDialog` (never
  `window.confirm`) and `vault.file_ops {op:"delete", recursive:true}`; deleting the open note returns
  to the welcome view *after* the folder reload, because `loadFolder()` ends with `showView("folder")`.
* **Header** (one row): the tree toggle (`☰`, mobile only or while the sidebar is unpinned),
  the brand, and the actions — preview toggle, **منو** (the whole native menu bar as one
  dropdown: new note/folder/credential/card, search, refresh, import, settings, verify, semantic
  index, sync, conflicts, lock, log, about, quit), theme, settings and **قفل** — sync lives in
  the sidebar footer and the menu, not in the header. The native Qt menu bar is hidden; its
  actions (and shortcuts) still exist.
  **Search is a sidebar tab** (`جستجو`), next to `پوشهها` and `برچسبها`: kind select, query and
  submit, with the results in the centre pane. There is no search box in the header any more.
* **The sidebar can float.** The pin glyph in the tab row switches between a fixed column and an
  overlay over the page (no dim backdrop on the desktop, so the content stays readable); the
  header's **☰** opens it while it is floating, and **a click anywhere outside it closes it**.
  The choice is remembered.
* **Left panel — three tabs**: **پوشهها** (the folder tree with a single **جدید +** button at its
  bottom, opening folder/note/credential/card above itself), **جستجو**, and **برچسبها** (a filter box and *every* tag, each row with its name on one side and the
  count in an aligned `5ch` column on the other — the old "همهٔ برچسبها" dialog is gone). Only one
  pane is visible at a time; the chosen tab is remembered. Picking a tag opens `#/tag/<name>`: the
  centre pane lists the notes carrying it (`vault.files_by_tag`).
* **Centre**: breadcrumbs as chips (`ریشه › الف › ب` — every non-current chip navigates, the
  last one is `aria-current` and disabled; in a note's breadcrumb the trailing file is the
  current chip), then the folder / note / editor / search / tag view.
* The language select is built from the catalogues the server reports (`_languages` in
  `GET /api/i18n`, i.e. the `i18n/*.json` files) — dropping in `i18n/de.json` is enough for
  it to appear.
* **A passage can be a card of its own.** Selecting text in a note shows one action,
  «افزودن به یادگیری»; the card stores exactly that passage (sealed — `meta.sqlite` stays
  plaintext-free) plus the note and its nearest heading, so two passages of one note are two cards
  with separate schedules. The Learning view lists them under «کارت‌های متنی» with «دونستم»،
  «باز کردن یادداشت» and «حذف کارت»; a rename moves the card's source and deleting the note removes
  its cards.
* **An image in a note is a file.** A click opens it in a modal with «ذخیرهٔ تصویر» (the shell's
  save dialog, the browser's download) and «کپی در کلیپ‌بورد» — the native clipboard in the shell
  (the engine's own promise can stay unanswered), `navigator.clipboard` in a browser, with the
  picture converted to PNG when it is not one.
* **The interface font is a setting.** Settings → General lists every family the device has (plus
  the built-in stack); the page applies it through `--font-ui`, the bundled Vazirmatn stays the
  fallback for Persian glyphs, and `ui.json` remembers the choice (`config.data.font`).
* **A row's title is aligned by its own text.** Inside the RTL list an English note or folder name
  starts at the left of its column and a Persian one at the right (`alignTitle` sets `dir` from
  `blockDir` and the cell's own `text-align`; the row's inherited `start` is already resolved to
  `right`, so the cell has to say it itself). The same rule covers the folder listing, recent
  notes and tag results.
* **The editor opens where the note is.** Editing is a state of the note view, not a page: the
  note's title/body/tags step aside and the editor takes the same centre pane, so the sidebar
  (contents tree, preview, file note) stays exactly where it was. The level picker offers
  «عادی» and «محرمانه» only (`secretfile` is chosen in the settings or by the native app, and the
  page never edits such a file).
* **The editor has two save exits.** «ذخیره» writes and keeps the editor open (a long note can be
  saved in stages); «ذخیره و بازگشت» writes once and lands on the **folder the file lives in**, so
  the next note is one click away (`Ctrl/Cmd+Enter` is the shortcut). «انصراف» still discards,
  asking first when there are unsaved changes. Both save buttons go through the same
  `saveFile(leave)` call, so there is one write, not two. Opening another note (or a folder, a tag,
  a search result) while the editor is up always closes it first: editing is a state of the note
  view, and a leftover editor pane would show the previous file's text over the new one.
* **Mobile** (`≤ 860px`): a single column; the left panel becomes a drawer
  (`#btn-menu` toggles `.open`, `#mobile-backdrop` closes it, choosing a folder closes it),
  the search group moves to its own header row, the editor stacks above the preview, and the
  status bar keeps `env(safe-area-inset-*)` padding.

## 3d. Printing: the note, not the interface
`Ctrl+P` prints the open note; the **چاپ** button in the note's action row only calls
`window.print()`, so both paths print exactly the same thing — no server call, no export endpoint,
nothing to configure.

* **Only the document.** The `@media print` block at the end of `webui/styles.css` paints the page
  white with dark text and takes the shell off it: app header, status bar, left panel, the note's
  action row, the tag/source/file-note editors, toasts and modals.
* **In full.** On screen the shell is a `100dvh` column whose panels scroll; on paper `#app-view`,
  `.layout` and the panels go back to `height: auto; overflow: visible`, so a long note is never cut
  off at the fold. Long code lines wrap (`white-space: pre-wrap`) instead of being clipped by the
  editor's `overflow: auto`; tables repeat their header row and blocks avoid breaking mid-way.
* **Metadata.** The title, the «ویرایش‌شده…» line and the file note (mirrored from the editor into
  `#file-note-print`) stay on the page. The note's breadcrumb path (`#note-crumbs`) does **not** —
  where the note lives is navigation, not part of the document — and neither do the folder note, the
  file-note *editor* or the tag chips.
* **Paper orientation.** The `<select id="print-orientation">` beside the button chooses
  عمودی/افقی. The choice is written into the document as `@media print { @page { size: A4 … } }`
  through an injected `<style id="print-page-style">` — which is what makes `Ctrl+P` honour it as
  well — and kept in `sessionStorage` under `vault_print`, like the language and the theme (this
  interface writes nothing to `localStorage`).
* **Not offered** when there is nothing to print: a secret's content never reaches the browser (the
  note shows a notice and hands the file to the desktop app) and a binary blob has no preview.

Verified in headless Chrome over CDP: under `print` media the shell elements measure `display: none`
while the note grows past the viewport (1813px of document in a 900px viewport), and
`Page.printToPDF {preferCSSPageSize: true}` yields A4 portrait 594.96×841.92pt or landscape
841.92×594.96pt with both the last line of the note and the long code line present in the text layer
— neither was in the output before this block existed. Pinned by `PrintSpaTest` in
`tests/test_web.py`.

## 3e. Preview sidebar, Jalali dates, and "used in"

Three additions live next to the lists (desktop width ≥ 1100px):

* **Preview sidebar** (`#panel-right`, toggled by `▥` in the header, collapsible, remembered in
  `localStorage:vault_preview`). The row the arrow keys land on — folder notes, tag hits, search
  hits — is rendered beside the list: markdown for a note, the picture itself for an image, a
  short note for a binary. **While the preview is open a single click only selects the row**
  (it does not open the file): the file opens on a **double click** or **Enter**, so browsing with
  the mouse never fights the preview. With the preview collapsed, one click opens as before.
  The keyboard walks the list with ↑/↓, Home/End and PageUp/PageDown, the selected row is
  highlighted (`li.selected`) and scrolled into view, and the list is focusable (`tabindex=0`).
  The fetch is debounced (140 ms) and sequence-guarded, so sweeping the list never paints a stale
  body. `secret`/`secretfile` rows show a lock line and are **never fetched**: the API answers
  `native_only` for them and the native viewer owns the text.
* **Calendar** (`#calendar-select`): شمسی / میلادی. Dates go through `formatDate()`, which uses
  `gregorianToJalali()` (the standard 33-year-cycle arithmetic, no dependency) when Jalali is
  chosen. Default follows the language (fa → شمسی); the choice is remembered
  (`localStorage:vault_calendar`) and every listing re-renders on a switch.
* **A fresh start shows the recently opened notes** (`#view-recents`, also reachable from the
  header's clock button and the menu). With no history it opens the first folder (the tree is
  path-sorted) instead of an empty root; a hash route (a note, a tag, a folder) always wins. The
  list is a client preference — `ui.json` in the shell (the page profile is off-the-record),
  `localStorage` in a browser — newest first, 30 entries, one per path.
* **Ctrl/Cmd+K opens the quick search** (Spotlight-style): a small modal over the page, filename
  matches first and the FTS text search as a fallback, ↑/↓ to choose, Enter to open, Esc or a
  click on the backdrop to close.
* **The tree reveals the location.** Opening a folder or a note expands its ancestors, marks the
  folder and (in a note) adds the note's own row under it, then scrolls it into view. The tree
  remembers which folders the user opened, so a refresh does not collapse them.
* **The sidebar has two halves.** The preview on top and, under a horizontal divider
  (`#note-splitter`), the **folder note** (folder view) or the **file note** (note view) — the two
  editors are no longer in the centre pane. Dragging the divider resizes the note pane (84–520 px),
  arrow keys resize it when it has focus, and the height is remembered next to the width.
* **Resizing.** The divider between the centre and the preview is a drag handle
  (`#preview-resizer`, `role=separator`); the width (240–760 px) is remembered, arrow keys resize
  it when it has focus and a double click restores the default. The handle sits on the edge facing
  the centre, so the drag is not mirrored: dragging left widens it in LTR, dragging right in RTL. In the shell the width and the
  open/closed state live in `ui.json` (the page profile is off-the-record), in a browser in
  `localStorage`.
* **The preview pins like the sidebar.** The 📌 in its header switches between the docked third
  column and a floating panel over the centre (the grid drops the track, so the page gets the
  width); unpinned, the header toggle shows it again and a click outside it puts it away, while a
  click on a list row still selects and previews. The pin means the same in a note (the contents
  tree) and in a folder (the file preview) — one state, remembered in `ui.json`/`localStorage`
  (`preview.pinned`) like the sidebar's.
* **The contents tree follows the document, not the interface.** Its `dir` comes from the note's
  own text, so an English note in a Persian window nests (and aligns) left-to-right while a Persian
  note nests from the right; the levels are nested `<ul>`s, so the indentation is the tree.
* **A note opens at its first line.** Each view scrolls its own content, so the note pane resets its
  `scrollTop` whenever a note is opened — reopening a long note never lands mid-document.
* **The preview heading is the document's own title** — its first `# heading` (that line is then
  dropped from the rendered body so it is not printed twice); the file name and the date are the
  muted meta line underneath. A file name is metadata, not a title (attachment names are hashes).
  The list rows show the same title: a note's `.md` suffix is hidden (in an RTL line the bidi
  algorithm pushed it to the front) and the row's title column is the wide one — the file note is
  a second line under it, not a competing column.
* **Rows carry no level glyph for a normal file**; only `secret`/`secretfile` get a closed 🔒 (the
  open padlock on every row was noise). An image row shows a **thumbnail** of the picture instead
  of an emoji — attachments are hash-named, so the picture is the only way to tell them apart.
  Thumbnails are lazy (`IntersectionObserver`) with a bounded object-URL cache (the old
  pointer-following picture was removed). Selection is a flat colour band: no ring, no rounded
  corner — the ring was clipped by the panel edge and the whole list could pick up a frame.
  The list itself draws no focus ring either (Chromium paints the platform accent, which came
  out orange), so moving with the keys never frames the list.
* **Multi-selection.** Ctrl/Cmd+click toggles rows, Shift+click takes the range, **dragging across
  the list takes a range** (a click only ever selects; opening a note is a double click or Enter),
  `Esc` clears, and the bar above the list (`#multi-bar`) deletes the selection after one
  confirmation (`vault.file_ops` per path). Deleting a note also deletes the attachments **only it** used
  (`purge_orphans: true`), and the toast says how many went.
* **Unused attachments** are purgeable from the app's Settings → گاوصندوق
  (`vault.orphan_attachments` / `vault.purge_orphans`); a file a `secret` note uses is never
  counted as unused.
* **"Used in"** under the preview: `vault.references {path}` lists the `normal` notes whose text
  points at the file (`vault:/…`, a relative path, or the bounded file name — the same match the
  rename rewrites). Every row is a button that opens the note in the centre pane; the note's body
  is never part of the reply. A gated note is never listed. The lookup goes through the FTS index
  first (only the hits are decrypted) and the SPA caches one result per path until the next
  `data_changed`, so moving through the list stays instant; the full scan is reserved for
  `orphan_attachments` and for the delete-time check, which must also see gated notes.

## 4. LAN / mobile access

Binding a non-loopback host is refused unless you explicitly opt in:

```bash
./bin/secure-vault-web --host 0.0.0.0 --port 8788 --allow-lan
```

The server then prints a warning. The token is the **only** thing standing between
the network and the vault, so treat it like a password and prefer a trusted LAN or
an SSH tunnel. On a phone, open the printed URL and paste the token; the layout is
responsive (single column, slide-over panels, ≥ 40 px tap targets) and Persian
(`dir="rtl"`) first.

## 5. What the web UI does **not** protect against

* Anyone who has the token **and** the master password. Keep the token secret.
* The token in your terminal scrollback or shell history if you copy it around.
* A compromised browser or OS (malware, extensions, a keylogger, screen capture).
* Plain files above the 10 MB threshold — they are stored unencrypted by design
  (`docs/SECURITY.md §6`).
* Traffic sniffing on a plain-HTTP LAN. Put a TLS reverse proxy in front if you
  expose it beyond loopback; the server itself speaks HTTP only (stdlib).
* Multi-user machines: the token file lives in `runtime_dir()/web.token` (mode
  `0600`), so any process running as your user can read it.

## 6. Content rules

- **`GET /api/i18n` is public on purpose.** The unlock screen must label its own fields before a
  token exists; the endpoint returns only the UI catalogue from `i18n/*.json`, never vault
  content. Every other `/api/*` route still requires `X-Vault-Token` (verified: `/api/session`,
  `/api/index` and `/api/raw` answer `401` without it).
- **`POST /api/session/claim` gives the token to a loopback client that asks for it.** A browser
  cannot read `runtime_dir()/web.token` (0600), so the SPA claims the token instead of asking the
  user to copy 64 hex characters. Two guards: the client address must be loopback, and the
  request must carry `X-Vault-Claim: 1` — a cross-origin page cannot read the reply (no CORS
  headers are ever sent) and the non-simple header needs a preflight this server never approves.
  Both allow and deny are written to the access log as `session.claim`; no content is returned.
  `{"scope": "browser"}` claims the *narrow* autofill token instead (valid only on
  `/api/autofill/*`), which is what a browser add-on uses — see `docs/BROWSER-AUTOFILL.md`.

The browser follows the same sensitivity rules as the desktop UI:

* `normal` — editable, live markdown preview.
* `secret` / `secretfile` — a plain `vault.read_file` is refused with
  `requires_approval`, and `vault.read_secret` answers the same until that path has been
  approved. The SPA asks with `vault.request_open_secret`, the **desktop app** puts the
  question (its dialog is the gate), and the answer comes back to the tab, which polls
  `vault.secret_status` and then reads the text — shown only in the plain-text modal
  (`textContent`, monospace, Copy button). No markdown preview is ever rendered for these
  levels and `GET /api/blob` / `GET /api/raw` refuse them with 403. The approval releases
  that one path for a couple of minutes (dropped on lock) and is what lets the tab read it.
  With no desktop app attached at all (a standalone web server) the tab puts the same
  question itself, so the page stays usable; an agent's request keeps opening the native
  viewer on the desktop instead.
* On lock, the SPA clears the editor, tree, results and log from the DOM and shows
  the login screen again; nothing vault-related is written to `localStorage` or the
  URL. The access token lives in memory + `sessionStorage` only.

## 7. Tests

```bash
PYTHONPATH=src ./.venv/bin/python -m unittest tests.test_web -v
./.venv/bin/python tests/run_tests.py --only test_web
```

`tests/test_web.py` serves on port `0` against a scratch vault and drives the API
with `http.client`: static files, the token/cookie contract, unlock throttling and
the `deny` row, the `/api/call` round-trip, locked-mode behaviour, the blob 403, the
CSV export, the SSE first frame, path traversal, the non-loopback guard, the
no-network check and the i18n key sets.

The SPA itself is exercised in a real browser by `tools/ui_probe.py` (a throwaway
vault + headless Chrome over CDP): breadcrumb navigation, the folder/note dialogs,
header search, the tag browser and the phone layout (`PROBE_W=390 PROBE_H=844`).
It needs the system `python3` with `websockets` and `google-chrome-stable`; it is a
verification aid, not part of the unit suite.
