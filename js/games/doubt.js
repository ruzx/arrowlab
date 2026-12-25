// "It looks right, but…": a complete, tidy mechanism in which every arrow balances, and one experiment that does not agree
// with it. The student picks the step that cannot be true. Balanced arrows show that a mechanism is possible; only an
// experiment can show that it is wrong. The mechanisms come from src/doubts/, checked by tools/mech.py like the real ones.
import { Scene } from '../chem/scene.js';
import { el, button } from '../core/dom.js';
import { t } from '../strings.js';
import { confidenceRow, finish, askSure } from './confirm.js';

let doubts = null;
const load = () => (doubts ||= fetch(new URL('../../data/doubts.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { doubts = null; throw e; }));

export async function runDoubt(host, it) {
  const m = (await load())[it.doubt];
  return new Promise(resolve => {
    const list = el('div', 'opts spot'), fb = el('div', 'say'), conf = confidenceRow(submit); fb.setAttribute('aria-live', 'polite');
    const fact = () => el('p', 'evidence', el('b', null, t('doubtExp') + ' '), m.fact);
    let pick = null;
    host.replaceChildren(el('p', 'meta', t('doubtQ')), el('h2', 'q', m.title), el('p', 'cond', m.conditions), el('p', 'meta', t('doubtHelp')), fact(), list, conf, fb);
    const cards = m.steps.map((st, i) => {
      const b = button('', 'opt', () => { if (b.disabled) return; pick = i; cards.forEach(c => c.classList.toggle('picked', c === b)); if (askSure()) conf.hidden = false; else submit(2); });
      const box = el('div', 'spotmol');
      b.append(el('span', 'meta', t('stepOf', { k: i + 1, n: m.steps.length }) + ' · ' + st.title), box); list.append(b);
      const sc = new Scene(box, m.states[i], { lpKeep: m.lpKeep });
      sc.number(st.arrows.map(a => sc.arrow(a)));
      return b;
    });
    list.after(fact());                                        // again below the steps: on a phone the first one has scrolled away
    function submit(cf) {
      const ok = pick === m.answer;
      cards.forEach((c, i) => { c.disabled = true; if (i === m.answer) c.classList.add('is-ok'); else if (i === pick) c.classList.add('is-bad'); });
      const a = el('a', 'textlink', ' ' + t('openMech')); a.href = `play.html?m=${it.mech}`; a.target = '_blank';
      finish(fb, ok, cf, [ok ? '' : m.say[pick] + ' ', t(ok ? 'doubtRight' : 'doubtWrong', { k: m.answer + 1 }) + ' ', m.explain, a], resolve);
      fb.insertBefore(el('p', 'meta small', m.source), fb.lastChild);
    }
  });
}
