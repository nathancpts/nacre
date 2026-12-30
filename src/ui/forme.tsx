// Les images de Nacre : des pétales à plat, les mêmes que dans le logo (sources dans design/petales.py).
import { useId, type CSSProperties } from 'react';
import type { Model } from '../core/model.ts';
import type { DayLog } from '../core/types.ts';

export type Teinte = 'rose' | 'corail' | 'abricot' | 'soleil' | 'menthe' | 'ciel' | 'lilas' | 'nuit' | 'brume';
export type FormeId = 'fleur' | 'petale' | 'eventail' | 'spirale' | 'pilule' | 'pale' | 'tri1' | 'tri2' | 'tri3';
export const Forme = ({ n, size, style, className }: { n: FormeId; size?: number | string; style?: CSSProperties; className?: string }) => <img src={`./formes/${n}.webp`} width={size as number} height={size as number} alt="" draggable={false} decoding="async" className={className} style={{ display: 'block', ...style }} />;

/* ---------- Une émotion, une couleur ---------- */
export const MOOD: Record<string, Teinte> = {
  calm: 'menthe', happy: 'rose', joyful: 'soleil', confident: 'abricot', loving: 'corail', grateful: 'soleil', sensitive: 'lilas', sad: 'ciel', anxious: 'nuit', irritable: 'corail', angry: 'corail', swings: 'lilas', overwhelmed: 'abricot', guilty: 'nuit', empty: 'brume', flat: 'brume', dark: 'nuit',
};
const H: Record<Teinte, string> = { rose: '#f99dba', corail: '#ff9c85', abricot: '#ffb880', soleil: '#ffd673', menthe: '#93d9b9', ciel: '#9ac3ff', lilas: '#bba7ff', nuit: '#9aa4ec', brume: '#cbc4d7' };
/** Pastille mate d'une émotion. */
export const Orb = ({ t, size = 40, style }: { t: Teinte; size?: number; style?: CSSProperties }) => <span className="orb" aria-hidden="true" style={{ width: size, height: size, '--h': H[t], ...style } as CSSProperties} />;
/** Deux tons par teinte : le bout du pétale, puis le cœur. */
const PET: Record<Teinte, [string, string]> = { rose: ['#ff7aa5', '#e9336f'], corail: ['#ffa98a', '#ff6b4c'], abricot: ['#ffd596', '#ffa84f'], soleil: ['#ffe9a3', '#f4c23c'], menthe: ['#a9ebcf', '#48bb8d'], ciel: ['#b3d4ff', '#5f97f3'], lilas: ['#b7a2ff', '#7a5cec'], nuit: ['#aab3f1', '#5863c4'], brume: ['#e6e0ec', '#b8b0c4'] };
/** Le contour d'un pétale : une goutte pointée vers le cœur de la fleur. */
const GOUTTE = 'M0,0C-23.4,-10.75 -29.72,-21.69 -49.53,-36.15A84,84 0 1 1 49.53,-36.15C29.72,-21.69 17.37,-19.01 0,0Z';
/** La fleur du logo, un pétale par émotion (quatre au plus). Les pétales qui manquent restent pâles. */
export const Bouquet = ({ t, size = 150, r = 20, style }: { t: Teinte[]; size?: number; r?: number; style?: CSSProperties }) => {
  const id = useId(), c = [0, 1, 2, 3].map(i => (t[i] ? PET[t[i]] : ['#ffffff', '#f3eff7']));
  const P = (i: number) => <g transform={`rotate(${i * 90})`}><path d={GOUTTE} fill={`url(#${id}${i})`} /></g>;
  const O = (i: number, j: number) => <g transform={`rotate(${j * 90})`} clipPath={`url(#${id}c)`}><g transform={`rotate(${(i - j) * 90})`}><path d={GOUTTE} fill="#5a1038" opacity={0.2} filter={`url(#${id}f)`} /></g></g>;
  return <svg viewBox="-192 -192 384 384" width={size} height={size} aria-hidden="true" style={style}><defs>{c.map(([x, y], i) => <linearGradient key={i} id={`${id}${i}`} gradientUnits="userSpaceOnUse" x1="42" y1="-188" x2="-17" y2="0"><stop offset=".06" stopColor={x} /><stop offset=".94" stopColor={y} /></linearGradient>)}<filter id={id + 'f'} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9" /></filter><clipPath id={id + 'c'}><path d={GOUTTE} /></clipPath><clipPath id={id + 'h'}><rect x="-600" y="-600" width="600" height="1200" /></clipPath></defs>
    <g transform={`rotate(${r})`}>{P(0)}{O(1, 0)}{P(1)}{O(2, 1)}{P(2)}{O(3, 2)}{P(3)}<g clipPath={`url(#${id}h)`}>{O(0, 3)}{P(0)}</g></g></svg>;
};
/** L'émotion principale d'une journée. */
export const moodOf = (l?: DayLog) => l?.sel.mood?.find(x => MOOD[x]) ?? null;
/** Fonds clairs assortis. */
export const LUEUR: Record<Teinte, string> = { rose: '#fdeaf0,#fad3df', corail: '#fdece6,#f9d4c9', abricot: '#fef2e4,#fbdfc2', soleil: '#fdf6de,#f8e6b0', menthe: '#e8f6ef,#cdeadd', ciel: '#e9f2fd,#cfe0f8', lilas: '#f2ecfd,#ded0f8', nuit: '#ebedf9,#ccd1ee', brume: '#f5f3f7,#e2dde8' };
/** Version pleine de chaque teinte, pour les barres. */
export const TON: Record<Teinte, string> = { rose: '#ee86a8', corail: '#ea7f62', abricot: '#eda062', soleil: '#dfb945', menthe: '#6dbb9a', ciel: '#7ba6ec', lilas: '#a28cf2', nuit: '#7d86cc', brume: '#aba3b6' };
export const lueur = (t: Teinte, a = 150) => { const [x, y] = LUEUR[t].split(','); return `linear-gradient(${a}deg, ${x}, ${y})`; };

