// "What each arrow does": one sentence per arrow, in the order of the numbers beside the arrows.
import { el } from '../core/dom.js';
import { t } from '../strings.js';
import { flow } from '../chem/arrows.js';
import { describe } from '../chem/words.js';

export function arrowList(sc, drawn, state, open = false) {
  const arrows = drawn.map(x => x.ar), order = flow(arrows), use = order || arrows.map((_, k) => k);
  const box = el('details', 'more arrowlist', el('summary', null, t('arrowWords')), el(order ? 'ol' : 'ul', null, ...use.map(k => { const { k: key, ...p } = describe(arrows[k], state); return el('li', null, t('say.' + key, p)); })));
  box.open = open; return box;
}
