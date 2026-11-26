/*
 * Start-up guard: a classic script (not a module), so it runs even when the
 * app's modules cannot.
 *
 * After an update, a browser can still hold some of the old app files in its
 * cache (GitHub Pages lets it keep them for 10 minutes) and load them next to
 * new ones. A new file that needs something the old one does not have stops
 * every module from running ("does not provide an export named ..."), and
 * only the "could not start" banner is left.
 *
 * When that happens, this fetches every app script again past the cache (so
 * the cache now holds the new ones) and reloads the page, once per tab
 * session. If the app still cannot start, the banner shows the browser's own
 * error so it can be reported. js/app.js removes #bootError as it starts,
 * which is how this knows it did.
 *
 * Not used by SA-Invoice-Generator.html, which is one file and cannot mix
 * versions (tools/build-single-file.mjs leaves this script out).
 */
(function () {
  "use strict";
  var KEY = "saInvoiceGenerator.bootRepair";
  var started = function () { return !document.getElementById("bootError"); };
  var firstError = "";
  var acting = false;

  function store(action) {
    try {
      if (action === "get") return sessionStorage.getItem(KEY) === "1";
      if (action === "set") sessionStorage.setItem(KEY, "1");
      else sessionStorage.removeItem(KEY);
      return true;
    } catch (e) {
      return false; // storage blocked: do not risk a reload loop
    }
  }

  function showDetail(text) {
    var el = document.getElementById("bootErrorDetail");
    if (!el || !text) return;
    el.textContent = "Browser message: " + text;
    el.hidden = false;
  }

  /** Every app script, found by following the imports from js/app.js. */
  function refetchAll(entry) {
    var seen = {};
    var IMPORT = /(?:^|[\s;}])(?:import|export)\s[^'"`;]*?from\s*["'](\.{1,2}\/[^"']+)["']|import\s*\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)|(?:^|[\s;])import\s*["'](\.{1,2}\/[^"']+)["']/g;
    function visit(url) {
      if (seen[url]) return Promise.resolve();
      seen[url] = true;
      return fetch(url, { cache: "reload" })
        .then(function (response) { return response.ok ? response.text() : ""; })
        .then(function (source) {
          var next = [];
          var match;
          IMPORT.lastIndex = 0;
          while ((match = IMPORT.exec(source))) next.push(new URL(match[1] || match[2] || match[3], url).href);
          return Promise.all(next.map(visit));
        });
    }
    return visit(new URL(entry, location.href).href);
  }

  function repair() {
    if (acting || started()) return;
    acting = true;
    var canRepair = location.protocol !== "file:" && typeof fetch === "function" && !store("get");
    if (!canRepair || !store("set")) {
      showDetail(firstError);
      return;
    }
    refetchAll("js/app.js").then(reload, reload);
  }

  function reload() {
    location.reload();
  }

  // A module that cannot load or link reports here before "load".
  window.addEventListener("error", function (event) {
    var target = event && event.target;
    if (target && target !== window && target.tagName !== "SCRIPT") return; // an image or font, not the app
    if (!firstError) firstError = (event && event.message) || "A script could not be loaded.";
  }, true);

  // Module scripts have run by "load": if the banner is still there, the app did not start.
  window.addEventListener("load", function () {
    setTimeout(function () {
      if (started()) {
        store("clear");
        return;
      }
      repair();
    }, 0);
  });
})();
