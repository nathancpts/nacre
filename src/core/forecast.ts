// « Météo du cycle » : ce que TES cycles passés annoncent pour les prochains jours.
import { iso } from './date.ts';
import type { Model } from './model.ts';
import { SIGNS, filled, type Sign } from './signs.ts';
import type { State } from './types.ts';

export type Sky = 'sun' | 'fair' | 'cloud' | 'rain' | 'storm';
export interface Outlook { d: number; sky: Sky; score: number; top: { s: Sign; p: number }[]; good: { s: Sign; p: number }[]; pain: number; mine: boolean; bleed: number }

const K = [1, 0.65, 0.3];
const phaseIx = (m: Model, d: number) => { const p = m.info(d).phase; return p === 'period' ? 0 : p === 'pms' ? 3 : p === 'luteal' ? 2 : 1; };

interface Obs { a: number; b: number | null; hits: Uint8Array; pain: number }

export function observations(st: State, m: Model): Obs[] {
  const out: Obs[] = [];
  for (const c of m.cycles.slice(-14)) {
    const end = c.len !== null ? c.s + c.len - 1 : m.today;
    if (c.skip) continue;
    for (let d = c.s; d <= end; d++) {
      const l = st.logs[iso(d)];
      if (!filled(l)) continue;
      out.push({ a: d - c.s + 1, b: c.len !== null ? c.s + c.len - d : null, hits: Uint8Array.from(SIGNS, s => (s.test(l) ? 1 : 0)), pain: l.num.pain ?? 0 });
    }
  }
  return out;
}

function coords(m: Model, d: number): { a: number; b: number | null } {
  const i = m.info(d);
  const nx = m.starts.find(s => s > d);
  return { a: i.cd ?? 1, b: nx !== undefined ? nx - d : null };
}

export function outlook(st: State, m: Model, d: number, obs = observations(st, m)): Outlook {
  const { a, b } = coords(m, d), ph = phaseIx(m, d);
  const early = a <= 11 || b === null;
  const probs = SIGNS.map(s => s.prior[ph]);
  let W = 0, painSum = 0;
  const hit = new Float64Array(SIGNS.length);
  for (const o of obs) {
    const dist = early ? Math.abs(o.a - a) : o.b === null ? 9 : Math.abs(o.b - b!);
    if (dist > 2) continue;
    const w = K[dist];
    W += w; painSum += w * o.pain;
    for (let i = 0; i < SIGNS.length; i++) hit[i] += w * o.hits[i];
  }
  const M = 1.6;
  const p = SIGNS.map((_, i) => (hit[i] + M * probs[i]) / (W + M));
  let raw = 0;
  SIGNS.forEach((s, i) => { raw += s.bad * p[i]; });
  const pain = W > 0.9 ? painSum / W : 0;
  raw += Math.max(0, pain - 2) * 0.22;
  const score = Math.max(0, Math.min(1, 1 - (raw + 0.35) / 3.6));
  const sky: Sky = score >= 0.78 ? 'sun' : score >= 0.62 ? 'fair' : score >= 0.46 ? 'cloud' : score >= 0.3 ? 'rain' : 'storm';
  const list = SIGNS.map((s, i) => ({ s, p: p[i] })).sort((x, y) => y.p - x.p);
  return { d, sky, score, pain, mine: W >= 2, bleed: m.bleedAt(d), top: list.filter(x => x.s.bad > 0 && x.p >= 0.25).slice(0, 4), good: list.filter(x => x.s.bad < 0 && x.p >= 0.3).slice(0, 2) };
}

export const outlooks = (st: State, m: Model, n = 10, from = m.today) => { const o = observations(st, m); return Array.from({ length: n }, (_, i) => outlook(st, m, from + i, o)); };

export const SKY: Record<Sky, { l: string; say: string }> = {
  sun: { l: 'Grand soleil', say: 'Journée légère' },
  fair: { l: 'Éclaircies', say: 'Plutôt bonne journée' },
  cloud: { l: 'Nuageux', say: 'Journée mitigée' },
  rain: { l: 'Averses', say: 'Journée sensible' },
  storm: { l: 'Orage', say: 'Journée difficile, prévois du calme' },
};
