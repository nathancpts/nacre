// Signaux d'attention : contre-indications, interactions, signes qui demandent un avis.
import { iso, num, plural, short } from './date.ts';
import { has } from './cycles.ts';
import { hormonal, isCombined } from './contraception.ts';
import type { Model } from './model.ts';
import { ageOf } from './predict.ts';
import { pregInfo } from './pregnancy.ts';
import { dayScore } from './health.ts';
import { med, type Flag } from '../data/meds.ts';
import { padOf } from '../data/catalog.ts';
import type { DayLog, State } from './types.ts';

export type Level = 'urgent' | 'soon' | 'info';
export interface Alert { id: string; level: Level; title: string; text: string; go?: string; call?: { l: string; tel: string }; src?: [string, string] }

const CONTRA_SRC: [string, string] = ['HAS : contraception hormonale', 'https://has-sante.fr/jcms/c_1720982/fr/contraception-hormonale-orale-dispensation-en-officine'];

export function alerts(st: State, m: Model): Alert[] {
  const out: Alert[] = [], p = st.profile, T = m.today, age = ageOf(p);
  const add = (id: string, level: Level, title: string, text: string, x: Partial<Alert> = {}) => out.push({ id, level, title, text, ...x });
  const recent = (n: number, f: (l: DayLog) => boolean) => { for (let d = T; d > T - n; d--) { const l = st.logs[iso(d)]; if (l && f(l)) return d; } return null; };
  const cond = (...c: string[]) => c.some(x => p.conditions.includes(x));
  const flags = new Map<Flag, string>();
  for (const x of st.meds) for (const f of med(x.kb)?.flags ?? []) if (!flags.has(f)) flags.set(f, x.name);
  const F = (f: Flag) => flags.get(f);
  const preg = m.mode === 'pregnant', sa = preg ? pregInfo(st.pregnancy!, T, st.settings.term).sa : 0;
  const c = st.contra, comb = isCombined(c);

  /* --- Tout de suite --- */
  if (recent(3, l => has(l, 'mood', 'dark')) !== null) add('dark', 'urgent', 'Tu n’as pas à porter ça seule', 'Tu as noté des idées noires. Au 3114, quelqu’un t’écoute gratuitement, jour et nuit. En danger immédiat, appelle le 15.', { call: { l: 'Appeler le 3114', tel: '3114' }, go: 'emotions' });
  if (preg) {
    const b = recent(2, l => has(l, 'baby', 'less'));
    if (b !== null) add('move', 'urgent', 'Bébé bouge moins', 'Une baisse nette des mouvements se vérifie tout de suite. Appelle ta maternité maintenant, même la nuit.', {});
    const s = recent(2, l => has(l, 'preg', 'bleeding', 'fluid', 'vision', 'bighead', 'ribs') || (sa < 37 && has(l, 'preg', 'regular')) || has(l, 'illness', 'fever'));
    if (s !== null) add('pregsign', 'urgent', 'Appelle ta maternité', 'Saignement, perte de liquide, fièvre, mal de tête violent, vue trouble, douleur sous les côtes ou contractions régulières avant 37 SA : ces signes se vérifient sans attendre.', { call: { l: 'Appeler le 15', tel: '15' } });
    if (recent(4, l => has(l, 'preg', 'itchhands')) !== null) add('itch', 'soon', 'Mains et pieds qui grattent', 'Au 3e trimestre, ça peut venir du foie. Une prise de sang permet de vérifier : appelle ta sage-femme aujourd’hui.');
    const ns = recent(3, l => has(l, 'care', 'ibuprofen', 'aspirin')) !== null || F('nsaid');
    if (ns && sa >= 24) add('nsaidpreg', 'urgent', 'Stop aux anti-inflammatoires', 'Ibuprofène, aspirine et tous les anti-inflammatoires sont interdits à partir de 24 SA. Appelle ta sage-femme ou ton médecin. Une aspirine à petite dose prescrite ne s’arrête pas seule.', { go: 'article:ains-grossesse' });
    else if (ns) add('nsaidpreg', 'soon', 'Anti-inflammatoire et grossesse', 'Avant 24 SA, seulement si un médecin l’a jugé indispensable. Préfère le paracétamol.', { go: 'article:ains-grossesse' });
  }
  const uti = recent(4, l => has(l, 'illness', 'uti') || (has(l, 'urine', 'burn') && has(l, 'urine', 'often', 'urgent')) || has(l, 'urine', 'blood'));
  if (uti !== null) {
    const bad = recent(4, l => has(l, 'illness', 'fever') || (l.num.temp ?? 0) >= 38) !== null || preg || cond('kidney');
    if (bad) add('uti', 'urgent', 'Infection urinaire à voir aujourd’hui', preg ? 'Enceinte, une infection urinaire se traite vite, même sans fièvre.' : 'Avec de la fièvre, l’infection peut toucher les reins. Consulte aujourd’hui ou appelle le 15.', { go: 'infection' });
    else add('uti', 'soon', 'Ça ressemble à une cystite', age !== undefined && (age < 16 || age > 65) ? 'Prends rendez-vous rapidement avec un médecin ou une sage-femme.' : 'Sans fièvre, une pharmacie peut tester tes urines et te donner le traitement sans ordonnance.', { go: 'infection' });
  }
  const tss = recent(2, l => has(l, 'illness', 'fever') || (l.num.temp ?? 0) >= 38.5);
  if (tss !== null && (m.cur?.onPeriod || st.wear) && recent(3, l => (l.pads ?? []).some(x => padOf(x.k).inside)) !== null)
    add('tss', 'urgent', 'Fièvre et protection interne', 'Retire ton tampon ou ta coupe. Fièvre au-dessus de 39 °C, malaise, vomissements ou plaques rouges : appelle le 15 et dis que tu en portais.', { call: { l: 'Appeler le 15', tel: '15' }, go: 'article:choc-toxique' });
  const heavy = recent(2, l => dayScore(l) >= 70 || (l.pads ?? []).filter(x => x.s === 3).length >= 8);
  if (heavy !== null) add('hemo', 'soon', 'Saignement très abondant', 'Si tu remplis une protection par heure, consulte aujourd’hui. Vertige, malaise ou pâleur : appelle le 15.', { call: { l: 'Appeler le 15', tel: '15' } });

  /* --- Contraception et terrain --- */
  const aura = cond('aura') || recent(365, l => has(l, 'pain', 'aura')) !== null;
  if (comb) {
    const why = aura ? 'migraine avec aura' : cond('clot', 'heart') ? 'antécédent de caillot ou de maladie du cœur' : cond('breastca') ? 'cancer du sein' : cond('hta') ? 'hypertension' : p.smoker === 'daily' && (age ?? 0) >= 35 ? 'tabac après 35 ans' : cond('liver') ? 'maladie du foie' : null;
    if (why) add('estro', 'soon', 'Ta contraception est à revoir vite', `Œstrogènes et ${why} ne vont pas ensemble : le risque d’AVC ou de caillot augmente. Appelle ton médecin ou ta sage-femme cette semaine. D’ici là, garde un préservatif sous la main pour ne pas rester sans protection.`, { go: 'contraception', src: CONTRA_SRC });
    else if (p.smoker && p.smoker !== 'no') add('smoke', 'info', 'Tabac et pilule', 'Le duo augmente le risque de caillot et d’AVC, surtout à partir de 35 ans. Tabac Info Service, au 39 89, t’accompagne gratuitement.', { go: 'contraception' });
    if (p.family.includes('f_clot')) add('famclot', 'info', 'Phlébite dans ta famille', 'Dis-le à la personne qui prescrit ta contraception : un bilan peut être utile.', { go: 'contraception' });
  }
  if (cond('breastca') && hormonal(c)) add('bcontra', 'soon', 'Contraception hormonale et cancer du sein', 'Toutes les hormones sont contre-indiquées. Le stérilet au cuivre et le préservatif restent possibles : parles-en à ton équipe.', { go: 'contraception' });
  if (cond('mening') && ['pill', 'shot', 'implant'].includes(c.method)) add('mening', 'soon', 'Méningiome et progestatifs', 'Plusieurs progestatifs te sont contre-indiqués. Vérifie le nom du tien avec ton médecin.', { go: 'article:progestatifs-meningiome' });
  if (F('inducer') && ['pill', 'patch', 'ring', 'implant'].includes(c.method)) add('inducer', 'soon', `${F('inducer')} affaiblit ta contraception`, 'Ce traitement accélère l’élimination des hormones. Ajoute un préservatif dès maintenant et demande une autre méthode, comme un stérilet.', { go: 'meds', src: CONTRA_SRC });
  if (F('estrogenlow') && comb) add('lamo', 'soon', `${F('estrogenlow')} et œstrogènes`, 'Ta contraception fait baisser ce médicament dans le sang, avec un risque de crise. Parles-en à ton neurologue avant tout changement.', { go: 'meds' });
  const tz = st.meds.find(x => /mounjaro|tirz/i.test(x.name));
  if (tz && c.method === 'pill') add('tirz', 'soon', 'Mounjaro et pilule', 'Ajoute un préservatif pendant 4 semaines après le début et après chaque hausse de dose.', { go: 'article:glp1-pilule' });
  if (c.method === 'iudc' && (cond('anemia', 'heavy') || (p.usualFlow ?? 0) >= 5)) add('cuivre', 'info', 'Stérilet au cuivre et règles abondantes', 'Il augmente souvent le flux. Surveille ton score de Higham et ta fatigue.', { go: 'contraception' });

  /* --- Traitements entre eux --- */
  const asp = recent(3, l => has(l, 'care', 'aspirin')) !== null, ibu = recent(3, l => has(l, 'care', 'ibuprofen')) !== null;
  if (F('anticoag') && (asp || ibu || F('nsaid'))) add('bleed', 'urgent', 'Risque de saignement', `${F('anticoag')} avec aspirine ou ibuprofène peut provoquer une hémorragie. Appelle ton médecin ou ton pharmacien maintenant.`, { go: 'meds' });
  else if (F('serotonin') && (asp || ibu)) add('ssri', 'info', 'Antidépresseur et anti-inflammatoire', 'Ensemble, ils augmentent un peu le risque de saignement. Le paracétamol est une meilleure option pour les règles, sinon demande à ton pharmacien.', { go: 'meds' });
  if (F('lithium') && ibu) add('lith', 'urgent', 'Lithium et ibuprofène', 'L’ibuprofène fait monter le lithium dans le sang. Appelle ton médecin ou ton pharmacien, et prends plutôt du paracétamol.', { go: 'meds' });
  if (asp && m.cur?.onPeriod && !F('aspirin')) add('aspi', 'info', 'Aspirine pendant les règles', 'Elle fluidifie le sang et peut augmenter le flux. Paracétamol ou ibuprofène conviennent mieux, sauf contre-indication.', { go: 'article:aspirine-regles' });
  if (F('thyroid') && (F('iron') || recent(5, l => has(l, 'suppl', 'iron')) !== null)) add('thyfer', 'info', 'Fer et thyroïde', 'Prends-les à au moins 2 heures d’écart, sinon le traitement passe mal.', { go: 'meds' });
  if ((preg || p.goal === 'conceive') && F('terato')) add('terato', preg ? 'urgent' : 'soon', `${F('terato')} et ${preg ? 'grossesse' : 'projet bébé'}`, `Ce traitement peut être dangereux pour le bébé. Appelle ton médecin ${preg ? 'aujourd’hui' : 'avant d’arrêter ta contraception'}, sans l’arrêter seule.`, { go: 'meds' });
  else if (preg && F('pregcheck')) add('pregmed', 'soon', 'Tes traitements pendant la grossesse', `Fais vérifier ${F('pregcheck')} par ton médecin. N’arrête rien de toi-même.`, { go: 'meds' });

  /* --- Corps --- */
  if (recent(30, l => has(l, 'breast', 'lump')) !== null) add('lump', 'soon', 'Une boule au sein se fait examiner', 'Le plus souvent, c’est bénin. Prends rendez-vous dans les prochains jours pour en être sûre.');
  else if (recent(20, l => has(l, 'breast', 'nipple')) !== null && !preg && m.mode !== 'post') add('nipple', 'soon', 'Écoulement du mamelon', 'Hors grossesse et allaitement, il se vérifie. Certains médicaments peuvent l’expliquer.', { go: 'meds' });
  const pos = recent(20, l => has(l, 'tests', 'pg_pos', 'pg_faint'));
  if (pos !== null && !preg) add('pos', 'soon', 'Ton test est positif', 'Pas d’anti-inflammatoire ni d’alcool, et rendez-vous avec une sage-femme ou un médecin, quel que soit ton choix. Tu peux passer en mode grossesse.', { go: 'pregstart' });
  if (p.goal === 'peri' && m.cycles.length >= 2) { const l = m.cycles[m.cycles.length - 2].len; if (l && l > 365) add('pmb', 'soon', 'Saignement après un an sans règles', 'Il se vérifie toujours, même s’il est léger. Prends rendez-vous.'); }
  const od = recent(4, l => has(l, 'discharge', 'odd') || has(l, 'vulva', 'smell'));
  if (od !== null && uti === null) add('odd', 'info', 'Des pertes inhabituelles', 'L’outil « Infection : m’orienter » t’aide à savoir si c’est une mycose, une vaginose ou autre chose.', { go: 'infection' });

  /* --- Cycle --- */
  if (m.mode === 'cycle' && m.lateOut && !preg) add('late', 'info', `${plural(m.late, 'jour')} de retard`, 'C’est au-delà de ta marge habituelle. L’app t’aide à comprendre et te dit quand faire un test.', { go: 'late' });
  const strong = m.rp.slice(-3).filter(r => { for (let d = r.s - 1; d <= r.e; d++) if ((st.logs[iso(d)]?.num.pain ?? 0) >= 7) return true; return false; }).length;
  if (strong >= 2) add('pain', 'soon', 'Tu as très mal, cycle après cycle', 'Une douleur à 7 ou plus qui revient mérite un bilan. Ton dossier de consultation est déjà rempli.', { go: 'dossier' });
  if (cond('anemia', 'heavy') && recent(10, l => has(l, 'energy', 'drained')) !== null) add('iron', 'info', 'Fatigue et règles abondantes', 'Demande un dosage de la ferritine : le manque de fer passe souvent inaperçu.', { go: 'dossier' });
  if ((p.goal === 'conceive') && age !== undefined) {
    const since = Object.keys(st.logs).length ? T - num(Object.keys(st.logs).sort()[0]) : 0;
    if (since > (age >= 35 ? 183 : 365)) add('ttc', 'info', 'Un avis fertilité', `Après ${age >= 35 ? '6 mois' : 'un an'} d’essais, un premier bilan à deux est proposé.`, { go: 'dossier' });
    if (!F('nsaid') && !st.meds.some(x => x.kb === 'folic') && recent(20, l => has(l, 'suppl', 'folic')) === null) add('folic', 'info', 'Projet bébé : pense à la vitamine B9', '0,4 mg par jour, idéalement dès maintenant. Demande-la à ta sage-femme ou à ton médecin.', { go: 'meds' });
  }
  const nap = Object.values(st.logs).length;
  if (nap > 20 && st.contra.method === 'pill' && recent(35, l => has(l, 'contra', 'pill_miss')) !== null) { let k = 0; for (let d = T; d > T - 60; d--) if (has(st.logs[iso(d)], 'contra', 'pill_miss')) k++; if (k >= 3) add('miss', 'info', `${k} oublis en deux mois`, 'Une méthode sans prise quotidienne t’irait peut-être mieux.', { go: 'contraception' }); }

  const rank = { urgent: 0, soon: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}
export { short };
