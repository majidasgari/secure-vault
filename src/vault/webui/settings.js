/* Secure Vault — settings page (QWebChannel client).
 *
 * One vertical rail, one section at a time. Python owns the settings read
 * and write path; the page only collects the form into the same payload the
 * classic dialog produces, and re-renders from the snapshot it gets back.
 */
(function () {
  "use strict";

  var bridge = null;
  var state = null;
  var strings = {};
  var applying = false;
  var dirty = false;
  var folderStates = {};
  var folders = [];
  var modalResolve = null;

  function $(id) { return document.getElementById(id); }

  function setText(id, value) { var el = $(id); if (el) { el.textContent = value == null ? "" : String(value); } }
  function setValue(id, value) { var el = $(id); if (el) { el.value = value == null ? "" : value; } }
  function setChecked(id, value) { var el = $(id); if (el) { el.checked = !!value; } }

  function tr(key) { return strings[key] || ""; }

  /* The icon set is a UI preference (ui.json, like the theme): the snapshot carries the current
     value and the payload writes it back. Nothing here touches the vault. */
  function setupIconSet() {
    var select = $("set-icons");
    if (!select) { return; }
    select.textContent = "";
    [["line", "icons.line"], ["bold", "icons.bold"], ["duotone", "icons.duotone"]].forEach(function (pair) {
      var option = document.createElement("option");
      option.value = pair[0];
      option.dataset.label = pair[1];
      option.textContent = tr(pair[1]);
      select.appendChild(option);
    });
  }

  /* ------------------------------------------------------------------ state */
  function fillSelect(id, options, selected) {
    var select = $(id);
    if (!select) { return; }
    select.textContent = "";
    (options || []).forEach(function (option) {
      var node = document.createElement("option");
      node.value = String(option.value == null ? "" : option.value);
      node.textContent = option.label || "";
      select.appendChild(node);
    });
    var wanted = selected == null ? "" : String(selected);
    var found = false;
    for (var index = 0; index < select.options.length; index += 1) {
      if (select.options[index].value === wanted) { found = true; break; }
    }
    if (!found && select.options.length) { wanted = select.options[0].value; }
    select.value = wanted;
  }

  function applyStrings() {
    document.querySelectorAll("[data-label]").forEach(function (el) {
      el.textContent = tr(el.dataset.label);
    });
    document.querySelectorAll("[data-label-title]").forEach(function (el) {
      var value = tr(el.dataset.labelTitle);
      el.title = value;
      el.setAttribute("aria-label", value);
    });
    if (state && state.lang) {
      document.documentElement.lang = state.lang;
      document.documentElement.dir = state.dir || (state.lang === "en" ? "ltr" : "rtl");
    }
    //: Hosted in the app, the window's title belongs to the app.
    if (!window.__settingsBridge) { document.title = tr("settings.title") || "Secure Vault"; }
  }

  function applyState(next) {
    state = next || {};
    strings = state.strings || {};
    applying = true;
    try {
      if (state.theme) { document.documentElement.setAttribute("data-theme", state.theme); }
      if (state.preset) { document.documentElement.setAttribute("data-preset", state.preset); }
      if (state.accent) { document.documentElement.setAttribute("data-accent", state.accent); }
      if (state.font) { document.documentElement.style.setProperty("--font-ui", state.font); }
      applyStrings();

      var data = state.data || {};
      setText("settings-subtitle", data.vault_home || "");
      fillSelect("set-language", data.languages, data.language);
      fillSelect("set-theme", data.themes, data.theme);
      fillSelect("set-calendar", data.calendars, data.calendar);
      fillSelect("set-font", data.fonts, data.font);
      setValue("set-home", data.vault_home || "");
      setValue("set-autolock", data.auto_lock_minutes == null ? 0 : data.auto_lock_minutes);
      setChecked("set-minimized", data.start_minimized);
      setChecked("set-frameless", data.frameless);
      if (data.icon_set) { setValue("set-icons", data.icon_set); }
      fillSelect("set-level", data.levels, data.default_sensitivity);
      setText("set-threshold", data.plain_threshold || "");

      var semantic = data.semantic || {};
      setChecked("set-semantic", semantic.enabled);
      setValue("set-semantic-model", semantic.model || "");
      fillSelect("set-chunking", semantic.chunks, semantic.chunking);
      folderStates = Object.assign({}, semantic.folder_states || {});
      folders = semantic.folders || [];
      renderFolders();
      setValue("set-db-path", semantic.db_path || "");
      $("set-db-path").placeholder = semantic.db_path_default || "";
      setText("db-hint", semantic.db_hint || "");
      setText("semantic-status", semantic.status_text || "");
      setText("semantic-cache", semantic.cache_text || "");
      $("semantic-index").disabled = !semantic.index_enabled;

      var importer = data.importer || {};
      setValue("set-mirror", importer.mirror_root || "");
      setValue("set-globs", importer.sensitive_globs || "");

      var web = data.web || {};
      setChecked("set-web-enabled", web.enabled);
      setValue("set-web-host", web.host || "");
      setValue("set-web-port", web.port == null ? 8788 : web.port);
      setChecked("set-web-lan", web.allow_lan);
      setChecked("set-web-open", web.open_browser_on_start);
      setText("web-url", web.url || "—");
      setChecked("set-browser-autofill", web.autofill);
      setChecked("set-browser-save", web.save);

      var fingerprint = data.fingerprint || {};
      setText("fingerprint-status", fingerprint.status_text || "");
      setText("fingerprint-device", fingerprint.device_text || "");
      setText("settings-fingerprint-hint", fingerprint.hint_text || "");
      $("fingerprint-enable").disabled = !fingerprint.available;
      $("fingerprint-test").disabled = !fingerprint.available;
      $("fingerprint-disable").disabled = !fingerprint.enabled;

      var sync = data.sync || {};
      setChecked("set-sync-enabled", sync.enabled);
      setValue("set-sync-bucket", sync.bucket || "");
      setValue("set-sync-prefix", sync.prefix || "");
      setValue("set-sync-endpoint", sync.endpoint || "");
      $("set-sync-endpoint").placeholder = sync.endpoint_placeholder || "";
      setValue("set-sync-region", sync.region || "");
      setValue("set-sync-access", "");
      setValue("set-sync-secret", "");
      $("set-sync-access").placeholder = sync.access_present ? tr("settings.sync_key_stored") : "";
      $("set-sync-secret").placeholder = sync.secret_present ? tr("settings.sync_key_stored") : "";
      setText("sync-hint", sync.hint_text || "");
      setText("sync-state", sync.state_text || "");
      $("sync-now").hidden = sync.journal;
      $("sync-now").disabled = !sync.configured || sync.readonly;
      $("sync-acquire").hidden = !sync.readonly;
      $("sync-release").hidden = !(sync.owned && !sync.readonly);

      var log = data.log || {};
      setValue("set-log-path", log.path || "");
      setText("log-level", log.level || "");
      setText("settings-version", data.version ? "Secure Vault " + data.version : "");

      setDirty(false);
    } finally {
      applying = false;
    }
  }

  /* -------------------------------------------------------------- folders */
  function hasKey(key) { return Object.prototype.hasOwnProperty.call(folderStates, key); }

  function folderIncluded(path) {
    var parts = String(path || "").split("/").filter(Boolean);
    for (var index = parts.length; index >= 0; index -= 1) {
      var key = index ? parts.slice(0, index).join("/") : "*";
      if (hasKey(key)) { return !!folderStates[key]; }
    }
    return true;
  }

  function renderFolders() {
    var list = $("folder-list");
    list.textContent = "";
    if (!folders.length) {
      var empty = document.createElement("p");
      empty.className = "folder-item is-empty";
      empty.textContent = tr("settings.semantic_no_folders");
      list.appendChild(empty);
      return;
    }
    folders.forEach(function (folder) {
      var row = document.createElement("label");
      row.className = "folder-item";
      var box = document.createElement("input");
      box.type = "checkbox";
      box.checked = folderIncluded(folder.path);
      box.dataset.path = folder.path;
      box.addEventListener("change", function () { toggleFolder(folder.path, box.checked); });
      var name = document.createElement("span");
      name.textContent = folder.name || folder.path;
      name.style.paddingInlineStart = (Math.max(0, folder.depth - 1) * 13) + "px";
      row.appendChild(box);
      row.appendChild(name);
      list.appendChild(row);
    });
  }

  function refreshFolderBoxes() {
    $("folder-list").querySelectorAll("input[data-path]").forEach(function (box) {
      box.checked = folderIncluded(box.dataset.path);
    });
  }

  function toggleFolder(path, checked) {
    folderStates[path] = !!checked;
    var prefix = path ? path + "/" : "";
    Object.keys(folderStates).forEach(function (key) {
      if (key !== path && (!path || key.indexOf(prefix) === 0)) { delete folderStates[key]; }
    });
    refreshFolderBoxes();
    setDirty(true);
  }

  function setAllFolders(checked) {
    folderStates = { "*": !!checked };
    refreshFolderBoxes();
    setDirty(true);
  }

  /* ------------------------------------------------------------------ save */
  function collect() {
    var globs = String($("set-globs").value || "").split(/[,،]/)
      .map(function (part) { return part.trim(); })
      .filter(Boolean);
    var payload = {
      language: $("set-language").value,
      theme: $("set-theme").value,
      calendar: $("set-calendar").value,
      font: $("set-font").value,
      start_minimized: $("set-minimized").checked,
      frameless: $("set-frameless").checked,
      icon_set: $("set-icons").value,
      auto_lock_seconds: Math.max(0, parseInt($("set-autolock").value, 10) || 0) * 60,
      default_sensitivity: $("set-level").value,
      semantic: {
        enabled: $("set-semantic").checked,
        model: $("set-semantic-model").value.trim(),
        chunking: $("set-chunking").value,
        folder_states: Object.assign({}, folderStates),
        db_path: $("set-db-path").value.trim()
      },
      import_joplin: {
        mirror_root: $("set-mirror").value.trim(),
        sensitive_globs: globs
      },
      web: {
        enabled: $("set-web-enabled").checked,
        host: $("set-web-host").value.trim() || "127.0.0.1",
        port: parseInt($("set-web-port").value, 10) || 0,
        allow_lan: $("set-web-lan").checked,
        open_browser_on_start: $("set-web-open").checked
      },
      browser: {
        enabled: $("set-browser-autofill").checked,
        save_enabled: $("set-browser-save").checked
      },
      sync: {
        enabled: $("set-sync-enabled").checked,
        bucket: $("set-sync-bucket").value.trim(),
        prefix: $("set-sync-prefix").value.trim(),
        endpoint: $("set-sync-endpoint").value.trim(),
        region: $("set-sync-region").value.trim()
      }
    };
    var access = $("set-sync-access").value.trim();
    var secret = $("set-sync-secret").value.trim();
    if (access) { payload.sync.access_key = access; }
    if (secret) { payload.sync.secret_key = secret; }
    return payload;
  }

  function save(silent) {
    if (!bridge) { return Promise.resolve(null); }
    setStatus("");
    return bridge.save(JSON.stringify(collect())).then(function (raw) {
      var result = JSON.parse(raw || "{}");
      if (result.ok) {
        if (result.state) { applyState(result.state); }
        setDirty(false);
        setStatus("");
        if (!silent) { toast(tr("settings.saved")); }
      } else {
        setStatus(result.error || tr("settings.save_failed"), true);
        toast(result.error || tr("settings.save_failed"), true);
      }
      return result;
    });
  }

  /* --------------------------------------------------------------- actions */
  function runAction(name, args, options) {
    options = options || {};
    var first = options.saveFirst ? save(true) : Promise.resolve({ ok: true });
    return first.then(function (saved) {
      if (!saved || saved.ok === false) { return null; }
      return bridge.action(name, JSON.stringify(args || {})).then(function (raw) {
        var result = JSON.parse(raw || "{}");
        if (result.needs_confirm) {
          confirmBox(tr("settings.purge_orphans"), result.message || "").then(function (yes) {
            if (yes) { runAction(name, Object.assign({}, args, { confirm: true }), {}); }
          });
          return result;
        }
        if (result.state) { applyState(result.state); }
        if (result.path) { setValue("set-db-path", result.path); setDirty(true); }
        if (result.message) { toast(result.message, !result.ok); setStatus(result.message, !result.ok); }
        else if (result.error) { toast(result.error, true); setStatus(result.error, true); }
        else if (options.refresh !== false) { refresh(); }
        return result;
      });
    });
  }

  function refresh() {
    if (!bridge) { return; }
    bridge.state().then(function (raw) { applyState(JSON.parse(raw || "{}")); })
      .catch(function () { /* window is closing */ });
  }

  /* ------------------------------------------------------------------- ui */
  function setDirty(value) {
    dirty = !!value;
    $("settings-dirty").hidden = !dirty;
    setStatus(dirty ? tr("settings.dirty_hint") : "");
    if (bridge) { bridge.set_dirty(dirty); }
  }

  function setStatus(message, error) {
    var el = $("settings-status");
    el.textContent = message || "";
    el.style.color = error ? "var(--danger)" : "";
  }

  function toast(message, error) {
    if (!message) { return; }
    var root = $("settings-toasts");
    var node = document.createElement("div");
    node.className = "settings-toast" + (error ? " is-error" : "");
    node.textContent = message;
    root.appendChild(node);
    setTimeout(function () {
      node.classList.add("is-out");
      setTimeout(function () { node.remove(); }, 240);
    }, 2100);
  }

  function switchSection(name) {
    document.querySelectorAll(".rail-item").forEach(function (item) {
      item.classList.toggle("is-active", item.dataset.section === name);
    });
    document.querySelectorAll(".settings-section").forEach(function (section) {
      section.classList.toggle("is-active", section.dataset.section === name);
    });
    $("settings-content").scrollTop = 0;
  }

  function confirmBox(title, body) {
    return new Promise(function (resolve) {
      modalResolve = resolve;
      setText("modal-title", title);
      setText("modal-body", body || "");
      setText("modal-ok", tr("settings.confirm_yes"));
      $("settings-modal").hidden = false;
      setTimeout(function () { $("modal-ok").focus(); }, 0);
    });
  }

  function closeModal(value) {
    $("settings-modal").hidden = true;
    var resolve = modalResolve;
    modalResolve = null;
    if (resolve) { resolve(value); }
  }

  function requestClose() {
    if (!bridge) { return; }
    if (dirty) {
      confirmBox(tr("settings.discard_title"), tr("settings.discard_text")).then(function (yes) {
        if (yes) { bridge.close(); }
      });
    } else {
      bridge.close();
    }
  }

  /* ---------------------------------------------------------------- wiring */
  function wire() {
    document.querySelectorAll(".rail-item").forEach(function (item) {
      item.addEventListener("click", function () { switchSection(item.dataset.section); });
    });

    $("settings-content").addEventListener("input", function (event) {
      if (!applying && event.target && !event.target.readOnly) { setDirty(true); }
    });
    $("settings-content").addEventListener("change", function (event) {
      if (!applying && event.target && !event.target.readOnly) { setDirty(true); }
    });

    $("settings-save").addEventListener("click", function () { save(false); });
    $("settings-close").addEventListener("click", requestClose);
    $("settings-x").addEventListener("click", requestClose);

    $("open-home").addEventListener("click", function () { runAction("open_home", {}, { refresh: false }); });
    $("run-verify").addEventListener("click", function () { runAction("verify", {}, { refresh: false }); });
    $("run-purge").addEventListener("click", function () { runAction("purge", {}, { refresh: false }); });
    $("browse-db").addEventListener("click", function () {
      runAction("browse_db", {}, { refresh: false }).then(function (result) {
        if (result && result.path) { setValue("set-db-path", result.path); setDirty(true); }
      });
    });
    $("semantic-index").addEventListener("click", function () {
      runAction("semantic_index", {}, { saveFirst: true });
    });
    $("semantic-clear").addEventListener("click", function () {
      confirmBox(tr("settings.semantic_cache_clear"), tr("settings.semantic_cache_clear_confirm"))
        .then(function (yes) { if (yes) { runAction("semantic_clear", {}, { refresh: true }); } });
    });
    $("run-import").addEventListener("click", function () {
      runAction("import", {}, { saveFirst: true, refresh: false });
    });
    $("run-reindex").addEventListener("click", function () {
      runAction("reindex", {}, { saveFirst: true, refresh: false });
    });
    $("open-log").addEventListener("click", function () { runAction("open_log", {}, { refresh: false }); });

    $("folders-all").addEventListener("click", function () { setAllFolders(true); });
    $("folders-none").addEventListener("click", function () { setAllFolders(false); });

    $("fingerprint-enable").addEventListener("click", function () {
      runAction("fingerprint", { action: "enable" }, { saveFirst: true, refresh: false });
    });
    $("fingerprint-test").addEventListener("click", function () {
      runAction("fingerprint", { action: "verify" }, { saveFirst: true, refresh: false });
    });
    $("fingerprint-disable").addEventListener("click", function () {
      runAction("fingerprint", { action: "disable" }, { saveFirst: true, refresh: false });
    });

    $("sync-test").addEventListener("click", function () {
      runAction("sync_test", {}, { saveFirst: true, refresh: false });
    });
    $("sync-now").addEventListener("click", function () {
      runAction("sync_now", {}, { saveFirst: true, refresh: false });
    });
    $("sync-acquire").addEventListener("click", function () {
      runAction("sync_acquire", {}, { saveFirst: true, refresh: false });
    });
    $("sync-release").addEventListener("click", function () {
      runAction("sync_release", {}, { saveFirst: true, refresh: false });
    });

    $("modal-ok").addEventListener("click", function () { closeModal(true); });
    $("modal-cancel").addEventListener("click", function () { closeModal(false); });
    $("settings-modal").addEventListener("click", function (event) {
      if (event.target === $("settings-modal")) { closeModal(false); }
    });
    document.addEventListener("keydown", function (event) {
      //: Hosted inside the app's page this listener sees the whole document: Ctrl+S belongs to the
      //: note editor unless the settings form is the visible view.
      var view = document.getElementById("view-settings");
      if (view && view.hidden) { return; }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        save(false);
      }
    });
  }

  /* ------------------------------------------------------------------- boot */
  function connect() {
    //: Hosted inside the app's own page (the SPA's settings view), the bridge comes from the page —
    //: the same object settings.html gets over QWebChannel, three promise-returning methods.
    var host = window.__settingsBridge || null;
    if (host) { bridge = host; refresh(); return; }
    if (typeof QWebChannel !== "function" || !window.qt || !qt.webChannelTransport) {
      setStatus("no QWebChannel transport", true);
      return;
    }
    new QWebChannel(qt.webChannelTransport, function (channel) {
      bridge = channel.objects.settings;
      if (!bridge) { setStatus("no settings bridge", true); return; }
      refresh();
    });
  }

  window.__settingsRefresh = refresh;
  setupIconSet();
  wire();
  connect();
})();
