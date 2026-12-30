import { useMemo, useState } from 'react';
import { dur, hhmm, iso, long, cap, nf, num, plural, rel, short, strip } from '../core/date.ts';
import { parse } from '../core/parse.ts';
import { dayScore } from '../core/health.ts';
import { ageOf } from '../core/predict.ts';
import type { Flow, PadKind, State } from '../core/types.ts';
import { CATS, FLOWS, GROUPS, PADS, cat, label, padOf, type Cat, type Group } from '../data/catalog.ts';
import { condition } from '../data/conditions.ts';
import { act, addPad, clean, logOf, periodStart, removePad, setFlow, setNum, toggleItem, useModel, useStore } from '../store.ts';
import { native } from '../native/bridge.ts';
import { Body } from '../ui/body.tsx';
import { Btn, Chip, Icon, Range, Seg, Sheet, Stepper, cx, vars, color } from '../ui/kit.tsx';
import { closeSheet, go, openSheet, toast } from '../ui/nav.ts';
import { MedChecks } from './modules.tsx';
import { MOOD, Orb, type Teinte } from '../ui/forme.tsx';

/** Catégories utiles à cette personne : âge, objectif, grossesse, préférences. */
export function visible(st: State): Cat[] {
  const p = st.profile, age = ageOf(p), hid = new Set(st.settings.hidden);
  return CATS.filter(c => !hid.has(c.id) && (c.show === 'preg' ? !!st.pregnancy && !st.pregnancy.born : c.show === 'peri' ? p.goal === 'peri' || (age ?? 0) >= 40 || p.conditions.includes('poi') : c.show === 'adult' ? p.sexlife !== 'no' && (age === undefined || age >= 15) : true));
}
export const itemsFor = (c: Cat, st: State) => {
  const age = ageOf(st.profile);
  if (c.id === 'contra') { const m = st.contra.method, pre: Record<string, string> = { pill: 'pill_', ring: 'ring_', patch: 'patch_', iudh: 'iud_', iudc: 'iud_', shot: 'shot', implant: 'impl_' }; return c.items.filter(i => i.id === 'ec' || (pre[m] && i.id.startsWith(pre[m]))); }
  if (c.id === 'sex' && age !== undefined && age < 18) return c.items.filter(i => ['none', 'protected', 'unprotected', 'withdrawal'].includes(i.id));
  return c.items;
};
export function favCats(st: State): string[] {
  const p = st.profile, l = [...st.settings.fav];
  if (st.pregnancy && !st.pregnancy.born) l.push('preg', 'baby', 'super', 'mood', 'energy', 'sleep', 'digestion');
  l.push(...p.conditions.flatMap(c => condition(c)?.cats ?? []));
  if (['pill', 'ring', 'patch'].includes(st.contra.method)) l.push('contra');
  if (p.goal === 'conceive') l.push('discharge', 'tests', 'sex');
  if (p.goal === 'peri') l.push('hot', 'peri', 'sleep');
  l.push('pain', 'mood', 'energy', 'sleep', 'discharge', 'craving', 'sex', 'exercise');
  return [...new Set(l)].slice(0, 11);
}

const FACES: [number, string, Teinte][] = [[1, 'Très mal', 'nuit'], [2, 'Mal', 'ciel'], [3, 'Moyen', 'brume'], [4, 'Bien', 'menthe'], [5, 'Très bien', 'soleil']];
const Faces = ({ v, set, c, l }: { v?: number; set: (n: number | undefined) => void; c: string; l: string }) => <div style={vars({ '--c': color(c) })}><p className="small muted" style={{ margin: '14px 0 8px' }}>{l}</p><div className="face">{FACES.map(([n, t, k]) => <button key={n} aria-label={t} aria-pressed={v === n} onClick={() => { native.haptic('tick'); set(v === n ? undefined : n); }}><Orb t={k} size={46} />{t}</button>)}</div></div>;

function Head({ c, extra }: { c: { ic: string; l: string; color: string; why?: string }; extra?: React.ReactNode }) {
  const [why, set] = useState(false);
  return <><div className="ch" style={{ ...vars({ '--c': color(c.color) }), marginBottom: 11 }}><Icon n={c.ic} s={18} /><span>{c.l}</span><span className="end">{extra}{c.why && <button aria-label="À quoi ça sert" style={{ padding: 6, margin: -6 }} onClick={() => set(!why)}><Icon n="Info" s={18} /></button>}</span></div>{why && <p className="small muted" style={{ margin: '-4px 0 11px' }}>{c.why}</p>}</>;
}

