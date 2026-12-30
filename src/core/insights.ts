// Ce que les données racontent : déjà-vu, liens cachés, remèdes, expériences, bilans.
import { iso, num, nf } from './date.ts';
import type { Model } from './model.ts';
import { SIGNS, burden, filled, sign, type Sign } from './signs.ts';
import { has, type Cycle } from './cycles.ts';
import type { DayLog, Experiment, State } from './types.ts';
import { periodScore } from './health.ts';

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

/* ---------- Déjà-vu : le même moment, les cycles d'avant ---------- */

export interface DejaVu { s: Sign; n: number; of: number }
export function dejaVu(st: State, m: Model, d = m.today): DejaVu[] {
  const i = m.info(d);
  if (!i.cd) return [];
  const nx = m.starts.find(s => s > d), before = nx ? nx - d : null, early = i.cd <= 11 || !before;
  let of = 0;
  const hits = new Map<string, number>();
  for (const c of m.done.slice(-8)) {
    const x = early ? c.s + i.cd - 1 : c.s + c.len! - before!;
    const ls = [x - 1, x, x + 1].map(k => st.logs[iso(k)]).filter(filled);
    if (!ls.length) continue;
    of++;
    for (const s of SIGNS) if (ls.some(s.test)) hits.set(s.id, (hits.get(s.id) ?? 0) + 1);
  }
  if (of < 2) return [];
  return [...hits].filter(([, n]) => n >= 2 && n / of >= 0.5).map(([id, n]) => ({ s: sign(id), n, of })).sort((a, b) => b.n - a.n || Math.abs(b.s.bad) - Math.abs(a.s.bad)).slice(0, 4);
}

/* ---------- Détective : liens entre habitudes et ressenti ---------- */

interface Factor { id: string; l: string; test: (t: DayLog, y: DayLog | undefined) => boolean | null }
const FACTORS: Factor[] = [
  { id: 'shortnight', l: 'Après une nuit de moins de 6 h 30', test: t => (t.num.sleep ? t.num.sleep < 390 : null) },
  { id: 'longnight', l: 'Après une nuit de 8 h ou plus', test: t => (t.num.sleep ? t.num.sleep >= 480 : null) },
  { id: 'sport', l: 'Le lendemain d’une séance de sport', test: (_, y) => (filled(y) ? (y.sel.exercise ?? []).some(x => x !== 'none') : null) },
  { id: 'alcohol', l: 'Le lendemain d’un verre d’alcool', test: (_, y) => (filled(y) ? has(y, 'life', 'alcohol') : null) },
  { id: 'coffee', l: 'Les jours avec café', test: t => has(t, 'life', 'coffee') },
  { id: 'stress', l: 'Le lendemain d’un gros stress', test: (_, y) => (filled(y) ? has(y, 'life', 'stress') || has(y, 'mind', 'stressed') : null) },
  { id: 'calm', l: 'Les jours où tu médites ou respires', test: t => has(t, 'mindful', 'meditation', 'breathing') },
  { id: 'water', l: 'Quand tu bois au moins 6 verres d’eau', test: t => (t.num.water !== undefined ? t.num.water >= 6 : null) },
  { id: 'walk', l: 'Les jours où tu marches', test: t => has(t, 'exercise', 'walk', 'hike') },
];
const OUT = ['cramps', 'head', 'low', 'irrit', 'anx', 'tired', 'insom', 'bloat', 'back', 'good', 'fit'];

