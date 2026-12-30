// Les Perles : une petite famille de personnages dessinés pour Nacre. Chaque moment du cycle a le sien, chaque émotion a son visage.
import { useId, type CSSProperties, type ReactNode } from 'react';
import type { Model } from '../core/model.ts';
import type { DayLog } from '../core/types.ts';
import { cx } from './kit.tsx';

export type Tone = 'rose' | 'blue' | 'green' | 'violet' | 'orange' | 'coral' | 'yellow' | 'grey' | 'peach' | 'night';
/** Du plus clair au plus profond. */
export const TONE: Record<Tone, [string, string, string, string]> = {
  rose: ['#ffd9e6', '#ff9dbf', '#ff6b9e', '#e2447d'], blue: ['#d3e8ff', '#8fc1ff', '#4f97fb', '#2a6fe0'], green: ['#c9f3db', '#6fd9a8', '#27ac7c', '#0c8159'],
  violet: ['#eadcff', '#c3a2fd', '#9b6cf6', '#7446d8'], orange: ['#ffe5c2', '#ffbe75', '#fb9333', '#e0700b'], coral: ['#ffd7cc', '#ff9c86', '#f4664d', '#cf4029'],
  yellow: ['#fff3c4', '#ffdf7a', '#fbc22f', '#dd9c08'], grey: ['#f0eef4', '#d6d2de', '#b4aec0', '#8f889d'], peach: ['#ffe8dc', '#ffc4a8', '#ff9a78', '#ea7450'], night: ['#cfd3f2', '#8d95d8', '#5b63b6', '#3d4391'],
};

export type Eyes = 'open' | 'up' | 'sleepy' | 'closed' | 'happy' | 'worried' | 'angry' | 'love' | 'squeeze' | 'small' | 'wink';
export type Mouth = 'smile' | 'tiny' | 'grin' | 'o' | 'flat' | 'sad' | 'wavy' | 'smirk' | 'none';
const INK = '#221a2b';

