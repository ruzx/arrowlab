// Electrochemistry as a subject: CV and DPV. A subject is one object with
//   id, name, levels, concepts (each with a short lesson) and items (each with gen() that makes a fresh question).
// Item ids start with "ec:" so they can never collide with the mechanism items in the same review store.
import { cv, cvSurface, dpv, peaks, maxima } from './sim.js';
import { volt } from './plot.js';
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const r2 = v => Math.round(v * 100) / 100, mV = v => `${String(Math.round(v)).replace('-', '−')} mV`;
const E0r = () => r2(rnd(-0.1, 0.45));
const pt = (c, k) => ({ E: c.E[k], i: c.i[k] });
const CONV = 'Oxidation current is drawn upwards and positive potential to the right. Some textbooks plot it the other way round.';

const concepts = [
  { id: 'anatomy', level: 'e', name: 'The parts of a CV', lesson: () => { const c = cv({ E0: 0.2 }), { p, r } = peaks(c); return { prog: 'cv', curves: [c], opts: { marks: [{ ...pt(c, p), text: 'oxidation peak' }, { ...pt(c, r), text: 'reduction peak' }] },
    text: ['The potential is swept up and then back down, and the current is recorded.', 'On the way up the molecule at the electrode is oxidised. The current rises, then falls, because the molecules near the electrode are used up and new ones must diffuse in from further away.', 'On the way back, the oxidised molecules still near the electrode are reduced again. That gives the second peak, below zero.', CONV] }; } },
  { id: 'half', level: 'e', name: 'Half-wave potential', lesson: () => { const c = cv({ E0: 0.2, k0: 0.006 }), { p, r } = peaks(c); return { curves: [c], opts: { marks: [{ ...pt(c, p), text: 'Epa ' + volt(c.E[p]), side: 'r' }, { ...pt(c, r), text: 'Epc ' + volt(c.E[r]), side: 'l' }, { E: 0.2, text: 'E½', cls: 'good', side: 'l' }] },
    text: ['E½ is the number you report for a redox couple. It is the midpoint of the two peak potentials: E½ = (Epa + Epc) / 2.', 'It is close to the formal potential E°′ when the oxidised and reduced forms diffuse equally fast.', 'It is not the potential of either peak.'] }; } },
  { id: 'kinetics', level: 'b', name: 'Fast or slow electron transfer', lesson: () => { const a = cv({ E0: 0.2, half: 0.45 }), b = cv({ E0: 0.2, k0: 0.001, half: 0.45 }); return { curves: [b], opts: { ref: a }, legend: 'Dashed: fast electron transfer. Solid: slow electron transfer.',
    text: ['When electron transfer is fast, the peaks are about 57 to 59 mV apart for one electron at 25 °C, at every scan rate. This is called electrochemically reversible.', 'When it is slow, extra potential is needed to drive it, so the peaks move apart. They move further apart the faster you scan.', 'Two electrons transferred together at the same potential give half the separation, about 29 mV.', 'Uncompensated solution resistance also pushes peaks apart. Compare with ferrocene in the same cell before you blame the kinetics.'] }; } },
  { id: 'follow', level: 'b', name: 'A product that reacts away', lesson: () => { const a = cv({ E0: 0.2 }), b = cv({ E0: 0.2, kc: 5 }); return { curves: [b], opts: { ref: a }, legend: 'Dashed: stable product. Solid: the product reacts within a fraction of a second.',
    text: ['Sometimes the oxidised molecule reacts further before the scan comes back. Then little is left to reduce, and the return peak shrinks or disappears. This is an EC mechanism: electron transfer, then a chemical step.', 'Electron transfer can still be fast. The couple is then electrochemically reversible but chemically irreversible.', 'Scan faster and the return scan arrives before the product has reacted, so the return peak comes back.'] }; } },
  { id: 'rate', level: 'b', name: 'What the scan rate tells you', lesson: () => ({ curves: [0.05, 0.1, 0.2, 0.4].map(v => cv({ E0: 0.2, v })), legend: '0.05, 0.1, 0.2 and 0.4 V/s. The largest curve is the fastest scan.',
    text: ['For a dissolved molecule the peak current grows with the square root of the scan rate (the Randles–Ševčík equation). Four times faster gives twice the current.', 'For a molecule stuck to the electrode the peak current grows in direct proportion. Four times faster gives four times the current.', 'A stuck layer also looks different: symmetric peaks that return to the baseline, one almost straight above the other.'] }) },
  { id: 'pulse', level: 'b', name: 'How DPV works', lesson: () => ({ prog: 'dpv', curves: [dpv({ species: [{ E0: 0.2 }], from: -0.1, to: 0.5 })], opts: { ylab: 'Δi / µA' },
    text: ['DPV raises the potential in small steps and adds a short pulse to each step, typically 25 to 50 mV.', 'The current is measured just before the pulse and again near its end. The plot shows the difference.', 'Charging current dies away quickly after each pulse, while the current from the reaction dies away slowly. The difference is therefore mostly reaction, on a flat background.', 'You get a peak instead of a wave, because far from E½ the pulse changes nothing.'] }) },
  { id: 'readdpv', level: 'r', name: 'Reading a DPV peak', lesson: () => { const c = dpv({ species: [{ E0: 0.2 }], from: -0.1, to: 0.5 }), k = maxima(c)[0]; return { curves: [c], opts: { ylab: 'Δi / µA', marks: [{ ...pt(c, k), text: 'Ep', side: 'l' }, { E: 0.2, text: 'E½', cls: 'good', side: 'r' }] },
    text: ['The peak height is proportional to concentration, so DPV is good for measuring how much is there.', 'The peak sits half a pulse before E½: Ep = E½ − ΔE/2, with ΔE positive for an oxidation. With a 50 mV pulse that is 25 mV. This holds for fast electron transfer, plotted against the potential before each pulse.', 'With small pulses the width at half height is about 90 mV for one electron and 45 mV for two.'] }; } },
  { id: 'choose', level: 'r', name: 'CV or DPV?', lesson: () => ({ curves: [dpv({ species: [{ E0: 0.12, c: 1 }, { E0: 0.28, c: 0.8 }], from: -0.1, to: 0.55 })], opts: { ylab: 'Δi / µA' }, legend: 'Two compounds 160 mV apart, seen by DPV.',
    text: ['Choose CV to find out what happens: is it reversible, does the product survive, how fast is it? You need the return scan and different scan rates.', 'Choose DPV to find out how much there is, or to separate close peaks. It reaches roughly 10⁻⁷ to 10⁻⁸ M, where CV usually stops near 10⁻⁵ to 10⁻⁶ M.', 'In practice people often run a CV first and then a DPV.'] }) },
];

