// Les cartes du résumé. L'app les choisit selon le profil, et chacune peut être épinglée.
import { dur, iso, nf, num, plural, rel, short } from '../core/date.ts';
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
import { Card, Icon, cx } from '../ui/kit.tsx';
import { MiniCols, Spark } from '../ui/charts.tsx';
import { go, openSheet } from '../ui/nav.ts';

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
    track: ['fertility', 'mood', 'pain', 'sleep'], conceive: ['fertility', 'temp', 'sleep', 'mood'], avoid: ['contra', 'mood', 'pain', 'sleep'], peri: ['hot', 'sleep', 'mood', 'norms'], pregnant: ['sleep', 'water', 'mood'], post: ['mood', 'sleep', 'contra', 'water'],
  };
  const l: ModuleId[] = [...p.conditions.flatMap(c => condition(c)?.pins ?? [])];
  if (st.meds.length) l.push('meds');
  if (st.contra.method !== 'none' && ['pill', 'patch', 'ring'].includes(st.contra.method)) l.push('contra');
  l.push(...(by[p.goal] ?? by.track));
  return [...new Set(l)].filter(x => x !== 'weather' && !(x === 'weight' && st.settings.hideWeight)).slice(0, 6);
}

const lastOf = (st: State, m: Model, f: (l: DayLog) => boolean, n = 60) => { for (let d = m.today; d > m.today - n; d--) { const l = st.logs[iso(d)]; if (l && f(l)) return { d, l }; } return null; };
const seriesNum = (st: State, m: Model, k: string, n: number) => { const o: number[] = []; for (let d = m.today - n + 1; d <= m.today; d++) { const v = st.logs[iso(d)]?.num[k]; if (v !== undefined) o.push(v); } return o; };
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

export function MedChecks({ st, m, d = m.today }: { st: State; m: Model; d?: number }) {
  const rows = st.meds.flatMap(x => (x.times.length ? x.times : []).map(t => ({ x, t }))).sort((a, b) => (a.t < b.t ? -1 : 1));
  const done = st.logs[iso(d)]?.meds ?? [];
  if (!rows.length) return <p className="muted small mt">Ajoute une heure de prise pour cocher tes traitements ici.</p>;
  return <div style={{ marginTop: 8 }}>{rows.map(({ x, t }) => { const k = `${x.id}@${t}`, on = done.includes(k); return (
    <button key={k} className="kv" style={{ width: '100%', alignItems: 'center' }} onClick={e => { e.stopPropagation(); native.haptic(on ? 'light' : 'success'); act(s => { const l = logOf(s, d); l.meds = on ? (l.meds ?? []).filter(y => y !== k) : [...(l.meds ?? []), k]; }); if (!on) native.cancel('med-' + x.id); }}>
      <span style={{ color: 'var(--ink)', display: 'flex', gap: 10, alignItems: 'center', textAlign: 'left' }}><Icon n={on ? 'CheckCircle' : 'Circle'} s={25} style={{ color: on ? 'var(--good)' : 'var(--ink3)' }} /><span>{x.name}{x.dose && <span className="muted">, {x.dose}</span>}</span></span><span className="num" style={{ fontSize: 15 }}>{t}</span></button>); })}</div>;
}

