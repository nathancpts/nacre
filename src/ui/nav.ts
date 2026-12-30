// Navigation : onglets, écrans empilés, feuilles, dialogues.
import { useSyncExternalStore } from 'react';
import { native } from '../native/bridge.ts';

export type Tab = 'home' | 'calendar' | 'analyses' | 'articles' | 'tools';
export interface Route { id: string; p: any; key: number; out?: boolean }
export interface Dialog { title: string; text?: string; ok?: string; cancel?: string; danger?: boolean; run?: () => void }
interface Nav { tab: Tab; stack: Route[]; sheets: Route[]; dialog: Dialog | null; toast: { text: string; act?: string; run?: () => void; key: number } | null }

let s: Nav = { tab: 'home', stack: [], sheets: [], dialog: null, toast: null };
const subs = new Set<() => void>();
const set = (p: Partial<Nav>) => { s = { ...s, ...p }; subs.forEach(f => f()); };
let key = 1, tt: ReturnType<typeof setTimeout>;
export const useNav = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => s);
export const navState = () => s;

const TABS: Tab[] = ['home', 'calendar', 'analyses', 'articles', 'tools'];
export const go = (id: string, p: any = {}): void => {
  if (id.startsWith('article:')) return go('article', { id: id.slice(8) });
  if (id === 'log' || id === 'day') return openSheet(id, p);
  if (s.sheets.length) closeAll();
  if ((TABS as string[]).includes(id)) return set({ tab: id as Tab, stack: [] });
  native.haptic('light');
  set({ stack: [...s.stack.filter(x => !x.out), { id, p, key: key++ }] });
};
export const openSheet = (id: string, p: any = {}) => { native.haptic('light'); set({ sheets: [...s.sheets.filter(x => !x.out), { id, p, key: key++ }] }); };
const leave = (list: 'stack' | 'sheets', n = 1) => {
  const live = s[list].filter(x => !x.out), gone = new Set(live.slice(-n).map(x => x.key));
  if (!gone.size) return false;
  set({ [list]: s[list].map(x => (gone.has(x.key) ? { ...x, out: true } : x)) });
  setTimeout(() => set({ [list]: s[list].filter(x => !gone.has(x.key)) }), 290);
  return true;
};
export const back = () => leave('stack');
export const closeSheet = () => leave('sheets');
export const closeAll = () => leave('sheets', 99);
export const ask = (d: Dialog) => set({ dialog: d });
export const closeDialog = () => set({ dialog: null });
export const toast = (text: string, act?: string, run?: () => void) => { clearTimeout(tt); set({ toast: { text, act, run, key: key++ } }); tt = setTimeout(() => set({ toast: null }), act ? 5200 : 2600); };
export const closeToast = () => set({ toast: null });

/** Geste ou bouton retour d'Android. Renvoie faux quand il n'y a plus rien à fermer. */
export const guards: (() => boolean)[] = [];
(window as any).__back = () => {
  for (const g of [...guards].reverse()) if (g()) return true;
  if (s.dialog) { closeDialog(); return true; }
  if (closeSheet() || back()) return true;
  if (s.tab !== 'home') { set({ tab: 'home' }); return true; }
  return false;
};
