// listen.html: choose a training, join its clips into one track, play it with lock-screen controls.
import { applyTheme } from '../core/storage.js';
import { el, button, $ } from '../core/dom.js';
import { t, applyStrings } from '../strings.js';
import { registerSW } from '../pwa.js';
import { FRAME, SEC, silence, tagSize, toBlob } from './mp3.js';
import { withMusic } from './mix.js';
import { addSignal, buildPlan, courseParts, coursePlan, everythingPlan, heard, loadState, missed, recallPlan, peoplePlan, saveState, storyPlan, talkPlan, withSignal } from './programs.js';

applyTheme(); applyStrings(); registerSW();
const L = (k, v) => t('listen.' + k, v), app = $('#stage'), bar = $('#bar'), Q = new URLSearchParams(location.search), PAUSE = { short: 0.7, normal: 1, long: 1.6 };
const audio = new Audio(); audio.preload = 'auto';
let D, run = null;
const packs = new Map();
function pack(i) {
  if (!packs.has(i)) packs.set(i, fetch('audio/listen/' + D.packs[i]).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { b = new Uint8Array(b); return b.subarray(tagSize(b)); }).catch(e => { packs.delete(i); throw e; }));
  return packs.get(i);
}
async function build(plan) {
  const parts = [], segs = []; let at = 0;
  await Promise.all([...new Set(plan.steps.filter(s => s.c).map(s => D.clips[s.c][0]))].map(pack));
  for (const s of plan.steps) {
    let b; if (s.c) { const [p, from, n] = D.clips[s.c]; b = (await pack(p)).subarray(from * FRAME, (from + n) * FRAME); } else b = silence(s.gap);
    const d = b.length / FRAME * SEC; parts.push(b); segs.push({ ...s, t: at, end: at + d }); at += d;
  }
  return { ...plan, segs, dur: at, blob: toBlob(parts) };
}

