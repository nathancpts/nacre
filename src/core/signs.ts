// Ce que l'app cherche dans les journées notées : chaque signe est une question oui/non sur un jour.
import type { DayLog } from './types.ts';
import { has } from './cycles.ts';

export interface Sign { id: string; l: string; short: string; bad: number; prior: [number, number, number, number]; test: (l: DayLog) => boolean }

/** prior : fréquence générale approximative [règles, folliculaire, lutéale, 5 jours avant]. Sert seulement tant que l'historique est vide. */
export const SIGNS: Sign[] = [
  { id: 'cramps', l: 'Crampes', short: 'crampes', bad: 1, prior: [0.6, 0.05, 0.08, 0.3], test: l => has(l, 'pain', 'cramps') || (l.zones?.belly ?? 0) > 0 },
  { id: 'head', l: 'Mal de tête', short: 'mal de tête', bad: 0.8, prior: [0.25, 0.1, 0.12, 0.25], test: l => has(l, 'pain', 'head', 'migraine', 'aura') },
  { id: 'back', l: 'Mal de dos', short: 'mal de dos', bad: 0.6, prior: [0.35, 0.08, 0.1, 0.2], test: l => has(l, 'pain', 'back') },
  { id: 'joints', l: 'Jambes et articulations', short: 'douleurs aux jambes', bad: 0.5, prior: [0.15, 0.04, 0.06, 0.12], test: l => has(l, 'pain', 'legs', 'joints') },
  { id: 'breast', l: 'Seins sensibles', short: 'seins sensibles', bad: 0.4, prior: [0.12, 0.05, 0.25, 0.4], test: l => has(l, 'pain', 'breast') || has(l, 'breast', 'tender', 'swollen') },
  { id: 'bloat', l: 'Ballonnements', short: 'ballonnements', bad: 0.4, prior: [0.35, 0.08, 0.15, 0.35], test: l => has(l, 'digestion', 'bloat', 'gas') },
  { id: 'low', l: 'Moral bas', short: 'moral bas', bad: 1, prior: [0.25, 0.08, 0.15, 0.35], test: l => has(l, 'mood', 'sad', 'empty', 'guilty', 'overwhelmed', 'dark') },
  { id: 'irrit', l: 'Irritabilité', short: 'irritabilité', bad: 0.7, prior: [0.2, 0.07, 0.15, 0.4], test: l => has(l, 'mood', 'irritable', 'angry', 'swings') },
  { id: 'anx', l: 'Anxiété', short: 'anxiété', bad: 0.8, prior: [0.18, 0.1, 0.15, 0.28], test: l => has(l, 'mood', 'anxious') || has(l, 'mind', 'stressed') },
  { id: 'tired', l: 'Fatigue', short: 'fatigue', bad: 0.7, prior: [0.45, 0.15, 0.2, 0.35], test: l => has(l, 'energy', 'tired', 'drained') },
  { id: 'acne', l: 'Acné', short: 'boutons', bad: 0.2, prior: [0.2, 0.08, 0.18, 0.3], test: l => has(l, 'skin', 'acne') },
  { id: 'crave', l: 'Fringales', short: 'fringales', bad: 0.1, prior: [0.25, 0.1, 0.2, 0.4], test: l => (l.sel.craving ?? []).some(x => x !== 'none') },
  { id: 'insom', l: 'Mauvais sommeil', short: 'mauvais sommeil', bad: 0.6, prior: [0.2, 0.08, 0.12, 0.22], test: l => has(l, 'sleep', 'insomnia', 'wake') || (l.num.sleepq ?? 5) <= 2 || (l.num.sleep ?? 480) < 330 },
  { id: 'gut', l: 'Transit perturbé', short: 'transit perturbé', bad: 0.3, prior: [0.25, 0.06, 0.08, 0.12], test: l => has(l, 'transit', 'constip', 'diarrhea', 'soft') },
  { id: 'libido', l: 'Libido haute', short: 'libido haute', bad: -0.2, prior: [0.12, 0.25, 0.12, 0.12], test: l => has(l, 'sex', 'high') },
  { id: 'fit', l: 'Énergie haute', short: 'énergie haute', bad: -0.6, prior: [0.1, 0.35, 0.25, 0.12], test: l => has(l, 'energy', 'high', 'ok') },
  { id: 'good', l: 'Bonne humeur', short: 'bonne humeur', bad: -0.6, prior: [0.25, 0.45, 0.35, 0.2], test: l => has(l, 'mood', 'calm', 'happy', 'joyful', 'confident', 'loving', 'grateful') },
];
export const sign = (id: string) => SIGNS.find(s => s.id === id)!;

/** Une journée est « notée » si elle contient autre chose que le seul flux : l'absence de note n'est pas une absence de signe. */
export const filled = (l: DayLog | undefined): l is DayLog =>
  !!l && (Object.values(l.sel).some(a => a.length > 0) || Object.keys(l.num).length > 0 || !!l.note || !!l.zones);

/** Poids ressenti de la journée, de 0 (tout va bien) à 1 (très difficile). */
export function burden(l: DayLog): number {
  let b = 0;
  for (const s of SIGNS) if (s.bad > 0 && s.test(l)) b += s.bad;
  b += Math.max(0, (l.num.pain ?? 0) - 2) * 0.28;
  return Math.min(1, b / 4.2);
}
