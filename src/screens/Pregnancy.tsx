import { useMemo, useState } from 'react';
import { cap, dur, iso, long, nf, num, plural, short, strip } from '../core/date.ts';
import { gainRange, laborCheck, pregInfo, saText, visitDates, VISITS } from '../core/pregnancy.ts';
import type { Model } from '../core/model.ts';
import type { State } from '../core/types.ts';
import { BAG, FOODS, week } from '../data/weeks.ts';
import { act, useModel, useStore } from '../store.ts';
import { native } from '../native/bridge.ts';
import { Line } from '../ui/charts.tsx';
import { Btn, Card, Chip, Empty, H2, Icon, Page, Row, Seg, Sheet, Stepper, useNow, vars } from '../ui/kit.tsx';
import { ask, closeSheet, go, openSheet, toast } from '../ui/nav.ts';
import { DatePick } from './Onboarding.tsx';

/** Quarante et une perles : une par semaine. */
function Weeks({ pct, sa, children }: { pct: number; sa: number; children: React.ReactNode }) {
  const N = 41, R = 158, step = 352 / N;
  return <div className="dial"><svg viewBox="0 0 380 380" role="img" aria-label={`${sa} semaines`}><defs><radialGradient id="pw" cx=".34" cy=".28" r=".84"><stop offset="0" stopColor="#ffe3ee" /><stop offset=".48" stopColor="#ee86ad" /><stop offset="1" stopColor="#b8487c" /></radialGradient><radialGradient id="pn" cx=".34" cy=".28" r=".84"><stop offset="0" stopColor="var(--pearl1)" /><stop offset=".48" stopColor="var(--pearl2)" /><stop offset="1" stopColor="var(--pearl3)" /></radialGradient></defs>
    {Array.from({ length: N }, (_, i) => { const a = ((-86 + i * step + step / 2) * Math.PI) / 180, r = 4.6 + (i / N) * 7.4, now = i === sa; return <g key={i}>{now && <circle cx={190 + R * Math.cos(a)} cy={190 + R * Math.sin(a)} r={r * 1.35 + 5} fill="none" stroke="var(--ink)" strokeWidth={2.6} />}<circle cx={190 + R * Math.cos(a)} cy={190 + R * Math.sin(a)} r={now ? r * 1.35 : r} fill={i <= sa ? 'url(#pw)' : 'url(#pn)'} opacity={i <= sa ? 1 : 0.8} /></g>; })}</svg>
    <div className="mid">{children}</div><span className="sr">{Math.round(pct * 100)} %</span></div>;
}

export function Pregnant({ st, m }: { st: State; m: Model }) {
  const i = pregInfo(st.pregnancy!, m.today, st.settings.term), w = week(i.sa), done = st.checks.visits ?? [];
  const next = VISITS.map(v => ({ v, ...visitDates(v, i.start) })).filter(x => !done.includes(x.v.id) && x.b >= m.today - 7).sort((a, b) => a.a - b.a).slice(0, 2);
  return <>
    <div style={{ margin: '18px -6px 8px' }}><Weeks pct={i.pct} sa={i.sa}><span>{cap(['', '1er', '2e', '3e'][i.tri])} trimestre</span><strong>{i.sa} SA{i.day ? <span style={{ fontSize: 20, color: 'var(--ink2)' }}> + {i.day} j</span> : ''}</strong><p>{i.left > 0 ? `Terme le ${short(i.due)}, dans ${plural(i.left, 'jour')}` : i.left === 0 ? 'C’est le jour du terme' : `Terme dépassé de ${plural(-i.left, 'jour')}`}</p></Weeks></div>
    <div className="btns"><Btn k="card-b" ic="PencilSimple" on={() => openSheet('log', { d: m.today })}>Ma journée</Btn>{i.sa >= 34 ? <Btn k="tint" ic="Timer" on={() => go('labor')}>Contractions</Btn> : <Btn k="card-b" ic="Baby" on={() => go('week', { w: i.sa })}>Cette semaine</Btn>}</div>
    <div className="gap mt"><Card ic="Baby" l="Bébé cette semaine" c="preg" end={`${i.month}e mois`} on={() => go('week', { w: i.sa })}><div className="cv"><div><span className="num" style={{ fontSize: 24 }}>{cap(w.like)}</span><p>{i.sa >= 4 ? `Environ ${nf(w.cm)} cm${w.g ? ` et ${w.g >= 1000 ? nf(w.g / 1000, 2) + ' kg' : w.g + ' g'}` : ''}` : ''}</p></div></div><p className="mt">{w.baby}</p><p className="small muted" style={{ marginTop: 5 }}>{w.tip}</p></Card>
      {next.length > 0 && <Card ic="CalendarCheck" l="Prochains rendez-vous" c="health" on={() => go('visits')}>{next.map(x => <div className="kv" key={x.v.id}><span style={{ color: 'var(--ink)' }}>{x.v.l}</span><span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{x.a <= m.today ? `avant le ${short(x.b)}` : `dès le ${short(x.a)}`}</span></div>)}</Card>}</div>
    <div className="grid2 mt">{([['kicks', 'Footprints', 'Mouvements', 'Compter les coups', 'preg'], ['foods', 'ForkKnife', 'Je peux en manger ?', `${FOODS.length} aliments`, 'food'], ['bag', 'SuitcaseRolling', 'Valise maternité', 'Ma liste', 'sleep'], ['pregweight', 'Scales', 'Poids et tension', 'Courbes', 'health']] as const).filter(x => !(x[0] === 'pregweight' && st.settings.hideWeight)).map(([id, ic, l, d, c]) => <button key={id} className="tool" onClick={() => go(id)}><span className="tile" style={vars({ '--c': `var(--c-${c})` })}><Icon n={ic} s={20} /></span><span><strong>{l}</strong><small>{d}</small></span></button>)}</div></>;
}

