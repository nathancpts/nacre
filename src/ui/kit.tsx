import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Forme, type FormeId } from './forme.tsx';
import { native } from '../native/bridge.ts';
import { ICONS } from './icons.gen.ts';
import { back, closeSheet } from './nav.ts';

export const vars = (o: Record<string, string | number>) => o as CSSProperties;
export const color = (c: string) => `var(--c-${c})`;
export const soft = (c: string) => `var(--s-${c})`;
/** Couleur de remplissage des barres, courbes et curseurs (plus claire que celle des textes). */
export const fill = (c: string) => `var(--f-${c})`;
/** Couleur vive et pastel d'une famille, à poser sur un élément. */
export const hue = (c: string) => vars({ '--c': color(c), '--s': soft(c) });
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export const Icon = ({ n, s = 20, className, style }: { n: string; s?: number; className?: string; style?: CSSProperties }) => (
  <svg width={s} height={s} viewBox="0 0 256 256" fill="currentColor" className={className} style={style} aria-hidden="true"><path d={ICONS[n] ?? ''} /></svg>
);
export const Tile = ({ n, c }: { n: string; c?: string }) => <span className="tile" style={c ? hue(c) : undefined}><Icon n={n} s={20} /></span>;

/* ---------- Écran ---------- */
export function Page({ title, large = true, sub, right, tab, wash, top, children, onBack }: { title: string; large?: boolean; sub?: string; right?: ReactNode; tab?: boolean; wash?: boolean; top?: ReactNode; children: ReactNode; onBack?: () => void }) {
  const [stuck, setStuck] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <>
      {wash && <div className={cx('wash', stuck && 'off')} />}
      <header className={cx('bar', !!top && 'home', stuck && 'stuck', !large && 'keep')}>
        <div className="bar-in">
          {tab ? <span className="ib none" /> : <button className="ib" onClick={onBack ?? back} aria-label="Retour"><Icon n="CaretLeft" s={20} /></button>}
          <b aria-hidden={large}>{title}</b>
          <span style={{ display: 'flex', gap: 8 }}>{!top && right}</span>
        </div>
      </header>
      <div className="scroll" ref={ref} onScroll={e => { const y = e.currentTarget.scrollTop > (large ? 44 : 4); if (y !== stuck) setStuck(y); }}>
        {top ?? (large && <h1 className="lt">{sub && <small>{sub}</small>}{title}</h1>)}
        {children}
      </div>
    </>
  );
}

export const H2 = ({ children, act, on }: { children: ReactNode; act?: string; on?: () => void }) => <h2 className="h2"><span>{children}</span>{act && <button onClick={on}>{act}</button>}</h2>;

