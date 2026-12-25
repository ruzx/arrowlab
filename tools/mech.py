"""Arrow Lab authoring tool: builds data/mechanisms.json from src/mechanisms/*.json and checks the chemistry bookkeeping.

    python tools/mech.py              build everything (checks first; stops on errors)
    python tools/mech.py check        only check, print problems
    python tools/mech.py check sn2    check one mechanism
    python tools/mech.py new NAME     write a template src/mechanisms/NAME.json to start from

Needs RDKit (pip install rdkit). The website itself does not need RDKit or Python: it only reads data/*.json.

What the checker does for every step: it applies the curly arrows to the structures of that step (moving electron
pairs: lone pair -> bond, bond -> lone pair, bond -> bond), recomputes every formal charge and compares the result with
the next structure you wrote. It also flags carbon/nitrogen/oxygen with more than 8 electrons. So an arrow that is
missing, backwards or pointing at the wrong atom shows up as a mismatch. See the README section “Adding mechanisms and reagents” for the file format.
"""
import json
import shutil, os, sys, glob, math

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "src", "mechanisms")
OUT = os.path.join(ROOT, "data")

try:
    from rdkit import Chem
    from rdkit.Chem import rdDepictor
    from rdkit.Geometry import Point2D
except ImportError:
    sys.exit("RDKit is needed for authoring:  pip install rdkit")

rdDepictor.SetPreferCoordGen(True)

VAL = dict(H=1, B=3, C=4, N=5, O=6, F=7, Si=4, P=5, S=6, Cl=7, Br=7, I=7, Li=1, Na=1, K=1, Mg=2, Al=3, Zn=2, Fe=3, Cu=1, Pd=10, Os=8, Cr=6, Mn=5, Sn=4, Sm=3, Ti=4, Ru=8, Rh=9, Ir=9, Se=6)
OCTET = {"H": 2, "B": 8, "C": 8, "N": 8, "O": 8, "F": 8}
SCALE = 1.0


class Problem(Exception):
    pass


# ---------------------------------------------------------------- structures
def parse(smiles, where):
    m = Chem.MolFromSmiles(smiles, sanitize=False)
    if m is None:
        raise Problem(f"{where}: RDKit cannot read SMILES {smiles!r}")
    m.UpdatePropertyCache(strict=False)
    flags = Chem.SanitizeFlags.SANITIZE_ALL ^ Chem.SanitizeFlags.SANITIZE_SETAROMATICITY ^ Chem.SanitizeFlags.SANITIZE_PROPERTIES ^ Chem.SanitizeFlags.SANITIZE_CLEANUP   # no charge-separated IO4-
    Chem.SanitizeMol(m, flags, catchErrors=True)
    for a in m.GetAtoms():
        if a.GetIsAromatic():
            raise Problem(f"{where}: write rings in Kekulé form (C1=CC=CC=C1), not aromatic lower case: {smiles}")
    Chem.AssignStereochemistry(m, cleanIt=True, force=True)
    return m


def graph(m, where, groups):
    """atoms {map: dict(el, c, h, lp, idx, lab)}, bonds {(a,b): order}"""
    atoms, bonds, seen = {}, {}, set()
    for a in m.GetAtoms():
        k = a.GetAtomMapNum()
        if not k:
            raise Problem(f"{where}: every atom needs a map number ({a.GetSymbol()} at position {a.GetIdx() + 1} has none)")
        if k in seen:
            raise Problem(f"{where}: map number {k} is used twice")
        seen.add(k)
        el = a.GetSymbol()
        lab = None
        if a.GetAtomicNum() == 0:                          # [*:90] = abbreviated group (Ph, R, Et ...)
            lab = groups.get(str(k)) or "R"
            el = "*"
        atoms[k] = dict(el=el, c=a.GetFormalCharge(), h=a.GetNumExplicitHs() + a.GetNumImplicitHs(), idx=a.GetIdx(), lab=lab)
    for b in m.GetBonds():
        i, j = b.GetBeginAtom().GetAtomMapNum(), b.GetEndAtom().GetAtomMapNum()
        o = {Chem.BondType.SINGLE: 1, Chem.BondType.DOUBLE: 2, Chem.BondType.TRIPLE: 3}.get(b.GetBondType())
        if o is None:
            raise Problem(f"{where}: bond {i}-{j} must be single, double or triple (Kekulé form)")
        bonds[key(i, j)] = o
    for k, a in atoms.items():
        if a["el"] == "*":
            a["lp"] = a["rad"] = 0
            continue
        v = VAL.get(a["el"])
        if v is None:
            raise Problem(f"{where}: element {a['el']} is not in the valence table in tools/mech.py")
        n = v - a["c"] - sum(o for (p, q), o in bonds.items() if k in (p, q)) - a["h"]
        if a["el"] in ("Fe", "Cu"):                          # metals: no lone pairs (Pd counts its ten d electrons, Ru its eight, Rh and Ir their nine)
            n = 0
        rad = m.GetAtomWithIdx(a["idx"]).GetNumRadicalElectrons() % 2 or a["el"] in ("Sm", "Mn")     # Sm(II) always has one to give; an unpaired electron: write [CH3] or [Br]
        if n < 0 or (n % 2 and not rad):
            raise Problem(f"{where}: atom {a['el']}{k} has {n} non-bonding electrons (charge or H count wrong?)")
        a["lp"], a["rad"] = n // 2, n % 2
    return atoms, bonds


def key(i, j):
    return (i, j) if i < j else (j, i)


def charge_of(a, bonds, k):
    if a["el"] == "*":
        return 0
    return VAL[a["el"]] - 2 * a["lp"] - a.get("rad", 0) - sum(o for (p, q), o in bonds.items() if k in (p, q)) - a["h"]


# ---------------------------------------------------------------- arrows
def parse_end(s, where):
    t, _, rest = s.partition(":")
    if t in ("lp", "atom"):
        return (t, int(rest))
    if t == "bond":
        end = None
        if ">" in rest:
            rest, end = rest.split(">")
            end = int(end)
        a, b = (int(x) for x in rest.split("-"))
        return ("bond", a, b, end)
    raise Problem(f"{where}: cannot read arrow end {s!r} (use lp:5, atom:5, bond:5-6 or bond:5-6>6)")


