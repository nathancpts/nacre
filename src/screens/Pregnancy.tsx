import { useMemo, useState } from 'react';
import { cap, dur, iso, long, nf, num, plural, short, stop, strip } from '../core/date.ts';
import { gainRange, laborCheck, pregInfo, saText, visitDates, VISITS } from '../core/pregnancy.ts';
import type { Model } from '../core/model.ts';
import type { State } from '../core/types.ts';
import { BAG, FOODS, week } from '../data/weeks.ts';
import { act, useModel, useStore } from '../store.ts';
import { native } from '../native/bridge.ts';
import { Line } from '../ui/charts.tsx';
import { Btn, Card, Chip, Empty, H2, Icon, Page, Row, Seg, Sheet, Stepper, Widget, useNow, vars } from '../ui/kit.tsx';
import { Dial } from '../ui/dial.tsx';
import { Forme } from '../ui/forme.tsx';
import { ask, closeSheet, go, openSheet, toast } from '../ui/nav.ts';
import { DatePick } from './Onboarding.tsx';

export function Pregnant({ st, m }: { st: State; m: Model }) {
  const i = pregInfo(st.pregnancy!, m.today, st.settings.term), w = week(i.sa), done = st.checks.visits ?? [];
  const next = VISITS.map(v => ({ v, ...visitDates(v, i.start) })).filter(x => !done.includes(x.v.id) && x.b >= m.today - 7).sort((a, b) => a.a - b.a).slice(0, 2);
  const T = ([id, ic, l, d, c]: readonly [string, string, string, string, string]) => <Widget key={id} ic={ic} c={c} v={l} on={() => go(id)}><p>{d}</p></Widget>;
  return <>
    <Dial m={m} onPick={() => go('week', { w: i.sa })} fix={{ f: { f: i.tri === 1 ? 'coeur1' : i.tri === 2 ? 'coeur2' : 'coeur3', t: 'corail' }, k: `${cap(['', '1er', '2e', '3e'][i.tri])} trimestre`, b: saText(i), s: i.left > 0 ? `Terme prévu le ${long(i.due)}` : i.left === 0 ? 'C’est le jour du terme' : `Terme dépassé de ${plural(-i.left, 'jour')}` }} />
    <div className="terme"><i style={{ width: `${Math.max(4, i.pct * 100)}%` }} /></div>
    <H2>Ta semaine</H2>
    <div className="bento"><Widget ic="BabyCarriage" c="preg" wide v={cap(w.like)} l={i.sa >= 4 ? `Bébé, environ ${nf(w.cm)} cm${w.g ? ` et ${w.g >= 1000 ? nf(w.g / 1000, 2) + ' kg' : w.g + ' g'}` : ''}` : 'Bébé cette semaine'} on={() => go('week', { w: i.sa })} act={<Icon n="CaretRight" s={16} style={{ opacity: 0.45 }} />}><p>{w.baby} {w.tip}</p></Widget>
      {T(['kicks', 'Footprints', 'Bébé bouge', i.sa < 20 ? 'Ses mouvements se sentent vers 20 SA' : 'Compter ses mouvements', 'love'])}{T(['foods', 'ForkKnife', 'Je peux en manger ?', `${FOODS.length} aliments passés en revue`, 'food'])}
      {next.length > 0 && <Widget ic="CalendarCheck" c="health" wide v="À prévoir" l="Prochains rendez-vous" on={() => go('visits')} act={<Icon n="CaretRight" s={16} style={{ opacity: 0.45 }} />}><div style={{ marginTop: 6 }}>{next.map(x => <div className="kv" key={x.v.id}><span style={{ color: 'inherit', fontWeight: 550 }}>{x.v.l}</span><span style={{ color: 'inherit', opacity: 0.7, textAlign: 'right', whiteSpace: 'nowrap' }}>{x.a <= m.today ? `avant le ${short(x.b)}` : `dès le ${short(x.a)}`}</span></div>)}</div></Widget>}
      {T(['bag', 'SuitcaseRolling', 'Valise', 'Tout pour la maternité', 'sleep'])}{T(st.settings.hideWeight ? ['visits', 'ClipboardText', 'Mon suivi', 'Examens et échographies', 'calm'] : ['pregweight', 'Scales', 'Poids et tension', 'Tes courbes', 'water'])}</div></>;
}

