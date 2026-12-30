// Des jours de règles notés aux cycles.
import { iso, num, type ISO } from './date.ts';
import { emptyLog, type DayLog, type Flow, type Period, type State } from './types.ts';

export interface RP { s: number; e: number; open: boolean }
export interface Cycle { s: number; len: number | null; plen: number; skip: boolean; ovu?: number; ovuSrc?: OvuSrc }
export type OvuSrc = 'temp+lh' | 'temp' | 'lh' | 'mucus';

/** Un saignement qui débute moins de 15 jours après le début des règles n'ouvre pas un nouveau cycle. */
export const MIN_CYCLE = 15;

export function resolve(periods: Period[], today: number, avgLen: number): RP[] {
  return periods.map((p, i) => {
    const s = num(p.s);
    if (p.e) return { s, e: Math.max(s, num(p.e)), open: false };
    const auto = s + Math.max(1, Math.round(avgLen)) - 1;
    const nextS = i + 1 < periods.length ? num(periods[i + 1].s) : Infinity;
    const open = nextS === Infinity && today <= auto + 1;
    return { s, e: Math.min(auto, nextS - 2), open };
  }).sort((a, b) => a.s - b.s);
}

const cluster = (days: number[]): Period[] => {
  const u = [...new Set(days)].sort((a, b) => a - b), out: Period[] = [];
  let s = NaN, last = NaN;
  for (const d of u) {
    if (Number.isNaN(s)) { s = d; } else if (d - last > 2) { out.push({ s: iso(s), e: iso(last) }); s = d; }
    last = d;
  }
  if (!Number.isNaN(s)) out.push({ s: iso(s), e: iso(last) });
  return out;
};

const allDays = (rp: RP[]) => rp.flatMap(p => Array.from({ length: Math.max(1, p.e - p.s + 1) }, (_, i) => p.s + i));

/** Bouton « Mes règles ont commencé ». */
export function startPeriod(st: State, d: number, avgLen: number, today: number): Period[] {
  const rp = resolve(st.periods, today, avgLen);
  const near = rp.findIndex(p => d >= p.s - 3 && d <= p.e + 2);
  const list = rp.map((p, i) => ({ s: iso(p.s), e: p.open && i !== near ? iso(Math.min(p.e, d - 2)) : p.open ? null : iso(p.e) })) as Period[];
  if (near >= 0) { list[near] = { s: iso(Math.min(d, rp[near].s)), e: list[near].e }; return list; }
  list.push({ s: iso(d), e: null });
  return list.sort((a, b) => (a.s < b.s ? -1 : 1));
}

/** Bouton « Mes règles sont finies » : d est le dernier jour de saignement. */
export function endPeriod(st: State, d: number, avgLen: number, today: number): Period[] {
  const rp = resolve(st.periods, today, avgLen);
  let i = -1;
  rp.forEach((p, k) => { if (p.s <= d) i = k; });
  return rp.map((p, k) => ({ s: iso(p.s), e: k === i ? iso(Math.max(p.s, d)) : p.open ? null : iso(p.e) }));
}

/** Calendrier, mode « Modifier mes règles » : ajoute ou retire un jour. */
export function toggleDay(st: State, d: number, avgLen: number, today: number): Period[] {
  const rp = resolve(st.periods, today, avgLen);
  const inside = rp.some(p => d >= p.s && d <= p.e);
  let days = allDays(rp.map(p => (p.open ? { ...p, e: Math.min(p.e, Math.max(today, p.s)) } : p)));
  days = inside ? days.filter(x => x !== d) : [...days, d];
  return cluster(days);
}

