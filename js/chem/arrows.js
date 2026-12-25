// Curly-arrow logic: no DOM, so the same code runs in the browser and in the Node tests (tests/arrows.test.mjs).
// An arrow is compared by what it DOES to the electrons, not by where it was tapped:
//   s = source:      ["lp", a]  a lone pair on atom a      | ["b", a, b]  the bond a–b
//   d = destination: ["lp", c]  becomes a lone pair on c    | ["b", x, y]  makes (or strengthens) the bond x–y
// tools/mech.py writes the expected arrows of every step in this form.

export const key = (a, b) => (a < b ? [a, b] : [b, a]);
const sameEnd = (p, q) => p.length === q.length && p.every((v, i) => v === q[i]);
export const same = (x, y) => sameEnd(x.s, y.s) && sameEnd(x.d, y.d) && (x.h || 0) === (y.h || 0);   // h: 1 = fishhook (one electron)

export const VAL = { H: 1, B: 3, C: 4, N: 5, O: 6, F: 7, Si: 4, P: 5, S: 6, Cl: 7, Br: 7, I: 7, Li: 1, Na: 1, K: 1, Mg: 2, Al: 3, Zn: 2, Fe: 3, Cu: 1, Sn: 4, Pd: 10, Sm: 3, Ti: 4, Ru: 8, Rh: 9, Ir: 9, Os: 8, Mn: 5, Cr: 6 };
const ONE_ELECTRON = new Set(['Li', 'Na', 'K']);   // metals that give one electron away without making a bond
const OCTET = { H: 2, B: 8, C: 8, N: 8, O: 8, F: 8 };

export function index(scene) {
  const atoms = new Map(scene.atoms.map(a => [a.i, a]));
  const bonds = new Map(scene.bonds.map(b => [key(b.a, b.b).join('-'), b.o]));
  return { atoms, bonds };
}

/** Taps -> possible arrows. start: {t:'lp'|'bond'|'atom', a, b?}; end: {t:'atom'|'bond', a, b?}.
 *  Returns {cands:[arrows]} or {err:'noElectrons'|'sameAtom'|'badEnd', atom?} */
export function fromTaps(start, end, scene, half = false) {
  const r = taps(start, end, scene);
  if (r.cands && (half || scene.atoms.some(a => a.rad)))   // radical chemistry: every tap may mean a full arrow or a fishhook
    r.cands = r.cands.flatMap(c => [c, { ...c, h: 1 }]);
  const giver = r.cands && start.t !== 'bond' && scene.atoms.find(a => a.i === start.a);
  const next = giver && end.t === 'atom' && scene.bonds.some(b => (b.a === giver.i && b.b === end.a) || (b.b === giver.i && b.a === end.a));
  // a metal may simply hand over its electron; in a radical step, an anion may give one to the atom next to it (Stevens)
  if (giver && end.t === 'atom' && ((giver.rad && ONE_ELECTRON.has(giver.el)) || (half && next)))
    r.cands.push({ s: ['lp', start.a], d: ['lp', end.a], h: 1 });
  return r;
}
function taps(start, end, scene) {
  const { atoms, bonds } = index(scene);
  if (start.t === 'atom') {
    const at = atoms.get(start.a);
    if (!at || !(at.lp > 0 || at.rad > 0)) return { err: 'noElectrons', atom: start.a };
    start = { t: 'lp', a: start.a };
  }
  if (start.t === 'lp') {
    const a = start.a;
    if (end.t === 'atom') {
      if (end.a === a) return { err: 'sameAtom' };
      return { cands: [{ s: ['lp', a], d: ['b', ...key(a, end.a)] }] };
    }
    if (end.a === a || end.b === a) return { cands: [{ s: ['lp', a], d: ['b', ...key(end.a, end.b)] }] };
    // lone pair -> some other bond: read it as "towards the nearer atom of that bond"
    return { cands: [{ s: ['lp', a], d: ['b', ...key(a, end.a)] }, { s: ['lp', a], d: ['b', ...key(a, end.b)] }] };
  }
  const [a, b] = key(start.a, start.b);
  if (!bonds.has(`${a}-${b}`)) return { err: 'badEnd' };
  const s = ['b', a, b];
  if (end.t === 'atom') {
    const c = end.a;
    if (c === a || c === b) return { cands: [{ s, d: ['lp', c] }] };
    return { cands: [{ s, d: ['b', ...key(a, c)] }, { s, d: ['b', ...key(b, c)] }] };   // which end bonds is ambiguous: try both
  }
  const [x, y] = key(end.a, end.b);
  if (x === a && y === b) return { err: 'sameAtom' };
  if (![x, y].some(v => v === a || v === b)) return { err: 'badEnd' };
  return { cands: [{ s, d: ['b', x, y] }] };
}

