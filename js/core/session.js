// Builds today's session from the items: due first (most forgotten first), then 1–2 new mechanisms taught as a
// block (worked example straight away followed by a faded attempt), new reagents, weak items, and mixed reviews.
// Reviews are interleaved so two items of the same pattern rarely follow each other.
import * as srs from './srs.js';
import * as elo from './elo.js';
import { store } from './storage.js';
import { shuffle } from './dom.js';
import { openStages } from './stages.js';

/** stages open now (remembered, so they stay open) and the ones that opened just now */
export function stagesNow(D, items, settings) {
  const best = store.get('best', {});
  const level = id => Math.max(srs.level(id), best[id.split(':')[1]] || 0);
  const r = openStages(D.curriculum.stages || [], items, level, srs.seen, settings.start === 'adv', store.get('stagesOpen', []));
  if (!(D.curriculum.stages || []).length) return { open: null, fresh: [] };
  if (settings.start !== 'adv') store.set('stagesOpen', [...r.open]);
  return r;
}

export const fade = {           // fading level per mechanism: 0 worked example · 1 last step yours · 2 last two · 3 all
  get: id => store.get('fade', {})[id] ?? 1,
  set(id, v) { const f = store.get('fade', {}); f[id] = Math.max(1, Math.min(3, v)); store.set('fade', f); },
};

function interleave(list) {
  const out = [], pool = [...list];
  while (pool.length) {
    const last = out[out.length - 1];
    let k = pool.findIndex(e => !last || (e.item.patterns[0] !== last.item.patterns[0] && e.item.mech !== last.item.mech));
    if (k < 0) k = 0;
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}

const INTRO = { reagentFn: 3, nameFn: 2, pkaValue: 2 };       // new facts per session, by kind
export const TEST_OUT = 0.75;   // predicted success at which a new mechanism is offered without the worked example first

/** adaptive pace: last 20 first-try answers. ≥ 90 % right → 3× as many new items, ≥ 80 % → 2× (needs 10 answers) */
export function recordRecent(ok) { const r = store.get('recent', []); r.push(ok ? 1 : 0); store.set('recent', r.slice(-20)); }
export function paceFactor() {
  const r = store.get('recent', []);
  if (r.length < 10) return 1;
  const acc = r.reduce((a, b) => a + b, 0) / r.length;
  return acc >= 0.9 ? 3 : acc >= 0.8 ? 2 : 1;
}

export function buildSession(allItems, settings, now = Date.now(), open = null) {
  // new things only from open stages; everything already met keeps coming back for review
  const items = open ? allItems.filter(i => open.has(i.stage) || srs.seen(i.id)) : allItems;
  const budget = settings.minutes * 60;
  const ready = i => (!i.needs || srs.seen(i.needs)) && (!i.needsAll || i.needsAll.every(srs.seen));
  let used = 0;
  const reviews = [], block = [];
  const take = (arr, e) => { arr.push(e); used += e.item.secs * (e.mode === 'learn' ? 1.3 : 1); };

  const due = items.filter(i => srs.seen(i.id) && srs.isDue(i.id, now)).sort((a, b) => srs.R(a.id, now) - srs.R(b.id, now));
  for (const i of due) { if (used > budget * 0.6) break; take(reviews, { item: i, mode: 'practice' }); }

  // new mechanisms: in curriculum order (first-year) or nearest to 80–85 % predicted success (advanced)
  let fresh = items.filter(i => i.kind === 'draw' && !srs.seen(i.id));
  if (settings.start === 'adv') fresh.sort((a, b) => Math.abs(elo.p(a) - elo.TARGET) - Math.abs(elo.p(b) - elo.TARGET));
  else fresh.sort((a, b) => a.order - b.order);
  const pace = paceFactor();
  for (const i of fresh.slice(0, settings.newPerSession * pace)) {
    if (used > budget * 0.9) break;
    if (elo.p(i) >= TEST_OUT) take(block, { item: i, mode: 'practice', level: 3, testOut: true });   // strong learner: try it alone first
    else { take(block, { item: i, mode: 'learn' }); take(block, { item: i, mode: 'practice', level: 1 }); }
  }
  // new reagents, name reactions and pKa facts, a few at a time, easiest first
  for (const [kind, n] of Object.entries(INTRO)) {
    const fresh2 = items.filter(i => i.kind === kind && !srs.seen(i.id)).sort((a, b) => a.order - b.order).slice(0, n * pace);
    for (const i of fresh2) if (used < budget) take(block, { item: i, mode: 'practice' });
  }

  const inQueue = new Set([...reviews, ...block].map(e => e.item.id));
  const weak = items.filter(i => !inQueue.has(i.id) && ready(i) && srs.seen(i.id) && ((srs.card(i.id).lapses || 0) + (srs.card(i.id).oc || 0)) > 0)
    .sort((a, b) => srs.R(a.id, now) - srs.R(b.id, now));
  for (const i of weak) { if (used > budget) break; take(reviews, { item: i, mode: 'practice' }); inQueue.add(i.id); }
  // unlocked but not yet tried (product questions after the mechanism, reagent → name after name → reagent)
  for (const i of items.filter(i => !inQueue.has(i.id) && !srs.seen(i.id) && i.kind !== 'draw' && !(i.kind in INTRO) && ready(i))) {
    if (used > budget) break; take(reviews, { item: i, mode: 'practice' }); inQueue.add(i.id);
  }
  // spare time: the least recently secure items
  const extra = items.filter(i => !inQueue.has(i.id) && srs.seen(i.id)).sort((a, b) => srs.R(a.id, now) - srs.R(b.id, now));
  for (const i of extra) { if (used > budget * 0.8) break; take(reviews, { item: i, mode: 'practice' }); }

  const mixed = interleave(shuffle(reviews));
  return [...mixed.slice(0, 2), ...block, ...mixed.slice(2)];
}
