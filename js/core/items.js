// Turns the data into practice items. Nothing here is written by hand per mechanism or reagent:
// add a mechanism JSON or a reagent line and its items appear automatically.
//   m:<id>:draw   draw the arrows (fading worked example)
//   m:<id>:prod   predict the product (if the mechanism has a product question)
//   r:<id>:fn     reagent -> what it does          r:<id>:pick  what it does -> reagent
//   r:<id>:see    its structure -> which reagent (when the reagent has "smiles")
//   q:<id>        extra reagent / chemoselectivity question
//   m:<id>:order  put the structures of a mechanism in order (after the mechanism was drawn once)
//   m:<id>:spot   spot the mistake: a typical wrong arrow is swapped into the worked example (needs authored "wrong" arrows)
//   m:<id>:back   work backwards: the product and the conditions are shown, which starting material was it?
//   m:<id>:same   one step is shown: which step of another mechanism moves its electrons in the same way? (data/moves.json)
//   w:<id>        what if? one condition is changed and the outcome is predicted
//   x:<id>        it looks right, but...: a tidy mechanism and one experiment; which step dies? (src/doubts, data/doubts.json)
//   n:<id>:fn     name reaction -> what it does   n:<id>:pick  what it does -> name reaction
//   k:<id>:val    roughly what is the pKa of ...   k:<id>:base  can this base deprotonate that acid?
import { stageOf } from './stages.js';
const B0 = lvl => (lvl - 2) * 0.8;              // starting item difficulty from the authored level (1–3)

export function buildItems(D) {
  const items = [];
  D.mechs.forEach((m, order) => {
    const base = { mech: m.id, patterns: m.patterns, order, b0: B0(m.level || 1), stage: stageOf(m, 'mech') };
    const n = m.n ?? m.steps.length;                    // m.n, m.prod, m.ord, m.spot: the short form in data/index.json
    items.push({ ...base, id: `m:${m.id}:draw`, kind: 'draw', secs: 25 + 25 * n, b0: B0(m.level || 1) + 0.3 * (n - 1) });
    if (m.prod ?? m.product) items.push({ ...base, id: `m:${m.id}:prod`, kind: 'product', secs: 25, needs: `m:${m.id}:draw` });
    if (m.ord ?? m.states.length >= 3) items.push({ ...base, id: `m:${m.id}:order`, kind: 'order', secs: 30, needs: `m:${m.id}:draw`, b0: base.b0 + 0.2 });
    if (m.spot ?? spotCases(m).length) items.push({ ...base, id: `m:${m.id}:spot`, kind: 'spot', secs: 35, needs: `m:${m.id}:draw`, b0: base.b0 + 0.4 });
    if (m.prod ?? m.product) items.push({ ...base, id: `m:${m.id}:back`, kind: 'back', secs: 25, needs: `m:${m.id}:draw`, b0: base.b0 + 0.3 });
    if (m.same) items.push({ ...base, id: `m:${m.id}:same`, kind: 'same', cat: 'same', secs: 35, needs: `m:${m.id}:draw`, b0: base.b0 + 0.3 });
  });
  const R = D.reagents;
  R.reagents.forEach((r, k) => {
    const base = { reagent: r.id, stage: stageOf(r), cat: r.cat, patterns: ['reagent:' + r.cat], order: 100 + (r.level || 1) * 100 + k, b0: B0(r.level || 1) };
    items.push({ ...base, id: `r:${r.id}:fn`, kind: 'reagentFn', secs: 18 });
    items.push({ ...base, id: `r:${r.id}:pick`, kind: 'reagentPick', secs: 18, needs: `r:${r.id}:fn`, b0: base.b0 + 0.3 });
    if (r.pic) items.push({ ...base, id: `r:${r.id}:see`, kind: 'reagentSee', secs: 18, needs: `r:${r.id}:fn`, b0: base.b0 + 0.5 });
  });
  (R.questions || []).forEach((q, k) => items.push({ id: `q:${q.id}`, kind: 'question', stage: stageOf(q), q, cat: q.cat, patterns: ['reagent:' + q.cat], order: 500 + k, secs: 25, b0: B0(q.level || 2),
    needsAll: R.reagents.filter(r => r.cat === q.cat && (r.level || 1) <= (q.level || 2)).map(r => `r:${r.id}:fn`) }));   // after its reagents were met
  (R.whatif || []).forEach((w, k) => items.push({ id: `w:${w.id}`, kind: 'whatif', w, stage: stageOf(w), cat: w.cat, patterns: ['reagent:' + w.cat], order: 700 + k, secs: 30, b0: B0(w.level || 2) + 0.4,
    ...(w.mech ? { mech: w.mech, needs: `m:${w.mech}:draw` } : {}) }));
  (R.doubts || []).forEach((d, k) => items.push({ id: `x:${d.id}`, kind: 'doubt', doubt: d.id, mech: d.mech, stage: stageOf(d), cat: 'doubt', patterns: ['doubt'], order: 800 + k, secs: 30 + 8 * d.n,
    b0: B0(d.level || 2) + 0.4, needs: `m:${d.mech}:draw` }));
  (R.names || []).forEach((n, k) => {
    const base = { name: n.id, stage: stageOf(n), cat: 'names', patterns: ['names'], order: 300 + (n.level || 1) * 100 + k, b0: B0(n.level || 1) };
    items.push({ ...base, id: `n:${n.id}:fn`, kind: 'nameFn', secs: 18 });
    items.push({ ...base, id: `n:${n.id}:pick`, kind: 'namePick', secs: 18, needs: `n:${n.id}:fn`, b0: base.b0 + 0.3 });
  });
  ((D.pka && D.pka.acids) || []).forEach((a, k) => {
    const base = { acid: a.id, stage: stageOf(a), cat: 'pka', patterns: ['pka'], order: 200 + (a.level || 1) * 100 + k, b0: B0(a.level || 1) };
    items.push({ ...base, id: `k:${a.id}:val`, kind: 'pkaValue', secs: 15 });
    items.push({ ...base, id: `k:${a.id}:base`, kind: 'pkaBase', secs: 20, needs: `k:${a.id}:val`, b0: base.b0 + 0.3 });
  });
  return items;
}

/** wrong arrows that can be shown in a worked example: [{step, arrows (the shown set), say}] */
export function spotCases(m) {
  const out = [];
  m.steps.forEach((st, i) => (st.wrong || []).forEach(w => {
    if (w.arrows.length !== 1) return;
    const bad = w.arrows[0];
    const s = m.states[i].atoms.find(a => a.i === bad.s[1]);
    if (bad.s[0] === 'lp' && !(s && s.lp)) return;           // an arrow from H⁺ cannot be drawn from a lone pair
    const k = Math.max(0, st.arrows.findIndex(a => a.s[0] === bad.s[0] && a.s[1] === bad.s[1] && a.s[2] === bad.s[2]));
    const shown = st.arrows.map((a, j) => (j === k ? bad : a));
    out.push({ step: i, arrows: shown, bad, say: w.say });
  }));
  return out;
}
