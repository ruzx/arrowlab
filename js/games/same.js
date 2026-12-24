// "Same move?": one step with its arrows, and steps of three other mechanisms. One of them moves its electrons in exactly the
// same way (same key in tools/mech.py, move_key). Comparing two examples side by side helps to see what they have in common.
import { Scene } from '../chem/scene.js';
import { el, button, shuffle } from '../core/dom.js';
import { t } from '../strings.js';
import { loadMech } from '../core/data.js';
import { optionCount } from '../core/elo.js';
import { seen } from '../core/srs.js';
import { confidenceRow, finish, askSure } from './confirm.js';

let moves = null;
const load = () => (moves ||= fetch(new URL('../../data/moves.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { moves = null; throw e; }));

/** which steps to show: {here: [mech, step], same: [...], others: [[...], ...]}. Mechanisms the student has drawn come first, then near ones. */
export function choose(G, mech, D, n, met = seen, rnd = Math.random) {
  const at = new Map(D.mechs.map((m, i) => [m.id, i])), me = at.get(mech);
  const fam = D.mechs[me].family;                            // a pair from two different families teaches more than two twins
  const far = x => (met(`m:${x[0]}:draw`) ? 0 : 1000 + Math.abs(at.get(x[0]) - me)) + (D.mechs[at.get(x[0])].family === fam ? 300 : 0) + rnd() * 20;
  const near = L => L.map(x => [far(x), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const mine = G.filter(g => g.some(x => x[0] === mech)), g = mine[Math.floor(rnd() * mine.length)], own = g.filter(x => x[0] === mech), here = own[Math.floor(rnd() * own.length)];
  const same = near(g.filter(x => x[0] !== mech))[0], others = [];
  for (const x of near(G.filter(h => h !== g).flat().filter(x => x[2] !== here[2] && x[2] !== same[2] && x[0] !== mech && x[0] !== same[0])))
    if (others.length < n - 1 && !others.some(y => y[0] === x[0] || y[2] === x[2])) others.push(x);
  return { here, same, others };
}

export async function runSame(host, it, D) {
  const { here, same, others } = choose(await load(), it.mech, D, Math.max(2, Math.min(3, optionCount(it, 3))));
  const get = async ([id, k]) => { const m = await loadMech(id); return { m, k, st: m.steps[k], s: m.states[k] }; };
  const H = await get(here), C = shuffle(await Promise.all([same, ...others].map(async (x, i) => ({ ...await get(x), ok: !i }))));
  return new Promise(resolve => {
    const draw = (box, x) => { const sc = new Scene(box, x.s, { lpKeep: x.m.lpKeep }); return { sc, arrows: x.st.arrows.map(a => sc.arrow(a)) }; };
    const top = el('div', 'stage-mol small'), list = el('div', 'opts spot'), fb = el('div', 'say'), conf = confidenceRow(submit); fb.setAttribute('aria-live', 'polite');
    let pick = null;
    host.replaceChildren(el('p', 'meta', t('sameQ')), el('h2', 'q', H.m.title), el('p', 'meta', t('sameHere') + ' · ' + H.st.title), top, el('p', null, t('sameHelp')), list, conf, fb);
    draw(top, H);
    const cards = C.map((x, i) => {
      const b = button('', 'opt', () => { if (b.disabled) return; pick = i; cards.forEach(c => c.classList.toggle('picked', c === b)); if (askSure()) conf.hidden = false; else submit(2); });
      const box = el('div', 'spotmol'); b.append(box); b.setAttribute('aria-label', String.fromCharCode(65 + i)); list.append(b); draw(box, x); return b;
    });
    function submit(cf) {
      const ok = C[pick].ok, p = D.curriculum.patterns.find(x => x.id === H.st.pattern);
      cards.forEach((c, i) => { c.disabled = true; if (C[i].ok) c.classList.add('is-ok'); else if (i === pick) c.classList.add('is-bad'); const lab = `${C[i].m.title} · ${C[i].st.title}`; c.prepend(el('span', 'meta', lab)); c.setAttribute('aria-label', lab); });
      const other = C.find(x => x.ok);
      finish(fb, ok, cf, [t('sameBoth', { name: t(`pat.${H.st.pattern}.name`, {}, p?.name || H.st.title) }) + ' ', t(`pat.${H.st.pattern}.text`, {}, p?.text || '')], resolve);
      fb.insertBefore(el('p', 'meta', el('b', null, other.m.title + ': '), other.st.explain), fb.lastChild);
    }
  });
}
