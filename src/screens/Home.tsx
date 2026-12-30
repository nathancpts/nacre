import { useMemo } from 'react';
import { cap, iso, long, plural, short } from '../core/date.ts';
import { alerts } from '../core/alerts.ts';
import { outlooks, SKY } from '../core/forecast.ts';
import type { State } from '../core/types.ts';
import type { Model } from '../core/model.ts';
import type { ModuleId } from '../data/conditions.ts';
import { padOf } from '../data/catalog.ts';
import { isDecoy, periodEnd, periodStart, useModel, useStore } from '../store.ts';
import { native } from '../native/bridge.ts';
import { Dial } from '../ui/dial.tsx';
import { AlertCard, Week, Wx } from '../ui/bits.tsx';
import { Btn, Card, H2, Icon, Page, cx, useNow } from '../ui/kit.tsx';
import { go, openSheet, toast } from '../ui/nav.ts';
import { autoPins, Module } from './modules.tsx';
import { Pregnant } from './Pregnancy.tsx';
import { ArticleCard, forYou, useArticles } from './Articles.tsx';
import { UpdateBanner } from './Update.tsx';
import { todayTools, ToolTile } from './Tools.tsx';

export function WeatherStrip({ st, m, n = 10, on }: { st: State; m: Model; n?: number; on?: (d: number) => void }) {
  const o = useMemo(() => outlooks(st, m, n), [st, m, n]);
  return <div className="hs" style={{ gap: 2, margin: '10px -16px 0' }}>{o.map((x, i) => <button key={x.d} className={cx('wx', i === 0 && 'on')} onClick={() => on?.(x.d)}>{i === 0 ? 'Auj.' : cap(['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][(x.d + 4) % 7])}<Wx s={x.sky} /><small>{x.bleed >= 0.12 || m.info(x.d).real ? <span style={{ color: 'var(--period-t)' }}>{m.info(x.d).real ? 'Règles' : `${Math.round(x.bleed * 100)} %`}</span> : ''}</small></button>)}</div>;
}

function Running({ st }: { st: State }) {
  const now = useNow(1000 * 20), w = st.wear;
  const pend = st.remedies.filter(r => r.after === undefined && now - r.at < 6 * 3600000).slice(-1)[0], dose = [...st.doses].reverse().find(d => now - d.at < d.every * 3600000);
  if (!w && !pend && !dose) return null;
  return <div className="gap mt">
    {w && (() => { const h = (now - w.at) / 3600000, over = h >= w.h, p = padOf(w.k); return <Card ic="Timer" l={p.l} c="period" end={over ? 'À changer' : undefined} on={() => go('timer')}><div className="prog" style={{ marginTop: 13 }}><i style={{ width: `${Math.min(100, (h / w.h) * 100)}%`, background: over ? 'var(--bad)' : h > w.h - 2 ? 'var(--luteal)' : 'var(--fertile)' }} /></div><p className="small muted" style={{ marginTop: 8 }}>{over ? `En place depuis ${Math.floor(h)} h : change maintenant` : `En place depuis ${Math.floor(h)} h ${String(Math.floor((h % 1) * 60)).padStart(2, '0')}, limite ${w.h} h`}</p></Card>; })()}
    {pend && <Card ic="Lightning" l="Et maintenant, ça va mieux ?" c="pain" on={() => openSheet('after', { id: pend.id })}><p className="small muted" style={{ marginTop: 6 }}>Tu étais à {pend.before} sur 10. Touche pour noter où tu en es.</p></Card>}
    {dose && <Card ic="Pill" l={dose.name} c="contra" on={() => go('remedies')}><p className="small muted" style={{ marginTop: 6 }}>Prochaine prise possible dans {Math.max(1, Math.ceil((dose.at + dose.every * 3600000 - now) / 60000 / 5) * 5)} min</p></Card>}
  </div>;
}

export function Home() {
  const st = useStore(), m = useModel(), T = m.today, p = st.profile;
  const al = useMemo(() => alerts(st, m), [st, m]), pins = (st.settings.pins as ModuleId[] | undefined) ?? autoPins(st);
  const { list } = useArticles(), arts = useMemo(() => forYou(list, st).slice(0, 3), [list, st]);
  const wx = m.mode === 'cycle' ? outlooks(st, m, 1)[0] : null;
  const avatar = <button className="ib" aria-label="Profil et réglages" onClick={() => go('profile')}><span className="pearl" style={{ width: 34, height: 34, fontSize: 15 }}>{(p.name || 'N').charAt(0).toUpperCase()}</span></button>;
  const log = st.logs[iso(T)], n = log ? Object.values(log.sel).flat().length + Object.keys(log.num).length : 0;
  return (
    <Page title={p.name && !isDecoy() ? `Bonjour ${p.name}` : 'Résumé'} sub={cap(long(T))} tab wash right={avatar}>
      <Week st={st} m={m} />
      <UpdateBanner />
      {al.filter(a => a.level === 'urgent').map(a => <div key={a.id} className="mt2"><AlertCard a={a} /></div>)}
      {m.mode === 'pregnant' ? <Pregnant st={st} m={m} /> : <>
        <div style={{ margin: '18px -6px 6px' }}><Dial m={m} onPick={d => openSheet('day', { d })} /></div>
        <div className="btns">
          {m.cur?.onPeriod ? <Btn k="tint" ic="Drop" on={() => { native.haptic('success'); periodEnd(T); toast('Fin des règles notée'); }}>Règles finies</Btn>
            : <Btn k="period" ic="Drop" on={() => { native.haptic('success'); if (!m.cur) openSheet('start'); else { periodStart(T); toast('Début des règles noté', 'Changer', () => openSheet('start')); } }}>{m.cur ? 'Règles arrivées' : 'Noter mes règles'}</Btn>}
          <Btn k="card-b" ic="PencilSimple" on={() => openSheet('log', { d: T })}>{n ? `${plural(n, 'note')}` : 'Ma journée'}</Btn>
        </div>
        <Running st={st} />
        {wx && <div className="mt"><Card ic="CloudSun" l="Météo du cycle" c="mood" on={() => go('weather')}><p style={{ marginTop: 6 }} className="small muted">{SKY[wx.sky].say}{wx.top.length && wx.mine ? ` : ${wx.top.slice(0, 2).map(x => x.s.short).join(', ')} possibles` : ''}</p><WeatherStrip st={st} m={m} /></Card></div>}
      </>}
      {al.some(a => a.level !== 'urgent') && <><H2 act={al.length > 3 ? 'Tout voir' : undefined} on={() => go('alerts')}>À savoir</H2><div className="gap">{al.filter(a => a.level !== 'urgent').slice(0, 2).map(a => <AlertCard key={a.id} a={a} />)}</div></>}
      <H2 act="Modifier" on={() => openSheet('pins')}>Épinglé</H2>
      <div className="gap">{pins.map(id => <Module key={id} id={id} st={st} m={m} />)}</div>
      <H2 act="Tous les outils" on={() => go('tools')}>Utile aujourd’hui</H2>
      <div className="grid2">{todayTools(st, m).map(t => <ToolTile key={t} id={t} />)}</div>
      <H2 act="Tout lire" on={() => go('articles')}>À lire pour toi</H2>
      <div className="gap">{arts.map(a => <ArticleCard key={a.id} a={a} sm />)}</div>
      <p className="foot center" style={{ paddingTop: 24 }}>Nacre informe et n’est ni un dispositif médical, ni une contraception.</p>
    </Page>
  );
}
export { Icon, short };
