// node --test tests/   (Node 18+). Runs over EVERY mechanism in data/mechanisms.json, so new ones are tested automatically.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fromTaps, check, diagnose, remaining, same, octetProblem } from '../js/chem/arrows.js';

const D = JSON.parse(readFileSync(new URL('../data/mechanisms.json', import.meta.url)));
const tapsFor = ar => [
  ar.s[0] === 'lp' ? { t: 'lp', a: ar.s[1] } : { t: 'bond', a: ar.s[1], b: ar.s[2] },
  ar.to[0] === 'atom' ? { t: 'atom', a: ar.to[1] } : { t: 'bond', a: ar.to[1], b: ar.to[2] },
];
const perms = a => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p])));

for (const m of D.mechanisms) {
  test(`${m.id}: every step can be drawn by tapping, in any arrow order`, () => {
    m.steps.forEach((st, i) => {
      for (const order of perms(st.arrows)) {
        const placed = [];
        order.forEach((ar, k) => {
          const [s, e] = tapsFor(ar);
          const r = fromTaps(s, e, m.states[i], st.arrows.some(a => a.h));
          assert.ok(r.cands, `${m.id} step ${i + 1}: taps for arrow ${k + 1} rejected (${r.err})`);
          const c = check(st, placed, r.cands);
          assert.ok(c.ok, `${m.id} step ${i + 1}: arrow ${JSON.stringify(ar)} not accepted`);
          placed.push(c.arrow);
          assert.equal(c.done, k === order.length - 1);
        });
        assert.equal(remaining(st, placed).length, 0);
      }
    });
  });
  test(`${m.id}: reversed lone-pair arrows are called backwards, wrong arrows are refused`, () => {
    m.steps.forEach((st, i) => {
      for (const ar of st.arrows.filter(a => a.s[0] === 'lp' && a.d[0] === 'b')) {
        const nu = ar.s[1], el = ar.d[1] === nu ? ar.d[2] : ar.d[1];
        if (st.arrows.some(q => q.h && q.s[0] === 'lp' && q.s[1] === el && same({ ...q, s: ar.s }, ar))) continue;   // two radicals pair up: both directions are right
        const at = m.states[i].atoms.find(a => a.i === el);
        const r = fromTaps({ t: 'atom', a: el }, { t: 'atom', a: nu }, m.states[i]);
        if (r.err) { assert.equal(r.err, 'noElectrons'); continue; }       // the electrophile has no lone pair at all
        assert.ok(!check(st, [], r.cands).ok);
        const d = diagnose(st, [], r.cands, { t: 'atom', a: el }, m.states[i]);
        assert.ok(['backwards', 'octet', 'custom', 'from_h', 'electronRich'].includes(d.kind) || d.say, `${m.id}: got ${d.kind}`);
        assert.ok(at);
      }
      for (const w of st.wrong || []) for (const ar of w.arrows) {
        if (st.arrows.some(q => same(q, ar))) assert.fail(`${m.id} step ${i + 1}: a "wrong" arrow is also a right one`);
      }
    });
  });
}

test('an arrow can never start at H+ or a carbocation', () => {
  const st = D.mechanisms.find(m => m.id === 'sn1').states[1];
  const cplus = st.atoms.find(a => a.c === 1 && a.el === 'C');
  assert.equal(fromTaps({ t: 'atom', a: cplus.i }, { t: 'atom', a: 1 }, st).err, 'noElectrons');
});

test('five bonds to carbon are detected', () => {
  const m = D.mechanisms.find(x => x.id === 'sn2');
  const ar = m.steps[0].arrows.find(a => a.s[0] === 'lp');
  assert.ok(octetProblem(m.states[0], [ar]));          // attack alone overloads carbon...
  assert.equal(octetProblem(m.states[0], m.steps[0].arrows), null);   // ...unless C–Br breaks too
});

