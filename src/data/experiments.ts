// « Le labo » : tester une habitude sur soi, avec un avant et un après.
export const EXPERIMENTS: { k: string; l: string; ic: string; metric: string; how: string; caution?: string }[] = [
  { k: 'move', l: '30 minutes de mouvement, 3 fois par semaine', ic: 'PersonSimpleRun', metric: 'pain', how: 'Marche rapide, yoga, natation : choisis ce que tu aimes.' },
  { k: 'heat', l: 'Bouillotte dès la première crampe', ic: 'Fire', metric: 'pain', how: '20 minutes, plusieurs fois par jour les deux premiers jours.' },
  { k: 'early', l: 'Anti-inflammatoire dès les premiers signes', ic: 'Pill', metric: 'pain', how: 'Au lieu d’attendre que la douleur soit forte.', caution: 'Seulement si tu n’as pas de contre-indication. Lis la notice ou demande à ton pharmacien.' },
  { k: 'sleep', l: 'Même heure de coucher', ic: 'Moon', metric: 'pms', how: 'À 30 minutes près, surtout la semaine avant les règles.' },
  { k: 'breath', l: '5 minutes de respiration par jour', ic: 'Wind', metric: 'pms', how: 'Avec le guide vibrant de l’app.' },
  { k: 'coffee', l: 'Moins de café avant les règles', ic: 'Coffee', metric: 'pms', how: 'Une tasse maximum pendant les 7 jours avant.' },
  { k: 'alcohol', l: 'Sans alcool la semaine avant', ic: 'Wine', metric: 'head', how: 'Compare tes jours de mal de tête.' },
  { k: 'mag', l: 'Magnésium', ic: 'Orange', metric: 'pms', how: 'Preuves limitées : c’est justement l’intérêt de tester sur toi.', caution: 'Demande l’avis de ton pharmacien, surtout si tu prends un traitement ou si tes reins sont fragiles.' },
  { k: 'screen', l: 'Pas d’écran 1 heure avant de dormir', ic: 'DeviceMobileSlash', metric: 'sleep', how: 'Tous les soirs.' },
  { k: 'other', l: 'Mon idée', ic: 'Lightbulb', metric: 'pms', how: 'Écris ce que tu veux tester.' },
];
