// index.html: decides from the address what to show. #/ is the home page, #/analytical/... a field or subfield.
// A link to a subfield loads neither the mechanisms nor any other subject.
import { applyTheme } from './core/storage.js';
import { el, $ } from './core/dom.js';
import { t, applyStrings } from './strings.js';
import { registerSW, setupInstallButton } from './pwa.js';
import { resolve, SUBJECTS, isDraft } from './subjects/fields.js';
import { link, linkBox, modeSelect, render, subjectList } from './subjects/page.js';
import './settings.js';

applyTheme(); applyStrings(); registerSW(); setupInstallButton($('#btn-install'));
const title = document.title;

async function show() {
  const R = resolve(location.hash) || { home: true, path: '', missing: true };
  if (R.organic && R.open) { location.replace(`play.html?${R.organic === 'mechanisms' ? 'm' : 'r'}=${encodeURIComponent(R.open)}`); return; }
  const field = !!R.subjects;
  $('#field').hidden = !field; $('#home').hidden = field; scrollTo(0, 0);
  document.title = field ? `${R.name} · Arrow Lab` : title;
  window.reportContext = () => R.path || 'home';
  if (field) { render($('#field'), R); return; }
  $('#nopage').hidden = !R.missing;
  $('#start').href = R.organic ? `play.html?go=${encodeURIComponent(R.path)}` : 'play.html';
  $('.part-m').hidden = R.organic === 'reagents'; $('.part-r').hidden = R.organic === 'mechanisms';
  $('#subjects').hidden = !!R.organic || !SUBJECTS.length;
  if (!R.organic) $('#subject-list').replaceChildren(el('div', 'levels', el('div', 'level subj', link(t('orgName'), 'organic', 'subjlink'), modeSelect('org', t('orgName')))), ...subjectList(), ...(SUBJECTS.some(isDraft) ? [el('p', 'meta draft', t('draftNote'))] : []));
  $('#organic-foot').replaceChildren(...(R.organic ? [linkBox(R.path), el('p', 'row', link(t('moreSubjects'), '', 'btn ghost'))] : []));
  await import('./home.js');                             // fills in the organic map once
}
addEventListener('hashchange', show);
show();