/** Un visage, centré sur 0,0. Les yeux sont deux perles noires. */
export function Visage({ eyes, mouth, look = [0, 0], s = 1, gap = 29, cheeks = true, tear, blink }: { eyes: Eyes; mouth: Mouth; look?: [number, number]; s?: number; gap?: number; cheeks?: boolean; tear?: boolean; blink?: boolean }) {
  const [lx, ly] = look, line = { fill: 'none', stroke: INK, strokeWidth: 6.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const id = useId();
  const eye = (k: -1 | 1) => {
    const kind = eyes === 'wink' ? (k < 0 ? 'open' : 'happy') : eyes, x = k * gap;
    if (kind === 'happy') return <path key={k} d={`M${x - 14},5Q${x},-17 ${x + 14},5`} {...line} strokeWidth={7} />;
    if (kind === 'closed') return <path key={k} d={`M${x - 14},-3Q${x},14 ${x + 14},-3`} {...line} strokeWidth={6.6} />;
    if (kind === 'squeeze') return <path key={k} d={`M${x - k * 11},-10L${x + k * 9},0L${x - k * 11},10`} {...line} />;
    if (kind === 'love') return <path key={k} d={`M${x},15C${x - 26},-2 ${x - 14},-20 ${x},-8C${x + 14},-20 ${x + 26},-2 ${x},15Z`} fill="#d81e5b" stroke="#d81e5b" strokeWidth={2} strokeLinejoin="round" />;
    if (kind === 'small') return <circle key={k} cx={x} cy={0} r={6.5} fill={INK} />;
    const rx = 14.5, ry = kind === 'up' ? 19 : 18, clip = kind === 'sleepy' || kind === 'angry', dx = lx * 4, dy = (kind === 'up' ? -3 : 0) + ly * 3;
    return (
      <g key={k}>
        {clip && <clipPath id={`${id}${k}`}><path d={kind === 'sleepy' ? `M${x - 30},1H${x + 30}V40H${x - 30}Z` : `M${x - 30},${k * 13 - 6}L${x + 30},${-k * 13 - 6}V40H${x - 30}Z`} /></clipPath>}
        <g clipPath={clip ? `url(#${id}${k})` : undefined}>
          <ellipse cx={x + dx} cy={dy} rx={rx} ry={ry} fill={INK} />
          <circle cx={x + dx - 4.6 + lx * 2} cy={dy + (clip ? 7 : -6.6) + ly * 2} r={clip ? 3.4 : 5} fill="#fff" />
          {!clip && <circle cx={x + dx + 4.6 + lx * 2} cy={dy + 6.4 + ly * 2} r={2.3} fill="#fff" opacity={0.75} />}
        </g>
        {kind === 'sleepy' && <path d={`M${x - 16},0H${x + 16}`} {...line} strokeWidth={5.4} />}
        {kind === 'angry' && <path d={`M${x - 16},${k * 7 - 6}L${x + 16},${-k * 7 - 6}`} {...line} strokeWidth={5.8} />}
        {kind === 'worried' && <path d={`M${x - 11},${-24 - k * 3.5}L${x + 11},${-24 + k * 3.5}`} {...line} strokeWidth={4.8} />}
      </g>
    );
  };
  const y = eyes === 'happy' || eyes === 'closed' ? 19 : 28;
  return (
    <g transform={`scale(${s})`}>
      {cheeks && <g fill="#ff3d78" opacity={0.26}><ellipse cx={-gap - 19} cy={23} rx={12} ry={7.5} /><ellipse cx={gap + 19} cy={23} rx={12} ry={7.5} /></g>}
      <g className={blink ? 'blink' : undefined}>{eye(-1)}{eye(1)}</g>
      {mouth === 'smile' && <path d={`M-12,${y}Q0,${y + 14} 12,${y}`} {...line} />}
      {mouth === 'tiny' && <path d={`M-7,${y + 1}Q0,${y + 9} 7,${y + 1}`} {...line} strokeWidth={5.6} />}
      {mouth === 'smirk' && <path d={`M-10,${y + 5}Q4,${y + 9} 13,${y - 3}`} {...line} />}
      {mouth === 'grin' && <><path d={`M-17,${y - 2}H17Q15,${y + 20} 0,${y + 20}T-17,${y - 2}Z`} fill={INK} stroke={INK} strokeWidth={4} strokeLinejoin="round" /><ellipse cx={0} cy={y + 15} rx={8.5} ry={5} fill="#ff7ba4" /></>}
      {mouth === 'o' && <ellipse cx={0} cy={y + 6} rx={6.6} ry={8.4} fill={INK} />}
      {mouth === 'flat' && <path d={`M-10,${y + 4}H10`} {...line} />}
      {mouth === 'sad' && <path d={`M-12,${y + 11}Q0,${y - 3} 12,${y + 11}`} {...line} />}
      {mouth === 'wavy' && <path d={`M-15,${y + 5}q3.75,-8 7.5,0t7.5,0t7.5,0t7.5,0`} {...line} strokeWidth={5.4} />}
      {tear && <path d={`M${gap + 9},17c5,7 8,11 8,15a8,8 0 0 1 -16,0c0,-4 3,-8 8,-15z`} fill="#8fd0ff" stroke="#fff" strokeWidth={2} />}
    </g>
  );
}

/* ---------- Les silhouettes ---------- */
const arc = (r: (t: number) => number, a: number, z: number, x: number, y: number, n = 150) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((z - a) * i) / n, q = r(t); return `${(x + q * Math.sin(t)).toFixed(1)},${(y - q * Math.cos(t)).toFixed(1)}`; }).join('L');
/** Bord festonné : n pétales arrondis. */
const petals = (n: number, r: number, a: number) => 'M' + arc(t => r + a * Math.abs(Math.cos((n * t) / 2)) ** 0.75, 0, Math.PI * 2, 120, 130, 210) + 'Z';
/** Éventail de coquille Saint-Jacques. */
const fan = 'M' + arc(t => 101 + 9 * Math.abs(Math.cos(t * 7.33)) ** 0.7, -1.5, 1.5, 120, 142) + 'C218 184 188 204 162 217C148 231 92 231 78 217C52 204 22 184 19 135Z';
export type Kind = 'goutte' | 'pousse' | 'fleur' | 'ovule' | 'coquille' | 'nuage' | 'duo' | 'perle';
const BODY: Record<Kind, { d: string; y: number; t: Tone }> = {
  goutte: { d: 'M113 24C121 8 145 13 144 33C142 60 168 82 188 107C204 127 214 146 214 166C214 207 173 230 120 230S26 207 26 166C26 112 92 78 113 24Z', y: 156, t: 'rose' },
  pousse: { d: 'M120 50A90 90 0 1 1 119.9 50Z', y: 134, t: 'blue' },
  fleur: { d: petals(8, 76, 24), y: 124, t: 'green' },
  ovule: { d: 'M120 44A88 88 0 1 1 119.9 44Z', y: 126, t: 'violet' },
  coquille: { d: fan, y: 138, t: 'orange' },
  nuage: { d: 'M66 220C32 220 12 197 16 168C19 146 36 132 56 130C54 90 86 60 124 62C158 64 182 88 185 118C210 118 230 140 227 169C224 200 201 220 171 220Z', y: 148, t: 'orange' },
  duo: { d: 'M112 26A94 94 0 1 1 111.9 26Z', y: 112, t: 'peach' },
  perle: { d: 'M120 34A94 94 0 1 1 119.9 34Z', y: 122, t: 'grey' },
};

