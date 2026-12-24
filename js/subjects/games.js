// The question types: choice (the live game's own engine), tap on the curve, and tune (a slider that changes the experiment).
import { el, button } from '../core/dom.js';
import { runChoice } from '../games/choice.js';
import { confidenceRow, finish, askSure, proceed } from '../games/confirm.js';
import { plot, program, volt } from './plot.js';
import { t } from '../strings.js';
import { cv, dpv, peaks } from './sim.js';

const box = svg => { const b = el('div', 'stage-mol'); b.append(svg); return b; };
export const speed = v => (v < 1 ? v.toFixed(v < 0.1 ? 3 : 2) : v < 10 ? v.toFixed(1) : Math.round(v)) + ' V/s';

export function play(host, item) {
  const q = item.gen();
  if (item.kind === 'tap') return runTap(host, q);
  if (item.kind === 'tune') return runTune(host, q);
  if (q.play) return q.play(host, q);                   // a question type of its own (drawn.js)
  const done = runChoice(host, { kicker: q.kicker || '', big: q.big, prompt: q.prompt, cond: q.cond, options: q.options, explain: q.explain });
  if (q.fig) host.querySelector('.q').after(box(q.fig.pic ? q.fig.pic() : plot(q.fig.curves, q.fig.opts).svg));
  return done;
}

function runTap(host, q) {
  return new Promise(resolve => {
    const fmt = q.fmt || volt, c = q.curves[0], P = plot(q.curves, { ylab: q.ylab, ...q.opts }), read = el('p', 'meta center', t(q.snap ? 'tapCurve' : 'tapLine'));
    const fb = el('div', 'say'); fb.setAttribute('aria-live', 'polite');
    let at = null, k = null, m = null, over = false;
    const conf = confidenceRow(submit), go = button(t('check'), 'btn primary', () => submit(2)), goRow = el('div', 'row mid dock', go); goRow.hidden = true;
    const put = () => { m?.remove(); m = P.mark(at.E, q.snap ? at.i : null, '', 'mine'); read.textContent = (q.fmt ? '' : 'E = ') + fmt(at.E); P.svg.setAttribute('aria-valuetext', fmt(at.E) + (q.snap ? `, height ${at.i.toFixed(1)}` : '')); if (askSure()) conf.hidden = false; else goRow.hidden = false; };
    const snap = p => { let b = 1e9; for (let j = 0; j < c.E.length; j++) { const d = (P.X(c.E[j]) - p.x) ** 2 + (P.Y(c.i[j]) - p.y) ** 2; if (d < b) { b = d; k = j; } } at = { E: c.E[k], i: c.i[k] }; };
    const move = ev => { if (over) return; const p = P.at(ev); if (q.snap) snap(p); else at = { E: p.E }; put(); };
    let down = false;
    P.svg.classList.add('tappable'); P.svg.setAttribute('tabindex', '0'); P.svg.setAttribute('role', 'slider'); P.svg.setAttribute('aria-label', t('tapPos'));
    P.svg.addEventListener('pointerdown', ev => { down = true; P.svg.setPointerCapture(ev.pointerId); move(ev); });
    P.svg.addEventListener('pointermove', ev => { if (down) move(ev); });
    for (const n of ['pointerup', 'pointercancel']) P.svg.addEventListener(n, () => { down = false; });
    P.svg.addEventListener('keydown', ev => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (!d || over) return; ev.preventDefault();
      if (q.snap) { k = Math.max(0, Math.min(c.E.length - 1, (k ?? 0) + d * Math.round(c.E.length / 140))); at = { E: c.E[k], i: c.i[k] }; } else at = { E: Math.max(P.x0, Math.min(P.x1, (at?.E ?? (P.x0 + P.x1) / 2) + d * (q.step || 0.005))) };
      put();
    });
    host.replaceChildren(el('h2', 'q', q.prompt), box(P.svg), read, conf, goRow, fb);
    function submit(cf) {
      over = true; conf.hidden = true; goRow.hidden = true;
      const G = q.goal, gE = G.E ?? c.E[G.k], gi = G.k != null ? c.i[G.k] : null;
      const ok = Math.abs(at.E - gE) <= G.tolE && (gi == null || (at.i - gi) ** 2 < (0.25 * (Math.max(...c.i) - Math.min(...c.i))) ** 2);
      for (const x of q.marksAfter || []) P.mark(x.E, x.i, x.text, '', x.i < 0, x.side);
      if (ok) m.remove(); else m.classList.add('miss');
      P.mark(gE, gi, '✓ ' + fmt(gE), 'good', gi != null && gi < 0, gi == null ? 'l' : '');
      finish(fb, ok, cf, [(ok ? '' : q.near?.(at) || '') + q.explain], resolve);
    }
  });
}

function slider(label, lo, hi, val, fmt, on, lin) {        // logarithmic unless lin is a step size
  const to = lin ? v => v : Math.log10, from = lin ? v => +v : v => 10 ** v;
  const out = el('b', null, fmt(val)), i = el('input'); i.type = 'range'; i.min = to(lo); i.max = to(hi); i.step = lin || 0.02; i.value = to(val); i.setAttribute('aria-valuetext', fmt(val));
  i.oninput = () => { const v = from(i.value); out.textContent = fmt(v); i.setAttribute('aria-valuetext', fmt(v)); on(v); };
  const l = el('label', 'sl', el('span', null, label + ' ', out), i); l.input = i; return l;
}