/** Is one of the candidate arrows the next correct arrow of this step, given the arrows already placed? */
export function check(step, placed, cands) {
  const sets = [step.arrows, ...(step.also || [])];
  const viable = sets.filter(set => placed.every(p => set.some(q => same(p, q))));
  for (const c of cands) {
    if (placed.some(p => same(p, c))) return { ok: false, already: true };
    for (const set of viable) {
      const hit = set.find(q => same(q, c));
      if (hit) return { ok: true, arrow: hit, done: placed.length + 1 === set.length };
    }
  }
  return { ok: false };
}

/** Arrows of the step not yet placed (from the first arrow set that fits what is placed). */
export function remaining(step, placed) {
  const sets = [step.arrows, ...(step.also || [])];
  const set = sets.find(st => placed.every(p => st.some(q => same(p, q)))) || step.arrows;
  return set.filter(q => !placed.some(p => same(p, q)));
}

/** Move the electrons of some arrows and return {atoms: Map(i -> {el, lp, h, c, e}), bonds}. */
export function apply(scene, arrows) {
  const { atoms: A0, bonds: B0 } = index(scene);
  // electrons one by one: a full arrow moves 2, a fishhook 1 (a bond with one electron counts as half a bond)
  const atoms = new Map([...A0].map(([k, a]) => [k, { el: a.el, ne: 2 * (a.lp || 0) + (a.rad || 0), h: a.h || 0 }]));
  const be = new Map([...B0].map(([k, o]) => [k, 2 * o]));
  for (const ar of arrows) {
    const u = ar.h ? 1 : 2;
    if (ar.s[0] === 'lp') { const at = atoms.get(ar.s[1]); if (at) at.ne -= u; }
    else { const k = `${ar.s[1]}-${ar.s[2]}`; be.set(k, (be.get(k) || 0) - u); }
    if (ar.d[0] === 'lp') { const at = atoms.get(ar.d[1]); if (at) at.ne += u; }
    else { const k = `${ar.d[1]}-${ar.d[2]}`; be.set(k, (be.get(k) || 0) + u); }
  }
  const bonds = new Map([...be].filter(([, e]) => e > 0).map(([k, e]) => [k, e / 2]));
  for (const at of atoms.values()) { at.lp = Math.floor(at.ne / 2); at.rad = at.ne < 0 ? 0 : at.ne % 2; if (at.ne < 0) at.lp = -1; }
  for (const [k, at] of atoms) {
    let sum = 0;
    for (const [bk, o] of bonds) { const [p, q] = bk.split('-').map(Number); if (p === k || q === k) sum += o; }
    at.bondSum = sum;
    at.e = Math.max(0, at.ne) + 2 * (sum + at.h);
    at.c = at.el in VAL ? VAL[at.el] - at.ne - sum - at.h : 0;
  }
  return { atoms, bonds };
}

export function octetProblem(scene, arrows) {
  const { atoms } = apply(scene, arrows);
  for (const [k, at] of atoms) {
    const lim = OCTET[at.el];
    if (lim && at.e > lim) return { atom: k, el: at.el, e: at.e };
    if (at.lp < 0) return { atom: k, el: at.el, noLp: true };
  }
  return null;
}

