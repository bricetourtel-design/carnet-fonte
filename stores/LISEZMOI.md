# Coquilles natives (stores)

L'app reste `../index.html`. Ce dossier l'emballe pour l'App Store, sans la modifier.

- `prepare-www.sh` copie l'app dans `www/` ; `npm run ios` copie puis synchronise le projet Xcode.
- `ios/` : projet Xcode généré par Capacitor 8.6.2, puis ajusté à la main : iPhone seul, portrait,
  textes d'accès caméra et photos (`App/Info.plist`), manifeste de confidentialité (`App/PrivacyInfo.xcprivacy`),
  icône et écran de lancement tirés de `assets/`.
- Envoi sur TestFlight : workflow « iOS : envoi sur TestFlight » (GitHub Actions, Mac de GitHub).
  Secrets : `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`.
- Le numéro de build est le numéro d'exécution du workflow ; la version affichée se choisit au lancement.

## Android
- `android/` : coque Capacitor, comme l'iPhone (depuis le 23 déc. 2026 ; avant : Trusted Web Activity qui ouvrait le site dans Chrome).
  La page est embarquée (`prepare-www.sh`, `npx cap sync android`) : une nouvelle version passe par le Play Store.
  Plugins (`capacitor.config.json`, `android.includePlugins`) : fichiers, partage, écran allumé, App (lien de retour) et Browser (onglet Chrome) ;
  pas de notifications (permission non déclarée). Le Gymon est écrit dans `files/gymon/donnees.json`, sauvegardé par Android avec le compte Google.
- Passage depuis l'ancienne app : `MainActivity` pose `files/gymon/depuis-chrome.txt` au premier lancement d'une mise à jour ; la page ouvre alors
  une fois `…/carnet-fonte/?vers-app=1` dans Chrome, qui renvoie le Gymon par `fr.carnetfonte.app://transfert?d=…` (`handoffWeb`/`handoffStart`).
  Essai sur téléphone simulé dans le workflow : `tools/essai-android.sh`.
- `assetlinks.json` à la racine de `bricetourtel-design.github.io` ne sert plus qu'à l'ancienne app ; le garder.
- Fichier .aab signé : workflow « Android : fichier pour le Play Store ». Secrets : `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`
  (clé d'envoi ; la clé de l'app est gardée par Google).
- Envoi automatique dans le test fermé : même workflow, `envoi` = `verifier` (essaie la clé) ou `test-ferme` (fabrique, essaie, signe, envoie). Secret `PLAY_SERVICE_ACCOUNT_JSON`.
  Notes : `metadata/fr-FR/android/release_notes.txt` (500 caractères au plus), à réécrire à chaque version. Essai sans réseau : `node tools/essai-envoi-play.js`. Jamais la production.

## App Store Connect sans clic
- Workflow « iOS : fiche App Store » (`stores/fastlane/`, clé API) : `identifiant` enregistre `fr.carnetfonte.app` et vérifie la fiche ;
  `fiche` envoie textes (`metadata/`), captures refaites depuis l'app (`tools/captures.js`, profil fictif), classification (`fastlane/age.json`)
  et contact de vérification (secrets `REVIEW_*`, facultatifs) ; `soumettre` fait la même chose puis envoie à la vérification.
- Sur la branche de travail, modifier `fastlane/lancer-fiche.txt` (action) ou `fastlane/lancer-testflight.txt` (version) lance le workflow correspondant.
- Restent à la main dans App Store Connect : création de la fiche, prix et disponibilité, confidentialité de l'app (« Données non collectées »).