def canon(arrow, atoms_now, bonds_now, bonds_next, where):
    """authored ["lp:5","atom:7"] -> {"s":["lp",5] | ["b",5,6], "d":["lp",7] | ["b",5,7], "to":..., "end":...}"""
    s, d = parse_end(arrow[0], where), parse_end(arrow[1], where)
    half = len(arrow) > 2 and arrow[2] == "half"            # fishhook: one electron
    if s[0] == "atom":
        s = ("lp", s[1])
    out = {}
    if s[0] == "lp":
        if s[1] not in atoms_now:
            raise Problem(f"{where}: arrow starts at atom {s[1]}, which is not in this structure")
        out["s"] = ["lp", s[1]]
        a = s[1]
        if d[0] == "lp" and half and d[1] != a:             # electron transfer: ["lp:20", "lp:1", "half"] = one electron
            out["d"] = ["lp", d[1]]                         # jumps from a metal to atom 1, no bond forms
            out["to"] = ["atom", d[1]]
        elif d[0] in ("atom", "lp"):
            out["d"] = ["b", *key(a, d[1])]
            out["to"] = ["atom", d[1]]
        else:
            x, y = d[1], d[2]
            if a not in (x, y):
                raise Problem(f"{where}: a lone pair on {a} can only go to an atom or to a bond of {a} (got bond {x}-{y})")
            out["d"] = ["b", *key(x, y)]
            out["to"] = ["bond", *key(x, y)]
    else:
        a, b, end = s[1], s[2], s[3]
        if key(a, b) not in bonds_now:
            raise Problem(f"{where}: arrow starts at bond {a}-{b}, which does not exist here")
        out["s"] = ["b", *key(a, b)]
        if d[0] in ("atom", "lp"):
            c = d[1]
            if c in (a, b):
                out["d"] = ["lp", c]
                out["to"] = ["atom", c]
            else:
                if end is None:                        # which end of the bond makes the new bond? look at the next structure
                    cand = [e for e in (a, b) if bonds_next.get(key(e, c), 0) > bonds_now.get(key(e, c), 0)]
                    if len(cand) != 1:
                        raise Problem(f"{where}: arrow bond:{a}-{b} -> atom:{c}: say which end bonds to {c}, e.g. bond:{a}-{b}>{b}")
                    end = cand[0]
                out["d"] = ["b", *key(end, c)]
                out["to"] = ["atom", c]
                out["end"] = end
        else:
            x, y = d[1], d[2]
            if not ({x, y} & {a, b}):
                raise Problem(f"{where}: bond {a}-{b} -> bond {x}-{y}: the two bonds must share an atom")
            out["d"] = ["b", *key(x, y)]
            out["to"] = ["bond", *key(x, y)]
    if half: out["h"] = 1
    return out


def apply(atoms, bonds, arrows):
    """electrons are counted one by one: a full arrow moves 2, a fishhook ("h": 1) moves 1"""
    atoms = {k: dict(v) for k, v in atoms.items()}
    ne = {k: 2 * a["lp"] + a.get("rad", 0) for k, a in atoms.items()}
    be = {k: 2 * o for k, o in bonds.items()}
    for ar in arrows:
        s, d, u = ar["s"], ar["d"], 1 if ar.get("h") else 2
        if s[0] == "lp":
            ne[s[1]] -= u
            if ne[s[1]] < 0:
                a = atoms[s[1]]; raise Problem(f"atom {a['el']}{s[1]} gives away electrons it does not have")
        else:
            kk = (s[1], s[2]); be[kk] -= u
        if d[0] == "lp":
            ne[d[1]] += u
        else:
            kk = (d[1], d[2]); be[kk] = be.get(kk, 0) + u
    bonds = {}
    for kk, e in be.items():
        if e % 2:
            raise Problem(f"bond {kk[0]}-{kk[1]} ends up with one electron: a fishhook needs its partner")
        if e < 0:
            raise Problem(f"bond {kk[0]}-{kk[1]} loses more electrons than it has")
        if e: bonds[kk] = e // 2
    for k, a in atoms.items():
        a["lp"], a["rad"] = ne[k] // 2, ne[k] % 2
        a["c"] = charge_of(a, bonds, k)
    return atoms, bonds


def octet_problems(atoms, bonds):
    out = []
    for k, a in atoms.items():
        lim = OCTET.get(a["el"])
        if lim:
            e = 2 * a["lp"] + a.get("rad", 0) + 2 * (sum(o for (p, q), o in bonds.items() if k in (p, q)) + a["h"])
            if e > lim:
                out.append(f"{a['el']}{k} would have {e} electrons")
    return out


def fragments(atoms, bonds):
    par = {k: k for k in atoms}
    def f(x):
        while par[x] != x:
            par[x] = par[par[x]]; x = par[x]
        return x
    for p, q in bonds:
        par[f(p)] = f(q)
    groups = {}
    for k in atoms:
        groups.setdefault(f(k), set()).add(k)
    return list(groups.values())


def compare(after, nxt, where):
    (A, AB), (N, NB) = after, nxt
    probs = []
    # atoms that left the scene must be whole fragments; new atoms may arrive (a fresh reagent molecule)
    gone = set(A) - set(N)
    for fr in fragments(A, AB):
        if fr & gone and not fr <= gone:
            probs.append(f"atoms {sorted(fr & gone)} disappear but are still bonded to {sorted(fr - gone)}")
    for k in set(A) & set(N):
        a, n = A[k], N[k]
        if a["el"] != n["el"]:
            probs.append(f"map {k} is {a['el']} before and {n['el']} after")
            continue
        if a.get("rad", 0) != n.get("rad", 0):
            probs.append(f"{a['el']}{k}: {'a' if a.get('rad') else 'no'} single electron after the arrows, the next structure differs")
        if a["c"] != n["c"]:
            probs.append(f"{a['el']}{k}: charge after the arrows is {a['c']:+d}, next structure has {n['c']:+d}")
        if a["h"] != n["h"]:
            probs.append(f"{a['el']}{k}: {a['h']} H after the arrows, next structure has {n['h']} (a moving H must be written [H:n])")
    common = set(A) & set(N)
    for kk in set(AB) | set(NB):
        if kk[0] in common and kk[1] in common and AB.get(kk, 0) != NB.get(kk, 0):
            probs.append(f"bond {kk[0]}-{kk[1]}: order {AB.get(kk, 0)} after the arrows, {NB.get(kk, 0)} in the next structure")
    if probs:
        raise Problem(where + ": the arrows do not lead to the next structure:\n    - " + "\n    - ".join(probs))


# ---------------------------------------------------------------- coordinates
def coords(m):
    rdDepictor.Compute2DCoords(m)
    c = m.GetConformer()
    return {a.GetAtomMapNum(): [c.GetAtomPosition(a.GetIdx()).x, -c.GetAtomPosition(a.GetIdx()).y] for a in m.GetAtoms()}


def kabsch(P, Q):
    """best rotation (+reflection) + translation moving points P onto Q; returns f(xy)"""
    import numpy as np
    P, Q = np.array(P, float), np.array(Q, float)
    pc, qc = P.mean(0), Q.mean(0)
    best = None
    for flip in (1, -1):
        Pf = (P - pc) * [1, flip]
        if len(P) == 1:
            R = np.eye(2)
        else:
            H = Pf.T @ (Q - qc)
            U, S, Vt = np.linalg.svd(H)
            R = Vt.T @ U.T
            if np.linalg.det(R) < 0:
                Vt[1] *= -1; R = Vt.T @ U.T
        err = ((Pf @ R.T + qc - Q) ** 2).sum()
        if best is None or err < best[0]:
            best = (err, flip, R)
    _, flip, R = best
    return lambda xy: list(((np.array(xy) - pc) * [1, flip]) @ R.T + qc)


