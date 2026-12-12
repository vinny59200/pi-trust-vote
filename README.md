# Trust Vote — PI Planning

Application en français pour une squad de 20 personnes. Choisir un pseudonyme, déplacer le curseur de 0 à 5 par demi-point, ajouter éventuellement un commentaire et enregistrer. Reprendre le même pseudo pour modifier ou supprimer le vote. La suppression demande confirmation.

## Architecture

- Vinext et React servent la page et la route /api/vote sur le Worker ChatGPT Sites. Le navigateur conserve seulement la préférence de thème et un cookie de session HttpOnly, Secure, SameSite Strict valable huit heures.
- Définir les secrets VOTE_PASSWORD et SESSION_KEY dans Sites avant publication. Le second doit être aléatoire et long (32 octets minimum). Changer l'un des deux invalide les sessions. Ne jamais utiliser de variable publique pour ces valeurs.
- POST ouvre ou ferme la session. GET lit le tableau, PUT remplace le vote par clé composite, DELETE le supprime. Les écritures demandent X-Trust égal à 1. Les réponses ne sont pas mises en cache.
- Le binding DB de .openai/hosting.json pointe sur D1. db/schema.ts décrit team_members, cadences et votes. Les migrations SQL versionnées dans drizzle sont appliquées par Sites. db/seed.mjs initialise automatiquement la première cadence et les 20 pseudonymes à la première lecture authentifiée si aucune cadence n'existe. Aucun vote prérempli.
- La cadence dont l'identifiant est le plus élevé est active. Pour ouvrir la suivante, un administrateur peut exécuter sur la base concernée la requête INSERT INTO cadences (title,target) VALUES ('PI 02',4). Les votes précédents restent associés à leur cadence. Modifier le script de départ ne change pas les données déjà créées.
- Les moyennes excluent les absents et incluent les zéros. Les données sont relues toutes les 15 secondes dans les onglets visibles et à leur réactivation. Le CSV UTF-8 séparé par des points-virgules inclut les absents et les dates UTC.

## Exécution locale

Utiliser Node 24, npm et une base D1 locale vierge. Créer .dev.vars à la racine avec VOTE_PASSWORD et SESSION_KEY, une variable par ligne, uniquement avec des valeurs de développement.

```sh
npm ci
node --test
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_loving_infant_terrible.sql
npm run dev
```

Appliquer chaque nouvelle migration une seule fois dans l'ordre. Utiliser npm run db:generate après modification du schéma. Les tests Node emploient SQLite en mémoire et deux clients avec cookies séparés. Pour la recette, ouvrir deux profils de navigateur, saisir le code dans chacun, enregistrer 0 puis 4,5 et vérifier le changement dans le second avant de supprimer le vote.

## Limites du prototype

L'accès est collectif. Toute personne connaissant le code peut lire, exporter, modifier ou supprimer les votes des autres. La dernière écriture sur un pseudo gagne. Répartir les pseudonymes avant le vote. Aucune limitation applicative des essais de connexion. Réserver ce prototype à des données fictives ou non sensibles. Ne pas partager le code dans le dépôt. GitHub conserve les sources, la publication se fait séparément via Sites.
