import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, between, cap, iso, long, mid, nf, num, plural, rel, short, span, stop } from '../core/date.ts';
import type { Model } from '../core/model.ts';
import type { PadKind, State } from '../core/types.ts';
import { HIGHAM, lateReport, PILL_LIMIT, pillAdvice, pillType } from '../core/health.ts';
import { evaluate, METRICS, remedyRanks } from '../core/insights.ts';
import { bestDates, packBag, stockNeed, WHY, type Why } from '../core/planner.ts';
import { packInfo } from '../core/contraception.ts';
import { outlook, outlooks, SKY } from '../core/forecast.ts';
import { alerts } from '../core/alerts.ts';
import { label, PADS, padOf, REMEDIES, remedy } from '../data/catalog.ts';
import { EXPERIMENTS } from '../data/experiments.ts';
import { guide, GUIDES, REPEAT, triage, TRIAGE } from '../data/guides.ts';
import { act, addPad, logOf, periodStart, toggleItem, uid, useModel, useStore } from '../store.ts';
import { native } from '../native/bridge.ts';
import { AlertCard, Proof, Sources, Wx } from '../ui/bits.tsx';
import { Cols } from '../ui/charts.tsx';
import { Btn, Card, Chip, Empty, H2, Icon, Page, Range, Row, Seg, Sheet, Stepper, Tile, cx, hue, useNow, vars } from '../ui/kit.tsx';
import { Forme, LUEUR, scene } from '../ui/forme.tsx';
import { ask, closeSheet, go, openSheet, toast } from '../ui/nav.ts';
import { DatePick } from './Onboarding.tsx';
import { WeatherStrip } from './Home.tsx';

export const TOOLS: Record<string, { l: string; d: string; ic: string; c: string; g: 'now' | 'plan' | 'know' | 'care' }> = {
  sos: { l: 'J’ai mal', d: 'Respiration guidée, chaleur, positions', ic: 'Lifebuoy', c: 'period', g: 'now' },
  timer: { l: 'Minuteur de protection', d: 'La règle des 6 heures', ic: 'Timer', c: 'period', g: 'now' },
  emotions: { l: 'Traverser une émotion', d: 'Deux minutes pour redescendre', ic: 'HandHeart', c: 'mood', g: 'now' },
  late: { l: 'Enquête de retard', d: 'Ce qui a pu décaler tes règles', ic: 'MagnifyingGlass', c: 'ovu', g: 'now' },
  pill: { l: 'Oubli de pilule', d: 'Quoi faire, étape par étape', ic: 'Pill', c: 'contra', g: 'now' },
  infection: { l: 'Infection : m’orienter', d: 'Urinaire, mycose, vaginose, IST', ic: 'Virus', c: 'health', g: 'now' },
  moment: { l: 'Le bon moment', d: 'Trouver la date idéale', ic: 'CalendarStar', c: 'energy', g: 'plan' },
  valise: { l: 'Ma valise', d: 'Combien de protections emporter', ic: 'SuitcaseRolling', c: 'water', g: 'plan' },
  stock: { l: 'Mon stock', d: 'Alerte avant la rupture', ic: 'Package', c: 'social', g: 'plan' },
  capsules: { l: 'Capsules', d: 'Un message à ton toi de J-3', ic: 'EnvelopeSimple', c: 'love', g: 'plan' },
  remedies: { l: 'Ce qui te soulage', d: 'Tes remèdes classés par effet', ic: 'Medal', c: 'calm', g: 'know' },
  lab: { l: 'Le labo', d: 'Teste une habitude sur toi', ic: 'Flask', c: 'ovu', g: 'know' },
  moon: { l: 'La Lune et moi', d: 'Le mythe, testé sur tes dates', ic: 'MoonStars', c: 'sleep', g: 'know' },
  higham: { l: 'Mesurer mon flux', d: 'Le score utilisé par les gynécos', ic: 'Drop', c: 'period', g: 'know' },
  meds: { l: 'Mes traitements', d: 'Effets sur le cycle et études', ic: 'FirstAid', c: 'health', g: 'care' },
  contraception: { l: 'Contraceptions', d: 'Efficacité, risques, cancers', ic: 'ShieldCheck', c: 'contra', g: 'care' },
  dossier: { l: 'Dossier de consultation', d: 'Une page claire pour ton rendez-vous', ic: 'ClipboardText', c: 'fertile', g: 'care' },
  carte: { l: 'Ma carte du jour', d: 'À envoyer à qui tu veux', ic: 'PaperPlaneTilt', c: 'love', g: 'care' },
};
export const ToolTile = ({ id }: { id: string }) => { const t = TOOLS[id]; return <button className="tool" style={hue(t.c)} onClick={() => go(id)}><span className="tile"><Icon n={t.ic} s={22} /></span><span><strong>{t.l}</strong><small>{t.d}</small></span></button>; };
/** Le grand bouton « J'ai mal », toujours au même endroit. */
export const SosCard = () => <button className="sos" onClick={() => go('sos')}><strong>J’ai mal</strong><small>Respiration guidée, chaleur, positions</small><span className="go"><Icon n="Play" s={21} /></span><Forme n="fleur" size={212} /></button>;

export function todayTools(st: State, m: Model): string[] {
  const l: string[] = [], i = m.info(m.today), w = m.mode === 'cycle' ? outlook(st, m, m.today) : null;
  if (m.mode === 'pregnant') return ['emotions', 'dossier', 'meds', 'infection'];
  if (m.cur?.onPeriod) l.push('sos', 'timer', 'remedies');
  if (m.late > 0) l.push('late');
  if (w && (w.sky === 'storm' || w.sky === 'rain')) l.push('emotions', 'carte');
  if (m.next && m.next.days > 0 && m.next.days <= 5) l.push('stock', 'capsules');
  if (st.contra.method === 'pill') l.push('pill');
  if (i.phase === 'follicular' || i.phase === 'fertile') l.push('moment', 'lab');
  l.push('moment', 'dossier', 'valise', 'capsules');
  return [...new Set(l)].slice(0, 4);
}

export function Tools() {
  const st = useStore(), m = useModel(), preg = m.mode === 'pregnant';
  const S = ({ g, t }: { g: string; t: string }) => { const l = Object.keys(TOOLS).filter(k => k !== 'sos' && TOOLS[k].g === g && !(preg && ['timer', 'late', 'pill', 'moment', 'valise', 'stock', 'moon', 'higham', 'contraception', 'capsules', 'lab'].includes(k)) && !(k === 'pill' && st.contra.method !== 'pill' && st.contra.method !== 'none')); return l.length ? <><H2>{t}</H2><div className="grid2">{l.map(k => <ToolTile key={k} id={k} />)}</div></> : null; };
  return <Page title="Outils" tab wash><SosCard /><S g="now" t="Tout de suite" /><S g="plan" t="Prévoir" /><S g="know" t="Mieux te connaître" /><S g="care" t="Santé" /></Page>;
}