test('sodium hands one electron over without making a bond', () => {
  const m = D.mechanisms.find(x => x.id === 'birch'), step = m.steps[0], na = m.states[0].atoms.find(a => a.el === 'Na');
  const jump = step.arrows.find(a => a.s[1] === na.i && a.d[0] === 'lp');
  assert.ok(jump && jump.h === 1);
  const r = fromTaps({ t: 'lp', a: na.i }, { t: 'atom', a: jump.d[1] }, m.states[0], true);
  assert.ok(check(step, [], r.cands).ok);
});

test('palladium goes into a bond and comes back with ten d electrons', () => {
  const m = D.mechanisms.find(x => x.id === 'suzuki'), pd = s => s.atoms.find(a => a.el === 'Pd');
  assert.equal(pd(m.states[0]).lp, 5);
  assert.equal(pd(m.states[1]).lp, 4);
  assert.equal(pd(m.states.at(-1)).lp, 5);
  assert.ok(!m.states.some(s => pd(s)?.c));
});

test('samarium(II) always carries one electron to give, samarium(III) none', () => {
  for (const id of ['smi2_pinacol', 'smi2_lactone']) {
    const m = D.mechanisms.find(x => x.id === id);
    for (const s of m.states) for (const a of s.atoms.filter(a => a.el === 'Sm')) {
      const bonds = s.bonds.filter(b => b.a === a.i || b.b === a.i).length;
      assert.equal(!!a.rad, bonds === 2 && !a.c, `${id}: Sm${a.i}`);
    }
  }
});

test('arrow numbers follow the electrons', async () => {
  const { flow } = await import('../js/chem/arrows.js');
  assert.deepEqual(flow([{ s: ['lp', 9], d: ['b', 1, 9] }, { s: ['b', 1, 2], d: ['lp', 2] }]), [0, 1], 'attack, then the leaving group');
  assert.deepEqual(flow([{ s: ['b', 1, 2], d: ['lp', 2] }, { s: ['lp', 9], d: ['b', 1, 9] }]), [1, 0], 'written the other way round');
  assert.equal(flow([{ s: ['lp', 9], d: ['b', 1, 9] }]), null, 'one arrow needs no number');
  assert.equal(flow([{ s: ['b', 1, 2], d: ['lp', 1], h: 1 }, { s: ['b', 1, 2], d: ['lp', 2], h: 1 }]), null, 'single electrons');
  assert.equal(flow([{ s: ['lp', 1], d: ['b', 1, 2] }, { s: ['lp', 5], d: ['b', 5, 6] }]), null, 'two separate movements');
  assert.deepEqual(flow([{ s: ['b', 1, 2], d: ['b', 2, 3] }, { s: ['b', 3, 4], d: ['b', 4, 5] }, { s: ['b', 5, 6], d: ['b', 1, 6] }]), [0, 1, 2], 'a ring starts with the first arrow');
});

test('every arrow has a sentence in both languages', async () => {
  const { describe } = await import('../js/chem/words.js'), sv = (await import('../js/i18n/sv.js')).default.say, en = (await import('../js/strings.js')).STRINGS.en.say;
  const S = { atoms: [{ i: 1, el: 'C' }, { i: 2, el: 'Br' }, { i: 3, el: 'O' }, { i: 4, el: 'H' }], bonds: [{ a: 1, b: 2, o: 1 }, { a: 3, b: 4, o: 1 }] };
  assert.deepEqual(describe({ s: ['b', 1, 2], d: ['lp', 2] }, S), { k: 'siLeaves', a: 'C', b: 'Br', x: 'Br' }); assert.equal(describe({ s: ['b', 3, 4], d: ['lp', 3] }, S).k, 'siLp', 'losing H+ is not leaving');
  assert.deepEqual(describe({ s: ['lp', 3], d: ['b', 1, 3] }, S), { k: 'lpNew', a: 'O', x: 'C' });
  for (const m of D.mechanisms) m.steps.forEach((st, i) => st.arrows.forEach(a => {
    const { k, ...p } = describe(a, m.states[i]); assert.ok(Object.values(p).every(Boolean), m.id + (i + 1));
    for (const text of [en, sv]) { assert.ok(text[k], k); for (const [, w] of text[k].matchAll(/{(\w)}/g)) assert.ok(w in p, `${k} needs ${w}`); }
  }));
});
