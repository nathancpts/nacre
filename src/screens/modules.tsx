// Les cartes du résumé. L'app les choisit selon le profil, et chacune peut être épinglée.
import { cap, DAYS_1, dur, iso, listing, nf, num, parts, plural, rel, short } from '../core/date.ts';
import { fertLabel, type Model } from '../core/model.ts';
import { filled, sign } from '../core/signs.ts';
import { dejaVu, links, pmsSignature, remedyRanks } from '../core/insights.ts';
import { norms, periodScore } from '../core/health.ts';
import { stockNeed } from '../core/planner.ts';
import { renewal } from '../core/contraception.ts';
import type { DayLog, State } from '../core/types.ts';
import { label, padOf, remedy } from '../data/catalog.ts';
import { condition, type ModuleId } from '../data/conditions.ts';
import { METHOD_LABEL } from '../data/contraceptives.ts';
import { act, logOf, setNum } from '../store.ts';
import { native } from '../native/bridge.ts';
import { Icon, Widget, cx } from '../ui/kit.tsx';
import { Area, Bars } from '../ui/charts.tsx';
import { go, openSheet } from '../ui/nav.ts';
import { Bouquet, MOOD } from '../ui/forme.tsx';

export const MODULES: Record<ModuleId, { l: string; ic: string; c: string; d: string }> = {
  weather: { l: 'Météo du cycle', ic: 'CloudSun', c: 'mood', d: 'Tes prochains jours, d’après tes cycles' },
  mood: { l: 'Émotions', ic: 'Smiley', c: 'mood', d: 'Ta semaine en un coup d’œil' },
  pain: { l: 'Douleur', ic: 'Lightning', c: 'pain', d: 'Niveau et évolution' },
  sleep: { l: 'Sommeil', ic: 'Moon', c: 'sleep', d: 'Durée et qualité' },
  flow: { l: 'Abondance des règles', ic: 'Drop', c: 'period', d: 'Score de Higham' },
  meds: { l: 'Mes traitements', ic: 'Pill', c: 'contra', d: 'Prises du jour' },
  temp: { l: 'Température', ic: 'Thermometer', c: 'fertile', d: 'Pour confirmer l’ovulation' },
  weight: { l: 'Poids', ic: 'Scales', c: 'food', d: 'Évolution' },
  energy: { l: 'Énergie', ic: 'BatteryHigh', c: 'energy', d: 'Dernière note' },
  fertility: { l: 'Fertilité', ic: 'Sparkle', c: 'fertile', d: 'Chance de grossesse et ovulation' },
  hot: { l: 'Bouffées de chaleur', ic: 'Fire', c: 'period', d: 'Nombre par semaine' },
  infection: { l: 'Infection : m’orienter', ic: 'Virus', c: 'health', d: 'Urinaire, mycose, vaginose' },
  remedies: { l: 'Ce qui te soulage', ic: 'Medal', c: 'calm', d: 'Classement de tes remèdes' },
  deja: { l: 'Déjà-vu', ic: 'ClockCounterClockwise', c: 'ovu', d: 'Le même jour, les cycles d’avant' },
  links: { l: 'Détective', ic: 'MagnifyingGlass', c: 'social', d: 'Tes liens cachés' },
  pms: { l: 'Signature SPM', ic: 'WaveSine', c: 'ovu', d: 'Avant et après les règles' },
  water: { l: 'Hydratation', ic: 'DropHalf', c: 'water', d: 'Verres du jour' },
  skin: { l: 'Peau', ic: 'Sparkle', c: 'beauty', d: 'Poussées selon le cycle' },
  norms: { l: 'C’est normal ?', ic: 'SealCheck', c: 'calm', d: 'Tes chiffres et les repères' },
  contra: { l: 'Contraception', ic: 'ShieldCheck', c: 'contra', d: 'Où tu en es' },
  stock: { l: 'Protections', ic: 'Package', c: 'period', d: 'Ce qu’il te reste' },
  migraine: { l: 'Migraines', ic: 'Brain', c: 'pain', d: 'Lien avec les règles' },
};

