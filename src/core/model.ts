// Tout ce que l'app sait à un instant donné, recalculé à chaque changement.
import { at, between, cap, fromYMD, iso, num, parts, plural, rel, short } from './date.ts';
import { buildCycles, resolve, type Cycle, type RP } from './cycles.ts';
import { CONCEPTION, ageOf, backtest, condition, convolve, fromOvulation, lengthModel, quantile, window80, type LenModel } from './predict.ts';
import { hormonal, packInfo, type PackInfo } from './contraception.ts';
import type { State } from './types.ts';

export const HORIZON = 400;
export type Phase = 'period' | 'follicular' | 'fertile' | 'ovulation' | 'luteal' | 'pms';
export type Mode = 'cycle' | 'hormonal' | 'pregnant' | 'post' | 'empty';

export interface DayInfo {
  d: number;
  cd: number | null; // jour du cycle
  real: boolean; // règles notées
  pred: boolean; // règles prévues
  bleed: number; // probabilité de règles 0-1
  fert: number; // indice de fertilité 0-1
  fertile: boolean;
  ovu: boolean;
  ovuSure: boolean;
  phase: Phase | null;
}

export interface Next { mode: number; lo: number; hi: number; conf: 'haute' | 'moyenne' | 'basse'; days: number }

export interface Model {
  today: number;
  mode: Mode;
  rp: RP[];
  cycles: Cycle[]; // le dernier est en cours (len = null)
  done: Cycle[]; // cycles terminés et non exclus
  len: LenModel;
  avgLen: number;
  avgPeriod: number;
  cur: { s: number; day: number; onPeriod: boolean } | null;
  next: Next | null;
  late: number; // jours de retard sur la date annoncée
  lateOut: boolean; // au-delà de la marge habituelle
  ovu: { d: number; src: string; sure: boolean } | null;
  luteal: number;
  pack: PackInfo | null;
  fertility: boolean; // l'app peut-elle parler de fertilité ?
  accuracy: { predicted: number; actual: number; err: number }[];
  bleedAt: (d: number) => number;
  fertAt: (d: number) => number;
  info: (d: number) => DayInfo;
  starts: number[]; // dates probables des prochaines règles
  overlap: (a: number, b: number) => number; // probabilité d'avoir ses règles au moins un jour entre a et b
}

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

