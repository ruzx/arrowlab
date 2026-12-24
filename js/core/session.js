// Builds today's session from the items: due first (most forgotten first), then 1–2 new mechanisms taught as a
// block (worked example straight away followed by a faded attempt), new reagents, weak items, and mixed reviews.
// Reviews are interleaved so two items of the same pattern rarely follow each other.
import * as srs from './srs.js';
import * as elo from './elo.js';
import { store } from './storage.js';
import { shuffle } from './dom.js';
import { openStages, splitFirst } from './stages.js';
import { LEVELS } from '../subjects/kit.js';

/** the levels opened so far. 'stagesOpen' is how they were saved until v23; an old backup can bring it back */
function openedBefore(items) {
  const now = store.get('levelsOpen', []), old = store.get('stagesOpen', null);
  if (!old) return now;
  const all = [...new Set([...now, ...splitFirst(old, items.some(i => srs.seen(i.id)))])];
  store.set('levelsOpen', all); store.del('stagesOpen');
  return all;
}

/** stages open now (remembered, so they stay open) and the ones that opened just now */
export function stagesNow(D, items, settings) {
  const best = store.get('best', {});
  const level = id => Math.max(srs.level(id), best[id.split(':')[1]] || 0);
  const r = openStages(D.curriculum.stages || [], items, level, srs.seen, settings.start === 'adv', openedBefore(items));
  if (!(D.curriculum.stages || []).length) return { open: null, fresh: [] };
  if (settings.start !== 'adv') store.set('levelsOpen', [...r.open]);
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
    let k = pool.findIndex(e => !last || (e.item.patterns[0] !== last.item.patterns[0] && (!e.item.mech || e.item.mech !== last.item.mech)));
    if (k < 0) k = 0;
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}