/** Carte de résumé : icône et titre en couleur, valeur en grand. */
export function Card({ ic, l, c = 'period', end, on, children, className }: { ic?: string; l?: string; c?: string; end?: ReactNode; on?: () => void; children?: ReactNode; className?: string }) {
  const T = on ? 'button' : 'div';
  return (
    <T className={cx('card', className)} onClick={on} style={hue(c)}>
      {l && <div className="ch">{ic && <Icon n={ic} s={18} />}<span>{l}</span><span className="end">{end}{on && <Icon n="CaretRight" s={13} />}</span></div>}
      {children}
    </T>
  );
}
/** Widget de la mosaïque : pastille blanche, valeur en gras, graphique en bas. */
export function Widget({ ic, c, v, l, wide, on, children, viz, bleed, act, className }: { ic: string; c: string; v: ReactNode; l?: ReactNode; wide?: boolean; on?: () => void; children?: ReactNode; viz?: ReactNode; bleed?: ReactNode; act?: ReactNode; className?: string }) {
  return <div role={on ? 'button' : undefined} tabIndex={on ? 0 : undefined} className={cx('w', wide && 'wide', className)} style={hue(c)} onClick={on} onKeyDown={e => { if (on && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) on(); }}><header><i><Icon n={ic} s={21} /></i><span><b>{v}</b>{l && <em>{l}</em>}</span>{act}</header>{children}{viz && <div className="viz">{viz}</div>}{bleed && <div className="bleed">{bleed}</div>}</div>;
}
export const Row = ({ ic, c, t, d, v, on, red, chevron = true }: { ic?: string; c?: string; t: ReactNode; d?: ReactNode; v?: ReactNode; on?: () => void; red?: boolean; chevron?: boolean }) => {
  const T = on ? 'button' : 'div';
  return <T className={cx('row', ic && 'ic', on && 'tap', red && 'red')} onClick={on}>{ic && <Tile n={ic} c={c} />}<span className="t">{t}{d && <small>{d}</small>}</span>{v !== undefined && <span className="v">{v}</span>}{on && chevron && !red && <Icon n="CaretRight" s={14} />}</T>;
};
export const Toggle = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => <button className="sw" role="switch" aria-checked={on} aria-label={label} onClick={() => { native.haptic('tick'); set(!on); }}><i /></button>;
export const SwitchRow = ({ ic, c, t, d, on, set }: { ic?: string; c?: string; t: string; d?: string; on: boolean; set: (v: boolean) => void }) => <div className={cx('row', ic && 'ic')}>{ic && <Tile n={ic} c={c} />}<span className="t">{t}{d && <small>{d}</small>}</span><Toggle on={on} set={set} label={t} /></div>;

export function Seg<T extends string | number>({ v, set, o }: { v: T; set: (v: T) => void; o: [T, string][] }) {
  return <div className="seg" role="group">{o.map(([k, l]) => <button key={String(k)} aria-pressed={v === k} onClick={() => { native.haptic('tick'); set(k); }}>{l}</button>)}</div>;
}
export const Chip = ({ on, set, children, c, warn, out }: { on?: boolean; set?: () => void; children: ReactNode; c?: string; warn?: boolean; out?: boolean }) => (
  <button className={cx('chip', out && 'out')} aria-pressed={!!on} style={c ? vars({ '--c': color(c) }) : undefined} onClick={() => { native.haptic('tick'); set?.(); }}>{children}{warn && !on && <i className="dot" />}</button>
);
export const Range = ({ v, set, min = 0, max = 10, step = 1, c, label }: { v: number; set: (v: number) => void; min?: number; max?: number; step?: number; c?: string; label: string }) => (
  <input className="range" type="range" aria-label={label} min={min} max={max} step={step} value={v} style={vars({ '--p': `${((v - min) / (max - min)) * 100}%`, ...(c ? { '--c': fill(c) } : {}) })} onChange={e => { const x = +e.target.value; if (x !== v) { native.haptic('tick'); set(x); } }} />
);
export const Stepper = ({ v, set, min = 0, max = 99, step = 1, f }: { v: number; set: (v: number) => void; min?: number; max?: number; step?: number; f?: (v: number) => string }) => (
  <span className="step"><button aria-label="Moins" onClick={() => { native.haptic('tick'); set(Math.max(min, +(v - step).toFixed(2))); }}><Icon n="Minus" s={15} /></button><b>{f ? f(v) : v}</b><button aria-label="Plus" onClick={() => { native.haptic('tick'); set(Math.min(max, +(v + step).toFixed(2))); }}><Icon n="Plus" s={15} /></button></span>
);
/** Heure : affichage maison, sélecteur du téléphone. */
export const TimeField = ({ v, set, label }: { v: string; set: (v: string) => void; label: string }) => <span className="time"><Icon n="Clock" s={18} />{v}<input type="time" aria-label={label} value={v} onClick={e => { try { (e.currentTarget as any).showPicker?.(); } catch { /* le champ s'ouvre seul */ } }} onChange={e => { if (e.target.value) set(e.target.value); }} /></span>;
export const Btn = ({ children, on, k = '', ic, disabled }: { children: ReactNode; on?: () => void; k?: string; ic?: string; disabled?: boolean }) => <button className={cx('btn', k)} onClick={on} disabled={disabled}>{ic && <Icon n={ic} s={19} />}{children}</button>;
export const Empty = ({ t, d, children, f = 'perle' }: { t: string; d?: string; children?: ReactNode; f?: FormeId }) => <div className="empty"><Forme n={f} size={116} /><strong>{t}</strong>{d}{children && <div className="mt">{children}</div>}</div>;
export const Ext = ({ url, children }: { url: string; children: ReactNode }) => <button className="link" onClick={() => native.open(url)}>{children}</button>;