export function buildModel(st: State, today: number): Model {
  const p = st.profile;
  // Durée des règles : moyenne personnelle, tirée vers ce qui a été déclaré.
  const base = p.avgPeriod ?? 5;
  const closed = st.periods.filter(x => x.e).slice(-12).map(x => num(x.e!) - num(x.s) + 1).filter(x => x > 0 && x < 16);
  const avgPeriod = (base * 1.5 + closed.reduce((a, b) => a + b, 0)) / (1.5 + closed.length);
  const rp = resolve(st.periods, today, avgPeriod);
  const cycles = buildCycles(rp, st.excluded, st.logs, today);
  const breaks = st.past.map(x => [num(x.start), num(x.end)]);
  if (st.pregnancy) breaks.push([num(st.pregnancy.start), st.pregnancy.born ? num(st.pregnancy.born) : today]);
  for (const c of cycles) if (c.len && breaks.some(([a, b]) => c.s <= b && c.s + c.len! > a)) c.skip = true;
  const done = cycles.filter(c => c.len !== null && !c.skip);
  const lengths = done.map(c => c.len!);
  const post = !!st.pregnancy?.born || p.goal === 'post';
  const len = lengthModel(lengths, p, st.contra, post);

  const lut = done.filter(c => c.ovu !== undefined && c.ovuSrc !== 'mucus').map(c => c.len! - (c.ovu! - c.s)).filter(x => x >= 7 && x <= 18);
  const luteal = (13 * 2 + lut.reduce((a, b) => a + b, 0)) / (2 + lut.length);

  const last = rp[rp.length - 1] ?? null;
  const mode: Mode = st.pregnancy ? (st.pregnancy.born ? 'post' : 'pregnant') : hormonal(st.contra) ? 'hormonal' : last ? 'cycle' : 'empty';
  const fertility = mode === 'cycle' || (mode === 'post' && !!last && last.s > num(st.pregnancy!.born!));
  const active = mode === 'cycle' || fertility;
  // Enceinte, ou après la naissance tant que les règles ne sont pas revenues : le cycle est en attente.
  const hold = mode === 'pregnant' || (mode === 'post' && !fertility);
  const cur = last && last.s <= today && !hold ? { s: last.s, day: today - last.s + 1, onPeriod: today <= last.e } : null;
  const pack = packInfo(st.contra, today);

  // Répartition de la date des prochaines règles.
  const p0 = last ? last.s : today;
  const elapsed = Math.max(0, today - p0);
  const curC = cycles[cycles.length - 1];
  const sure = curC?.ovuSrc === 'temp' || curC?.ovuSrc === 'temp+lh' || curC?.ovuSrc === 'lh';
  let first = len.pmf;
  if (active && curC?.ovu !== undefined && curC.ovuSrc !== 'mucus') {
    first = fromOvulation(curC.ovu - curC.s, luteal, curC.ovuSrc === 'lh' ? 1.9 : 1.6);
  }
  const pmf = condition(first, elapsed);

  // Probabilité, pour chaque jour à venir, d'être en règles et d'être fertile.
  const bleed = new Float64Array(HORIZON), fert = new Float64Array(HORIZON), begin = new Float64Array(HORIZON);
  const off = p0; // index 0 = p0
  const surv: number[] = [];
  for (let j = 0; j < 14; j++) surv.push(1 / (1 + Math.exp((j + 0.5 - avgPeriod) / 0.55)));
  const starts: number[] = [];
  let next: Next | null = null, late = 0, lateOut = false;
  if (active && last) {
    let S: Float64Array = new Float64Array(HORIZON);
    pmf.forEach((x, d) => { if (d < HORIZON) S[d] = x; });
    const l = Math.round(luteal);
    for (let k = 0; k < 16; k++) {
      let c = 0, tot = 0;
      for (let i = 0; i < HORIZON; i++) tot += S[i];
      if (tot < 0.4) break;
      let med = -1;
      for (let i = 0; i < HORIZON; i++) {
        const x = S[i];
        c += x;
        if (med < 0 && c >= tot / 2) med = i;
        begin[i] += x;
        if (x < 1e-5) continue;
        for (let j = 0; j < surv.length && i + j < HORIZON; j++) bleed[i + j] += x * surv[j];
        if (!(k === 0 && curC?.ovu !== undefined && sure)) {
          for (const key in CONCEPTION) { const q = i - l + +key; if (q >= 0) fert[q] += x * CONCEPTION[+key]; }
        }
      }
      if (med >= 0) starts.push(off + med);
      S = convolve(S, len.pmf, HORIZON);
    }
    if (curC?.ovu !== undefined && sure) for (const key in CONCEPTION) { const q = curC.ovu + +key - off; if (q >= 0) fert[q] += CONCEPTION[+key]; }
    const [lo, hi] = window80(pmf), med = quantile(pmf, 0.5);
    const w = hi - lo + 1;
    next = { mode: off + med, lo: off + lo, hi: off + hi, days: off + med - today, conf: w <= 4 ? 'haute' : w <= 8 ? 'moyenne' : 'basse' };
    const plan = quantile(first, 0.5), [, planHi] = window80(first, 0.9);
    late = Math.max(0, elapsed - plan);
    lateOut = elapsed > planHi;
    if (late > 0) { next.mode = Math.max(next.mode, today); next.days = next.mode - today; }
  }

  const bleedAt = (d: number) => { const i = d - off; return i >= 0 && i < HORIZON ? Math.min(1, bleed[i]) : 0; };
  const fertAt = (d: number) => { const i = d - off; return fertility && i >= 0 && i < HORIZON ? Math.min(1, fert[i] / 0.3) : 0; };
  const overlap = (a: number, b: number) => {
    if (rp.some(x => x.s <= b && (x.open ? Math.max(x.e, today) : x.e) >= a)) return 1;
    let t = 0;
    for (let i = Math.max(0, a - off - surv.length + 1); i <= b - off && i < HORIZON; i++) t += begin[i] * (i + off >= a ? 1 : surv[a - off - i] ?? 0);
    return Math.min(1, t);
  };
  const realDay = (d: number) => rp.some(x => d >= x.s && d <= Math.min(x.e, x.open ? Math.max(today, x.s) : x.e));
  const plan = starts.map(s => ({ s, e: s + Math.max(1, Math.round(avgPeriod)) - 1, o: s - Math.round(luteal) }));
  if (plan[0] && curC?.ovu !== undefined && curC.ovuSrc !== 'mucus') plan[0].o = curC.ovu;

  const info = (d: number): DayInfo => {
    const real = realDay(d);
    const openTail = !!last?.open && d > today && d <= last.e;
    let cd: number | null = null, phase: Phase | null = null, ovu = false, ovuSure = false, fertile = false, pred = openTail;
    // Cycles passés ou cycle en cours
    const past = [...cycles].reverse().find(c => c.s <= d && (c.len === null || d < c.s + c.len));
    const future = d > today ? plan.findIndex((x, i) => d >= x.s && (i + 1 >= plan.length || d < plan[i + 1].s)) : -1;
    if (past && past.len !== null) {
      cd = d - past.s + 1;
      const o = past.ovu ?? past.s + past.len - Math.round(luteal);
      const known = past.ovu !== undefined;
      if (fertility || known) { ovu = d === o; ovuSure = ovu && known; fertile = !past.skip && d >= o - 5 && d <= o; }
      phase = real ? 'period' : ovu ? 'ovulation' : fertile ? 'fertile' : d < o ? 'follicular' : past.s + past.len - d <= 5 ? 'pms' : 'luteal';
    } else if (future >= 0 && active) {
      const x = plan[future], nx = plan[future + 1];
      cd = d - x.s + 1;
      pred = d <= x.e;
      const o = nx ? nx.o : Infinity;
      if (fertility) { ovu = d === o; fertile = d >= o - 5 && d <= o; }
      phase = pred ? 'period' : ovu ? 'ovulation' : fertile ? 'fertile' : d < o ? 'follicular' : nx && nx.s - d <= 5 ? 'pms' : 'luteal';
    } else if (past && active) {
      cd = d - past.s + 1;
      const x = plan[0], o = x ? x.o : Infinity;
      if (x && d >= x.s && d <= x.e) pred = true;
      if (fertility) { ovu = d === o; ovuSure = ovu && past.ovu !== undefined && past.ovuSrc !== 'mucus'; fertile = d >= o - 5 && d <= o; }
      phase = real || openTail ? 'period' : ovu ? 'ovulation' : fertile ? 'fertile' : d < o ? 'follicular' : x && x.s - d <= 5 ? 'pms' : 'luteal';
    } else if (past) cd = hold && !real ? null : d - past.s + 1;
    if (mode === 'hormonal' && d >= today) {
      const k = packInfo(st.contra, d);
      if (k?.bleed) { pred = true; phase = 'period'; }
    }
    return { d, cd, real, pred: pred && !real, bleed: real ? 1 : openTail ? 0.9 : d > today || !cur?.onPeriod ? bleedAt(d) : 0, fert: fertAt(d), fertile, ovu, ovuSure, phase };
  };

  return {
    today, mode, rp, cycles, done, len, avgLen: lengths.length ? mean(lengths.slice(-12)) : len.mean, avgPeriod, cur, next, late, lateOut,
    ovu: curC?.ovu !== undefined ? { d: curC.ovu, src: curC.ovuSrc!, sure } : plan[0] && active ? { d: plan[0].o, src: 'calc', sure: false } : null,
    luteal, pack, fertility, accuracy: backtest(lengths, p, st.contra), bleedAt, fertAt, info, starts, overlap,
  };
}

