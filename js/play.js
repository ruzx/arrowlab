// Runs today's session (play.html), one mechanism (?m=sn2), one group (?r=reduce, ?r=names, ?r=pka) or only what an
// address opens (?go=analytical/electrochemistry/cv; with &all=1 every question of one topic).
import { loadData, loadMech } from './core/data.js';
import { buildItems } from './core/items.js';
import { buildSession, fade, stagesNow, recordRecent } from './core/session.js';
import * as srs from './core/srs.js';
import * as elo from './core/elo.js';
import { getSettings, applyTheme, store } from './core/storage.js';
import { play } from './games/index.js';
import { el, button, $, shuffle } from './core/dom.js';
import { t, applyStrings } from './strings.js';
import { registerSW } from './pwa.js';
import { resolve, load, SUBJECTS } from './subjects/fields.js';
import { mode, active, remember, topicDots } from './subjects/state.js';
import { setupKeys } from './keys.js';

applyTheme(); applyStrings(); registerSW(); setupKeys();
const q = new URLSearchParams(location.search);
const scope = q.get('go') ? resolve(q.get('go')) || { home: true } : { home: true };
const single = q.get('m') || q.get('r');                      // one mechanism or group: organic only
const early = single || !q.get('go') || /^organic/.test(q.get('go')) ? loadData() : null;   // fetched while the subjects load
const subs = await load(single || scope.organic ? [] : scope.subjects || SUBJECTS.filter(active));
const wantOrganic = single || scope.organic || (scope.home && (active('org') || !subs.length));
const D = wantOrganic ? await (early || loadData()) : null;               // a link to another subject does not load the mechanisms
const every = D ? buildItems(D) : [];
const items = every.filter(i => single || !scope.organic || scope.organic === 'all' || (scope.organic === 'mechanisms') === !!i.mech);
const byId = new Map(items.map(i => [i.id, i]));
const back = './' + (scope.path ? '#/' + scope.path : '');
document.querySelector('.topbar a').href = back;
let queue;
if (q.get('m')) {
  const id = q.get('m');
  queue = [{ item: byId.get(`m:${id}:draw`), mode: 'learn' }, { item: byId.get(`m:${id}:draw`), mode: 'practice', level: Math.max(1, fade.get(id)) }];
  for (const k of ['prod', 'back', 'order', 'spot', 'same']) if (byId.get(`m:${id}:${k}`)) queue.push({ item: byId.get(`m:${id}:${k}`), mode: 'practice' });
  for (const w of byId.values()) if ((w.kind === 'whatif' || w.kind === 'doubt') && w.mech === id) queue.push({ item: w, mode: 'practice' });
} else if (q.get('r')) {
  const cat = q.get('r');
  queue = shuffle(items.filter(i => i.cat === cat && (!i.needs || srs.seen(i.needs)))).slice(0, 10).map(item => ({ item, mode: 'practice' }));
} else if (q.get('all') && scope.topics?.length === 1) {
  queue = [{ lesson: subs[0].concepts.find(c => c.id === scope.topics[0]), subject: subs[0].id }, ...subs[0].items.filter(i => i.concept === scope.topics[0]).map(item => ({ item, mode: 'practice' }))];
} else {
  // following a link opens a subject even if it is paused; "reviews only" is respected
  const modes = Object.fromEntries(subs.map(s => [s.id, mode(s.id) === 'keep' ? 'keep' : 'learn']));
  queue = buildSession(items, getSettings(), Date.now(), D ? stagesNow(D, every, getSettings()).open : null, { subjects: subs, modes, topics: scope.topics, org: scope.organic || mode('org') === 'off' ? 'learn' : mode('org') });
}
queue = queue.filter(e => e.item || e.lesson);
// the first mechanism now, the others of this session once it has arrived: nobody waits between two questions
const [firstMech, ...laterMechs] = new Set(queue.map(e => e.item?.mech).filter(Boolean));
if (firstMech) loadMech(firstMech).catch(() => {}).then(() => laterMechs.forEach(id => loadMech(id).catch(() => {})));

