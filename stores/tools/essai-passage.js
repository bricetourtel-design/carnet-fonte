// Essai réel du passage de l'ancienne app Android à la 1.1, sur un téléphone simulé (workflow android-passage.yml) :
// 1. un Gymon complet est créé dans le vrai Chrome, sur le vrai site (séances, Gymon avancé, programme du Pr Noxwell) ;
// 2. l'app est installée puis mise à jour (comme depuis l'ancienne app), et ouverte ;
// 3. on vérifie qu'elle va le chercher dans Chrome et qu'il arrive entier dans son fichier (celui que sauvegarde Android).
// Aucune dépendance : adb, et le protocole de débogage de Chrome par WebSocket (Node 22). Usage : node essai-passage.js app-debug.apk
const {execSync} = require("child_process");
const APK = process.argv[2], P = "fr.carnetfonte.app", SITE = "https://bricetourtel-design.github.io/carnet-fonte/";
const sh = (c, o = {}) => execSync(c, {encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256e6, ...o}).trim();
const adb = c => sh("adb " + c);
const wait = ms => new Promise(r => setTimeout(r, ms));
const echec = m => { console.log("::error::" + m); try{ console.log(adb("logcat -d").split("\n")
  .filter(l => /START u0|Displayed|Capacitor|CustomTab|cr_(Custom|Intent|External|FirstRun|Fre|ChromeTabbed|Activity)|FATAL|E chromium|W chromium/.test(l) && !/SandboxedProcess|PhenotypeFlag|GmsClient/.test(l)).slice(-120).join("\n")); }catch(e){} process.exit(1); };

