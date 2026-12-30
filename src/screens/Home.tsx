import { useMemo } from 'react';
import { cap, iso, long, plural, short } from '../core/date.ts';
import { phrase } from '../core/phrase.ts';
import { pregInfo } from '../core/pregnancy.ts';
import { alerts } from '../core/alerts.ts';
import { outlooks, SKY } from '../core/forecast.ts';
import type { State } from '../core/types.ts';
import type { Model } from '../core/model.ts';
import type { ModuleId } from '../data/conditions.ts';
import { padOf } from '../data/catalog.ts';
import { isDecoy, replaceState, periodEnd, periodStart, useModel, useStore } from '../store.ts';
import { APERCU, native } from '../native/bridge.ts';
import { defaults } from '../core/types.ts';
import { Dial } from '../ui/dial.tsx';
import { Forme } from '../ui/forme.tsx';
import { AlertCard, Wx } from '../ui/bits.tsx';
import { Btn, Card, H2, Icon, Page, Row, Widget, cx, useNow } from '../ui/kit.tsx';
import { go, openSheet, toast } from '../ui/nav.ts';
import { autoPins, layout, Module } from './modules.tsx';
import { Pregnant } from './Pregnancy.tsx';
import { ArticleCard, forYou, useArticles } from './Articles.tsx';
import { UpdateBanner } from './Update.tsx';
import { todayTools, TOOLS } from './Tools.tsx';