const items = [];
const add = (concept, id, kind, gen, extra = {}) => items.push({ id: `ec:${concept}:${id}`, subject: 'ec', concept, kind, gen, patterns: ['ec:' + concept], secs: 25, b0: 0, ...extra });
const opt = (text, say) => ({ text, say }), yes = text => ({ text, ok: true });

// ---- reading a CV
add('anatomy', 'tap', 'tap', () => {
  const want = pick(['ox', 'red']), first = Math.random() < 0.6, c = cv({ E0: E0r(), ox: first, k0: pick([1, 0.01]) }), { p, r } = peaks(c);
  const k = (want === 'ox') === first ? p : r, other = k === p ? r : p;
  return { prompt: want === 'ox' ? 'Tap the peak where the molecule is oxidised' : 'Tap the peak where the molecule is reduced', curves: [c], snap: true, goal: { k, tolE: 0.035 },
    near: x => (Math.abs(x.E - c.E[other]) < 0.05 && x.i * c.i[other] > 0 ? `That is the ${want === 'ox' ? 'reduction' : 'oxidation'} peak: its current has the opposite sign. ` : ''),
    explain: `Oxidation current is above zero here, reduction current is below. ${first ? 'This scan started by going up in potential, so oxidation came first.' : 'This scan started by going down in potential, so reduction came first.'}` };
}, { b0: -0.8 });
add('anatomy', 'point', 'choice', () => {
  const c = cv({ E0: E0r() }), { p, r } = peaks(c), where = pick(['before', 'after', 'turn', 'back']);
  const k = { before: Math.round(c.turn * 0.12), after: Math.round((p + c.turn) / 2 + c.turn * 0.12), turn: c.turn, back: r }[where];
  const T = { before: 'The potential is too low to oxidise the molecule yet', after: 'Everything near the electrode is used up, so diffusion from further away limits the current', turn: 'The scan changes direction, and the molecule is still being oxidised', back: 'The product made on the way up is turned back into the starting molecule' };
  return { prompt: 'What is happening at the marked point?', fig: { curves: [c], opts: { marks: [{ ...pt(c, k), text: 'here', cls: 'ask' }] } }, options: Object.entries(T).filter(([w]) => !(where === 'turn' && w === 'after') && !(where === 'after' && w === 'turn')).map(([w, text]) => (w === where ? yes(text) : opt(text, { before: 'That is at the start, where the current is still flat. ', after: 'That is the falling part after the first peak. ', turn: 'That is at the far right, where the curve turns back. ', back: 'That is the peak below zero. ' }[w]))),
    explain: where === 'turn' ? 'The current stays above zero for a while on the way back, because the potential is still far above E½.' : '' };
}, { b0: -0.3 });
add('half', 'tap', 'tap', () => {
  const E0 = E0r(), c = cv({ E0, k0: rnd(0.0025, 0.006), ox: Math.random() < 0.6 }), { p, r } = peaks(c), m = (c.E[p] + c.E[r]) / 2;
  return { prompt: 'Place the line at the half-wave potential, E½', curves: [c], goal: { E: m, tolE: 0.025 }, marksAfter: [p, r].map(k => ({ ...pt(c, k), text: volt(c.E[k]), side: c.i[k] > 0 ? 'r' : 'l' })),
    near: x => (Math.min(Math.abs(x.E - c.E[p]), Math.abs(x.E - c.E[r])) < 0.018 ? 'That is the potential of a peak, not the midpoint. ' : ''),
    explain: `The peaks are at ${volt(c.E[p])} and ${volt(c.E[r])}. Their midpoint is ${volt(m)}.` };
}, { b0: -0.3 });
add('half', 'calc', 'choice', () => {
  const m = Math.round(rnd(-300, 500) / 5) * 5, d = pick([30, 35, 40, 45]), a = m + d, b = m - d;
  return { prompt: `The oxidation peak is at ${mV(a)} and the reduction peak at ${mV(b)}. What is E½?`, options: [yes(mV(m)), opt(mV(a), 'That is the oxidation peak itself. '), opt(mV(b), 'That is the reduction peak itself. '), opt(mV(2 * d), 'That is the distance between the peaks. ')].filter((o, k, l) => l.findIndex(x => x.text === o.text) === k), explain: `(${mV(a)} + ${mV(b)}) / 2 = ${mV(m)}.` };
}, { b0: -0.5 });