// Protocole de débogage de Chrome (adb forward vers chrome_devtools_remote)
async function onglets(){ try{ return await (await fetch("http://127.0.0.1:9222/json")).json(); }catch(e){ return []; } }
async function evaluer(ws, expr, geste){
  const s = new WebSocket(ws); await new Promise((ok, ko) => { s.onopen = ok; s.onerror = ko; });
  const r = await new Promise(ok => { s.onmessage = m => { const d = JSON.parse(m.data); if(d.id === 1) ok(d); };
    s.send(JSON.stringify({id: 1, method: "Runtime.evaluate", params: {expression: expr, awaitPromise: true, returnByValue: true, userGesture: !!geste}})); });
  s.close(); if(r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result && r.result.result ? r.result.result.value : undefined;
}
async function onglet(re, ms){ for(let t = Date.now(); Date.now() - t < ms; await wait(1000)){ const o = (await onglets()).find(x => x.type === "page" && re.test(x.url)); if(o) return o; } return null; }
// Ce que montre l'écran : activité au premier plan et textes visibles
function ecran(t){
  let top = "", txt = "";
  try{ top = (adb("shell dumpsys activity activities").match(/topResumedActivity=.*|mResumedActivity.*/) || [""])[0]; }catch(e){}
  try{ adb("shell uiautomator dump /sdcard/ui.xml"); txt = [...adb("shell cat /sdcard/ui.xml").matchAll(/(?:text|content-desc)="([^"]+)"/g)].map(m => m[1]).join(" | "); }catch(e){ txt = "?"; }
  console.log(`[écran ${t}] ${top}\n   textes : ${txt.slice(0, 900)}`);
}
const fichierApp = () => { try{ return JSON.parse(sh(`adb exec-out run-as ${P} cat files/gymon/donnees.json`, {maxBuffer: 64e6})).S; }catch(e){ return null; } };

(async () => {
  if(!/com\.android\.chrome/.test(adb("shell pm list packages"))) echec("Chrome absent du téléphone simulé");
  console.log("Chrome : " + (adb("shell dumpsys package com.android.chrome").match(/versionName=(\S+)/) || [])[1]);
  // Chrome sans écran d'accueil ni question de navigateur par défaut
  adb(`shell "echo '_ --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line"`);
  adb("shell am set-debug-app --persistent com.android.chrome");

  // 1. Un vrai Gymon dans Chrome, sur le vrai site
  adb(`shell am start -a android.intent.action.VIEW -d '${SITE}' com.android.chrome`);
  await wait(8000); adb("forward tcp:9222 localabstract:chrome_devtools_remote");
  const site = await onglet(/carnet-fonte\/?(\?|$|#)/, 60000); if(!site) echec("le site ne s'ouvre pas dans Chrome : " + JSON.stringify(await onglets()));
  await wait(4000);
  const avant = await evaluer(site.webSocketDebuggerUrl, `(() => {
    closeSheet(); S.profile.noStats = true;   // essai : aucune statistique
    const D = 864e5, n = Date.now(), set = (w, r) => ({w:String(w), r:String(r), done:true});
    Object.assign(S.profile, {tutoDone:true, tutoAppDone:true, onboarded:true, bw:78, height:178, sex:"h", firstName:"Essai"});
    S.workouts = []; S.profile.creature = null; const c = creatureState(); c.born = n - 50*D;
    for(let k = 0; k < 40; k++){ const st = n - (48 - k)*D; const w = {id:"essai" + k, name:"Essai " + k, start:st, end:st + 3600e3,
      exercises:[{exId:"dc-barre", feel:3, sets:[set(60 + k, 8), set(60 + k, 8)]}, {exId:"squat", feel:3, sets:[set(80 + k, 6)]}]}; S.workouts.push(w); creatureFeed(w); }
    c.name = "Essai"; c.look = {col:3, shorts:1};
    S.profile.nox = {v:1, intro:n - 20*D}; noxExamOpen(); Object.assign(noxA, {obj:"muscle", exp:"mid", n:4, days:[0,1,3,4], dur:1, lieu:"salle", org:"deux", ss:"oui", sign:"M1 1 L20 20"});
    noxApply("accept"); closeSheet(); creatureFixLevels(); saveLocal();
    const g = creatureState();
    return {version:APP_VERSION, n:S.workouts.length, stage:g.stage, fid:g.fidelity, name:g.name, col:g.look.col, proto:!!(S.profile.nox && S.profile.nox.proto),
      plan:(S.profile.routines || []).filter(r => r.plan).map(r => r.id).sort().join(), handoff:typeof handoffWeb === "function"};
  })()`);
  console.log("Gymon créé dans Chrome : " + JSON.stringify(avant));
  if(!avant || !avant.handoff) echec("le site en ligne n'a pas encore la page de passage (handoffWeb)");
  if(avant.n !== 40 || !avant.proto || !avant.plan) echec("Gymon de test incomplet");
  // Chrome enregistre ses données quelques secondes après : on le quitte, on attend, puis on le ferme pour qu'il relise tout depuis son stockage
  adb("shell input keyevent 3"); await wait(25000); adb("shell am force-stop com.android.chrome");
  console.log("1. Un Gymon complet est dans Chrome (40 séances, stade " + avant.stage + ", programme du Pr Noxwell), Chrome fermé");

  // 2. L'app : installée, puis mise à jour (comme depuis l'ancienne app), puis ouverte
  adb("logcat -c"); adb(`install "${APK}"`); await wait(2000); adb(`install -r "${APK}"`);
  adb(`shell am start -W -n ${P}/.MainActivity`);
  let S = null, voie = "", t0 = Date.now();
  for(let i = 0; i < 45 && !(S && S.workouts.length === 40); i++){
    await wait(2000);
    if(/FATAL EXCEPTION/.test(adb("logcat -d"))) echec("l'app a planté");
    if(!voie && i === 7){   // 16 s sans rien : Chrome a sans doute bloqué l'ouverture automatique ; on touche le bouton, comme le joueur
      adb("forward tcp:9222 localabstract:chrome_devtools_remote");
      const h = await onglet(/vers-app=1/, 5000);
      if(h){ const b = await evaluer(h.webSocketDebuggerUrl, `(() => { const a = document.querySelector(".hand-web a"); if(a) a.click(); return a ? a.textContent : document.body.textContent.slice(0, 200); })()`, true);
        voie = "bouton (« " + b + " »)"; console.log("Chrome n'a pas ouvert l'app tout seul : bouton touché → " + b); }
      else console.log("Page de passage introuvable dans Chrome : " + JSON.stringify((await onglets()).map(o => o.url)));
    }
    S = fichierApp();
    if(i % 4 === 1){ ecran((i * 2 + 2) + " s"); try{ console.log("   onglets : " + JSON.stringify((await onglets()).map(o => [o.type, o.url, o.title]))); }catch(e){} }
  }
  if(!voie) voie = "automatique";
  if(!/pluginId: Browser, methodName: open/.test(adb("logcat -d"))) echec("l'app n'a pas ouvert Chrome après la mise à jour");
  console.log("2. Après la mise à jour, l'app a ouvert Chrome ; retour vers l'app : " + voie);
  if(!S) echec("aucun fichier de Gymon dans l'app");
  const g = S.profile.creature || {}, plan = (S.profile.routines || []).filter(r => r.plan).map(r => r.id).sort().join();
  const apres = {n:S.workouts.length, stage:g.stage, fid:g.fidelity, name:g.name, col:g.look && g.look.col, proto:!!(S.profile.nox && S.profile.nox.proto), plan};
  console.log("Gymon dans l'app : " + JSON.stringify(apres) + " en " + Math.round((Date.now() - t0) / 1000) + " s");
  for(const k of ["n", "stage", "fid", "name", "col", "proto", "plan"]) if(apres[k] !== avant[k]) echec(`différence après le passage : ${k} = ${apres[k]} au lieu de ${avant[k]}`);
  console.log("3. Le Gymon est arrivé entier dans l'app : 40 séances, stade, fidélité, nom, couleur, programme du Pr Noxwell");

  // 3. Lancement suivant : plus de Chrome, tout est là
  adb(`shell am force-stop ${P}`); adb("logcat -c"); adb(`shell am start -W -n ${P}/.MainActivity`); await wait(12000);
  const log = adb("logcat -d");
  if(/FATAL EXCEPTION/.test(log)) echec("l'app a planté au relancement");
  if(/pluginId: Browser, methodName: open/.test(log)) echec("Chrome rouvert au lancement suivant");
  const S2 = fichierApp(); if(!S2 || S2.workouts.length !== 40) echec("séances perdues au relancement");
  console.log("4. Au lancement suivant : Chrome ne s'ouvre plus, les 40 séances sont là");
  adb(`shell am force-stop ${P}`);
  if(process.env.JOURNAL) try{ console.log(adb("logcat -d").split("\n").filter(l => /START u0|Displayed|Capacitor|CustomTab/.test(l)).slice(-40).join("\n")); }catch(e){}
  console.log("Essai du passage réussi (" + voie + ")");
})().catch(e => echec(String(e && e.stack || e)));
