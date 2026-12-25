// Item kind -> how to show it. To add a game type: write games/<name>.js and add a case here and in core/items.js.
import { runDraw } from './draw.js';
import { runChoice } from './choice.js';
import { runOrder } from './order.js';
import { runSpot } from './spot.js';
import { spotCases } from '../core/items.js';
import { optionCount } from '../core/elo.js';
import { shuffle } from '../core/dom.js';
import { t } from '../strings.js';
import { loadMech } from '../core/data.js';

let pics = null;                         // reagent structures: fetched the first time a reagent question needs one
const reagentPics = () => (pics ||= fetch(new URL('../../data/reagent-pics.json', import.meta.url)).then(r => r.json()).catch(() => ({})));

function pickOptions(right, wrongs, n) { return [right, ...shuffle(wrongs).slice(0, n - 1)]; }

export async function play(host, entry, D, fadeLevel) {
  const it = entry.item;
  if (it.gen) return (await import('../subjects/games.js')).play(host, it);      // analytical chemistry and other subjects
  if (it.kind === 'draw') {
    const m = await loadMech(it.mech);
    const level = entry.mode === 'learn' ? 0 : entry.level ?? fadeLevel;
    const r = await runDraw(host, m, { level, note: entry.testOut ? t('testOut') : '' });
    return { ...r, level, learn: entry.mode === 'learn' };
  }
  if (it.kind === 'product') {
    const m = await loadMech(it.mech), P = m.product;
    const opts = P.options.map(o => ({ scene: o.s, ok: o.ok, say: o.say, name: o.name }));
    const n = optionCount(it, opts.length);
    return runChoice(host, { kicker: t('productQ'), prompt: P.q, pic: m.states[0], cond: m.conditions,
      options: pickOptions(opts.find(o => o.ok), opts.filter(o => !o.ok), Math.max(2, n)) });
  }
  if (it.kind === 'order') return runOrder(host, await loadMech(it.mech));
  if (it.kind === 'spot') {
    const m = await loadMech(it.mech), cases = spotCases(m);
    return runSpot(host, m, cases[Math.floor(Math.random() * cases.length)]);
  }
  if (it.kind === 'back') return (await import('./back.js')).runBack(host, it, D);
  if (it.kind === 'same') return (await import('./same.js')).runSame(host, it, D);
  if (it.kind === 'doubt') return (await import('./doubt.js')).runDoubt(host, it);
  const R = D.reagents;
  if (it.kind === 'whatif') {
    const w = it.w, opts = w.options.map((o, k) => ({ text: o, ok: k === w.answer }));
    return runChoice(host, { kicker: t('whatifQ'), big: w.base, prompt: w.change,
      options: pickOptions(opts.find(o => o.ok), opts.filter(o => !o.ok), Math.max(2, optionCount(it, opts.length))),
      explain: w.explain, source: w.source, link: w.mech && `play.html?m=${w.mech}` });
  }
  if (it.kind === 'nameFn' || it.kind === 'namePick') {
    const N = R.names, nr = N.find(x => x.id === it.name);
    const n = optionCount(it, 4);
    const pool = shuffle(N.filter(x => x.id !== nr.id)).slice(0, n - 1);
    const more = nr.mech ? t('nameMech') : '';
    if (it.kind === 'nameFn')
      return runChoice(host, { kicker: t('nameFn'), big: nr.name, prompt: '', options: [{ text: nr.does, ok: true }, ...pool.map(x => ({ text: x.does, say: t('thatIs', { x: x.name }) }))], explain: more, link: nr.mech && `play.html?m=${nr.mech}` });
    return runChoice(host, { kicker: t('namePick'), prompt: nr.does, options: [{ text: nr.name, ok: true }, ...pool.map(x => ({ text: x.name, say: `${x.name}: ${x.does}.` }))], explain: more, link: nr.mech && `play.html?m=${nr.mech}` });
  }
  if (it.kind === 'pkaValue' || it.kind === 'pkaBase') {
    const A = D.pka.acids, a = A.find(x => x.id === it.acid);
    const fmt = v => '≈ ' + String(v).replace('-', '−');
    if (it.kind === 'pkaValue') {
      const n = optionCount(it, 4), picks = [];
      for (const x of shuffle(A)) if (picks.length < n - 1 && [a, ...picks].every(y => Math.abs(y.pka - x.pka) >= 4)) picks.push(x);
      return runChoice(host, { kicker: t('pkaValue'), big: a.acid, prompt: t('pkaValueQ'),
        options: [{ text: fmt(a.pka), ok: true }, ...picks.map(x => ({ text: fmt(x.pka), say: t('pkaThatIs', { acid: x.acid }) }))],
        explain: t('pkaExplain', { acid: a.acid, pka: fmt(a.pka), base: a.base }) });
    }
    const bases = A.filter(x => x.isBase && x.id !== a.id && Math.abs(x.pka - a.pka) >= 3);
    const b = bases[Math.floor(Math.random() * bases.length)];
    const yes = b.pka > a.pka;
    return runChoice(host, { kicker: t('pkaBase'), prompt: t('pkaBaseQ', { base: b.base, acid: a.acid }),
      options: [{ text: t('pkaYes'), ok: yes }, { text: t('pkaNo'), ok: !yes }],
      explain: t(yes ? 'pkaBaseYes' : 'pkaBaseNo', { acid: a.acid, pa: fmt(a.pka), cacid: b.acid, pb: fmt(b.pka), base: b.base }) });
  }
  if (it.kind === 'reagentFn' || it.kind === 'reagentPick' || it.kind === 'reagentSee') {
    const r = R.reagents.find(x => x.id === it.reagent);
    const P = r.pic ? await reagentPics() : {};
    const same = R.reagents.filter(x => x.id !== r.id && x.cat === r.cat), other = R.reagents.filter(x => x.id !== r.id && x.cat !== r.cat);
    const n = optionCount(it, 4);
    const pool = [...shuffle(same).slice(0, n - 1), ...shuffle(other)].slice(0, n - 1);   // same category first = harder
    if (it.kind === 'reagentFn')
      return runChoice(host, { kicker: t('reagentFn'), big: r.name, pic: P[r.id], prompt: '', options: [{ text: r.does, ok: true }, ...pool.map(x => ({ text: x.does, say: t('thatIs', { x: x.name }) }))], explain: r.note });
    if (it.kind === 'reagentSee')           // structure only: which reagent is this?
      return runChoice(host, { kicker: t('reagentSee'), pic: P[r.id], prompt: t('reagentSeeQ'), options: [{ text: r.name, ok: true }, ...pool.map(x => ({ text: x.name, say: `${x.name}: ${x.does.toLowerCase()}.` }))], explain: `${r.name}: ${r.does.toLowerCase()}. ${r.note || ''}` });
    return runChoice(host, { kicker: t('reagentPick'), prompt: r.does, options: [{ text: r.name, ok: true }, ...pool.map(x => ({ text: x.name, say: `${x.name}: ${x.does.toLowerCase()}.` }))], explain: r.note, after: P[r.id] });
  }
  if (it.kind === 'question') {
    const q = it.q;
    const opts = q.options.map((o, k) => ({ text: o, ok: k === q.answer }));
    const n = Math.max(2, optionCount(it, opts.length));
    const plotEl = q.plot ? (await import('../subjects/plot.js')).hammett(q.plot) : null;
    return runChoice(host, { kicker: t(`cats.${q.cat}`, {}, R.categories[q.cat] || ''), prompt: q.q, plotEl, cond: q.hint, source: q.source, options: pickOptions(opts.find(o => o.ok), opts.filter(o => !o.ok), n), explain: q.explain });
  }
  throw new Error('unknown item kind ' + it.kind);
}