export function WeekView({ p }: { p: { w: number } }) {
  const [w, setW] = useState(Math.min(41, Math.max(4, p.w))), x = week(w);
  return <Page title={`${w} SA`} sub="Semaine par semaine" right={<><button className="ib" aria-label="Semaine précédente" disabled={w <= 4} onClick={() => setW(w - 1)}><Icon n="CaretLeft" s={20} /></button><button className="ib" aria-label="Semaine suivante" disabled={w >= 41} onClick={() => setW(w + 1)}><Icon n="CaretRight" s={20} /></button></>}>
    <div className="card center" style={{ padding: '26px 20px' }}><div style={{ display: 'grid', placeItems: 'center' }}><Forme n={w < 15 ? 'coeur1' : w < 28 ? 'coeur2' : 'coeur3'} size={200} /></div><h2 style={{ fontSize: 24, letterSpacing: '-.025em', marginTop: 12 }}>{cap(x.like)}</h2><p className="muted">{nf(x.cm)} cm{x.g ? `, ${x.g >= 1000 ? nf(x.g / 1000, 2) + ' kg' : x.g + ' g'}` : ''} en moyenne</p></div>
    <Card ic="BabyCarriage" l="Bébé" c="preg"><p style={{ marginTop: 6 }}>{x.baby}</p></Card><Card ic="Heart" l="Toi" c="love"><p style={{ marginTop: 6 }}>{x.you}</p></Card><Card ic="Lightbulb" l="Le conseil" c="energy"><p style={{ marginTop: 6 }}>{x.tip}</p></Card>
    <p className="foot">SA : semaines d’aménorrhée, comptées depuis le premier jour des dernières règles. En semaines de grossesse, retire 2. Jusqu’à 19 SA, la taille est mesurée de la tête aux fesses.</p></Page>;
}

export function Visits() {
  const st = useStore(), m = useModel(), i = st.pregnancy ? pregInfo(st.pregnancy, m.today, st.settings.term) : null, done = st.checks.visits ?? [];
  if (!i) return <Page title="Suivi"><Empty t="Pas de grossesse en cours" /></Page>;
  const IC = { consult: ['Stethoscope', 'health'], echo: ['Monitor', 'ovu'], exam: ['TestTube', 'fertile'], admin: ['FileText', 'social'], vaccin: ['Syringe', 'move'] } as const;
  return <Page title="Mon suivi" sub="Parcours français"><p className="lead">Sept consultations, trois échographies et quelques examens. Coche ce qui est fait.</p><div className="list">{VISITS.map(v => { const d = visitDates(v, i.start), ok = done.includes(v.id), late = !ok && d.b < m.today, soon = !ok && d.a <= m.today && !late, [ic, c] = IC[v.k]; return <button key={v.id} className="row ic tap" style={{ alignItems: 'flex-start', opacity: ok ? 0.55 : 1 }} onClick={() => { native.haptic('success'); act(s => { s.checks.visits = ok ? done.filter(x => x !== v.id) : [...done, v.id]; }); }}><span className="tile" style={vars({ '--c': `var(--c-${c})`, marginTop: 2 })}><Icon n={ic} s={17} /></span><span className="t">{v.l}<small style={soon ? { color: 'var(--c-preg)', fontWeight: 550 } : undefined}>{soon ? 'En ce moment, ' : late ? 'Passé, coche si c’est fait : ' : ''}{v.from === v.to ? short(d.a) : `${short(d.a)} au ${short(d.b)}`}, {v.from === v.to ? v.from : `${v.from} à ${v.to}`} SA</small>{v.d && !ok && <small>{v.d}</small>}</span><Icon n={ok ? 'CheckCircle' : 'Circle'} s={25} style={{ color: ok ? 'var(--good)' : 'var(--ink3)' }} /></button>; })}</div>
    <p className="foot">Calendrier habituel en France (Assurance maladie, HAS, Santé publique France). Ta sage-femme ou ton médecin l’adapte à ta situation.</p></Page>;
}