def wedges(m, xy):
    """wedge/hash bonds for stereocentres, using our coordinates"""
    conf = Chem.Conformer(m.GetNumAtoms())
    for a in m.GetAtoms():
        x, y = xy.get(a.GetAtomMapNum(), (0, 0))
        conf.SetAtomPosition(a.GetIdx(), (x, -y, 0))
    mm = Chem.Mol(m); mm.RemoveAllConformers(); cid = mm.AddConformer(conf, assignId=True)
    Chem.WedgeMolBonds(mm, mm.GetConformer(cid))
    out = {}
    for b in mm.GetBonds():
        d = b.GetBondDir()
        if d in (Chem.BondDir.BEGINWEDGE, Chem.BondDir.BEGINDASH):
            out[key(b.GetBeginAtom().GetAtomMapNum(), b.GetEndAtom().GetAtomMapNum())] = ("w" if d == Chem.BondDir.BEGINWEDGE else "h", b.GetBeginAtom().GetAtomMapNum())
    return out


def vfrags(m, vis):
    """the molecules (sets of map numbers) of structure m that are drawn"""
    at, bo = graph(m, "layout", {})
    return [fr for fr in fragments(at, bo) if fr <= vis]


def arrow_atoms(sp):
    """every atom an arrow of this step touches: right answers, alternatives and wrong arrows"""
    out = set()
    for arrows in [sp["arrows"]] + sp.get("also", []) + [w["arrows"] for w in sp.get("wrong", [])]:
        for ar in arrows:
            for k in ("s", "d", "to"):
                out |= {v for v in ar.get(k, [])[1:] if isinstance(v, int)}
    return out


def visible(src, G, steps):
    """Which molecules each picture shows. A molecule is drawn when an arrow of this step or the step before touches
    it (it reacts now, or it was just made), and the main (largest) molecule is always drawn. Spectators and
    by-products wait off screen, so the player never has to guess which of two waters reacts. The last picture shows
    every product, each kind once. "show": "all" on a structure turns this off for it."""
    n, out = len(G), []
    for i in range(n):
        at, bo = G[i]
        frs = fragments(at, bo)
        if len(frs) == 1 or src["states"][i].get("show") == "all":
            out.append(set(at)); continue
        last = i == n - 1
        now = arrow_atoms(steps[i]) if not last else arrow_atoms(steps[i - 1])
        before = arrow_atoms(steps[i - 1]) if i and not last else set(at)
        big = max(frs, key=len)
        def sig(fr):                                    # the molecular formula and charge: H₂O drawn H–O–H is still water
            heavy = sorted((at[k]["el"], at[k]["lab"]) for k in fr if at[k]["el"] != "H")
            return heavy, sum(at[k]["h"] for k in fr) + sum(at[k]["el"] == "H" for k in fr), sum(at[k]["c"] for k in fr)
        show = [fr for fr in frs if fr & now]
        if not show or all(sig(big) != sig(f) for f in show) and not any(big is f for f in show):
            show.append(big)                            # the main molecule, unless a copy of it is already reacting
        def heavy_bonds(A, B, fr):                      # (all bonds, for a molecule made only of H: H₂ gas)
            allh = all(at[k]["el"] == "H" for k in fr)
            return {b for b in B if (b[0] in fr or b[1] in fr) and (allh or all(A.get(k, {}).get("el", "H") != "H" for k in b))}
        def made(fr):                                   # its heavy-atom bonds changed in the step before: a leaving group
            return i == 0 or last or heavy_bonds(*G[i - 1], fr) != heavy_bonds(at, bo, fr)   # or a new molecule, not a
        for fr in frs:                                  # mere proton donor (in the last picture: every product)
            if fr & before and made(fr) and not any(fr is f for f in show) and all(sig(fr) != sig(f) for f in show):
                show.append(fr)                         # and only if the same molecule is not already there
        out.append(set().union(*show))
    return out


def near_partners(st, sp, m, xy, vis, P):
    """A molecule that forms a bond to another molecule in this step is moved next to it: the atom that bonds sits
    two bond lengths from its partner, turned to face it, so the arrow is short and does not cross the picture.
    Molecules with a pinned atom stay where the author put them; the smaller molecule moves."""
    frs = vfrags(m, vis)
    of = {k: fr for fr in frs for k in fr}
    pinned = {int(k) for k in (st.get("pin") or {})}
    fixed = [fr for fr in frs if fr & pinned]
    turned = []
    nb = {k: [] for k in xy}
    at, bo = graph(m, "layout", {})
    for (p, q) in bo:
        if p in xy and q in xy: nb[p].append(q); nb[q].append(p)
    def opendir(k, fr, fallback):
        sx = sum((xy[k][0] - xy[j][0]) / (math.dist(xy[k], xy[j]) or 1) for j in nb[k])
        sy = sum((xy[k][1] - xy[j][1]) / (math.dist(xy[k], xy[j]) or 1) for j in nb[k])
        if math.hypot(sx, sy) > 0.3: return sx, sy
        cx = sum(xy[j][0] for j in fr) / len(fr); cy = sum(xy[j][1] for j in fr) / len(fr)
        if len(fr) > 2 and math.hypot(xy[k][0] - cx, xy[k][1] - cy) > 0.3: return xy[k][0] - cx, xy[k][1] - cy
        return fallback
    for ar in sp["arrows"]:
        if ar["d"][0] != "b": continue
        x, y = ar["d"][1], ar["d"][2]
        if x not in of or y not in of or of[x] is of[y]: continue
        A, B = of[x], of[y]
        ca, cb = any(A is f for f in fixed), any(B is f for f in fixed)
        for (u, U, w) in ((x, A, y), (y, B, x)):       # a molecule pinned by its reacting atom alone: turn it about that atom
            if len(U) > 1 and U & pinned == {u} and not any(U is f for f in turned):
                fx, fy = xy[w][0] - xy[u][0], xy[w][1] - xy[u][1]
                ux, uy = opendir(u, U, (fx, fy))
                t = math.atan2(fy, fx) - math.atan2(uy, ux)
                c, s_ = math.cos(t), math.sin(t)
                ox, oy = xy[u]
                for k in U:
                    px, py = xy[k][0] - ox, xy[k][1] - oy
                    xy[k] = [ox + px * c - py * s_, oy + px * s_ + py * c]
                turned.append(U)
        if ca and cb: continue
        if not ca and not cb and len(A) > len(B): x, y, A, B = y, x, B, A
        elif ca: x, y, A, B = y, x, B, A
        # A (atom x) moves next to B (atom y)
        if math.dist(xy[x], xy[y]) <= P: fixed.append(A); continue
        dx, dy = opendir(y, B, (xy[x][0] - xy[y][0], xy[x][1] - xy[y][1]))
        d = math.hypot(dx, dy) or 1; dx, dy = dx / d, dy / d
        tx, ty = xy[y][0] + dx * P, xy[y][1] + dy * P
        ux, uy = opendir(x, A, (-dx, -dy))
        t = (math.atan2(-dy, -dx) - math.atan2(uy, ux)) if len(A) > 1 else 0
        c, s_ = math.cos(t), math.sin(t)
        ox, oy = xy[x]
        for k in A:
            px, py = xy[k][0] - ox, xy[k][1] - oy
            xy[k] = [tx + px * c - py * s_, ty + px * s_ + py * c]
        fixed.append(A)
    return xy