function runTune(host, q) {
  return new Promise(resolve => {
    const pic = box(''), read = el('p', 'read center'), fb = el('div', 'say'); fb.setAttribute('aria-live', 'polite');
    let v = q.start, r, tries = 0;
    // current is divided by √v so the curves stay in the frame and only the shape changes
    const norm = (c, v) => ({ ...c, i: c.i.map(x => x / Math.sqrt(v)) });
    const draw = () => { r = q.run(v); pic.replaceChildren(r.pic ? r.pic() : (r.curves ? plot(r.curves, r.opts).svg : plot([norm(r.curve, v)], { ref: r.ref && norm(r.ref, v), ylab: 'i / √v', yr: [-60, 75] }).svg)); read.textContent = r.read; };
    const sl = slider(q.label || t('labRate'), q.lo, q.hi, v, q.fmt || speed, x => { v = x; draw(); }, q.lin && q.step);
    const go = button(t('check'), 'btn primary', () => {
      if (!r.ok) { tries++; fb.replaceChildren(el('p', 'bad', tries === 1 ? t('tuneAgain') : `${t('tuneNot')} ${q.explain}`)); return; }
      goRow.hidden = true; sl.input.disabled = true;
      fb.replaceChildren(el('p', 'ok', el('b', null, t('right') + '. '), q.explain)); proceed(fb, true, () => resolve({ correct: tries === 0, conf: 2 }));
    });
    const goRow = el('div', 'row mid dock', go);
    host.replaceChildren(el('h2', 'q', q.prompt), pic, read, ...(q.note ? [el('p', 'meta center', q.note)] : []), sl, goRow, fb); draw();
  });
}

export function lesson(host, c) {
  return new Promise(resolve => {
    const L = c.lesson(), go = button(t('tryIt'), 'btn primary', resolve);
    host.replaceChildren(el('p', 'meta', el('span', 'tag', t('tier.' + c.level))), el('h2', null, c.name), ...(L.prog ? [box(program(L.prog))] : []), box(L.pic ? L.pic() : plot(L.curves, L.opts).svg), ...(L.legend ? [el('p', 'meta center', L.legend)] : []), ...L.text.map(x => el('p', null, x)), el('div', 'row dock', go));
    go.focus({ preventScroll: true });
  });
}

/** free play: change the experiment and see the voltammogram */
export function lab(host) {
  const S = { v: 0.1, k0: 1, kc: 0.001, pulse: 0.05 }; let mode = 'cv';
  const pic = box(''), read = el('p', 'read center'), ctl = el('div'), tabs = el('div', 'row mid');
  const draw = () => {
    if (mode === 'cv') { const c = cv({ E0: 0.2, v: S.v, k0: S.k0, kc: S.kc, half: 0.5 }), { p, r } = peaks(c), back = -Math.min(...c.i.slice(c.turn)) > 0.03 * c.i[p];
      pic.replaceChildren(plot([c]).svg); read.textContent = t('labPeak', { i: c.i[p].toFixed(1) }) + ' ' + (back && r < c.E.length - 5 ? t('labSep', { d: Math.round(1000 * (c.E[p] - c.E[r])) }) : t('labNoReturn')); }
    else { const c = dpv({ species: [{ E0: 0.2 }, { E0: 0.35, c: 0.6 }], pulse: S.pulse, from: -0.1, to: 0.65 }), n = c.i.filter((x, k) => k && k < c.i.length - 1 && x > c.i[k - 1] && x >= c.i[k + 1]).length;
      pic.replaceChildren(plot([c], { ylab: 'Δi / µA' }).svg); read.textContent = t(n > 1 ? 'labTwo' : 'labMerged'); }
  };
  const show = m => { mode = m; tabs.querySelectorAll('button').forEach(b => { b.classList.toggle('primary', b.dataset.m === m); b.setAttribute('aria-pressed', b.dataset.m === m); });
    const sci = v => v.toPrecision(2).replace(/e([+-])(\d+)/, (_, a, b) => '×10' + (a === '-' ? '⁻' : '') + [...b].map(d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join(''));
    ctl.replaceChildren(...(m === 'cv' ? [slider(t('labRate'), 0.01, 100, S.v, speed, v => { S.v = v; draw(); }), slider(t('labK0'), 1e-5, 1, S.k0, v => sci(v) + ' cm/s', v => { S.k0 = v; draw(); }), slider(t('labKc'), 1e-3, 100, S.kc, v => sci(v) + ' s⁻¹', v => { S.kc = v; draw(); })]
      : [slider(t('labPulse'), 0.005, 0.2, S.pulse, v => Math.round(v * 1000) + ' mV', v => { S.pulse = v; draw(); }), el('p', 'meta', t('labPulseSub'))])); draw(); };
  for (const [m, n] of [['cv', 'CV'], ['dpv', 'DPV']]) { const b = button(n, 'btn', () => show(m)); b.dataset.m = m; tabs.append(b); }
  host.replaceChildren(el('h2', null, t('lab')), el('p', 'meta', t('labSub')), tabs, pic, read, ctl); show('cv');
}