export function Kicks() {
  const st = useStore(), last = st.kicks[st.kicks.length - 1], run = last && !last.e ? last : null, now = useNow(1000, !!run);
  return <Page title="Mouvements"><p className="lead">Installe-toi sur le côté, dans un moment où bébé bouge d’habitude. Touche la perle à chaque mouvement.</p>
    <div style={{ display: 'grid', placeItems: 'center', padding: '10px 0 22px' }}><button className="orbe" aria-label="Un mouvement" onClick={() => { native.haptic('heavy'); act(s => { const l = s.kicks[s.kicks.length - 1]; if (l && !l.e) { l.n++; if (l.n >= 10) l.e = Date.now(); } else s.kicks.push({ s: Date.now(), n: 1 }); }); if (run && run.n + 1 >= 10) toast('10 mouvements, c’est noté'); }}><Forme n="p-rose" size="100%" /><b>{run ? run.n : <Icon n="Footprints" s={64} />}</b></button><p className="muted">{run ? `Depuis ${Math.floor((now - run.s) / 60000)} min. Objectif : 10` : 'Touche pour commencer'}</p>{run && <Btn k="sm soft" on={() => act(s => { s.kicks[s.kicks.length - 1].e = Date.now(); })}>Arrêter</Btn>}</div>
    <div className="alert"><span className="tile" style={{ background: 'var(--bad)' }}><Icon n="Phone" s={18} /></span><div><strong>Bébé bouge moins que d’habitude ?</strong><p>N’attends pas la fin du comptage : appelle ta maternité tout de suite, même la nuit.</p></div></div>
    {st.kicks.filter(k => k.e).length > 0 && <><H2>Historique</H2><div className="list">{[...st.kicks].reverse().filter(k => k.e).slice(0, 12).map(k => <Row key={k.s} t={new Date(k.s).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} v={`${k.n} en ${Math.max(1, Math.round((k.e! - k.s) / 60000))} min`} />)}</div></>}</Page>;
}

export function Labor() {
  const st = useStore(), l = st.contractions, cur = l[l.length - 1] && !l[l.length - 1].e ? l[l.length - 1] : null, now = useNow(1000, true), fresh = l.filter(x => now - x.s < 4 * 3600000), chk = laborCheck(fresh, st.profile.births ?? 0);
  return <Page title="Contractions"><p className="lead">Touche au début, puis à la fin de chaque contraction.</p><div style={{ display: 'grid', placeItems: 'center', padding: '6px 0 20px' }}><button className="orbe" aria-label={cur ? 'Fin de la contraction' : 'Début de la contraction'} onClick={() => { native.haptic('heavy'); act(s => { const x = s.contractions[s.contractions.length - 1]; if (x && !x.e) x.e = Date.now(); else s.contractions.push({ s: Date.now() }); }); }}><Forme n={cur ? 'p-rose' : 'perle'} size="100%" /><b className={cur ? '' : 's'}>{cur ? `${Math.floor((now - cur.s) / 1000)} s` : 'Début'}</b></button></div>
    {chk && <div className={`alert ${chk.go ? 'urgent' : ''}`}><span className="tile" style={{ background: chk.go ? 'var(--bad)' : 'var(--fertile)' }}><Icon n={chk.go ? 'Phone' : 'Timer'} s={18} /></span><div><strong>{chk.go ? 'Il est temps d’appeler la maternité' : 'Pas encore régulières'}</strong><p>Une contraction toutes les {nf(chk.gap)} minutes, {Math.round(chk.dur)} secondes en moyenne.</p></div></div>}
    <div className="card mt"><div className="ch"><Icon n="Warning" s={18} /><span>Pars sans attendre si</span></div><ul className="pts"><li>Tu perds les eaux, même sans contractions</li><li>Tu saignes</li><li>Tu as de la fièvre</li><li>Bébé bouge moins</li><li>Tu es à moins de 37 SA</li></ul></div>
    {fresh.length > 0 && <><H2 act="Effacer" on={() => ask({ title: 'Effacer les contractions ?', ok: 'Effacer', danger: true, run: () => act(s => { s.contractions = []; }) })}>Dernières</H2><div className="list">{[...fresh].reverse().filter(x => x.e).slice(0, 12).map((x, i, a) => <Row key={x.s} t={new Date(x.s).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} d={a[i + 1] ? `${Math.round((x.s - a[i + 1].s) / 60000)} min après la précédente` : undefined} v={`${Math.round((x.e! - x.s) / 1000)} s`} />)}</div></>}
    <p className="foot">Repère courant pour un premier bébé : toutes les 5 minutes, depuis au moins 1 heure. Au moindre doute, appelle.</p></Page>;
}