// ---- diagnosis
const KIN = { fast: 'Fast electron transfer, stable product', slowish: 'Rather slow electron transfer, stable product', slow: 'Very slow electron transfer', gone: 'Fast electron transfer, but the product reacts away' };
const KSAY = { fast: 'Then the peaks would be only about 59 mV apart, with a full return peak. ', slowish: 'Then both peaks would be there, 100 to 250 mV apart. ', slow: 'Then both peaks would be there, but many hundreds of millivolts apart. ', gone: 'Then the return peak would be missing or very small. ' };
add('kinetics', 'class', 'choice', () => {
  const w = pick(Object.keys(KIN)), c = cv({ E0: E0r(), half: 0.55, ...{ fast: {}, slowish: { k0: rnd(0.001, 0.0025) }, slow: { k0: 2e-5 }, gone: { kc: rnd(8, 20) } }[w] }), { p, r } = peaks(c), d = mV(1000 * (c.E[p] - c.E[r]));
  return { prompt: 'What does this voltammogram tell you?', fig: { curves: [c] }, cond: '1 electron, 0.1 V/s, resistance compensated', options: Object.entries(KIN).map(([k, x]) => (k === w ? yes(x) : opt(x, KSAY[k]))),
    explain: w === 'gone' ? 'There is almost nothing left to reduce on the way back, although the forward peak looks normal. A faster scan would test this.' : `The peaks are ${d} apart, and both are there.` };
}, { b0: 0.2 });
add('kinetics', 'electrons', 'choice', () => {
  const n = pick([1, 2]), c = cv({ E0: E0r(), n, half: 0.2 }), { p, r } = peaks(c), d = 1000 * (c.E[p] - c.E[r]);
  return { prompt: 'Electron transfer is fast here. How many electrons move together?', fig: { curves: [c], opts: { marks: [{ ...pt(c, p), text: volt(c.E[p]) }, { ...pt(c, r), text: volt(c.E[r]) }] } }, options: [1, 2].map(k => (k === n ? yes : t => opt(t, ''))(k === 1 ? 'One' : 'Two')), explain: `The peaks are ${mV(d)} apart. Expect about 59 mV for one electron and 29 mV for two.` };
}, { b0: 0.1 });
add('kinetics', 'tune', 'tune', () => {
  const E0 = E0r(), k0 = 0.01, sep = v => { const c = cv({ E0, k0, v, half: 0.45 }), { p, r } = peaks(c); return { c, val: 1000 * (c.E[p] - c.E[r]) }; };
  return { prompt: 'Electron transfer is slow at this scan rate. Change the scan rate so the couple looks reversible (peaks less than 75 mV apart)', start: 30, lo: 0.01, hi: 100, run: v => { const x = sep(v); return { curve: x.c, val: x.val, read: `peaks ${mV(x.val)} apart`, ok: x.val < 75 }; },
    explain: 'A slower scan gives the electrons more time to keep up. The same molecule can look reversible at one scan rate and not at another.' };
}, { b0: 0.4, secs: 35 });
add('follow', 'tune', 'tune', () => {
  const E0 = E0r(), kc = pick([5, 10]);
  return { prompt: 'The product reacts away. Change the scan rate until at least 80 % of the return peak is back', start: 0.05, lo: 0.01, hi: 500, run: v => { const c = cv({ E0, kc, v }), ref = cv({ E0, v }), a = Math.min(...c.i.slice(c.turn)), b = Math.min(...ref.i.slice(ref.turn)), q = Math.max(0, a / b); return { curve: c, ref, val: q, read: `${Math.round(100 * q)} % of the return peak`, ok: q >= 0.8 }; },
    note: 'Dashed: how it would look if the product were stable.', explain: `This product reacts with a rate constant of ${kc} s⁻¹. You have to scan back before it is gone. Real cells need small electrodes for scans this fast.` };
}, { b0: 0.4, secs: 35 });
add('follow', 'words', 'choice', () => pick([
  { prompt: 'At 0.1 V/s there is no return peak. At 50 V/s there is one, 60 mV from the forward peak. What is this couple?', options: [yes('Electrochemically reversible, chemically irreversible'), opt('Electrochemically irreversible, chemically reversible', 'Slow electron transfer would move the peaks apart at the fast scan. '), opt('Reversible in both senses', 'Then the return peak would also be there at 0.1 V/s. '), opt('Stuck to the electrode', 'Then the scan rate would not bring the return peak back. ')], explain: 'The electron transfer is fast (60 mV). The product just does not survive a slow scan.' },
  { prompt: 'The return peak is missing at 0.1 V/s. Which experiment best tests whether the product reacts away?', options: [yes('Repeat at much higher scan rates'), opt('Repeat at a lower scan rate', 'That gives the product even more time to react. '), opt('Double the concentration', 'For a first-order reaction the shape stays the same. '), opt('Switch to DPV', 'DPV has no return scan. ')], explain: 'If a return peak appears at high scan rate, you have outrun the reaction.' },
]), { b0: 0.5 });
add('rate', 'times', 'choice', () => {
  const q = pick([4, 9, 16]), stuck = Math.random() < 0.4, s = Math.sqrt(q), i0 = pick([2, 3, 5]), R = stuck ? q : s;
  const say = { [q]: 'That is direct proportion, which holds for a molecule stuck to the electrode. ', [s]: 'That is the square root, which holds for a dissolved molecule. ', 1: 'Faster scans always give a larger peak current here. ', [1 / s]: 'Faster scans give more current, not less. ' };
  return { prompt: `A molecule ${stuck ? 'is attached to the electrode' : 'is dissolved and diffuses to the electrode'}. Its peak current is ${i0} µA. You scan ${q} times faster. What is the new peak current?`, options: [s, q, 1, 1 / s].map(k => (k === R ? yes(`${i0 * k} µA`) : opt(`${+(i0 * k).toFixed(1)} µA`, say[k]))), explain: stuck ? `Attached: current is proportional to v, so × ${q}.` : `Diffusing: current is proportional to √v, so × √${q} = ${s}.` };
}, { b0: 0.1 });
add('rate', 'where', 'choice', () => {
  const stuck = Math.random() < 0.5, E0 = E0r(), vs = [0.05, 0.1, 0.2, 0.4], cs = vs.map(v => (stuck ? cvSurface({ E0, v }) : cv({ E0, v })));
  return { prompt: 'Is the molecule dissolved, or stuck to the electrode?', fig: { curves: cs }, cond: 'Scan rates 0.05, 0.1, 0.2 and 0.4 V/s', options: [[false, 'Dissolved: it diffuses to the electrode'], [true, 'Stuck to the electrode']].map(([k, x]) => (k === stuck ? yes(x) : opt(x, ''))), explain: stuck ? 'The peaks are symmetric, sit above each other and double every time the scan rate doubles.' : 'The peaks have a long diffusion tail, sit about 59 mV apart and only double when the scan rate is four times higher.' };
}, { b0: 0 });

