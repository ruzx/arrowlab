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
import json, os, sys, glob, math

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

VAL = dict(H=1, B=3, C=4, N=5, O=6, F=7, Si=4, P=5, S=6, Cl=7, Br=7, I=7, Li=1, Na=1, K=1, Mg=2, Al=3, Zn=2, Fe=3, Cu=1, Pd=0, Os=8)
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
    flags = Chem.SanitizeFlags.SANITIZE_ALL ^ Chem.SanitizeFlags.SANITIZE_SETAROMATICITY ^ Chem.SanitizeFlags.SANITIZE_PROPERTIES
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
            a["lp"] = 0
            continue
        v = VAL.get(a["el"])
        if v is None:
            raise Problem(f"{where}: element {a['el']} is not in the valence table in tools/mech.py")
        n = v - a["c"] - sum(o for (p, q), o in bonds.items() if k in (p, q)) - a["h"]
        if a["el"] in ("Fe", "Pd", "Cu", "Os"):
            n = max(0, n)
        if n < 0 or n % 2:
            raise Problem(f"{where}: atom {a['el']}{k} has {n} non-bonding electrons (charge or H count wrong?)")
        a["lp"] = n // 2
    return atoms, bonds


def key(i, j):
    return (i, j) if i < j else (j, i)


def charge_of(a, bonds, k):
    if a["el"] == "*":
        return 0
    return VAL[a["el"]] - 2 * a["lp"] - sum(o for (p, q), o in bonds.items() if k in (p, q)) - a["h"]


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
    if s[0] == "atom":
        s = ("lp", s[1])
    out = {}
    if s[0] == "lp":
        if s[1] not in atoms_now:
            raise Problem(f"{where}: arrow starts at atom {s[1]}, which is not in this structure")
        out["s"] = ["lp", s[1]]
        a = s[1]
        if d[0] in ("atom", "lp"):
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
    return out


def apply(atoms, bonds, arrows):
    atoms = {k: dict(v) for k, v in atoms.items()}
    bonds = dict(bonds)
    for ar in arrows:
        s, d = ar["s"], ar["d"]
        if s[0] == "lp":
            atoms[s[1]]["lp"] -= 1
        else:
            kk = (s[1], s[2]); bonds[kk] -= 1
            if bonds[kk] == 0:
                del bonds[kk]
        if d[0] == "lp":
            atoms[d[1]]["lp"] += 1
        else:
            kk = (d[1], d[2]); bonds[kk] = bonds.get(kk, 0) + 1
    for k, a in atoms.items():
        if a["lp"] < 0:
            raise Problem(f"atom {a['el']}{k} gives away a lone pair it does not have")
        a["c"] = charge_of(a, bonds, k)
    return atoms, bonds


def octet_problems(atoms, bonds):
    out = []
    for k, a in atoms.items():
        lim = OCTET.get(a["el"])
        if lim:
            e = 2 * a["lp"] + 2 * (sum(o for (p, q), o in bonds.items() if k in (p, q)) + a["h"])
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
        x, y = xy[a.GetAtomMapNum()]
        conf.SetAtomPosition(a.GetIdx(), (x, -y, 0))
    mm = Chem.Mol(m); mm.RemoveAllConformers(); cid = mm.AddConformer(conf, assignId=True)
    Chem.WedgeMolBonds(mm, mm.GetConformer(cid))
    out = {}
    for b in mm.GetBonds():
        d = b.GetBondDir()
        if d in (Chem.BondDir.BEGINWEDGE, Chem.BondDir.BEGINDASH):
            out[key(b.GetBeginAtom().GetAtomMapNum(), b.GetEndAtom().GetAtomMapNum())] = ("w" if d == Chem.BondDir.BEGINWEDGE else "h", b.GetBeginAtom().GetAtomMapNum())
    return out


