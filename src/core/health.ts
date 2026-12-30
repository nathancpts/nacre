// Repères de santé : score de Higham, normes FIGO, retard, oubli de pilule.
import { iso, nf, num, plural, short } from './date.ts';
import { has } from './cycles.ts';
import type { Model } from './model.ts';
import { ageOf } from './predict.ts';
import type { Contra, DayLog, PadKind, State } from './types.ts';

/** Score de Higham (PBAC, 1990). Coupe, disque et culotte ne sont pas dans la grille d'origine : équivalence approchée via le volume. */
export const HIGHAM: Record<PadKind, [number, number, number]> = {
  pad: [1, 5, 20], tampon: [1, 5, 10], liner: [1, 2, 4], panty: [2, 8, 20], cup: [10, 19, 31], disc: [12, 25, 44], free: [1, 5, 10],
};
export const dayScore = (l?: DayLog) => {
  if (!l) return 0;
  let s = 0;
  for (const p of l.pads ?? []) s += HIGHAM[p.k][p.s - 1];
  if (has(l, 'clots', 'clot_s')) s += 1;
  if (has(l, 'clots', 'clot_l')) s += 5;
  if (has(l, 'clots', 'flood')) s += 5;
  return s;
};
export function periodScore(st: State, a: number, b: number): number | null {
  let s = 0, any = false;
  for (let d = a; d <= b; d++) { const l = st.logs[iso(d)]; if (l?.pads?.length) any = true; s += dayScore(l); }
  return any ? s : null;
}

export type Light = 'ok' | 'watch' | 'talk' | 'na';
export interface Norm { id: string; l: string; value: string; range: string; state: Light; text: string }

const spread = (a: number[]) => (a.length >= 3 ? Math.max(...a) - Math.min(...a) : null);
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

