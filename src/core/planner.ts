// « Le bon moment » et « Ma valise » : se projeter au lieu de subir le calendrier.
import type { Model } from './model.ts';
import { outlook, observations } from './forecast.ts';
import type { PadKind, State } from './types.ts';

export type Why = 'beach' | 'trip' | 'exam' | 'sport' | 'party' | 'wax' | 'smear' | 'breast' | 'photo';
export const WHY: Record<Why, { l: string; tip: string; how: 'dry' | 'comfort' | 'window' }> = {
  beach: { l: 'Plage, piscine', tip: 'On cherche les jours sans règles.', how: 'dry' },
  trip: { l: 'Voyage, week-end', tip: 'On cherche une période sans règles, du premier au dernier jour.', how: 'dry' },
  exam: { l: 'Examen, entretien', tip: 'On cherche les jours où tu te sens le mieux, d’après tes notes.', how: 'comfort' },
  sport: { l: 'Compétition, gros effort', tip: 'La science ne montre pas de « meilleure phase » pour tout le monde : on se base sur ton énergie à toi.', how: 'comfort' },
  party: { l: 'Fête, mariage', tip: 'Sans règles, et avec ta meilleure énergie.', how: 'comfort' },
  wax: { l: 'Épilation', tip: 'Beaucoup trouvent la peau plus sensible juste avant et pendant les règles.', how: 'window' },
  smear: { l: 'Frottis, test HPV', tip: 'Le prélèvement se fait en dehors des règles.', how: 'dry' },
  breast: { l: 'Autopalpation des seins', tip: 'Juste après les règles, quand les seins sont le plus souples.', how: 'window' },
  photo: { l: 'Photos, tournage', tip: 'Les jours où ta peau et ton moral vont le mieux, d’après tes notes.', how: 'comfort' },
};

export interface Pick { d: number; end: number; score: number; p: number }
export function bestDates(st: State, m: Model, why: Why, from: number, to: number, len = 1): Pick[] {
  const obs = observations(st, m), how = WHY[why].how, out: Pick[] = [];
  for (let d = from; d + len - 1 <= to; d++) {
    const p = m.overlap(d, d + len - 1);
    let s = 1 - p;
    if (how === 'comfort') { let c = 0; for (let k = 0; k < len; k++) c += outlook(st, m, d + k, obs).score; s = 0.45 * (1 - p) + 0.55 * (c / len); }
    if (how === 'window') {
      const i = m.info(d);
      if (!i.cd) continue;
      const nx = m.starts.find(x => x > d), left = nx ? nx - d : 20;
      s = why === 'breast' ? (i.cd >= 6 && i.cd <= 12 ? 1 - p : 0.15) : i.cd >= 6 && left > 7 ? 1 - p : 0.2 * (1 - p);
    }
    out.push({ d, end: d + len - 1, score: s, p });
  }
  out.sort((a, b) => b.score - a.score || a.d - b.d);
  const picks: Pick[] = [];
  for (const x of out) { if (picks.length >= 4) break; if (picks.every(y => Math.abs(y.d - x.d) >= Math.max(4, len))) picks.push(x); }
  return picks;
}

export interface Bag { p: number; days: number; items: { k: PadKind; n: number }[] }
const PER_DAY: Partial<Record<PadKind, number>> = { tampon: 4, pad: 4, liner: 1, cup: 0, disc: 0, panty: 2 };
/** Combien de protections emporter : jours de règles attendus dans le séjour, avec une marge. */
export function packBag(st: State, m: Model, a: number, b: number): Bag {
  const p = m.overlap(a, b);
  const L = Math.round(m.avgPeriod);
  let worst = 0;
  for (const s of [...m.starts, ...m.rp.map(x => x.s)]) { let n = 0; for (let d = Math.max(a, s); d <= Math.min(b, s + L - 1); d++) n++; worst = Math.max(worst, n); }
  let exp = 0;
  for (let d = a; d <= b; d++) exp += m.info(d).real ? 1 : m.bleedAt(d);
  const days = p < 0.03 ? 0 : Math.min(b - a + 1, Math.max(worst, Math.ceil(exp)) + (p > 0.3 ? 1 : 0));
  const kinds = st.profile.products.length ? st.profile.products : (['pad'] as PadKind[]);
  const heavy = (st.profile.usualFlow ?? 3) >= 4 ? 1.35 : 1;
  const items = kinds.filter(k => k !== 'free').map(k => ({ k, n: k === 'cup' || k === 'disc' ? 1 : p < 0.03 ? 2 : Math.max(2, Math.ceil((Math.max(1, days) * (PER_DAY[k] ?? 3) * heavy) / (kinds.filter(x => !['cup', 'disc', 'liner', 'free'].includes(x)).length || 1))) }));
  return { p, days, items };
}

/** Stock : de quoi tenir les prochaines règles ? */
export function stockNeed(st: State, m: Model): { k: PadKind; have: number; need: number }[] {
  const out: { k: PadKind; have: number; need: number }[] = [];
  for (const k of st.profile.products) {
    if (['cup', 'disc', 'free', 'panty'].includes(k)) continue;
    const have = st.stock[k];
    if (have === undefined) continue;
    const per: number[] = m.rp.slice(-6).map(r => { let n = 0; for (let d = r.s; d <= r.e; d++) n += (st.logs[isoFast(d)]?.pads ?? []).filter(x => x.k === k).length; return n; }).filter(n => n > 0);
    const need = per.length ? Math.ceil(per.reduce((a, b) => a + b, 0) / per.length) : Math.ceil(m.avgPeriod * (PER_DAY[k] ?? 3) / Math.max(1, st.profile.products.filter(x => x === 'tampon' || x === 'pad').length));
    out.push({ k, have, need });
  }
  return out;
}
const isoFast = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
