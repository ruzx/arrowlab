// Voltammograms calculated from physics, so every question can show a fresh curve instead of a stored picture.
// Units: V, V/s, cm/s, s⁻¹; current in µA for a 3 mm disc electrode, 1 mM, D = 1e-5 cm²/s, 25 °C.
// Sign convention: oxidation current is positive (up) and positive potential is to the right (IUPAC).
export const f = 38.92;                       // F/RT at 25 °C, V⁻¹
const F = 96485, D = 1e-5, AREA = 0.0707, CONC = 1e-6;

/** Cyclic voltammogram of a dissolved species that is first oxidised (ox: true) or first reduced (ox: false).
 *  Butler–Volmer kinetics (k0, alpha 0.5), semi-infinite diffusion, optional first-order loss of the product (kc).
 *  Explicit finite differences. Returns {E, i, turn}: arrays plus the index where the scan turns. */
export function cv({ E0 = 0, n = 1, k0 = 1, v = 0.1, kc = 0, ox = true, half = 0.35, back = half, dE = 0.0005 } = {}) {
  const s = ox ? 1 : -1, N1 = Math.round((half + back) / dE), N = 2 * N1, dt = dE / v;
  const dx = Math.sqrt(D * dt / 0.45), M = Math.ceil(6 * Math.sqrt(D * N * dt) / dx) + 2;
  let a = new Float64Array(M).fill(1), b = new Float64Array(M), a2 = new Float64Array(M), b2 = new Float64Array(M);
  const keep = Math.exp(-kc * dt), E = [], i = [];
  for (let k = 0; k <= N; k++) {
    const x = -back + dE * (k <= N1 ? k : 2 * N1 - k);         // distance past E0 in the scan direction
    const kf = k0 * Math.exp(0.5 * n * f * x), kb = k0 * Math.exp(-0.5 * n * f * x);
    const J = (kf * a[0] - kb * b[0]) / (1 + (dx / 2 / D) * (kf + kb));    // flux; box centres sit dx/2 from the surface
    E.push(E0 + s * x); i.push(s * n * F * AREA * CONC * J * 1e6);
    const lim = Math.min(M - 1, Math.ceil(6 * Math.sqrt(0.45 * (k + 1))) + 2);
    a2[0] = a[0] + 0.45 * (a[1] - a[0]) - J * dt / dx;
    b2[0] = (b[0] + 0.45 * (b[1] - b[0]) + J * dt / dx) * keep;
    for (let j = 1; j < lim; j++) {
      a2[j] = a[j] + 0.45 * (a[j + 1] - 2 * a[j] + a[j - 1]);
      b2[j] = (b[j] + 0.45 * (b[j + 1] - 2 * b[j] + b[j - 1])) * keep;
    }
    for (let j = lim; j < M; j++) { a2[j] = a[j]; b2[j] = b[j]; }
    [a, a2] = [a2, a]; [b, b2] = [b2, b];
  }
  return { E, i, turn: N1 };
}

/** Ideal cyclic voltammogram of a layer bound to the electrode (fast electron transfer, coverage in mol/cm²). */
export function cvSurface({ E0 = 0, n = 1, v = 0.1, cover = 1e-10, half = 0.35, ox = true, dE = 0.001 } = {}) {
  const s = ox ? 1 : -1, N1 = Math.round(2 * half / dE), E = [], i = [];
  for (let k = 0; k <= 2 * N1; k++) {
    const x = -half + dE * (k <= N1 ? k : 2 * N1 - k), p = 1 / (1 + Math.exp(-n * f * x));
    E.push(E0 + s * x); i.push((k <= N1 ? s : -s) * n * n * F * f * v * AREA * cover * p * (1 - p) * 1e6);
  }
  return { E, i, turn: N1 };
}

/** Differential pulse voltammogram for fast (reversible) couples, scanning in the oxidation direction.
 *  species: [{E0, n, c (mM)}]; pulse in V. E is the base potential, before each pulse. Peak at E½ − pulse/2. */
export function dpv({ species, pulse = 0.05, from = -0.3, to = 0.7, dE = 0.002, tp = 0.05, bg = 0.03 }) {
  const E = [], i = [];
  for (let e = from; e <= to + 1e-9; e += dE) {
    let sum = bg;
    for (const { E0, n = 1, c = 1 } of species) {
      const th = x => 1 / (1 + Math.exp(-n * f * (x - E0)));
      sum += n * F * AREA * c * CONC * Math.sqrt(D / (Math.PI * tp)) * (th(e + pulse) - th(e)) * 1e6;
    }
    E.push(e); i.push(sum);
  }
  return { E, i, turn: null };
}

/** Peaks of a CV: index of the forward and of the return peak. */
export function peaks({ i, turn }) {
  const sg = i[Math.round(turn * 0.6)] >= 0 ? 1 : -1;
  let p = 0, r = turn;
  for (let k = 1; k < turn; k++) if (sg * i[k] > sg * i[p]) p = k;
  for (let k = turn; k < i.length; k++) if (sg * i[k] < sg * i[r]) r = k;
  return { p, r, sg };
}
export function maxima({ i }) { const out = []; for (let k = 1; k < i.length - 1; k++) if (i[k] > i[k - 1] && i[k] >= i[k + 1]) out.push(k); return out; }
