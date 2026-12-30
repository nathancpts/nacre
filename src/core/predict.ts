// Prévision probabiliste de la durée des cycles.
// Loi normale-gamma inverse : on part de ce que la personne déclare, et chaque cycle noté affine la prévision.
import type { Profile, Contra } from './types.ts';

export const MAXLEN = 130;

/** Moyennes par âge : Apple Women's Health Study (Li et al., npj Digital Medicine, 2023). */
export const ageMean = (age?: number) =>
  age === undefined ? 29 : age < 20 ? 30.3 : age < 25 ? 30.1 : age < 30 ? 29.8 : age < 35 ? 29.3 : age < 40 ? 28.7 : age < 45 ? 28.2 : age < 50 ? 28.4 : 30.8;

export interface LenModel { mean: number; sd: number; pmf: number[]; n: number }

export const ageOf = (p: Profile, year = new Date().getFullYear()) => (p.birthYear ? year - p.birthYear : undefined);

function priorSd(p: Profile, contra: Contra, post: boolean): number {
  let s = p.regularity === 'reg' ? 2 : p.regularity === 'irr' ? 7 : 3.4;
  const age = ageOf(p);
  const has = (...c: string[]) => c.some(x => p.conditions.includes(x));
  if (has('sopk')) s = Math.max(s, 8);
  if (has('thyroid_low', 'thyroid_high', 'eating', 'prolactin')) s = Math.max(s, 5);
  if (p.goal === 'peri' || (age ?? 30) >= 47) s = Math.max(s, 7);
  if ((age ?? 30) < 17) s = Math.max(s, 5);
  if (post) s = Math.max(s, 9);
  if (contra.method === 'iudh' || contra.method === 'implant' || contra.method === 'shot') s = Math.max(s, 12);
  return s;
}

const tpdf = (x: number, nu: number) => Math.pow(1 + (x * x) / nu, -(nu + 1) / 2);
const gauss = (x: number) => Math.exp(-x * x / 2);

/** lengths : du plus ancien au plus récent. */
export function lengthModel(lengths: number[], p: Profile, contra: Contra, post = false): LenModel {
  const m0 = p.avgCycle ?? ageMean(ageOf(p)), k0 = p.avgCycle ? 1.6 : 1, s0 = priorSd(p, contra, post);
  const a0 = 2, b0 = s0 * s0;
  const xs = lengths.slice(-18);
  // Les cycles récents comptent davantage ; un cycle très éloigné de la médiane pèse moins.
  const sorted = [...xs].sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)] ?? m0;
  let W = 0, S1 = 0;
  const w = xs.map((x, i) => Math.pow(0.92, xs.length - 1 - i) * (xs.length >= 4 && Math.abs(x - med) > 12 ? 0.35 : 1));
  xs.forEach((x, i) => { W += w[i]; S1 += w[i] * x; });
  const mean = W ? S1 / W : m0;
  let SS = 0;
  xs.forEach((x, i) => { SS += w[i] * (x - mean) ** 2; });
  const kn = k0 + W, mn = (k0 * m0 + W * mean) / kn, an = a0 + W / 2;
  const bn = b0 + SS / 2 + (k0 * W * (mean - m0) ** 2) / (2 * kn);
  const scale = Math.max(0.9, Math.sqrt((bn * (kn + 1)) / (an * kn))), nu = 2 * an;
  const pmf = new Array(MAXLEN + 1).fill(0);
  let t = 0, g = 0;
  const tail = new Array(MAXLEN + 1).fill(0);
  for (let d = 15; d <= MAXLEN; d++) {
    pmf[d] = tpdf((d - mn) / scale, nu); t += pmf[d];
    tail[d] = gauss((d - mn - 9) / 9); g += tail[d];
  }
  for (let d = 15; d <= MAXLEN; d++) pmf[d] = 0.96 * pmf[d] / t + 0.04 * tail[d] / g;
  return { mean: mn, sd: scale, pmf, n: xs.length };
}

/** Quand l'ovulation est repérée, la date des règles se calcule depuis elle : bien plus précis. */
export function fromOvulation(ovuDay: number, luteal: number, sd: number): number[] {
  const pmf = new Array(MAXLEN + 1).fill(0);
  let t = 0;
  for (let d = 15; d <= MAXLEN; d++) { pmf[d] = gauss((d - (ovuDay + luteal)) / sd) + 1e-7; t += pmf[d]; }
  return pmf.map(x => x / t);
}

/** Sachant que les règles ne sont pas encore là, on écarte les durées déjà dépassées. */
export function condition(pmf: number[], elapsed: number): number[] {
  const out = pmf.map((p, d) => (d >= elapsed ? p : 0));
  const t = out.reduce((a, b) => a + b, 0);
  if (t < 1e-9) { const r = new Array(MAXLEN + 1).fill(0); for (let d = Math.min(elapsed, MAXLEN - 3); d <= MAXLEN; d++) r[d] = Math.exp(-(d - elapsed) / 4); const s = r.reduce((a, b) => a + b, 0); return r.map(x => x / s); }
  return out.map(x => x / t);
}

export const quantile = (pmf: number[], q: number) => { let c = 0; for (let i = 0; i < pmf.length; i++) { c += pmf[i]; if (c >= q) return i; } return pmf.length - 1; };

/** Plus petit intervalle contenant la probabilité voulue. */
export function window80(pmf: number[], mass = 0.8): [number, number] {
  let best: [number, number] = [0, pmf.length - 1];
  let lo = 0, c = 0;
  for (let hi = 0; hi < pmf.length; hi++) {
    c += pmf[hi];
    while (c - pmf[lo] >= mass) { c -= pmf[lo]; lo++; }
    if (c >= mass && hi - lo < best[1] - best[0]) best = [lo, hi];
  }
  return best;
}

export const convolve = (a: Float64Array, pmf: number[], n: number): Float64Array => {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const x = a[i];
    if (x < 1e-6) continue;
    for (let d = 15; d < pmf.length && i + d < n; d++) out[i + d] += x * pmf[d];
  }
  return out;
};

/** Probabilité de conception selon le jour du rapport par rapport à l'ovulation (d'après Wilcox 1995 et Dunson 1999). */
export const CONCEPTION: Record<number, number> = { [-5]: 0.05, [-4]: 0.11, [-3]: 0.14, [-2]: 0.27, [-1]: 0.3, 0: 0.2, 1: 0.03 };

/** Rejoue le passé : à chaque cycle, quelle date l'app aurait-elle annoncée avec ce qu'elle savait alors ? */
export function backtest(lengths: number[], p: Profile, contra: Contra): { predicted: number; actual: number; err: number }[] {
  const out = [];
  for (let i = 1; i < lengths.length; i++) {
    const m = lengthModel(lengths.slice(0, i), p, contra);
    const predicted = quantile(m.pmf, 0.5);
    out.push({ predicted, actual: lengths[i], err: lengths[i] - predicted });
  }
  return out;
}
