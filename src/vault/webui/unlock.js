/* Secure Vault - desktop unlock page (QWebChannel client). */
(function () {
  "use strict";

  var bridge = null;
  var state = { strings: {}, fingerprint: {} };
  var els = {};
  var lastError = "";
  var busyLocal = false;

  function $(id) { return document.getElementById(id); }

  function setText(id, text) {
    var el = $(id);
    if (el) { el.textContent = text || ""; }
  }

  function setHidden(id, hidden) {
    var el = $(id);
    if (el) { el.hidden = !!hidden; }
  }

  function strings() { return state.strings || {}; }

  function buildLanguages() {
    var select = els.language;
    if (!select) { return; }
    var langs = strings().languages || [];
    var signature = langs.map(function (l) { return l.code + ":" + l.label; }).join("|");
    if (select.getAttribute("data-signature") !== signature) {
      select.textContent = "";
      langs.forEach(function (lang) {
        var option = document.createElement("option");
        option.value = lang.code;
        option.textContent = lang.label;
        select.appendChild(option);
      });
      select.setAttribute("data-signature", signature);
    }
    select.hidden = langs.length < 2;
    if (state.lang) { select.value = state.lang; }
  }

  function applyStrings() {
    var s = strings();
    setText("unlock-title", s.title);
    setText("unlock-subtitle", s.subtitle);
    setText("unlock-password-label", s.password);
    setText("unlock-label", state.password_busy ? s.unlocking : s.unlock);
    setText("unlock-open", s.open_another);
    setText("unlock-create", s.create_new);
    setText("unlock-import", s.import_s3);
    setText("unlock-or", s.or);
    setText("unlock-fingerprint-title",
      state.busy ? (s.fingerprint_waiting || s.fingerprint) : s.fingerprint);
    setText("unlock-fingerprint-enable", s.fingerprint_enable);
    setText("unlock-fingerprint-cancel", s.cancel);
    setText("login-footer", s.footer);
    setText("caps-hint", s.caps_lock);
    if (els.password) {
      els.password.placeholder = s.password_placeholder || "";
    }
    if (els.eye) {
      var show = els.password && els.password.type === "text";
      els.eye.setAttribute("aria-label", show ? s.password_hide : s.password_show);
    }
    if (els.language) {
      els.language.setAttribute("aria-label", s.language);
      els.language.setAttribute("title", s.language);
    }
    if (s.title) { document.title = s.title; }
  }

  function shake() {
    var form = els.form;
    if (!form) { return; }
    form.classList.remove("is-shaking");
    void form.offsetWidth;
    form.classList.add("is-shaking");
    form.addEventListener("animationend", function () {
      form.classList.remove("is-shaking");
    }, { once: true });
  }

  function showError(message, shakeNow) {
    var el = els.error;
    if (!el) { return; }
    el.hidden = !message;
    el.textContent = message || "";
    if (message && shakeNow) { shake(); }
  }

  function applyState(next) {
    state = next || {};
    var s = strings();
    document.documentElement.lang = state.lang || "fa";
    document.documentElement.dir = state.dir || (state.lang === "en" ? "ltr" : "rtl");
    document.documentElement.setAttribute("data-theme", state.theme || "dark");

    buildLanguages();
    applyStrings();

    if (els.vault) {
      els.vault.hidden = !state.vault_path;
      els.vault.textContent = state.vault_path || "";
      els.vault.title = state.vault_path || "";
    }

    var error = state.error || "";
    showError(error, error && error !== lastError);
    lastError = error;

    if (els.lockout) {
      els.lockout.hidden = !state.lockout;
      els.lockout.textContent = state.lockout || "";
    }

    var disabled = !!state.password_disabled;
    if (els.password) { els.password.disabled = disabled; }
    if (els.eye) { els.eye.disabled = disabled; }
    if (els.submit) {
      els.submit.disabled = !!state.unlock_disabled;
      els.submit.classList.toggle("is-busy", !!state.password_busy);
    }

    var fp = state.fingerprint || {};
    var hint = fp.hint || "";
    var status = fp.status || "";
    var enabled = !!fp.enabled;
    var available = !!fp.available;
    var busy = !!state.busy;
    var show = enabled || available || !!hint || !!status || busy;

    if (els.fpBlock) {
      els.fpBlock.hidden = !show;
      els.fpBlock.classList.toggle("is-waiting", busy);
    }
    setHidden("fingerprint-divider", !(enabled || available));
    if (els.fpButton) {
      els.fpButton.hidden = !enabled;
      els.fpButton.disabled = !enabled || busy;
      els.fpButton.setAttribute("aria-busy", busy ? "true" : "false");
    }
    if (els.fpEnable) {
      els.fpEnable.hidden = !(available && !enabled);
      els.fpEnable.disabled = busy;
    }
    if (els.fpCancel) { els.fpCancel.hidden = !busy; }
    if (els.fpStatus) {
      els.fpStatus.hidden = !status;
      els.fpStatus.textContent = status;
    }
    if (els.fpHint) {
      els.fpHint.hidden = !hint;
      els.fpHint.textContent = hint;
    }

    if (error && els.password && !disabled) {
      try { els.password.focus(); } catch (e) { /* ignore */ }
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!bridge || !els.password || els.password.disabled || busyLocal) { return; }
    var value = els.password.value;
    if (!value) {
      var message = strings().password_required || "";
      showError(message, true);
      els.password.focus();
      return;
    }
    busyLocal = true;
    if (els.submit) {
      els.submit.classList.add("is-busy");
      els.submit.disabled = true;
    }
    if (els.password) { els.password.disabled = true; }
    if (els.eye) { els.eye.disabled = true; }
    setText("unlock-label", strings().unlocking);
    bridge.unlock(value);
  }

  function bind() {
    els = {
      form: $("login-form"),
      password: $("unlock-password"),
      eye: $("password-toggle"),
      caps: $("caps-hint"),
      error: $("unlock-error"),
      lockout: $("unlock-lockout"),
      submit: $("unlock-button"),
      vault: $("unlock-vault"),
      language: $("lang-select-login"),
      fpBlock: $("fingerprint-block"),
      fpButton: $("fingerprint-button"),
      fpEnable: $("unlock-fingerprint-enable"),
      fpCancel: $("unlock-fingerprint-cancel"),
      fpStatus: $("unlock-fingerprint-status"),
      fpHint: $("unlock-fingerprint-hint")
    };

    if (els.form) { els.form.addEventListener("submit", submit); }

    if (els.eye && els.password) {
      els.eye.addEventListener("click", function () {
        var show = els.password.type === "password";
        els.password.type = show ? "text" : "password";
        els.eye.setAttribute("aria-pressed", show ? "true" : "false");
        applyStrings();
        try {
          els.password.focus();
          els.password.setSelectionRange(els.password.value.length, els.password.value.length);
        } catch (e) { /* ignore */ }
      });
    }

    if (els.password) {
      els.password.addEventListener("input", function () {
        if (bridge) { bridge.passwordChanged(els.password.value); }
        if (els.error && !els.error.hidden) { showError("", false); }
        busyLocal = false;
        if (els.submit && !els.submit.classList.contains("is-busy")) { /* keep state */ }
      });
      var syncCaps = function (ev) {
        if (!els.caps || typeof ev.getModifierState !== "function") { return; }
        els.caps.hidden = !ev.getModifierState("CapsLock");
      };
      els.password.addEventListener("keydown", syncCaps);
      els.password.addEventListener("keyup", syncCaps);
      window.addEventListener("blur", function () {
        if (els.caps) { els.caps.hidden = true; }
      });
      els.password.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape") {
          els.password.value = "";
          showError("", false);
          if (bridge) { bridge.passwordChanged(""); }
        }
      });
    }

    if (els.language) {
      els.language.addEventListener("change", function () {
        if (bridge) { bridge.setLanguage(els.language.value); }
      });
    }

    var actions = [
      ["unlock-open", "openVault"],
      ["unlock-create", "createVault"],
      ["unlock-import", "importVault"]
    ];
    actions.forEach(function (pair) {
      var el = $(pair[0]);
      if (!el) { return; }
      el.addEventListener("click", function () {
        if (bridge) { bridge[pair[1]](); }
      });
    });

    if (els.fpButton) {
      els.fpButton.addEventListener("click", function () {
        if (bridge && !els.fpButton.disabled) { bridge.fingerprint(); }
      });
    }
    if (els.fpEnable) {
      els.fpEnable.addEventListener("click", function () {
        if (bridge) { bridge.enableFingerprint(); }
      });
    }
    if (els.fpCancel) {
      els.fpCancel.addEventListener("click", function () {
        if (bridge) { bridge.cancelScan(); }
      });
    }

    if (els.password) {
      try { els.password.focus(); } catch (e) { /* ignore */ }
    }
  }

  function connect() {
    if (!window.qt || !window.qt.webChannelTransport || typeof QWebChannel !== "function") {
      window.setTimeout(connect, 100);
      return;
    }
    new QWebChannel(window.qt.webChannelTransport, function (channel) {
      bridge = channel.objects.unlock;
      if (!bridge) { return; }
      bridge.ready();
    });
  }

  window.vaultUnlock = {
    applyState: function (next) {
      busyLocal = false;
      applyState(next);
    },
    setPassword: function (value) {
      if (els.password) { els.password.value = value || ""; }
    },
    clearPassword: function () {
      if (!els.password) { return; }
      els.password.value = "";
      els.password.type = "password";
      if (els.eye) {
        els.eye.setAttribute("aria-pressed", "false");
        applyStrings();
      }
    },
    focusPassword: function () {
      if (els.password && !els.password.disabled) {
        try { els.password.focus(); } catch (e) { /* ignore */ }
      }
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { bind(); connect(); });
  } else {
    bind();
    connect();
  }
})();
