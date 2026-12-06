# Gymon — consignes techniques

Ce dépôt est **public** et ne contient que l'application. Règles du coach et du Gymon, contexte, décisions, organisation et business sont dans le document Claude privé du propriétaire : https://claude.ai/artifact/3cgRPQyaPkfaAqKMZ9M2qi (outils Claude Docs). Le lire avant de modifier une règle, et le mettre à jour dans la foulée. Ne rien écrire de cela dans le dépôt, ni dans les messages de commit.

## L'app
- Tout est dans `index.html` (CSS puis JS), zéro dépendance, zéro build ; `sw.js` pour le hors ligne ; photos dans `img/`.
- Données dans `localStorage`, clé `carnet-fonte.v1`, objet `S = {profile, workouts}`.
- `stores/` : coquilles natives pour les stores (Capacitor, iOS ; identifiant définitif `fr.carnetfonte.app`). Seule exception à « zéro dépendance » : elles copient l'app sans la modifier (`stores/prepare-www.sh`). Envoi TestFlight par `.github/workflows/ios-testflight.yml`, lancé à la main. `IN_STORE_APP` est vrai dans l'app iPhone et dans l'app Android (TWA, `IN_TWA`) : aucune statistique. `NATIVE` n'est vrai que dans l'app iPhone : fichier de l'app en plus de `localStorage` (`natSave`/`natBoot`), partage natif, notification de fin de repos, écran allumé ; appels par `nat(plugin, méthode, options)`, sans script Capacitor dans la page. Test : `tests/native.js`.
- `legal/` : confidentialité, conditions, mentions légales ; adresses données aux stores, ne pas les renommer.

## Stores (Google Play, App Store)
- État et déclarations : `stores/ETAT.md`. Le lire avant de modifier l'app, le mettre à jour après chaque action sur un store.
- **Un push sur `main` part aussi dans l'app Android du Play Store** (elle affiche le site). L'app iPhone, elle, ne change qu'après le workflow TestFlight.
- Ne jamais changer : `fr.carnetfonte.app`, l'adresse `/carnet-fonte/`, `start_url` et `scope` de `manifest.json`, les adresses de `legal/`.
- Rester conforme à ce qui a été déclaré : aucune nouvelle requête réseau, donnée envoyée, permission, publicité ou achat sans mise à jour préalable de `legal/confidentialite.html` et des déclarations des stores (accord du propriétaire).

## À ne jamais casser
1. Aucune dépendance, aucun serveur, aucune IA dans l'app. Les données restent dans le téléphone.
2. Un stade, une fidélité, un niveau de muscle ne se perdent jamais par une mise à jour : toute migration prévoit les utilisateurs existants.
3. Ne pas changer les identifiants d'exercices (`EX`, `GRAVL`, `gx-*`), la clé `localStorage`, ni le champ `app:"carnet-fonte"` des exports.
4. Lire le bloc entier avant de modifier ; style existant ; échapper avec `esc()` ; rendu différé via `softRender`/`flushPending`.
5. Aucune donnée personnelle, capture d'écran ou CSV dans le dépôt.

## Livrer
1. Changement de calcul voulu : `node tests/regression.js --update` avant, comparer après.
2. Tests : `node tests/regression.js`, `coach.js`, `creature.js`, `guide.js`, `idees.js`, `taps.js`, `team.js`, `options.js`, `noxwell.js`, `progression.js`, `native.js` (Node + Playwright, Chromium).
3. Incrémenter `APP_VERSION` (`index.html`) et `CACHE` (`sw.js`).
4. Commit en français, signé avec l'adresse personnelle du propriétaire.
5. Un push sur `main` déploie chez les testeurs (GitHub Pages) : seulement après accord du propriétaire, tests verts.