export function WeatherStrip({ st, m, n = 10, on, sel }: { st: State; m: Model; n?: number; on?: (d: number) => void; sel?: number }) {
  const o = useMemo(() => outlooks(st, m, n), [st, m, n]);
  return <div className="hs" style={{ gap: 6, margin: '14px -17px 0', padding: '0 17px' }}>{o.map((x, i) => <button key={x.d} className={cx('wx', (sel === undefined ? i === 0 : x.d === sel) && 'on')} onClick={e => { e.stopPropagation(); on?.(x.d); }}>{i === 0 ? 'Auj.' : cap(['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'][(x.d + 4) % 7])}<Wx s={x.sky} /><small>{x.bleed >= 0.12 || m.info(x.d).real ? <span style={{ color: 'var(--period-t)' }}>{m.info(x.d).real ? 'Règles' : `${Math.round(x.bleed * 100)} %`}</span> : ''}</small></button>)}</div>;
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

/** Conseils du jour : quelques gestes utiles, choisis selon le moment du cycle. */
function Tips({ st, m }: { st: State; m: Model }) {
  return <div className="list">{todayTools(st, m).map(k => { const t = TOOLS[k]; return <Row key={k} ic={t.ic} c={t.c} t={t.l} d={t.d} on={() => go(k)} />; })}</div>;
}

export function Home() {
  const st = useStore(), m = useModel(), T = m.today, p = st.profile, preg = m.mode === 'pregnant';
  const al = useMemo(() => alerts(st, m), [st, m]), pins = layout(((st.settings.pins as ModuleId[] | undefined) ?? autoPins(st)).filter(x => !(x === 'weight' && st.settings.hideWeight)), st);
  const { list } = useArticles(), arts = useMemo(() => forYou(list, st).slice(0, 5), [list, st]);
  const wx = m.mode === 'cycle' ? outlooks(st, m, 1)[0] : null, urgent = al.filter(a => a.level === 'urgent'), rest = al.filter(a => a.level !== 'urgent');
  const log = st.logs[iso(T)], n = log ? Object.values(log.sel).flat().length + Object.keys(log.num).length : 0, h = new Date().getHours(), sa = preg ? pregInfo(st.pregnancy!, T, st.settings.term).sa : 0;
  const top = <div className="top"><button className="ava" aria-label="Profil et réglages" onClick={() => go('profile')}><Forme n="perle" size={50} />{p.name && !isDecoy() && <b>{p.name.charAt(0).toUpperCase()}</b>}</button><button className="who" onClick={() => go('profile')}><span>{h < 5 ? 'Encore debout ?' : h < 18 ? 'Bonjour' : 'Bonsoir'}</span><strong>{p.name && !isDecoy() ? p.name : cap(long(T))}</strong></button><button className="ib" aria-label={al.length ? `${plural(al.length, 'point')} à savoir` : 'Rien à signaler'} onClick={() => go('alerts')}><Icon n="BellLine" s={23} />{al.length > 0 && <i />}</button></div>;
  return (
    <Page title="Résumé" tab wash top={top}>
      <h1 className="big">{phrase(st, m)}</h1>
      {APERCU && <p className="small muted" style={{ margin: '-8px 2px 16px' }}>Aperçu, avec le journal fictif de Camille. <button className="link" onClick={() => replaceState(defaults())}>Voir le questionnaire</button></p>}
      <div className="btns">
        {preg ? (sa >= 34 ? <Btn k="card-b" ic="TimerLine" on={() => go('labor')}>Contractions</Btn> : sa >= 20 ? <Btn k="card-b" ic="FootprintsLine" on={() => go('kicks')}>Bébé bouge</Btn> : <Btn k="card-b" ic="BabyLine" on={() => go('week', { w: sa })}>Ma semaine</Btn>) : m.cur?.onPeriod ? <Btn k="card-b" ic="Check" on={() => { native.haptic('success'); periodEnd(T); toast('Fin des règles notée'); }}>Règles finies</Btn>
          : <Btn k="card-b" ic="DropLine" on={() => { native.haptic('success'); if (!m.cur) openSheet('start'); else { periodStart(T); toast('Début des règles noté', 'Changer', () => openSheet('start')); } }}>{m.mode === 'hormonal' ? 'Je saigne' : m.cur ? 'Règles arrivées' : 'Mes règles'}</Btn>}
        <Btn k="card-b" ic="PencilSimpleLine" on={() => openSheet('log', { d: T })}>{n ? plural(n, 'note') : 'Ma journée'}</Btn>
      </div>
      <UpdateBanner />
      {urgent.map(a => <div key={a.id} className="mt2"><AlertCard a={a} /></div>)}
      {preg ? <Pregnant st={st} m={m} /> : <>
        <Dial m={m} onPick={d => openSheet('day', { d })} />
        <Running st={st} />
      </>}
      <H2 act="Modifier" on={() => openSheet('pins')}>Ta santé en un coup d’œil</H2>
      <div className="bento">
        {wx && <Widget ic="CloudSun" c="water" wide v={SKY[wx.sky].l} l="Météo du cycle" on={() => go('weather')} act={<Icon n="CaretRight" s={16} style={{ opacity: 0.45 }} />}><p>{SKY[wx.sky].say}{wx.sky === 'sun' || wx.sky === 'fair' ? (wx.good.length ? `, avec ${wx.good.slice(0, 2).map(x => x.s.short).join(' et ')}` : '') : wx.top.length && wx.mine ? ` : ${wx.top.slice(0, 2).map(x => x.s.short).join(', ')} possibles` : ''}</p><div style={{ margin: '0 4px' }}><WeatherStrip st={st} m={m} on={() => go('weather')} /></div></Widget>}
        {pins.map(x => <Module key={x.id} id={x.id} wide={x.wide} st={st} m={m} />)}
      </div>
      {rest.length > 0 && <><H2 act={rest.length > 2 ? 'Tout voir' : undefined} on={() => go('alerts')}>À savoir</H2><div className="gap">{rest.slice(0, 2).map(a => <AlertCard key={a.id} a={a} />)}</div></>}
      <H2 act="Tous les outils" on={() => go('tools')}>Conseils du jour</H2><Tips st={st} m={m} />
      <H2 act="Tout lire" on={() => go('articles')}>À lire pour toi</H2>
      <div className="hs">{arts.map(a => <ArticleCard key={a.id} a={a} car />)}</div>
      <p className="foot center" style={{ paddingTop: 24 }}>Nacre informe et n’est ni un dispositif médical, ni une contraception.</p>
    </Page>
  );
}
export { Icon, short };
