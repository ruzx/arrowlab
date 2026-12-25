// Draws one structure (data/mechanisms.json "states" entry) as SVG: skeletal bonds, atom labels, lone pairs,
// formal charges, wedges, tap targets and curly arrows (cubic Bézier, full arrowheads).
const NS = 'http://www.w3.org/2000/svg';
const S = 46;                      // pixels per bond length
const SUB = { 1: '', 2: '₂', 3: '₃', 4: '₄' };

import { flow } from './arrows.js';
const DEGS = [35, 45, 55, 70, 85, 100, 115, 130, 150];       // how far an arc may bend; the gentler ones are preferred

const mk = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  if (parent) parent.append(e);
  return e;
};
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const mul = (p, k) => [p[0] * k, p[1] * k];
const len = p => Math.hypot(p[0], p[1]) || 1;
const unit = p => mul(p, 1 / len(p));
const toSegment = (p, a, b) => { const d = sub(b, a), L = d[0] * d[0] + d[1] * d[1], k = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / L)) : 0; return len(sub(p, add(a, mul(d, k)))); };
const perp = p => [-p[1], p[0]];
const angDiff = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };

export class Scene {
  /** opts: {interactive, showCharges=true, showLp=true, compact, lpKeep} ; lpKeep: only these atoms show their lone pairs */
  constructor(host, scene, opts = {}) {
    this.host = host; this.data = scene; this.opts = { showCharges: true, showLp: true, ...opts };
    this.pos = new Map(); this.atoms = new Map(scene.atoms.map(a => [a.i, a]));
    this.nb = new Map(scene.atoms.map(a => [a.i, []]));
    for (const b of scene.bonds) { this.nb.get(b.a).push(b.b); this.nb.get(b.b).push(b.a); }
    this.lpPos = new Map();        // atom -> [[x,y], ...] centres of lone pairs
    this.draw();
  }

  label(a) {
    if (a.lab) return a.lab;
    const heavy = this.nb.get(a.i).length;
    if (a.el === 'C' && heavy > 0 && a.lp > 0 && !a.c) return 'C' + (a.h ? 'H' + (a.h > 1 ? SUB[a.h] ?? a.h : '') : '');   // a carbene: its lone pair needs the atom drawn
    if (a.el === 'C' && heavy > 0) return null;
    if (a.el === 'C' && heavy === 0) return 'CH' + (SUB[a.h] ?? a.h);
    return a.el;
  }

  hSide(a) {                        // put implicit H on the side with no bonds
    const p = this.pos.get(a.i);
    const nb = this.nb.get(a.i);
    const dx = nb.length ? nb.reduce((s, n) => s + this.pos.get(n)[0] - p[0], 0) : this.centre[0] - p[0];
    return dx > 0.01 ? -1 : 1;
  }

