import { useEffect, useSyncExternalStore } from 'react';
import { useStore } from '../store.ts';
import { isNative, native, onNative } from '../native/bridge.ts';
import { Btn, Card, Icon, Page } from '../ui/kit.tsx';
import { go, toast } from '../ui/nav.ts';

interface Up { state: 'idle' | 'checking' | 'none' | 'available' | 'progress' | 'installing' | 'permission' | 'error'; meta?: { versionName: string; versionCode: number; title?: string; notes?: string[]; size?: number; date?: string }; percent?: number; message?: string }
let u: Up = { state: 'idle' }, subs = new Set<() => void>(), last = 0, manual = false;
const set = (x: Partial<Up>) => { u = { ...u, ...x }; subs.forEach(f => f()); };
onNative(m => { if (m.t !== 'update') return; if (m.state === 'error' && !manual && u.state === 'checking') return set({ state: 'idle' }); set({ state: m.state, ...(m.meta ? { meta: m.meta } : {}), percent: m.percent, message: m.message }); });
export const checkUpdate = (byHand = false) => { if (!byHand && Date.now() - last < 6 * 3600000) return; last = Date.now(); manual = byHand; set({ state: 'checking' }); native.checkUpdate(); };
export const useUpdate = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => u);
const install = () => { manual = true; if (u.meta) { set({ state: 'progress', percent: 0 }); native.installUpdate(u.meta); } };

export function UpdateBanner() {
  const x = useUpdate();
  if (x.state !== 'available') return null;
  return <div className="mt2"><Card ic="ArrowsClockwise" l={`Nacre ${x.meta?.versionName} est disponible`} c="ovu" on={() => go('update')}><p className="small muted" style={{ marginTop: 5 }}>{x.meta?.title ?? 'Touche pour voir les nouveautés et l’installer.'}</p></Card></div>;
}
export function Update() {
  const x = useUpdate(), info = native.info(), st = useStore();
  useEffect(() => { if (x.state === 'idle' || x.state === 'none' || x.state === 'error') checkUpdate(true); const off = onNative(m => { if (m.t === 'resume' && u.state === 'permission' && native.info().install) install(); }); return () => { off(); }; }, []);
  return <Page title="Mise à jour"><div className="card center" style={{ padding: '28px 20px' }}><img src="./icon.webp" width={84} height={84} alt="" /><h2 style={{ fontSize: 22, margin: '14px 0 4px', letterSpacing: '-.02em' }}>{x.meta && ['available', 'progress', 'installing', 'permission'].includes(x.state) ? `Nacre ${x.meta.versionName}` : `Nacre ${info.version}`}</h2>
    <p className="muted">{x.state === 'checking' ? 'Vérification…' : x.state === 'none' ? 'Tu as la dernière version.' : x.state === 'error' ? x.message : x.state === 'progress' ? `Téléchargement : ${x.percent ?? 0} %` : x.state === 'installing' ? 'Installation… Nacre se ferme un instant. Rouvre-la juste après.' : x.state === 'permission' ? 'Android demande ton accord pour que Nacre installe ses mises à jour.' : x.state === 'available' ? `Tu as la version ${info.version}.` : ''}</p>
    {x.state === 'progress' && <div className="prog mt2"><i style={{ width: `${x.percent ?? 0}%` }} /></div>}
    {x.state === 'available' && <div className="mt2"><Btn k="period" on={install}>Installer{x.meta?.size ? ` (${(x.meta.size / 1048576).toFixed(1).replace('.', ',')} Mo)` : ''}</Btn></div>}
    {x.state === 'permission' && <div className="mt2"><Btn k="period" on={() => native.settings('install')}>Autoriser</Btn></div>}
    {(x.state === 'none' || x.state === 'error') && <div className="mt2"><Btn k="soft" on={() => checkUpdate(true)}>Vérifier de nouveau</Btn></div>}</div>
    {!!x.meta?.notes?.length && ['available', 'progress'].includes(x.state) && <div className="card mt"><div className="ch"><Icon n="Sparkle" s={18} /><span>Nouveautés</span></div><ul className="pts">{x.meta.notes.map((n, i) => <li key={i}>{n}</li>)}</ul></div>}
    <p className="foot">Les mises à jour viennent de github.com/{info.repo}. Android vérifie qu’elles portent la même signature que ton app, et tes données restent en place.{!isNative && ' (Aperçu navigateur)'}{!st.settings.autoUpdate && ' La vérification automatique est coupée.'}</p></Page>;
}
export { toast };
