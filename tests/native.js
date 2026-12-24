// Tests de l'app des stores (Node + Playwright) : la page tourne avec un faux pont Capacitor (fichiers, partage, notifications, écran allumé).
// Vérifie que la version web ne change pas, que les données survivent à un stockage web vidé par iOS, le transfert web → app, le partage et le minuteur.
// Usage : node tests/native.js
const {chromium, devices} = require("playwright");
const path = require("path"), fs = require("fs"), os = require("os");
const URL = "file://" + path.resolve(__dirname, "..", "index.html");
let fails = 0; const ok = (cond, label, extra) => { console.log(`${cond ? "OK  " : "ÉCHEC"} ${label}${extra!==undefined ? " → " + JSON.stringify(extra).slice(0, 400) : ""}`); if(!cond) fails++; };

// Faux pont natif : les fichiers de l'app vivent dans localStorage["__fs"] (hors des clés de Gymon), chaque appel est noté dans window.__calls
const BRIDGE = () => {
  const fsGet = () => { try{ return JSON.parse(localStorage.getItem("__fs")) || {}; }catch(e){ return {}; } };
  window.__calls = [];
  window.Capacitor = {isNativePlatform: () => true, getPlatform: () => "ios",
    nativePromise: (pl, m, o) => { window.__calls.push({pl, m, o: JSON.parse(JSON.stringify(o || {}))});
      const k = o && (o.directory + ":" + o.path);
      if(pl === "Filesystem" && m === "writeFile"){ const f = fsGet(); f[k] = o.data; localStorage.setItem("__fs", JSON.stringify(f)); return Promise.resolve({uri: "file:///app/" + k}); }
      if(pl === "Filesystem" && m === "readFile"){ const f = fsGet(); return k in f ? Promise.resolve({data: f[k]}) : Promise.reject(new Error("File does not exist")); }
      if(pl === "Share" && m === "share") return window.__shareCancel ? Promise.reject(new Error("Share canceled")) : Promise.resolve({});
      return Promise.resolve({}); }};
  navigator.sendBeacon = () => { window.__beacon = (window.__beacon || 0) + 1; return true; };
  addEventListener("DOMContentLoaded", () => { gyHourFix = 12; noxMaybeIntro = () => {}; noxCalm = () => false; });
};
const calls = (p, pl, m) => p.evaluate(([pl, m]) => window.__calls.filter(c => c.pl === pl && (!m || c.m === m)), [pl, m]);
const hide = (p, h) => p.evaluate(h => { Object.defineProperty(document, "visibilityState", {configurable: true, get: () => h ? "hidden" : "visible"}); document.dispatchEvent(new Event("visibilitychange")); }, h);

