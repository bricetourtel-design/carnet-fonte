# Coquilles natives (stores)

L'app reste `../index.html`. Ce dossier l'emballe pour l'App Store, sans la modifier.

- `prepare-www.sh` copie l'app dans `www/` ; `npm run ios` copie puis synchronise le projet Xcode.
- `ios/` : projet Xcode généré par Capacitor 8.6.2, puis ajusté à la main : iPhone seul, portrait,
  textes d'accès caméra et photos (`App/Info.plist`), manifeste de confidentialité (`App/PrivacyInfo.xcprivacy`),
  icône et écran de lancement tirés de `assets/`.
- Envoi sur TestFlight : workflow « iOS : envoi sur TestFlight » (GitHub Actions, Mac de GitHub).
  Secrets : `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`.
- Le numéro de build est le numéro d'exécution du workflow ; la version affichée se choisit au lancement.
