"""Plays a whole session in a headless browser (phone size) and checks there are no JavaScript errors.
   python -m http.server 8790   (in the repo folder), then:  python tests/e2e.py [http://localhost:8790/]"""
import json, os, re, sys, random
from playwright.sync_api import sync_playwright
U = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8790/"
PART = sys.argv[2] if len(sys.argv) > 2 else ""            # only addresses that contain this text
D = {m["id"]: m for m in json.load(open("data/mechanisms.json", encoding="utf-8"))["mechanisms"]}

def taps(ar):
    s = f'.hit-lp[data-a="{ar["s"][1]}"]' if ar["s"][0] == "lp" else f'.hit-bond[data-a="{ar["s"][1]}"][data-b="{ar["s"][2]}"], .hit-bond[data-a="{ar["s"][2]}"][data-b="{ar["s"][1]}"]'
    to = ar["to"]
    e = f'.hit-atom[data-a="{to[1]}"]' if to[0] == "atom" else f'.hit-bond[data-a="{to[1]}"][data-b="{to[2]}"], .hit-bond[data-a="{to[2]}"][data-b="{to[1]}"]'
    return s, e

def run(url, shots=False, lang=None):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None); pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.set_default_timeout(5000); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        if lang:                                        # choose the interface language before the page loads
            pg.add_init_script(f"localStorage.setItem('arrowlab:settings', JSON.stringify({{lang: '{lang}'}}))")
        pg.goto(url); pg.wait_for_timeout(1200)
        seen, n = set(), 0
        for _ in range(400):
            pg.wait_for_timeout(120)
            if pg.locator(".done-box").count(): break
            ent = pg.evaluate("window.__arrowlab && window.__arrowlab.entry && {id: window.__arrowlab.entry.item.id, k: window.__arrowlab.k}")
            if ent and ent["k"] not in seen:
                seen.add(ent["k"]); n += 1
                if shots: pg.screenshot(path=f"/tmp/e2e_{n:02d}.png")
            if pg.locator("svg.mol.interactive .hit-atom").count() and pg.locator(".tag-you").count() and not pg.locator(".say .q").count():
                mid = ent["id"].split(":")[1]; k = int(re.search(r"(?:Step|Steg) (\d+)", pg.locator(".meta").first.inner_text()).group(1)) - 1
                for ar in D[mid]["steps"][k]["arrows"]:
                    s, e = taps(ar)
                    pg.locator(s).first.dispatch_event("click"); pg.locator(e).first.dispatch_event("click"); pg.wait_for_timeout(80)
                pg.wait_for_timeout(600); continue
            if pg.locator(".say .q").count() and pg.locator("svg.mol.interactive").count():   # charge question
                pg.locator("svg.mol.interactive .hit-atom").first.dispatch_event("click"); continue
            if pg.locator(".conf:not([hidden]) .btn").count():                      # answer chosen: say how sure
                pg.locator(".conf:not([hidden]) .btn").first.click(); continue
            if pg.locator(".order .opt:not([disabled]):not(.picked)").count():      # order the steps: tap every card once
                pg.locator(".order .opt:not([disabled]):not(.picked)").first.click(); continue
            if pg.locator("svg.vg.tappable").count() and not pg.locator(".say .btn").count():   # tap on a curve
                pg.locator("svg.vg.tappable").focus(); pg.keyboard.press("ArrowRight"); continue
            if pg.locator("#stage input[type=range]:not([disabled])").count():          # slider: change it until the answer is right
                r = pg.locator("#stage input[type=range]"); lo, hi = float(r.get_attribute("min")), float(r.get_attribute("max"))
                r.fill(str(round(random.uniform(lo, hi), 1))); pg.locator(".mid .btn.primary").first.click(); continue
            opts = pg.locator(".opt:not([disabled])")
            if opts.count():
                opts.nth(random.randrange(opts.count())).click()
                if pg.locator(".conf:not([hidden]) .btn").count(): pg.locator(".conf .btn").first.click()
                continue
            btn = pg.locator(".btn.primary")
            if btn.count(): btn.last.click(); continue
        done = pg.locator(".done-box").count() > 0
        b.close()
        return done, n, errs

if __name__ == "__main__":
    ok = True
    for path, lang in [("play.html", None), ("play.html?m=sn1", None), ("play.html?m=aldol", None), ("play.html?m=appel", None), ("play.html?m=radical_br", None), ("play.html?m=dichlorocarbene", None), *[(f"play.html?m={m}", None) for m in "swern periodate reductive_amination hwe arbuzov diazomethane boc_removal peterson barton_mccombie favorskii mitsunobu gabriel tbs wolff_kishner dess_martin cannizzaro hofmann_rearr corey_winter julia_kocienski sulfonium corey_chaykovsky sulfoxonium dithiane pummerer sulfoxide_elim mislow_evans brook_dithiane martin_sulfurane".split()],
                       ("play.html?r=reduce", None), ("play.html?r=oxidise", "sv"), ("play.html?r=names", None), ("play.html?r=pka", None), ("play.html", "sv"),
                       ("play.html?go=analytical", None), ("play.html?go=electrochemistry/cv", None), ("play.html?go=electrochemistry/follow&all=1", "sv"), ("play.html?go=chromatography/resolution&all=1", None), ("play.html?go=organic/reagents", None)]:
        if PART not in path: continue
        done, n, errs = run(U + path, shots=(path == "play.html" and not lang), lang=lang)
        print(f"{path}{' (' + lang + ')' if lang else ''}: {'finished' if done else 'DID NOT FINISH'} after {n} items, JS errors: {errs or 'none'}")
        ok &= done and not errs
    sys.exit(0 if ok else 1)