/** Repères FIGO 2018 pour les adultes ; plus larges dans les années qui suivent les premières règles. */
export function norms(st: State, m: Model): Norm[] {
  const p = st.profile, age = ageOf(p), teen = age !== undefined && age < 18 && (p.menarche === undefined || age - p.menarche <= 4);
  const out: Norm[] = [], L = m.done.slice(-10).map(c => c.len!);
  const horm = m.mode === 'hormonal';
  const [lo, hi] = teen ? [21, 45] : [24, 38];
  if (L.length) {
    const x = med(L);
    out.push({ id: 'len', l: 'Durée du cycle', value: `${x} jours`, range: `${lo} à ${hi} jours`, state: horm ? 'na' : x < lo || x > hi ? 'talk' : L.slice(-4).some(v => v < lo || v > hi) ? 'watch' : 'ok', text: x < lo ? 'Tes cycles sont plutôt courts.' : x > hi ? 'Tes cycles sont plutôt longs : l’ovulation est peut-être irrégulière.' : 'Dans la fourchette habituelle.' });
  } else out.push({ id: 'len', l: 'Durée du cycle', value: 'Pas encore', range: `${lo} à ${hi} jours`, state: 'na', text: 'Il faut deux débuts de règles pour la calculer.' });
  const sp = spread(L), max = age !== undefined && age >= 26 && age <= 41 ? 7 : 9;
  out.push({ id: 'reg', l: 'Régularité', value: sp === null ? 'Pas encore' : `${plural(sp, 'jour')} d’écart`, range: `Jusqu’à ${max} jours d’écart`, state: sp === null || horm ? 'na' : sp <= max ? 'ok' : teen ? 'watch' : sp > 20 ? 'talk' : 'watch', text: sp === null ? 'Trois cycles suffisent.' : sp <= max ? 'Tes cycles se ressemblent.' : 'L’écart entre ton cycle le plus court et le plus long est grand.' });
  const pl = m.rp.filter(x => !x.open).slice(-8).map(x => x.e - x.s + 1);
  if (pl.length) { const x = med(pl); out.push({ id: 'dur', l: 'Durée des règles', value: plural(x, 'jour'), range: '8 jours maximum', state: x > 8 ? 'talk' : pl.slice(-3).some(v => v > 8) ? 'watch' : 'ok', text: x > 8 ? 'Au-delà de 8 jours, parles-en : il y a des solutions.' : 'Dans la fourchette habituelle.' }); }
  const sc = m.rp.slice(-4).map(x => periodScore(st, x.s, x.e)).filter((x): x is number => x !== null);
  if (sc.length) { const x = Math.max(...sc); out.push({ id: 'flow', l: 'Abondance (score de Higham)', value: `${x} points`, range: 'Moins de 100 points', state: x > 100 ? 'talk' : x > 80 ? 'watch' : 'ok', text: x > 100 ? 'Plus de 100 points évoque des règles trop abondantes : pense à faire vérifier ton fer.' : 'Ton flux reste dans les repères.' }); }
  else { const heavy = p.padEvery !== undefined && p.padEvery <= 2; out.push({ id: 'flow', l: 'Abondance (score de Higham)', value: heavy ? 'À mesurer' : 'Pas encore', range: 'Moins de 100 points', state: heavy ? 'watch' : 'na', text: 'Note tes protections pendant les prochaines règles, le score se calcule tout seul.' }); }
  let inter = 0;
  for (const c of m.cycles.slice(-6)) {
    const end = c.len !== null ? c.s + c.len - 1 : m.today;
    for (let d = c.s + c.plen + 2; d <= end - 2; d++) { const f = st.logs[iso(d)]?.flow ?? 0; const o = c.ovu ?? (c.len ? c.s + c.len - m.luteal : -99); if (f >= 1 && Math.abs(d - o) > 2) { inter++; break; } }
  }
  out.push({ id: 'inter', l: 'Saignements entre les règles', value: inter ? `${inter} cycle${inter > 1 ? 's' : ''} sur ${Math.min(6, m.cycles.length)}` : 'Aucun noté', range: 'Aucun', state: horm ? 'na' : inter >= 2 ? 'talk' : inter ? 'watch' : m.cycles.length ? 'ok' : 'na', text: inter ? 'Un saignement hors règles mérite un avis s’il se répète.' : 'Rien à signaler.' });
  const pains = m.rp.slice(-4).map(x => { let k = -1; for (let d = x.s - 1; d <= x.e; d++) k = Math.max(k, st.logs[iso(d)]?.num.pain ?? -1); return k; }).filter(x => x >= 0);
  const px = pains.length ? Math.max(...pains) : p.usualPain;
  if (px !== undefined) out.push({ id: 'pain', l: 'Douleur pendant les règles', value: `${nf(px)} sur 10`, range: 'Soulagée et supportable', state: px >= 7 ? 'talk' : px >= 4 ? 'watch' : 'ok', text: px >= 7 ? 'Une douleur qui empêche de vivre normalement n’est pas « normale ». Parle d’endométriose avec un médecin ou une sage-femme.' : px >= 4 ? 'Si un antidouleur ne suffit pas, consulte.' : 'Rien d’inhabituel.' });
  if (m.mode === 'cycle' && m.cur && m.cur.day > 90) out.push({ id: 'none', l: 'Absence de règles', value: plural(m.cur.day, 'jour'), range: 'Moins de 90 jours', state: 'talk', text: 'Trois mois sans règles (hors grossesse) : prends rendez-vous.' });
  return out;
}

/* ---------- Retard ---------- */

