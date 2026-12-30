// Le cycle : une fleur dont le pétale du moment se tourne vers le texte, un ruban pour les jours. On fait glisser le doigt sur le ruban pour voyager dans le cycle.
import { useId, useRef, useState } from 'react';
import { cap, long, parts, MONTHS, plural, short } from '../core/date.ts';
import { fertLabel, PHASES, status, type Model } from '../core/model.ts';
import { native } from '../native/bridge.ts';
import { Forme, lueur, scene } from './forme.tsx';

/** Dégradés des perles, posés une seule fois à la racine : un dégradé placé dans un écran masqué disparaît partout. */
export const PearlDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>{(['n', 'r', 'f', 'o'] as const).map(k => {
    const S = { n: ['var(--pearl1)', 'var(--pearl2)', 'var(--pearl3)'], r: ['#fbc4d5', '#f286a9', '#e2688f'], f: ['#bfe4d3', '#5cb591', '#3a9a75'], o: ['#d9cefb', '#a28cf2', '#8267dc'] }[k];
    return <radialGradient key={k} id={'pg-' + k} cx=".34" cy=".28" r=".9"><stop offset="0" stopColor={S[0]} /><stop offset=".5" stopColor={S[1]} /><stop offset="1" stopColor={S[2]} /></radialGradient>;
  })}</defs></svg>
);

/** Premier jour affiché et nombre de jours du cycle en cours. */
export const spanOf = (m: Model) => {
  const hor = m.mode === 'hormonal' && !!m.pack, s0 = hor ? m.today - m.pack!.day + 1 : m.cur?.s ?? m.today;
  return { hor, s0, n: hor ? m.pack!.on + m.pack!.off : m.cur ? Math.max(m.cur.day + (m.cur.onPeriod ? 3 : 0), m.next ? m.next.mode - s0 + Math.min(3, Math.round(m.avgPeriod)) : 28, 20) : 28 };
};

const mix = (a: string, b: string, t: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const DAY = { period: '#f07ea3', soon: '#f9bfd1', quiet: '#ffdccf', fertile: '#a6dcc6', ovu: '#a28cf2', luteal: '#ffe1b6' };

function Ribbon({ m, d, set, end }: { m: Model; d: number; set: (d: number) => void; end: () => void }) {
  const id = useId(), ref = useRef<SVGSVGElement>(null), { s0, n, hor } = spanOf(m), W = 360, P = 20, step = (W - 2 * P) / n, X = (k: number) => P + (k + 0.5) * step, x0 = X(Math.max(0, Math.min(n - 1, d - s0)));
  const col = (k: number) => {
    const i = m.info(s0 + k);
    if (!m.cur) return k < 5 ? DAY.soon : k === 14 ? DAY.ovu : k > 8 && k < 14 ? DAY.fertile : k > 14 ? DAY.luteal : DAY.quiet;
    if (hor) return i.real ? DAY.period : k >= m.pack!.on ? DAY.soon : k < m.pack!.day ? '#cbbcf6' : '#e9e2fb';
    if (i.real) return DAY.period; if (i.pred) return DAY.soon;
    if (m.fertility && i.ovu) return DAY.ovu; if (m.fertility && i.fertile) return DAY.fertile;
    const base = i.phase === 'luteal' || i.phase === 'pms' ? DAY.luteal : DAY.quiet;
    return s0 + k > m.today ? mix(base, DAY.soon, Math.min(1, m.bleedAt(s0 + k) * 1.4)) : base;
  };
  let path = ''; for (let x = P; x <= W - P + 0.1; x += 4) path += `${path ? 'L' : 'M'}${x.toFixed(1)},${(42 - 15 * Math.exp(-(((x - x0) / 23) ** 2))).toFixed(2)}`;
  const move = (e: React.PointerEvent) => { const b = ref.current!.getBoundingClientRect(), k = Math.max(0, Math.min(n - 1, Math.floor((((e.clientX - b.left) / b.width) * W - P) / step))); if (s0 + k !== d) { native.haptic('tick'); set(s0 + k); } };
  const k0 = d - s0 + 1, p = parts(d);
  return (
    <svg ref={ref} viewBox={`0 0 ${W} 112`} width="100%" className="ribbon" role="slider" aria-label="Jour du cycle" aria-valuemin={1} aria-valuemax={n} aria-valuenow={k0} aria-valuetext={long(d)} tabIndex={0}
      onKeyDown={e => { const q = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (q) { set(Math.max(s0, Math.min(s0 + n - 1, d + q))); end(); } }}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={e => { if (e.buttons || e.pointerType !== 'mouse') move(e); }} onPointerUp={end} onPointerCancel={end}>
      <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1={P} x2={W - P} y1="0" y2="0">{Array.from({ length: n }, (_, k) => <stop key={k} offset={(k + 0.5) / n} stopColor={col(k)} />)}</linearGradient></defs>
      <path d={path} fill="none" stroke={`url(#${id})`} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x0} cy={27} r={8.5} fill="#fff" />
      {[1, 7, 14, 21, 28, 35].filter(k => k <= n && Math.abs(X(k - 1) - x0) > 34).map(k => <text key={k} x={X(k - 1)} y={86} textAnchor="middle" fontSize={15} fontWeight={500} fill="var(--ink3)">{k}</text>)}
      <text x={Math.max(22, Math.min(W - 22, x0))} y={89} textAnchor="middle" fontSize={27} fontWeight={600} letterSpacing="-.6" fill="var(--ink)">{k0}</text>
      <text x={Math.max(34, Math.min(W - 34, x0))} y={107} textAnchor="middle" fontSize={12.5} fontWeight={500} fill="var(--ink2)">{d === m.today ? 'aujourd’hui' : `${p.d} ${MONTHS[p.m]}`}</text>
    </svg>
  );
}