export function Module({ id, st, m }: { id: ModuleId; st: State; m: Model }) {
  const d = MODULES[id], T = m.today, base = { ic: d.ic, l: d.l, c: d.c };
  const none = (text: string, on: () => void) => <Card {...base} on={on}><p className="muted small" style={{ marginTop: 9 }}>{text}</p></Card>;
  const when = (x: number) => (x === T ? 'Aujourd’hui' : x === T - 1 ? 'Hier' : short(x));
  switch (id) {
    case 'mood': {
      const x = lastOf(st, m, l => !!l.sel.mood?.length);
      if (!x) return none('Note une émotion : trois jours suffisent pour voir un début de tendance.', () => openSheet('log', { cat: 'mood' }));
      const days = Array.from({ length: 7 }, (_, i) => { const l = st.logs[iso(T - 6 + i)]; return !filled(l) ? 0 : sign('low').test(l) || sign('irrit').test(l) || sign('anx').test(l) ? 2 : sign('good').test(l) ? 1 : 3; });
      return <Card {...base} end={when(x.d)} on={() => go('metric', { k: 'mood' })}><div className="cv"><div><span className="num" style={{ fontSize: 24 }}>{label('mood', x.l.sel.mood[0])}</span><p>{x.l.sel.mood.length > 1 ? x.l.sel.mood.slice(1, 3).map(y => label('mood', y)).join(', ') : 'Dernière émotion notée'}</p></div>
        <div style={{ display: 'flex', gap: 5, alignItems: 'flex-end' }}>{days.map((v, i) => <i key={i} style={{ width: 11, height: v === 1 ? 34 : v === 2 ? 14 : v === 3 ? 23 : 6, borderRadius: 9, background: v === 1 ? 'var(--luteal)' : v === 2 ? 'var(--ovu)' : v === 3 ? 'var(--pearl3)' : 'var(--fill)' }} />)}</div></div></Card>;
    }
    case 'pain': {
      const x = lastOf(st, m, l => l.num.pain !== undefined), v = Array.from({ length: 14 }, (_, i) => st.logs[iso(T - 13 + i)]?.num.pain ?? 0);
      if (!x) return none('Rien de noté. Tant mieux, ou note-la dès qu’elle arrive.', () => openSheet('log', { cat: 'pain' }));
      return <Card {...base} end={when(x.d)} on={() => go('metric', { k: 'pain' })}><div className="cv"><div><span className="num">{nf(x.l.num.pain)}<small>sur 10</small></span><p>{(x.l.sel.pain ?? []).filter(y => y !== 'none').slice(0, 2).map(y => label('pain', y)).join(', ') || 'Aucune douleur'}</p></div><MiniCols v={v} max={10} c="var(--c-pain)" /></div></Card>;
    }
    case 'sleep': {
      const x = lastOf(st, m, l => !!l.num.sleep), v = seriesNum(st, m, 'sleep', 14);
      if (!x) return none('Note ta nuit : c’est la donnée la plus utile pour repérer tes liens cachés.', () => openSheet('log', { cat: 'sleep' }));
      return <Card {...base} end={when(x.d)} on={() => go('metric', { k: 'sleep' })}><div className="cv"><div><span className="num">{Math.floor(x.l.num.sleep / 60)}<small>h</small>{x.l.num.sleep % 60 ? <> {x.l.num.sleep % 60}<small>min</small></> : null}</span><p>Moyenne sur 7 jours : {dur(Math.round(avg(seriesNum(st, m, 'sleep', 7)) / 5) * 5)}</p></div><Spark v={v.map(q => q / 60)} c="var(--c-sleep)" /></div></Card>;
    }
    case 'energy': {
      const x = lastOf(st, m, l => !!l.sel.energy?.length), q: Record<string, number> = { high: 4, ok: 3, tired: 2, drained: 1 };
      if (!x) return none('Comment est ton énergie aujourd’hui ?', () => openSheet('log', { cat: 'energy' }));
      return <Card {...base} end={when(x.d)} on={() => go('metric', { k: 'energy' })}><div className="cv"><div><span className="num" style={{ fontSize: 24 }}>{label('energy', x.l.sel.energy[0])}</span><p>Sur les 14 derniers jours</p></div><MiniCols v={Array.from({ length: 14 }, (_, i) => q[st.logs[iso(T - 13 + i)]?.sel.energy?.[0] ?? ''] ?? 0)} max={4} c="var(--c-energy)" /></div></Card>;
    }
    case 'fertility': {
      if (!m.fertility || !m.next) return none(m.mode === 'hormonal' ? 'Ta contraception bloque l’ovulation : pas de fenêtre fertile à suivre.' : 'Note tes règles pour voir ta fertilité.', () => go('calendar'));
      const f = m.fertAt(T), o = m.ovu && m.ovu.d >= T ? m.ovu.d : m.starts[1] ? m.starts[1] - Math.round(m.luteal) : null;
      return <Card {...base} on={() => go('calendar')}><div className="cv"><div><span className="num" style={{ fontSize: 24 }}>{fertLabel(f)}</span><p>{o ? `${m.ovu?.sure && m.ovu.d === o ? 'Ovulation repérée' : 'Ovulation estimée'} ${o - T <= 2 ? rel(o, T) : 'le ' + short(o)}` : 'Chance de grossesse aujourd’hui'}</p></div><MiniCols v={Array.from({ length: 14 }, (_, i) => m.fertAt(T - 3 + i))} max={1} c="var(--fertile)" /></div></Card>;
    }
    case 'temp': {
      const x = lastOf(st, m, l => !!l.num.temp), v = seriesNum(st, m, 'temp', 20);
      if (!x) return none('Prise au réveil, avant de te lever, elle confirme l’ovulation.', () => openSheet('log', { cat: 'temp' }));
      return <Card {...base} end={when(x.d)} on={() => go('metric', { k: 'temp' })}><div className="cv"><div><span className="num">{nf(x.l.num.temp, 2)}<small>°C</small></span><p>{m.ovu?.sure ? `Ovulation repérée le ${short(m.ovu.d)}` : 'Hausse pas encore repérée'}</p></div><Spark v={v} c="var(--fertile)" /></div></Card>;
    }
    case 'weight': {
      if (st.settings.hideWeight) return null;
      const x = lastOf(st, m, l => !!l.num.weight, 400), v = seriesNum(st, m, 'weight', 120);
      if (!x) return none('Facultatif. Le poids varie de 1 à 2 kg avec le cycle : c’est de l’eau.', () => openSheet('log', { cat: 'weight' }));
      return <Card {...base} end={when(x.d)} on={() => go('metric', { k: 'weight' })}><div className="cv"><div><span className="num">{nf(x.l.num.weight)}<small>kg</small></span><p>Avant les règles, 1 à 2 kg d’eau en plus : normal</p></div><Spark v={v} c="var(--c-food)" /></div></Card>;
    }
    case 'flow': {
      const sc = m.rp.slice(-6).map(r => ({ r, s: periodScore(st, r.s, r.e) })).filter(x => x.s !== null);
      if (!sc.length) return none('Note tes protections pendant tes règles : l’app calcule si ton flux est trop abondant.', () => go('higham'));
      const x = sc[sc.length - 1];
      return <Card {...base} end={short(x.r.s)} on={() => go('higham')}><div className="cv"><div><span className="num">{x.s}<small>points</small></span><p>{x.s! > 100 ? 'Au-dessus de 100 : à faire vérifier' : 'Sous le seuil de 100'}</p></div><MiniCols v={sc.map(y => y.s!)} max={Math.max(110, ...sc.map(y => y.s!))} /></div></Card>;
    }
    case 'meds': return st.meds.length ? <Card {...base}><MedChecks st={st} m={m} /><button className="link small" style={{ paddingTop: 10 }} onClick={() => go('meds')}>Voir leurs effets sur ton cycle</button></Card> : none('Ajoute un médicament pour connaître son effet sur tes règles et recevoir un rappel.', () => go('meds'));
    case 'contra': {
      const c = st.contra, k = m.pack, r = renewal(c);
      if (c.method === 'none') return none('Compare les méthodes : efficacité, règles, risques, cancers.', () => go('contraception'));
      const pill = c.method === 'pill', done = (st.logs[iso(T)]?.sel.contra ?? []).some(x => x === 'pill_ok' || x === 'pill_late' || x === 'pill_double');
      return <Card {...base} end={METHOD_LABEL[c.method]} on={() => go('contraception')}><div className="cv"><div><span className="num" style={{ fontSize: 24 }}>{k ? k.big : r ? short(r.d, true) : METHOD_LABEL[c.method]}</span><p>{k ? k.text : r ? r.what : 'Voir la fiche'}</p></div>
        {pill && !k?.pause && <span role="button" className={cx('btn sm', done ? 'soft' : '')} onClick={e => { e.stopPropagation(); native.haptic('success'); act(s => { const l = logOf(s, T); l.sel.contra = done ? (l.sel.contra ?? []).filter(x => !x.startsWith('pill_')) : [...(l.sel.contra ?? []).filter(x => !x.startsWith('pill_')), 'pill_ok']; }); native.cancel('pill'); native.cancel('pill2'); }}>{done ? <><Icon n="Check" s={15} />Prise</> : 'Je l’ai prise'}</span>}</div></Card>;
    }
    case 'water': {
      const v = st.logs[iso(T)]?.num.water ?? 0;
      return <Card {...base} on={() => go('metric', { k: 'water' })}><div className="cv"><div><span className="num">{v}<small>{v < 2 ? 'verre' : 'verres'}</small></span><p>Repère : 6 à 8 par jour</p></div><span style={{ display: 'flex', gap: 8 }}><span role="button" aria-label="Ajouter un verre" className="btn sm soft" style={{ width: 52, padding: 0 }} onClick={e => { e.stopPropagation(); native.haptic('light'); setNum(T, 'water', v + 1); }}><Icon n="Plus" s={18} /></span></span></div></Card>;
    }
    case 'deja': {
      const x = dejaVu(st, m);
      if (!x.length) return none('Dès le troisième cycle, l’app te dit ce que tu ressens d’habitude ce jour-là.', () => go('analyses'));
      return <Card {...base} end={m.cur ? `Jour ${m.cur.day}` : undefined} on={() => go('weather')}><p style={{ marginTop: 10 }}>À ce moment du cycle, tu notes souvent :</p><div className="chips mt">{x.map(y => <span key={y.s.id} className="tag" style={{ fontSize: 14, padding: '6px 11px' }}>{y.s.l} <b className="num" style={{ marginLeft: 3 }}>{y.n}/{y.of}</b></span>)}</div></Card>;
    }
    case 'links': {
      const x = links(st, m)[0];
      if (!x) return none('Il faut environ un mois de notes pour repérer un premier lien fiable.', () => go('links'));
      return <Card {...base} on={() => go('links')}><p style={{ marginTop: 10 }}>{x.f}, tu notes {x.withF > x.without ? 'plus' : 'moins'} souvent : {x.s.short}.</p><p className="muted small" style={{ marginTop: 5 }}>{Math.round(x.withF * 100)} % contre {Math.round(x.without * 100)} % des jours</p></Card>;
    }
    case 'pms': {
      const x = pmsSignature(st, m);
      if (!x) return none('Deux cycles de notes, et l’app compare les jours avant et après tes règles.', () => go('pms'));
      return <Card {...base} end={plural(x.cycles, 'cycle')} on={() => go('pms')}><p style={{ marginTop: 10 }}>{x.level === 'none' ? 'Pas de différence nette avant tes règles.' : `Avant tes règles, tu te sens moins bien : ${x.signs.slice(0, 2).map(y => y.s.short).join(', ')}.`}</p></Card>;
    }
    case 'remedies': {
      const x = remedyRanks(st)[0];
      if (!x) return none('Note un remède : l’app te redemande ta douleur 45 minutes après et classe ce qui marche.', () => go('remedies'));
      return <Card {...base} on={() => go('remedies')}><div className="cv"><div><span className="num" style={{ fontSize: 24 }}>{remedy(x.k)?.l}</span><p>De {nf(x.before)} à {nf(x.after)} sur 10 en moyenne</p></div></div></Card>;
    }
    case 'norms': {
      const x = norms(st, m), bad = x.filter(y => y.state === 'talk').length, w = x.filter(y => y.state === 'watch').length, ok = x.filter(y => y.state === 'ok').length;
      return <Card {...base} on={() => go('norms')}><p style={{ marginTop: 10 }}>{bad ? `${plural(bad, 'point')} à évoquer avec un professionnel` : w ? `${plural(w, 'point')} à surveiller, ${ok} dans les repères` : ok ? 'Tout est dans les repères' : 'Encore un peu de notes et on te répond'}</p></Card>;
    }
    case 'stock': {
      const x = stockNeed(st, m);
      if (!x.length) return none('Indique ce qu’il te reste : l’app prévient avant la rupture.', () => go('stock'));
      return <Card {...base} on={() => go('stock')}>{x.map(y => <div className="kv" key={y.k}><span>{padOf(y.k).l}</span><b style={{ color: y.have < y.need ? 'var(--bad)' : 'var(--ink)', fontWeight: 600 }}>{y.have} sur {y.need} prévus</b></div>)}</Card>;
    }
    case 'migraine': {
      let n = 0, near = 0;
      for (let i = 0; i < 90; i++) { const l = st.logs[iso(T - i)]; if (l && (l.sel.pain ?? []).some(x => x === 'migraine' || x === 'aura' || x === 'head')) { n++; if (m.rp.some(r => T - i >= r.s - 2 && T - i <= r.s + 3)) near++; } }
      return <Card {...base} end="3 mois" on={() => go('metric', { k: 'head' })}><div className="cv"><div><span className="num">{n}<small>{n < 2 ? 'jour' : 'jours'}</small></span><p>{n >= 3 && near / n >= 0.5 ? `${Math.round((near / n) * 100)} % autour du début des règles` : 'Mal de tête ou migraine'}</p></div></div></Card>;
    }
    case 'hot': {
      const v = Array.from({ length: 14 }, (_, i) => { const l = st.logs[iso(T - 13 + i)]; return l?.num.hotn ?? ({ mild: 1, medium: 3, strong: 6 } as Record<string, number>)[l?.sel.hot?.[0] ?? ''] ?? 0; });
      return <Card {...base} end="7 jours" on={() => go('metric', { k: 'hot' })}><div className="cv"><div><span className="num">{v.slice(7).reduce((a, b) => a + b, 0)}</span><p>La semaine d’avant : {v.slice(0, 7).reduce((a, b) => a + b, 0)}</p></div><MiniCols v={v} /></div></Card>;
    }
    case 'skin': {
      let n = 0; for (let i = 0; i < 30; i++) if (sign('acne').test(st.logs[iso(T - i)] ?? { sel: {}, num: {} })) n++;
      return <Card {...base} end="30 jours" on={() => go('metric', { k: 'acne' })}><div className="cv"><div><span className="num">{n}<small>{n < 2 ? 'jour' : 'jours'}</small></span><p>avec de l’acné</p></div></div></Card>;
    }
    case 'infection': return <Card {...base} on={() => go('infection')}><p className="muted small" style={{ marginTop: 9 }}>Coche tes signes : l’app te dit à quoi ça ressemble et où aller.</p></Card>;
    default: return null;
  }
}
export { num };
