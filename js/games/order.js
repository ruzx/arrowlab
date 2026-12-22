// "Order the steps": the structures of a mechanism are shuffled; the student taps them in the order they occur.
// Retrieval of the whole sequence (not single arrows), so it is offered only after the mechanism has been drawn once.
import { picture } from '../chem/scene.js';
import { el, button, shuffle } from '../core/dom.js';
import { t } from '../strings.js';
import { confidenceRow, finish, askSure } from './confirm.js';

export function runOrder(host, mech) {
  return new Promise(resolve => {
    host.replaceChildren();
    host.append(el('p', 'meta', t('orderQ')), el('h2', 'q', mech.title), el('p', 'meta', t('orderHelp')));
    if (mech.conditions) host.append(el('p', 'cond', mech.conditions));
    const n = mech.states.length;
    let cards = shuffle(mech.states.map((s, i) => ({ s, i })));
    if (cards.every((c, k) => c.i === k)) cards = [...cards.slice(1), cards[0]];     // never start already solved
    const picked = [];
    const list = el('div', 'opts opts-mol order');
    const fb = el('div', 'say'); fb.setAttribute('aria-live', 'polite');
    const conf = confidenceRow(submit);
    const reset = button(t('orderReset'), 'btn ghost', () => { picked.length = 0; paint(); });
    cards.forEach(c => {
      const b = button('', 'opt', () => {
        if (b.disabled) return;
        const k = picked.indexOf(c);
        if (k >= 0) picked.splice(k, 1); else picked.push(c);
        paint();
      });
      const num = el('span', 'ordnum', '');
      const box = el('div', 'optmol');
      b.append(num, box); picture(box, c.s);
      b.setAttribute('aria-label', c.s.label || '');
      c.b = b; c.num = num; list.append(b);
    });
    host.append(list, el('div', 'row', reset), conf, fb);
    paint();

    function paint() {
      cards.forEach(c => { const k = picked.indexOf(c); c.num.textContent = k >= 0 ? String(k + 1) : ''; c.b.classList.toggle('picked', k >= 0); });
      conf.hidden = picked.length !== n || !askSure();
      if (picked.length === n && !askSure()) submit(2);
    }
    function submit(cf) {
      reset.remove();
      cards.forEach(c => { c.b.disabled = true; });
      const ok = picked.every((c, k) => c.i === k);
      picked.forEach((c, k) => c.b.classList.add(c.i === k ? 'is-ok' : 'is-bad'));
      const right = el('ol', 'order-key', ...mech.states.map((s, i) => el('li', null, s.label || '', mech.steps[i] ? el('span', 'meta', ' → ' + mech.steps[i].title) : null)));
      finish(fb, ok, cf, [ok ? t('orderRight') : t('orderWrong')], resolve);
      fb.insertBefore(right, fb.lastChild);
    }
  });
}