/** Molette façon iOS. */
export function Wheel<T extends string | number>({ v, set, o }: { v: T; set: (v: T) => void; o: [T, string][] }) {
  const ref = useRef<HTMLDivElement>(null), idx = Math.max(0, o.findIndex(x => x[0] === v)), live = useRef(idx), t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useLayoutEffect(() => { if (ref.current && Math.round(ref.current.scrollTop / 40) !== idx) ref.current.scrollTop = idx * 40; live.current = idx; }, [idx, o.length]);
  return (
    <div className="wheel"><div ref={ref} role="listbox" onScroll={e => {
      const i = Math.min(o.length - 1, Math.max(0, Math.round(e.currentTarget.scrollTop / 40)));
      if (i !== live.current) { live.current = i; native.haptic('tick'); }
      clearTimeout(t.current); t.current = setTimeout(() => { if (o[i] && o[i][0] !== v) set(o[i][0]); }, 90);
    }}>{o.map(([k, l], i) => <button key={String(k)} role="option" aria-selected={k === v} onClick={() => { ref.current?.scrollTo({ top: i * 40, behavior: 'smooth' }); }}>{l}</button>)}</div></div>
  );
}

/* ---------- Feuille ---------- */
export function Sheet({ title, full, right, children, out }: { title?: ReactNode; full?: boolean; right?: ReactNode; children: ReactNode; out?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), d = useRef({ y: 0, t: 0, on: false, dy: 0 });
  const down = (e: React.PointerEvent) => { if ((e.target as HTMLElement).closest('button')) return; d.current = { y: e.clientY, t: performance.now(), on: true, dy: 0 }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent) => { const s = d.current; if (!s.on || !ref.current) return; s.dy = Math.max(0, e.clientY - s.y); ref.current.style.transform = `translateY(${s.dy}px)`; };
  const up = () => { const s = d.current, el = ref.current; if (!s.on || !el) return; s.on = false; const v = s.dy / Math.max(1, performance.now() - s.t); if (s.dy > 130 || (s.dy > 30 && v > 0.6)) closeSheet(); else { el.style.transition = 'transform .3s var(--ease)'; el.style.transform = ''; setTimeout(() => { el.style.transition = ''; }, 300); } };
  const drag = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };
  return (
    <><div className={cx('veil', out && 'out')} onClick={() => closeSheet()} />
      <div className={cx('sheet', full && 'full', out && 'out')} ref={ref} role="dialog" aria-modal="true">
        <div className="grab" {...drag} />
        {title && <div className="sh" {...drag}><h2>{title}</h2><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{right}<button className="x" aria-label="Fermer" onClick={() => closeSheet()}><Icon n="X" s={15} /></button></span></div>}
        <div className="scroll">{children}</div>
      </div></>
  );
}

export function useInterval(f: () => void, ms: number, on = true) {
  const r = useRef(f); r.current = f;
  useEffect(() => { if (!on) return; const t = setInterval(() => r.current(), ms); return () => clearInterval(t); }, [ms, on]);
}
export const useNow = (ms = 1000, on = true) => { const [n, set] = useState(Date.now()); useInterval(() => set(Date.now()), ms, on); return n; };