function start() {
  run = null; bar.style.width = '0%';
  const P = { kind: 'recall', min: 10, pause: 'normal', music: 'quiet', song: '', speed: 1, signal: 'on', ...loadState().prefs, story: Q.get('story') || '', build: Q.get('build') || '', talk: Q.get('talk') || '', people: Q.get('people') || '', course: Q.get('course') || '', group: '' }, parts = courseParts(D);
  if (Q.get('story')) P.kind = 'story';
  if (Q.get('build')) P.kind = 'build';
  if (Q.get('talk')) P.kind = 'talk';
  if (Q.get('people')) P.kind = 'people';
  if (Q.get('course')) P.kind = 'course';
  if (P.kind === 'course' && !parts.length) P.kind = 'recall';
  const radios = (name, list) => list.map(([v, ...kids]) => { const i = el('input'); i.type = 'radio'; i.name = name; i.value = v; i.checked = P[name] === v; i.onchange = () => { P[name] = v; sync(); }; const l = el('label', 'lopt', i, el('span', null, ...kids)); return l; });
  const select = (name, first, list) => { const s = el('select', null, el('option', null, first), ...list.map(([v, x]) => { const o = el('option', null, x); o.value = v; return o; })); s.options[0].value = ''; s.value = P[name]; s.onchange = () => { P[name] = s.value; }; return s; };
  const tricky = missed(D, loadState()).length; if (P.kind === 'missed' && tricky < 3) P.kind = 'recall';
  const kinds = el('div', 'levels', radios('kind', [...(tricky < 3 ? [] : [['missed', el('b', null, L('missed')), el('span', 'meta', L('missedD', { n: tricky }))]]), ['recall', el('b', null, L('recall')), el('span', 'meta', L('recallD'))], ...(parts.length ? [['course', el('b', null, L('course')), el('span', 'meta', L('courseD'))]] : []), ['story', el('b', null, L('story')), el('span', 'meta', L('storyD'))], ['build', el('b', null, L('build')), el('span', 'meta', L('buildD'))], ['talk', el('b', null, L('talk')), el('span', 'meta', L('talkD'))], ['people', el('b', null, L('people')), el('span', 'meta', L('peopleD'))], ['all', el('b', null, L('all')), el('span', 'meta', L('allD'))]]));
  const pickS = el('label', 'lfield', L('which') + ' ', select('story', L('auto'), D.stories.map(s => [s.mech, s.title])));
  const pickB = el('label', 'lfield', L('which') + ' ', select('build', L('auto'), D.builds.map(b => [b.mech, b.title])));
  const pickT = el('label', 'lfield', L('which') + ' ', select('talk', L('auto'), D.talks.map(x => [x.id, x.title]))), pickP = el('label', 'lfield', L('which') + ' ', select('people', L('auto'), D.people.map(x => [x.id, x.title]))), pickG = el('label', 'lfield', L('topic') + ' ', select('group', L('allTopics'), [...new Set(D.recall.map(r => r.group))].map(g => [g, g])));
  const chosen = select('course', L('nextPart'), []), heardN = loadState().story; chosen.append(...(D.courses || []).map(c => { const g = el('optgroup', null, ...c.parts.map(x => { const o = el('option', null, (heardN[x.id] ? '✓ ' : '') + x.title); o.value = x.id; return o; })); g.label = c.title; return g; })); chosen.value = parts.some(x => x.id === P.course) ? P.course : '';
  const pickC = el('label', 'lfield', L('part') + ' ', chosen);
  const songName = m => m.name || L('s.' + m.file.replace(/^music-|\.mp3$/g, ''), {}, m.file);
  const pickM = el('label', 'lfield', L('style') + ' ', select('song', L('turns'), []));
  const len = el('div', null, el('h3', null, L('length')), el('div', 'lrow', radios('min', [5, 10, 20].map(n => [n, L('min', { n })]))));
  const sync = () => { app.querySelectorAll('.lopt').forEach(l => l.classList.toggle('on', l.firstChild.checked)); pickS.hidden = P.kind !== 'story'; pickB.hidden = P.kind !== 'build'; pickT.hidden = P.kind !== 'talk'; pickP.hidden = P.kind !== 'people'; pickC.hidden = P.kind !== 'course'; pickM.hidden = P.music === 'off' || !D.music[P.music] || D.music[P.music].length < 2;
    const sel = pickM.querySelector('select'), songs = D.music[P.music] || [];
    if (sel.dataset.of !== P.music) { sel.dataset.of = P.music; sel.replaceChildren(Object.assign(el('option', null, L('turns')), { value: '' }), ...songs.map(m => Object.assign(el('option', null, songName(m)), { value: m.file }))); sel.value = P.song; }
    if (!songs.some(m => m.file === P.song)) { P.song = ''; sel.value = ''; } len.hidden = P.kind !== 'recall' && P.kind !== 'missed' && P.kind !== 'all'; pickG.hidden = P.kind !== 'recall'; };
  const size = (Object.values(D.clips).reduce((a, c) => a + c[2], 0) * FRAME / 1e6).toFixed(1);
  const all = button(L('getAll', { mb: size }), 'btn', async () => { all.disabled = true; try { await Promise.all([...D.packs.map((_, i) => pack(i)), ...Object.values(D.music).flat().filter(m => m.file.startsWith('music-')).map(m => fetch('audio/listen/' + m.file))]); all.textContent = '✓ ' + L('gotAll'); } catch { all.disabled = false; all.textContent = L('failed'); } });
  app.replaceChildren(el('h1', 'h1', L('title')), el('p', 'meta', L('intro')), kinds, pickC, pickS, pickB, pickT, pickP, pickG, len,
    el('h3', null, L('pause')), el('div', 'lrow', radios('pause', ['short', 'normal', 'long'].map(p => [p, L(p)]))),
    el('h3', null, L('signal')), el('div', 'lrow', radios('signal', ['on', 'off'].map(p => [p, L('sig.' + p)]))),
    el('h3', null, L('music')), el('div', 'lrow', radios('music', ['off', ...Object.keys(D.music)].map(m => [m, L('m.' + m)]))), pickM,
    el('p', 'row', all), el('div', 'row dock', button('▶ ' + L('go'), 'btn primary', () => prepare(P)))); sync();
}

