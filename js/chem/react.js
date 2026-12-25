// What a step does to the bonds, for the glow and the sounds: which single bonds break, and whether a centre inverts.
const bond = (state, p, q) => state.bonds.find(b => (b.a === p && b.b === q) || (b.a === q && b.b === p));

/** single bonds that the arrows take away: [[a, b]] */
export function broken(state, arrows) {
  const lost = arrows.filter(a => a.s[0] === 'b' && !a.h && bond(state, a.s[1], a.s[2])?.o === 1).map(a => [a.s[1], a.s[2]]);
  return lost.filter(([p, q]) => !arrows.some(a => a.d[0] === 'b' && ((a.d[1] === p && a.d[2] === q) || (a.d[1] === q && a.d[2] === p))));
}
/** the carbon that is attacked from behind (SN2), or null: a new partner comes in while a single bond to the same saturated carbon breaks */
export function inverts(state, arrows) {
  for (const [p, q] of broken(state, arrows)) for (const c of [p, q]) {
    if (state.atoms.find(a => a.i === c)?.el !== 'C' || state.bonds.some(b => (b.a === c || b.b === c) && b.o !== 1)) continue;
    const other = c === p ? q : p, leaves = arrows.some(a => a.s[0] === 'b' && a.s.includes(c, 1) && a.s.includes(other, 1) && a.d[0] === 'lp' && a.d[1] === other);
    if (leaves && arrows.some(a => a.s[0] === 'lp' && a.d[0] === 'b' && a.d.includes(c, 1) && !bond(state, a.d[1], a.d[2]))) return c;
  }
  return null;
}
