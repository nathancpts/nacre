// Pont avec Android. Dans un navigateur, des équivalents simples permettent de développer et de tester.
interface Native {
  load(name: string): string; save(name: string, text: string): void; events(): string; wipe(): void; pref(k: string, v: string): void;
  info(): string; takeRoute(): string; ready(): void; bars(dark: boolean): void; theme(mode: string): void; secure(on: boolean): void; keepOn(on: boolean): void;
  haptic(kind: string): void; vibrate(json: string): void; bio(title: string): void; schedule(json: string): void; cancel(group: string): void; notify(json: string): void;
  askNotifications(): void; settings(which: string): void; open(url: string): void; share(json: string): void; exportFile(name: string, mime: string, b64: string): void;
  importFile(): void; print(html: string, title: string): void; setIcon(name: string): void; http(id: string, url: string): void; checkUpdate(): void; installUpdate(meta: string): void;
}
export interface Info { version: string; code: number; sdk: number; device: string; repo: string; dark: boolean; notif: boolean; exact: boolean; install: boolean; bio: boolean; insets: Insets; debug: boolean; icon: string }
export interface Insets { top: number; right: number; bottom: number; left: number; ime: boolean }
export interface Msg { t: string; [k: string]: any }

const N = (window as any).NacreNative as Native | undefined;
export const isNative = !!N;
/** Aperçu publié sur le web : journal fictif, sans téléphone derrière. */
export const APERCU = !N && !!import.meta.env?.VITE_APERCU;
const listeners = new Set<(m: Msg) => void>();
(window as any).__native = (m: Msg) => listeners.forEach(f => f(m));
export const onNative = (f: (m: Msg) => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const emit = (m: Msg) => listeners.forEach(f => f(m));

const store = { get: (k: string) => { try { return localStorage.getItem('nacre:' + k) ?? ''; } catch { return ''; } }, set: (k: string, v: string) => { try { localStorage.setItem('nacre:' + k, v); } catch { /* navigation privée */ } } };
const b64 = (s: string) => { const b = new TextEncoder().encode(s); let r = ''; for (let i = 0; i < b.length; i += 8192) r += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(r); };
export const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));

export const native = {
  load: (k: string) => (N ? N.load(k) : store.get(k)),
  save: (k: string, v: string) => (N ? N.save(k, v) : store.set(k, v)),
  events: (): Msg[] => { try { return JSON.parse(N ? N.events() : '[]'); } catch { return []; } },
  wipe: () => { if (N) N.wipe(); else { try { Object.keys(localStorage).filter(k => k.startsWith('nacre:')).forEach(k => localStorage.removeItem(k)); } catch { /* rien */ } } },
  pref: (k: string, v: string) => N?.pref(k, v),
  info: (): Info => N ? JSON.parse(N.info()) : { version: '1.0.0', code: 0, sdk: 0, device: 'Navigateur', repo: 'nathancpts/nacre', dark: matchMedia('(prefers-color-scheme: dark)').matches, notif: false, exact: true, install: false, bio: false, insets: { top: +(new URLSearchParams(location.search).get('top') ?? (APERCU ? 12 : 0)), right: 0, bottom: +(new URLSearchParams(location.search).get('bottom') ?? 0), left: 0, ime: false }, debug: true, icon: 'IconNacre' },
  takeRoute: () => (N ? N.takeRoute() : ''),
  ready: () => N?.ready(),
  bars: (dark: boolean) => N?.bars(dark),
  /** L'écran de lancement suit le thème choisi dans l'app. */
  theme: (m: 'auto' | 'light' | 'dark') => N?.theme(m),
  secure: (on: boolean) => N?.secure(on),
  keepOn: (on: boolean) => N?.keepOn(on),
  haptic: (k: 'tick' | 'light' | 'success' | 'error' | 'heavy' = 'light') => { if (N) N.haptic(k); },
  vibrate: (l: [number, number][]) => { if (N) N.vibrate(JSON.stringify(l)); else navigator.vibrate?.(l.map(x => x[0])); },
  bio: (title: string) => (N ? N.bio(title) : emit({ t: 'bio', ok: '' })),
  schedule: (notes: unknown[], tpl: object = {}) => { if (N) N.schedule(JSON.stringify({ notes, tpl })); else (window as any).__plan = notes; },
  /** Retire de l'écran les notifications d'un groupe ; le programme, lui, est recalculé. */
  cancel: (g: string) => N?.cancel(g),
  notify: (o: object) => N?.notify(JSON.stringify(o)),
  askNotifications: () => (N ? N.askNotifications() : emit({ t: 'perm' })),
  settings: (w: 'notifications' | 'exact' | 'install' | 'app') => N?.settings(w),
  open: (url: string) => (N ? N.open(url) : void Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener' }).click()),
  share: (o: { text?: string; title?: string; name?: string; data?: string; mime?: string }) => { if (N) N.share(JSON.stringify(o)); else emit({ t: 'toast', text: 'Partage disponible sur le téléphone' }); },
  exportText: (name: string, mime: string, text: string) => {
    if (N) return N.exportFile(name, mime, b64(text));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  importFile: () => {
    if (N) return N.importFile();
    const i = document.createElement('input'); i.type = 'file';
    i.onchange = async () => { const f = i.files?.[0]; if (f) emit({ t: 'import', data: b64(await f.text()) }); }; i.click();
  },
  print: (html: string, title: string) => { if (N) return N.print(html, title); const w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); w.print(); } },
  setIcon: (n: string) => N?.setIcon(n),
  checkUpdate: () => (N ? N.checkUpdate() : setTimeout(() => emit({ t: 'update', state: 'none' }), 400)),
  installUpdate: (meta: object) => N?.installUpdate(JSON.stringify(meta)),
};

let seq = 0;
/** GET limité à GitHub et PubMed (voir Http.java). */
export function get(url: string, ms = 25000): Promise<{ status: number; body: string }> {
  if (!N) return fetch(url).then(async r => ({ status: r.status, body: await r.text() })).catch(e => ({ status: 0, body: String(e) }));
  return new Promise(res => {
    const id = 'r' + ++seq, t = setTimeout(() => { off(); res({ status: 0, body: 'Délai dépassé' }); }, ms);
    const off = onNative(m => { if (m.t === 'http' && m.id === id) { clearTimeout(t); off(); res({ status: m.status, body: m.body }); } });
    N.http(id, url);
  });
}