/** La Lune : p va de 0 (nouvelle) à 1, l'ombre suit la phase du soir. */
export function Lune({ p, size = 150 }: { p: number; size?: number }) {
  const id = useId(), k = Math.cos(2 * Math.PI * p), w = p <= 0.5, r = 36.8;
  return <svg viewBox="10 10 80 80" width={size} height={size} aria-hidden="true"><defs><clipPath id={id}><circle cx={50} cy={50} r={r} /></clipPath><filter id={id + 'f'} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={1.5} /></filter></defs><radialGradient id={id + 'g'} cx="38%" cy="30%" r="78%"><stop offset="0" stopColor="#fffdf8" /><stop offset=".55" stopColor="#f4ebfa" /><stop offset="1" stopColor="#d3c6ec" /></radialGradient><circle cx={50} cy={50} r={r} fill={`url(#${id}g)`} /><g clipPath={`url(#${id})`}><path filter={`url(#${id}f)`} d={`M50,${48 - r}A${r + 2},${r + 2} 0 0 ${w ? 0 : 1} 50,${52 + r}A${Math.abs(k) * r},${r + 2} 0 0 ${(k > 0) === w ? 0 : 1} 50,${48 - r}`} fill="#373154" opacity={0.86} /></g></svg>;
}

/* ---------- Quelle image, quel jour ? ---------- */
export interface Scene { f: FormeId; t: Teinte }
export function scene(m: Model, d: number): Scene {
  const i = m.info(d);
  if (m.mode === 'pregnant') return { f: 'tri2', t: 'corail' };
  if (!m.cur) return { f: 'fleur', t: 'rose' };
  if (i.real || (i.pred && d > m.today)) return { f: 'fleur', t: 'rose' };
  if (m.mode === 'hormonal') return { f: m.pack ? 'pilule' : 'spirale', t: 'lilas' };
  if (m.late > 0 && d > m.today - m.late && d <= m.today) return { f: 'fleur', t: 'brume' };
  return { f: 'fleur', t: ({ period: 'rose', follicular: 'corail', fertile: 'lilas', ovulation: 'lilas', luteal: 'abricot', pms: 'abricot' } as const)[i.phase ?? 'follicular'] };
}