function FlowBlock({ d, st }: { d: number; st: State }) {
  const l = st.logs[iso(d)], f = l?.flow, clots = cat('clots')!, sel = l?.sel.clots ?? [], score = dayScore(l);
  const [more, setMore] = useState(!!sel.length);
  return (
    <div className="card"><Head c={{ ic: 'Drop', l: 'Flux', color: 'period', why: 'Noter « Léger » ou plus fait démarrer ou prolonger tes règles dans le calendrier.' }} />
      <div className="flow">{FLOWS.map((t, i) => <button key={i} aria-pressed={f === i} onClick={() => { native.haptic('tick'); setFlow(d, f === i ? undefined : (i as Flow)); }}><span>{i === 0 ? <Icon n="X" s={17} /> : <Icon n={i === 1 ? 'DotsThree' : 'Drop'} s={[0, 24, 17, 22, 27, 32][i]} />}</span>{['Rien', 'Traces', 'Léger', 'Moyen', 'Abondant', 'Très abondant'][i]}</button>)}</div>
      {(more || sel.length > 0) ? <div className="chips" style={{ marginTop: 14 }}>{clots.items.map(i => <Chip key={i.id} on={sel.includes(i.id)} warn={i.warn} set={() => toggleItem(d, 'clots', i.id)}>{i.l}</Chip>)}</div> : (f ?? 0) > 0 && <button className="link small" style={{ paddingTop: 12 }} onClick={() => setMore(true)}>Caillots, couleur, débordement</button>}
      {((f ?? 0) > 0 || l?.pads?.length) && <><p className="small muted" style={{ margin: '16px 0 9px', display: 'flex', justifyContent: 'space-between' }}><span>Protections utilisées</span>{score > 0 && <button className="link" onClick={() => go('higham')}>{plural(score, 'point')}</button>}</p>
        {!!l?.pads?.length && <div className="chips" style={{ marginBottom: 10 }}>{l.pads.map((x, i) => <button key={i} className="chip on" onClick={() => removePad(d, i)}>{padOf(x.k).l}<span style={{ letterSpacing: 1 }}>{'●'.repeat(x.s)}{'○'.repeat(3 - x.s)}</span><Icon n="X" s={11} /></button>)}</div>}
        <div className="hs" style={{ gap: 8 }}>{[...PADS].sort((a, b) => +st.profile.products.includes(b.id) - +st.profile.products.includes(a.id)).map(x => <button key={x.id} className="chip out" onClick={() => openSheet('pad', { d, k: x.id })}><Icon n="Plus" s={12} />{x.l}</button>)}</div></>}
    </div>
  );
}
export function PadSheet({ p, out }: { p: { d: number; k: PadKind }; out?: boolean }) {
  const x = padOf(p.k), m = useModel(), [s, setS] = useState<1 | 2 | 3>(2), [wear, setWear] = useState(false);
  return <Sheet title={x.l} out={out}><p className="muted">Quand tu l’as retirée, elle était :</p><div className="mt"><Seg v={s} set={setS} o={[[1, 'Peu remplie'], [2, 'À moitié'], [3, 'Pleine']]} /></div>
    {x.h > 0 && p.d === m.today && <button className="row" style={{ paddingInline: 0, marginTop: 8 }} onClick={() => setWear(!wear)}><Icon n={wear ? 'CheckCircle' : 'Circle'} s={25} style={{ color: wear ? 'var(--good)' : 'var(--ink3)' }} /><span className="t">J’en remets une maintenant<small>Lance le minuteur, limite {x.h} h</small></span></button>}
    <div className="mt2"><Btn k="period" on={() => { native.haptic('success'); addPad(p.d, { k: p.k, s, t: hhmm(new Date()) }); if (wear) act(q => { q.wear = { k: p.k, at: Date.now(), h: x.h }; }); closeSheet(); toast(wear ? 'Noté, minuteur lancé' : 'Protection notée'); }}>Noter</Btn></div>
    {['cup', 'disc', 'panty'].includes(p.k) && <p className="foot" style={{ paddingInline: 0 }}>Le score de Higham a été conçu pour les tampons et serviettes : pour cette protection, les points sont une estimation.</p>}</Sheet>;
}