export interface Link { f: string; s: Sign; withF: number; without: number; n: number; strength: 2 | 3; better: boolean }
/** Différence de risque, à phase du cycle comparable (Mantel-Haenszel). Seuils sévères car on teste beaucoup de couples. */
export function links(st: State, m: Model): Link[] {
  const rows: { t: DayLog; y: DayLog | undefined; k: number }[] = [];
  for (const key of Object.keys(st.logs)) {
    const l = st.logs[key];
    if (!filled(l)) continue;
    const d = num(key);
    if (d > m.today) continue;
    const ph = m.info(d).phase;
    rows.push({ t: l, y: st.logs[iso(d - 1)], k: ph === 'period' ? 0 : ph === 'pms' ? 1 : ph === 'luteal' ? 2 : 3 });
  }
  if (rows.length < 30) return [];
  const out: Link[] = [];
  for (const f of FACTORS) {
    const vals = rows.map(r => f.test(r.t, r.y));
    for (const id of OUT) {
      if ((f.id === 'shortnight' || f.id === 'longnight') && id === 'insom') continue;
      const s = sign(id);
      const t = Array.from({ length: 4 }, () => [0, 0, 0, 0]); // a1 n1 a0 n0
      rows.forEach((r, i) => {
        const v = vals[i];
        if (v === null) return;
        const c = t[r.k], h = s.test(r.t) ? 1 : 0;
        if (v) { c[0] += h; c[1]++; } else { c[2] += h; c[3]++; }
      });
      let A = 0, B = 0, V = 0, n1 = 0, n0 = 0, h1 = 0, h0 = 0;
      for (const [a1, m1, a0, m0] of t) {
        const N = m1 + m0;
        n1 += m1; n0 += m0; h1 += a1; h0 += a0;
        if (!m1 || !m0) continue;
        A += (a1 * m0 - a0 * m1) / N; B += (m1 * m0) / N;
        V += (a1 * (m1 - a1) * m0 ** 3 + a0 * (m0 - a0) * m1 ** 3) / (m1 * m0 * N * N);
      }
      if (n1 < 7 || n0 < 7 || !B) continue;
      const rd = A / B, se = Math.sqrt(V) / B || 1, z = Math.abs(rd) / se;
      if (Math.abs(rd) < 0.14 || z < 2.7) continue;
      out.push({ f: f.l, s, withF: h1 / n1, without: h0 / n0, n: n1 + n0, strength: z >= 3.5 ? 3 : 2, better: rd > 0 === s.bad < 0 });
    }
  }
  return out.sort((a, b) => b.strength - a.strength || Math.abs(b.withF - b.without) - Math.abs(a.withF - a.without)).slice(0, 6);
}

/* ---------- Signature du SPM ---------- */

export interface PmsSignature { pre: number; post: number; cycles: number; signs: { s: Sign; pre: number; post: number }[]; level: 'none' | 'pms' | 'strong' }
export function pmsSignature(st: State, m: Model): PmsSignature | null {
  const P: DayLog[] = [], Q: DayLog[] = [];
  let n = 0;
  for (const c of m.done.slice(-6)) {
    const a = [], b = [];
    for (let k = 1; k <= 7; k++) { const l = st.logs[iso(c.s + c.len! - k)]; if (filled(l)) a.push(l); }
    for (let k = 5; k <= 11; k++) { const l = st.logs[iso(c.s + k)]; if (filled(l)) b.push(l); }
    if (a.length >= 3 && b.length >= 3) { P.push(...a); Q.push(...b); n++; }
  }
  if (n < 2) return null;
  const pre = mean(P.map(burden)), post = mean(Q.map(burden));
  const signs = SIGNS.filter(s => s.bad > 0).map(s => ({ s, pre: mean(P.map(l => +s.test(l))), post: mean(Q.map(l => +s.test(l))) })).filter(x => x.pre - x.post >= 0.2).sort((a, b) => b.pre - b.post - (a.pre - a.post)).slice(0, 5);
  const moody = signs.filter(x => ['low', 'irrit', 'anx'].includes(x.s.id) && x.pre >= 0.45 && x.post <= 0.25).length;
  return { pre, post, cycles: n, signs, level: pre >= 0.2 && pre >= post * 1.3 && signs.length ? (moody >= 1 && pre >= 0.42 ? 'strong' : 'pms') : 'none' };
}

/* ---------- Remèdes ---------- */

export interface RemedyRank { k: string; n: number; gain: number; before: number; after: number }
export function remedyRanks(st: State): RemedyRank[] {
  const by = new Map<string, { b: number; a: number }[]>();
  for (const r of st.remedies) if (r.after !== undefined) by.set(r.k, [...(by.get(r.k) ?? []), { b: r.before, a: r.after }]);
  return [...by].map(([k, v]) => ({ k, n: v.length, before: mean(v.map(x => x.b)), after: mean(v.map(x => x.a)), gain: v.reduce((s, x) => s + x.b - x.a, 0) / (v.length + 0.7) })).sort((a, b) => b.gain - a.gain);
}

/* ---------- Expériences sur soi ---------- */

