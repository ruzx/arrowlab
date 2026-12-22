// Runs today's session (play.html), one mechanism (?m=sn2), one group (?r=reduce, ?r=names, ?r=pka) or only what an
// address opens (?go=analytical/electrochemistry/cv; with &all=1 every question of one topic).
import { loadData } from './core/data.js';
import { buildItems } from './core/items.js';
import { buildSession, fade, stagesNow, recordRecent } from './core/session.js';
import * as srs from './core/srs.js';
import * as elo from './core/elo.js';
import { getSettings, applyTheme } from './core/storage.js';
import { play } from './games/index.js';
import { el, button, $, shuffle } from './core/dom.js';
import { t, applyStrings } from './strings.js';
import { registerSW } from './pwa.js';
import { resolve, load, SUBJECTS } from './subjects/fields.js';
import { mode, active, remember } from './subjects/state.js';

applyTheme(); applyStrings(); registerSW();
const q = new URLSearchParams(location.search);
const scope = q.get('go') ? resolve(q.get('go')) || { home: true } : { home: true };
const single = q.get('m') || q.get('r');                      // one mechanism or group: organic only
const subs = await load(single || scope.organic ? [] : scope.subjects || SUBJECTS.filter(active));
const wantOrganic = single || scope.organic || (scope.home && (active('org') || !subs.length));
const D = wantOrganic ? await loadData() : null;               // a link to another subject does not load the mechanisms
const every = D ? buildItems(D) : [];
const items = every.filter(i => single || !scope.organic || scope.organic === 'all' || (scope.organic === 'mechanisms') === !!i.mech);
const byId = new Map(items.map(i => [i.id, i]));
const back = './' + (scope.path ? '#/' + scope.path : '');
document.querySelector('.topbar a').href = back;
let queue;
if (q.get('m')) {
  const id = q.get('m');
  queue = [{ item: byId.get(`m:${id}:draw`), mode: 'learn' }, { item: byId.get(`m:${id}:draw`), mode: 'practice', level: Math.max(1, fade.get(id)) }];
  for (const k of ['prod', 'order', 'spot']) if (byId.get(`m:${id}:${k}`)) queue.push({ item: byId.get(`m:${id}:${k}`), mode: 'practice' });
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

const host = $('#stage'), bar = $('#bar');
let k = 0, firstRight = 0, total = 0;
const requeued = new Set();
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
  total ? el('p', null, t('sessionStats', { total })) : null,
  el('p', 'meta', t('sessionDoneSub')), el('div', 'row', button(t('home'), 'btn primary', () => { location.href = back; }))));

function record(e, r) {
  const it = e.item;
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
}
