"""
Start-up after an update (js/boot-guard.js), in headless Chromium against the
local server.

A browser that still has an old copy of one app file cached loads it next to
the new ones, and no module runs ("does not provide an export named ...").
The guard fetches every app script again past the cache and reloads once. If
the app still cannot start it stops there (no reload loop) and the banner
shows the browser's message. A normal start is not reloaded, and the
single-file build does not include the guard.

The stale file is simulated with a route that serves last version's
js/constants.js (without a newer export) until a request bypasses the cache.
"""

import os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright
from unlock_helper import prepare_browser, test_single_file

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("E2E_PORT", "8786"))
URL = f"http://127.0.0.1:{PORT}/index.html"
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))


CURRENT = open(os.path.join(ROOT, "js", "constants.js"), encoding="utf-8").read()
# Last version's file: the same, without the export added since.
STALE = re.sub(r"export const TEMPLATE_SECTIONS = [^;]+;", "", CURRENT)
assert STALE != CURRENT, "tests/e2e_boot.py: the export it removes has gone; pick another"


def stale_cache(ctx, heals=True):
    """Serves the old constants.js until a fetch bypasses the cache (if heals)."""
    state = {"stale": True, "bypassed": 0, "loads": 0}

    def handle(route):
        # The guard's own requests are fetches (cache: "reload"); the page's are scripts.
        bypass = route.request.resource_type == "fetch"
        if bypass:
            state["bypassed"] += 1
            if heals:
                state["stale"] = False
        route.fulfill(status=200, content_type="text/javascript", body=STALE if state["stale"] else CURRENT)

    ctx.route("**/js/constants.js", handle)
    return state


server = subprocess.Popen([sys.executable, os.path.join(ROOT, "serve.py"), str(PORT), "--no-browser"],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
try:
    with sync_playwright() as p:
        browser = prepare_browser(p.chromium.launch())

        # A normal start: no repair, no reload.
        ctx = browser.new_context()
        page = ctx.new_page()
        loads = []
        page.on("load", lambda: loads.append(1))
        page.goto(URL)
        page.wait_for_timeout(1200)
        check("a normal start runs the app and is not reloaded",
              page.locator("#bootError").count() == 0 and len(loads) == 1, f"loads={len(loads)}")
        ctx.close()

        # An old file in the cache: repaired by one reload.
        ctx = browser.new_context()
        state = stale_cache(ctx)
        page = ctx.new_page()
        loads = []
        page.on("load", lambda: loads.append(1))
        page.goto(URL)
        page.wait_for_timeout(3000)
        started = page.locator("#bootError").count() == 0
        check("with an old cached file, the app fetches its scripts again past the cache and starts after one reload",
              started and state["bypassed"] >= 1 and len(loads) == 2, f"started={started} bypassed={state['bypassed']} loads={len(loads)}")
        fetched = page.evaluate("() => performance.getEntriesByType('resource').length")
        check("and the app works after it (the lock is open, the editor is there)", page.is_visible("#invoiceNumber"), str(fetched))
        page.reload()
        page.wait_for_timeout(1000)
        check("a later reload in the same tab starts normally", page.locator("#bootError").count() == 0)
        ctx.close()

        # Still broken after the repair: no loop, and the browser's message is shown.
        ctx = browser.new_context()
        state = stale_cache(ctx, heals=False)
        page = ctx.new_page()
        loads = []
        page.on("load", lambda: loads.append(1))
        page.goto(URL)
        page.wait_for_timeout(5000)
        detail = page.text_content("#bootErrorDetail") if page.locator("#bootErrorDetail").count() else ""
        check("if it still cannot start, it reloads only once and stops",
              len(loads) == 2 and page.locator("#bootError").count() == 1, f"loads={len(loads)}")
        check("and the banner shows the browser's message", page.is_visible("#bootError") and "TEMPLATE_SECTIONS" in (detail or ""), detail)
        ctx.close()

        # The guard finds every app script by following the imports.
        ctx = browser.new_context()
        page = ctx.new_page()
        page.goto(URL)
        page.wait_for_timeout(800)
        loaded = page.evaluate("""() => [...new Set(performance.getEntriesByType('resource').map(e => new URL(e.name).pathname)
            .filter(p => p.startsWith('/js/') && p.endsWith('.js') && p !== '/js/boot-guard.js'))].sort()""")
        ctx.close()
        ctx = browser.new_context()
        seen = set()
        ctx.route("**/js/**", lambda route: (seen.add(route.request.url.split("127.0.0.1:%d" % PORT)[1].split("?")[0])
                                             if route.request.resource_type == "fetch" else None, route.continue_())[1])
        stale_state = stale_cache(ctx, heals=True)
        page = ctx.new_page()
        page.goto(URL)
        page.wait_for_timeout(3000)
        missing = [f for f in loaded if f not in seen and f != "/js/constants.js"]
        check("the repair fetches again every script the app loads at start", loaded and not missing, f"missing {missing[:5]}")
        ctx.close()

        # The single-file build has no guard and no separate scripts to mix.
        single = test_single_file()
        html = open(single, encoding="utf-8").read()
        check("SA-Invoice-Generator.html does not include the guard", "src=\"js/boot-guard.js\"" not in html)
        browser.close()
finally:
    server.terminate()

print(f"\n{sum(results)} passed, {len(results) - sum(results)} failed")
sys.exit(0 if all(results) else 1)
