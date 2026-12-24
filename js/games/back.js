// "Work backwards": the product and the conditions are shown, and the student picks the starting material.
// It is the mirror of the product question, and it is built from the mechanisms themselves: nothing is written by hand.
import { shuffle } from '../core/dom.js';
import { t } from '../strings.js';
import { loadMech } from '../core/data.js';
import { optionCount } from '../core/elo.js';
import { seen } from '../core/srs.js';
import { runChoice } from './choice.js';

/** the mechanisms whose first structure is offered beside the right one: near in the course, drawn ones first, never the same family twice */
export function others(D, mech, n, met = seen, rnd = Math.random) {
  const at = D.mechs.findIndex(m => m.id === mech), me = D.mechs[at], out = [];
  const near = D.mechs.map((m, i) => [(met(`m:${m.id}:draw`) ? 0 : 500) + Math.abs(i - at) + rnd() * 6, m])
    .sort((a, b) => a[0] - b[0]).map(x => x[1]);
  for (const m of near) {
    if (m.id === mech || out.length >= n) continue;
    if (out.some(x => x.family === m.family) && m.family === me.family) continue;
    out.push(m);
  }
  return out;
}

export async function runBack(host, it, D) {
  const m = await loadMech(it.mech);
  const n = Math.max(2, Math.min(4, optionCount(it, 4)));
  const picks = await Promise.all(others(D, it.mech, n - 1).map(x => loadMech(x.id)));
  const last = m.states[m.states.length - 1];
  const options = shuffle([{ scene: m.states[0], ok: true, name: m.title },
    ...picks.map(x => ({ scene: x.states[0], name: x.title, say: t('backThatIs', { x: x.title }) }))]);
  return runChoice(host, { kicker: t('backQ'), prompt: t('backPrompt'), pic: last, cond: m.conditions, options,
    explain: m.summary, link: `play.html?m=${m.id}` });
}
