"""Plays a whole session in a headless browser (phone size) and checks there are no JavaScript errors.
   python -m http.server 8790   (in the repo folder), then:  python tests/e2e.py [http://localhost:8790/]"""
import json, os, re, sys, random
from playwright.sync_api import sync_playwright
U = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8790/"
PART = [x for x in (sys.argv[2] if len(sys.argv) > 2 else "").split(",") if x]     # only addresses that contain one of these texts; m=NAME also works for a lesson that is not in the list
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
        for _ in range(900):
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
                r.fill(str(round(random.uniform(lo, hi), 3))); pg.locator(".mid .btn.primary").first.click(); continue
            if pg.locator("svg.fill").count():                                          # electrons in orbitals: tap until the number is right
                have, want = map(int, re.findall(r"\d+", pg.locator(".read").inner_text())[:2])
                if have < want: pg.locator('svg.fill .orb').nth(random.randrange(5)).click(); continue
                if have > want: pg.locator('svg.fill .orb').nth(random.randrange(5)).press("Enter"); continue
            if pg.locator('.cell:not([disabled])', has_text='?').count():                 # a table: fill in every box
                pg.locator('.cell:not([disabled])', has_text='?').first.click(); continue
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
    PAGES = [("play.html", None), ("play.html?m=benzyne", None), ("play.html?m=sn2", "sv"), ("play.html?m=e2", None), ("play.html?r=alkene", None), ("play.html?m=kornblum", None), ("play.html?m=ester_dealkylation", None), ("play.html?m=haloform", None), ("play.html?m=dast", None), ("play.html?m=burgess", None), ("play.html?m=newman_kwart", None), ("play.html?m=lawesson", None), ("play.html?m=ncl", None), ("play.html?m=edc_hobt", None), ("play.html?m=hatu", None), ("play.html?m=thp", None), ("play.html?m=diazonium_iodide", None), ("play.html?m=iodolactonisation", None), ("play.html?m=bbr3_demethyl", None), ("play.html?m=amide_nitrile", None), ("play.html?m=seo2_allylic", None), ("play.html?m=wacker", None), ("play.html?m=hlf", None), ("play.html?m=fries", None), ("play.html?m=metathesis", None), ("play.html?m=nitrone_cyclo", None), ("play.html?m=dakin", None), ("play.html?m=grob", None), ("play.html?m=ms_alpha", None), ("play.html?m=ms_mclafferty", None), ("play.html?m=sam_methyl", None), ("play.html?m=nadph_hydride", None), ("play.html?m=plp_imine", None), ("play.html?m=electro_6", None), ("play.html?m=electro_4", None), ("play.html?m=oae_coupling", None), ("play.html?m=sn1", None), ("play.html?m=aldol", None), ("play.html?m=appel", None), ("play.html?m=radical_br", None), ("play.html?m=dichlorocarbene", None), *[(f"play.html?m={m}", None) for m in "bischler_napieralski skraup hantzsch biginelli passerini ugi perkin stobbe stevens swern periodate reductive_amination hwe arbuzov diazomethane boc_removal peterson barton_mccombie favorskii mitsunobu gabriel tbs wolff_kishner dess_martin cannizzaro hofmann_rearr corey_winter julia_kocienski sulfonium corey_chaykovsky sulfoxonium dithiane pummerer sulfoxide_elim mislow_evans brook_dithiane martin_sulfurane alkyne_na birch suzuki heck sonogashira buchwald stille negishi tsuji_trost smi2_pinacol smi2_lactone disulfide thiol_ene chugaev ramberg_backlund sommelet_hauser eschenmoser_contraction cuaac sharpless evans_aldol mukaiyama crotylboration syn_reduction anti_reduction ireland_claisen wolff curtius shi cbs noyori proline_aldol ellman ddq_pmb andersen sharpless_ad jacobsen trost_aaa neighbour_group e1cb_carbamate benzoin shapiro nazarov baylis_hillman chromic_acid stetter benzilic tiffeneau dienone_phenol oxy_cope smiles_rearr payne overman wittig23 ritter vilsmeier fbw isoborneol bamford_stevens nef pictet_spengler aza_cope fischer_indole von_richter henry knoevenagel darzens strecker prins lossen polonovski schmidt paal_knorr friedlander".split()],
                       ("play.html?r=reduce", None), ("play.html?r=oxidise", "sv"), ("play.html?r=names", None), ("play.html?r=evidence", None), ("play.html?r=evidence", "sv"), ("play.html?r=faster", None), ("play.html?r=books", None), ("play.html?r=books", "sv"), ("play.html?m=miyaura_borylation", None), ("play.html?r=account", None), ("play.html?m=petasis", None), ("play.html?m=catellani", None), ("play.html?m=rh_hydrogenation", None), ("play.html?m=z_hydroboration", None), ("play.html?m=krische", "sv"), ("play.html?m=stille_cine", None), ("play.html?m=murai", None), ("play.html?m=kulinkovich", "sv"), ("play.html?m=fischer", "sv"), ("play.html?m=baeyer_villiger", None), ("play.html?r=pka", None), ("play.html", "sv"),
                       ("play.html?go=stereochemistry", "sv"), ("play.html?go=shape&all=1", None), ("play.html?go=analytical", None), ("play.html?go=electrochemistry/cv", None), ("play.html?go=electrochemistry/follow&all=1", "sv"), ("play.html?go=chromatography/resolution&all=1", None), ("play.html?go=organic/reagents", None), ("play.html?go=physical", "sv"), ("play.html?go=rates&all=1", None), ("play.html?go=thermodynamics&all=1", None), ("play.html?go=quantum&all=1", None), ("play.html?go=polymer", "sv"), ("play.html?go=polymerization&all=1", None), ("play.html?go=polymer-properties&all=1", None), ("play.html?go=inorganic", "sv"), ("play.html?go=complexes&all=1", None), ("play.html?go=organometallic&all=1", None)]
    if PART: PAGES = [x for x in PAGES if any(p in x[0] for p in PART)] + [("play.html?" + p, None) for p in PART if p.startswith("m=") and not any(x[0].endswith(p) for x in PAGES)]
    for path, lang in PAGES:
        done, n, errs = run(U + path, shots=(path == "play.html" and not lang), lang=lang)
        print(f"{path}{' (' + lang + ')' if lang else ''}: {'finished' if done else 'DID NOT FINISH'} after {n} items, JS errors: {errs or 'none'}")
        ok &= done and not errs
    sys.exit(0 if ok else 1)