export interface PerleProps { kind: Kind; tone?: Tone; eyes?: Eyes; mouth?: Mouth; look?: [number, number]; size?: number | string; still?: boolean; shadow?: boolean; style?: CSSProperties; className?: string; tear?: boolean }
export function Perle({ kind, tone, eyes = 'open', mouth = 'smile', look, size = 180, still, shadow = true, style, className, tear }: PerleProps) {
  const id = useId(), b = BODY[kind], [h, l, m, d] = TONE[tone ?? b.t], u = (k: string) => `url(#${id}${k})`;
  return (
    <svg viewBox="0 0 240 240" width={size} height={size} style={{ display: 'block', overflow: 'visible', ...style }} className={cx(!still && 'perle', className)} aria-hidden="true">
      <defs>
        <radialGradient id={id + 'b'} cx=".34" cy=".24" r=".95"><stop offset="0" stopColor={h} /><stop offset=".34" stopColor={l} /><stop offset=".72" stopColor={m} /><stop offset="1" stopColor={d} /></radialGradient>
        <radialGradient id={id + 'r'} cx=".5" cy=".55" r=".6"><stop offset=".68" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".62" /></radialGradient>
        <radialGradient id={id + 'g'}><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <pattern id={id + 'n'} width="74" height="74" patternUnits="userSpaceOnUse"><image href="./grain.png" width="74" height="74" /></pattern>
        <radialGradient id={id + 'p'} cx=".34" cy=".28" r=".85"><stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#f3ecfb" /><stop offset="1" stopColor="#c9b6ea" /></radialGradient>
      </defs>
      {shadow && <ellipse cx={kind === 'duo' ? 126 : 120} cy={234} rx={72} ry={7} fill={d} opacity={0.16} />}
      <g className="corps">
        {kind === 'ovule' && <path d="M30 178C-8 152 20 122 74 104" transform="rotate(4 120 130)" fill="none" stroke="#cdb4ff" strokeWidth={6} strokeLinecap="round" />}
        {kind === 'pousse' && <g><path d="M120 54C120 46 120 42 119 36" stroke="#1d7f5a" strokeWidth={7} strokeLinecap="round" /><path d="M119 38C98 42 80 32 74 10C98 4 116 16 119 38Z" fill="#6fd9a8" /><path d="M119 38C118 14 138 0 166 6C164 30 144 44 119 38Z" fill="#27ac7c" /></g>}
        <path d={b.d} fill={u('b')} /><path d={b.d} fill={u('r')} /><path d={b.d} fill={u('n')} />
        {kind === 'coquille' && <g fill="none" stroke={d} strokeOpacity={0.3} strokeWidth={4.5} strokeLinecap="round"><path d="M32,94L53,106M60,62L74,81M99,44L104,68M141,44L136,68M180,62L166,81M208,94L187,106" /></g>}
        <ellipse cx={kind === 'goutte' ? 76 : 82} cy={kind === 'goutte' ? 128 : kind === 'nuage' ? 104 : 82} rx={34} ry={24} transform={`rotate(-34 80 ${kind === 'goutte' ? 128 : 84})`} fill={u('g')} />
        {kind === 'ovule' && <><path d="M30 178C62 200 176 176 208 122C222 98 206 84 176 82" transform="rotate(4 120 130)" fill="none" stroke="#e9dcff" strokeWidth={7} strokeLinecap="round" /><circle cx={203} cy={132} r={17} fill={u('p')} /></>}
        <g transform={`translate(${kind === 'duo' ? 104 : 120} ${b.y})`}><Visage eyes={eyes} mouth={mouth} look={look} tear={tear} blink={!still && (eyes === 'open' || eyes === 'up' || eyes === 'worried')} s={kind === 'ovule' ? 0.94 : 1} /></g>
        {kind === 'duo' && <g transform="translate(176 186)"><circle r={45} fill="#fff" opacity={0.7} /><circle r={40} fill={u('p')} /><g transform="translate(0 2)"><Visage eyes="closed" mouth="tiny" s={0.44} /></g></g>}
      </g>
    </svg>
  );
}