def layout(src, mols):
    n = len(mols)
    raw = [coords(m) for m in mols]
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
            for fr in fragments(at, bo):
                common = [k for k in fr if k in prev]
                if common:
                    f = kabsch([xy[k] for k in common], [prev[k] for k in common])
                    for k in fr: new[k] = f(xy[k])
            if new:
                right = max(v[0] for v in new.values()) + 1.5
                nb = graph(mols[i + 1], "layout", {})[1] if i + 1 < n else {}
                for fr in fragments(at, bo):              # a molecule that just arrived: next to the atom it will bond to, else to the right
                    if not any(k in new for k in fr):
                        link = next(((a, b) for (a, b) in nb for a, b in ((a, b), (b, a)) if a in fr and b in new and b not in fr), None)
                        if link:
                            a, b = link
                            host = next(f for f in fragments(at, bo) if b in f)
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
        xy = separate(src["states"][i], mols[i], xy)
        final[i] = xy
    for i in range(n - 1, -1, -1):                     # "layout": "next" = draw atoms where they will be in the next structure
        if src["states"][i].get("layout") == "next":
            nxt = final[i + 1]
            m = mols[i]
            cmap = {a.GetIdx(): Point2D(nxt[a.GetAtomMapNum()][0], -nxt[a.GetAtomMapNum()][1]) for a in m.GetAtoms() if a.GetAtomMapNum() in nxt}
            rdDepictor.Compute2DCoords(m, coordMap=cmap)
            final[i] = coords_noreset(m)
    for i in range(n):
        for k, (dx, dy) in (src["states"][i].get("move") or {}).items():   # shift one molecule: "move": {"5": [1.2, 0]}
            st_atoms, st_bonds = graph(mols[i], "move", {})
            fr = next(f for f in fragments(st_atoms, st_bonds) if int(k) in f)
            for a in fr:
                final[i][a] = [final[i][a][0] + dx, final[i][a][1] + dy]
        for k, deg in (src["states"][i].get("rotate") or {}).items():       # rotate one molecule about its centre
            st_atoms, st_bonds = graph(mols[i], "rotate", {})
            fr = next(f for f in fragments(st_atoms, st_bonds) if int(k) in f)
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
        ks = [int(k) for k in P if int(k) in fr]
        if not ks:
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


def separate(st, m, xy, need=1.15, want=1.4):
    """Molecules that RDKit or the alignment put on top of each other are pushed apart (a pinned molecule stays put;
    otherwise the smaller one moves). Atoms closer than `need` (bond length 1) count as overlapping; reacting
    partners that you pinned close on purpose are left alone: a molecule with two or more pinned atoms is never moved."""
    atoms, bonds = graph(m, "separate", {})
    frs = sorted(fragments(atoms, bonds), key=len)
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


# ---------------------------------------------------------------- one mechanism
def build_one(path):
    src = json.load(open(path, encoding="utf-8"))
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
    xy = layout(src, mols)
    states = []
    for i, st in enumerate(src["states"]):
        sc = scene(mols[i], *G[i], xy[i], groups)
        sc["label"] = st.get("label", "")
        if st.get("conditions"): sc["conditions"] = st["conditions"]
        states.append(sc)
    out = {k: src[k] for k in ("id", "title", "patterns", "level", "family", "summary", "conditions", "conventions", "refs", "named", "path3d", "video") if k in src}
    out["states"], out["steps"] = states, steps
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
        build_reagents()
        build_pka()
        cur = json.load(open(os.path.join(ROOT, "src", "curriculum.json"), encoding="utf-8"))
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
    for nm in R.get("names", []):
        for k in ("id", "name", "does", "level"):
            if not nm.get(k): bad.append(f"name reaction {nm.get('id', '?')}: missing {k}")
        if nm.get("mech") and nm["mech"] not in mech_ids: bad.append(f"name reaction {nm['id']}: no mechanism {nm['mech']}")
        if "n:" + nm["id"] in ids: bad.append(f"name reaction id {nm['id']} used twice")
        ids.add("n:" + nm["id"])
    if bad:
        sys.exit("reagents.json:\n  " + "\n  ".join(bad))
    json.dump(R, open(os.path.join(OUT, "reagents.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"wrote data/reagents.json ({len(R['reagents'])} reagents, {len(R.get('questions', []))} extra questions, {len(R.get('names', []))} name reactions)")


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
        if f.endswith(".json"):
            P = json.load(open(os.path.join(sd, f)))
            n = int(P["xyz"].split("\n", 1)[0])
            assert all(len(F) == n for F in P["frames"]), f"{f}: frame atom count"
            json.dump(P, open(os.path.join(od, f), "w"), separators=(",", ":"))


def write_file_list():
    """data/files.json: everything the service worker stores for offline use."""
    keep = (".html", ".js", ".css", ".json", ".webmanifest", ".png", ".svg", ".woff2")
    files = ["./"]
    for base, dirs, fs in os.walk(ROOT):
        rel = os.path.relpath(base, ROOT).replace(os.sep, "/")
        if rel.split("/")[0] in ("src", "tools", "tests", ".git", "node_modules"):
            continue
        for f in fs:
            if f.endswith(keep) and f != "sw.js":
                files.append((f if rel == "." else f"{rel}/{f}"))
    json.dump(sorted(files), open(os.path.join(OUT, "files.json"), "w"), indent=0)
    print(f"wrote data/files.json ({len(files)} files)")


if __name__ == "__main__":
    main(sys.argv[1:])
