// La grande phrase de l'accueil : la seule chose à savoir aujourd'hui.
import { scheme } from './contraception.ts';
import { num, plural, rel, short } from './date.ts';
import type { Model } from './model.ts';
import { pregInfo } from './pregnancy.ts';
import type { State } from './types.ts';

export function phrase(st: State, m: Model): string {
  const T = m.today, i = m.info(T);
  if (m.mode === 'pregnant') { const p = pregInfo(st.pregnancy!, T, st.settings.term); return p.left > 0 ? `Encore ${plural(p.left, 'jour')} avant le terme` : 'Le terme est arrivé'; }
  if (m.mode === 'post' && !m.next && st.pregnancy?.born) { const n = T - num(st.pregnancy.born); return n < 1 ? 'Bienvenue à bébé' : n < 14 ? `Bébé a ${plural(n, 'jour')}` : n < 61 ? `Bébé a ${plural(Math.floor(n / 7), 'semaine')}` : `Bébé a ${Math.floor(n / 30.4)} mois`; }
  if (m.mode === 'empty' || !m.cur) return 'Quand ont commencé tes dernières règles ?';
  if (m.mode === 'hormonal') {
    const k = m.pack;
    if (m.cur.onPeriod && !k?.pause) return `Jour ${m.cur.day} de saignements`;
    if (k?.pause) return `Semaine de pause, ${k.text.charAt(0).toLowerCase()}${k.text.slice(1)}`;
    if (k) return k.text;
    return scheme(st.contra) && !st.contra.start ? (st.contra.method === 'pill' ? 'Quand as-⁠tu commencé ta plaquette ?' : 'Quand as-⁠tu posé ta contraception ?') : 'Ton suivi sous contraception';
  }
  if (m.cur.onPeriod) { const left = m.rp[m.rp.length - 1].e - T; return left > 0 ? `Jour ${m.cur.day} de tes règles, encore ${plural(left, 'jour')} environ` : 'Sans doute le dernier jour de tes règles'; }
  const n = m.next!;
  if (m.late > 0) return `Tes règles ont ${plural(m.late, 'jour')} de retard`;
  if (m.fertility && i.ovu) return 'Ovulation aujourd’hui, fertilité au plus haut';
  if (m.fertility && i.fertile && m.ovu) return `Période fertile, ovulation ${rel(m.ovu.d, T)}`;
  if (n.days <= 0) return 'Tes règles sont attendues aujourd’hui';
  return n.days === 1 ? 'Tes règles arrivent demain' : n.days > 45 ? `Prochaines règles vers le ${short(n.mode)}` : `Tes règles arrivent dans ${plural(n.days, 'jour')}`;
}
