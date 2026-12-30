// Toutes les catégories de suivi. Format d'un choix : identifiant|libellé|mots reconnus dans la saisie libre
// Un « ! » après l'identifiant signale un choix qui peut appeler un avis médical.
export interface Item { id: string; l: string; kw: string[]; warn: boolean }
export type Group = 'regles' | 'corps' | 'tete' | 'intime' | 'vie' | 'sante' | 'peri' | 'grossesse';
export interface Cat {
  id: string; l: string; q: string; ic: string; color: string; group: Group;
  one?: boolean; // un seul choix à la fois
  none?: string; // choix qui exclut les autres
  why: string; // à quoi ça sert
  items: Item[];
  show?: 'peri' | 'preg' | 'contra' | 'adult';
}
const I = (s: string): Item[] => s.trim().split('\n').map(x => {
  const [id, l, kw = ''] = x.trim().split('|');
  return { id: id.replace('!', ''), l, warn: id.includes('!'), kw: kw.split(',').map(y => y.trim()).filter(Boolean) };
});

export const GROUPS: { id: Group; l: string }[] = [
  { id: 'regles', l: 'Règles' }, { id: 'corps', l: 'Corps' }, { id: 'tete', l: 'Tête et cœur' }, { id: 'intime', l: 'Intimité' },
  { id: 'vie', l: 'Mode de vie' }, { id: 'sante', l: 'Santé et traitements' }, { id: 'peri', l: 'Périménopause' }, { id: 'grossesse', l: 'Grossesse' },
];