/* ---------- SOS douleur ---------- */
export function Sos() {
  const st = useStore(), m = useModel(), [on, setOn] = useState(false), [ph, setPh] = useState(0), [sec, setSec] = useState(0), [noise, setNoise] = useState(false), au = useRef<AudioContext | null>(null), [lvl, setLvl] = useState(st.logs[iso(m.today)]?.num.pain ?? 6);
  const preg = m.mode === 'pregnant', ranks = remedyRanks(st).map(r => r.k), opts = REMEDIES.filter(r => !(preg && ['nsaid', 'tens'].includes(r.id))).sort((a, b) => (ranks.indexOf(a.id) + 99) % 99 - ((ranks.indexOf(b.id) + 99) % 99));
  // 5 s d'inspiration, 5 s d'expiration : la vibration monte puis descend, yeux fermés.
  useEffect(() => {
    if (!on) return;
    native.keepOn(true); let k = 0;
    const beat = () => { setPh(k % 2); setSec(0); native.vibrate(k % 2 === 0 ? Array.from({ length: 10 }, (_, i) => [500, 14 + i * 13] as [number, number]) : Array.from({ length: 10 }, (_, i) => [500, 120 - i * 12] as [number, number])); k++; };
    beat(); const a = setInterval(beat, 5000), b = setInterval(() => setSec(x => x + 1), 1000);
    return () => { clearInterval(a); clearInterval(b); native.vibrate([]); native.keepOn(false); };
  }, [on]);
  useEffect(() => { if (!noise) { void au.current?.close(); au.current = null; return; }
    const c = new AudioContext(), n = c.sampleRate * 4, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); let last = 0; for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; } for (let i = 0; i < 8000; i++) d[i] = d[i] * (i / 8000) + d[n - 8000 + i] * (1 - i / 8000);
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; src.loop = true; src.loopEnd = (n - 8000) / c.sampleRate; g.gain.value = 0; g.gain.linearRampToValueAtTime(0.55, c.currentTime + 2); src.connect(g).connect(c.destination); src.start(); au.current = c; return () => { void c.close(); }; }, [noise]);
  const use = (k: string) => { native.haptic('success'); act(s => { s.remedies.push({ id: uid(), k, at: Date.now(), before: lvl }); const l = logOf(s, m.today); l.num.pain = Math.max(l.num.pain ?? 0, lvl); if (!l.sel.pain?.some(x => x !== 'none')) l.sel.pain = ['cramps']; if (k === 'nsaid') l.sel.care = [...new Set([...(l.sel.care ?? []), 'ibuprofen'])]; if (k === 'para') l.sel.care = [...new Set([...(l.sel.care ?? []), 'paracetamol'])]; }); toast('Noté. On te redemande dans 45 minutes'); };
  const left = 5 - (sec % 5), big = on ? (ph === 0 ? 'Inspire' : 'Souffle') : 'Respire avec moi';
  return <Page title="J’ai mal" large={false} wash>
    <div className="center" style={{ paddingTop: 10 }}><p className="muted" style={{ fontSize: 17 }}>{big}</p><p style={{ fontSize: 40, fontWeight: 600, letterSpacing: '-.03em', lineHeight: 1.1 }}>{on ? `${left} ${left > 1 ? 'secondes' : 'seconde'}` : 'Tu n’es pas seule'}</p></div>
    <div style={{ display: 'grid', placeItems: 'center', height: 316 }}><button className="breathe" aria-label={on ? 'Arrêter la respiration' : 'Commencer la respiration'} onClick={() => { setSec(0); setOn(!on); }} style={{ width: 210, height: 210, transform: `translateY(${on && ph === 0 ? -4 : 8}px) scale(${on ? (ph === 0 ? 1.34 : 0.8) : 1.08}) rotate(${on && ph === 0 ? 45 : 0}deg)`, transition: `transform ${on ? 5 : 0.6}s cubic-bezier(.4,.05,.5,1)` }}><Forme n="fleur" size="100%" /></button></div>
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22 }}><button className="ib" aria-label="Bruit doux" aria-pressed={noise} style={{ width: 58, height: 58, background: noise ? 'var(--ink)' : undefined, color: noise ? 'var(--bg)' : undefined }} onClick={() => { native.haptic('light'); setNoise(!noise); }}><Icon n="SpeakerHigh" s={24} /></button><button aria-label={on ? 'Pause' : 'Commencer'} style={{ width: 78, height: 78, borderRadius: 99, background: 'var(--ink)', color: 'var(--bg)', display: 'grid', placeItems: 'center' }} onClick={() => { native.haptic('light'); setSec(0); setOn(!on); }}><Icon n={on ? 'Pause' : 'Play'} s={30} /></button><button className="ib" aria-label="Montrer où ça fait mal" style={{ width: 58, height: 58 }} onClick={() => openSheet('body', { d: m.today })}><Icon n="PersonArmsSpread" s={24} /></button></div>
    <p className="center muted small" style={{ margin: '16px 26px 0' }}>{on ? 'Le téléphone vibre au rythme : pose-le sur ton ventre et ferme les yeux.' : 'Cinq secondes pour inspirer, cinq pour souffler.'}</p>
    <div className="card mt2"><div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><strong>Ma douleur maintenant</strong><span className="num" style={{ fontSize: 22 }}>{lvl}</span></div><Range label="Douleur maintenant" v={lvl} set={setLvl} c="pain" /></div>
    <H2>Qu’est-ce que tu essaies ?</H2><div className="list">{opts.map((r, i) => <button key={r.id} className="row ic tap" onClick={() => use(r.id)}><Tile n={r.ic} c="calm" /><span className="t">{r.l}{ranks[0] === r.id && i === 0 && <> <span className="tag good">Ton n°1</span></>}<small>{r.note}</small></span><Icon n="Plus" s={16} /></button>)}</div>
    <H2>Positions qui aident</H2><div className="list">{[['Enfant', 'À genoux, front au sol, bras devant. Respire dans le dos.'], ['Genoux à la poitrine', 'Sur le dos, balance doucement de gauche à droite.'], ['Fœtale', 'Sur le côté, un coussin entre les genoux, bouillotte contre le ventre.'], ['Jambes au mur', 'Sur le dos, cinq minutes, mains sur le ventre.']].map(([a, b]) => <Row key={a} t={a} d={b} />)}</div>
    <div className="alert mt2"><span className="tile" style={{ background: 'var(--bad)' }}><Icon n="Phone" s={18} /></span><div><strong>Appelle le 15 si</strong><p>La douleur est brutale et d’un seul côté, avec malaise, fièvre ou saignement abondant, ou si tu peux être enceinte.</p></div></div></Page>;
}

