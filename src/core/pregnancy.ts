// Grossesse : semaines d'aménorrhée (SA), terme, trimestres, suivi français.
import { iso, num } from './date.ts';
import type { Pregnancy } from './types.ts';

export interface PregInfo { sa: number; day: number; total: number; due: number; left: number; month: number; tri: 1 | 2 | 3; pct: number; conception: number; start: number }

/** Le terme français est fixé à 41 SA ; l'usage international est de 40 SA. */
export const termDays = (term: 41 | 40) => term * 7;

/** Si l'échographie a donné un terme, il fait foi et recale le début théorique. */
export const pregStart = (p: Pregnancy, term: 41 | 40) => (p.due ? num(p.due) - termDays(term) : num(p.start));

export function pregInfo(p: Pregnancy, d: number, term: 41 | 40): PregInfo {
  const start = pregStart(p, term), total = Math.max(0, d - start), due = start + termDays(term);
  const conception = start + 14, m = (d - conception) / 30.44;
  return {
    sa: Math.floor(total / 7), day: total % 7, total, due, left: due - d, conception, start,
    month: Math.min(9, Math.max(1, Math.floor(m) + 1)),
    tri: total < 15 * 7 ? 1 : total < 29 * 7 ? 2 : 3,
    pct: Math.min(1, total / termDays(term)),
  };
}
export const saText = (i: { sa: number; day: number }) => `${i.sa} SA${i.day ? ' + ' + i.day + ' j' : ''}`;

/** Rendez-vous habituels du suivi en France (Assurance maladie, HAS, Santé publique France 2026). */
export interface Visit { id: string; from: number; to: number; l: string; d: string; k: 'consult' | 'echo' | 'exam' | 'admin' | 'vaccin' }
export const VISITS: Visit[] = [
  { id: 'c1', from: 7, to: 14, l: '1re consultation et déclaration', d: 'À faire avant la fin du 3e mois. Le professionnel envoie la déclaration à la CAF et à l’Assurance maladie. Prises de sang : groupe, toxoplasmose, rubéole, syphilis, hépatite B, VIH proposé.', k: 'consult' },
  { id: 'e1', from: 11, to: 13, l: '1re échographie', d: 'Vers 12 SA. Elle date la grossesse, compte les bébés et mesure la clarté nucale. Le dépistage de la trisomie 21 se propose à ce moment.', k: 'echo' },
  { id: 'epp', from: 15, to: 19, l: 'Entretien prénatal précoce', d: 'Un temps pour poser toutes tes questions, avec une sage-femme ou un médecin.', k: 'consult' },
  { id: 'c4', from: 15, to: 18, l: 'Consultation du 4e mois', d: 'Tension, poids, urines, cœur du bébé.', k: 'consult' },
  { id: 'dtcap', from: 20, to: 36, l: 'Vaccin coqueluche', d: 'Une dose à chaque grossesse, pour protéger le bébé avant son propre vaccin.', k: 'vaccin' },
  { id: 'e2', from: 20, to: 25, l: '2e échographie', d: 'Vers 22 SA. Le bébé est examiné organe par organe.', k: 'echo' },
  { id: 'c5', from: 20, to: 23, l: 'Consultation du 5e mois', d: '', k: 'consult' },
  { id: 'hgpo', from: 24, to: 28, l: 'Dépistage du diabète gestationnel', d: 'Proposé selon tes facteurs de risque : prises de sang avant et après une boisson sucrée.', k: 'exam' },
  { id: 'c6', from: 24, to: 27, l: 'Consultation du 6e mois', d: 'Prise de sang (hépatite B, anémie). À partir du 6e mois, les soins sont pris en charge à 100 %.', k: 'consult' },
  { id: 'c7', from: 28, to: 31, l: 'Consultation du 7e mois', d: 'Si ton groupe est Rhésus négatif, une injection peut être prévue vers 28 SA.', k: 'consult' },
  { id: 'prepa', from: 28, to: 36, l: 'Préparation à la naissance', d: 'Séances avec une sage-femme : respiration, accouchement, allaitement, retour à la maison.', k: 'consult' },
  { id: 'e3', from: 30, to: 35, l: '3e échographie', d: 'Vers 32 SA. Croissance, position du bébé et placenta.', k: 'echo' },
  { id: 'c8', from: 32, to: 35, l: 'Consultation du 8e mois', d: '', k: 'consult' },
  { id: 'vrs', from: 32, to: 36, l: 'Vaccin VRS (bronchiolite)', d: 'Une dose entre 32 et 36 SA, pendant la saison du virus. L’autre option est un anticorps donné au bébé à la naissance.', k: 'vaccin' },
  { id: 'anes', from: 33, to: 37, l: 'Consultation d’anesthésie', d: 'Obligatoire, même sans projet de péridurale.', k: 'consult' },
  { id: 'strep', from: 34, to: 38, l: 'Prélèvement streptocoque B', d: 'S’il est positif, un antibiotique est donné pendant l’accouchement.', k: 'exam' },
  { id: 'c9', from: 36, to: 40, l: 'Consultation du 9e mois', d: 'Position du bébé, tension, dernier point sur ton projet de naissance.', k: 'consult' },
  { id: 'terme', from: 41, to: 41, l: 'Jour du terme', d: 'Si bébé n’est pas là, la maternité te donne rendez-vous pour vérifier que tout va bien.', k: 'consult' },
];
export const visitDates = (v: Visit, start: number) => ({ a: start + v.from * 7, b: start + v.to * 7 + 6 });

/** Règle simple pour partir à la maternité : contractions régulières et longues. */
export function laborCheck(list: { s: number; e?: number }[], births = 0) {
  const c = list.filter(x => x.e).slice(-8);
  if (c.length < 4) return null;
  const gaps = c.slice(1).map((x, i) => (x.s - c[i].s) / 60000), durs = c.map(x => (x.e! - x.s) / 1000);
  const g = gaps.reduce((a, b) => a + b, 0) / gaps.length, d = durs.reduce((a, b) => a + b, 0) / durs.length;
  const spanMin = (c[c.length - 1].e! - c[0].s) / 60000;
  const limit = births > 0 ? 7 : 5.5;
  return { gap: g, dur: d, span: spanMin, go: g <= limit && d >= 40 && spanMin >= (births > 0 ? 25 : 45) };
}

/** Prise de poids conseillée selon l'IMC de départ (Institute of Medicine 2009). */
export function gainRange(height?: number, weight0?: number): [number, number] | null {
  if (!height || !weight0) return null;
  const b = weight0 / (height / 100) ** 2;
  return b < 18.5 ? [12.5, 18] : b < 25 ? [11.5, 16] : b < 30 ? [7, 11.5] : [5, 9];
}
export const startFromConception = (d: number) => iso(d - 14);