export const METRICS: Record<string, { l: string; unit: string; f: (st: State, c: Cycle) => number | null }> = {
  pain: { l: 'Douleur pendant les règles', unit: 'sur 10', f: (st, c) => avgOn(st, c.s, c.s + 3, l => l.num.pain ?? (filled(l) ? 0 : null)) },
  pms: { l: 'Gêne avant les règles', unit: 'sur 10', f: (st, c) => (c.len ? avgOn(st, c.s + c.len - 7, c.s + c.len - 1, l => (filled(l) ? burden(l) * 10 : null)) : null) },
  sleep: { l: 'Durée du sommeil', unit: 'h', f: (st, c) => (c.len ? avgOn(st, c.s, c.s + c.len - 1, l => (l.num.sleep ? l.num.sleep / 60 : null)) : null) },
  head: { l: 'Jours de mal de tête', unit: 'par cycle', f: (st, c) => (c.len ? countOn(st, c.s, c.s + c.len - 1, 'head') : null) },
};
const avgOn = (st: State, a: number, b: number, f: (l: DayLog) => number | null) => {
  const v: number[] = [];
  for (let d = a; d <= b; d++) { const l = st.logs[iso(d)]; const x = l ? f(l) : null; if (x !== null) v.push(x); }
  return v.length >= 2 ? mean(v) : null;
};
const countOn = (st: State, a: number, b: number, id: string) => { let n = 0, f = 0; for (let d = a; d <= b; d++) { const l = st.logs[iso(d)]; if (filled(l)) { f++; if (sign(id).test(l)) n++; } } return f >= 6 ? n : null; };

export interface Verdict { base: number[]; test: number[]; state: 'wait' | 'help' | 'same' | 'worse' | 'nobase'; change: number; text: string }
export function evaluate(st: State, m: Model, e: Experiment): Verdict {
  const f = METRICS[e.metric].f, start = num(e.start);
  const vals = (cs: Cycle[]) => cs.map(c => f(st, c)).filter((x): x is number => x !== null);
  const list = m.cycles.filter(c => !c.skip);
  const base = vals(list.filter(c => c.s < start && c.len !== null && c.s + c.len <= start + 3)).slice(-3);
  const test = vals(list.filter(c => c.s >= start - 1)).slice(0, e.cycles);
  if (base.length < 1) return { base, test, state: 'nobase', change: 0, text: 'Il manque un point de départ : note au moins un cycle avant de comparer.' };
  if (test.length < e.cycles) return { base, test, state: 'wait', change: 0, text: `${test.length} cycle${test.length > 1 ? 's' : ''} sur ${e.cycles}. Continue, le résultat arrive.` };
  const b = mean(base), t = mean(test), ch = b ? (t - b) / b : 0, good = e.metric === 'sleep' ? ch : -ch;
  const state = good >= 0.2 ? 'help' : good <= -0.2 ? 'worse' : 'same';
  const pct = `${nf(b)} → ${nf(t)}`;
  return { base, test, state, change: ch, text: state === 'help' ? `Ça semble t’aider (${pct}).` : state === 'worse' ? `Plutôt moins bien qu’avant (${pct}).` : `Pas de différence nette (${pct}).` };
}

/* ---------- Bilan d'un cycle ---------- */

export interface Recap { c: Cycle; n: number; pain: number; painMax: number; top: { s: Sign; n: number }[]; good: number; bad: number; notes: number; sleep: number; score: number | null; best: string | null; delta: number; err: number | null }
export function recap(st: State, m: Model, c: Cycle): Recap | null {
  if (!c.len) return null;
  const ls: DayLog[] = [];
  for (let d = c.s; d < c.s + c.len; d++) { const l = st.logs[iso(d)]; if (filled(l)) ls.push(l); }
  const pains = ls.map(l => l.num.pain).filter((x): x is number => x !== undefined);
  const sl = ls.map(l => l.num.sleep).filter((x): x is number => !!x);
  const top = SIGNS.filter(s => s.bad > 0).map(s => ({ s, n: ls.filter(s.test).length })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 3);
  const rem = st.remedies.filter(r => { const d = Math.floor(r.at / 86_400_000); return d >= c.s && d < c.s + c.len!; });
  const best = rem.filter(r => r.after !== undefined).sort((a, b) => b.before - b.after! - (a.before - a.after!))[0];
  const i = m.done.findIndex(x => x.s === c.s);
  return {
    c, n: m.done.indexOf(c) + 1, pain: mean(pains) || 0, painMax: Math.max(0, ...pains), top,
    good: ls.filter(l => sign('good').test(l)).length, bad: ls.filter(l => burden(l) >= 0.45).length, notes: ls.length,
    sleep: mean(sl) || 0, score: periodScore(st, c.s, c.s + c.plen - 1), best: best && best.before > best.after! ? best.k : null,
    delta: c.len - m.avgLen, err: i > 0 ? m.accuracy[i - 1]?.err ?? null : null,
  };
}

/* ---------- Fiabilité des prévisions ---------- */

export function reliability(m: Model) {
  const a = m.accuracy.slice(-8);
  if (!a.length) return null;
  const e = a.map(x => Math.abs(x.err));
  return { n: a.length, mean: mean(e), within2: e.filter(x => x <= 2).length, list: a };
}