def gather(st, m, xy, vis, most=2.3, to=1.9):
    """A molecule more than `most` bond lengths from every other one slides toward its nearest neighbour until the gap
    is `to`, so nothing floats in a far corner (a pinned molecule stays)."""
    frs = vfrags(m, vis)
    pinned = {int(k) for k in (st.get("pin") or {})}
    for _ in range(3):
        for A in sorted(frs, key=len):
            if A & pinned or len(frs) < 2: continue
            best = min(((math.dist(xy[a], xy[b]), a, b) for B in frs if B is not A for a in A for b in B), default=None)
            if not best or best[0] <= most: continue
            d, a, b = best
            k = (d - to) / d
            vx, vy = (xy[b][0] - xy[a][0]) * k, (xy[b][1] - xy[a][1]) * k
            for q in A: xy[q] = [xy[q][0] + vx, xy[q][1] + vy]
    return xy


def layout(src, mols, vis=None, steps=None):
    n = len(mols)
    vis = vis or [set(coords(m)) for m in mols]
    raw = [{k: v for k, v in coords(m).items() if k in vis[i]} for i, m in enumerate(mols)]
    final = [None] * n
    for i in range(n):
        st = src["states"][i]
        if st.get("layout") == "next":
            continue
        xy = raw[i]
        prev = next((final[j] for j in range(i - 1, -1, -1) if final[j]), None)
        if prev:                                           # every molecule stays where its atoms were one step before
            at, bo = graph(mols[i], "layout", {})
            new = {}
            for fr in vfrags(mols[i], vis[i]):
                common = [k for k in fr if k in prev]
                if common:
                    f = kabsch([xy[k] for k in common], [prev[k] for k in common])
                    for k in fr: new[k] = f(xy[k])
            if new:
                right = max(v[0] for v in new.values()) + 1.5
                nb = graph(mols[i + 1], "layout", {})[1] if i + 1 < n else {}
                for fr in vfrags(mols[i], vis[i]):        # a molecule that just arrived: next to the atom it will bond to, else to the right
                    if not any(k in new for k in fr):
                        link = next(((a, b) for (a, b) in nb for a, b in ((a, b), (b, a)) if a in fr and b in new and b not in fr), None)
                        if link:
                            a, b = link
                            host = next(f for f in vfrags(mols[i], vis[i]) if b in f)
                            cx = sum(new[k][0] for k in host) / len(host); cy = sum(new[k][1] for k in host) / len(host)
                            vx, vy = new[b][0] - cx, new[b][1] - cy; d = math.hypot(vx, vy) or 1
                            tx, ty = new[b][0] + vx / d * 1.8, new[b][1] + vy / d * 1.8      # where the arriving atom goes
                            mx = sum(xy[k][0] for k in fr) / len(fr); my = sum(xy[k][1] for k in fr) / len(fr)
                            ux, uy = xy[a][0] - mx, xy[a][1] - my; e = math.hypot(ux, uy)
                            t = math.atan2(-vy, -vx) - math.atan2(uy, ux) if e > 1e-6 else 0   # turn it so atom a faces the host
                            c, s_ = math.cos(t), math.sin(t)
                            for k in fr:
                                px, py = xy[k][0] - xy[a][0], xy[k][1] - xy[a][1]
                                new[k] = [tx + px * c - py * s_, ty + px * s_ + py * c]
                            continue
                        x0 = min(xy[k][0] for k in fr)
                        for k in fr: new[k] = [xy[k][0] - x0 + right, xy[k][1]]
                        right = max(new[k][0] for k in fr) + 1.5
                xy = new
        xy = pin(src["states"][i], mols[i], xy)
        if steps and i < n - 1:
            xy = near_partners(src["states"][i], steps[i], mols[i], xy, vis[i], 2.0)
        xy = gather(src["states"][i], mols[i], xy, vis[i])
        xy = separate(src["states"][i], mols[i], xy, vis=vis[i])
        final[i] = xy
    for i in range(n - 1, -1, -1):                     # "layout": "next" = draw atoms where they will be in the next structure
        if src["states"][i].get("layout") == "next":
            nxt = final[i + 1]
            m = mols[i]
            cmap = {a.GetIdx(): Point2D(nxt[a.GetAtomMapNum()][0], -nxt[a.GetAtomMapNum()][1]) for a in m.GetAtoms() if a.GetAtomMapNum() in nxt}
            rdDepictor.Compute2DCoords(m, coordMap=cmap)
            final[i] = {k: v for k, v in coords_noreset(m).items() if k in vis[i]}
    for i in range(n):                                # "place": {"1": [0, 0], ...} = bend the molecule so these atoms sit
        P = src["states"][i].get("place")              # there (not rigid like "pin"): rings of atoms in pericyclic steps
        if P:
            m = mols[i]
            cmap = {a.GetIdx(): Point2D(P[str(a.GetAtomMapNum())][0], -P[str(a.GetAtomMapNum())][1]) for a in m.GetAtoms() if str(a.GetAtomMapNum()) in P}
            rdDepictor.Compute2DCoords(m, coordMap=cmap)
            final[i] = {k: v for k, v in coords_noreset(m).items() if k in vis[i]}
        for k, v in (src["states"][i].get("xy") or {}).items():     # exact positions, for perspective drawings of bicyclic rings
            if int(k) in final[i]: final[i][int(k)] = list(v)
    for i in range(n):
        for k, (dx, dy) in (src["states"][i].get("move") or {}).items():   # shift one molecule: "move": {"5": [1.2, 0]}
            fr = next((f for f in vfrags(mols[i], vis[i]) if int(k) in f), ())
            for a in fr:
                final[i][a] = [final[i][a][0] + dx, final[i][a][1] + dy]
        for k, deg in (src["states"][i].get("rotate") or {}).items():       # rotate one molecule about its centre
            fr = next((f for f in vfrags(mols[i], vis[i]) if int(k) in f), ())
            if not fr: continue
            cx = sum(final[i][a][0] for a in fr) / len(fr); cy = sum(final[i][a][1] for a in fr) / len(fr)
            t = math.radians(deg)
            for a in fr:
                x, y = final[i][a][0] - cx, final[i][a][1] - cy
                final[i][a] = [cx + x * math.cos(t) - y * math.sin(t), cy + x * math.sin(t) + y * math.cos(t)]
    return final


