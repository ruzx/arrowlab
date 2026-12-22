// Shared by the subject files: levels, random numbers and a small factory for items.
export const LEVELS = [['e', 'Elementary'], ['b', 'Basic'], ['r', 'Recommended'], ['x', 'Extra']];
export const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], int = (a, b) => Math.floor(rnd(a, b + 1));
export const fix = (v, d = 0) => v.toFixed(d).replace('-', '−');
export const yes = text => ({ text, ok: true }), opt = (text, say = '') => ({ text, say });
/** options with one right answer; two options that would read the same are never shown together */
export const choices = (right, wrong) => [yes(right), ...wrong.filter(([t], k) => t !== right && wrong.findIndex(w => w[0] === t) === k).map(([t, s]) => opt(t, s))];
export const gauss = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s));
export function curve(fn, from, to, n = 600) { const E = [], i = []; for (let k = 0; k <= n; k++) { const x = from + (to - from) * k / n; E.push(x); i.push(fn(x)); } return { E, i, turn: null }; }
export const top = c => c.i.indexOf(Math.max(...c.i));
export const at = (c, k) => ({ E: c.E[k], i: c.i[k] });
export function subject(id, name, concepts) {
  const items = [];
  const add = (concept, key, kind, gen, extra = {}) => items.push({ id: `${id}:${concept}:${key}`, subject: id, concept, kind, gen, patterns: [`${id}:${concept}`], secs: 25, b0: 0, ...extra });
  return { s: { id, name, concepts, items }, add };
}