// ---- DPV
add('pulse', 'why', 'choice', () => pick([
  { prompt: 'Why does DPV have a lower background than CV?', options: [yes('Charging current has mostly died away when the current is sampled, and the rest is subtracted'), opt('The pulses stop the electrode from charging', 'Every pulse charges the electrode. The trick is to wait before measuring. '), opt('It uses a much higher scan rate', 'DPV is slow, usually a few mV/s. '), opt('It averages many scans', 'One scan is enough. ')], explain: 'Charging current decays exponentially, reaction current only as one over the square root of time.' },
  { prompt: 'What is plotted on the current axis of a DPV?', options: [yes('Current at the end of the pulse minus current just before it'), opt('The largest current during the pulse', 'The first moments of a pulse are mostly charging current. '), opt('Total charge passed in each pulse', 'That would be a coulometric method. '), opt('Forward current minus return current', 'DPV has no return scan. ')], explain: 'Two samples per step, and the difference is one point on the curve.' },
  { prompt: 'Why does DPV give a peak and not a wave?', options: [yes('Far from E½ the pulse barely changes the current, so the difference is close to zero'), opt('The analyte is used up during the scan', 'That explains the peak in a CV. Here the electrode recovers between pulses. '), opt('The potential is scanned back', 'DPV goes one way only. '), opt('The electrode becomes blocked', 'A clean electrode gives a peak too. ')], explain: 'The pulse only makes a difference where the ratio of oxidised to reduced form is changing, which is around E½.' },
]), { b0: 0.1 });
add('readdpv', 'tap', 'tap', () => {
  const E1 = r2(rnd(-0.05, 0.1)), E2 = E1 + r2(rnd(0.14, 0.24)), hard = Math.random() < 0.6, c = dpv({ species: [{ E0: E1, c: rnd(0.5, 1.2) }, { E0: E2, c: rnd(0.5, 1.2) }], from: E1 - 0.25, to: E2 + 0.25 }), m = maxima(c), k = hard ? m[m.length - 1] : m[0], o = hard ? m[0] : m[m.length - 1];
  return { prompt: `Two compounds are oxidised here. Tap the peak of the one that is ${hard ? 'harder' : 'easier'} to oxidise`, curves: [c], ylab: 'Δi / µA', snap: true, goal: { k, tolE: 0.04 }, near: x => (Math.abs(x.E - c.E[o]) < 0.05 ? 'That is the other compound. ' : ''), explain: 'The harder a compound is to oxidise, the more positive the potential it needs. Peak height tells you about amount, not about how easily it reacts.' };
}, { b0: -0.2 });
add('readdpv', 'shift', 'choice', () => {
  const E = Math.round(rnd(100, 500) / 5) * 5, d = pick([20, 50, 100]), h = d / 2;
  return { prompt: `An oxidation peak in DPV is at ${mV(E)}. The pulse is ${d} mV. What is E½?`, cond: 'Fast electron transfer, plotted against the potential before each pulse', options: [yes(mV(E + h)), opt(mV(E), 'The peak comes slightly before E½. '), opt(mV(E - h), 'Right size, wrong direction. '), opt(mV(E + d), 'The shift is half the pulse, not all of it. ')], explain: `Ep = E½ − ΔE/2, so E½ = ${E} + ${h} = ${mV(E + h)}.` };
}, { b0: 0.4 });
add('readdpv', 'width', 'choice', () => {
  const n = pick([1, 2]), E0 = E0r(), c = dpv({ species: [{ E0, n }], pulse: 0.01, from: E0 - 0.2, to: E0 + 0.2, bg: 0, dE: 0.001 }), k = maxima(c)[0], h = c.i[k] / 2, a = c.i.findIndex(x => x >= h), b = c.i.length - 1 - [...c.i].reverse().findIndex(x => x >= h);
  return { prompt: 'Electron transfer is fast and the pulse is small (10 mV). One electron or two?', fig: { curves: [c], opts: { ylab: 'Δi / µA', marks: [{ ...pt(c, a), text: volt(c.E[a]), side: 'l' }, { ...pt(c, b), text: volt(c.E[b]), side: 'r' }] } }, options: [1, 2].map(q => (q === n ? yes(q === 1 ? 'One' : 'Two') : opt(q === 1 ? 'One' : 'Two', ''))), explain: `The width at half height is ${mV(1000 * (c.E[b] - c.E[a]))}. Expect about 90 mV for one electron and 45 mV for two.` };
}, { b0: 0.5 });
const CASES = [
  ['trace', 'Measure about 0.1 µM of a drug in a buffer', 'dpv', 'That is below what CV usually sees above its charging current. DPV removes most of that background.'],
  ['stable', 'Find out whether an oxidised catalyst survives for a few seconds', 'cv', 'You need the return scan: is the product still there to be reduced?'],
  ['close', 'Measure two compounds whose potentials are 100 mV apart', 'dpv', 'DPV gives narrow, separate peaks on a flat background. In CV the tail of the first peak runs under the second.'],
  ['speed', 'Estimate how fast electron transfer is, from how the peak separation grows with scan rate', 'cv', 'This needs both peaks at several scan rates (the Nicholson method).'],
  ['bound', 'Show that a complex is attached to the electrode and not dissolved', 'cv', 'Vary the scan rate: current proportional to v means attached, to √v means dissolved.'],
  ['calib', 'Make a calibration curve for a metal ion at low concentration', 'dpv', 'DPV peak height is proportional to concentration and easy to read on a flat background.'],
  ['new', 'Get a first look at a new compound: how many redox events, and are they reversible?', 'cv', 'One CV shows both directions over the whole window. A DPV can follow to fix the potentials.'],
  ['cat', 'See whether a compound catalyses a reaction when you add the substrate', 'cv', 'The forward current grows and the return peak disappears. You see both in a CV.'],
];
for (const [id, q, a, why] of CASES) add('choose', id, 'choice', () => ({ prompt: q, kicker: 'Which method would you start with?', fixed: true, options: [['cv', 'Cyclic voltammetry (CV)'], ['dpv', 'Differential pulse voltammetry (DPV)']].map(([k, t]) => (k === a ? yes(t) : opt(t, ''))), explain: why }), { b0: -0.2, secs: 18 });

