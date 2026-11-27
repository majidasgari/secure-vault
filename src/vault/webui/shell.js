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
})();
