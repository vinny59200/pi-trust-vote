# Trust Vote — PI Planning

## Voter

Saisir son nom ou pseudonyme, son rôle et le code collectif. Un nom inconnu crée un profil. Réutiliser le même nom pour retrouver son vote. La casse et les espaces superflus sont ignorés, les accents sont significatifs. Les homonymes doivent choisir des pseudonymes distincts. Un profil existant conserve son rôle.

Choisir Digit ou Solaris pour un DEV, puis une note de 0 à 5 par demi-point. Le commentaire est facultatif (500 caractères maximum). Les deux moyennes d’équipe utilisent les votes individuels des développeurs. La moyenne DEV pondère chaque votant de manière égale. Zéro est inclus, une absence est exclue. La participation est calculée sur la liste des inscrits et importés, y compris les personnes qui n’ont pas voté.

## Importer

Après connexion, cliquer sur Importer au-dessus du classement et coller jusqu’à 80 lignes par lot. Chaque ligne commence par 🔍 pour TEST, 🚀 pour DEV ou 🧭 pour PO/BA. Exemple fictif :

    🔍 Profil A
    🚀 Profil B
    🧭 Profil C

Les profils déjà connus sont conservés sans modification. Les doublons de rôles contradictoires dans le même lot sont rejetés. Aucun utilisateur par défaut. L’équipe du développeur sera renseignée lors de son vote. L’import est accessible à tout participant connecté.

## Administrer

- La croix rouge de chaque ligne demande le code d’administration avant d’effacer le participant et ses votes sur toutes les cadences.
- Pour terminer le vote, exporter si besoin le CSV avant de cliquer sur « Clôturer et effacer les données ». Entrer le code administrateur et taper EFFACER. Cette action manuelle supprime les lignes des trois tables dans une transaction et invalide les sessions. La prochaine inscription recrée PI 01 avec un objectif de 4. Les copies CSV téléchargées et d’éventuelles sauvegardes de la plateforme restent hors de portée de l’application.
- L’actualisation se fait toutes les 15 secondes sur les onglets visibles et à leur réactivation. Le thème est mémorisé sur l’appareil. Les animations respectent la préférence de réduction des mouvements.

## Architecture et configuration

Vinext, React, Worker ChatGPT Sites et D1 via le binding DB. Le schéma Drizzle se trouve dans db/schema.ts, les migrations SQL dans drizzle et l’initialisation dans db/seed.mjs. L’identifiant de cadence le plus élevé est actif. Les votes sont uniques par couple cadence et membre. Le code interne PO est présenté comme PO/BA, y compris dans le CSV.

Définir trois secrets côté serveur dans Sites avant publication.

- VOTE_PASSWORD pour la connexion collective
- ADMIN_PASSWORD pour les deux suppressions administratives
- SESSION_KEY aléatoire de 32 octets minimum pour signer les cookies

La route /api/vote utilise GET pour les statistiques, POST pour la connexion, la déconnexion et l’import, PUT pour voter et DELETE pour retirer son vote ou administrer. Les écritures exigent X-Trust égal à 1. Le cookie HttpOnly, Secure, SameSite Strict est valable huit heures et lié à un identifiant aléatoire du participant. Le serveur détermine le votant à partir de la session.

Protection de prototype uniquement. Avec le mot de passe collectif, chacun peut reprendre un nom existant, consulter les commentaires, voter sous ce nom et exporter les résultats. Aucune limitation applicative des essais. Utiliser uniquement des informations non sensibles. Ne pas versionner les secrets, les listes nominatives ou les exports.

## Développement

Node 24 et npm. Définir les trois variables dans .dev.vars avec des valeurs locales distinctes. Sur une base locale vierge :

```sh
npm ci
node --test
npm run build
for migration in drizzle/*.sql
do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$migration"
done
npm run dev
```

Appliquer chaque migration une seule fois dans l’ordre. Utiliser npm run db:generate après modification du schéma. Les tests emploient SQLite en mémoire et des clients dont les cookies sont séparés. GitHub conserve les sources, la publication se fait via Sites.
