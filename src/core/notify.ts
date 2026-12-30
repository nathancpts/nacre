// Programme des notifications : recalculé à chaque changement, puis confié au téléphone.
import { add2, at, iso, num, parts, plural, rel, short } from './notify-util.ts';
import { between, cap, stop } from './date.ts';
import { hormonal, renewal, scheme } from './contraception.ts';
import { outlooks, SKY } from './forecast.ts';
import type { Model } from './model.ts';
import { pregInfo, VISITS, visitDates } from './pregnancy.ts';
import { stockNeed } from './planner.ts';
import { padOf } from '../data/catalog.ts';
import { week } from '../data/weeks.ts';
import type { State } from './types.ts';

/** cancel : « groupe:heures » retire ou reporte ce groupe sur cette durée. again : relance un modèle (voir templates) sans ouvrir l'app. */
export interface Action { label: string; event?: object; open?: string; snooze?: number; cancel?: string[]; again?: string; done?: string }
/** Jours d'un cycle fixe (plaquette, patch) : du jour from au jour to exclu, sur len jours à partir de start. */
export interface Rule { start: number; len: number; from: number; to: number }
export interface Note { id: number; at: number; title: string; body: string; pub: string; ch: 'cycle' | 'rappels' | 'minuteur' | 'doux' | 'app'; group: string; open: string; actions?: Action[]; daily?: string; rule?: Rule; until?: number; ttl?: number }
export type Template = Omit<Note, 'at'> & { in: number };
export const inRule = (r: Rule, d: number) => { const k = (((d - r.start) % r.len) + r.len) % r.len; return k >= r.from && k < r.to; };
/** Même rappel, même numéro : un nouveau calcul ne mélange jamais deux notifications. */
const idOf = (k: string) => { let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); return 1000 + ((h >>> 0) % 900000); };

/** Titre discret affiché quand la personne ne veut rien laisser deviner. */
const DISCREET: Record<string, string> = { cycle: 'Un rappel pour toi', rappels: 'C’est l’heure', minuteur: 'Minuteur', doux: 'Petit message', app: 'Information' };