  draw() {
    const d = this.data;
    for (const a of d.atoms) this.pos.set(a.i, [a.x * S, a.y * S]);
    this.face = new Map(Object.entries(d.face || {}).map(([k, v]) => [+k, v]));
    const xs = d.atoms.map(a => a.x * S), ys = d.atoms.map(a => a.y * S);
    const pad = this.opts.compact ? 26 : 44;
    const box = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];
    this.svg = mk('svg', { viewBox: box.join(' '), class: 'mol' + (this.opts.interactive ? ' interactive' : ''), role: this.opts.interactive ? 'group' : 'img' });
    this.svg.style.aspectRatio = `${box[2]} / ${box[3]}`;
    if (this.opts.compact) { this.svg.style.width = box[2] + 'px'; this.svg.style.maxWidth = '100%'; this.svg.style.height = 'auto'; }
    this.gBonds = mk('g', { class: 'bonds' }, this.svg);
    this.gAtoms = mk('g', { class: 'atoms' }, this.svg);
    this.gArrows = mk('g', { class: 'arrows' }, this.svg);
    this.gHit = mk('g', { class: 'hits' }, this.svg);
    this.centre = [box[0] + box[2] / 2, box[1] + box[3] / 2];
    for (const a of d.atoms) a._lab = this.label(a);
    this.ring = this.ringBonds();
    for (const b of d.bonds) this.drawBond(b);
    for (const a of d.atoms) this.drawAtom(a);
    this.host.replaceChildren(this.svg);
  }

  ringBonds() {                     // bonds in a ring and that ring's centre (for inner double-bond lines)
    const out = new Map();
    for (const b of this.data.bonds) {
      const path = this.path(b.a, b.b, [b.a, b.b].join());
      if (path) {
        const c = path.reduce((s, i) => add(s, this.pos.get(i)), [0, 0]);
        out.set([b.a, b.b].sort().join('-'), mul(c, 1 / path.length));
      }
    }
    return out;
  }

  path(from, to, skip) {            // shortest path from -> to not using the bond itself (ring detection, max 8)
    const q = [[from]], seen = new Set([from]);
    while (q.length) {
      const p = q.shift(), last = p[p.length - 1];
      if (p.length > 8) continue;
      for (const n of this.nb.get(last)) {
        if (p.length === 1 && n === to) continue;
        if (n === to) return [...p, n];
        if (!seen.has(n)) { seen.add(n); q.push([...p, n]); }
      }
    }
    return null;
  }

  trim(i, toward) {                 // start a bond line outside an atom label
    const p = this.pos.get(i), a = this.atoms.get(i);
    if (!a._lab) return p;
    const u = unit(sub(toward, p)), hw = a._lab.length > 1 ? 6.3 * a._lab.length : 9, hh = u[1] > 0 ? 13 : 10;   // stop at the edge of the letters (Mg, Br, H₃B)
    return add(p, mul(u, 1 / Math.hypot(u[0] / hw, u[1] / hh)));
  }

  drawBond(b) {
    const p = this.pos.get(b.a), q = this.pos.get(b.b);
    const P = this.trim(b.a, q), Q = this.trim(b.b, p);
    const g = mk('g', { class: 'bond', 'data-a': b.a, 'data-b': b.b }, this.gBonds);
    if (b.s) {                      // wedge / hash from the stereocentre
      const [f, t] = b.from === b.a ? [P, Q] : [Q, P];
      const n = mul(unit(perp(sub(t, f))), 4.2);
      if (b.s === 'w') mk('polygon', { points: [f, add(t, n), sub(t, n)].map(v => v.join(',')).join(' '), class: 'wedge' }, g);
      else for (let k = 1; k <= 6; k++) { const m = add(f, mul(sub(t, f), k / 6.5)), w = mul(n, k / 6); mk('line', { x1: m[0] + w[0], y1: m[1] + w[1], x2: m[0] - w[0], y2: m[1] - w[1], class: 'hash' }, g); }
    } else {
      mk('line', { x1: P[0], y1: P[1], x2: Q[0], y2: Q[1] }, g);
      if (b.o >= 2) {
        const rc = this.ring.get([b.a, b.b].sort().join('-'));
        let n = unit(perp(sub(Q, P)));
        if (rc && b.o === 2) {      // ring: second line inside, shortened
          if ((rc[0] - P[0]) * n[0] + (rc[1] - P[1]) * n[1] < 0) n = mul(n, -1);
          const o = mul(n, 6), sh = mul(unit(sub(Q, P)), 5);
          mk('line', { x1: P[0] + o[0] + sh[0], y1: P[1] + o[1] + sh[1], x2: Q[0] + o[0] - sh[0], y2: Q[1] + o[1] - sh[1] }, g);
        } else if (b.o === 2) {
          const o = mul(n, 3); g.firstChild.remove();
          mk('line', { x1: P[0] + o[0], y1: P[1] + o[1], x2: Q[0] + o[0], y2: Q[1] + o[1] }, g);
          mk('line', { x1: P[0] - o[0], y1: P[1] - o[1], x2: Q[0] - o[0], y2: Q[1] - o[1] }, g);
        } else {
          const o = mul(n, 4.5);
          mk('line', { x1: P[0] + o[0], y1: P[1] + o[1], x2: Q[0] + o[0], y2: Q[1] + o[1] }, g);
          mk('line', { x1: P[0] - o[0], y1: P[1] - o[1], x2: Q[0] - o[0], y2: Q[1] - o[1] }, g);
        }
      }
    }
    if (this.opts.interactive) {
      mk('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: 'hit hit-bond', 'data-kind': 'bond', 'data-a': b.a, 'data-b': b.b, tabindex: 0, role: 'button', 'aria-label': this.name('bond', b) }, this.gHit);
    }
  }

  lpSlots(a, n, taken, supCharge) {
    // Labelled atoms (O, N, Br…): lone pairs sit at top / bottom / left / right as in textbooks, never two on one side.
    // Sides used by a bond or the H label are skipped; diagonals are the fallback (not the corner with the charge).
    const p = this.pos.get(a.i);
    const used = [...taken, ...this.nb.get(a.i).map(j => Math.atan2(this.pos.get(j)[1] - p[1], this.pos.get(j)[0] - p[0]))];
    const clear = ang => (used.length ? Math.min(...used.map(x => angDiff(x, ang))) : Math.PI);
    const f = this.face.get(a.i), fq = f != null && this.pos.get(f);     // the pair that reacts faces its partner
    const fAng = fq ? Math.atan2(fq[1] - p[1], fq[0] - p[0]) : null;
    const out = [];
    const ok = ang => clear(ang) > 0.6 && out.every(x => angDiff(x, ang) > 1.1);
    const pickOne = (cands, bonus = () => 0) => {
      const c = cands.filter(ok).map((ang, o) => ({ ang, sc: clear(ang) - o * 1e-3 + bonus(ang) })).sort((x, y) => y.sc - x.sc)[0];
      if (c) out.push(c.ang);
      return !!c;
    };
    const card = [-Math.PI / 2, Math.PI / 2, 0, Math.PI];
    const diag = [Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4, -Math.PI / 4].filter(d => !(supCharge && d === -Math.PI / 4));
    if (fAng != null && n) pickOne([...card, ...diag], ang => 0.9 * Math.cos(angDiff(ang, fAng)) - (card.includes(ang) ? 0 : 0.15));
    while (out.length < n && (pickOne(card) || pickOne(diag)));
    if (out.length < n) out.push(...this.freeAngles(a, n - out.length, [...used, ...out]));
    return out;
  }

  freeAngles(a, n, taken, prefer = -Math.PI / 2, spread = false) {
    // n directions around atom a, as far as possible from its bonds, its H label and earlier picks.
    // spread: place all n together, evenly, in the largest free arc (lone pairs look tidy and symmetric)
    const p = this.pos.get(a.i);
    const used = [...taken, ...this.nb.get(a.i).map(j => Math.atan2(this.pos.get(j)[1] - p[1], this.pos.get(j)[0] - p[0]))];
    if (spread && !used.length) {            // free ion: n pairs evenly spaced, rotated away from the charge
      let bestOff = 0, bestS = -1;
      for (let o = 0; o < 2 * Math.PI / n; o += Math.PI / 36) {
        const angs = [...Array(n)].map((_, k) => prefer + o + k * 2 * Math.PI / n);
        const s = taken.length ? Math.min(...angs.flatMap(x => taken.map(y => angDiff(x, y)))) : 0;
        if (s > bestS + 1e-6) { bestS = s; bestOff = o; }
      }
      return [...Array(n)].map((_, k) => prefer + bestOff + k * 2 * Math.PI / n);
    }
    if (spread && used.length) {
      const u = used.map(x => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).sort((x, y) => x - y);
      let gapStart = u[u.length - 1], gap = u[0] + 2 * Math.PI - gapStart;
      for (let k = 1; k < u.length; k++) if (u[k] - u[k - 1] > gap) { gap = u[k] - u[k - 1]; gapStart = u[k - 1]; }
      if (gap > 1.2 * n) {                    // enough room: share the largest gap equally
        const out = [];
        for (let k = 1; k <= n; k++) out.push(gapStart + gap * k / (n + 1));
        return out;
      }
    }
    const out = [];
    for (let k = 0; k < n; k++) {
      let best = prefer, score = -1;
      for (let t = 0; t < 72; t++) {
        const ang = prefer + t * Math.PI / 36;
        const s = used.length ? Math.min(...used.map(x => angDiff(x, ang))) - 0.001 * angDiff(ang, prefer) : Math.PI - angDiff(ang, prefer);
        if (s > score + 1e-6) { score = s; best = ang; }
      }
      out.push(best); used.push(best);
    }
    return out;
  }

  drawAtom(a) {
    // ChemDraw-like: charge as a superscript after the label (OH⁻, Br⁻); lone pairs as tight pairs spread evenly
    // through the free space around the atom; carbocation / carbanion charges as a small circled sign.
    const p = this.pos.get(a.i);
    const g = mk('g', { class: 'atom el-' + a.el, 'data-i': a.i }, this.gAtoms);
    if (!a._lab) mk('circle', { cx: p[0], cy: p[1], r: 8, class: 'vx' }, g);
    let hTaken = [];
    const taken = [];                       // directions already used around this atom (radians, screen)
    const showC = this.opts.showCharges && a.c;
    const sign = a.c > 0 ? '+' : '−', mag = Math.abs(a.c) > 1 ? String(Math.abs(a.c)) : '';
    let supCharge = false;
    if (a._lab) {
      let main = a._lab, hs = '', hLeft = false;
      if (a.h && !a.lab && a.el !== 'C') {
        hs = 'H' + (SUB[a.h] ?? a.h);
        hLeft = this.nb.get(a.i).length === 0 ? a.h >= 2 || this.hSide(a) < 0 : this.hSide(a) < 0;
      }
      const bondRight = this.nb.get(a.i).some(j => { const q = this.pos.get(j); const ang = Math.atan2(q[1] - p[1], q[0] - p[0]); return angDiff(ang, -0.35) < 0.9; });
      supCharge = showC && (!bondRight || (hs && !hLeft));
      mk('circle', { cx: p[0], cy: p[1], r: 10.5, class: 'lab-bg' }, g);
      const t = mk('text', { y: p[1] + 6, class: 'lab' }, g);
      const W = 10.2;                       // approx. width of one capital letter at 17 px
      if (hs && hLeft) { t.setAttribute('x', p[0] + W / 2); t.setAttribute('text-anchor', 'end'); taken.push(Math.PI, Math.PI - 0.5, Math.PI + 0.5); }
      else if (hs) { t.setAttribute('x', p[0] - W / 2); t.setAttribute('text-anchor', 'start'); taken.push(0, -0.5, 0.5); }
      else { t.setAttribute('x', p[0]); t.setAttribute('text-anchor', 'middle'); }
      if (hs && hLeft) { t.append(hs + main); }
      else { t.append(main + hs); }
      hTaken = taken.slice();
      if (supCharge) {
        const sp = mk('tspan', { class: 'chg', dy: -8, dx: 1 }, t); sp.textContent = mag + sign;
        if (hs && hLeft) { t.setAttribute('text-anchor', 'end'); t.setAttribute('x', p[0] + W / 2 + 9); }
        taken.push(-0.75, -0.35, 0);
      }
    }
    let cAng = null;
    // a circled charge on a labelled atom goes in after the lone pairs, into the widest gap between them, so the
    // pairs keep their textbook top / bottom / side places (O⁻ with three pairs no longer squeezes two together)
    const chargeLast = showC && !supCharge && a._lab;
    if (showC && !supCharge && !chargeLast) { [cAng] = this.freeAngles(a, 1, taken, -Math.PI / 4); taken.push(cAng); }
    const lps = [];
    let lpAngs = [];
    const lpN = a.el === 'Pd' ? (a.lp === 5 ? 1 : 0) : ['Ru', 'Rh', 'Ir'].includes(a.el) ? (a.lp === 4 ? 1 : 0) : a.lp;   // Pd(0), Ru(0), Rh(I), Ir(I): one of the d pairs is drawn; after an oxidative addition: none
    if (this.opts.showLp && lpN && (!this.opts.lpKeep || this.opts.lpKeep.includes(a.i))) {
      const angs = a._lab ? this.lpSlots(a, lpN, cAng == null ? hTaken : [...hTaken, cAng], supCharge)
                          : this.freeAngles(a, lpN, taken, -Math.PI / 2, true);
      lpAngs = angs;
      for (const ang of angs) {
        const hw = a._lab ? (a._lab.length > 1 && !a.lab ? 10.5 : a.lab ? 4.5 * a.lab.length : 5.5) : 0;
        const u = [Math.cos(ang), Math.sin(ang)];
        const c = a._lab ? add(p, [u[0] * (hw + 7.5), u[1] * 14]) : add(p, mul(u, 9)), t = mul(perp(u), 3.1);
        mk('circle', { cx: c[0] + t[0], cy: c[1] + t[1], r: 1.95, class: 'lp' }, g);
        mk('circle', { cx: c[0] - t[0], cy: c[1] - t[1], r: 1.95, class: 'lp' }, g);
        lps.push(c);
        if (this.opts.interactive) mk('circle', { cx: c[0], cy: c[1], r: 11, class: 'hit hit-lp', 'data-kind': 'lp', 'data-a': a.i, tabindex: 0, role: 'button', 'aria-label': this.name('lp', a) }, this.gHit);
      }
    }
    if (this.opts.showLp && a.rad) {           // an unpaired electron: one dot, also a place an arrow can start
      const [ang] = this.freeAngles(a, 1, [...taken, ...lpAngs], Math.PI / 2, true);
      const u = [Math.cos(ang), Math.sin(ang)], c = a._lab ? add(p, [u[0] * 13, u[1] * 14]) : add(p, mul(u, 9));
      mk('circle', { cx: c[0], cy: c[1], r: 2.3, class: 'lp rad' }, g);
      lps.push(c); lpAngs.push(ang); (this.radPos ||= new Map()).set(a.i, c);
      if (this.opts.interactive) mk('circle', { cx: c[0], cy: c[1], r: 11, class: 'hit hit-lp', 'data-kind': 'lp', 'data-a': a.i, tabindex: 0, role: 'button', 'aria-label': this.name('rad', a) }, this.gHit);
    }
    this.lpPos.set(a.i, lps);
    if (chargeLast) [cAng] = this.freeAngles(a, 1, [...taken, ...lpAngs], -Math.PI / 4);
    if (cAng != null) {
      const r = a._lab ? 19 : 12, c = add(p, [Math.cos(cAng) * r, Math.sin(cAng) * r]);
      const cg = mk('g', { class: 'charge', 'data-i': a.i }, g);
      mk('circle', { cx: c[0], cy: c[1], r: 5.6 }, cg);
      mk('line', { x1: c[0] - 3, y1: c[1], x2: c[0] + 3, y2: c[1] }, cg);
      if (a.c > 0) mk('line', { x1: c[0], y1: c[1] - 3, x2: c[0], y2: c[1] + 3 }, cg);
    }
    if (this.opts.interactive) mk('circle', { cx: p[0], cy: p[1], r: 15, class: 'hit hit-atom', 'data-kind': 'atom', 'data-a': a.i, tabindex: 0, role: 'button', 'aria-label': this.name('atom', a) }, this.gHit);
  }

  // ---------- arrows (circular arcs like ChemDraw, notched heads; bulge to the freer side)
  /** a long way round is hard to follow: a mild cost above about two and a half bond lengths */
  lengthCost(pts) {
    let L = 0;
    for (let k = 1; k < pts.length; k++) L += len(sub(pts[k], pts[k - 1]));
    return Math.max(0, L / 46 - 2.6) * 8;
  }
  obstacles() {
    if (this._obs) return this._obs;
    const o = [];
    for (const a of this.data.atoms) o.push({ p: this.pos.get(a.i), r: a._lab ? 12 : 5 });
    for (const lp of this.lpPos.values()) for (const c of lp) o.push({ p: c, r: 4 });
    this.svg.querySelectorAll('.charge circle').forEach(c => o.push({ p: [+c.getAttribute('cx'), +c.getAttribute('cy')], r: 6, charge: true }));
    for (const b of this.data.bonds) { const P = this.pos.get(b.a), Q = this.pos.get(b.b); for (const t of [0.25, 0.5, 0.75]) o.push({ p: add(P, mul(sub(Q, P), t)), r: 3 }); }
    return (this._obs = o);
  }

  arc(tail, head, deg, n = 40) {           // points of a circular arc from tail to head that bends by deg
    const th = deg * Math.PI / 180, d = len(sub(head, tail));
    const r = d / (2 * Math.sin(Math.abs(th) / 2));
    const m = mul(add(tail, head), 0.5), u = unit(sub(head, tail)), nrm = [u[1], -u[0]];
    const sg = deg > 0 ? 1 : -1, off = r * Math.cos(th / 2);
    const c = sub(m, mul(nrm, sg * off));
    const a0 = Math.atan2(tail[1] - c[1], tail[0] - c[0]), a1 = Math.atan2(head[1] - c[1], head[0] - c[0]);
    let s1 = ((a1 - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), s2 = s1 - 2 * Math.PI;
    const s = Math.abs(Math.abs(s1) - Math.abs(th)) <= Math.abs(Math.abs(s2) - Math.abs(th)) ? s1 : s2;
    const pts = [];
    for (let k = 0; k <= n; k++) pts.push([c[0] + r * Math.cos(a0 + s * k / n), c[1] + r * Math.sin(a0 + s * k / n)]);
    pts[n] = head;
    return pts;
  }

  crossings(pts, ends) {                   // bonds (not the arrow's own) and earlier arrows that this arc crosses
    const X = (p1, p2, q1, q2) => {
      const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      return o(p1, p2, q1) * o(p1, p2, q2) < 0 && o(q1, q2, p1) * o(q1, q2, p2) < 0;
    };
    const mid = pts.slice(3, -3);
    let n = 0;
    for (const b of this.data.bonds) {
      if (ends.includes(b.a) && ends.includes(b.b)) continue;
      const P = this.pos.get(b.a), Q = this.pos.get(b.b);
      for (let k = 1; k < mid.length; k++) if (X(mid[k - 1], mid[k], P, Q)) { n += 1; break; }
    }
    let near = Infinity;
    for (const o of this._drawn || []) {
      const om = o.slice(3, -3);
      let hit = false;
      for (let k = 1; k < mid.length && !hit; k++) for (let j = 1; j < om.length && !hit; j++) if (X(mid[k - 1], mid[k], om[j - 1], om[j])) hit = true;
      if (hit) n += 1.5;
      for (let k = 0; k < mid.length; k += 2) for (let j = 0; j < om.length; j += 2) near = Math.min(near, len(sub(mid[k], om[j])));
    }
    return { n, near };
  }

  labelBoxes() {                           // where the letters of each label are (after the SVG is on the page)
    if (this._boxes) return this._boxes;
    const out = [];
    this.svg.querySelectorAll('text.lab').forEach(t => {
      try { const b = t.getBBox(); if (b.width) out.push({ i: +t.parentNode.dataset.i, x: b.x, y: b.y, w: b.width, h: b.height }); } catch (e) { /* not rendered */ }
    });
    return (this._boxes = out);
  }

  inLabel(p, m = 1, only) {
    return this.labelBoxes().some(b => (only == null || b.i === only) && p[0] > b.x - m && p[0] < b.x + b.w + m && p[1] > b.y - m && p[1] < b.y + b.h + m);
  }

  score(pts, skip, ends) {                 // higher is better: clear of atoms and lone pairs, no crossings, not along or through anything
    const c = this.crossings(pts, ends);
    const inText = pts.slice(2).filter(p => this.inLabel(p)).length;
    return Math.min(this.clearance(pts, skip), 12) - 14 * c.n - (c.near < 8 ? (8 - c.near) * 1.5 : 0) - 5 * inText - this.alongCost(pts, ends);
  }

  /** an arc that runs on top of a bond for a stretch reads as part of the structure */
  alongCost(pts, ends) {
    const mid = pts.slice(4, -4);
    let n = 0;
    for (const b of this.data.bonds) {
      if (ends.includes(b.a) && ends.includes(b.b)) continue;
      const A = this.pos.get(b.a), B = this.pos.get(b.b), v = sub(B, A), L2 = v[0] * v[0] + v[1] * v[1];
      for (const p of mid) {
        const t = L2 ? Math.max(0, Math.min(1, ((p[0] - A[0]) * v[0] + (p[1] - A[1]) * v[1]) / L2)) : 0;
        if (len(sub(p, add(A, mul(v, t)))) < 5) n++;
      }
    }
    return Math.min(n, 12) * 0.7;
  }

  headCover(pts) {                         // an arrowhead drawn on top of lone-pair dots is hard to read: 6 per pair it covers
    const tip = pts[pts.length - 1], back = pts[Math.max(0, pts.length - 4)];
    let n = 0;
    for (const lps of this.lpPos.values()) for (const lp of lps)
      if (Math.min(len(sub(lp, tip)), len(sub(lp, back)), len(sub(lp, mul(add(tip, back), 0.5)))) < 7) n += 1;
    for (const c of this.obstacles()) if (c.charge && Math.min(len(sub(c.p, tip)), len(sub(c.p, back))) < 10) n += 1.5;
    return 6 * n;
  }

  clearance(pts, skip) {                   // how far the middle of an arc stays from atoms, lone pairs and bonds
    let m = Infinity;
    const obs = this.obstacles().filter(o => !skip.some(s => len(sub(o.p, s)) < 1));
    for (let k = 6; k < pts.length - 6; k++) for (const o of obs) m = Math.min(m, len(sub(pts[k], o.p)) - o.r);
    return m;
  }

  arrowPoints(ar) {
    const d = ar.d, P = i => this.pos.get(i), lab = i => !!this.atoms.get(i)._lab;
    const own = ar.s[0] === 'b' && d[0] === 'lp' && (d[1] === ar.s[1] || d[1] === ar.s[2]);
    const best = cands => cands.reduce((b, c) => (c.score > b.score ? c : b));
    if (own) {                             // bond pair onto one of its own atoms: a short loop over that atom
      const at = d[1], other = ar.s[1] === at ? ar.s[2] : ar.s[1];
      const A = P(at), B = P(other), mid = mul(add(A, B), 0.5), u = unit(sub(A, B));
      return best([1, -1].flatMap(sg => [4, -3, -9].map(past => {          // the head normally reaches a little past the atom; less when something is in the way
        const n = mul([u[1], -u[0]], sg);
        const a = this.atoms.get(at), txt = a._lab ? a._lab.length + (a.h && !a.lab && a.el !== 'C' ? 1.5 : 0) + (a.c ? 0.6 : 0) : 0;
        const hw = 5.1 * txt, side = a._lab ? Math.max(15, Math.abs(n[0]) * (hw + 6) + Math.abs(n[1]) * 15) : 8;   // clear of a wide label (OH₂⁺)
        const tail = add(mid, mul(n, 3)), head = add(add(A, mul(n, side)), mul(u, past));
        const v = sub(head, tail), left = [v[1], -v[0]];
        const pts = this.arc(tail, head, 150 * ((left[0] * n[0] + left[1] * n[1]) > 0 ? 1 : -1));
        return { pts, score: this.score(pts, [], [at, other]) - (4 - past) * 0.6 };
      }))).pts;
    }
    let tgt, rr, from;
    if (d[0] === 'lp') { tgt = P(d[1]); rr = lab(d[1]) ? 14 : 6; }
    else {
      const src = ar.s[0] === 'lp' ? [ar.s[1]] : [ar.s[1], ar.s[2]];
      const exists = this.data.bonds.some(b => (b.a === d[1] && b.b === d[2]) || (b.a === d[2] && b.b === d[1]));
      const onlyAtom = ar.to && ar.to[0] === 'atom';
      if (exists && !(ar.s[0] === 'lp' && onlyAtom)) { tgt = mul(add(P(d[1]), P(d[2])), 0.5); rr = 3; }
      else { const t = src.includes(d[1]) ? d[2] : d[1]; tgt = P(t); rr = lab(t) ? 15 : 7; }
    }
    const cands = [];
    const ends2 = [ar.s[1], ar.s[2], d[1], d[2]].filter(v => v != null);
    const tAtom = d[0] === 'lp' ? d[1] : null, lt = tAtom ?? (ar.to && ar.to[0] === 'atom' ? ar.to[1] : null);
    const tailsFor = sg => {
      const tails = [];
      if (ar.s[0] === 'lp') {                // any lone pair may start the arrow; the nearest one is preferred
        const lps = (ar.h && this.radPos?.get(ar.s[1]) ? [this.radPos.get(ar.s[1])] : this.lpPos.get(ar.s[1]) || []).slice().sort((p, q) => len(sub(p, tgt)) - len(sub(q, tgt)));
        if (!lps.length) lps.push(P(ar.s[1]));
        lps.slice(0, 3).forEach((lp, k) => tails.push({ t: add(lp, mul(unit(sub(lp, P(ar.s[1]))), 2.5)), pen: k ? 3 + (len(sub(lp, tgt)) - len(sub(lps[0], tgt))) / 4 : 0 }));
      } else {                               // a bond pair: from the middle, or a little along the bond when the middle is blocked
        const A = P(ar.s[1]), B = P(ar.s[2]), u = unit(sub(B, A));
        for (const f of [0.5, 0.35, 0.65]) tails.push({ t: add(add(A, mul(sub(B, A), f)), mul([u[1], -u[0]], sg * 3)), pen: f === 0.5 ? 0 : 1.5 });
      }
      return tails;
    };
    const tryArc = (tail, pen, deg) => {
      let head = tgt;
      for (let k = 0; k < 3; k++) {         // pull the head back from the target along the arc's end direction
        const a = this.arc(tail, head, deg, 30);
        const dir = unit(sub(a[a.length - 1], a[a.length - 2]));
        let r = rr;
        while (lt != null && r < 40 && this.inLabel(sub(tgt, mul(dir, r)), 3, lt)) r += 2;     // wide labels (OH₂⁺, H₃B⁻)
        head = sub(tgt, mul(dir, r));
      }
      const pts = this.arc(tail, head, deg);
      const c = { pts, deg, tail, pen, score: this.score(pts, [tgt], ends2) - Math.abs(Math.abs(deg) - 70) / 15 - pen - this.headCover(pts) - this.lengthCost(pts) };
      cands.push(c); return c;
    };
    for (const sg of [1, -1]) for (const { t: tail, pen } of tailsFor(sg)) for (const deg of DEGS) tryArc(tail, pen, deg * sg);
    return best(cands).pts;
  }

  arrow(ar, cls = 'arrow') {
    const pts = this.arrowPoints(ar);
    if (!cls.includes('bad')) (this._drawn ||= []).push(pts);   // later arrows keep clear of this one
    const g = mk('g', { class: cls }, this.gArrows);
    const tip = pts[pts.length - 1], dir = unit(sub(tip, pts[pts.length - 3]));
    const HL = 12, HW = 5.2, nrm = perp(dir), base = sub(tip, mul(dir, HL));
    const shaft = pts.slice(0, -1).concat([sub(tip, mul(dir, HL * 0.6))]);
    const path = mk('path', { d: 'M' + shaft.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L'), class: 'shaft' }, g);
    if (ar.h) {                         // fishhook: one barb only (one electron)
      const left = (pts[1][0] - pts[0][0]) * nrm[0] + (pts[1][1] - pts[0][1]) * nrm[1] < 0 ? 1 : -1;   // barb on the outside of the curve
      mk('polygon', { points: [tip, add(base, mul(nrm, HW * 1.3 * left)), sub(tip, mul(dir, HL * 0.6))].map(q => q.join(',')).join(' '), class: 'head' }, g);
      return { g, path, pts, ar };
    }
    mk('polygon', { points: [tip, add(base, mul(nrm, HW)), sub(tip, mul(dir, HL * 0.72)), sub(base, mul(nrm, HW))].map(q => q.join(',')).join(' '), class: 'head' }, g);
    return { g, path, pts, ar };
  }

  /** small numbers beside finished arrows, in the order the electrons flow; nothing when there is no single chain */
  number(drawn) {
    const order = flow(drawn.map(x => x.ar)); if (!order) return false;
    const charges = [...this.svg.querySelectorAll('.charge circle')].map(c => [+c.getAttribute('cx'), +c.getAttribute('cy')]), used = [];
    const V = this.svg.viewBox.baseVal, inside = p => p[0] > V.x + 9 && p[0] < V.x + V.width - 9 && p[1] > V.y + 9 && p[1] < V.y + V.height - 9;
    order.forEach((j, k) => {
      const pts = drawn[j].pts, n = pts.length - 1; let best = null;
      for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9]) for (const sg of [1, -1]) for (const off of [11, 14, 18]) {
        const i = Math.round(n * f), u = unit(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), p = add(pts[i], mul([u[1], -u[0]], sg * off));
        let c = Math.min(...this.obstacles().map(o => len(sub(p, o.p)) - o.r - 7), ...charges.map(q => len(sub(p, q)) - 13), ...used.map(q => len(sub(p, q)) - 15));
        for (const b of this.data.bonds) c = Math.min(c, toSegment(p, this.pos.get(b.a), this.pos.get(b.b)) - 8);
        drawn.forEach(o => { for (const q of o.pts) c = Math.min(c, len(sub(p, q)) - (o === drawn[j] ? 9.5 : 11)); });
        const s = Math.min(c, 4) - Math.abs(f - 0.5) * 4 - (off - 11) * 0.17 - (this.inLabel(p, 8) ? 12 : 0) - (inside(p) ? 0 : 40);
        if (!best || s > best.s) best = { s, p, c };
      }
      used.push(best.p); mk('text', { x: best.p[0], y: best.p[1] + 4.5, class: 'arrnum', 'data-clear': best.c.toFixed(1), 'text-anchor': 'middle' }, this.gArrows).textContent = k + 1;
    });
    return true;
  }

  clearArrows(cls) { [...this.gArrows.children].forEach(c => { if (!cls || c.classList.contains(cls)) c.remove(); }); if (!cls) this._drawn = []; }

  mark(t, on = true) {              // highlight a tapped lone pair / bond / atom
    this.svg.querySelectorAll('.sel').forEach(e => e.classList.remove('sel'));
    if (!on || !t) return;
    const sel = t.t === 'bond' ? `.bond[data-a="${t.a}"][data-b="${t.b}"], .bond[data-a="${t.b}"][data-b="${t.a}"]` : `.atom[data-i="${t.a}"]`;
    this.svg.querySelectorAll(sel).forEach(e => e.classList.add('sel'));
  }

  /** the electrons of a drawn arrow glow where they came from; lost: [[a, b]] bonds that are gone after this step */
  glow(ar) { this.pick(ar.s[0] === 'lp' ? `.atom[data-i="${ar.s[1]}"]` : this.bondSel(ar.s[1], ar.s[2]), 'live'); }
  leave(lost) { for (const [p, q] of lost) this.pick(this.bondSel(p, q), 'leaving'); }
  bondSel(p, q) { return `.bond[data-a="${p}"][data-b="${q}"], .bond[data-a="${q}"][data-b="${p}"]`; }
  pick(sel, cls) { this.svg.querySelectorAll(sel).forEach(e => e.classList.add(cls)); }

  name(kind, x) {                   // spoken name of a tap target, for screen readers and keyboard play
    const at = i => { const a = this.atoms.get(i); const c = a.c ? (a.c > 0 ? ' plus' : ' minus') : ''; return (a.lab || a.el) + ' ' + i + c; };
    if (kind === 'bond') return `${['', 'single', 'double', 'triple'][x.o] || ''} bond ${at(x.a)} to ${at(x.b)}`;
    if (kind === 'lp') return `lone pair on ${at(x.i)}`;
    if (kind === 'rad') return `unpaired electron on ${at(x.i)}`;
    return `atom ${at(x.i)}`;
  }

  /** What did the finger mean? All targets near a point of the screen, nearest first, as {t, a, b?, d, el} (d in screen
   *  pixels). A bond is measured to its middle, so its two atoms keep their own half. While an arrow is being started,
   *  atoms without electrons to give step back a little: a finger near them more often means the bond. */
  near(x, y, { phase = 'start', reach = 34 } = {}) {
    const M = this.svg.getScreenCTM(); if (!M) return [];
    const k = Math.hypot(M.a, M.b), p = [(x - M.e) / M.a, (y - M.f) / M.d], out = [];
    this.hitEls ||= [...this.gHit.children];
    for (const h of this.hitEls) {
      const t = h.dataset.kind, a = +h.dataset.a, b = h.dataset.b ? +h.dataset.b : undefined;
      if (phase === 'atom' && t === 'bond') continue;
      let d;
      if (t === 'bond') {
        const A = this.pos.get(a), B = this.pos.get(b), e = phase === 'start' ? 0.3 : 0.45, v = sub(B, A);
        const u = Math.max(e, Math.min(1 - e, (sub(p, A)[0] * v[0] + sub(p, A)[1] * v[1]) / (v[0] ** 2 + v[1] ** 2)));
        d = len(sub(p, add(A, mul(v, u))));
      } else d = len(sub(p, t === 'lp' ? [+h.getAttribute('cx'), +h.getAttribute('cy')] : this.pos.get(a)));
      d *= k;
      const at = this.atoms.get(a);
      if (t === 'atom' && phase === 'start' && !at.lp && !at.rad) d += 8;
      if (d <= reach) out.push({ t: t === 'atom' && phase === 'start' && (at.lp || at.rad) ? 'lp' : t === 'lp' && phase !== 'start' ? 'atom' : t, a, ...(b != null && { b }), d, el: h });
    }
    out.sort((m, n) => m.d - n.d);
    return out.filter((m, i) => out.findIndex(n => n.t === m.t && n.a === m.a && n.b === m.b) === i);
  }

  /** fn(tap, alts): alts are the other targets nearly as close as the first. phase() says what is expected now:
   *  'start' or 'end' of an arrow, or 'atom'. Tap twice, or drag from start to end; the target under the finger lights
   *  up before it is chosen, so sliding a little corrects a miss. */
  onTap(fn, phase = () => 'start') {
    const svg = this.svg;
    let down = null, handled = 0, line = null;
    const glow = h => { if (this._glow !== h) { this._glow?.classList.remove('near'); h?.classList.add('near'); this._glow = h; } };
    const find = e => this.near(e.clientX, e.clientY, { phase: phase(), reach: e.pointerType === 'mouse' ? 24 : 34 });
    const send = (hits, e) => { const slack = e.pointerType === 'mouse' ? 3 : 8; const c = ({ t, a, b }) => (b == null ? { t, a } : { t, a, b }); fn(c(hits[0]), hits.slice(1).filter(h => h.d - hits[0].d <= slack).map(c)); };
    const end = () => { line?.remove(); line = null; down = null; glow(null); };
    svg.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button > 0) return;
      const hits = find(e); if (!hits.length) return;
      down = { x: e.clientX, y: e.clientY, hits, drag: false, first: phase() === 'start' };
      svg.setPointerCapture(e.pointerId); glow(hits[0].el);
    });
    svg.addEventListener('pointermove', e => {
      if (!down) { if (e.pointerType === 'mouse') glow(find(e)[0]?.el); return; }
      if (down.first && !down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) { down.drag = true; send(down.hits, e); }   // the start is chosen, now pull the arrow
      const hits = find(e); glow(hits[0]?.el);
      if (down.drag) {
        const M = svg.getScreenCTM(), q = (x, y) => [(x - M.e) / M.a, (y - M.f) / M.d], a = q(down.x, down.y), b = q(e.clientX, e.clientY);
        line ||= mk('line', { class: 'pull', x1: a[0], y1: a[1] }, this.gArrows);
        line.setAttribute('x2', b[0]); line.setAttribute('y2', b[1]);
      }
    });
    svg.addEventListener('pointerup', e => {
      if (!down) return;
      const { drag, hits: h0, first } = down, hits = first && !drag ? h0 : find(e);
      handled = Date.now(); end();
      if (!hits.length) return;
      if (drag && h0[0].a === hits[0].a && h0[0].b === hits[0].b && (h0[0].t === 'bond') === (hits[0].t === 'bond')) return;   // let go where it began: still chosen
      send(hits, e);
    });
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('pointerleave', () => { if (!down) glow(null); });
    svg.addEventListener('touchmove', e => { if (down && e.touches.length === 1) e.preventDefault(); }, { passive: false });   // pulling an arrow does not scroll the page
    const fire = e => {                          // keyboard and screen readers: the target itself is activated
      const h = e.target.closest('[data-kind]');
      if (!h) return;
      const t = { t: h.dataset.kind, a: +h.dataset.a };
      if (h.dataset.b) t.b = +h.dataset.b;
      fn(t, []);
    };
    svg.addEventListener('click', e => { if (Date.now() - handled > 600) fire(e); });
    svg.addEventListener('keydown', e => {          // keyboard play: Tab to a lone pair, bond or atom, Enter or Space to tap it
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault(); fire(e);
    });
  }
}

/** Small static picture (product options, reagents) */
export function picture(host, scene) { return new Scene(host, scene, { showLp: false, compact: true }); }