/* ---------- Textes d'état ---------- */

export interface Status { kicker: string; big: string; sub: string; tone: 'period' | 'fertile' | 'ovulation' | 'luteal' | 'calm' | 'alert' }

export const fertLabel = (f: number) => (f >= 0.55 ? 'Élevée' : f >= 0.2 ? 'Moyenne' : 'Faible');

export function status(m: Model): Status {
  if (m.mode === 'post' && !m.next) return { kicker: 'Après bébé', big: 'Retour de couches à venir', sub: 'Sans allaitement, souvent 6 à 8 semaines après la naissance', tone: 'calm' };
  if (m.mode === 'empty' || !m.cur) return { kicker: 'Pour commencer', big: 'Note tes règles', sub: 'Une seule date suffit pour la première prévision', tone: 'calm' };
  const t = m.info(m.today);
  if (m.mode === 'hormonal') {
    const k = m.pack;
    if (m.cur.onPeriod) return { kicker: 'Saignements', big: `Jour ${m.cur.day}`, sub: k ? k.text : 'Sous contraception hormonale', tone: 'period' };
    if (k) return { kicker: k.kicker, big: k.big, sub: k.text, tone: k.bleed ? 'period' : 'calm' };
    return { kicker: 'Sous contraception', big: 'Pas de date fiable', sub: 'Les saignements sont imprévisibles avec ta méthode, et c’est attendu', tone: 'calm' };
  }
  if (m.cur.onPeriod) {
    const left = m.rp[m.rp.length - 1].e - m.today;
    return { kicker: 'Règles', big: `Jour ${m.cur.day}`, sub: left > 0 ? `Encore ${plural(left, 'jour')} environ` : 'Probablement le dernier jour', tone: 'period' };
  }
  const n = m.next!;
  if (m.late > 0) return { kicker: 'Retard', big: plural(m.late, 'jour'), sub: m.lateOut ? 'Au-delà de ta marge habituelle' : 'Encore dans ta marge habituelle', tone: 'alert' };
  if (m.fertility && t.ovu) return { kicker: t.ovuSure ? 'Ovulation repérée' : 'Ovulation estimée', big: 'Aujourd’hui', sub: `Prochaines règles ${rel(n.mode, m.today)}`, tone: 'ovulation' };
  if (m.fertility && t.fertile && m.ovu) return { kicker: 'Fenêtre fertile', big: `Ovulation ${rel(m.ovu.d, m.today)}`, sub: `Jour ${m.cur.day} du cycle`, tone: 'fertile' };
  if (n.days <= 0) return { kicker: 'Règles', big: 'Attendues aujourd’hui', sub: cap(between(n.lo, n.hi)), tone: 'period' };
  return { kicker: 'Règles dans', big: plural(n.days, 'jour'), sub: n.hi > n.lo ? `Vers le ${short(n.mode)}, ${between(n.lo, n.hi)}` : `Le ${short(n.mode)}`, tone: n.days <= 5 ? 'luteal' : 'calm' };
}

export const PHASES: Record<Phase, { l: string; d: string }> = {
  period: { l: 'Règles', d: 'La muqueuse de l’utérus s’évacue. Les hormones sont au plus bas, l’énergie aussi parfois.' },
  follicular: { l: 'Phase folliculaire', d: 'Les œstrogènes remontent. Beaucoup se sentent plus légères et plus énergiques.' },
  fertile: { l: 'Fenêtre fertile', d: 'Les spermatozoïdes survivent jusqu’à 5 jours : un rapport maintenant peut mener à une grossesse.' },
  ovulation: { l: 'Ovulation', d: 'L’ovaire libère un ovule, fécondable environ 24 heures.' },
  luteal: { l: 'Phase lutéale', d: 'La progestérone domine. La température monte de quelques dixièmes.' },
  pms: { l: 'Avant les règles', d: 'Les hormones chutent avant les règles. C’est là que le syndrome prémenstruel (SPM) se manifeste.' },
};

export const ageFull = (st: State) => ageOf(st.profile);
export { at, fromYMD, iso, num, parts };