/* ---------- Remèdes ---------- */
export function Remedies() {
  const st = useStore(), r = remedyRanks(st), now = useNow(30000), pend = st.remedies.filter(x => x.after === undefined && now - x.at < 12 * 3600000);
  const [dose, setDose] = useState(false), [nm, setNm] = useState('Paracétamol'), [ev, setEv] = useState(6), today = st.doses.filter(d => now - d.at < 86400000);
  return <Page title="Ce qui te soulage"><p className="lead">À chaque remède, l’app te redemande ta douleur 45 minutes plus tard. Au bout de quelques fois, elle sait ce qui marche sur toi.</p>
    {pend.map(x => <div key={x.id} className="mt"><Card ic="Clock" l={`${remedy(x.k)?.l}, douleur à ${x.before}`} c="pain" on={() => openSheet('after', { id: x.id })}><p className="small muted" style={{ marginTop: 4 }}>Touche pour dire où tu en es</p></Card></div>)}
    {r.length ? <div className="card mt">{r.map((x, i) => <div key={x.k} style={{ padding: '9px 0' }}><div style={{ display: 'flex', alignItems: 'center', gap: 11 }}><span className="num" style={{ width: 20, color: i ? 'var(--ink3)' : 'var(--c-calm)', fontSize: 19 }}>{i + 1}</span><span style={{ flex: 1 }}>{remedy(x.k)?.l}<small className="muted" style={{ display: 'block', fontSize: 13 }}>{plural(x.n, 'essai')}, de {nf(x.before)} à {nf(x.after)}</small></span><span className="num" style={{ fontSize: 18 }}>{x.before > x.after ? `−${nf(x.before - x.after)}` : '0'}</span></div><div className="prog" style={{ margin: '7px 0 0 31px' }}><i style={{ width: `${Math.max(3, ((x.before - x.after) / 7) * 100)}%`, background: 'var(--f-calm)' }} /></div></div>)}</div> : <Empty t="Pas encore de classement" d="Lance « J’ai mal » la prochaine fois et choisis un remède." />}
    <div className="mt"><Btn k="period" ic="Lifebuoy" on={() => go('sos')}>J’ai mal maintenant</Btn></div>
    <H2>Intervalle entre deux prises</H2><p className="lead">Recopie l’intervalle et le maximum indiqués sur ta notice : l’app te dit quand la prochaine prise est possible.</p>
    <div className="list">{today.map(d => <Row key={d.at} t={d.name} d={new Date(d.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} v={d.at + d.every * 3600000 > now ? `possible dans ${Math.ceil((d.at + d.every * 3600000 - now) / 3600000 * 10) / 10} h`.replace('.', ',') : 'possible'} />)}{!today.length && <Row t="Aucune prise notée aujourd’hui" />}</div>
    {dose ? <div className="card mt"><input className="field" value={nm} onChange={e => setNm(e.target.value)} /><div className="kv" style={{ alignItems: 'center' }}><span>Toutes les</span><Stepper v={ev} min={3} max={24} set={setEv} f={v => `${v} h`} /></div><Btn on={() => { const mx = Math.floor(24 / ev), c = today.filter(d => d.name === nm).length; if (c >= mx) return toast(`Déjà ${plural(c, 'prise')} en 24 h : vérifie ta notice`); act(s => { s.doses = [...s.doses.slice(-30), { name: nm, at: Date.now(), every: ev, max: mx }]; }); setDose(false); toast('Prise notée'); }}>Je l’ai pris</Btn></div> : <div className="mt"><Btn k="soft" ic="Plus" on={() => setDose(true)}>Noter une prise</Btn></div>}
    <H2>Ce que dit la recherche</H2><div className="list">{REMEDIES.map(x => <div key={x.id} className="row ic" style={{ alignItems: 'flex-start' }}><Tile n={x.ic} c="calm" /><span className="t">{x.l}<small>{x.note}</small><span style={{ display: 'block', marginTop: 5 }}><Proof p={x.proof} /></span></span></div>)}</div></Page>;
}
export function AfterSheet({ p, out }: { p: { id: string }; out?: boolean }) {
  const st = useStore(), r = st.remedies.find(x => x.id === p.id), [v, setV] = useState(Math.max(0, (r?.before ?? 4) - 2));
  if (!r) return null;
  return <Sheet title="Et maintenant ?" out={out}><p className="muted">Avant « {remedy(r.k)?.l} », tu étais à {r.before} sur 10.</p><div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '20px 0' }}><Range label="Douleur maintenant" v={v} set={setV} c="pain" /><span className="num" style={{ fontSize: 30, minWidth: 36, textAlign: 'right' }}>{v}</span></div><Btn k="period" on={() => { act(s => { const x = s.remedies.find(y => y.id === p.id); if (x) { x.after = v; x.afterAt = Date.now(); } }); native.cancel('remedy'); closeSheet(); toast(v < r.before ? 'Tant mieux. C’est noté' : 'Noté. On cherche mieux ensemble'); }}>Enregistrer</Btn></Sheet>;
}

