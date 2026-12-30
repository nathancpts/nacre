// Petits éléments partagés entre les écrans.
import { DAYS_1, iso, parts } from '../core/date.ts';
import type { Model } from '../core/model.ts';
import type { Sky } from '../core/forecast.ts';
import type { Alert } from '../core/alerts.ts';
import type { State } from '../core/types.ts';
import { native } from '../native/bridge.ts';
import { cx, Icon, vars } from './kit.tsx';
import { go, openSheet } from './nav.ts';

export const SKY_ICON: Record<Sky, string> = { sun: 'Sun', fair: 'CloudSun', cloud: 'Cloud', rain: 'CloudRain', storm: 'CloudLightning' };
export const Wx = ({ s, size = 30 }: { s: Sky; size?: number }) => <Icon n={SKY_ICON[s]} s={size} className={s} />;

export function Pearl({ m, d, children, size }: { m: Model; d: number; children?: React.ReactNode; size?: number }) {
  const i = m.info(d), f = m.fertility;
  const guess = i.pred && !i.real ? 'period' : f && i.ovu && !i.ovuSure ? 'ovulation' : f && i.fertile && !i.ovu ? 'fertile' : null;
  const solid = i.real ? 'period' : f && i.ovuSure ? 'ovulation' : null;
  const maybe = !guess && !solid && d >= m.today && !i.fertile && i.bleed > 0.12;
  const cls = solid ? solid : guess || maybe ? 'guess' : 'none';
  const g = guess === 'ovulation' ? 'var(--ovu)' : guess === 'fertile' ? 'var(--fertile)' : 'var(--period)';
  return <span className={cx('pearl', cls)} style={vars({ '--g': g, '--p': guess === 'period' ? Math.max(0.45, i.bleed) : maybe ? i.bleed * 0.9 : 1, ...(maybe ? { color: 'var(--ink)' } : {}), ...(size ? { width: `${size}px`, height: `${size}px` } : {}) })}><span style={{ position: 'relative' }}>{children}</span></span>;
}

export function Week({ st, m }: { st: State; m: Model }) {
  const w = (parts(m.today).w + 6) % 7, a = m.today - w;
  return (
    <div className="week">{Array.from({ length: 7 }, (_, k) => { const d = a + k, p = parts(d), l = st.logs[iso(d)]; return (
      <button key={d} className={cx(d === m.today && 'now')} onClick={() => openSheet(d <= m.today ? 'log' : 'day', { d })} aria-label={`${p.d}`}>{DAYS_1[p.w]}<Pearl m={m} d={d}>{p.d}</Pearl><i style={{ opacity: l && Object.keys(l.sel).length ? 1 : 0 }} /></button>); })}</div>
  );
}

const LV: Record<Alert['level'], [string, string]> = { urgent: ['Warning', 'var(--bad)'], soon: ['WarningCircle', 'var(--luteal-t)'], info: ['Info', 'var(--info)'] };
export function AlertCard({ a }: { a: Alert }) {
  const [ic, c] = LV[a.level];
  return (
    <div className={cx('alert', a.level)}><span className="tile" style={{ background: c }}><Icon n={ic} s={19} /></span><div style={{ flex: 1, minWidth: 0 }}><strong>{a.title}</strong><p>{a.text}</p>
      {(a.call || a.go || a.src) && <div className="btns" style={{ flexWrap: 'wrap', gap: 8 }}>
        {a.call && <button className="btn sm period" onClick={() => native.open('tel:' + a.call!.tel)}><Icon n="Phone" s={16} />{a.call.l}</button>}
        {a.go && <button className="btn sm soft" onClick={() => go(a.go!)}>En savoir plus</button>}
        {a.src && !a.go && <button className="btn sm soft" onClick={() => native.open(a.src![1])}>Source</button>}
      </div>}</div></div>
  );
}
export const Proof = ({ p }: { p: string }) => <span className={cx('tag', p === 'solide' || p === 'élevée' ? 'good' : p === 'moyenne' ? 'info' : 'warn')}><Icon n="SealCheck" s={13} />Preuves : {p}</span>;
export const Sources = ({ l, title = 'Sources' }: { l: [string, string][]; title?: string }) => (
  <><h2 className="h2" style={{ fontSize: 18 }}>{title}</h2><div className="list">{l.map(([t, u]) => <button key={u + t} className="row tap" onClick={() => native.open(u)}><span className="t" style={{ fontSize: 15 }}>{t}<small>{new URL(u).hostname.replace('www.', '')}</small></span><Icon n="ArrowSquareOut" s={16} /></button>)}</div></>
);
export const Note = ({ children }: { children: React.ReactNode }) => <p className="foot">{children}</p>;
