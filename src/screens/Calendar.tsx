import { useRef, useState } from 'react';
import { between, cap, DAYS_1, daysIn, fromYMD, iso, MONTHS, MONTHS_S, num, parts, plural, short } from '../core/date.ts';
import { periodToggle, useModel, useStore } from '../store.ts';
import { native } from '../native/bridge.ts';
import { Pearl } from '../ui/bits.tsx';
import { Btn, H2, Icon, Page, Seg, cx, vars } from '../ui/kit.tsx';
import { go, openSheet } from '../ui/nav.ts';
import { DayPanel } from './Log.tsx';
import { filled } from '../core/signs.ts';
import { label } from '../data/catalog.ts';
import { Face, MOOD, moodOf, Perle, TONE } from '../ui/perle.tsx';

export function Calendar() {
  const st = useStore(), m = useModel(), T = m.today, p0 = parts(T);
  const [ym, setYM] = useState([p0.y, p0.m]), [sel, setSel] = useState(T), [edit, setEdit] = useState(false), [view, setView] = useState<'m' | 'h' | 'y'>('m');
  const [y, mo] = ym, first = fromYMD(y, mo, 1), lead = (parts(first).w + 6) % 7, n = daysIn(y, mo), x0 = useRef(0);
  const shift = (k: number) => { native.haptic('light'); const t = mo + k; setYM([y + Math.floor(t / 12), ((t % 12) + 12) % 12]); };
  const preg = m.mode === 'pregnant';
  const Leg = ({ c, l, guess }: { c: string; l: string; guess?: boolean }) => <span className="small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><i className={cx('pearl', guess ? 'guess' : c)} style={{ width: 14, height: 14, display: 'block', ...vars({ '--g': 'var(--period)' }) }} />{l}</span>;
  return (
    <Page title="Agenda" tab wash right={<button className="ib" aria-label="Ajouter un rendez-vous" onClick={() => openSheet('agenda', { d: sel })}><Icon n="CalendarPlus" s={24} /></button>}>
      <Seg v={view} set={setView} o={[['m', 'Cycle'], ['h', 'Humeur'], ['y', '12 mois']]} />
      {view !== 'y' ? <>
        <div className="card mt" onPointerDown={e => { x0.current = e.clientX; }} onPointerUp={e => { const dx = e.clientX - x0.current; if (Math.abs(dx) > 60) shift(dx < 0 ? 1 : -1); }}>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}><strong style={{ flex: 1, fontSize: 19, letterSpacing: '-.02em' }}>{cap(MONTHS[mo])} {y}</strong>
            {(y !== p0.y || mo !== p0.m) && <button className="link small" style={{ padding: '6px 10px' }} onClick={() => { setYM([p0.y, p0.m]); setSel(T); }}>Aujourd’hui</button>}
            <button aria-label="Mois précédent" style={{ padding: 9 }} onClick={() => shift(-1)}><Icon n="CaretLeft" s={19} /></button><button aria-label="Mois suivant" style={{ padding: 9 }} onClick={() => shift(1)}><Icon n="CaretRight" s={19} /></button></div>
          <div className="cal">{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i}>{d}</span>)}{Array.from({ length: lead }, (_, i) => <i key={'b' + i} style={{ background: 'none' }} />)}
            {Array.from({ length: n }, (_, i) => { const d = first + i, l = st.logs[iso(d)], ag = st.agenda.some(a => num(a.d) <= d && num(a.end ?? a.d) >= d); return (
              <button key={d} className={cx(d === T && 'now', d === sel && !edit && d !== T && 'pick')} aria-label={`${i + 1} ${MONTHS[mo]}`} onClick={() => { native.haptic('tick'); if (edit) { if (d <= T + 1) periodToggle(d); } else setSel(d); }}>{view === 'h' && !edit ? <span className="f">{moodOf(l) ? <><Face id={moodOf(l)!} size={40} /><b>{i + 1}</b></> : <span className="off">{i + 1}</span>}</span> : <Pearl m={m} d={d}>{i + 1}</Pearl>}<span className="dots">{view === 'm' && !edit && filled(l) && <i />}{!edit && ag && <i style={{ background: 'var(--c-health)' }} />}{!edit && l?.sel.sex?.some(s => s !== 'none' && s !== 'low' && s !== 'high') && <i style={{ background: 'var(--c-love)' }} />}</span></button>); })}</div>
          {view === 'm' && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px', marginTop: 12 }}><Leg c="period" l="Règles" /><Leg c="period" l="Prévues" guess />{m.fertility && <><Leg c="fertile" l="Fertile" /><Leg c="ovulation" l="Ovulation" /></>}</div>}
        </div>
        {view === 'h' && <MoodMonth a={first} n={n} name={MONTHS[mo]} />}
        {edit ? <div className="mt"><p className="small muted center" style={{ marginBottom: 10 }}>Touche chaque jour de règles pour l’ajouter ou l’enlever.</p><Btn k="period" on={() => setEdit(false)}>Terminé</Btn></div>
          : <><div className="mt">{!preg && <Btn k="card-b" ic="Drop" on={() => setEdit(true)}>Modifier mes règles</Btn>}</div><H2>{sel === T ? 'Aujourd’hui' : short(sel)}</H2><DayPanel d={sel} /></>}
        {m.starts.length > 0 && !edit && <><H2>Prochaines règles</H2><div className="list">{m.starts.slice(0, 6).map((s, i) => <button key={s} className="row tap" onClick={() => { const q = parts(s); setYM([q.y, q.m]); setSel(s); }}><span className="t">{cap(['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][parts(s).w])} {short(s)}<small>{i === 0 && m.next ? cap(between(m.next.lo, m.next.hi)) : m.fertility ? `Ovulation vers le ${short(s - Math.round(m.luteal))}` : ''}</small></span><span className="v">{plural(s - T, 'jour')}</span></button>)}</div></>}
      </> : <Year m={m} y0={T} pick={(yy, mm) => { setYM([yy, mm]); setView('m'); }} />}
      <H2 act="Ouvrir" on={() => go('moment')}>Et si on choisissait la date ?</H2><p className="lead" style={{ marginBottom: 0 }}>Le bon moment cherche pour toi les jours sans règles, ou ceux où tu te sens le mieux.</p>
    </Page>
  );
}

/** Résumé du mois : l'émotion qui domine, en grand. */
function MoodMonth({ a, n, name }: { a: number; n: number; name: string }) {
  const st = useStore(), c = new Map<string, number>(); let days = 0;
  for (let d = a; d < a + n; d++) { const x = moodOf(st.logs[iso(d)]); if (x) { days++; c.set(x, (c.get(x) ?? 0) + 1); } }
  const top = [...c].sort((x, y) => y[1] - x[1]);
  if (days < 3) return <button className="alert mt" onClick={() => openSheet('log', { cat: 'mood' })}><Face id="happy" size={46} /><div><strong>Un visage par jour</strong><p>Note ton émotion du jour et ton mois se remplit de couleurs.</p></div></button>;
  const [k, v] = top[0], f = MOOD[k];
  return <div className="moodm" style={{ background: `linear-gradient(120deg, ${TONE[f.t][2]}, ${TONE[f.t][3]})` }}><small>En {name}, tu t’es surtout sentie</small><strong>{label('mood', k)}</strong><p>{plural(v, 'jour')} sur {days} notés{top[1] ? `, puis ${label('mood', top[1][0]).toLowerCase()}` : ''}</p><Perle kind={['green', 'blue'].includes(f.t) ? 'fleur' : ['orange', 'violet', 'night', 'grey'].includes(f.t) ? 'nuage' : 'perle'} tone={f.t} eyes={f.e} mouth={f.m} size={158} shadow={false} /></div>;
}

function Year({ m, y0, pick }: { m: ReturnType<typeof useModel>; y0: number; pick: (y: number, m: number) => void }) {
  const p = parts(y0), months = Array.from({ length: 12 }, (_, i) => { const t = p.m - 5 + i; return [p.y + Math.floor(t / 12), ((t % 12) + 12) % 12]; });
  return <><div className="grid2 mt">{months.map(([y, mo]) => { const a = fromYMD(y, mo, 1), lead = (parts(a).w + 6) % 7, n = daysIn(y, mo); return (
    <button key={`${y}-${mo}`} className="card" style={{ padding: 12, marginTop: 0 }} onClick={() => pick(y, mo)}><strong style={{ fontSize: 14, color: y === p.y && mo === p.m ? 'var(--tint)' : undefined }}>{cap(MONTHS_S[mo])} {y}</strong>
      <svg viewBox="0 0 140 122" width="100%" style={{ marginTop: 8, display: 'block' }} aria-hidden="true">{Array.from({ length: n }, (_, i) => { const d = a + i, k = lead + i, q = m.info(d), x = 10 + (k % 7) * 20, yy = 10 + Math.floor(k / 7) * 20.5; const c = q.real ? 'var(--period)' : q.pred ? 'var(--period)' : m.fertility && q.ovu ? 'var(--ovu)' : m.fertility && q.fertile ? 'var(--fertile)' : 'var(--fill)'; return <g key={d}><circle cx={x} cy={yy} r={7.2} fill={c} opacity={q.pred && !q.real ? 0.4 : q.fertile && d > y0 && !q.real ? 0.6 : 1} />{d === y0 && <circle cx={x} cy={yy} r={9.4} fill="none" stroke="var(--ink)" strokeWidth={1.8} />}</g>; })}</svg></button>); })}</div>
    <p className="foot">Plus une prévision est lointaine, plus elle est incertaine : l’écart s’ajoute à chaque cycle.</p></>;
}
export { DAYS_1 };