export function WeekView({ p }: { p: { w: number } }) {
  const [w, setW] = useState(Math.min(41, Math.max(4, p.w))), x = week(w);
  return <Page title={`${w} SA`} sub="Semaine par semaine" right={<><button className="ib" aria-label="Semaine précédente" disabled={w <= 4} onClick={() => setW(w - 1)}><Icon n="CaretLeft" s={20} /></button><button className="ib" aria-label="Semaine suivante" disabled={w >= 41} onClick={() => setW(w + 1)}><Icon n="CaretRight" s={20} /></button></>}>
    <div className="card center" style={{ padding: '26px 20px' }}><div style={{ height: 150, display: 'grid', placeItems: 'center' }}><span className="pearl" style={vars({ width: `${18 + (x.cm / 52) * 128}px`, height: `${18 + (x.cm / 52) * 128}px`, '--a': '#ffe3ee', '--b': '#ee86ad', '--z': '#b8487c' })} /></div><h2 style={{ fontSize: 24, letterSpacing: '-.025em', marginTop: 12 }}>{cap(x.like)}</h2><p className="muted">{nf(x.cm)} cm{x.g ? `, ${x.g >= 1000 ? nf(x.g / 1000, 2) + ' kg' : x.g + ' g'}` : ''} en moyenne</p></div>
    <Card ic="Baby" l="Bébé" c="preg"><p style={{ marginTop: 6 }}>{x.baby}</p></Card><Card ic="Heart" l="Toi" c="love"><p style={{ marginTop: 6 }}>{x.you}</p></Card><Card ic="Lightbulb" l="Le conseil" c="energy"><p style={{ marginTop: 6 }}>{x.tip}</p></Card>
    <p className="foot">SA : semaines d’aménorrhée, comptées depuis le premier jour des dernières règles. En semaines de grossesse, retire 2. Jusqu’à 19 SA, la taille est mesurée de la tête aux fesses.</p></Page>;
}

export function Visits() {
  const st = useStore(), m = useModel(), i = st.pregnancy ? pregInfo(st.pregnancy, m.today, st.settings.term) : null, done = st.checks.visits ?? [];
  if (!i) return <Page title="Suivi"><Empty t="Pas de grossesse en cours" /></Page>;
  const IC = { consult: ['Stethoscope', 'health'], echo: ['Monitor', 'ovu'], exam: ['TestTube', 'fertile'], admin: ['FileText', 'social'], vaccin: ['Syringe', 'move'] } as const;
  return <Page title="Mon suivi" sub="Parcours français"><p className="lead">Sept consultations, trois échographies et quelques examens. Coche ce qui est fait.</p><div className="list">{VISITS.map(v => { const d = visitDates(v, i.start), ok = done.includes(v.id), late = !ok && d.b < m.today, [ic, c] = IC[v.k]; return <button key={v.id} className="row ic tap" style={{ alignItems: 'flex-start', opacity: ok ? 0.55 : 1 }} onClick={() => { native.haptic('success'); act(s => { s.checks.visits = ok ? done.filter(x => x !== v.id) : [...done, v.id]; }); }}><span className="tile" style={vars({ '--c': `var(--c-${c})`, marginTop: 2 })}><Icon n={ic} s={17} /></span><span className="t">{v.l}<small style={{ color: late ? 'var(--bad)' : undefined }}>{v.from === v.to ? short(d.a) : `${short(d.a)} au ${short(d.b)}`}, {v.from === v.to ? v.from : `${v.from} à ${v.to}`} SA</small>{v.d && !ok && <small>{v.d}</small>}</span><Icon n={ok ? 'CheckCircle' : 'Circle'} s={25} style={{ color: ok ? 'var(--good)' : 'var(--ink3)' }} /></button>; })}</div>
    <p className="foot">Calendrier habituel en France (Assurance maladie, HAS, Santé publique France). Ta sage-femme ou ton médecin l’adapte à ta situation.</p></Page>;
}