export const CATS: Cat[] = [
  { id: 'clots', l: 'Détails du flux', q: 'Quelque chose à préciser ?', ic: 'Drop', color: 'period', group: 'regles', why: 'Les gros caillots et les débordements comptent dans le score d’abondance.', items: I(`
    clot_s|Petits caillots|petits caillots,caillot
    clot_l!|Gros caillots|gros caillots,caillots enormes
    flood!|Débordement|deborde,debordement,tache
    c_red|Rouge vif|rouge vif
    c_dark|Rouge foncé|rouge fonce,bordeaux
    c_brown|Brun|brun,marron
    c_pink|Rosé|rose clair,rosee
    c_odd!|Gris ou orangé|gris,orange`) },
  { id: 'pain', l: 'Douleurs', q: 'Où as-tu mal ?', ic: 'Lightning', color: 'pain', group: 'corps', none: 'none', why: 'Règles, rapports, urines, selles, hors règles : ces cinq douleurs ensemble orientent vers une endométriose.', items: I(`
    none|Aucune|pas mal,aucune douleur,pas de douleur
    cramps|Crampes|crampe,crampes,mal au ventre,mal a l'uterus,contractions
    head|Mal de tête|mal de tete,mal a la tete,cephalee,mal au crane
    migraine|Migraine|migraine
    aura!|Migraine avec aura|aura,migraine ophtalmique,taches dans les yeux
    back|Lombaires|dos,lombaire,lombaires,reins
    legs|Jambes|jambe,jambes,cuisses
    joints|Articulations|articulation,articulaire,genou,genoux,poignet
    breast|Seins sensibles|mal aux seins,seins douloureux,poitrine sensible,mal a la poitrine
    ovul|Ovulation|douleur d'ovulation,mal a l'ovaire,ovaire
    vulva|Vulve|mal a la vulve,vulvaire
    pelvic!|Bas-ventre hors règles|douleur pelvienne,bas ventre
    sexpain!|Pendant les rapports|mal pendant l'amour,douleur pendant le rapport,mal pendant le rapport
    pee!|En urinant|mal en urinant,mal quand je fais pipi
    stool!|À la selle|mal aux toilettes,mal a la selle`) },
  { id: 'energy', l: 'Énergie', q: 'Ton niveau d’énergie ?', ic: 'BatteryHigh', color: 'energy', group: 'corps', one: true, why: 'Une fatigue qui dure avec des règles abondantes peut venir d’un manque de fer.', items: I(`
    high|Au top|pleine d'energie,grande forme,energique,super forme
    ok|En forme|en forme,ca va niveau energie
    tired|Fatiguée|fatiguee,fatigue,crevee,naze
    drained|Épuisée|epuisee,epuise,ko,vidée,lessivee,a plat`) },
  { id: 'sleep', l: 'Sommeil', q: 'Ta nuit ?', ic: 'Moon', color: 'sleep', group: 'corps', why: 'La durée et la qualité du sommeil sont les données les plus utiles pour repérer tes liens cachés.', items: I(`
    restful|Reposant|bien dormi,nuit reposante
    insomnia|Insomnie|insomnie,pas reussi a dormir,impossible de dormir
    wake|Réveils la nuit|reveillee la nuit,reveils
    night|Cauchemars|cauchemar,cauchemars
    dreams|Rêves intenses|reve intense,reves intenses
    sweat|Sueurs nocturnes|sueurs nocturnes,transpire la nuit,sueurs
    nap|Sieste|sieste`) },
  { id: 'craving', l: 'Fringales', q: 'Une envie particulière ?', ic: 'Cookie', color: 'food', group: 'corps', none: 'none', why: 'Les envies augmentent souvent avant les règles : c’est hormonal, pas un manque de volonté.', items: I(`
    none|Aucune|
    sweet|Sucré|sucre,sucree,bonbons,gateau
    choco|Chocolat|chocolat
    salty|Salé|sale,chips
    fatty|Gras|gras,frites,burger
    spicy|Épicé|epice,piment
    carbs|Glucides|glucides,pates,pain,feculents`) },
  { id: 'digestion', l: 'Digestion', q: 'Et le ventre ?', ic: 'BowlFood', color: 'food', group: 'corps', none: 'ok', why: 'Les prostaglandines des règles agissent aussi sur l’intestin.', items: I(`
    ok|Tout va bien|digestion ok
    hungry|Plus faim que d’habitude|tres faim,affamee,faim
    nohunger|Pas faim|pas faim,pas d'appetit
    bloat|Ballonnements|ballonnee,ballonnement,ballonnements,ventre gonfle,gonflee
    gas|Gaz|gaz
    heartburn|Aigreurs d’estomac|aigreur,aigreurs,brulures d'estomac,reflux
    nausea|Nausées|nausee,nausees,envie de vomir
    vomit|Vomissements|vomi,vomissement`) },
  { id: 'transit', l: 'Transit', q: 'Ton transit ?', ic: 'ArrowsClockwise', color: 'food', group: 'corps', one: true, why: 'Diarrhée pendant les règles et constipation avant sont fréquentes.', items: I(`
    ok|Normal|transit ok
    constip|Constipation|constipee,constipation
    diarrhea|Diarrhée|diarrhee
    soft|Selles molles|selles molles`) },
  { id: 'skin', l: 'Peau', q: 'Ta peau ?', ic: 'Sparkle', color: 'beauty', group: 'corps', none: 'ok', why: 'L’acné du menton et de la mâchoire suit souvent le cycle.', items: I(`
    ok|Rien à signaler|
    glow|Belle peau|belle peau,peau nickel
    acne|Acné|acne,bouton,boutons
    dry|Sèche|peau seche
    oily|Grasse|peau grasse
    itchy|Qui gratte|peau qui gratte
    red|Rougeurs|rougeur,rougeurs`) },
  { id: 'hair', l: 'Cheveux', q: 'Tes cheveux ?', ic: 'Scissors', color: 'beauty', group: 'corps', none: 'ok', why: 'Une chute de cheveux qui dure peut signaler un manque de fer ou un trouble de la thyroïde.', items: I(`
    ok|Rien à signaler|
    great|Beaux|beaux cheveux
    oily|Gras|cheveux gras
    dry|Secs|cheveux secs
    loss!|Chute|perds mes cheveux,chute de cheveux`) },
  { id: 'breast', l: 'Seins et torse', q: 'Tes seins ?', ic: 'Heartbeat', color: 'beauty', group: 'corps', none: 'ok', why: 'Connaître leurs changements au fil du cycle aide à repérer ce qui sort de l’ordinaire.', items: I(`
    ok|Rien à signaler|
    tender|Sensibles|seins sensibles
    swollen|Gonflés|seins gonfles
    heavy|Lourds ou denses|seins lourds
    nipple!|Écoulement du mamelon|ecoulement du mamelon
    lump!|Boule ou zone dure|boule au sein,boule dans le sein`) },
  { id: 'urine', l: 'Urines', q: 'Et côté vessie ?', ic: 'Toilet', color: 'water', group: 'corps', none: 'ok', why: 'Brûlures et envies pressantes : l’app vérifie si ça ressemble à une infection urinaire.', items: I(`
    ok|Rien à signaler|
    often|Envies fréquentes|envie frequente,tout le temps pipi,souvent pipi
    urgent|Envies pressantes|envie pressante
    burn!|Brûlures|brule quand je fais pipi,brulure en urinant,brulures urinaires
    cloudy|Trouble ou forte odeur|urine trouble
    leak|Fuites|fuite urinaire,fuites
    nightpee|Levée la nuit|levee pour uriner
    blood!|Sang dans les urines|sang dans les urines`) },
  { id: 'hot', l: 'Bouffées de chaleur', q: 'Des bouffées de chaleur ?', ic: 'Thermometer', color: 'period', group: 'corps', one: true, show: 'peri', why: 'Leur nombre et leur force guident le choix d’un traitement.', items: I(`
    none|Aucune|
    mild|Légères|bouffee de chaleur legere
    medium|Moyennes|bouffee de chaleur,bouffees de chaleur
    strong|Fortes|fortes bouffees de chaleur`) },
  { id: 'mood', l: 'Émotions', q: 'Comment tu te sens ?', ic: 'Smiley', color: 'mood', group: 'tete', why: 'Nommer une émotion en diminue déjà l’intensité. Sur plusieurs cycles, l’app montre lesquelles suivent tes hormones.', items: I(`
    calm|Sereine|sereine,apaisee,calme,zen
    happy|Heureuse|heureuse,contente,bonne humeur
    joyful|Joyeuse|joyeuse,euphorique
    confident|Confiante|confiante,sure de moi
    loving|Amoureuse|amoureuse
    grateful|Reconnaissante|reconnaissante
    sensitive|Sensible|sensible,a fleur de peau,pleure,pleurer
    sad|Triste|triste,cafard,deprimee,deprime,moral bas
    anxious|Anxieuse|anxieuse,angoissee,angoisse,anxiete
    irritable|Irritable|irritable,agacee,enervee,sur les nerfs
    angry|En colère|colere,furieuse,rage
    swings|Sautes d’humeur|sautes d'humeur,yoyo
    overwhelmed|Débordée|debordee,submergee
    guilty|Culpabilité|coupable,culpabilise
    empty|Vide|vide,plus rien
    flat|Indifférente|indifferente,blasee
    dark!|Idées noires|idees noires,envie d'en finir,plus envie de vivre`) },
  { id: 'mind', l: 'Esprit', q: 'Et dans ta tête ?', ic: 'Brain', color: 'mood', group: 'tete', why: 'Repère les jours où tu te concentres le mieux, pour y placer ce qui compte.', items: I(`
    focused|Concentrée|concentree,focus
    productive|Productive|productive,efficace
    creative|Créative|creative,inspiree
    motivated|Motivée|motivee
    distracted|Distraite|distraite,pas concentree
    unmotivated|Démotivée|demotivee,flemme,pas motivee
    fog|Brouillard mental|brouillard,embrumee
    forgetful|Tête en l’air|oublie tout,tete en l'air
    stressed|Stressée|stressee,stress`) },
  { id: 'social', l: 'Vie sociale', q: 'Et avec les autres ?', ic: 'UsersThree', color: 'social', group: 'tete', why: 'Avoir envie de s’isoler quelques jours par cycle est fréquent, et prévisible.', items: I(`
    social|Sociable|sociable,envie de voir du monde
    supported|Soutenue|soutenue,entouree
    supportive|À l’écoute|a l'ecoute
    introvert|Introvertie|introvertie,dans ma bulle
    lonely|Solitaire|seule,solitude,isolee
    rebel|Contestataire|dispute,engueulee,contestataire,embrouille
    hugs|Besoin de câlins|calin,calins,besoin d'affection
    space|Besoin d’être tranquille|besoin d'etre seule,tranquille`) },
  { id: 'sex', l: 'Sexualité', q: 'Et côté intimité ?', ic: 'Heart', color: 'love', group: 'intime', none: 'none', show: 'adult', why: 'Utile pour la fertilité, un retard de règles, et pour comprendre ta libido au fil du cycle.', items: I(`
    none|Pas de sexe|
    protected|Rapport protégé|rapport protege,avec preservatif,capote
    unprotected|Rapport non protégé|rapport non protege,sans preservatif,sans capote
    withdrawal|Retrait|retrait
    outer|Sans pénétration|sans penetration,preliminaires
    oral|Sexe oral|sexe oral
    solo|Masturbation|masturbation
    toy|Sextoy|sextoy,jouet
    orgasm|Orgasme|orgasme
    noorgasm|Pas d’orgasme|pas d'orgasme
    high|Forte libido|forte libido,tres envie,libido au max
    low|Libido faible|pas de libido,libido faible,aucune envie
    lube|Lubrifiant|lubrifiant`) },
  { id: 'discharge', l: 'Sécrétions', q: 'Comment sont tes pertes ?', ic: 'DropHalf', color: 'fertile', group: 'intime', one: true, why: 'Le « blanc d’œuf » apparaît dans les jours les plus fertiles.', items: I(`
    none|Aucune|pas de pertes
    sticky|Collantes|pertes collantes,visqueuse
    creamy|Crémeuses|pertes cremeuses,pertes blanches
    watery|Aqueuses|pertes liquides,pertes aqueuses
    egg|Blanc d’œuf|blanc d'oeuf,glaire,glaires
    odd!|Atypiques|pertes bizarres,pertes vertes,pertes jaunes,pertes qui sentent`) },
  { id: 'vulva', l: 'Vulve et vagin', q: 'Un inconfort ?', ic: 'FlowerLotus', color: 'love', group: 'intime', none: 'ok', why: 'Mycose, vaginose, sécheresse ou irritation ne se soignent pas pareil : l’app t’aide à les distinguer.', items: I(`
    ok|Rien à signaler|
    dry_in|Sécheresse interne|secheresse vaginale,vagin sec
    dry_out|Sécheresse externe|secheresse vulvaire
    itch|Démangeaisons|demangeaison,demangeaisons,ca gratte,gratte
    burn|Brûlures|brulure vaginale,ca brule en bas
    sore|Douleur|vagin douloureux
    swell|Gonflement|vulve gonflee
    smell|Odeur inhabituelle|mauvaise odeur,odeur
    lesion!|Bouton ou plaie|bouton sur la vulve,plaie`) },
  { id: 'exercise', l: 'Activité physique', q: 'Tu as bougé ?', ic: 'PersonSimpleRun', color: 'move', group: 'vie', none: 'none', why: 'L’activité régulière est l’une des rares méthodes sans médicament dont l’effet sur les douleurs de règles est démontré.', items: I(`
    none|Repos|repos,pas de sport
    walk|Marche|marche,marcher,balade,promenade
    run|Course|couru,course,running,footing,jogging
    yoga|Yoga|yoga
    pilates|Pilates|pilates
    strength|Musculation|muscu,musculation,salle de sport,salle
    swim|Natation|nage,natation,piscine
    bike|Vélo|velo
    dance|Danse|danse
    hiit|Cardio|cardio,hiit
    team|Sport collectif|foot,basket,volley,handball,match
    racket|Raquette|tennis,padel,badminton
    hike|Randonnée|rando,randonnee
    climb|Escalade|escalade
    box|Boxe|boxe
    other|Autre sport|sport`) },
  { id: 'mindful', l: 'Moments pour toi', q: 'Un moment rien qu’à toi ?', ic: 'Leaf', color: 'calm', group: 'vie', why: 'Pour vérifier ce qui t’apaise vraiment.', items: I(`
    meditation|Méditation|medite,meditation
    breathing|Respiration|respiration,coherence cardiaque
    bath|Bain|bain
    massage|Massage|massage
    reading|Lecture|lu,lecture,livre
    nature|Nature|nature,foret,mer
    music|Musique|musique
    creative|Créer|dessine,peinture,creer`) },
  { id: 'life', l: 'Vie de tous les jours', q: 'Quelque chose de particulier ?', ic: 'Confetti', color: 'social', group: 'vie', why: 'Voyages, stress et nuits courtes peuvent décaler l’ovulation.', items: I(`
    holiday|Vacances|vacances
    travel|Voyage|voyage,train,avion
    date|Rendez-vous amoureux|date,rendez-vous amoureux
    party|Fête|fete,soiree
    alcohol|Alcool|alcool,verre de vin,biere,vin,cocktail
    smoke|Cigarette|cigarette,fume,clope
    coffee|Café|cafe
    jetlag|Décalage horaire|decalage horaire,jetlag
    latenight|Nuit courte|nuit courte,peu dormi
    stress|Gros stress|gros stress
    work|Grosse journée|grosse journee,journee chargee`) },
  { id: 'tests', l: 'Tests', q: 'Tu as fait un test ?', ic: 'TestTube', color: 'fertile', group: 'sante', why: 'Un test d’ovulation positif recale aussitôt la date de tes prochaines règles.', items: I(`
    lh_neg|Ovulation négatif|test d'ovulation negatif
    lh_pos|Ovulation positif|test d'ovulation positif
    lh_peak|Pic d’ovulation|pic d'ovulation,smiley fixe
    pg_neg|Grossesse négatif|test de grossesse negatif
    pg_pos!|Grossesse positif|test de grossesse positif
    pg_faint!|Trait très léger|trait leger
    sti|Dépistage IST|depistage`) },
  { id: 'appt', l: 'Rendez-vous santé', q: 'Un rendez-vous ?', ic: 'Stethoscope', color: 'health', group: 'sante', why: 'Tes notes du jour se retrouvent dans ton dossier de consultation.', items: I(`
    gyn|Gynécologue|gyneco,gynecologue
    midwife|Sage-femme|sage-femme,sage femme
    gp|Généraliste|medecin,docteur,generaliste
    smear|Frottis ou test HPV|frottis
    mammo|Mammographie|mammographie
    echo|Échographie|echographie,echo
    blood|Prise de sang|prise de sang
    psy|Psy|psy,psychologue,psychiatre
    physio|Kiné|kine
    dentist|Dentiste|dentiste`) },
  { id: 'illness', l: 'Infections et maladies', q: 'Tu es malade ?', ic: 'Virus', color: 'health', group: 'sante', why: 'Fièvre et infections faussent la température et peuvent retarder l’ovulation.', items: I(`
    cold|Rhume ou grippe|rhume,grippe,enrhumee
    fever!|Fièvre|fievre
    uti!|Infection urinaire|infection urinaire,cystite
    yeast|Mycose|mycose
    bv|Vaginose|vaginose
    sti!|IST|ist,chlamydia
    herpes|Herpès|herpes
    gastro|Gastro|gastro
    covid|Covid|covid
    allergy|Allergie|allergie
    injury|Blessure|blessure,blessee`) },
  { id: 'care', l: 'Médicaments ponctuels', q: 'Tu as pris quelque chose ?', ic: 'FirstAid', color: 'health', group: 'sante', why: 'Note-les pour voir ce qui te soulage vraiment.', items: I(`
    paracetamol|Paracétamol|doliprane,paracetamol,dafalgan,efferalgan
    ibuprofen|Ibuprofène|ibuprofene,advil,nurofen,antadys,spedifen
    aspirin!|Aspirine|aspirine,aspegic
    spasfon|Antispasmodique|spasfon,antispasmodique
    antibio|Antibiotique|antibiotique
    antihist|Antihistaminique|antihistaminique
    antifung|Antimycosique|ovule
    triptan|Triptan|triptan
    coldmed|Contre le rhume|sirop`) },
  { id: 'contra', l: 'Contraception', q: 'Ta contraception aujourd’hui ?', ic: 'Pill', color: 'contra', group: 'sante', why: 'Les retards et oublis comptent : l’app te dit quoi faire.', items: I(`
    pill_ok|Pilule prise|pris ma pilule
    pill_late|Pilule en retard|pilule en retard
    pill_miss!|Pilule oubliée|oublie ma pilule,pilule oubliee
    pill_double|Double prise|deux pilules
    ring_in|Anneau posé|anneau pose
    ring_out|Anneau retiré|anneau retire
    ring_in_late!|Anneau posé en retard|
    ring_out_late|Anneau retiré en retard|
    patch_on|Patch posé|patch pose
    patch_change|Patch changé|patch change
    patch_off|Patch retiré|patch retire
    patch_late!|Patch en retard|patch en retard
    iud_in|Stérilet posé|sterilet pose
    iud_out|Stérilet retiré|sterilet retire
    iud_check|Fils vérifiés|fils du sterilet
    shot|Injection faite|injection
    impl_in|Implant posé|implant pose
    impl_out|Implant retiré|implant retire
    ec!|Contraception d’urgence|pilule du lendemain,contraception d'urgence`) },
  { id: 'suppl', l: 'Compléments', q: 'Des compléments ?', ic: 'Orange', color: 'food', group: 'sante', why: 'Le fer se prend idéalement après une prise de sang, pas au hasard.', items: I(`
    iron|Fer|du fer,tardyferon
    vitd|Vitamine D|vitamine d
    mag|Magnésium|magnesium
    folic|Vitamine B9|acide folique,b9
    omega|Oméga 3|omega
    b12|Vitamine B12|b12
    zinc|Zinc|zinc
    probio|Probiotiques|probiotique
    other|Autre|complement`) },
  { id: 'peri', l: 'Signes de périménopause', q: 'D’autres signes ?', ic: 'SunHorizon', color: 'period', group: 'peri', show: 'peri', why: 'Plus de trente signes sont décrits. Les voir réunis aide à mettre un mot dessus.', items: I(`
    palp|Palpitations|palpitations
    fog|Trous de mémoire|trou de memoire
    joints|Douleurs articulaires|
    belly|Ventre qui s’arrondit|
    dry|Sécheresse intime|
    leak|Fuites urinaires|
    anx|Anxiété nouvelle|
    rage|Irritabilité soudaine|
    sleep|Sommeil haché|
    libido|Libido en baisse|
    zap|Décharges électriques|decharges electriques
    tinn|Acouphènes|acouphenes
    eyes|Yeux secs|yeux secs
    mouth|Bouche qui brûle|bouche qui brule
    itch|Peau qui fourmille|fourmillements
    odd|Cycle imprévisible|`) },
  { id: 'super', l: 'Super-pouvoirs de grossesse', q: 'Des super-pouvoirs ?', ic: 'MagicWand', color: 'preg', group: 'grossesse', show: 'preg', why: 'La grossesse transforme aussi les sens et l’énergie, pas seulement les nausées.', items: I(`
    taste|Goût surdéveloppé|gout surdeveloppe
    smell|Super odorat|odorat,sens tout
    glow|Éclat de grossesse|teint eclatant
    hair|Cheveux de rêve|
    orgasm|Orgasmes plus intenses|
    energy|Regain d’énergie|
    nest|Envie de tout ranger|envie de ranger
    intuition|Intuition|intuition
    pride|Fière de mon corps|fiere de mon corps`) },
  { id: 'preg', l: 'Signes de grossesse', q: 'Comment va ton corps ?', ic: 'BabyCarriage', color: 'preg', group: 'grossesse', show: 'preg', none: 'ok', why: 'La plupart sont bénins. Ceux marqués d’un point demandent un appel à la maternité.', items: I(`
    ok|Tout va bien|
    morning|Nausées|
    heartburn|Brûlures d’estomac|
    swelling|Jambes gonflées|jambes gonflees
    cramps|Crampes aux jambes|
    sciatica|Sciatique|sciatique
    hemo|Hémorroïdes|hemorroides
    braxton|Ventre qui durcit|contractions de braxton
    nose|Nez bouché|nez bouche
    line|Ligne brune|ligne brune
    stretch|Vergetures|vergetures
    itchhands!|Mains et pieds qui grattent|mains qui grattent
    bleeding!|Saignement|
    fluid!|Perte de liquide|perte de liquide,perdu les eaux
    vision!|Vue trouble|vue trouble,mouches devant les yeux
    bighead!|Mal de tête violent|
    ribs!|Douleur sous les côtes|douleur sous les cotes
    regular!|Contractions régulières|contractions regulieres`) },
  { id: 'baby', l: 'Mouvements du bébé', q: 'Et bébé, il bouge ?', ic: 'Footprints', color: 'preg', group: 'grossesse', show: 'preg', one: true, why: 'Chaque bébé a son rythme. Un changement net vers moins de mouvements se signale tout de suite.', items: I(`
    first|Premières bulles|premieres bulles
    usual|Comme d’habitude|bebe bouge
    more|Plus actif|bebe tres actif
    less!|Moins actif|bebe bouge moins
    hiccup|Hoquet|hoquet`) },
];
export const cat = (id: string) => CATS.find(c => c.id === id);
export const item = (c: string, i: string) => cat(c)?.items.find(x => x.id === i);
export const label = (c: string, i: string) => item(c, i)?.l ?? i;

