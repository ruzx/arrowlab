// "How sure are you?" row shared by the games that are not plain multiple choice (order, spot the mistake).
// The confidence tap submits the answer, so confidence is always given before the feedback.
import { el, button, reveal } from '../core/dom.js';
import { t } from '../strings.js';
import { getSettings } from '../core/storage.js';

/** after the feedback: a Continue button; after a right answer (setting "autoNext") it moves on by itself after a
 *  moment, shown as a bar that empties. Any tap on the feedback stops the timer so it can be read. */
export function proceed(fb, ok, done) {
  const go = button(t('continue'), 'btn primary', () => { clearTimeout(timer); done(); });
  const row = el('div', 'row dock', go);
  fb.append(row); go.focus({ preventScroll: true });
  setTimeout(() => reveal(fb));                 // after the caller has added its pictures
  let timer = null;
  if (ok && getSettings().autoNext) {
    const bar = el('span', 'autobar'); row.append(bar);
    timer = setTimeout(() => go.click(), 1600);
    fb.addEventListener('pointerdown', e => { if (e.target !== go) { clearTimeout(timer); bar.remove(); } }, { once: true });
  }
}

/** "Ask how sure I am" off: a tap on an answer submits it straight away (counted as "I think so") */
export const askSure = () => getSettings().askSure !== false;

export function confidenceRow(onSubmit) {
  const conf = el('div', 'row conf dock');
  conf.hidden = true;
  conf.append(el('span', 'meta', t('howSure')),
    ...[['sure', 3], ['think', 2], ['guess', 1]].map(([k, v]) => button(t(k), 'btn conf-' + k, () => { conf.hidden = true; onSubmit(v); })));
  return conf;
}

export function finish(fb, ok, c, parts, resolve) {
  fb.replaceChildren(el('p', ok ? 'ok' : 'bad', el('b', null, (ok ? t('right') : t('wrong')) + '. '), ...parts));
  const over = !ok && c === 3;
  if (over) fb.append(el('p', 'meta', t('overconfident')));
  proceed(fb, ok, () => resolve({ correct: ok, conf: c, overconfident: over }));
}
