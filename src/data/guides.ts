// Infections urinaires et intimes : reconnaître, soulager, savoir où aller. Ce n'est pas un diagnostic.
export interface Guide { id: string; l: string; ic: string; signs: string[]; do: string[]; avoid: string[]; urgent: string[]; where: string; src: [string, string][] }
export const GUIDES: Guide[] = [
  { id: 'uti', l: 'Infection urinaire (cystite)', ic: 'Toilet', signs: ['Brûlures en urinant', 'Envies fréquentes et pressantes', 'Urines troubles', 'Pas de fièvre'],
    do: ['Bois plus que d’habitude', 'Va aux toilettes dès l’envie', 'De 16 à 65 ans : la pharmacie peut faire un test urinaire et, s’il est positif, te donner l’antibiotique sans ordonnance'], avoid: ['Attendre que ça passe plus de 24 à 48 heures', 'Reprendre un vieil antibiotique', 'Les anti-inflammatoires sans avis'],
    urgent: ['Fièvre, frissons', 'Douleur dans le dos ou le flanc', 'Vomissements', 'Tu es enceinte', 'Maladie des reins, diabète mal équilibré ou immunité faible'], where: 'Pharmacie si les signes sont simples. Médecin le jour même s’il y a un signe d’alerte.',
    src: [['Vidal : que faire en cas de cystite', 'https://vidal.fr/maladies/reins-voies-urinaires/infection-urinaire-cystite/que-faire.html'], ['Arrêté du 17 juin 2024 (Légifrance)', 'https://www.legifrance.gouv.fr/jorf/article_jo/JORFARTI000049734417'], ['Santé.fr : infection urinaire', 'https://sante.fr/infection-urinaire-chez-la-femme']] },
  { id: 'yeast', l: 'Mycose vaginale', ic: 'FlowerLotus', signs: ['Démangeaisons fortes', 'Pertes blanches épaisses, comme du lait caillé', 'Vulve rouge ou gonflée', 'Peu ou pas d’odeur'],
    do: ['Ovule et crème antimycosiques en pharmacie si tu reconnais les signes', 'Sous-vêtements en coton, séchage doux', 'Consulte si c’est la première fois'], avoid: ['Douches vaginales', 'Savon à l’intérieur du vagin', 'Tampon pendant le traitement'],
    urgent: ['Tu es enceinte', 'Plus de 4 épisodes par an', 'Fièvre ou douleur du bas-ventre', 'Pas d’amélioration en 3 jours'], where: 'Pharmacie, puis sage-femme ou médecin si ça persiste ou revient.', src: [['Ameli : mycose vulvovaginale', 'https://www.ameli.fr/assure/sante/themes/mycose-vulvovaginale']] },
  { id: 'bv', l: 'Vaginose bactérienne', ic: 'Drop', signs: ['Odeur de poisson, surtout après un rapport', 'Pertes grises et fluides', 'Peu de démangeaisons'],
    do: ['Consulte : elle se soigne avec un antibiotique sur ordonnance', 'Attends la fin du traitement avant de juger du résultat'], avoid: ['Traitement contre les mycoses : il ne marche pas ici', 'Douches vaginales, qui la favorisent'],
    urgent: ['Tu es enceinte', 'Fièvre ou douleur du bas-ventre'], where: 'Sage-femme ou médecin.', src: [['Ameli : vaginose bactérienne', 'https://www.ameli.fr/assure/sante/themes/vaginite']] },
  { id: 'sti', l: 'IST (chlamydia, gonorrhée…)', ic: 'ShieldWarning', signs: ['Souvent aucun signe', 'Pertes jaunes ou vertes', 'Saignement après un rapport', 'Brûlures ou douleur du bas-ventre'],
    do: ['Fais un dépistage : les labos en font sans ordonnance', 'Préviens tes partenaires', 'Préservatif jusqu’à la fin du traitement'], avoid: ['Attendre des symptômes pour se faire dépister'],
    urgent: ['Fièvre avec douleur du bas-ventre', 'Douleur forte pendant les rapports'], where: 'Laboratoire, CeGIDD, sage-femme ou médecin.', src: [['QuestionSexualité', 'https://questionsexualite.fr']] },
  { id: 'herpes', l: 'Herpès génital', ic: 'Virus', signs: ['Petites cloques groupées, puis plaies', 'Brûlure vive, picotements', 'Parfois fièvre la première fois'],
    do: ['Consulte vite : le traitement marche mieux dans les 72 premières heures', 'Paracétamol, vêtements amples'], avoid: ['Rapports pendant la poussée', 'Toucher les lésions puis les yeux'],
    urgent: ['Tu es enceinte, surtout au 3e trimestre', 'Impossible d’uriner', 'Mal de tête violent avec fièvre'], where: 'Médecin ou sage-femme, dès les premiers signes.', src: [['QuestionSexualité', 'https://questionsexualite.fr']] },
  { id: 'pid', l: 'Infection génitale haute', ic: 'Warning', signs: ['Douleur du bas-ventre', 'Fièvre', 'Pertes inhabituelles', 'Saignements hors règles'],
    do: ['Consulte aujourd’hui : non traitée, elle peut toucher la fertilité'], avoid: ['Attendre'], urgent: ['Tous ces signes ensemble'], where: 'Urgences gynécologiques ou médecin le jour même.', src: [['Ameli', 'https://www.ameli.fr']] },
];
export const guide = (id: string) => GUIDES.find(g => g.id === id);

