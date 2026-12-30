// Les formes de Nacre : sculptures 3D rendues avec Blender (sources dans design/formes.py), une par moment du cycle.
import { useId, type CSSProperties } from 'react';
import type { Model } from '../core/model.ts';
import type { DayLog } from '../core/types.ts';

export type Teinte = 'rose' | 'corail' | 'abricot' | 'soleil' | 'menthe' | 'ciel' | 'lilas' | 'nuit' | 'brume';
export type FormeId = 'perle' | 'goutte' | 'nautile' | 'galets' | 'fleur' | 'bouton' | 'capsule' | 'ruban' | 'coeur1' | 'coeur2' | 'coeur3' | `p-${Teinte}`;
export const Forme = ({ n, size, style, className }: { n: FormeId; size?: number | string; style?: CSSProperties; className?: string }) => <img src={`./formes/${n}.webp`} width={size as number} height={size as number} alt="" draggable={false} decoding="async" className={className} style={{ display: 'block', ...style }} />;

/* ---------- Une émotion, une perle ---------- */
export const MOOD: Record<string, Teinte> = {
  calm: 'menthe', happy: 'rose', joyful: 'soleil', confident: 'abricot', loving: 'corail', grateful: 'soleil', sensitive: 'lilas', sad: 'ciel', anxious: 'nuit', irritable: 'corail', angry: 'corail', swings: 'lilas', overwhelmed: 'abricot', guilty: 'nuit', empty: 'brume', flat: 'brume', dark: 'nuit',
};
export const Orb = ({ t, size = 40, style }: { t: Teinte; size?: number; style?: CSSProperties }) => <Forme n={`p-${t}`} size={size} style={{ flex: 'none', ...style }} />;
/** L'émotion principale d'une journée. */
export const moodOf = (l?: DayLog) => l?.sel.mood?.find(x => MOOD[x]) ?? null;
/** Fonds clairs assortis aux perles. */
export const LUEUR: Record<Teinte, string> = { rose: '#fdeaf0,#fad3df', corail: '#fdece6,#f9d4c9', abricot: '#fef2e4,#fbdfc2', soleil: '#fdf6de,#f8e6b0', menthe: '#e8f6ef,#cdeadd', ciel: '#e9f2fd,#cfe0f8', lilas: '#f2ecfd,#ded0f8', nuit: '#ebedf9,#ccd1ee', brume: '#f5f3f7,#e2dde8' };
/** Version pleine de chaque teinte, pour les barres. */
export const TON: Record<Teinte, string> = { rose: '#ee86a8', corail: '#ea7f62', abricot: '#eda062', soleil: '#dfb945', menthe: '#6dbb9a', ciel: '#7ba6ec', lilas: '#a28cf2', nuit: '#7d86cc', brume: '#aba3b6' };
export const lueur = (t: Teinte, a = 150) => { const [x, y] = LUEUR[t].split(','); return `linear-gradient(${a}deg, ${x}, ${y})`; };

/** La Lune en perle : p va de 0 (nouvelle) à 1, l'ombre suit la phase du soir. */
export function Lune({ p, size = 150 }: { p: number; size?: number }) {
  const id = useId(), k = Math.cos(2 * Math.PI * p), w = p <= 0.5, r = 36.8;
  return <svg viewBox="10 10 80 80" width={size} height={size} aria-hidden="true"><defs><clipPath id={id}><circle cx={50} cy={50} r={r} /></clipPath><filter id={id + 'f'} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={1.5} /></filter></defs><image href="./formes/perle.webp" width={100} height={100} /><g clipPath={`url(#${id})`}><path filter={`url(#${id}f)`} d={`M50,${48 - r}A${r + 2},${r + 2} 0 0 ${w ? 0 : 1} 50,${52 + r}A${Math.abs(k) * r},${r + 2} 0 0 ${(k > 0) === w ? 0 : 1} 50,${48 - r}`} fill="#373154" opacity={0.86} /></g></svg>;
}

/* ---------- Quelle forme, quel jour ? ---------- */
export interface Scene { f: FormeId; t: Teinte }
export function scene(m: Model, d: number): Scene {
  const i = m.info(d);
  if (m.mode === 'pregnant') return { f: 'coeur2', t: 'corail' };
  if (!m.cur) return { f: 'perle', t: 'rose' };
  if (i.real || (i.pred && d > m.today)) return { f: 'goutte', t: 'rose' };
  if (m.mode === 'hormonal') return { f: m.pack ? 'capsule' : 'perle', t: 'lilas' };
  if (m.late > 0 && d > m.today - m.late && d <= m.today) return { f: 'perle', t: 'brume' };
  switch (i.phase) {
    case 'follicular': return { f: 'bouton', t: 'ciel' };
    case 'fertile': return m.fertility ? { f: 'fleur', t: 'menthe' } : { f: 'bouton', t: 'ciel' };
    case 'ovulation': return { f: 'perle', t: 'lilas' };
    case 'luteal': return { f: 'nautile', t: 'abricot' };
    case 'pms': return { f: 'galets', t: 'lilas' };
    default: return { f: 'perle', t: 'brume' };
  }
}
