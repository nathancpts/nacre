// Grossesse semaine par semaine (en SA). Tailles et poids moyens, donnés à titre indicatif.
export interface Week { w: number; cm: number; g: number; like: string; baby: string; you: string; tip: string }
const R = (s: string): Week[] => s.trim().split('\n').map(l => { const [w, cm, g, like, baby, you, tip] = l.trim().split('|'); return { w: +w, cm: +cm, g: +g, like, baby, you, tip }; });
export const WEEKS: Week[] = R(`
4|0.1|0|une graine de pavot|L’œuf s’installe dans l’utérus et le placenta commence à se former.|Retard de règles, seins tendus, parfois rien du tout.|0,4 mg de vitamine B9 par jour si ce n’est pas déjà fait.
5|0.2|0|un grain de sésame|Le tube neural, futur cerveau et moelle épinière, se dessine.|Fatigue et envies d’uriner plus fréquentes.|Arrête l’alcool et le tabac. Tabac Info Service (39 89) aide gratuitement.
6|0.5|0|une lentille|Le cœur commence à battre.|Les nausées peuvent arriver.|Mange peu et souvent, avec un biscuit sec avant de te lever.
7|1|1|une myrtille|Bras et jambes bourgeonnent.|Odorat et goût décuplés, c’est normal.|Prends rendez-vous pour la première consultation.
8|1.6|1|une framboise|Les doigts apparaissent, les paupières aussi.|Émotions en montagnes russes.|Fais le point sur tes médicaments avec ton médecin.
9|2.3|2|une cerise|Tous les organes sont en place, en miniature.|Pantalons déjà serrés : l’utérus a doublé.|Lave bien fruits et légumes, cuis bien la viande.
10|3.1|4|une fraise|L’embryon devient un fœtus.|La fatigue est à son maximum.|Dors dès que tu peux.
11|4.1|7|une figue|Il bouge, mais tu ne le sens pas encore.|Les nausées vont bientôt diminuer.|L’échographie de datation se fait entre 11 et 13 SA.
12|5.4|14|une prune|Ses réflexes apparaissent.|Le risque de fausse couche baisse nettement.|Pense à la déclaration avant la fin du 3e mois.
13|7.4|23|un citron vert|Ses empreintes digitales se forment.|L’énergie revient souvent.|Tu peux l’annoncer, ou garder ça pour toi encore un peu.
14|8.7|43|un citron|Il fait des grimaces.|Début du 2e trimestre, souvent le plus doux.|Reprends une activité douce : marche, natation, yoga prénatal.
15|10.1|70|une pomme|Ses os durcissent.|Nez bouché et saignements de nez possibles.|Réserve l’entretien prénatal précoce.
16|11.6|100|un avocat|Il entend ses premiers sons.|Le ventre s’arrondit.|Hydrate ta peau si elle tiraille.
17|13|140|une poire|Il stocke ses premières graisses.|Ton centre de gravité change.|Attention aux faux mouvements.
18|14.2|190|un poivron|Il bâille et a le hoquet.|Les premiers mouvements arrivent, comme des bulles.|Note la date de ces premières bulles.
19|15.3|240|une mangue|Sa peau se couvre d’un film protecteur.|Des tiraillements sur les côtés sont fréquents.|Dors sur le côté avec un coussin entre les genoux.
20|25.6|300|une banane|Il est à mi-chemin.|Ton utérus arrive au nombril.|Vaccin coqueluche possible dès maintenant.
21|26.7|360|une carotte|Il avale du liquide amniotique.|Essoufflement léger.|Monte les escaliers sans te presser.
22|27.8|430|une papaye|Ses sourcils sont visibles.|2e échographie : tu le vois en détail.|Demande le sexe, ou garde la surprise.
23|28.9|501|un pamplemousse|Il reconnaît ta voix.|Chevilles gonflées en fin de journée.|Surélève les jambes.
24|30|600|un épi de maïs|Ses poumons se préparent.|Plus aucun anti-inflammatoire à partir de maintenant.|Dépistage du diabète gestationnel si proposé.
25|34.6|660|un chou-fleur|Il réagit au toucher.|Brûlures d’estomac possibles.|Dîne léger et tôt.
26|35.6|760|une laitue|Ses yeux commencent à s’ouvrir.|Crampes aux mollets la nuit.|Étire le mollet, pointe du pied vers toi.
27|36.6|875|un brocoli|Il a des rythmes de veille et de sommeil.|Fin du 2e trimestre.|Inscris-toi à la préparation à la naissance.
28|37.6|1005|une aubergine|Il rêve peut-être déjà.|Début du 3e trimestre.|Observe ses moments d’activité, apprends son rythme.
29|38.6|1153|une courge butternut|Ses muscles se renforcent.|Sommeil plus léger.|Prépare ton congé avec ton employeur.
30|39.9|1319|un gros chou|Il distingue lumière et obscurité.|Le dos fatigue.|Une ceinture de soutien peut aider.
31|41.1|1502|une noix de coco|Son cerveau grandit très vite.|Ventre qui durcit par moments.|Quelques contractions isolées et sans douleur sont normales.
32|42.4|1702|un ananas de belle taille|Il se tourne souvent tête en bas.|3e échographie.|Vaccin VRS possible entre 32 et 36 SA en saison.
33|43.7|1918|un céleri|Ses défenses se construisent grâce à toi.|Essoufflement, côtes sensibles.|Prépare la valise pour la maternité.
34|45|2146|un melon|Ses ongles atteignent le bout des doigts.|Le congé maternité approche.|Rendez-vous d’anesthésie.
35|46.2|2383|un melon miel|Il prend environ 200 g par semaine.|Envies d’uriner constantes.|Repère le trajet vers la maternité.
36|47.4|2622|une salade romaine|Il est presque prêt.|Il descend : tu respires mieux.|Relis ton projet de naissance.
37|48.6|2859|une botte de blettes|Il n’est plus prématuré.|Le bouchon muqueux peut tomber.|Garde ton dossier à portée de main.
38|49.8|3083|un poireau|Sa tête a la même largeur que ses épaules.|Fatigue et envie de tout ranger.|Repose-toi autant que tu peux.
39|50.7|3288|une petite pastèque|Ses poumons sont prêts.|Contractions plus fréquentes.|Le chronomètre de contractions est dans les outils.
40|51.2|3462|une citrouille|Il attend le signal.|L’impatience est normale.|Marche un peu chaque jour.
41|51.7|3597|une belle pastèque|C’est le terme.|La maternité te surveille de près.|Va à ton rendez-vous du jour du terme, même si tout va bien.
`);
export const week = (sa: number) => WEEKS.find(w => w.w === Math.min(41, Math.max(4, sa)))!;

