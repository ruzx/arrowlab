// The two trainings: what is played, and in which order. A plan is a list of steps:
//   {c: clip id} plays a clip, {gap: seconds} is silence; each has item (which card is shown) and phase (what the page says).
import { store } from '../core/storage.js';
import { card, level, R } from '../core/srs.js';
import { SEC } from './mp3.js';
const DAY = 864e5, DAYS = [1, 3, 7, 14, 30];
export const loadState = () => ({ q: {}, story: {}, prefs: {}, ...store.get('listen', {}) });
export const saveState = s => store.set('listen', s);
/** a question was heard. mark: 'hard' comes back tomorrow, 'easy' in a month, else the next step. The drawing practice is not changed. */
export function heard(state, id, mark, now = Date.now()) {
  const n = mark === 'hard' ? 0 : mark === 'easy' ? DAYS.length : Math.min(DAYS.length, (state.q[id]?.n || 0) + 1);
  state.q[id] = { n, due: now + DAYS[Math.max(0, n - 1)] * DAY - DAY / 4 };
}
/** lower comes first: due in listening, then hard in the drawing practice, then new, then heard lately */
export function need(state, r, now = Date.now()) {
  const h = state.q[r.cq], c = card(r.item);
  if (h && h.due > now) return 3 + (h.due - now) / DAY / 100;
  const weak = c ? 1 - R(r.item, now) + (c.lapses || 0) / (c.reps + 1) : 0;
  return (c || h ? 1 : 2) - Math.min(0.9, weak);
}
/** when a question went wrong or was marked hard: 0 = never, or already solid again. Every practice item on the same reagent, name or pKa counts. */
export function missedAt(state, r) {
  const own = r.item.slice(0, r.item.lastIndexOf(':') + 1), h = state.q[r.cq]; let at = h && h.n === 0 ? h.due - 0.75 * DAY : 0;
  for (const k of ['fn', 'pick', 'see', 'val', 'base']) { const c = card(own + k); if (c && c.lapses && level(own + k) < 3) at = Math.max(at, c.miss || c.last); }
  return at;
}
export const missed = (D, state) => D.recall.filter(r => missedAt(state, r)).sort((a, b) => missedAt(state, b) - missedAt(state, a));
export const secs = (D, c) => D.clips[c][2] * SEC;
/** the voices do not go up at the end of a question, so two rising notes follow it and two falling notes come before the answer.
    The same signal as in the videos; made by tools/question_signal.py. */
