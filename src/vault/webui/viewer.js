/* Secure Vault — credential / card viewer page (QWebChannel client).
 *
 * The Python side owns the body text: every edit goes through the bridge, which
 * re-parses the entry and returns a complete state snapshot. The page therefore
 * never has to implement the credential format, and a value is only ever written
 * with textContent.
 */
(function () {
  "use strict";

  var bridge = null;
  var state = null;
  var activeTab = "entry";
  var rawMode = false;
  var rawBuffer = "";
  var rawDirty = false;
  var rawTimer = null;
  var otpTimer = null;
  var editingKey = null;
  var noteEditing = false;
  var noteBuffer = "";
  var revealed = Object.create(null);
  var modalResolve = null;

  var ICONS = {
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 18 18"></path><path d="M10.6 6.1A9.7 9.7 0 0 1 12 6c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8"></path><path d="M6.2 6.7A16.7 16.7 0 0 0 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4.1-.9"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="8.5" y="8.5" width="11" height="12" rx="2.4"></rect><path d="M15.5 8.5v-2A2.5 2.5 0 0 0 13 4H6.5A2.5 2.5 0 0 0 4 6.5V15a2.5 2.5 0 0 0 2.5 2.5h2"></path></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4.5L19 9.5a2.1 2.1 0 0 0-3-3L5.5 17 4 20Z"></path><path d="m14.5 8 3 3"></path></svg>',
    dice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"></rect><circle cx="9" cy="9" r="1" fill="currentColor" stroke="none"></circle><circle cx="15" cy="15" r="1" fill="currentColor" stroke="none"></circle><circle cx="15" cy="9" r="1" fill="currentColor" stroke="none"></circle><circle cx="9" cy="15" r="1" fill="currentColor" stroke="none"></circle></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"></path></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"></path></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.3-2.3a4 4 0 0 0-5.7-5.7l-1.3 1.3"></path><path d="M13.5 10.5a4 4 0 0 0-5.7 0l-2.3 2.3a4 4 0 0 0 5.7 5.7l1.3-1.3"></path></svg>'
  };

  function $(id) { return document.getElementById(id); }

  function text(id, value) {
    var el = $(id);
    if (el) { el.textContent = value == null ? "" : String(value); }
  }

  function label(id, value) {
    var el = $(id);
    if (el) { el.setAttribute("aria-label", value || ""); el.title = value || ""; }
  }

  function strings() { return (state && state.strings) || {}; }

  function toast(message, error) {
    if (!message) { return; }
    var root = $("v-toasts");
    if (!root) { return; }
    var node = document.createElement("div");
    node.className = "viewer-toast" + (error ? " is-error" : "");
    node.textContent = message;
    root.appendChild(node);
    setTimeout(function () {
      node.classList.add("is-out");
      setTimeout(function () { node.remove(); }, 240);
    }, 1900);
  }

  /* ------------------------------------------------------------- rendering */
  function applyStrings() {
    var s = strings();
    document.title = s.title || "Secure Vault";
    text("v-kicker", (state && state.subtitle) || s.title);
    text("v-tab-entry", s.tab_entry);
    text("v-tab-note", s.tab_note);
    text("v-save", s.save);
    text("v-copy-all", s.copy_all);
    text("v-raw-toggle", s.raw);
    text("v-close2", s.close);
    text("v-otp-title", s.otp_title);
    text("v-otp-copy", s.copy_otp);
    text("v-otp-change", s.change_otp);
    text("v-add-otp-btn", s.add_otp);
    text("v-secret-label", s.secret_text);
    text("v-secret-copy", s.copy_all);
    text("v-empty", s.empty);
    text("v-note-empty", s.no_note);
    text("v-note-caption", s.notes);
    text("v-note-edit", s.note_edit);
    text("v-note-apply", s.note_apply);
    text("v-note-cancel", s.cancel);
    text("v-note-hint", s.note_hint);
    label("v-close", s.close);
    label("v-fetch-icon", state && state.icon ? s.refresh_icon : s.fetch_icon);
    text("v-fetch-icon-label", s.icon_short);
    label("v-remove-icon", s.remove_icon);
    if ($("v-remove-icon")) { $("v-remove-icon").hidden = !(state && state.icon); }
    label("v-raw-text", s.raw);
    label("v-note-text", s.note_edit);
  }

  function setPath(id, value) {
    var el = $(id);
    if (!el) { return; }
    el.textContent = "";
    String(value || "").split("/").forEach(function (part, index) {
      if (index) { el.appendChild(document.createTextNode("/")); }
      if (!part) { return; }
      var segment = document.createElement("bdi");
      segment.dir = "auto";
      segment.textContent = part;
      el.appendChild(segment);
    });
    el.title = value || "";
  }

  function applyState(next) {
    state = next || {};
    document.documentElement.lang = state.lang || "fa";
    document.documentElement.dir = state.dir || (state.lang === "en" ? "ltr" : "rtl");
    document.documentElement.setAttribute("data-theme", state.theme || "dark");

    applyStrings();
    text("v-title", state.title || state.name || state.path);
    setPath("v-path", state.path || "");

    var dirty = !!state.dirty || rawDirty;
    $("v-dirty").hidden = !dirty;
    text("v-dirty", strings().changed);
    $("v-save").disabled = !dirty;

    var note = (state && state.note) || "";
    $("v-tab-note").classList.toggle("has-dot", !!note);
    renderNote();
    renderIcon();

    renderCard();
    renderOtp(state.otp);
    renderFields();
    renderSecret();
    renderRaw();
    var empty = !state.has_entry && !(state.raw || "").trim();
    $("v-empty").hidden = !empty;
    scheduleOtpTick();
  }

  function renderCard() {
    var card = state && state.card;
    var box = $("v-card");
    if (!card || !card.number_masked) { box.hidden = true; return; }
    box.hidden = false;
    box.style.setProperty("--card-a", card.color || "#2b3a55");
    box.style.setProperty("--card-b", card.color_dark || "#111827");
    text("v-card-bank", card.bank_label || "");
    text("v-card-number", card.number_masked);
    text("v-card-holder", card.holder || "");
    text("v-card-expiry", card.expiry || "");
  }

  function renderOtp(otp) {
    var box = $("v-otp");
    if (!otp || !otp.present) { box.hidden = true; return; }
    box.hidden = false;
    box.classList.toggle("is-static", !otp.live);
    text("v-otp-code", otp.display || "");
    var ring = $("v-otp-ring");
    if (otp.live && otp.period) {
      var ratio = Math.max(0, Math.min(1, (otp.remaining || 0) / otp.period));
      ring.style.setProperty("--progress", (ratio * 100).toFixed(2) + "%");
      text("v-otp-meta", otp.remaining_label || "");
    } else {
      ring.style.setProperty("--progress", "0%");
      text("v-otp-meta", strings().otp_static);
    }
    $("v-otp-change").hidden = false;
    $("v-add-otp").hidden = true;
  }

  function actionButton(kind, title, glyph, onClick) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "icon-act";
    button.dataset.act = kind;
    button.title = title;
    button.setAttribute("aria-label", title);
    button.innerHTML = glyph;
    button.addEventListener("click", onClick);
    return button;
  }

  function renderFields() {
    var list = $("v-fields");
    list.textContent = "";
    var fields = (state && state.fields) || [];
    $("v-add-otp").hidden = !(state && state.has_entry && !(state.otp && state.otp.present));
    if (!fields.length) { return; }
    fields.forEach(function (field) { list.appendChild(fieldRow(field)); });
  }

  function fieldRow(field) {
    var row = document.createElement("div");
    row.className = "field";
    row.dataset.key = field.key;

    var body = document.createElement("div");
    body.className = "field__body";

    var name = document.createElement("span");
    name.className = "field__label";
    name.textContent = field.label || "";
    body.appendChild(name);

    var editing = editingKey === field.key;
    var shown = revealed[field.key] || !field.secret;
    if (editing) {
      row.classList.add("is-editing");
      var input = document.createElement("input");
      input.type = field.secret ? "password" : "text";
      input.className = "field__input" + (field.mono ? " is-mono" : "");
      input.value = field.value || "";
      input.id = "v-edit-" + field.key;
      input.autocomplete = "off";
      input.spellcheck = false;
      body.appendChild(input);
      setTimeout(function () { input.focus(); input.select(); }, 0);
      input.addEventListener("keydown", function (event) {
        if (event.key === "Enter") { event.preventDefault(); commitEdit(field, input.value); }
        else if (event.key === "Escape") { event.preventDefault(); editingKey = null; renderFields(); }
      });
    } else {
      var value = document.createElement("span");
      value.className = "field__value"
        + (field.mono ? " is-mono" : "")
        + (field.secret && !shown ? " is-secret" : " is-shown")
        + (!field.value ? " is-empty" : "");
      value.textContent = field.value || strings().empty_value || "—";
      if (field.secret && !shown) {
        value.textContent = "•".repeat(Math.min(12, Math.max(6, String(field.value || "").length)));
      }
      body.appendChild(value);
    }
    row.appendChild(body);

    var actions = document.createElement("div");
    actions.className = "field__actions";
    if (!editing) {
      if (field.secret) {
        actions.appendChild(actionButton(
          "reveal", strings().reveal, shown ? ICONS.eyeOff : ICONS.eye,
          function () {
            revealed[field.key] = !revealed[field.key];
            renderFields();
          }
        ));
        actions.lastChild.classList.toggle("is-on", !!shown);
      }
      if (field.value) {
        actions.appendChild(actionButton("copy", strings().copy, ICONS.copy, function () {
          copy(field.key);
        }));
      }
      if (field.generate) {
        actions.appendChild(actionButton("generate", strings().generate, ICONS.dice, function () {
          generatePassword();
        }));
      }
      if (field.link) {
        actions.appendChild(actionButton("open", strings().open_site, ICONS.link, function () {
          bridgeOpen(field.value);
        }));
      }
      if (field.editable) {
        actions.appendChild(actionButton("edit", strings().edit, ICONS.edit, function () {
          editingKey = field.key;
          renderFields();
        }));
      }
    } else {
      actions.appendChild(actionButton("save", strings().save, ICONS.check, function () {
        commitEdit(field, $("v-edit-" + field.key) ? $("v-edit-" + field.key).value : "");
      }));
      actions.appendChild(actionButton("cancel", strings().cancel, ICONS.x, function () {
        editingKey = null;
        renderFields();
      }));
    }
    row.appendChild(actions);
    return row;
  }

  function renderSecret() {
    var hasEntry = !!(state && state.has_entry);
    var raw = (state && state.raw) || "";
    var box = $("v-secret");
    if (hasEntry || !raw.trim()) { box.hidden = true; return; }
    box.hidden = false;
    text("v-secret-text", raw);
  }

  function renderRaw() {
    var raw = $("v-raw");
    raw.hidden = !rawMode;
    $("v-entry-scroll").classList.toggle("is-raw", rawMode);
    $("v-raw-toggle").setAttribute("aria-pressed", rawMode ? "true" : "false");
    if (rawMode) {
      var area = $("v-raw-text");
      if (!rawDirty) {
        rawBuffer = (state && state.raw) || "";
        area.value = rawBuffer;
      }
    }
  }

  function renderNote() {
    var note = (state && state.note) || "";
    var body = $("v-note-body");
    var editor = $("v-note-editor");
    body.textContent = note;
    body.hidden = noteEditing || !note;
    $("v-note-empty").hidden = noteEditing || !!note;
    $("v-note-edit").hidden = noteEditing;
    editor.hidden = !noteEditing;
    if (noteEditing) {
      var area = $("v-note-text");
      if (area.value !== noteBuffer) { area.value = noteBuffer; }
    }
  }

  function startNoteEdit() {
    noteEditing = true;
    noteBuffer = (state && state.note) || "";
    renderNote();
    var area = $("v-note-text");
    setTimeout(function () { area.focus(); area.setSelectionRange(area.value.length, area.value.length); }, 0);
  }

  function cancelNoteEdit() {
    noteEditing = false;
    noteBuffer = "";
    renderNote();
  }

  function applyNote() {
    if (!bridge) { return; }
    var value = $("v-note-text").value;
    bridge.set_note(value).then(function (raw) {
      var result = JSON.parse(raw || "{}");
      noteEditing = false;
      noteBuffer = "";
      if (result.state) { applyState(result.state); }
      if (result.ok) { toast(strings().note_applied); }
      else { toast(result.error || strings().save_failed, true); }
    });
  }

  function renderIcon() {
    var icon = (state && state.icon) || "";
    var img = $("v-badge-img");
    var svg = $("v-badge-svg");
    img.hidden = !icon;
    svg.hidden = !!icon;
    if (icon) { img.src = icon; } else { img.removeAttribute("src"); }
    $("v-remove-icon").hidden = !icon;
  }

  function setIconBusy(busy) {
    var button = $("v-fetch-icon");
    button.classList.toggle("is-busy", !!busy);
    button.disabled = !!busy;
  }

  function fetchIcon() {
    if (!bridge || $("v-fetch-icon").classList.contains("is-busy")) { return; }
    setIconBusy(true);
    toast(strings().icon_fetching);
    bridge.fetch_icon().then(function (raw) {
      var result = JSON.parse(raw || "{}");
      if (!result.ok) {
        setIconBusy(false);
        toast(result.error || strings().icon_failed, true);
        return;
      }
      if (result.pending) { pollIcon(String(result.id), 0); }
      else { setIconBusy(false); }
    });
  }

  function pollIcon(id, tries) {
    bridge.icon_status(id).then(function (raw) {
      var result = JSON.parse(raw || "{}");
      if (!result.done) {
        if (tries < 120) { setTimeout(function () { pollIcon(id, tries + 1); }, 400); }
        else { setIconBusy(false); toast(strings().icon_failed, true); }
        return;
      }
      setIconBusy(false);
      if (result.state) { applyState(result.state); }
      if (result.ok) { toast(strings().icon_saved); }
      else { toast(result.error || strings().icon_failed, true); }
    }).catch(function () { setIconBusy(false); });
  }

  function removeIcon() {
    if (!bridge) { return; }
    bridge.clear_icon().then(function (raw) {
      var result = JSON.parse(raw || "{}");
      if (result.state) { applyState(result.state); }
      toast(result.ok ? strings().icon_removed : (result.error || strings().icon_failed), !result.ok);
    });
  }

  function switchTab(tab) {
    activeTab = tab === "note" ? "note" : "entry";
    $("v-entry").hidden = activeTab !== "entry";
    $("v-note").hidden = activeTab !== "note";
    $("v-tab-entry").classList.toggle("is-active", activeTab === "entry");
    $("v-tab-note").classList.toggle("is-active", activeTab === "note");
    $("v-tab-entry").setAttribute("aria-selected", activeTab === "entry" ? "true" : "false");
    $("v-tab-note").setAttribute("aria-selected", activeTab === "note" ? "true" : "false");
  }

  /* ------------------------------------------------------------------ otp */
  function scheduleOtpTick() {
    if (otpTimer) { clearInterval(otpTimer); otpTimer = null; }
    if (!state || !state.otp || !state.otp.present || !state.otp.live) { return; }
    otpTimer = setInterval(function () {
      if (!bridge) { return; }
      bridge.otp().then(function (raw) {
        var fresh = JSON.parse(raw || "{}");
        if (!fresh || !fresh.present) { return; }
        state.otp = fresh;
        renderOtp(fresh);
      }).catch(function () { /* a closed window stops the timer with it */ });
    }, 1000);
  }

  /* --------------------------------------------------------------- actions */
  function copy(key) {
    if (!bridge) { return; }
    bridge.copy(key).then(function (raw) {
      var result = JSON.parse(raw || "{}");
      if (result.ok) { toast(strings().copied); }
      else { toast(result.error || strings().copy_failed, true); }
    });
  }

  function commitEdit(field, value) {
    if (!bridge) { return; }
    bridge.set_field(field.key, value == null ? "" : String(value)).then(function (raw) {
      var result = JSON.parse(raw || "{}");
      editingKey = null;
      if (result.state) { applyState(result.state); }
      if (!result.ok && result.error) { toast(result.error, true); }
    });
  }

  function generatePassword() {
    if (!bridge) { return; }
    bridge.generate_password().then(function (raw) {
      var result = JSON.parse(raw || "{}");
      if (result.state) { applyState(result.state); }
      if (result.ok) {
        revealed["password"] = true;
        renderFields();
        toast(strings().generated);
      } else {
        toast(result.error || strings().save_failed, true);
      }
    });
  }

  function save() {
    if (!bridge) { return; }
    var current = rawDirty ? rawBuffer : ((state && state.raw) || "");
    bridge.save(current).then(function (raw) {
      var result = JSON.parse(raw || "{}");
      rawDirty = false;
      rawBuffer = (result.state && result.state.raw) || current;
      if (result.state) { applyState(result.state); }
      if (result.ok) { toast(strings().saved); }
      else { toast(result.error || strings().save_failed, true); }
    });
  }

  function bridgeOpen(value) {
    if (!bridge || !value) { return; }
    bridge.open_url(String(value)).then(function (raw) {
      var result = JSON.parse(raw || "{}");
      if (!result.ok) { toast(strings().open_failed, true); }
    });
  }

  function requestClose() {
    if (!bridge) { window.close(); return; }
    var done = rawDirty ? bridge.set_raw(rawBuffer) : Promise.resolve("{}");
    done.then(function () { return bridge.close(); })
      .then(function () {
        if (rawDirty) { rawDirty = false; }
      });
  }

  function askValue(title, hint, initial, confirmLabel) {
    return new Promise(function (resolve) {
      modalResolve = resolve;
      text("v-modal-title", title);
      text("v-modal-hint", hint || "");
      text("v-modal-ok", confirmLabel || strings().save);
      text("v-modal-cancel", strings().cancel);
      var input = $("v-modal-input");
      input.value = typeof initial === "string" ? initial : "";
      $("v-modal").hidden = false;
      setTimeout(function () { input.focus(); input.select(); }, 0);
    });
  }

  function closeModal(value) {
    $("v-modal").hidden = true;
    var resolve = modalResolve;
    modalResolve = null;
    if (resolve) { resolve(value); }
  }

  function addOtp(initial, errorText) {
    var hasOtp = !!(state && state.otp && state.otp.present);
    askValue(
      hasOtp ? strings().change_otp : strings().add_otp,
      errorText || strings().add_otp_prompt,
      initial || "",
      strings().save
    ).then(function (value) {
      if (value == null) { return; }
      bridge.set_otp(String(value)).then(function (raw) {
        var result = JSON.parse(raw || "{}");
        if (!result.ok) {
          addOtp(String(value), result.error || strings().save_failed);
          return;
        }
        if (result.state) { applyState(result.state); }
        toast(strings().saved);
      });
    });
  }

  /* ------------------------------------------------------------------ wiring */
  function wire() {
    $("v-tab-entry").addEventListener("click", function () { switchTab("entry"); });
    $("v-tab-note").addEventListener("click", function () { switchTab("note"); });
    $("v-note-edit").addEventListener("click", startNoteEdit);
    $("v-note-apply").addEventListener("click", applyNote);
    $("v-note-cancel").addEventListener("click", cancelNoteEdit);
    $("v-note-text").addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        applyNote();
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cancelNoteEdit();
      }
    });
    $("v-save").addEventListener("click", save);
    $("v-copy-all").addEventListener("click", function () { copy("all"); });
    $("v-secret-copy").addEventListener("click", function () { copy("all"); });
    $("v-otp-copy").addEventListener("click", function () { copy("otp"); });
    $("v-otp-change").addEventListener("click", function () { addOtp(); });
    $("v-add-otp-btn").addEventListener("click", function () { addOtp(); });
    $("v-close").addEventListener("click", requestClose);
    $("v-close2").addEventListener("click", requestClose);
    $("v-fetch-icon").addEventListener("click", fetchIcon);
    $("v-remove-icon").addEventListener("click", removeIcon);

    $("v-raw-toggle").addEventListener("click", function () {
      rawMode = !rawMode;
      if (rawMode) {
        rawBuffer = (state && state.raw) || "";
        rawDirty = false;
        $("v-raw-text").value = rawBuffer;
        renderRaw();
      } else {
        var done = rawDirty && bridge ? bridge.set_raw(rawBuffer) : Promise.resolve("{}");
        done.then(function (raw) {
          var result = JSON.parse(raw || "{}");
          if (result.state) { state = result.state; }
          renderRaw();
          if (state) { applyState(state); }
        });
      }
      $("v-save").disabled = !(state && state.dirty) && !rawDirty;
    });

    $("v-raw-text").addEventListener("input", function (event) {
      rawBuffer = event.target.value;
      rawDirty = true;
      $("v-dirty").hidden = false;
      text("v-dirty", strings().changed);
      $("v-save").disabled = false;
      if (rawTimer) { clearTimeout(rawTimer); }
      rawTimer = setTimeout(function () {
        if (!bridge) { return; }
        bridge.set_raw(rawBuffer).then(function (raw) {
          var result = JSON.parse(raw || "{}");
          if (result.state) {
            state = result.state;
            state.dirty = true;
          }
        });
      }, 450);
    });

    $("v-modal-ok").addEventListener("click", function () {
      closeModal($("v-modal-input").value);
    });
    $("v-modal-cancel").addEventListener("click", function () { closeModal(null); });
    $("v-modal").addEventListener("click", function (event) {
      if (event.target === $("v-modal")) { closeModal(null); }
    });
    $("v-modal-input").addEventListener("keydown", function (event) {
      if (event.key === "Enter") { event.preventDefault(); closeModal($("v-modal-input").value); }
      if (event.key === "Escape") { event.preventDefault(); closeModal(null); }
    });

    document.addEventListener("keydown", function (event) {
      var tag = (event.target && event.target.tagName) || "";
      var typing = tag === "INPUT" || tag === "TEXTAREA";
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        save();
        return;
      }
      if (event.key === "Escape" && !typing && $("v-modal").hidden) {
        event.preventDefault();
        requestClose();
      }
    });
  }

  /* ------------------------------------------------------------------- boot */
  function connect() {
    if (typeof QWebChannel !== "function" || !window.qt || !qt.webChannelTransport) {
      fallback("no QWebChannel transport");
      return;
    }
    new QWebChannel(qt.webChannelTransport, function (channel) {
      bridge = channel.objects.viewer;
      if (!bridge) { fallback("no viewer bridge"); return; }
      refresh();
    });
  }

  function fallback(message) {
    var empty = $("v-empty");
    empty.hidden = false;
    empty.textContent = message;
  }

  function refresh() {
    if (!bridge) { return; }
    editingKey = null;
    rawMode = false;
    rawDirty = false;
    noteEditing = false;
    noteBuffer = "";
    setIconBusy(false);
    revealed = Object.create(null);
    bridge.state().then(function (raw) {
      applyState(JSON.parse(raw || "{}"));
      switchTab("entry");
      renderRaw();
    }).catch(function () { /* the window is closing */ });
  }

  window.__viewerRefresh = refresh;

  wire();
  connect();
})();
