// One multiple-choice engine for every question type (product, reagents, extra questions).
// The student picks an answer and then says how sure they are; that tap submits (confidence before feedback).
import { picture } from '../chem/scene.js';
import { el, button, shuffle } from '../core/dom.js';
import { t } from '../strings.js';
import { proceed, askSure } from './confirm.js';

/** spec: {kicker, prompt, big?, pic? (scene), cond?, options: [{text?, scene?, ok, say?, name?}], plotEl? (svg), source?, explain?, link?, after? (scene shown with the feedback)} */
export function runChoice(host, spec) {
  return new Promise(resolve => {
    host.replaceChildren();
    host.append(el('p', 'meta', spec.kicker || ''));
    if (spec.big) host.append(el('p', 'big', spec.big));
    host.append(el('h2', 'q', spec.prompt));
    if (spec.pic) { const p = el('div', 'stage-mol small'); host.append(p); picture(p, spec.pic); }
    if (spec.plotEl) host.append(el('div', 'stage-mol small', spec.plotEl));
    if (spec.cond) host.append(el('p', 'cond center', spec.cond));
    const list = el('div', 'opts' + (spec.options.some(o => o.scene) ? ' opts-mol' : ''));
    const opts = shuffle(spec.options);
    let pick = null;
    const conf = el('div', 'row conf dock');
    const fb = el('div', 'say'); fb.setAttribute('aria-live', 'polite');
    opts.forEach(o => {
      const b = button('', 'opt', () => {
        if (b.disabled) return;
        pick = o; list.querySelectorAll('.opt').forEach(x => x.classList.toggle('picked', x === b));
        if (askSure()) conf.hidden = false; else submit(2);
      });
      if (o.scene) { const box = el('div', 'optmol'); b.append(box); picture(box, o.scene); if (o.name) b.append(el('span', 'optname', '')); }
      else b.textContent = o.text;
      o._b = b; list.append(b);
    });
    conf.hidden = true;
    conf.append(el('span', 'meta', t('howSure')),
      ...[['sure', 3], ['think', 2], ['guess', 1]].map(([k, v]) => button(t(k), 'btn conf-' + k, () => submit(v))));
    host.append(list, conf, fb);

    function submit(c) {
      conf.hidden = true;
      list.querySelectorAll('.opt').forEach(b => { b.disabled = true; });
      const ok = !!pick.ok;
      pick._b.classList.add(ok ? 'is-ok' : 'is-bad');
      const right = opts.find(o => o.ok); right._b.classList.add('is-ok');
      opts.forEach(o => { if (o.name && o.scene) o._b.querySelector('.optname').textContent = o.name; });
      const parts = [el('b', null, ok ? t('right') + '. ' : t('wrong') + '. ')];
      if (!ok && pick.say) parts.push(pick.say + ' ');
      if (spec.explain) parts.push(spec.explain);
      if (spec.link) { const a = el('a', 'textlink', ' ' + t('openMech')); a.href = spec.link; a.target = '_blank'; parts.push(a); }
      fb.replaceChildren(el('p', ok ? 'ok' : 'bad', ...parts));
      if (spec.after) { const p = el('div', 'stage-mol small'); fb.append(p); picture(p, spec.after); }   // e.g. the reagent's structure
      if (spec.source) fb.append(el('p', 'meta small', spec.source));
      const over = !ok && c === 3;
      if (over) fb.append(el('p', 'meta', t('overconfident')));
      proceed(fb, ok, () => resolve({ correct: ok, conf: c, overconfident: over }));
    }
  });
}
