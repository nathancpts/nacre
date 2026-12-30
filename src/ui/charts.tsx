// Graphiques dessinés en SVG. Barres fines, une seule échelle, valeurs lisibles au toucher et en tableau.
import { useId, useRef, useState, type ReactNode } from 'react';
import { native } from '../native/bridge.ts';
import { nf } from '../core/date.ts';
import { Icon, color } from './kit.tsx';

const W = 330;
/** Graduations rondes entre deux bornes. */
export function nice(lo: number, hi: number, n = 3): number[] {
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw - 1e-9)!, r: number[] = [];
  for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + 1e-9; v += s) r.push(+v.toFixed(6));
  return r;
}
function Tip({ x, y, w = W, h, a, b }: { x: number; y: number; w?: number; h: number; a: string; b?: string }) {
  const px = Math.min(86, Math.max(14, (x / w) * 100));
  return <div className="tip" style={{ left: `${px}%`, top: `${(y / h) * 100}%`, marginTop: -8 }}><b>{a}</b>{b}</div>;
}
export function Tabled({ head, rows, children }: { head: string[]; rows: (string | number)[][]; children: ReactNode }) {
  const [t, set] = useState(false);
  return <div>{t ? <div className="sel" style={{ maxHeight: 280, overflowY: 'auto', scrollbarWidth: 'none' }}><table className="tb"><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div> : children}
    <button className="link small" style={{ padding: '10px 0 0' }} onClick={() => set(!t)}>{t ? 'Voir le graphique' : 'Voir en tableau'}</button></div>;
}

