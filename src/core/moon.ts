// Phase de la Lune (approximation à quelques heures près).
const SYNODIC = 29.530588853;
const REF = Date.UTC(2000, 0, 6, 18, 14) / 86_400_000; // nouvelle lune de référence
export const moonAge = (d: number) => (((d + 0.5 - REF) % SYNODIC) + SYNODIC) % SYNODIC;
export const moonPhase = (d: number) => moonAge(d) / SYNODIC; // 0 nouvelle, 0,5 pleine
export const moonName = (d: number) => {
  const p = moonPhase(d);
  return p < 0.034 || p > 0.966 ? 'Nouvelle lune' : p < 0.216 ? 'Premier croissant' : p < 0.284 ? 'Premier quartier' : p < 0.466 ? 'Gibbeuse croissante' : p < 0.534 ? 'Pleine lune' : p < 0.716 ? 'Gibbeuse décroissante' : p < 0.784 ? 'Dernier quartier' : 'Dernier croissant';
};
/** Test de Rayleigh : les débuts de règles tombent-ils toujours à la même phase ? Renvoie la concentration (0-1) et la probabilité que ce soit le hasard. */
export function moonTest(starts: number[]): { r: number; p: number; phase: number; n: number } {
  const n = starts.length;
  let x = 0, y = 0;
  for (const s of starts) { const a = 2 * Math.PI * moonPhase(s); x += Math.cos(a); y += Math.sin(a); }
  const r = n ? Math.hypot(x, y) / n : 0, z = n * r * r;
  const p = n ? Math.min(1, Math.exp(-z) * (1 + (2 * z - z * z) / (4 * n))) : 1;
  return { r, p: Math.max(0, p), phase: ((Math.atan2(y, x) / (2 * Math.PI)) + 1) % 1, n };
}
