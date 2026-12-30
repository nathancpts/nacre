// La grande phrase de l'accueil : ce qu'il faut savoir aujourd'hui, avec un ou deux mots en couleur.
import { plural, rel, short } from './date.ts';
import type { Outlook } from './forecast.ts';
import type { Model } from './model.ts';
import { pregInfo, saText } from './pregnancy.ts';
import type { State } from './types.ts';

export type Hue = 'rose' | 'blue' | 'green' | 'violet' | 'orange' | 'peach';
export type Seg = string | { h: Hue; t: string };

export function phrase(st: State, m: Model, w: Outlook | null): Seg[] {
  const R = (t: string): Seg => ({ h: 'rose', t }), T = m.today, i = m.info(T);
  if (m.mode === 'pregnant') { const p = pregInfo(st.pregnancy!, T, st.settings.term); return p.left > 0 ? ['Tu es à ', { h: 'peach', t: saText(p) }, ', encore ', R(plural(p.left, 'jour')), ' avant le terme.'] : ['Le terme est ', { h: 'peach', t: 'arrivé' }, '. Ta maternité te suit de près.']; }
  if (m.mode === 'empty' || !m.cur) return ['Note tes ', R('dernières règles'), ' pour lancer les prévisions.'];
  if (m.mode === 'hormonal') {
    const k = m.pack;
    if (k?.pause) return ['Semaine de pause, ', { h: 'violet', t: k.big.toLowerCase() }, `. ${k.text}.`];
    if (k) return [`${k.kicker} `, { h: 'violet', t: k.big }, `, ${k.text.toLowerCase()}.`];
    return ['Ta contraception ', { h: 'violet', t: 'fait son travail' }, '. Les saignements restent imprévisibles.'];
  }
  if (m.cur.onPeriod) { const left = m.rp[m.rp.length - 1].e - T; return left > 0 ? [`Jour ${m.cur.day} de tes règles, encore `, R(plural(left, 'jour')), ' environ.'] : ['Sans doute le ', R('dernier jour'), ' de tes règles.']; }
  const n = m.next!;
  if (m.late > 0) return ['Tes règles ont ', { h: 'orange', t: plural(m.late, 'jour') }, m.lateOut ? ' de retard, plus que d’habitude.' : ' de retard, dans ta marge habituelle.'];
  if (m.fertility && i.ovu) return ['Ovulation ', { h: 'violet', t: 'aujourd’hui' }, st.profile.goal === 'avoid' ? ', risque de grossesse au plus haut.' : ', ta fertilité est au plus haut.'];
  if (m.fertility && i.fertile && m.ovu) return ['Tu es en ', { h: 'green', t: 'période fertile' }, ', ovulation ', { h: 'violet', t: rel(m.ovu.d, T) }, '.'];
  if (n.days <= 0) return ['Tes règles sont attendues ', R('aujourd’hui'), '.'];
  const a: Seg[] = n.days === 1 ? ['Tes règles arrivent ', R('demain')] : n.days > 45 ? ['Prochaines règles vers le ', R(short(n.mode).replace(/\.$/, ''))] : ['Tes règles arrivent dans ', R(plural(n.days, 'jour'))];
  if (w && (w.sky === 'storm' || w.sky === 'rain')) return [...a, ', prévois du ', { h: 'orange', t: 'calme' }, '.'];
  if (w && w.sky === 'sun') return [...a, ', profite de ton ', { h: 'blue', t: 'énergie' }, '.'];
  return [...a, '.'];
}
