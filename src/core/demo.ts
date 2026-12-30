// Journal d'exemple : sert au mode découverte, aux tests et au profil leurre.
import { iso } from './date.ts';
import { defaults, emptyLog, type DayLog, type Flow, type State } from './types.ts';

const rnd = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function demo(today: number, elapsed = 22, seed = 11): State {
  const st = defaults(), r = rnd(seed), L = [29, 28, 30, 27, 28, 31, 28, 29, 27, 29];
  st.onboarded = true;
  Object.assign(st.profile, { name: 'Camille', birthYear: new Date(today * 86_400_000).getUTCFullYear() - 29, goal: 'track', regularity: 'var', avgCycle: 28, avgPeriod: 5, usualFlow: 3, usualPain: 6, products: ['tampon', 'pad', 'panty'], sexlife: 'yes', conditions: ['spm'], doubts: ['normal', 'mood'] });
  let s = today - elapsed - L.reduce((a, b) => a + b, 0);
  const set = (l: DayLog, c: string, ...x: string[]) => { l.sel[c] = [...new Set([...(l.sel[c] ?? []), ...x])]; };
  for (let k = 0; k <= L.length; k++) {
    const len = L[k] ?? 28, plen = 4 + Math.round(r() * 1.4), full = k > L.length - 5;
    st.periods.push({ s: iso(s), e: iso(s + plen - 1) });
    for (let i = 0; i < len && s + i <= today; i++) {
      const d = s + i, left = len - i, l = emptyLog();
      if (i < plen) l.flow = ([3, 4, 3, 2, 2, 1] as Flow[])[i];
      if (r() < 0.16 && i >= plen) { st.logs[iso(d)] = l; continue; }
      const short = r() < 0.3; l.num.sleep = Math.round((short ? 330 + r() * 50 : 425 + r() * 80) / 5) * 5; l.num.sleepq = short ? 2 : 4;
      l.num.water = 3 + Math.floor(r() * 5);
      if (i < 3) { set(l, 'pain', 'cramps'); l.num.pain = [6, 7, 4][i] - Math.floor(r() * 2); if (r() < 0.6) set(l, 'pain', 'back'); l.zones = { belly: i < 2 ? 3 : 2, low: 2 }; }
      else if (short ? r() < 0.5 : r() < 0.07) { set(l, 'pain', 'head'); l.num.pain = 3 + Math.floor(r() * 3); }
      if (left <= 6) { if (r() < 0.75) set(l, 'mood', 'irritable'); if (r() < 0.5) set(l, 'mood', 'sad'); if (r() < 0.6) set(l, 'craving', 'sweet', 'choco'); if (r() < 0.5) set(l, 'breast', 'tender'); if (r() < 0.5) set(l, 'digestion', 'bloat'); set(l, 'energy', r() < 0.6 ? 'tired' : 'drained'); }
      else if (i < 2) set(l, 'energy', 'drained'); else if (i > 6 && i < 17) { set(l, 'energy', r() < 0.45 ? 'high' : 'ok'); set(l, 'mood', r() < 0.5 ? 'happy' : 'confident'); if (r() < 0.4) set(l, 'mind', 'productive'); } else { set(l, 'energy', r() < 0.4 ? 'tired' : 'ok'); set(l, 'mood', r() < 0.6 ? 'calm' : 'sensitive'); }
      if (r() < 0.32) { set(l, 'exercise', ['walk', 'yoga', 'pilates', 'run'][Math.floor(r() * 4)]); l.num.exmin = 25 + Math.floor(r() * 8) * 5; }
      if (r() < 0.14) set(l, 'life', 'alcohol'); if (r() < 0.12) set(l, 'life', 'stress'); if (r() < 0.2) set(l, 'mindful', 'meditation');
      const o = len - 13; if (i >= o - 3 && i <= o) set(l, 'discharge', i >= o - 1 ? 'egg' : 'watery');
      if (i >= o - 2 && i <= o && r() < 0.4) set(l, 'sex', 'protected', ...(r() < 0.6 ? ['high'] : []));
      if (left <= 4 && r() < 0.5) set(l, 'skin', 'acne');
      if (full) l.num.temp = +(36.36 + (i > o ? 0.33 : 0) + (r() - 0.5) * 0.1).toFixed(2);
      if (i < plen) l.pads = Array.from({ length: [3, 4, 3, 2, 1, 1][i] }, (_, q) => ({ k: q % 3 === 2 ? ('pad' as const) : ('tampon' as const), s: (i < 2 && q < 2 ? 3 : i < 3 ? 2 : 1) as 1 | 2 | 3 }));
      if (r() < 0.05) l.num.weight = +(61 + r() * 1.6).toFixed(1);
      st.logs[iso(d)] = l;
      if (i === 0 && k > 3) st.remedies.push({ id: `d${k}a`, k: 'heat', at: d * 86_400_000 + 3.6e7, before: 7, after: 4 - (k % 2) }, { id: `d${k}b`, k: k % 2 ? 'nsaid' : 'breath', at: d * 86_400_000 + 5e7, before: 6, after: k % 2 ? 2 : 5 });
    }
    s += len;
  }
  st.stock = { tampon: 6, pad: 9 }; st.comfort = ['Un plaid et une tisane', 'Appeler Inès', 'Ma playlist douce'];
  st.capsules = [{ id: 'c1', text: 'Ce n’est pas toi, c’est J-3. Dans cinq jours tu te sentiras mieux.', day: 3, from: 'end', made: iso(today - 40) }];
  return st;
}