export function Kicks() {
  const st = useStore(), last = st.kicks[st.kicks.length - 1], run = last && !last.e ? last : null, now = useNow(1000, !!run);
  return <Page title="Mouvements"><p className="lead">Installe-toi sur le côté, dans un moment où bébé bouge d’habitude. Touche la perle à chaque mouvement.</p>
    <div style={{ display: 'grid', placeItems: 'center', padding: '10px 0 22px' }}><button className="pearl" aria-label="Un mouvement" style={vars({ width: '214px', height: '214px', '--a': '#ffe3ee', '--b': '#ee86ad', '--z': '#b8487c', color: '#fff', fontSize: '66px' })} onClick={() => { native.haptic('heavy'); act(s => { const l = s.kicks[s.kicks.length - 1]; if (l && !l.e) { l.n++; if (l.n >= 10) l.e = Date.now(); } else s.kicks.push({ s: Date.now(), n: 1 }); }); if (run && run.n + 1 >= 10) toast('10 mouvements, c’est noté'); }}>{run ? run.n : <Icon n="Footprints" s={74} />}</button><p className="muted mt">{run ? `Depuis ${Math.floor((now - run.s) / 60000)} min. Objectif : 10` : 'Touche pour commencer'}</p>{run && <Btn k="sm soft" on={() => act(s => { s.kicks[s.kicks.length - 1].e = Date.now(); })}>Arrêter</Btn>}</div>
    <div className="alert"><span className="tile" style={{ background: 'var(--bad)' }}><Icon n="Phone" s={18} /></span><div><strong>Bébé bouge moins que d’habitude ?</strong><p>N’attends pas la fin du comptage : appelle ta maternité tout de suite, même la nuit.</p></div></div>
    {st.kicks.filter(k => k.e).length > 0 && <><H2>Historique</H2><div className="list">{[...st.kicks].reverse().filter(k => k.e).slice(0, 12).map(k => <Row key={k.s} t={new Date(k.s).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} v={`${k.n} en ${Math.max(1, Math.round((k.e! - k.s) / 60000))} min`} />)}</div></>}</Page>;
}

export function Labor() {
  const st = useStore(), l = st.contractions, cur = l[l.length - 1] && !l[l.length - 1].e ? l[l.length - 1] : null, now = useNow(1000, true), fresh = l.filter(x => now - x.s < 4 * 3600000), chk = laborCheck(fresh, st.profile.births ?? 0);
  return <Page title="Contractions"><p className="lead">Touche au début, puis à la fin de chaque contraction.</p><div style={{ display: 'grid', placeItems: 'center', padding: '6px 0 20px' }}><button className="pearl" style={vars({ width: '220px', height: '220px', ...(cur ? { '--a': '#ff9db4', '--b': '#ee3e6c', '--z': '#c71c4f', color: '#fff' } : {}), fontSize: '52px' })} onClick={() => { native.haptic('heavy'); act(s => { const x = s.contractions[s.contractions.length - 1]; if (x && !x.e) x.e = Date.now(); else s.contractions.push({ s: Date.now() }); }); }}>{cur ? `${Math.floor((now - cur.s) / 1000)} s` : <span style={{ fontSize: 23 }}>Début</span>}</button></div>
    {chk && <div className={`alert ${chk.go ? 'urgent' : ''}`}><span className="tile" style={{ background: chk.go ? 'var(--bad)' : 'var(--fertile)' }}><Icon n={chk.go ? 'Phone' : 'Timer'} s={18} /></span><div><strong>{chk.go ? 'Il est temps d’appeler la maternité' : 'Pas encore régulières'}</strong><p>Une contraction toutes les {nf(chk.gap)} minutes, {Math.round(chk.dur)} secondes en moyenne.</p></div></div>}
    <div className="card mt"><div className="ch"><Icon n="Warning" s={18} /><span>Pars sans attendre si</span></div><ul className="pts"><li>Tu perds les eaux, même sans contractions</li><li>Tu saignes</li><li>Tu as de la fièvre</li><li>Bébé bouge moins</li><li>Tu es à moins de 37 SA</li></ul></div>
    {fresh.length > 0 && <><H2 act="Effacer" on={() => ask({ title: 'Effacer les contractions ?', ok: 'Effacer', danger: true, run: () => act(s => { s.contractions = []; }) })}>Dernières</H2><div className="list">{[...fresh].reverse().filter(x => x.e).slice(0, 12).map((x, i, a) => <Row key={x.s} t={new Date(x.s).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} d={a[i + 1] ? `${Math.round((x.s - a[i + 1].s) / 60000)} min après la précédente` : undefined} v={`${Math.round((x.e! - x.s) / 1000)} s`} />)}</div></>}
    <p className="foot">Repère courant pour un premier bébé : toutes les 5 minutes, depuis au moins 1 heure. Au moindre doute, appelle.</p></Page>;
}

