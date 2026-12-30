// Petits éléments partagés entre les écrans.
import { iso, long, parts } from '../core/date.ts';
import { label } from '../data/catalog.ts';
import type { Model } from '../core/model.ts';
import type { Sky } from '../core/forecast.ts';
import type { Alert } from '../core/alerts.ts';
import type { State } from '../core/types.ts';
import { native } from '../native/bridge.ts';
import { cx, Icon, vars } from './kit.tsx';
import { go, openSheet } from './nav.ts';
import { Face, moodOf } from './perle.tsx';

export const SKY_ICON: Record<Sky, string> = { sun: 'Sun', fair: 'CloudSun', cloud: 'Cloud', rain: 'CloudRain', storm: 'CloudLightning' };
export const Wx = ({ s, size = 30 }: { s: Sky; size?: number }) => <Icon n={SKY_ICON[s]} s={size} className={s} />;

export function Pearl({ m, d, children, size }: { m: Model; d: number; children?: React.ReactNode; size?: number }) {
  const i = m.info(d), f = m.fertility;
  const guess = i.pred && !i.real ? 'period' : f && i.ovu && !i.ovuSure ? 'ovulation' : f && i.fertile && !i.ovu ? 'fertile' : null;
  const solid = i.real ? 'period' : f && i.ovuSure ? 'ovulation' : null;
  const maybe = !guess && !solid && d >= m.today && !i.fertile && i.bleed > 0.12;
  const cls = solid ? solid : guess || maybe ? 'guess' : 'none';
  const g = guess === 'ovulation' ? 'var(--ovu)' : guess === 'fertile' ? 'var(--fertile)' : 'var(--period)';
  return <span className={cx('pearl', cls)} style={vars({ '--g': g, '--gt': guess === 'ovulation' ? 'var(--ovu-t)' : guess === 'fertile' ? 'var(--fertile-t)' : 'var(--period-t)', '--p': guess === 'period' ? Math.max(0.45, i.bleed) : maybe ? i.bleed * 0.9 : 1, ...(maybe ? { color: 'var(--ink)' } : {}), ...(size ? { width: `${size}px`, height: `${size}px` } : {}) })}><span style={{ position: 'relative' }}>{children}</span></span>;
}

/** La semaine en gélules : le visage du jour, ou ce que le cycle prévoit. */
export function Week({ st, m }: { st: State; m: Model }) {
  const w = (parts(m.today).w + 6) % 7, a = m.today - w, preg = m.mode === 'pregnant';
  return (
    <div className="caps">{Array.from({ length: 7 }, (_, k) => { const d = a + k, p = parts(d), l = st.logs[iso(d)], i = m.info(d), mood = moodOf(l), mark = !preg && (i.real || i.pred || i.bleed > 0.12 || (m.fertility && (i.ovu || i.fertile))); return (
      <button key={d} className={cx(d === m.today && 'now')} onClick={() => openSheet(d <= m.today ? 'log' : 'day', { d })} aria-label={`${long(d)}${i.real ? ', règles' : i.pred ? ', règles prévues' : ''}${mood ? `, ${label('mood', mood)}` : ''}`}>
        <span className="d">{mood ? <><Face id={mood} size={38} />{i.real && <span className="drop"><Icon n="Drop" s={12} /></span>}</> : mark ? <Pearl m={m} d={d}><Icon n={i.real || i.pred || !i.fertile ? 'Drop' : i.ovu ? 'Sparkle' : 'Leaf'} s={17} style={i.real || i.ovuSure ? undefined : i.fertile ? undefined : { color: 'var(--period-t)', opacity: i.pred ? 1 : 0.4 + i.bleed }} /></Pearl> : <span className="off" />}</span>
        {p.d}<small>{['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][p.w]}</small></button>); })}</div>
  );
}

const LV: Record<Alert['level'], [string, string]> = { urgent: ['Warning', 'var(--bad)'], soon: ['WarningCircle', 'var(--luteal-t)'], info: ['Info', 'var(--info)'] };
export function AlertCard({ a }: { a: Alert }) {
  const [ic, c] = LV[a.level];
  return (
    <div className={cx('alert', a.level)}><span className="tile" style={{ background: c }}><Icon n={ic} s={23} /></span><div style={{ flex: 1, minWidth: 0 }}><strong>{a.title}</strong><p>{a.text}</p>
      {(a.call || a.go || a.src) && <div className="btns" style={{ flexWrap: 'wrap', gap: 8 }}>
        {a.call && <button className="btn sm period" onClick={() => native.open('tel:' + a.call!.tel)}><Icon n="Phone" s={16} />{a.call.l}</button>}
        {a.go && <button className="btn sm soft" onClick={() => go(a.go!)}>En savoir plus</button>}
        {a.src && !a.go && <button className="btn sm soft" onClick={() => native.open(a.src![1])}>Source</button>}
      </div>}</div></div>
  );
}
export const Proof = ({ p }: { p: string }) => <span className={cx('tag', p === 'solide' || p === 'élevée' ? 'good' : p === 'moyenne' ? 'info' : 'warn')}><Icon n="SealCheck" s={13} />Preuves {p}s</span>;
export const Sources = ({ l, title = 'Sources' }: { l: [string, string][]; title?: string }) => (
  <><h2 className="h2" style={{ fontSize: 18 }}>{title}</h2><div className="list">{l.map(([t, u]) => <button key={u + t} className="row tap" onClick={() => native.open(u)}><span className="t" style={{ fontSize: 15 }}>{t}<small>{new URL(u).hostname.replace('www.', '')}</small></span><Icon n="ArrowSquareOut" s={16} /></button>)}</div></>
);
export const Note = ({ children }: { children: React.ReactNode }) => <p className="foot">{children}</p>;