function CatBlock({ c, d, st }: { c: Cat; d: number; st: State }) {
  const l = st.logs[iso(d)], sel = l?.sel[c.id] ?? [], n = l?.num ?? {}, items = itemsFor(c, st);
  if (!items.length) return null;
  return (
    <div className="card" id={'cat-' + c.id}><Head c={c} />
      {c.id === 'pain' && <><div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 12 }}><Range label="Intensité de la douleur" v={n.pain ?? 0} c="pain" set={v => { setNum(d, 'pain', v || undefined); }} /><span className="num" style={{ fontSize: 22, minWidth: 27, textAlign: 'right' }}>{n.pain ?? 0}</span></div></>}
      {c.id === 'sleep' && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}><span>Durée</span><Stepper v={n.sleep ?? 0} min={0} max={900} step={15} f={v => (v ? dur(v) : '–')} set={v => setNum(d, 'sleep', !n.sleep ? (v > 0 ? 450 : undefined) : v || undefined)} /></div>}
      {c.id === 'mood' ? <><div className={cx('moods', sel.length > 0 && 'any')}>{items.filter(i => MOOD[i.id] && i.id !== 'dark').map(i => <button key={i.id} aria-pressed={sel.includes(i.id)} onClick={() => { native.haptic('tick'); toggleItem(d, c.id, i.id); }}><Orb t={MOOD[i.id]} size={52} />{i.l}</button>)}</div><div className="chips" style={{ marginTop: 16 }}>{items.filter(i => !MOOD[i.id] || i.id === 'dark').map(i => <Chip key={i.id} c={c.color} warn={i.warn} on={sel.includes(i.id)} set={() => toggleItem(d, c.id, i.id)}>{i.l}</Chip>)}</div></>
        : <div className="chips">{items.map(i => <Chip key={i.id} c={c.color} warn={i.warn} on={sel.includes(i.id)} set={() => toggleItem(d, c.id, i.id)}>{i.l}</Chip>)}</div>}
      {c.id === 'pain' && <button className="link small" style={{ paddingTop: 14, display: 'flex', gap: 6, alignItems: 'center' }} onClick={() => openSheet('body', { d })}><Icon n="PersonArmsSpread" s={18} />{l?.zones ? `Carte de la douleur : ${plural(Object.keys(l.zones).length, 'zone')}` : 'Montrer où sur le corps'}</button>}
      {c.id === 'sleep' && <Faces l="Qualité" c="sleep" v={n.sleepq} set={v => setNum(d, 'sleepq', v)} />}
      {c.id === 'sex' && sel.some(x => !['none', 'low', 'high'].includes(x)) && (ageOf(st.profile) ?? 30) >= 18 && <Faces l="Plaisir" c="love" v={n.pleasure} set={v => setNum(d, 'pleasure', v)} />}
      {(c.id === 'exercise' || c.id === 'mindful') && sel.some(x => x !== 'none') && (() => { const k = c.id === 'exercise' ? 'exmin' : 'medmin'; return <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}><span>Durée</span><Stepper v={n[k] ?? 0} step={5} max={300} f={v => (v ? dur(v) : '–')} set={v => setNum(d, k, !n[k] && v ? 30 : v || undefined)} /></div>; })()}
      {c.id === 'hot' && sel.some(x => x !== 'none') && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}><span>Combien dans la journée</span><Stepper v={n.hotn ?? 1} max={60} set={v => setNum(d, 'hotn', v)} /></div>}
      {c.id === 'contra' && sel.some(x => ['pill_miss', 'pill_late'].includes(x)) && <button className="link small" style={{ paddingTop: 14 }} onClick={() => go('pill')}>Que faire après un oubli ?</button>}
      {c.id === 'mood' && sel.some(x => ['sad', 'anxious', 'angry', 'empty', 'overwhelmed', 'dark', 'swings', 'irritable'].includes(x)) && <button className="link small" style={{ paddingTop: 14 }} onClick={() => go('emotions')}>M’aider à traverser ce moment</button>}
      {['urine', 'vulva', 'discharge'].includes(c.id) && sel.some(x => c.items.find(i => i.id === x)?.warn || ['itch', 'burn', 'smell', 'often', 'urgent'].includes(x)) && <button className="link small" style={{ paddingTop: 14 }} onClick={() => go('infection')}>À quoi ça ressemble ?</button>}
    </div>
  );
}

