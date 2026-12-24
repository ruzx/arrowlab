// reactions.html: for one functional group, what makes it and what it can become, one step each way.
import { applyTheme } from '../core/storage.js';
import { el, button, $ } from '../core/dom.js';
import { t, applyStrings } from '../strings.js';
import { registerSW } from '../pwa.js';

applyTheme(); applyStrings(); registerSW();
const R = (k, v) => t('rmap.' + k, v), app = $('#stage'), Q = new URLSearchParams(location.search);
let D, titles = {}, here = Q.get('g') || 'ketone';

function row(g, by, mech) {
  const name = el('b', null, (D.groups.find(x => x.id === g) || { name: g }).name);
  const title = mech && titles[mech], words = (title || '').toLowerCase().match(/[a-zà-ÿ]{5,}/g) || [];
  const said = words.some(w => by.toLowerCase().includes(w));            // don't say "the Swern" twice
  const line = el('span', 'meta', by + (title && !said ? ' · ' + title : ''));
  if (!mech) return el('div', 'medge', name, line, el('span', 'meta soon', R('soon')));
  const a = el('a', 'medge', name, line);
  a.href = 'play.html?m=' + encodeURIComponent(mech);
  return a;
}
function show(id) {
  here = id;
  const g = D.groups.find(x => x.id === id) || D.groups[0];
  history.replaceState(null, '', '?g=' + g.id);
  const chips = el('div', 'mchips', D.groups.map(x => {
    const b = button(x.name, 'btn' + (x.id === g.id ? ' picked' : ''), () => show(x.id));
    b.setAttribute('aria-pressed', x.id === g.id ? 'true' : 'false');
    return b;
  }));
  const from = D.edges.filter(e => e.to === g.id), into = D.edges.filter(e => e.from === g.id);
  app.replaceChildren(
    el('h1', null, R('title')),
    el('p', 'meta', R('intro')),
    chips,
    el('h2', null, g.name),
    el('p', 'meta', g.note),
    el('h3', null, R('made')),
    from.length ? el('div', 'medges', from.map(e => row(e.from, e.by, e.mech))) : el('p', 'meta', R('none')),
    el('h3', null, R('becomes')),
    into.length ? el('div', 'medges', into.map(e => row(e.to, e.by, e.mech))) : el('p', 'meta', R('none')),
  );
  scrollTo({ top: 0 });
}
(async () => {
  D = await (await fetch('data/map.json')).json();
  try {
    const all = await (await fetch('data/mechanisms.json')).json();
    for (const m of all.mechanisms) titles[m.id] = m.title;
  } catch { /* titles are a bonus */ }
  show(here);
})();
