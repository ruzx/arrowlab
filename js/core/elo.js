// Adaptive difficulty (Elo, as used in adaptive practice systems; Pelánek 2016). One rating for the student per
// pattern and one per item. P(correct) = 1 / (1 + e^-(θ - b)). The session aims for ~80–85 % success.
import { store } from './storage.js';
let db = null;
const load = () => (db ??= store.get('elo', { th: {}, b: {}, n: {} }));
const save = () => store.set('elo', db);
const K = n => 1.8 / (1 + 0.15 * n);              // big steps at first, smaller later (uncertainty function)
export const TARGET = 0.82;
export function theta(pats) { const d = load(); const v = (pats || []).map(p => d.th[p] ?? 0); return v.length ? v.reduce((a, b) => a + b) / v.length : 0; }
export function itemB(id, initial = 0) { return load().b[id] ?? initial; }
export function p(item) { return 1 / (1 + Math.exp(-(theta(item.patterns) - itemB(item.id, item.b0)))); }
export function update(item, correct) {
  const d = load(), pr = p(item), r = correct ? 1 : 0;
  const nItem = d.n[item.id] || 0;
  for (const pt of item.patterns || []) { const n = d.n['p:' + pt] || 0; d.th[pt] = (d.th[pt] ?? 0) + K(n) * (r - pr); d.n['p:' + pt] = n + 1; }
  d.b[item.id] = itemB(item.id, item.b0) - K(nItem) * 0.6 * (r - pr);
  d.n[item.id] = nItem + 1;
  save();
}
/** how many answer options to show so the predicted success is near the target */
export function optionCount(item, max) {
  const pr = p(item);
  return Math.min(max, pr > 0.9 ? 4 : pr > 0.75 ? 3 : 2);
}
export function reset() { db = { th: {}, b: {}, n: {} }; save(); }
