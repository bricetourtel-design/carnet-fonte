# État des stores

À lire avant de toucher à l'app ; à mettre à jour (date en tête de ligne) après chaque action sur un store.
Identifiant définitif, Android et iOS : `fr.carnetfonte.app`. Nom affiché : Gymon.

## Google Play — test fermé en préparation

| Élément | État |
| --- | --- |
| Type d'app | Trusted Web Activity : l'app affiche le site `https://bricetourtel-design.github.io/carnet-fonte/`. Données = celles de Chrome. |
| Mises à jour | **Automatiques : chaque push sur `main` arrive aussi dans l'app du Play Store.** Un nouveau fichier .aab n'est nécessaire que si `stores/android/` change. |
| Version envoyée | 1.0 (4), 13 déc. 2026, test fermé Alpha, envoyée pour examen. La 1.0 (2) plantait à l'ouverture (R8 renommait LauncherActivity) : compactage coupé, contrôle dans le workflow. La 1.0 (4) plantait encore (écran `ManageDataLauncherActivity` absent du manifeste) : **1.0 (5)** construite le 17 déc. 2026, à envoyer dans le test fermé |
| Pays | France, Belgique, Suisse, Luxembourg, Canada |
| Testeurs | Liste « Testeurs Gymon » : 1 sur 12 au 6 déc. ; 14 jours de test fermé exigés avant la production |
| Liaison site-app | `/.well-known/assetlinks.json` dans le dépôt `bricetourtel-design.github.io` (GitHub Pages activé le 13 déc. 2026, fichier en ligne : plein écran) (clé de signature Google Play `97:78:5A:…:FD:F9` + clé d'envoi `63:34:72:…:39:15`) |
| Fichier .aab | Workflow « Android : fichier pour le Play Store » ; secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD` |

## App Store — Gymon 1.0 en ligne (14 déc. 2026)

| Élément | État |
| --- | --- |
| Type d'app | Copie embarquée (Capacitor 8.6.2) : `index.html`, `img/`, `legal/` copiés dans l'app |
| Mises à jour | **Pas automatiques** : une modification n'arrive sur iPhone qu'après le workflow « iOS : envoi sur TestFlight » puis la revue Apple |
| Compte | Apple Developer payé le 5 déc. 2026, actif le 13 déc. 2026 |
| Fiche App Store Connect | « Gymon », id 6846711517, SKU `gymon-ios` ; clé API « API_gymon » (Admin) ; secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`, `REVIEW_FIRST_NAME`, `REVIEW_LAST_NAME`, `REVIEW_PHONE` |
| Version | 13 déc. 2026 : 1.0 build 3, puis build 4 (main 8536c5f) sur TestFlight ; build 4 choisi pour la vérification |
| Fiche | Remplie par le workflow « iOS : fiche App Store » : textes `stores/metadata/fr-FR/` et `apple/`, 4 captures refaites depuis l'app (1290 × 2796), Santé et forme / Style de vie, copyright « 2026 Gymon », classification 4+ (`fastlane/age.json`, santé et bien-être : oui), contenus tiers déclarés (photos libres) |
| Déclaré à la main (13 déc.) | Prix 0 € ; France, Belgique, Suisse, Luxembourg, Canada ; confidentialité « Données non collectées » ; DSA non professionnel |
| Vérification | 1.0 (build 4) acceptée par Apple le 13 déc. 2026 (23 h UTC), en vente (READY_FOR_SALE) ; publication automatique. 1.0.1 (build 5) et 1.0.2 (build 6) jamais envoyées. **1.0.2 (build 7)** envoyée à la vérification le 14 déc. 2026 (transfert complet, programme du Pr Noxwell compris ; import Gravl retiré), publication automatique. Une mise à jour demande `version=` dans `lancer-fiche.txt` et `apple/release_notes.txt` |
| Signature | Archive non signée, signature App Store gérée par Apple à l'export (aucun appareil ni certificat à garder) |
| Règle Apple | Ne pas citer Android ni Google Play dans l'app iPhone ni dans sa fiche (`NATIVE`/`PLATFORM`) |

## Ce qui a été déclaré aux stores (le code doit rester conforme)

- **Données** : 6 déc. 2026, à la demande du propriétaire, **plus aucune statistique dans les apps des stores** (`IN_STORE_APP` : app iPhone et app Android TWA, détectée par le référent `android-app://fr.carnetfonte.app`). GoatCounter ne reste que sur la version web des testeurs. **À faire dans la Play Console : Sécurité des données › « Aucune donnée collectée »** (la déclaration du 6 déc. disait « Interactions avec l'appli, Analyse, facultatives »). App Store : étiquette « Données non collectées ». Aucun compte, aucune autre donnée collectée.
- **Aucun identifiant publicitaire** (pas de permission `AD_ID`), aucune publicité, aucune bibliothèque Google Play Services ou Firebase.
- **Santé** : activité physique et remise en forme ; nutrition et gestion du poids (objectif de perte de poids du Pr Noxwell, calories). Pas un dispositif médical.
- **Public** : 13 ans et plus ; classification PEGI 3. Aucun échange de contenu entre utilisateurs par un serveur.
- **Achats** : aucun pour l'instant (abonnement prévu plus tard).
- **App iPhone, 6 déc. 2026** : modules natifs Filesystem (copie des données dans un fichier de l'app, compris dans la sauvegarde iCloud), Share (sauvegarde et image par la feuille de partage), Local Notifications (fin du repos écran verrouillé, demandée au 1er repos), Keep Awake (écran allumé en séance). Rien ne sort du téléphone. Manifeste de confidentialité : horodatage de fichiers C617.1 ajouté. Transfert depuis Safari : « Tu avais déjà Gymon ? » au premier lancement, avec le fichier de sauvegarde habituel.
- **Boîte à idées, 13 déc. 2026** : l'ampoule ouvre la messagerie du téléphone (mailto vers gymon.contact@gmail.com) ; rien ne part sans l'utilisateur. Retour facultatif : pas une collecte au sens d'Apple et de Google. Politique de confidentialité mise à jour.
- **Passage web → app** : bandeau sur la version web prêt mais **éteint** (`STORE_LIVE` dans `index.html`) ; à allumer store par store, sur accord du propriétaire, quand la fiche est publique **et** que l'app contient le transfert complet (iPhone : 1.0.2 ou plus ; la 1.0 ne reprend ni les réglages ni le programme du Pr Noxwell). Test : `tests/native.js`.
- **Adresses publiées** : politique de confidentialité `legal/confidentialite.html`, site `/carnet-fonte/`, contact gymon.contact@gmail.com.

Toute nouvelle requête réseau, donnée envoyée, permission, publicité, achat ou fonction de santé oblige à mettre à jour la politique de confidentialité **et** les déclarations des stores **avant** le push sur `main` : prévenir le propriétaire.
