// Draws one structure (data/mechanisms.json "states" entry) as SVG: skeletal bonds, atom labels, lone pairs,
// formal charges, wedges, tap targets and curly arrows (cubic Bézier, full arrowheads).
const NS = 'http://www.w3.org/2000/svg';
const S = 46;                      // pixels per bond length
const SUB = { 1: '', 2: '₂', 3: '₃', 4: '₄' };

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
const perp = p => [-p[1], p[0]];
const angDiff = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };

export class Scene {
  /** opts: {interactive, showCharges=true, showLp=true, compact} */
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
    const xs = d.atoms.map(a => a.x * S), ys = d.atoms.map(a => a.y * S);
    const pad = this.opts.compact ? 26 : 44;
    const box = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];
    this.svg = mk('svg', { viewBox: box.join(' '), class: 'mol' + (this.opts.interactive ? ' interactive' : ''), role: 'img' });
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
    return add(p, mul(unit(sub(toward, p)), 10));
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
      mk('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: 'hit hit-bond', 'data-kind': 'bond', 'data-a': b.a, 'data-b': b.b }, this.gHit);
    }
  }

  freeAngles(a, n, taken) {         // n directions around atom a, away from bonds, H labels and earlier picks
    const p = this.pos.get(a.i);
    const used = [...taken, ...this.nb.get(a.i).map(j => Math.atan2(this.pos.get(j)[1] - p[1], this.pos.get(j)[0] - p[0]))];
    if (a._lab && a.h && !a.lab) { const h = this.hSide(a) > 0 ? 0 : Math.PI; used.push(h, h - 0.55, h + 0.55); }
    const out = [];
    for (let k = 0; k < n; k++) {
      let best = -Math.PI / 2, score = -1;
      for (let t = 0; t < 72; t++) {
        const ang = -Math.PI / 2 + t * Math.PI / 36;
        const s = used.length ? Math.min(...used.map(u => angDiff(u, ang))) : Math.PI - angDiff(ang, -Math.PI / 2) * 0.01;
        if (s > score + 1e-6) { score = s; best = ang; }
      }
      out.push(best); used.push(best);
    }
    return out;
  }

  drawAtom(a) {
    const p = this.pos.get(a.i);
    const g = mk('g', { class: 'atom el-' + a.el, 'data-i': a.i }, this.gAtoms);
    const taken = [];
    if (!a._lab) mk('circle', { cx: p[0], cy: p[1], r: 8, class: 'vx' }, g);
    if (a._lab) {
      let txt = a._lab, anchor = 'middle', dx = 0;
      if (a.h && !a.lab && a.el !== 'C') {
        const hs = 'H' + (SUB[a.h] ?? a.h);
        if (this.nb.get(a.i).length === 0 && a.h >= 2) txt = hs + a._lab;
        else if (this.hSide(a) > 0) { txt = a._lab + hs; anchor = 'start'; dx = -6; }
        else { txt = hs + a._lab; anchor = 'end'; dx = 6; }
      }
      if (a.lab) { anchor = 'middle'; }
      mk('circle', { cx: p[0], cy: p[1], r: 10, class: 'lab-bg' }, g);
      const t = mk('text', { x: p[0] + dx, y: p[1] + 5.5, 'text-anchor': anchor, class: 'lab' }, g);
      t.textContent = txt;
    }
    const showC = this.opts.showCharges && a.c;
    let cAng = null;
    if (showC) {
      [cAng] = this.freeAngles(a, 1, [-Math.PI / 4 - 0.3]);
      taken.push(cAng);
    }
    const lps = [];
    if (this.opts.showLp && a.lp) {
      for (const ang of this.freeAngles(a, a.lp, taken)) {
        const r = a._lab ? 15 : 9, c = add(p, [Math.cos(ang) * r, Math.sin(ang) * r]), t = mul(perp([Math.cos(ang), Math.sin(ang)]), 3.3);
        mk('circle', { cx: c[0] + t[0], cy: c[1] + t[1], r: 2.1, class: 'lp' }, g);
        mk('circle', { cx: c[0] - t[0], cy: c[1] - t[1], r: 2.1, class: 'lp' }, g);
        lps.push(c);
        if (this.opts.interactive) mk('circle', { cx: c[0], cy: c[1], r: 11, class: 'hit hit-lp', 'data-kind': 'lp', 'data-a': a.i }, this.gHit);
      }
    }
    this.lpPos.set(a.i, lps);
    if (showC) {
      const r = a._lab ? 20 : 13, c = add(p, [Math.cos(cAng) * r, Math.sin(cAng) * r]);
      const cg = mk('g', { class: 'charge', 'data-i': a.i }, g);
      mk('circle', { cx: c[0], cy: c[1], r: 6.4 }, cg);
      mk('line', { x1: c[0] - 3.5, y1: c[1], x2: c[0] + 3.5, y2: c[1] }, cg);
      if (a.c > 0) mk('line', { x1: c[0], y1: c[1] - 3.5, x2: c[0], y2: c[1] + 3.5 }, cg);
    }
    if (this.opts.interactive) mk('circle', { cx: p[0], cy: p[1], r: 15, class: 'hit hit-atom', 'data-kind': 'atom', 'data-a': a.i }, this.gHit);
  }

  // ---------- arrows
  startPoint(ar, toward) {
    if (ar.s[0] === 'lp') {
      const lps = this.lpPos.get(ar.s[1]) || [];
      if (!lps.length) return this.pos.get(ar.s[1]);
      return lps.reduce((b, c) => (len(sub(c, toward)) < len(sub(b, toward)) ? c : b));
    }
    return mul(add(this.pos.get(ar.s[1]), this.pos.get(ar.s[2])), 0.5);
  }

  endPoint(ar) {
    const d = ar.d;
    if (d[0] === 'lp') {            // heterolysis: next to the atom, outside the bond
      const c = this.pos.get(d[1]), other = ar.s[1] === d[1] ? ar.s[2] : ar.s[1];
      const out = unit(sub(c, this.pos.get(other)));
      return add(c, mul(add(out, mul(perp(out), 0.8)), 13));
    }
    const [x, y] = [d[1], d[2]];
    const exists = this.data.bonds.some(b => (b.a === x && b.b === y) || (b.a === y && b.b === x));
    const srcAtoms = ar.s[0] === 'lp' ? [ar.s[1]] : [ar.s[1], ar.s[2]];
    if (exists && !(ar.s[0] === 'lp' && ar.to && ar.to[0] === 'atom')) return mul(add(this.pos.get(x), this.pos.get(y)), 0.5);
    const tgt = srcAtoms.includes(x) ? y : x, from = tgt === x ? y : x;    // new bond: end just before the target atom
    const T = this.pos.get(tgt), F = this.pos.get(from);
    const off = this.atoms.get(tgt)._lab ? 17 : 11;
    return add(T, mul(unit(sub(F, T)), Math.min(off, len(sub(F, T)) * 0.45)));
  }

  arrow(ar, cls = 'arrow') {
    const end = this.endPoint(ar), start = this.startPoint(ar, end);
    const mid = mul(add(start, end), 0.5), v = sub(end, start), L = len(v);
    let n = unit(perp(v));
    if ((mid[0] - this.centre[0]) * n[0] + (mid[1] - this.centre[1]) * n[1] < 0) n = mul(n, -1);   // bulge away from the molecule
    const ctrl = add(mid, mul(n, Math.max(18, L * 0.42)));
    const c1 = add(start, mul(sub(ctrl, start), 0.9)), c2 = add(end, mul(sub(ctrl, end), 0.9));
    const g = mk('g', { class: cls }, this.gArrows);
    const tang = unit(sub(end, c2)), back = sub(end, mul(tang, 9)), w = mul(perp(tang), 4.6);
    const shaftEnd = sub(end, mul(tang, 6));
    const path = mk('path', { d: `M${start} C${c1} ${c2} ${shaftEnd}`, class: 'shaft' }, g);
    mk('polygon', { points: [end, add(back, w), sub(back, w)].map(p => p.join(',')).join(' '), class: 'head' }, g);
    return { g, path };
  }

  clearArrows(cls) { [...this.gArrows.children].forEach(c => { if (!cls || c.classList.contains(cls)) c.remove(); }); }

  mark(t, on = true) {              // highlight a tapped lone pair / bond / atom
    this.svg.querySelectorAll('.sel').forEach(e => e.classList.remove('sel'));
    if (!on || !t) return;
    const sel = t.t === 'bond' ? `.bond[data-a="${t.a}"][data-b="${t.b}"], .bond[data-a="${t.b}"][data-b="${t.a}"]` : `.atom[data-i="${t.a}"]`;
    this.svg.querySelectorAll(sel).forEach(e => e.classList.add('sel'));
  }

  onTap(fn) {
    this.svg.addEventListener('click', e => {
      const h = e.target.closest('[data-kind]');
      if (!h) return;
      const t = { t: h.dataset.kind, a: +h.dataset.a };
      if (h.dataset.b) t.b = +h.dataset.b;
      fn(t, e);
    });
  }
}

/** Small static picture (product options, reagents) */
export function picture(host, scene) { return new Scene(host, scene, { showLp: false, compact: true }); }
