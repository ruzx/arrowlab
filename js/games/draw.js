// "Draw the arrows": worked example with fading (Renkl & Atkinson). Level 0 shows every step; level 1 leaves the
// last step to the student, level 2 the last two, level 3 everything. Each tap pair is checked as an electron move.
import { Scene } from '../chem/scene.js';
import { fromTaps, check, diagnose, remaining, newCharges } from '../chem/arrows.js';
import { el, button, shuffle, wait, reveal } from '../core/dom.js';
import { t } from '../strings.js';
import { arrowList } from './arrowlist.js';
import { view3d } from '../chem/view3d.js';
import { broken, inverts } from '../chem/react.js';
import { hasEffects, soundOn, setSound, landed, broke, flipped } from '../core/sound.js';

export function runDraw(host, mech, { level = 0, note = '' } = {}) {
  return new Promise(async resolve => {
    const n = mech.steps.length;
    const from = level === 0 ? n : level >= 3 ? 0 : Math.max(0, n - level);
    const res = { errors: 0, hints: 0, given: 0, steps: n - from };
    host.replaceChildren();
    const head = el('div', 'task-head');
    const title = el('h2', null, mech.title);
    const meta = el('p', 'meta');
    head.append(title, meta);
    const fx = hasEffects(mech.id);         // sounds and glowing bonds: a first try in a few lessons
    if (fx) head.append(soundButton());
    const lands = (sc, a, k) => { if (fx) { sc.glow(a); landed(k); } };
    const ends = (sc, step, state) => { const lost = fx ? broken(state, step.arrows) : []; if (lost.length) { sc.leave(lost); broke(); } };
    if (note) head.append(el('p', 'meta small testout', note));
    const stage = el('div', 'stage-mol');
    const say = el('div', 'say', ''); say.setAttribute('aria-live', 'polite');
    const tools = el('div', 'row tools dock');
    host.append(head, stage, say, tools);

    let told = false;                       // what the arrow numbers mean is said once per mechanism
    for (let i = 0; i < n; i++) {
      const step = mech.steps[i], state = mech.states[i];
      const mine = i >= from;
      meta.replaceChildren(el('span', 'tag' + (mine ? ' tag-you' : ''), mine ? t('yourTurn') : t('worked')), ' ',
        t('stepOf', { k: i + 1, n }), ' · ', el('b', null, step.title),
        i === 0 && mech.conditions ? el('span', 'cond', ' · ' + mech.conditions) : '');
      const sc = new Scene(stage, state, { interactive: mine, lpKeep: mech.lpKeep });
      stage.firstChild?.classList.add('fade-in');
      if (fx && i && inverts(mech.states[i - 1], mech.steps[i - 1].arrows) !== null) flipped();
      const drawn = mine ? await solve(sc, step, state, i) : await show(sc, step, state), numbered = sc.number(drawn);
      say.replaceChildren(el('p', null, step.explain), ...(numbered && !told ? [el('p', 'meta', t('arrowOrder'))] : []), arrowList(sc, drawn, state));
      told ||= numbered;
      if (step.why && level === 0) await why(step.why);
      if (mine && step.charge !== false && level >= 1) await chargeQ(i);
      tools.replaceChildren();
      await next(i === n - 1 ? t('continue') : t('next'));
    }
    // final structure
    if (fx && inverts(mech.states[n - 1], mech.steps[n - 1].arrows) !== null) flipped();
    meta.replaceChildren(el('b', null, t('mechDone')));
    new Scene(stage, mech.states[n], { lpKeep: mech.lpKeep });
    stage.firstChild?.classList.add('fade-in');
    say.replaceChildren(el('p', null, mech.summary || ''), mech.states[n].label ? el('p', 'meta', mech.states[n].label) : '');
    const map = el('details', 'more', el('summary', null, t('mapShow')));       // the whole mechanism at a glance, made when opened
    map.addEventListener('toggle', async () => {
      if (!map.open || map.made) return; map.made = true;
      const { overview } = await import('./overview.js'), o = overview(mech, stage, worked); map.append(o.list); o.draw();
    });
    say.append(map);
    if (mech.evidence) say.append(evidence(mech.evidence));
    if (mech.path3d) view3d(say, mech.path3d);
    if (mech.video) {                       // the same reaction animated on Arrow by Arrow (same site, /mechanisms/)
      const v = el('a', 'textlink', '▶ ' + t('watchVideo')); v.href = '../mechanisms/' + mech.video + '/';
      say.append(el('p', null, v));
    }
    await next(t('continue'));
    res.correct = res.errors === 0 && res.given === 0 && res.hints <= 1;
    resolve(res);

    function next(label) {
      return new Promise(r => { tools.replaceChildren(button(label, 'btn primary', () => r())); tools.querySelector('button').focus({ preventScroll: true }); reveal(say); });
    }

    async function show(sc, step, state) {
      say.replaceChildren(el('p', 'meta', t('watch')));
      tools.replaceChildren();
      return worked(sc, step, state);
    }

    async function worked(sc, step, state) {
      const drawn = [];
      for (const a of step.arrows) {
        const one = sc.arrow(a, 'arrow given'), { path } = one; drawn.push(one);
        const L = path.getTotalLength?.() || 200;
        path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
        path.getBoundingClientRect();
        path.style.transition = 'stroke-dashoffset .7s ease'; path.style.strokeDashoffset = 0;
        await wait(700); lands(sc, a, drawn.length - 1); await wait(100);
      }
      if (state) ends(sc, step, state);
      return drawn;
    }

    function solve(sc, step, state, i) {
      return new Promise(done => {
        const placed = [], drawn = [];
        let start = null, starts = [], hintLevel = 0;
        const prompt = () => say.replaceChildren(el('p', 'meta', start ? t('drawTap2') : t('drawTap1')));
        prompt();
        const hintBtn = button(t('hint'), 'btn hintbtn', () => {
          hintLevel++; res.hints++;
          const nextA = remaining(step, placed)[0];
          if (hintLevel === 1) say.replaceChildren(el('p', 'hint', step.hint || t('feedback.notThis')));
          else if (hintLevel === 2 && nextA) { sc.mark(nextA.s[0] === 'lp' ? { t: 'atom', a: nextA.s[1] } : { t: 'bond', a: nextA.s[1], b: nextA.s[2] }); say.replaceChildren(el('p', 'hint', t('hint2'))); }
          else if (nextA) { placed.push(nextA); res.given++; drawn.push(sc.arrow(nextA, 'arrow given')); finish(nextA); }
          hintBtn.textContent = hintLevel === 1 ? t('hint2') : t('hint3');
        });
        tools.replaceChildren(hintBtn);
        const finish = a => {
          sc.mark(null); start = null; lands(sc, a, placed.length - 1);
          if (!remaining(step, placed).length) { sc.svg.classList.remove('interactive'); ends(sc, step, state); say.replaceChildren(el('p', 'ok', t('stepDone'))); setTimeout(() => done(drawn), 450); }
          else { say.replaceChildren(el('p', 'ok', t('moreArrows', { n: remaining(step, placed).length }))); hintLevel = 0; hintBtn.textContent = t('hint'); }
        };
        sc.onTap((tap, alts) => {
          if (!remaining(step, placed).length) return;
          if (!start) {
            start = tap; starts = [tap, ...alts]; sc.mark(tap.t === 'lp' ? { t: 'atom', a: tap.a } : tap); prompt(); return;
          }
          // a finger that lands between two targets gets the benefit of the doubt
          for (const s of starts) for (const e of [tap, ...alts]) {
            const r = fromTaps(s, e.t === 'lp' ? { t: 'atom', a: e.a } : e, state, step.arrows.some(a => a.h)), c = r.cands && check(step, placed, r.cands);
            if (c?.ok) { placed.push(c.arrow); drawn.push(sc.arrow(c.arrow, 'arrow ok')); finish(c.arrow); return; }
          }
          if ((tap.t === 'bond') === (start.t === 'bond') && tap.a === start.a && tap.b === start.b) { start = null; sc.mark(null); prompt(); return; }
          const end = tap.t === 'lp' ? { t: 'atom', a: tap.a } : tap;
          const r = fromTaps(start, end, state, step.arrows.some(a => a.h));
          if (r.err) { res.errors++; feedback({ kind: r.err }); return; }
          const c = check(step, placed, r.cands);
          if (c.already) { feedback({ kind: 'already' }, false); return; }
          res.errors++;
          const d = diagnose(step, placed, r.cands, start, state);
          const ghost = sc.arrow(r.cands[0], 'arrow bad');
          setTimeout(() => ghost.g.remove(), 1400);
          feedback(d);
        }, () => (start ? 'end' : 'start'));
        function feedback(d, isErr = true) {
          const el2 = state.atoms.find(a => a.i === d.atom);
          const msg = d.say || t('feedback.' + d.kind, { el: el2 ? el2.el : '' });
          say.replaceChildren(el('p', isErr ? 'bad' : 'meta', msg));
          start = null; sc.mark(null);
        }
      });
    }

    function why(q) {
      return new Promise(r => {
        const box = el('div', 'why');
        box.append(el('p', 'meta', t('why')), el('p', 'q', q.q));
        const opts = shuffle(q.options.map((o, k) => ({ o, ok: k === q.answer })));
        const list = el('div', 'opts');
        opts.forEach(({ o, ok }) => list.append(button(o, 'opt', ev => {
          list.querySelectorAll('button').forEach(b => { b.disabled = true; });
          ev.currentTarget.classList.add(ok ? 'is-ok' : 'is-bad');
          if (!ok) [...list.children][opts.findIndex(x => x.ok)].classList.add('is-ok');
          box.append(el('p', ok ? 'ok' : 'bad', (ok ? t('right') : t('wrong')) + '. ' + q.explain));
          reveal(box); r();
        })));
        box.append(list);
        say.append(box); reveal(box);
      });
    }

    function chargeQ(i) {
      const ch = newCharges(mech.states[i], mech.states[i + 1]);
      if (!ch.length) return Promise.resolve();
      const target = ch[Math.floor(Math.random() * ch.length)];
      return new Promise(r => {
        const sc = new Scene(stage, mech.states[i + 1], { interactive: true, showCharges: false, lpKeep: mech.lpKeep });
        say.append(el('p', 'q', t('chargeQ', { sign: target.c > 0 ? t('plus') : t('minus') })));
        sc.onTap(tap => {
          if (tap.t === 'bond') return;
          const ok = tap.a === target.i;
          if (!ok) res.errors++;
          new Scene(stage, mech.states[i + 1], { lpKeep: mech.lpKeep });
          stage.querySelector(`.atom[data-i="${target.i}"]`)?.classList.add('sel');
          say.append(el('p', ok ? 'ok' : 'bad', ok ? t('chargeRight') : t('chargeWrong')));
          r();
        }, () => 'atom');
      });
    }
  });
}

function soundButton() {
  const b = button('', 'btn ghost sndbtn', () => { setSound(!soundOn()); show(); if (soundOn()) landed(2); });
  const show = () => { b.textContent = soundOn() ? '🔊' : '🔇'; b.setAttribute('aria-label', t('sounds')); b.title = t('sounds'); b.setAttribute('aria-pressed', soundOn()); };
  show(); return b;
}

// "How do we know?": a classic experiment behind the mechanism. The student predicts first, then opens the data.
// Nothing is scored here.
function evidence(E) {
  const box = el('details', 'evidence');
  const data = el('div', 'ev-data');
  data.hidden = true;
  const tb = el('table', 'ev-table', ...E.data.map(([a, b]) => el('tr', null, el('td', null, a), el('td', null, b))));
  data.append(tb, el('p', 'meta small', E.detail), el('p', null, E.meaning), el('p', 'meta small', E.source));
  const show = button(t('evShow'), 'btn ghost', () => { data.hidden = false; show.remove(); });
  box.append(el('summary', null, t('evHow') + ' ' + E.question), el('p', null, el('b', null, t('evPredict') + ' '), E.predict), show, data);
  return box;
}