export function Bag() {
  const st = useStore(), done = st.checks.bag ?? [], tot = BAG.reduce((a, b) => a + b.items.length, 0);
  return <Page title="Valise maternité"><div className="card"><div className="kv" style={{ padding: 0 }}><span>Prêt</span><b className="num">{done.length} sur {tot}</b></div><div className="prog mt"><i style={{ width: `${(done.length / tot) * 100}%`, background: 'var(--c-preg)' }} /></div></div>{BAG.map(b => <div key={b.id}><H2>{b.l}</H2><div className="list">{b.items.map(x => { const k = b.id + ':' + x, on = done.includes(k); return <button key={k} className="row tap" onClick={() => { native.haptic('tick'); act(s => { s.checks.bag = on ? done.filter(y => y !== k) : [...done, k]; }); }}><Icon n={on ? 'CheckCircle' : 'Circle'} s={25} style={{ color: on ? 'var(--good)' : 'var(--ink3)' }} /><span className="t" style={{ opacity: on ? 0.5 : 1 }}>{x}</span></button>; })}</div></div>)}</Page>;
}

export function Foods() {
  const [q, setQ] = useState(''), [f, setF] = useState<'all' | 'ok' | 'care' | 'no'>('all'), l = FOODS.filter(x => (f === 'all' || x.v === f) && strip(x.l).includes(strip(q.trim())));
  const V = { ok: ['CheckCircle', 'var(--good)', 'Oui'], care: ['WarningCircle', 'var(--luteal-t)', 'Avec prudence'], no: ['XCircle', 'var(--bad)', 'Non'] } as const;
  return <Page title="Je peux en manger ?"><div className="search"><Icon n="MagnifyingGlass" s={17} /><input className="field" placeholder="Camembert, sushi, café…" value={q} onChange={e => setQ(e.target.value)} /></div><div className="chips" style={{ margin: '13px 0' }}>{([['all', 'Tout'], ['ok', 'Oui'], ['care', 'Prudence'], ['no', 'Non']] as const).map(([k, t]) => <Chip key={k} c="food" on={f === k} set={() => setF(k)}>{t}</Chip>)}</div>
    <div className="list">{l.map(x => <div key={x.l} className="row"><Icon n={V[x.v][0]} s={25} style={{ color: V[x.v][1], flex: 'none' }} /><span className="t">{x.l}<small><b style={{ fontWeight: 600 }}>{V[x.v][2]}</b>{x.t && `. ${x.t}`}</small></span></div>)}{!l.length && <Empty t="Pas dans la liste" d="Demande à ta sage-femme ou à ton pharmacien." />}</div><p className="foot">D’après les recommandations de l’Anses et de l’Assurance maladie. Lave-toi les mains et les légumes, garde le frigo à 4 °C.</p></Page>;
}

export function PregWeight() {
  const st = useStore(), m = useModel(), pr = st.pregnancy, i = pr ? pregInfo(pr, m.today, st.settings.term) : null, W: { x: number; v: number; tip: string }[] = [], S: typeof W = [];
  if (i) for (let d = i.start; d <= m.today; d++) { const n = st.logs[iso(d)]?.num; if (n?.weight) W.push({ x: (d - i.start) / 7, v: n.weight, tip: short(d) }); if (n?.sys) S.push({ x: (d - i.start) / 7, v: n.sys, tip: `${short(d)}, basse ${n.dia ?? '?'}` }); }
  const g = gainRange(st.profile.height, pr?.weight0 ?? st.profile.weight);
  return <Page title="Poids et tension"><Card ic="Scales" l="Poids" c="food">{W.length > 1 ? <div className="mt"><Line pts={W} c="var(--c-food)" xl={x => `${Math.round(x)} SA`} fmt={v => nf(v) + ' kg'} /></div> : <Empty t="Note ton poids deux fois" d="Une fois par semaine suffit, au même moment de la journée." />}{g && <p className="small muted mt">Prise conseillée sur toute la grossesse, d’après ton poids de départ : {nf(g[0])} à {nf(g[1])} kg. C’est un repère, pas un objectif.</p>}</Card>
    <Card ic="Heartbeat" l="Tension haute" c="health">{S.length > 1 ? <div className="mt"><Line pts={S} c="var(--c-health)" xl={x => `${Math.round(x)} SA`} cover={{ v: 140, l: 'Seuil d’alerte 140' }} /></div> : <Empty t="Pas encore de courbe" d="Note ta tension si on te l’a demandé." />}</Card><div className="mt"><Btn k="soft" ic="Plus" on={() => openSheet('log', { d: m.today, cat: 'weight' })}>Noter</Btn></div></Page>;
}