export function plan(st: State, m: Model, now: number): Note[] {
  const n = st.settings.notif, out: Note[] = [], T = m.today;
  const push = (d: number, time: string, group: string, title: string, body: string, x: Partial<Note> = {}) => {
    const when = at(d, time);
    if (when > now && d - T <= 75) out.push({ id: idOf(`${group}|${iso(d)}|${time}|${title}`), at: when, title, body, pub: '', ch: 'cycle', group, open: 'home', ...x });
  };
  /** Rappel sans limite de durée : le téléphone calcule seul les jours suivants, même si l'app n'est jamais rouverte. */
  const daily = (time: string, group: string, title: string, body: string, x: Partial<Note> = {}, done = false) => {
    let d = T; if (done || at(d, time) <= now) d++;
    if (x.rule) for (let i = 0; i < 400 && !inRule(x.rule, d); i++) d++;
    out.push({ id: idOf(`${group}|${time}|${title}`), at: at(d, time), daily: time, title, body, pub: '', ch: 'doux', group, open: 'log', ...x });
  };
  const iso0 = (d: number) => iso(d);

  if ((m.mode === 'cycle' || m.mode === 'post') && m.next) {
    m.starts.slice(0, 3).forEach((s, i) => {
      const w = i === 0 ? ` (entre le ${short(m.next!.lo)} et le ${short(m.next!.hi)})` : '';
      if (n.soon) push(s - n.soonDays, '09:10', 'soon', `Règles ${rel(s, s - n.soonDays)}`, `Elles sont prévues le ${short(s)}${w}. Pense à tes protections.`, { open: 'calendar' });
      if (n.arrival) push(s, '08:40', 'arrival', 'Tes règles sont arrivées ?', 'Réponds ici, sans ouvrir l’app.', { ttl: 14 * 3600000, actions: [
        { label: 'Oui', event: { type: 'period', d: iso0(s) }, cancel: ['late:300', 'arrival:300', 'soon:300'], done: 'C’est noté' }, { label: 'Pas encore', event: { type: 'notyet', d: iso0(s) }, done: 'D’accord, je recalcule' }] });
      if (n.pms) push(s - 6, '10:20', 'pms', 'Tes jours sensibles approchent', 'Allège ton agenda si tu peux. Ta météo du cycle est à jour.', { open: 'weather' });
      if (m.fertility && i < 3) {
        const o = i === 0 && m.ovu ? m.ovu.d : s - Math.round(m.luteal);
        if (n.fertile) push(o - 5, '09:30', 'fertile', st.profile.goal === 'conceive' ? 'Ta fenêtre fertile s’ouvre' : 'Jours fertiles à partir d’aujourd’hui', stop(`Ovulation estimée le ${short(o)}`), { open: 'calendar' });
        if (n.ovulation) push(o, '09:30', 'fertile', 'Ovulation estimée aujourd’hui', st.profile.goal === 'conceive' ? 'Les deux jours d’avant et aujourd’hui sont les plus favorables.' : 'Note tes glaires ou un test pour affiner les prévisions.', { open: 'log' });
      }
    });
    if (n.late) {
      const s = m.starts[0], base = m.late > 0 ? T : s;
      push(base + (m.late > 0 ? 1 : 3), '09:20', 'late', 'Pas encore de règles ?', 'L’app peut t’aider à comprendre ce retard.', { open: 'late', actions: [{ label: 'Elles sont là', event: { type: 'period', d: iso0(base + (m.late > 0 ? 1 : 3)) }, cancel: ['late:300', 'arrival:300'], done: 'C’est noté' }, { label: 'Comprendre', open: 'late' }] });
    }
    if (n.weather) for (const o of outlooks(st, m, 9)) if (o.mine && (o.sky === 'storm' || o.sky === 'rain') && o.d > T) { push(o.d - 1, '19:10', 'weather', `Demain : ${SKY[o.sky].l.toLowerCase()}`, o.top.length ? `D’après tes cycles : ${o.top.slice(0, 2).map(x => x.s.short).join(', ')}. ${SKY[o.sky].say}.` : SKY[o.sky].say, { open: 'weather', ch: 'doux' }); }
    if (n.recap && m.cur?.onPeriod === false && m.starts[0]) push(m.starts[0] + 2, '18:40', 'recap', 'Ton bilan de cycle est prêt', 'Ce que ce cycle raconte, en une minute.', { open: 'recap', ch: 'doux' });
    if (n.stock) { const low = stockNeed(st, m).filter(x => x.have < x.need); if (low.length && m.starts[0]) push(Math.max(T + 1, m.starts[0] - 4), '17:30', 'stock', 'Il va te manquer des protections', low.map(x => `${padOf(x.k).pl} : ${x.have} en stock, environ ${x.need} à prévoir`).join('. '), { open: 'stock', ch: 'doux' }); }
  }
  if (n.capsules && m.cur) for (const c of st.capsules) {
    const base = c.from === 'start' ? [m.cur.s, ...m.starts] : m.starts;
    base.slice(0, 3).forEach(s => push(c.from === 'start' ? s + c.day - 1 : s - c.day, '18:00', 'capsule', 'Un message de toi à toi', c.text, { open: 'capsules', ch: 'doux' }));
  }

  // Contraception
  const c = st.contra;
  if (n.pill && c.method === 'pill' && c.time) {
    const s = scheme(c), len = s ? s.on + s.off : 28, rule = (from: number, to: number) => (s && c.start ? { rule: { start: num(c.start), len, from, to } } : {}), on = rule(0, s?.on ?? 28), done = (st.logs[iso(T)]?.sel.contra ?? []).some(x => x.startsWith('pill_'));
    const act: Action[] = [{ label: 'Prise', event: { type: 'pill' }, cancel: ['pill:0', 'pill2:12'], done: 'C’est noté' }, { label: 'Dans 10 min', snooze: 10, done: 'Je te le rappelle dans 10 minutes' }];
    daily(c.time, 'pill', 'C’est l’heure de ta pilule', 'Touche « Prise » pour la noter.', { ch: 'rappels', actions: act, ...on }, done);
    const late = add2(c.time, 90);
    if (late > c.time) daily(late, 'pill2', 'Pilule prise ?', 'Tu ne l’as pas encore notée.', { ch: 'rappels', open: 'pill', actions: [act[0], { label: 'Oubliée', open: 'pill' }], ...on }, done);
    if (s && c.start && s.off) daily('19:00', 'pack', 'Nouvelle plaquette demain', 'Prépare-la dès ce soir.', { ch: 'rappels', open: 'contraception', ...rule(len - 1, len) });
  }
  if (n.pill && (c.method === 'patch' || c.method === 'ring') && c.start) {
    const what = c.method === 'patch' ? 'patch' : 'anneau', start = num(c.start), day = (k: number, title: string, body: string) => daily('09:00', 'pill', title, body, { ch: 'rappels', rule: { start, len: 28, from: k, to: k + 1 } }, k === 0 && start === T);
    if (c.method === 'patch') { day(7, 'Change ton patch', '2e patch du cycle.'); day(14, 'Change ton patch, le dernier du cycle', '3e patch du cycle.'); }
    day(21, `Retire ton ${what}`, 'Pause de 7 jours.'); day(0, `Pose un nouveau ${what}`, 'Même jour, même heure que d’habitude.');
  }
  const r = renewal(c);
  if (n.pill && r) for (const [k, t] of [[60, 'dans 2 mois'], [14, 'dans 2 semaines'], [0, 'aujourd’hui']] as [number, string][]) if (c.method !== 'shot' || k <= 14) push(r.d - k, '10:00', 'renew', r.what, `À prévoir ${t}. Prends rendez-vous.`, { ch: 'rappels', open: 'contraception' });

  // Traitements
  if (n.meds) for (const md of st.meds) for (const time of md.times)
    daily(time, 'med-' + md.id, `${md.name}${md.dose ? ', ' + md.dose : ''}`, 'Touche « Pris » pour le noter.', { ch: 'rappels', open: 'meds', actions: [{ label: 'Pris', event: { type: 'med', id: md.id, time }, cancel: [`med-${md.id}:0`], done: 'C’est noté' }, { label: 'Dans 10 min', snooze: 10, done: 'Je te le rappelle dans 10 minutes' }] }, !!st.logs[iso(T)]?.meds?.includes(`${md.id}@${time}`));

  // Habitudes : rappels quotidiens
  if (n.log) daily(n.logAt, 'log', 'Et toi, aujourd’hui ?', 'Dix secondes pour noter ta journée.');
  if (n.temp && !hormonal(c) && m.mode === 'cycle') daily(n.tempAt, 'temp', 'Prends ta température', 'Avant de te lever, chaque jour à la même heure.', { ch: 'rappels', open: 'temp' });
  if (n.water) for (const t of ['10:30', '13:30', '16:30']) daily(t, 'water', 'Un verre d’eau ?', '', { open: 'home', actions: [{ label: 'Bu', event: { type: 'water' }, done: 'Un verre de plus' }] });

  // Rendez-vous
  if (n.appts) for (const a of st.agenda) {
    const d = num(a.d);
    if (a.k === 'rdv') { push(d - 1, '18:15', 'agenda', `Demain : ${a.title}`, a.time ? `À ${a.time}. Ton dossier est prêt dans l’app.` : 'Ton dossier est prêt dans l’app.', { open: 'dossier' }); if (a.time) push(d, add2(a.time, -90), 'agenda', a.title, `À ${a.time}.`, { open: 'dossier' }); }
    else if (a.k === 'voyage') push(d - 3, '18:15', 'agenda', `${a.title} dans 3 jours`, 'Ta valise de protections est calculée.', { open: 'valise' });
  }

  // Grossesse
  if (m.mode === 'pregnant' && st.pregnancy) {
    const info = pregInfo(st.pregnancy, T, st.settings.term), start = info.start;
    if (n.pregWeek) for (let w = info.sa + 1; w <= Math.min(41, info.sa + 8); w++) push(start + w * 7, '09:00', 'preg', `${w} SA aujourd’hui`, `Bébé fait la taille d’${week(w).like.replace(/^une? /, x => (x === 'une ' ? 'une ' : 'un '))}. ${week(w).baby}`, { open: 'home' });
    if (n.checkups) for (const v of VISITS) { const { a } = visitDates(v, start); if (!st.checks.visits?.includes(v.id)) push(a - 14, '10:15', 'preg', `À prévoir : ${v.l.toLowerCase()}`, stop(cap(between(a, visitDates(v, start).b))), { open: 'visits' }); }
  }
  // Dépistages
  if (n.checkups && m.mode !== 'pregnant' && m.cur && !hormonal(c)) push((m.starts[0] ?? T) + 8, '18:20', 'check', 'Le bon moment pour vérifier tes seins', 'Juste après les règles, ils sont plus souples. Deux minutes devant le miroir.', { ch: 'doux', open: 'home' });

  // Minuteurs en cours
  if (st.wear) for (const x of wearNotes(st)) { const { in: w, ...o } = x, t = st.wear.at + w; if (t > now) out.push({ ...o, at: t }); }
  for (const x of st.remedies) if (x.after === undefined) { const t = x.at + 45 * 60000; if (t > now) out.push({ id: idOf('remedy|' + x.id), at: t, title: 'Et maintenant, ça va mieux ?', body: `Tu étais à ${x.before} sur 10 il y a 45 minutes.`, pub: '', ch: 'minuteur', group: 'remedy', open: 'remedy', actions: [{ label: 'Mieux', event: { type: 'remedy', id: x.id, after: Math.max(0, x.before - 3) }, done: 'C’est noté' }, { label: 'Pareil', event: { type: 'remedy', id: x.id, after: x.before }, done: 'C’est noté' }] }); }

  return out.sort((a, b) => a.at - b.at).slice(0, 220).map(veil(st));
}