export function autoPins(st: State): ModuleId[] {
  const p = st.profile, by: Record<string, ModuleId[]> = {
    track: ['fertility', 'mood', 'sleep', 'pain', 'water'], conceive: ['fertility', 'temp', 'sleep', 'mood', 'water'], avoid: ['contra', 'mood', 'pain', 'sleep'], peri: ['hot', 'mood', 'sleep', 'norms'], pregnant: ['water', 'mood', 'sleep'], post: ['mood', 'water', 'sleep', 'contra'],
  };
  const l: ModuleId[] = [...p.conditions.flatMap(c => condition(c)?.pins ?? [])];
  if (st.meds.length) l.push('meds');
  if (st.contra.method !== 'none' && ['pill', 'patch', 'ring'].includes(st.contra.method)) l.push('contra');
  l.push(...(by[p.goal] ?? by.track));
  return [...new Set(l)].filter(x => x !== 'weather' && !(x === 'weight' && st.settings.hideWeight)).slice(0, 6);
}

const lastOf = (st: State, m: Model, f: (l: DayLog) => boolean, n = 60) => { for (let d = m.today; d > m.today - n; d--) { const l = st.logs[iso(d)]; if (l && f(l)) return { d, l }; } return null; };
const seriesNum = (st: State, m: Model, k: string, n: number) => { const o: number[] = []; for (let d = m.today - n + 1; d <= m.today; d++) { const v = st.logs[iso(d)]?.num[k]; if (v !== undefined) o.push(v); } return o; };
const smooth = (v: number[]) => v.map((x, i) => ((v[i - 1] ?? x) + 2 * x + (v[i + 1] ?? x)) / 4);
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

export function MedChecks({ st, m, d = m.today }: { st: State; m: Model; d?: number }) {
  const rows = st.meds.flatMap(x => (x.times.length ? x.times : []).map(t => ({ x, t }))).sort((a, b) => (a.t < b.t ? -1 : 1));
  const done = st.logs[iso(d)]?.meds ?? [];
  if (!rows.length) return <p className="muted small mt">Ajoute une heure de prise pour cocher tes traitements ici.</p>;
  return <div style={{ marginTop: 8 }}>{rows.map(({ x, t }) => { const k = `${x.id}@${t}`, on = done.includes(k); return (
    <button key={k} className="kv" style={{ width: '100%', alignItems: 'center' }} onClick={e => { e.stopPropagation(); native.haptic(on ? 'light' : 'success'); act(s => { const l = logOf(s, d); l.meds = on ? (l.meds ?? []).filter(y => y !== k) : [...(l.meds ?? []), k]; }); if (!on) native.cancel('med-' + x.id); }}>
      <span style={{ color: 'var(--ink)', display: 'flex', gap: 10, alignItems: 'center', textAlign: 'left' }}><Icon n={on ? 'CheckCircle' : 'Circle'} s={25} style={{ color: on ? 'var(--good)' : 'var(--ink3)' }} /><span>{x.name}{x.dose && <span className="muted">, {x.dose}</span>}</span></span><span className="num" style={{ fontSize: 15 }}>{t}</span></button>); })}</div>;
}

/** Ces widgets prennent toute la largeur. */
const WIDE = new Set<ModuleId>(['sleep', 'meds', 'deja', 'links', 'pms']);
/** Répartit les tailles pour que la mosaïque n'ait jamais de trou. */
export function layout(l: ModuleId[], st: State): { id: ModuleId; wide: boolean }[] {
  const r = l.map(id => ({ id, wide: WIDE.has(id) || (id === 'contra' && st.contra.method === 'pill') || (id === 'stock' && Object.keys(st.stock).length > 2) }));
  if (r.filter(x => !x.wide).length % 2) { const k = r.findLastIndex(x => !x.wide); r[k].wide = true; }
  return r;
}

