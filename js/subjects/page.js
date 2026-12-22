// The page of a field, subfield or topic: what someone sees who follows a link such as #/analytical/electrochemistry/cv.
import { el, button } from '../core/dom.js';
import { t } from '../strings.js';
import { LEVELS } from './kit.js';
import { FIELDS, SLUG, info, isDraft, resolve } from './fields.js';
import { mode, setMode, topicDots } from './state.js';

export const link = (text, path, cls) => { const a = el('a', cls, text); a.href = '#/' + path; return a; };
const dots = lv => { const d = el('span', 'dots', ...[1, 2, 3, 4].map(k => el('i', k <= lv ? 'on' : null))); d.setAttribute('role', 'img'); d.setAttribute('aria-label', t('ofFour', { n: lv })); return d; };
const go = (path, all) => `play.html?go=${encodeURIComponent(path)}${all ? '&all=1' : ''}`;

/** choose Learning / Reviews only / Paused */
export function modeSelect(id, name, onChange) {
  const m = mode(id), sel = el('select', null, ...[...(m === 'new' ? ['new'] : []), 'learn', 'keep', 'off'].map(v => { const o = el('option', null, t('mode.' + v)); o.value = v; return o; }));
  sel.value = m; sel.setAttribute('aria-label', name); sel.onchange = () => { setMode(id, sel.value); onChange?.(); };
  return sel;
}
/** the list of subjects on the home page */
export const subjectList = () => FIELDS.flatMap(f => [el('h3', null, link(f.name, f.id)), el('div', 'levels', ...f.subjects.map(id => el('div', 'level subj', link(info(id).name, `${f.id}/${SLUG[id]}`, 'subjlink'), modeSelect(id, info(id).name))))]);

export function linkBox(path) {
  const url = el('input'); url.readOnly = true; url.value = location.href.split('#')[0] + '#/' + path; url.setAttribute('aria-label', t('linkTo')); url.onfocus = () => url.select();
  return el('details', 'linkbox', el('summary', null, t('linkTo')), url);
}

export function render(host, R) {
  const one = R.subjects.length === 1 ? R.subjects[0] : null, C = one ? info(one).concepts : [], out = [el('h1', 'h1', R.name)];
  const start = el('a', 'start', el('span', 'play', '▶'), el('span', null, el('b', null, t('practise')), el('span', 'meta', t('practiseSub')))); start.href = go(R.path); out.push(start);
  if (R.topics) {                                     // suggest the basics, never block
    const before = C.slice(0, C.findIndex(c => R.topics.includes(c.id))).filter(c => !topicDots(one, c.id));
    if (before.length) out.push(el('p', 'meta', t('buildsOn') + ' ', link(before[0].name, `${R.up}/${before[0].id}`), '.'));
  }
  if (R.subjects.some(isDraft)) out.push(el('p', 'meta draft', t('draftNote')));
  if (!one) out.push(el('div', 'levels topics', ...R.subjects.map(id => { const a = link('', `${R.path}/${SLUG[id]}`, 'level subj'); a.append(el('b', null, info(id).name), el('span', 'meta', info(id).concepts.map(q => q.name).join(' · '))); return a; })));
  else {
    const G = info(one).groups; if (G && !R.topics) out.push(el('div', 'chips', ...Object.entries(G).map(([k, g]) => link(t('onlyThis', { name: g.name }), `${R.path}/${k}`, 'chip'))));
    const map = el('div', 'map');
    for (const [l] of LEVELS) {
      const cs = C.filter(c => c.level === l && (!R.topics || R.topics.includes(c.id))); if (!cs.length) continue;
      map.append(el('section', 'pat', el('h3', null, t('tier.' + l)), el('div', 'mlist', ...cs.map(c => { const a = el('a', 'mrow', el('span', null, c.name), dots(topicDots(one, c.id))); a.href = go(`${R.topics ? R.up : R.path}/${c.id}`, true); return a; }))));
    }
    out.push(map);
    if (one === 'ec') { const box = el('div'), b = button(t('labOpen'), 'btn', async () => { b.hidden = true; (await import('./games.js')).lab(box); }); out.push(el('div', 'row', b), box); }
  }
  out.push(linkBox(R.path), el('p', 'row', ...(R.up ? [link(t('allOf', { name: resolve(R.up).name }), R.up, 'btn ghost')] : []), link(t('moreSubjects'), '', 'btn ghost')));
  host.replaceChildren(...out);
}
