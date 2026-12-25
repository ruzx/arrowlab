// The organic part of the home page: start button, levels, progress map by electron-flow pattern, reagent groups.
import { loadData } from './core/data.js';
import { buildItems } from './core/items.js';
import * as srs from './core/srs.js';
import { getSettings, store } from './core/storage.js';
import { el, $ } from './core/dom.js';
import { stagesNow } from './core/session.js';
import { progress } from './core/stages.js';
import { t } from './strings.js';

const D = await loadData();
const items = buildItems(D);
const S = getSettings();
$('#start-sub').textContent = t('startSub', { min: S.minutes });

const best = store.get('best', {});                     // shown progress only goes up: a miss never removes a dot
const shown = (id, lv) => { if (lv > (best[id] || 0)) { best[id] = lv; store.set('best', best); } return Math.max(lv, best[id] || 0); };
const dots = lv => el('span', 'dots', ...[1, 2, 3, 4].map(k => el('i', k <= lv ? 'on' : null)));
const { open, fresh } = stagesNow(D, items, S);
const isOpen = st => !open || open.has(st);
const stName = s => t(`stage.${s.id}.name`, {}, s.name);
// levels: what is open, and how far the next one is
const stages = D.curriculum.stages || [];
const byStage = Object.fromEntries(stages.map(s => [s.id, s]));
if (fresh.length) $('#newstage').append(el('p', 'newstage', '★ ' + t('stageOpened', { name: fresh.map(id => stName(byStage[id])).join(', ') })));
// only the levels you are working on (open, not yet learned) and the next one to open are shown; the rest fold away
const lv = id => Math.max(srs.level(id), best[id.split(':')[1]] || 0);
const lvBox = $('#levels'), moreLv = el('details', 'more', el('summary'));
let nextShown = false;
for (const s of stages) {
  const its = items.filter(i => i.stage === s.id);
  let main = false;
  if (its.length && isOpen(s.id)) main = !progress(items, s.id, lv, srs.seen).done;
  else if (its.length && !nextShown) main = nextShown = true;
  const n = its.filter(i => i.kind === 'draw').length, f = its.filter(i => ['reagentFn', 'nameFn', 'pkaValue'].includes(i.kind)).length;
  let status;
  if (!its.length) status = t('stageSoon');
  else if (isOpen(s.id)) status = '✓ ' + t('stageOpen');
  else {
    const p = progress(items, s.after, id => Math.max(srs.level(id), best[id.split(':')[1]] || 0), srs.seen);
    status = '🔒 ' + t('stageOpensAfter', { name: stName(byStage[s.after]) }) + ' ' +
      [p.draws && t('stageNeedM', { d: p.drawsDone, dn: p.draws }), p.facts && t('stageNeedF', { f: p.factsSeen, fn: Math.ceil(0.8 * p.facts) })].filter(Boolean).join(', ') + '.';
  }
  const what = [n && t('stageMechs', { n }), f && t('stageFacts', { n: f })].filter(Boolean).join(' · ');
  (main ? lvBox : moreLv).append(el('div', 'level' + (isOpen(s.id) && its.length ? '' : ' closed'),
    el('b', null, stName(s), s.track ? el('span', 'meta', ' · ' + t('stageTrack')) : null),
    el('p', 'meta', t(`stage.${s.id}.text`, {}, s.text)), el('p', 'meta small', [what, status].filter(Boolean).join(' · '))));
}
if (moreLv.children.length > 1) { moreLv.firstChild.textContent = t('otherLevels', { n: moreLv.children.length - 1 }); lvBox.append(moreLv); }
const map = $('#map');
// each mechanism appears once, under its most distinctive pattern (the one fewest mechanisms share)
const freq = {}; D.mechs.forEach(m => m.patterns.forEach(p => { freq[p] = (freq[p] || 0) + 1; }));
const home = m => [...m.patterns].sort((a, b) => freq[a] - freq[b])[0];
for (const p of D.curriculum.patterns) {
  const ms = D.mechs.filter(m => home(m) === p.id && (isOpen(items.find(i => i.id === `m:${m.id}:draw`).stage) || srs.seen(`m:${m.id}:draw`)));
  if (!ms.length) continue;
  const tr = k => t(`pat.${p.id}.${k}`, {}, p[k]);
  const learned = ms.filter(m => shown(m.id, srs.level(`m:${m.id}:draw`)) >= 2).length;   // folded: one line per pattern
  const card = el('details', 'pat', el('summary', null, el('h3', null, tr('name'), el('span', 'short', ' · ' + tr('short'))),
    el('span', 'meta count', t('learnedOf', { k: learned, n: ms.length }))), el('p', 'meta', tr('text')));
  const list = el('div', 'mlist');
  for (const m of ms) {
    const a = el('a', 'mrow', el('span', null, m.title), dots(shown(m.id, srs.level(`m:${m.id}:draw`))));
    a.href = `play.html?m=${m.id}`; list.append(a);
  }
  card.append(list); map.append(card);
}
// search: filter the rows that are already on the map, so nothing unopened is given away
const box = $('#msearch'), rows = [...map.querySelectorAll('.mrow')].map(a => ({ a, card: a.closest('.pat'), key: (a.textContent + ' ' + a.closest('.pat').querySelector('h3').textContent).toLowerCase() }));
const shownIds = new Set(rows.map(r => r.a.href.split('m=')[1]));
const hidden = D.mechs.filter(m => !shownIds.has(m.id)).map(m => (m.title + ' ' + (m.named || '')).toLowerCase());
if (box) {
  const note = el('p', 'meta'); note.hidden = true; map.before(note);
  box.oninput = () => {
    const q = box.value.trim().toLowerCase();
    let n = 0;
    for (const r of rows) { const hit = !q || q.split(/\s+/).every(w => r.key.includes(w)); r.a.hidden = !hit; if (hit) n++; }
    for (const c of map.querySelectorAll('.pat')) { const any = [...c.querySelectorAll('.mrow')].some(a => !a.hidden); c.hidden = !any; if (q && any) c.open = true; }
    const later = q ? hidden.filter(k => q.split(/\s+/).every(w => k.includes(w))).length : 0;
    note.hidden = !q; note.textContent = t('searchFound', { n }) + (later ? ' · ' + t('searchLater', { n: later }) : '');
  };
}
const ready = items.filter(i => i.kind === 'same' && srs.seen(i.needs));
if (ready.length > 1) { const a = el('a', 'chip', t('sameQ'), el('span', 'meta', ' ' + t('sameSub'))); a.href = 'play.html?r=same'; map.before(el('p', null, a)); }
if (items.some(i => i.kind === 'doubt' && srs.seen(i.needs))) { const a = el('a', 'chip', t('doubtQ'), el('span', 'meta', ' ' + t('doubtSub'))); a.href = 'play.html?r=doubt'; map.before(el('p', null, a)); }
const rbox = $('#reagents');
for (const [cat, name] of Object.entries(D.reagents.categories)) {
  let its = items.filter(i => i.cat === cat && i.kind === 'reagentFn');
  if (!its.length) its = items.filter(i => i.cat === cat && i.kind === 'question');      // e.g. Experiments: questions only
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