(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (native, ctx) => { ctx = ctx || await b.newContext({...devices["iPhone 13"]}); const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    if(native) await p.addInitScript(BRIDGE); else await p.addInitScript(() => addEventListener("DOMContentLoaded", () => { gyHourFix = 12; noxMaybeIntro = () => {}; noxCalm = () => false; }));
    await p.goto(URL); await p.waitForTimeout(400); return p; };

  // 1. Version web : rien de natif
  const w = await open(false);
  const web = await w.evaluate(() => ({native: NATIVE, store: IN_STORE_APP, link: shareLink(), stats: !document.querySelector("#stats-on") ? null : true, inst: isInstalled()}));
  ok(web.native === false && /index\.html$/.test(web.link) && web.inst === false, "web : NATIVE faux, lien de partage = la page, bandeau d'installation inchangé", web);

  // 2. App : premier lancement, transfert proposé, fichier de l'app écrit
  const ctx = await b.newContext({...devices["iPhone 13"]}), p = await open(true, ctx);
  const first = await p.evaluate(() => ({native: NATIVE, platform: PLATFORM, transfer: !!document.querySelector('#sheet [data-act="nat-transfer"]'), inst: isInstalled(), ready: natReady}));
  ok(first.native && first.platform === "ios" && first.transfer && first.inst && first.ready, "app : détectée, premier lancement avec « Tu avais déjà Gymon ? », pas de bandeau d'installation", first);
  await p.waitForTimeout(700);
  const file = await p.evaluate(() => { const f = JSON.parse(localStorage.getItem("__fs") || "{}")["DATA:gymon/donnees.json"]; return f ? JSON.parse(f) : null; });
  ok(file && file.S && file.S.profile && file.S.profile.creature && file.t > 0, "app : les données sont copiées dans le fichier de l'app", file && Object.keys(file));
  const gc = await p.evaluate(() => { gcCount("test"); gcOnce("gymon.gc.test2", "test2"); return {beacon: window.__beacon || 0, statsHidden: true}; });
  ok(gc.beacon === 0, "app : aucune statistique GoatCounter envoyée", gc);

  // 3. Transfert : une sauvegarde de la version web choisie au premier lancement
  const save = await w.evaluate(() => { S.profile.tutoDone = true; S.profile.tutoAppDone = true; S.profile.onboarded = true; S.profile.theme = "light";
    const c = creatureState(); Object.assign(c, {stage: 5, fidelity: 37, name: "Rocky", aura: 72});
    S.workouts.push({id: "wT1", name: "Push", start: Date.now() - 2 * 864e5, end: Date.now() - 2 * 864e5 + 3600e3, exercises: [{exId: "dc-barre", sets: [{w: "60", r: "8", done: true}]}]});
    setExOpt("dc-barre", "note", "Banc cran 3"); saveLocal(); return exportText(); });
  const tmp = path.join(os.tmpdir(), "gymon-transfert-test.json"); fs.writeFileSync(tmp, save);
  await p.click('[data-act="nat-transfer"]'); await p.waitForTimeout(200);
  await p.setInputFiles("#imp-file", tmp); await p.waitForTimeout(600); fs.unlinkSync(tmp);
  const tr = await p.evaluate(() => { const c = creatureState(); return {stage: c.stage, fid: c.fidelity, name: c.name, aura: c.aura, n: S.workouts.length, note: exNote("dc-barre"), tuto: S.profile.tutoDone, theme: S.profile.theme, tutoOpen: !document.getElementById("tuto").hidden}; });
  ok(tr.stage === 5 && tr.fid === 37 && tr.name === "Rocky" && tr.n === 1 && tr.note === "Banc cran 3", "transfert web → app : stade, fidélité, nom, séances et notes repris", tr);
  ok(tr.tuto === true && tr.theme === "light" && !tr.tutoOpen, "transfert : pas de tuto rejoué, l'apparence suit", tr);

  // 4. iOS vide le stockage web : au lancement suivant, le fichier de l'app restaure tout
  await p.waitForTimeout(700);
  await p.evaluate(() => { localStorage.removeItem("carnet-fonte.v1"); localStorage.removeItem("gymon.savedAt"); });
  const p2 = await open(true, ctx); await p2.waitForTimeout(800);
  const back = await p2.evaluate(() => { const c = creatureState(); return {stage: c.stage, fid: c.fidelity, n: S.workouts.length, note: exNote("dc-barre")}; });
  ok(back.stage === 5 && back.fid === 37 && back.n === 1 && back.note === "Banc cran 3", "stockage web vidé par iOS : le Gymon revient depuis le fichier de l'app", back);
  // Pas de retour en arrière : un lancement normal ne remplace pas des données plus récentes
  await p2.evaluate(() => { creatureState().name = "Bruno"; saveLocal(); }); await p2.waitForTimeout(700);
  const p3 = await open(true, ctx); await p3.waitForTimeout(600);
  ok(await p3.evaluate(() => creatureState().name) === "Bruno", "lancement normal : les données les plus récentes sont gardées");

  // 5. Sauvegarde et image : feuille de partage native
  await p3.evaluate(() => { closeSheet(); ACT.export(); }); await p3.click('[data-act="exp-file"]'); await p3.waitForTimeout(300);
  const sh = await calls(p3, "Share", "share"), wr = (await calls(p3, "Filesystem", "writeFile")).filter(c => c.o.directory === "CACHE");
  ok(sh.length === 1 && /gymon-sauvegarde-.*\.json$/.test(sh[0].o.files[0]) && wr.length === 1 && JSON.parse(wr[0].o.data).app === "carnet-fonte", "sauvegarde : fichier partagé par la feuille native, contenu complet", {sh, n: wr.length});
  const exp = await p3.evaluate(() => !!S.profile.lastExport); ok(exp, "sauvegarde : date de dernière sauvegarde notée");
  await p3.evaluate(() => { window.__shareCancel = true; closeSheet(); ACT.export(); }); await p3.click('[data-act="exp-file"]'); await p3.waitForTimeout(300);
  const toastTxt = await p3.evaluate(() => (document.getElementById("toast") || {}).textContent || "");
  ok(!/impossible/i.test(toastTxt), "partage annulé : pas de message d'erreur", toastTxt);

  // 6. Repos : notification programmée en arrière-plan, annulée au retour ; écran allumé seulement en séance
  await p3.evaluate(() => { window.__calls.length = 0; closeSheet(); startWorkout("T", [{exId: "dc-barre", sets: [blankSet()]}]); startRest(90); });
  await hide(p3, true); await p3.waitForTimeout(100);
  const sched = await calls(p3, "LocalNotifications", "schedule"), perm = await calls(p3, "LocalNotifications", "requestPermissions");
  const end = await p3.evaluate(() => restState.end);
  ok(perm.length === 1 && sched.length === 1 && Math.abs(Date.parse(sched[0].o.notifications[0].schedule.at) - end) < 5, "repos : autorisation demandée une fois, notification à la fin du repos quand l'app passe en arrière-plan", {perm: perm.length, sched});
  const file2 = await p3.evaluate(() => window.__calls.filter(c => c.m === "writeFile" && c.o.path === "gymon/donnees.json").length);
  ok(file2 >= 1, "arrière-plan : le fichier de l'app est écrit tout de suite", file2);
  await p3.evaluate(() => { window.__calls.length = 0; }); await hide(p3, false); await p3.waitForTimeout(100);
  ok((await calls(p3, "LocalNotifications", "cancel")).length >= 1 && !(await calls(p3, "LocalNotifications", "schedule")).length, "retour dans l'app : la notification est annulée");
  const awake = await calls(p3, "KeepAwake"); await p3.evaluate(() => { window.__calls.length = 0; S.profile.active = null; render(); });
  const sleep = await calls(p3, "KeepAwake", "allowSleep");
  ok(sleep.length === 1, "fin de séance : l'écran peut de nouveau s'éteindre", {awake, sleep});
  const awake2 = await p3.evaluate(() => { window.__calls.length = 0; startWorkout("T2", [{exId: "dc-barre", sets: [blankSet()]}]); return window.__calls.filter(c => c.pl === "KeepAwake").map(c => c.m); });
  ok(awake2.join() === "keepAwake", "séance en cours : l'écran reste allumé", awake2);

  // 7. Photos : dans l'app, aussi dans un fichier (sans la limite de 5 Mo du stockage web)
  await p3.evaluate(() => { photos()["dc-barre"] = "data:image/jpeg;base64,AAAA"; savePhotos(); });
  const ph = await p3.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem("__fs"))["DATA:gymon/photos.json"] || "{}"));
  ok(ph["dc-barre"] === "data:image/jpeg;base64,AAAA", "photos : copiées dans un fichier de l'app", Object.keys(ph));

  // 8. App Android du Play Store (TWA) : le site s'ouvre depuis l'app, aucune statistique, pas d'invitation à installer
  const tctx = await b.newContext({...devices["Pixel 7"]}), t = await tctx.newPage(); t.on("pageerror", e => errs.push(e.message));
  await t.addInitScript(() => { sessionStorage.setItem("gymon.twa", "1"); navigator.sendBeacon = () => { window.__beacon = (window.__beacon || 0) + 1; return true; };
    addEventListener("DOMContentLoaded", () => { gyHourFix = 12; noxMaybeIntro = () => {}; noxCalm = () => false; }); });
  await t.goto(URL); await t.waitForTimeout(400);
  const twa = await t.evaluate(() => { gcCount("test"); closeSheet(); tab = "creature"; render(); ACT.settings ? ACT.settings() : null;
    return {twa: IN_TWA, store: IN_STORE_APP, native: NATIVE, inst: isInstalled(), beacon: window.__beacon || 0, transfer: (onboarding(), !!document.querySelector('#sheet [data-act="nat-transfer"]'))}; });
  ok(twa.twa && twa.store && !twa.native && twa.inst && twa.beacon === 0 && twa.transfer, "app Android (TWA) : reconnue, aucune statistique, pas d'invitation à installer, transfert proposé", twa);
  ok(web.store === false, "web : statistiques conservées pour les testeurs", web);

  // 6. Transfert complet web → app (13 déc. 2026, « aucune perte ») : Gymon (stade, fidélité, nom, couleur, aura, muscles, journal, courbes),
  //    séances, réglages et programme arrivent à l'identique sur un téléphone neuf
  const fresh = async () => { const c = await b.newContext(); const q = await c.newPage(); q.on("pageerror", e => errs.push(e.message));
    await q.addInitScript(() => addEventListener("DOMContentLoaded", () => { gyHourFix = 12; noxMaybeIntro = () => {}; noxCalm = () => false; })); await q.goto(URL); await q.waitForTimeout(300); return q; };
  const wsrc = await fresh();
  const src = await wsrc.evaluate(() => {
    const D = 864e5, n = Date.now(), set = (w, r) => ({w:String(w), r:String(r), done:true});
    Object.assign(S.profile, {tutoDone:true, tutoAppDone:true, onboarded:true, bw:78, height:178, sex:"h", firstName:"Alex", equip:"maison", bench:false, bar:15, barEz:8,
      maxes:{"dc-barre":100}, rest:120, ssPref:"oui", ranges:{"dc-barre":[6, 8]}, excl:{1:["Jambes"]}, uid:"abc12345",
      plan:{tpl:"ppl", created:n, days:[{dow:1, muscles:["Pectoraux"], off:{}, min:60}]}, loss:{ideal:70, target:72, pal:1.5, weeks:12, kcalW:3000, start:n, bw0:80}});
    S.profile.creature = null; S.workouts = [];
    const c = creatureState(); c.born = n - 50*D;
    for(let k = 0; k < 30; k++){ const st = n - (48 - k*1.5)*D; const w = {id:"w"+k, name:"S"+k, start:st, end:st+3600e3, exercises:[{exId:"dc-barre", feel:3, sets:[set(60+k, 8), set(60+k, 8)]}, {exId:"squat", feel:3, sets:[set(80+k, 6)]}]}; S.workouts.push(w); creatureFeed(w); }
    c.name = "Rocky"; c.look = {col:2, shorts:1}; setExOpt("dc-barre", "note", "Banc cran 3");
    // Programme du Pr Noxwell (examen, protocole signé, routines du programme)
    S.profile.nox = {v:1, intro:n - 20*D}; noxExamOpen(); Object.assign(noxA, {obj:"muscle", exp:"mid", n:4, days:[0,1,3,4], dur:1, lieu:"salle", org:"deux", ss:"oui", sign:"M1 1 L20 20"}); noxApply("accept"); closeSheet();
    creatureFixLevels(); tab = "creature"; render(); saveLocal();
    return {txt:exportText(), S:JSON.parse(JSON.stringify(S))};
  });
  const app = await fresh();
  // Nouveau téléphone où le professeur s'est déjà présenté et où un autre programme existe : la sauvegarde l'emporte
  const dst = await app.evaluate(async t => { closeSheet(); S.profile.nox = {v:1, intro:Date.now()};
    planDraft = {n:1, tpl:"", days:[{dow:2, muscles:["Biceps"], off:{}, min:45}], novOff:0}; planSave();
    await importText(t); return JSON.parse(JSON.stringify(S)); }, src.txt);
  const g0 = src.S.profile.creature, g1 = dst.profile.creature, canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v, same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
  const gyKeys = ["stage", "fidelity", "name", "look", "levels", "peak", "weight", "tall", "fed", "journal", "hist", "ref", "at", "born", "food", "aura", "auraSecrets"].filter(k => !same(g0[k], g1[k]));
  ok(!gyKeys.length, "transfert web → app : Gymon identique (stade, fidélité, nom, couleur, muscles, poids, taille, journal, courbes, aura)", gyKeys.map(k => [k, JSON.stringify(g0[k]).slice(0, 150), JSON.stringify(g1[k]).slice(0, 150)]));
  const sets = S => S.workouts.slice().sort((a, b) => a.start - b.start).map(w => [w.id, w.start, w.exercises.map(e => [e.exId, e.feel, e.sets.map(s => [s.w, s.r, s.done])])]);
  ok(same(sets(src.S), sets(dst)), "transfert web → app : séances, charges et répétitions identiques", dst.workouts.length);
  const prog = ["nox", "goal"].filter(k => !same(src.S.profile[k], dst.profile[k]));
  const rt = S => (S.profile.routines || []).filter(r => r.plan).map(r => [r.id, r.dow, r.name, r.items]).sort();
  ok(!prog.length && !!src.S.profile.nox.proto && same(rt(src.S), rt(dst)) && rt(dst).length >= 2, "transfert web → app : programme du Pr Noxwell (examen, protocole, séances du programme) repris à l'identique",
    {prog, src:rt(src.S).map(r => r[2]), dst:rt(dst).map(r => r[2])});
  const stKeys = ["equip", "bench", "bar", "barEz", "maxes", "rest", "ssPref", "ranges", "excl", "uid", "plan", "loss", "bw", "height", "sex", "firstName", "exOpts"].filter(k => !same(src.S.profile[k], dst.profile[k]));
  ok(!stKeys.length, "transfert web → app : réglages, programme et notes repris", stKeys);
  const safe = await app.evaluate(() => safeClone({a:"<img src=x onerror=alert(1)>", b:[1, NaN, true], "c d":1}, 0));
  ok(safe.a.indexOf("<") < 0 && same(safe.b, [1, true]) && !("c d" in safe), "transfert : réglages copiés sans balise ni valeur invalide", safe);

  // 7. Version web → app des stores : bandeau seulement quand la fiche du store du téléphone est publique, jamais dans les apps
  const wi = await fresh();
  const mig = await wi.evaluate(() => { closeSheet(); STORE_LIVE.ios = false; Object.assign(S.profile, {tutoDone:true, tutoAppDone:true, onboarded:true}); const r = {};
    tab = "creature"; render(); r.off = !!document.querySelector(".store-hint");
    STORE_LIVE.android = true; render(); r.android = !!document.querySelector(".store-hint");   // ordinateur : rien
    Object.defineProperty(navigator, "userAgent", {get:() => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"}); render(); r.iosOff = !!document.querySelector(".store-hint");
    STORE_LIVE.ios = true; render(); const h = document.querySelector(".store-hint");
    r.ios = !!h && h.textContent.includes("App Store") && !!h.querySelector('[data-act="to-app"]');
    ACT["store-off"](); r.hidden = !document.querySelector(".store-hint"); return r; });
  ok(!mig.off && !mig.android && !mig.iosOff && mig.ios && mig.hidden, "web : bandeau « passe à l'app » seulement quand la fiche est publique, avec le parcours guidé ; masquable", mig);
  const inApp = await p.evaluate(() => { STORE_LIVE.ios = true; tab = "creature"; render(); return !!document.querySelector(".store-hint"); });
  ok(!inApp, "app iPhone : jamais de bandeau de migration", inApp);

  // 8. Passer à l'app (19 déc. 2026) : copier sur le web, coller dans l'app ; Android Chrome : rien à faire ; rappel sur le web ensuite
  const CLIP = () => { window.__clip = ""; Object.defineProperty(navigator, "clipboard", {configurable:true, value:{
    writeText: t => { window.__clip = t; return Promise.resolve(); }, readText: () => window.__deny ? Promise.reject(new Error("NotAllowed")) : Promise.resolve(window.__clip) }}); };
  // Sauvegarde sur Android (23 déc. 2026) : Chrome refuse de partager un .json, le fichier part dans Téléchargements ; puis sauvegarde automatique
  { const ac = await b.newContext({...devices["Pixel 7"], acceptDownloads:true}), a = await ac.newPage(); a.on("pageerror", e => errs.push(e.message));
    await a.goto(URL); await a.waitForTimeout(300);
    await a.evaluate(() => { const s = document.createElement("style"); s.textContent = "#tuto,#celebrate{display:none!important}"; document.head.append(s); noxMaybeIntro = () => {}; closeSheet(); window.__sh = [];
      navigator.canShare = () => true; navigator.share = d => { __sh.push(d.files[0].name); return /json$/.test(d.files[0].name) ? Promise.reject(new DOMException("Permission denied", "NotAllowedError")) : Promise.resolve(); };
      S.workouts = [1, 2, 3].map(i => ({id:"w" + i, name:"x", start:Date.now() - i * 2 * 864e5, end:Date.now() - i * 2 * 864e5 + 36e5, prs:[], exercises:[{exId:"squat", feel:3, sets:[{w:"60", r:"8", done:true}]}]})); ACT.export(); });
    const [d1] = await Promise.all([a.waitForEvent("download", {timeout:5000}), a.click('[data-act="exp-file"]')]), j = JSON.parse(fs.readFileSync(await d1.path(), "utf8"));
    ok(/^gymon-sauvegarde-.*\.json$/.test(d1.suggestedFilename()) && j.app === "carnet-fonte" && j.workouts.length === 3 && !(await a.evaluate(() => __sh.length)), "Android : « Enregistrer le fichier » crée un vrai fichier complet");
    await a.click('[data-act="exp-send"]'); ok(await a.evaluate(() => /\.txt$/.test(__sh[0])), "Android : envoi en .txt, accepté par Chrome");
    const auto = await a.evaluate(() => { closeSheet(); const r = [autoSave() === false, autoAsk()]; autoSheet(); return r; });
    const [d2] = await Promise.all([a.waitForEvent("download", {timeout:5000}), a.click('[data-act="auto-on"]')]); const j2 = JSON.parse(fs.readFileSync(await d2.path(), "utf8"));
    const fin = () => a.evaluate(() => { S.profile.active = {id:"z" + Math.random(), name:"x", start:Date.now() - 36e5, routineId:null, exercises:[{exId:"squat", feel:3, sets:[{w:"60", r:"8", done:true}]}]}; ACT["finish-w"](); });
    let n = 0; a.on("download", () => n++); await fin(); await a.waitForTimeout(400); const n1 = n; await a.evaluate(() => { S.profile.autoLast = Date.now() - 8 * 864e5; }); await fin(); await a.waitForTimeout(600);
    ok(auto.every(Boolean) && j2.workouts.length === 3 && n1 === 0 && n === 1 && !(await a.evaluate(() => autoAsk())), "Android : sauvegarde automatique, seulement si acceptée, une fois par semaine au plus", [auto, n1, n]); await ac.close();
    const ic = await b.newContext({...devices["iPhone 13"], acceptDownloads:true}), q = await ic.newPage(); q.on("pageerror", e => errs.push(e.message)); await q.goto(URL); await q.waitForTimeout(300);
    const off = await q.evaluate(() => { const s = document.createElement("style"); s.textContent = "#tuto{display:none!important}"; document.head.append(s); noxMaybeIntro = () => {}; S.profile.autoSave = 1; S.workouts = [{id:"w", name:"x", start:1, end:2, prs:[], exercises:[]}]; const r = !autoSave() && !autoCan(); navigator.canShare = () => true; navigator.share = () => Promise.reject(new DOMException("x", "NotAllowedError")); ACT.export(); return r && !document.querySelector('[data-act="exp-send"]'); });
    const [d3] = await Promise.all([q.waitForEvent("download", {timeout:5000}), q.click('[data-act="exp-file"]')]); ok(off && !!d3, "ailleurs : partage refusé → téléchargement, rien d'Android"); await ic.close(); }
  const wctx = await b.newContext({...devices["iPhone 13"]}), wp = await wctx.newPage(); wp.on("pageerror", e => errs.push(e.message));
  await wp.addInitScript(CLIP); await wp.addInitScript(() => addEventListener("DOMContentLoaded", () => { gyHourFix = 12; noxMaybeIntro = () => {}; noxCalm = () => false; }));
  await wp.goto(URL); await wp.waitForTimeout(300);
  const cp = await wp.evaluate(async t => { closeSheet(); await importText(t); Object.assign(S.profile, {tutoDone:true, tutoAppDone:true, onboarded:true}); tab = "creature"; render();
    const r = {before: !!document.querySelector(".moved-hint")}; tab = "reglages"; render(); r.btn = !!document.querySelector('#view [data-act="to-app"]');
    ACT["to-app"](); r.sheet = document.querySelector("#sheet").textContent; r.copyBtn = !!document.querySelector('#sheet [data-act="to-app-copy"]');
    ACT["to-app-copy"](); await new Promise(z => setTimeout(z, 50)); r.clip = window.__clip; closeSheet(); tab = "creature"; render();
    r.after = !!document.querySelector(".moved-hint"); ACT["moved-off"](); r.off = !document.querySelector(".moved-hint"); return r; }, src.txt);
  ok(!cp.before && cp.btn && cp.copyBtn && /Coller mon Gymon/.test(cp.sheet) && !/Google|Android/.test(cp.sheet) && cp.after && cp.off && JSON.parse(cp.clip).app === "carnet-fonte",
    "web iPhone : Réglages › Passer à l'app › Copier mon Gymon met la sauvegarde dans le presse-papiers ; rappel « parti dans l'app » ensuite, masquable", {...cp, clip:cp.clip.length, sheet:cp.sheet.slice(0, 120)});
  const actx = await b.newContext({...devices["iPhone 13"]}), ap = await actx.newPage(); ap.on("pageerror", e => errs.push(e.message));
  await ap.addInitScript(BRIDGE); await ap.addInitScript(CLIP); await ap.goto(URL); await ap.waitForTimeout(400);
  await ap.evaluate(t => { window.__clip = t; }, cp.clip);
  await ap.click('#sheet [data-act="nat-transfer"]'); await ap.waitForTimeout(700);   // Gymon copié : collé d'un seul toucher
  const got = await ap.evaluate(() => ({n:S.workouts.length, stage:S.profile.creature && S.profile.creature.stage, fid:S.profile.creature && S.profile.creature.fidelity, name:S.profile.creature && S.profile.creature.name, moved:!!S.profile.movedAt, hint:!!document.querySelector(".moved-hint")}));
  ok(got.n === src.S.workouts.length && got.stage === src.S.profile.creature.stage && got.fid === src.S.profile.creature.fidelity && got.name === "Rocky" && !got.hint,
    "app iPhone : « Tu avais déjà un Gymon ? » colle d'un seul toucher séances, stade, fidélité et nom ; pas de rappel dans l'app", got);
  // Presse-papiers refusé ou vide : la case à coller à la main apparaît et fonctionne
  const actx2 = await b.newContext({...devices["iPhone 13"]}), ap2 = await actx2.newPage(); ap2.on("pageerror", e => errs.push(e.message));
  await ap2.addInitScript(BRIDGE); await ap2.addInitScript(CLIP); await ap2.goto(URL); await ap2.waitForTimeout(400);
  await ap2.evaluate(() => { window.__deny = true; }); await ap2.click('#sheet [data-act="nat-transfer"]'); await ap2.waitForTimeout(200);
  const steps = await ap2.evaluate(() => /Récupérer mon Gymon/.test(document.getElementById("sheet-in").textContent) && document.getElementById("nat-paste-box").hidden);
  await ap2.click('#sheet [data-act="nat-paste"]'); await ap2.waitForTimeout(200);
  const vis = await ap2.isVisible("#imp-txt"); await ap2.fill("#imp-txt", cp.clip); await ap2.click('#sheet [data-act="do-import"]'); await ap2.waitForTimeout(700);
  const got2 = await ap2.evaluate(() => S.workouts.length);
  ok(steps && vis && got2 === src.S.workouts.length, "app iPhone : presse-papiers refusé → étapes, puis case à coller à la main, qui récupère le Gymon", {steps, vis, got2});
  // Android avec Chrome : l'app partage les données de Chrome, rien à copier ; autre navigateur Android : parcours copier-coller
  const and = await wp.evaluate(() => { const set = ua => Object.defineProperty(navigator, "userAgent", {configurable:true, get:() => ua}), r = {};
    set("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36");
    ACT["to-app"](); r.chrome = document.querySelector("#sheet").textContent; closeSheet();
    set("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36");
    ACT["to-app"](); r.samsung = document.querySelector("#sheet").textContent; closeSheet(); return r; });
  ok(/déjà là/.test(and.chrome) && /Chrome/.test(and.chrome) && /Coller mon Gymon/.test(and.samsung) && !/déjà là/.test(and.samsung),
    "web Android : avec Chrome, le Gymon est déjà dans l'app ; autre navigateur, copier-coller", {chrome:and.chrome.slice(0, 140), samsung:and.samsung.slice(0, 140)});

  // 9. Fin du test web (19 déc. 2026) : grand écran de merci à chaque ouverture, liens iPhone et Android (par e-mail), copier-coller en avant
  const mg = await wp.evaluate(async () => { closeSheet(); Object.defineProperty(navigator, "userAgent", {configurable:true, get:() => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"});
    let after = 0; migrScreen(() => after++); const sh = document.querySelector("#sheet-in"), r = {};
    r.migr = sh.classList.contains("migr") && sheetLocked; r.title = /Merci pour ton aide sur le test de cette première version/.test(sh.textContent);
    r.ios = !!sh.querySelector('a[href*="apps.apple.com"]'); r.mail = (sh.querySelector('a[href^="mailto:"]') || {}).href || "";
    r.first = sh.querySelector(".migr-b h3").textContent; window.__clip = ""; const btn = sh.querySelector('[data-act="to-app-copy"]'); btn.click(); await new Promise(z => setTimeout(z, 50));
    r.copied = JSON.parse(window.__clip).app === "carnet-fonte" && /copié/.test(btn.textContent);
    document.getElementById("sheet").click(); r.stillOpen = !document.getElementById("sheet").hidden;
    sh.querySelector('[data-act="close"]').click(); r.after = after; r.closed = document.getElementById("sheet").hidden; return r; });
  ok(mg.migr && mg.title && mg.ios && /gymon\.contact@gmail\.com\?subject=/.test(mg.mail) && /iPhone/.test(mg.first) && mg.copied && mg.stillOpen && mg.closed && mg.after === 1,
    "web : écran de merci en grand, App Store, accès Android par e-mail, « Copier mon Gymon » en premier ; ne se ferme que par un bouton, puis la suite du démarrage", mg);
  const mgApp = await ap.evaluate(() => { closeSheet(); migrScreen(); return {on: MIGR_ON, open: !document.getElementById("sheet").hidden, btn: (tab = "reglages", render(), !!document.querySelector('#view [data-act="nat-transfer"]'))}; });
  ok(!mgApp.on && !mgApp.open && mgApp.btn, "app iPhone : jamais l'écran de migration ; Réglages › « Récupérer mon Gymon (coller) » en évidence", mgApp);

  ok(errs.length === 0, "aucune erreur JavaScript", errs);
  await b.close();
  console.log(fails ? `\n${fails} échec(s)` : "\nTous les tests de l'app des stores passent");
  process.exit(fails ? 1 : 0);
})();
