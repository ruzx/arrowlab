// "Spot the mistake": the worked example is shown step by step, but one step carries a typical wrong arrow
// (taken from that step's authored "wrong" list). The student picks the faulty step; the feedback is the teacher's comment.
import { Scene } from '../chem/scene.js';
import { el, button } from '../core/dom.js';
import { t } from '../strings.js';
import { confidenceRow, finish, askSure } from './confirm.js';

export function runSpot(host, mech, bad) {
  return new Promise(resolve => {
    host.replaceChildren();
    host.append(el('p', 'meta', t('spotQ')), el('h2', 'q', mech.title), el('p', 'meta', t('spotHelp')));
    if (mech.conditions) host.append(el('p', 'cond', mech.conditions));
    const list = el('div', 'opts spot');
    const fb = el('div', 'say'); fb.setAttribute('aria-live', 'polite');
    let pick = null;
    const conf = confidenceRow(submit);
    const cards = mech.steps.map((st, i) => {
      const b = button('', 'opt', () => {
        if (b.disabled) return;
        pick = i; cards.forEach(c => c.classList.toggle('picked', c === b)); if (askSure()) conf.hidden = false; else submit(2);
      });
      b.append(el('span', 'meta', t('stepOf', { k: i + 1, n: mech.steps.length }) + ' · ' + st.title));
      const box = el('div', 'spotmol'); b.append(box);
      const sc = new Scene(box, mech.states[i], { lpKeep: mech.lpKeep });
      for (const a of (i === bad.step ? bad.arrows : st.arrows)) sc.arrow(a);
      list.append(b);
      return b;
    });
    host.append(list, conf, fb);

    function submit(cf) {
      cards.forEach(c => { c.disabled = true; });
      const ok = pick === bad.step;
      cards[pick].classList.add(ok ? 'is-ok' : 'is-bad');
      if (!ok) cards[bad.step].classList.add('is-ok');
      const fixed = el('div', 'stage-mol small');
      const sc = new Scene(fixed, mech.states[bad.step], { lpKeep: mech.lpKeep });
      const drawn = mech.steps[bad.step].arrows.map(a => sc.arrow(a, 'arrow ok'));
      finish(fb, ok, cf, [ok ? t('spotRight') + ' ' : t('spotWrong', { k: bad.step + 1 }) + ' ', bad.say], resolve);
      fb.insertBefore(fixed, fb.lastChild); sc.number(drawn);
    }
  });
}