def pin(st, m, xy):
    """"pin": {"2": [0, 0], "3": [1, 0]} places each molecule (rigidly: rotate, flip, shift) so the pinned atoms sit there.
    Bond length is 1.0. Use it to draw reactants the way a teacher would (nucleophile on the left, leaving group right)."""
    P = st.get("pin")
    if not P:
        return xy
    atoms, bonds = graph(m, "pin", {})
    xy = dict(xy)
    for fr in fragments(atoms, bonds):
        ks = [int(k) for k in P if int(k) in fr and int(k) in xy]
        if not ks or not fr <= set(xy):
            continue
        if len(ks) == 1:
            k = ks[0]; dx, dy = P[str(k)][0] - xy[k][0], P[str(k)][1] - xy[k][1]
            for a in fr: xy[a] = [xy[a][0] + dx, xy[a][1] + dy]
        else:
            f = kabsch([xy[k] for k in ks], [P[str(k)] for k in ks])
            for a in fr: xy[a] = f(xy[a])
    return xy


def _seg_dist(p, a, b):
    """distance from point p to segment a-b, and the closest point on it"""
    ax, ay = a; bx, by = b; px, py = p
    dx, dy = bx - ax, by - ay
    L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
    c = [ax + t * dx, ay + t * dy]
    return math.hypot(px - c[0], py - c[1]), c


def _gap(A, B, xy, bonds):
    """closest approach between two molecules: atom-atom, and atom to the other molecule's bond lines"""
    best, pair = 99, None
    for a in A:
        for b in B:
            d = math.hypot(xy[a][0] - xy[b][0], xy[a][1] - xy[b][1])
            if d < best: best, pair = d, (a, b)
    for X, Y in ((A, B), (B, A)):
        for (p, q) in bonds:
            if p in Y and q in Y:
                for a in X:
                    d, c = _seg_dist(xy[a], xy[p], xy[q])
                    d += 0.35                                        # a label on a bond line is nearly as bad as on an atom
                    if d < best:
                        best, pair = d, (a, ("pt", c)) if X is A else (("pt", c), a)
    return best, pair


def separate(st, m, xy, need=1.15, want=1.4, vis=None):
    """Molecules that RDKit or the alignment put on top of each other are pushed apart (a pinned molecule stays put;
    otherwise the smaller one moves). Atoms closer than `need` (bond length 1) count as overlapping; reacting
    partners that you pinned close on purpose are left alone: a molecule with two or more pinned atoms is never moved."""
    atoms, bonds = graph(m, "separate", {})
    frs = sorted((f for f in fragments(atoms, bonds) if f <= set(xy)), key=len)
    pinned = {int(k) for k in (st.get("pin") or {})}
    xy = {k: list(v) for k, v in xy.items()}
    for _ in range(300):
        moved = False
        for i in range(len(frs)):
            for j in range(i + 1, len(frs)):
                A, B = frs[i], frs[j]
                d, pair = _gap(A, B, xy, bonds)
                if d >= need:
                    continue
                fa, fb = len(A & pinned) > 1, len(B & pinned) > 1      # two pinned atoms fix a molecule; one only places it
                if fa and fb:
                    continue
                mover, other = (B, A) if fa else (A, B)
                pa = lambda e: e[1] if isinstance(e, tuple) else xy[e]
                u, v = (pair[0], pair[1]) if mover is A else (pair[1], pair[0])
                vx, vy = pa(u)[0] - pa(v)[0], pa(u)[1] - pa(v)[1]
                n = math.hypot(vx, vy)
                if n < 0.05:                                   # exactly on top: push away from the other molecule's centre
                    cx = sum(xy[k][0] for k in other) / len(other); cy = sum(xy[k][1] for k in other) / len(other)
                    mx = sum(xy[k][0] for k in mover) / len(mover); my = sum(xy[k][1] for k in mover) / len(mover)
                    vx, vy = mx - cx, my - cy; n = math.hypot(vx, vy) or 1; 
                    if n == 1 and vx == vy == 0: vx, n = 1, 1
                cx = sum(xy[k][0] for k in other) / len(other); cy = sum(xy[k][1] for k in other) / len(other)
                mx = sum(xy[k][0] for k in mover) / len(mover); my = sum(xy[k][1] for k in mover) / len(mover)
                wx, wy = mx - cx, my - cy; w = math.hypot(wx, wy) or 1
                vx, vy = vx / n + 0.7 * wx / w, vy / n + 0.7 * wy / w      # away from the contact and from the other molecule
                n = math.hypot(vx, vy) or 1
                step = (want - d) * 0.6 + 0.05
                for k in mover:
                    xy[k][0] += vx / n * step; xy[k][1] += vy / n * step
                moved = True
        if not moved:
            break
    return xy


def coords_noreset(m):
    c = m.GetConformer()
    return {a.GetAtomMapNum(): [c.GetAtomPosition(a.GetIdx()).x, -c.GetAtomPosition(a.GetIdx()).y] for a in m.GetAtoms()}


def scene(m, atoms, bonds, xy, groups, show_lp=True):
    w = wedges(m, xy)
    xs = [v[0] for v in xy.values()]; ys = [v[1] for v in xy.values()]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    A = []
    for k, a in atoms.items():
        e = dict(i=k, el=a["el"], x=round((xy[k][0] - cx) * SCALE, 3), y=round((xy[k][1] - cy) * SCALE, 3))
        if a["c"]: e["c"] = a["c"]
        if a["h"]: e["h"] = a["h"]
        if a["lp"] and show_lp: e["lp"] = a["lp"]
        if a.get("rad"): e["rad"] = 1
        if a["lab"]: e["lab"] = a["lab"]
        A.append(e)
    B = []
    for (p, q), o in bonds.items():
        e = dict(a=p, b=q, o=o)
        if (p, q) in w:
            e["s"], e["from"] = w[(p, q)]
        B.append(e)
    return dict(atoms=A, bonds=B)


def small(smiles, where, groups=None):
    """a structure without map numbers (product options): numbered automatically"""
    m = Chem.MolFromSmiles(smiles, sanitize=False)
    if m is None:
        raise Problem(f"{where}: RDKit cannot read SMILES {smiles!r}")
    for a in m.GetAtoms():
        if not a.GetAtomMapNum():
            a.SetAtomMapNum(a.GetIdx() + 1)
    s = Chem.MolToSmiles(m)
    m = parse(s, where)
    atoms, bonds = graph(m, where, groups or {})
    xy = coords(m)
    return scene(m, atoms, bonds, xy, groups or {}, show_lp=False)


