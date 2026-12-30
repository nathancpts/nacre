// Carte de la douleur : on touche là où ça fait mal, une, deux ou trois fois selon l'intensité.
import { useState } from 'react';
import { ZONES } from '../data/catalog.ts';
import { native } from '../native/bridge.ts';
import { Seg } from './kit.tsx';

type Z = [string, number, number, number, number]; // zone, cx, cy, rx, ry
const FRONT: Z[] = [['headf', 100, 22, 15, 8], ['temple', 122, 34, 7, 10], ['neck', 100, 66, 11, 7], ['breastr', 81, 112, 14, 13], ['breastl', 119, 112, 14, 13], ['stomach', 100, 144, 19, 11], ['ovr', 78, 182, 10, 10], ['belly', 100, 178, 12, 14], ['ovl', 122, 182, 10, 10], ['pubis', 100, 206, 12, 8], ['thighr', 82, 262, 12, 28], ['thighl', 118, 262, 12, 28]];
const BACK: Z[] = [['shoulders', 100, 88, 33, 8], ['back', 100, 124, 22, 20], ['low', 100, 166, 25, 10], ['sacrum', 100, 188, 11, 8], ['buttl', 82, 213, 15, 14], ['buttr', 118, 213, 15, 14], ['legl', 81, 322, 11, 36], ['legr', 119, 322, 11, 36]];

const Shape = () => (
  <g fill="var(--fill)" stroke="var(--fill)" strokeLinecap="round" strokeLinejoin="round">
    <circle cx={100} cy={33} r={24} stroke="none" /><path d="M91 52h18v24h-18z" stroke="none" />
    <path d="M100 72c-16 0-34 3-40 11-4 6 0 16 5 27 4 10 7 24 6 36-1 14-10 24-10 44 0 14 4 24 10 30h58c6-6 10-16 10-30 0-20-9-30-10-44-1-12 2-26 6-36 5-11 9-21 5-27-6-8-24-11-40-11z" stroke="none" />
    <path d="M64 92 47 158l-9 62" fill="none" strokeWidth={17} /><path d="M136 92l17 66 9 62" fill="none" strokeWidth={17} />
    <path d="M82 218l-2 92-2 92" fill="none" strokeWidth={29} /><path d="M118 218l2 92 2 92" fill="none" strokeWidth={29} />
  </g>
);
export function Body({ zones, set, heat }: { zones: Record<string, number>; set?: (z: string, v: number) => void; heat?: boolean }) {
  const [side, setSide] = useState<'f' | 'b'>('f'), max = heat ? Math.max(1, ...Object.values(zones)) : 3;
  const view = (list: Z[], k: string) => (
    <svg key={k} viewBox="20 0 160 420" width={heat ? '48%' : 210} style={{ display: 'block' }} role="group" aria-label={k === 'f' ? 'Corps de face' : 'Corps de dos'}>
      <Shape />
      {list.map(([z, cx, cy, rx, ry]) => { const v = (zones[z] ?? 0) / max; return (
        <g key={z} role={set ? 'button' : undefined} aria-label={`${ZONES[z]}, intensité ${zones[z] ?? 0} sur 3`} onClick={() => { if (!set) return; native.haptic(v >= 1 ? 'light' : 'tick'); set(z, ((zones[z] ?? 0) + 1) % 4); }} style={{ cursor: set ? 'pointer' : undefined }}>
          <ellipse cx={cx} cy={cy} rx={rx + 5} ry={ry + 5} fill="transparent" />
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={v ? 'var(--period)' : 'var(--card)'} fillOpacity={v ? 0.28 + v * 0.72 : 0.5} stroke={v ? 'var(--period)' : 'var(--ink3)'} strokeOpacity={v ? 0 : 0.35} strokeWidth={1.4} style={{ transition: 'fill-opacity .2s' }} />
        </g>); })}
    </svg>
  );
  if (heat) return <div style={{ display: 'flex', justifyContent: 'space-around' }}>{view(FRONT, 'f')}{view(BACK, 'b')}</div>;
  return <div><Seg v={side} set={setSide} o={[['f', 'De face'], ['b', 'De dos']]} /><div style={{ display: 'grid', placeItems: 'center', padding: '16px 0 6px' }}>{view(side === 'f' ? FRONT : BACK, side)}</div>
    <p className="small muted center">{Object.keys(zones).length ? Object.entries(zones).map(([z, v]) => `${ZONES[z]} ${'•'.repeat(v)}`).join('   ') : 'Touche une zone : une fois léger, deux fois moyen, trois fois fort.'}</p></div>;
}