/** Les deux rappels d'une protection : deux heures avant la limite, puis à la limite. */
function wearNotes(st: State): Template[] {
  const w = st.wear!, p = padOf(w.k), base = { pub: '', ch: 'minuteur' as const, group: 'wear', open: 'timer', actions: [{ label: 'Changé', event: { type: 'changed' }, cancel: ['wear:72'], again: 'wear', done: 'Minuteur relancé' }] }, l: Template[] = [];
  if (p.inside) l.push({ ...base, id: idOf('wear|avant'), in: Math.max(1, w.h - 2) * 3600000, title: 'Pense à changer', body: `Ton ${p.l.toLowerCase()} est en place depuis ${w.h - 2} h.` });
  l.push({ ...base, id: idOf('wear|limite'), in: w.h * 3600000, title: p.inside ? 'Change maintenant' : 'Pense à changer', body: p.inside ? `${w.h} h : c’est la durée maximale. Fièvre ou malaise ? Retire-la et appelle le 15.` : `${w.h} h de port.` });
  return l;
}
/** Modèles que le téléphone relance seul quand on répond depuis une notification, sans ouvrir l'app. */
export const templates = (st: State): Record<string, Template[]> => (st.wear ? { wear: wearNotes(st).map(veil(st)) } : {});

/** Discrétion : le titre visible ne laisse rien deviner. */
const veil = (st: State) => <N extends Pick<Note, 'title' | 'body' | 'pub' | 'ch' | 'actions'>>(x: N): N => {
  const D = st.settings.discreet, pub = D === 2 ? st.settings.code : DISCREET[x.ch];
  if (D === 0) return { ...x, pub };
  return { ...x, pub, title: D === 2 && x.ch === 'cycle' ? st.settings.code : DISCREET[x.ch], body: 'Ouvre pour voir.', actions: x.actions?.map(a => ({ ...a, label: discreetLabel(a.label) })) };
};
const discreetLabel = (l: string) => ({ Prise: 'Fait', Pris: 'Fait', Changé: 'Fait', 'Elles sont là': 'Oui', Comprendre: 'Voir', Oubliée: 'Voir', Bu: 'Fait' })[l] ?? l;
export { parts, plural };