/** a track that has not played for longest; every track comes round before any repeats */
function shuffled(st, songs) {
  const seen = (st.songs || []).filter(f => songs.some(m => m.file === f));
  let left = songs.filter(m => !seen.includes(m.file));
  if (!left.length) { seen.length = 0; left = songs; }
  const m = left[Math.floor(Math.random() * left.length)];
  st.songs = [...seen, m.file].slice(-40); return m;
}

async function prepare(P) {
  const st = loadState(); st.prefs = { kind: P.kind, min: P.min, pause: P.pause, music: P.music, song: P.song, speed: P.speed, signal: P.signal }; saveState(st);
  audio.src = URL.createObjectURL(toBlob([silence(0.3)])); audio.play().catch(() => {});      // phones allow sound only when it starts with a tap
  app.replaceChildren(el('p', 'meta', L('loading')));
  try {
    const plan = P.kind === 'all' ? everythingPlan(D, st, +Q.get('min') || P.min, PAUSE[P.pause]) : P.kind === 'course' ? coursePlan(D, st, P.course, PAUSE[P.pause]) : P.kind === 'people' ? peoplePlan(D, st, P.people, PAUSE[P.pause]) : P.kind === 'talk' ? talkPlan(D, st, P.talk) : P.kind === 'build' ? buildPlan(D, st, P.build, PAUSE[P.pause]) : P.kind === 'story' ? storyPlan(D, st, P.story, PAUSE[P.pause]) : recallPlan(D, st, +Q.get('min') || P.min, PAUSE[P.pause], P.group, Math.random, P.kind === 'missed' ? missed(D, st) : null);
    const T = await build(P.signal === 'off' ? plan : withSignal(D, plan));
    const songs = D.music[P.music], chosen = songs && songs.find(m => m.file === P.song);   // one track, or a new one each time
    if (songs) try { const m = chosen || shuffled(st, songs); saveState(st); T.mixed = await withMusic(T, m); } catch (e) { console.warn('no music', e); }      // the voice alone still plays
    player(P, T);
  } catch (e) { console.warn(e); app.replaceChildren(el('p', 'bad', L('failed')), el('div', 'row', button(L('again'), 'btn primary', start))); }
}