export function Bag() {
  const st = useStore(), done = st.checks.bag ?? [], tot = BAG.reduce((a, b) => a + b.items.length, 0);
  return <Page title="Valise maternité"><div className="card"><div className="kv" style={{ padding: 0 }}><span>Prêt</span><b className="num">{done.length} sur {tot}</b></div><div className="prog mt"><i style={{ width: `${(done.length / tot) * 100}%`, background: 'var(--f-preg)' }} /></div></div>{BAG.map(b => <div key={b.id}><H2>{b.l}</H2><div className="list">{b.items.map(x => { const k = b.id + ':' + x, on = done.includes(k); return <button key={k} className="row tap" onClick={() => { native.haptic('tick'); act(s => { s.checks.bag = on ? done.filter(y => y !== k) : [...done, k]; }); }}><Icon n={on ? 'CheckCircle' : 'Circle'} s={25} style={{ color: on ? 'var(--good)' : 'var(--ink3)' }} /><span className="t" style={{ opacity: on ? 0.5 : 1 }}>{x}</span></button>; })}</div></div>)}</Page>;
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
  return <Page title="Poids et tension"><Card ic="Scales" l="Poids" c="food">{W.length > 1 ? <div className="mt"><Line pts={W} c="var(--f-food)" xl={x => `${Math.round(x)} SA`} fmt={v => nf(v) + ' kg'} /></div> : <Empty t="Note ton poids deux fois" d="Une fois par semaine suffit, au même moment de la journée." />}{g && <p className="small muted mt">Prise conseillée sur toute la grossesse, d’après ton poids de départ : {nf(g[0])} à {nf(g[1])} kg. C’est un repère, pas un objectif.</p>}</Card>
    <Card ic="Heartbeat" l="Tension haute" c="health">{S.length > 1 ? <div className="mt"><Line pts={S} c="var(--f-health)" xl={x => `${Math.round(x)} SA`} cover={{ v: 140, l: 'Seuil d’alerte 140' }} /></div> : <Empty t="Pas encore de courbe" d="Note ta tension si on te l’a demandé." />}</Card><div className="mt"><Btn k="soft" ic="Plus" on={() => openSheet('log', { d: m.today, cat: 'weight' })}>Noter</Btn></div></Page>;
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
    {i.sa >= 22 && !p.born && <div className="mt2"><Btn k="period" ic="BabyCarriage" on={() => { act(s => { s.pregnancy!.born = iso(T); s.profile.goal = 'post'; s.profile.births = (s.profile.births ?? 0) + 1; }); closeSheet(); go('home'); toast('Bienvenue à bébé'); }}>Bébé est né</Btn></div>}
    <div className="mt"><Btn k="soft" on={() => ask({ title: 'Arrêter le suivi', text: 'Que la grossesse se soit arrêtée ou que tu préfères ne plus la suivre ici, on enlève tout ce qui la concerne de l’écran. Tes notes restent. Prends soin de toi : ta sage-femme, ton médecin ou le 3114 peuvent t’écouter.', ok: 'Arrêter le suivi', run: () => { act(s => { if (s.pregnancy) s.past.push({ start: s.pregnancy.start, end: iso(T), how: 'stop' }); s.pregnancy = null; s.profile.goal = 'track'; }); closeSheet(); go('home'); } })}>Arrêter le suivi de grossesse</Btn></div></Sheet>;
}
export const useWeeks = () => useMemo(() => 0, []);
export { dur, num, Stepper };