/** Le flux noté un jour donné crée, prolonge ou ne change pas les règles. */
export function applyFlow(st: State, d: number, flow: Flow | undefined, avgLen: number, today: number): Period[] {
  const rp = resolve(st.periods, today, avgLen);
  const i = rp.findIndex(p => d >= p.s && d <= p.e);
  if (flow === undefined || flow < 2) {
    if (flow === 0 && i >= 0) {
      const p = rp[i];
      if (d === p.s && d === p.e) return st.periods.filter((_, k) => k !== i);
      if (p.open && d > p.s) return st.periods.map((x, k) => (k === i ? { ...x, e: iso(d - 1) } : x));
      if (d === p.e) return st.periods.map((x, k) => (k === i ? { ...x, e: iso(d - 1) } : x));
    }
    return st.periods;
  }
  if (i >= 0) return st.periods;
  const near = rp.findIndex(p => d >= p.s - 2 && d <= p.e + 2);
  if (near >= 0) {
    const p = rp[near];
    return st.periods.map((x, k) => (k === near ? { s: iso(Math.min(p.s, d)), e: p.open ? null : iso(Math.max(p.e, d)) } : x));
  }
  const prev = rp.filter(p => p.s < d).pop(), next = rp.find(p => p.s > d);
  if ((prev && d - prev.s < MIN_CYCLE) || (next && next.s - d < MIN_CYCLE)) return st.periods; // saignement hors règles
  return [...st.periods, { s: iso(d), e: d >= today - 1 ? null : iso(d) }].sort((a, b) => (a.s < b.s ? -1 : 1));
}

export function buildCycles(rp: RP[], excluded: ISO[], logs: Record<ISO, DayLog>, today: number): Cycle[] {
  return rp.map((p, i) => {
    const next = rp[i + 1];
    const len = next ? next.s - p.s : null;
    const o = detectOvulation(logs, p.s, next ? next.s - 1 : Math.max(today, p.s));
    return { s: p.s, len, plen: p.e - p.s + 1, skip: excluded.includes(iso(p.s)) || (len !== null && (len < MIN_CYCLE || len > 120)), ...(o ? { ovu: o.d, ovuSrc: o.src } : {}) };
  });
}

/* ---------- Ovulation à partir des signes notés ---------- */

export const has = (l: DayLog | undefined, cat: string, ...ids: string[]) => !!l?.sel[cat]?.some(x => ids.includes(x));

/** Règle « 3 au-dessus de 6 » : trois températures au-dessus des six précédentes, la 3e d'au moins 0,2 °C. */
export function tempShift(pts: { d: number; t: number }[]): { d: number; cover: number } | null {
  for (let i = 6; i + 2 < pts.length; i++) {
    const cover = Math.max(...pts.slice(i - 6, i).map(p => p.t));
    const [a, b, c] = [pts[i], pts[i + 1], pts[i + 2]];
    if (c.d - a.d > 4 || a.d - pts[i - 6].d > 12) continue;
    if (a.t > cover && b.t > cover && c.t >= cover + 0.2 - 1e-9) return { d: a.d - 1, cover };
  }
  return null;
}

export function temps(logs: Record<ISO, DayLog>, a: number, b: number) {
  const out: { d: number; t: number }[] = [];
  for (let d = a; d <= b; d++) {
    const l = logs[iso(d)], t = l?.num.temp;
    if (t && t > 35 && t < 38 && !has(l, 'illness', 'fever')) out.push({ d, t });
  }
  return out;
}

export function detectOvulation(logs: Record<ISO, DayLog>, a: number, b: number): { d: number; src: OvuSrc } | null {
  let lh: number | null = null, peak: number | null = null;
  for (let d = a + 5; d <= b; d++) {
    const l = logs[iso(d)];
    if (!l) continue;
    if (has(l, 'tests', 'lh_peak')) lh = d;
    else if (has(l, 'tests', 'lh_pos') && lh === null) lh = d;
    if (has(l, 'discharge', 'egg')) peak = d;
  }
  const t = tempShift(temps(logs, a, b));
  if (t && lh !== null && Math.abs(t.d - (lh + 1)) <= 3) return { d: t.d, src: 'temp+lh' };
  if (t) return { d: t.d, src: 'temp' };
  if (lh !== null) return { d: lh + 1, src: 'lh' };
  if (peak !== null && peak < b) return { d: peak, src: 'mucus' };
  return null;
}

export const patchLog = (l: DayLog | undefined): DayLog => (l ? { ...l, sel: { ...l.sel }, num: { ...l.num } } : emptyLog());
