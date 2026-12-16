// Home page: start button, progress map by electron-flow pattern, reagent groups, settings.
import { loadData } from './core/data.js';
import { buildItems } from './core/items.js';
import * as srs from './core/srs.js';
import { getSettings, saveSettings, applyTheme, exportAll, importAll, resetAll, store } from './core/storage.js';
import { el, $ } from './core/dom.js';
import { t, applyStrings, LANGS } from './strings.js';
import { registerSW, setupInstallButton } from './pwa.js';

applyTheme(); applyStrings(); registerSW(); setupInstallButton($('#btn-install'));
const D = await loadData();
const items = buildItems(D);
const S = getSettings();
$('#start-sub').textContent = t('startSub', { min: S.minutes });

const best = store.get('best', {});                     // shown progress only goes up: a miss never removes a dot
const shown = (id, lv) => { if (lv > (best[id] || 0)) { best[id] = lv; store.set('best', best); } return Math.max(lv, best[id] || 0); };
const dots = lv => el('span', 'dots', ...[1, 2, 3, 4].map(k => el('i', k <= lv ? 'on' : null)));
const map = $('#map');
// each mechanism appears once, under its most distinctive pattern (the one fewest mechanisms share)
const freq = {}; D.mechs.forEach(m => m.patterns.forEach(p => { freq[p] = (freq[p] || 0) + 1; }));
const home = m => [...m.patterns].sort((a, b) => freq[a] - freq[b])[0];
for (const p of D.curriculum.patterns) {
  const ms = D.mechs.filter(m => home(m) === p.id);
  if (!ms.length) continue;
  const tr = k => t(`pat.${p.id}.${k}`, {}, p[k]);
  const card = el('section', 'pat', el('h3', null, tr('name'), el('span', 'short', ' · ' + tr('short'))), el('p', 'meta', tr('text')));
  const list = el('div', 'mlist');
  for (const m of ms) {
    const a = el('a', 'mrow', el('span', null, m.title), dots(shown(m.id, srs.level(`m:${m.id}:draw`))));
    a.href = `play.html?m=${m.id}`; list.append(a);
  }
  card.append(list); map.append(card);
}
const rbox = $('#reagents');
for (const [cat, name] of Object.entries(D.reagents.categories)) {
  const its = items.filter(i => i.cat === cat && i.kind === 'reagentFn');
  if (!its.length) continue;
  const known = its.filter(i => srs.level(i.id) >= 2).length;
  const a = el('a', 'chip', t(`cats.${cat}`, {}, name), el('span', 'meta', ` ${known}/${its.length}`));
  a.href = `play.html?r=${cat}`; rbox.append(a);
}
for (const [cat, kind, name] of [['names', 'nameFn', t('namesGroup')], ['pka', 'pkaValue', t('pkaGroup')]]) {
  const its = items.filter(i => i.kind === kind);
  if (!its.length) continue;
  const known = its.filter(i => srs.level(i.id) >= 2).length;
  const a = el('a', 'chip', name, el('span', 'meta', ` ${known}/${its.length}`));
  a.href = `play.html?r=${cat}`; rbox.append(a);
}

// settings dialog
const dlg = $('#settings');
for (const [code, name] of Object.entries(LANGS)) { const o = el('option', null, name); o.value = code; o.lang = code; $('#s-lang').append(o); }
$('#s-min').querySelectorAll('option').forEach(o => { o.textContent = t('min', { n: o.value }); });
$('#btn-settings').onclick = () => {
  $('#s-min').value = S.minutes; $('#s-start').value = S.start; $('#s-theme').value = S.theme; $('#s-lang').value = S.lang || 'auto'; dlg.showModal();
};
dlg.addEventListener('change', () => {
  const relang = ($('#s-lang').value) !== (S.lang || 'auto');
  Object.assign(S, { minutes: +$('#s-min').value, start: $('#s-start').value, theme: $('#s-theme').value, lang: $('#s-lang').value });
  saveSettings(S);
  if (relang) { location.reload(); return; } applyTheme(); $('#start-sub').textContent = t('startSub', { min: S.minutes });
});
$('#s-export').onclick = () => {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(exportAll())], { type: 'application/json' }));
  a.download = 'arrowlab-progress.json'; a.click();
};
$('#s-import').onchange = async e => { try { importAll(JSON.parse(await e.target.files[0].text())); location.reload(); } catch { alert(t('notProgress')); } };
$('#s-reset').onclick = () => { if (confirm(t('sResetQ'))) { resetAll(); location.reload(); } };
