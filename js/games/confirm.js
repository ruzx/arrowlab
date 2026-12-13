// "How sure are you?" row shared by the games that are not plain multiple choice (order, spot the mistake).
// The confidence tap submits the answer, so confidence is always given before the feedback.
import { el, button } from '../core/dom.js';
import { t } from '../strings.js';

export function confidenceRow(onSubmit) {
  const conf = el('div', 'row conf');
  conf.hidden = true;
  conf.append(el('span', 'meta', t('howSure')),
    ...[['sure', 3], ['think', 2], ['guess', 1]].map(([k, v]) => button(t(k), 'btn conf-' + k, () => { conf.hidden = true; onSubmit(v); })));
  return conf;
}

export function finish(fb, ok, c, parts, resolve) {
  fb.replaceChildren(el('p', ok ? 'ok' : 'bad', el('b', null, (ok ? t('right') : t('wrong')) + '. '), ...parts));
  const over = !ok && c === 3;
  if (over) fb.append(el('p', 'meta', t('overconfident')));
  const go = button(t('continue'), 'btn primary', () => resolve({ correct: ok, conf: c, overconfident: over }));
  fb.append(el('div', 'row', go)); go.focus();
}