/** Où en est la fleur : 0 aux règles, 90 en phase folliculaire, 180 à l'ovulation, 270 en phase lutéale, 360 aux règles suivantes. */
export function tour(m: Model, d: number): number {
  const { hor, s0, n } = spanOf(m), k = d - s0 + 0.5;
  if (!m.cur || m.mode !== 'cycle') return m.cur || hor ? (k / n) * 360 : 0;
  const N = Math.max(18, m.next ? m.next.mode - s0 : 28), P = Math.min(m.avgPeriod, N / 3); let O = N - 13.5;
  for (let x = 0; x < N; x++) if (m.info(s0 + x).ovu) { O = x + 0.5; break; }
  O = Math.min(N - 4, Math.max(P + 3, O));
  const X = [P / 2, (P + O) / 2, O, (O + N) / 2, N + P / 2]; if (k >= N) return 330;
  let i = 0; while (i < 3 && k > X[i + 1]) i++;
  return 90 * (i + (k - X[i]) / (X[i + 1] - X[i]));
}

/** « à 2 jours près » : la marge, dite simplement. */
const margin = (m: Model) => { const w = m.next ? Math.max(m.next.hi - m.next.mode, m.next.mode - m.next.lo) : 0; return w ? `, à ${plural(w, 'jour')} près` : ''; };

export function Dial({ m, onPick, fix }: { m: Model; onPick?: (d: number) => void; fix?: { f: ReturnType<typeof scene>; k: string; b: string; s: string } }) {
  const [sel, set] = useState<number | null>(null), t = useRef<ReturnType<typeof setTimeout>>(undefined), T = m.today, d = sel ?? T, i = m.info(d), st = status(m), { hor, s0 } = spanOf(m), S = fix?.f ?? scene(m, d);
  const pick = (x: number) => { clearTimeout(t.current); set(x === T ? null : x); }, end = () => { clearTimeout(t.current); t.current = setTimeout(() => set(null), 3200); };
  const nx = m.next, k = d - s0 + 1, wait = m.mode === 'post' && !nx;
  const kicker = fix?.k ?? (sel !== null ? cap(long(sel)) : hor || wait ? st.kicker : m.cur ? `Jour ${m.cur.day}` : 'Bienvenue');
  const big = fix?.b ?? (wait ? 'Retour de couches' : !m.cur ? 'Ton cycle commence ici' : hor ? (sel !== null ? (m.pack!.on >= k ? `Comprimé ${k}` : 'Pause') : st.big) : m.mode === 'hormonal' ? (m.cur.onPeriod && sel === null ? 'Saignements' : 'Sous contraception') : sel === null && m.late > 0 ? (m.lateOut ? 'Plus long que d’habitude' : 'Dans ta marge habituelle') : i.pred && !i.real ? 'Règles prévues' : i.phase ? PHASES[i.phase].l : st.big);
  const small = fix?.s ?? (wait ? st.sub : !m.cur ? 'Une seule date suffit pour les premières prévisions' : hor ? (sel === null && m.pack!.pause ? m.pack!.text : '') : m.mode === 'hormonal' ? '' : sel !== null ? (m.fertility && !i.real ? `Fertilité ${fertLabel(i.fert).toLowerCase()}` : '') : m.late > 0 ? `Attendues vers le ${short(T - m.late)}` : m.cur.onPeriod ? (nx ? `Les suivantes vers le ${short(nx.mode)}` : '') : nx ? `Règles vers le ${short(nx.mode)}${margin(m)}` : '');
  return (
    <section className="cycle">
      <button className="scene" style={{ background: lueur(S.t) }} onClick={() => onPick?.(d)} aria-label={`${kicker}. ${big}. ${small}`}>
        <span className="obj" key={S.f} style={S.f === 'fleur' ? { transform: `rotate(${(-92 - tour(m, d)).toFixed(1)}deg)` } : undefined}><Forme n={S.f} /></span><span className="txt"><span>{kicker}</span><strong>{big}</strong><em>{small}</em></span>
      </button>
      {!fix && m.cur && <Ribbon m={m} d={d} set={pick} end={end} />}
    </section>
  );
}
export { fertLabel };