export const BAG: { id: string; l: string; items: string[] }[] = [
  { id: 'papers', l: 'Papiers', items: ['Carte Vitale et mutuelle', 'Pièce d’identité', 'Dossier de grossesse', 'Carte de groupe sanguin', 'Livret de famille ou reconnaissance anticipée'] },
  { id: 'labor', l: 'Salle de naissance', items: ['Tee-shirt ample', 'Brumisateur', 'Chargeur long', 'Playlist et écouteurs', 'Élastique à cheveux', 'Baume à lèvres', 'Pour bébé : bonnet, body, pyjama, chaussettes, gigoteuse'] },
  { id: 'you', l: 'Pour toi', items: ['Pyjamas ou chemises ouvertes devant', 'Culottes filet et serviettes maternité', 'Soutiens-gorge d’allaitement', 'Trousse de toilette', 'Chaussons, claquettes', 'Tenue de sortie confortable'] },
  { id: 'baby', l: 'Pour bébé', items: ['6 bodies', '6 pyjamas', 'Gigoteuse', 'Bonnet et moufles', 'Couches taille 1', 'Serviettes de bain', 'Siège auto installé'] },
];

export type Food = 'ok' | 'care' | 'no';
export const FOODS: { l: string; v: Food; t: string }[] = ([
  ['Fromage au lait cru (camembert, roquefort, reblochon)', 'no', 'Risque de listeria. Les pâtes pressées cuites comme le comté ou l’emmental, sans la croûte, sont possibles.'],
  ['Fromage pasteurisé, mozzarella pasteurisée', 'ok', 'Enlève la croûte et vérifie l’étiquette.'], ['Fromage à tartiner, fromage fondu', 'ok', ''], ['Yaourt, lait pasteurisé', 'ok', ''], ['Lait cru', 'no', 'Risque de listeria et de salmonelle.'],
  ['Sushi, poisson cru, tartare', 'no', 'Parasites et bactéries.'], ['Saumon fumé, truite fumée', 'no', 'Risque de listeria, sauf bien cuit.'], ['Poisson bien cuit', 'ok', 'Deux fois par semaine, dont un gras.'], ['Thon, dorade, bar, lotte', 'care', 'À limiter à cause du mercure : pas plus de 150 g par semaine.'],
  ['Espadon, requin, marlin, lamproie', 'no', 'Trop de mercure.'], ['Crevettes cuites', 'ok', 'Décortiquées par toi.'], ['Huîtres, coquillages crus', 'no', ''], ['Moules cuites', 'ok', 'Bien ouvertes et bien cuites.'], ['Surimi, tarama', 'no', 'Risque de listeria.'],
  ['Steak saignant', 'no', 'Risque de toxoplasmose. Cuis à cœur.'], ['Viande bien cuite', 'ok', ''], ['Jambon blanc emballé', 'care', 'Préemballé, consommé vite après ouverture. Évite la coupe.'], ['Jambon cru, saucisson, chorizo', 'no', 'Toxoplasmose et listeria.'], ['Rillettes, pâté, foie gras', 'no', 'Risque de listeria.'], ['Foie', 'no', 'Trop riche en vitamine A.'],
  ['Œuf dur', 'ok', ''], ['Œuf coque, mayonnaise maison, mousse au chocolat maison', 'no', 'Œuf cru : risque de salmonelle.'], ['Mayonnaise industrielle', 'ok', ''], ['Tiramisu maison', 'no', 'Œufs crus, et parfois alcool.'],
  ['Salade, crudités lavées', 'care', 'Bien lavées à la maison. Au restaurant, préfère le cuit si tu n’es pas immunisée contre la toxoplasmose.'], ['Graines germées, soja cru', 'no', 'Risque bactérien.'], ['Tofu, soja', 'care', 'Une portion par jour maximum.'], ['Fruits lavés et épluchés', 'ok', ''],
  ['Café', 'care', '200 mg de caféine par jour au plus, soit environ 2 tasses.'], ['Thé', 'care', 'Compte dans la caféine, et loin des repas pour garder le fer.'], ['Alcool', 'no', 'Zéro : aucune dose sans risque n’est connue.'], ['Bière sans alcool', 'care', 'Vérifie « 0,0 % ».'], ['Soda, boisson énergisante', 'no', 'Caféine et sucre.'], ['Tisanes', 'care', 'Demande conseil : certaines plantes sont déconseillées.'], ['Miel', 'ok', 'Pour toi oui, jamais pour un bébé avant 1 an.'], ['Chocolat', 'ok', 'Avec modération, il contient un peu de caféine.'], ['Réglisse', 'care', 'De temps en temps seulement.'], ['Aliments enrichis en phytostérols', 'no', 'Déconseillés pendant la grossesse.'],
] as [string, Food, string][]).map(([l, v, t]) => ({ l, v, t }));
