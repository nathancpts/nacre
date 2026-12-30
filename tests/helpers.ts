import { defaults, emptyLog, type State } from '../src/core/types.ts';
import { iso, num } from '../src/core/date.ts';

export const T0 = num('2026-12-30');
export function withCycles(lengths: number[], opt: { plen?: number; elapsed?: number; today?: number; profile?: Partial<State['profile']> } = {}): State {
  const st = defaults();
  Object.assign(st.profile, opt.profile);
  const today = opt.today ?? T0;
  let s = today - (opt.elapsed ?? 10) - lengths.reduce((a, b) => a + b, 0);
  const plen = opt.plen ?? 5;
  st.periods = [];
  for (const L of [...lengths, 0]) { st.periods.push({ s: iso(s), e: iso(s + plen - 1) }); s += L; }
  return st;
}
export const log = (st: State, d: number, f: (l: ReturnType<typeof emptyLog>) => void) => { const k = iso(d); st.logs[k] ??= emptyLog(); f(st.logs[k]); };
/** Générateur pseudo-aléatoire reproductible. */
export const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