function NumBlock({ k, d, st, m }: { k: 'temp' | 'weight' | 'water' | 'bp'; d: number; st: State; m: ReturnType<typeof useModel> }) {
  const n = st.logs[iso(d)]?.num ?? {};
  const last = (key: string) => { for (let x = d - 1; x > d - 200; x--) { const v = st.logs[iso(x)]?.num[key]; if (v !== undefined) return v; } return undefined; };
  if (k === 'water') return <div className="card"><Head c={{ ic: 'DropHalf', l: 'Hydratation', color: 'water' }} /><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span>Verres d’eau</span><Stepper v={n.water ?? 0} max={30} set={v => setNum(d, 'water', v || undefined)} /></div></div>;
  if (k === 'temp') return <div className="card"><Head c={{ ic: 'Thermometer', l: 'Température', color: 'fertile', why: 'Au réveil, avant de te lever. Trois jours plus hauts que les six précédents confirment l’ovulation.' }} /><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Stepper v={n.temp ?? 0} min={35} max={41} step={0.05} f={v => (n.temp ? nf(v, 2) + ' °C' : '–')} set={v => setNum(d, 'temp', n.temp ? v : last('temp') ?? 36.5)} />{n.temp && <button className="link small" onClick={() => setNum(d, 'temp', undefined)}>Effacer</button>}</div></div>;
  if (k === 'bp') return <div className="card"><Head c={{ ic: 'Heartbeat', l: 'Tension', color: 'health', why: 'À partir de 14/9 (140/90), appelle ta sage-femme ou ta maternité.' }} /><div style={{ display: 'flex', gap: 10, justifyContent: 'space-between' }}><Stepper v={n.sys ?? 0} min={60} max={220} step={1} f={v => (n.sys ? String(v) : 'Haute')} set={v => setNum(d, 'sys', n.sys ? v : 115)} /><Stepper v={n.dia ?? 0} min={30} max={150} step={1} f={v => (n.dia ? String(v) : 'Basse')} set={v => setNum(d, 'dia', n.dia ? v : 72)} /></div>{((n.sys ?? 0) >= 140 || (n.dia ?? 0) >= 90) && <p className="small mt" style={{ color: 'var(--bad)' }}>Tension élevée : refais la mesure au calme, puis appelle ta maternité si elle se confirme.</p>}</div>;
  return <div className="card"><Head c={{ ic: 'Scales', l: 'Poids', color: 'food' }} /><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Stepper v={n.weight ?? 0} min={25} max={250} step={0.1} f={v => (n.weight ? nf(v) + ' kg' : '–')} set={v => setNum(d, 'weight', n.weight ? v : last('weight') ?? st.profile.weight ?? 60)} />{n.weight && <button className="link small" onClick={() => setNum(d, 'weight', undefined)}>Effacer</button>}</div>{m.mode === 'cycle' && <p className="small muted mt">Avant les règles, 1 à 2 kg en plus viennent surtout de l’eau.</p>}</div>;
}