export interface Bar { l: string; v: number; hi?: boolean; tip?: string }
/** Colonnes : durée des cycles, protections... band = zone de repère. */
export function Cols({ data, h = 170, band, avg, unit = '', c = 'var(--period)', max, min = 0 }: { data: Bar[]; h?: number; band?: [number, number]; avg?: number; unit?: string; c?: string; max?: number; min?: number }) {
  const [i, set] = useState<number | null>(null);
  const top = max ?? Math.max(...data.map(d => d.v), band ? band[1] : 0, avg ?? 0) * 1.08, b = h - 22, y = (v: number) => b - ((v - min) / (top - min || 1)) * (b - 12);
  const slot = (W - 30) / data.length, bw = Math.min(22, slot - 6);
  const ticks = nice(min, top);
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${h}`} width="100%" role="img" aria-label="Graphique en colonnes" style={{ display: 'block' }}>
        {band && <><rect x={0} y={y(band[1])} width={W - 30} height={y(band[0]) - y(band[1])} fill="var(--good)" opacity={0.09} rx={4} /></>}
        {ticks.map((t, k) => <g key={k}><line x1={0} x2={W - 30} y1={y(t)} y2={y(t)} stroke="var(--sep)" /><text x={W - 24} y={y(t) + 4} fontSize={11} fill="var(--ink2)">{t}</text></g>)}
        {data.map((d, k) => { const x = k * slot + (slot - bw) / 2, yy = y(d.v), r = Math.min(4, b - yy); return (
          <g key={k} onPointerDown={() => { native.haptic('tick'); set(i === k ? null : k); }}><rect x={k * slot} y={0} width={slot} height={h} fill="transparent" />
            <path d={`M${x},${b}V${yy + r}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}V${b}z`} fill={c} opacity={i === null || i === k ? (d.hi === false ? 0.42 : 1) : 0.35} />
            {(data.length <= 8 || k % Math.ceil(data.length / 6) === 0) && <text x={x + bw / 2} y={h - 5} fontSize={11} textAnchor="middle" fill="var(--ink2)">{d.l}</text>}</g>); })}
        {avg !== undefined && <><line x1={0} x2={W - 30} y1={y(avg)} y2={y(avg)} stroke="var(--ink2)" strokeWidth={1.5} strokeDasharray="6 4" /></>}
      </svg>
      {i !== null && <Tip x={i * slot + slot / 2} y={y(data[i].v)} h={h} a={`${nf(data[i].v)}${unit}`} b={data[i].tip ?? data[i].l} />}
    </div>
  );
}

export interface Pt { x: number; v: number; tip?: string }
/** Courbe avec réticule. zones = périodes colorées en fond. */
export function Line({ pts, h = 180, c = 'var(--period)', cover, mark, zones = [], fmt = (v: number) => nf(v), xl, x0, x1, lo, hi, dots = true }: { pts: Pt[]; h?: number; c?: string; cover?: { v: number; l: string }; mark?: { x: number; l: string }; zones?: { a: number; b: number; c: string }[]; fmt?: (v: number) => string; xl?: (x: number) => string; x0?: number; x1?: number; lo?: number; hi?: number; dots?: boolean }) {
  const [i, set] = useState<number | null>(null), ref = useRef<SVGSVGElement>(null);
  if (!pts.length) return null;
  const a = x0 ?? pts[0].x, z = Math.max(a + 1, x1 ?? pts[pts.length - 1].x), vs = [...pts.map(p => p.v), ...(cover ? [cover.v] : [])];
  let mn = lo ?? Math.min(...vs), mx = hi ?? Math.max(...vs); if (mx - mn < 1e-9) { mx += 1; mn -= 1; } const pad = lo === undefined ? (mx - mn) * 0.14 : 0; mn -= pad; mx += hi === undefined ? pad || (mx - mn) * 0.1 : 0;
  const b = h - 22, R = W - 38, X = (x: number) => 6 + ((x - a) / (z - a)) * (R - 12), Y = (v: number) => b - 4 - ((v - mn) / (mx - mn)) * (b - 18);
  const near = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W; let k = 0; pts.forEach((p, j) => { if (Math.abs(X(p.x) - px) < Math.abs(X(pts[k].x) - px)) k = j; }); if (k !== i) { native.haptic('tick'); set(k); } };
  const segs: string[] = []; let cur = '';
  pts.forEach((p, k) => { const gap = k > 0 && p.x - pts[k - 1].x > Math.max(4, (z - a) / 8); cur += `${k === 0 || gap ? 'M' : 'L'}${X(p.x).toFixed(1)},${Y(p.v).toFixed(1)}`; }); segs.push(cur);
  const ticks = nice(mn, mx);
  return (
    <div style={{ position: 'relative' }}>
      <svg ref={ref} viewBox={`0 0 ${W} ${h}`} width="100%" role="img" aria-label="Courbe" style={{ display: 'block', touchAction: 'pan-y' }} onPointerDown={near} onPointerMove={e => { if (e.buttons || e.pointerType === 'mouse') near(e); }} onPointerLeave={() => set(null)}>
        {zones.map((q, k) => <rect key={k} x={X(Math.max(a, q.a - 0.5))} width={Math.max(0, X(Math.min(z, q.b + 0.5)) - X(Math.max(a, q.a - 0.5)))} y={6} height={b - 6} fill={q.c} opacity={0.13} rx={5} />)}
        {ticks.map((t, k) => <g key={k}><line x1={0} x2={R} y1={Y(t)} y2={Y(t)} stroke="var(--sep)" /><text x={R + 6} y={Y(t) + 4} fontSize={11} fill="var(--ink2)">{fmt(t)}</text></g>)}
        {cover && <><line x1={0} x2={R} y1={Y(cover.v)} y2={Y(cover.v)} stroke="var(--ink2)" strokeWidth={1.5} strokeDasharray="6 4" /><text x={R - 2} y={Y(cover.v) + 14} fontSize={11} fontWeight={600} textAnchor="end" fill="var(--ink2)">{cover.l}</text></>}
        {mark && <><line x1={X(mark.x)} x2={X(mark.x)} y1={16} y2={b} stroke="var(--ovu)" strokeWidth={1.5} /><text x={X(mark.x)} y={12} fontSize={11} fontWeight={600} textAnchor={X(mark.x) > R - 50 ? 'end' : X(mark.x) < 50 ? 'start' : 'middle'} fill="var(--ink)">{mark.l}</text></>}
        {segs.map((d, k) => <path key={k} d={d} fill="none" stroke={c} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
        {dots && pts.length < 60 && pts.map((p, k) => <circle key={k} cx={X(p.x)} cy={Y(p.v)} r={pts.length > 34 ? 2.6 : 4} fill={c} stroke="var(--card)" strokeWidth={2} />)}
        {i !== null && pts[i] && <><line x1={X(pts[i].x)} x2={X(pts[i].x)} y1={6} y2={b} stroke="var(--ink3)" /><circle cx={X(pts[i].x)} cy={Y(pts[i].v)} r={6} fill={c} stroke="var(--card)" strokeWidth={2.5} /></>}
        {xl && [a, Math.round((a + z) / 2), z].map((x, k) => <text key={k} x={k === 0 ? 0 : k === 2 ? R : X(x)} y={h - 5} fontSize={11} fill="var(--ink2)" textAnchor={k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}>{xl(x)}</text>)}
      </svg>
      {i !== null && pts[i] && <Tip x={X(pts[i].x)} y={Y(pts[i].v)} h={h} a={fmt(pts[i].v)} b={pts[i].tip} />}
    </div>
  );
}

export const Spark = ({ v, c = 'var(--period)', w = 104, h = 38 }: { v: number[]; c?: string; w?: number; h?: number }) => {
  if (v.length < 2) return null;
  const a = Math.min(...v), z = Math.max(...v), y = (x: number) => h - 5 - ((x - a) / (z - a || 1)) * (h - 10), p = v.map((x, i) => [4 + (i / (v.length - 1)) * (w - 8), y(x)]);
  return <svg width={w} height={h} aria-hidden="true"><path d={'M' + p.map(q => q.map(n => n.toFixed(1)).join(',')).join('L')} fill="none" stroke="var(--ink3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /><circle cx={p[p.length - 1][0]} cy={p[p.length - 1][1]} r={4.5} fill={c} stroke="var(--card)" strokeWidth={2} /></svg>;
};
export const MiniCols = ({ v, c = 'var(--period)', w = 104, h = 40, max }: { v: number[]; c?: string; w?: number; h?: number; max?: number }) => {
  const m = max ?? Math.max(...v, 1), s = w / v.length, bw = Math.min(9, s - 3);
  return <svg width={w} height={h} aria-hidden="true">{v.map((x, i) => { const hh = Math.max(3, (x / m) * (h - 2)); return <rect key={i} x={i * s + (s - bw) / 2} y={h - hh} width={bw} height={hh} rx={Math.min(3, bw / 2)} fill={i === v.length - 1 ? c : 'var(--ink3)'} opacity={i === v.length - 1 ? 1 : 0.55} />; })}</svg>;
};

/* ---------- Graphiques d'articles ---------- */
type Spec = { t: string; title: string; [k: string]: any };
const Cap = ({ s }: { s: Spec }) => <h3 style={{ fontSize: 16, fontWeight: 650, letterSpacing: '-.015em', marginBottom: 12 }}>{s.title}</h3>;
export function ArticleChart({ s }: { s: Spec }) {
  const id = useId();
  if (s.t === 'people') { const per = Math.min(10, s.n); return <><Cap s={s} /><div style={{ display: 'grid', gridTemplateColumns: `repeat(${per}, 1fr)`, gap: 4, maxWidth: per * 38, margin: '0 auto' }}>{Array.from({ length: s.n }, (_, i) => <Icon key={i} n="Person" s={30} style={{ color: i < s.on ? 'var(--period)' : 'var(--ink3)', opacity: i < s.on ? 1 : 0.45 }} />)}</div><p className="small muted mt center">{s.l}</p></>; }
  if (s.t === 'split') { const tot = s.parts.reduce((a: number, p: any) => a + p.v, 0), cs = ['var(--period)', 'var(--ink3)', 'var(--fertile)']; return <><Cap s={s} /><div style={{ display: 'flex', gap: 2, height: 28 }}>{s.parts.map((p: any, i: number) => <div key={i} style={{ width: `${(p.v / tot) * 100}%`, background: cs[i], borderRadius: 5, color: i === 1 ? 'var(--ink)' : '#fff', fontSize: 14, fontWeight: 650, padding: '4px 9px' }}>{p.v} %</div>)}</div><div className="mt" style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>{s.parts.map((p: any, i: number) => <span key={i} className="small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: cs[i] }} />{p.l}</span>)}</div></>; }
  if (s.t === 'bars') { const mx = s.max ?? Math.max(...s.rows.map((r: any) => r.v)); return <><Cap s={s} />{s.rows.map((r: any, i: number) => <div key={i} style={{ marginBottom: 12 }}><div className="small" style={{ marginBottom: 5 }}>{r.l}</div><div style={{ display: 'flex', alignItems: 'center', gap: 9 }}><div style={{ height: 16, width: `${Math.max(2, (r.v / mx) * 76)}%`, background: r.hi || s.rows.every((q: any) => !q.hi) ? 'var(--period)' : 'var(--ink3)', borderRadius: '0 4px 4px 0' }} /><span className="num" style={{ fontSize: 16 }}>{s.unit === '×' ? '× ' : ''}{nf(r.v)}{s.unit && s.unit !== '×' ? ' ' + s.unit : ''}</span></div>{r.note && <div className="small muted" style={{ marginTop: 3 }}>{r.note}</div>}</div>)}</>; }
  if (s.t === 'range') { return <><Cap s={s} />{s.rows.map((r: any, i: number) => <div key={i} style={{ marginBottom: 13 }}><div className="small" style={{ marginBottom: 6, display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{r.l}</span><span className="num" style={{ fontSize: 15, whiteSpace: 'nowrap' }}>{r.a === r.b ? r.a : `${r.a} à ${r.b}`}</span></div><div style={{ position: 'relative', height: 14, borderRadius: 4, background: 'var(--fill2)' }}><div style={{ position: 'absolute', top: 0, bottom: 0, left: r.a === r.b ? 0 : `${(r.a / s.max) * 100}%`, width: `${((r.a === r.b ? r.b : r.b - r.a) / s.max) * 100}%`, background: r.a === r.b ? 'var(--ink3)' : 'var(--period)', borderRadius: 4 }} /></div></div>)}<div className="small muted" style={{ display: 'flex', justifyContent: 'space-between' }}><span>0</span><span>{s.max}</span></div></>; }
  if (s.t === 'diverge') { const mx = Math.max(...s.rows.map((r: any) => Math.abs(r.v))); return <><Cap s={s} />{s.rows.map((r: any, i: number) => <div key={i} style={{ marginBottom: 11 }}><div className="small" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span>{r.l}</span><span className="num" style={{ fontSize: 15 }}>{r.note ? `${r.v < 0 ? '−' : '+'} ${r.note}` : `${r.v > 0 ? '+' : '−'}${Math.abs(r.v)} %`}</span></div><div style={{ position: 'relative', height: 12, background: 'linear-gradient(var(--ink3),var(--ink3)) 50% 0/1.5px 100% no-repeat' }}><div style={{ position: 'absolute', top: 0, bottom: 0, width: `${(Math.abs(r.v) / mx) * 50}%`, ...(r.v > 0 ? { left: '50%', background: 'var(--luteal)', borderRadius: '0 4px 4px 0' } : { right: '50%', background: 'var(--fertile)', borderRadius: '4px 0 0 4px' }) }} /></div></div>)}<div className="small muted" style={{ display: 'flex', justifyContent: 'space-between' }}><span>Moins de risque</span><span>Plus de risque</span></div></>; }
  if (s.t === 'steps') return <><Cap s={s} /><div>{s.rows.map((r: any, i: number) => <div key={i} style={{ display: 'flex', gap: 13, position: 'relative', paddingBottom: i < s.rows.length - 1 ? 16 : 0 }}>{i < s.rows.length - 1 && <i style={{ position: 'absolute', left: 6, top: 18, bottom: -2, width: 2, background: 'var(--fill)' }} />}<i style={{ flex: 'none', width: 14, height: 14, marginTop: 4, borderRadius: 9, background: r.hi ? 'var(--period)' : 'var(--pearl3)' }} /><div><strong style={{ fontSize: 15.5, fontWeight: 650 }}>{r.l}</strong><div className="small muted">{r.d}</div></div></div>)}</div></>;
  if (s.t === 'gauge') { const p = (v: number) => ((v - s.min) / (s.max - s.min)) * 100; return <><Cap s={s} /><div style={{ position: 'relative', height: 58, marginTop: 6 }}><div style={{ position: 'absolute', top: 30, left: 0, right: 0, height: 6, borderRadius: 9, background: 'var(--fill)' }} /><div style={{ position: 'absolute', top: 20, left: `${p(s.ref)}%`, width: 2, height: 26, background: 'var(--ink2)' }} /><div style={{ position: 'absolute', top: 24, left: `${p(s.v)}%`, width: 18, height: 18, margin: '0 0 0 -9px', borderRadius: 9, background: 'var(--period)', boxShadow: '0 0 0 3px var(--card)' }} /><span className="small muted" style={{ position: 'absolute', left: `${p(s.ref)}%`, top: -2, transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}>Aucune différence</span></div><div className="small muted" style={{ display: 'flex', justifyContent: 'space-between' }}><span>Moins de risque</span><span>Plus de risque</span></div><p className="small mt" id={id}>{s.l}</p></>; }
  return null;
}
export { color };

/* ---------- Mini graphiques des widgets ---------- */
/** Aire pleine largeur, collée au bas du widget. */
export function Area({ v, h = 66, at }: { v: number[]; h?: number; at?: number }) {
  const id = useId(); if (v.length < 2) return null;
  const a = Math.min(...v), z = Math.max(...v), P = v.map((x, i) => [(i / (v.length - 1)) * 200, h - 14 - ((x - a) / (z - a || 1)) * (h - 26)] as const);
  const d = P.map(([x, y], i) => { if (!i) return `M${x},${y.toFixed(1)}`; const [q, w] = P[i - 1], c = (q + x) / 2; return `C${c.toFixed(1)},${w.toFixed(1)} ${c.toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`; }).join('');
  const k = at ?? Math.max(0, v.length - 2), [cx, cy] = P[k];
  return <div style={{ position: 'relative', height: h }}><svg viewBox={`0 0 200 ${h}`} preserveAspectRatio="none" width="100%" height={h} style={{ display: 'block' }} aria-hidden="true"><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--c)" stopOpacity=".42" /><stop offset="1" stopColor="var(--c)" stopOpacity=".1" /></linearGradient></defs><path d={`${d}V${h}H0Z`} fill={`url(#${id})`} /><path d={d} fill="none" stroke="var(--c)" strokeWidth={2.4} vectorEffect="non-scaling-stroke" strokeLinecap="round" /></svg><i style={{ position: 'absolute', left: `${cx / 2}%`, top: cy, width: 13, height: 13, margin: '-6.5px 0 0 -6.5px', borderRadius: 9, background: 'var(--elev)', boxShadow: '0 0 0 2.4px var(--c)' }} /></div>;
}
/** Barres arrondies : la dernière, en noir, est celle d'aujourd'hui. */
export function Bars({ v, l, h = 74, max, on = v.length - 1 }: { v: (number | null)[]; l?: string[]; h?: number; max?: number; on?: number }) {
  const m = max ?? Math.max(1, ...v.map(x => x ?? 0));
  return <div style={{ display: 'grid', gridTemplateColumns: `repeat(${v.length}, 1fr)`, gap: v.length > 9 ? 4 : 5, alignItems: 'end' }}>{v.map((x, i) => <span key={i} style={{ display: 'block' }}><i style={{ display: 'block', height: x ? Math.max(9, (x / m) * h) : 5, borderRadius: v.length > 9 ? 5 : 9, background: i === on && x ? 'var(--ink)' : 'var(--c)', opacity: i === on && x ? 1 : x ? 0.26 : 0.14 }} />{l && <small style={{ display: 'block', textAlign: 'center', fontSize: 12, marginTop: 6, color: i === on ? 'var(--ink)' : 'color-mix(in srgb, var(--ink) 55%, transparent)', fontWeight: i === on ? 650 : 450 }}>{l[i]}</small>}</span>)}</div>;
}