export const FLOWS = ['Pas de saignement', 'Traces', 'Léger', 'Moyen', 'Abondant', 'Très abondant'];
export const PADS: { id: import('../core/types.ts').PadKind; l: string; pl: string; h: number; inside: boolean }[] = [
  { id: 'pad', l: 'Serviette', pl: 'serviettes', h: 6, inside: false },
  { id: 'tampon', l: 'Tampon', pl: 'tampons', h: 6, inside: true },
  { id: 'panty', l: 'Culotte menstruelle', pl: 'culottes', h: 10, inside: false },
  { id: 'cup', l: 'Coupe menstruelle', pl: 'coupes', h: 6, inside: true },
  { id: 'liner', l: 'Protège-slip', pl: 'protège-slips', h: 6, inside: false },
  { id: 'disc', l: 'Disque menstruel', pl: 'disques', h: 6, inside: true },
  { id: 'free', l: 'Flux libre', pl: 'flux libre', h: 0, inside: false },
];
export const padOf = (id: string) => PADS.find(p => p.id === id)!;

export const ZONES: Record<string, string> = {
  headf: 'Front', temple: 'Tempes', neck: 'Nuque', breastl: 'Sein gauche', breastr: 'Sein droit', stomach: 'Estomac', belly: 'Bas-ventre',
  ovl: 'Ovaire gauche', ovr: 'Ovaire droit', pubis: 'Pubis et vulve', thighl: 'Cuisse gauche', thighr: 'Cuisse droite', shoulders: 'Épaules',
  back: 'Milieu du dos', low: 'Lombaires', sacrum: 'Sacrum', buttl: 'Fesse gauche', buttr: 'Fesse droite', legl: 'Jambe gauche', legr: 'Jambe droite',
};