export const SIGNAL = { file: 'signal-d226a4.mp3', ask: [0, 55], answer: [55, 55] };
export function addSignal(D) { const p = D.packs.push(SIGNAL.file) - 1; D.clips['sig-ask'] = [p, ...SIGNAL.ask]; D.clips['sig-answer'] = [p, ...SIGNAL.answer]; return D; }
/** puts the signal into the silence after each question; the time to think stays the same length */
export function withSignal(D, plan) {
  const steps = [], up = secs(D, 'sig-ask'), down = secs(D, 'sig-answer');
  plan.steps.forEach((s, i) => {
    if (s.phase !== 'think' || !s.gap || plan.steps[i - 1]?.phase !== 'ask') { steps.push(s); return; }
    const { gap, ...rest } = s, few = plan.steps[i + 1]?.phase === 'answer';
    steps.push({ ...rest, c: 'sig-ask' }, { ...rest, gap: Math.max(1, gap - up - (few ? down : 0)) }, ...(few ? [{ ...rest, c: 'sig-answer' }] : []));
  });
  return { ...plan, steps };
}
/** questions with a pause; each one comes back twice, after about 3 and 8 others */
export function recallPlan(D, state, minutes, pause = 1, group = '', rnd = Math.random, only = null) {
  const list = only ? [...only] : D.recall.filter(r => !group || r.group === group).map(r => ({ r, w: need(state, r) + rnd() * 0.3 })).sort((a, b) => a.w - b.w).map(x => x.r);
  const steps = [], items = [], back = []; let t = 0, k = 0, turn = 0;
  const say = (r, again) => {
    const item = items.length, wait = (again ? 2.5 : 3.5) * pause + 0.6 * secs(D, r.ca); items.push({ r, again });
    const S = [{ c: r.cq, phase: 'ask' }, { gap: wait, phase: 'think' }, { c: r.ca, phase: 'answer' }, { gap: 1.6 * pause, phase: 'answer' }];
    S.forEach((s, i) => { steps.push({ ...s, item, first: !i }); t += s.gap ?? secs(D, s.c); });
  };
  while (t < minutes * 60 && (k < list.length || back.length)) {
    const j = back.findIndex(b => b.at <= turn);
    if (j >= 0) { const [b] = back.splice(j, 1); say(b.r, true); if (b.n < 2) back.push({ r: b.r, n: 2, at: turn + 8 }); }
    else if (k < list.length) { const r = list[k++]; say(r, false); back.push({ r, n: 1, at: turn + 3 }); }
    else back.sort((a, b) => a.at - b.at)[0].at = turn, turn--;          // no new ones left: the next repeat may come now
    turn++;
  }
  return { steps, items };
}
export function storyPlan(D, state, mech, pause = 1) {
  const s = D.stories.find(x => x.mech === mech) || [...D.stories].sort((a, b) => (state.story[a.mech] || 0) - (state.story[b.mech] || 0))[0];
  const plan = fromLines(D, s.lines, pause), at = [];
  let last = 0;                                                    // a marker stays until the next one
  s.lines.forEach((l, i) => { if (l[3] != null) last = l[3]; at[i] = last; });
  if (s.lines.some(l => l[3] != null)) plan.items.forEach(it => { it.show = { mech: s.mech, step: at[it.lines[0]], arrows: true }; });
  return { ...plan, story: s };
}
/** "Build the mechanism": round k plays steps 1 to k-1, then asks for step k. */
export function buildPlan(D, state, mech, pause = 1) {
  const b = D.builds.find(x => x.mech === mech) || [...D.builds].sort((x, y) => (state.story[x.mech] || 0) - (state.story[y.mech] || 0))[0];
  const lines = [['n', ...b.intro, 0]];                       // the last entry is the step the screen shows
  b.steps.forEach((step, k) => {
    for (let j = 0; j < k; j++) lines.push(['n', ...b.steps[j], j + 1]);
    lines.push(['q', ...D.prompts[Math.min(k, D.prompts.length - 1)], k + 1], ['a', ...step, k + 1]);
  });
  lines.push(['n', ...D.end, 0]);
  const plan = fromLines(D, lines, pause);
  plan.items.forEach(it => { it.show = { mech: b.mech, step: lines[it.lines[0]][3], arrows: it.lines.some(i => lines[i][0] === 'a') }; });
  return { ...plan, story: { mech: b.mech, title: b.title, lines } };
}
/** "Two chemists": a conversation, nothing to answer. One line at a time on the card. */
export function talkPlan(D, state, id) {
  const s = D.talks.find(x => x.id === id) || [...D.talks].sort((a, b) => (state.story[a.id] || 0) - (state.story[b.id] || 0))[0];
  const steps = [], items = [];
  s.lines.forEach(([, , c], i) => { items.push({ story: { lines: s.lines }, lines: [i] }); steps.push({ c, item: i, first: true, phase: 'tell' }, { gap: 0.35, item: i, phase: 'tell' }); });
  return { steps, items, talk: s };
}
/** "Chemists": a short life, with the source it comes from. Questions on the way, but nothing to rate. */
export function peoplePlan(D, state, id, pause = 1) {
  const s = D.people.find(x => x.id === id) || [...D.people].sort((a, b) => (state.story[a.id] || 0) - (state.story[b.id] || 0))[0];
  return { ...fromLines(D, s.lines, pause), talk: s };
}
/** "Courses": the parts of a course in their order. Without an id: the first part that was heard least, so a course goes on where it stopped. */
export const courseParts = D => (D.courses || []).flatMap(c => c.parts.map(p => ({ ...p, course: c })));
export function coursePlan(D, state, id, pause = 1) {
  const all = courseParts(D), n = p => state.story[p.id] || 0, s = all.find(p => p.id === id) || all.find(p => n(p) === Math.min(...all.map(n)));
  const plan = fromLines(D, s.lines, pause);
  plan.items.forEach(it => { const see = it.lines.map(i => s.lines[i]), [, , , step, mech] = see[0]; if (mech) it.show = { mech, step, arrows: see.some(l => l[5]) }; });
  return { ...plan, talk: s };
}
/** "Everything": the trainings one after another, with a short spoken link in front of each. */
export function everythingPlan(D, state, minutes, pause = 1, rnd = Math.random) {
  const steps = [], items = [], dur = p => p.steps.reduce((a, x) => a + (x.gap ?? secs(D, x.c)), 0);
  const join = plan => { const n = items.length; plan.steps.forEach(x => steps.push({ ...x, item: x.item + n })); plan.items.forEach(x => items.push(x)); };
  const link = k => { const l = D.links[k]; return l ? { steps: [{ c: l[1], item: 0, first: true, phase: 'tell' }, { gap: 0.9, item: 0, phase: 'tell' }], items: [{ story: { lines: [['n', l[0], l[1]]] }, lines: [0] }] } : { steps: [], items: [] }; };
  const budget = minutes * 60, parts = [];
  for (const [k, make] of [['story', () => storyPlan(D, state, '', pause)], ['build', () => buildPlan(D, state, '', pause)], ['talk', () => talkPlan(D, state, '')], ['people', () => peoplePlan(D, state, '', pause)]]) {
    const plan = make(), used = parts.reduce((a, p) => a + dur(p[1]), 0);
    if (used + dur(plan) < budget * 0.75) parts.push([k, plan]);          // the trainings take up to three quarters
  }
  const rest = budget - parts.reduce((a, p) => a + dur(p[1]), 0) - 25;    // the questions fill what is left
  [link('start'), link('recall'), recallPlan(D, state, Math.max(1, rest) / 60, pause, '', rnd)].forEach(join);
  for (const [k, plan] of parts) { join(link(k)); join(plan); }
  join(link('over'));
  return { steps, items };
}

function fromLines(D, lines, pause) {
  const steps = [], items = [];
  lines.forEach(([k, , c], i) => {
    if (k !== 'a') items.push({ story: { lines }, lines: [] }); const item = items.length - 1; items[item].lines.push(i);
    steps.push({ c, item, first: k !== 'a', phase: { n: 'tell', q: 'ask', a: 'answer' }[k] }, { gap: k === 'q' ? 4.5 * pause : k === 'a' ? 1.2 : 0.8, item, phase: k === 'q' ? 'think' : k === 'a' ? 'answer' : 'tell' });
  });
  return { steps, items };
}