export const lastSex = (st: State, m: Model, risky = true) => {
  for (let d = m.today; d >= m.today - 60; d--) { const l = st.logs[iso(d)]; if (l && (risky ? has(l, 'sex', 'unprotected', 'withdrawal') : has(l, 'sex', 'protected', 'unprotected', 'withdrawal'))) return d; }
  return null;
};
export interface Late { risky: number | null; testFrom: number; factors: { l: string; d: string }[]; tested: 'pos' | 'neg' | null }
export function lateReport(st: State, m: Model): Late {
  const s = m.cur?.s ?? m.today, risky = lastSex(st, m), factors: Late['factors'] = [];
  const due = m.next ? s + Math.round(m.len.mean) : m.today;
  const find = (l: string, why: string, f: (x: DayLog) => boolean, a = s, b = m.today) => { for (let d = b; d >= a; d--) { const x = st.logs[iso(d)]; if (x && f(x)) { factors.push({ l, d: `${why} (${short(d)})` }); return; } } };
  find('Contraception d’urgence', 'Elle décale souvent les règles suivantes de quelques jours', x => has(x, 'contra', 'ec'));
  find('Stress important', 'Le stress peut retarder l’ovulation, donc les règles', x => has(x, 'life', 'stress') || has(x, 'mind', 'stressed'));
  find('Maladie ou fièvre', 'Une infection peut décaler l’ovulation', x => has(x, 'illness', 'fever', 'cold', 'covid', 'gastro'));
  find('Voyage ou décalage horaire', 'Le rythme du corps se recale en quelques jours', x => has(x, 'life', 'jetlag', 'travel'));
  find('Nuits courtes', 'Le manque de sommeil agit sur les hormones', x => (x.num.sleep ?? 480) < 330 || has(x, 'life', 'latenight'));
  const w = Object.keys(st.logs).filter(k => st.logs[k].num.weight && num(k) > m.today - 90).sort().map(k => st.logs[k].num.weight);
  if (w.length >= 2 && Math.abs(w[w.length - 1] - w[0]) / w[0] > 0.05) factors.push({ l: 'Changement de poids', d: 'Une variation rapide peut bloquer l’ovulation' });
  if (m.ovu?.sure && m.ovu.d - s > 18) factors.push({ l: 'Ovulation tardive repérée', d: `Vers le ${short(m.ovu.d)} : tes règles sont attendues environ ${Math.round(m.luteal)} jours après` });
  let tested: Late['tested'] = null;
  for (let d = m.today; d >= Math.max(s, m.today - 7); d--) { const l = st.logs[iso(d)]; if (has(l, 'tests', 'pg_pos', 'pg_faint')) { tested = 'pos'; break; } if (has(l, 'tests', 'pg_neg')) { tested = 'neg'; break; } }
  return { risky, testFrom: Math.max(due, risky !== null ? Math.min(risky + 19, m.today + 19) : due), factors, tested };
}

/* ---------- Oubli de pilule (HAS, Santé publique France, notices) ---------- */

export const PILL_LIMIT = { coc: 12, des: 12, lng: 3, drsp: 24 } as const;
export interface PillAsk { type: keyof typeof PILL_LIMIT; hours: number; many: boolean; left: number; sex: boolean }
export function pillAdvice(a: PillAsk): { safe: boolean; steps: { t: string; d: string }[] } {
  const lim = PILL_LIMIT[a.type];
  if (!a.many && a.hours < lim) return { safe: true, steps: [
    { t: 'Prends le comprimé maintenant', d: 'Même si ça fait deux comprimés dans la même journée.' },
    { t: 'Continue à l’heure habituelle', d: `Tu es sous les ${lim} h : ta protection tient, rien d’autre à faire.` },
  ] };
  const steps = [
    { t: 'Prends le dernier comprimé oublié maintenant', d: 'Même si ça fait deux comprimés dans la même journée. Laisse les autres oubliés.' },
    { t: 'Continue la plaquette à l’heure habituelle', d: '' },
    { t: 'Préservatif pendant 7 jours', d: 'Le temps que la protection redevienne efficace.' },
  ];
  if ((a.type === 'coc' || a.type === 'drsp') && a.left < 7) steps.push({ t: 'Pas de pause cette fois', d: 'Il reste moins de 7 comprimés actifs : enchaîne directement avec la plaquette suivante, sans pause ni comprimés placebo.' });
  if (a.sex) steps.splice(1, 0, { t: 'Contraception d’urgence, le plus tôt possible', d: 'Tu as eu un rapport dans les 5 jours avant l’oubli. Elle s’obtient en pharmacie sans ordonnance ; le pharmacien choisit avec toi la bonne et te dit quand reprendre ta pilule.' });
  if (a.many) steps.push({ t: 'Appelle ton pharmacien', d: 'Avec plusieurs oublis, il vérifie la marche à suivre pour ta pilule précise.' });
  steps.push({ t: 'Test de grossesse au moindre doute', d: 'Si tes règles n’arrivent pas, ou 3 semaines après le rapport.' });
  return { safe: false, steps };
}
export const pillType = (c: Contra) => (c.method === 'pill' ? c.pill ?? 'coc' : 'coc');