function Notes({ d, st }: { d: number; st: State }) {
  const l = st.logs[iso(d)], [t, setT] = useState('');
  const add = () => { const x = t.trim(); if (!x) return; act(s => { if (!s.tags.includes(x)) s.tags.push(x); const q = logOf(s, d); q.tags = [...new Set([...(q.tags ?? []), x])]; }); setT(''); };
  return <div className="card"><Head c={{ ic: 'NotePencil', l: 'Note du jour', color: 'social' }} /><textarea className="field" rows={3} placeholder="Ce dont tu veux te souvenir" value={l?.note ?? ''} onChange={e => { const v = e.target.value; act(s => { logOf(s, d).note = v; clean(s, d); }); }} />
    <p className="small muted" style={{ margin: '14px 0 8px' }}>Mes tags</p><div className="chips">{st.tags.map(x => <Chip key={x} c="social" on={l?.tags?.includes(x)} set={() => act(s => { const q = logOf(s, d); q.tags = q.tags?.includes(x) ? q.tags.filter(y => y !== x) : [...(q.tags ?? []), x]; clean(s, d); })}>{x}</Chip>)}</div>
    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><input className="field" style={{ padding: '9px 14px' }} placeholder="Nouveau tag" value={t} onChange={e => setT(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />{t && <Btn k="sm" on={add}>Créer</Btn>}</div></div>;
}

export function LogSheet({ p, out }: { p: { d?: number; cat?: string }; out?: boolean }) {
  const st = useStore(), m = useModel(), T = m.today, [d, setD] = useState(p.d ?? T);
  const all = visible(st), start = p.cat && cat(p.cat) ? cat(p.cat)!.group : p.cat === 'temp' || p.cat === 'weight' ? 'corps' : 'fav';
  const [g, setG] = useState<Group | 'fav'>(p.cat && !favCats(st).includes(p.cat) ? start : 'fav'), [txt, setTxt] = useState(''), [q, setQ] = useState<string | null>(null);
  const r = useMemo(() => (txt.trim().length > 2 ? parse(txt) : null), [txt]), hits = r ? r.found.length + r.nums.length + r.pads.length + (r.flow !== undefined ? 1 : 0) : 0;
  const preg = m.mode === 'pregnant', fav = favCats(st), eat = st.profile.conditions.includes('eating');
  const apply = () => {
    if (!r) return;
    native.haptic('success');
    act(s => { const l = logOf(s, d); for (const [c, ids] of Object.entries(r.log.sel)) { const k = cat(c)!; l.sel[c] = k.one ? ids : [...new Set([...(l.sel[c] ?? []).filter(x => x !== k.none), ...ids])]; } Object.assign(l.num, r.log.num); if (r.pads.length) l.pads = [...(l.pads ?? []), ...r.pads]; l.note = l.note ? `${l.note}\n${txt.trim()}` : txt.trim(); });
    if (r.flow !== undefined) setFlow(d, r.flow);
    setTxt(''); toast('C’est noté');
  };
  const cats = q !== null && q.trim() ? all.filter(c => strip(c.l).includes(strip(q)) || itemsFor(c, st).some(i => strip(i.l).includes(strip(q)) || i.kw.some(k => strip(k).includes(strip(q))))) : g === 'fav' ? (p.cat && cat(p.cat) && fav.includes(p.cat) ? [p.cat, ...fav.filter(x => x !== p.cat)] : fav).map(x => all.find(c => c.id === x)).filter((x): x is Cat => !!x) : all.filter(c => c.group === g && c.id !== 'clots');
  const groups = GROUPS.filter(x => x.id === 'regles' ? !preg : all.some(c => c.group === x.id));
  return (
    <Sheet full out={out} title={d === T ? 'Aujourd’hui' : cap(rel(d, T).length < 13 && T - d < 3 ? rel(d, T) : short(d))} right={<><button className="x" aria-label="Jour précédent" onClick={() => { native.haptic('tick'); setD(d - 1); }}><Icon n="CaretLeft" s={16} /></button><button className="x" aria-label="Jour suivant" disabled={d >= T} style={{ opacity: d >= T ? 0.35 : 1 }} onClick={() => { native.haptic('tick'); setD(d + 1); }}><Icon n="CaretRight" s={16} /></button></>}>
      <p className="muted small" style={{ margin: '-6px 2px 12px' }}>{cap(long(d))}{m.info(d).cd && !preg ? `, jour ${m.info(d).cd} du cycle` : ''}</p>
      <div className="card" style={{ padding: 12 }}><textarea className="field" rows={txt ? 3 : 1} value={txt} onChange={e => setTxt(e.target.value)} placeholder="Écris-le : mal au ventre, dormi 6 h" style={{ background: 'none', padding: '6px 6px' }} />
        {hits > 0 && r && <><div className="chips" style={{ marginTop: 8 }}>{r.flow !== undefined && <span className="tag" style={{ background: 'var(--period-s)', color: 'var(--period-t)' }}>Flux : {FLOWS[r.flow].toLowerCase()}</span>}{r.found.map(x => <span key={x.cat + x.id} className="tag">{label(x.cat, x.id)}</span>)}{r.nums.map(x => <span key={x} className="tag info">{x}{x === 'Douleur' ? ` ${r.log.num.pain}/10` : x === 'Sommeil' ? ` ${dur(r.log.num.sleep)}` : ''}</span>)}{r.pads.length > 0 && <span className="tag info">{plural(r.pads.length, 'protection')}</span>}</div><div className="mt"><Btn k="sm" ic="Check" on={apply}>Cocher tout ça</Btn></div></>}
        {r && !hits && <p className="small muted" style={{ padding: '4px 6px 2px' }}>Rien reconnu pour l’instant. Tu peux aussi l’enregistrer en note plus bas.</p>}</div>
      <div className="hs" style={{ gap: 7, margin: '14px -18px', padding: '0 18px' }}>
        <button className="chip" aria-label="Chercher un signe" aria-pressed={q !== null} onClick={() => setQ(q === null ? '' : null)} style={vars({ '--c': 'var(--ink)' })}><Icon n="MagnifyingGlass" s={16} /></button>
        {q === null && [{ id: 'fav' as const, l: 'Pour toi' }, ...groups].map(x => <button key={x.id} className="chip" style={vars({ '--c': 'var(--ink)', ...(g === x.id ? { color: 'var(--bg)' } : {}) })} aria-pressed={g === x.id} onClick={() => { native.haptic('tick'); setG(x.id); }}>{x.l}</button>)}</div>
      {q !== null && <div className="search" style={{ marginBottom: 14 }}><Icon n="MagnifyingGlass" s={17} /><input className="field" autoFocus placeholder="Migraine, acné, mycose…" value={q} onChange={e => setQ(e.target.value)} /></div>}
      <div className="gap">
        {q === null && !preg && (g === 'fav' || g === 'regles') && <FlowBlock d={d} st={st} />}
        {q === null && g === 'fav' && st.meds.some(x => x.times.length) && <div className="card"><Head c={{ ic: 'Pill', l: 'Mes traitements', color: 'contra' }} /><MedChecks st={st} m={m} d={d} /></div>}
        {cats.map(c => <CatBlock key={c.id} c={c} d={d} st={st} />)}
        {q === null && (g === 'corps' || (g === 'fav' && (st.profile.goal === 'conceive' || p.cat === 'temp'))) && !preg && <NumBlock k="temp" d={d} st={st} m={m} />}
        {q === null && (g === 'vie' || (g === 'fav' && preg)) && <NumBlock k="water" d={d} st={st} m={m} />}
        {q === null && (g === 'corps' || (g === 'fav' && (preg || p.cat === 'weight'))) && !st.settings.hideWeight && !eat && <NumBlock k="weight" d={d} st={st} m={m} />}
        {q === null && (g === 'grossesse' || (g === 'fav' && preg)) && <NumBlock k="bp" d={d} st={st} m={m} />}
        {q === null && g === 'fav' && <Notes d={d} st={st} />}
        {q !== null && !cats.length && <div className="empty"><strong>Pas trouvé</strong>Crée ton propre tag dans « Note du jour ».</div>}
      </div>
      <button className="link small" style={{ display: 'block', margin: '20px auto 0' }} onClick={() => go('cats')}>Choisir mes catégories</button>
    </Sheet>
  );
}

export function BodySheet({ p, out }: { p: { d: number }; out?: boolean }) {
  const st = useStore(), z = st.logs[iso(p.d)]?.zones ?? {};
  return <Sheet full title="Où as-tu mal ?" out={out}><Body zones={z} set={(k, v) => act(s => { const l = logOf(s, p.d); l.zones ??= {}; if (v) l.zones[k] = v; else delete l.zones[k]; if (Object.keys(l.zones).length && l.num.pain === undefined) l.num.pain = 4; clean(s, p.d); })} /><div className="mt"><Btn on={() => closeSheet()}>Terminé</Btn></div></Sheet>;
}

export function StartSheet({ out }: { out?: boolean }) {
  const m = useModel(), T = m.today, [d, setD] = useState(m.cur?.onPeriod ? m.cur.s : T);
  return <Sheet title="Premier jour des règles" out={out}><div className="gap"><div className="list">{Array.from({ length: 8 }, (_, i) => T - i).map(x => <button key={x} className="row tap" onClick={() => { native.haptic('tick'); setD(x); }}><span className="t">{cap(rel(x, T))}<small>{long(x)}</small></span><Icon n={d === x ? 'CheckCircle' : 'Circle'} s={25} style={{ color: d === x ? 'var(--period)' : 'var(--ink3)' }} /></button>)}</div>
    <Btn k="period" on={() => { native.haptic('success'); periodStart(d); closeSheet(); toast('Début des règles noté'); }}>Enregistrer</Btn><button className="link center" style={{ width: '100%', padding: 8 }} onClick={() => { closeSheet(); go('calendar'); }}>Plus ancien ? Ouvre le calendrier</button></div></Sheet>;
}

export function DaySheet({ p, out }: { p: { d: number }; out?: boolean }) {
  return <Sheet title={cap(long(p.d))} out={out}><DayPanel d={p.d} /></Sheet>;
}
import { fertLabel, PHASES } from '../core/model.ts';
import { outlook, SKY } from '../core/forecast.ts';
import { moonName } from '../core/moon.ts';
import { Wx } from '../ui/bits.tsx';
export function DayPanel({ d }: { d: number }) {
  const st = useStore(), m = useModel(), i = m.info(d), l = st.logs[iso(d)], T = m.today, wx = m.mode === 'cycle' && d >= T ? outlook(st, m, d) : null;
  const ag = st.agenda.filter(a => a.d === iso(d) || (a.end && num(a.d) <= d && num(a.end) >= d)), tags = l ? Object.entries(l.sel).flatMap(([c, x]) => x.filter(y => y !== 'none' && y !== 'ok').map(y => ({ c, y }))) : [];
  return (
    <div className="gap">
      <div className="card"><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><div><strong style={{ fontSize: 19, letterSpacing: '-.02em' }}>{i.real ? 'Règles' : i.pred ? 'Règles prévues' : i.phase ? PHASES[i.phase].l : m.mode === 'pregnant' ? 'Grossesse' : 'Pas de prévision'}</strong><p className="small muted" style={{ marginTop: 3 }}>{i.phase ? PHASES[i.phase].d : ''}</p></div>{i.cd && <span className="tag" style={{ height: 'fit-content', whiteSpace: 'nowrap' }}>Jour {i.cd}</span>}</div>
        {m.mode === 'cycle' && d > T && <div className="kv mt"><span>Probabilité de règles</span><b className="num">{Math.round(i.bleed * 100)} %</b></div>}
        {m.fertility && !i.real && <div className="kv"><span>Chance de grossesse</span><b className="num">{d >= (m.cur?.s ?? T) ? fertLabel(i.fert) : i.ovu ? 'Élevée' : i.fertile ? 'Moyenne' : 'Faible'}</b></div>}
        {wx && <div className="kv" style={{ alignItems: 'center' }}><span>Météo du cycle</span><span style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink)' }}>{SKY[wx.sky].l}<Wx s={wx.sky} size={24} /></span></div>}
        <div className="kv"><span>Lune</span><span style={{ color: 'var(--ink)' }}>{moonName(d)}</span></div></div>
      {ag.map(a => <div key={a.id} className="card"><div className="ch" style={vars({ '--c': 'var(--c-health)' })}><Icon n={a.k === 'rdv' ? 'Stethoscope' : a.k === 'voyage' ? 'AirplaneTilt' : 'CalendarStar'} s={18} /><span>{a.title}</span><span className="end">{a.time}</span></div>{a.note && <p className="small muted" style={{ marginTop: 5 }}>{a.note}</p>}</div>)}
      {d <= T && <div className="card">{l && (tags.length || l.num.pain || l.note || l.flow) ? <><div className="chips">{l.flow !== undefined && l.flow > 0 && <span className="tag" style={{ background: 'var(--period-s)', color: 'var(--period-t)' }}>{FLOWS[l.flow]}</span>}{l.num.pain !== undefined && <span className="tag">Douleur {l.num.pain}/10</span>}{l.num.sleep && <span className="tag">Sommeil {dur(l.num.sleep)}</span>}{l.num.temp && <span className="tag">{nf(l.num.temp, 2)} °C</span>}{tags.map(x => <span key={x.c + x.y} className="tag">{label(x.c, x.y)}</span>)}{l.tags?.map(x => <span key={x} className="tag info">{x}</span>)}</div>{l.note && <p className="mt sel" style={{ whiteSpace: 'pre-wrap' }}>{l.note}</p>}</> : <p className="muted">Rien de noté ce jour-là.</p>}<div className="mt"><Btn k="soft" ic="PencilSimple" on={() => openSheet('log', { d })}>{l ? 'Modifier' : 'Noter cette journée'}</Btn></div></div>}
      {d > T && <Btn k="soft" ic="CalendarPlus" on={() => openSheet('agenda', { d })}>Ajouter un rendez-vous ou un voyage</Btn>}
    </div>
  );
}
export { cx };
