# Nacre

Application Android de suivi des règles, de la fertilité et de la grossesse. Sans compte, sans publicité : le journal est chiffré et reste dans le téléphone.

## Installer

Ouvre la [dernière version](https://github.com/nathancpts/nacre/releases/latest) depuis le téléphone, télécharge `nacre.apk`, puis ouvre le fichier. Android demande une fois d'autoriser l'installation depuis le navigateur.

Il faut Android 8 ou plus récent. Les personnes qui reçoivent l'app n'ont aucune clé ni aucun mot de passe à saisir.

## Publier une mise à jour

1. Envoie tes changements sur la branche `main`.
2. GitHub teste, fabrique l'APK, le signe et crée une version (onglet Actions, « Publier une mise à jour »).
3. Les téléphones la détectent dans la journée et proposent de l'installer. Le journal reste en place.

Les messages de commit deviennent la note de mise à jour que lisent les utilisatrices : écris-les en français clair. Un message qui commence par `interne :` n'y apparaît pas.

Pour passer de 1.0 à 1.1, change `version` dans `package.json`. Le dernier nombre augmente tout seul.

## Ajouter un article

Les articles sont dans `content/articles.json`, lu directement par l'app : pas besoin de publier une version.

1. Ajoute l'article en tête de liste, sur le modèle des autres.
2. Donne le lien d'origine (`source`) et au moins trois vérifications (`checks`), sur deux sites différents ou plus.
3. Mets à jour la date `updated`, puis lance `npm run check:content`.

Champs principaux : `kind` (Nouveauté, Étude, Tendance ou Repère), `tags`, `key` (à retenir), `body` (résumé), `charts` (graphiques), `limits` (ce que l'étude ne dit pas), `you` (ce que ça change), `confidence` (élevée, moyenne ou à confirmer).

## La clé de signature

Android n'accepte une mise à jour que si elle porte la même signature. Le coffre `android/signature/nacre-release.p12` est chiffré ; son mot de passe est dans le secret `NACRE_KEY` du dépôt (Settings, Secrets and variables, Actions).

Garde une copie de ce mot de passe dans un gestionnaire de mots de passe. S'il est perdu, l'app installée ne pourra plus être mise à jour. Ne l'écris jamais dans un fichier du dépôt.

## Travailler sur le code

```
npm ci
npm run dev            # l'interface dans le navigateur
npm test               # calculs, prévisions, rappels
npm run build
node android/build.mjs --debug     # APK de test (SDK Android, ou paquets Debian : voir le fichier)
```

| Dossier | Contenu |
| --- | --- |
| `src/core` | calculs : cycle, prévisions, alertes, rappels, grossesse |
| `src/data` | catalogue de suivi, médicaments, contraceptions, infections, semaines de grossesse |
| `src/screens`, `src/ui` | écrans et composants |
| `android` | coque Android : chiffrement, notifications, mises à jour, partage |
| `design` | logo et images de l’app (pétales, script Python) |
| `content` | articles |

La branche `dev` lance un essai complet sur des téléphones virtuels (Android 11 et 15), avec captures d'écran.

## Limites

Nacre n'est ni un dispositif médical, ni une contraception. Les fiches ont été rédigées avec l'aide d'une IA à partir de sources officielles et scientifiques. Fais-les relire par une sage-femme, un médecin ou un pharmacien avant une diffusion large.

Le Play Store n'accepte pas qu'une app s'y mette à jour toute seule : pour y publier Nacre, il faudra retirer l'écran « Mise à jour » et les autorisations d'installation.

Licences : police Figtree (OFL), icônes Phosphor (MIT), voir `licences/`.
