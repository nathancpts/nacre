// Calendrier des méthodes hormonales : plaquette, patch, anneau, renouvellements.
import { num, plural, short } from './date.ts';
import type { Contra, Method } from './types.ts';

export const COMBINED: Method[] = ['pill', 'patch', 'ring'];
export const isCombined = (c: Contra) => c.method === 'patch' || c.method === 'ring' || (c.method === 'pill' && (c.pill ?? 'coc') === 'coc');
export const hormonal = (c: Contra) => ['pill', 'patch', 'ring', 'implant', 'iudh', 'shot'].includes(c.method);
/** Une grossesse est très improbable quand la méthode est bien suivie. */
export const reliable = (c: Contra) => hormonal(c) || ['iudc', 'steril'].includes(c.method);

export interface PackInfo { day: number; on: number; off: number; bleed: boolean; pause: boolean; kicker: string; big: string; text: string; next: number }

export function scheme(c: Contra): { on: number; off: number } | null {
  if (c.method === 'pill') {
    if ((c.pill ?? 'coc') === 'drsp') return { on: c.on ?? 24, off: c.off ?? 4 };
    if ((c.pill ?? 'coc') !== 'coc') return null;
    return { on: c.on ?? 21, off: c.off ?? 7 };
  }
  if (c.method === 'patch' || c.method === 'ring') return { on: 21, off: 7 };
  return null;
}

export function packInfo(c: Contra, d: number): PackInfo | null {
  const s = scheme(c);
  if (!s || !c.start) return null;
  const total = s.on + s.off, k = (((d - num(c.start)) % total) + total) % total, day = k + 1;
  const pause = s.off > 0 && day > s.on, next = d + (total - k);
  const bleed = pause && day - s.on >= Math.min(3, s.off);
  const unit = c.method === 'pill' ? 'Comprimé' : c.method === 'patch' ? 'Patch, jour' : 'Anneau, jour';
  return {
    day, on: s.on, off: s.off, bleed, pause, next,
    kicker: pause ? 'Pause' : unit,
    big: pause ? `Jour ${day - s.on} sur ${s.off}` : `${day} sur ${s.on}`,
    text: pause ? `Reprise le ${short(next)}` : s.off ? `Pause dans ${plural(s.on - day + 1, 'jour')}` : `Nouvelle plaquette le ${short(next)}`,
  };
}

/** Prochaine échéance (stérilet, implant, injection). */
export function renewal(c: Contra): { d: number; what: string } | null {
  if (!c.placed) return null;
  const p = num(c.placed);
  if (c.method === 'shot') return { d: p + 84, what: 'Prochaine injection' };
  if (c.method === 'implant') return { d: p + Math.round((c.years ?? 3) * 365.25), what: "Changer l'implant" };
  if (c.method === 'iudh') return { d: p + Math.round((c.years ?? 5) * 365.25), what: 'Changer le stérilet hormonal' };
  if (c.method === 'iudc') return { d: p + Math.round((c.years ?? 5) * 365.25), what: 'Changer le stérilet au cuivre' };
  return null;
}