/* ---------- Minuteur ---------- */
export function TimerView() {
  const st = useStore(), m = useModel(), w = st.wear, now = useNow(1000, !!w), p = w ? padOf(w.k) : null, h = w ? (now - w.at) / 3600000 : 0, pc = w ? Math.min(1, h / w.h) : 0, over = w && h >= w.h;
  const list = PADS.filter(x => x.h > 0).sort((a, b) => +st.profile.products.includes(b.id) - +st.profile.products.includes(a.id)), night = new Date().getHours() >= 21;
  const change = (k?: PadKind) => { native.haptic('success'); if (w) addPad(m.today, { k: w.k, s: 2 }); act(s => { s.wear = k ? { k, at: Date.now(), h: padOf(k).h } : null; }); native.cancel('wear'); };
  return <Page title="Minuteur">{w && p ? <><div className="dial" style={{ maxWidth: 310 }}><svg viewBox="0 0 380 380"><circle cx={190} cy={190} r={160} fill="none" stroke="var(--fill)" strokeWidth={22} /><circle cx={190} cy={190} r={160} fill="none" stroke={over ? 'var(--bad)' : h > w.h - 2 ? 'var(--luteal)' : 'var(--fertile)'} strokeWidth={22} strokeLinecap="round" strokeDasharray={`${pc * 1005} 1005`} transform="rotate(-90 190 190)" /></svg><div className="mid"><span>{p.l}</span><strong>{Math.floor(h)}:{String(Math.floor((h % 1) * 60)).padStart(2, '0')}</strong><p>{over ? 'Change maintenant' : `À changer avant ${new Date(w.at + w.h * 3600000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}</p></div></div>
    <div className="btns mt2"><Btn k="period" on={() => { change(w.k); toast('Changée, minuteur relancé'); }}>Je viens de changer</Btn><Btn k="soft" on={() => { change(); toast('Minuteur arrêté'); }}>Retirée</Btn></div></> : <><p className="lead">Lance-le quand tu mets une protection. Rappel 2 heures avant la limite, puis à la limite.</p><div className="list">{list.map(x => <Row key={x.id} ic={x.inside ? 'DropHalf' : 'Drop'} c="period" t={x.l} d={`${x.h} h au maximum${x.inside ? ', protection interne' : ''}`} on={() => { native.haptic('success'); act(s => { s.wear = { k: x.id, at: Date.now(), h: x.h }; }); }} />)}</div></>}
    {night && (!w || p?.inside) && <div className="alert mt"><span className="tile" style={{ background: 'var(--c-sleep)' }}><Icon n="Moon" s={18} /></span><div><strong>Tu vas dormir ?</strong><p>Pour la nuit, choisis une serviette ou une culotte menstruelle : une protection interne resterait trop longtemps.</p></div></div>}
    <div className="card mt"><div className="ch" style={vars({ '--c': 'var(--bad)' })}><Icon n="Warning" s={18} /><span>Les signes du choc toxique</span></div><p style={{ marginTop: 6 }}>Fièvre soudaine au-dessus de 39 °C, malaise, vomissements, diarrhée, plaques rouges. Retire la protection et appelle le 15.</p><button className="link small mt" onClick={() => go('article:choc-toxique')}>Lire l’article et ses sources</button></div></Page>;
}

/* ---------- Le bon moment, la valise, le stock ---------- */
export function Moment() {
  const st = useStore(), m = useModel(), T = m.today, [why, setWhy] = useState<Why>('beach'), [len, setLen] = useState(1), [hor, setHor] = useState(60), [chk, setChk] = useState<number | null>(null);
  const l = useMemo(() => (m.mode === 'cycle' ? bestDates(st, m, why, T + 1, T + hor, len) : []), [st, m, why, len, hor]);
  if (m.mode !== 'cycle') return <Page title="Le bon moment"><Empty t="Il faut un cycle naturel" d="Avec ta situation actuelle, l’app ne peut pas prévoir de dates." /></Page>;
  return <Page title="Le bon moment"><p className="lead">Dis ce que tu prévois, l’app cherche la date.</p><div className="chips">{(Object.keys(WHY) as Why[]).map(k => <Chip key={k} c="energy" on={why === k} set={() => { setWhy(k); setLen(k === 'trip' ? 4 : 1); }}>{WHY[k].l}</Chip>)}</div><p className="small muted mt">{WHY[why].tip}</p>
    <div className="card mt"><div className="kv" style={{ alignItems: 'center', paddingTop: 0 }}><span>Durée</span><Stepper v={len} min={1} max={14} set={setLen} f={v => plural(v, 'jour')} /></div><div className="kv" style={{ alignItems: 'center', paddingBottom: 0 }}><span>Dans les</span><Seg v={hor} set={setHor} o={[[30, '1 mois'], [60, '2 mois'], [120, '4 mois']]} /></div></div>
    <H2>Mes propositions</H2>{l.length ? <div className="list">{l.map((x, i) => <button key={x.d} className="row tap" onClick={() => openSheet('day', { d: x.d })}><span className={cx('rang', i === 0 && 'un')}>{i + 1}</span><span className="t">{len > 1 ? cap(span(x.d, x.end)) : cap(mid(x.d))}<small>{x.p < 0.03 ? 'Presque aucun risque de règles' : `${Math.round(x.p * 100)} % de risque de règles`}</small></span><Wx s={outlook(st, m, x.d).sky} size={26} /></button>)}</div> : <Empty t="Aucune date trouvée" />}
    <H2>Tu as déjà une date ?</H2><div className="card"><DatePick v={chk} set={setChk} min={T} max={T + 365} />{chk !== null && (() => { const p = m.overlap(chk, chk), o = outlook(st, m, chk); return <div className="mt2"><div className="kv"><span>Règles ce jour-là</span><b className="num">{Math.round(p * 100)} %</b></div><div className="kv" style={{ alignItems: 'center' }}><span>Météo prévue</span><span style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--ink)' }}>{SKY[o.sky].l}<Wx s={o.sky} size={24} /></span></div><p className="small muted">{chk - T > 90 ? 'C’est loin : la prévision reste large, reviens dans un mois.' : `${cap(long(chk))}.`}</p></div>; })()}</div></Page>;
}
export function Valise() {
  const st = useStore(), m = useModel(), T = m.today, next = st.agenda.find(a => a.k === 'voyage' && num(a.end ?? a.d) >= T), [a, setA] = useState(next ? num(next.d) : T + 7), [n, setN] = useState(next?.end ? num(next.end) - num(next.d) + 1 : 7), [tz, setTz] = useState(0), b = packBag(st, m, a, a + n - 1), c = st.contra;
  const shift = (t: string, h: number) => { const x = (((+t.slice(0, 2) + h) % 24) + 24) % 24; return `${String(x).padStart(2, '0')}:${t.slice(3)}`; };
  return <Page title="Ma valise"><p className="lead">Tes dates de voyage, et l’app compte les protections à emporter.</p><div className="card"><p className="small muted">Départ</p><DatePick v={a} set={setA} min={T} max={T + 365} /><div className="kv" style={{ alignItems: 'center', marginTop: 8 }}><span>Durée</span><Stepper v={n} min={1} max={60} set={setN} f={v => plural(v, 'jour')} /></div></div>
    <div className="card mt"><div className="cv" style={{ marginTop: 0 }}><div><span className="num" style={{ fontSize: 40 }}>{Math.round(b.p * 100)}<small>%</small></span><p>de risque d’avoir tes règles {span(a, a + n - 1)}</p></div><Icon n="SuitcaseRolling" s={50} style={{ color: 'var(--c-water)', opacity: 0.85 }} /></div></div>
    <H2>À emporter</H2><div className="list">{b.items.map(i => <Row key={i.k} ic="Drop" c="period" t={padOf(i.k).l} v={<b className="num" style={{ color: 'var(--ink)', fontSize: 20 }}>{i.n}</b>} />)}<Row ic="Pill" c="calm" t="Ton antidouleur habituel" />{(c.method === 'pill') && <Row ic="Pill" c="contra" t="Pilule" d="Une plaquette d’avance, en bagage cabine" />}</div><p className="foot">{b.days ? `Compté pour ${plural(b.days, 'jour')} de règles, avec une marge.` : 'Peu de risque : juste de quoi parer à un imprévu.'}</p>
    {c.method === 'pill' && c.time && <><H2>Heure de ta pilule là-bas</H2><div className="card"><div className="kv" style={{ alignItems: 'center', padding: 0 }}><span>Décalage horaire</span><Stepper v={tz} min={-12} max={14} set={setTz} f={v => `${v > 0 ? '+' : ''}${v} h`} /></div><p className="mt">Prends-la à <b className="num">{shift(c.time, tz)}</b>, heure locale, pour garder 24 heures entre deux prises.</p></div></>}
    <div className="mt2"><Btn on={() => { act(s => { s.agenda = s.agenda.filter(x => x.id !== next?.id); s.agenda.push({ id: uid(), k: 'voyage', title: 'Voyage', d: iso(a), end: iso(a + n - 1) }); }); toast('Voyage ajouté au calendrier'); }}>Ajouter au calendrier</Btn></div></Page>;
}
export function Stock() {
  const st = useStore(), m = useModel(), need = stockNeed(st, m), pr: Record<string, number> = { tampon: 0.22, pad: 0.2, liner: 0.08 };
  const per = m.rp.slice(-6).map(r => { let c = 0; for (let d = r.s; d <= r.e; d++) for (const x of st.logs[iso(d)]?.pads ?? []) c += pr[x.k] ?? 0; return c; }).filter(x => x > 0), cost = per.length ? (per.reduce((a, b) => a + b, 0) / per.length) * (365 / m.avgLen) : 0;
  return <Page title="Mon stock"><p className="lead">Compte une fois ce qu’il te reste. Chaque protection notée est ensuite déduite, et l’app prévient 4 jours avant tes règles s’il en manque.</p><div className="list">{PADS.filter(x => ['tampon', 'pad', 'liner'].includes(x.id)).map(x => { const n = need.find(y => y.k === x.id); return <div key={x.id} className="row"><span className="t">{x.l}{n && <small style={{ color: n.have < n.need ? 'var(--bad)' : undefined }}>{n.have < n.need ? `Il en faut environ ${n.need}` : `Assez pour les prochaines règles (${n.need})`}</small>}</span><Stepper v={st.stock[x.id] ?? 0} max={300} set={v => act(s => { s.stock[x.id] = v; if (!s.profile.products.includes(x.id)) s.profile.products.push(x.id); })} /></div>; })}</div>
    {cost > 0 && <><H2>Ce que ça coûte</H2><div className="card"><span className="num" style={{ fontSize: 34 }}>{Math.round(cost)} €</span><p className="muted">par an environ, d’après tes règles notées et des prix moyens (22 centimes le tampon, 20 la serviette).</p></div></>}
    {(st.profile.birthYear ? new Date().getFullYear() - st.profile.birthYear : 30) < 26 && <div className="mt"><Card ic="Coins" l="Moins de 26 ans ?" c="move" on={() => go('article:protections-remboursees')}><p style={{ marginTop: 5 }}>Culottes et coupes menstruelles sont remboursées à 60 % en pharmacie, deux par an.</p></Card></div>}</Page>;
}

/* ---------- Retard ---------- */
export function LateView() {
  const st = useStore(), m = useModel(), r = lateReport(st, m), T = m.today, horm = m.mode === 'hormonal';
  return <Page title="Enquête de retard">{m.cur && !horm ? <div className="card"><div className="cv" style={{ marginTop: 0 }}><div><span className="num" style={{ fontSize: 34 }}>{m.late > 0 ? plural(m.late, 'jour') : 'Pas de retard'}</span><p>{m.late > 0 ? (m.lateOut ? 'Au-delà de ta marge habituelle.' : 'Encore dans ta marge habituelle.') : m.next ? stop(`Règles attendues ${between(m.next.lo, m.next.hi)}`) : ''} Tes cycles varient de {plural(Math.max(1, Math.round(m.len.sd * 1.3)), 'jour')} environ.</p></div></div></div> : <p className="lead">{horm ? 'Sous contraception hormonale, des règles absentes ou décalées sont fréquentes. En cas d’oubli, fais un test.' : 'Note d’abord tes dernières règles.'}</p>}
    <H2>Une grossesse est-elle possible ?</H2><div className="card">{r.tested === 'neg' ? <p>Ton test est négatif. Si les règles n’arrivent toujours pas, refais-en un dans une semaine.</p> : r.tested === 'pos' ? <p>Ton test est positif. Rendez-vous avec une sage-femme ou un médecin, quel que soit ton choix.</p> : <><p>{r.risky !== null ? stop(`Tu as noté un rapport non protégé ou un retrait le ${short(r.risky)}`) : 'Tu n’as pas noté de rapport à risque ces dernières semaines.'}</p><p className="mt"><b style={{ fontWeight: 650 }}>{r.testFrom <= T ? 'Un test urinaire est fiable dès aujourd’hui.' : stop(`Un test urinaire sera fiable à partir du ${short(r.testFrom)}`)}</b> Il se fait dès le premier jour de retard, ou 19 jours après le rapport.</p></>}<div className="btns mt"><Btn k="soft" on={() => { toggleItem(T, 'tests', 'pg_neg'); toast('Test négatif noté'); }}>Test négatif</Btn><Btn k="soft" on={() => { toggleItem(T, 'tests', 'pg_pos'); toast('Test positif noté'); }}>Test positif</Btn></div></div>
    <H2>Ce qui a pu décaler ton cycle</H2>{r.factors.length ? <div className="list">{r.factors.map(f => <Row key={f.l} t={f.l} d={f.d} />)}</div> : <Empty t="Aucune piste dans tes notes" d="Stress, voyage, maladie, nuits courtes : note-les, l’app fera le lien." />}
    <div className="alert mt2"><span className="tile" style={{ background: 'var(--bad)' }}><Icon n="Phone" s={18} /></span><div><strong>Appelle le 15 si</strong><p>Tu as un retard avec une douleur vive d’un côté du ventre, un malaise ou un saignement : il faut écarter une grossesse hors de l’utérus.</p></div></div>
    <div className="card mt"><div className="ch"><Icon n="Stethoscope" s={18} /><span>Prends rendez-vous si</span></div><ul className="pts"><li>Pas de règles depuis 3 mois</li><li>Retards répétés, avec acné ou pilosité nouvelle</li><li>Écoulement des seins ou maux de tête inhabituels</li></ul></div><div className="mt"><Btn k="period" ic="Drop" on={() => { periodStart(T); toast('Début des règles noté'); go('home'); }}>Mes règles viennent d’arriver</Btn></div></Page>;
}

/* ---------- Oubli de pilule ---------- */
export function PillView() {
  const st = useStore(), m = useModel(), k = packInfo(st.contra, m.today), [ty, setTy] = useState<keyof typeof PILL_LIMIT>(pillType(st.contra)), lim = PILL_LIMIT[ty], [late, setLate] = useState<0 | 1 | null>(null), [many, setMany] = useState(false), [left, setLeft] = useState(k && !k.pause ? k.on - k.day : 14), [sex, setSex] = useState(false), pack = ty === 'coc' || ty === 'drsp';
  const a = late === null ? null : pillAdvice({ type: ty, hours: late ? lim + 1 : 0, many: late === 1 && many, left, sex });
  return <Page title="Oubli de pilule"><H2>Ta pilule</H2><div className="chips">{([['coc', 'Combinée'], ['des', 'Désogestrel'], ['lng', 'Lévonorgestrel (Microval)'], ['drsp', 'Drospirénone (Slinda)']] as const).map(([v, t]) => <Chip key={v} c="contra" on={ty === v} set={() => { setTy(v); setLate(null); }}>{t}</Chip>)}</div>
    <H2>Le retard</H2><Seg<number> v={late ?? -1} set={v => setLate(v as 0 | 1)} o={[[0, `Moins de ${lim} h`], [1, `Plus de ${lim} h`]]} />
    {late === 1 && <div className="list mt"><div className="row"><span className="t">Plusieurs comprimés oubliés</span><Seg v={many ? 1 : 0} set={v => setMany(!!v)} o={[[0, 'Non'], [1, 'Oui']]} /></div>{pack && <div className="row"><span className="t">Comprimés actifs restants</span><Stepper v={left} max={28} set={setLeft} /></div>}<div className="row"><span className="t">Rapport dans les 5 jours avant l’oubli</span><Seg v={sex ? 1 : 0} set={v => setSex(!!v)} o={[[0, 'Non'], [1, 'Oui']]} /></div></div>}
    {a && <><H2>{a.safe ? 'Rien de grave' : 'Marche à suivre'}</H2><div className="list">{a.steps.map((s, i) => <div key={i} className="row" style={{ alignItems: 'flex-start' }}><span className="rang p un">{i + 1}</span><span className="t"><b style={{ fontWeight: 600 }}>{s.t}</b>{s.d && <small>{s.d}</small>}</span></div>)}</div><div className="mt"><Btn k="soft" on={() => { toggleItem(m.today, 'contra', a.safe ? 'pill_late' : 'pill_miss'); toast('Noté dans ta journée'); }}>Noter dans ma journée</Btn></div></>}
    <p className="foot">Vomissement ou forte diarrhée dans les 3 à 4 heures après la prise : fais comme pour un oubli. La notice de ta pilule peut donner des consignes différentes, elle prime. Doute ? Ton pharmacien répond sans rendez-vous.</p>
    <Sources l={[['La Revue du praticien : retard de prise', 'https://www.larevuedupraticien.fr/outil/conduite-tenir-en-cas-de-retard-de-prise-de-contraception-orale'], ['Ministère de la Santé : bon usage', 'https://sante.gouv.fr/recommandations-de-bon-usage-des-contraceptifs-oraux'], ['Santé publique France : carte oubli', 'https://santepubliquefrance.fr/content/download/610173/4217201?version=1'], ['Vidal : que faire', 'https://www.vidal.fr/maladies/sexualite-contraception/contraception-feminine/que-faire.html']]} /></Page>;
}

/* ---------- Infections ---------- */
export function Infection() {
  const st = useStore(), [s, setS] = useState<Set<string>>(new Set(st.pregnancy ? ['preg'] : [])), r = triage(s);
  return <Page title="Infection : m’orienter"><p className="lead">Coche ce que tu ressens. Ce n’est pas un diagnostic, mais une boussole.</p><div className="chips">{TRIAGE.map(x => <Chip key={x.id} c="health" on={s.has(x.id)} set={() => { const n = new Set(s); n.has(x.id) ? n.delete(x.id) : n.add(x.id); setS(n); }}>{x.l}</Chip>)}</div>
    {r.urgent && <div className="mt2"><AlertCard a={{ id: 'u', level: 'urgent', title: 'À voir aujourd’hui', text: r.urgent, call: { l: 'Appeler le 15', tel: '15' } }} /></div>}
    {r.ids.length > 0 && <><H2>Ça ressemble à</H2><div className="list">{r.ids.map((id, i) => { const g = guide(id)!; return <Row key={id} ic={g.ic} c={i ? 'social' : 'health'} t={g.l} d={g.where} on={() => go('guide', { id })} />; })}</div></>}
    <H2>Toutes les fiches</H2><div className="list">{GUIDES.map(g => <Row key={g.id} ic={g.ic} c="health" t={g.l} on={() => go('guide', { id: g.id })} />)}</div></Page>;
}
export function GuideView({ p }: { p: { id: string } }) {
  const m = useModel(), g = guide(p.id), B = ({ t, l, c, ic }: { t: string; l: string[]; c: string; ic: string }) => <div className="card"><div className="ch" style={vars({ '--c': c })}><Icon n={ic} s={18} /><span>{t}</span></div><ul className="pts" style={vars({ '--c': c })}>{l.map(x => <li key={x}>{x}</li>)}</ul></div>;
  if (!g) return <Page title="Fiche"><Empty t="Fiche introuvable" /></Page>;
  return <Page title={g.l}><div className="gap"><B t="Les signes" l={g.signs} c="var(--c-health)" ic="Eye" /><B t="Quoi faire" l={g.do} c="var(--good)" ic="CheckCircle" /><B t="À éviter" l={g.avoid} c="var(--luteal-t)" ic="XCircle" /><B t="Vois un médecin aujourd’hui si" l={g.urgent} c="var(--bad)" ic="Warning" />{REPEAT[g.id] && <B t="Pour éviter que ça revienne" l={REPEAT[g.id]} c="var(--c-calm)" ic="ShieldCheck" />}<div className="card"><strong>Où aller ?</strong><p style={{ marginTop: 4 }}>{g.where}</p></div></div>{['uti', 'yeast', 'bv', 'herpes'].includes(g.id) && <div className="mt"><Btn k="soft" on={() => { toggleItem(m.today, 'illness', g.id); toast('Noté dans ta journée'); }}>Noter aujourd’hui</Btn></div>}<Sources l={g.src} /></Page>;
}

/* ---------- Émotions ---------- */
export function Emotions() {
  const st = useStore(), m = useModel(), [t, setT] = useState(''), [step, setStep] = useState(0), i = m.info(m.today), dark = (st.logs[iso(m.today)]?.sel.mood ?? []).includes('dark');
  const G = ['5 choses que tu vois', '4 choses que tu touches', '3 choses que tu entends', '2 choses que tu sens', '1 chose que tu goûtes'];
  return <Page title="Traverser une émotion"><div className={cx('alert', dark && 'urgent')}><span className="tile" style={{ background: 'var(--ink)', color: 'var(--bg)' }}><Icon n="Phone" s={18} /></span><div style={{ flex: 1 }}><strong>Si c’est trop lourd</strong><p>Le 3114 répond à toute heure, gratuitement. En danger immédiat, appelle le 15.</p><div className="btns"><button className="btn sm period" onClick={() => native.open('tel:3114')}><Icon n="Phone" s={16} />Appeler le 3114</button></div></div></div>
    {i.phase && ['luteal', 'pms'].includes(i.phase) && m.next && m.next.days >= 0 && m.next.days <= 9 && <div className="card mt"><p>Tu es à {plural(m.next.days, 'jour')} de tes règles. Ce que tu ressens est réel, et une partie peut venir des hormones : ça passe souvent en quelques jours.</p></div>}
    <H2>Maintenant</H2><div className="card"><div className="ch" style={vars({ '--c': 'var(--c-calm)' })}><Icon n="Eye" s={18} /><span>Revenir ici, avec tes sens</span></div><p style={{ fontSize: 21, letterSpacing: '-.02em', margin: '14px 0', fontWeight: 600 }}>{step < 5 ? G[step] : 'Bravo. Remarque ce qui a changé, même un peu.'}</p><div className="prog"><i style={{ width: `${(step / 5) * 100}%`, background: 'var(--f-calm)' }} /></div><div className="mt"><Btn k="soft" on={() => { native.haptic('light'); setStep(step < 5 ? step + 1 : 0); }}>{step < 5 ? 'C’est fait' : 'Recommencer'}</Btn></div></div>
    <div className="list mt"><Row ic="Wind" c="calm" t="Respirer cinq minutes" d="Avec les vibrations du téléphone" on={() => go('sos')} /><Row ic="PaperPlaneTilt" c="love" t="Dire à quelqu’un comment je vais" d="Une carte toute prête à envoyer" on={() => go('carte')} /><Row ic="PencilSimple" c="mood" t="Mettre des mots dessus" d="Nommer l’émotion la rend moins forte" on={() => openSheet('log', { d: m.today, cat: 'mood' })} /></div>
    <H2>Ma boîte à réconfort</H2><p className="lead">Remplis-la un jour où ça va. Elle t’attendra les autres jours.</p><div className="list">{st.comfort.map((x, k) => <div key={k} className="row"><Icon n="Heart" s={20} style={{ color: 'var(--c-love)' }} /><span className="t">{x}</span><button aria-label="Retirer" style={{ padding: 8 }} onClick={() => act(s => { s.comfort.splice(k, 1); })}><Icon n="X" s={14} /></button></div>)}<div className="row"><input className="field" style={{ padding: '9px 13px' }} placeholder="Une chanson, une personne, un lieu…" value={t} onChange={e => setT(e.target.value)} />{t.trim() && <Btn k="sm" on={() => { act(s => { s.comfort.push(t.trim()); }); setT(''); }}>Ajouter</Btn>}</div></div>
    <p className="foot">Un moral bas qui dure plus de deux semaines mérite un avis, même s’il suit ton cycle. Mon soutien psy rembourse des séances chez un psychologue.</p></Page>;
}

/* ---------- Capsules ---------- */
export function Capsules() {
  const st = useStore(), m = useModel(), [t, setT] = useState(''), [from, setFrom] = useState<'end' | 'start'>('end'), [day, setDay] = useState(3), when = (c: { from: string; day: number }) => (c.from === 'end' ? `${plural(c.day, 'jour')} avant tes règles` : `Jour ${c.day} de ton cycle`), next = (c: { from: string; day: number }) => (c.from === 'end' ? m.starts.map(s => s - c.day) : [m.cur ? m.cur.s + c.day - 1 : 0, ...m.starts.map(s => s + c.day - 1)]).find(d => d >= m.today);
  return <Page title="Capsules"><p className="lead">Écris-toi un message un jour où tu vas bien. Il arrivera pile le jour du cycle où tu en auras besoin, à chaque cycle.</p><div className="card"><textarea className="field" rows={4} placeholder="Ce n’est pas toi, c’est J-3. Demain ira mieux." value={t} onChange={e => setT(e.target.value)} /><div className="mt"><Seg v={from} set={setFrom} o={[['end', 'Avant les règles'], ['start', 'Jour du cycle']]} /></div><div className="kv" style={{ alignItems: 'center' }}><span>{when({ from, day })}</span><Stepper v={day} min={1} max={from === 'end' ? 14 : 30} set={setDay} /></div><Btn k="period" ic="PaperPlaneTilt" disabled={!t.trim()} on={() => { act(s => { s.capsules.push({ id: uid(), text: t.trim(), from, day, made: iso(m.today) }); }); setT(''); native.haptic('success'); toast('Capsule envoyée à ton futur toi'); }}>Envoyer dans le futur</Btn></div>
    {st.capsules.length > 0 && <><H2>En route</H2><div className="gap">{st.capsules.map(c => <div key={c.id} className="card"><div className="ch" style={vars({ '--c': 'var(--c-love)' })}><Icon n="EnvelopeSimple" s={18} /><span>{when(c)}</span><button className="end" aria-label="Supprimer" style={{ padding: 6 }} onClick={() => ask({ title: 'Supprimer cette capsule ?', ok: 'Supprimer', danger: true, run: () => act(s => { s.capsules = s.capsules.filter(x => x.id !== c.id); }) })}><Icon n="Trash" s={17} /></button></div><p style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{c.text}</p>{next(c) && <p className="small muted" style={{ marginTop: 6 }}>Prochaine arrivée le {short(next(c)!)}</p>}</div>)}</div></>}</Page>;
}

/* ---------- Le labo ---------- */
export function Lab() {
  const st = useStore(), m = useModel(), [pick, setPick] = useState<string | null>(null), [own, setOwn] = useState(''), [cy, setCy] = useState(2), [met, setMet] = useState('pms'), e = EXPERIMENTS.find(x => x.k === pick);
  return <Page title="Le labo"><p className="lead">Ce qui aide une amie ne t’aidera pas forcément. Change une seule chose pendant deux ou trois cycles, l’app compare avec avant.</p>
    {st.experiments.map(x => { const v = evaluate(st, m, x), M = METRICS[x.metric], n = Math.max(1, ...v.base, ...v.test); return <div key={x.id} className="card"><div className="ch" style={vars({ '--c': 'var(--c-ovu)' })}><Icon n="Flask" s={18} /><span>{x.title}</span><button className="end" aria-label="Arrêter" style={{ padding: 6 }} onClick={() => ask({ title: 'Arrêter cette expérience ?', ok: 'Arrêter', danger: true, run: () => act(s => { s.experiments = s.experiments.filter(y => y.id !== x.id); }) })}><Icon n="X" s={14} /></button></div><p style={{ margin: '9px 0' }}>{v.text}</p>{v.base.length + v.test.length > 0 && <div style={{ display: 'flex', gap: 5, alignItems: 'flex-end', height: 74 }}>{[...v.base.map(z => [z, 0]), ...v.test.map(z => [z, 1])].map(([z, k], i) => <div key={i} style={{ flex: 1, maxWidth: 44, textAlign: 'center' }}><div style={{ height: Math.max(4, (z / n) * 50), background: k ? 'var(--f-ovu)' : 'var(--ink3)', borderRadius: '4px 4px 0 0' }} /><span className="small muted" style={{ fontSize: 11.5 }}>{nf(z)}</span></div>)}</div>}<p className="small muted" style={{ marginTop: 6 }}>{M.l}, {M.unit}. En gris : avant. En couleur : pendant.</p></div>; })}
    <H2>Lancer une expérience</H2><div className="list">{EXPERIMENTS.map(x => <button key={x.k} className="row ic tap" onClick={() => { setPick(pick === x.k ? null : x.k); setMet(x.metric); }}><Tile n={x.ic} c="ovu" /><span className="t">{x.l}<small>{x.how}</small></span><Icon n={pick === x.k ? 'CheckCircle' : 'Circle'} s={24} style={{ color: pick === x.k ? 'var(--ovu)' : 'var(--ink3)' }} /></button>)}</div>
    {e && <div className="card mt">{e.k === 'other' && <input className="field" placeholder="Ton idée" value={own} onChange={z => setOwn(z.target.value)} />}{e.caution && <p className="small" style={{ color: 'var(--warn)', marginBottom: 8 }}>{e.caution}</p>}<p className="small muted" style={{ margin: '6px 0 8px' }}>Ce qu’on mesure</p><div className="chips">{Object.entries(METRICS).map(([k, x]) => <Chip key={k} c="ovu" on={met === k} set={() => setMet(k)}>{x.l}</Chip>)}</div><div className="kv mt" style={{ alignItems: 'center' }}><span>Pendant</span><Stepper v={cy} min={1} max={4} set={setCy} f={v => plural(v, 'cycle')} /></div><Btn disabled={e.k === 'other' && !own.trim()} on={() => { act(s => { s.experiments.push({ id: uid(), k: e.k, title: e.k === 'other' ? own.trim() : e.l, metric: met, start: iso(m.starts[0] && m.starts[0] - m.today < 8 ? m.starts[0] : m.today), cycles: cy }); }); setPick(null); setOwn(''); toast('Expérience lancée'); }}>Commencer</Btn></div>}
    <p className="foot">Un résultat sur toi seule reste une indication : un hasard est possible. N’arrête aucun traitement pour une expérience.</p></Page>;
}

/* ---------- Mesurer le flux ---------- */
export function Higham() {
  const st = useStore(), m = useModel(), data = m.rp.slice(-10).map(r => { let s = 0, any = false; for (let d = r.s; d <= r.e; d++) { const l = st.logs[iso(d)]; if (l?.pads?.length) any = true; for (const x of l?.pads ?? []) s += HIGHAM[x.k][x.s - 1]; for (const c of l?.sel.clots ?? []) s += c === 'clot_s' ? 1 : c === 'clot_l' || c === 'flood' ? 5 : 0; } return { r, s, any }; }).filter(x => x.any), last = data[data.length - 1];
  return <Page title="Mesurer mon flux" sub="Score de Higham">{last ? <><div className="card"><div className="cv" style={{ marginTop: 0 }}><div><span className="num" style={{ fontSize: 46 }}>{last.s}<small>points</small></span><p>Règles du {short(last.r.s)}</p></div><span className={cx('tag', last.s > 100 ? 'bad' : last.s > 80 ? 'warn' : 'good')}>{last.s > 100 ? 'À faire vérifier' : last.s > 80 ? 'À surveiller' : 'Dans les repères'}</span></div><div className="mt2"><Cols data={data.map(x => ({ l: short(x.r.s).split(' ')[1], v: x.s, tip: short(x.r.s) }))} avg={100} max={Math.max(130, ...data.map(x => x.s)) * 1.05} unit=" points" /></div><p className="small muted">Ligne pointillée : seuil de 100 points, qui correspond à environ 80 ml de sang.</p></div>{last.s > 100 && <div className="mt"><AlertCard a={{ id: 'h', level: 'soon', title: 'Des règles trop abondantes se soignent', text: 'Prends rendez-vous et demande un dosage de la ferritine. Il existe des traitements sans et avec hormones.', go: 'dossier' }} /></div>}</> : <Empty t="Pas encore de score" d="Pendant tes règles, note chaque protection au moment où tu la changes : l’app additionne." />}
    <div className="mt"><Btn k="period" ic="Plus" on={() => openSheet('log', { d: m.today })}>Noter une protection</Btn></div>
    <H2>Comment on compte</H2><div className="card"><table className="tb"><thead><tr><th>Protection</th><th>Peu</th><th>Moitié</th><th>Pleine</th></tr></thead><tbody>{(['tampon', 'pad', 'panty', 'cup', 'liner'] as const).map(k => <tr key={k}><td>{padOf(k).l}{['panty', 'cup', 'liner'].includes(k) ? ' *' : ''}</td>{HIGHAM[k].map((v, i) => <td key={i}>{v}</td>)}</tr>)}<tr><td>Petit caillot</td><td colSpan={3}>1</td></tr><tr><td>Gros caillot, débordement</td><td colSpan={3}>5</td></tr></tbody></table><p className="small muted mt">* Hors du score d’origine, publié en 1990 pour tampons et serviettes : ces points sont une estimation.</p></div></Page>;
}

/* ---------- Carte du jour ---------- */
export function DayCard() {
  const st = useStore(), m = useModel(), w = m.mode === 'cycle' ? outlook(st, m, m.today) : null, N = ['Un câlin', 'Du calme', 'Du chocolat', 'Une bouillotte', 'Un repas chaud', 'Parler', 'Être seule un peu', 'Rire', 'De l’aide à la maison', 'Marcher ensemble'], [need, setNeed] = useState<string[]>([]), [msg, setMsg] = useState(''), [show, setShow] = useState(true), cv = useRef<HTMLCanvasElement>(null), e = st.logs[iso(m.today)]?.sel.energy?.[0];
  const mood = w ? SKY[w.sky].l : 'Aujourd’hui', phase = m.cur?.onPeriod ? 'Règles en cours' : m.next && m.next.days <= 5 && m.next.days >= 0 ? 'Fin de cycle' : 'Milieu de cycle';
  useEffect(() => {
    let off = false; const S = scene(m, m.today), im = new Image(); im.src = `./formes/${S.f}.webp`;
    void Promise.all([document.fonts.ready, im.decode().catch(() => null)]).then(() => {
      const c = cv.current, x = c?.getContext('2d'); if (off || !c || !x) return;
      const W = 1080, H = 1350, L = 84, INK = '#26232b', F = (w: number, z: number, sp = 0) => { x.font = `${w} ${z}px Figtree, sans-serif`; (x as any).letterSpacing = `${sp}px`; };
      c.width = W; c.height = H; const [c1, c2] = LUEUR[S.t].split(','), g = x.createLinearGradient(0, 0, W * 0.6, H); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const wrap = (t: string, y: number, lh: number) => { let l = ''; for (const z of t.split(' ')) { if (l && x.measureText(l + z).width > W - 2 * L) { x.fillText(l.trim(), L, y); y += lh; l = ''; } l += z + ' '; } x.fillText(l.trim(), L, y); return y + lh; };
      const paint = (draw: boolean) => {
        x.save(); if (!draw) x.globalAlpha = 0; x.fillStyle = 'rgba(38,35,43,.62)'; F(500, 42); x.fillText(cap(long(m.today)), L, 138); x.fillStyle = INK; F(550, 132, -5); let y = wrap(mood, 286, 134);
        if (show) { x.fillStyle = 'rgba(38,35,43,.72)'; F(450, 50); y = wrap(`${phase}${e ? '. ' + label('energy', e) : ''}`, y - 36, 62); } else y -= 36;
        if (msg.trim()) { x.fillStyle = INK; F(500, 54, -1); y = wrap(msg.trim(), y + 26, 68); }
        if (need.length) { x.fillStyle = INK; F(600, 46, -0.5); x.fillText('J’aurais besoin de', L, y + 34); y += 74; F(500, 44); let px = L; for (const z of need) { const w = x.measureText(z).width + 76; if (px + w > W - L + 8) { px = L; y += 108; } x.fillStyle = 'rgba(255,255,255,.82)'; x.beginPath(); if (x.roundRect) x.roundRect(px, y, w, 92, 46); else x.rect(px, y, w, 92); x.fill(); x.fillStyle = INK; x.fillText(z, px + 38, y + 61); px += w + 16; } y += 100; }
        x.restore(); return y;
      };
      const y = paint(false), z = Math.max(430, Math.min(800, (H - y) * 1.12)); if (im.naturalWidth) x.drawImage(im, W - z * 0.94, H - z * 0.94, z, z); paint(true);
    });
    return () => { off = true; };
  }, [need, msg, show, mood, phase, e, m]);
  return <Page title="Ma carte du jour"><p className="lead">Un mode d’emploi doux pour ton entourage. Rien n’est partagé tant que tu n’appuies pas.</p><canvas ref={cv} style={{ width: '100%', aspectRatio: '4 / 5', borderRadius: 34, display: 'block' }} /><div className="chips mt2">{N.map(x => <Chip key={x} c="love" on={need.includes(x)} set={() => setNeed(need.includes(x) ? need.filter(y => y !== x) : [...need, x].slice(-4))}>{x}</Chip>)}</div><input className="field mt2" placeholder="Un mot en plus" value={msg} maxLength={80} onChange={z => setMsg(z.target.value)} /><div className="list mt"><button className="row" onClick={() => setShow(!show)}><span className="t">Dire où j’en suis dans mon cycle</span><Icon n={show ? 'CheckCircle' : 'Circle'} s={25} style={{ color: show ? 'var(--good)' : 'var(--ink3)' }} /></button></div><div className="mt"><Btn k="period" ic="PaperPlaneTilt" on={() => { const d = cv.current!.toDataURL('image/png').split(',')[1]; native.share({ data: d, name: 'ma-carte.png', mime: 'image/png', title: 'Ma carte du jour' }); }}>Envoyer</Btn></div>
    <H2>SOS protection</H2><div className="card"><p>En panne ? Un message codé, prêt à partir vers une amie.</p><div className="mt"><Btn k="soft" ic="ChatCircle" on={() => native.open('smsto:?body=' + encodeURIComponent('Tu as une perle à me dépanner ? 🩸 (code Nacre : il me faut une protection, vite)'))}>Écrire le message</Btn></div></div></Page>;
}

/* ---------- Météo ---------- */
export function Weather() {
  const st = useStore(), m = useModel(), o = useMemo(() => outlooks(st, m, 14), [st, m]), [d, setD] = useState(m.today), x = o.find(y => y.d === d) ?? o[0];
  if (m.mode !== 'cycle') return <Page title="Météo du cycle"><Empty t="Il faut un cycle naturel" d="La météo se base sur l’alternance des phases." /></Page>;
  return <Page title="Météo du cycle" wash><div className="center" style={{ padding: '8px 0 12px' }}><Wx s={x.sky} size={104} /><h2 style={{ fontSize: 27, letterSpacing: '-.028em' }}>{SKY[x.sky].l}</h2><p className="muted">{cap(rel(x.d, m.today))}. {SKY[x.sky].say}.</p></div><div className="card" style={{ paddingTop: 6 }}><WeatherStrip st={st} m={m} n={14} on={setD} sel={d} /></div>
    <div className="card mt"><strong>{x.mine ? 'D’après tes cycles passés' : 'Tendance générale, pas encore la tienne'}</strong><div className="mt">{x.top.length ? x.top.map(t => <div key={t.s.id} style={{ marginBottom: 11 }}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15 }}><span>{t.s.l}</span><span className="num">{Math.round(t.p * 100)} %</span></div><div className="prog" style={{ marginTop: 5 }}><i style={{ width: `${t.p * 100}%`, background: 'var(--f-mood)' }} /></div></div>) : <p className="muted">Rien de gênant en vue.</p>}{x.good.map(t => <span key={t.s.id} className="tag good" style={{ marginRight: 6 }}>{t.s.l} {Math.round(t.p * 100)} %</span>)}</div></div>
    <p className="foot">La météo compare ce jour avec le même moment de tes derniers cycles. Plus tu notes, plus elle te ressemble. Elle décrit une tendance, pas un destin.</p></Page>;
}
export function AlertsView() { const st = useStore(), m = useModel(), l = alerts(st, m); return <Page title="À savoir">{l.length ? <div className="gap">{l.map(a => <AlertCard key={a.id} a={a} />)}</div> : <Empty t="Rien à signaler" d="L’app te préviendra ici si quelque chose mérite ton attention." />}</Page>; }
export { addDays };
