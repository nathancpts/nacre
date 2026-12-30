// Le cadran : un cycle est un collier, chaque jour est une perle. On le parcourt du doigt, et le personnage au centre change avec le jour.
import { useRef, useState } from 'react';
import { between, cap, long, plural, short, stop } from '../core/date.ts';
import { fertLabel, PHASES, status, type Model } from '../core/model.ts';
import { native } from '../native/bridge.ts';
import { Perle, persona } from './perle.tsx';

/** Dégradés des perles, posés une seule fois à la racine : un dégradé placé dans un écran masqué disparaît partout. */
export const PearlDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>{([['n', '--pearl1', '--pearl2', '--pearl3'], ['r', 0, 0, 0], ['f', 0, 0, 0], ['o', 0, 0, 0], ['l', 0, 0, 0]] as const).map(([k, a, b, c]) => {
    const S: Record<string, [string, string, string]> = { r: ['#ffc6da', '#ff6b9e', '#e2447d'], f: ['#a5e7c9', '#27ac7c', '#0c8159'], o: ['#dcc8ff', '#9b6cf6', '#7446d8'], l: ['#ffe5c2', '#ffb866', '#f0851d'] };
    const [x, y, z] = S[k] ?? [`var(${a})`, `var(${b})`, `var(${c})`];
    return <radialGradient key={k} id={'pg-' + k} cx=".34" cy=".28" r=".84"><stop offset="0" stopColor={x} /><stop offset=".48" stopColor={y} /><stop offset="1" stopColor={z} /></radialGradient>;
  })}</defs></svg>
);

