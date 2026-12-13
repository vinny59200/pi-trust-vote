# Trust Vote — PI Planning

## Voter

Saisir son nom ou pseudonyme, son rôle et le code collectif. Un nom inconnu crée un profil. Réutiliser le même nom pour retrouver son vote. La casse et les espaces superflus sont ignorés, les accents sont significatifs. Les homonymes doivent choisir des pseudonymes distincts. Un profil existant conserve son rôle.

Choisir Digit ou Solaris pour un DEV, puis une note de 0 à 5 par demi-point. Le commentaire est facultatif (500 caractères maximum). Les deux moyennes d’équipe utilisent les votes individuels des développeurs. La moyenne DEV pondère chaque votant de manière égale. Zéro est inclus, une absence est exclue. La participation est calculée sur la liste des inscrits, y compris les personnes qui n’ont pas voté.

Après chaque enregistrement ou modification, une fenêtre récapitule le nom, le rôle, l’équipe éventuelle, la note et le commentaire transmis. Fermer avec le bouton ou la touche Échap. Cette confirmation n’exige aucune nouvelle soumission.

## Administrer

- La croix rouge de chaque ligne demande le code d’administration avant d’effacer le participant et ses votes sur toutes les cadences.
- Pour terminer le vote, exporter si besoin le CSV avant de cliquer sur « Clôturer et effacer les données ». Entrer le code administrateur et taper EFFACER. Cette action manuelle supprime les lignes des trois tables dans une transaction et invalide les sessions. La prochaine inscription recrée PI 01 avec un objectif de 4. Les copies CSV téléchargées et d’éventuelles sauvegardes de la plateforme restent hors de portée de l’application.
- L’actualisation se fait toutes les 15 secondes sur les onglets visibles et à leur réactivation. Le thème est mémorisé sur l’appareil. Les animations respectent la préférence de réduction des mouvements.

## Déploiement de la branche supabase

Le répertoire docs est déjà compilé pour GitHub Pages. La racine charge le même site grâce à index.html et sa base relative. Les fichiers Vinext et D1 hérités de main ne servent pas à cette version.

1. Dans le projet Supabase correspondant à lib/supabase.mjs, ouvrir SQL Editor et exécuter supabase/setup.sql. La Data API doit exposer public et la fonction pi_trust_vote. Laisser pi_trust privé. Le script suppose pgcrypto dans extensions.
2. Exécuter une copie privée de supabase/passwords.sql en changeant les deux valeurs déclarées en tête du bloc. Utiliser deux codes longs et distincts. Ne jamais les enregistrer dans Git. Une rotation invalide toutes les sessions. Garder les requêtes contenant les codes confidentielles.
3. Dans GitHub, Settings → Pages → Deploy from a branch → supabase → /(root) ou /docs → Save. Vérifier la disponibilité de Pages sur le forfait du dépôt privé et la visibilité souhaitée. Si nécessaire, pousser une modification de docs après activation.
4. Tester avec deux pseudonymes fictifs depuis le réseau autorisé, puis les supprimer. Vérifier les règles de l’entreprise avant de recueillir des votes nominatifs.

Le projet utilise la clé publiable du fichier fourni. Ne jamais utiliser de clé secrète ou service_role côté navigateur. Si le projet change, remplacer URL et clé publiable dans lib/supabase.mjs puis reconstruire. Les anciennes tables publiques et la base ChatGPT Sites restent séparées. Aucune reprise de données. Vérifier séparément les droits sur les anciennes tables.

Le code partagé permet de reprendre tout profil connu. Les votes sont visibles par le groupe. Ce dispositif convient à un vote informel entre personnes de confiance. La session dure huit heures au maximum et son jeton est conservé dans sessionStorage. Éviter les scripts non fiables sur la même origine. Prévoir une limitation des tentatives et une authentification individuelle pour des usages plus sensibles.

## Reconstruction et tests

Avec Node 22.13+ depuis la racine, dans un répertoire de travail sans node_modules, sous Linux ou macOS

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" vite@7.3.8 react@19.3.1 react-dom@19.3.1 lucide-react@1.31.0 @electric-sql/pglite@0.6.3
ln -s "$deps/node_modules" node_modules
node supabase/test.mjs
sh pages/build.sh
```

Le test utilise une base PostgreSQL éphémère locale. Le script de compilation régénère entièrement docs. Versionner ce dossier et index.html à la racine avec les sources.
