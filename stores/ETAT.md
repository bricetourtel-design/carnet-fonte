# État des stores

À lire avant de toucher à l'app ; à mettre à jour (date en tête de ligne) après chaque action sur un store.
Identifiant définitif, Android et iOS : `fr.carnetfonte.app`. Nom affiché : Gymon.

## Google Play — test fermé en préparation

| Élément | État |
| --- | --- |
| Type d'app | Jusqu'à la 1.0 (5) : Trusted Web Activity (le site dans Chrome, données de Chrome). **À partir de la 1.1 (23 déc. 2026, accord du propriétaire)** : coque Capacitor comme l'iPhone, Gymon dans un fichier de l'app, sauvegardé par Android (compte Google) ; reprise automatique du Gymon resté dans Chrome au premier lancement après la mise à jour. Caméra déclarée (QR code, photo de machine). Essai réel du passage (vrai Chrome, site en ligne, 40 séances) réussi 3 fois sur 3 sans toucher, le 24 déc. 2026 (workflow « Android : essai du passage depuis Chrome »). |
| Mises à jour | Tant que la 1.0 (5) est installée : chaque push sur `main` arrive dans l'app. Avec la 1.1 : seulement par un nouveau fichier .aab (workflow), comme l'iPhone. La page `?vers-app=1` doit rester sur `main`. |
| Version envoyée | 1.0 (4), 13 déc. 2026, test fermé Alpha, envoyée pour examen. La 1.0 (2) plantait à l'ouverture (R8 renommait LauncherActivity) : compactage coupé, contrôle dans le workflow. La 1.0 (4) plantait encore (écran `ManageDataLauncherActivity` absent du manifeste) : **1.0 (5)** construite le 17 déc. 2026 et envoyée dans le test fermé par le propriétaire ; s'ouvre chez lui |
| Version 1.1 | **1.1 (12) envoyée dans le test fermé Alpha le 31 déc. 2026 (12 h 12 UTC)**, accord du propriétaire, par l'envoi automatique, page `2026-12-30 a` de la branche. Examen de Google possible avant l'arrivée chez les testeurs |
| Pays | France, Belgique, Suisse, Luxembourg, Canada |
| Testeurs | Liste « Testeurs Gymon » : 1 sur 12 au 6 déc. ; 14 jours de test fermé exigés avant la production |
| Liaison site-app | `/.well-known/assetlinks.json` dans le dépôt `bricetourtel-design.github.io` (GitHub Pages activé le 13 déc. 2026, fichier en ligne : plein écran) (clé de signature Google Play `97:78:5A:…:FD:F9` + clé d'envoi `63:34:72:…:39:15`) |
| Envoi automatique | Marche depuis le 31 déc. 2026 : workflow « Android : fichier pour le Play Store » lancé sur la branche claude/lucid-fermat-la5xv4 (`envoi` = `test-ferme`), secret `PLAY_SERVICE_ACCOUNT_JSON` (compte de service `gymon-envoi`, canaux de test seulement). Chaque envoi : accord du propriétaire |
| Fichier .aab | Workflow « Android : fichier pour le Play Store » ; secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD` |

## App Store — Gymon 1.0.5 acceptée (30 déc. 2026)

| Élément | État |
| --- | --- |
| Type d'app | Copie embarquée (Capacitor 8.6.2) : `index.html`, `img/`, `legal/` copiés dans l'app |
| Mises à jour | **Pas automatiques** : une modification n'arrive sur iPhone qu'après le workflow « iOS : envoi sur TestFlight » puis la revue Apple |
| Compte | Apple Developer payé le 5 déc. 2026, actif le 13 déc. 2026 |
| Fiche App Store Connect | « Gymon », id 6846711517, SKU `gymon-ios` ; clé API « API_gymon » (Admin) ; secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`, `REVIEW_FIRST_NAME`, `REVIEW_LAST_NAME`, `REVIEW_PHONE` |
| Version | 13 déc. 2026 : 1.0 build 3, puis build 4 (main 8536c5f) sur TestFlight ; build 4 choisi pour la vérification |
| Fiche | Remplie par le workflow « iOS : fiche App Store » : textes `stores/metadata/fr-FR/` et `apple/`, 4 captures refaites depuis l'app (1290 × 2796), Santé et forme / Style de vie, copyright « 2026 Gymon », classification 4+ (`fastlane/age.json`, santé et bien-être : oui), contenus tiers déclarés (photos libres) |
| Déclaré à la main (13 déc.) | Prix 0 € ; France, Belgique, Suisse, Luxembourg, Canada ; confidentialité « Données non collectées » ; DSA non professionnel |
| Vérification | 1.0 (build 4) acceptée par Apple le 13 déc. 2026 (23 h UTC), en vente (READY_FOR_SALE) ; publication automatique. 1.0.1 (build 5, transfert complet) sur TestFlight. Une 1.0.2 a ensuite été approuvée par Apple (train 1.0.1 fermé). Import Gravl retiré de l'app le 22 déc. 2026 (absent de la 1.0.2, revenu dans la 1.0.3 par une fusion : partira avec la prochaine version iPhone). 19 déc. 2026 : **1.0.3** envoyée sur TestFlight depuis main 606c165 (fin du test web, « Coller mon Gymon » d'un seul toucher), puis **build 10** depuis main 1f5ac6f (+ fenêtre « Partager Gymon » contre de l'aura) ; c'est le build 10 à envoyer en vérification, sur accord du propriétaire. **20 déc. 2026 : 1.0.3 (build 10) envoyée à la vérification d'Apple** (workflow « iOS : fiche App Store », action soumettre, depuis la branche claude/lucid-fermat-la5xv4 ; Nouveautés dans `metadata/fr-FR/apple/release_notes.txt`) ; publication automatique à l'acceptation. Risque signalé : aura donnée pour un partage (règle 3.2.2). **20 déc. 2026, 21 h 07 UTC : 1.0.3 (build 10) acceptée par Apple**, publication automatique |
| Avertissement Apple | ITMS-90725 (builds 7, 9, 10, 11) : compilé avec le SDK iOS 26.2 ; **à partir d'avril 2027, envois seulement avec le SDK iOS 27 (Xcode 27)** : mettre à jour l'image macOS du workflow TestFlight avant |
| Signature | Archive non signée, signature App Store gérée par Apple à l'export (aucun appareil ni certificat à garder) |
| Captures | 25 déc. 2026 : celles de la fiche (1.0 à 1.0.4) montrent le bandeau web « Gymon est sur l'App Store ! … Passer à l'app ». `tools/captures.js` les fait maintenant comme dans l'app iPhone (faux pont natif, échoue sinon) : les nouvelles partiront avec la prochaine version envoyée (`soumettre`) ; une version acceptée ne peut plus changer ses captures |
| Règle Apple | Ne pas citer Android ni Google Play dans l'app iPhone ni dans sa fiche (`NATIVE`/`PLATFORM`) |

## Suivi des mails (gymon.contact@gmail.com)

Tâche programmée une fois par jour à 8 h 43, heure de Paris (toutes les 4 h du 20 au 21 déc. 2026) : mails Apple, Google Play et demandes d'accès Android ; corrections préparées sur la branche, rien sur main sans accord.
**1.0.4 (23 déc. 2026, demande du propriétaire)** : sur main 0cb2a21 (site et app Android), puis build 11 sur TestFlight. Contenu : programme figé, professeur et essais, retours de séance, point des 4 semaines, programme adapté au joueur, import Gravl retiré. Aucune nouvelle requête réseau, donnée ni permission. **Envoyée à la vérification d'Apple le 23 déc. 2026 (00 h 33 UTC)** ; publication automatique à l'acceptation. **Acceptée le 23 déc. 2026 (17 h 11 UTC).**

**24 déc. 2026, accord du propriétaire** : version `2026-12-24 c` sur main (site et app Android 1.0) : point des 4 semaines enrichi, ressenti demandé pour valider une séance, programme proposé d'après les vraies séances, export réparé sur Android, repas des exercices au poids du corps, charge demandée. Aucune nouvelle requête réseau, donnée ni permission. **App Android 1.1** : fichier 1.1 (8) construit le 23 déc. (sans ces changements) ; 1.1 (9) construit le 24 déc. avec eux (essai sur téléphone simulé réussi) ; envoi dans la Play Console à faire par le propriétaire. iPhone : partira avec la version après la 1.0.4.

**1.0.5 (build 12), 30 déc. 2026, accord du propriétaire** : **envoyée à la vérification d'Apple à 11 h 35 UTC** (workflow « iOS : fiche App Store », exécution 21, depuis fdb6bf3 de la branche claude/lucid-fermat-la5xv4) ; publication automatique à l'acceptation. Contenu : version du 24 déc. (déjà sur le site) et fin du repos avec bips. Captures refaites sans le bandeau web. **Acceptée le 30 déc. 2026 (19 h 38 UTC).**

Dernière vérification des mails : 2026-12-31T07:45Z (1.0.5 build 12 acceptée par Apple le 30 déc. ; avertissement ITMS-90725 déjà connu ; rien de la Play Console, aucune demande d'accès Android ; Android 1.1 pas encore envoyée).

## Ce qui a été déclaré aux stores (le code doit rester conforme)

- **Données** : 6 déc. 2026, à la demande du propriétaire, **plus aucune statistique dans les apps des stores** (`IN_STORE_APP` : app iPhone et app Android TWA, détectée par le référent `android-app://fr.carnetfonte.app`). GoatCounter ne reste que sur la version web des testeurs. **À faire dans la Play Console : Sécurité des données › « Aucune donnée collectée »** (la déclaration du 6 déc. disait « Interactions avec l'appli, Analyse, facultatives »). App Store : étiquette « Données non collectées ». Aucun compte, aucune autre donnée collectée.
- **Aucun identifiant publicitaire** (pas de permission `AD_ID`), aucune publicité, aucune bibliothèque Google Play Services ou Firebase.
- **Santé** : activité physique et remise en forme ; nutrition et gestion du poids (objectif de perte de poids du Pr Noxwell, calories). Pas un dispositif médical.
- **Public** : 13 ans et plus ; classification PEGI 3. Aucun échange de contenu entre utilisateurs par un serveur.
- **Achats** : aucun pour l'instant (abonnement prévu plus tard).
- **App iPhone, 6 déc. 2026** : modules natifs Filesystem (copie des données dans un fichier de l'app, compris dans la sauvegarde iCloud), Share (sauvegarde et image par la feuille de partage), Local Notifications (fin du repos écran verrouillé, demandée au 1er repos), Keep Awake (écran allumé en séance). Rien ne sort du téléphone. Manifeste de confidentialité : horodatage de fichiers C617.1 ajouté. Transfert depuis Safari : « Tu avais déjà Gymon ? » au premier lancement, avec le fichier de sauvegarde habituel.
- **Fin du repos, 30 déc. 2026 (demande du propriétaire, sur la branche ; **1.0.5 build 12 sur TestFlight le 30 déc. 2026, 10 h 58 UTC**, depuis 1017104, essayée par le propriétaire sur son iPhone : écouteurs en silencieux, écran verrouillé avec et sans silencieux, tout marche)** : iPhone seulement. La notification existante sonne (3 bips, `gymon-repos.wav`) et part à la bonne heure (avant : muette, et partie dès le verrouillage d'après le code du module). Module natif `GymonSound` (`SceneDelegate.swift`) : bips dans les écouteurs même en mode silencieux, musique baissée un instant. Aucune nouvelle permission, donnée ni requête réseau, pas de mode arrière-plan. Android : toujours pas de notification.
- **Boîte à idées, 13 déc. 2026** : l'ampoule ouvre la messagerie du téléphone (mailto vers gymon.contact@gmail.com) ; rien ne part sans l'utilisateur. Retour facultatif : pas une collecte au sens d'Apple et de Google. Politique de confidentialité mise à jour.
- **Passage web → app** : bandeau sur la version web prêt mais **éteint** (`STORE_LIVE` dans `index.html`) ; à allumer store par store, sur accord du propriétaire, quand la fiche est publique **et** que l'app contient le transfert complet (iPhone : 1.0.1 ou plus ; la 1.0 en vérification ne reprend pas les réglages). Test : `tests/native.js`.
- **Passage web → app, 19 déc. 2026** : Réglages › « Passer à l'app » (web, iPhone et Android). iPhone : « Copier mon Gymon » met la sauvegarde dans le presse-papiers, l'app la lit sur un toucher (« Coller mon Gymon », accord de collage d'iOS), case à coller à la main sinon ; rien ne sort du téléphone, aucune permission ni clé Info.plist. Android avec Chrome : rien à transférer (la TWA partage les données de Chrome). Le bouton « Coller » n'arrive dans l'app iPhone qu'avec la prochaine version TestFlight ; d'ici là, Réglages › Restaurer une sauvegarde accepte le texte collé. Confidentialité : mention du presse-papiers ajoutée (19 déc.).
- **Fin du test web, 19 déc. 2026 (demande du propriétaire)** : la version web affiche en grand à chaque ouverture (et au retour après 30 min) « Merci pour ton aide sur le test de cette première version », avec « Copier mon Gymon », le lien App Store et, pour Android, une demande d'accès par e-mail (mailto gymon.contact@gmail.com, adresse Gmail à donner) tant que le test fermé n'est pas validé. `STORE_LIVE.ios` passé à vrai ; `STORE_LIVE.android` reste faux. Sur main le 19 déc. 2026 (862e5be). Dans l'app : « Tu avais déjà un Gymon ? » colle d'un seul toucher le Gymon copié ; Réglages › « Récupérer mon Gymon (coller) » et « Coller mon Gymon » en tête de Restaurer une sauvegarde (prochaine version TestFlight).
- **Adresses publiées** : politique de confidentialité `legal/confidentialite.html`, site `/carnet-fonte/`, contact gymon.contact@gmail.com.

Toute nouvelle requête réseau, donnée envoyée, permission, publicité, achat ou fonction de santé oblige à mettre à jour la politique de confidentialité **et** les déclarations des stores **avant** le push sur `main` : prévenir le propriétaire.