export function Dial({ m, onPick }: { m: Model; onPick?: (d: number) => void }) {
  const [sel, set] = useState<number | null>(null), ref = useRef<SVGSVGElement>(null), drag = useRef(false);
  const hor = m.mode === 'hormonal' && m.pack, s0 = hor ? m.today - m.pack!.day + 1 : m.cur?.s ?? m.today;
  const N = hor ? m.pack!.on + m.pack!.off : m.cur ? Math.max(m.cur.day + (m.cur.onPeriod ? 3 : 0), m.next ? m.next.mode - s0 : 28, 20) : 28;
  const R = 158, step = 352 / N, base = Math.min(12.2, (Math.PI * R * (step / 180)) / 2 - 1.5);
  const ang = (i: number) => ((-86 + i * step + step / 2) * Math.PI) / 180, st = status(m), T = m.today;
  const pick = (e: React.PointerEvent) => {
    if (!m.cur) return;
    const b = ref.current!.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 380 - 190, y = ((e.clientY - b.top) / b.height) * 380 - 190, dist = Math.hypot(x, y);
    if (!drag.current && (dist < 118 || dist > 200)) return;
    let a = (Math.atan2(y, x) * 180) / Math.PI + 86; a = ((a % 360) + 360) % 360;
    const d = s0 + Math.min(N - 1, Math.floor(a / step));
    if (d !== sel) { native.haptic('tick'); set(d); }
    drag.current = true;
  };
  const end = () => { if (drag.current) { drag.current = false; setTimeout(() => { if (!drag.current) set(null); }, 1700); } };
    const T0 = sel ?? T, q0 = m.info(T0), kd = T0 - s0, a0 = ang(Math.max(0, Math.min(N - 1, kd)));
  const cap1 = sel !== null ? cap(long(sel)) : hor ? st.kicker : m.cur ? (m.cur.onPeriod ? 'Règles' : `Jour ${m.cur.day}`) : 'Bienvenue';
  const cap2 = !m.cur ? 'À toi de jouer' : hor ? (sel !== null ? (m.pack!.on >= kd + 1 ? `Jour ${kd + 1}` : 'Pause') : st.big) : sel === null && m.late > 0 ? `${plural(m.late, 'jour')} de retard` : sel === null && m.cur.onPeriod ? `Jour ${m.cur.day}` : q0.pred && !q0.real ? 'Règles prévues' : q0.phase ? PHASES[q0.phase].l : st.big;
  const who = persona(m, T0);
  return (
    <div className="dial">
      <svg ref={ref} viewBox="0 0 380 380" role="img" aria-label={`${st.kicker} ${st.big}. ${st.sub}`} onPointerDown={e => { pick(e); if (drag.current) e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={e => { if (drag.current) pick(e); }} onPointerUp={e => { const d = sel; end(); if (d !== null && onPick && e.detail === 2) onPick(d); }} onPointerCancel={end}>
        {Array.from({ length: N }, (_, k) => {
          const d = s0 + k, q = m.info(d), a = ang(k), x = 190 + R * Math.cos(a), y = 190 + R * Math.sin(a), now = d === T, on = d === sel, fut = d > T;
          const kind = !m.cur ? (k < 5 ? 'r' : k === 14 ? 'o' : k > 9 && k < 14 ? 'f' : 'n') : hor ? (q.real || (k >= m.pack!.on && q.pred) ? 'r' : 'n') : q.real ? 'r' : q.pred ? 'rp' : q.ovu && m.fertility ? 'o' : q.fertile && m.fertility ? 'f' : 'n';
          const late = !hor && m.cur && fut === false && m.late > 0 && k >= N - m.late;
          const maybe = !hor && m.next && fut && d >= m.next.lo && !q.pred ? Math.min(1, 0.3 + m.bleedAt(d) * 1.6) : 0;
          const r = base * (now ? 1.42 : kind === 'o' ? 1.16 : on ? 1.3 : 1) * (fut && kind === 'n' ? 0.86 : 1);
          return (
            <g key={k} style={{ transition: 'opacity .2s' }} opacity={!m.cur ? 0.5 : fut && kind === 'n' && !maybe ? 0.72 : 1}>
              {now && <circle cx={x} cy={y} r={r + 5} fill="none" stroke="var(--ink)" strokeWidth={2.6} />}
              {on && !now && <circle cx={x} cy={y} r={r + 4} fill="none" stroke="var(--ink3)" strokeWidth={2} />}
              {kind === 'rp' ? <circle cx={x} cy={y} r={r - 1} fill="var(--period)" fillOpacity={0.2} stroke="var(--period)" strokeWidth={2.2} /> : <circle cx={x} cy={y} r={r} fill={`url(#pg-${kind})`} fillOpacity={fut && kind !== 'n' ? 0.86 : 1} />}
              {(maybe > 0 || late) && <circle cx={x} cy={y} r={r - 0.6} fill="none" stroke="var(--period)" strokeWidth={2} strokeOpacity={late ? 0.9 : maybe} />}
              {now && m.cur && <text x={x} y={y + 5.4} textAnchor="middle" fontSize={15.5} fontWeight={700} fontFamily="Figtree" fill={kind === 'n' ? 'var(--ink)' : kind === 'rp' ? 'var(--period-t)' : '#fff'}>{hor ? m.pack!.day : m.cur.day}</text>}
            </g>
          );
        })}
      </svg>
      <div className="cap" aria-hidden="true"><span>{cap1}</span><strong>{cap2}</strong></div>
      <div className="hero"><Perle {...who} size="100%" look={[Math.cos(a0), Math.sin(a0) * 0.8]} /></div>
    </div>
  );
}
/** Une ligne sous le cadran : la date et sa marge, ou la fertilité du jour parcouru. */
export const dialNote = (m: Model) => {
  if (m.mode !== 'cycle' || !m.next || !m.cur) return '';
  if (m.cur.onPeriod) return m.starts[0] ? stop(`Prochaines règles vers le ${short(m.next.mode)}`) : '';
  return stop(m.next.hi > m.next.lo ? `Vers le ${short(m.next.mode)}, ${between(m.next.lo, m.next.hi)}` : `Le ${short(m.next.mode)}`);
};
export { fertLabel };
