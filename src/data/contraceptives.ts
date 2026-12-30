// Comparateur de contraceptions : efficacité, règles, risques, cancers.
// Efficacité : OMS, grossesses pour 100 femmes en un an, usage courant et usage parfait.
import type { Method } from '../core/types.ts';

export type Dir = 'up' | 'down' | 'none' | 'unknown';
export interface Contraceptive {
  id: Method; l: string; short: string; hormones: 'œstrogène + progestatif' | 'progestatif' | 'sans hormones';
  typical: number; perfect: number; lasts: string; flow: string; pain: string;
  plus: string[]; minus: string[]; danger: string[]; no: string[];
  cancer: { l: string; dir: Dir; t: string }[]; clot: [number, number] | null; src: [string, string][];
}
const EMA: [string, string] = ['Agence européenne du médicament : risque de phlébite', 'https://www.ema.europa.eu/en/news/prac-confirms-benefits-all-combined-hormonal-contraceptives-chcs-continue-outweigh-risks'];
const NCI: [string, string] = ['Institut national du cancer (États-Unis) : pilule et cancers', 'https://www.cancer.gov/about-cancer/causes-prevention/risk/hormones/oral-contraceptives-fact-sheet'];
const ANSM: [string, string] = ['ANSM : pilule contraceptive', 'https://ansm.sante.fr/dossiers-thematiques/contraception-hormonale/pilule-contraceptive'];
const MEN: [string, string] = ['ANSM : progestatifs et méningiome', 'https://ansm.sante.fr/actualites/progestatifs-et-risque-de-meningiomes-intracraniens-le-bmj-publie-une-etude-epidemiologique-francaise'];
const DES: [string, string] = ['ANSM : désogestrel, étonogestrel et méningiome', 'https://ansm.sante.fr/actualites/contraception-et-risque-de-meningiome-nouvelles-recommandations'];
const OMS: [string, string] = ['OMS : planification familiale', 'https://www.who.int/news-room/fact-sheets/detail/family-planning-contraception'];
const QS: [string, string] = ['QuestionSexualité (Santé publique France)', 'https://questionsexualite.fr'];

const COMBI_NO = ['Migraine avec aura', 'Tabac après 35 ans', 'Hypertension', 'Antécédent de phlébite, d’embolie, d’AVC ou d’infarctus', 'Cancer du sein', 'Les premières semaines après un accouchement', 'Certaines maladies du foie'];
const COMBI_CANCER: Contraceptive['cancer'] = [
  { l: 'Sein', dir: 'up', t: 'Environ +20 % pendant l’utilisation et juste après. Ce surrisque diminue après l’arrêt et n’est plus visible au bout de 10 ans environ.' },
  { l: 'Col de l’utérus', dir: 'up', t: 'Augmente avec la durée : +10 % avant 5 ans, +60 % entre 5 et 9 ans, doublé après 10 ans. Il baisse à l’arrêt. Vaccin HPV et dépistage le réduisent fortement.' },
  { l: 'Ovaire', dir: 'down', t: '30 à 50 % de risque en moins, et la protection dure jusqu’à 30 ans.' },
  { l: 'Endomètre', dir: 'down', t: 'Au moins 30 % de risque en moins, davantage avec la durée.' },
  { l: 'Côlon et rectum', dir: 'down', t: '15 à 20 % de risque en moins.' },
];
const PROG_BREAST = { l: 'Sein', dir: 'up' as Dir, t: 'Les études récentes trouvent un petit surrisque pendant l’utilisation, du même ordre que la pilule combinée.' };

