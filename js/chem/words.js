// One plain sentence for each arrow of a step, made from the arrow itself. No DOM (tests/arrows.test.mjs runs it on
// every mechanism). describe() gives the name of a text in strings.js ("say.…") and the atoms to put into it.

/** ar: an arrow {s, d, h?}; state: the structure it is drawn on */
export function describe(ar, state) {
  const atom = i => state.atoms.find(a => a.i === i), name = i => { const a = atom(i); return a.lab || a.el; };
  const order = (a, b) => state.bonds.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a))?.o || 0;
  const { s, d } = ar, one = ar.h ? 'One' : '', from = s.slice(1), to = d.slice(1);
  if (s[0] === 'lp') {
    if (d[0] === 'lp') return { k: 'giveOne', a: name(from[0]), x: name(to[0]) };
    const x = to.find(i => i !== from[0]);
    return { k: (order(...to) ? 'lpMore' : 'lpNew') + one, a: name(from[0]), x: name(x) };
  }
  const pi = order(...from) > 1 ? 'pi' : 'si', p = { a: name(from[0]), b: name(from[1]) };
  if (d[0] === 'lp') {
    const x = to[0], y = from.find(i => i !== x);
    if (!ar.h && pi === 'si' && atom(y).el !== 'H' && !joined(state, x, y)) return { k: 'siLeaves', ...p, x: name(x) };
    return { k: pi + 'Lp' + one, ...p, x: name(x) };
  }
  if (order(...to)) return { k: pi + 'More' + one, ...p, x: name(to[0]), y: name(to[1]) };
  const x = to.find(i => !from.includes(i)), v = to.find(i => i !== x);
  return { k: pi + 'New' + one, ...p, v: name(v), x: name(x) };
}

/** are x and y still connected when the bond between them is gone? */
function joined(state, x, y) {
  const seen = new Set([x]), todo = [x];
  while (todo.length) { const i = todo.pop(); for (const b of state.bonds) { const j = b.a === i ? b.b : b.b === i ? b.a : null; if (j == null || seen.has(j) || (i === x && j === y)) continue; if (j === y) return true; seen.add(j); todo.push(j); } }
  return false;
}