# ---------------------------------------------------------------- pattern names
# The home page files each mechanism under a pattern of src/curriculum.json. A name that is not there hides the mechanism,
# so close relatives are translated here and any other unknown name stops the build.
ALIAS = dict(sn2="nu_e", nu_other="nu_e", lewis_acid="nu_e", pi_attack="pi_e", eas="pi_e", deprot="proton", ionise="lg", e1="lg", e2="elim",
             michael="conj", ene="peri", sigmatropic="peri", cycloaddition="peri", beta_hydride="metal", set="radical",
             radical_abstract="radical", radical_sub="radical", homolysis="radical", hat="radical")
def fix_patterns(m):
    known = {p["id"] for p in json.load(open(os.path.join(ROOT, "src", "curriculum.json"), encoding="utf-8"))["patterns"]}
    m["patterns"] = list(dict.fromkeys(ALIAS.get(p, p) for p in m["patterns"]))
    for st in m["steps"]:
        if st.get("pattern"): st["pattern"] = ALIAS.get(st["pattern"], st["pattern"])
    bad = {p for p in m["patterns"] + [st["pattern"] for st in m["steps"] if st.get("pattern")] if p not in known}
    if bad: raise Problem(f"{m['id']}: unknown pattern {sorted(bad)}")
    return m


# ---------------------------------------------------------------- one mechanism
def build_one(path):
    src = fix_patterns(json.load(open(path, encoding="utf-8")))
    mid = src["id"]
    groups = {str(k): v for k, v in (src.get("groups") or {}).items()}
    mols, G = [], []
    for i, st in enumerate(src["states"]):
        where = f"{mid} structure {i + 1}"
        m = parse(st["smiles"], where)
        mols.append(m)
        G.append(graph(m, where, groups))
    if len(src["steps"]) != len(src["states"]) - 1:
        raise Problem(f"{mid}: {len(src['states'])} structures need {len(src['states']) - 1} steps, found {len(src['steps'])}")
    steps = []
    warnings = []
    for i, sp in enumerate(src["steps"]):
        where = f"{mid} step {i + 1} ({sp.get('title', '')})"
        (atoms, bonds), (na, nb) = G[i], G[i + 1]
        sets = [sp["arrows"]] + sp.get("also", [])
        canon_sets = []
        for j, arrows in enumerate(sets):
            w2 = where + ("" if j == 0 else f" alternative {j}")
            cs = [canon(a, atoms, bonds, nb, w2) for a in arrows]
            try:
                after = apply(atoms, bonds, cs)
            except Problem as e:
                raise Problem(f"{w2}: {e}")
            oc = octet_problems(*after)
            if oc:
                raise Problem(f"{w2}: " + "; ".join(oc))
            compare(after, (na, nb), w2)
            canon_sets.append(cs)
        wrong = []
        for wv in sp.get("wrong", []):
            cs = [canon(a, atoms, bonds, nb, where + " wrong arrow") for a in wv["arrows"]]
            wrong.append(dict(arrows=cs, say=wv["say"], kind=wv.get("kind", "custom")))
        st = dict(title=sp["title"], arrows=canon_sets[0], explain=sp.get("explain", ""), hint=sp.get("hint", ""),
                  pattern=sp.get("pattern"))
        if len(canon_sets) > 1: st["also"] = canon_sets[1:]
        if wrong: st["wrong"] = wrong
        if sp.get("why"): st["why"] = sp["why"]
        if sp.get("charge") is not None: st["charge"] = sp["charge"]
        if not st["pattern"]:
            warnings.append(f"{where}: no pattern")
        steps.append(st)
    vis = visible(src, G, steps)
    xy = layout(src, mols, vis, steps)
    states = []
    for i, st in enumerate(src["states"]):
        at, bo = G[i]
        sc = scene(mols[i], {k: v for k, v in at.items() if k in vis[i]}, {k: v for k, v in bo.items() if k[0] in vis[i]}, xy[i], groups)
        if i < len(steps):                               # each reacting lone pair is drawn on the side facing its partner
            face = {}
            for ar in steps[i]["arrows"]:
                if ar["s"][0] == "lp":
                    a = ar["s"][1]
                    t = ar["to"][1] if ar["to"][0] == "atom" and ar["to"][1] != a else next(v for v in ar["d"][1:] if v != a)
                    if t in vis[i]: face.setdefault(str(a), t)
            if face: sc["face"] = face
        sc["label"] = st.get("label", "")
        if st.get("conditions"): sc["conditions"] = st["conditions"]
        states.append(sc)
    out = {k: src[k] for k in ("id", "title", "patterns", "level", "family", "summary", "conditions", "conventions", "refs", "named", "path3d", "video", "evidence", "stage") if k in src}
    out["states"], out["steps"] = states, steps
    # Which lone pairs the pictures draw. A pair is shown when some arrow of the mechanism (right, alternative or
    # wrong) touches that atom, when the atom carries a charge somewhere, or when its number of pairs changes.
    # The rest are true but say nothing here, and they make a picture hard to read (Lawesson, Mitsunobu...).
    keep, seen = set(), {}
    for sp in steps: keep |= arrow_atoms(sp)
    for sc in states:
        for a in sc["atoms"]:
            if a.get("c") or a.get("rad"): keep.add(a["i"])
            if a["i"] in seen and seen[a["i"]] != a.get("lp", 0): keep.add(a["i"]); keep.add(a["i"])
            seen[a["i"]] = a.get("lp", 0)
    out["lpKeep"] = sorted(keep)
    if src.get("product"):
        pr = src["product"]
        out["product"] = dict(q=pr.get("q", ""), options=[
            dict(s=small(o["smiles"], f"{mid} product option {j + 1}", groups), ok=bool(o.get("ok")), say=o.get("say", ""), name=o.get("name", ""))
            for j, o in enumerate(pr["options"])])
        if sum(o["ok"] for o in out["product"]["options"]) != 1:
            raise Problem(f"{mid}: product question needs exactly one option with \"ok\": true")
    for k in ("why",):
        if src.get(k): out[k] = src[k]
    return out, warnings