export const CONTRACEPTIVES: Contraceptive[] = [
  { id: 'pill', l: 'Pilule combinée', short: 'Pilule', hormones: 'œstrogène + progestatif', typical: 7, perfect: 0.3, lasts: 'Chaque jour', flow: 'Plus légères et régulières', pain: 'Souvent soulagée',
    plus: ['Règles moins abondantes et moins douloureuses', 'Souvent moins d’acné', 'Protège contre les cancers de l’ovaire et de l’endomètre'], minus: ['À prendre chaque jour', 'Seins tendus, nausées ou humeur modifiée chez certaines'],
    danger: ['Phlébite et embolie : 5 à 12 femmes sur 10 000 par an selon le progestatif, contre 2 sans pilule. Le risque est plus faible avec le lévonorgestrel, et plus fort la première année.', 'AVC et infarctus : rares, mais le risque grimpe avec le tabac, l’hypertension ou la migraine avec aura.'],
    no: COMBI_NO, cancer: COMBI_CANCER, clot: [5, 12], src: [EMA, NCI, ANSM, OMS] },
  { id: 'patch', l: 'Patch', short: 'Patch', hormones: 'œstrogène + progestatif', typical: 7, perfect: 0.3, lasts: 'Chaque semaine', flow: 'Plus légères et régulières', pain: 'Souvent soulagée',
    plus: ['Un geste par semaine', 'Reste efficace en cas de vomissements'], minus: ['Visible', 'Irritations de la peau'], danger: ['Phlébite et embolie : 6 à 12 femmes sur 10 000 par an, contre 2 sans.'], no: COMBI_NO, cancer: COMBI_CANCER, clot: [6, 12], src: [EMA, NCI, OMS] },
  { id: 'ring', l: 'Anneau vaginal', short: 'Anneau', hormones: 'œstrogène + progestatif', typical: 7, perfect: 0.3, lasts: '3 semaines', flow: 'Plus légères et régulières', pain: 'Souvent soulagée',
    plus: ['Un geste par mois', 'Reste efficace en cas de vomissements'], minus: ['À poser et retirer soi-même', 'Peut se déplacer'], danger: ['Phlébite et embolie : 6 à 12 femmes sur 10 000 par an, contre 2 sans.'], no: COMBI_NO, cancer: COMBI_CANCER, clot: [6, 12], src: [EMA, NCI, OMS] },
  { id: 'implant', l: 'Implant', short: 'Implant', hormones: 'progestatif', typical: 0.1, perfect: 0.1, lasts: '3 ans', flow: 'Imprévisibles, souvent rares', pain: 'Souvent soulagée',
    plus: ['La méthode la plus efficace', 'Rien à penser pendant 3 ans', 'Possible quand les œstrogènes sont interdits'], minus: ['Saignements irréguliers, première cause d’arrêt', 'Pose et retrait par un professionnel'],
    danger: ['Pas de hausse démontrée des phlébites.', 'Par précaution, l’ANSM étend à l’implant la surveillance du méningiome prévue pour le désogestrel.', 'Il doit rester palpable sous la peau.'], no: ['Cancer du sein', 'Méningiome', 'Phlébite en cours', 'Traitement inducteur enzymatique'], cancer: [PROG_BREAST], clot: null, src: [DES, ANSM, OMS] },
  { id: 'iudh', l: 'Stérilet hormonal', short: 'Stérilet hormonal', hormones: 'progestatif', typical: 0.7, perfect: 0.5, lasts: '3 à 8 ans', flow: 'Très légères ou absentes', pain: 'Souvent soulagée',
    plus: ['Réduit fortement les règles abondantes', 'Action surtout locale', 'Possible sans avoir eu d’enfant'], minus: ['Spottings les premiers mois', 'Pose parfois douloureuse : demande un antidouleur'],
    danger: ['Pas de surrisque de méningiome retrouvé.', 'Rares : expulsion, perforation, infection dans les semaines après la pose.'], no: ['Cancer du sein', 'Infection génitale en cours', 'Saignement inexpliqué'], cancer: [PROG_BREAST, { l: 'Endomètre', dir: 'down', t: 'Risque réduit.' }], clot: null, src: [MEN, OMS, QS] },
  { id: 'iudc', l: 'Stérilet au cuivre', short: 'Stérilet cuivre', hormones: 'sans hormones', typical: 0.8, perfect: 0.6, lasts: '5 à 10 ans', flow: 'Plus abondantes, surtout au début', pain: 'Parfois plus forte',
    plus: ['Sans hormones, ton cycle reste naturel', 'Sert aussi de contraception d’urgence dans les 5 jours'], minus: ['Règles plus longues et plus abondantes', 'Pas idéal en cas d’anémie ou de règles très douloureuses'],
    danger: ['Rares : expulsion, perforation, infection dans les semaines après la pose.'], no: ['Infection génitale en cours', 'Règles très abondantes non soignées', 'Allergie au cuivre'], cancer: [{ l: 'Aucun surrisque connu', dir: 'none', t: 'Les études vont plutôt vers une baisse du cancer du col et de l’endomètre.' }], clot: null, src: [OMS, QS] },
  { id: 'shot', l: 'Injection trimestrielle', short: 'Injection', hormones: 'progestatif', typical: 4, perfect: 0.2, lasts: '3 mois', flow: 'Souvent absentes après un an', pain: 'Souvent soulagée',
    plus: ['Discrète', 'Compatible avec les antiépileptiques inducteurs'], minus: ['Prise de poids possible', 'Retour de la fertilité parfois long'],
    danger: ['Méningiome : risque multiplié par 5,6 en utilisation prolongée dans une grande étude française.', 'Baisse de la densité des os si elle est poursuivie longtemps.'], no: ['Méningiome', 'Cancer du sein', 'Antécédent de phlébite', 'Risque d’ostéoporose'], cancer: [PROG_BREAST, { l: 'Endomètre', dir: 'down', t: 'Risque réduit.' }], clot: null, src: [MEN, OMS] },
  { id: 'condom', l: 'Préservatif', short: 'Préservatif', hormones: 'sans hormones', typical: 13, perfect: 2, lasts: 'À chaque rapport', flow: 'Aucun effet', pain: 'Aucun effet',
    plus: ['Seule méthode qui protège aussi des IST', 'Gratuit en pharmacie avant 26 ans'], minus: ['Peut craquer ou glisser'], danger: ['Aucun, sauf allergie au latex : il existe des modèles sans.'], no: [], cancer: [{ l: 'Col de l’utérus', dir: 'down', t: 'Limite la transmission du papillomavirus, sans la bloquer totalement.' }], clot: null, src: [OMS, QS] },
  { id: 'diaphragm', l: 'Diaphragme, cape', short: 'Diaphragme', hormones: 'sans hormones', typical: 17, perfect: 16, lasts: 'À chaque rapport', flow: 'Aucun effet', pain: 'Aucun effet',
    plus: ['Sans hormones, réutilisable'], minus: ['Demande de l’entraînement', 'À combiner avec un spermicide'], danger: ['Infections urinaires un peu plus fréquentes.'], no: ['Antécédent de choc toxique'], cancer: [], clot: null, src: [OMS, QS] },
  { id: 'natural', l: 'Observation du cycle', short: 'Observation', hormones: 'sans hormones', typical: 15, perfect: 3, lasts: 'Chaque jour', flow: 'Aucun effet', pain: 'Aucun effet',
    plus: ['Aucun effet secondaire', 'Fait bien connaître son corps'], minus: ['Demande une vraie formation et de la rigueur', 'Peu adaptée aux cycles irréguliers'], danger: ['Risque élevé de grossesse non prévue sans apprentissage. Nacre n’est pas une contraception.'], no: [], cancer: [], clot: null, src: [OMS, QS] },
  { id: 'withdrawal', l: 'Retrait', short: 'Retrait', hormones: 'sans hormones', typical: 20, perfect: 4, lasts: 'À chaque rapport', flow: 'Aucun effet', pain: 'Aucun effet',
    plus: ['Toujours disponible'], minus: ['Peu fiable', 'Dépend du partenaire'], danger: ['Une grossesse pour 5 femmes par an en usage courant.', 'Ne protège pas des IST.'], no: [], cancer: [], clot: null, src: [OMS] },
  { id: 'steril', l: 'Stérilisation', short: 'Stérilisation', hormones: 'sans hormones', typical: 0.5, perfect: 0.5, lasts: 'Définitif', flow: 'Aucun effet', pain: 'Aucun effet',
    plus: ['Très efficace et définitive', 'Une vasectomie est plus simple si elle concerne ton partenaire'], minus: ['Quasi irréversible', 'Délai de réflexion de 4 mois en France'], danger: ['Ceux d’une petite intervention.'], no: [], cancer: [{ l: 'Ovaire', dir: 'down', t: 'Risque réduit après retrait ou ligature des trompes.' }], clot: null, src: [OMS, QS] },
];
export const contraceptive = (id: Method) => CONTRACEPTIVES.find(c => c.id === id);
export const POP: Partial<Contraceptive> = {
  l: 'Pilule progestative', hormones: 'progestatif', flow: 'Imprévisibles, parfois absentes', clot: null, no: ['Cancer du sein', 'Méningiome (désogestrel)', 'Phlébite en cours', 'Traitement inducteur enzymatique'],
  danger: ['Pas de hausse du risque de caillot (ANSM).', 'Désogestrel : très légère hausse du risque de méningiome après plus de 5 ans, surtout après 45 ans. Rien de tel avec le lévonorgestrel.'], cancer: [PROG_BREAST], src: [ANSM, DES, OMS],
};
export const PILLS: { id: 'coc' | 'des' | 'lng' | 'drsp'; l: string; ex: string; limit: number }[] = [
  { id: 'coc', l: 'Combinée (œstroprogestative)', ex: 'Leeloo, Minidril, Optilova, Jasmine, Yaz, Qlaira…', limit: 12 },
  { id: 'des', l: 'Progestative au désogestrel', ex: 'Optimizette, Antigone, Cérazette et génériques', limit: 12 },
  { id: 'lng', l: 'Progestative au lévonorgestrel', ex: 'Microval', limit: 3 },
  { id: 'drsp', l: 'Progestative à la drospirénone', ex: 'Slinda', limit: 24 },
];
export const METHOD_LABEL: Record<Method, string> = { none: 'Aucune', pill: 'Pilule', patch: 'Patch', ring: 'Anneau', implant: 'Implant', iudh: 'Stérilet hormonal', iudc: 'Stérilet au cuivre', shot: 'Injection', condom: 'Préservatif', diaphragm: 'Diaphragme', withdrawal: 'Retrait', natural: 'Observation du cycle', steril: 'Stérilisation' };