const place = it => `play.html?${it.r.go}`;
function player(P, T) {
  const { segs, items, story, talk } = T, url = URL.createObjectURL(T.mixed || T.blob), marks = new Map(), done = new Set(), r = run = { i: 0, item: -1, over: false };
  const slide = el('div', 'lslide'); slide.hidden = true;
  const phase = el('p', 'lphase'), q = el('p', 'lq'), a = el('p', 'la'), time = el('span', 'meta'), play = button('▶', 'btn lplay', toggle), hard = button(L('hard'), 'btn', () => mark('hard')), easy = button(L('easy'), 'btn', () => mark('easy'));
  const icon = (x, name, f) => { const b = button(x, 'btn', f); b.setAttribute('aria-label', L(name)); b.title = L(name); return b; };
  const speed = el('select', null, ...[0.8, 0.9, 1, 1.15, 1.3].map(v => { const o = el('option', null, v + '×'); o.value = v; return o; })); speed.value = P.speed; speed.setAttribute('aria-label', L('speed'));
  speed.onchange = () => { audio.playbackRate = P.speed = +speed.value; const st = loadState(); st.prefs.speed = P.speed; saveState(st); };
  const save = el('a', 'btn', '⬇ ' + L(T.mixed ? 'saveVoice' : 'save', { mb: (T.blob.size / 1e6).toFixed(1) })); save.href = T.mixed ? URL.createObjectURL(T.blob) : url; save.download = `arrowlab-${story ? story.mech : 'questions'}.mp3`;
  const rate = el('div', 'lrow', hard, easy); rate.hidden = !!story || !!talk; a.setAttribute('aria-live', 'off');
  const srcLine = el('p', 'meta lsrc'); if (talk && talk.src) { srcLine.append(L('src') + ' '); [].concat(talk.src).forEach((src, i) => { const link = el('a', null, new URL(src).hostname.replace(/^www\d?\./, '')); link.href = src; link.rel = 'noopener'; link.target = '_blank'; srcLine.append(i ? ', ' : '', link); }); } else srcLine.hidden = true;
  app.replaceChildren(el('section', 'lcard', slide, phase, q, a), srcLine, el('div', 'lctl', icon('⏮', 'back', back), play, icon('⏭', 'next', next)), el('div', 'row mid', time, speed), rate, el('p', 'meta', L('lock')), el('div', 'row', save, button(L('finish'), 'btn', finish)));
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, first = i => { while (i > 0 && !segs[i].first) i--; return i; };
  const seek = i => { audio.currentTime = segs[i].t + 0.003; update(); };
  function toggle() { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); }
  function back() { const i = first(r.i); seek(audio.currentTime - segs[i].t < 1.5 && i ? first(i - 1) : i); }
  function next() { let i = r.i + 1; while (i < segs.length && !segs[i].first) i++; if (i < segs.length) seek(i); else finish(); }
  function mark(v) { const it = items[segs[r.i].item]; if (!it.r) return; marks.set(it.r, v); done.add(it.r); note(); update(); if (v === 'easy') next(); }
  function update() {
    if (r.over || run !== r) return;
    const now = audio.currentTime; let i = now < segs[r.i].t ? 0 : r.i; while (i < segs.length - 1 && now >= segs[i].end - 0.002) i++; r.i = i;
    const g = segs[i], it = items[g.item];
    if (it.again && g.first && marks.get(it.r) === 'easy' && now - g.t < 1) { next(); return; }        // "I know this": its repeats are skipped
    if (g.phase === 'answer' && it.r) done.add(it.r);
    phase.textContent = L('ph.' + g.phase); phase.className = 'lphase ' + g.phase;
    const [x, y] = it.r ? [it.r.q, it.r.a] : it.lines.map(k => it.story.lines[k][1]);
    if (it.show) draw({ ...it.show, arrows: it.show.arrows && g.phase === 'answer' }); else draw(null);
    if (r.item !== g.item) { r.item = g.item; q.textContent = x; if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: story ? story.title : x, artist: 'Arrow Lab', artwork: [{ src: new URL('../../icons/icon-512.png', import.meta.url).href, sizes: '512x512', type: 'image/png' }] }); }
    a.textContent = g.phase === 'answer' ? y : ''; const m = it.r && marks.get(it.r); hard.classList.toggle('picked', m === 'hard'); easy.classList.toggle('picked', m === 'easy'); hard.setAttribute('aria-pressed', m === 'hard'); easy.setAttribute('aria-pressed', m === 'easy');
    time.textContent = `${mmss(now)} / ${mmss(T.dur)}`; bar.style.width = 100 * now / T.dur + '%';
    if ('mediaSession' in navigator) try { navigator.mediaSession.setPositionState({ duration: T.dur, playbackRate: audio.playbackRate, position: Math.min(now, T.dur) }); } catch { /* not supported */ }
  }
  let shown = null, mech = null;
  /** the mechanism on the screen, one step at a time, in step with the voice */
  async function draw(what) {
    if (!what) { slide.hidden = true; shown = null; return; }
    const key = what.mech + ':' + what.step + ':' + what.arrows;
    if (key === shown) return; shown = key;
    try {
      const [{ Scene }, { loadMech }] = await Promise.all([import('../chem/scene.js'), import('../core/data.js')]);
      if (!mech || mech.id !== what.mech) mech = await loadMech(what.mech);
      if (shown !== key) return;                                        // a later step won the race
      const k = Math.min(what.step, mech.states.length);   // one past the last step: the product, with no arrows
      slide.hidden = false; slide.replaceChildren();
      const sc = new Scene(slide, mech.states[k === 0 ? 0 : k - 1], { compact: true, lpKeep: mech.lpKeep });
      if (what.arrows && mech.steps[k - 1]) mech.steps[k - 1].arrows.forEach(ar => sc.arrow(ar));
    } catch (e) { console.warn('no slide', e); slide.hidden = true; }
  }
  const before = loadState().q;
  /** save what was heard so far, always counted from the state at the start */
  function note() { if (story || !done.size) return; const st = loadState(); for (const x of done) { if (before[x.cq]) st.q[x.cq] = { ...before[x.cq] }; else delete st.q[x.cq]; heard(st, x.cq, marks.get(x)); } saveState(st); }
  function finish() {
    if (r.over) return; r.over = true; audio.pause(); note(); bar.style.width = '100%';
    const seen = story || talk; if (seen && r.i > segs.length * 0.8) { const st = loadState(); const k = story ? story.mech : talk.id; st.story[k] = (st.story[k] || 0) + 1; saveState(st); }
    const look = talk ? [] : story ? [['play.html?m=' + story.mech, L('draw', { name: story.title })]] : [...new Map([...done].sort((x, y) => (marks.get(y) === 'hard') - (marks.get(x) === 'hard')).map(x => [place({ r: x }), x.group]))];
    app.replaceChildren(el('h2', null, L('done')), ...(look.length ? [el('p', null, L('look')), el('div', 'chips', ...look.map(([h, n]) => { const c = el('a', 'chip', n); c.href = h; return c; }))] : []),
      el('div', 'row', button(L('another'), 'btn primary', () => { URL.revokeObjectURL(url); start(); }), Object.assign(el('a', 'btn', t('home')), { href: './' })));
  }
  Object.assign(r, { toggle, back, next, mark, finish, note, T });
  audio.onplay = () => { play.textContent = '⏸'; play.setAttribute('aria-label', L('pauseB')); }; audio.onpause = () => { play.textContent = '▶'; play.setAttribute('aria-label', L('playB')); if (!r.over) note(); };
  audio.ontimeupdate = update; audio.onended = finish;
  if ('mediaSession' in navigator) for (const [n, f] of [['play', () => audio.play()], ['pause', () => audio.pause()], ['previoustrack', back], ['nexttrack', next], ['seekto', d => { audio.currentTime = d.seekTime; update(); }]]) try { navigator.mediaSession.setActionHandler(n, f); } catch { /* not supported */ }
  audio.src = url; audio.defaultPlaybackRate = audio.playbackRate = P.speed; play.setAttribute('aria-label', L('playB')); update(); audio.play().catch(() => {});
}
document.addEventListener('keydown', e => {
  if (!run || run.over || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input,select,textarea,button,a')) return;
  const f = { ' ': run.toggle, ArrowLeft: run.back, ArrowRight: run.next }[e.key]; if (f) { e.preventDefault(); f(); }
});
addEventListener('pagehide', () => { if (run && !run.over) run.note(); });
window.reportContext = () => (run ? 'listen: ' + $('.lq')?.textContent : 'listen');
window.__listen = () => ({ run, audio });
Promise.all(['listen', 'listen-music'].map(f => fetch(`data/${f}.json`).then(r => r.json()))).then(([d, m]) => { D = addSignal({ ...d, music: m }); start(); }).catch(() => app.replaceChildren(el('p', 'bad', L('failed'))));
