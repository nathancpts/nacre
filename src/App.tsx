import { Component, useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { getState, getToday, isDecoy, periodStart, replaceState, switchFile, useStore, vaultClosed } from './store.ts';
import { demo } from './core/demo.ts';
import { hashPin } from './lock.ts';
import { native, onNative, type Insets } from './native/bridge.ts';
import { ask, back, closeDialog, closeToast, go, guards, navState, openSheet, toast, useNav, type Tab } from './ui/nav.ts';
import { Btn, Icon, Page, cx } from './ui/kit.tsx';
import { PearlDefs } from './ui/dial.tsx';
import { Forme } from './ui/forme.tsx';
import { Home } from './screens/Home.tsx';
import { Calendar } from './screens/Calendar.tsx';
import { Analyses, LinksView, Metric, MoonView, NormsView, PmsView, RecapView } from './screens/Analyses.tsx';
import { Articles, ArticleView, Studies } from './screens/Articles.tsx';
import { AfterSheet, AlertsView, Capsules, DayCard, Emotions, GuideView, Higham, Infection, Lab, LateView, Moment, PillView, Remedies, Sos, Stock, TimerView, Tools, Valise, Weather } from './screens/Tools.tsx';
import { BodySheet, DaySheet, LogSheet, PadSheet, StartSheet } from './screens/Log.tsx';
import { Contraception, ContraView, Dossier, Meds, MedView, MyContra } from './screens/Health.tsx';
import { Bag, Foods, Kicks, Labor, PregEdit, PregStart, PregWeight, Visits, WeekView } from './screens/Pregnancy.tsx';
import { About, AgendaSheet, Cats, Data, Me, MyCycle, MyHealth, Notifs, PinPad, PinSheet, Pins, Privacy, Profile, ThemeSheet } from './screens/Settings.tsx';
import { checkUpdate, Update } from './screens/Update.tsx';
import { Onboarding } from './screens/Onboarding.tsx';

const TABS: [Tab, string, string, ComponentType][] = [['home', 'Résumé', 'HouseSimpleLine', Home], ['calendar', 'Agenda', 'CalendarBlankLine', Calendar], ['analyses', 'Analyses', 'ChartBarLine', Analyses], ['articles', 'Articles', 'BookOpenLine', Articles], ['tools', 'Outils', 'SquaresFourLine', Tools]];
const PUSH: Record<string, ComponentType<{ p: any }>> = { article: ArticleView, studies: Studies, weather: Weather, norms: NormsView, links: LinksView, pms: PmsView, moon: MoonView, recap: RecapView, metric: Metric, higham: Higham, alerts: AlertsView, sos: Sos, remedies: Remedies, timer: TimerView, moment: Moment, valise: Valise, stock: Stock, late: LateView, pill: PillView, infection: Infection, guide: GuideView, emotions: Emotions, capsules: Capsules, lab: Lab, carte: DayCard, meds: Meds, med: MedView, contraception: Contraception, contra: ContraView, dossier: Dossier, week: WeekView, visits: Visits, kicks: Kicks, labor: Labor, bag: Bag, foods: Foods, pregweight: PregWeight, profile: Profile, me: Me, mycycle: MyCycle, myhealth: MyHealth, notifs: Notifs, privacy: Privacy, data: Data, cats: Cats, about: About, update: Update } as any;
const SHEETS: Record<string, ComponentType<{ p: any; out?: boolean }>> = { log: LogSheet, day: DaySheet, start: StartSheet, body: BodySheet, pad: PadSheet, after: AfterSheet, pins: Pins, theme: ThemeSheet, pin: PinSheet, agenda: AgendaSheet, mycontra: MyContra, pregstart: PregStart, pregedit: PregEdit } as any;

// Version d'essai : les robots de test ouvrent les écrans directement.
if (native.info().debug) (window as any).__nav = { go, openSheet, demo: () => replaceState(demo(getToday())), routes: Object.keys(PUSH), sheets: Object.keys(SHEETS) };

/** Routes ouvertes par une notification, un raccourci ou la tuile. */
function openRoute(r: string) {
  const alias: Record<string, string> = { stock: 'stock', valise: 'valise', visits: 'visits', remedy: 'remedies', temp: 'log', peri: 'log', analyses: 'analyses' };
  if (!r || r === 'home') return go('home');
  if (r === 'period') { go('home'); periodStart(); return toast('Début des règles noté', 'Changer', () => openSheet('start')); }
  if (r === 'temp') return openSheet('log', { cat: 'temp' });
  if (r === 'pregstart') return openSheet('pregstart');
  const x = alias[r] ?? r;
  if (x === 'remedies') { const p = [...getState().remedies].reverse().find(y => y.after === undefined); if (p) return openSheet('after', { id: p.id }); }
  if (PUSH[x] || x === 'log' || x.startsWith('article:') || TABS.some(t => t[0] === x)) go(x);
}

class Guard extends Component<{ children: ReactNode; k: string }, { err: string }> {
  state = { err: '' };
  static getDerivedStateFromError(e: Error) { return { err: String(e?.message ?? e) }; }
  componentDidCatch(e: Error) { console.error('écran', this.props.k, e?.stack ?? e); }
  render() { return this.state.err ? <Page title="Oups"><div className="empty"><strong>Cet écran n’a pas pu s’afficher</strong>Tes données sont en sécurité.</div><Btn on={() => { this.setState({ err: '' }); if (!back()) go('home'); }}>Revenir</Btn><p className="foot sel">{this.state.err}</p></Page> : this.props.children; }
}

function Lock({ open }: { open: () => void }) {
  const st = useStore(), [err, setErr] = useState(0), [msg, setMsg] = useState(''), [wait, setWait] = useState(0), s = st.settings;
  const bio = useCallback(() => native.bio('Ouvrir Nacre'), []);
  useEffect(() => { if (!s.bio) return; const off = onNative(m => { if (m.t === 'bio' && m.ok) { native.haptic('success'); open(); } }); const t = setTimeout(bio, 350); return () => { off(); clearTimeout(t); }; }, [s.bio, bio, open]);
  useEffect(() => { const g = () => { return false; }; guards.push(g); return () => { guards.splice(guards.indexOf(g), 1); }; }, []);
  const go1 = async (v: string) => {
    if (Date.now() < wait) { setErr(err + 1); return setMsg(`Patiente ${Math.ceil((wait - Date.now()) / 1000)} secondes`); }
    const h = await hashPin(v, s.salt ?? '');
    if (h === s.pin) { native.haptic('success'); return open(); }
    if (s.decoy && h === s.decoy) { native.haptic('success'); switchFile('leurre'); return open(); }
    native.haptic('error'); const n = err + 1; setErr(n); if (n >= 5) { setWait(Date.now() + Math.min(300, 15 * 2 ** (n - 5)) * 1000); setMsg('Trop d’essais, patiente un peu'); } else setMsg('Code incorrect');
  };
  return <div className="screen" style={{ zIndex: 80, display: 'grid', placeItems: 'center', padding: 'calc(var(--st) + 20px) 24px calc(var(--sb) + 20px)' }}><div className="wash" /><div style={{ position: 'relative', width: '100%' }}><div style={{ display: 'grid', placeItems: 'center', marginBottom: 10 }}><span className="ib" style={{ width: 72, height: 72 }}><Icon n="LockKey" s={28} /></span></div><PinPad title="Ton code" sub={msg} on={v => void go1(v)} bio={s.bio ? bio : undefined} err={err} /></div></div>;
}

/** Le coffre du téléphone ne rend pas la clé : le journal est intact, on ne touche à rien. */
const Vault = () => <div className="screen"><div className="wash" /><div className="scroll" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 'calc(var(--st) + 24px) 24px calc(var(--sb) + 26px)' }}><Forme n="tri1" size={132} style={{ margin: '0 0 22px -4px' }} /><h1 className="lt" style={{ padding: '0 0 10px' }}>Le coffre de ton téléphone ne répond pas</h1><p className="lead" style={{ margin: 0 }}>Ton journal est toujours là, mais Android n’a pas rendu la clé qui le protège. Redémarre le téléphone, puis rouvre Nacre.</p><div className="gap" style={{ marginTop: 28 }}><Btn on={() => location.reload()}>Réessayer</Btn><Btn k="soft" on={() => ask({ title: 'Repartir de zéro ?', text: 'Le journal protégé par l’ancienne clé sera effacé. Si tu as une sauvegarde, tu pourras la restaurer juste après.', ok: 'Tout effacer', danger: true, run: () => { native.wipe(); location.reload(); } })}>Repartir d’un journal vide</Btn></div></div></div>;

