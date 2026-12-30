import { pad } from './date.ts';
export { at, iso, num, parts, plural, rel, short } from './date.ts';
/** HH:MM décalé de n minutes, sans changer de jour. */
export const add2 = (t: string, n: number) => { const x = Math.min(23 * 60 + 58, Math.max(0, +t.slice(0, 2) * 60 + +t.slice(3, 5) + n)); return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };
