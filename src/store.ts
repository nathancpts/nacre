// État de l'app : un seul document, enregistré chiffré dans le téléphone à chaque changement.
import { useSyncExternalStore } from 'react';
import { iso, isoOf, num } from './core/date.ts';
import { applyFlow, endPeriod, startPeriod, toggleDay } from './core/cycles.ts';
import { buildModel, type Model } from './core/model.ts';
import { plan, templates } from './core/notify.ts';
import { defaults, emptyLog, type DayLog, type Flow, type PadUse, type State } from './core/types.ts';
import { cat, padOf } from './data/catalog.ts';
import { native, onNative, type Msg } from './native/bridge.ts';

const merge = (raw: any): State => {
  const d = defaults();
  return { ...d, ...raw, profile: { ...d.profile, ...raw.profile }, contra: { ...d.contra, ...raw.contra }, settings: { ...d.settings, ...raw.settings, notif: { ...d.settings.notif, ...raw.settings?.notif } } };
};
export const readState = (txt: string): State | null => { try { const o = JSON.parse(txt); return o && o.v === 1 && o.profile ? merge(o) : null; } catch { return null; } };

let file = 'journal';
const raw = native.load(file);
/** Le coffre du téléphone n'a pas rendu la clé : on n'écrit rien, pour ne jamais recouvrir un journal intact. */
export const vaultClosed = raw === '!';
let state: State = readState(raw) ?? defaults();
let today = num(isoOf(new Date()));
let model: Model | null = null;
const subs = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined, planTimer: ReturnType<typeof setTimeout> | undefined;

const ping = () => subs.forEach(f => f());
export const flush = () => { if (vaultClosed) return; if (timer) { clearTimeout(timer); timer = undefined; native.save(file, JSON.stringify(state)); } if (planTimer) { clearTimeout(planTimer); planTimer = undefined; reschedule(); } };
const persist = () => { clearTimeout(timer); timer = setTimeout(flush, 220); };
const reschedule = () => { if (file === 'journal' && state.onboarded) { try { native.schedule(plan(state, getModel(), Date.now()), templates(state)); } catch (e) { console.error('plan', e); } } };
const replan = () => { clearTimeout(planTimer); planTimer = setTimeout(() => { planTimer = undefined; reschedule(); }, 900); };

export const getState = () => state;
export const getModel = () => (model ??= buildModel(state, today));
export const getToday = () => today;

/** Modifie une copie de l'état, puis enregistre et recalcule. */
export function act(f: (s: State) => void) {
  const next = structuredClone(state);
  f(next);
  state = next; model = null;
  ping(); persist(); replan();
}
export function replaceState(s: State) { state = s; model = null; ping(); persist(); replan(); }

const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useStore = () => useSyncExternalStore(sub, getState);
export const useModel = () => { useSyncExternalStore(sub, getState); useSyncExternalStore(sub, getToday); return getModel(); };

/** Le « profil leurre » : un journal séparé, ouvert par un autre code. */
export function switchFile(name: 'journal' | 'leurre') { flush(); file = name; state = readState(native.load(name)) ?? { ...defaults(), onboarded: true, settings: { ...defaults().settings, lock: true } }; model = null; ping(); }
export const isDecoy = () => file === 'leurre';

/* ---------- Actions courantes ---------- */

const avg = () => getModel().avgPeriod;
export const logOf = (s: State, d: number): DayLog => (s.logs[iso(d)] ??= emptyLog());
export const clean = (s: State, d: number) => { const l = s.logs[iso(d)]; if (!l) return; for (const k of Object.keys(l.sel)) if (!l.sel[k].length) delete l.sel[k]; if (!l.pads?.length) delete l.pads; if (!l.note) delete l.note; if (!l.tags?.length) delete l.tags; if (l.zones && !Object.keys(l.zones).length) delete l.zones; if (l.flow === undefined && !Object.keys(l.sel).length && !Object.keys(l.num).length && !l.pads && !l.note && !l.tags && !l.zones && !l.meds?.length) delete s.logs[iso(d)]; };