export function Module({ id, st, m, wide }: { id: ModuleId; st: State; m: Model; wide?: boolean }) {
  const d = MODULES[id], T = m.today, base = { ic: d.ic, l: d.l, c: d.c, wide }, n0 = wide ? 14 : 9;
  const none = (text: string, on: () => void) => <Widget ic={d.ic} c={d.c} wide={wide} v={d.l} on={on}><p>{text}</p></Widget>;
  const when = (x: number) => (x === T ? 'Aujourd’hui' : x === T - 1 ? 'Hier' : `Le ${short(x)}`);
  const span = <V,>(n: number, f: (l: DayLog | undefined, d: number) => V) => Array.from({ length: n }, (_, i) => f(st.logs[iso(T - n + 1 + i)], T - n + 1 + i));
  switch (id) {
    case 'mood': {
      const x = lastOf(st, m, l => !!l.sel.mood?.some(y => y !== 'none'));
      if (!x) return none('Note une émotion : trois jours suffisent pour voir un début de tendance.', () => openSheet('log', { cat: 'mood' }));
      const k = x.l.sel.mood[0];
      return <Widget {...base} v={label('mood', k)} on={() => go('metric', { k: 'mood' })}><p style={{ maxWidth: wide ? undefined : 84 }}>{x.l.sel.mood.length > 1 ? `Et aussi ${x.l.sel.mood.slice(1, 3).map(y => label('mood', y).toLowerCase()).join(', ')}` : when(x.d)}</p><Bouquet t={x.l.sel.mood.slice(0, 4).map(y => MOOD[y] ?? 'brume')} size={112} r={-46} style={{ position: 'absolute', right: -26, bottom: -30 }} /></Widget>;
    }
    case 'pain': {
      const x = lastOf(st, m, l => l.num.pain !== undefined);
      if (!x) return none('Rien de noté. Tant mieux, ou note-la dès qu’elle arrive.', () => openSheet('log', { cat: 'pain' }));
      return <Widget {...base} v={<>{nf(x.l.num.pain)}<small> sur 10</small></>} on={() => go('metric', { k: 'pain' })} viz={<Bars v={span(n0, l => l?.num.pain ?? 0)} max={10} h={46} on={n0 - 1 - Math.min(n0, T - x.d)} />}><p>{listing((x.l.sel.pain ?? []).filter(y => y !== 'none').slice(0, 1).map(y => label('pain', y))) || 'Aucune douleur'}, {x.d === T ? 'aujourd’hui' : short(x.d)}</p></Widget>;
    }
    case 'sleep': {
      const x = lastOf(st, m, l => !!l.num.sleep), n = 9;
      if (!x) return none('Note ta nuit : c’est la donnée la plus utile pour repérer tes liens cachés.', () => openSheet('log', { cat: 'sleep' }));
      return <Widget {...base} l={`Sommeil, moyenne ${dur(Math.round(avg(seriesNum(st, m, 'sleep', 7)) / 5) * 5)}`} v={dur(x.l.num.sleep)} on={() => go('metric', { k: 'sleep' })} viz={<Bars v={span(n, l => (l?.num.sleep ? l.num.sleep - 180 : null))} l={span(n, (_, q) => DAYS_1[parts(q).w])} h={84} />} />;
    }
    case 'energy': {
      const x = lastOf(st, m, l => !!l.sel.energy?.length), q: Record<string, number> = { high: 4, ok: 3, tired: 2, drained: 1 };
      if (!x) return none('Comment est ton énergie aujourd’hui ?', () => openSheet('log', { cat: 'energy' }));
      return <Widget {...base} v={label('energy', x.l.sel.energy[0])} on={() => go('metric', { k: 'energy' })} viz={<Bars v={span(n0, l => q[l?.sel.energy?.[0] ?? ''] ?? null)} max={4} h={58} />} />;
    }
    case 'fertility': {
      if (!m.fertility || !m.next) return none(m.mode === 'hormonal' ? 'Ta contraception bloque l’ovulation : pas de fenêtre fertile à suivre.' : 'Note tes règles pour voir ta fertilité.', () => go('calendar'));
      const f = m.fertAt(T), o = m.ovu && m.ovu.d >= T ? m.ovu.d : m.starts[1] ? m.starts[1] - Math.round(m.luteal) : null, s0 = m.cur!.s, len = Math.max(T - s0 + 2, m.next.mode - s0 + 1);
      return <Widget {...base} v={fertLabel(f)} on={() => go('calendar')} bleed={<Area v={smooth(smooth(Array.from({ length: len }, (_, i) => m.fertAt(s0 + i))))} at={T - s0} h={74} />}><p>{o ? `Ovulation ${o - T <= 2 ? rel(o, T) : `vers le ${short(o)}`}` : 'Chance de grossesse'}</p></Widget>;
    }
    case 'temp': {
      const x = lastOf(st, m, l => !!l.num.temp), v = seriesNum(st, m, 'temp', 24);
      if (!x) return none('Prise au réveil, avant de te lever, elle confirme l’ovulation.', () => openSheet('log', { cat: 'temp' }));
      return <Widget {...base} v={<>{nf(x.l.num.temp, 2)}<small> °C</small></>} on={() => go('metric', { k: 'temp' })} bleed={<Area v={v} />}><p>{m.ovu?.sure ? `Ovulation le ${short(m.ovu.d)}` : 'Hausse pas encore vue'}</p></Widget>;
    }
    case 'weight': {
      if (st.settings.hideWeight) return null;
      const x = lastOf(st, m, l => !!l.num.weight, 400), v = seriesNum(st, m, 'weight', 120);
      if (!x) return none('Facultatif. Le poids varie de 1 à 2 kg avec le cycle : c’est de l’eau.', () => openSheet('log', { cat: 'weight' }));
      return <Widget {...base} v={<>{nf(x.l.num.weight)}<small> kg</small></>} on={() => go('metric', { k: 'weight' })} bleed={v.length > 1 ? <Area v={v} /> : undefined}><p>{when(x.d)}</p></Widget>;
    }
    case 'flow': {
      const sc = m.rp.slice(-7).map(r => ({ r, s: periodScore(st, r.s, r.e) })).filter(x => x.s !== null);
      if (!sc.length) return none('Note tes protections : l’app calcule si ton flux est trop abondant.', () => go('higham'));
      const x = sc[sc.length - 1];
      return <Widget {...base} v={<>{x.s}<small> points</small></>} on={() => go('higham')} viz={<Bars v={sc.map(y => y.s!)} max={Math.max(110, ...sc.map(y => y.s!))} h={46} />}><p>{x.s! > 100 ? 'Au-dessus de 100, à vérifier' : 'Sous le seuil de 100'}</p></Widget>;
    }
    case 'meds': return st.meds.length ? <Widget {...base} v="Mes traitements" l="Aujourd’hui" act={<button className="chip" onClick={() => go('meds')}>Effets</button>}><MedChecks st={st} m={m} /></Widget> : none('Ajoute un médicament pour connaître son effet sur tes règles et recevoir un rappel.', () => go('meds'));
    case 'contra': {
      const c = st.contra, k = m.pack, r = renewal(c);
      if (c.method === 'none') return none('Compare les méthodes : efficacité, règles, risques.', () => go('contraception'));
      const pill = c.method === 'pill', done = (st.logs[iso(T)]?.sel.contra ?? []).some(x => x === 'pill_ok' || x === 'pill_late' || x === 'pill_double');
      const take = () => { native.haptic('success'); act(s => { const l = logOf(s, T); l.sel.contra = done ? (l.sel.contra ?? []).filter(x => !x.startsWith('pill_')) : [...(l.sel.contra ?? []).filter(x => !x.startsWith('pill_')), 'pill_ok']; }); native.cancel('pill'); native.cancel('pill2'); };
      return <Widget {...base} l={METHOD_LABEL[c.method]} v={k ? k.big : r ? short(r.d, true) : 'En place'} on={() => go('contraception')} act={pill && !k?.pause ? <button className={cx('btn sm', done && 'soft')} style={done ? { background: 'var(--elev)' } : undefined} onClick={e => { e.stopPropagation(); take(); }}>{done ? <><Icon n="Check" s={16} />Prise</> : 'Je l’ai prise'}</button> : undefined}><p>{k ? k.text : r ? r.what : 'Voir la fiche'}</p></Widget>;
    }
    case 'water': {
      const v = st.logs[iso(T)]?.num.water ?? 0;
      return <Widget {...base} v={<>{v}<small> {v < 2 ? 'verre' : 'verres'}</small></>} on={() => go('metric', { k: 'water' })} viz={<div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}><div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${wide ? 8 : 4}, 1fr)`, gap: 5 }}>{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ height: 22, borderRadius: '4px 4px 9px 9px', background: 'var(--c)', opacity: i < v ? 1 : 0.18 }} />)}</div><button aria-label="Ajouter un verre" style={{ flex: 'none', width: 46, height: 46, borderRadius: 99, background: 'var(--ink)', color: 'var(--bg)', display: 'grid', placeItems: 'center' }} onClick={e => { e.stopPropagation(); native.haptic('light'); setNum(T, 'water', v + 1); }}><Icon n="Plus" s={20} /></button></div>} />;
    }
    case 'deja': {
      const x = dejaVu(st, m);
      if (!x.length) return none('Dès le troisième cycle, l’app te dit ce que tu ressens d’habitude ce jour-là.', () => go('analyses'));
      return <Widget {...base} v="Déjà-vu" l={m.cur ? `Jour ${m.cur.day}, les cycles d’avant` : undefined} on={() => go('weather')}><div className="chips" style={{ marginTop: 13 }}>{x.map(y => <span key={y.s.id} className="tag" style={{ fontSize: 14.5, padding: '7px 13px', background: 'var(--elev)', color: 'var(--ink)' }}>{y.s.l}<b className="num" style={{ fontSize: 14.5, marginLeft: 3 }}>{y.n}/{y.of}</b></span>)}</div></Widget>;
    }
    case 'links': {
      const x = links(st, m)[0];
      if (!x) return none('Il faut environ un mois de notes pour repérer un premier lien fiable.', () => go('links'));
      return <Widget {...base} v={cap(x.s.short)} l="Détective, lien repéré" on={() => go('links')}><p>{x.f}, tu le notes {x.withF > x.without ? 'plus' : 'moins'} souvent : {Math.round(x.withF * 100)} % des jours, contre {Math.round(x.without * 100)} % sinon.</p></Widget>;
    }
    case 'pms': {
      const x = pmsSignature(st, m);
      if (!x) return none('Deux cycles de notes, et l’app compare les jours avant et après tes règles.', () => go('pms'));
      return <Widget {...base} v={x.level === 'none' ? 'Pas de SPM net' : listing(x.signs.slice(0, 2).map(y => y.s.l))} l={x.level === 'none' ? 'Avant tes règles' : 'Ce qui revient avant tes règles'} on={() => go('pms')} viz={<div style={{ display: 'grid', gap: 7 }}>{([['Avant', x.pre, 1], ['Après', x.post, 0]] as const).map(([t, v, o]) => <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5 }}><span style={{ width: 44 }}>{t}</span><div style={{ flex: 1, height: 15, borderRadius: 9, background: 'color-mix(in srgb, var(--c) 16%, transparent)' }}><i style={{ display: 'block', height: '100%', width: `${Math.max(5, v * 100)}%`, borderRadius: 9, background: o ? 'var(--ink)' : 'var(--c)', opacity: o ? 1 : 0.4 }} /></div></div>)}</div>} />;
    }
    case 'remedies': {
      const x = remedyRanks(st)[0];
      if (!x) return none('Note un remède : l’app te redemande ta douleur 45 minutes après et classe ce qui marche.', () => go('remedies'));
      return <Widget {...base} v={remedy(x.k)?.l} on={() => go('remedies')}><p>De {nf(x.before)} à {nf(x.after)} sur 10 en moyenne</p></Widget>;
    }
    case 'norms': {
      const x = norms(st, m), bad = x.filter(y => y.state === 'talk').length, w = x.filter(y => y.state === 'watch').length, ok = x.filter(y => y.state === 'ok').length;
      return <Widget {...base} v={bad ? `${plural(bad, 'point')} à évoquer` : w ? `${plural(w, 'point')} à suivre` : ok ? 'Tout va bien' : 'Pas encore'} on={() => go('norms')}><p>{ok ? `${plural(ok, 'repère')} dans la norme` : 'Encore un peu de notes et on te répond'}</p></Widget>;
    }
    case 'stock': {
      const x = stockNeed(st, m), low = x.filter(y => y.have < y.need).length;
      if (!x.length) return none('Indique ce qu’il te reste : l’app prévient avant la rupture.', () => go('stock'));
      return <Widget {...base} v={low ? 'À racheter' : 'Stock prêt'} on={() => go('stock')}><div style={{ marginTop: 9 }}>{x.map(y => <div className="kv" style={{ padding: '6px 0', fontSize: 14, border: 0 }} key={y.k}><span style={{ color: 'inherit' }}>{padOf(y.k).l}</span><span className="num" style={{ color: y.have < y.need ? 'var(--bad)' : 'inherit' }}>{y.have}/{y.need}</span></div>)}</div></Widget>;
    }
    case 'migraine': {
      let n = 0, near = 0; const w = Array(6).fill(0);
      for (let i = 0; i < 90; i++) { const l = st.logs[iso(T - i)]; if (l && (l.sel.pain ?? []).some(x => x === 'migraine' || x === 'aura' || x === 'head')) { n++; w[5 - Math.floor(i / 15)]++; if (m.rp.some(r => T - i >= r.s - 2 && T - i <= r.s + 3)) near++; } }
      return <Widget {...base} v={plural(n, 'jour')} l="Maux de tête en 3 mois" on={() => go('metric', { k: 'head' })} viz={<Bars v={w} h={44} />}>{n >= 3 && near / n >= 0.5 && <p>{Math.round((near / n) * 100)} % autour du début des règles</p>}</Widget>;
    }
    case 'hot': {
      const v = span(n0, l => l?.num.hotn ?? ({ mild: 1, medium: 3, strong: 6 } as Record<string, number>)[l?.sel.hot?.[0] ?? ''] ?? 0);
      return <Widget {...base} v={<>{v.slice(-7).reduce((a, b) => a + b, 0)}<small> en 7 jours</small></>} on={() => go('metric', { k: 'hot' })} viz={<Bars v={v} h={50} />} />;
    }
    case 'skin': {
      const f = (l?: DayLog) => (l && sign('acne').test(l) ? 1 : 0); let n = 0; for (let i = 0; i < 30; i++) n += f(st.logs[iso(T - i)]);
      return <Widget {...base} v={plural(n, 'jour')} l="Acné sur 30 jours" on={() => go('metric', { k: 'acne' })} viz={<div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 4 }}>{span(30, l => f(l)).map((x, i) => <i key={i} style={{ aspectRatio: '1', borderRadius: 9, background: 'var(--c)', opacity: x ? 1 : 0.16 }} />)}</div>} />;
    }
    case 'infection': return <Widget {...base} v="Infection ?" l="M’orienter" on={() => go('infection')}><p>Coche tes signes : l’app te dit à quoi ça ressemble et où aller.</p></Widget>;
    default: return null;
  }
}
export { filled, num };