const host = $('#stage'), bar = $('#bar');
let k = 0, firstRight = 0, total = 0;
const requeued = new Set();
const gained = new Map(); let facts = 0;                       // for the card at the end: only what went right is listed
if (!queue.length) host.replaceChildren(el('p', 'say', t('nothing')));
while (k < queue.length) {
  bar.style.width = (100 * k / queue.length) + '%';
  const e = queue[k];
  if (e.lesson) {
    window.__arrowlab = { entry: { item: { id: `lesson:${e.subject}:${e.lesson.id}` } }, k };
    window.reportContext = () => `lesson ${e.subject}:${e.lesson.id}`;
    await (await import('./subjects/games.js')).lesson(host, e.lesson);
    k++; scrollTo(0, 0); continue;
  }
  window.__arrowlab = { entry: e, k };                         // for tests/e2e.py
  window.reportContext = () => `${e.item.id}${document.querySelector('.task-head .meta')?.textContent ? ' · ' + document.querySelector('.task-head .meta').textContent : ''}`;
  const r = await play(host, e, D, fade.get(e.item.mech));
  if (e.testOut) {                                               // tried alone first
    if (r.correct && !r.errors && !r.hints && !r.given) { record(e, r); srs.testedOut(e.item.id); fade.set(e.item.mech, 3); }
    else queue.splice(k + 1, 0, { item: e.item, mode: 'learn' }, { item: e.item, mode: 'practice', level: 1 });   // then learn it as usual
    k++; scrollTo(0, 0); continue;
  }
  record(e, r);
  if (!r.correct && !r.learn && !requeued.has(e.item.id)) {          // missed: practise again later in this session
    requeued.add(e.item.id);
    queue.splice(Math.min(queue.length, k + 4), 0, { ...e, again: true });
  }
  k++;
  scrollTo(0, 0);
}
bar.style.width = '100%';
host.replaceChildren(el('div', 'done-box', el('h2', null, t('sessionDone')),
  total ? el('p', null, t('sessionStats', { total })) : null, stronger(), family(),
  el('p', 'meta', t('sessionDoneSub')), el('div', 'row dock', button(t('home'), 'btn primary', () => { location.href = back; }))));

/** after one mechanism: its neighbours in the same family, so a family can be walked through */
function family() {
  const id = q.get('m'); if (!id || !D) return null;
  const me = D.byId.get(id); if (!me || !me.family) return null;
  const opened = stagesNow(D, every, getSettings()).open;        // a Set of stage ids, or null when there are no stages
  const open = i => i && (srs.seen(i.id) || !opened || opened.has(i.stage));
  const sibs = D.mechs.filter(m => m.family === me.family && (m.id === id || open(byId.get(`m:${m.id}:draw`))));
  const k = sibs.findIndex(m => m.id === id);
  const chip = (m, arrow) => { const a = el('a', 'chip', arrow, el('span', null, ' ' + m.title)); a.href = `play.html?m=${m.id}`; return a; };
  const near = [k > 0 && chip(sibs[k - 1], '←'), k >= 0 && k < sibs.length - 1 && chip(sibs[k + 1], '→')].filter(Boolean);
  return near.length ? el('section', 'pat', el('h3', null, t('familyH', { name: me.family })), el('div', 'chips', ...near)) : null;
}

/** dots as on the home page: they never go down */
function dotsOf(it) { return it.concept ? topicDots(it.subject, it.concept) : Math.max(srs.level(`m:${it.mech}:draw`), store.get('best', {})[it.mech] || 0); }
function stronger() {
  if (!gained.size && !facts) return null;
  const rows = [...gained.values()].map(({ name, it, before }) => { const now = dotsOf(it);
    return el('div', 'mrow', el('span', null, name), el('span', 'dots', ...[1, 2, 3, 4].map(k => el('i', k <= now ? 'on' + (k > before ? ' new' : '') : null)))); });
  if (facts) rows.push(el('div', 'mrow', el('span', null, t('strongFacts')), el('b', null, facts)));
  return el('section', 'pat strong', el('h3', null, t('strongH')), ...rows);
}

function record(e, r) {
  const it = e.item, before = it.mech || it.concept ? dotsOf(it) : 0;
  if (r.learn) return;                                          // a worked example is study, not retrieval
  if (!e.again) { total++; if (r.correct) firstRight++; recordRecent(r.correct); }
  let g;
  if (it.kind === 'draw') {
    g = r.correct ? (r.errors === 0 && r.hints === 0 && r.level >= 3 && (srs.card(it.id)?.reps || 0) >= 2 ? 4 : 3) : (r.given || r.errors > 3 ? 1 : 2);
    if (!e.again) fade.set(it.mech, r.correct ? r.level + 1 : r.errors > 3 || r.given ? r.level - 1 : r.level);
  } else {
    g = !r.correct ? 1 : r.conf === 1 ? 2 : r.conf === 3 && (srs.card(it.id)?.reps || 0) >= 2 ? 4 : 3;
  }
  if (!e.again) { srs.grade(it.id, g, { overconfident: !!r.overconfident }); elo.update(it, r.correct); if (it.concept) remember(subs.find(s => s.id === it.subject), it.concept); }
  if (e.again || !r.correct) return;
  const key = it.mech || (it.concept && `${it.subject}:${it.concept}`);
  if (!key) { facts++; return; }
  if (!gained.has(key)) gained.set(key, { it, before, name: it.mech ? D.byId.get(it.mech).title : subs.find(s => s.id === it.subject).concepts.find(c => c.id === it.concept).name });
}
