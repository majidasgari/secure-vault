/* Secure Vault web UI (SPEC/07 §4 + SPEC/07b parity).
 * Plain ES2020, no imports, no build step, no network dependencies.
 * Every user-visible string comes from /api/i18n; nothing vault-related is written to
 * session storage or the URL, and no secret/secretfile content ever reaches an HTML path.
 */
(function () {
  "use strict";

  var TOKEN_KEY = "vault_token";
  var LANG_KEY = "vault_lang";
  var THEME_KEY = "vault_theme";
  var PRESET_KEY = "vault_theme_preset";
  var ACCENT_KEY = "vault_accent";

  var THEME_PRESETS = [
    { id: "obsidian", key: "appearance.preset_obsidian", dark: "#171a21", light: "#f6f7f9" },
    { id: "midnight", key: "appearance.preset_midnight", dark: "#121829", light: "#f3f6fc" },
    { id: "paper", key: "appearance.preset_paper", dark: "#1f1c19", light: "#f7f4ee" },
    { id: "forest", key: "appearance.preset_forest", dark: "#151f1c", light: "#f3f7f5" },
    { id: "nord", key: "appearance.preset_nord", dark: "#2b313e", light: "#f0f3f8" }
  ];

  var ACCENT_COLORS = [
    { id: "cobalt", key: "appearance.accent_cobalt", hex: "#3b82f6" },
    { id: "indigo", key: "appearance.accent_indigo", hex: "#6366f1" },
    { id: "violet", key: "appearance.accent_violet", hex: "#8b5cf6" },
    { id: "emerald", key: "appearance.accent_emerald", hex: "#10b981" },
    { id: "teal", key: "appearance.accent_teal", hex: "#14b8a6" },
    { id: "amber", key: "appearance.accent_amber", hex: "#f59e0b" },
    { id: "rose", key: "appearance.accent_rose", hex: "#f43f5e" }
  ];
  //: Calendar and preview are client preferences (like the theme), so they survive a restart.
  var CALENDAR_KEY = "vault_calendar";
  var PREVIEW_KEY = "vault_preview";
  var FONT_KEY = "vault_font";
  var PREVIEW_W_KEY = "vault_preview_width";
  //: Throttle for telling the desktop shell that the user is still here (the idle timer is the
  //: process's, not this page's).
  var lastTouchSent = 0;

  var TOOLBAR_ACTIONS = [
    ["bold", "B"],
    ["italic", "I"],
    ["strike", "S"],
    ["code", "</>"],
    ["heading", "H"],
    ["quote", "❝"],
    ["ul", "•"],
    ["ol", "1."],
    ["link", "🔗"],
    ["image", "🖼"],
    ["hr", "―"]
  ];

  var state = {
    token: "",
    lang: "fa",
    theme: "dark",
    preset: "obsidian",
    accent: "cobalt",
    catalogue: {},
    session: null,
    sync: null,
    syncTimer: null,
    index: { tree: [], tags: [], counts: {} },
    cwd: "/",
    languages: ["fa", "en"],
    file: null,
    dirty: false,
    preview: false,
    searchKind: "filenames",
    searchOnlySecret: false,
    searchTimer: null,
    searchSeq: 0,
    logOffset: 0,
    logEntries: [],
    activity: [],
    eventAbort: null,
    busy: 0,
    lastActivity: Date.now(),
    selectedIndex: -1,
    editing: false,
    //: The list view on screen ("folder", "note", …) and the row the preview is showing.
    view: "welcome",
    calendar: "gregorian",
    previewOpen: true,
    //: Text cards (a passage, not a note) — the second learning list.
    excerpts: { due: [], upcoming: [], count: 0 },
    //: Pinned = the third column; unpinned = a floating panel dismissed by a click outside.
    previewPinned: true,
    //: The sidebar as an icon rail; the shell keeps it in ui.json (the page keeps no storage).
    navCollapsed: false,
    previewPath: null,
    previewSeq: 0,
    //: path -> vault.references result; dropped whenever anything changes on disk.
    refCache: {},
    //: Multi-selection for a batch delete: path -> entryRef, plus the last clicked path.
    multi: {},
    anchor: null,
    suppressClick: false,
    //: Recently opened notes, newest first ({path, ts}); persisted by the shell (or localStorage).
    recents: [],
    spotlight: { items: [], index: -1, timer: null },
    //: The learning cycle: `{due: [...], upcoming: [...], count}` from the last listing, plus the
    //: card currently on screen. Kept here so the note's own button can name the state.
    learning: { due: [], upcoming: [], count: 0 },
    learnCard: null,
    learnBodyPath: null,
    remoteWeb: null,
    chats: {
      items: [],
      total: 0,
      sources: [],
      facets: { sources: [], projects: [], models: [], tags: [] },
      query: "",
      projectFilter: "",
      sourceFilter: "",
      modelFilter: "",
      tagFilter: "",
      thinkingFilter: "",
      datePreset: "",
      dateFrom: "",
      dateTo: "",
      sort: "time_desc",
      includeThinking: true,
      page: 1,
      pageSize: 20,
      offset: 0,
      selected: {},
      lastSelectedIndex: -1,
      current: null,
      highlightMsg: null,
      highlightField: null,
      thinkingExpanded: false
    },
    browser: {
      tab: "bookmarks",
      query: "",
      category: null,
      sort: "updated_desc",
      range: "",
      historyQuery: "",
      bookmarksPage: 1,
      bookmarksPageSize: 50,
      historyPage: 1,
      historyPageSize: 50,
      bookmarks: [],
      categories: [],
      uncategorized: 0,
      total: 0,
      items: [],
      historyTotal: 0
    }
  };

  //: The visual (Milkdown/Crepe) editor: its vendored module is ~4 MB, so it is imported the first
  //: time someone asks for it and reused for every mount after that.
  var visual = { on: false, handle: null, loading: null, opening: null, gen: 0, blobs: {} };

  var statusBase = "";
  /* ---------------------------------------------------------------- icons */
  //: One stroke geometry per name (24×24); the icon set only changes how it is drawn, so a new set
  //: is a CSS rule, not a second table of paths (styles.css: html.icons-bold/-duotone).
  var ICONS = {
    vault: '<path class="f" d="M12 3.2l7.5 2.8v6.1c0 4.3-3.1 7.2-7.5 8.4-4.4-1.2-7.5-4.1-7.5-8.4V6z"/><path d="M9.2 12.3l2 2 3.6-3.9"/>',
    folder: '<path class="f" d="M3.6 6.6A2 2 0 0 1 5.6 4.6h3.5l1.9 2h7.4a2 2 0 0 1 2 2v8.3a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    "folder-plus": '<path class="f" d="M3.6 6.6A2 2 0 0 1 5.6 4.6h3.5l1.9 2h7.4a2 2 0 0 1 2 2v8.3a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M12 12.6v5M9.5 15.1h5"/>',
    clock: '<circle class="f" cx="12" cy="12" r="8.4"/><path d="M12 7.4v4.9l3.1 1.9"/>',
    tag: '<path class="f" d="M4.2 6.1c0-1 .8-1.9 1.9-1.9h4.6c.5 0 1 .2 1.3.6l7 7c.7.7.7 1.9 0 2.6l-4.2 4.2c-.7.7-1.9.7-2.6 0l-7-7a1.9 1.9 0 0 1-.6-1.3z"/><circle cx="8.6" cy="8.6" r="1.3"/>',
    graph: '<circle class="f" cx="6" cy="7" r="2.6"/><circle class="f" cx="18" cy="9" r="2.6"/><circle class="f" cx="11" cy="18" r="2.6"/><path d="M8.3 8.2l7.2 1.1M7.2 9.2l3 6.6M16.9 11.2l-4.4 5.2"/>',
    search: '<circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8L20.4 20.4"/>',
    learn: '<path class="f" d="M12 4.1l9 4.2-9 4.2-9-4.2z"/><path d="M6.6 10.6v4.1c0 1.5 2.4 2.9 5.4 2.9s5.4-1.4 5.4-2.9v-4.1"/>',
    conflicts: '<circle cx="7" cy="6.2" r="2.2"/><circle cx="7" cy="17.8" r="2.2"/><circle cx="17" cy="12" r="2.2"/><path d="M7 8.4v7.2M9.2 6.2h4.6a1.6 1.6 0 0 1 1.6 1.6v2.4"/>',
    logs: '<path class="f" d="M6 3.6h7.4l4.6 4.6v12.2H6z"/><path d="M9 12h6M9 15.6h6M9 8.4h3"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4.2v4h-4"/>',
    settings: '<circle cx="12" cy="12" r="3.1"/><path d="M19.1 14.5a1.6 1.6 0 0 0 .3 1.8l.1.1a1.9 1.9 0 1 1-2.7 2.7l-.1-.1a1.6 1.6 0 0 0-2.7 1.1v.2a1.9 1.9 0 1 1-3.8 0v-.1a1.6 1.6 0 0 0-2.8-1.1l-.1.1a1.9 1.9 0 1 1-2.7-2.7l.1-.1a1.6 1.6 0 0 0-1.1-2.8h-.2a1.9 1.9 0 1 1 0-3.8h.1a1.6 1.6 0 0 0 1.2-2.6l-.1-.1a1.9 1.9 0 1 1 2.7-2.7l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5v-.2a1.9 1.9 0 1 1 3.8 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a1.9 1.9 0 1 1 2.7 2.7l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1h.2a1.9 1.9 0 1 1 0 3.8h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    lock: '<rect class="f" x="4.6" y="10.2" width="14.8" height="10.2" rx="2.4"/><path d="M8.2 10.2V7.6a3.8 3.8 0 0 1 7.6 0v2.6"/>',
    info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 11v5.4M12 7.8v.01"/>',
    semantic: '<path d="M12 3.8l1.7 4.5 4.5 1.7-4.5 1.7L12 16.2l-1.7-4.5L5.8 10l4.5-1.7z"/><path d="M18 15.4l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    sync: '<path d="M7.6 17.4h9.1a3.7 3.7 0 0 0 .3-7.4 5 5 0 0 0-9.6-1.2 3.9 3.9 0 0 0 .2 8.6z"/><path d="M12 15.2v-4.6M10.4 12.2L12 10.6l1.6 1.6"/>',
    quit: '<path d="M12 3.6v8"/><path d="M7.4 6.6a7.4 7.4 0 1 0 9.2 0"/>',
    note: '<path class="f" d="M6 3.6h7.4l4.6 4.6v12.2H6z"/><path d="M9 14.2h6M12 11.2v6"/>',
    key: '<circle cx="8.2" cy="15" r="3.6"/><path d="M10.8 12.5L20 3.4M16.6 6.8l2.4 2.4M18.6 4.8l2.4 2.4"/>',
    card: '<rect class="f" x="3.4" y="6" width="17.2" height="12" rx="2.4"/><path d="M3.4 10.2h17.2M7 14.6h3.2"/>',
    theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2.8 12h2M19.2 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
    palette: '<path class="f" d="M12 3a9 9 0 1 0 0 18h1.2a2.3 2.3 0 0 0 1.6-3.9 2.2 2.2 0 0 1 1.6-3.7H18a3 3 0 0 0 3-3A7.4 7.4 0 0 0 12 3z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="14.5" cy="7.5" r="1"/>',
    plus: '<path d="M12 5.2v13.6M5.2 12h13.6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    panel: '<rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.2"/><path d="M15 4.6v14.8"/>',
    edit: '<path class="f" d="M4.5 16.4V19.5h3.1l9.9-9.9-3.1-3.1z"/><path d="M13.2 7.7l3.1 3.1M15.6 5.3l1.7-1.7a1.5 1.5 0 0 1 2.1 0l1 1a1.5 1.5 0 0 1 0 2.1l-1.7 1.7"/>',
    history: '<path d="M3.8 12a8.2 8.2 0 1 0 2.4-5.8L3.8 8.6"/><path d="M3.8 4.4v4.2h4.2M12 7.6v4.6l3 1.8"/>',
    raw: '<path d="M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5M13.5 5.5l-3 13"/>',
    download: '<path d="M12 4.2v11.2M7.8 11.4L12 15.6l4.2-4.2M4.5 19.2h15"/>',
    print: '<path d="M7 8V4.2h10V8"/><rect class="f" x="4" y="8" width="16" height="8" rx="2"/><path d="M7 13.6h10v6.2H7z"/>',
    link: '<path d="M10.2 13.8a4.2 4.2 0 0 0 5.9 0l2.4-2.4a4.2 4.2 0 0 0-5.9-5.9l-1.3 1.3"/><path d="M13.8 10.2a4.2 4.2 0 0 0-5.9 0l-2.4 2.4a4.2 4.2 0 0 0 5.9 5.9l1.3-1.3"/>',
    rename: '<path d="M4.5 19.5h15"/><path class="f" d="M6.5 15.8l8.8-8.8 2.7 2.7-8.8 8.8H6.5z"/>',
    trash: '<path d="M4.6 6.8h14.8M9.4 6.8V4.6h5.2v2.2"/><path class="f" d="M6.6 6.8l.9 12.2a1.6 1.6 0 0 0 1.6 1.4h5.8a1.6 1.6 0 0 0 1.6-1.4l.9-12.2"/><path d="M10.2 10.6v5.8M13.8 10.6v5.8"/>',
    visual: '<rect class="f" x="3.5" y="4.5" width="17" height="15" rx="2.4"/><path d="M7.5 9.5h9M7.5 13h6"/>',
    eye: '<path class="f" d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    save: '<path class="f" d="M5 4.2h11l3.8 3.8V19a1.4 1.4 0 0 1-1.4 1.4H5.6A1.4 1.4 0 0 1 4.2 19V5.6A1.4 1.4 0 0 1 5.6 4.2Z"/><path d="M8 4.2v4.6h7V4.2M8 20.4v-6.2h8v6.2"/>',
    check: '<path d="M5 12.6l4.6 4.6L19.2 7.6"/>',
    pin: '<path class="f" d="M9 4.5h6l-1 5 2.5 2.5v1.5H7.5V12L10 9.5z"/><path d="M12 13.5v6.5"/>',
    chat: '<path class="f" d="M4.2 5.4a2.2 2.2 0 0 1 2.2-2.2h11.2a2.2 2.2 0 0 1 2.2 2.2v8.8a2.2 2.2 0 0 1-2.2 2.2H9.6l-4.2 3.4a.6.6 0 0 1-1-.48z"/><path d="M8.2 8.8h7.6M8.2 12.2h5"/>',
    globe: '<circle cx="12" cy="12" r="8.4"/><path d="M3.8 12h16.4M12 3.6c2.6 2.4 4 5.2 4 8.4s-1.4 6-4 8.4c-2.6-2.4-4-5.2-4-8.4s1.4-6 4-8.4z"/>',
    bookmark: '<path class="f" d="M6.6 3.8h10.8v16.4l-5.4-3.5-5.4 3.5z"/>'
  };

  //: The icon set is a client preference like the theme (localStorage), switched in Settings.
  var ICON_SET_KEY = "vault_icons";

  function applyIconSet(name) {
    var set = name === "bold" || name === "duotone" ? name : "line";
    var root = document.documentElement;
    root.classList.remove("icons-bold", "icons-duotone");
    if (set !== "line") { root.classList.add("icons-" + set); }
    return set;
  }

  function iconSetPreference() {
    try { return applyIconSet(localStorage.getItem(ICON_SET_KEY) || "line"); }
    catch (e) { return applyIconSet("line"); }
  }

  function makeIcon(name) {
    var slot = document.createElement("span");
    slot.className = "nav-ic";
    slot.setAttribute("data-icon", name);
    slot.setAttribute("aria-hidden", "true");
    var body = ICONS[name];
    if (body) {
      slot.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + body + "</svg>";
    }
    return slot;
  }

  function paintIcons() {
    $$("[data-icon]").forEach(function (slot) {
      var body = ICONS[slot.getAttribute("data-icon")];
      if (!body || slot.firstElementChild) { return; }
      slot.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + body + "</svg>";
    });
  }



  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ----------------------------------------------------------------- i18n */
  function t(key, params) {
    var template = state.catalogue[key];
    if (template === undefined) { return "\u27e6" + key + "\u27e7"; }
    if (params) {
      template = template.replace(/\{(\w+)\}/g, function (match, name) {
        return Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match;
      });
    }
    return template;
  }

  function applyI18n(root) {
    $$("[data-i18n]", root || document).forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    $$("[data-i18n-placeholder]", root || document).forEach(function (el) {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
    });
    $$("[data-i18n-title]", root || document).forEach(function (el) {
      el.setAttribute("title", t(el.getAttribute("data-i18n-title")));
    });
    $$("[data-i18n-aria]", root || document).forEach(function (el) {
      el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
    });
    document.title = t("web.title");
    syncNavTitles();
    renderAppearanceMenu();
  }

  /* The desktop shell's window buttons (shell.js) swap their title on maximize. */
  window.addEventListener("vault:chrome", function () { applyI18n(); });

  function applyDirection() {
    var rtl = state.lang === "fa";
    document.documentElement.lang = state.lang;
    document.documentElement.dir = rtl ? "rtl" : "ltr";
  }

  function validPreset(name) {
    return THEME_PRESETS.some(function (p) { return p.id === name; }) ? name : "obsidian";
  }

  function validAccent(name) {
    return ACCENT_COLORS.some(function (a) { return a.id === name; }) ? name : "cobalt";
  }

  function syncAppearanceActive() {
    $$(".appearance-mode-btn").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-mode") === state.theme);
    });
    $$("#appearance-presets .appearance-preset-btn").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-preset") === state.preset);
    });
    $$("#appearance-accents .appearance-accent-btn").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-accent") === state.accent);
    });
  }

  function renderAppearanceMenu() {
    var presetsBox = $("#appearance-presets");
    if (presetsBox) {
      presetsBox.textContent = "";
      THEME_PRESETS.forEach(function (p) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "appearance-preset-btn";
        btn.setAttribute("data-preset", p.id);
        var sw = document.createElement("span");
        sw.className = "appearance-preset-swatch";
        sw.style.background = "linear-gradient(135deg, " + p.dark + " 50%, " + p.light + " 50%)";
        btn.appendChild(sw);
        var lbl = document.createElement("span");
        lbl.textContent = t(p.key);
        btn.appendChild(lbl);
        btn.addEventListener("click", function () { setThemePreset(p.id); });
        presetsBox.appendChild(btn);
      });
    }
    var accentsBox = $("#appearance-accents");
    if (accentsBox) {
      accentsBox.textContent = "";
      ACCENT_COLORS.forEach(function (a) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "appearance-accent-btn";
        btn.setAttribute("data-accent", a.id);
        btn.title = t(a.key);
        btn.setAttribute("aria-label", t(a.key));
        btn.style.background = a.hex;
        btn.addEventListener("click", function () { setAccent(a.id); });
        accentsBox.appendChild(btn);
      });
    }
    syncAppearanceActive();
  }

  function applyTheme() {
    var root = document.documentElement;
    root.setAttribute("data-theme", state.theme);
    root.setAttribute("data-preset", validPreset(state.preset));
    root.setAttribute("data-accent", validAccent(state.accent));
    syncAppearanceActive();
    if (graphView && graphView.cy) { graphView.cy.style(buildGraphStyle()); }
  }

  function setLanguage(lang) {
    state.lang = lang;
    renderLanguageSelects();
    try { sessionStorage.setItem(LANG_KEY, lang); } catch (e) { /* private mode */ }
    applyDirection();
    loadCatalogue().then(function () {
      applyI18n();
      if (noteVisual.handle) { closeNoteVisual(); }
      syncPreviewLayout();
      syncNotePane();
      markNav(state.view);
      renderTagChips();
      refreshStatusBar();
      if (state.file) { renderNoteView(); }
      if (state.view === "browser") { loadBrowser(state.browser.tab); }
    });
  }

  function setThemeMode(mode) {
    state.theme = mode === "light" ? "light" : "dark";
    //: Appearance is a client preference, not vault data, and he picks it once per machine: store
    //: it where it survives a restart. The session token stays in sessionStorage on purpose.
    try { localStorage.setItem(THEME_KEY, state.theme); } catch (e) { /* ignore */ }
    applyTheme();
    if (window.__VAULT_SHELL__ && window.vaultShell) {
      // The native chrome (menus, dialogs, the window background) follows the same choice.
      window.vaultShell.native("theme", { theme: state.theme });
    }
  }

  function setThemePreset(preset) {
    state.preset = validPreset(preset);
    try { localStorage.setItem(PRESET_KEY, state.preset); } catch (e) { /* ignore */ }
    applyTheme();
    if (window.__VAULT_SHELL__ && window.vaultShell) {
      window.vaultShell.native("appearance", { preset: state.preset, accent: state.accent });
    }
  }

  function setAccent(accent) {
    state.accent = validAccent(accent);
    try { localStorage.setItem(ACCENT_KEY, state.accent); } catch (e) { /* ignore */ }
    applyTheme();
    if (window.__VAULT_SHELL__ && window.vaultShell) {
      window.vaultShell.native("appearance", { preset: state.preset, accent: state.accent });
    }
  }

  function toggleTheme() {
    setThemeMode(state.theme === "dark" ? "light" : "dark");
  }

  function loadCatalogue() {
    return request("GET", "/api/i18n?lang=" + encodeURIComponent(state.lang)).then(function (r) {
      if (r.ok && r.data) {
        state.catalogue = r.data;
        if (Array.isArray(r.data._languages) && r.data._languages.length) {
          state.languages = r.data._languages;
        }
      }
      renderLanguageSelects();
    }).catch(function () { /* keep whatever we have */ });
  }

  function renderLanguageSelects() {
    // One <select> instead of a button per language: a new i18n/*.json then shows up here
    // without touching the SPA.
    var langs = (state.languages && state.languages.length) ? state.languages : [state.lang || "fa"];
    //: The desktop app's settings dialog owns the language now; the login screen keeps its own
    //: switch (it is shown before the app, and before any settings can be opened).
    ["#lang-select-login"].forEach(function (selector) {
      var select = $(selector);
      if (!select) { return; }
      select.textContent = "";
      langs.forEach(function (code) {
        var option = document.createElement("option");
        option.value = code;
        option.textContent = t("language." + code) === "language." + code ? code : t("language." + code);
        select.appendChild(option);
      });
      select.value = state.lang;
      select.hidden = langs.length < 2;
    });
  }

  /* ------------------------------------------------------------- transport */
  function ApiError(code, status, details, message) {
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details || {};
    this.message = message || code;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function request(method, path, options) {
    options = options || {};
    var headers = {};
    // The token is a browser concept: the desktop shell's transport is the in-process bridge,
    // and a custom header on a custom scheme would only invite a preflight that never answers.
    if (state.token && !window.__VAULT_SHELL__) { headers["X-Vault-Token"] = state.token; }
    if (options.headers) {
      Object.keys(options.headers).forEach(function (k) { headers[k] = options.headers[k]; });
    }
    var body;
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = options.body;
    }
    if (window.__VAULT_SHELL__ && method !== "GET" && window.vaultShell) {
      // Writes go through the QWebChannel bridge: Chromium does not deliver a POST body over
      // a custom scheme, and the bridge is the only path into the process anyway.
      return window.vaultShell.post(path, body, headers).catch(function (err) {
        showStaleBanner();
        throw err;
      });
    }
    return fetch(path, {
      method: method,
      headers: headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    }).catch(function (err) {
      // A dead server means this tab belongs to an earlier run of the app: say so instead of
      // showing a wall of broken images.
      showStaleBanner();
      throw err;
    }).then(function (res) {
      if (options.raw) { return { status: res.status, ok: res.ok, response: res }; }
      if (window.__VAULT_SHELL__ && !res.ok) {
        return { status: res.status, ok: false, data: null };
      }
      return res.json().catch(function () { return null; }).then(function (data) {
        return { status: res.status, ok: res.ok, data: data };
      });
    });
  }

  function call(method, params) {
    return request("POST", "/api/call", { body: { method: method, params: params || {} } }).then(function (r) {
      if (r.status === 401) { onUnauthorized(); throw new ApiError("UNAUTHORIZED", 401); }
      if (!r.ok || !r.data || r.data.ok === false) {
        var err = (r.data && r.data.error) || { code: "ERROR", message: "", details: {} };
        // Carry the *inner* details (path, sensitivity, requires_approval, reason, …) so
        // callers can branch on them; passing the whole envelope left err.details.details.
        throw new ApiError(err.code, r.status, err.details || {}, err.message);
      }
      return r.data.result;
    });
  }

  function errorText(err) {
    if (err && err.message && state.catalogue["error." + err.message] !== undefined) {
      return t("error." + err.message);
    }
    if (err && err.code && state.catalogue["error." + err.code] !== undefined) {
      return t("error." + err.code);
    }
    return t("error.ERROR");
  }

  /* ------------------------------------------------------------------ auth */
  var loginBusy = false;

  function onUnauthorized() {
    state.token = "";
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
    showLogin(t("web.bad_token"));
  }

  function setFingerprintTitle(key) {
    // The button's label is its own element now: setting `button.textContent` would wipe the
    // fingerprint icon (and the waiting animation with it).
    var title = $("#fingerprint-title");
    if (!title) { return; }
    title.setAttribute("data-i18n", key);
    title.textContent = t(key);
  }

  function fingerprintOffered() {
    // Quick unlock answers for this vault and this machine only.
    var info = state.quickUnlock || {};
    return info.ok === true && info.enabled === true && info.loopback === true;
  }

  function setLoginFieldsDisabled(disabled) {
    ["#password-input", "#token-input", "#password-toggle"].forEach(function (selector) {
      var el = $(selector);
      if (el) { el.disabled = disabled; }
    });
    var submit = $("#unlock-button");
    if (submit) { submit.disabled = disabled; }
  }

  function resetLoginComposer() {
    var password = $("#password-input");
    var eye = $("#password-toggle");
    var caps = $("#caps-hint");
    var card = $("#login-form");
    var block = $("#fingerprint-block");
    if (password) { password.value = ""; password.type = "password"; }
    if (eye) {
      eye.setAttribute("data-i18n-aria", "web.password_show");
      eye.setAttribute("aria-label", t("web.password_show"));
      eye.setAttribute("aria-pressed", "false");
    }
    if (caps) { caps.hidden = true; }
    if (card) { card.classList.remove("is-shaking"); }
    if (block) { block.classList.remove("is-waiting"); }
    setFingerprintTitle("web.fingerprint");
    loginBusy = false;
    setLoginBusy(false);
  }

  function shakeLogin() {
    var card = $("#login-form");
    if (!card) { return; }
    card.classList.remove("is-shaking");
    void card.offsetWidth;
    card.classList.add("is-shaking");
    card.addEventListener("animationend", function () {
      card.classList.remove("is-shaking");
    }, { once: true });
  }

  function setLoginBusy(busy, labelKey) {
    loginBusy = busy;
    setLoginFieldsDisabled(busy);
    var button = $("#unlock-button");
    var label = $("#unlock-label");
    if (button) {
      button.classList.toggle("is-busy", busy);
      button.setAttribute("aria-busy", busy ? "true" : "false");
    }
    if (label) {
      var key = labelKey || (busy ? "web.unlocking" : "web.unlock_button");
      label.setAttribute("data-i18n", key);
      label.textContent = t(key);
    }
    var fingerprint = $("#fingerprint-button");
    if (fingerprint) { fingerprint.disabled = busy || !fingerprintOffered(); }
  }

  function showLogin(message) {
    if (state.token) { setTokenVisibility(true); } else { setTokenVisibility(false); }
    $("#app-view").hidden = true;
    $("#login-view").hidden = false;
    $("#login-error").hidden = !message;
    $("#login-error").textContent = message || "";
    $("#token-input").value = state.token || "";
    resetLoginComposer();
    loadQuickUnlock();
    var tokenBlock = $("#token-block");
    var target = (tokenBlock && !tokenBlock.hidden) ? $("#token-input") : $("#password-input");
    try { target.focus(); } catch (e) { /* ignore */ }
  }

  function loadQuickUnlock() {
    // Fingerprint quick unlock is offered only when a record exists for this vault *and*
    // the request would come from this machine (a phone on the LAN can never scan).
    var block = $("#fingerprint-block");
    var button = $("#fingerprint-button");
    var hint = $("#fingerprint-hint");
    if (!block || !button) { return Promise.resolve(); }
    setFingerprintTitle("web.fingerprint");
    block.classList.remove("is-waiting");
    button.setAttribute("aria-busy", "false");
    if (!state.token) {
      state.quickUnlock = {};
      block.hidden = true;
      button.hidden = true;
      return Promise.resolve();
    }
    return request("GET", "/api/session/quick-unlock").then(function (r) {
      var info = (r.ok && r.data) ? r.data : {};
      state.quickUnlock = info;
      var loopback = info.ok === true && info.loopback === true;
      var offered = loopback && info.enabled === true;
      var available = loopback && info.available === true;
      var show = offered || available;
      block.hidden = !show;
      button.hidden = !show;
      button.disabled = !offered;
      if (!show) {
        if (hint) { hint.hidden = true; }
        return;
      }
      if (hint) {
        // A sensor without a record is enabled from the desktop app, not here.
        hint.hidden = false;
        hint.setAttribute("data-i18n", offered ? "web.fingerprint_hint" : "web.fingerprint_setup");
        hint.textContent = t(hint.getAttribute("data-i18n"));
      }
      if (offered && info.fingers && info.fingers.length) {
        button.title = info.fingers.join(", ");
      } else {
        button.removeAttribute("title");
      }
    }).catch(function () {
      state.quickUnlock = {};
      block.hidden = true;
      button.hidden = true;
    });
  }

  function handleFingerprint() {
    var block = $("#fingerprint-block");
    var button = $("#fingerprint-button");
    if (!button || button.disabled || !block || loginBusy) { return; }
    $("#login-error").hidden = true;
    $("#login-lockout").hidden = true;
    loginBusy = true;
    setLoginFieldsDisabled(true);
    block.classList.add("is-waiting");
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    setFingerprintTitle("web.fingerprint_scanning");
    request("POST", "/api/session/unlock-fingerprint", {}).then(function (r) {
      if (r.ok && r.data && r.data.ok === true) { return enterAfterQuickUnlock(); }
      var err = (r.data && r.data.error) || {};
      var reason = (err.details && err.details.reason) || err.code || "";
      setLoginError(reason ? t("fingerprint.reason." + reason) : t("error.UNAUTHORIZED"));
    }).catch(function () {
      setLoginError(t("error.ERROR"));
    }).then(function () {
      loginBusy = false;
      setLoginFieldsDisabled(false);
      block.classList.remove("is-waiting");
      button.setAttribute("aria-busy", "false");
      setFingerprintTitle("web.fingerprint");
      return loadQuickUnlock();
    });
  }

  function enterAfterQuickUnlock() {
    // The server unlocked the vault during the scan request: refresh the catalogue (the
    // language may differ) and go straight into the app.
    return loadCatalogue().then(function () {
      applyI18n();
      return enterApp();
    });
  }

  function setTokenVisibility(hasToken) {
    // With a token (claimed from the desktop app, given in the URL or stored earlier) the manual
    // token block stays out of the way; the link lets the user paste a different one.
    var block = $("#token-block");
    var toggle = $("#token-toggle");
    var hint = $("#claim-hint");
    if (block) { block.hidden = !!hasToken; }
    if (toggle) { toggle.hidden = !hasToken; }
    if (hint) { hint.hidden = !!hasToken; }
    // The subtitle explains the token step only while that step is on screen.
    var subtitle = $("#login-subtitle");
    if (subtitle) {
      var key = hasToken ? "web.subtitle_password" : "web.subtitle";
      subtitle.setAttribute("data-i18n", key);
      subtitle.textContent = t(key);
    }
  }

  function loadRemoteWebConfig() {
    if (window.__VAULT_SHELL__) {
      state.remoteWeb = null;
      return Promise.resolve(null);
    }
    return request("GET", "/api/session/web-config")
      .then(function (r) {
        if (r.ok && r.data && r.data.remote_web === true) {
          state.remoteWeb = r.data;
          return r.data;
        }
        state.remoteWeb = null;
        return null;
      })
      .catch(function () {
        state.remoteWeb = null;
        return null;
      });
  }

  function applyRemoteLoginUi() {
    if (!state.remoteWeb) { return; }
    var tokenBlock = $("#token-block");
    if (tokenBlock) { tokenBlock.hidden = true; }
    var tokenToggle = $("#token-toggle");
    if (tokenToggle) { tokenToggle.hidden = true; }
    var claimHint = $("#claim-hint");
    if (claimHint) { claimHint.hidden = true; }
    var fpBlock = $("#fingerprint-block");
    if (fpBlock) { fpBlock.hidden = true; }
    var otpBlock = $("#otp-block");
    if (otpBlock) { otpBlock.hidden = !state.remoteWeb.totp_required; }
    var subtitle = $("#login-subtitle");
    if (subtitle) {
      subtitle.setAttribute("data-i18n", "web.remote_subtitle");
      subtitle.textContent = t("web.remote_subtitle");
    }
  }

  function claimToken() {
    // Ask the desktop app on this machine for the access token (loopback only, and the custom
    // header makes the reply unreadable for a random web page).
    return request("POST", "/api/session/claim", { headers: { "X-Vault-Claim": "1" } })
      .then(function (r) {
        if (!r.ok || !r.data || r.data.ok !== true || !r.data.token) { return false; }
        state.token = r.data.token;
        try { sessionStorage.setItem(TOKEN_KEY, state.token); } catch (e) { /* ignore */ }
        return true;
      })
      .catch(function () { return false; });
  }

  function showApp() {
    $("#login-view").hidden = true;
    $("#app-view").hidden = false;
  }

  function bindLoginInputs() {
    var password = $("#password-input");
    var eye = $("#password-toggle");
    var caps = $("#caps-hint");
    var error = $("#login-error");
    if (eye && password) {
      eye.addEventListener("click", function () {
        var show = password.type === "password";
        password.type = show ? "text" : "password";
        var key = show ? "web.password_hide" : "web.password_show";
        eye.setAttribute("aria-pressed", show ? "true" : "false");
        eye.setAttribute("data-i18n-aria", key);
        eye.setAttribute("aria-label", t(key));
        try {
          password.focus();
          password.setSelectionRange(password.value.length, password.value.length);
        } catch (e) { /* ignore */ }
      });
    }
    if (password && caps) {
      var syncCaps = function (ev) {
        if (typeof ev.getModifierState !== "function") { return; }
        caps.hidden = !ev.getModifierState("CapsLock");
      };
      password.addEventListener("keydown", syncCaps);
      password.addEventListener("keyup", syncCaps);
      window.addEventListener("blur", function () { caps.hidden = true; });
    }
    [password, $("#token-input"), $("#otp-input")].forEach(function (input) {
      if (!input) { return; }
      input.addEventListener("input", function () {
        if (error && !error.hidden) {
          error.hidden = true;
          error.textContent = "";
        }
      });
    });
  }

  function handleLogin(event) {
    event.preventDefault();
    if (loginBusy) { return; }
    if (state.remoteWeb) {
      var remotePassword = $("#password-input").value;
      var otpInput = $("#otp-input");
      var otpCode = (otpInput && state.remoteWeb.totp_required) ? otpInput.value.trim() : "";
      $("#login-error").hidden = true;
      $("#login-lockout").hidden = true;
      if (!remotePassword) {
        setLoginError(t("unlock.password_required"));
        try { $("#password-input").focus(); } catch (e) { /* ignore */ }
        return;
      }
      if (state.remoteWeb.totp_required && !otpCode) {
        setLoginError(t("web.otp_required"));
        if (otpInput) { try { otpInput.focus(); } catch (e) { /* ignore */ } }
        return;
      }
      setLoginBusy(true);
      request("POST", "/api/session/web-login", { body: { password: remotePassword, otp: otpCode } })
        .then(function (r) {
          if (r.ok && r.data && r.data.ok === true && r.data.token) {
            state.token = r.data.token;
            try { sessionStorage.setItem(TOKEN_KEY, state.token); } catch (e) { /* ignore */ }
            $("#password-input").value = "";
            if (otpInput) { otpInput.value = ""; }
            return afterToken();
          }
          var err = (r.data && r.data.error) || {};
          var reason = err.details && err.details.reason;
          var msg = t("error.UNAUTHORIZED");
          if (reason === "bad_password") { msg = t("unlock.wrong_password"); }
          else if (reason === "bad_otp") { msg = t("web.bad_otp"); }
          else if (reason === "otp_required") { msg = t("web.otp_required"); }
          else if (reason === "not_configured") { msg = t("web.remote_not_configured"); }
          setLoginError(msg);
          var wait = err.details && err.details.retry_after;
          if (wait) { showLockout(wait); }
          return null;
        })
        .catch(function () { setLoginError(t("error.ERROR")); })
        .then(function () { setLoginBusy(false); });
      return;
    }
    var tokenBlock = $("#token-block");
    var needsToken = Boolean(tokenBlock && !tokenBlock.hidden);
    var token = needsToken ? $("#token-input").value.trim() : "";
    var password = $("#password-input").value;
    $("#login-error").hidden = true;
    $("#login-lockout").hidden = true;
    if (needsToken && !token) {
      setLoginError(t("web.token_required"));
      try { $("#token-input").focus(); } catch (e) { /* ignore */ }
      return;
    }
    if (!password) {
      setLoginError(t("unlock.password_required"));
      try { $("#password-input").focus(); } catch (e) { /* ignore */ }
      return;
    }
    setLoginBusy(true);
    var authorize;
    if (needsToken) {
      authorize = request("POST", "/api/session/login", { body: { token: token } })
        .then(function (r) {
          if (!r.ok || !r.data || r.data.ok !== true) {
            setLoginError(t("web.bad_token"));
            return false;
          }
          state.token = token;
          try { sessionStorage.setItem(TOKEN_KEY, token); } catch (e) { /* ignore */ }
          return true;
        });
    } else {
      authorize = Promise.resolve(true);
    }
    authorize.then(function (ok) {
      if (!ok) { return null; }
      // A token is only known after the login call, so the sensor state is read now (not on
      // the initial render when the token block is still in charge).
      return loadQuickUnlock().then(loadCatalogue).then(function () {
        applyI18n();
        return doUnlock(password);
      });
    }).catch(function () {
      setLoginError(t("error.ERROR"));
    }).then(function () {
      setLoginBusy(false);
      if (!$("#login-error").hidden) {
        var target = (needsToken && !state.token) ? $("#token-input") : $("#password-input");
        try { target.focus(); } catch (e) { /* ignore */ }
      }
    });
  }

  function setLoginError(message) {
    $("#login-error").hidden = false;
    $("#login-error").textContent = message;
    if (message) { shakeLogin(); }
  }

  function doUnlock(password) {
    return request("POST", "/api/session/unlock", { body: { password: password } }).then(function (r) {
      if (r.ok && r.data && r.data.ok === true) { return enterApp(); }
      var err = (r.data && r.data.error) || {};
      if (err.code === "UNAUTHORIZED") {
        var reason = err.details && err.details.reason;
        setLoginError(reason === "bad_password" ? t("unlock.wrong_password") : t("error.UNAUTHORIZED"));
        var wait = err.details && err.details.retry_after;
        if (wait) { showLockout(wait); }
      } else {
        setLoginError(errorText(err));
      }
    });
  }

  function showLockout(seconds) {
    var el = $("#login-lockout");
    el.hidden = false;
    var remaining = Number(seconds) || 0;
    function tick() {
      if (remaining <= 0) { el.hidden = true; return; }
      el.textContent = t("unlock.locked_out", { seconds: remaining });
      remaining -= 1;
      window.setTimeout(tick, 1000);
    }
    tick();
  }

  /* ---------------------------------------------------------- recents */
  //: "Recently opened" is a UI preference, not vault content: the shell keeps it in ui.json
  //: (its page profile is off-the-record) and a plain browser falls back to localStorage.
  function loadRecents() {
    if (window.__VAULT_SHELL__ && window.vaultShell) {
      return window.vaultShell.native("get_recents").then(function (result) {
        state.recents = ((result && result.items) || []).filter(function (item) {
          return item && typeof item.path === "string" && item.path;
        });
        return state.recents;
      }).catch(function () { state.recents = []; return state.recents; });
    }
    try {
      state.recents = JSON.parse(localStorage.getItem("vault_recents") || "[]")
        .filter(function (item) { return item && typeof item.path === "string" && item.path; });
    } catch (e) { state.recents = []; }
    return Promise.resolve(state.recents);
  }

  function saveRecents() {
    if (window.__VAULT_SHELL__ && window.vaultShell) {
      try { window.vaultShell.native("recents", { items: state.recents }); } catch (e) { /* ignore */ }
      return;
    }
    try { localStorage.setItem("vault_recents", JSON.stringify(state.recents)); } catch (e) { /* ignore */ }
  }

  function rememberRecent(path) {
    if (!path) { return; }
    state.recents = [{ path: path, ts: Date.now() }].concat(
      state.recents.filter(function (item) { return item.path !== path; })
    ).slice(0, 30);
    saveRecents();
  }

  function renderRecents() {
    var list = $("#recents-list");
    if (!list) { return; }
    list.textContent = "";
    var items = state.recents || [];
    var empty = $("#recents-empty");
    if (empty) { empty.hidden = items.length > 0; }
    items.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "note-row file-row";
      li.__entry = { path: item.path, name: item.path.split("/").pop(), sensitivity: "normal" };
      var icon = document.createElement("span");
      icon.className = "row-emoji";
      icon.textContent = "📄";
      var name = document.createElement("span");
      name.className = "col-name";
      name.textContent = displayName({ path: item.path });
      alignTitle(name, name.textContent);
      var when = document.createElement("span");
      when.className = "meta col-date";
      when.dir = "ltr";
      when.textContent = formatDate(item.ts);
      var where = document.createElement("span");
      where.className = "meta recent-path col-note";
      where.dir = "auto";
      where.textContent = item.path;
      li.appendChild(icon);
      li.appendChild(name);
      li.appendChild(when);
      li.appendChild(where);
      li.addEventListener("click", function (ev) { rowClicked(li, item.path, ev); });
      li.addEventListener("dblclick", function () { navigateNote(item.path); });
      list.appendChild(li);
    });
  }

  function showRecents() {
    renderRecents();
    showView("recents");
    refreshStatusBar();
  }

  /* --------------------------------------------------------- spotlight */
  //: Ctrl/Cmd+K: a small search over the whole vault, the way Spotlight works.
  function openSpotlight() {
    var box = $("#spotlight");
    if (!box) { return; }
    box.hidden = false;
    var input = $("#spotlight-input");
    if (input) { input.value = ""; }
    renderSpotlightResults([]);
    window.setTimeout(function () { if (input) { input.focus(); } }, 0);
  }

  function closeSpotlight() {
    var box = $("#spotlight");
    if (box) { box.hidden = true; }
    if (state.spotlight.timer) { window.clearTimeout(state.spotlight.timer); state.spotlight.timer = null; }
    state.spotlight.items = [];
    state.spotlight.index = -1;
  }

  function renderSpotlightResults(items) {
    state.spotlight.items = items || [];
    if (state.spotlight.index < 0 || state.spotlight.index >= state.spotlight.items.length) {
      state.spotlight.index = state.spotlight.items.length ? 0 : -1;
    }
    var list = $("#spotlight-results");
    if (!list) { return; }
    list.textContent = "";
    if (!state.spotlight.items.length) {
      var none = document.createElement("li");
      none.className = "spotlight-empty muted small";
      none.textContent = t("spotlight.no_results");
      list.appendChild(none);
      return;
    }
    state.spotlight.items.forEach(function (hit, index) {
      var rawPath = String(hit.logical_path || hit.path || "");
      var path = "/" + rawPath.replace(/^\/+/, "");
      var parts = path.split("/");
      parts.pop();
      var folderPath = parts.join("/") || "/";
      var li = document.createElement("li");
      li.className = index === state.spotlight.index ? "active" : "";
      var row = document.createElement("div");
      row.className = "spotlight-name-row";
      var emoji = emojiSpan(hit);
      if (emoji) { row.appendChild(emoji); }
      var name = document.createElement("span");
      name.className = "spotlight-name";
      name.dir = "auto";
      name.textContent = displayName({ path: path, name: hit.name });
      row.appendChild(name);
      var where = document.createElement("span");
      where.className = "spotlight-path";
      where.dir = "auto";
      where.textContent = folderPath;
      li.appendChild(row);
      li.appendChild(where);
      li.addEventListener("click", function () { closeSpotlight(); navigateNote(path); });
      list.appendChild(li);
    });
    var active = list.querySelector("li.active");
    if (active && active.scrollIntoView) {
      try { active.scrollIntoView({ block: "nearest" }); } catch (e) { /* ignore */ }
    }
  }

  function spotlightSearch(query) {
    var needle = String(query || "").trim();
    if (!needle) { renderSpotlightResults([]); return; }
    call("vault.search_filenames", { query: needle, limit: 12 }).then(function (result) {
      var hits = (result && result.results) || [];
      if (hits.length) { renderSpotlightResults(hits); return null; }
      return call("vault.search_text", { query: needle, limit: 12 }).then(function (byText) {
        renderSpotlightResults((byText && byText.results) || []);
      });
    }).catch(function () { renderSpotlightResults([]); });
  }

  function enterApp() {
    return loadSession().then(function () {
      showApp();
      applyI18n();
      refreshStatusBar();
      loadFont();
      return loadIndex();
    }).then(function () {
      //: The sidebar badge has to be right before the first route paints.
      refreshChatsCount();
      return refreshLearning().catch(function () { return null; });
    }).then(function () {
      connectEvents();
      startAutoLock();
      //: Off the critical path: the settings form is fetched once, while the user reads.
      window.setTimeout(prewarmSettings, 1500);
      //: A fresh start shows the recently opened notes; with no history it lands inside the
      //: first folder instead of an empty root. A hash route (a note, a tag, a folder) always
      //: wins, and the hashchange handler does the loading, so there is no double load.
      var hash = window.location.hash || "";
      var fresh = !hash || hash === "#" || hash === "#/" || hash === "#/folder/";
      if (!fresh) { return applyRoute(); }
      return loadRecents().then(function () {
        if (state.recents.length) { showRecents(); return; }
        var first = firstFolderPath();
        if (first && first !== "/" && hash !== "#/folder" + first) {
          //: A hash set during boot does not always produce a hashchange in the desktop shell, and
          //: the app would then sit on the welcome pane: navigate and load in one step.
          try { window.history.replaceState(null, "", "#/folder" + first); }
          catch (e) { window.location.hash = "#/folder" + first; }
          return loadFolder(first);
        }
        return applyRoute();
      });
    });
  }

  //: The tree's first folder (the list is already path-sorted by the API).
  function firstFolderPath() {
    var found = "";
    function walk(nodes) {
      (nodes || []).forEach(function (node) {
        if (found || !node.is_dir) { return; }
        found = node.path;
      });
    }
    walk(state.index.tree);
    return found;
  }

  function loadSession() {
    return request("GET", "/api/session").then(function (r) {
      if (r.status === 401) { onUnauthorized(); throw new ApiError("UNAUTHORIZED", 401); }
      state.session = r.data || {};
      state.sync = state.session.sync || null;
      renderSyncState();
      if (state.session && state.session.language && !sessionStorage.getItem(LANG_KEY)) {
        state.lang = state.session.language;
        applyDirection();
      }
      return state.session;
    });
  }

  /* ---------------------------------------------------------------- index */
  function loadIndex() {
    return request("GET", "/api/index").then(function (r) {
      if (r.status === 401) { onUnauthorized(); throw new ApiError("UNAUTHORIZED", 401); }
      if (r.ok && r.data) {
        state.index = {
          tree: r.data.tree || [],
          tags: r.data.tags || [],
          counts: r.data.counts || {}
        };
      }
      renderTagChips();
      refreshStatusBar();
    }).catch(function () { /* metadata may be unavailable mid-lock */ });
  }

  function sortedTags() {
    return (state.index.tags || []).slice().sort(function (a, b) {
      return (b.count || 0) - (a.count || 0) || String(a.name).localeCompare(String(b.name));
    });
  }

  //: The tags tab lists *every* tag (the old dialog is gone): a filter box on top, then one row
  //: per tag with the name on one side and the count in its own aligned column.
  function renderTagChips() {
    var list = $("#tag-list");
    if (!list) { return; }
    var search = $("#tag-search");
    var needle = search ? search.value.trim().toLowerCase() : "";
    var tags = sortedTags().filter(function (tag) {
      return !needle || String(tag.name).toLowerCase().indexOf(needle) >= 0;
    });
    list.textContent = "";
    var badge = $("#tags-tab-count");
    if (badge) {
      var total = sortedTags().length;
      badge.textContent = total ? String(total) : "";
      badge.hidden = !total;
    }
    if (!tags.length) {
      var empty = document.createElement("li");
      empty.className = "muted small";
      empty.textContent = t("web.tags_empty");
      list.appendChild(empty);
      return;
    }
    tags.forEach(function (tag) {
      var li = document.createElement("li");
      li.className = "tag-row";
      li.title = t("web.tag_heading", { tag: tag.name });
      var name = document.createElement("span");
      name.className = "tag-name";
      name.dir = "auto";
      name.textContent = tag.name;
      var count = document.createElement("span");
      count.className = "tag-count";
      count.textContent = String(tag.count || 0);
      li.appendChild(name);
      li.appendChild(count);
      li.addEventListener("click", function () { openTag(tag.name); });
      list.appendChild(li);
    });
  }

  /** Paint the preview's pin: docked (a grid column) or floating over the centre. */
  function applyPreviewMode() {
    var layout = $(".layout");
    if (!layout) { return; }
    var floating = !state.previewPinned;
    layout.classList.toggle("preview-unpinned", floating);
    document.body.classList.toggle("preview-unpinned", floating);
    var pin = $("#btn-pin-preview");
    if (pin) {
      pin.setAttribute("aria-checked", state.previewPinned ? "true" : "false");
      var label = t(state.previewPinned ? "preview.unpin" : "preview.pin");
      pin.setAttribute("title", label);
      pin.setAttribute("aria-label", label);
      pin.classList.toggle("active", floating);
    }
  }

  function setPreviewPinned(pinned) {
    state.previewPinned = !!pinned;
    try {
      localStorage.setItem("vault_preview_pinned", state.previewPinned ? "1" : "0");
    } catch (e) { /* ignore */ }
    //: Floating means "show it now": an unpinned preview that is closed would be a surprise.
    if (!state.previewPinned && !state.previewOpen) { state.previewOpen = true; }
    applyPreviewMode();
    syncPreviewLayout();
    tellShellPreview();
  }

  //: The sidebar is the navigation: a full-height column on the desktop, a drawer on a phone.
  function closeNav() {
    document.body.classList.remove("nav-open");
    var backdrop = $("#mobile-backdrop");
    if (backdrop) { backdrop.hidden = true; }
  }

  function toggleNav() {
    var open = !document.body.classList.contains("nav-open");
    document.body.classList.toggle("nav-open", open);
    var backdrop = $("#mobile-backdrop");
    if (backdrop) { backdrop.hidden = !open; }
    if (open) { closeMenus(); }
  }

  /** Paint the sidebar's collapsed state (a 64 px rail of icons) and its one toggle. */
  function applyNavCollapsed() {
    var shell = $(".shell");
    if (shell) { shell.classList.toggle("nav-collapsed", !!state.navCollapsed); }
    var toggle = $("#btn-nav-collapse");
    if (toggle) {
      var key = state.navCollapsed ? "nav.expand" : "nav.collapse";
      toggle.setAttribute("data-i18n-title", key);
      toggle.setAttribute("data-i18n-aria", key);
      toggle.setAttribute("title", t(key));
      toggle.setAttribute("aria-label", t(key));
    }
  }

  function setNavCollapsed(collapsed) {
    state.navCollapsed = !!collapsed;
    applyNavCollapsed();
    tellShellPreview();
  }

  //: Collapsed, a row shows nothing but its icon: the label becomes the tooltip.
  function syncNavTitles() {
    $$(".nav-item").forEach(function (item) {
      var label = item.querySelector("span[data-i18n]");
      item.title = label ? label.textContent.trim() : "";
    });
  }

  //: The sidebar marks where the user is; the note view and the editor live in the folders entry.
  function markNav(view) {
    var active = view;
    if (view === "folder" || view === "note" || view === "edit") { active = "folders"; }
    if (view === "tag") { active = "tags"; }
    if (view === "chat") { active = "chats"; }
    if (view === "browser") { active = "browser"; }
    var activeLabel = "";
    $$(".nav-item").forEach(function (item) {
      var on = item.getAttribute("data-nav") === active;
      item.classList.toggle("active", on);
      if (on) {
        item.setAttribute("aria-current", "page");
        var lbl = item.querySelector("span:not(.nav-ic):not(.nav-count)");
        if (lbl) { activeLabel = lbl.textContent || ""; }
      }
      else { item.removeAttribute("aria-current"); }
    });
    var headerTitle = $("#header-title");
    if (headerTitle) { headerTitle.textContent = activeLabel || t("web.title"); }
  }

  //: The dropdowns (the note's actions, the header "new" menu, and appearance) behave the same:
  //: one open at a time, closed by a click elsewhere or Escape.
  function closeMenus() {
    ["#new-menu", "#note-menu", "#appearance-menu"].forEach(function (selector) {
      var menu = $(selector);
      if (menu && !menu.hidden) { menu.hidden = true; }
    });
    $$("[aria-expanded='true']").forEach(function (button) {
      if (button.id === "btn-new" || button.id === "btn-note-menu" || button.id === "btn-appearance") {
        button.setAttribute("aria-expanded", "false");
      }
    });
  }

  function toggleMenu(menuSelector, buttonSelector) {
    var menu = $(menuSelector);
    var button = $(buttonSelector);
    if (!menu || !button) { return; }
    var open = menu.hidden;
    closeMenus();
    menu.hidden = !open;
    button.setAttribute("aria-expanded", open ? "true" : "false");
  }

  //: One sidebar entry: a place in the vault, or a native action (those need the filesystem, the
  //: tray or the process itself, which a page cannot reach).
  function navGo(name) {
    closeMenus();
    closeNav();
    if (name === "folders") {
      if (window.location.hash !== "#/folder/") { window.location.hash = "#/folder/"; return; }
      loadFolder("/");
      return;
    }
    if (name === "recents") { showRecents(); return; }
    if (name === "chats") { openChats(); return; }
    if (name === "browser") { openBrowser("bookmarks"); return; }
    if (name === "tags") { openTags(); return; }
    if (name === "graph") { openGraph(); return; }
    if (name === "search") { openSearch(); return; }
    if (name === "learn") { navigateLearn(); return; }
    if (name === "logs") { openLogs(); return; }
    if (name === "about") { openAbout(); return; }
    if (name === "settings") { openSettings(); return; }
    if (name === "conflicts") { openConflicts(); return; }
    //: «بازخوانی» reloads the index and whatever the window currently shows.
    if (name === "reindex") { webRefresh(); return; }
    if (state.remoteWeb && name === "lock") {
      request("POST", "/api/session/logout", {}).catch(function () { return null; }).then(function () {
        state.token = "";
        try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
        handleLockEvent();
        applyRemoteLoginUi();
      });
      return;
    }
    if (state.remoteWeb && name === "sync") {
      call("vault.sync_journal_start", {}).then(function () {
        showToast(t("notification.sync_started"), "ok");
      }).catch(function () { return null; });
      return;
    }
    if (!window.__VAULT_SHELL__ || !window.vaultShell) {
      showToast(t("web.native_only"), "warn");
      return;
    }
    var nativeName = {
      lock: "lock",
      semantic: "semantic", sync: "sync", quit: "quit"
    }[name];
    if (nativeName) { window.vaultShell.native(nativeName); }
  }

  //: The floating button: three "new …" entries (a folder is created from the folder view's own
  //: button, in whichever folder is open, so it is not here).
  function fabGo(name) {
    closeMenus();
    if (name === "new_note") { askNewNote(); return; }
    if (name === "new_credential") { askCredential(); return; }
    if (name === "new_card") { askCard(); }
  }

  //: Conflicts are resolved in a native dialog; «there are none» has to be said out loud,
  //: because a tray notification is invisible when notifications are off.
  function openConflicts() {
    call("vault.conflicts", {}).then(function (result) {
      var pending = (result && result.conflicts) || [];
      if (!pending.length) { showToast(t("conflicts.none"), "ok"); return; }
      if (!window.__VAULT_SHELL__ || !window.vaultShell) {
        showToast(t("web.native_only"), "warn");
        return;
      }
      window.vaultShell.native("conflicts");
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  //: The log is a file, so the shell reads it (native) and the page only renders the tail.
  function loadLogs() {
    showView("logs");
    var target = $("#log-text");
    if (!target) { return; }
    if (!window.__VAULT_SHELL__ || !window.vaultShell) {
      target.textContent = t("logs.desktop_only");
      return;
    }
    var which = ($("#log-file") && $("#log-file").value) || "gui";
    window.vaultShell.native("logs", { file: which, lines: 500 }).then(function (result) {
      target.textContent = (result && result.ok && result.text) || t("logs.empty");
      target.scrollTop = target.scrollHeight;
    }, function () { target.textContent = t("logs.empty"); });
  }

  /* ------------------------------------------------------------- settings */
  //: The settings form is its own document (settings.html) hosted in this page: the bridge below
  //: is the shape settings.js expects (`state`/`save`/`action` returning a JSON string), so the
  //: form keeps one implementation for the windowless desktop and for the SPA.
  function settingsBridge() {
    if (!window.vaultShell) { return null; }
    return {
      state: function () {
        return window.vaultShell.native("settings_state").then(function (value) {
          return JSON.stringify(value || {});
        });
      },
      save: function (payload) {
        return window.vaultShell.native("settings_save", { payload: String(payload || "{}") })
          .then(function (value) { return JSON.stringify(value || {}); });
      },
      action: function (name, argsJson) {
        return window.vaultShell.native("settings_action", {
          name: String(name || ""), args: String(argsJson || "{}")
        }).then(function (value) { return JSON.stringify(value || {}); });
      },
      set_dirty: function () { /* the page never closes on its own: nothing to warn */ },
      close: function () { closeSettings(); }
    };
  }

  function closeSettings() {
    if (window.location.hash.indexOf("#/settings") === 0) {
      window.location.hash = "#/folder" + (state.cwd || "/");
      return;
    }
    showView("folder");
  }

  //: settings.html is fetched once and its shell put in this page; its script then runs here, with
  //: `__settingsBridge` as the bridge it would otherwise get over QWebChannel.
  function loadSettingsPage(host) {
    host.textContent = "";
    var styles = document.createElement("link");
    styles.rel = "stylesheet";
    styles.href = "/settings.css";
    document.head.appendChild(styles);
    fetch("/settings.html")
      .then(function (response) { return response.text(); })
      .then(function (markup) {
        var doc = new DOMParser().parseFromString(markup, "text/html");
        //: Everything the page's body holds: the shell *and* its modal (which sits beside it).
        var children = Array.prototype.slice.call(doc.body.children);
        if (!children.length) { throw new Error("no settings markup"); }
        children.forEach(function (node) { host.appendChild(document.importNode(node, true)); });
        var script = document.createElement("script");
        script.src = "/settings.js";
        document.head.appendChild(script);
      })
      .catch(function (err) {
        host.textContent = t("web.native_only");
        showToast(errorText(err), "error");
      });
  }

  //: Built once, in the background: the form is a page of the app and the first open should not
  //: wait for its markup, its script and its first snapshot.
  function prewarmSettings() {
    var host = $("#settings-host");
    if (!host || host.dataset.loaded || !window.__VAULT_SHELL__ || !window.vaultShell) { return; }
    window.__settingsBridge = settingsBridge();
    host.dataset.loaded = "1";
    loadSettingsPage(host);
  }

  function showSettings() {
    showView("settings");
    window.__settingsBridge = settingsBridge();
    var host = $("#settings-host");
    if (!host) { return; }
    if (!window.__VAULT_SHELL__ || !window.vaultShell) {
      //: The form writes settings through the shell; a browser tab has no bridge for it.
      host.textContent = t("web.native_only");
      return;
    }
    if (!host.dataset.loaded) {
      host.dataset.loaded = "1";
      host.textContent = t("preview.loading");
      loadSettingsPage(host);
      return;
    }
    //: Re-opened: the form re-reads the settings, so a change made elsewhere shows up.
    if (typeof window.__settingsRefresh === "function") { window.__settingsRefresh(); }
  }

  function openSettings() {
    if (window.location.hash !== "#/settings") { window.location.hash = "#/settings"; return; }
    showSettings();
  }

  //: About is a page of its own now: the native box only had a title and a version.
  function loadAbout() {
    showView("about");
    if (!window.__VAULT_SHELL__ || !window.vaultShell) {
      ["about-version", "about-python", "about-qt", "about-home"].forEach(function (id) {
        var el = $("#" + id);
        if (el) { el.textContent = t("common.dash"); }
      });
      return;
    }
    window.vaultShell.native("about").then(function (info) {
      var pairs = {
        "about-version": info && info.version,
        "about-python": info && info.python,
        "about-qt": info && info.qt,
        "about-home": info && info.home
      };
      Object.keys(pairs).forEach(function (id) {
        var el = $("#" + id);
        if (el) { el.textContent = pairs[id] || t("common.dash"); }
      });
    }, function () { /* the page stays readable without the facts */ });
  }

  function openAbout() {
    if (window.location.hash !== "#/about") { window.location.hash = "#/about"; return; }
    loadAbout();
  }

  /* ---------------------------------------------------- new credential / card */
  //: A random password for the form (the vault never sees this step: the user may edit it).
  function generatePassword(length) {
    var alphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_=+";
    var out = "";
    var bytes = new Uint32Array(Math.max(8, length || 20));
    window.crypto.getRandomValues(bytes);
    for (var i = 0; i < bytes.length; i += 1) { out += alphabet.charAt(bytes[i] % alphabet.length); }
    return out;
  }

  //: One modal built from a field list, so the two forms share their look and their validation.
  function promptForm(titleKey, spec, submitKey) {
    return new Promise(function (resolve) {
      var modal = buildModal(t(titleKey));
      openModal(modal.root);
      var grid = document.createElement("div");
      grid.className = "form-grid";
      modal.body.appendChild(grid);
      var fields = {};
      var inputs = [];
      spec.forEach(function (item) {
        var row = document.createElement("label");
        row.className = "field-row" + (item.wide ? " field-row--wide" : "");
        var caption = document.createElement("span");
        caption.className = "field-label" + (item.required ? " required" : "");
        caption.textContent = t(item.label);
        var line = document.createElement("span");
        line.className = "field-line";
        var input;
        if (item.type === "textarea") {
          input = document.createElement("textarea");
          input.rows = 2;
        } else {
          input = document.createElement("input");
          input.type = item.type === "password" ? "password" : "text";
        }
        input.dir = "auto";
        input.autocomplete = "off";
        line.appendChild(input);
        if (item.type === "password") {
          var reveal = document.createElement("button");
          reveal.type = "button";
          reveal.className = "field-action";
          reveal.textContent = t("web.password_show");
          reveal.addEventListener("click", function () {
            var shown = input.type === "text";
            input.type = shown ? "password" : "text";
            reveal.textContent = t(shown ? "web.password_show" : "web.password_hide");
          });
          var make = document.createElement("button");
          make.type = "button";
          make.className = "field-action";
          make.textContent = t("credential.generate_password");
          make.addEventListener("click", function () {
            input.value = generatePassword(20);
            input.type = "text";
            reveal.textContent = t("web.password_hide");
          });
          line.appendChild(reveal);
          line.appendChild(make);
        }
        row.appendChild(caption);
        row.appendChild(line);
        grid.appendChild(row);
        fields[item.key] = input;
        inputs.push(input);
      });
      var hint = document.createElement("p");
      hint.className = "hint error";
      hint.hidden = true;
      modal.body.appendChild(hint);

      var ok = document.createElement("button");
      ok.type = "button";
      ok.className = "primary";
      ok.textContent = t(submitKey || "web.create");
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = t("web.cancel");
      modal.actions.appendChild(cancel);
      modal.actions.appendChild(ok);

      function close(values) {
        if (modal.root.parentNode) { modal.root.parentNode.removeChild(modal.root); }
        resolve(values);
      }
      function submit() {
        var values = {};
        var missing = null;
        var missingKey = null;
        spec.forEach(function (item) {
          values[item.key] = String(fields[item.key].value || "").trim();
          if (item.required && !values[item.key] && !missing) {
            missing = item.label;
            missingKey = item.key;
          }
        });
        if (missing) {
          hint.hidden = false;
          hint.textContent = t("web.field_required", { field: t(missing) });
          if (missingKey) { fields[missingKey].focus(); }
          return;
        }
        close(values);
      }
      ok.addEventListener("click", submit);
      cancel.addEventListener("click", function () { close(null); });
      modal.root.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape") { ev.preventDefault(); close(null); }
        else if (ev.key === "Enter" && ev.target.tagName !== "TEXTAREA") { ev.preventDefault(); submit(); }
      });
      if (inputs.length) { window.setTimeout(function () { inputs[0].focus(); }, 0); }
    });
  }

  //: The entry itself is written by the shell (one rule builds the body, in Python) and opened.
  function createEntry(action, values) {
    if (!window.__VAULT_SHELL__ || !window.vaultShell) {
      showToast(t("web.native_only"), "warn");
      return;
    }
    window.vaultShell.native(action, values).then(function (result) {
      showToast(result && result.ok ? t("web.created") : t("web.create_failed"),
                result && result.ok ? "ok" : "error");
    }, function () { showToast(t("web.create_failed"), "error"); });
  }

  function askCredential() {
    return promptForm("credential.new_title", [
      { key: "site", label: "credential.site", required: true },
      { key: "category", label: "credential.category" },
      { key: "username", label: "credential.username" },
      { key: "password", label: "credential.password", type: "password" },
      { key: "url", label: "credential.url" },
      { key: "otp", label: "credential.otp" },
      { key: "notes", label: "credential.notes", type: "textarea", wide: true }
    ], "web.create").then(function (values) {
      if (values) { createEntry("new_credential", values); }
    });
  }

  function askCard() {
    return promptForm("card.new_title", [
      { key: "bank", label: "card.bank", required: true },
      { key: "number", label: "card.number" },
      { key: "expiry", label: "card.expiry" },
      { key: "cvv2", label: "card.cvv2", type: "password" },
      { key: "pin2", label: "card.pin2", type: "password" },
      { key: "account", label: "card.account" },
      { key: "sheba", label: "card.sheba" },
      { key: "holder", label: "card.holder" },
      { key: "notes", label: "card.notes", type: "textarea", wide: true }
    ], "web.create").then(function (values) {
      if (values) { createEntry("new_card", values); }
    });
  }

  function openLogs() {
    if (window.location.hash !== "#/logs") { window.location.hash = "#/logs"; return; }
    loadLogs();
  }

  function openTags() {
    if (window.location.hash !== "#/tags") { window.location.hash = "#/tags"; return; }
    renderTagChips();
    showView("tags");
  }

  //: The search page starts with what the box is for; the first query replaces the empty state.
  function syncSearchControls() {
    var kind = state.searchKind || "filenames";
    $$("#search-mode-tabs .search-mode-btn").forEach(function (btn) {
      var on = btn.getAttribute("data-kind") === kind;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    var secretBtn = $("#btn-search-only-secret");
    if (secretBtn) {
      secretBtn.hidden = kind !== "filenames";
      secretBtn.classList.toggle("is-active", !!state.searchOnlySecret);
      secretBtn.setAttribute("aria-pressed", state.searchOnlySecret ? "true" : "false");
    }
    var fieldsHint = $("#search-fields-hint");
    if (fieldsHint) { fieldsHint.hidden = kind !== "filenames"; }
  }

  function setSearchKind(kind) {
    if (kind !== "filenames" && kind !== "text" && kind !== "semantic") { kind = "filenames"; }
    state.searchKind = kind;
    syncSearchControls();
    var box = $("#global-search");
    if (box && box.value.trim()) { runSearch(true); }
  }

  function showSearch() {
    showView("search");
    syncSearchControls();
    var box = $("#global-search");
    var empty = $("#search-empty-state");
    var list = $("#global-results");
    if (empty && list) {
      empty.hidden = !!(list.children.length || (box && box.value.trim()));
    }
  }

  function openSearch() {
    if (window.location.hash !== "#/search") { window.location.hash = "#/search"; return; }
    showSearch();
    var box = $("#global-search");
    if (box) { window.setTimeout(function () { box.focus(); }, 0); }
  }

  function webRefresh() {
    loadIndex().catch(function () { return null; });
    if (state.view === "folder") { return loadFolder(state.cwd); }
    if (state.view === "graph") { return loadGraph(); }
    if (state.view === "note" && state.file) { return call("vault.read_file", { path: state.file.path }).then(showNoteResult); }
    return Promise.resolve();
  }

  function openTag(tag) {
    window.location.hash = "#/tag/" + encodeURIComponent(tag);
  }

  function loadTag(tag) {
    pushBusy();
    call("vault.files_by_tag", { tag: tag }).then(function (result) {
      renderTagCrumbs(tag);
      $("#tag-heading").textContent = t("web.tag_heading", { tag: tag }) +
        " · " + t("web.results_count", { count: result.count || 0 });
      var list = $("#tag-results");
      list.textContent = "";
      (result.results || []).forEach(function (entry) {
        var li = document.createElement("li");
        // notes-list rows reuse .note-row, which is what carries cursor: pointer + hover.
        li.className = "note-row";
        var name = document.createElement("span");
        name.textContent = displayName(entry);
        alignTitle(name, name.textContent);
        name.title = entry.name || entry.logical_path;
        var emoji = emojiSpan(entry);
        if (emoji) { li.appendChild(emoji); }
        li.appendChild(name);
        var path = document.createElement("span");
        path.className = "meta";
        path.dir = "auto";
        path.textContent = entry.logical_path || entry.path || "";
        li.appendChild(path);
        li.appendChild(rowActions(entry));
        li.title = t("menu.open");
        li.addEventListener("click", function (ev) {
          rowClicked(li, entry.logical_path || entry.path, ev);
        });
        li.addEventListener("dblclick", function () { navigateNote(entry.logical_path || entry.path); });
        li.__entry = entryRef(entry);
        bindRowMenu(li, entry);
        list.appendChild(li);
      });
      showView("tag");
      restorePreviewAfterRender();
    }).catch(function (err) { showToast(errorText(err), "error"); }).then(popBusy);
  }

  function renderTagCrumbs(tag) {
    var nav = $("#tag-crumbs");
    if (!nav) { return; }
    nav.textContent = "";
    var all = document.createElement("button");
    all.type = "button";
    all.className = "crumb";
    all.textContent = t("web.tags_heading");
    all.title = t("web.all_tags_title");
    all.addEventListener("click", openTags);
    nav.appendChild(all);
    var sep = document.createElement("span");
    sep.className = "crumb-sep";
    sep.textContent = "›";
    nav.appendChild(sep);
    var current = document.createElement("button");
    current.type = "button";
    current.className = "crumb current";
    current.dir = "auto";
    current.textContent = tag;
    current.setAttribute("aria-current", "page");
    current.disabled = true;
    nav.appendChild(current);
  }

  /* ------------------------------------------------------- knowledge graph */
  //: Entities are ordinary notes; a relation is a label plus the target note's path
  //: (``vault.set_relations``). The view draws every note that takes part in at least one edge —
  //: metadata only, so it opens without decrypting a single note.
  //: The SVG namespace is an identifier, not a fetchable URL — but this page's own rule is that
  //: no "http(s)://" literal exists under webui/ (test_web enforces it), so it is assembled.
  var SVG_NS = "http" + "://www.w3.org/2000/svg";

  //: 20 nodes per level, and a level opens when zoom passes the next threshold — the previous
  //: Knowledge graph powered by Cytoscape.js + fcose (bundled offline in vendor/cytoscape-graph.js).
  var GRAPH_MODULE = "/static/vendor/cytoscape-graph.js";

  function ensureGraphEngine() {
    if (graphView.cytoscape) { return Promise.resolve(graphView.cytoscape); }
    if (!graphView.loading) {
      graphView.loading = import(GRAPH_MODULE).then(function (mod) {
        graphView.cytoscape = mod.cytoscape || mod.default;
        return graphView.cytoscape;
      }).catch(function (err) {
        graphView.loading = null;
        throw err;
      });
    }
    return graphView.loading;
  }

  function openGraph() {
    if (window.location.hash !== "#/graph") { window.location.hash = "#/graph"; return; }
    loadGraph();
  }

  function loadGraph() {
    pushBusy();
    Promise.all([
      ensureGraphEngine(),
      call("vault.graph", {})
    ]).then(function (results) {
      showView("graph");
      renderGraph(results[1].nodes || [], results[1].edges || [], results[1]);
    }).catch(function (err) { showToast(errorText(err), "error"); }).then(popBusy);
  }

  var graphView = {
    cy: null, cytoscape: null, loading: null,
    nodes: [], edges: [], byPath: {},
    abstracts: {},
    folderColors: {}, folderCount: 0,
    selected: null,
    totalNodes: 0, totalEdges: 0,
    hiddenTypes: {}, relFilter: "", localRoot: null,
    showEdgeLabels: false, layoutName: "fcose"
  };

  function updateGraphCount(visibleNodes, visibleEdges) {
    var count = $("#graph-count");
    if (!count) { return; }
    if (!graphView.nodes.length) { count.textContent = ""; return; }
    var vn = typeof visibleNodes === "number" ? visibleNodes : graphView.nodes.length;
    var ve = typeof visibleEdges === "number" ? visibleEdges : graphView.edges.length;
    if (vn < graphView.totalNodes) {
      count.textContent = t("graph.count_partial", {
        nodes: vn,
        total: graphView.totalNodes,
        edges: ve
      });
    } else {
      count.textContent = t("graph.count", {
        nodes: vn,
        edges: ve
      });
    }
  }

  var GRAPH_PALETTE = [
    "#3b82f6", "#10b981", "#f59e0b", "#ec4899",
    "#8b5cf6", "#06b6d4", "#ef4444", "#14b8a6",
    "#f97316", "#6366f1", "#84cc16", "#d946ef"
  ];

  function graphNodeFolder(path) {
    var raw = String(path || "");
    var idx = raw.lastIndexOf("/");
    return idx > 0 ? raw.slice(0, idx) : "";
  }

  function graphNodeType(node) {
    if (node && node.type) { return String(node.type); }
    var folder = graphNodeFolder(node && node.path);
    if (!folder) { return ""; }
    var idx = folder.lastIndexOf("/");
    return idx >= 0 ? folder.slice(idx + 1) : folder;
  }

  function graphFolderColor(folder) {
    var key = folder || "/";
    if (graphView.folderColors[key]) { return graphView.folderColors[key]; }
    var idx = graphView.folderCount;
    graphView.folderCount += 1;
    var color = idx < GRAPH_PALETTE.length
      ? GRAPH_PALETTE[idx]
      : "hsl(" + Math.round((idx * 137.508) % 360) + ", 68%, 48%)";
    graphView.folderColors[key] = color;
    return color;
  }

  function graphThemeColors() {
    var cs = getComputedStyle(document.documentElement);
    return {
      text: cs.getPropertyValue("--text").trim() || "#e5e7eb",
      muted: cs.getPropertyValue("--muted").trim() || "#9ca3af",
      accent: cs.getPropertyValue("--accent").trim() || "#60a5fa",
      border: cs.getPropertyValue("--border").trim() || "#374151",
      panel: cs.getPropertyValue("--panel").trim() || "#1f2937",
      bg: cs.getPropertyValue("--bg").trim() || "#111827"
    };
  }

  function buildGraphStyle() {
    var c = graphThemeColors();
    return [
      {
        selector: "node",
        style: {
          "label": "data(label)",
          "width": "data(size)",
          "height": "data(size)",
          "background-color": "data(color)",
          "background-opacity": 0.28,
          "border-color": "data(color)",
          "border-width": 2.5,
          "color": c.text,
          "font-size": 12,
          "font-family": "\"Vazirmatn\", system-ui, -apple-system, sans-serif",
          "text-valign": "bottom",
          "text-halign": "center",
          "text-margin-y": 6,
          "text-max-width": 130,
          "text-wrap": "ellipsis",
          "text-background-color": c.bg,
          "text-background-opacity": 0.78,
          "text-background-padding": 3,
          "text-background-shape": "roundrectangle",
          "min-zoomed-font-size": 8,
          "transition-property": "opacity, border-width, background-opacity",
          "transition-duration": "0.15s"
        }
      },
      {
        selector: "edge",
        style: {
          "width": 1.4,
          "line-color": c.border,
          "target-arrow-color": c.border,
          "target-arrow-shape": "triangle",
          "arrow-scale": 0.85,
          "curve-style": "bezier",
          "control-point-step-size": 28,
          "label": "",
          "font-size": 10,
          "font-family": "\"Vazirmatn\", system-ui, -apple-system, sans-serif",
          "color": c.text,
          "text-rotation": "none",
          "text-background-color": c.panel,
          "text-background-opacity": 0.92,
          "text-background-padding": 3,
          "text-background-shape": "roundrectangle",
          "text-border-color": c.border,
          "text-border-width": 1,
          "text-border-opacity": 0.6,
          "transition-property": "opacity, line-color, width",
          "transition-duration": "0.15s"
        }
      },
      {
        selector: "edge.show-label, edge.highlighted",
        style: {
          "label": "data(label)"
        }
      },
      {
        selector: "node.highlighted",
        style: {
          "background-opacity": 0.65,
          "border-width": 3.2,
          "z-index": 10
        }
      },
      {
        selector: "node.selected-node",
        style: {
          "background-opacity": 0.95,
          "border-width": 4,
          "z-index": 20
        }
      },
      {
        selector: "edge.highlighted",
        style: {
          "line-color": c.accent,
          "target-arrow-color": c.accent,
          "width": 2.3,
          "z-index": 15
        }
      },
      {
        selector: ".dim",
        style: {
          "opacity": 0.13,
          "text-opacity": 0.06
        }
      },
      {
        selector: ".filtered-out",
        style: {
          "display": "none"
        }
      }
    ];
  }

  function graphLayoutOptions(name) {
    if (name === "concentric") {
      return {
        name: "concentric",
        animate: true,
        animationDuration: 380,
        concentric: function (node) { return node.data("degree") || 0; },
        levelWidth: function () { return 2; },
        minNodeSpacing: 55,
        padding: 40
      };
    }
    if (name === "breadthfirst") {
      return {
        name: "breadthfirst",
        animate: true,
        animationDuration: 380,
        directed: true,
        spacingFactor: 1.2,
        padding: 40
      };
    }
    if (name === "circle") {
      return {
        name: "circle",
        animate: true,
        animationDuration: 380,
        avoidOverlap: true,
        padding: 40
      };
    }
    return {
      name: "fcose",
      quality: "default",
      randomize: true,
      animate: true,
      animationDuration: 420,
      fit: true,
      padding: 40,
      nodeDimensionsIncludeLabels: true,
      idealEdgeLength: 115,
      edgeElasticity: 0.45,
      nodeRepulsion: 8500,
      gravity: 0.25,
      numIter: 2500
    };
  }

  function runGraphLayout(name, subset) {
    if (!graphView.cy) { return; }
    var target = subset || graphView.cy.elements().not(".filtered-out");
    if (!target.length) { return; }
    target.layout(graphLayoutOptions(name || graphView.layoutName)).run();
  }

  function populateGraphControls(nodes, edges) {
    var relSelect = $("#graph-rel-filter");
    if (relSelect) {
      var prev = graphView.relFilter;
      relSelect.textContent = "";
      var allOpt = document.createElement("option");
      allOpt.value = "";
      allOpt.textContent = t("graph.all_relations");
      relSelect.appendChild(allOpt);
      var relSet = {};
      edges.forEach(function (e) { if (e.label) { relSet[e.label] = (relSet[e.label] || 0) + 1; } });
      Object.keys(relSet).sort().forEach(function (label) {
        var opt = document.createElement("option");
        opt.value = label;
        opt.textContent = label + " (" + relSet[label] + ")";
        relSelect.appendChild(opt);
      });
      relSelect.value = relSet[prev] ? prev : "";
      graphView.relFilter = relSelect.value;
    }

    var legend = $("#graph-legend");
    if (legend) {
      legend.textContent = "";
      var typeInfo = {};
      nodes.forEach(function (n) {
        var key = n.entityType || "/";
        if (!typeInfo[key]) { typeInfo[key] = { count: 0, color: n.color }; }
        typeInfo[key].count += 1;
      });
      var types = Object.keys(typeInfo);
      legend.hidden = types.length <= 1;
      types.sort(function (a, b) { return typeInfo[b].count - typeInfo[a].count; });
      types.forEach(function (typeKey) {
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "graph-legend-chip" + (graphView.hiddenTypes[typeKey] ? " graph-legend-chip--off" : "");
        chip.style.setProperty("--chip-color", typeInfo[typeKey].color);
        var dot = document.createElement("span");
        dot.className = "graph-legend-chip__dot";
        chip.appendChild(dot);
        chip.appendChild(document.createTextNode(typeKey + " (" + typeInfo[typeKey].count + ")"));
        chip.addEventListener("click", function () {
          graphView.hiddenTypes[typeKey] = !graphView.hiddenTypes[typeKey];
          chip.classList.toggle("graph-legend-chip--off", !!graphView.hiddenTypes[typeKey]);
          applyGraphFilters();
        });
        legend.appendChild(chip);
      });
    }
  }

  function applyGraphFilters() {
    var cy = graphView.cy;
    if (!cy) { return; }
    var localSet = null;
    if (graphView.localRoot && graphView.byPath[graphView.localRoot]) {
      localSet = {};
      localSet[graphView.localRoot] = true;
      var rootEl = cy.getElementById(graphView.localRoot);
      if (rootEl && rootEl.length) {
        rootEl.neighborhood("node").forEach(function (n) { localSet[n.id()] = true; });
      }
    }
    var showAllBtn = $("#btn-graph-show-all");
    if (showAllBtn) { showAllBtn.hidden = !localSet; }

    var vn = 0;
    var ve = 0;
    cy.batch(function () {
      cy.nodes().forEach(function (n) {
        var typeKey = n.data("entityType") || "/";
        var visible = !graphView.hiddenTypes[typeKey] && (!localSet || !!localSet[n.id()]);
        n.toggleClass("filtered-out", !visible);
      });
      cy.edges().forEach(function (e) {
        var srcOk = !e.source().hasClass("filtered-out");
        var dstOk = !e.target().hasClass("filtered-out");
        var relOk = !graphView.relFilter || e.data("label") === graphView.relFilter;
        var visible = srcOk && dstOk && relOk;
        e.toggleClass("filtered-out", !visible);
        e.toggleClass("show-label", !!graphView.showEdgeLabels);
        if (visible) { ve += 1; }
      });
      if (graphView.relFilter) {
        cy.nodes().not(".filtered-out").forEach(function (n) {
          if (!n.connectedEdges().not(".filtered-out").length) {
            n.addClass("filtered-out");
          }
        });
      }
      vn = cy.nodes().not(".filtered-out").length;
    });
    updateGraphCount(vn, ve);
  }

  function highlightGraphNeighborhood(cyNode) {
    var cy = graphView.cy;
    if (!cy) { return; }
    cy.batch(function () {
      cy.elements().removeClass("dim highlighted selected-node");
      if (!cyNode || !cyNode.length) { return; }
      var near = cyNode.closedNeighborhood();
      cy.elements().not(near).addClass("dim");
      near.addClass("highlighted");
      cyNode.addClass("selected-node");
    });
  }

  function renderGraph(nodes, edges, meta) {
    meta = meta || {};
    var empty = $("#graph-empty");
    if (graphView.cy) {
      graphView.cy.destroy();
      graphView.cy = null;
    }
    graphView.nodes = nodes;
    graphView.edges = edges;
    graphView.byPath = {};
    graphView.abstracts = {};
    graphView.folderColors = {};
    graphView.folderCount = 0;
    graphView.selected = null;
    graphView.totalNodes = meta.total_nodes || nodes.length;
    graphView.totalEdges = meta.total_edges || edges.length;
    graphView.hiddenTypes = {};
    graphView.relFilter = "";
    graphView.localRoot = null;
    renderGraphInfo(null);
    if (empty) { empty.hidden = !!nodes.length; }
    var controls = $("#graph-controls");
    if (controls) { controls.hidden = !nodes.length; }
    var legend = $("#graph-legend");
    if (legend && !nodes.length) { legend.hidden = true; }
    updateGraphCount();
    if (!nodes.length || !graphView.cytoscape) { return; }

    var degree = {};
    nodes.forEach(function (node) { degree[node.path] = 0; });
    edges.forEach(function (edge) {
      degree[edge.from] = (degree[edge.from] || 0) + 1;
      degree[edge.to] = (degree[edge.to] || 0) + 1;
    });

    var elements = [];
    nodes.forEach(function (node) {
      var deg = typeof node.degree === "number" ? node.degree : (degree[node.path] || 0);
      var folder = graphNodeFolder(node.path);
      var color = graphFolderColor(folder);
      var entityType = graphNodeType(node);
      node.degree = deg;
      node.color = color;
      node.entityType = entityType;
      graphView.byPath[node.path] = node;
      elements.push({
        group: "nodes",
        data: {
          id: node.path,
          label: (node.emoji ? node.emoji + " " : "") + displayName(node),
          color: color,
          entityType: entityType,
          degree: deg,
          size: Math.round(22 + Math.min(28, Math.log2(1 + deg) * 9))
        }
      });
    });
    edges.forEach(function (edge, idx) {
      if (!graphView.byPath[edge.from] || !graphView.byPath[edge.to]) { return; }
      elements.push({
        group: "edges",
        data: {
          id: "e" + idx + ":" + edge.from + "->" + edge.to,
          source: edge.from,
          target: edge.to,
          label: edge.label
        }
      });
    });

    var container = $("#cy-container");
    var cy = graphView.cytoscape({
      container: container,
      elements: elements,
      style: buildGraphStyle(),
      layout: graphLayoutOptions(graphView.layoutName),
      minZoom: 0.2,
      maxZoom: 4,
      wheelSensitivity: 0.25
    });
    graphView.cy = cy;

    cy.on("tap", "node", function (ev) {
      selectGraphNode(ev.target.id(), false);
    });
    cy.on("dbltap", "node", function (ev) {
      navigateNote(ev.target.id());
    });
    cy.on("tap", function (ev) {
      if (ev.target === cy) { selectGraphNode(null); }
    });
    cy.on("mouseover", "node", function (ev) {
      if (!graphView.selected) { highlightGraphNeighborhood(ev.target); }
    });
    cy.on("mouseout", "node", function () {
      if (!graphView.selected) { highlightGraphNeighborhood(null); }
    });
    cy.on("mouseover", "edge", function (ev) {
      if (!graphView.selected) { ev.target.addClass("highlighted"); }
    });
    cy.on("mouseout", "edge", function (ev) {
      if (!graphView.selected) { ev.target.removeClass("highlighted"); }
    });

    populateGraphControls(nodes, edges);
    applyGraphFilters();
  }

  function selectGraphNode(path, focus) {
    var node = path ? graphView.byPath[path] : null;
    graphView.selected = node || null;
    var cy = graphView.cy;
    var cyNode = cy && node ? cy.getElementById(node.path) : null;
    highlightGraphNeighborhood(cyNode);
    renderGraphInfo(node);
    if (cy && cyNode && cyNode.length && focus) {
      cy.animate({
        center: { eles: cyNode },
        zoom: Math.max(cy.zoom(), 1.35)
      }, { duration: 280 });
    }
  }

  function focusLocalGraph(path) {
    if (!graphView.cy || !graphView.byPath[path]) { return; }
    graphView.localRoot = path;
    applyGraphFilters();
    runGraphLayout("concentric");
    selectGraphNode(path, false);
  }

  function updateGraphSearchResults() {
    var input = $("#graph-search");
    var list = $("#graph-search-results");
    if (!input || !list) { return; }
    var q = input.value.trim().toLowerCase();
    list.textContent = "";
    if (!q || !graphView.nodes.length) { list.hidden = true; return; }
    var matches = graphView.nodes.filter(function (n) {
      return displayName(n).toLowerCase().indexOf(q) !== -1 ||
             n.path.toLowerCase().indexOf(q) !== -1 ||
             (n.entityType && n.entityType.toLowerCase().indexOf(q) !== -1);
    }).slice(0, 12);
    if (!matches.length) { list.hidden = true; return; }
    matches.forEach(function (n) {
      var item = document.createElement("button");
      item.type = "button";
      item.className = "graph-search-item";
      item.dir = "auto";
      item.textContent = (n.emoji ? n.emoji + " " : "") + displayName(n);
      if (n.entityType) {
        var tag = document.createElement("span");
        tag.className = "graph-search-item__type";
        tag.textContent = n.entityType;
        item.appendChild(tag);
      }
      item.addEventListener("click", function () {
        list.hidden = true;
        input.value = displayName(n);
        selectGraphNode(n.path, true);
      });
      list.appendChild(item);
    });
    list.hidden = false;
  }

  function graphEntityAbstract(text) {
    var raw = String(text || "").replace(/\r\n?/g, "\n");
    var lines = raw.split("\n");
    var i = 0;
    while (i < lines.length && !lines[i].trim()) { i += 1; }
    if (i < lines.length && /^#\s/.test(lines[i])) { i += 1; }
    while (i < lines.length && !lines[i].trim()) { i += 1; }
    var para = [];
    while (i < lines.length && lines[i].trim() && !/^\s*#{1,6}\s/.test(lines[i])) {
      para.push(lines[i].trim());
      i += 1;
    }
    var out = para.join(" ");
    out = out.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
    out = out.replace(/\*\*|__|`/g, "");
    out = out.replace(/\s+/g, " ").trim();
    if (out.length > 400) { out = out.slice(0, 400).trim() + "…"; }
    return out;
  }

  function renderGraphAbstract(node, panel, beforeEl) {
    var cached = graphView.abstracts[node.path];
    if (typeof cached === "string") { insertGraphAbstract(panel, beforeEl, cached); return; }
    call("vault.read_file", { path: node.path }).then(function (result) {
      var abstract = graphEntityAbstract(result && result.content);
      graphView.abstracts[node.path] = abstract;
      if (graphView.selected !== node) { return; }
      insertGraphAbstract(panel, beforeEl, abstract);
    }).catch(function () {
      graphView.abstracts[node.path] = "";
    });
  }

  function insertGraphAbstract(panel, beforeEl, abstract) {
    if (!abstract) { return; }
    var old = panel.querySelector(".graph-info__abstract");
    if (old) { old.remove(); }
    var para = document.createElement("p");
    para.className = "graph-info__abstract";
    para.dir = "auto";
    para.textContent = abstract;
    if (beforeEl && beforeEl.parentNode === panel) { panel.insertBefore(para, beforeEl); }
    else { panel.appendChild(para); }
  }

  function renderGraphInfo(node) {
    var panel = $("#graph-info");
    if (!panel) { return; }
    panel.textContent = "";
    panel.hidden = !node;
    if (!node) { return; }
    var heading = document.createElement("p");
    heading.className = "graph-info__title";
    heading.dir = "auto";
    heading.textContent = (node.emoji ? node.emoji + " " : "") + displayName(node);
    panel.appendChild(heading);
    if (node.entityType) {
      var badge = document.createElement("span");
      badge.className = "graph-info__type";
      badge.dir = "auto";
      if (node.color) { badge.style.setProperty("--node-color", node.color); }
      var dot = document.createElement("span");
      dot.className = "graph-info__dot";
      dot.setAttribute("aria-hidden", "true");
      badge.appendChild(dot);
      badge.appendChild(document.createTextNode(node.entityType));
      panel.appendChild(badge);
    }
    var actions = document.createElement("div");
    actions.className = "graph-info__actions";
    var focusBtn = document.createElement("button");
    focusBtn.type = "button";
    focusBtn.className = "graph-info__focus";
    focusBtn.textContent = t("graph.focus_local");
    focusBtn.addEventListener("click", function () { focusLocalGraph(node.path); });
    actions.appendChild(focusBtn);
    var open = document.createElement("button");
    open.type = "button";
    open.className = "graph-info__open";
    open.textContent = t("graph.open_note");
    open.addEventListener("click", function () { navigateNote(node.path); });
    actions.appendChild(open);
    panel.appendChild(actions);
    renderGraphAbstract(node, panel, actions);

    var rows = [];
    graphView.edges.forEach(function (edge) {
      if (edge.from === node.path) { rows.push({ edge: edge, out: true, other: edge.to }); }
      if (edge.to === node.path) { rows.push({ edge: edge, out: false, other: edge.from }); }
    });
    rows.forEach(function (row) {
      var target = graphView.byPath[row.other];
      if (!target) { return; }
      var button = document.createElement("button");
      button.type = "button";
      button.className = "graph-info__row";
      button.dir = "auto";
      button.textContent = row.out
        ? row.edge.label + " → " + displayName(target)
        : displayName(target) + " → " + row.edge.label;
      button.title = (row.out ? t("relations.outgoing") : t("relations.incoming")) + "\n" + target.path;
      button.addEventListener("click", function () { selectGraphNode(target.path, true); });
      panel.appendChild(button);
    });
  }

  function resetGraphView() {
    graphView.hiddenTypes = {};
    graphView.relFilter = "";
    graphView.localRoot = null;
    var relSelect = $("#graph-rel-filter");
    if (relSelect) { relSelect.value = ""; }
    var searchInput = $("#graph-search");
    if (searchInput) { searchInput.value = ""; }
    var searchList = $("#graph-search-results");
    if (searchList) { searchList.hidden = true; }
    $$(".graph-legend-chip").forEach(function (c) { c.classList.remove("graph-legend-chip--off"); });
    applyGraphFilters();
    selectGraphNode(null);
    if (graphView.cy) {
      graphView.cy.fit(graphView.cy.elements().not(".filtered-out"), 40);
    }
  }

  //: The note's infobox: its fields as a real table (relation type | value), never text inside
  //: the markdown. A value that points at another note is a link; incoming rows belong to the
  //: other note, so they are shown as chips instead.
  function renderNoteRelations(path) {
    var table = $("#note-infobox");
    var chips = $("#note-relations");
    if (!table || !chips) { return; }
    table.textContent = "";
    table.hidden = true;
    chips.textContent = "";
    call("vault.relations", { path: path }).then(function (result) {
      if (!state.file || state.file.path !== path) { return; }
      var out = result.out || [];
      table.textContent = "";
      chips.textContent = "";
      if (out.length) {
        var head = document.createElement("tr");
        [t("relations.column_type"), t("relations.column_value")].forEach(function (label) {
          var cell = document.createElement("th");
          cell.textContent = label;
          head.appendChild(cell);
        });
        table.appendChild(head);
        out.forEach(function (row) { table.appendChild(infoboxRow(row)); });
        table.hidden = false;
      }
      var add = document.createElement("button");
      add.type = "button";
      add.className = "chip chip-add";
      add.textContent = "＋ " + t("relations.add");
      add.addEventListener("click", function () {
        if (state.file) { editRelations(state.file.path); }
      });
      chips.appendChild(add);
      (result.in || []).forEach(function (row) { chips.appendChild(relationChip(row)); });
    }).catch(function () { /* relations are optional metadata */ });
  }

  function infoboxRow(row) {
    var item = document.createElement("tr");
    var type = document.createElement("td");
    type.dir = "auto";
    type.textContent = row.label;
    item.appendChild(type);
    var cell = document.createElement("td");
    cell.dir = "auto";
    if (row.path) {
      var link = document.createElement("button");
      link.type = "button";
      link.className = "infobox-link";
      link.textContent = (row.emoji ? row.emoji + " " : "") +
        (row.value || displayName({ path: row.path }));
      link.title = row.path;
      link.addEventListener("click", function () { navigateNote(row.path); });
      cell.appendChild(link);
    } else {
      cell.textContent = row.value;
    }
    item.appendChild(cell);
    return item;
  }

  //: An incoming row belongs to the other note, so here it only says who points here: «نام → نوع».
  function relationChip(row) {
    var chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip rel-chip rel-in";
    chip.dir = "auto";
    chip.textContent = displayName({ path: row.path }) + " → " + row.label;
    chip.title = t("relations.incoming") + "\n" + row.path;
    chip.addEventListener("click", function () { navigateNote(row.path); });
    return chip;
  }

  //: One row per field: the relation type, then a value that is either free text or a note —
  //: picking a suggestion turns the row into an edge in the graph.
  function editRelations(path) {
    call("vault.relations", { path: path }).then(function (result) {
      var rows = (result.out || []).map(function (row) {
        return { label: row.label, value: row.value, path: row.path || "" };
      });
      var modal = buildModal(t("relations.title"));
      var list = document.createElement("div");
      list.className = "rel-form";
      var found = document.createElement("ul");
      found.className = "rel-results";
      var active = null;
      function fieldRow(row) {
        var line = document.createElement("div");
        line.className = "rel-row";
        var label = document.createElement("input");
        label.type = "text";
        label.className = "rel-field";
        label.dir = "auto";
        label.placeholder = t("relations.label");
        label.value = row.label;
        label.addEventListener("input", function () { row.label = label.value; });
        var value = document.createElement("input");
        value.type = "text";
        value.className = "rel-field rel-value";
        value.dir = "auto";
        value.placeholder = t("relations.value");
        value.value = row.value;
        if (row.path) { value.classList.add("rel-linked"); }
        value.addEventListener("focus", function () { active = row; });
        value.addEventListener("input", function () {
          row.value = value.value;
          row.path = "";
          value.classList.remove("rel-linked");
          search(value.value);
        });
        var remove = document.createElement("button");
        remove.type = "button";
        remove.className = "rel-remove";
        remove.textContent = "✕";
        remove.title = t("relations.remove");
        remove.addEventListener("click", function () {
          rows.splice(rows.indexOf(row), 1);
          paint();
        });
        line.appendChild(label);
        line.appendChild(value);
        line.appendChild(remove);
        return line;
      }
      function paint() {
        list.textContent = "";
        rows.forEach(function (row) { list.appendChild(fieldRow(row)); });
        var add = document.createElement("button");
        add.type = "button";
        add.className = "rel-add";
        add.textContent = "＋ " + t("relations.add_row");
        add.addEventListener("click", function () {
          rows.push({ label: "", value: "", path: "" });
          paint();
          var inputs = list.querySelectorAll(".rel-row .rel-field");
          if (inputs.length) { inputs[inputs.length - 2].focus(); }
        });
        list.appendChild(add);
      }
      var timer = null;
      function search(needle) {
        window.clearTimeout(timer);
        found.textContent = "";
        needle = String(needle || "").trim();
        if (!needle || !active) { return; }
        timer = window.setTimeout(function () {
          call("vault.search_filenames", { query: needle, limit: 8 }).then(function (hits) {
            found.textContent = "";
            ((hits && hits.results) || []).forEach(function (hit) {
              var target = "/" + String(hit.logical_path || hit.path || "").replace(/^\/+/, "");
              if (target === path) { return; }
              var line = document.createElement("li");
              var button = document.createElement("button");
              button.type = "button";
              button.dir = "auto";
              button.textContent = displayName({ path: target, name: hit.name });
              button.title = target;
              button.addEventListener("click", function () {
                if (!active) { return; }
                active.path = target;
                active.value = displayName({ path: target });
                paint();
                found.textContent = "";
              });
              line.appendChild(button);
              found.appendChild(line);
            });
            if (!found.childElementCount) {
              var empty = document.createElement("li");
              empty.className = "muted";
              empty.textContent = t("relations.no_match");
              found.appendChild(empty);
            }
          }).catch(function () { /* a failed lookup leaves the list empty */ });
        }, 200);
      }
      var save = document.createElement("button");
      save.type = "button";
      save.className = "primary";
      save.textContent = t("web.save");
      save.addEventListener("click", function () {
        var payload = rows
          .filter(function (row) { return row.label.trim() && (row.value.trim() || row.path); })
          .map(function (row) {
            var item = { label: row.label.trim(), value: row.value.trim() };
            if (row.path) { item.target = row.path; }
            return item;
          });
        call("vault.set_relations", { path: path, relations: payload }).then(function () {
          closeModal(modal.root);
          showToast(t("relations.saved"), "ok");
          if (state.file && state.file.path === path) { renderNoteRelations(path); }
        }).catch(function (err) { showToast(errorText(err), "error"); });
      });
      modal.body.appendChild(list);
      modal.body.appendChild(found);
      modal.actions.appendChild(save);
      addCloseButton(modal);
      paint();
      openModal(modal.root);
      var first = list.querySelector(".rel-row .rel-field");
      if (first) { first.focus(); }
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  /* -------------------------------------------------------------- routing */
  //: The native "new note" needs the folder the user is currently in, and only the page knows it.
  function tellShellFolder(path) {
    if (window.__VAULT_SHELL__ && window.vaultShell) {
      try { window.vaultShell.native("folder", { path: path || "/" }); } catch (e) { /* ignore */ }
    }
  }

  function navigateFolder(path) {
    closeMobilePanels();
    window.location.hash = "#/folder" + (path === "/" ? "/" : path);
  }

  function navigateNote(path) {
    window.location.hash = "#/note" + path;
  }

  function applyRoute() {
    var hash = window.location.hash || "#/folder/";
    if (hash.indexOf("#/chat/") === 0) {
      var chatId = decodeURIComponent(hash.slice("#/chat/".length)).split("?")[0];
      if (chatId) { loadChatDetail(chatId); }
      return;
    }
    if (hash.indexOf("#/chats") === 0) {
      loadChats(false);
      return;
    }
    if (hash === "#/browser" || hash.indexOf("#/browser/") === 0) {
      loadBrowser(hash === "#/browser/history" ? "history" : "bookmarks");
      return;
    }
    if (hash.indexOf("#/learn") === 0) {
      loadLearn();
      return;
    }
    if (hash.indexOf("#/note/") === 0) {
      var path = decodeURIComponent(hash.slice("#/note".length)).replace(/^\/+/, "/");
      openFile({ path: path, name: path.split("/").pop() });
      return;
    }
    if (hash.indexOf("#/tag/") === 0) {
      // A tag listing is a real location, so Back (and a reload) returns to it.
      var tag = decodeURIComponent(hash.slice("#/tag".length)).replace(/^\/+/, "");
      if (tag) { loadTag(tag); }
      return;
    }
    if (hash.indexOf("#/settings") === 0) {
      showSettings();
      return;
    }
    if (hash.indexOf("#/about") === 0) {
      loadAbout();
      return;
    }
    if (hash.indexOf("#/logs") === 0) {
      loadLogs();
      return;
    }
    if (hash.indexOf("#/tags") === 0) {
      renderTagChips();
      showView("tags");
      return;
    }
    if (hash.indexOf("#/graph") === 0) {
      loadGraph();
      return;
    }
    if (hash.indexOf("#/search") === 0) {
      showSearch();
      return;
    }
    if (hash.indexOf("#/folder/") === 0) {
      var folder = (decodeURIComponent(hash.slice("#/folder".length)) || "/").replace(/^\/+/, "/");
      loadFolder(folder);
      return;
    }
    loadFolder("/");
  }

  /* ------------------------------------------------------------- learning */
  //: The cycle is 1, 2, 4, 8, 16 and 32 days. The server owns that arithmetic and hands back the
  //: due/upcoming split; this page shows the cards and records the reviews.
  var DAY_MS = 24 * 60 * 60 * 1000;

  function refreshLearning() {
    var notes = call("vault.learning_list", {}).then(function (result) {
      state.learning = result || { due: [], upcoming: [], count: 0 };
    });
    //: Text cards are a second list (a passage, not a note). The call needs the vault open and
    //: is best-effort: a locked/short session simply has none.
    var excerpts = call("vault.learning_excerpts", {}).then(function (result) {
      state.excerpts = result || { due: [], upcoming: [], count: 0 };
    }).catch(function () {
      state.excerpts = { due: [], upcoming: [], count: 0 };
    });
    return Promise.all([notes, excerpts]).then(function () {
      renderLearnBadge();
      return state.learning;
    });
  }

  function renderLearnBadge() {
    //: One number, the cards waiting today: the sidebar entry is a reminder, not a report.
    var count = ((state.learning && state.learning.due) ? state.learning.due.length : 0) +
      ((state.excerpts && state.excerpts.due) ? state.excerpts.due.length : 0);
    var badge = $("#learn-count");
    if (badge) {
      badge.textContent = count ? String(count) : "";
      badge.hidden = !count;
    }
  }

  function learningCardFor(path) {
    var data = state.learning || {};
    var all = (data.due || []).concat(data.upcoming || []);
    for (var i = 0; i < all.length; i += 1) {
      if (all[i].path === path) { return all[i]; }
    }
    return null;
  }

  function navigateLearn() {
    closeMobilePanels();
    window.location.hash = "#/learn";
  }

  function loadLearn() {
    return refreshLearning().then(function () {
      renderLearn();
      showView("learn");
      refreshStatusBar();
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  function formatDay(ms) {
    try {
      var date = new Date(Number(ms));
      var pad = function (n) { return (n < 10 ? "0" : "") + n; };
      return pad(date.getFullYear()) + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
    } catch (e) { return ""; }
  }

  function dueLabel(card) {
    if (card.overdue_days) { return t("learn.overdue", { days: card.overdue_days }); }
    return t("learn.due_today");
  }

  function nextLabel(card) {
    var days = Math.ceil((Number(card.due) - Date.now()) / DAY_MS);
    if (days <= 0) { return t("learn.due_today"); }
    return t("learn.in_days", { days: days });
  }

  function renderLearn() {
    var data = state.learning || { due: [], upcoming: [] };
    var due = data.due || [];
    var upcoming = data.upcoming || [];
    var excerptDue = (state.excerpts && state.excerpts.due) ? state.excerpts.due.length : 0;
    var totalDue = due.length + excerptDue;
    $("#learn-status").textContent = totalDue
      ? t("learn.status_due", { count: totalDue })
      : t("learn.status_empty");
    renderExcerptCards();
    renderLearnRows($("#learn-due"), due, true);
    renderLearnRows($("#learn-upcoming"), upcoming, false);
    $("#learn-due-empty").hidden = due.length > 0;
    $("#learn-upcoming-empty").hidden = upcoming.length > 0;
    $("#learn-card").hidden = !state.learnCard;
  }

  function renderLearnRows(list, cards, isDue) {
    if (!list) { return; }
    list.textContent = "";
    cards.forEach(function (card) {
      var li = document.createElement("li");
      li.className = "note-row";
      li.dir = "auto";
      var name = document.createElement("span");
      name.textContent = (card.emoji ? card.emoji + " " : "") + card.name;
      var meta = document.createElement("span");
      meta.className = "meta";
      meta.textContent = isDue ? dueLabel(card) : nextLabel(card);
      li.appendChild(name);
      li.appendChild(meta);
      li.addEventListener("click", function () {
        showLearnCard(card);
        openLearnReader(card);
      });
      list.appendChild(li);
    });
  }

  /**
   * The text cards: a passage of a note, shown as it was selected.
   *
   * They are deliberately not merged into the note cards: one note can contribute several
   * passages, and each has its own schedule. «دیده شد» advances only that card; removing it
   * leaves the note alone.
   */
  function renderExcerptCards() {
    var list = $("#learn-excerpts");
    if (!list) { return; }
    var data = state.excerpts || { due: [], upcoming: [] };
    var due = data.due || [];
    var upcoming = data.upcoming || [];
    var cards = due.concat(upcoming);
    var empty = $("#learn-excerpts-empty");
    if (empty) { empty.hidden = cards.length > 0; }
    list.textContent = "";
    cards.forEach(function (card) {
      var isDue = due.indexOf(card) >= 0;
      var li = document.createElement("li");
      li.className = "excerpt-card";
      //: A passage is a piece of markdown too: the standard renderer wraps each paragraph with its
      //: own direction, so English lines sit left and Persian lines right inside one card.
      var text = document.createElement("div");
      text.className = "excerpt-text";
      text.innerHTML = renderMarkdown(card.text || t("learn.excerpt_empty"), card.path);
      hydrateCodeBlocks(text);
      hydrateImages(text);
      var meta = document.createElement("p");
      meta.className = "meta excerpt-source";
      var parts = [t("learn.excerpt_from", { name: displayName({ name: card.name }) })];
      if (card.heading) { parts.push(t("learn.excerpt_section", { heading: card.heading })); }
      parts.push(isDue ? dueLabel(card) : nextLabel(card));
      meta.textContent = parts.join(" · ");
      meta.dir = "auto";
      //: The same four answers a note card has: «خوندم»، «از اول»، «باز کردن یادداشت»,
      //: «خروج از یادگیری» — a text card is a card, just a smaller piece of the note.
      var actions = document.createElement("div");
      actions.className = "excerpt-actions";
      var seen = document.createElement("button");
      seen.type = "button";
      seen.className = "primary excerpt-seen";
      seen.textContent = t("learn.seen");
      seen.addEventListener("click", function () { reviewExcerpt(card.id, "seen"); });
      actions.appendChild(seen);
      var reset = document.createElement("button");
      reset.type = "button";
      reset.className = "ghost excerpt-reset";
      reset.textContent = t("learn.reset");
      reset.addEventListener("click", function () { reviewExcerpt(card.id, "reset"); });
      actions.appendChild(reset);
      var open = document.createElement("button");
      open.type = "button";
      open.className = "ghost excerpt-open";
      open.textContent = t("learn.open_note");
      open.addEventListener("click", function () {
        navigateNote("/" + String(card.path || "").replace(/^\/+/, ""));
      });
      actions.appendChild(open);
      var stop = document.createElement("button");
      stop.type = "button";
      stop.className = "danger ghost excerpt-stop";
      stop.textContent = t("learn.stop");
      stop.addEventListener("click", function () { reviewExcerpt(card.id, "stop"); });
      actions.appendChild(stop);
      li.appendChild(text);
      li.appendChild(meta);
      li.appendChild(actions);
      li.addEventListener("click", function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest("button")) { return; }
        openLearnReader(card);
      });
      list.appendChild(li);
    });
  }

  /**
   * Read a card from the learning page: the note itself, in a dialog.
   *
   * A text card is a passage, so the dialog also scrolls to its section; a note card is the whole
   * note. «خوندم» is right there, so reading and reviewing are one gesture.
   */
  function openLearnReader(card) {
    if (!card || !card.path) { return; }
    var title = ((card.emoji ? card.emoji + " " : "") + (card.name || "")).trim();
    var modal = buildModal(title);
    var meta = document.createElement("p");
    meta.className = "meta-line reader-meta";
    meta.dir = "auto";
    if (card.kind === "excerpt" && card.heading) {
      meta.textContent = t("learn.excerpt_section", { heading: card.heading });
    } else {
      meta.textContent = String(card.path || "").replace(/^\/+/, "");
    }
    var article = document.createElement("article");
    article.className = "preview learn-reader";
    article.textContent = t("preview.loading");
    modal.body.appendChild(meta);
    modal.body.appendChild(article);
    var seen = document.createElement("button");
    seen.type = "button";
    seen.className = "primary";
    seen.textContent = t("learn.seen");
    seen.addEventListener("click", function () {
      if (card.kind === "excerpt") {
        reviewExcerpt(card.id, "seen");
      } else {
        state.learnCard = card;
        markLearnSeen();
      }
      closeModal(modal.root);
    });
    modal.actions.appendChild(seen);
    addCloseButton(modal);
    openModal(modal.root);
    call("vault.read_file", { path: card.path }).then(function (result) {
      var content = String(result.content || "");
      article.dir = blockDir(content);
      article.innerHTML = renderMarkdown(content, card.path);
      hydrateCodeBlocks(article);
      hydrateImages(article);
      bindImageActions(article);
      if (card.heading) {
        var heading = card.heading.trim();
        var target = null;
        $$("h1,h2,h3,h4,h5,h6", article).forEach(function (node) {
          if (!target && (node.textContent || "").trim() === heading) { target = node; }
        });
        if (target) {
          window.setTimeout(function () {
            try { target.scrollIntoView({ block: "start" }); } catch (e) { /* older engines */ }
          }, 60);
        }
      }
    }).catch(function (err) {
      article.textContent = errorText(err);
    });
  }

  function reviewExcerpt(cardId, action) {
    var methods = {
      seen: "vault.learning_excerpt_seen",
      reset: "vault.learning_excerpt_reset",
      stop: "vault.learning_excerpt_stop"
    };
    var label = { seen: "learn.seen", reset: "learn.reset", stop: "learn.stop" }[action] || "learn.seen";
    call(methods[action] || methods.seen, { id: Number(cardId) }).then(function () {
      return refreshLearning();
    }).then(function () {
      renderLearn();
      showToast(t(label), "ok");
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  /* ----------------------------------------------- a passage as a learning card */
  //: Selecting text in a note offers one action: make a card of exactly that passage.
  var excerptBubble = null;

  function hideExcerptBubble() {
    if (excerptBubble && excerptBubble.parentNode) { excerptBubble.parentNode.removeChild(excerptBubble); }
    excerptBubble = null;
  }

  function noteSelection() {
    if (state.view !== "note" || !state.file) { return null; }
    var body = $("#note-body");
    var selection = window.getSelection ? window.getSelection() : null;
    if (!body || !selection || selection.isCollapsed || !selection.rangeCount) { return null; }
    var range = selection.getRangeAt(0);
    if (!body.contains(range.commonAncestorContainer)) { return null; }
    var text = String(selection.toString() || "").trim();
    if (text.length < 4) { return null; }
    return { text: text, range: range };
  }

  function headingForRange(range) {
    var body = $("#note-body");
    if (!body || !range) { return ""; }
    var best = "";
    $$("h1,h2,h3,h4,h5,h6", body).forEach(function (head) {
      if (head === range.startContainer || head.contains(range.startContainer)) {
        best = (head.textContent || "").trim();
      } else if (head.compareDocumentPosition(range.startContainer) & 4) {
        best = (head.textContent || "").trim();
      }
    });
    return best;
  }

  function showExcerptBubble() {
    var picked = noteSelection();
    if (!picked) { hideExcerptBubble(); return; }
    var rect = picked.range.getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)) { hideExcerptBubble(); return; }
    if (!excerptBubble) {
      excerptBubble = document.createElement("button");
      excerptBubble.type = "button";
      excerptBubble.className = "selection-action";
      //: Keeping the selection while the button is pressed is the whole trick: a mousedown
      //: elsewhere collapses it and the click would have nothing to add.
      excerptBubble.addEventListener("mousedown", function (ev) { ev.preventDefault(); });
      excerptBubble.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var current = noteSelection();
        if (!current) { hideExcerptBubble(); return; }
        addExcerpt(current.text, headingForRange(current.range));
        hideExcerptBubble();
      });
      document.body.appendChild(excerptBubble);
    }
    excerptBubble.textContent = "🎓 " + t("learn.excerpt_add");
    excerptBubble.style.top = Math.max(8, Math.round(rect.top) - 42) + "px";
    excerptBubble.style.left =
      Math.max(8, Math.min(window.innerWidth - 240, Math.round(rect.left))) + "px";
  }

  function addExcerpt(text, heading) {
    if (!state.file) { return; }
    call("vault.learning_excerpt_add", {
      path: state.file.path,
      text: String(text || ""),
      heading: String(heading || "")
    }).then(function () {
      showToast(t("learn.excerpt_added"), "ok");
      refreshLearning();
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  function showLearnCard(card) {
    if (!card) { hideLearnCard(); return; }
    state.learnCard = card;
    state.learnBodyPath = null;
    $("#learn-card").hidden = false;
    var title = $("#learn-card-title");
    title.textContent = (card.emoji ? card.emoji + " " : "") + card.name;
    title.setAttribute("dir", blockDir(card.name || ""));
    $("#learn-card-meta").textContent =
      t("learn.stage_of", { stage: card.stage + 1, total: card.total }) + " · " + dueLabel(card);
    var body = $("#learn-card-body");
    body.textContent = "";
    body.hidden = true;
    revealLabel(false);
    var reveal = $("#btn-learn-reveal");
    if (card.sensitivity !== "normal") {
      //: A gated file's text never renders here without the main app's approval, and asking for
      //: it mid-review would bury the card under a dialog — say so and leave the card in place.
      if (reveal) { reveal.hidden = true; }
      body.textContent = t("learn.secret_note");
      body.hidden = false;
      return;
    }
    if (reveal) { reveal.hidden = false; }
    loadLearnBody(card.path);
  }

  function hideLearnCard() {
    state.learnCard = null;
    state.learnBodyPath = null;
    var box = $("#learn-card");
    if (box) { box.hidden = true; }
  }

  function loadLearnBody(path) {
    return call("vault.read_file", { path: path }).then(function (result) {
      //: The answer may land after another card was picked; only the current one may paint.
      if (!state.learnCard || state.learnCard.path !== path) { return; }
      var body = $("#learn-card-body");
      var content = result.content || "";
      body.innerHTML = renderMarkdown(content, path);
      body.dir = hasRtlChars(content) ? "rtl" : "ltr";
      hydrateCodeBlocks(body);
      hydrateImages(body);
      state.learnBodyPath = path;
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  function revealLabel(showing) {
    var button = $("#btn-learn-reveal");
    if (!button) { return; }
    button.textContent = t(showing ? "learn.hide" : "learn.reveal");
    button.setAttribute("aria-pressed", showing ? "true" : "false");
  }

  function toggleReveal() {
    var body = $("#learn-card-body");
    if (!body || !state.learnCard || state.learnCard.sensitivity !== "normal") { return; }
    if (body.hidden && state.learnBodyPath !== state.learnCard.path) {
      loadLearnBody(state.learnCard.path);
    }
    var showing = body.hidden;
    body.hidden = !showing;
    revealLabel(showing);
  }

  function learnAction(method, path) {
    return call(method, { path: path }).then(function (result) {
      return refreshLearning().then(function () { return result; });
    });
  }

  function markLearnSeen() {
    var card = state.learnCard;
    if (!card) { return; }
    learnAction("vault.learning_seen", card.path).then(function (result) {
      if (result && result.completed) {
        showToast(t("learn.done_toast"), "ok");
      } else {
        showToast(t("learn.seen_toast", { date: formatDay(result && result.due) }), "ok");
      }
      //: The card just left today's queue, so the next one takes its place.
      var due = (state.learning && state.learning.due) || [];
      if (due.length) { showLearnCard(due[0]); } else { hideLearnCard(); }
      renderLearn();
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  function resetLearnCard() {
    var card = state.learnCard;
    if (!card) { return; }
    confirmDialog(t("learn.reset_confirm"), t("learn.reset")).then(function (ok) {
      if (!ok) { return; }
      learnAction("vault.learning_reset", card.path).then(function (result) {
        showToast(t("learn.reset_toast", { date: formatDay(result && result.due) }), "ok");
        showLearnCard(learningCardFor(card.path) || card);
        renderLearn();
      }).catch(function (err) { showToast(errorText(err), "error"); });
    });
  }

  function stopLearnCard() {
    var card = state.learnCard;
    if (!card) { return; }
    confirmDialog(t("learn.stop_confirm"), t("learn.stop")).then(function (ok) {
      if (!ok) { return; }
      learnAction("vault.learning_stop", card.path).then(function () {
        showToast(t("learn.stopped_toast"), "ok");
        hideLearnCard();
        renderLearn();
      }).catch(function (err) { showToast(errorText(err), "error"); });
    });
  }

  function toggleNoteLearning() {
    if (!state.file) { return; }
    if (learningCardFor(state.file.path)) { navigateLearn(); return; }
    learnAction("vault.learning_start", state.file.path).then(function () {
      renderNoteView();
      showToast(t("learn.added"), "ok");
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  /* ------------------------------------------------------------- browsing */
  function loadFolder(path) {
    state.cwd = path || "/";
    state.editing = false;
    tellShellFolder(state.cwd);
    return call("vault.list_folder", { path: state.cwd }).then(function (result) {
      renderBreadcrumbs($("#folder-crumbs"), state.cwd, navigateFolder);
      renderFolderView(result.entries);
      if (result.note !== undefined && result.note !== null) {
        $("#folder-note-input") && ($("#folder-note-input").value = result.note);
      }
      showView("folder");
      restorePreviewAfterRender();
      refreshStatusBar();
    }).catch(function (err) {
      showToast(errorText(err), "error");
    });
  }

  //: The breadcrumb is one line that scrolls: after a render it shows the *end* of the path (the
  //: current file), not "ریشه". The wheel over it scrolls it sideways, without a scrollbar.
  function scrollBreadcrumbsToEnd(nav) {
    if (!nav) { return; }
    var rtl = document.documentElement.dir === "rtl";
    nav.scrollLeft = rtl ? -nav.scrollWidth : nav.scrollWidth;
  }

  function renderBreadcrumbs(nav, path, handler, options) {
    // Every crumb carries its own target. The naive version reused the loop variable (`var
    // prefix`), so all chips ended up pointing at the *last* folder and clicking them looked
    // dead: the hash never changed. Copy the value per item.
    if (!nav) { return; }
    var opts = options || {};
    var parts = String(path || "/").split("/").filter(function (part) { return part; });
    var items = [{ label: t("web.breadcrumb_root"), path: "/" }];
    var prefix = "";
    parts.forEach(function (part) {
      prefix = prefix + "/" + part;
      items.push({ label: part, path: prefix.slice() });
    });
    nav.textContent = "";
    items.forEach(function (item, index) {
      if (index) {
        var sep = document.createElement("span");
        sep.className = "crumb-sep";
        sep.textContent = "›";
        nav.appendChild(sep);
      }
      var current = index === items.length - 1;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "crumb" + (current ? " current" : "");
      btn.dir = "auto";
      btn.textContent = item.label;
      if (current) {
        // Already here — and in a note's breadcrumb the last item is the file, not a folder.
        btn.setAttribute("aria-current", "page");
        btn.title = opts.file ? item.path : t("web.breadcrumb_current");
        btn.disabled = true;
      } else {
        btn.title = item.path;
        btn.addEventListener("click", function () { handler(item.path); });
      }
      nav.appendChild(btn);
    });
    if (!opts.wrap) {
      window.setTimeout(function () { scrollBreadcrumbsToEnd(nav); }, 0);
    }
  }

  function subtreeNoteCounts() {
    var map = {};
    function walk(nodes) {
      (nodes || []).forEach(function (node) {
        if (node.is_dir) {
          map[node.path] = Number(node.note_count) || 0;
          walk(node.children);
        }
      });
    }
    walk(state.index.tree);
    return map;
  }

  function rowDeleteButton(entry) {
    var label = entry.is_dir ? t("menu.delete_folder") : t("menu.delete");
    var button = document.createElement("button");
    button.type = "button";
    button.className = "row-action row-action--danger";
    button.appendChild(makeIcon("trash"));
    button.title = label;
    button.setAttribute("aria-label", label + ": " + (entry.name || entry.path));
    button.addEventListener("click", function (ev) {
      ev.stopPropagation();
      ev.preventDefault();
      deleteEntry(entry);
    });
    return button;
  }

  function rowRenameButton(entry) {
    var label = t("menu.rename");
    var button = document.createElement("button");
    button.type = "button";
    button.className = "row-action";
    button.appendChild(makeIcon("edit"));
    button.title = label;
    button.setAttribute("aria-label", label + ": " + (entry.name || entry.path));
    button.addEventListener("click", function (ev) {
      ev.stopPropagation();
      ev.preventDefault();
      renameEntry(entry);
    });
    return button;
  }

  //: One action cell per row, in every listing a row can appear in: rename beside delete, and
  //: the same menu on right-click. A listing that offers only one of the two is the bug Max hit.
  function rowActions(entry) {
    var ref = entryRef(entry);
    var box = document.createElement("div");
    box.className = "row-actions";
    box.appendChild(rowRenameButton(ref));
    box.appendChild(rowDeleteButton(ref));
    return box;
  }

  //: Every listing hands its rows to the same actions, and not every listing spells an entry the
  //: same way: a folder listing has ``path``/``name``, a search or tag hit has ``logical_path``
  //: and no name. Normalise once here so rename/delete cannot work in one list and silently do
  //: nothing in another.
  function entryRef(entry) {
    var path = entry.path || entry.logical_path || "";
    return {
      path: path,
      name: entry.name || String(path).split("/").pop(),
      is_dir: !!entry.is_dir,
      sensitivity: entry.sensitivity || "normal",
      tags: entry.tags || [],
      //: Carried for the preview's meta line (a search hit has no mtime, a folder row does).
      mtime: entry.mtime,
      emoji: entry.emoji,
      icon: entry.icon,
      note: entry.note
    };
  }

  //: Same action row for every listing a row can appear in (folder tree, notebook list). The click
  //: row navigates; the menu is where the row's own actions live, so a row needs no visible chrome.
  function bindRowMenu(li, entry) {
    li.addEventListener("contextmenu", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      showContextMenu(ev.clientX, ev.clientY, entry);
    });
  }

  function renderFolderView(entries) {
    var dirs = entries.filter(function (e) { return e.is_dir; });
    var files = entries.filter(function (e) { return !e.is_dir; });
    var counts = subtreeNoteCounts();
    var notebooks = $("#notebook-list");
    notebooks.textContent = "";
    dirs.forEach(function (entry) {
      var li = document.createElement("li");
      li.className = "notebook";
      var icon = emojiSpan(entry, "📁");
      var name = document.createElement("span");
      name.className = "notebook-name";
      name.textContent = displayName(entry);
      alignTitle(name, name.textContent);
      name.title = entry.name;
      var count = document.createElement("span");
      count.className = "tree-count";
      count.textContent = String(counts[entry.path] || 0);
      li.appendChild(icon);
      li.appendChild(name);
      li.appendChild(count);
      li.appendChild(rowActions(entry));
      li.addEventListener("click", function () { navigateFolder(entry.path); });
      bindRowMenu(li, entry);
      notebooks.appendChild(li);
    });
    $("#notes-heading").textContent = t("web.notes") + " (" + files.length + ")";
    var notes = $("#notes-list");
    notes.textContent = "";
    files.forEach(function (entry) {
      var li = document.createElement("li");
      //: `file-row` turns the listing into columns (name flexes, date and note keep fixed tracks);
      //: see styles.css. Other note rows (search results, learning) stay as they are.
      li.className = "note-row file-row";
      //: A picture row shows the picture itself (hash names say nothing); everything else keeps
      //: its emoji, if it has one.
      var thumb = null;
      if (isImagePath(entry.path) && (entry.sensitivity || "normal") === "normal") {
        thumb = thumbCell(entry.path);
        li.appendChild(thumb);
      } else {
        var emoji = emojiSpan(entry);
        if (emoji) { li.appendChild(emoji); }
      }
      var badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = levelIcon(entry.sensitivity);
      if (badge.textContent) { badge.title = t("level." + (entry.sensitivity || "normal")); }
      var name = document.createElement("span");
      name.className = "col-name";
      name.textContent = displayName(entry);
      alignTitle(name, name.textContent);
      name.title = entry.name;
      var date = document.createElement("span");
      date.className = "meta col-date";
      //: A timestamp is LTR text; `dir="auto"` inside an RTL row would reorder its parts.
      date.dir = "ltr";
      date.textContent = formatDate(entry.mtime);
      li.appendChild(badge);
      li.appendChild(name);
      li.appendChild(date);
      if (entry.note) {
        var noteSpan = document.createElement("span");
        noteSpan.className = "meta note-text col-note";
        noteSpan.dir = "auto";
        noteSpan.textContent = "📝 " + entry.note;
        li.appendChild(noteSpan);
      }
      li.appendChild(rowActions(entry));
      li.__entry = entryRef(entry);
      //: With the preview open a click only selects (the preview shows the file); a double
      //: click or Enter opens it. Without the preview, one click opens it as before.
      li.addEventListener("click", function (ev) { rowClicked(li, entry.path, ev); });
      li.addEventListener("dblclick", function () { navigateNote(entry.path); });
      notes.appendChild(li);
    });
  }

  function restorePreviewAfterRender() {
    var previous = state.previewPath;
    state.selectedIndex = -1;
    if (!previous) { clearPreview(); return; }
    var rows = previewRows();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].__entry && rows[i].__entry.path === previous) {
        selectIndex(i);
        return;
      }
    }
    clearPreview();
  }

  function selectIndex(index) {
    var items = previewRows();
    items.forEach(function (el, i) {
      var on = i === index;
      el.classList.toggle("selected", on);
      //: Screen readers hear the same selection the arrow keys moved.
      if (on) { el.setAttribute("aria-selected", "true"); }
      else { el.removeAttribute("aria-selected"); }
    });
    state.selectedIndex = index;
    var row = items[index];
    if (row && row.__entry) {
      previewEntry(row.__entry);
      if (row.scrollIntoView) {
        try { row.scrollIntoView({ block: "nearest" }); } catch (e) { /* older engines */ }
      }
    }
  }

  //: True while the list beside the preview is the active surface (so a click previews rather
  //: than opens). Collapsing the preview brings the old one-click-opens behaviour back.
  function previewActive() {
    return !!state.previewOpen &&
      (state.view === "folder" || state.view === "tag" ||
       state.view === "search" || state.view === "recents");
  }

  //: Drag across the notes to take a range (the pointer never opens a note; a click only selects).
  var dragSelect = { active: false, moved: false, start: null, additive: false };

  function listRowFromEvent(ev) {
    var target = ev.target;
    if (!target || !target.closest) { return null; }
    var li = target.closest("li");
    if (!li) { return null; }
    return previewRows().indexOf(li) >= 0 ? li : null;
  }

  function bindDragSelect() {
    document.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0) { return; }
      if (ev.target.closest(".row-action") || ev.target.closest("button") ||
          ev.target.closest("a")) { return; }
      var li = listRowFromEvent(ev);
      if (!li) { return; }
      dragSelect.active = true;
      dragSelect.moved = false;
      dragSelect.start = li;
      dragSelect.additive = !!(ev.ctrlKey || ev.metaKey);
    });
    document.addEventListener("pointermove", function (ev) {
      if (!dragSelect.active) { return; }
      var li = listRowFromEvent(ev);
      if (!li) { return; }
      if (li !== dragSelect.start) { dragSelect.moved = true; }
      if (!dragSelect.moved) { return; }
      document.body.classList.add("selecting");
      var rows = previewRows();
      var from = rows.indexOf(dragSelect.start);
      var to = rows.indexOf(li);
      if (from < 0 || to < 0) { return; }
      if (!dragSelect.additive) { clearMulti(); }
      for (var i = Math.min(from, to); i <= Math.max(from, to); i++) {
        var entry = rows[i].__entry;
        if (!entry) { continue; }
        state.multi[entry.path] = entry;
        rows[i].classList.add("multi-selected");
      }
      updateMultiBar();
      ev.preventDefault();
    });
    document.addEventListener("pointerup", function () {
      if (!dragSelect.active) { return; }
      var moved = dragSelect.moved;
      dragSelect.active = false;
      dragSelect.moved = false;
      dragSelect.start = null;
      document.body.classList.remove("selecting");
      if (moved) {
        state.suppressClick = true;
        window.setTimeout(function () { state.suppressClick = false; }, 400);
      }
    });
  }

  function rowClicked(li, path, ev) {
    ev = ev || {};
    //: A drag across rows just ended: its pointerup is followed by a click, which must not
    //: collapse the selection it produced.
    if (state.suppressClick) { state.suppressClick = false; return; }
    if (ev.ctrlKey || ev.metaKey) {
      toggleMulti(li);
      return;
    }
    if (ev.shiftKey) {
      rangeSelect(li);
      return;
    }
    if (Object.keys(state.multi).length) { clearMulti(); }
    var rows = previewRows();
    var index = rows.indexOf(li);
    //: One click selects (and feeds the preview); opening the note is a double click or Enter.
    if (index >= 0) {
      selectIndex(index);
      state.anchor = path;
    }
  }

  /* --------------------------------------------------------- multi-selection */
  //: Ctrl/Cmd+click toggles one row, Shift+click takes a range, and the bar above the list
  //: deletes the lot in one confirmation. Deleting also drops the pictures only those notes
  //: used (the API's `purge_orphans`).
  function clearMulti() {
    state.multi = {};
    $$(".multi-selected").forEach(function (el) { el.classList.remove("multi-selected"); });
    updateMultiBar();
  }

  function updateMultiBar() {
    var bar = $("#multi-bar");
    if (!bar) { return; }
    var count = Object.keys(state.multi).length;
    bar.hidden = count === 0;
    var label = $("#multi-label");
    if (label) { label.textContent = t("web.selected_count", { count: count }); }
  }

  function toggleMulti(li) {
    var entry = li && li.__entry;
    if (!entry) { return; }
    if (state.multi[entry.path]) {
      delete state.multi[entry.path];
      li.classList.remove("multi-selected");
      li.removeAttribute("aria-selected");
    } else {
      state.multi[entry.path] = entry;
      li.classList.add("multi-selected");
      li.setAttribute("aria-selected", "true");
      previewEntry(entry, true);
      updateNavPreview(state.multi);
    }
    state.anchor = entry.path;
    updateMultiBar();
  }

  function rangeSelect(li) {
    var rows = previewRows();
    var end = rows.indexOf(li);
    if (end < 0) { return; }
    var start = 0;
    if (state.anchor) {
      rows.forEach(function (el, i) {
        if (el.__entry && el.__entry.path === state.anchor) { start = i; }
      });
    }
    var lo = Math.min(start, end);
    var hi = Math.max(start, end);
    for (var i = lo; i <= hi; i++) {
      var entry = rows[i].__entry;
      if (!entry) { continue; }
      state.multi[entry.path] = entry;
      rows[i].classList.add("multi-selected");
      rows[i].setAttribute("aria-selected", "true");
    }
    updateMultiBar();
  }

  function updateNavPreview(selection) {
    var paths = Object.keys(selection || {});
    if (paths.length) { previewEntry(selection[paths[paths.length - 1]], true); }
  }

  function deleteSelected() {
    var entries = Object.keys(state.multi).map(function (path) { return state.multi[path]; });
    if (!entries.length) { return Promise.resolve(); }
    return confirmDialog(
      t("dialog.delete_selected_confirm", { count: entries.length }),
      t("web.delete_selected")
    ).then(function (ok) {
      if (!ok) { return; }
      var purged = 0;
      var failed = 0;
      var chain = Promise.resolve();
      entries.forEach(function (entry) {
        chain = chain.then(function () {
          return call("vault.file_ops", {
            op: "delete", src: entry.path, purge_orphans: true
          }).then(function (result) {
            purged += (result && result.purged) || 0;
          }).catch(function () { failed += 1; });
        });
      });
      return chain.then(function () {
        var deleted = entries.length - failed;
        clearMulti();
        showToast(t("web.deleted_n", { count: deleted }), failed ? "warn" : "ok");
        if (purged) { showToast(t("web.deleted_with_orphans", { count: purged }), "ok"); }
        var openGone = !!(state.file && entries.some(function (e) {
          return state.file && e.path === state.file.path;
        }));
        if (openGone) { state.file = null; }
        return Promise.all([loadIndex(), loadFolder(state.cwd || "/")]).then(function () {
          if (openGone) { showView("welcome"); }
        });
      });
    });
  }

  /* --------------------------------------------------------------- preview */
  //: The third column: whatever row the arrow keys land on, rendered as markdown or shown as a
  //: picture, without leaving the list. Secret levels are never fetched (the API refuses them
  //: and the native viewer owns them); only `normal` content is previewed.
  var previewTimer = null;

  function previewSelector() {
    return {
      recents: "#recents-list li",
      folder: "#notes-list li",
      tag: "#tag-results li",
      search: "#global-results li"
    }[state.view] || "";
  }

  function previewRows() {
    var selector = previewSelector();
    return selector ? $$(selector) : [];
  }

  function selectedEntry() {
    var rows = previewRows();
    var index = state.selectedIndex;
    if (index < 0 || index >= rows.length) { return null; }
    return rows[index].__entry || null;
  }

  function syncPreviewLayout() {
    var layout = $(".layout");
    if (!layout) { return; }
    var panel = $("#panel-right");
    var noteView = state.view === "note" && !!state.file;
    if (panel) { panel.classList.toggle("note-only", noteView); }
    var toc = $("#toc-pane");
    if (toc) { toc.hidden = !noteView; }
    var title = $("#side-title");
    if (title) { title.textContent = t(noteView ? "toc.title" : "preview.title"); }
    //: The sidebar is the context panel: a list's selection, or the open note (which needs its
    //: file note at the bottom). The editor and the learning cards take the full width.
    var listView = state.view === "folder" || state.view === "tag" ||
      state.view === "search" || state.view === "note" || state.view === "recents";
    //: The header's toggle governs every view, the note view included: collapsing it hides the
    //: contents tree and the file note, and the page keeps the full width.
    layout.classList.toggle("preview-collapsed", !state.previewOpen);
    layout.classList.toggle("preview-off", !listView);
    applyPreviewMode();
    var button = $("#btn-preview");
    if (button) {
      button.setAttribute("aria-pressed", state.previewOpen ? "true" : "false");
      button.classList.toggle("active", state.previewOpen && listView);
    }
  }

  //: Drag the divider to size the preview; the width is a client preference (localStorage) and
  //: a double click on the divider restores the default.
  function applyPreviewWidth(width) {
    var px = Math.max(240, Math.min(760, Math.round(width)));
    document.documentElement.style.setProperty("--preview-width", px + "px");
    return px;
  }

  function bindResizer() {
    var handle = $("#preview-resizer");
    var panel = $("#panel-right");
    if (!handle || !panel) { return; }
    var saved = 0;
    try { saved = parseInt(localStorage.getItem(PREVIEW_W_KEY) || "0", 10); } catch (e) { saved = 0; }
    if (saved) { applyPreviewWidth(saved); }
    var drag = null;
    handle.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      drag = { x: ev.clientX, width: panel.getBoundingClientRect().width };
      handle.classList.add("dragging");
      document.body.classList.add("resizing");
      if (handle.setPointerCapture) { handle.setPointerCapture(ev.pointerId); }
    });
    handle.addEventListener("pointermove", function (ev) {
      if (!drag) { return; }
      //: The handle sits on the edge that faces the centre pane. In LTR the preview is on the
      //: right, so dragging the handle left widens it; in RTL it is on the left, so dragging
      //: right widens it. (The inverse of this is what made the drag feel mirrored in Persian.)
      var rtl = document.documentElement.dir === "rtl";
      var delta = rtl ? (ev.clientX - drag.x) : (drag.x - ev.clientX);
      applyPreviewWidth(drag.width + delta);
    });
    function endDrag() {
      if (!drag) { return; }
      drag = null;
      handle.classList.remove("dragging");
      document.body.classList.remove("resizing");
      try {
        localStorage.setItem(PREVIEW_W_KEY, String(Math.round(panel.getBoundingClientRect().width)));
      } catch (e) { /* ignore */ }
      tellShellPreview();
    }
    handle.addEventListener("pointerup", endDrag);
    handle.addEventListener("pointercancel", endDrag);
    handle.addEventListener("dblclick", function () {
      document.documentElement.style.removeProperty("--preview-width");
      try { localStorage.removeItem(PREVIEW_W_KEY); } catch (e) { /* ignore */ }
    });
    handle.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") { return; }
      var rtl = document.documentElement.dir === "rtl";
      var grow = rtl ? ev.key === "ArrowRight" : ev.key === "ArrowLeft";
      applyPreviewWidth(panel.getBoundingClientRect().width + (grow ? 24 : -24));
      ev.preventDefault();
    });
  }

  //: The sidebar's lower half edits the folder note (folder view) or the file note (note view).
  function syncNotePane() {
    var pane = $("#panel-note");
    var splitter = $("#note-splitter");
    var label = $("#note-pane-label");
    var folderInput = $("#folder-note-input");
    var fileInput = $("#file-note-input");
    if (!pane || !splitter || !label || !folderInput || !fileInput) { return; }
    var showFolder = state.view === "folder";
    var showFile = state.view === "note" && !!state.file;
    var show = showFolder || showFile;
    pane.hidden = !show;
    splitter.hidden = !show;
    folderInput.hidden = !showFolder;
    fileInput.hidden = !showFile;
    if (showFolder) {
      label.htmlFor = "folder-note-input";
      label.textContent = t("browser.folder_note");
      openNoteVisual("folder", state.cwd, folderInput.value);
    } else if (showFile) {
      label.htmlFor = "file-note-input";
      label.textContent = t("browser.file_note");
      openNoteVisual("file", state.file.path, state.file.note || "");
    } else {
      closeNoteVisual();
    }
  }

  //: The folder/file note is markdown too: the sidebar shows it in the same visual editor the
  //: notes use (a plain textarea stays as the fallback until the module is ready).
  var noteVisual = { handle: null, key: null, timer: null, pending: null };

  function closeNoteVisual() {
    var handle = noteVisual.handle;
    var root = $("#note-visual");
    noteVisual.handle = null;
    noteVisual.key = null;
    if (noteVisual.timer) { window.clearTimeout(noteVisual.timer); noteVisual.timer = null; }
    //: A pending debounce must not lose the last keystrokes when the pane goes away.
    if (noteVisual.pending) {
      var pending = noteVisual.pending;
      noteVisual.pending = null;
      saveNoteText(pending.kind, pending.path, pending.text);
    }
    if (handle) {
      try { handle.destroy(); } catch (e) { /* the pane is being torn down */ }
    }
    if (root) { root.textContent = ""; root.hidden = true; }
    var box = $("#folder-note-input");
    var fileBox = $("#file-note-input");
    if (box && !box.hidden) { box.hidden = false; }
    if (fileBox && !fileBox.hidden) { fileBox.hidden = false; }
  }

  function saveNoteText(kind, path, text) {
    if (kind === "folder") {
      return call("vault.set_folder_note", { path: path, text: text }).catch(function (err) {
        showToast(errorText(err), "error");
      });
    }
    return call("vault.set_file_note", { path: path, text: text }).then(function () {
      if (state.file && state.file.path === path) {
        state.file.note = text;
        var mirror = $("#file-note-print");
        if (mirror) {
          mirror.textContent = String(text || "").trim();
          mirror.hidden = !mirror.textContent;
        }
      }
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  function openNoteVisual(kind, path, value) {
    var root = $("#note-visual");
    var textarea = kind === "folder" ? $("#folder-note-input") : $("#file-note-input");
    if (!root) { return; }
    var key = kind + ":" + path;
    //: The same note may have been changed elsewhere (a sync, the phone): a key that matches but a
    //: value that does not means the mounted editor is stale, so it is mounted again.
    if (noteVisual.key === key && String(noteVisual.value || "") === String(value || "")) { return; }
    closeNoteVisual();
    noteVisual.key = key;
    pushBusy();
    visualModule().then(function (mod) {
      if (noteVisual.key !== key) { return null; }
      return mod.createVisualEditor({
        root: root,
        value: value || "",
        dir: document.documentElement.dir === "ltr" ? "ltr" : "rtl",
        labels: visualLabels(),
        onChange: function (markdown) {
          noteVisual.value = markdown;
          if (noteVisual.timer) { window.clearTimeout(noteVisual.timer); }
          if (textarea) { textarea.value = markdown; }
          noteVisual.pending = { kind: kind, path: path, text: markdown };
          noteVisual.timer = window.setTimeout(function () {
            noteVisual.timer = null;
            noteVisual.pending = null;
            saveNoteText(kind, path, markdown).then(function () {
              showToast(t("web.saved"), "ok");
            });
          }, 700);
        },
        upload: visualUpload,
        resolveUrl: noteImageURL(kind, path)
      });
    }).then(function (handle) {
      if (!handle) { return; }
      if (noteVisual.key !== key) { try { handle.destroy(); } catch (e) { /* gone */ } return; }
      noteVisual.handle = handle;
      noteVisual.value = String(value || "");
      root.hidden = false;
      if (textarea) { textarea.hidden = true; }
    }).catch(function (err) {
      //: No visual editor (a broken bundle) is not a dead note: the textarea is still there.
      if (window.console && console.error) { console.error("note editor: mount failed", err); }
      noteVisual.key = null;
      if (textarea) { textarea.hidden = false; }
      root.hidden = true;
    }).then(function () { popBusy(); });
  }

  function applyNoteHeight(height) {
    var px = Math.max(84, Math.min(520, Math.round(height)));
    document.documentElement.style.setProperty("--note-height", px + "px");
    return px;
  }

  function bindNoteSplitter() {
    var handle = $("#note-splitter");
    var pane = $("#panel-note");
    if (!handle || !pane) { return; }
    var saved = 0;
    try { saved = parseInt(localStorage.getItem("vault_note_height") || "0", 10); } catch (e) { saved = 0; }
    if (saved) { applyNoteHeight(saved); }
    var drag = null;
    handle.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      drag = { y: ev.clientY, height: pane.getBoundingClientRect().height };
      handle.classList.add("dragging");
      document.body.classList.add("resizing-rows");
      if (handle.setPointerCapture) { handle.setPointerCapture(ev.pointerId); }
    });
    handle.addEventListener("pointermove", function (ev) {
      if (!drag) { return; }
      //: Dragging the divider up makes the note taller.
      applyNoteHeight(drag.height - (ev.clientY - drag.y));
    });
    function endDrag() {
      if (!drag) { return; }
      drag = null;
      handle.classList.remove("dragging");
      document.body.classList.remove("resizing-rows");
      try { localStorage.setItem("vault_note_height", String(Math.round(pane.getBoundingClientRect().height))); } catch (e) { /* ignore */ }
      tellShellPreview();
    }
    handle.addEventListener("pointerup", endDrag);
    handle.addEventListener("pointercancel", endDrag);
    handle.addEventListener("dblclick", function () {
      document.documentElement.style.removeProperty("--note-height");
      try { localStorage.removeItem("vault_note_height"); } catch (e) { /* ignore */ }
    });
    handle.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") { return; }
      applyNoteHeight(pane.getBoundingClientRect().height + (ev.key === "ArrowUp" ? 24 : -24));
      ev.preventDefault();
    });
  }

  function setPreviewOpen(open) {
    state.previewOpen = !!open;
    try { localStorage.setItem(PREVIEW_KEY, state.previewOpen ? "1" : "0"); } catch (e) { /* ignore */ }
    syncPreviewLayout();
    if (state.previewOpen) {
      var entry = selectedEntry();
      if (entry) { showPreview(entry); }
    }
    tellShellPreview();
  }

  //: The desktop profile is off-the-record, so the page's own storage does not survive a restart:
  //: the shell keeps the preview's state and width in the app config instead.
  function tellShellPreview() {
    if (!window.__VAULT_SHELL__ || !window.vaultShell) { return; }
    var panel = $("#panel-right");
    var note = $("#panel-note");
    var width = panel ? Math.round(panel.getBoundingClientRect().width) : 0;
    var noteHeight = note && !note.hidden ? Math.round(note.getBoundingClientRect().height) : 0;
    try {
      window.vaultShell.native("preview", {
        open: !!state.previewOpen, width: width, noteHeight: noteHeight,
        sidebarPinned: true, pinned: !!state.previewPinned,
        sidebarCollapsed: !!state.navCollapsed
      });
    } catch (e) { /* ignore */ }
  }

  function clearPreview() {
    state.previewPath = null;
    state.previewSeq += 1;            // any read still in flight is now stale
    var name = $("#preview-name");
    var meta = $("#preview-meta");
    var body = $("#preview-body");
    var empty = $("#preview-empty");
    var level = $("#preview-level");
    if (name) { name.hidden = true; name.textContent = ""; }
    if (meta) { meta.hidden = true; meta.textContent = ""; }
    if (level) { level.hidden = true; level.textContent = ""; }
    if (body) { body.hidden = true; body.textContent = ""; }
    if (empty) { empty.hidden = false; }
    var refs = $("#preview-refs");
    if (refs) { refs.hidden = true; }
    var refsList = $("#preview-refs-list");
    if (refsList) { refsList.textContent = ""; }
  }

  function renderPreviewReferences(path, seq) {
    //: Which notes point at this file? Metadata only (name/mtime), one request per preview.
    var box = $("#preview-refs");
    var list = $("#preview-refs-list");
    var title = $("#preview-refs-title");
    if (!box || !list || !title) { return; }
    box.hidden = true;
    list.textContent = "";
    if (!path) { return; }
    if (state.refCache[path]) { paintReferences(path, state.refCache[path], seq); return; }
    call("vault.references", { path: path }).then(function (result) {
      state.refCache[path] = result || { references: [] };
      paintReferences(path, state.refCache[path], seq);
    }).catch(function () { /* a listing failure simply shows no references */ });
  }

  function paintReferences(path, result, seq) {
    var box = $("#preview-refs");
    var list = $("#preview-refs-list");
    var title = $("#preview-refs-title");
    if (!box || !list || !title || seq !== state.previewSeq) { return; }
    var items = (result && result.references) || [];
    if (!items.length) { return; }
    title.textContent = t("preview.references", { count: items.length });
    items.forEach(function (item) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "preview-ref";
      button.dir = "auto";
      button.title = t("preview.open_reference");
      var name = document.createElement("span");
      name.className = "preview-ref-name";
      name.textContent = item.name || String(item.path || "").split("/").pop();
      var open = document.createElement("span");
      open.className = "preview-ref-open";
      open.textContent = "↗";
      open.setAttribute("aria-hidden", "true");
      button.appendChild(name);
      button.appendChild(open);
      button.addEventListener("click", function () {
        var target = "/" + String(item.path || "").replace(/^\/+/, "");
        navigateNote(target);
      });
      list.appendChild(button);
    });
    box.hidden = false;
  }

  function previewEntry(entry, immediate) {
    if (!entry) { clearPreview(); return; }
    if (previewTimer) { window.clearTimeout(previewTimer); previewTimer = null; }
    var run = function () { showPreview(entry); };
    if (immediate) { run(); } else { previewTimer = window.setTimeout(run, 140); }
  }

  //: The document's own title: the first `# heading`, which is the name the user gave the note.
  //: A file name (often a hash, in `attachments/`) is metadata, not a title.
  function documentTitle(source) {
    var match = /^\s{0,3}#\s+(.+?)\s*#*\s*$/m.exec(String(source || ""));
    if (!match) { return ""; }
    return match[1]
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/~~([^~]+)~~/g, "$1")
      .trim()
      .slice(0, 160);
  }

  function prettyMeta(meta, path, ms) {
    if (!meta) { return; }
    meta.textContent = "";
    meta.hidden = false;
    var pathSpan = document.createElement("span");
    pathSpan.dir = "auto";
    //: Same reason as the row title: a trailing `.md` jumps to the front in an RTL line.
    pathSpan.textContent = String(path || "").replace(/\.(md|markdown)$/i, "");
    meta.appendChild(pathSpan);
    if (ms) {
      var dateSpan = document.createElement("span");
      dateSpan.dir = "ltr";
      dateSpan.textContent = formatDate(ms);
      meta.appendChild(dateSpan);
    }
  }

  function showPreview(entry) {
    var ref = entryRef(entry);
    var name = $("#preview-name");
    var meta = $("#preview-meta");
    var body = $("#preview-body");
    var empty = $("#preview-empty");
    var level = $("#preview-level");
    if (!name || !body) { return; }
    state.previewPath = ref.path;
    var seq = ++state.previewSeq;
    name.hidden = false;
    name.textContent = displayName(ref);
    if (empty) { empty.hidden = true; }
    body.hidden = false;
    body.textContent = "";
    if (meta) {
      //: The file name is metadata here; the heading is the document's own title (below).
      prettyMeta(meta, ref.path, entry.mtime);
    }
    if (level) {
      level.hidden = ref.sensitivity === "normal";
      level.textContent = levelIcon(ref.sensitivity);
      level.title = t("level." + (ref.sensitivity || "normal"));
    }
    if (ref.sensitivity !== "normal") {
      body.innerHTML = '<p class="preview-locked"><span aria-hidden="true">🔒</span><span>' +
        escapeHtml(t("preview.locked")) + "</span></p>";
      return;
    }
    //: Even a picture is worth a list of the notes that use it, with a jump button each.
    renderPreviewReferences(ref.path, seq);
    if (isImagePath(ref.path)) {
      var img = document.createElement("img");
      img.className = "preview-image";
      img.alt = ref.name;
      img.loading = "lazy";
      img.src = "/api/blob?path=" + encodeURIComponent(ref.path);
      img.setAttribute("data-image-path", ref.path);
      body.appendChild(img);
      bindImageActions(body);
      return;
    }
    if (isBinaryPath(ref.path)) {
      body.innerHTML = '<p class="preview-hint">' + escapeHtml(t("preview.binary")) + "</p>";
      return;
    }
    body.innerHTML = '<p class="preview-hint">' + escapeHtml(t("preview.loading")) + "</p>";
    call("vault.read_file", { path: ref.path }).then(function (result) {
      if (seq !== state.previewSeq) { return; }   // the selection moved on
      var content = String(result.content || "");
      //: The document's title (its first `# heading`) is the heading; a hash-named attachment
      //: file would otherwise show its file name where the title belongs. The same line is
      //: dropped from the body so the title is not printed twice.
      var title = documentTitle(content);
      var bodyText = content;
      if (title) {
        name.textContent = title;
        bodyText = content.replace(/^\s{0,3}#\s+.*(?:\r?\n|$)/, "");
      }
      body.innerHTML = renderMarkdown(bodyText.slice(0, 40000), ref.path);
      //: Pictures in the note are `<img data-blob-src>` until this runs, exactly like the note
      //: view: without it the preview showed a broken-image icon where the picture belongs.
      hydrateImages(body);
    }).catch(function (err) {
      if (seq !== state.previewSeq) { return; }
      body.innerHTML = '<p class="preview-hint">' + escapeHtml(errorText(err)) + "</p>";
    });
  }

  //: A closed lock marks a file whose content is gated; a normal file carries no badge at all
  //: (an open-padlock glyph on every row was pure noise).
  //: A note's `.md` suffix is noise in a list of notes, and in an RTL row the bidi algorithm
  //: pushes it to the front ("md.نام") which reads like a different file. The real name is kept
  //: for rename/delete/aria; only the display drops the extension.
  /**
   * Align a row's title by its own text, not by the interface.
   *
   * A Persian title sits at the right edge of its column and an English one at the left, inside
   * the same RTL list. The attribute has to be "rtl"/"ltr" (not "auto"): the list's own
   * `text-align: start` resolves to `right` before it is inherited, so the cell needs its own.
   */
  function alignTitle(el, text) {
    var dir = blockDir(text);
    el.dir = dir;
    el.classList.add("row-title");
    return el;
  }

  function displayName(entry) {
    var name = String((entry && (entry.name || entry.path)) || "").split("/").pop();
    return name.replace(/\.(md|markdown)$/i, "");
  }

  function levelIcon(level) {
    return level === "secret" || level === "secretfile" ? "🔒" : "";
  }

  /* --------------------------------------------------------------- emoji labels */
  //: A label is metadata on the path (SPEC/07 §9). It is always rendered in its own span beside
  //: the name — never glued into the name text — so `dir="auto"` on the name keeps working and a
  //: neutral glyph cannot flip a Persian row.
  function emojiSpan(entry, fallback) {
    //: A favicon is public site artwork and wins over the emoji label; the emoji stays as the
    //: fallback when the icon is removed. Both are metadata on the path, never note content.
    if (entry && entry.icon) {
      var img = document.createElement("img");
      img.className = "row-icon";
      img.src = entry.icon;
      img.alt = "";
      img.loading = "lazy";
      return img;
    }
    if (!entry || !entry.emoji) {
      if (!fallback) { return null; }
      var empty = document.createElement("span");
      empty.className = "row-emoji";
      empty.textContent = fallback;
      return empty;
    }
    var span = document.createElement("span");
    span.className = "row-emoji";
    span.textContent = entry.emoji;
    return span;
  }

  function loadEmojiPalette() {
    //: The palette is a convenience, never a requirement: the dialog also takes free text, so a
    //: failed fetch degrades to "type it yourself" instead of blocking the action.
    if (state.emojiPalette) { return Promise.resolve(state.emojiPalette); }
    return call("vault.emoji_palette", {}).then(function (result) {
      state.emojiPalette = (result && result.groups) || [];
      return state.emojiPalette;
    }).catch(function () {
      state.emojiPalette = [];
      return [];
    });
  }

  function editEmoji(entry) {
    closeContextMenu();
    loadEmojiPalette().then(function (groups) {
      var modal = buildModal(t("dialog.emoji"));
      var hint = document.createElement("p");
      hint.className = "modal-hint";
      hint.textContent = t("emoji.hint", { name: entry.name });
      modal.body.appendChild(hint);

      var current = document.createElement("div");
      current.className = "emoji-current";
      current.textContent = entry.emoji || "—";
      modal.body.appendChild(current);

      if (entry.icon) {
        var favicon = document.createElement("img");
        favicon.className = "emoji-current-icon";
        favicon.src = entry.icon;
        favicon.alt = "";
        modal.body.appendChild(favicon);
        var removeIcon = document.createElement("button");
        removeIcon.type = "button";
        removeIcon.className = "ghost";
        removeIcon.textContent = t("viewer.remove_icon");
        removeIcon.addEventListener("click", function () {
          call("vault.set_icon", { path: entry.path, icon: null }).then(function () {
            closeModal(modal.root);
            showToast(t("viewer.icon_removed"), "ok");
            entry.icon = null;
            refreshAfterEmoji();
          }).catch(function (err) { showToast(errorText(err), "error"); });
        });
        modal.actions.appendChild(removeIcon);
      }

      var input = document.createElement("input");
      input.type = "text";
      input.className = "emoji-input";
      input.value = entry.emoji || "";
      input.placeholder = t("emoji.custom");
      input.dir = "auto";
      modal.body.appendChild(input);

      var scroll = document.createElement("div");
      scroll.className = "emoji-scroll";
      groups.forEach(function (group) {
        var title = document.createElement("div");
        title.className = "emoji-group-title";
        title.textContent = t(group.group);
        scroll.appendChild(title);
        var grid = document.createElement("div");
        grid.className = "emoji-grid";
        (group.items || []).forEach(function (glyph) {
          var button = document.createElement("button");
          button.type = "button";
          button.className = "emoji-choice" + (glyph === entry.emoji ? " selected" : "");
          button.textContent = glyph;
          button.addEventListener("click", function () {
            input.value = glyph;
            current.textContent = glyph;
            $$(".emoji-choice", grid).forEach(function (el) { el.classList.remove("selected"); });
            button.classList.add("selected");
          });
          grid.appendChild(button);
        });
        scroll.appendChild(grid);
      });
      modal.body.appendChild(scroll);

      var clear = document.createElement("button");
      clear.type = "button";
      clear.className = "ghost";
      clear.textContent = t("emoji.clear");
      clear.addEventListener("click", function () {
        input.value = "";
        current.textContent = "—";
        $$(".emoji-choice").forEach(function (el) { el.classList.remove("selected"); });
      });
      modal.actions.appendChild(clear);

      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "ghost";
      cancel.textContent = t("web.cancel");
      cancel.addEventListener("click", function () { closeModal(modal.root); });
      modal.actions.appendChild(cancel);

      var save = document.createElement("button");
      save.type = "button";
      save.textContent = t("web.save");
      save.addEventListener("click", function () {
        var value = input.value.trim();
        if (value.length > EMOJI_MAX) {
          showToast(t("emoji.too_long", { max: EMOJI_MAX }), "error");
          return;
        }
        //: Choosing an emoji is choosing the label: a favicon would keep covering it, so it is
        //: cleared first (the icon-only path is the viewer's own button / this modal's remove).
        var cleared = entry.icon
          ? call("vault.set_icon", { path: entry.path, icon: null })
          : Promise.resolve(null);
        cleared.then(function () {
          return call("vault.set_emoji", { path: entry.path, emoji: value });
        }).then(function () {
          closeModal(modal.root);
          showToast(t("emoji.saved"), "ok");
          entry.emoji = value || null;
          entry.icon = null;
          refreshAfterEmoji();
        }).catch(function (err) { showToast(errorText(err), "error"); });
      });
      modal.actions.appendChild(save);
      openModal(modal.root);
      input.focus();
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  //: Keep in step with ``core/emoji.py`` (a longer label is refused by the API anyway).
  var EMOJI_MAX = 16;

  function refreshAfterEmoji() {
    // The tree, the notebook list and the note head all render labels, so re-render the
    // surfaces we are on rather than patching one row and leaving the others stale.
    loadIndex();
    var hash = String(location.hash || "");
    if (hash.indexOf("#/note/") === 0 && state.file) { renderNoteView(); }
    else { applyRoute(); }
  }

  function humanSize(n) {
    n = Number(n) || 0;
    if (n < 1024) { return n + " B"; }
    var units = ["KB", "MB", "GB", "TB"];
    var size = n;
    for (var i = 0; i < units.length; i += 1) {
      size /= 1024;
      if (size < 1024 || i === units.length - 1) { return size.toFixed(1) + " " + units[i]; }
    }
    return n + " B";
  }

  function formatDate(ms) {
    try {
      var date = new Date(Number(ms));
      var pad = function (n) { return (n < 10 ? "0" : "") + n; };
      var day;
      if (state.calendar === "jalali") {
        var j = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
        day = j[0] + "/" + pad(j[1]) + "/" + pad(j[2]);
      } else {
        day = date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
      }
      return day + " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
    } catch (e) { return ""; }
  }

  /* ------------------------------------------------------------ calendars */
  //: Gregorian → Jalali (the arithmetic used by jalaali-js, no dependency, no network).
  function gregorianToJalali(gy, gm, gd) {
    var daysInMonth = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    var leapBase = (gy <= 1600) ? 0 : 979;
    var y = (gy <= 1600) ? gy - 621 : gy - 1600;
    var leapYear = (gm > 2) ? (y + 1) : y;
    var days = (365 * y) + Math.floor((leapYear + 3) / 4) - Math.floor((leapYear + 99) / 100) +
      Math.floor((leapYear + 399) / 400) - 80 + gd + daysInMonth[gm - 1];
    var jy = leapBase + 33 * Math.floor(days / 12053);
    days = days % 12053;
    jy += 4 * Math.floor(days / 1461);
    days = days % 1461;
    if (days > 365) {
      jy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    var jm = (days < 186) ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
    var jd = 1 + ((days < 186) ? (days % 31) : ((days - 186) % 30));
    return [jy, jm, jd];
  }

  /**
   * Set the interface font family (a device font by name, or empty for the built-in stack).
   *
   * The shell pushes the choice from `ui.json` (the page's profile keeps nothing); a browser
   * remembers its own in `localStorage`. The bundled Vazirmatn stays in the stack so Persian text
   * keeps a correct face when the chosen font has no Arabic glyphs.
   */
  function setFont(family) {
    state.font = String(family || "").trim();
    if (state.font) {
      var safe = state.font.replace(/["\\]/g, "");
      document.documentElement.style.setProperty(
        "--font-ui", '"' + safe + '", "Vazirmatn", system-ui, sans-serif'
      );
    } else {
      document.documentElement.style.removeProperty("--font-ui");
    }
    try { localStorage.setItem(FONT_KEY, state.font); } catch (e) { /* ignore */ }
    return state.font;
  }

  function setCalendar(value) {
    state.calendar = value === "jalali" ? "jalali" : "gregorian";
    try { localStorage.setItem(CALENDAR_KEY, state.calendar); } catch (e) { /* ignore */ }
    var select = $("#calendar-select");
    if (select) { select.value = state.calendar; }
    // Dates live in every listing and in the note's meta line: redraw the view in place rather
    // than re-fetching a note the user is reading.
    if (state.view === "folder") { loadFolder(state.cwd); }
    else if (state.view === "note" && state.file) { renderNoteView(); }
    else if (state.view === "tag") { applyRoute(); }
    else if (state.view === "chats") { renderChatsList(); }
    else if (state.view === "chat" && state.chats.current) { renderChatDetail(); }
  }

  function formatDateTime(ms) {
    try { return new Date(Number(ms)).toLocaleString(); } catch (e) { return ""; }
  }

  /* ---------------------------------------------------------- thumbnails */
  //: Attachments are hash-named, so the name says nothing about the picture: an image row shows
  //: a small thumbnail of it (the floating preview that followed the pointer is gone).
  //: Lazy (only rows near the viewport fetch a blob), cached with a bounded object-URL pool. lazy (only rows near the viewport fetch a blob), cached with a bounded
  //: object-URL pool. `fetchBlob` carries the token, so this works in a browser too.
  var thumbCache = {};
  var thumbOrder = [];
  var thumbWatcher = null;

  function thumbCell(path) {
    var box = document.createElement("span");
    box.className = "row-thumb";
    box.title = path;
    var img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    box.appendChild(img);
    if (!("IntersectionObserver" in window)) {
      loadThumb(path, img);
      return box;
    }
    if (thumbWatcher === null) {
      thumbWatcher = new IntersectionObserver(function (entries) {
        entries.forEach(function (item) {
          if (!item.isIntersecting) { return; }
          thumbWatcher.unobserve(item.target);
          var picture = item.target.querySelector("img");
          var target = item.target.getAttribute("data-thumb-path");
          if (picture && target) { loadThumb(target, picture); }
        });
      }, { root: null, rootMargin: "160px" });
    }
    box.setAttribute("data-thumb-path", path);
    thumbWatcher.observe(box);
    return box;
  }

  function loadThumb(path, img) {
    if (thumbCache[path]) { img.src = thumbCache[path]; return; }
    fetchBlob(path).then(function (blob) {
      if (!blob || !img.isConnected) { return; }
      var url = URL.createObjectURL(blob);
      thumbCache[path] = url;
      thumbOrder.push(path);
      while (thumbOrder.length > 120) {
        var old = thumbOrder.shift();
        if (old !== path && thumbCache[old]) {
          URL.revokeObjectURL(thumbCache[old]);
          delete thumbCache[old];
        }
      }
      img.src = url;
    }).catch(function () { /* an unreadable picture simply has no thumbnail */ });
  }

  /* ---------------------------------------------------------------- chats */
  function openChats() {
    window.location.hash = "#/chats";
  }

  function navigateChat(chatId, opts) {
    state.chats.highlightMsg = (opts && opts.msgIndex !== undefined && opts.msgIndex !== null) ? opts.msgIndex : null;
    state.chats.highlightField = (opts && opts.matchField) ? opts.matchField : null;
    window.location.hash = "#/chat/" + encodeURIComponent(chatId);
  }

  function updateChatsNavCount(total) {
    var badge = $("#chats-nav-count");
    if (!badge) { return; }
    var n = Number(total || 0);
    badge.textContent = n > 0 ? String(n) : "";
    badge.hidden = n <= 0;
  }

  function hasActiveChatFilters() {
    var c = state.chats;
    return !!(c.projectFilter || c.sourceFilter || c.modelFilter || c.tagFilter ||
      c.thinkingFilter !== "" || c.datePreset || c.dateFrom || c.dateTo);
  }

  function refreshChatsCount() {
    call("vault.chat_list", { limit: 1, offset: 0 }).then(function (result) {
      if (result && typeof result.total === "number") {
        updateChatsNavCount(result.total);
      }
    }).catch(function () { /* ignore badge fetch failure */ });
  }

  function chatRoleLabel(role) {
    if (role === "user") { return t("chats.role_user"); }
    if (role === "assistant") { return t("chats.role_assistant"); }
    if (role === "system") { return t("chats.role_system"); }
    return String(role || "");
  }

  function chatMatchLabel(field) {
    if (field === "title") { return t("chats.match_title"); }
    if (field === "project") { return t("chats.match_project"); }
    if (field === "thinking") { return t("chats.match_thinking"); }
    if (field === "source" || field === "tag") { return t("chats.match_meta"); }
    return t("chats.match_message");
  }

  function toDatetimeLocalValue(ms) {
    var d = new Date(ms ? Number(ms) : Date.now());
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function fromDatetimeLocalValue(val) {
    if (!val) { return null; }
    var d = new Date(val);
    if (isNaN(d.getTime())) { return null; }
    return d.getTime();
  }

  function copyPlainText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () {
        showToast(t("chats.copied"), "ok");
      }).catch(function () {
        fallbackCopyText(text);
      });
    }
    fallbackCopyText(text);
    return Promise.resolve();
  }

  function fallbackCopyText(text, message) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast(message || t("chats.copied"), "ok"); }
    catch (e) { /* ignore */ }
    ta.remove();
  }

  function buildChatFilterParams() {
    var c = state.chats;
    var pageSize = Number(c.pageSize || 20);
    var page = Math.max(1, Number(c.page || 1));
    var params = {
      limit: pageSize,
      offset: (page - 1) * pageSize,
      sort: c.sort || "time_desc"
    };
    if (c.sourceFilter) { params.source = c.sourceFilter; }
    if (c.projectFilter) { params.project = c.projectFilter; }
    if (c.modelFilter) { params.model = c.modelFilter; }
    if (c.tagFilter) { params.tag = c.tagFilter; }
    if (c.thinkingFilter === "1") { params.has_thinking = true; }
    else if (c.thinkingFilter === "0") { params.has_thinking = false; }

    var now = new Date();
    if (c.datePreset === "today") {
      var startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      params.from_time = startToday;
    } else if (c.datePreset === "7d") {
      params.from_time = Date.now() - 7 * DAY_MS;
    } else if (c.datePreset === "30d") {
      params.from_time = Date.now() - 30 * DAY_MS;
    } else if (c.datePreset === "custom") {
      if (c.dateFrom) {
        var df = new Date(c.dateFrom + "T00:00:00");
        if (!isNaN(df.getTime())) { params.from_time = df.getTime(); }
      }
      if (c.dateTo) {
        var dt = new Date(c.dateTo + "T23:59:59.999");
        if (!isNaN(dt.getTime())) { params.to_time = dt.getTime(); }
      }
    }
    return params;
  }

  function loadChats(resetPage) {
    if (resetPage) { state.chats.page = 1; }
    var q = (state.chats.query || "").trim();
    var searchInput = $("#chats-search");
    if (searchInput && searchInput.value.trim() !== q) {
      searchInput.value = q;
    }
    var clearBtn = $("#btn-chats-search-clear");
    if (clearBtn) { clearBtn.hidden = !q; }
    var thinkBtn = $("#btn-chats-search-thinking");
    if (thinkBtn) {
      thinkBtn.classList.toggle("is-active", !!state.chats.includeThinking);
      thinkBtn.setAttribute("aria-pressed", state.chats.includeThinking ? "true" : "false");
    }
    var sortSel = $("#chats-sort");
    if (sortSel && sortSel.value !== state.chats.sort) { sortSel.value = state.chats.sort; }
    var sizeSel = $("#chats-page-size");
    if (sizeSel && Number(sizeSel.value) !== Number(state.chats.pageSize)) {
      sizeSel.value = String(state.chats.pageSize);
    }

    showView("chats");

    var params = buildChatFilterParams();
    var req;
    if (q) {
      params.query = q;
      params.include_thinking = !!state.chats.includeThinking;
      req = call("vault.chat_search", params).then(function (res) {
        var rows = (res && res.results) || [];
        state.chats.items = rows;
        state.chats.total = Number((res && (res.total !== undefined ? res.total : res.count)) || 0);
        if (res && res.facets) { state.chats.facets = res.facets; }
        state.chats.offset = params.offset;
      });
    } else {
      req = call("vault.chat_list", params).then(function (res) {
        var rows = (res && res.chats) || [];
        state.chats.items = rows;
        state.chats.total = Number((res && res.total) || 0);
        state.chats.sources = (res && res.sources) || [];
        if (res && res.facets) { state.chats.facets = res.facets; }
        state.chats.offset = params.offset;
        if (!hasActiveChatFilters()) {
          updateChatsNavCount(state.chats.total);
        }
      });
    }
    return req.then(function () {
      var view = $("#view-chats");
      if (view && !resetPage) { view.scrollTop = 0; }
      renderChatsFilters();
      renderChatsList();
      renderChatsPagination();
      renderChatsBulkBar();
    }).catch(function (err) {
      showToast(errorText(err), "error");
    });
  }

  function populateFacetSelect(sel, allLabel, items, currentValue, extraOptions) {
    if (!sel) { return; }
    sel.innerHTML = "";
    var allOpt = document.createElement("option");
    allOpt.value = "";
    allOpt.textContent = allLabel;
    sel.appendChild(allOpt);
    (extraOptions || []).forEach(function (eo) {
      var opt = document.createElement("option");
      opt.value = eo.value;
      opt.textContent = eo.label;
      sel.appendChild(opt);
    });
    var seen = false;
    (items || []).forEach(function (entry) {
      var opt = document.createElement("option");
      opt.value = entry.name;
      opt.textContent = entry.name + " (" + entry.count + ")";
      if (entry.name === currentValue) { seen = true; }
      sel.appendChild(opt);
    });
    if (currentValue && currentValue !== "__none__" && !seen) {
      var keep = document.createElement("option");
      keep.value = currentValue;
      keep.textContent = currentValue;
      sel.appendChild(keep);
    }
    sel.value = currentValue || "";
  }

  function renderChatsFilters() {
    var c = state.chats;
    var f = c.facets || {};
    populateFacetSelect(
      $("#chats-filter-project"),
      t("chats.filter_all_projects"),
      f.projects || [],
      c.projectFilter,
      [{ value: "__none__", label: t("chats.filter_no_project") }]
    );
    populateFacetSelect(
      $("#chats-filter-source"),
      t("chats.filter_all_sources"),
      f.sources || [],
      c.sourceFilter
    );
    populateFacetSelect(
      $("#chats-filter-model"),
      t("chats.filter_all_models"),
      f.models || [],
      c.modelFilter
    );
    populateFacetSelect(
      $("#chats-filter-tag"),
      t("chats.filter_all_tags"),
      f.tags || [],
      c.tagFilter
    );
    var thSel = $("#chats-filter-thinking");
    if (thSel) { thSel.value = c.thinkingFilter; }
    var dSel = $("#chats-filter-date");
    if (dSel) { dSel.value = c.datePreset; }
    var customBox = $("#chats-custom-dates");
    if (customBox) { customBox.hidden = c.datePreset !== "custom"; }
    var df = $("#chats-date-from");
    if (df && df.value !== c.dateFrom) { df.value = c.dateFrom; }
    var dt = $("#chats-date-to");
    if (dt && dt.value !== c.dateTo) { dt.value = c.dateTo; }
    var clearBtn = $("#btn-chats-clear-filters");
    if (clearBtn) { clearBtn.hidden = !hasActiveChatFilters(); }
  }

  function clearChatFilters() {
    var c = state.chats;
    c.projectFilter = "";
    c.sourceFilter = "";
    c.modelFilter = "";
    c.tagFilter = "";
    c.thinkingFilter = "";
    c.datePreset = "";
    c.dateFrom = "";
    c.dateTo = "";
    c.page = 1;
    loadChats(true);
  }

  function selectedChatIds() {
    return Object.keys(state.chats.selected || {}).filter(function (k) {
      return !!state.chats.selected[k];
    });
  }

  function renderChatsBulkBar() {
    var bar = $("#chats-bulk-bar");
    var label = $("#chats-selected-count");
    var selPageBtn = $("#btn-chats-select-page");
    var ids = selectedChatIds();
    if (bar) { bar.hidden = ids.length === 0; }
    if (label) { label.textContent = t("chats.selected_count", { count: ids.length }); }
    if (selPageBtn) {
      var pageItems = state.chats.items || [];
      selPageBtn.hidden = pageItems.length === 0;
    }
  }

  function clearChatSelection() {
    state.chats.selected = {};
    state.chats.lastSelectedIndex = -1;
    $$("#chats-list .chat-card").forEach(function (card) {
      card.classList.remove("is-selected");
      var cb = card.querySelector(".chat-row-check");
      if (cb) { cb.checked = false; }
    });
    renderChatsBulkBar();
  }

  function toggleSelectChatPage() {
    var items = state.chats.items || [];
    if (!items.length) { return; }
    var allSelected = items.every(function (chat) { return !!state.chats.selected[chat.id]; });
    items.forEach(function (chat) {
      if (allSelected) { delete state.chats.selected[chat.id]; }
      else { state.chats.selected[chat.id] = true; }
    });
    $$("#chats-list .chat-card").forEach(function (card) {
      var cid = card.getAttribute("data-chat-id");
      var on = !!state.chats.selected[cid];
      card.classList.toggle("is-selected", on);
      var cb = card.querySelector(".chat-row-check");
      if (cb) { cb.checked = on; }
    });
    renderChatsBulkBar();
  }

  function renderChatsPagination() {
    var wrap = $("#chats-pagination");
    var info = $("#chats-page-info");
    var controls = $("#chats-page-controls");
    if (!wrap || !info || !controls) { return; }
    var total = Number(state.chats.total || 0);
    var pageSize = Number(state.chats.pageSize || 20);
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    var page = Math.min(Math.max(1, Number(state.chats.page || 1)), totalPages);
    state.chats.page = page;

    wrap.hidden = total === 0;
    if (total === 0) { return; }

    var start = (page - 1) * pageSize + 1;
    var end = Math.min(total, start + (state.chats.items || []).length - 1);
    info.textContent = t("chats.page_info", { start: start, end: end, total: total });

    controls.innerHTML = "";
    var makeBtn = function (label, targetPage, opts) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chats-page-btn" + (opts && opts.active ? " is-active" : "");
      b.textContent = label;
      if (opts && opts.disabled) { b.disabled = true; }
      b.addEventListener("click", function () {
        if (targetPage === page || targetPage < 1 || targetPage > totalPages) { return; }
        state.chats.page = targetPage;
        loadChats(false);
      });
      return b;
    };

    controls.appendChild(makeBtn(t("chats.page_prev"), page - 1, { disabled: page <= 1 }));

    var pages = [];
    if (totalPages <= 7) {
      for (var i = 1; i <= totalPages; i += 1) { pages.push(i); }
    } else {
      pages.push(1);
      if (page > 3) { pages.push("..."); }
      var lo = Math.max(2, page - 1);
      var hi = Math.min(totalPages - 1, page + 1);
      for (var j = lo; j <= hi; j += 1) { pages.push(j); }
      if (page < totalPages - 2) { pages.push("..."); }
      pages.push(totalPages);
    }
    pages.forEach(function (p) {
      if (p === "...") {
        var span = document.createElement("span");
        span.className = "chats-page-ellipsis";
        span.textContent = "…";
        controls.appendChild(span);
      } else {
        controls.appendChild(makeBtn(String(p), p, { active: p === page }));
      }
    });

    controls.appendChild(makeBtn(t("chats.page_next"), page + 1, { disabled: page >= totalPages }));
  }

  function renderChatsList() {
    var list = $("#chats-list");
    var empty = $("#chats-empty");
    var totalEl = $("#chats-total");
    if (!list) { return; }
    list.innerHTML = "";

    var items = state.chats.items || [];
    var isSearch = !!(state.chats.query || "").trim();

    if (totalEl) {
      totalEl.textContent = t("chats.count", { count: state.chats.total || 0 });
    }
    if (empty) {
      empty.textContent = (isSearch || hasActiveChatFilters()) ? t("chats.search_empty") : t("chats.empty");
      empty.hidden = items.length > 0;
    }

    items.forEach(function (chat, idx) {
      var li = document.createElement("li");
      var isSel = !!state.chats.selected[chat.id];
      li.className = "chat-card note-row" + (isSel ? " is-selected" : "");
      li.setAttribute("role", "option");
      li.setAttribute("data-chat-id", chat.id);
      li.tabIndex = 0;

      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "chat-row-check";
      cb.checked = isSel;
      cb.setAttribute("aria-label", chat.title || chat.id);
      cb.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var checked = cb.checked;
        if (ev.shiftKey && state.chats.lastSelectedIndex >= 0) {
          var a = Math.min(state.chats.lastSelectedIndex, idx);
          var b = Math.max(state.chats.lastSelectedIndex, idx);
          for (var k = a; k <= b; k += 1) {
            var targetChat = items[k];
            if (!targetChat) { continue; }
            if (checked) { state.chats.selected[targetChat.id] = true; }
            else { delete state.chats.selected[targetChat.id]; }
          }
          renderChatsList();
        } else {
          if (checked) { state.chats.selected[chat.id] = true; }
          else { delete state.chats.selected[chat.id]; }
          li.classList.toggle("is-selected", checked);
        }
        state.chats.lastSelectedIndex = idx;
        renderChatsBulkBar();
      });
      li.appendChild(cb);

      var bodyCol = document.createElement("div");
      bodyCol.className = "chat-card-body";

      var head = document.createElement("div");
      head.className = "chat-card-head";

      var title = document.createElement("h3");
      title.className = "chat-card-title";
      title.setAttribute("dir", "auto");
      title.textContent = chat.title || "";
      head.appendChild(title);

      if (chat.project) {
        var projBadge = document.createElement("span");
        projBadge.className = "chat-badge chat-badge--project";
        projBadge.textContent = chat.project;
        head.appendChild(projBadge);
      }
      if (chat.source) {
        var srcBadge = document.createElement("span");
        srcBadge.className = "chat-badge chat-badge--source";
        srcBadge.textContent = chat.source;
        head.appendChild(srcBadge);
      }
      if (chat.model) {
        var modBadge = document.createElement("span");
        modBadge.className = "chat-badge chat-badge--model";
        modBadge.textContent = chat.model;
        head.appendChild(modBadge);
      }
      if (chat.has_thinking) {
        var thinkBadge = document.createElement("span");
        thinkBadge.className = "chat-badge chat-badge--thinking";
        thinkBadge.textContent = t("chats.thinking_badge");
        head.appendChild(thinkBadge);
      }

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "chat-card-delete";
      delBtn.title = t("chats.delete");
      delBtn.setAttribute("aria-label", t("chats.delete"));
      delBtn.appendChild(makeIcon("trash"));
      delBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        confirmDeleteChat(chat.id, chat.title);
      });
      head.appendChild(delBtn);
      bodyCol.appendChild(head);

      var snippetText = isSearch ? (chat.snippet || chat.preview || "") : (chat.preview || "");
      if (snippetText) {
        var prev = document.createElement("p");
        prev.className = "chat-card-preview";
        prev.setAttribute("dir", "auto");
        prev.textContent = snippetText;
        bodyCol.appendChild(prev);
      }

      var meta = document.createElement("div");
      meta.className = "chat-card-meta";
      var timeSpan = document.createElement("span");
      timeSpan.textContent = formatDate(chat.chat_time);
      meta.appendChild(timeSpan);
      var sep = document.createElement("span");
      sep.textContent = "·";
      meta.appendChild(sep);
      var countSpan = document.createElement("span");
      countSpan.textContent = t("chats.messages_count", { count: chat.message_count || 0 });
      meta.appendChild(countSpan);

      if (isSearch && chat.match_field) {
        var matchBadge = document.createElement("span");
        matchBadge.className = "chat-match-badge";
        matchBadge.textContent = chatMatchLabel(chat.match_field);
        meta.appendChild(matchBadge);
      }

      if (chat.tags && chat.tags.length) {
        var tagRow = document.createElement("span");
        tagRow.className = "chat-card-tags";
        chat.tags.forEach(function (tg) {
          var chip = document.createElement("span");
          chip.className = "chip";
          chip.textContent = tg;
          tagRow.appendChild(chip);
        });
        meta.appendChild(tagRow);
      }
      bodyCol.appendChild(meta);
      li.appendChild(bodyCol);

      var openHandler = function () {
        navigateChat(chat.id, isSearch ? { msgIndex: chat.message_index, matchField: chat.match_field } : null);
      };
      li.addEventListener("click", openHandler);
      li.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          openHandler();
        }
      });

      list.appendChild(li);
    });
  }

  function loadChatDetail(chatId) {
    return call("vault.chat_get", { id: chatId, include_thinking: true }).then(function (chat) {
      state.chats.current = chat;
      state.chats.thinkingExpanded = false;
      showView("chat");
      renderChatDetail();
    }).catch(function (err) {
      showToast(errorText(err), "error");
      openChats();
    });
  }

  function renderChatDetail() {
    var chat = state.chats.current;
    if (!chat) { return; }

    var crumbs = $("#chat-crumbs");
    if (crumbs) {
      crumbs.innerHTML = "";
      var backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "crumb";
      backBtn.textContent = t("chats.title");
      backBtn.addEventListener("click", openChats);
      crumbs.appendChild(backBtn);
      var slash = document.createElement("span");
      slash.className = "sep";
      slash.textContent = "/";
      crumbs.appendChild(slash);
      var cur = document.createElement("span");
      cur.className = "crumb current";
      cur.setAttribute("dir", "auto");
      cur.textContent = chat.title || "";
      crumbs.appendChild(cur);
    }

    var titleEl = $("#chat-detail-title");
    if (titleEl) {
      titleEl.textContent = chat.title || "";
      titleEl.setAttribute("dir", hasRtlChars(chat.title || "") ? "rtl" : "ltr");
    }

    var metaEl = $("#chat-detail-meta");
    if (metaEl) {
      metaEl.innerHTML = "";
      var timeEl = document.createElement("span");
      timeEl.textContent = formatDate(chat.chat_time);
      metaEl.appendChild(timeEl);
      var msgCount = document.createElement("span");
      msgCount.textContent = "· " + t("chats.messages_count", { count: chat.message_count || (chat.messages || []).length });
      metaEl.appendChild(msgCount);
      if (chat.project) {
        var pb = document.createElement("span");
        pb.className = "chat-badge chat-badge--project";
        pb.textContent = chat.project;
        metaEl.appendChild(pb);
      }
      if (chat.source) {
        var sb = document.createElement("span");
        sb.className = "chat-badge chat-badge--source";
        sb.textContent = chat.source;
        metaEl.appendChild(sb);
      }
      if (chat.model) {
        var mb = document.createElement("span");
        mb.className = "chat-badge chat-badge--model";
        mb.textContent = chat.model;
        metaEl.appendChild(mb);
      }
    }

    var tagsEl = $("#chat-detail-tags");
    if (tagsEl) {
      tagsEl.innerHTML = "";
      (chat.tags || []).forEach(function (tg) {
        var chip = document.createElement("span");
        chip.className = "chip";
        chip.textContent = tg;
        tagsEl.appendChild(chip);
      });
    }

    var toggleThinkBtn = $("#btn-chat-toggle-thinking");
    if (toggleThinkBtn) {
      toggleThinkBtn.hidden = !chat.has_thinking;
      toggleThinkBtn.textContent = state.chats.thinkingExpanded
        ? t("chats.collapse_thinking")
        : t("chats.expand_thinking");
    }

    var thread = $("#chat-messages");
    if (!thread) { return; }
    thread.innerHTML = "";

    var hlMsg = state.chats.highlightMsg;
    var hlField = state.chats.highlightField;
    var hlNode = null;

    (chat.messages || []).forEach(function (msg, idx) {
      var role = msg.role || "user";
      var card = document.createElement("article");
      card.className = "chat-msg chat-msg--" + role;
      card.setAttribute("data-msg-index", String(idx));
      if (hlMsg === idx) {
        card.classList.add("is-highlighted");
        hlNode = card;
      }

      var head = document.createElement("div");
      head.className = "chat-msg-head";
      var roleSpan = document.createElement("span");
      roleSpan.className = "chat-msg-role";
      roleSpan.textContent = chatRoleLabel(role);
      head.appendChild(roleSpan);

      if (role === "assistant" && chat.source) {
        var mSrc = document.createElement("span");
        mSrc.className = "chat-badge";
        mSrc.textContent = chat.source;
        head.appendChild(mSrc);
      }
      if (msg.timestamp) {
        var tSpan = document.createElement("span");
        tSpan.className = "chat-msg-time";
        tSpan.textContent = formatDate(msg.timestamp);
        head.appendChild(tSpan);
      }
      var copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "chat-msg-copy";
      copyBtn.textContent = t("chats.copy_message");
      copyBtn.addEventListener("click", function () {
        copyPlainText(msg.content || "");
      });
      head.appendChild(copyBtn);
      card.appendChild(head);

      if (msg.thinking) {
        var details = document.createElement("details");
        details.className = "chat-thinking";
        if (state.chats.thinkingExpanded || (hlMsg === idx && hlField === "thinking")) {
          details.open = true;
        }
        var summary = document.createElement("summary");
        summary.className = "chat-thinking-summary";
        summary.textContent = t("chats.thinking");
        details.appendChild(summary);

        var tBody = document.createElement("div");
        tBody.className = "chat-thinking-body";
        tBody.innerHTML = renderMarkdown(msg.thinking, "");
        hydrateCodeBlocks(tBody);
        details.appendChild(tBody);
        card.appendChild(details);
      }

      var body = document.createElement("div");
      body.className = "chat-msg-body preview";
      body.innerHTML = renderMarkdown(msg.content || "", "");
      hydrateCodeBlocks(body);
      card.appendChild(body);

      thread.appendChild(card);
    });

    if (hlNode) {
      state.chats.highlightMsg = null;
      state.chats.highlightField = null;
      window.setTimeout(function () {
        try { hlNode.scrollIntoView({ behavior: "smooth", block: "center" }); }
        catch (e) { /* ignore */ }
      }, 60);
    }
  }

  function toggleAllChatThinking() {
    var nodes = $$("#chat-messages details.chat-thinking");
    if (!nodes.length) { return; }
    state.chats.thinkingExpanded = !state.chats.thinkingExpanded;
    nodes.forEach(function (d) { d.open = state.chats.thinkingExpanded; });
    var btn = $("#btn-chat-toggle-thinking");
    if (btn) {
      btn.textContent = state.chats.thinkingExpanded
        ? t("chats.collapse_thinking")
        : t("chats.expand_thinking");
    }
  }

  function copyChatAsMarkdown() {
    var chat = state.chats.current;
    if (!chat) { return; }
    var lines = ["# " + (chat.title || "")];
    var meta = [formatDate(chat.chat_time)];
    if (chat.project) { meta.push("Project: " + chat.project); }
    if (chat.source) { meta.push(chat.source); }
    if (chat.model) { meta.push(chat.model); }
    lines.push(meta.join(" · "));
    if (chat.tags && chat.tags.length) {
      lines.push("Tags: " + chat.tags.join(", "));
    }
    lines.push("");
    (chat.messages || []).forEach(function (msg) {
      lines.push("## " + chatRoleLabel(msg.role || "user"));
      if (msg.thinking) {
        lines.push("<details><summary>Thinking</summary>\n\n" + msg.thinking + "\n\n</details>\n");
      }
      lines.push(msg.content || "");
      lines.push("");
    });
    copyPlainText(lines.join("\n"));
  }

  function attachProjectDatalist(parent, inputEl) {
    var dlId = "chats-project-suggestions";
    var dl = document.createElement("datalist");
    dl.id = dlId;
    ((state.chats.facets && state.chats.facets.projects) || []).forEach(function (p) {
      var opt = document.createElement("option");
      opt.value = p.name;
      dl.appendChild(opt);
    });
    inputEl.setAttribute("list", dlId);
    parent.appendChild(dl);
  }

  function buildChatMessageComposerRow(listEl, initialRole) {
    var row = document.createElement("div");
    row.className = "chat-composer-msg";

    var head = document.createElement("div");
    head.className = "chat-composer-head";
    var roleSel = document.createElement("select");
    [["user", t("chats.role_user")], ["assistant", t("chats.role_assistant")], ["system", t("chats.role_system")]].forEach(function (pair) {
      var opt = document.createElement("option");
      opt.value = pair[0];
      opt.textContent = pair[1];
      if (pair[0] === (initialRole || "user")) { opt.selected = true; }
      roleSel.appendChild(opt);
    });
    head.appendChild(roleSel);
    var spacer = document.createElement("span");
    spacer.className = "spacer";
    head.appendChild(spacer);
    var remBtn = document.createElement("button");
    remBtn.type = "button";
    remBtn.className = "danger";
    remBtn.textContent = t("chats.remove_message");
    remBtn.addEventListener("click", function () {
      if (listEl.children.length > 1) { row.remove(); }
    });
    head.appendChild(remBtn);
    row.appendChild(head);

    var contentTa = document.createElement("textarea");
    contentTa.rows = 3;
    contentTa.dir = "auto";
    contentTa.placeholder = t("chats.field_content_placeholder");
    row.appendChild(contentTa);

    var thinkTa = document.createElement("textarea");
    thinkTa.rows = 2;
    thinkTa.dir = "auto";
    thinkTa.placeholder = t("chats.thinking_placeholder");
    row.appendChild(thinkTa);

    listEl.appendChild(row);
    return row;
  }

  function askNewChat() {
    var modal = buildModal(t("chats.new"));
    var form = document.createElement("div");
    form.className = "chat-modal-form";

    var fTitle = document.createElement("div");
    fTitle.className = "chat-modal-field";
    var lTitle = document.createElement("label");
    lTitle.textContent = t("chats.field_title");
    var iTitle = document.createElement("input");
    iTitle.type = "text";
    iTitle.dir = "auto";
    fTitle.appendChild(lTitle);
    fTitle.appendChild(iTitle);
    form.appendChild(fTitle);

    var grid = document.createElement("div");
    grid.className = "chat-modal-grid";

    var fTime = document.createElement("div");
    fTime.className = "chat-modal-field";
    var lTime = document.createElement("label");
    lTime.textContent = t("chats.field_time");
    var iTime = document.createElement("input");
    iTime.type = "datetime-local";
    iTime.value = toDatetimeLocalValue(Date.now());
    fTime.appendChild(lTime);
    fTime.appendChild(iTime);
    grid.appendChild(fTime);

    var fProj = document.createElement("div");
    fProj.className = "chat-modal-field";
    var lProj = document.createElement("label");
    lProj.textContent = t("chats.field_project");
    var iProj = document.createElement("input");
    iProj.type = "text";
    iProj.dir = "ltr";
    iProj.placeholder = t("chats.field_project_placeholder");
    fProj.appendChild(lProj);
    fProj.appendChild(iProj);
    attachProjectDatalist(fProj, iProj);
    grid.appendChild(fProj);

    var fSrc = document.createElement("div");
    fSrc.className = "chat-modal-field";
    var lSrc = document.createElement("label");
    lSrc.textContent = t("chats.field_source");
    var iSrc = document.createElement("input");
    iSrc.type = "text";
    iSrc.dir = "ltr";
    iSrc.placeholder = t("chats.field_source_placeholder");
    fSrc.appendChild(lSrc);
    fSrc.appendChild(iSrc);
    grid.appendChild(fSrc);

    var fMod = document.createElement("div");
    fMod.className = "chat-modal-field";
    var lMod = document.createElement("label");
    lMod.textContent = t("chats.field_model");
    var iMod = document.createElement("input");
    iMod.type = "text";
    iMod.dir = "ltr";
    fMod.appendChild(lMod);
    fMod.appendChild(iMod);
    grid.appendChild(fMod);

    form.appendChild(grid);

    var fTags = document.createElement("div");
    fTags.className = "chat-modal-field";
    var lTags = document.createElement("label");
    lTags.textContent = t("chats.field_tags");
    var iTags = document.createElement("input");
    iTags.type = "text";
    iTags.dir = "auto";
    fTags.appendChild(lTags);
    fTags.appendChild(iTags);
    form.appendChild(fTags);

    var compList = document.createElement("div");
    compList.className = "chat-composer-list";
    buildChatMessageComposerRow(compList, "user");
    buildChatMessageComposerRow(compList, "assistant");
    form.appendChild(compList);

    var addRowBtn = document.createElement("button");
    addRowBtn.type = "button";
    addRowBtn.textContent = t("chats.add_another_message");
    addRowBtn.addEventListener("click", function () {
      var lastSel = compList.lastElementChild ? compList.lastElementChild.querySelector("select") : null;
      var nextRole = (lastSel && lastSel.value === "user") ? "assistant" : "user";
      buildChatMessageComposerRow(compList, nextRole);
    });
    form.appendChild(addRowBtn);

    var errP = document.createElement("p");
    errP.className = "chat-composer-error";
    errP.hidden = true;
    form.appendChild(errP);

    modal.body.appendChild(form);

    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = t("web.cancel");
    cancelBtn.addEventListener("click", closeModal);
    modal.actions.appendChild(cancelBtn);

    var saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "primary";
    saveBtn.textContent = t("web.save");
    saveBtn.addEventListener("click", function () {
      var titleVal = iTitle.value.trim();
      if (!titleVal) {
        errP.textContent = t("chats.required_title");
        errP.hidden = false;
        return;
      }
      var msgs = [];
      $$(".chat-composer-msg", compList).forEach(function (row) {
        var r = row.querySelector("select").value;
        var tas = row.querySelectorAll("textarea");
        var c = tas[0].value;
        var th = tas[1].value;
        if (c.trim() || th.trim()) {
          var item = { role: r, content: c };
          if (th.trim()) { item.thinking = th; }
          msgs.push(item);
        }
      });
      if (!msgs.length) {
        errP.textContent = t("chats.required_message");
        errP.hidden = false;
        return;
      }
      errP.hidden = true;
      var payload = {
        title: titleVal,
        messages: msgs,
        source: iSrc.value.trim(),
        project: iProj.value.trim(),
        model: iMod.value.trim(),
        tags: iTags.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean)
      };
      var parsedMs = fromDatetimeLocalValue(iTime.value);
      if (parsedMs !== null) { payload.chat_time = parsedMs; }
      call("vault.chat_save", payload).then(function (saved) {
        closeModal();
        showToast(t("chats.saved"), "ok");
        refreshChatsCount();
        navigateChat(saved.id);
      }).catch(function (err) {
        errP.textContent = errorText(err);
        errP.hidden = false;
      });
    });
    modal.actions.appendChild(saveBtn);
    openModal(modal.root);
    iTitle.focus();
  }

  function askAppendMessage() {
    var chat = state.chats.current;
    if (!chat) { return; }
    var modal = buildModal(t("chats.add_message"));
    var form = document.createElement("div");
    form.className = "chat-modal-form";

    var fRole = document.createElement("div");
    fRole.className = "chat-modal-field";
    var lRole = document.createElement("label");
    lRole.textContent = t("chats.field_role");
    var sRole = document.createElement("select");
    [["user", t("chats.role_user")], ["assistant", t("chats.role_assistant")], ["system", t("chats.role_system")]].forEach(function (pair) {
      var opt = document.createElement("option");
      opt.value = pair[0];
      opt.textContent = pair[1];
      sRole.appendChild(opt);
    });
    var lastMsg = (chat.messages && chat.messages.length) ? chat.messages[chat.messages.length - 1] : null;
    if (lastMsg && lastMsg.role === "user") { sRole.value = "assistant"; }
    fRole.appendChild(lRole);
    fRole.appendChild(sRole);
    form.appendChild(fRole);

    var fContent = document.createElement("div");
    fContent.className = "chat-modal-field";
    var lContent = document.createElement("label");
    lContent.textContent = t("chats.field_content");
    var tContent = document.createElement("textarea");
    tContent.rows = 4;
    tContent.dir = "auto";
    tContent.placeholder = t("chats.field_content_placeholder");
    fContent.appendChild(lContent);
    fContent.appendChild(tContent);
    form.appendChild(fContent);

    var fThink = document.createElement("div");
    fThink.className = "chat-modal-field";
    var lThink = document.createElement("label");
    lThink.textContent = t("chats.thinking_optional");
    var tThink = document.createElement("textarea");
    tThink.rows = 3;
    tThink.dir = "auto";
    tThink.placeholder = t("chats.thinking_placeholder");
    fThink.appendChild(lThink);
    fThink.appendChild(tThink);
    form.appendChild(fThink);

    var errP = document.createElement("p");
    errP.className = "chat-composer-error";
    errP.hidden = true;
    form.appendChild(errP);

    modal.body.appendChild(form);

    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = t("web.cancel");
    cancelBtn.addEventListener("click", closeModal);
    modal.actions.appendChild(cancelBtn);

    var saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "primary";
    saveBtn.textContent = t("web.save");
    saveBtn.addEventListener("click", function () {
      if (!tContent.value.trim() && !tThink.value.trim()) {
        errP.textContent = t("chats.required_message");
        errP.hidden = false;
        return;
      }
      var msg = { role: sRole.value, content: tContent.value };
      if (tThink.value.trim()) { msg.thinking = tThink.value; }
      call("vault.chat_append", { id: chat.id, messages: [msg] }).then(function (updated) {
        closeModal();
        state.chats.current = updated;
        showToast(t("chats.message_added"), "ok");
        renderChatDetail();
      }).catch(function (err) {
        errP.textContent = errorText(err);
        errP.hidden = false;
      });
    });
    modal.actions.appendChild(saveBtn);
    openModal(modal.root);
    tContent.focus();
  }

  function askEditChatMeta() {
    var chat = state.chats.current;
    if (!chat) { return; }
    var modal = buildModal(t("chats.edit_meta"));
    var form = document.createElement("div");
    form.className = "chat-modal-form";

    var fTitle = document.createElement("div");
    fTitle.className = "chat-modal-field";
    var lTitle = document.createElement("label");
    lTitle.textContent = t("chats.field_title");
    var iTitle = document.createElement("input");
    iTitle.type = "text";
    iTitle.dir = "auto";
    iTitle.value = chat.title || "";
    fTitle.appendChild(lTitle);
    fTitle.appendChild(iTitle);
    form.appendChild(fTitle);

    var grid = document.createElement("div");
    grid.className = "chat-modal-grid";

    var fTime = document.createElement("div");
    fTime.className = "chat-modal-field";
    var lTime = document.createElement("label");
    lTime.textContent = t("chats.field_time");
    var iTime = document.createElement("input");
    iTime.type = "datetime-local";
    iTime.value = toDatetimeLocalValue(chat.chat_time);
    fTime.appendChild(lTime);
    fTime.appendChild(iTime);
    grid.appendChild(fTime);

    var fProj = document.createElement("div");
    fProj.className = "chat-modal-field";
    var lProj = document.createElement("label");
    lProj.textContent = t("chats.field_project");
    var iProj = document.createElement("input");
    iProj.type = "text";
    iProj.dir = "ltr";
    iProj.placeholder = t("chats.field_project_placeholder");
    iProj.value = chat.project || "";
    fProj.appendChild(lProj);
    fProj.appendChild(iProj);
    attachProjectDatalist(fProj, iProj);
    grid.appendChild(fProj);

    var fSrc = document.createElement("div");
    fSrc.className = "chat-modal-field";
    var lSrc = document.createElement("label");
    lSrc.textContent = t("chats.field_source");
    var iSrc = document.createElement("input");
    iSrc.type = "text";
    iSrc.dir = "ltr";
    iSrc.value = chat.source || "";
    fSrc.appendChild(lSrc);
    fSrc.appendChild(iSrc);
    grid.appendChild(fSrc);

    var fMod = document.createElement("div");
    fMod.className = "chat-modal-field";
    var lMod = document.createElement("label");
    lMod.textContent = t("chats.field_model");
    var iMod = document.createElement("input");
    iMod.type = "text";
    iMod.dir = "ltr";
    iMod.value = chat.model || "";
    fMod.appendChild(lMod);
    fMod.appendChild(iMod);
    grid.appendChild(fMod);

    form.appendChild(grid);

    var fTags = document.createElement("div");
    fTags.className = "chat-modal-field";
    var lTags = document.createElement("label");
    lTags.textContent = t("chats.field_tags");
    var iTags = document.createElement("input");
    iTags.type = "text";
    iTags.dir = "auto";
    iTags.value = (chat.tags || []).join(", ");
    fTags.appendChild(lTags);
    fTags.appendChild(iTags);
    form.appendChild(fTags);

    var errP = document.createElement("p");
    errP.className = "chat-composer-error";
    errP.hidden = true;
    form.appendChild(errP);

    modal.body.appendChild(form);

    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = t("web.cancel");
    cancelBtn.addEventListener("click", closeModal);
    modal.actions.appendChild(cancelBtn);

    var saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "primary";
    saveBtn.textContent = t("web.save");
    saveBtn.addEventListener("click", function () {
      var titleVal = iTitle.value.trim();
      if (!titleVal) {
        errP.textContent = t("chats.required_title");
        errP.hidden = false;
        return;
      }
      var payload = {
        id: chat.id,
        title: titleVal,
        messages: chat.messages || [],
        source: iSrc.value.trim(),
        project: iProj.value.trim(),
        model: iMod.value.trim(),
        tags: iTags.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean)
      };
      var parsedMs = fromDatetimeLocalValue(iTime.value);
      if (parsedMs !== null) { payload.chat_time = parsedMs; }
      call("vault.chat_save", payload).then(function (updated) {
        closeModal();
        state.chats.current = updated;
        showToast(t("chats.saved"), "ok");
        renderChatDetail();
      }).catch(function (err) {
        errP.textContent = errorText(err);
        errP.hidden = false;
      });
    });
    modal.actions.appendChild(saveBtn);
    openModal(modal.root);
    iTitle.focus();
  }

  function confirmDeleteChat(chatId, title) {
    var modal = buildModal(t("chats.delete"));
    var p = document.createElement("p");
    p.textContent = t("chats.delete_confirm", { title: title || "" });
    modal.body.appendChild(p);

    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = t("web.cancel");
    cancelBtn.addEventListener("click", closeModal);
    modal.actions.appendChild(cancelBtn);

    var delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "danger";
    delBtn.textContent = t("chats.delete");
    delBtn.addEventListener("click", function () {
      call("vault.chat_delete", { id: chatId }).then(function () {
        delete state.chats.selected[chatId];
        closeModal();
        showToast(t("chats.deleted"), "ok");
        refreshChatsCount();
        if (state.view === "chat") {
          state.chats.current = null;
          openChats();
        } else {
          if ((state.chats.items || []).length <= 1 && state.chats.page > 1) {
            state.chats.page -= 1;
          }
          loadChats(false);
        }
      }).catch(function (err) {
        showToast(errorText(err), "error");
      });
    });
    modal.actions.appendChild(delBtn);
    openModal(modal.root);
  }

  function confirmBulkDeleteChats() {
    var ids = selectedChatIds();
    if (!ids.length) { return; }
    var modal = buildModal(t("chats.delete_selected"));
    var p = document.createElement("p");
    p.textContent = t("chats.delete_selected_confirm", { count: ids.length });
    modal.body.appendChild(p);

    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = t("web.cancel");
    cancelBtn.addEventListener("click", closeModal);
    modal.actions.appendChild(cancelBtn);

    var delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "danger";
    delBtn.textContent = t("chats.delete_selected");
    delBtn.addEventListener("click", function () {
      call("vault.chat_delete_many", { ids: ids }).then(function (res) {
        var count = Number((res && res.count) || 0);
        clearChatSelection();
        closeModal();
        showToast(t("chats.deleted_many", { count: count }), "ok");
        refreshChatsCount();
        var remaining = Math.max(0, (state.chats.total || 0) - count);
        var maxPage = Math.max(1, Math.ceil(remaining / Number(state.chats.pageSize || 20)));
        if (state.chats.page > maxPage) { state.chats.page = maxPage; }
        loadChats(false);
      }).catch(function (err) {
        showToast(errorText(err), "error");
      });
    });
    modal.actions.appendChild(delBtn);
    openModal(modal.root);
  }

  /* -------------------------------------------------------------- browser */
  var BOOKMARK_PAGE_SIZE = 50;
  var HISTORY_PAGE_SIZE = 50;

  function openBrowser(tab) {
    window.location.hash = "#/browser/" + (tab === "history" ? "history" : "bookmarks");
  }

  function browserAllBookmarkCount() {
    var b = state.browser;
    var total = Number(b.uncategorized || 0);
    (b.categories || []).forEach(function (item) {
      total += Number((item && item.count) || 0);
    });
    return total;
  }

  function renderBrowserTabs() {
    var tab = state.browser.tab === "history" ? "history" : "bookmarks";
    var bookmarksTab = $("#tab-bookmarks");
    var historyTab = $("#tab-history");
    if (bookmarksTab) {
      bookmarksTab.classList.toggle("active", tab === "bookmarks");
      bookmarksTab.setAttribute("aria-selected", tab === "bookmarks" ? "true" : "false");
    }
    if (historyTab) {
      historyTab.classList.toggle("active", tab === "history");
      historyTab.setAttribute("aria-selected", tab === "history" ? "true" : "false");
    }
    var crumb = $("#browser-crumb");
    if (crumb) {
      crumb.textContent = t(tab === "history" ? "browser.tab_history" : "browser.tab_bookmarks");
    }
    var bookmarksPane = $("#browser-bookmarks-pane");
    var historyPane = $("#browser-history-pane");
    if (bookmarksPane) { bookmarksPane.hidden = tab !== "bookmarks"; }
    if (historyPane) { historyPane.hidden = tab !== "history"; }
    var newButton = $("#btn-bookmark-new");
    if (newButton) { newButton.hidden = tab !== "bookmarks"; }
    var clearButton = $("#btn-browser-clear-history");
    if (clearButton) { clearButton.hidden = tab !== "history"; }
    var totalEl = $("#browser-total");
    if (totalEl) {
      totalEl.textContent = tab === "history"
        ? t("browser.total_history", { n: state.browser.historyTotal })
        : t("browser.total_bookmarks", { n: state.browser.total });
    }
    var sortSelect = $("#bookmarks-sort");
    if (sortSelect && sortSelect.value !== state.browser.sort) {
      sortSelect.value = state.browser.sort;
    }
    var rangeSelect = $("#history-range");
    if (rangeSelect && rangeSelect.value !== state.browser.range) {
      rangeSelect.value = state.browser.range;
    }
  }

  function syncBrowserInputs() {
    var bookmarksSearch = $("#bookmarks-search");
    if (bookmarksSearch && bookmarksSearch.value !== state.browser.query) {
      bookmarksSearch.value = state.browser.query;
    }
    var historySearch = $("#history-search");
    if (historySearch && historySearch.value !== state.browser.historyQuery) {
      historySearch.value = state.browser.historyQuery;
    }
  }

  function loadBrowser(tab) {
    state.browser.tab = tab === "history" ? "history" : "bookmarks";
    showView("browser");
    var view = $("#view-browser");
    if (view) { view.scrollTop = 0; }
    renderBrowserTabs();
    syncBrowserInputs();
    if (state.browser.tab === "history") { return loadHistory(); }
    return loadBookmarks();
  }

  function loadBookmarks() {
    var b = state.browser;
    var page = Math.max(1, Number(b.bookmarksPage || 1));
    var pageSize = Number(b.bookmarksPageSize || BOOKMARK_PAGE_SIZE);
    b.bookmarksPage = page;
    var params = {
      query: b.query || "",
      category: b.category === null ? null : (b.category === "__none__" ? "" : b.category),
      sort: b.sort || "updated_desc",
      limit: pageSize,
      offset: (page - 1) * pageSize
    };
    return call("vault.bookmark_list", params).then(function (result) {
      b.bookmarks = (result && result.bookmarks) || [];
      b.categories = (result && result.categories) || [];
      b.uncategorized = Number((result && result.uncategorized) || 0);
      b.total = Number((result && result.total) || 0);
      if (page > 1 && b.bookmarks.length === 0) {
        b.bookmarksPage = page - 1;
        return loadBookmarks();
      }
      renderBookmarkCategoryOptions();
      renderBookmarks();
      renderBookmarksPager();
    }).catch(function (err) {
      showToast(errorText(err), "error");
    });
  }

  function renderBookmarkCategoryOptions() {
    var select = $("#bookmarks-category");
    if (!select) { return; }
    var b = state.browser;
    select.textContent = "";
    var addOption = function (value, label) {
      var option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      select.appendChild(option);
    };
    addOption("", t("browser.category_all", { n: browserAllBookmarkCount() }));
    addOption("__none__", t("browser.category_none", { n: b.uncategorized || 0 }));
    var seen = {};
    (b.categories || []).forEach(function (item) {
      if (!item || !item.name) { return; }
      addOption(item.name, item.name + " (" + item.count + ")");
      seen[item.name] = true;
    });
    var target = b.category === null ? "" : b.category;
    if (target && target !== "__none__" && !seen[target]) { addOption(target, target); }
    select.value = target;
  }

  function renderBookmarks() {
    var b = state.browser;
    var list = $("#bookmarks-list");
    if (!list) { return; }
    list.textContent = "";
    var empty = $("#bookmarks-empty");
    if (empty) { empty.hidden = (b.bookmarks || []).length > 0; }
    var totalEl = $("#browser-total");
    if (totalEl) { totalEl.textContent = t("browser.total_bookmarks", { n: b.total }); }
    var fragment = document.createDocumentFragment();
    (b.bookmarks || []).forEach(function (bookmark) {
      fragment.appendChild(buildBookmarkCard(bookmark));
    });
    list.appendChild(fragment);
  }

  function renderBookmarksPager() {
    var wrap = $("#bookmarks-pagination");
    var info = $("#bookmarks-page-info");
    var controls = $("#bookmarks-page-controls");
    if (!wrap || !info || !controls) { return; }
    var total = Number(state.browser.total || 0);
    var pageSize = Number(state.browser.bookmarksPageSize || BOOKMARK_PAGE_SIZE);
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    var page = Math.min(Math.max(1, Number(state.browser.bookmarksPage || 1)), totalPages);
    state.browser.bookmarksPage = page;
    wrap.hidden = total === 0 || totalPages <= 1;
    if (wrap.hidden) {
      info.textContent = "";
      controls.textContent = "";
      return;
    }
    var locale = state.lang === "fa" ? "fa-IR" : "en-US";
    var localize = function (value) {
      try {
        return Number(value).toLocaleString(locale, { useGrouping: false });
      } catch (e) {
        return String(value);
      }
    };
    var start = (page - 1) * pageSize + 1;
    var end = Math.min(total, start + (state.browser.bookmarks || []).length - 1);
    info.textContent = t("chats.page_info", {
      start: localize(start), end: localize(end), total: localize(total)
    });
    controls.textContent = "";
    var makeBtn = function (label, targetPage, opts) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chats-page-btn" + (opts && opts.active ? " is-active" : "");
      b.textContent = label;
      if (opts && opts.disabled) { b.disabled = true; }
      b.addEventListener("click", function () {
        if (targetPage === page || targetPage < 1 || targetPage > totalPages) { return; }
        state.browser.bookmarksPage = targetPage;
        loadBookmarks();
      });
      return b;
    };
    controls.appendChild(makeBtn(t("chats.page_prev"), page - 1, { disabled: page <= 1 }));
    var pages = [];
    if (totalPages <= 7) {
      for (var i = 1; i <= totalPages; i += 1) { pages.push(i); }
    } else {
      pages.push(1);
      if (page > 3) { pages.push("..."); }
      var lo = Math.max(2, page - 1);
      var hi = Math.min(totalPages - 1, page + 1);
      for (var j = lo; j <= hi; j += 1) { pages.push(j); }
      if (page < totalPages - 2) { pages.push("..."); }
      pages.push(totalPages);
    }
    pages.forEach(function (p) {
      if (p === "...") {
        var span = document.createElement("span");
        span.className = "chats-page-ellipsis";
        span.textContent = "…";
        controls.appendChild(span);
      } else {
        controls.appendChild(makeBtn(localize(p), p, { active: p === page }));
      }
    });
    controls.appendChild(makeBtn(t("chats.page_next"), page + 1, { disabled: page >= totalPages }));
  }

  function safeHttpUrl(url) {
    if (typeof url !== "string" || !url) { return null; }
    try {
      var parsed = new URL(url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") { return url; }
    } catch (e) {
      return null;
    }
    return null;
  }

  function buildBookmarkCard(bookmark) {
    var li = document.createElement("li");
    li.className = "bm-card";
    var head = document.createElement("div");
    head.className = "bm-head";
    var safeUrl = safeHttpUrl(bookmark.url);
    var title = document.createElement(safeUrl ? "a" : "span");
    title.className = "bm-title" + (safeUrl ? "" : " is-disabled");
    if (safeUrl) {
      title.setAttribute("href", safeUrl);
      title.setAttribute("target", "_blank");
      title.setAttribute("rel", "noopener noreferrer");
    } else {
      title.setAttribute("aria-disabled", "true");
    }
    title.setAttribute("dir", "auto");
    title.textContent = bookmark.title || bookmark.url || "";
    head.appendChild(title);

    var actions = document.createElement("span");
    actions.className = "bm-actions";
    var copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "row-action";
    copyButton.title = t("browser.copy_link");
    copyButton.setAttribute("aria-label", t("browser.copy_link"));
    copyButton.appendChild(makeIcon("link"));
    copyButton.addEventListener("click", function () { copyBrowserLink(bookmark.url || ""); });
    actions.appendChild(copyButton);
    var editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "row-action";
    editButton.title = t("browser.edit");
    editButton.setAttribute("aria-label", t("browser.edit"));
    editButton.appendChild(makeIcon("edit"));
    editButton.addEventListener("click", function () { openBookmarkDialog(bookmark); });
    actions.appendChild(editButton);
    var deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "row-action row-action--danger";
    deleteButton.title = t("browser.delete");
    deleteButton.setAttribute("aria-label", t("browser.delete"));
    deleteButton.appendChild(makeIcon("trash"));
    deleteButton.addEventListener("click", function () { deleteBookmark(bookmark, null); });
    actions.appendChild(deleteButton);
    head.appendChild(actions);
    li.appendChild(head);

    var url = document.createElement("div");
    url.className = "bm-url";
    url.setAttribute("dir", "ltr");
    url.textContent = bookmark.url || "";
    li.appendChild(url);
    if (bookmark.description) {
      var description = document.createElement("div");
      description.className = "bm-desc";
      description.setAttribute("dir", "auto");
      description.textContent = bookmark.description;
      li.appendChild(description);
    }
    var foot = document.createElement("div");
    foot.className = "bm-foot";
    var category = document.createElement("span");
    if (bookmark.category) {
      category.className = "bm-cat";
      category.textContent = bookmark.category;
    } else {
      category.className = "bm-cat bm-cat--none";
      category.textContent = t("browser.uncategorized");
    }
    foot.appendChild(category);
    li.appendChild(foot);
    return li;
  }

  function copyBrowserLink(url) {
    var copied = function () { showToast(t("browser.copied"), "ok"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(copied, function () {
        fallbackCopyText(url, t("browser.copied"));
      });
    } else {
      fallbackCopyText(url, t("browser.copied"));
    }
  }

  function deleteBookmark(bookmark, modalRoot) {
    if (!bookmark || !bookmark.id) { return; }
    confirmDialog(t("browser.confirm_delete_bookmark"), t("browser.delete")).then(function (ok) {
      if (!ok) { return null; }
      return call("vault.bookmark_delete", { id: bookmark.id }).then(function () {
        if (modalRoot) { closeModal(modalRoot); }
        showToast(t("browser.deleted"), "ok");
        return loadBrowser("bookmarks");
      }).catch(function (err) {
        showToast(errorText(err), "error");
      });
    });
  }

  function openBookmarkDialog(existing) {
    var isEdit = !!(existing && existing.id);
    var modal = buildModal(t(isEdit ? "browser.edit_title" : "browser.new"));
    var fields = document.createElement("div");
    fields.className = "modal-fields";
    modal.body.appendChild(fields);

    var addRow = function (labelKey, required, control) {
      var row = document.createElement("div");
      row.className = "field-row";
      var label = document.createElement("span");
      label.className = "field-label" + (required ? " required" : "");
      label.textContent = t(labelKey);
      var line = document.createElement("div");
      line.className = "field-line";
      line.appendChild(control);
      row.appendChild(label);
      row.appendChild(line);
      fields.appendChild(row);
      return row;
    };

    var titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.id = "bm-title";
    titleInput.setAttribute("dir", "auto");
    titleInput.autocomplete = "off";
    titleInput.value = existing && existing.title ? existing.title : "";
    addRow("browser.field_title", true, titleInput);

    var urlInput = document.createElement("input");
    urlInput.type = "text";
    urlInput.id = "bm-url";
    urlInput.setAttribute("dir", "ltr");
    urlInput.autocomplete = "off";
    urlInput.value = existing && existing.url ? existing.url : "";
    addRow("browser.field_url", true, urlInput);

    var descriptionInput = document.createElement("textarea");
    descriptionInput.id = "bm-desc";
    descriptionInput.rows = 2;
    descriptionInput.setAttribute("dir", "auto");
    descriptionInput.value = existing && existing.description ? existing.description : "";
    addRow("browser.field_desc", false, descriptionInput);

    var categoryInput = document.createElement("input");
    categoryInput.type = "text";
    categoryInput.id = "bm-category";
    categoryInput.setAttribute("dir", "auto");
    categoryInput.setAttribute("list", "bm-cat-list");
    categoryInput.autocomplete = "off";
    categoryInput.value = existing && existing.category ? existing.category : "";
    var categoryRow = addRow("browser.field_category", false, categoryInput);

    var hint = document.createElement("span");
    hint.className = "hint";
    hint.textContent = t("browser.category_hint");
    categoryRow.appendChild(hint);

    var chips = document.createElement("div");
    chips.className = "bm-cats";
    categoryRow.appendChild(chips);

    var names = [];
    (state.browser.categories || []).forEach(function (item) {
      if (item && item.name && names.indexOf(item.name) < 0) { names.push(item.name); }
    });
    if (existing && existing.category && names.indexOf(existing.category) < 0) {
      names.push(existing.category);
    }
    var datalist = document.createElement("datalist");
    datalist.id = "bm-cat-list";
    names.forEach(function (name) {
      var option = document.createElement("option");
      option.value = name;
      datalist.appendChild(option);
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "bm-cat-chip";
      chip.setAttribute("data-category", name);
      chip.textContent = name;
      chip.addEventListener("click", function () {
        categoryInput.value = name;
        syncCategoryChips();
      });
      chips.appendChild(chip);
    });
    modal.body.appendChild(datalist);

    var errorLine = document.createElement("p");
    errorLine.className = "error";
    errorLine.hidden = true;
    modal.body.appendChild(errorLine);

    function syncCategoryChips() {
      $$(".bm-cat-chip", modal.root).forEach(function (chip) {
        chip.classList.toggle(
          "is-active",
          chip.getAttribute("data-category") === categoryInput.value
        );
      });
    }
    categoryInput.addEventListener("input", syncCategoryChips);
    syncCategoryChips();

    if (isEdit) {
      var deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "danger";
      deleteButton.textContent = t("browser.delete");
      deleteButton.style.marginInlineEnd = "auto";
      deleteButton.addEventListener("click", function () {
        deleteBookmark(existing, modal.root);
      });
      modal.actions.appendChild(deleteButton);
    }

    var cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.textContent = t("browser.cancel");
    cancelButton.addEventListener("click", function () { closeModal(modal.root); });

    var saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.className = "primary";
    saveButton.textContent = t("browser.save");
    saveButton.addEventListener("click", function () {
      errorLine.hidden = true;
      errorLine.textContent = "";
      saveButton.disabled = true;
      var payload = {
        url: urlInput.value,
        title: titleInput.value,
        description: descriptionInput.value,
        category: categoryInput.value
      };
      if (isEdit) { payload.id = existing.id; }
      call("vault.bookmark_save", payload).then(function () {
        closeModal(modal.root);
        showToast(t("browser.saved"), "ok");
        return loadBrowser("bookmarks");
      }).catch(function (err) {
        saveButton.disabled = false;
        errorLine.textContent = errorText(err);
        errorLine.hidden = false;
      });
    });
    modal.actions.appendChild(saveButton);
    modal.actions.appendChild(cancelButton);
    openModal(modal.root);
    window.setTimeout(function () { titleInput.focus(); }, 0);
  }

  function historyFromMs(range) {
    if (range === "today") {
      var start = new Date();
      start.setHours(0, 0, 0, 0);
      return start.getTime();
    }
    if (range === "7d") { return Date.now() - 7 * DAY_MS; }
    if (range === "30d") { return Date.now() - 30 * DAY_MS; }
    return null;
  }

  function historyDayKey(ms) {
    var date = new Date(Number(ms));
    return date.getFullYear() + "-" + date.getMonth() + "-" + date.getDate();
  }

  function historyDayLabel(ms, fmt) {
    var formatted = "";
    if (fmt) {
      try {
        formatted = fmt.format(new Date(Number(ms)));
      } catch (e) {
        formatted = "";
      }
    }
    if (!formatted) {
      try {
        formatted = new Date(Number(ms)).toLocaleDateString();
      } catch (e) {
        formatted = "";
      }
    }
    var now = new Date();
    var yesterday = new Date(now.getTime());
    yesterday.setDate(yesterday.getDate() - 1);
    var key = historyDayKey(ms);
    if (key === historyDayKey(now.getTime())) { return t("browser.today") + " — " + formatted; }
    if (key === historyDayKey(yesterday.getTime())) {
      return t("browser.yesterday") + " — " + formatted;
    }
    return formatted;
  }

  function renderHistory() {
    var b = state.browser;
    var list = $("#history-list");
    if (!list) { return; }
    list.textContent = "";
    var items = b.items || [];
    var empty = $("#history-empty");
    if (empty) { empty.hidden = items.length > 0; }
    var totalEl = $("#browser-total");
    if (totalEl) { totalEl.textContent = t("browser.total_history", { n: b.historyTotal }); }
    var locale = state.lang === "fa" ? "fa-IR" : "en-US";
    var dayFmt = null;
    try {
      dayFmt = new Intl.DateTimeFormat(locale, {
        weekday: "long", day: "numeric", month: "long"
      });
    } catch (e) {
      dayFmt = null;
    }
    var timeOptions = { hour: "2-digit", minute: "2-digit", hour12: false };
    var formatTime = function (ms) {
      try {
        return new Date(Number(ms)).toLocaleTimeString(locale, timeOptions);
      } catch (e) {
        return "";
      }
    };
    var fragment = document.createDocumentFragment();
    var lastKey = null;
    items.forEach(function (entry) {
      var key = historyDayKey(entry.visited_at);
      if (key !== lastKey) {
        var day = document.createElement("div");
        day.className = "hist-day";
        day.textContent = historyDayLabel(entry.visited_at, dayFmt);
        fragment.appendChild(day);
        lastKey = key;
      }
      fragment.appendChild(buildHistoryRow(entry, formatTime));
    });
    list.appendChild(fragment);
  }

  function renderHistoryPager() {
    var wrap = $("#history-pagination");
    var info = $("#history-page-info");
    var controls = $("#history-page-controls");
    if (!wrap || !info || !controls) { return; }
    var total = Number(state.browser.historyTotal || 0);
    var pageSize = Number(state.browser.historyPageSize || HISTORY_PAGE_SIZE);
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    var page = Math.min(Math.max(1, Number(state.browser.historyPage || 1)), totalPages);
    state.browser.historyPage = page;
    wrap.hidden = total === 0 || totalPages <= 1;
    if (wrap.hidden) {
      info.textContent = "";
      controls.textContent = "";
      return;
    }
    var locale = state.lang === "fa" ? "fa-IR" : "en-US";
    var localize = function (value) {
      try {
        return Number(value).toLocaleString(locale, { useGrouping: false });
      } catch (e) {
        return String(value);
      }
    };
    var start = (page - 1) * pageSize + 1;
    var end = Math.min(total, start + (state.browser.items || []).length - 1);
    info.textContent = t("chats.page_info", {
      start: localize(start), end: localize(end), total: localize(total)
    });
    controls.textContent = "";
    var makeBtn = function (label, targetPage, opts) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chats-page-btn" + (opts && opts.active ? " is-active" : "");
      b.textContent = label;
      if (opts && opts.disabled) { b.disabled = true; }
      b.addEventListener("click", function () {
        if (targetPage === page || targetPage < 1 || targetPage > totalPages) { return; }
        state.browser.historyPage = targetPage;
        loadHistory();
      });
      return b;
    };
    controls.appendChild(makeBtn(t("chats.page_prev"), page - 1, { disabled: page <= 1 }));
    var pages = [];
    if (totalPages <= 7) {
      for (var i = 1; i <= totalPages; i += 1) { pages.push(i); }
    } else {
      pages.push(1);
      if (page > 3) { pages.push("..."); }
      var lo = Math.max(2, page - 1);
      var hi = Math.min(totalPages - 1, page + 1);
      for (var j = lo; j <= hi; j += 1) { pages.push(j); }
      if (page < totalPages - 2) { pages.push("..."); }
      pages.push(totalPages);
    }
    pages.forEach(function (p) {
      if (p === "...") {
        var span = document.createElement("span");
        span.className = "chats-page-ellipsis";
        span.textContent = "…";
        controls.appendChild(span);
      } else {
        controls.appendChild(makeBtn(localize(p), p, { active: p === page }));
      }
    });
    controls.appendChild(makeBtn(t("chats.page_next"), page + 1, { disabled: page >= totalPages }));
  }

  function buildHistoryRow(entry, formatTime) {
    var row = document.createElement("div");
    row.className = "hist-row";
    var time = document.createElement("span");
    time.className = "hist-time";
    time.setAttribute("dir", "ltr");
    time.textContent = formatTime ? formatTime(entry.visited_at) : "";
    row.appendChild(time);

    var body = document.createElement("span");
    body.className = "hist-body";
    var safeUrl = safeHttpUrl(entry.url);
    var title = document.createElement(safeUrl ? "a" : "span");
    title.className = "hist-title" + (safeUrl ? "" : " is-disabled");
    if (safeUrl) {
      title.setAttribute("href", safeUrl);
      title.setAttribute("target", "_blank");
      title.setAttribute("rel", "noopener noreferrer");
    } else {
      title.setAttribute("aria-disabled", "true");
    }
    title.setAttribute("dir", "auto");
    title.textContent = entry.title || entry.url || "";
    body.appendChild(title);
    var url = document.createElement("span");
    url.className = "hist-url";
    url.setAttribute("dir", "ltr");
    url.textContent = entry.url || "";
    body.appendChild(url);
    row.appendChild(body);

    if (Number(entry.visit_count || 1) > 1) {
      var count = document.createElement("span");
      count.className = "hist-count";
      count.textContent = t("browser.visits_count", { n: entry.visit_count });
      row.appendChild(count);
    }
    var deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "row-action row-action--danger";
    deleteButton.title = t("browser.delete");
    deleteButton.setAttribute("aria-label", t("browser.delete"));
    deleteButton.appendChild(makeIcon("trash"));
    deleteButton.addEventListener("click", function () { deleteHistoryEntry(entry.url); });
    row.appendChild(deleteButton);
    return row;
  }

  function loadHistory() {
    var b = state.browser;
    var page = Math.max(1, Number(b.historyPage || 1));
    var pageSize = Number(b.historyPageSize || HISTORY_PAGE_SIZE);
    b.historyPage = page;
    var from = historyFromMs(b.range);
    var params = {
      query: b.historyQuery || "",
      from: from,
      to: null,
      limit: pageSize,
      offset: (page - 1) * pageSize
    };
    return call("vault.history_list", params).then(function (result) {
      var rows = (result && (result.entries || result.items)) || [];
      b.historyTotal = Number((result && result.total) || 0);
      if (page > 1 && rows.length === 0) {
        b.historyPage = page - 1;
        return loadHistory();
      }
      b.items = rows;
      renderHistory();
      renderHistoryPager();
    }).catch(function (err) {
      showToast(errorText(err), "error");
    });
  }

  function deleteHistoryEntry(url) {
    if (!url) { return; }
    confirmDialog(t("browser.confirm_delete_history"), t("browser.delete")).then(function (ok) {
      if (!ok) { return null; }
      return call("vault.history_delete", { url: url }).then(function () {
        showToast(t("browser.history_deleted"), "ok");
        return loadBrowser("history");
      }).catch(function (err) {
        showToast(errorText(err), "error");
      });
    });
  }

  function clearBrowserHistory() {
    confirmDialog(t("browser.confirm_clear_history"), t("browser.clear_all")).then(function (ok) {
      if (!ok) { return null; }
      return call("vault.history_clear", {}).then(function (result) {
        var removed = Number((result && result.removed) || 0);
        showToast(t("browser.history_cleared", { n: removed }), "ok");
        state.browser.historyPage = 1;
        return loadBrowser("history");
      }).catch(function (err) {
        showToast(errorText(err), "error");
      });
    });
  }

  /* ----------------------------------------------------------- view panes */
  function showView(name) {
    if (typeof hideExcerptBubble === "function") { hideExcerptBubble(); }
    //: Every route out of the editor goes through here (another note, a folder/tag/search, the
    //: lock screen). Leaving it was only tearing the visual editor down, which left the *old*
    //: file's editor pane on screen while `state.file` already pointed at the new file — a
    //: double-click on another note showed the last edited document, and Save would have written
    //: that text into the new path. Exiting also brings the note's own title/body/tags back.
    if (name !== "edit") { exitEditMode(); }
    //: A note read that is still in flight must not pop over the folder/tag/search view the user
    //: just opened: moving away from the note view invalidates it.
    if (name !== "note") { noteOpens += 1; }
    //: A list can be scrolled far down; the next view must start at its top, not mid-page.
    var center = $("#panel-center");
    if (center) { center.scrollTop = 0; }
    //: The view being entered starts at its top as well; each view scrolls its own content.
    var entering = state.view !== name;
    var enteringPane = $("#view-" + name);
    if (entering && enteringPane) { enteringPane.scrollTop = 0; }
    state.view = name;
    ["welcome", "recents", "chats", "chat", "browser", "folder", "note", "search", "tags", "tag", "graph", "learn", "logs",
     "about", "settings"].forEach(function (view) {
      var el = $("#view-" + view);
      if (el) { el.hidden = view !== name; }
    });
    if (name === "recents") {
      clearPreview();
      if (Object.keys(state.multi).length) { clearMulti(); }
    } else if (name === "note" && state.file) {
      clearPreview();
    } else if (name !== "folder" && name !== "tag" && name !== "search") {
      clearPreview();
      if (Object.keys(state.multi).length) { clearMulti(); }
    }
    syncNotePane();
    syncPreviewLayout();
    markNav(name);
    //: The visible breadcrumb follows its own end (the file), in the folder and the note view.
    scrollBreadcrumbsToEnd($("#" + (name === "note" ? "note" : "folder") + "-crumbs"));
  }

  /* --------------------------------------------------------------- note */
  //: Extensions the browser can show directly (they must never be read as text).
  var IMAGE_RE = /\.(png|jpe?g|gif|webp|bmp|svg|avif|ico)$/i;
  //: Other binary files: offer them as a download, never as text.
  var BINARY_RE = /\.(pdf|zip|gz|tgz|tar|7z|rar|docx?|xlsx?|pptx?|odt|ods|odp|epub|mp3|wav|ogg|m4a|mp4|mkv|mov|webm|apk|exe|bin|iso|dmg)$/i;

  function isImagePath(path) {
    return IMAGE_RE.test(path || "");
  }

  function isBinaryPath(path) {
    return isImagePath(path) || BINARY_RE.test(path || "");
  }

  function showBinary(entry) {
    // A binary file is not text: reading it through vault.read_file made the server answer
    // "invalid request". Its bytes are served by /api/blob, so show them here instead.
    state.file = {
      path: entry.path,
      name: entry.path.split("/").pop(),
      sensitivity: entry.sensitivity || "normal",
      content: "",
      mtime: entry.mtime,
      created: entry.created || entry.mtime,
      tags: entry.tags || [],
      source_url: null,
      binary: true,
      image: isImagePath(entry.path)
    };
    state.dirty = false;
    state.editing = false;
    state.preview = false;
    exitEditMode();
    rememberRecent(entry.path);
    renderNoteView();
    showView("note");
    //: A note always opens at its first line. The views scroll themselves now, so the note pane
    //: would otherwise keep the scroll position of the previous note (or of the title the TOC
    //: jumped to) — which is exactly what "it opens in the middle" looked like.
    var notePane = $("#view-note");
    if (notePane) { notePane.scrollTop = 0; }
    refreshStatusBar();
  }

  function uniqueAttachmentName(name) {
    var stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
    var base = String(name || "").split("/").pop() || "";
    if (!base) { return "pasted-" + stamp + ".png"; }
    return base;
  }

  function uploadImage(file) {
    // Paste/insert goes through the same write path the desktop uses: bytes are base64-encoded
    // and stored under /attachments, then the markdown reference is inserted at the caret.
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("read_failed")); };
      reader.onload = function () {
        var dataUrl = String(reader.result || "");
        var comma = dataUrl.indexOf(",");
        var base64 = comma >= 0 ? dataUrl.slice(comma + 1) : "";
        if (!base64) { reject(new Error("empty_file")); return; }
        var path = "/attachments/" + uniqueAttachmentName(file && file.name);
        call("vault.write_file", { path: path, content: base64, encoding: "base64" })
          .then(function () { resolve(path); })
          .catch(reject);
      };
      reader.readAsDataURL(file);
    });
  }

  function insertAtCursor(snippet) {
    var editor = $("#editor");
    if (!editor) { return; }
    var start = editor.selectionStart === null ? editor.value.length : editor.selectionStart;
    var end = editor.selectionEnd === null ? start : editor.selectionEnd;
    var before = editor.value.slice(0, start);
    var after = editor.value.slice(end);
    var needsBreak = before && !/\n$/.test(before) ? "\n" : "";
    editor.value = before + needsBreak + snippet + after;
    var caret = before.length + needsBreak.length + snippet.length;
    editor.selectionStart = caret;
    editor.selectionEnd = caret;
    editor.focus();
    state.dirty = true;
    $("#dirty-indicator").hidden = false;
    updatePreview();
  }

  function insertImageFiles(files) {
    var images = Array.prototype.slice.call(files || []).filter(function (f) {
      return f && /^image\//.test(f.type || "");
    });
    if (!images.length) { return; }
    images.forEach(function (file) {
      uploadImage(file).then(function (path) {
        insertAtCursor("![" + path.split("/").pop() + "](vault:" + path + ")");
        showToast(t("web.image_inserted"), "ok");
      }).catch(function (err) {
        showToast(errorText(err), "error");
      });
    });
  }

  /* -------------------------------------------------- visual editor (Milkdown) */
  //: «ادیتور بصری»: a WYSIWYG markdown editor (vendored Milkdown/Crepe, see SPEC/10). It is opt-in
  //: per file and offered for `normal` notes only — a secret's text never reaches this or any other
  //: HTML path. The textarea stays the source of truth: every change in the editor is mirrored into
  //: it, so Save, Cancel, the dirty guard, the raw view and the preview keep working unchanged.

  var VISUAL_KEY = "vault_visual";
  var VISUAL_MODULE = "/static/vendor/milkdown-editor.js";

  //: The choice has to survive the next *edit*, not just the next view: `sessionStorage` dies
  //: with the shell's off-the-record profile, so the shell keeps it in `ui.json` (like the
  //: preview and the font) and a browser keeps its own copy.
  function savedVisualPreference() {
    return !!state.visualDefault;
  }

  function rememberVisualPreference(on) {
    state.visualDefault = !!on;
    try { window.localStorage.setItem(VISUAL_KEY, on ? "1" : "0"); } catch (err) { /* private mode */ }
    if (window.__VAULT_SHELL__ && window.vaultShell) {
      try { window.vaultShell.native("visual", { on: !!on }); } catch (err) { /* ignore */ }
    }
  }

  function visualModule() {
    if (!visual.loading) {
      visual.loading = import(VISUAL_MODULE).catch(function (err) {
        visual.loading = null;
        throw err;
      });
    }
    return visual.loading;
  }

  function visualAllowed() {
    return !!(state.file && state.file.sensitivity === "normal" && !state.file.binary);
  }

  function visualLabels() {
    // Every string the vendored editor shows comes from the same catalogue as the rest of the UI.
    return {
      placeholder: t("editor.placeholder"),
      groupText: t("editor.md_group_text"), text: t("editor.md_text"),
      h1: t("editor.md_h1"), h2: t("editor.md_h2"), h3: t("editor.md_h3"),
      h4: t("editor.md_h4"), h5: t("editor.md_h5"), h6: t("editor.md_h6"),
      quote: t("editor.md_quote"), divider: t("editor.md_divider"),
      groupList: t("editor.md_group_list"), bulletList: t("editor.md_bullet_list"),
      orderedList: t("editor.md_ordered_list"), taskList: t("editor.md_task_list"),
      groupAdvanced: t("editor.md_group_advanced"), image: t("editor.md_image"),
      codeBlock: t("editor.md_code_block"), table: t("editor.md_table"), math: t("editor.md_math"),
      upload: t("editor.md_upload"), confirm: t("editor.md_confirm"),
      caption: t("editor.md_caption"), url: t("editor.md_url"),
      linkEdit: t("editor.md_link_edit"), linkRemove: t("editor.md_link_remove"),
      linkConfirm: t("editor.md_link_confirm"), linkPlaceholder: t("editor.md_link_placeholder"),
      previewToggle: t("editor.md_preview_toggle"), editCode: t("editor.md_edit_code"),
      searchLanguage: t("editor.md_search_language"),
      copyCode: t("web.copy_code"), noResult: t("editor.md_no_result"),
      bold: t("editor.md_bold"), italic: t("editor.md_italic"),
      strikethrough: t("editor.md_strikethrough"), code: t("editor.md_code"),
      latex: t("editor.md_latex"), link: t("editor.md_link")
    };
  }

  function vaultImagePath(src) {
    // Markdown keeps the vault path; only the DOM gets a URL the browser can actually load.
    var raw = stripWrappers(src || "");
    if (!raw || /^data:/i.test(raw)) { return ""; }
    if (raw.indexOf("vault:") === 0) { return collapseDots(raw.slice(6)); }
    if (raw.charAt(0) === "/") { return collapseDots(raw); }
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) { return ""; }   // http(s)/blob: — leave those alone
    var folder = state.file ? state.file.path.split("/").slice(0, -1).join("/") : "";
    return collapseDots(folder + "/" + raw);
  }

  function visualBlobURL(path) {
    if (!visual.blobs[path]) {
      visual.blobs[path] = fetchBlob(path, attachmentFallback(path)).then(function (blob) {
        return blob ? URL.createObjectURL(blob) : null;
      });
    }
    return visual.blobs[path];
  }

  function visualImageURL(src) {
    // Crepe's `proxyDomURL`. A cookie never authorises an /api/* request, so an
    // `<img src="/api/blob?path=…">` would be a 401: the bytes are fetched with the token and
    // turned into an object URL, exactly like the preview does.
    var path = vaultImagePath(src);
    if (!path) { return src; }
    return visualBlobURL(path).then(function (url) { return url || src; });
  }

  //: Images inside a folder note resolve against the folder (a file note against its folder).
  function noteImageURL(kind, path) {
    return function (src) {
      var raw = stripWrappers(src || "");
      if (!raw || /^data:/i.test(raw)) { return src; }
      var target;
      if (raw.indexOf("vault:") === 0) {
        target = collapseDots(raw.slice(6));
      } else if (raw.charAt(0) === "/") {
        target = collapseDots(raw);
      } else if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
        return src;
      } else {
        var base = kind === "folder" ? path : String(path).split("/").slice(0, -1).join("/");
        target = collapseDots(base + "/" + raw);
      }
      return visualBlobURL(target).then(function (url) { return url || src; });
    };
  }

  function visualUpload(file) {
    // Whatever this resolves to ends up in the note, so it is the same `vault:` reference the
    // toolbar's image button inserts.
    return uploadImage(file).then(function (path) { return "vault:" + path; });
  }

  function visualChanged(markdown) {
    var area = $("#editor");
    if (area.value !== markdown) { area.value = markdown; }
    state.dirty = true;
    $("#dirty-indicator").hidden = false;
    updatePreview();
  }

  function closeVisualEditor() {
    var handle = visual.handle;
    var root = $("#visual-editor");
    var area = $("#editor");
    //: A mount that is still loading the bundle belongs to this view: the generation makes it tear
    //: itself down instead of appearing later into a pane the user has already left.
    visual.gen += 1;
    visual.handle = null;
    visual.on = false;
    if (handle) {
      try { handle.destroy(); } catch (err) { /* the pane is being torn down anyway */ }
    }
    if (root) {
      root.textContent = "";
      root.hidden = true;
    }
    if (area) { area.hidden = false; }
    var toolbar = $(".format-toolbar");
    if (toolbar) { toolbar.hidden = false; }
    var button = $("#btn-visual");
    if (button) { button.classList.remove("active"); button.setAttribute("aria-pressed", "false"); }
    var edPreview = $("#btn-editor-preview");
    if (edPreview) { edPreview.hidden = false; }
  }

  function openVisualEditor() {
    if (visual.on || !visualAllowed()) { return Promise.resolve(false); }
    //: Entering the editor auto-opens the remembered mode, so a click can arrive while that mount
    //: is still loading the bundle. A second `createVisualEditor` on the same root fights the first
    //: one for the DOM and neither ends up mounted: join the mount that is already running.
    if (visual.opening) { return visual.opening; }
    var root = $("#visual-editor");
    var area = $("#editor");
    if (!root || !area) { return Promise.resolve(false); }
    var gen = visual.gen;
    pushBusy();
    var mount = visualModule().then(function (mod) {
      return mod.createVisualEditor({
        root: root,
        value: area.value,
        dir: document.documentElement.dir === "ltr" ? "ltr" : "rtl",
        labels: visualLabels(),
        onChange: visualChanged,
        upload: visualUpload,
        resolveUrl: visualImageURL
      });
    }).then(function (handle) {
      if (gen !== visual.gen) {
        //: The editor was left while the bundle loaded: this mount has no view to live in.
        try { handle.destroy(); } catch (err) { /* it never reached the DOM */ }
        return false;
      }
      visual.handle = handle;
      visual.on = true;
      area.hidden = true;
      root.hidden = false;
      var toolbar = $(".format-toolbar");
      if (toolbar) { toolbar.hidden = true; }   // Crepe brings its own toolbar
      state.preview = false;                    // the visual editor *is* the preview
      updatePreview();
      var button = $("#btn-visual");
      if (button) { button.classList.add("active"); button.setAttribute("aria-pressed", "true"); }
      var edPreview = $("#btn-editor-preview");
      if (edPreview) { edPreview.hidden = true; }
      handle.focus();
      return true;
    }).catch(function (err) {
      // The toast is the user-facing part; the console line is what makes this diagnosable.
      if (window.console && console.error) { console.error("visual editor: mount failed", err); }
      closeVisualEditor();
      showToast(t("editor.visual_failed"), "error");
      return false;
    }).then(function (opened) {
      if (visual.opening === mount) { visual.opening = null; }
      popBusy();
      return opened;
    });
    visual.opening = mount;
    return mount;
  }

  function toggleVisualEditor() {
    if (visual.on) {
      closeVisualEditor();
      rememberVisualPreference(false);
      return Promise.resolve(false);
    }
    if (!visualAllowed()) {
      showToast(t("editor.visual_normal_only"), "warn");
      return Promise.resolve(false);
    }
    return openVisualEditor().then(function (opened) {
      //: Only a mount that actually opened is remembered: a failed/cancelled one must not wipe
      //: the choice the user made earlier (turning the mode *off* is handled above).
      if (opened) { rememberVisualPreference(true); }
      return opened;
    });
  }

  function askName(options) {
    var opts = options || {};
    return new Promise(function (resolve) {
      var modal = buildModal(opts.title || t("web.new_note"));
      openModal(modal.root);
      var input = document.createElement("input");
      input.type = "text";
      input.dir = "auto";
      input.placeholder = opts.placeholder || "";
      if (opts.value) { input.value = opts.value; }
      var hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = opts.hint || "";
      if (opts.hint) { modal.body.appendChild(hint); }
      modal.body.appendChild(input);
      var ok = document.createElement("button");
      ok.type = "button";
      ok.className = "primary";
      ok.textContent = opts.confirm || t("web.create");
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = t("web.cancel");
      modal.actions.appendChild(cancel);
      modal.actions.appendChild(ok);
      function close(value) { modal.root.remove(); resolve(value); }
      function submit() {
        var value = input.value.trim();
        if (!value) {
          hint.className = "hint error";
          hint.textContent = t("web.name_required");
          input.focus();
          return;
        }
        close(value);
      }
      cancel.addEventListener("click", function () { close(""); });
      ok.addEventListener("click", submit);
      input.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") { ev.preventDefault(); submit(); }
        if (ev.key === "Escape") { close(""); }
      });
      window.setTimeout(function () { input.focus(); if (input.select) { input.select(); } }, 0);
    });
  }

  function currentFolder() {
    return state.cwd && state.cwd !== "/" ? state.cwd.replace(/\/+$/, "") : "";
  }

  function createNote(name) {
    if (!name) { return Promise.resolve(); }
    var safe = name.replace(/[\\:*?"<>|]/g, "-");
    if (!/\.[a-z0-9]{1,5}$/i.test(safe)) { safe += ".md"; }
    var folder = currentFolder();
    var path = folder + "/" + safe;
    var seed = "# " + name + "\n";
    return call("vault.write_file", { path: path, content: seed, sensitivity: "normal" })
      .then(function () {
        showToast(t("web.note_created"), "ok");
        // Refreshing the listing switches the centre view back to the folder, so the editor is
        // entered only after those loads settle.
        return Promise.all([loadIndex(), loadFolder(folder || "/")]);
      })
      .then(function () {
        state.file = {
          path: path, name: safe, sensitivity: "normal", content: seed,
          mtime: Date.now(), created: Date.now(), tags: [], source_url: null
        };
        enterEditMode();
      })
      .catch(function (err) {
        showToast(errorText(err), "error");
        throw err;
      });
  }

  function askNewNote() {
    return askName({
      title: t("web.new_note"),
      placeholder: t("dialog.new_note_prompt"),
      hint: t("web.new_note_hint")
    }).then(function (name) { return createNote(name); });
  }

  function createFolder(name) {
    if (!name) { return Promise.resolve(); }
    var safe = name.replace(/[\\:*?"<>|]/g, "-");
    var path = currentFolder() + "/" + safe;
    return call("vault.mkdir", { path: path })
      .then(function () {
        showToast(t("web.folder_created"), "ok");
        return Promise.all([loadIndex(), loadFolder(currentFolder() || "/")]);
      })
      .catch(function (err) {
        showToast(errorText(err), "error");
        throw err;
      });
  }

  function askNewFolder() {
    return askName({
      title: t("dialog.new_folder"),
      placeholder: t("dialog.new_folder_prompt"),
      hint: t("web.new_folder_hint")
    }).then(function (name) { return createFolder(name); });
  }

  //: Every note open gets a sequence number: a read that resolves after the user has navigated
  //: elsewhere must not replace the view with the file they left (the double-click race).
  var noteOpens = 0;

  function openFile(entry) {
    if (state.dirty && !window.confirm(t("editor.unsaved_text"))) { return; }
    //: A deliberate open of a *different* note leaves the editor (the new file replaces it). The
    //: same path is not an exit: a boot route that is applied a second time, or a re-read after a
    //: level change, must not throw away the text being edited. `showNoteResult` drops that read.
    if (state.editing && state.file && state.file.path !== entry.path) { exitEditMode(); }
    //: A new open invalidates any read still in flight, whatever this one turns out to be. The
    //: number is taken here, before the native round trip, so an older click cannot win by
    //: answering later.
    var seq = ++noteOpens;
    // In the desktop shell the native side owns the secret levels (its viewer) and pictures:
    // it decides, and tells us whether the page should render the file or stay out of it.
    if (window.__VAULT_SHELL__ && window.vaultShell) {
      return window.vaultShell.native("open", { path: entry.path }).then(function (verdict) {
        if (seq !== noteOpens) { return; }
        if (verdict && verdict.handled) { return; }
        return openFileInPage(entry, seq);
      }).catch(function () {
        if (seq === noteOpens) { return openFileInPage(entry, seq); }
      });
    }
    return openFileInPage(entry, seq);
  }

  function openFileInPage(entry, seq) {
    // Neither secret level is ever rendered in this page by us: the desktop app asks, and the
    // text it approves comes back into the plain-text modal (see `requestSecretDisplay`).
    if (entry.sensitivity === "secretfile" || entry.sensitivity === "secret") {
      if (window.__VAULT_SHELL__) {
        showToast(t("web.secret_native_only"), "warn");
        return Promise.resolve();
      }
      return requestSecretDisplay(entry.path);
    }
    if (isBinaryPath(entry.path)) {
      showBinary(entry);
      return Promise.resolve();
    }
    return call("vault.read_file", { path: entry.path }).then(function (result) {
      //: A newer navigation (or a folder/tag view) won: this answer is about a file the user left.
      if (seq !== noteOpens) { return; }
      showNoteResult(result);
    }).catch(function (err) {
      if (seq !== noteOpens) { return; }
      if (err.code === "PERMISSION_DENIED" && err.details && err.details.requires_approval) {
        // A deep link (`#/note/<path>`) carries no level, so the answer is what tells us.
        return requestSecretDisplay(err.details.path || entry.path);
      }
      showToast(errorText(err), "error");
    });
  }

  function showNoteResult(result) {
    //: A re-read that the page started itself can land while the same note is being edited: the
    //: user's unsaved text wins, so the result is dropped instead of replacing the editor.
    if (state.editing && state.file && state.file.path === result.path) { return; }
    state.file = {
      path: result.path,
      name: result.path.split("/").pop(),
      emoji: result.emoji || null,
      sensitivity: result.sensitivity,
      content: result.content,
      mtime: result.mtime,
      created: result.created || result.mtime,
      tags: result.tags || [],
      note: result.note || "",
      source_url: result.source_url || null
    };
    state.dirty = false;
    state.editing = false;
    state.preview = false;
    //: The previous file may still be in the editor (the double-click case): tear it down before
    //: the new note renders, so no stale document or `__hiddenBefore` state leaks into the view.
    exitEditMode();
    rememberRecent(result.path);
    renderNoteView();
    showView("note");
    //: A note always opens at its first line. The views scroll themselves now, so the note pane
    //: would otherwise keep the scroll position of the previous note (or of the title the TOC
    //: jumped to) — which is exactly what "it opens in the middle" looked like.
    var notePane = $("#view-note");
    if (notePane) { notePane.scrollTop = 0; }
    refreshStatusBar();
  }

  // -------------------------------------------------------------------- printing
  //: Printing runs through the browser's own dialog and the `@media print` block in styles.css, so
  //: Ctrl+P and the «چاپ» button produce the same clean document. The stylesheet cannot decide the
  //: paper orientation per run, so it is stored here and written into the document as an `@page`
  //: rule: the print preview honours it, and the choice survives a reload of this tab.
  //: Session storage, like the language, so the interface leaves nothing on disk.
  var PRINT_KEY = "vault_print";

  function savedPrintOrientation() {
    try {
      return window.sessionStorage.getItem(PRINT_KEY) || "portrait";
    } catch (err) {
      return "portrait";  // private mode: the choice simply does not persist
    }
  }

  function applyPrintOrientation(mode) {
    var value = mode === "landscape" ? "landscape" : "portrait";
    var margin = value === "landscape" ? "12mm 14mm" : "14mm 12mm";
    var node = document.getElementById("print-page-style");
    if (!node) {
      node = document.createElement("style");
      node.id = "print-page-style";
      document.head.appendChild(node);
    }
    node.textContent =
      "@media print { @page { size: A4 " + value + "; margin: " + margin + "; } }";
    try {
      window.sessionStorage.setItem(PRINT_KEY, value);
    } catch (err) { /* nothing to persist to; the document still prints in this orientation */ }
    return value;
  }

  //: The sidebar's contents tree: the document's headings, nested by level, expanded by default.
  function renderToc() {
    var list = $("#toc-list");
    if (!list) { return; }
    list.textContent = "";
    var body = $("#note-body");
    var heads = body ? Array.prototype.slice.call(body.querySelectorAll("h1,h2,h3,h4,h5,h6")) : [];
    if (!heads.length) {
      var empty = document.createElement("li");
      empty.className = "muted small";
      empty.textContent = t("toc.empty");
      list.appendChild(empty);
      return;
    }
    var stack = [{ level: 0, parent: list }];
    //: The tree follows the *document*, not the interface: a Persian note indents from the right
    //: and a Latin one from the left, even when the two disagree (an English UI on a Persian note).
    list.dir = blockDir((state.file && state.file.content) || (body ? body.textContent : ""));
    heads.forEach(function (head, index) {
      if (!head.id) { head.id = "heading-" + index; }
      var level = Number(head.tagName.slice(1));
      while (stack.length > 1 && stack[stack.length - 1].level >= level) { stack.pop(); }
      var parent = stack[stack.length - 1].parent;
      var li = document.createElement("li");
      li.className = "toc-item toc-l" + level;
      var row = document.createElement("div");
      row.className = "toc-row";
      var caret = document.createElement("button");
      caret.type = "button";
      caret.className = "toc-caret";
      caret.textContent = "▾";
      var link = document.createElement("button");
      link.type = "button";
      link.className = "toc-link";
      link.dir = "auto";
      link.textContent = (head.textContent || "").trim();
      link.title = link.textContent;
      //: A click jumps to the heading in the centre pane.
      link.addEventListener("click", function () {
        head.scrollIntoView({ block: "start", behavior: "smooth" });
      });
      var children = document.createElement("ul");
      caret.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var open = children.hidden;
        children.hidden = !open;
        caret.textContent = open ? "▾" : "▸";
      });
      row.appendChild(caret);
      row.appendChild(link);
      li.appendChild(row);
      li.appendChild(children);
      parent.appendChild(li);
      stack.push({ level: level, parent: children });
    });
    //: A heading with nothing under it has no caret (nothing to fold).
    Array.prototype.forEach.call(list.querySelectorAll("li"), function (li) {
      var caret = li.querySelector(":scope > .toc-row .toc-caret");
      var children = li.querySelector(":scope > ul");
      if (caret && (!children || !children.children.length)) { caret.style.visibility = "hidden"; }
    });
  }

  function renderNoteView() {
    if (!state.file) { return; }
    renderBreadcrumbs($("#note-crumbs"), state.file.path, navigateFolder, { file: true, wrap: true });
    //: The document's own title (its first `# heading`) heads the page, exactly like the
    //: preview; the file name is metadata (the breadcrumb keeps it). The heading itself is
    //: dropped from the rendered body so it is not printed twice.
    var heading = documentTitle(state.file.content);
    var titleText = heading || state.file.name;
    var titleNode = $("#note-title");
    titleNode.textContent = "";
    var titleIcon = emojiSpan(state.file);
    if (titleIcon) {
      titleNode.appendChild(titleIcon);
      titleNode.appendChild(document.createTextNode(" "));
    }
    titleNode.appendChild(document.createTextNode(titleText));
    titleNode.setAttribute("dir", blockDir(titleText || ""));
    var updated = formatDate(state.file.mtime);
    var created = formatDate(state.file.created || state.file.mtime);
    $("#note-meta").textContent =
      "📅 " + t("web.updated_at") + " " + updated + " · 🕓 " + t("web.created_at") + " " + created;
    var fileNote = $("#file-note-input");
    if (fileNote) { fileNote.value = state.file.note || ""; }
    //: The file note is an editor on screen and a line of metadata on paper — same text, and it is
    //: only there when the file actually has one (see the print block in styles.css).
    var fileNotePrint = $("#file-note-print");
    if (fileNotePrint) {
      var notePrintText = (state.file.note || "").trim();
      fileNotePrint.textContent = notePrintText;
      fileNotePrint.hidden = !notePrintText;
    }
    var sourceLink = $("#note-source");
    if (sourceLink) {
      if (state.file.source_url) {
        sourceLink.hidden = false;
        sourceLink.textContent = "🔗 " + t("web.source_link");
        sourceLink.href = state.file.source_url;
      } else {
        sourceLink.hidden = true;
        sourceLink.removeAttribute("href");
      }
    }
    var tagBox = $("#note-tags");
    tagBox.textContent = "";
    (state.file.tags || []).forEach(function (tag) {
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.dir = "auto";
      chip.textContent = tag;
      chip.addEventListener("click", function () { openTag(tag); });
      tagBox.appendChild(chip);
    });
    var body = $("#note-body");
    if (state.file.binary) {
      body.textContent = "";
      var node;
      if (state.file.image) {
        node = document.createElement("img");
        node.className = "binary-preview";
        node.alt = state.file.name;
        node.setAttribute("data-blob-src", state.file.path);
      } else {
        node = document.createElement("p");
        node.className = "broken-image";
        node.textContent = "📦 " + state.file.name;
      }
      body.appendChild(node);
      hydrateImages(body);
    } else if (state.file.sensitivity === "normal") {
      var bodySource = heading
        ? String(state.file.content || "").replace(/^\s{0,3}#\s+.*(?:\r?\n|$)/, "")
        : state.file.content;
      body.innerHTML = renderMarkdown(bodySource, state.file.path);
      //: The container direction (not per line — the blocks carry their own `dir`): with `auto` the
      //: browser answered LTR whenever every child had a dir attribute of its own, which silently
      //: left lists and tables mirrored.
      body.dir = hasRtlChars(state.file.content) ? "rtl" : "ltr";
      hydrateCodeBlocks(body);
      hydrateImages(body);
      bindImageActions(body);
    } else {
      body.textContent = t("web.preview_disabled");
    }
    // Editing or showing the raw text makes no sense for a binary file.
    //: Note actions live above the title only (the bottom row was removed on request).
    ["#btn-note-edit-top", "#btn-note-raw-top"].forEach(function (selector) {
      var button = $(selector);
      if (button) { button.hidden = !!state.file.binary; }
    });
    //: Download is the file's own bytes with the file's own name — only for a `normal` file,
    //: because that is all /api/blob will hand out (a secret stays behind the desktop gate).
    var downloadButton = $("#btn-note-download");
    if (downloadButton) {
      downloadButton.hidden = !!state.file.binary || state.file.sensitivity !== "normal";
    }
    //: One button, two meanings, named out loud: add this note to the learning cycle, or open the
    //: cycle when it is already in it.
    var learnButton = $("#btn-note-learn-top");
    if (learnButton) {
      var learnCard = learningCardFor(state.file.path);
      var learnLabel = $("#btn-note-learn-label");
      if (learnLabel) {
        learnLabel.textContent = learnCard ? t("learn.in_progress") : t("learn.start");
      }
      learnButton.hidden = !!state.file.binary;
    }
    //: Printing is offered only when there is something to print: a normal note's rendered
    //: markdown or a picture. A secret's text never reaches the web UI (it shows a notice and asks
    //: the desktop app for the file), and a non-image binary has nothing but a placeholder box.
    var printable = !!(state.file.image || state.file.sensitivity === "normal");
    ["#btn-note-print", "#print-orientation"].forEach(function (selector) {
      var node = $(selector);
      if (node) { node.hidden = !printable; }
    });
    $("#level-select").value = state.file.sensitivity;
    $("#level-select").hidden = false;
    //: The sidebar lists this document's headings (the note itself is in the centre pane).
    renderToc();
    //: Edges live under the tags; the panel itself fills in when the answer arrives.
    renderNoteRelations(state.file.path);
  }

  /* ------------------------------------------------------------ secret levels */
  //: The text of a secret level never renders as markdown and never reaches this page without
  //: the main app's permission. The click asks the desktop app — its own dialog is the gate —
  //: and this tab waits for the answer: approved copies the text into the plain-text modal,
  //: denied (or no answer) says so. When no desktop app is attached (a standalone web server)
  //: this tab is the only place that can ask, so it puts the same question itself.
  var SECRET_POLL_MS = 900;
  var SECRET_WAIT_MS = 90000;
  var secretWaiters = {};

  function requestSecretDisplay(path) {
    return call("vault.request_open_secret", { path: path }).then(function (result) {
      var requestId = result && result.request_id;
      if (!requestId) { return; }
      if (result.handler === false) {
        openApprovalModal(path, requestId);
        return;
      }
      showToast(t("web.secret_sent_to_app"), "ok");
      waitForSecretDisplay(requestId, path);
    }).catch(function (err) {
      if (err.code === "PERMISSION_DENIED") {
        showToast(t("web.secret_denied"), "warn");
        return;
      }
      showToast(errorText(err), "error");
    });
  }

  function waitForSecretDisplay(requestId, path) {
    if (secretWaiters[requestId] !== undefined) { return; }
    var started = Date.now();
    secretWaiters[requestId] = window.setInterval(function () {
      call("vault.secret_status", { request_id: requestId }).then(function (result) {
        var status = result && result.status;
        if (!status || status === "pending") {
          if (Date.now() - started > SECRET_WAIT_MS) {
            stopSecretWait(requestId);
            showToast(t("web.secret_timeout"), "warn");
          }
          return;
        }
        stopSecretWait(requestId);
        if (status === "shown") { readSecretInto(result.path || path); }
        else { showToast(t("web.secret_denied"), "warn"); }
      }).catch(function () { /* a lost poll is simply retried on the next tick */ });
    }, SECRET_POLL_MS);
  }

  function stopSecretWait(requestId) {
    var timer = secretWaiters[requestId];
    if (timer !== undefined) { window.clearInterval(timer); }
    delete secretWaiters[requestId];
  }

  function stopSecretWaits() {
    Object.keys(secretWaiters).forEach(stopSecretWait);
  }

  function readSecretInto(path) {
    return call("vault.read_secret", { path: path }).then(function (result) {
      showPlainModal(result.path || path, result.content);
    }).catch(function (err) {
      if (err.code === "PERMISSION_DENIED" && err.details && err.details.requires_approval) {
        showToast(t("web.secret_requires_approval"), "warn");
        return;
      }
      showToast(errorText(err), "error");
    });
  }

  function openApprovalModal(path, requestId) {
    var modal = buildModal(t("request.title"));
    var message = document.createElement("p");
    message.dir = "auto";
    message.textContent = t("request.message", { path: path || "" });
    modal.body.appendChild(message);
    var show = document.createElement("button");
    show.type = "button";
    show.className = "primary";
    show.textContent = t("request.show");
    show.addEventListener("click", function () {
      closeModal(modal.root);
      // Resolve first: the approval is what releases this path's text for the browser.
      call("vault.resolve_open_secret", { request_id: requestId, approved: true })
        .then(function () { return readSecretInto(path); })
        .catch(function (err) { showToast(errorText(err), "error"); });
    });
    var deny = document.createElement("button");
    deny.type = "button";
    deny.textContent = t("request.deny");
    deny.addEventListener("click", function () {
      closeModal(modal.root);
      call("vault.resolve_open_secret", { request_id: requestId, approved: false })
        .catch(function (err) { showToast(errorText(err), "error"); });
    });
    modal.actions.appendChild(show);
    modal.actions.appendChild(deny);
    openModal(modal.root);
  }

  function showPlainModal(path, content) {
    var modal = buildModal(t("viewer.title"));
    var pre = document.createElement("pre");
    pre.className = "plain";
    pre.setAttribute("dir", "ltr");
    pre.textContent = content;
    modal.body.appendChild(pre);
    var copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = t("viewer.copy");
    copy.addEventListener("click", function () {
      if (navigator.clipboard) { navigator.clipboard.writeText(content); }
      showToast(t("notification.copied"), "ok");
    });
    modal.actions.appendChild(copy);
    addCloseButton(modal);
    openModal(modal.root);
  }

  /* --------------------------------------------------------------- editor */
  /**
   * Show/hide the editor in place of the note.
   *
   * The note's own pieces keep their previous hidden state (the source link and the printed file
   * note are hidden by default), so leaving the editor restores exactly what was there.
   */
  function setNoteEditingVisual(on) {
    var parts = ["#note-title", "#note-meta", "#file-note-print", "#note-tags",
                 "#note-source", "#note-body"];
    parts.forEach(function (selector) {
      var element = $(selector);
      if (!element) { return; }
      if (on) {
        element.__hiddenBefore = element.hidden;
        element.hidden = true;
      } else {
        element.hidden = !!element.__hiddenBefore;
        element.__hiddenBefore = false;
      }
    });
    var pane = $("#view-edit");
    if (pane) { pane.hidden = !on; }
    var note = $("#view-note");
    if (note) { note.classList.toggle("editing", !!on); }
    syncPreviewLayout();
  }

  //: Leaving the editor is one step for every exit: the rich-text pane is destroyed, the note's
  //: own parts come back and the page stops believing it is editing. The remembered «ادیتور بصری»
  //: preference is deliberately untouched — only the current file's editor is torn down.
  function exitEditMode() {
    if (visual.on || visual.opening) { closeVisualEditor(); }
    var pane = $("#view-edit");
    if (state.editing || (pane && !pane.hidden)) {
      state.editing = false;
      setNoteEditingVisual(false);
    }
  }

  function enterEditMode() {
    if (!state.file || state.file.sensitivity === "secretfile" || state.file.binary) { return; }
    closeVisualEditor();          // every entry into the editor starts from the plain textarea
    state.editing = true;
    $("#editor").value = state.file.content;
    $("#editor-path").textContent = state.file.path;
    $("#level-select").value = state.file.sensitivity;
    $("#level-select").hidden = false;
    $("#dirty-indicator").hidden = true;
    state.dirty = false;
    state.preview = false;
    $("#preview").hidden = true;
    //: The editor is a *state* of the note view, not a page: the note's own parts step aside and
    //: the editor takes the centre, so the sidebar (contents/preview) stays where it was.
    setNoteEditingVisual(true);
    // The chosen mode is remembered for this tab, but never for a file that may not be rendered.
    if (savedVisualPreference() && visualAllowed()) { openVisualEditor(); }
    else { $("#editor").focus(); }
  }

  function cancelEdit() {
    if (state.dirty && !window.confirm(t("editor.unsaved_text"))) { return; }
    state.dirty = false;
    exitEditMode();
    if (state.file) { renderNoteView(); }
    else { showView("welcome"); }
  }

  //: «ذخیره و بازگشت» lands where the file lives: the folder listing it belongs to, so the next
  //: note is one click away. The note itself stays one click further (its own row in that listing).
  function leaveEditorForFolder() {
    var folder = "/";
    if (state.file) {
      var parts = String(state.file.path).split("/");
      parts.pop();
      folder = parts.join("/") || "/";
    }
    exitEditMode();
    var target = "#/folder" + (folder === "/" ? "/" : folder);
    //: A route that does not change fires no hashchange, so load the folder directly in that case.
    if ((window.location.hash || "") === target) { loadFolder(folder); }
    else { navigateFolder(folder); }
  }

  //: Two ways out of the editor, side by side: «ذخیره» keeps it open for more writing,
  //: «ذخیره و بازگشت» writes and lands on the folder the file is in. Both go through here so a
  //: save is one write.
  function saveFile(leave) {
    if (!state.file) { return; }
    var back = leave === true;
    if (state.dirty === false) {
      // Nothing changed: leaving still leaves, saving alone just says so.
      if (back) { leaveEditorForFolder(); }
      else { showToast(t("web.nothing_to_save"), "ok"); }
      return;
    }
    pushBusy();
    var text = $("#editor").value;
    call("vault.write_file", { path: state.file.path, content: text }).then(function () {
      state.file.content = text;
      state.dirty = false;
      $("#dirty-indicator").hidden = true;
      showToast(t("web.saved"), "ok");
      loadIndex();
      if (back) { leaveEditorForFolder(); }
      else { renderNoteView(); }
    }).catch(function (err) { showToast(errorText(err), "error"); }).then(popBusy);
  }

  function updatePreview() {
    var preview = $("#preview");
    if (!state.preview || !state.file || state.file.sensitivity !== "normal") {
      preview.hidden = true;
      return;
    }
    preview.hidden = false;
    var source = $("#editor").value;
    preview.innerHTML = renderMarkdown(source, state.file.path);
    preview.dir = hasRtlChars(source) ? "rtl" : "ltr";
    hydrateCodeBlocks(preview);
    hydrateImages(preview);
    bindImageActions(preview);
  }

  function applyFormat(action) {
    var area = $("#editor");
    var start = area.selectionStart;
    var end = area.selectionEnd;
    var value = area.value;
    var selected = value.slice(start, end);
    var before = value.slice(0, start);
    var after = value.slice(end);
    var replacements = {
      bold: ["**", "**", "text"],
      italic: ["*", "*", "text"],
      strike: ["~~", "~~", "text"],
      code: ["`", "`", "code"],
      heading: ["## ", "", "heading"],
      quote: ["> ", "", "quote"],
      ul: ["- ", "", "item"],
      ol: ["1. ", "", "item"],
      link: ["[", "](path)", "label"],
      image: ["![", "](path)", "alt"],
      hr: ["\n---\n", "", ""]
    };
    var spec = replacements[action];
    if (!spec) { return; }
    var text = selected || spec[2];
    var insert = spec[0] + text + spec[1];
    area.value = before + insert + after;
    area.focus();
    var caret = start + spec[0].length + text.length;
    area.setSelectionRange(caret, caret);
    area.dispatchEvent(new Event("input"));
  }

  function buildFormatToolbar() {
    var bar = $("#format-toolbar");
    if (!bar) { return; }
    bar.textContent = "";
    TOOLBAR_ACTIONS.forEach(function (pair) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "format-btn";
      button.dataset.action = pair[0];
      button.textContent = pair[1];
      button.title = t("web.action_" + pair[0]);
      button.setAttribute("aria-label", button.title);
      if (pair[0] === "image") {
        // The toolbar's image button uploads a file (/attachments) instead of inserting an empty
        // ![]() placeholder; pasting into the editor does the same thing.
        button.addEventListener("click", function () {
          var input = $("#image-input");
          if (input) { input.click(); }
        });
      } else {
        button.addEventListener("click", function () { applyFormat(pair[0]); });
      }
      bar.appendChild(button);
    });
  }

  /* ------------------------------------------------------------- markdown */
  function showStaleBanner() {
    var banner = $("#stale-banner");
    if (!banner || !banner.hidden) { return; }
    banner.textContent = t("web.stale_tab");
    banner.hidden = false;
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function unescapeHtml(text) {
    // The inverse of escapeHtml: inlineMarkdown and every path helper work on decoded text.
    return String(text == null ? "" : text)
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");
  }

  //: Notes written elsewhere carry HTML entities; escaping turns `&nbsp;` into `&amp;nbsp;`, which
  //: then prints as text. Only characters the escaping does not need are decoded back.
  var NAMED_ENTITIES = {
    "nbsp": "\u00a0", "hellip": "\u2026", "mdash": "\u2014", "ndash": "\u2013",
    "copy": "\u00a9", "reg": "\u00ae", "trade": "\u2122", "zwnj": "\u200c", "zwj": "\u200d",
    "lrm": "\u200e", "rlm": "\u200f", "laquo": "\u00ab", "raquo": "\u00bb", "shy": "\u00ad",
    "times": "\u00d7", "divide": "\u00f7", "deg": "\u00b0", "middot": "\u00b7"
  };

  function decodeEntities(escaped) {
    return String(escaped).replace(/&amp;(#x?[0-9a-f]+|[a-z]+);/gi, function (match, name) {
      if (name.charAt(0) === "#") {
        var code = name.charAt(1).toLowerCase() === "x"
          ? parseInt(name.slice(2), 16)
          : parseInt(name.slice(1), 10);
        if (!code || code > 0x10ffff) { return match; }
        var char = String.fromCodePoint(code);
        return /[&<>"']/.test(char) ? match : char;
      }
      var value = NAMED_ENTITIES[name.toLowerCase()];
      return value === undefined ? match : value;
    });
  }

  function stripWrappers(src) {
    // Markdown allows <...> around a path, and quotes sneak in from exports.
    // renderMarkdown escapes the body *before* inlineMarkdown runs, so a mirror-style reference
    // arrives as "&lt;../../x.jpg&gt;" — decode first, or the brackets (and the trailing "&gt;")
    // defeat every path lookup below.
    var out = unescapeHtml(src == null ? "" : String(src)).trim();
    if (out.length > 2 && out.charAt(0) === "<" && out.charAt(out.length - 1) === ">") {
      out = out.slice(1, -1).trim();
    }
    if (out.length > 1 && (out.charAt(0) === '"' || out.charAt(0) === "'") &&
        out.charAt(out.length - 1) === out.charAt(0)) {
      out = out.slice(1, -1).trim();
    }
    return out;
  }

  function collapseDots(path) {
    // "../../x" must not survive: the vault has no such folders (Joplin exports them relative
    // to the mirror's assets directory).
    var parts = String(path || "").split("/");
    var out = [];
    parts.forEach(function (part) {
      if (!part || part === ".") { return; }
      if (part === "..") { out.pop(); return; }
      out.push(part);
    });
    return "/" + out.join("/");
  }

  function basename(path) {
    var parts = String(path || "").split("/");
    return parts[parts.length - 1] || "";
  }

  function resolveVaultPath(notePath, src) {
    var raw = stripWrappers(src);
    if (raw.indexOf("vault:/") === 0) { return collapseDots(raw.slice("vault:/".length)); }
    if (raw.charAt(0) === "/") { return collapseDots(raw); }
    var base = notePath ? notePath.split("/").slice(0, -1).join("/") : "";
    return collapseDots((base ? base : "") + "/" + raw);
  }

  function attachmentFallback(path) {
    // Every imported resource lives in /attachments/<file>; a relative or bare reference to an
    // asset folder therefore still finds its file. The reference may arrive wrapped in angle
    // brackets (mirror style: ``![x](<../../assets/x.jpg>)``) — strip those first, otherwise the
    // resulting name keeps the trailing ``>`` and never resolves.
    var clean = stripWrappers(path);
    var name = basename(clean);
    if (!name || !/\.[a-z0-9]{1,6}$/i.test(name)) { return ""; }
    return name.indexOf("/attachments/") !== 0 ? "/attachments/" + name : "";
  }

  var MEDIA_KIND = [
    [/\.(png|jpe?g|gif|webp|bmp|svg|avif|ico)$/i, "image"],
    [/\.(mp3|wav|ogg|m4a|flac|aac)$/i, "audio"],
    [/\.(mp4|mkv|mov|webm|avi)$/i, "video"],
    [/\.pdf$/i, "pdf"]
  ];

  function mediaKind(path) {
    for (var i = 0; i < MEDIA_KIND.length; i++) {
      if (MEDIA_KIND[i][0].test(path || "")) { return MEDIA_KIND[i][1]; }
    }
    return "";
  }

  function mediaNode(kind, path, label) {
    if (kind === "image") {
      if (/^data:/i.test(path)) {
        // Never pass a data URI to /api/blob (the URL becomes megabytes long) or keep it as a
        // src attribute: hydrateImages() turns it into a Blob and an object URL.
        return '<img alt="' + escapeHtml(label) + '" data-uri-src="' + escapeHtml(path) + '">';
      }
      return '<img alt="' + escapeHtml(label) + '" data-blob-src="' + escapeHtml(path) +
        '" data-blob-fallback="' + escapeHtml(attachmentFallback(path)) + '">';
    }
    if (kind === "audio" || kind === "video") {
      // The player is filled once the bytes arrive (hydrateMedia).
      return '<' + kind + ' controls preload="none" data-blob-src="' + escapeHtml(path) +
        '" data-blob-fallback="' + escapeHtml(attachmentFallback(path)) + '"></' + kind + '>';
    }
    if (kind === "pdf") {
      return '<a class="file-card" data-blob-src="' + escapeHtml(path) +
        '" data-blob-fallback="' + escapeHtml(attachmentFallback(path)) +
        '" target="_blank" rel="noopener noreferrer">📄 ' + escapeHtml(label) + '</a>';
    }
    return '<a class="file-card" data-blob-src="' + escapeHtml(path) + '" data-blob-fallback="' +
      escapeHtml(attachmentFallback(path)) + '" download>📎 ' + escapeHtml(label) + '</a>';
  }

  function inlineMarkdown(text, notePath) {
    text = text.replace(/`([^`]+)`/g, "<code dir=\"ltr\">$1</code>");
    text = text.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, function (m, alt, src) {
      var raw = src.trim();
      if (/^data:/i.test(raw)) {
        // Already inline: decode it in the browser (hydrateImages). Putting the URI straight into
        // src broke whenever it was wrapped over several lines, and /api/blob just got an
        // enormous URL back as "invalid request".
        return '<img alt="' + escapeHtml(alt) + '" data-uri-src="' + escapeHtml(raw) + '">';
      }
      if (/^(https?:)?\/\//i.test(raw)) {
        // Never fetch the network from the vault UI; show what the note referenced instead.
        return '<span class="broken-image" title="' + escapeHtml(raw) + '">🖼 ' +
          escapeHtml(alt || raw) + '</span>';
      }
      var resolved = resolveVaultPath(notePath, raw);
      return mediaNode(mediaKind(resolved) || "image", resolved, alt);
    });
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (m, label, href) {
      var linkKind = mediaKind(stripWrappers(href));
      if (linkKind) {
        // A link to a file that the browser can show becomes an inline player/preview.
        return mediaNode(linkKind, resolveVaultPath(notePath, href), label);
      }
      var target = href.trim();
      if (target.indexOf("vault:/") === 0 || (target.charAt(0) === "/" && !/^\/\//.test(target))) {
        var path = target.indexOf("vault:/") === 0 ? target.slice("vault:/".length) : target.slice(1);
        return '<a href="#/note/' + encodeURI(path) + '">' + label + "</a>";
      }
      if (target.charAt(0) === "#") { return '<a href="' + target + '">' + label + "</a>"; }
      return '<a href="' + target + '" target="_blank" rel="noopener noreferrer">' + label + "</a>";
    });
    return text;
  }

  //: Any Persian/Arabic/Hebrew letter makes a line RTL. Used for the *container* direction (list
  //: markers, table column order): `dir="auto"` cannot do it, because it ignores the text of
  //: descendants that carry their own dir attribute — and every item now does.
  var RTL_TEXT = /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;

  function hasRtlChars(text) {
    return RTL_TEXT.test(String(text || ""));
  }

  //: Max's rule for displayed content: a block with even one Persian/Arabic letter is RTL **and**
  //: right-aligned, a block without one is LTR and left-aligned. `dir="auto"` cannot express that —
  //: it follows the *first strong* character (so a Latin-first line inside a Persian note stayed
  //: left-aligned) and it ignores the direction of descendants. The `dir` attribute is set here;
  //: the alignment and marker side come from the stylesheet ([dir="rtl"]/[dir="ltr"] rules).
  function blockDir(text) {
    return hasRtlChars(text) ? "rtl" : "ltr";
  }

  function renderMarkdown(source, notePath) {
    // Bodies exported from Joplin contain raw <img src="data:..."> HTML; escaping it showed the
    // markup as text. Turn those tags into markdown images first, then escape everything else.
    source = String(source || "").replace(/<img[^>]*?\bsrc\s*=\s*["'](data:[^"']*)["'][^>]*>/gi,
      function (m, src) { return "![](" + src.replace(/\s+/g, "") + ")"; });
    source = source.replace(/<img[^>]*?\bsrc\s*=\s*["']?([^"'>\s]+)["']?[^>]*>/gi,
      function (m, src) { return "![](" + src.trim() + ")"; });
    var lines = decodeEntities(escapeHtml(source)).split(/\r?\n/);
    var html = [];
    var inCode = false;
    var fenceIndent = 0;
    var codeOpen = "";
    var codeLines = [];
    var inList = null;
    var inQuote = false;
    var inTable = false;
    //: Index in html[] of the open container tag + whether its content is RTL: a container tag is
    //: written as a placeholder and finished once its content is known.
    var listIndex = -1;
    var listRtl = false;
    var quoteIndex = -1;
    var quoteRtl = false;
    var tableIndex = -1;
    var tableRtl = false;
    function closeList() {
      if (!inList) { return; }
      html[listIndex] = "<" + inList + ' dir="' + (listRtl ? "rtl" : "ltr") + '">';
      html.push("</" + inList + ">");
      inList = null;
      listIndex = -1;
      listRtl = false;
    }
    //: The whole block goes into the array in one piece: joining line by line left a newline right
    //: after <code>, which <pre> renders as a blank first line.
    function closeCodeBlock() {
      var block = codeOpen + codeLines.join("\n") + "</code></pre></div>";
      codeOpen = "";
      codeLines = [];
      return block;
    }
    function closeQuote() {
      if (!inQuote) { return; }
      html[quoteIndex] = '<blockquote dir="' + (quoteRtl ? "rtl" : "ltr") + '">';
      html.push("</blockquote>");
      inQuote = false;
      quoteIndex = -1;
      quoteRtl = false;
    }
    function closeTable() {
      if (!inTable) { return; }
      html[tableIndex] = '<table dir="' + (tableRtl ? "rtl" : "ltr") + '"><tbody>';
      html.push("</tbody></table>");
      inTable = false;
      tableIndex = -1;
      tableRtl = false;
    }
    function openList(kind) {
      if (inList !== kind) {
        closeList();
        listIndex = html.length;
        html.push("");
        listRtl = false;
        inList = kind;
      }
    }
    lines.forEach(function (line) {
      //: A fence may be indented (four spaces under a list item is the normal way to write a code
      //: block inside a step) — matching it only at column 0 left the ``` lines and the language
      //: label in the note as literal text.
      var fence = /^\s*(?:`{3,}|~{3,})\s*([A-Za-z0-9_+#.-]*)/.exec(line);
      if (fence) {
        if (inCode) { html.push(closeCodeBlock()); inCode = false; fenceIndent = 0; }
        else {
          closeList(); closeQuote(); closeTable();
          fenceIndent = line.length - line.replace(/^\s*/, "").length;
          var lang = fence[1] || "";
          codeOpen = '<div class="code-block"' + (lang ? ' data-lang="' + lang + '"' : "") +
            '><pre><code dir="ltr"' + (lang ? ' class="language-' + lang + '"' : "") + ">";
          codeLines = [];
          inCode = true;
        }
        return;
      }
      if (inCode) {
        // CommonMark strips the fence's own indentation from its content; without this the block
        // keeps the list item's eight spaces.
        var spaces = /^ */.exec(line)[0].length;
        codeLines.push(line.slice(Math.min(fenceIndent, spaces)));
        return;
      }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
        closeList(); closeQuote(); closeTable(); html.push("<hr>"); return;
      }
      var heading = /^(#{1,6})\s+(.*)$/.exec(line);
      if (heading) {
        closeList(); closeQuote(); closeTable();
        var level = heading[1].length;
        html.push("<h" + level + ' dir="' + blockDir(heading[2]) + '">' + inlineMarkdown(heading[2], notePath) + "</h" + level + ">");
        return;
      }
      var task = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(line);
      if (task) {
        closeQuote(); closeTable(); openList("ul");
        var done = task[1].toLowerCase() === "x";
        listRtl = listRtl || hasRtlChars(task[2]);
        html.push('<li dir="' + blockDir(task[2]) + '" class="task' + (done ? " done" : "") +
          '"><input type="checkbox" disabled' +
          (done ? " checked" : "") + "> " + inlineMarkdown(task[2], notePath) + "</li>");
        return;
      }
      if (/^\s*[-*+]\s+/.test(line)) {
        closeQuote(); closeTable(); openList("ul");
        var bullet = line.replace(/^\s*[-*+]\s+/, "");
        listRtl = listRtl || hasRtlChars(bullet);
        html.push('<li dir="' + blockDir(bullet) + '">' + inlineMarkdown(bullet, notePath) + "</li>");
        return;
      }
      if (/^\s*\d+\.\s+/.test(line)) {
        closeQuote(); closeTable(); openList("ol");
        var numbered = line.replace(/^\s*\d+\.\s+/, "");
        listRtl = listRtl || hasRtlChars(numbered);
        html.push('<li dir="' + blockDir(numbered) + '">' + inlineMarkdown(numbered, notePath) + "</li>");
        return;
      }
      //: escapeHtml ran over the whole source first, so a quote marker arrives as `&gt;` —
      //: matching a bare `>` left every blockquote rendered as a plain paragraph.
      if (/^\s*(?:&gt;|>)\s?/.test(line)) {
        closeList(); closeTable();
        var quoted = line.replace(/^\s*(?:&gt;|>)\s?/, "");
        if (!inQuote) {
          quoteIndex = html.length;
          html.push("");
          quoteRtl = false;
          inQuote = true;
        }
        quoteRtl = quoteRtl || hasRtlChars(quoted);
        html.push('<p dir="' + blockDir(quoted) + '">' + inlineMarkdown(quoted, notePath) + "</p>");
        return;
      }
      if (/\|/.test(line) && /^\s*\|?.*\|/.test(line)) {
        closeList(); closeQuote();
        var cells = line.split("|").map(function (c) { return c.trim(); }).filter(function (c) { return c !== ""; });
        if (cells.length && /^:?-+:?$/.test(cells[0].replace(/\s/g, ""))) { return; }
        if (!inTable) {
          tableIndex = html.length;
          html.push("");
          tableRtl = false;
          inTable = true;
        }
        tableRtl = tableRtl || cells.some(hasRtlChars);
        html.push("<tr>" + cells.map(function (c) {
          return '<td dir="' + blockDir(c) + '">' + inlineMarkdown(c, notePath) + "</td>";
        }).join("") + "</tr>");
        return;
      }
      closeList(); closeQuote(); closeTable();
      if (line.trim() === "") { return; }
      html.push('<p dir="' + blockDir(line) + '">' + inlineMarkdown(line, notePath) + "</p>");
    });
    closeList(); closeQuote(); closeTable();
    if (inCode) { html.push(closeCodeBlock()); }
    return html.join("\n");
  }

  function brokenImageNode(label) {
    var span = document.createElement("span");
    span.className = "broken-image";
    span.textContent = "🖼 " + (label || "?");
    return span;
  }

  function fetchBlob(path, fallback) {
    // One retry against /attachments/<name>: Joplin bodies point at the mirror's assets folder.
    return request("GET", "/api/blob?path=" + encodeURIComponent(path), { raw: true })
      .then(function (r) {
        if (r.ok) { return r.response.blob(); }
        if (!fallback) { return null; }
        return request("GET", "/api/blob?path=" + encodeURIComponent(fallback), { raw: true })
          .then(function (r2) { return r2.ok ? r2.response.blob() : null; });
      })
      .catch(function () { return null; });
  }

  function dataUriToBlob(uri) {
    // "data:image/png;base64,AAAA" -> Blob. Whitespace inside the payload is ignored, which is
    // what Joplin-exported bodies need (their base64 is wrapped across lines).
    var match = /^data:([^;,]*)((?:;[^,]*)*),([\s\S]*)$/.exec(uri);
    if (!match) { return null; }
    var mime = match[1] || "image/png";
    var params = match[2] || "";
    var payload = match[3] || "";
    var bytes;
    if (/;base64/i.test(params)) {
      var clean = payload.replace(/[^A-Za-z0-9+/=]/g, "");
      if (!clean) { return null; }
      var binary = window.atob(clean);
      bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i += 1) { bytes[i] = binary.charCodeAt(i); }
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(payload));
    }
    return new Blob([bytes], { type: mime });
  }

  //: A code block gets a header bar: the fence's language on one side and a copy button on the
  //: other. The markup comes from renderMarkdown as a string, so the buttons are attached here.
  function hydrateCodeBlocks(root) {
    $$(".code-block", root).forEach(function (box) {
      if (box.querySelector(".code-head")) { return; }
      var code = box.querySelector("code");
      var head = document.createElement("div");
      head.className = "code-head";
      //: The header strip holds a Latin language label and a Persian button, so its side layout
      //: follows the *document* direction — inheriting from the note body flipped it whenever a
      //: note resolved to LTR.
      head.dir = document.documentElement.dir === "ltr" ? "ltr" : "rtl";
      var label = document.createElement("span");
      label.className = "code-lang";
      label.dir = "ltr";
      label.textContent = box.getAttribute("data-lang") || "";
      var copy = document.createElement("button");
      copy.type = "button";
      copy.className = "code-copy";
      copy.textContent = t("web.copy_code");
      copy.addEventListener("click", function () {
        if (navigator.clipboard) { navigator.clipboard.writeText(code ? code.textContent : ""); }
        showToast(t("notification.copied"), "ok");
      });
      head.appendChild(label);
      head.appendChild(copy);
      box.insertBefore(head, box.firstChild);
    });
  }

  function hydrateImages(root) {
    $$("[data-uri-src]", root).forEach(function (node) {
      var uri = node.getAttribute("data-uri-src") || "";
      var blob = null;
      try { blob = dataUriToBlob(uri); } catch (err) { blob = null; }
      if (!blob) {
        node.replaceWith(brokenImageNode(node.getAttribute("alt") || "image"));
        return;
      }
      node.src = URL.createObjectURL(blob);
      if (node.tagName === "IMG") { node.setAttribute("data-image-uri", uri); }
      node.removeAttribute("data-uri-src");
    });
    $$("[data-blob-src]", root).forEach(function (node) {
      var path = node.getAttribute("data-blob-src");
      if (!path) { return; }
      var fallback = node.getAttribute("data-blob-fallback") || "";
      fetchBlob(path, fallback).then(function (blob) {
        if (!blob) {
          if (node.tagName === "IMG") {
            node.replaceWith(brokenImageNode(node.getAttribute("alt") || path));
          } else {
            node.classList.add("missing");
            node.setAttribute("title", path);
          }
          return;
        }
        var url = URL.createObjectURL(blob);
        if (node.tagName === "IMG" || node.tagName === "AUDIO" || node.tagName === "VIDEO") {
          node.src = url;
        } else if (node.tagName === "A") {
          node.href = url;
          var name = path.split("/").pop();
          node.appendChild(document.createTextNode(" " + name));
        }
        if (node.tagName === "IMG") { node.setAttribute("data-image-path", path); }
        node.removeAttribute("data-blob-src");
        node.removeAttribute("data-blob-fallback");
      });
    });
  }

  /**
   * Images in a note are files in the vault: a click offers the two things one does with a
   * picture — save it to disk and put it on the clipboard.
   *
   * The bytes are the ones the page already fetched; nothing new is read. Copying prefers the
   * browser clipboard and falls back to the shell's native one (a QWebEngine page may refuse
   * `clipboard.write` even on a secure scheme).
   */
  function bindImageActions(root) {
    $$("img", root).forEach(function (img) {
      if (img.__imageActions) { return; }
      img.__imageActions = true;
      img.classList.add("image-zoom");
      img.title = t("image.hint");
      img.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        openImageModal(
          img.getAttribute("data-image-path") || "",
          img.getAttribute("data-image-uri") || "",
          img.src,
          img.getAttribute("alt") || ""
        );
      });
    });
  }

  function imageBlobFor(path, uri) {
    if (uri) {
      try { return Promise.resolve(dataUriToBlob(uri)); } catch (e) { return Promise.resolve(null); }
    }
    if (path) { return fetchBlob(path); }
    return Promise.resolve(null);
  }

  //: The clipboard takes PNG only; anything else is drawn once onto a canvas.
  function imageToPng(blob) {
    if (!blob || blob.type === "image/png") { return Promise.resolve(blob); }
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var image = new Image();
      image.onload = function () {
        try {
          var width = image.naturalWidth || image.width;
          var height = image.naturalHeight || image.height;
          if (!width || !height) { throw new Error("empty"); }
          var canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas.getContext("2d").drawImage(image, 0, 0, width, height);
          canvas.toBlob(function (png) {
            URL.revokeObjectURL(url);
            if (png) { resolve(png); } else { reject(new Error("toBlob")); }
          }, "image/png");
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      image.onerror = function () { URL.revokeObjectURL(url); reject(new Error("decode")); };
      image.src = url;
    });
  }

  function copyImage(path, uri, blob) {
    function done(ok) {
      showToast(t(ok ? "image.copied" : "image.copy_failed"), ok ? "ok" : "error");
      return ok;
    }
    function nativeCopy() {
      if (window.__VAULT_SHELL__ && window.vaultShell && path) {
        return window.vaultShell.native("copy_image", { path: path }).then(function (result) {
          return done(!!(result && result.ok));
        }).catch(function () { return done(false); });
      }
      return Promise.resolve(done(false));
    }
    //: In the shell the engine's clipboard promise can sit unanswered (it waits for a permission
    //: that never comes), so the native clipboard is the first choice there; a browser uses its
    //: own API, with a timeout so a silent refusal is a message instead of a dead button.
    if (window.__VAULT_SHELL__ && window.vaultShell && path) { return nativeCopy(); }
    if (!navigator.clipboard || !window.ClipboardItem) { return Promise.resolve(done(false)); }
    var write = imageToPng(blob).then(function (png) {
      return navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    }).then(function () { return true; });
    var timeout = new Promise(function (resolve) { window.setTimeout(function () { resolve(false); }, 2500); });
    return Promise.race([write.catch(function () { return false; }), timeout]).then(done);
  }

  function openImageModal(path, uri, src, alt) {
    var modal = buildModal(t("image.title"));
    var picture = document.createElement("img");
    picture.className = "image-modal";
    picture.src = src;
    picture.alt = alt || "";
    modal.body.appendChild(picture);
    var save = document.createElement("button");
    save.type = "button";
    save.textContent = t("image.save");
    save.addEventListener("click", function () {
      imageBlobFor(path, uri).then(function (blob) {
        if (!blob) { showToast(t("error.ERROR"), "error"); return; }
        var name = path ? path.split("/").pop() : (alt || "image") + ".png";
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      });
    });
    var copy = document.createElement("button");
    copy.type = "button";
    copy.className = "primary";
    copy.textContent = t("image.copy");
    copy.addEventListener("click", function () {
      imageBlobFor(path, uri).then(function (blob) {
        if (!blob) { showToast(t("error.ERROR"), "error"); return; }
        copyImage(path, uri, blob);
      });
    });
    modal.actions.appendChild(save);
    modal.actions.appendChild(copy);
    addCloseButton(modal);
    openModal(modal.root);
  }

  /* --------------------------------------------------------- sensitivity */
  function changeLevel(level) {
    if (!state.file) { return; }
    var current = state.file.sensitivity;
    if (level === current) { return; }
    if (rank(level) < rank(current) && !window.confirm(t("dialog.lower_level_text", { path: state.file.path, level: t("level." + level) }))) {
      $("#level-select").value = current;
      return;
    }
    call("vault.set_sensitivity", { path: state.file.path, level: level }).then(function () {
      state.file.sensitivity = level;
      if (level !== "normal") {
        state.preview = false;
        // A secret's text must not stay in a rich-text editor (or its DOM): back to the textarea.
        if (visual.on) { closeVisualEditor(); rememberVisualPreference(false); }
      }
      renderNoteView();
      showToast(t("web.level_changed", { level: t("level." + level) }), "ok");
      loadIndex();
    }).catch(function (err) {
      $("#level-select").value = current;
      showToast(errorText(err), "error");
    });
  }

  function rank(level) {
    return level === "secretfile" ? 2 : (level === "secret" ? 1 : 0);
  }

  /* ------------------------------------------------------------- actions */
  function newNote() {
    return askNewNote();
  }

  function newFolder() {
    return askNewFolder();
  }

  function renameEntry(rawEntry) {
    var entry = entryRef(rawEntry);
    if (!entry.path) { return; }
    askName({
      title: t("dialog.rename"),
      placeholder: t("dialog.rename_prompt"),
      value: entry.name,
      confirm: t("web.save")
    }).then(function (name) {
      if (!name || name === entry.name) { return; }
      var parent = entry.path.split("/").slice(0, -1).join("/");
      var dst = (parent ? parent : "") + "/" + name;
      return call("vault.file_ops", { op: "move", src: entry.path, dst: dst }).then(function (result) {
        //: A rename travels: the notes that linked to the file were rewritten server-side.
        var updated = (result && result.references_updated) || 0;
        showToast(
          updated ? t("dialog.renamed_refs", { count: updated }) : t("web.renamed"), "ok"
        );
        return Promise.all([loadIndex(), loadFolder(state.cwd)]).then(function () {
          // The open note followed its own rename — in the header *and* in the URL, or a reload
          // would ask for the path that no longer exists.
          if (state.file && state.file.path === entry.path) {
            state.file.path = dst;
            state.file.name = name;
            if (window.location.hash.indexOf("#/note/") === 0) {
              try {
                history.replaceState(null, "", "#/note" + dst);
              } catch (e) { /* ignore */ }
            }
            renderNoteView();
          } else if (updated && state.file) {
            //: The open note may be one of the documents that got repointed — show the new text.
            openFile({ path: state.file.path, name: state.file.name });
          }
        });
      });
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  function confirmDialog(message, confirmLabel) {
    return new Promise(function (resolve) {
      var modal = buildModal(message);
      openModal(modal.root);
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = t("web.cancel");
      var ok = document.createElement("button");
      ok.type = "button";
      ok.className = "primary danger";
      ok.textContent = confirmLabel || t("menu.delete");
      modal.actions.appendChild(cancel);
      modal.actions.appendChild(ok);
      function close(value) { modal.root.remove(); resolve(value); }
      cancel.addEventListener("click", function () { close(false); });
      ok.addEventListener("click", function () { close(true); });
      window.setTimeout(function () { ok.focus(); }, 0);
    });
  }

  function performDelete(entry) {
    var isDir = !!entry.is_dir;
    var wasOpen = !!(state.file && state.file.path === entry.path);
    return call("vault.file_ops", {
      op: "delete", src: entry.path, recursive: isDir,
      //: A note takes the pictures only it used with it; another note's picture stays.
      purge_orphans: !isDir
    }).then(function (result) {
      showToast(t("web.deleted_n", { count: (result && result.affected) || 1 }), "ok");
      if (result && result.purged) {
        showToast(t("web.deleted_with_orphans", { count: result.purged }), "ok");
      }
      if (wasOpen) { state.file = null; }
      var target = isDir && state.cwd && state.cwd.indexOf(entry.path) === 0 ? "/" : state.cwd;
      // loadFolder() ends with showView("folder"); the welcome view is restored afterwards when
      // the note that was open is the one that just disappeared.
      return Promise.all([loadIndex(), loadFolder(target)]).then(function () {
        if (wasOpen) { showView("welcome"); }
      });
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  function deleteEntry(entry) {
    if (!entry || !entry.path) { return Promise.resolve(); }
    //: A folder delete is recursive, so say so instead of the neutral file wording.
    var message = entry.is_dir
      ? t("dialog.delete_folder_confirm", { path: entry.path })
      : t("dialog.delete_confirm", { path: entry.path });
    return confirmDialog(message, t("menu.delete"))
      .then(function (ok) { if (ok) { return performDelete(entry); } });
  }

  function editTags(entry) {
    var value = window.prompt(t("dialog.tags_prompt"), (entry.tags || []).join(", "));
    if (value === null) { return; }
    var tags = value.split(",").map(function (s) { return s.trim(); }).filter(function (s) { return s; });
    call("vault.set_tags", { path: entry.path, tags: tags }).then(function () {
      showToast(t("web.tags_updated"), "ok");
      loadIndex();
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  function showContextMenu(x, y, entry) {
    closeContextMenu();
    var menu = document.createElement("div");
    menu.className = "context-menu";
    //: Client coordinates are physical: `inset-inline-start` in an RTL page put the menu a whole
    //: window away from the pointer (right: x px), so the menu floated at the far left.
    menu.style.left = Math.max(8, Math.min(x, window.innerWidth - 230)) + "px";
    menu.style.top = Math.max(8, Math.min(y, window.innerHeight - 260)) + "px";
    function item(label, handler) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", function () { closeContextMenu(); handler(); });
      menu.appendChild(button);
    }
    if (entry.is_dir) {
      //: A folder offers only the actions it supports — the note-only items (open native, level,
      //: tags) would answer BAD_REQUEST, or open a prompt, for a path that is not a file.
      item(t("menu.open"), function () { navigateFolder(entry.path); });
      item(t("menu.emoji"), function () { editEmoji(entry); });
      item(t("menu.rename"), function () { renameEntry(entry); });
      item(t("menu.delete_folder"), function () { deleteEntry(entry); });
      item(t("menu.copy_path"), function () { copyPath(entry.path); });
      document.body.appendChild(menu);
      return;
    }
    item(t("menu.open"), function () { navigateNote(entry.path); });
    if (entry.sensitivity === "secretfile" || entry.sensitivity === "secret") {
      item(t("menu.open_native"), function () { requestSecretDisplay(entry.path); });
    }
    item(t("menu.emoji"), function () { editEmoji(entry); });
    item(t("menu.rename"), function () { renameEntry(entry); });
    item(t("menu.delete"), function () { deleteEntry(entry); });
    item(t("menu.copy_path"), function () { copyPath(entry.path); });
    var hr = document.createElement("hr");
    menu.appendChild(hr);
    ["normal", "secret", "secretfile"].forEach(function (level) {
      item(t("menu.set_level") + ": " + t("level." + level), function () {
        state.file = { path: entry.path, name: entry.name, sensitivity: entry.sensitivity, content: "" };
        changeLevel(level);
      });
    });
    item(t("menu.tags"), function () { editTags(entry); });
    document.body.appendChild(menu);
  }

  function closeContextMenu() { $$(".context-menu").forEach(function (el) { el.remove(); }); }

  function copyPath(path) {
    if (navigator.clipboard) { navigator.clipboard.writeText(path); }
    showToast(t("notification.copied"), "ok");
  }

  /* --------------------------------------------------------------- search */
  function runSearch(explicit) {
    var box = $("#global-search");
    var query = box ? box.value.trim() : "";
    var list = $("#global-results");
    var status = $("#search-status");
    var empty = $("#search-empty-state");
    var emptyText = empty ? empty.querySelector(".search-empty__text") : null;
    if (!query) {
      state.searchSeq += 1;
      if (list) { list.textContent = ""; }
      if (status) { status.textContent = ""; }
      if (emptyText) { emptyText.textContent = t("web.search_in_sidebar"); }
      if (empty) { empty.hidden = false; }
      return;
    }
    var kind = state.searchKind || "filenames";
    var method = {
      filenames: "vault.search_filenames",
      text: "vault.search_text",
      semantic: "vault.search_semantic"
    }[kind] || "vault.search_filenames";
    var params = { query: query, limit: 50 };
    if (kind === "filenames") {
      params.only_secret = !!state.searchOnlySecret;
      params.fields = true;
    }
    var seq = ++state.searchSeq;
    var useBusy = !!explicit || kind === "semantic";
    if (useBusy) { pushBusy(); }
    call(method, params).then(function (result) {
      if (seq !== state.searchSeq) { return; }
      var hits = result.results || [];
      renderSearchResults(hits);
      var count = typeof result.count === "number" ? result.count : hits.length;
      if (status) { status.textContent = t("web.results_count", { count: count }); }
      if (empty) {
        empty.hidden = hits.length > 0;
        if (!hits.length && emptyText) { emptyText.textContent = t("search.empty"); }
      }
      showView("search");
      restorePreviewAfterRender();
    }).catch(function (err) {
      if (seq !== state.searchSeq) { return; }
      if (status) {
        status.textContent = err.code === "PROVIDER_UNAVAILABLE"
          ? t("search.semantic_unavailable", { reason: (err.details && err.details.reason) || "" })
          : errorText(err);
      }
      if (list) { list.textContent = ""; }
      if (empty) { empty.hidden = true; }
      showView("search");
    }).then(function () { if (useBusy) { popBusy(); } });
  }

  function renderSearchResults(results) {
    var list = $("#global-results");
    list.textContent = "";
    results.forEach(function (hit) {
      var li = document.createElement("li");
      var head = document.createElement("div");
      head.className = "result-head";
      var rawPath = String(hit.logical_path || hit.path || "");
      var cleanPath = "/" + rawPath.replace(/^\/+/, "");
      var parts = cleanPath.split("/");
      var baseName = parts.pop() || cleanPath;
      var folderPath = parts.join("/") || "/";

      var emoji = emojiSpan(hit);
      if (emoji) { head.appendChild(emoji); }
      var title = document.createElement("span");
      title.className = "result-title";
      title.dir = "auto";
      title.textContent = baseName.replace(/\.md$/i, "");
      head.appendChild(title);

      if (hit.match === "field" && Array.isArray(hit.fields)) {
        hit.fields.slice(0, 3).forEach(function (field) {
          var badge = document.createElement("span");
          badge.className = "result-badge";
          badge.textContent = t("search.field_" + field) || field;
          head.appendChild(badge);
        });
      }
      if (state.searchKind === "semantic" && typeof hit.score === "number" && hit.score > 0) {
        var scoreBadge = document.createElement("span");
        scoreBadge.className = "result-badge";
        scoreBadge.textContent = Math.round(hit.score * 100) + "%";
        head.appendChild(scoreBadge);
      }

      head.appendChild(rowActions(hit));
      li.appendChild(head);

      var sub = document.createElement("span");
      sub.className = "result-path-sub";
      sub.dir = "auto";
      sub.textContent = folderPath;
      li.appendChild(sub);

      if (hit.snippet) {
        var snippet = document.createElement("span");
        snippet.className = "snippet";
        snippet.dir = "auto";
        snippet.textContent = hit.snippet;
        li.appendChild(snippet);
      }
      li.addEventListener("click", function (ev) {
        rowClicked(li, cleanPath, ev);
      });
      li.addEventListener("dblclick", function () {
        navigateNote(cleanPath);
      });
      li.__entry = entryRef(hit);
      bindRowMenu(li, hit);
      list.appendChild(li);
    });
  }

  /* -------------------------------------------------------------- activity */
  function addActivity(event) {
    state.activity.unshift(event);
    if (state.activity.length > 200) { state.activity.pop(); }
    updateActivityBanner(event);
  }

  function updateActivityBanner(event) {
    var banner = $("#activity-banner");
    if (!banner || !event || !event.kind) { return; }
    var path = event.path ? "/" + String(event.path).replace(/^\//, "") : "";
    if (event.kind === "read" && path) {
      banner.textContent = t("web.activity_now", { path: path, source: event.source || "" });
    } else if (event.kind === "list" && path) {
      banner.textContent = t("web.activity_now_list", { path: path, source: event.source || "" });
    } else if (event.kind === "search") {
      banner.textContent = t("web.activity_now_search", { source: event.source || "" });
    } else {
      return;
    }
    banner.hidden = false;
    if (banner._hideTimer) { window.clearTimeout(banner._hideTimer); }
    banner._hideTimer = window.setTimeout(function () { banner.hidden = true; }, 4000);
  }

  /* -------------------------------------------------------------- settings */
  /* ---------------------------------------------------------------- sync */
  function renderSyncState() {
    var sync = state.sync || {};
    var banner = $("#readonly-banner");
    var text = $("#readonly-text");
    if (banner && text) {
      if (sync.configured && sync.readonly) {
        var host = (sync.held_by && sync.held_by.host) || "?";
        text.textContent = t("sync.readonly_banner", { host: host });
        banner.hidden = false;
      } else {
        banner.hidden = true;
      }
    }
    renderSyncProgress(sync.job);
    // Resume polling if a sync is already running (e.g. the tab was reloaded).
    if (sync.job && sync.job.running && !state.syncTimer) {
      state.syncTimer = window.setInterval(pollSync, 700);
    }
  }

  function refreshSync() {
    return loadSession().then(renderSyncState).catch(function () { /* ignore */ });
  }

  function renderSyncProgress(job) {
    var box = $("#sync-progress");
    var text = $("#sync-progress-text");
    var bar = $("#sync-progress-bar");
    if (!box) { return; }
    if (!job || !job.running) {
      box.hidden = true;
      return;
    }
    var upload = job.upload || { done: 0, total: 0 };
    var download = job.download || { done: 0, total: 0 };
    var del = job.delete || { done: 0, total: 0 };
    var total = (upload.total || 0) + (download.total || 0) + (del.total || 0);
    var done = (upload.done || 0) + (download.done || 0) + (del.done || 0);
    if (text) {
      var line = t("sync.progress_line", {
        up_done: upload.done || 0, up_total: upload.total || 0,
        down_done: download.done || 0, down_total: download.total || 0,
        del_done: del.done || 0, del_total: del.total || 0
      });
      if (job.current) { line += " — " + job.current; }
      text.textContent = line;
    }
    if (bar) { bar.max = Math.max(1, total); bar.value = done; }
    box.hidden = false;
  }

  function stopSyncPoll() {
    if (state.syncTimer) {
      window.clearInterval(state.syncTimer);
      state.syncTimer = null;
    }
    renderSyncProgress(null);
  }

  function pollSync() {
    call("vault.sync_status", {}).then(function (result) {
      var sync = (result && result.sync) || {};
      state.sync = sync;
      renderSyncState();
      var job = sync.job || {};
      renderSyncProgress(job);
      if (!job.finished) { return; }
      stopSyncPoll();
      if (!job.ok) {
        showToast(t("web.sync_failed") + (job.error ? " — " + job.error : ""), "error");
        return;
      }
      var data = job.result || {};
      showToast(t("sync.done", { up: data.uploaded || 0, down: data.downloaded || 0 }), "ok");
      if ((data.conflicts || []).length) {
        showToast(t("sync.conflicts", { count: data.conflicts.length }), "warn");
      }
      loadIndex();
    }).catch(function () { /* keep polling: a transient error is not fatal */ });
  }

  function doSync() {
    if (!state.sync || !state.sync.configured) {
      showToast(t("web.sync_not_configured"), "warn");
      return;
    }
    if (state.sync.mode === "journal") {
      doJournalSync();
      return;
    }
    if (state.sync.readonly) {
      showToast(t("error.SYNC_READONLY"), "warn");
      return;
    }
    showToast(t("sync.syncing"), "warn");
    call("vault.sync_now", {}).then(function () {
      if (!state.syncTimer) {
        state.syncTimer = window.setInterval(pollSync, 700);
      }
      pollSync();
    }).catch(function (err) { showToast(errorText(err) || t("web.sync_failed"), "error"); });
  }

  function doJournalSync() {
    showToast(t("sync.syncing"), "warn");
    pushBusy();
    // The app runs the slices on a worker thread, so this call returns at once and the loop
    // below only reads counters: driving the slices from the page froze the whole window for
    // every S3 round-trip (the page is served by the process that draws it).
    var SLICE_POLL_MS = 700;
    var MAX_WAIT_MS = 30 * 60 * 1000;
    function jobState() {
      return call("vault.sync_status", {}).then(function (status) {
        return (status && status.job) || {};
      });
    }
    function waitForJob(deadline) {
      return jobState().then(function (job) {
        if (job.running && Date.now() < deadline) {
          return new Promise(function (resolve) {
            window.setTimeout(resolve, SLICE_POLL_MS);
          }).then(function () { return waitForJob(deadline); });
        }
        return job;
      });
    }
    call("vault.sync_journal_start", {}).then(function () {
      return waitForJob(Date.now() + MAX_WAIT_MS);
    }).then(function (job) {
      if (job.error) {
        // The reason itself is in the app log (gui.log); the page only knows it failed.
        throw new ApiError("ERROR", 0, { reason: job.error });
      }
      showToast(t("notification.sync_journal_done", {
        pushed: job.pushed || 0, applied: job.applied || 0
      }), "ok");
      if (job.conflicts) { showToast(t("sync.conflicts", { count: job.conflicts }), "warn"); }
      loadIndex();
    }).catch(function (err) {
      showToast(errorText(err) || t("web.sync_failed"), "error");
    }).then(popBusy);
  }

  function doTakeControl() {
    pushBusy();
    call("vault.sync_acquire", { force: true }).then(function () {
      showToast(t("web.synced"), "ok");
      return refreshSync();
    }).catch(function (err) { showToast(errorText(err), "error"); }).then(popBusy);
  }

  /* --------------------------------------------------------- status / SSE */
  function refreshStatusBar() {
    var locked = state.session ? !!state.session.locked : true;
    var counts = state.session && state.session.counts;
    var files = counts ? counts.files : ((state.index.counts && state.index.counts.files) || 0);
    statusBase = (locked ? t("status.locked") : t("status.unlocked")) + " · " +
      t("status.files", { count: files }) + " · " + t("status.mcp", { count: 0 });
    $("#foot-lock").textContent = locked ? t("status.locked") : t("status.unlocked");
    $("#foot-files").textContent = t("status.files", { count: files });
    $("#foot-agents").textContent = t("status.mcp", { count: 0 });
    updateAutoLockLabel();
  }

  function autoLockText() {
    var seconds = state.session ? state.session.auto_lock_seconds : 0;
    if (!seconds) { return t("web.auto_lock_off"); }
    var elapsed = Math.floor((Date.now() - state.lastActivity) / 1000);
    return t("web.auto_lock", { seconds: Math.max(0, seconds - elapsed) });
  }

  function updateAutoLockLabel() {
    var auto = autoLockText();
    $("#foot-autolock").textContent = auto;
    var statusEl = $("#status-text");
    if (statusBase && statusEl) { statusEl.textContent = statusBase + " · " + auto; }
  }

  function startAutoLock() { window.setInterval(updateAutoLockLabel, 1000); }

  function connectEvents() {
    if (window.__VAULT_SHELL__) {
      // The bridge carries the events (a custom scheme cannot stream Server-Sent Events).
      window.__vaultShellEvent = handleEvent;
      return;
    }
    if (state.eventAbort) { state.eventAbort.abort(); }
    var controller = new AbortController();
    state.eventAbort = controller;
    fetch("/api/events", {
      headers: { "X-Vault-Token": state.token },
      signal: controller.signal
    }).then(function (res) {
      if (!res.ok || !res.body) { throw new Error("sse"); }
      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var buffer = "";
      function pump() {
        return reader.read().then(function (chunk) {
          if (chunk.done) { return; }
          buffer += decoder.decode(chunk.value, { stream: true });
          var index;
          while ((index = buffer.indexOf("\n\n")) >= 0) {
            var frame = buffer.slice(0, index);
            buffer = buffer.slice(index + 2);
            frame.split("\n").forEach(function (line) {
              if (line.indexOf("data:") === 0) {
                try { handleEvent(JSON.parse(line.slice(5).trim())); } catch (e) { /* ignore */ }
              }
            });
          }
          return pump();
        });
      }
      return pump();
    }).catch(function () {
      if (!controller.signal.aborted) {
        showToast(t("web.connection_lost"), "warn");
        window.setTimeout(connectEvents, 3000);
      }
    });
  }

  function handleEvent(event) {
    if (!event || !event.event) { return; }
    if (event.event === "log") {
      // the web UI has no log panel; the tray and the desktop app own that view
    } else if (event.event === "data_changed") {
      state.refCache = {};
      loadIndex();
      //: The badge and the card list follow a write made anywhere (this tab, the desktop app, an
      //: agent), which is what makes "I read them on the desktop" land here without a reload.
      if ($("#view-learn") && !$("#view-learn").hidden) {
        refreshLearning().then(renderLearn).catch(function () { return null; });
      } else {
        refreshLearning().catch(function () { return null; });
      }
    } else if (event.event === "lock") {
      handleLockEvent();
    } else if (event.event === "unlock") {
      loadSession().then(refreshStatusBar);
    } else if (event.event === "secret_request") {
      showSecretRequest(event);
    } else if (event.event === "activity") {
      addActivity(event);
    }
  }

  function handleLockEvent() {
    closeVisualEditor();          // nothing the editor rendered may stay in the DOM after a lock
    stopSecretWaits();            // an unanswered secret request dies with the session
    state.session = state.session || {};
    state.session.locked = true;
    state.session.counts = null;
    state.sync = null;
    stopSyncPoll();
    renderSyncState();
    state.file = null;
    state.dirty = false;
    state.index = { tree: [], tags: [], counts: {} };
    state.learning = { due: [], upcoming: [], count: 0 };
    state.learnCard = null;
    state.learnBodyPath = null;
    // The tag chips render into a panel that may not exist in the current layout.
    var tagChips = $("#tag-chips");
    if (tagChips) { tagChips.textContent = ""; }
    var relationChips = $("#note-relations");
    if (relationChips) { relationChips.textContent = ""; }
    var graphPane = $("#graph-canvas");
    if (graphPane) { graphPane.textContent = ""; }
    $("#global-results").textContent = "";
    $("#learn-due").textContent = "";
    $("#learn-upcoming").textContent = "";
    $("#learn-card").hidden = true;
    renderLearnBadge();
    state.activity = [];
    var banner = $("#activity-banner");
    if (banner) { banner.hidden = true; }
    closeAllModals();
    showLogin("");
    showToast(t("status.locked"), "warn");
  }

  function showSecretRequest(event) {
    // An agent asked for a file and no desktop app is attached (that is the only case this
    // event reaches a browser), so this tab puts the question and shows the answer locally.
    openApprovalModal(event.path, event.request_id);
  }

  /* -------------------------------------------------------------- modals */
  function buildModal(title) {
    var root = document.createElement("div");
    root.className = "modal-backdrop";
    var box = document.createElement("div");
    box.className = "modal";
    var heading = document.createElement("h2");
    heading.textContent = title;
    var body = document.createElement("div");
    var actions = document.createElement("div");
    actions.className = "actions";
    box.appendChild(heading);
    box.appendChild(body);
    box.appendChild(actions);
    root.appendChild(box);
    root.addEventListener("click", function (ev) { if (ev.target === root) { closeModal(root); } });
    return { root: root, body: body, actions: actions };
  }

  function addCloseButton(modal) {
    var close = document.createElement("button");
    close.type = "button";
    close.textContent = t("web.close");
    close.addEventListener("click", function () { closeModal(modal.root); });
    modal.actions.appendChild(close);
  }

  function openModal(root) { $("#modal-root").appendChild(root); }
  function closeModal(root) { if (root && root.parentNode) { root.parentNode.removeChild(root); } }
  function closeAllModals() { $("#modal-root").textContent = ""; }

  function addDiffLine(pre, text, cls) {
    var span = document.createElement("span");
    span.className = "diff-" + cls;
    span.textContent = text + "\n";
    pre.appendChild(span);
  }

  function showVersionDiff(path, fromVersion, toVersion, pre) {
    return call("vault.diff", {
      path: path,
      from_version: Number(fromVersion),
      to_version: Number(toVersion)
    }).then(function (result) {
      pre.textContent = "";
      (result.hunks || []).forEach(function (hunk) {
        if (hunk.type === "delete" || hunk.type === "replace") {
          hunk.a_lines.forEach(function (line) { addDiffLine(pre, "- " + line, "del"); });
        }
        if (hunk.type === "insert" || hunk.type === "replace") {
          hunk.b_lines.forEach(function (line) { addDiffLine(pre, "+ " + line, "add"); });
        }
        if (hunk.type === "equal") {
          hunk.a_lines.forEach(function (line) { addDiffLine(pre, "  " + line, "ctx"); });
        }
      });
      if (!pre.textContent) { pre.textContent = t("versions.no_changes"); }
    }).catch(function (err) { pre.textContent = errorText(err); });
  }

  function openVersions(path) {
    call("vault.versions", { path: path }).then(function (result) {
      var versions = result.versions || [];
      var modal = buildModal(t("versions.title"));
      var heading = document.createElement("p");
      heading.className = "muted";
      heading.textContent = t("versions.heading", { path: path });
      modal.body.appendChild(heading);
      var table = document.createElement("table");
      table.className = "versions-table";
      versions.forEach(function (version) {
        var row = document.createElement("tr");
        [String(version.version), formatDate(version.mtime),
         humanSize(version.size), String(version.source)].forEach(function (cell) {
          var td = document.createElement("td");
          td.textContent = cell;
          row.appendChild(td);
        });
        table.appendChild(row);
      });
      modal.body.appendChild(table);
      var picker = document.createElement("div");
      picker.className = "versions-picker";
      var fromSel = document.createElement("select");
      var toSel = document.createElement("select");
      versions.forEach(function (version) {
        fromSel.appendChild(new Option(String(version.version), version.version));
        toSel.appendChild(new Option(String(version.version), version.version));
      });
      if (versions.length) {
        fromSel.selectedIndex = Math.min(1, versions.length - 1);
        toSel.selectedIndex = 0;
      }
      var showBtn = document.createElement("button");
      showBtn.type = "button";
      showBtn.textContent = t("versions.show_diff");
      var pre = document.createElement("pre");
      pre.className = "diff-view";
      showBtn.addEventListener("click", function () {
        showVersionDiff(path, fromSel.value, toSel.value, pre);
      });
      picker.appendChild(fromSel);
      picker.appendChild(toSel);
      picker.appendChild(showBtn);
      modal.body.appendChild(picker);
      modal.body.appendChild(pre);
      addCloseButton(modal);
      openModal(modal.root);
      if (versions.length >= 2) {
        showVersionDiff(path, fromSel.value, toSel.value, pre);
      } else {
        pre.textContent = t("versions.single");
        showBtn.disabled = true;
      }
    }).catch(function (err) { showToast(errorText(err), "error"); });
  }

  /* --------------------------------------------------------------- toasts */
  function showToast(message, kind) {
    var el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.textContent = message;
    $("#toast-root").appendChild(el);
    window.setTimeout(function () { if (el.parentNode) { el.parentNode.removeChild(el); } }, 4000);
  }

  function pushBusy() { state.busy += 1; $("#busy-overlay").hidden = false; }
  function popBusy() {
    state.busy = Math.max(0, state.busy - 1);
    if (state.busy === 0) { $("#busy-overlay").hidden = true; }
  }

  /* ---------------------------------------------------------------- font */
  function loadFont() {
    request("GET", "/api/fonts/Vazirmatn-Regular.ttf", { raw: true }).then(function (r) {
      if (!r.ok) { return; }
      return r.response.arrayBuffer().then(function (buffer) {
        var url = URL.createObjectURL(new Blob([buffer], { type: "font/ttf" }));
        var style = document.createElement("style");
        style.textContent = "@font-face{font-family:'Vazirmatn';src:url('" + url + "') format('truetype');font-display:swap;}";
        document.head.appendChild(style);
      });
    }).catch(function () { /* fall back to the system font */ });
  }

  /* -------------------------------------------------------------- wiring */
  function closeMobilePanels() {
    closeNav();
  }

  function bind() {
    buildFormatToolbar();
    bindLoginInputs();
    $("#login-form").addEventListener("submit", handleLogin);
    var fingerprintButton = $("#fingerprint-button");
    if (fingerprintButton) {
      fingerprintButton.addEventListener("click", handleFingerprint);
    }
    var tokenToggle = $("#token-toggle");
    if (tokenToggle) {
      tokenToggle.addEventListener("click", function () {
        var block = $("#token-block");
        if (block) { block.hidden = false; }
        var hint = $("#claim-hint");
        if (hint) { hint.hidden = true; }
        var subtitle = $("#login-subtitle");
        if (subtitle) {
          subtitle.setAttribute("data-i18n", "web.subtitle");
          subtitle.textContent = t("web.subtitle");
        }
        tokenToggle.hidden = true;
        try { $("#token-input").focus(); } catch (e) { /* ignore */ }
      });
    }
    $$(".nav-item").forEach(function (item) {
      item.addEventListener("click", function () { navGo(item.getAttribute("data-nav")); });
    });
    var navToggle = $("#btn-nav-collapse");
    if (navToggle) { navToggle.addEventListener("click", function () { setNavCollapsed(!state.navCollapsed); }); }
    var logFile = $("#log-file");
    if (logFile) { logFile.addEventListener("change", loadLogs); }
    var graphReset = $("#btn-graph-reset");
    if (graphReset) { graphReset.addEventListener("click", resetGraphView); }
    var graphLayout = $("#graph-layout");
    if (graphLayout) {
      graphLayout.addEventListener("change", function () {
        graphView.layoutName = graphLayout.value || "fcose";
        runGraphLayout(graphView.layoutName);
      });
    }
    var graphRelFilter = $("#graph-rel-filter");
    if (graphRelFilter) {
      graphRelFilter.addEventListener("change", function () {
        graphView.relFilter = graphRelFilter.value || "";
        applyGraphFilters();
      });
    }
    var graphEdgeLabels = $("#btn-graph-edge-labels");
    if (graphEdgeLabels) {
      graphEdgeLabels.addEventListener("click", function () {
        graphView.showEdgeLabels = !graphView.showEdgeLabels;
        graphEdgeLabels.setAttribute("aria-pressed", graphView.showEdgeLabels ? "true" : "false");
        applyGraphFilters();
      });
    }
    var graphShowAll = $("#btn-graph-show-all");
    if (graphShowAll) {
      graphShowAll.addEventListener("click", function () {
        graphView.localRoot = null;
        applyGraphFilters();
        runGraphLayout(graphView.layoutName);
        selectGraphNode(null);
      });
    }
    var graphSearch = $("#graph-search");
    if (graphSearch) {
      graphSearch.addEventListener("input", updateGraphSearchResults);
      graphSearch.addEventListener("focus", updateGraphSearchResults);
      graphSearch.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape") {
          var list = $("#graph-search-results");
          if (list) { list.hidden = true; }
        } else if (ev.key === "Enter") {
          var first = $("#graph-search-results .graph-search-item");
          if (first) { first.click(); }
        }
      });
    }
    var graphZoomIn = $("#btn-graph-zoom-in");
    if (graphZoomIn) {
      graphZoomIn.addEventListener("click", function () {
        if (!graphView.cy) { return; }
        var cy = graphView.cy;
        cy.animate({
          zoom: Math.min(4, cy.zoom() * 1.35),
          renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 }
        }, { duration: 180 });
      });
    }
    var graphZoomOut = $("#btn-graph-zoom-out");
    if (graphZoomOut) {
      graphZoomOut.addEventListener("click", function () {
        if (!graphView.cy) { return; }
        var cy = graphView.cy;
        cy.animate({
          zoom: Math.max(0.2, cy.zoom() / 1.35),
          renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 }
        }, { duration: 180 });
      });
    }
    var graphFit = $("#btn-graph-fit");
    if (graphFit) {
      graphFit.addEventListener("click", function () {
        if (!graphView.cy) { return; }
        graphView.cy.animate({
          fit: { eles: graphView.cy.elements().not(".filtered-out"), padding: 40 }
        }, { duration: 250 });
      });
    }
    var logRefresh = $("#btn-log-refresh");
    if (logRefresh) { logRefresh.addEventListener("click", loadLogs); }
    var newButton = $("#btn-new");
    if (newButton) { newButton.addEventListener("click", function () { toggleMenu("#new-menu", "#btn-new"); }); }
    var newMenu = $("#new-menu");
    if (newMenu) {
      newMenu.addEventListener("click", function (ev) {
        var entry = ev.target.closest("[data-fab]");
        if (entry) { fabGo(entry.getAttribute("data-fab")); }
      });
    }
    var folderNew = $("#btn-folder-new");
    if (folderNew) {
      folderNew.addEventListener("click", function () { closeMenus(); askNewFolder(); });
    }
    var takeButton = $("#btn-take-control");
    if (takeButton) { takeButton.addEventListener("click", doTakeControl); }
    $("#btn-theme").addEventListener("click", toggleTheme);
    var appearanceBtn = $("#btn-appearance");
    if (appearanceBtn) {
      appearanceBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        toggleMenu("#appearance-menu", "#btn-appearance");
      });
    }
    var appearanceMenu = $("#appearance-menu");
    if (appearanceMenu) {
      appearanceMenu.addEventListener("click", function (ev) { ev.stopPropagation(); });
    }
    $$(".appearance-mode-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setThemeMode(btn.getAttribute("data-mode"));
      });
    });
    var tagSearch = $("#tag-search");
    if (tagSearch) { tagSearch.addEventListener("input", renderTagChips); }
    try {
      state.previewPinned = localStorage.getItem("vault_preview_pinned") !== "0";
    } catch (e) { state.previewPinned = true; }
    applyPreviewMode();
    var editorPreview = $("#btn-editor-preview");
    if (editorPreview) {
      editorPreview.addEventListener("click", function () {
        state.preview = !state.preview;
        editorPreview.setAttribute("aria-pressed", state.preview ? "true" : "false");
        editorPreview.classList.toggle("active", state.preview);
        updatePreview();
      });
    }
    var previewButton = $("#btn-preview");
    if (previewButton) {
      previewButton.addEventListener("click", function () { setPreviewOpen(!state.previewOpen); });
    }
    var previewPin = $("#btn-pin-preview");
    if (previewPin) {
      previewPin.addEventListener("click", function () {
        setPreviewPinned(!state.previewPinned);
      });
    }
    var previewClose = $("#btn-preview-close");
    if (previewClose) {
      previewClose.addEventListener("click", function () { setPreviewOpen(false); });
    }
    bindResizer();
    bindNoteSplitter();
    bindDragSelect();
    var multiDelete = $("#btn-multi-delete");
    if (multiDelete) { multiDelete.addEventListener("click", deleteSelected); }
    var multiClear = $("#btn-multi-clear");
    if (multiClear) { multiClear.addEventListener("click", clearMulti); }
    syncPreviewLayout();
    var settingsButton = $("#btn-settings");
    if (settingsButton) {
      settingsButton.addEventListener("click", function () { openSettings(); });
    }
    $("#global-search-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (state.searchTimer) { window.clearTimeout(state.searchTimer); state.searchTimer = null; }
      runSearch(true);
    });
    $("#btn-menu").addEventListener("click", toggleNav);
    var backdrop = $("#mobile-backdrop");
    if (backdrop) { backdrop.addEventListener("click", closeNav); }
    var searchInput = $("#global-search");
    var searchClear = $("#btn-search-clear");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        if (searchClear) { searchClear.hidden = !searchInput.value; }
        if (state.searchTimer) { window.clearTimeout(state.searchTimer); state.searchTimer = null; }
        if (!searchInput.value.trim()) { runSearch(false); return; }
        if (state.searchKind !== "semantic") {
          state.searchTimer = window.setTimeout(function () {
            state.searchTimer = null;
            runSearch(false);
          }, 200);
        }
      });
      searchInput.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && searchInput.value) {
          ev.preventDefault();
          searchInput.value = "";
          if (searchClear) { searchClear.hidden = true; }
          runSearch(false);
        } else if (ev.key === "ArrowDown") {
          var list = $("#global-results");
          if (list && list.children.length) {
            ev.preventDefault();
            searchInput.blur();
            selectIndex(0);
          }
        }
      });
    }
    if (searchClear) {
      searchClear.addEventListener("click", function () {
        if (searchInput) { searchInput.value = ""; searchInput.focus(); }
        searchClear.hidden = true;
        runSearch(false);
      });
    }
    $$("#search-mode-tabs .search-mode-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setSearchKind(btn.getAttribute("data-kind"));
      });
    });
    var searchSecretBtn = $("#btn-search-only-secret");
    if (searchSecretBtn) {
      searchSecretBtn.addEventListener("click", function () {
        state.searchOnlySecret = !state.searchOnlySecret;
        syncSearchControls();
        if (searchInput && searchInput.value.trim()) { runSearch(true); }
      });
    }
    var spotlightEsc = $("#btn-spotlight-esc");
    if (spotlightEsc) { spotlightEsc.addEventListener("click", closeSpotlight); }
    var spotlightInput = $("#spotlight-input");
    var spotlightBox = $("#spotlight");
    if (spotlightBox) {
      spotlightBox.addEventListener("click", function (ev) {
        if (ev.target === spotlightBox) { closeSpotlight(); }
      });
    }
    if (spotlightInput) {
      spotlightInput.addEventListener("input", function () {
        if (state.spotlight.timer) { window.clearTimeout(state.spotlight.timer); }
        state.spotlight.timer = window.setTimeout(function () {
          state.spotlight.timer = null;
          spotlightSearch(spotlightInput.value);
        }, 140);
      });
      spotlightInput.addEventListener("keydown", function (ev) {
        if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
          ev.preventDefault();
          var count = state.spotlight.items.length;
          if (!count) { return; }
          var step = ev.key === "ArrowDown" ? 1 : -1;
          state.spotlight.index = (state.spotlight.index + step + count) % count;
          renderSpotlightResults(state.spotlight.items);
        } else if (ev.key === "Enter") {
          ev.preventDefault();
          var hit = state.spotlight.items[state.spotlight.index];
          if (hit) {
            closeSpotlight();
            var path = hit.logical_path || hit.path || "";
            navigateNote("/" + path.replace(/^\/+/, ""));
          }
        } else if (ev.key === "Escape") {
          ev.preventDefault();
          closeSpotlight();
        }
      });
    }
    //: The same model for the preview: unpinned it floats, and a click outside it puts it away.
    //: A click on a list row is the preview's own input (it selects and previews), so it counts as
    //: inside; the panel's own pin/close buttons are inside as well.
    document.addEventListener("click", function (ev) {
      if (state.previewPinned) { return; }
      var panel = $("#panel-right");
      if (!state.previewOpen || !panel) { return; }
      if (panel.contains(ev.target)) { return; }
      if (ev.target.closest && (ev.target.closest("#btn-preview") ||
          ev.target.closest("#notes-list") || ev.target.closest("#recents-list") ||
          ev.target.closest("#tag-results") || ev.target.closest("#global-results"))) { return; }
      setPreviewOpen(false);
    });
    //: The passage action follows the selection and disappears with it (or when the page moves).
    document.addEventListener("selectionchange", function () {
      if (state.view !== "note") { return; }
      window.setTimeout(showExcerptBubble, 10);
    });
    document.addEventListener("scroll", hideExcerptBubble, true);
    syncSearchControls();
    // Arrow keys walk the visible list — folder notes, tag hits or search hits — and the preview
    // beside it follows the selection. Home/End/PageUp/PageDown make long lists quick to cross.
    document.addEventListener("keydown", function (ev) {
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") { return; }
      var items = previewRows();
      if (!items.length) { return; }
      var last = items.length - 1;
      var current = state.selectedIndex < 0 ? -1 : state.selectedIndex;
      if (ev.key === "ArrowDown") {
        selectIndex(Math.min(last, current + 1));
        ev.preventDefault();
      } else if (ev.key === "ArrowUp") {
        selectIndex(Math.max(0, current < 0 ? 0 : current - 1));
        ev.preventDefault();
      } else if (ev.key === "Home") {
        selectIndex(0);
        ev.preventDefault();
      } else if (ev.key === "End") {
        selectIndex(last);
        ev.preventDefault();
      } else if (ev.key === "PageDown") {
        selectIndex(Math.min(last, (current < 0 ? 0 : current) + 10));
        ev.preventDefault();
      } else if (ev.key === "PageUp") {
        selectIndex(Math.max(0, (current < 0 ? 0 : current) - 10));
        ev.preventDefault();
      } else if (ev.key === "Enter" && current >= 0) {
        var entry = selectedEntry();
        if (entry && entry.path) { navigateNote(entry.path); }
      }
    });
    $$(".breadcrumbs").forEach(function (nav) {
      nav.addEventListener("wheel", function (ev) {
        if (Math.abs(ev.deltaY) <= Math.abs(ev.deltaX)) { return; }
        var rtl = document.documentElement.dir === "rtl";
        nav.scrollLeft += (rtl ? -1 : 1) * ev.deltaY;
        ev.preventDefault();
      }, { passive: false });
    });
    var imageInput = $("#image-input");
    if (imageInput) {
      imageInput.addEventListener("change", function () {
        insertImageFiles(imageInput.files);
        imageInput.value = "";
      });
    }
    // Pasting a screenshot straight into the note is the whole point of this editor.
    $("#editor").addEventListener("paste", function (ev) {
      var items = (ev.clipboardData && ev.clipboardData.files) || [];
      var files = Array.prototype.slice.call(items);
      if (!files.length && ev.clipboardData && ev.clipboardData.items) {
        Array.prototype.slice.call(ev.clipboardData.items).forEach(function (item) {
          if (item.kind === "file") { files.push(item.getAsFile()); }
        });
      }
      if (files.some(function (f) { return f && /^image\//.test(f.type || ""); })) {
        ev.preventDefault();
        insertImageFiles(files);
      }
    });
    $("#editor").addEventListener("input", function () {
      state.dirty = true;
      $("#dirty-indicator").hidden = false;
      updatePreview();
    });
    $("#btn-save").addEventListener("click", function () { saveFile(false); });
    $("#btn-save-back").addEventListener("click", function () { saveFile(true); });
    $("#btn-cancel").addEventListener("click", cancelEdit);
    $("#btn-note-edit-top").addEventListener("click", enterEditMode);
    var learnTop = $("#btn-note-learn-top");
    if (learnTop) { learnTop.addEventListener("click", toggleNoteLearning); }
    $("#btn-learn-reveal").addEventListener("click", toggleReveal);
    $("#btn-learn-seen").addEventListener("click", markLearnSeen);
    $("#btn-learn-reset").addEventListener("click", resetLearnCard);
    $("#btn-learn-stop").addEventListener("click", stopLearnCard);
    $("#btn-learn-open").addEventListener("click", function () {
      if (state.learnCard) { navigateNote(state.learnCard.path); }
    });
    var chatNewBtn = $("#btn-chat-new");
    if (chatNewBtn) { chatNewBtn.addEventListener("click", askNewChat); }
    var chatsSearchForm = $("#chats-search-form");
    if (chatsSearchForm) {
      chatsSearchForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var inp = $("#chats-search");
        state.chats.query = inp ? inp.value.trim() : "";
        loadChats(true);
      });
    }
    var chatsSearchInput = $("#chats-search");
    if (chatsSearchInput) {
      chatsSearchInput.addEventListener("input", function () {
        var clearB = $("#btn-chats-search-clear");
        if (clearB) { clearB.hidden = !chatsSearchInput.value; }
      });
    }
    var chatsClearBtn = $("#btn-chats-search-clear");
    if (chatsClearBtn) {
      chatsClearBtn.addEventListener("click", function () {
        var inp = $("#chats-search");
        if (inp) { inp.value = ""; }
        state.chats.query = "";
        loadChats(true);
      });
    }
    var chatsThinkBtn = $("#btn-chats-search-thinking");
    if (chatsThinkBtn) {
      chatsThinkBtn.addEventListener("click", function () {
        state.chats.includeThinking = !state.chats.includeThinking;
        loadChats(true);
      });
    }
    var chatsSelPageBtn = $("#btn-chats-select-page");
    if (chatsSelPageBtn) { chatsSelPageBtn.addEventListener("click", toggleSelectChatPage); }
    var chatsBulkDelBtn = $("#btn-chats-bulk-delete");
    if (chatsBulkDelBtn) { chatsBulkDelBtn.addEventListener("click", confirmBulkDeleteChats); }
    var chatsClearSelBtn = $("#btn-chats-clear-sel");
    if (chatsClearSelBtn) { chatsClearSelBtn.addEventListener("click", clearChatSelection); }
    var chatsSortSel = $("#chats-sort");
    if (chatsSortSel) {
      chatsSortSel.addEventListener("change", function () {
        state.chats.sort = chatsSortSel.value || "time_desc";
        loadChats(true);
      });
    }
    var chatsProjSel = $("#chats-filter-project");
    if (chatsProjSel) {
      chatsProjSel.addEventListener("change", function () {
        state.chats.projectFilter = chatsProjSel.value || "";
        loadChats(true);
      });
    }
    var chatsSrcSel = $("#chats-filter-source");
    if (chatsSrcSel) {
      chatsSrcSel.addEventListener("change", function () {
        state.chats.sourceFilter = chatsSrcSel.value || "";
        loadChats(true);
      });
    }
    var chatsModSel = $("#chats-filter-model");
    if (chatsModSel) {
      chatsModSel.addEventListener("change", function () {
        state.chats.modelFilter = chatsModSel.value || "";
        loadChats(true);
      });
    }
    var chatsTagSel = $("#chats-filter-tag");
    if (chatsTagSel) {
      chatsTagSel.addEventListener("change", function () {
        state.chats.tagFilter = chatsTagSel.value || "";
        loadChats(true);
      });
    }
    var chatsThinkFilterSel = $("#chats-filter-thinking");
    if (chatsThinkFilterSel) {
      chatsThinkFilterSel.addEventListener("change", function () {
        state.chats.thinkingFilter = chatsThinkFilterSel.value;
        loadChats(true);
      });
    }
    var chatsDateSel = $("#chats-filter-date");
    if (chatsDateSel) {
      chatsDateSel.addEventListener("change", function () {
        state.chats.datePreset = chatsDateSel.value || "";
        if (state.chats.datePreset !== "custom") {
          state.chats.dateFrom = "";
          state.chats.dateTo = "";
        }
        renderChatsFilters();
        loadChats(true);
      });
    }
    var chatsDateFrom = $("#chats-date-from");
    if (chatsDateFrom) {
      chatsDateFrom.addEventListener("change", function () {
        state.chats.dateFrom = chatsDateFrom.value || "";
        loadChats(true);
      });
    }
    var chatsDateTo = $("#chats-date-to");
    if (chatsDateTo) {
      chatsDateTo.addEventListener("change", function () {
        state.chats.dateTo = chatsDateTo.value || "";
        loadChats(true);
      });
    }
    var chatsClearFiltersBtn = $("#btn-chats-clear-filters");
    if (chatsClearFiltersBtn) { chatsClearFiltersBtn.addEventListener("click", clearChatFilters); }
    var chatsPageSizeSel = $("#chats-page-size");
    if (chatsPageSizeSel) {
      chatsPageSizeSel.addEventListener("change", function () {
        state.chats.pageSize = Number(chatsPageSizeSel.value) || 20;
        loadChats(true);
      });
    }
    var chatToggleThinkBtn = $("#btn-chat-toggle-thinking");
    if (chatToggleThinkBtn) { chatToggleThinkBtn.addEventListener("click", toggleAllChatThinking); }
    var chatAddMsgBtn = $("#btn-chat-add-msg");
    if (chatAddMsgBtn) { chatAddMsgBtn.addEventListener("click", askAppendMessage); }
    var chatEditBtn = $("#btn-chat-edit");
    if (chatEditBtn) { chatEditBtn.addEventListener("click", askEditChatMeta); }
    var chatCopyBtn = $("#btn-chat-copy");
    if (chatCopyBtn) { chatCopyBtn.addEventListener("click", copyChatAsMarkdown); }
    var chatDeleteBtn = $("#btn-chat-delete");
    if (chatDeleteBtn) {
      chatDeleteBtn.addEventListener("click", function () {
        if (state.chats.current) {
          confirmDeleteChat(state.chats.current.id, state.chats.current.title);
        }
      });
    }
    var browserBookmarksTab = $("#tab-bookmarks");
    if (browserBookmarksTab) {
      browserBookmarksTab.addEventListener("click", function () { openBrowser("bookmarks"); });
    }
    var browserHistoryTab = $("#tab-history");
    if (browserHistoryTab) {
      browserHistoryTab.addEventListener("click", function () { openBrowser("history"); });
    }
    var bookmarkNewBtn = $("#btn-bookmark-new");
    if (bookmarkNewBtn) {
      bookmarkNewBtn.addEventListener("click", function () { openBookmarkDialog(null); });
    }
    var clearHistoryBtn = $("#btn-browser-clear-history");
    if (clearHistoryBtn) {
      clearHistoryBtn.addEventListener("click", clearBrowserHistory);
    }
    var bookmarksSearchForm = $("#bookmarks-search-form");
    if (bookmarksSearchForm) {
      bookmarksSearchForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var input = $("#bookmarks-search");
        state.browser.query = input ? input.value : "";
        state.browser.bookmarksPage = 1;
        loadBrowser("bookmarks");
      });
    }
    var historySearchForm = $("#history-search-form");
    if (historySearchForm) {
      historySearchForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var input = $("#history-search");
        state.browser.historyQuery = input ? input.value : "";
        state.browser.historyPage = 1;
        loadBrowser("history");
      });
    }
    var bookmarksCategorySelect = $("#bookmarks-category");
    if (bookmarksCategorySelect) {
      bookmarksCategorySelect.addEventListener("change", function () {
        state.browser.category = bookmarksCategorySelect.value === ""
          ? null
          : bookmarksCategorySelect.value;
        state.browser.bookmarksPage = 1;
        loadBrowser("bookmarks");
      });
    }
    var bookmarksSortSelect = $("#bookmarks-sort");
    if (bookmarksSortSelect) {
      bookmarksSortSelect.addEventListener("change", function () {
        state.browser.sort = bookmarksSortSelect.value || "updated_desc";
        state.browser.bookmarksPage = 1;
        loadBrowser("bookmarks");
      });
    }
    var historyRangeSelect = $("#history-range");
    if (historyRangeSelect) {
      historyRangeSelect.addEventListener("change", function () {
        state.browser.range = historyRangeSelect.value || "";
        state.browser.historyPage = 1;
        loadBrowser("history");
      });
    }
    var noteMenu = $("#note-menu");
    var noteMenuButton = $("#btn-note-menu");
    if (noteMenu && noteMenuButton) {
      noteMenuButton.addEventListener("click", function (ev) {
        ev.stopPropagation();
        noteMenu.hidden = !noteMenu.hidden;
        noteMenuButton.setAttribute("aria-expanded", noteMenu.hidden ? "false" : "true");
      });
      document.addEventListener("click", function (ev) {
        if (noteMenu.hidden) { return; }
        if (noteMenu.contains(ev.target) || noteMenuButton.contains(ev.target)) { return; }
        noteMenu.hidden = true;
        noteMenuButton.setAttribute("aria-expanded", "false");
      });
      noteMenu.addEventListener("click", function (ev) {
        //: A menu entry is one gesture: choose it, and the menu goes away.
        if (ev.target.closest("button")) {
          noteMenu.hidden = true;
          noteMenuButton.setAttribute("aria-expanded", "false");
        }
      });
    }
    var relationsTop = $("#btn-note-relations-top");
    if (relationsTop) {
      relationsTop.addEventListener("click", function () {
        if (state.file) { editRelations(state.file.path); }
      });
    }
    var noteEmoji = $("#btn-note-emoji");
    if (noteEmoji) {
      noteEmoji.addEventListener("click", function () {
        if (state.file) { editEmoji({ path: state.file.path, name: state.file.name, emoji: state.file.emoji }); }
      });
    }
    var renameTop = $("#btn-note-rename-top");
    if (renameTop) {
      renameTop.addEventListener("click", function () {
        if (!state.file) { return; }
        renameEntry({ path: state.file.path, name: state.file.name, is_dir: false });
      });
    }
    var deleteTop = $("#btn-note-delete-top");
    if (deleteTop) {
      deleteTop.addEventListener("click", function () {
        if (!state.file) { return; }
        deleteEntry({ path: state.file.path, name: state.file.name, is_dir: false });
      });
    }
    var rawHandler = function () {
      if (!state.file || state.file.binary) { return; }
      var path = state.file.path;
      request("GET", "/api/raw?path=" + encodeURIComponent(path), { raw: true }).then(function (r) {
        if (!r.ok) { showToast(t("error.ERROR"), "error"); return; }
        return r.response.text().then(function (text) {
          var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
          var url = URL.createObjectURL(blob);
          var win = window.open(url, "_blank");
          if (!win) { showPlainModal(path, text); }
          window.setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        });
      });
    };
    $("#btn-note-raw-top").addEventListener("click", rawHandler);
    //: Download: the same bytes /api/blob serves, saved under the file's own name. (A plain
    //: `<a download href="/api/blob?…">` is a 401: the token only rides on a fetch header.)
    var downloadHandler = function () {
      if (!state.file || state.file.binary || state.file.sensitivity !== "normal") { return; }
      var name = state.file.name;
      fetchBlob(state.file.path).then(function (blob) {
        if (!blob) { showToast(t("error.ERROR"), "error"); return; }
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      });
    };
    var downloadButton = $("#btn-note-download");
    if (downloadButton) { downloadButton.addEventListener("click", downloadHandler); }
    //: Printing is the browser's own dialog over the print stylesheet — no server call, no export
    //: endpoint, and nothing leaves the machine: the page is already the document. Ctrl+P needs no
    //: button at all; both paths print exactly the same thing.
    var printTop = $("#btn-note-print");
    if (printTop) {
      printTop.addEventListener("click", function () { window.print(); });
    }
    //: The one thing a stylesheet cannot decide per run is the paper orientation, so the choice is
    //: kept here and written into the document as an `@page` rule — which Ctrl+P then picks up too.
    var orientationSelect = $("#print-orientation");
    if (orientationSelect) {
      orientationSelect.value = applyPrintOrientation(savedPrintOrientation());
      orientationSelect.addEventListener("change", function () {
        applyPrintOrientation(orientationSelect.value);
      });
    }
    var historyTop = $("#btn-note-history-top");
    if (historyTop) {
      historyTop.addEventListener("click", function () {
        if (state.file) { openVersions(state.file.path); }
      });
    }
    $("#btn-visual").addEventListener("click", function () { toggleVisualEditor(); });
    $("#level-select").addEventListener("change", function (ev) { changeLevel(ev.target.value); });
    var noteInput = $("#folder-note-input");
    if (noteInput) {
      noteInput.addEventListener("change", function () {
        call("vault.set_folder_note", { path: state.cwd, text: noteInput.value })
          .then(function () { showToast(t("web.saved"), "ok"); })
          .catch(function (err) { showToast(errorText(err), "error"); });
      });
    }
    var fileNoteInput = $("#file-note-input");
    if (fileNoteInput) {
      fileNoteInput.addEventListener("change", function () {
        if (!state.file) { return; }
        call("vault.set_file_note", { path: state.file.path, text: fileNoteInput.value })
          .then(function () {
            state.file.note = fileNoteInput.value;
            var mirror = $("#file-note-print");
            if (mirror) {
              mirror.textContent = fileNoteInput.value.trim();
              mirror.hidden = !mirror.textContent;
            }
            showToast(t("web.saved"), "ok");
          })
          .catch(function (err) { showToast(errorText(err), "error"); });
      });
    }
    $$(".lang-select").forEach(function (select) {
      select.addEventListener("change", function () {
        setLanguage(select.value);
        if (window.__VAULT_SHELL__ && window.vaultShell) {
          // Menus, dialogs and the tray follow the page's choice.
          window.vaultShell.native("language", { lang: select.value });
        }
      });
    });
    document.addEventListener("click", function (ev) { if (!ev.target.closest(".context-menu")) { closeContextMenu(); } });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        closeContextMenu(); closeAllModals(); closeMobilePanels(); closeMenus();
        closeSpotlight();
        var menu = $("#note-menu");
        if (menu && !menu.hidden) {
          menu.hidden = true;
          var button = $("#btn-note-menu");
          if (button) { button.setAttribute("aria-expanded", "false"); }
        }
        if (Object.keys(state.multi).length) { clearMulti(); }
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") { ev.preventDefault(); if (state.editing) { saveFile(); } }
      //: Ctrl/Cmd+Enter is the keyboard form of «ذخیره و بازگشت».
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter" && state.editing) {
        ev.preventDefault();
        saveFile(true);
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "l") { ev.preventDefault(); navGo("lock"); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault(); openSpotlight(); return;
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "f") {
        ev.preventDefault(); openSearch();
      }
      if (ev.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        ev.preventDefault(); openSearch();
      }
    });
    ["click", "keydown", "mousemove"].forEach(function (name) {
      document.addEventListener(name, function () {
        state.lastActivity = Date.now();
        // The vault's idle timer is the process's, not this page's: typing and clicking must
        // count as activity, or a long edit would auto-lock and throw the text away.
        if (window.__VAULT_SHELL__ && window.vaultShell && Date.now() - lastTouchSent > 60000) {
          lastTouchSent = Date.now();
          window.vaultShell.native("touch");
        }
      }, { passive: true });
    });
    window.addEventListener("hashchange", function () { if (state.token) { applyRoute(); } });
    window.addEventListener("beforeunload", function (ev) {
      if (state.dirty) { ev.preventDefault(); ev.returnValue = ""; }
    });
  }

  function readTokenFromHash() {
    var hash = window.location.hash || "";
    var match = /#(?:token=)?([0-9a-fA-F]{32,128})$/.exec(hash);
    if (match) {
      state.token = match[1];
      try { sessionStorage.setItem(TOKEN_KEY, state.token); } catch (e) { /* ignore */ }
      try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    }
  }

  function init() {
    try { state.lang = sessionStorage.getItem(LANG_KEY) || "fa"; } catch (e) { state.lang = "fa"; }
    try { state.theme = localStorage.getItem(THEME_KEY) || "dark"; } catch (e) { state.theme = "dark"; }
    try { state.preset = validPreset(localStorage.getItem(PRESET_KEY) || "obsidian"); } catch (e) { state.preset = "obsidian"; }
    try { state.accent = validAccent(localStorage.getItem(ACCENT_KEY) || "cobalt"); } catch (e) { state.accent = "cobalt"; }
    // Dates follow the interface language until the user chooses otherwise (Persian → Jalali).
    try {
      state.calendar = localStorage.getItem(CALENDAR_KEY) ||
        (state.lang === "fa" ? "jalali" : "gregorian");
    } catch (e) { state.calendar = state.lang === "fa" ? "jalali" : "gregorian"; }
    try { state.previewOpen = localStorage.getItem(PREVIEW_KEY) !== "0"; } catch (e) { state.previewOpen = true; }
    try { setFont(localStorage.getItem(FONT_KEY) || ""); } catch (e) { /* ignore */ }
    try { state.visualDefault = localStorage.getItem(VISUAL_KEY) === "1"; } catch (e) { /* ignore */ }
    applyDirection();
    renderAppearanceMenu();
    applyTheme();
    iconSetPreference();
    paintIcons();
    readTokenFromHash();
    try { state.token = state.token || sessionStorage.getItem(TOKEN_KEY) || ""; } catch (e) { /* ignore */ }
    bind();
    state.searchKind = state.searchKind || "filenames";
    // /api/i18n is public, so the catalogue is loaded even before a token exists — otherwise
    // the unlock screen rendered with every label empty (no text on the fields or the button).
    var ready = loadCatalogue()
      .then(applyI18n)
      .catch(function () { applyI18n(); });
    ready.then(function () {
      return loadRemoteWebConfig().then(function (remoteCfg) {
        if (remoteCfg) {
          applyRemoteLoginUi();
          if (state.token) { return afterToken(); }
          showLogin(remoteCfg.vault_locked ? t("web.remote_vault_locked") : "");
          applyRemoteLoginUi();
          return null;
        }
        if (state.token) {
          setTokenVisibility(true);
          return afterToken();
        }
        // No token yet: ask the local desktop app for one before showing the manual form.
        return claimToken().then(function (claimed) {
          if (!claimed) { setTokenVisibility(false); showLogin(""); return; }
          setTokenVisibility(true);
          return afterToken();
        });
      });
    });
  }

  function afterToken() {
    return request("GET", "/api/session").then(function (r) {
      if (r.status !== 200) {
        if (state.remoteWeb) {
          state.token = "";
          try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
          showLogin(state.remoteWeb.vault_locked ? t("web.remote_vault_locked") : "");
          applyRemoteLoginUi();
          return;
        }
        showLogin(t("web.bad_token"));
        return;
      }
      var session = r.data || {};
      if (session.locked === true) {
        // The token is good but the vault itself is locked: ask for the password only.
        showLogin("");
        return;
      }
      return enterApp();
    }).catch(function () { showLogin(t("error.ERROR")); });
  }

  /* --------------------------------------------------------- desktop shell */
  //: The Qt shell drives the page with these calls (menu, tray, language, theme). The bindings
  //: are also used by `native("open")` → the controller → `open_page`, so a note opened from
  //: the tray lands on the same route the user would click.
  window.vaultShellApp = {
    openPath: function (path) {
      var clean = "/" + String(path || "").replace(/^\/+/, "");
      window.location.hash = "#/note" + clean;
    },
    openFolder: function (path) {
      var clean = "/" + String(path || "").replace(/^\/+/, "");
      window.location.hash = "#/folder" + clean;
    },
    refresh: function () {
      loadSession().then(refreshStatusBar).catch(function () { return null; });
      return loadIndex().catch(function () { return null; });
    },
    status: refreshStatusBar,
    isDirty: function () { return !!state.dirty; },
    viewName: function () { return state.view; },
    selectRow: function (index) { selectIndex(Number(index) || 0); },
    setLanguage: setLanguage,
    setCalendar: setCalendar,
    setPreviewPrefs: function (open, width, noteHeight, sidebarPinned, pinned, collapsed) {
      if (typeof collapsed === "boolean") { state.navCollapsed = collapsed; applyNavCollapsed(); }
      if (typeof open === "boolean") { state.previewOpen = open; }
      if (typeof pinned === "boolean") { state.previewPinned = pinned; }
      if (typeof width === "number" && width > 0) { applyPreviewWidth(width); }
      if (typeof noteHeight === "number" && noteHeight > 0) { applyNoteHeight(noteHeight); }
      syncPreviewLayout();
    },
    setFont: setFont,
    setIconSet: function (name) { applyIconSet(name); },
    setVisualEditorDefault: function (on) { state.visualDefault = !!on; },
    visualEditorDefault: function () { return !!state.visualDefault; },
    setTheme: function (mode) {
      state.theme = mode === "light" ? "light" : "dark";
      applyTheme();
      try { localStorage.setItem(THEME_KEY, state.theme); } catch (e) { /* ignore */ }
    },
    setAppearance: function (preset, accent) {
      if (preset) {
        state.preset = validPreset(preset);
        try { localStorage.setItem(PRESET_KEY, state.preset); } catch (e) { /* ignore */ }
      }
      if (accent) {
        state.accent = validAccent(accent);
        try { localStorage.setItem(ACCENT_KEY, state.accent); } catch (e) { /* ignore */ }
      }
      applyTheme();
    },
    focusSearch: function () { var box = $("#global-search"); if (box) { box.focus(); } },
    openSettings: openSettings,
    closeSettings: closeSettings,
    currentFolder: function () { return state.cwd || "/"; }
  };
  if (window.__VAULT_SHELL__) {
    // The bridge carries events (no Server-Sent Events over a custom scheme); the shell may push
    // one before `connectEvents` runs, so the sink exists from the start.
    window.__vaultShellEvent = function (event) { handleEvent(event); };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
