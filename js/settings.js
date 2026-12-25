// The settings dialog, shared by every page of index.html.
import { getSettings, saveSettings, applyTheme, exportAll, importAll, resetAll } from './core/storage.js';
import { el, $ } from './core/dom.js';
import { t, LANGS } from './strings.js';
const S = getSettings();
const dlg = $('#settings');
for (const [code, name] of Object.entries(LANGS)) { const o = el('option', null, name); o.value = code; o.lang = code; $('#s-lang').append(o); }
$('#s-min').querySelectorAll('option').forEach(o => { o.textContent = t('min', { n: o.value }); });
$('#btn-settings').onclick = () => {
  $('#s-min').value = S.minutes; $('#s-start').value = S.start; $('#s-theme').value = S.theme; $('#s-lang').value = S.lang || 'auto'; $('#s-auto').checked = S.autoNext; $('#s-sure').checked = S.askSure; $('#s-sound').checked = S.sounds !== false; dlg.showModal();
};
dlg.addEventListener('change', () => {
  const relang = ($('#s-lang').value) !== (S.lang || 'auto') || $('#s-start').value !== S.start;
  Object.assign(S, { minutes: +$('#s-min').value, start: $('#s-start').value, theme: $('#s-theme').value, lang: $('#s-lang').value, autoNext: $('#s-auto').checked, askSure: $('#s-sure').checked, sounds: $('#s-sound').checked });
  saveSettings(S);
  if (relang) { location.reload(); return; } applyTheme(); $('#start-sub').textContent = t('startSub', { min: S.minutes });
});
$('#s-export').onclick = () => {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(exportAll())], { type: 'application/json' }));
  a.download = 'arrowlab-progress.json'; a.click();
};
$('#s-import').onchange = async e => { try { importAll(JSON.parse(await e.target.files[0].text())); location.reload(); } catch { alert(t('notProgress')); } };
$('#s-reset').onclick = () => { if (confirm(t('sResetQ'))) { resetAll(); location.reload(); } };
