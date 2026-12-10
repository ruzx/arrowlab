// Item kind -> how to show it. To add a game type: write games/<name>.js and add a case here and in core/items.js.
import { runDraw } from './draw.js';
import { runChoice } from './choice.js';
import { optionCount } from '../core/elo.js';
import { shuffle } from '../core/dom.js';
import { t } from '../strings.js';

function pickOptions(right, wrongs, n) { return [right, ...shuffle(wrongs).slice(0, n - 1)]; }

export async function play(host, entry, D, fadeLevel) {
  const it = entry.item;
  if (it.kind === 'draw') {
    const m = D.byId.get(it.mech);
    const level = entry.mode === 'learn' ? 0 : entry.level ?? fadeLevel;
    const r = await runDraw(host, m, { level });
    return { ...r, level, learn: entry.mode === 'learn' };
  }
  if (it.kind === 'product') {
    const m = D.byId.get(it.mech), P = m.product;
    const opts = P.options.map(o => ({ scene: o.s, ok: o.ok, say: o.say, name: o.name }));
    const n = optionCount(it, opts.length);
    return runChoice(host, { kicker: t('productQ'), prompt: P.q, pic: m.states[0], cond: m.conditions,
      options: pickOptions(opts.find(o => o.ok), opts.filter(o => !o.ok), Math.max(2, n)) });
  }
  const R = D.reagents;
  if (it.kind === 'reagentFn' || it.kind === 'reagentPick') {
    const r = R.reagents.find(x => x.id === it.reagent);
    const same = R.reagents.filter(x => x.id !== r.id && x.cat === r.cat), other = R.reagents.filter(x => x.id !== r.id && x.cat !== r.cat);
    const n = optionCount(it, 4);
    const pool = [...shuffle(same).slice(0, n - 1), ...shuffle(other)].slice(0, n - 1);   // same category first = harder
    if (it.kind === 'reagentFn')
      return runChoice(host, { kicker: t('reagentFn'), big: r.name, prompt: '', options: [{ text: r.does, ok: true }, ...pool.map(x => ({ text: x.does, say: `That is ${x.name}.` }))], explain: r.note });
    return runChoice(host, { kicker: t('reagentPick'), prompt: r.does, options: [{ text: r.name, ok: true }, ...pool.map(x => ({ text: x.name, say: `${x.name}: ${x.does.toLowerCase()}.` }))], explain: r.note });
  }
  if (it.kind === 'question') {
    const q = it.q;
    const opts = q.options.map((o, k) => ({ text: o, ok: k === q.answer }));
    const n = Math.max(2, optionCount(it, opts.length));
    return runChoice(host, { kicker: R.categories[q.cat] || '', prompt: q.q, options: pickOptions(opts.find(o => o.ok), opts.filter(o => !o.ok), n), explain: q.explain });
  }
  throw new Error('unknown item kind ' + it.kind);
}