export function App() {
  const st = useStore(), nav = useNav(), s = st.settings, [locked, setLocked] = useState(!!s.lock && !!s.pin), [seen, setSeen] = useState<Set<Tab>>(new Set(['home'])), [sys, setSys] = useState(() => native.info().dark);
  const dark = s.theme === 'dark' || (s.theme === 'auto' && sys);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#17151b' : '#ffffff'); native.bars(dark); }, [dark]);
  useEffect(() => { native.theme(s.theme); }, [s.theme]);
  useEffect(() => { setSeen(o => (o.has(nav.tab) ? o : new Set([...o, nav.tab]))); }, [nav.tab]);
  useEffect(() => { native.secure(s.secure || s.lock); }, [s.secure, s.lock]);
  useEffect(() => {
    const put = (i: Insets) => { const r = document.documentElement.style; r.setProperty('--st', `${i.top}px`); r.setProperty('--sb', `${i.bottom}px`); document.documentElement.toggleAttribute('data-ime', i.ime); };
    put(native.info().insets);
    let left = 0;
    const off = onNative(m => {
      if (m.t === 'insets') put(m.v); else if (m.t === 'theme') setSys(!!m.dark); else if (m.t === 'toast') toast(m.text);
      else if (m.t === 'pause') left = Date.now(); else if (m.t === 'resume') { if (left && Date.now() - left > 45000) { const x = getState().settings; if (isDecoy()) { switchFile('journal'); setLocked(true); } else if (x.lock && x.pin) setLocked(true); } left = 0; if (getState().settings.autoUpdate) checkUpdate(); }
      else if (m.t === 'route') openRoute(m.route);
    });
    const mq = matchMedia('(prefers-color-scheme: dark)'), f = () => setSys(native.info().dark); mq.addEventListener('change', f);
    requestAnimationFrame(() => requestAnimationFrame(() => native.ready())); setTimeout(() => native.ready(), 400);
    const r = native.takeRoute(); if (r && getState().onboarded) setTimeout(() => openRoute(r), 60);
    if (getState().settings.autoUpdate) setTimeout(() => checkUpdate(), 2500);
    return () => { off(); mq.removeEventListener('change', f); };
  }, []);
  const unlock = useCallback(() => setLocked(false), []);
  if (vaultClosed) return <div className="app"><PearlDefs /><Vault /><Overlay /></div>;
  if (locked) return <div className="app"><PearlDefs /><Lock open={unlock} /></div>;
  if (!st.onboarded) return <div className="app"><PearlDefs /><Onboarding /><Overlay /></div>;
  const deep = nav.stack.some(x => !x.out);
  return (
    <div className="app"><PearlDefs />
      {TABS.map(([id, , , C]) => (seen.has(id) || nav.tab === id) && <section key={id} className="screen" hidden={nav.tab !== id} aria-hidden={deep}><Guard k={id}><C /></Guard></section>)}
      <div className={cx('tabs', deep && 'off')}><nav>{TABS.map(([id, l, ic]) => <button key={id} aria-label={l} aria-current={nav.tab === id ? 'page' : undefined} onClick={() => { native.haptic('tick'); if (navState().tab === id) document.querySelector('.screen:not([hidden]) .scroll')?.scrollTo({ top: 0, behavior: 'smooth' }); else go(id); }}><Icon n={nav.tab === id ? ic.slice(0, -4) : ic} s={25} /></button>)}</nav><button className="add" aria-label="Noter" onClick={() => openSheet('log')}><Icon n="Plus" s={25} /></button></div>
      {nav.stack.map(r => { const C = PUSH[r.id]; return C ? <section key={r.key} className={cx('screen pushed', r.out && 'out')} style={{ zIndex: 30 }}><Guard k={r.id}><C p={r.p} /></Guard></section> : null; })}
      {nav.sheets.map(r => { const C = SHEETS[r.id]; return C ? <Guard key={r.key} k={r.id}><C p={r.p} out={r.out} /></Guard> : null; })}
      <Overlay />
    </div>
  );
}
function Overlay() {
  const { dialog: d, toast: t } = useNav();
  return <>{d && <div className="dlg" onClick={() => closeDialog()}><div role="alertdialog" aria-label={d.title} onClick={e => e.stopPropagation()}><h3>{d.title}</h3>{d.text ? <p>{d.text}</p> : <div style={{ height: 18 }} />}<button className="btn" style={d.danger ? { background: 'var(--bad)', color: 'var(--card)' } : undefined} onClick={() => { closeDialog(); d.run?.(); }}>{d.ok ?? 'OK'}</button><button className="btn soft" onClick={() => closeDialog()}>{d.cancel ?? 'Annuler'}</button></div></div>}
    {t && <div className="toast" key={t.key} role="status">{t.text}{t.act && <button onClick={() => { closeToast(); t.run?.(); }}>{t.act}</button>}</div>}</>;
}