/* ---------- Visages d'émotion ---------- */
export const MOOD: Record<string, { t: Tone; e: Eyes; m: Mouth; tear?: boolean }> = {
  calm: { t: 'green', e: 'closed', m: 'smile' }, happy: { t: 'rose', e: 'open', m: 'smile' }, joyful: { t: 'yellow', e: 'happy', m: 'grin' }, confident: { t: 'blue', e: 'open', m: 'smirk' }, loving: { t: 'rose', e: 'love', m: 'smile' },
  grateful: { t: 'yellow', e: 'closed', m: 'tiny' }, sensitive: { t: 'peach', e: 'up', m: 'wavy' }, sad: { t: 'blue', e: 'worried', m: 'sad', tear: true }, anxious: { t: 'violet', e: 'worried', m: 'wavy' }, irritable: { t: 'orange', e: 'sleepy', m: 'flat' },
  angry: { t: 'coral', e: 'angry', m: 'sad' }, swings: { t: 'violet', e: 'wink', m: 'wavy' }, overwhelmed: { t: 'orange', e: 'squeeze', m: 'wavy' }, guilty: { t: 'night', e: 'worried', m: 'flat' }, empty: { t: 'grey', e: 'small', m: 'flat' }, flat: { t: 'grey', e: 'sleepy', m: 'flat' }, dark: { t: 'night', e: 'closed', m: 'none' },
};
/** Échelle de 1 à 5 : qualité du sommeil, plaisir... */
const NOTE: typeof MOOD = { q1: { t: 'blue', e: 'worried', m: 'sad' }, q2: { t: 'violet', e: 'sleepy', m: 'flat' }, q3: { t: 'yellow', e: 'open', m: 'flat' }, q4: { t: 'green', e: 'open', m: 'smile' }, q5: { t: 'rose', e: 'happy', m: 'grin' } };
export function Face({ id, size = 40, style }: { id: string; size?: number; style?: CSSProperties }) {
  const f = MOOD[id] ?? NOTE[id] ?? MOOD.flat, g = useId(), [h, l, m, d] = TONE[f.t];
  return <svg viewBox="0 0 120 120" width={size} height={size} style={{ display: 'block', flex: 'none', ...style }} aria-hidden="true"><defs><radialGradient id={g} cx=".34" cy=".26" r=".92"><stop offset="0" stopColor={h} /><stop offset=".3" stopColor={l} /><stop offset=".74" stopColor={m} /><stop offset="1" stopColor={d} /></radialGradient></defs><circle cx={60} cy={60} r={58} fill={`url(#${g})`} /><g transform="translate(60 53)"><Visage eyes={f.e} mouth={f.m} s={1} gap={24} cheeks={false} tear={f.tear} /></g></svg>;
}
/** L'émotion principale d'une journée. */
export const moodOf = (l?: DayLog) => l?.sel.mood?.find(x => MOOD[x]) ?? null;

/* ---------- Quelle perle, quel jour ? ---------- */
export function persona(m: Model, d: number): PerleProps & { tone: Tone } {
  const i = m.info(d);
  if (m.mode === 'pregnant') return { kind: 'duo', tone: 'peach', eyes: 'happy', mouth: 'smile' };
  if (i.real || (i.pred && d > m.today)) return { kind: 'goutte', tone: 'rose', eyes: 'closed', mouth: 'tiny' };
  if (m.mode === 'cycle' && m.late > 0 && d >= m.today - m.late + 1 && d <= m.today) return { kind: 'perle', tone: 'grey', eyes: 'worried', mouth: 'wavy' };
  if (!m.fertility) return { kind: 'perle', tone: 'violet', eyes: 'open', mouth: 'smile' };
  switch (i.phase) {
    case 'follicular': return { kind: 'pousse', tone: 'blue', eyes: 'up', mouth: 'smile' };
    case 'fertile': return { kind: 'fleur', tone: 'green', eyes: 'open', mouth: 'grin' };
    case 'ovulation': return { kind: 'ovule', tone: 'violet', eyes: 'happy', mouth: 'smile' };
    case 'luteal': return { kind: 'coquille', tone: 'orange', eyes: 'open', mouth: 'smile' };
    case 'pms': return { kind: 'nuage', tone: 'orange', eyes: 'up', mouth: 'tiny' };
    default: return { kind: 'perle', tone: 'grey', eyes: 'open', mouth: 'smile' };
  }
}

/** Mot mis en couleur dans une grande phrase. */
export const Hi = ({ t, children }: { t: Tone; children: ReactNode }) => <span className="hi" style={{ background: `linear-gradient(100deg, ${TONE[t][2]}, ${TONE[t][3]})` }}>{children}</span>;