export const TRIAGE: { id: string; l: string }[] = [
  { id: 'burn', l: 'Ça brûle quand j’urine' }, { id: 'often', l: 'Envies d’uriner fréquentes' }, { id: 'itch', l: 'Ça gratte' }, { id: 'white', l: 'Pertes blanches épaisses' },
  { id: 'smell', l: 'Odeur de poisson' }, { id: 'grey', l: 'Pertes grises et fluides' }, { id: 'green', l: 'Pertes jaunes ou vertes' }, { id: 'blister', l: 'Cloques ou plaies' },
  { id: 'bleed', l: 'Saignement après un rapport' }, { id: 'belly', l: 'Douleur du bas-ventre' }, { id: 'fever', l: 'Fièvre ou frissons' }, { id: 'back', l: 'Mal dans le dos ou le flanc' }, { id: 'preg', l: 'Je suis enceinte' },
];
export function triage(s: Set<string>): { ids: string[]; urgent: string | null } {
  const has = (...x: string[]) => x.some(y => s.has(y));
  if (has('fever') && has('back', 'burn', 'often')) return { ids: ['uti'], urgent: 'Fièvre avec signes urinaires : l’infection touche peut-être les reins. Consulte aujourd’hui, ou appelle le 15.' };
  if (has('fever') && has('belly', 'green', 'grey')) return { ids: ['pid', 'sti'], urgent: 'Fièvre et douleur du bas-ventre : consulte aujourd’hui.' };
  const ids: [string, number][] = [
    ['uti', +has('burn') * 2 + +has('often') * 2 + +has('back')], ['yeast', +has('itch') * 2 + +has('white') * 2], ['bv', +has('smell') * 3 + +has('grey') * 2],
    ['sti', +has('green') * 2 + +has('bleed') * 2 + +has('belly')], ['herpes', +has('blister') * 4],
  ];
  const r = ids.filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  return { ids: r, urgent: has('preg') && r.length ? 'Enceinte, une infection se traite vite : appelle ta sage-femme ou ton médecin aujourd’hui.' : has('fever') ? 'Avec de la fièvre, demande un avis médical aujourd’hui.' : null };
}

export const REPEAT: Record<string, string[]> = {
  uti: ['Bois 1,5 à 2 litres par jour', 'Ne te retiens pas', 'Urine après un rapport', 'Essuie-toi d’avant en arrière', 'Soigne la constipation', 'À partir de 4 cystites en un an, demande un bilan'],
  yeast: ['Coton, pas de vêtements serrés', 'Toilette externe, une fois par jour, sans parfum', 'Change vite un maillot mouillé', 'Fais vérifier ta glycémie si elles se répètent'],
  bv: ['Pas de douche vaginale', 'Toilette externe douce', 'Préservatif si elle revient après les rapports'],
};