/** Début, réglage et fin du mode grossesse, avec délicatesse. */
export function PregStart({ out }: { out?: boolean }) {
  const st = useStore(), m = useModel(), T = m.today, [by, setBy] = useState<'lmp' | 'due' | 'conc'>('lmp'), base = m.cur?.s && T - m.cur.s < 290 ? m.cur.s : T - 35, [d, setD] = useState(base);
  const start = by === 'lmp' ? d : by === 'conc' ? d - 14 : d - st.settings.term * 7, i = pregInfo({ start: iso(start) }, T, st.settings.term);
  return <Sheet full title="Mode grossesse" out={out}><p className="muted">Comment veux-tu dater ta grossesse ?</p><div className="mt"><Seg v={by} set={v => { setBy(v); setD(v === 'due' ? base + 287 : v === 'conc' ? base + 14 : base); }} o={[['lmp', 'Règles'], ['conc', 'Conception'], ['due', 'Terme']]} /></div><p className="small muted mt">{by === 'lmp' ? 'Premier jour des dernières règles' : by === 'conc' ? 'Date de conception, si tu la connais' : 'Terme donné par l’échographie : c’est le plus fiable'}</p>
    <div className="card mt"><DatePick v={d} set={setD} min={by === 'due' ? T - 14 : T - 300} max={by === 'due' ? T + 287 : T} /></div><div className="card mt center">{i.total >= 0 && start <= T ? <><strong style={{ fontSize: 22 }}>{saText(i)}</strong><p className="muted">Terme prévu le {long(i.due, true)}</p></> : 'Choisis une date possible'}</div>
    <div className="mt2"><Btn disabled={start > T || i.sa > 43} on={() => { native.haptic('success'); act(s => { s.pregnancy = { start: iso(start), ...(by === 'due' ? { due: iso(d) } : {}), weight0: s.profile.weight }; s.profile.goal = 'pregnant'; }); closeSheet(); go('home'); }}>Commencer le suivi</Btn></div></Sheet>;
}
export function PregEdit({ out }: { out?: boolean }) {
  const st = useStore(), m = useModel(), T = m.today, p = st.pregnancy;
  if (!p) return null;
  const i = pregInfo(p, T, st.settings.term);
  return <Sheet title="Ma grossesse" out={out}><div className="list"><Row t="Terme prévu" v={short(i.due, true)} on={() => openSheet('pregstart')} /><div className="row"><span className="t">Terme calculé à<small>41 SA en France, 40 dans beaucoup de pays</small></span><Seg v={st.settings.term} set={v => act(s => { s.settings.term = v; })} o={[[41, '41'], [40, '40']]} /></div></div>
    {i.sa >= 22 && !p.born && <div className="mt2"><Btn k="period" ic="Baby" on={() => { act(s => { s.pregnancy!.born = iso(T); s.profile.goal = 'post'; s.profile.births = (s.profile.births ?? 0) + 1; }); closeSheet(); go('home'); toast('Bienvenue à bébé'); }}>Bébé est né</Btn></div>}
    <div className="mt"><Btn k="soft" on={() => ask({ title: 'Arrêter le suivi', text: 'Que la grossesse se soit arrêtée ou que tu préfères ne plus la suivre ici, on enlève tout ce qui la concerne de l’écran. Tes notes restent. Prends soin de toi : ta sage-femme, ton médecin ou le 3114 peuvent t’écouter.', ok: 'Arrêter le suivi', run: () => { act(s => { if (s.pregnancy) s.past.push({ start: s.pregnancy.start, end: iso(T), how: 'stop' }); s.pregnancy = null; s.profile.goal = 'track'; }); closeSheet(); go('home'); } })}>Arrêter le suivi de grossesse</Btn></div></Sheet>;
}
export const useWeeks = () => useMemo(() => 0, []);
export { dur, num, Stepper };