export const REMEDIES: { id: string; l: string; ic: string; note: string; proof: 'solide' | 'moyenne' | 'limitée' }[] = [
  { id: 'heat', l: 'Bouillotte', ic: 'Fire', note: 'Chaleur continue sur le bas-ventre, 15 à 20 minutes, jamais à même la peau.', proof: 'moyenne' },
  { id: 'nsaid', l: 'Ibuprofène ou autre AINS', ic: 'Pill', note: 'Bloque les prostaglandines qui causent les crampes. Lis la notice : interdit à partir du 6e mois de grossesse, déconseillé en cas d’ulcère, de maladie des reins ou d’anticoagulant.', proof: 'solide' },
  { id: 'para', l: 'Paracétamol', ic: 'Pill', note: 'Pour les douleurs légères à modérées. Vérifie qu’un autre médicament n’en contient pas déjà.', proof: 'moyenne' },
  { id: 'spasm', l: 'Antispasmodique', ic: 'Pill', note: 'Utilisé en France contre les spasmes, avec des preuves plus minces.', proof: 'limitée' },
  { id: 'tens', l: 'Électrostimulation (TENS)', ic: 'WaveSine', note: 'Petites impulsions sur le ventre ou le dos. À éviter enceinte ou avec un pacemaker.', proof: 'moyenne' },
  { id: 'move', l: 'Bouger doucement', ic: 'PersonSimpleWalk', note: 'Marche, étirements ou yoga.', proof: 'moyenne' },
  { id: 'breath', l: 'Respiration guidée', ic: 'Wind', note: 'Six respirations par minute pendant 5 minutes.', proof: 'limitée' },
  { id: 'massage', l: 'Massage du ventre', ic: 'HandPalm', note: 'Mouvements lents, dans le sens des aiguilles d’une montre.', proof: 'limitée' },
  { id: 'bath', l: 'Bain ou douche chaude', ic: 'Bathtub', note: 'La chaleur détend les muscles.', proof: 'limitée' },
  { id: 'rest', l: 'Sieste, position fœtale', ic: 'Bed', note: 'Sur le côté, genoux ramenés vers la poitrine.', proof: 'limitée' },
  { id: 'ginger', l: 'Tisane de gingembre', ic: 'Coffee', note: 'Quelques essais encourageants. Prudence avec un anticoagulant.', proof: 'limitée' },
  { id: 'orgasm', l: 'Orgasme', ic: 'Heart', note: 'Libère des endorphines, soulage certaines.', proof: 'limitée' },
];
export const remedy = (id: string) => REMEDIES.find(r => r.id === id);
