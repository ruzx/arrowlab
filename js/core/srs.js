// Hidden spaced repetition: FSRS-4.5 with its default parameters, 90 % target recall (the same scheduler as the
// mechanisms site). Students never see intervals or due counts: the session builder just asks for due/weak items.
// Grades: 1 wrong, 2 right but unsure (guess / hints), 3 right, 4 right and easy.
import { store } from './storage.js';
const DAY = 864e5, MIN = 6e4;
const w = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5, FACTOR = 19 / 81, RETAIN = 0.9;
const clampD = d => Math.min(10, Math.max(1, d));
const Rof = (t, s) => Math.pow(1 + FACTOR * t / s, DECAY);
const ivl = s => Math.min(365, Math.max(1, Math.round(s / FACTOR * (Math.pow(RETAIN, 1 / DECAY) - 1))));
const d0 = g => clampD(w[4] - Math.exp(w[5] * (g - 1)) + 1);
let db = null;
const load = () => (db ??= store.get('srs', {}));
const save = () => store.set('srs', db);

export function grade(id, g, { overconfident = false } = {}, now = Date.now()) {
  const old = load()[id];
  let c;
  if (!old) c = { s: w[g - 1], d: d0(g), reps: 0, lapses: g === 1 ? 1 : 0 };
  else {
    c = { ...old };
    const r = Rof(Math.max(0, (now - c.last) / DAY), c.s);
    if (g === 1) { c.s = Math.min(c.s, w[11] * Math.pow(c.d, -w[12]) * (Math.pow(c.s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r))); c.lapses++; }
    else c.s = c.s * (1 + Math.exp(w[8]) * (11 - c.d) * Math.pow(c.s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * (g === 2 ? w[15] : 1) * (g === 4 ? w[16] : 1));
    c.d = clampD(w[7] * d0(4) + (1 - w[7]) * (c.d - w[6] * (g - 3)));
  }
  if (overconfident) { c.s *= 0.5; c.oc = (c.oc || 0) + 1; }   // a confident error comes back sooner (hypercorrection)
  c.reps++; c.last = now; if (g === 1) c.miss = now;            // when it last went wrong (the training "What you missed")
  c.due = g === 1 ? now + 10 * MIN : now + ivl(c.s) * DAY;
  load()[id] = c; save();
  return c;
}
export const card = id => load()[id];
/** test out: drawn right at the first attempt with no help, so count it as already learned (2 dots) */
export function testedOut(id, now = Date.now()) {
  const c = load()[id]; if (!c) return;
  c.reps = Math.max(c.reps, 2); c.s = Math.max(c.s, 3); c.due = now + ivl(c.s) * DAY; save();
}
export const R = (id, now = Date.now()) => { const c = load()[id]; return c ? Rof(Math.max(0, (now - c.last) / DAY), c.s) : 0; };
export const isDue = (id, now = Date.now()) => { const c = load()[id]; return !!c && c.due <= now; };
export const seen = id => !!load()[id];
/** 0 unseen · 1 met · 2 learning · 3 solid (≥ 1 week) · 4 long-term (≥ 1 month) */
export function level(id) {
  const c = load()[id];
  if (!c) return 0;
  if (c.reps < 2 || c.s < 2) return 1;
  return c.s < 7 ? 2 : c.s < 30 ? 3 : 4;
}
export function reset() { db = {}; save(); }