// ion-selective electrodes
concepts.push({ id: 'ise', level: 'b', name: 'pH and ion-selective electrodes', lesson: () => ({ curves: [{ E: [-6, -1], i: [-355, -60], turn: null }], opts: { xlab: 'log of activity', ylab: 'potential / mV' },
  text: ['Here no current flows. You measure the potential, and it follows the logarithm of the activity (the Nernst equation).', 'At 25 °C the potential changes by 59 mV for every factor of ten for an ion with charge 1, and by 30 mV for charge 2. Negative ions give the opposite sign.', 'Because of the logarithm the range is huge, but the precision is modest: an error of 1 mV is about 4 % in concentration for charge 1.'] }) });
add('ise', 'slope', 'choice', () => { const [n, z] = pick([['K⁺', 1], ['Na⁺', 1], ['Ca²⁺', 2], ['F⁻', -1]]), d = Math.round(59.2 / z), o = [59, 30, -59, -30]; return { prompt: `The activity of ${n} rises ten times. How much does the electrode potential change at 25 °C?`, options: o.map(v => (v === d ? yes(mV(v)) : opt(mV(v), 'Divide 59 mV by the charge, with its sign. '))), explain: `59 mV divided by the charge (${String(z).replace('-', '−')}).` }; });
add('ise', 'ratio', 'choice', () => { const q = pick([1, 2, 3]); return { prompt: `The potential of a potassium electrode rises by ${59 * q} mV. How much has the activity changed?`, options: [1, 2, 3].map(k => (k === q ? yes : t => opt(t, 'Every 59 mV is one factor of ten. '))(`${10 ** k} times higher`)), explain: `${59 * q} / 59 = ${q}, and 10 to the power ${q} is ${10 ** q}.` }; });
const order = ['anatomy', 'half', 'kinetics', 'follow', 'rate', 'pulse', 'ise', 'readdpv', 'choose']; concepts.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

export const echem = { id: 'ec', name: 'Electrochemistry', concepts, items, groups: { cv: { name: 'Cyclic voltammetry', topics: ['anatomy', 'half', 'kinetics', 'follow', 'rate'] }, dpv: { name: 'Differential pulse voltammetry', topics: ['pulse', 'readdpv', 'choose'] } } };
export default echem;