/** Why is this arrow wrong? -> {kind, say?, atom?}. kind is a key in strings.js (feedback.*) unless `say` is given. */
export function diagnose(step, placed, cands, start, scene) {
  for (const w of step.wrong || []) {
    if (w.arrows.some(q => cands.some(c => same(c, q)) || (start.t === 'atom' && q.s[0] === 'lp' && q.s[1] === start.a && cands.some(c => sameEnd(c.d, q.d)))))
      return { kind: w.kind, say: w.say };
  }
  const { atoms } = index(scene);
  const rest = remaining(step, placed);
  const c = cands[0];
  const srcAtoms = x => (x.s[0] === 'lp' ? [x.s[1]] : [x.s[1], x.s[2]]);
  const dstAtoms = x => x.d.slice(1);
  // backwards: student goes from the expected target towards the expected source
  for (const r of rest) {
    if (r.s[0] === 'lp' && r.d[0] === 'b') {
      const nu = r.s[1], el = r.d[1] === nu ? r.d[2] : r.d[1];
      if (cands.some(x => srcAtoms(x).includes(el) && dstAtoms(x).includes(nu))) return { kind: 'backwards' };
    }
  }
  for (const x of cands) {
    const o = octetProblem(scene, [...placed, x]);
    if (o && !o.noLp && !rest.some(r => same(r, x))) {
      // fine if the step also breaks a bond at that atom and the student has not drawn it yet
      const relief = rest.some(r => r.s[0] === 'b' && (r.s[1] === o.atom || r.s[2] === o.atom) && !same(r, x));
      if (!relief) return { kind: 'octet', atom: o.atom, el: o.el };
      return { kind: 'needsPartner', atom: o.atom, el: o.el };
    }
  }
  const sameSrc = rest.find(r => cands.some(x => sameEnd(r.s, x.s)));
  if (sameSrc) {
    if (sameSrc.d[0] === 'lp' && c.d[0] === 'lp') return { kind: 'lgDirection' };
    const tgt = dstAtoms(c).find(t => !srcAtoms(c).includes(t));
    const ta = atoms.get(tgt);
    if (ta && (ta.c || 0) < 0) return { kind: 'electronRich', atom: tgt };
    return { kind: 'rightSourceWrongTarget' };
  }
  if (rest.some(r => cands.some(x => sameEnd(r.d, x.d)))) return { kind: 'wrongSource' };
  if (c.s[0] === 'b' && rest.some(r => r.s[0] === 'b' && (r.s[1] === c.s[1] || r.s[2] === c.s[2] || r.s[1] === c.s[2] || r.s[2] === c.s[1])))
    return { kind: 'wrongBond' };
  return { kind: 'notThis' };
}

/** Atoms whose formal charge changes in a step and is not zero afterwards (for the "where is the charge?" question). */
export function newCharges(before, after) {
  const b = new Map(before.atoms.map(a => [a.i, a.c || 0]));
  return after.atoms.filter(a => b.has(a.i) && (a.c || 0) !== 0 && (a.c || 0) !== b.get(a.i)).map(a => ({ i: a.i, c: a.c }));
}

/** The order in which the electrons flow through the arrows of one step: a list of positions in `arrows`, or null when
 *  there is no single chain (separate movements, single electrons, one arrow). A pair that arrives at an atom pushes
 *  out the pair of one of that atom's bonds. A ring of arrows has no start, so it begins with the first arrow written. */
export function flow(arrows) {
  const n = arrows.length; if (n < 2 || arrows.some(a => a.h)) return null;
  const at = ({ s, d }) => (d[0] === 'lp' ? null : d.slice(1).find(x => !s.slice(1).includes(x)) ?? null);      // the atom the pair goes to
  const next = arrows.map((a, i) => { const x = at(a); return x == null ? [] : arrows.flatMap((b, j) => (j !== i && b.s[0] === 'b' && b.s.slice(1).includes(x) ? [j] : [])); });
  if (next.some(l => l.length > 1)) return null;
  const heads = arrows.map((_, j) => j).filter(j => !next.some(l => l[0] === j)); if (heads.length > 1) return null;
  const h = arrows[heads[0]]; if (h?.s[0] === 'lp' && arrows.some(a => at(a) === h.s[1])) return null;             // this atom gives and takes at once (bromonium): no clear start
  const out = []; for (let k = heads[0] ?? 0; k != null && !out.includes(k); k = next[k][0]) out.push(k);
  return out.length === n ? out : null;
}
