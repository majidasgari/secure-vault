/* The desktop shell's bootstrap: loaded only when the page runs inside Qt.
 *
 * The standalone web server never serves this file; the shell injects it into index.html. It
 * creates the QWebChannel bridge *before* app.js runs and exposes the two things the SPA needs
 * to know it is not in a browser:
 *
 *   window.__VAULT_SHELL__   – true, so the transport switches to the bridge
 *   window.vaultShell        – post()/native(): the in-process API and the native actions
 *
 * There is no token and no port here: the bridge *is* the transport, and only this document
 * can reach it.
 *
 * It also owns the *window*: with the system title bar off (Settings → General, the default) the
 * page is the window — it rounds its own corners (styles.css) and draws the three window buttons,
 * the drag strip and the edge resize. Qt only does the moving: a Wayland client may not place
 * itself, so a press hands the drag to the compositor (startSystemMove/startSystemResize).
 */
(function () {
  "use strict";
  window.__VAULT_SHELL__ = true;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var tag = document.createElement("script");
      tag.src = src;
      tag.onload = function () { resolve(); };
      tag.onerror = function () { reject(new Error("failed to load " + src)); };
      (document.head || document.documentElement).appendChild(tag);
    });
  }

  window.__vaultBridgeReady = loadScript("/vendor/qwebchannel.js").then(function () {
    return new Promise(function (resolve, reject) {
      if (typeof QWebChannel !== "function" || !window.qt || !qt.webChannelTransport) {
        reject(new Error("no QWebChannel transport"));
        return;
      }
      new QWebChannel(qt.webChannelTransport, function (channel) {
        var bridge = channel.objects.vault;
        if (!bridge) { reject(new Error("no vault bridge")); return; }
        bridge.event.connect(function (payload) {
          if (typeof window.__vaultShellEvent === "function") {
            try { window.__vaultShellEvent(JSON.parse(payload)); } catch (err) { /* ignore */ }
          }
        });
        resolve(bridge);
      });
    });
  });

  window.vaultShell = {
    /* One POST through the bridge; returns {status, ok, data} exactly like request(). */
    post: function (path, body, headers) {
      return window.__vaultBridgeReady.then(function (bridge) {
        return bridge.post(path, JSON.stringify({
          body: body === undefined ? null : body,
          headers: headers || {}
        }));
      }).then(function (raw) {
        var parsed = JSON.parse(raw);
        var data = null;
        try { data = parsed.body ? JSON.parse(parsed.body) : null; } catch (err) { data = null; }
        return { status: parsed.status, ok: parsed.status >= 200 && parsed.status < 300, data: data };
      });
    },
    /* One native action (settings, open, external, download …). */
    native: function (name, args) {
      return window.__vaultBridgeReady.then(function (bridge) {
        return bridge.native_call(name, JSON.stringify(args || {}));
      }).then(function (raw) { return JSON.parse(raw || "{}"); });
    }
  };

  /* -------------------------------------------------------------------- the window */
  /* Band along a window edge that starts a resize instead of a click. */
  var EDGE = 6;
  var CURSORS = {
    "left": "ew-resize", "right": "ew-resize", "top": "ns-resize", "bottom": "ns-resize",
    "left top": "nwse-resize", "right bottom": "nwse-resize",
    "right top": "nesw-resize", "left bottom": "nesw-resize"
  };
  /* Controls are click targets, never drag handles. */
  var NO_DRAG = "button, input, select, textarea, a, label, form, [contenteditable], [data-window-nodrag]";

  function windowAction(action, extra) {
    var args = { action: action };
    for (var key in (extra || {})) { args[key] = extra[key]; }
    window.vaultShell.native("window", args);
  }

  function edgesAt(x, y) {
    var sides = [];
    if (x < EDGE) { sides.push("left"); } else if (x > window.innerWidth - EDGE) { sides.push("right"); }
    if (y < EDGE) { sides.push("top"); } else if (y > window.innerHeight - EDGE) { sides.push("bottom"); }
    return sides.join(" ");
  }

  /* Called by the shell on load and on every window-state change. */
  function applyChrome(state) {
    state = state || {};
    var root = document.documentElement;
    var maximized = !!state.maximized;
    root.classList.toggle("frameless", !!state.frameless);
    root.classList.toggle("maximized", maximized);
    /* A maximized window sits on the screen edges: rounded corners would show the desktop. */
    root.style.setProperty("--window-radius", (maximized ? 0 : (state.radius || 12)) + "px");
    var button = document.getElementById("btn-win-max");
    if (button) {
      //: The icon is two SVGs in the button; `html.maximized` picks which one is drawn.
      button.setAttribute("data-i18n-title", maximized ? "win.restore" : "win.maximize");
      /* app.js re-applies the titles (its applyI18n is private). */
      window.dispatchEvent(new Event("vault:chrome"));
    }
  }

  window.vaultShellChrome = { apply: applyChrome };

  document.addEventListener("DOMContentLoaded", function () {
    function frameless() { return document.documentElement.classList.contains("frameless"); }

    document.addEventListener("click", function (ev) {
      var target = ev.target.closest && ev.target.closest("#win-controls [data-win-action]");
      if (!target) { return; }
      ev.preventDefault();
      windowAction(target.getAttribute("data-win-action"));
    });

    var lastPress = { at: 0, x: 0, y: 0 };
    document.addEventListener("mousedown", function (ev) {
      if (ev.button !== 0 || !frameless()) { return; }
      var edges = edgesAt(ev.clientX, ev.clientY);
      if (edges) { ev.preventDefault(); windowAction("resize", { edges: edges }); return; }
      if (!ev.target.closest || !ev.target.closest("[data-window-drag]")) { return; }
      if (ev.target.closest(NO_DRAG)) { return; }
      ev.preventDefault();
      /* Two presses in quick succession toggle maximize here: the first one hands the pointer to
         the compositor, so the browser's own dblclick never arrives. */
      var now = Date.now();
      var repeat = now - lastPress.at < 400 &&
        Math.abs(ev.clientX - lastPress.x) < 6 && Math.abs(ev.clientY - lastPress.y) < 6;
      lastPress = { at: now, x: ev.clientX, y: ev.clientY };
      windowAction(repeat ? "maximize" : "move");
    });

    /* The resize band needs a resize cursor, or the edge looks like dead space. */
    document.addEventListener("mousemove", function (ev) {
      var cursor = frameless() ? (CURSORS[edgesAt(ev.clientX, ev.clientY)] || "") : "";
      if (document.documentElement.style.cursor !== cursor) {
        document.documentElement.style.cursor = cursor;
        document.body.style.cursor = cursor;
      }
    });
  });
})();
