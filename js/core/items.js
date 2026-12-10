// Turns the data into practice items. Nothing here is written by hand per mechanism or reagent:
// add a mechanism JSON or a reagent line and its items appear automatically.
//   m:<id>:draw   draw the arrows (fading worked example)
//   m:<id>:prod   predict the product (if the mechanism has a product question)
//   r:<id>:fn     reagent -> what it does          r:<id>:pick  what it does -> reagent
//   q:<id>        extra reagent / chemoselectivity question
const B0 = lvl => (lvl - 2) * 0.8;              // starting item difficulty from the authored level (1–3)

export function buildItems(D) {
  const items = [];
  D.mechs.forEach((m, order) => {
    const base = { mech: m.id, patterns: m.patterns, order, b0: B0(m.level || 1) };
    items.push({ ...base, id: `m:${m.id}:draw`, kind: 'draw', secs: 25 + 25 * m.steps.length, b0: B0(m.level || 1) + 0.3 * (m.steps.length - 1) });
    if (m.product) items.push({ ...base, id: `m:${m.id}:prod`, kind: 'product', secs: 25, needs: `m:${m.id}:draw` });
  });
  const R = D.reagents;
  R.reagents.forEach((r, k) => {
    const base = { reagent: r.id, cat: r.cat, patterns: ['reagent:' + r.cat], order: 100 + (r.level || 1) * 100 + k, b0: B0(r.level || 1) };
    items.push({ ...base, id: `r:${r.id}:fn`, kind: 'reagentFn', secs: 18 });
    items.push({ ...base, id: `r:${r.id}:pick`, kind: 'reagentPick', secs: 18, needs: `r:${r.id}:fn`, b0: base.b0 + 0.3 });
  });
  (R.questions || []).forEach((q, k) => items.push({ id: `q:${q.id}`, kind: 'question', q, cat: q.cat, patterns: ['reagent:' + q.cat], order: 500 + k, secs: 25, b0: B0(q.level || 2),
    needsAll: R.reagents.filter(r => r.cat === q.cat && (r.level || 1) <= (q.level || 2)).map(r => `r:${r.id}:fn`) }));   // after its reagents were met
  return items;
}