/** items of several subjects in turns, so the first subject cannot fill the session */
function takeTurns(list) {
  const by = new Map(); for (const i of list) { const k = i.subject || 'org'; if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
  const rows = [...by.values()], out = []; for (let k = 0; out.length < list.length; k++) for (const r of rows) if (k < r.length) out.push(r[k]);
  return out;
}
/** new topics of the other subjects, one at a time: each is a lesson and its first two questions. Subjects take turns; the lowest
 *  level comes first, then the subject with the least behind it. At most 2 topics per subject and 4 in all (more at a fast pace). */
function subjectTurns(subs, met, pace) {
  const Q = subs.map(s => ({ s, turns: 0, met: s.concepts.filter(c => met.has(`${s.id}:${c.id}`)).length, next: s.concepts.filter(c => !met.has(`${s.id}:${c.id}`)) }));
  const lvl = q => LEVELS.findIndex(l => l[0] === q.next[0].level);
  let left = 4 * pace;
  return { next() {
    const q = left > 0 && Q.filter(q => q.next.length && q.turns < 2 * pace).sort((a, b) => a.turns - b.turns || lvl(a) - lvl(b) || a.met - b.met)[0];
    if (!q) return null;
    left--; q.turns++; const c = q.next.shift();
    return [{ lesson: c, subject: q.s.id }, ...q.s.items.filter(i => i.concept === c.id).slice(0, 2).map(item => ({ item, mode: 'practice' }))];
  } };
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

/** The other subjects (analytical chemistry ...) join through `extra`: {subjects: loaded subject files, modes: {id: 'learn' | 'keep'},
 *  topics: only these topics or null, org: mode of the organic part}. Reviews of all subjects compete in one list, most forgotten
 *  first; new things take turns. Without `extra` the session is the organic one. */
export function buildSession(allItems, settings, now = Date.now(), open = null, extra = null) {
  // new things only from open stages; everything already met keeps coming back for review
  const orgNew = !extra || extra.org === 'learn';
  let items = allItems.filter(i => (orgNew && (!open || open.has(i.stage))) || srs.seen(i.id));
  const subs = (extra?.subjects || []).map(s => (extra.topics ? { ...s, concepts: s.concepts.filter(c => extra.topics.includes(c.id)), items: s.items.filter(i => extra.topics.includes(i.concept)) } : s));
  const learning = subs.filter(s => extra.modes[s.id] === 'learn');
  items = [...items, ...subs.flatMap(s => (learning.includes(s) ? s.items : s.items.filter(i => srs.seen(i.id))))];
  const metTopics = new Set(subs.flatMap(s => s.items.filter(i => srs.seen(i.id)).map(i => `${s.id}:${i.concept}`)));
  const budget = settings.minutes * 60;
  const ready = i => (i.concept ? metTopics.has(`${i.subject}:${i.concept}`) : true) && (!i.needs || srs.seen(i.needs)) && (!i.needsAll || i.needsAll.every(srs.seen));
  let used = 0;
  const reviews = [], block = [];
  const take = (arr, e) => { arr.push(e); used += e.item ? e.item.secs * (e.mode === 'learn' ? 1.3 : 1) : 40; };     // a lesson takes about 40 s

  const due = items.filter(i => srs.seen(i.id) && srs.isDue(i.id, now)).sort((a, b) => srs.R(a.id, now) - srs.R(b.id, now));
  for (const i of due) { if (used > budget * 0.6) break; take(reviews, { item: i, mode: 'practice' }); }

  // new mechanisms: in curriculum order (first-year) or nearest to 80–85 % predicted success (advanced)
  let fresh = items.filter(i => i.kind === 'draw' && !srs.seen(i.id));
  if (settings.start === 'adv') fresh.sort((a, b) => Math.abs(elo.p(a) - elo.TARGET) - Math.abs(elo.p(b) - elo.TARGET));
  else fresh.sort((a, b) => a.order - b.order);
  const pace = paceFactor();
  const newTopics = subjectTurns(learning, metTopics, pace);
  const turn = () => { const u = used < budget * 0.85 && newTopics.next(); if (u) for (const e of u) take(block, e); return !!u; };
  for (const i of fresh.slice(0, settings.newPerSession * pace)) {
    turn();                                                       // a new topic from another subject, then a new mechanism
    if (used > budget * 0.9) break;
    if (elo.p(i) >= TEST_OUT) take(block, { item: i, mode: 'practice', level: 3, testOut: true });   // strong learner: try it alone first
    else { take(block, { item: i, mode: 'learn' }); take(block, { item: i, mode: 'practice', level: 1 }); }
  }
  // new reagents, name reactions and pKa facts, a few at a time, easiest first
  for (const [kind, n] of Object.entries(INTRO)) {
    const fresh2 = items.filter(i => i.kind === kind && !srs.seen(i.id)).sort((a, b) => a.order - b.order).slice(0, n * pace);
    for (const i of fresh2) if (used < budget) take(block, { item: i, mode: 'practice' });
    turn();
  }
  while (turn());

  const inQueue = new Set([...reviews, ...block].filter(e => e.item).map(e => e.item.id));
  const weak = items.filter(i => !inQueue.has(i.id) && ready(i) && srs.seen(i.id) && ((srs.card(i.id).lapses || 0) + (srs.card(i.id).oc || 0)) > 0)
    .sort((a, b) => srs.R(a.id, now) - srs.R(b.id, now));
  for (const i of weak) { if (used > budget) break; take(reviews, { item: i, mode: 'practice' }); inQueue.add(i.id); }
  // unlocked but not yet tried (product questions after the mechanism, reagent → name after name → reagent)
  const untried = items.filter(i => !inQueue.has(i.id) && !srs.seen(i.id) && i.kind !== 'draw' && !(i.kind in INTRO) && ready(i));
  for (const i of subs.length ? takeTurns(untried) : untried) {
    if (used > budget) break; take(reviews, { item: i, mode: 'practice' }); inQueue.add(i.id);
  }
  // spare time: the least recently secure items
  const spare = items.filter(i => !inQueue.has(i.id) && srs.seen(i.id)).sort((a, b) => srs.R(a.id, now) - srs.R(b.id, now));
  for (const i of spare) { if (used > budget * 0.8) break; take(reviews, { item: i, mode: 'practice' }); }

  const mixed = interleave(shuffle(reviews));
  return [...mixed.slice(0, 2), ...block, ...mixed.slice(2)];
}