def main(argv):
    cmd = argv[0] if argv else "build"
    if cmd == "new":
        name = argv[1]
        p = os.path.join(SRC, name + ".json")
        if os.path.exists(p):
            sys.exit(f"{p} exists")
        json.dump(json.load(open(os.path.join(SRC, "sn2.json"), encoding="utf-8")) | {"id": name}, open(p, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
        print("written", p, "(a copy of sn2.json to edit)")
        return
    only = set(argv[1:]) if cmd == "check" else set()
    files = sorted(glob.glob(os.path.join(SRC, "*.json")))
    built, bad = [], 0
    for f in files:
        mid = os.path.splitext(os.path.basename(f))[0]
        if only and mid not in only:
            continue
        try:
            out, warns = build_one(f)
            built.append(out)
            for w in warns:
                print("  note:", w)
            print(f"ok   {mid}: {len(out['steps'])} steps")
        except Problem as e:
            bad += 1
            print(f"FAIL {e}")
        except (KeyError, ValueError, TypeError) as e:
            bad += 1
            print(f"FAIL {mid}: {type(e).__name__} {e}")
    if bad:
        sys.exit(f"{bad} mechanism(s) with problems: nothing written")
    if cmd == "build":
        order = json.load(open(os.path.join(ROOT, "src", "curriculum.json"), encoding="utf-8"))["order"]
        ids = [m["id"] for m in built]
        missing = [i for i in ids if i not in order]
        if missing:
            sys.exit(f"add {missing} to src/curriculum.json \"order\"")
        built.sort(key=lambda m: order.index(m["id"]))
        os.makedirs(OUT, exist_ok=True)
        json.dump(dict(version=1, mechanisms=built), open(os.path.join(OUT, "mechanisms.json"), "w", encoding="utf-8"),
                  ensure_ascii=False, separators=(",", ":"))
        print(f"wrote data/mechanisms.json ({len(built)} mechanisms)")
        md = os.path.join(OUT, "mech")                                  # one file per mechanism: what a practice session fetches
        os.makedirs(md, exist_ok=True)
        for f in os.listdir(md):
            if f.endswith(".json") and f[:-5] not in ids:
                os.remove(os.path.join(md, f))
        for m in built:
            json.dump(m, open(os.path.join(md, m["id"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        stages = json.load(open(os.path.join(ROOT, "src", "curriculum.json"), encoding="utf-8"))["stages"]
        level = {i: s["id"] for s in stages for i in s.pop("mechs", [])}          # the six first levels list their mechanisms
        lost = [i for i in level if i not in ids] + [m["id"] for m in built if not m.get("stage") and m["id"] not in level]
        if lost:
            sys.exit(f"level of {lost}? Give it \"stage\", or list it under a stage's \"mechs\" in src/curriculum.json")
        same = write_moves(built)
        json.dump(dict(version=1, mechanisms=[{**summary(m, level), **({"same": 1} if m["id"] in same else {})} for m in built]), open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"),
                  ensure_ascii=False, separators=(",", ":"))
        print("wrote data/index.json (what the home page needs)")
        build_reagents()
        build_pka()
        cur = json.load(open(os.path.join(ROOT, "src", "curriculum.json"), encoding="utf-8"))
        for s in cur["stages"]:
            s.pop("mechs", None)
        json.dump(cur, open(os.path.join(OUT, "curriculum.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        copy_paths()
        write_file_list()


def build_reagents():
    """src/reagents.json -> data/reagents.json, after checking every entry has what the question generator needs."""
    R = json.load(open(os.path.join(ROOT, "src", "reagents.json"), encoding="utf-8"))
    cats, ids, bad = R["categories"], set(), []
    for r in R["reagents"]:
        for k in ("id", "name", "cat", "does", "level"):
            if not r.get(k): bad.append(f"reagent {r.get('id', '?')}: missing {k}")
        if r.get("cat") not in cats: bad.append(f"reagent {r['id']}: unknown category {r.get('cat')}")
        if r["id"] in ids: bad.append(f"reagent id {r['id']} used twice")
        ids.add(r["id"])
    for q in R.get("questions", []):
        if not (0 <= q.get("answer", -1) < len(q.get("options", []))): bad.append(f"question {q.get('id')}: answer index out of range")
        if q["id"] in ids: bad.append(f"question id {q['id']} used twice")
        ids.add(q["id"])
    mech_ids = {os.path.splitext(f)[0] for f in os.listdir(SRC) if f.endswith(".json")}
    for w in R.get("whatif", []):
        for k in ("id", "base", "change", "explain", "cat", "level"):
            if not w.get(k): bad.append(f"what-if {w.get('id', '?')}: missing {k}")
        if not (0 <= w.get("answer", -1) < len(w.get("options", []))): bad.append(f"what-if {w.get('id')}: answer index out of range")
        if w.get("cat") not in cats: bad.append(f"what-if {w['id']}: unknown category {w.get('cat')}")
        if w.get("mech") and w["mech"] not in mech_ids: bad.append(f"what-if {w['id']}: no mechanism {w['mech']}")
        if w["id"] in ids: bad.append(f"what-if id {w['id']} used twice")
        ids.add(w["id"])
    for nm in R.get("names", []):
        for k in ("id", "name", "does", "level"):
            if not nm.get(k): bad.append(f"name reaction {nm.get('id', '?')}: missing {k}")
        if nm.get("mech") and nm["mech"] not in mech_ids: bad.append(f"name reaction {nm['id']}: no mechanism {nm['mech']}")
        if "n:" + nm["id"] in ids: bad.append(f"name reaction id {nm['id']} used twice")
        ids.add("n:" + nm["id"])
    pics = {}
    D, dsrc = {}, os.path.join(ROOT, "src", "doubts")           # "It looks right, but…": src/doubts/*.json -> data/doubts.json
    for f in sorted(os.listdir(dsrc)) if os.path.isdir(dsrc) else []:
        if not f.endswith(".json"): continue
        s = json.load(open(os.path.join(dsrc, f), encoding="utf-8")); d = s["doubt"]
        try: m = build_one(os.path.join(dsrc, f))[0]             # the arrows are checked as in a real mechanism
        except Problem as e: bad.append(str(e)); continue
        n = len(m["steps"])
        if not 0 <= d["answer"] < n: bad.append(f"doubt {s['id']}: answer is not one of its steps")
        if sorted(d["say"]) != [str(i) for i in range(n) if i != d["answer"]]: bad.append(f"doubt {s['id']}: \"say\" needs one text for every other step")
        if s["mech"] not in mech_ids: bad.append(f"doubt {s['id']}: no mechanism {s['mech']}")
        D[s["id"]] = dict(title=m["title"], conditions=m.get("conditions", ""), states=m["states"], lpKeep=m["lpKeep"],
                          steps=[dict(title=x["title"], arrows=x["arrows"]) for x in m["steps"]], **d)
        R.setdefault("doubts", []).append(dict(id=s["id"], mech=s["mech"], level=s["level"], stage=s["stage"], n=n))
    for r in R["reagents"]:                               # "smiles": the reagent's structure, drawn in the reagent games
        if r.get("smiles"):
            try:
                pics[r["id"]] = small(r["smiles"], f"reagent {r['id']}", r.get("groups"))
                r["pic"] = 1
            except Problem as e:
                bad.append(str(e))
        r.pop("smiles", None); r.pop("groups", None)
    pf = os.path.join(ROOT, "src", "pics.json")                   # structures the subject pages draw (src/pics.json)
    if os.path.exists(pf):
        for k, v in json.load(open(pf, encoding="utf-8")).items():
            try: pics[k] = small(v["smiles"], "picture " + k, v.get("groups"))
            except Problem as e: bad.append(str(e))
    if bad:
        sys.exit("reagents.json:\n  " + "\n  ".join(bad))
    json.dump(R, open(os.path.join(OUT, "reagents.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(D, open(os.path.join(OUT, "doubts.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))   # loaded only when such a question is shown
    json.dump(pics, open(os.path.join(OUT, "reagent-pics.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))   # loaded only when a reagent question needs it
    print(f"wrote data/reagents.json ({len(R['reagents'])} reagents, {len(R.get('questions', []))} extra questions, {len(R.get('names', []))} name reactions, {len(pics)} structures)")


def build_pka():
    """src/pka.json -> data/pka.json (acids with approximate pKa; the "can this base deprotonate that acid?" items are made in the browser)."""
    f = os.path.join(ROOT, "src", "pka.json")
    if not os.path.exists(f):
        return
    P = json.load(open(f, encoding="utf-8"))
    ids, bad = set(), []
    for a in P["acids"]:
        for k in ("id", "acid", "base", "level"):
            if a.get(k) in (None, ""): bad.append(f"pka.json {a.get('id', '?')}: missing {k}")
        if not isinstance(a.get("pka"), (int, float)): bad.append(f"pka.json {a.get('id')}: pka must be a number")
        if a["id"] in ids: bad.append(f"pka.json id {a['id']} used twice")
        ids.add(a["id"])
    if bad:
        sys.exit("\n".join(bad))
    json.dump(P, open(os.path.join(OUT, "pka.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"wrote data/pka.json ({len(P['acids'])} acids)")


def copy_paths():
    """src/paths/<id>.json (3D reaction paths from the video kit, already checked for wrong bond changes) -> data/paths."""
    sd, od = os.path.join(ROOT, "src", "paths"), os.path.join(OUT, "paths")
    if not os.path.isdir(sd):
        return
    os.makedirs(od, exist_ok=True)
    for f in os.listdir(sd):
        if f.endswith(".orbitals.json"):           # computed orbital meshes: copied as they are, fetched only on demand
            shutil.copyfile(os.path.join(sd, f), os.path.join(od, f))
        elif f.endswith(".json"):
            P = json.load(open(os.path.join(sd, f)))
            n = int(P["xyz"].split("\n", 1)[0])
            assert all(len(F) == n for F in P["frames"]), f"{f}: frame atom count"
            json.dump(P, open(os.path.join(od, f), "w"), separators=(",", ":"))


def summary(m, level):
    """data/index.json: the few facts the home page needs, so it does not load every structure (see js/core/items.js)"""
    def spot():
        for i, st in enumerate(m["steps"]):
            for w in st.get("wrong", []):
                if len(w["arrows"]) != 1: continue
                b = w["arrows"][0]
                a = next((x for x in m["states"][i]["atoms"] if x["i"] == b["s"][1]), None)
                if b["s"][0] != "lp" or (a and a.get("lp")): return True
        return False
    out = {k: m[k] for k in ("id", "title", "patterns", "level", "family", "stage") if k in m}
    out.setdefault("stage", level.get(m["id"]))
    out.update(n=len(m["steps"]), prod=bool(m.get("product")), ord=len(m["states"]) >= 3, spot=spot())
    return out


def move_key(st, state):
    """what the arrows of a step do, without the names of the atoms: two steps with the same key move their electrons in the same way.
    Cl, Br and I count as one element. Atoms are numbered in the order in which the arrows meet them; the smallest text over all
    arrow orders is the key."""
    from itertools import permutations
    el = {a["i"]: "X" if a["el"] in ("Cl", "Br", "I") else a["el"] for a in state["atoms"]}
    order = {key(b["a"], b["b"]): b["o"] for b in state["bonds"]}
    ends = lambda x: [x[1:]] if x[0] == "lp" else [x[1:], x[1:][::-1]]
    best = None
    for p in permutations(st["arrows"]):
        def walk(k, no, txt):
            nonlocal best
            if k == len(p):
                best = txt if best is None or txt < best else best; return
            a = p[k]
            for s in ends(a["s"]):
                for d in ends(a["d"]):
                    n = dict(no); t = "h" if a.get("h") else ""
                    for side in (a["s"], s), (a["d"], d):
                        for i in side[1]: n.setdefault(i, len(n))
                        t += side[0][0] + ".".join(f"{el.get(i, '?')}{n[i]}" for i in side[1])
                        if side[0][0] == "b": t += str(order.get(key(*side[1]), 0))
                        t += ">"
                    walk(k + 1, n, txt + t + " ")
        walk(0, {}, "")
    return best


def write_moves(built):
    """data/moves.json for "Same move?": groups of steps with the same key, from at least two mechanisms. Single arrows, plain proton
    transfers and steps with more than 5 arrows are left out. Returns the ids of the mechanisms that have such a step."""
    by = {}
    for m in built:
        for i, st in enumerate(m["steps"]):
            if st["pattern"] != "proton" and 2 <= len(st["arrows"]) <= 5:
                by.setdefault(move_key(st, m["states"][i]), []).append([m["id"], i, st["pattern"]])
    G = [g for g in by.values() if len({x[0] for x in g}) > 1]
    json.dump(G, open(os.path.join(OUT, "moves.json"), "w", encoding="utf-8"), separators=(",", ":"))
    print(f"wrote data/moves.json ({len(G)} moves)")
    return {x[0] for g in G for x in g}


def write_file_list():
    """data/files.json: everything the service worker stores for offline use."""
    keep = (".html", ".js", ".css", ".json", ".webmanifest", ".png", ".svg", ".woff2")
    files = ["./"]
    for base, dirs, fs in os.walk(ROOT):
        rel = os.path.relpath(base, ROOT).replace(os.sep, "/")
        if rel.split("/")[0] in ("src", "tools", "tests", "ideas", ".git", "node_modules"):
            continue
        for f in fs:
            if rel in ("data/paths", "js/vendor", "data/mech"):          # the 3D viewer: kept when first opened; data/mech: sw.js makes it from mechanisms.json
                continue
            if f.endswith(keep) and f != "sw.js" and not f.endswith(".orbitals.json"):
                files.append((f if rel == "." else f"{rel}/{f}"))
    json.dump(sorted(files), open(os.path.join(OUT, "files.json"), "w"), indent=0)
    print(f"wrote data/files.json ({len(files)} files)")


if __name__ == "__main__":
    main(sys.argv[1:])
