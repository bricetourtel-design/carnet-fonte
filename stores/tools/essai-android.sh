#!/bin/bash
# Essai de l'app Android sur un téléphone simulé (workflow android-aab.yml) : $1 = APK d'essai, $2 = Gymon de test compressé (comme depuis Chrome)
set -u
APK=$1; DATA=$(cat "$2"); P=fr.carnetfonte.app
journal(){ adb logcat -d | grep -E "AndroidRuntime|Capacitor|chromium|$P" | tail -80; }
echec(){ echo "::error::$1"; journal; exit 1; }
fichier(){ adb shell run-as $P cat files/gymon/donnees.json 2>/dev/null | grep -o '"e2e[0-9]"' | sort -u | wc -l; }
adb logcat -c
adb install "$APK" >/dev/null || echec "installation impossible"
sleep 2
adb install -r "$APK" >/dev/null || echec "mise à jour impossible"   # comme la mise à jour depuis l'ancienne app
adb shell am start -W -n $P/.MainActivity || echec "lancement impossible"
sleep 25
adb logcat -d | grep -q "FATAL EXCEPTION" && echec "l'app a planté au lancement"
adb shell pidof $P >/dev/null || echec "l'app s'est arrêtée"
echo "1. L'app s'ouvre sans planter"
adb logcat -d | grep -q "pluginId: Browser, methodName: open" || echec "après la mise à jour, l'app n'a pas ouvert Chrome pour reprendre le Gymon"
echo "2. Après la mise à jour, l'app ouvre Chrome pour reprendre le Gymon"
adb shell run-as $P ls files/gymon/depuis-chrome.txt 2>/dev/null | grep -q depuis && echec "repère de mise à jour non effacé"
adb shell "am start -W -a android.intent.action.VIEW -d 'fr.carnetfonte.app://transfert?d=$DATA' $P" || echec "lien de retour refusé"
sleep 10
adb logcat -d | grep -q "FATAL EXCEPTION" && echec "l'app a planté en recevant le Gymon"
N=$(fichier); [ "$N" = 3 ] || echec "Gymon reçu mais pas écrit dans le fichier de l'app ($N séance(s) sur 3)"
echo "3. Le Gymon reçu par le lien est écrit dans le fichier de l'app (3 séances)"
adb shell am force-stop $P; adb logcat -c
adb shell am start -W -n $P/.MainActivity >/dev/null || echec "relancement impossible"
sleep 15
adb logcat -d | grep -q "FATAL EXCEPTION" && echec "l'app a planté au relancement"
adb logcat -d | grep -q "pluginId: Browser, methodName: open" && echec "Chrome rouvert au lancement suivant"
N=$(fichier); [ "$N" = 3 ] || echec "séances perdues au relancement ($N sur 3)"
echo "4. Au lancement suivant : rien d'automatique, les 3 séances sont toujours là"
adb shell am force-stop $P; adb shell pm clear --cache-only $P >/dev/null 2>&1 || true
echo "Essai réussi"
