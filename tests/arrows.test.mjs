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