export const periodStart = (d = today) => act(s => { s.periods = startPeriod(s, d, avg(), today); const l = logOf(s, d); if (!l.flow || l.flow < 2) l.flow = 3; if (s.pregnancy?.born && num(s.pregnancy.born) < d - 20) { s.past.push({ start: s.pregnancy.start, end: s.pregnancy.born, how: 'birth' }); s.pregnancy = null; if (s.profile.goal === 'post') s.profile.goal = 'track'; } });
export const periodEnd = (d = today) => act(s => { s.periods = endPeriod(s, d, avg(), today); });
export const periodToggle = (d: number) => act(s => { s.periods = toggleDay(s, d, avg(), today); });
export const setFlow = (d: number, f: Flow | undefined) => act(s => { const l = logOf(s, d); if (f === undefined) delete l.flow; else l.flow = f; s.periods = applyFlow(s, d, f, avg(), today); clean(s, d); });
export const toggleItem = (d: number, c: string, id: string) => act(s => {
  const l = logOf(s, d), k = cat(c)!, cur = l.sel[c] ?? [];
  if (cur.includes(id)) l.sel[c] = cur.filter(x => x !== id);
  else if (k.one || id === k.none) l.sel[c] = [id];
  else l.sel[c] = [...cur.filter(x => x !== k.none), id];
  if (c === 'pain' && l.sel.pain?.length && !l.sel.pain.includes('none') && l.num.pain === undefined) l.num.pain = 4;
  if (c === 'pain' && (l.sel.pain?.includes('none') || !l.sel.pain?.length)) delete l.num.pain;
  clean(s, d);
});
export const setNum = (d: number, k: string, v: number | undefined) => act(s => { const l = logOf(s, d); if (v === undefined || Number.isNaN(v)) delete l.num[k]; else l.num[k] = v; clean(s, d); });
export const addPad = (d: number, p: PadUse) => act(s => { const l = logOf(s, d); (l.pads ??= []).push(p); const n = s.stock[p.k]; if (n !== undefined && n > 0) s.stock[p.k] = n - 1; });
export const removePad = (d: number, i: number) => act(s => { const l = logOf(s, d), [p] = l.pads!.splice(i, 1); const n = p && s.stock[p.k]; if (p && n !== undefined) s.stock[p.k] = n + 1; clean(s, d); });

/* ---------- Réponses données depuis les notifications ---------- */

export function drain() {
  if (vaultClosed) return;
  const evs = native.events();
  if (!evs.length) return;
  act(s => {
    for (const e of evs) {
      const d = num(isoOf(new Date(e.ts ?? Date.now())));
      if (e.type === 'period') { const day = e.d && num(e.d) <= today ? num(e.d) : d; s.periods = startPeriod(s, day, 5, today); const l = logOf(s, day); if (!l.flow || l.flow < 2) l.flow = 3; }
      else if (e.type === 'pill') { const l = logOf(s, d); l.sel.contra = [...(l.sel.contra ?? []).filter(x => !x.startsWith('pill_')), 'pill_ok']; }
      else if (e.type === 'med') { const l = logOf(s, d); l.meds = [...new Set([...(l.meds ?? []), `${e.id}@${e.time}`])]; }
      else if (e.type === 'water') { const l = logOf(s, d); l.num.water = (l.num.water ?? 0) + 1; }
      else if (e.type === 'changed' && s.wear) { const w = s.wear; (logOf(s, d).pads ??= []).push({ k: w.k, s: 2 }); s.wear = { ...w, at: e.ts ?? Date.now(), h: padOf(w.k).h || w.h }; }
      else if (e.type === 'remedy') { const r = s.remedies.find(x => x.id === e.id); if (r) { r.after = e.after; r.afterAt = e.ts; } }
    }
  });
}
export function tick() { const n = num(isoOf(new Date())); if (n !== today) { today = n; model = null; ping(); replan(); } }
onNative((m: Msg) => { if (m.t === 'resume') { tick(); drain(); } else if (m.t === 'events') drain(); else if (m.t === 'pause') flush(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else tick(); });
setInterval(tick, 60000);
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
