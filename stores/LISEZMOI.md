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
- `android/` : Trusted Web Activity générée par Bubblewrap 1.27.0 (`twa-manifest.json`). Elle ouvre le site
  `bricetourtel-design.github.io/carnet-fonte/` en plein écran : les données restent celles de Chrome, les mises à jour suivent `main`.
- Le plein écran exige `/.well-known/assetlinks.json` à la racine de `bricetourtel-design.github.io` (dépôt du même nom),
  avec l'empreinte SHA-256 de la clé de signature de Google Play (Play Console › Intégrité de l'app).
- Fichier .aab signé : workflow « Android : fichier pour le Play Store ». Secrets : `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`
  (clé d'envoi ; la clé de l'app est gardée par Google).

## App Store Connect sans clic
- Workflow « iOS : fiche App Store » (`stores/fastlane/`, clé API) : `identifiant` enregistre `fr.carnetfonte.app` et vérifie la fiche ;
  `fiche` envoie textes (`metadata/`), captures refaites depuis l'app (`tools/captures.js`, profil fictif), classification (`fastlane/age.json`)
  et contact de vérification (secrets `REVIEW_*`, facultatifs) ; `soumettre` fait la même chose puis envoie à la vérification.
- Sur la branche de travail, modifier `fastlane/lancer-fiche.txt` (action) ou `fastlane/lancer-testflight.txt` (version) lance le workflow correspondant.
- Restent à la main dans App Store Connect : création de la fiche, prix et disponibilité, confidentialité de l'app (« Données non collectées »).
