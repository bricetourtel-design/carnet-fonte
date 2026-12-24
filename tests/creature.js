// Tests de la créature (Node + Playwright). Usage : node tests/creature.js [dossier-captures]
const MUSCLES_LIST = ["Pectoraux","Dos","Épaules","Biceps","Triceps","Jambes","Abdos"];
const {chromium, devices} = require("playwright");
const path = require("path");
const URL = "file://" + path.resolve(__dirname, "..", "index.html"), SHOTS = process.argv[2];
let fails = 0; const ok = (cond, label, extra) => { console.log(`${cond ? "OK  " : "ÉCHEC"} ${label}${extra!==undefined ? " → " + JSON.stringify(extra) : ""}`); if(!cond) fails++; };

(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({...devices["iPhone 13"]}), p = await ctx.newPage(), errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript(() => addEventListener("DOMContentLoaded", () => { gyHourFix = 12; noxMaybeIntro = () => {}; noxCalm = () => false; }));   // midi : le Gymon est réveillé ; le Pr Noxwell (testé dans noxwell.js) ne surgit pas
  await p.goto(URL); await p.waitForTimeout(300);
  // Premier lancement : bienvenue, puis tuto du Gymon (5 écrans)
  await p.click('.sheet [data-act="close"]').catch(()=>{});
  ok(await p.waitForSelector('#tuto .tu-card', {timeout:2000}).then(() => true, () => false), "le tuto s'affiche après l'écran de bienvenue");
  for(let i=0;i<4;i++) await p.click('#tuto [data-act="tuto-next"]');
  ok(/meurt/.test(await p.textContent("#tuto")) && /ressusciter/.test(await p.textContent("#tuto")), "dernier écran : prévient de la mort et de la résurrection");
  await p.click('#tuto [data-act="tuto-end"]');
  ok(await p.isHidden("#tuto") && await p.evaluate(() => S.profile.tutoDone === true), "« C'est parti » ferme le tuto pour de bon");
  await p.reload(); await p.waitForTimeout(300);
  ok(await p.isHidden("#tuto"), "le tuto ne revient pas au lancement suivant");
  await p.click('.gy-help'); ok(await p.isVisible("#tuto .tu-card"), "« ? » permet de revoir le tuto");
  await p.click('#tuto .tu-skip'); ok(await p.isHidden("#tuto"), "« Passer » ferme le tuto");
  await p.evaluate(() => { S.profile.tutoAppDone = true; saveLocal(); });   // guide de l'app : testé dans tests/guide.js ; midi : le Gymon est réveillé
  await p.click('#sheet-in [data-act="close"]', {timeout:1000}).catch(()=>{});   // accueil du premier lancement (déjà fermé plus haut)
  ok(await p.evaluate(() => tab) === "creature", "la page Créature s'ouvre en premier");
  ok(await p.evaluate(() => document.querySelector(".tabs button").dataset.tab) === "creature", "Créature en première position de la navigation");
  let c = await p.evaluate(() => creatureState());
  ok(c.stage === 0 && c.fidelity === 0, "départ : œuf, fidélité 0", {stage:c.stage, fid:c.fidelity});
  // Seuils d'évolution tirés au hasard dans les fourchettes, croissants, jamais affichés
  const {rolls, ranges} = await p.evaluate(() => ({rolls: Array.from({length:200}, () => rollStages()), ranges: CREATURE_CFG.stageRange}));
  ok(rolls.every(a => a.every((x,i) => x >= ranges[i][0] && x <= ranges[i][1]) && a[1] < a[2] && a[2] < a[3]), "seuils tirés dans les fourchettes, toujours croissants", rolls[0]);
  ok(new Set(rolls.map(a => a.join())).size > 5, "seuils différents d'un Gymon à l'autre");
  const pageTxt = await p.evaluate(() => { tab = "creature"; render(); return document.getElementById("view").innerText; });
  ok(!/séances? avant|Poussin|Poulet|Dinosaure|\d\/4/.test(pageTxt), "la page ne révèle ni le prochain stade ni le nombre de séances restantes");
  ok(/Mon Gymon/.test(await p.evaluate(() => document.getElementById("title").textContent)), "la page s'appelle « Mon Gymon »");
  ok(await p.evaluate(() => CREATURE_CFG.stages.length === 13 && CREATURE_CFG.stages[12] === "Dragon"), "13 formes, de l'œuf au dragon");
  // Pour la suite des tests : seuils de référence (repères de la configuration)
  await p.evaluate(() => { creatureState().at = CREATURE_CFG.stageAt.slice(); saveLocal(); });

  // Charge vide, reps impossibles, poids du corps (24 déc. 2026)
  { const r = await p.evaluate(() => { const k0 = JSON.stringify(S.profile), w0 = S.workouts, out = {}, q = x => document.querySelector(x), t0 = tab;
      const go = (id, w, reps) => { S.workouts = []; S.profile.active = {id:"cv" + Math.random(), name:"x", start:Date.now() - 6e4, routineId:null, exercises:[{exId:id, feel:3, sets:[{w, r:reps, done:false, warm:false}]}]}; tab = "seance"; render(); q('tr[data-i="0"][data-j="0"] .check').click(); return A().exercises[0].sets[0]; };
      S.profile.bw = 80; out.vide = go("dc-barre", "", "10").done; out.fourchette = go("dc-barre", "60", ""); out.trop = go("dc-barre", "60", "9999").done; out.zero = go("dc-barre", "0", "10").done; out.ok = go("dc-barre", "60", "10").done;
      out.pompe = go("pompes", "", "10").done; const a = A(); out.direct = gymFood(a); a.exercises[0].sets[0].crit = 0; finishWorkout(); const w = S.workouts[0]; out.pdc = w.pdc; out.food = gymFood(w); out.repas = creatureState().lastMeal.vol; S.profile.bw = 120; out.fige = gymFood(w); S.profile.bw = 80;
      const mk = (id, w, r) => bwFoodNow({exercises:[{exId:id, sets:[{w, r, done:true}]}]}); out.traction = [mk("tractions", "80", "10"), mk("tractions", "5", "10"), mk("dc-barre", "", "10")];
      out.ancienne = gymFood({exercises:[{exId:"pompes", sets:[{w:"", r:"10", done:true}]}]}); celebClose(true); closeSheet();
      S.workouts = [{id:"z", name:"x", start:Date.now() - 2 * 864e5, end:Date.now() - 2 * 864e5 + 1, prs:[], exercises:[{exId:"dc-barre", feel:3, sets:[{w:"", r:"37541", done:true}]}]}]; fatigueMemo = null; relMemo = null; out.coach = num(coach("dc-barre").r);
      S.profile = JSON.parse(k0); S.workouts = w0; tab = t0; fatigueMemo = null; relMemo = null; render(); return out; });
    ok(!r.vide && !r.fourchette.done && !r.fourchette.r && !r.trop && r.zero && r.ok, "série : charge demandée (0 accepté), vraies reps, 200 au plus", r);
    ok(r.pompe && r.pdc === 520 && r.food === 520 && r.repas === 520 && r.direct === 520 && r.fige === 520, "pompes : 65 % du poids du joueur nourrit le Gymon, figé dans la séance", r);
    ok(r.traction[0] === 0 && r.traction[1] === 800 && r.traction[2] === 0 && r.ancienne === 0, "poids du corps : jamais compté deux fois, lest en plus, séances d'avant inchangées", r.traction);
    ok(r.coach <= 200, "reps impossibles déjà enregistrées : ignorées par le coach", r.coach); }
  // Une séance importée ou antérieure ne nourrit pas la créature
  await p.evaluate(() => { S.workouts.push({id:"old", name:"Ancienne", start:Date.now()-5*864e5, end:Date.now()-5*864e5, exercises:[{exId:"squat", sets:[{w:"100",r:"5",done:true}]}]}); });
  ok(await p.evaluate(() => creatureFeed(S.workouts.find(w => w.id==="old"))) === null, "une séance antérieure à la naissance n'est pas comptée");

  // Séance validée par le carnet : 70×10 + 70×9 = 1 330 kg
  const celebSeen = [];
  const play = async (w1, r1, w2, r2) => {
    await p.click('.tabs [data-tab="seance"]'); await p.click('[data-act="start-empty"]');
    await p.click('[data-act="pick-ex"]'); await p.click('#pick-list [data-act="pick-toggle"][data-id="dc-barre"]'); await p.click("#pick-go");
    await p.fill("#w-0-0", w1); await p.fill("#r-0-0", r1); await p.click('tr[data-i="0"][data-j="0"] .check');
    await p.fill("#w-0-1", w2); await p.fill("#r-0-1", r2); await p.click('tr[data-i="0"][data-j="1"] .check');
    await p.click('[data-act="rest-skip"]').catch(()=>{});
    await p.click('[data-act="finish-w"]'); await p.click('[data-act="confirm-ok"]', {timeout:1500}).catch(()=>{});
    if(await p.locator("#feel-ok").count()){ await p.click('[data-act="feel-end"][data-v="3"]'); await p.click('#feel-ok'); }   // rien à noter si seul l'échauffement est fait await p.waitForTimeout(200);
    celebSeen.push(await p.evaluate(() => !!document.getElementById("celebrate")));
    await p.evaluate(() => celebClose(true));
    const meal = await p.locator(".cr-meal").count();
    if(SHOTS) await p.screenshot({path:path.join(SHOTS, "meal-"+w1+".png")});
    await p.click('.sheet [data-act="close"]').catch(()=>{}); await p.waitForTimeout(100);
    return meal;
  };
  const before = await p.evaluate(() => JSON.stringify(S.workouts));
  const meal1 = await play("70","10","70","9");
  c = await p.evaluate(() => creatureState());
  ok(c.fidelity === 1 && c.food === 1330, "séance validée : fidélité +1, nourriture = volume (1 330 kg)", {fid:c.fidelity, food:c.food});
  ok(c.weight > 0.06, "le poids augmente", c.weight);
  ok(meal1 === 1, "message de repas dans le résumé de séance");
  const lv1 = await p.evaluate(() => creatureState().levels);
  ok(Object.keys(lv1).every(m => ["Pectoraux","Triceps","Deltoïde avant"].includes(m)) && lv1.Pectoraux > lv1.Triceps, "séance pecs (développé) : pecs surtout, triceps et deltoïde avant au prorata, rien d'autre", lv1);
  ok((lv1.Pectoraux||0) <= 1, "au plus un niveau gagné par séance", lv1.Pectoraux);
  // Un exercice prévu mais sans série validée ne fait pas évoluer son muscle
  const planned = await p.evaluate(() => { const c = creatureState(), before = JSON.stringify(c.levels);
    const w = {id:"plan-only", name:"x", start:Date.now(), end:Date.now(), exercises:[{exId:"dc-barre", sets:[{w:"90",r:"8",done:true}]}, {exId:"squat", sets:[{w:"200",r:"5",done:false}]}]};
    growMuscles(c, w); const ok = !c.levels.Jambes; c.levels = JSON.parse(before); return ok; });
  ok(planned, "un exercice prévu mais non fait ne compte pas");
  const w = await p.evaluate(() => S.workouts[S.workouts.length-1]);
  ok(JSON.stringify(w.exercises[0].sets) === JSON.stringify([{w:"70",r:"10",done:true,warm:false},{w:"70",r:"9",done:true,warm:false}]), "les données de la séance ne sont pas modifiées par la créature");
  ok(await p.evaluate(() => JSON.stringify(S.workouts.slice(0, -1))) === before, "les séances précédentes sont intactes");

  // Pas de double comptage
  const again = await p.evaluate(id => creatureFeed(S.workouts.find(x => x.id===id)), w.id);
  c = await p.evaluate(() => creatureState());
  ok(again === null && c.fidelity === 1 && c.food === 1330, "pas de double comptage d'une même séance");

  // Persistance
  await p.reload(); await p.waitForTimeout(300);
  c = await p.evaluate(() => creatureState());
  ok(c.fidelity === 1 && c.food === 1330 && c.fed.length === 1, "progression conservée après rechargement");
  ok(await p.evaluate(() => S.workouts.length) === 2, "pas de séance dupliquée après rechargement");

  await p.click('.tabs [data-tab="creature"]'); if(SHOTS) await p.screenshot({path:path.join(SHOTS, "c0.png")});
  // Deuxième séance : éclosion
  await play("72.5","8","72.5","8");
  c = await p.evaluate(() => creatureState());
  ok(c.stage === 2, "2 séances : poussin (après l'œuf fêlé)", c.stage);
  await p.click('.tabs [data-tab="creature"]'); if(SHOTS) await p.screenshot({path:path.join(SHOTS, "c1.png")});

  // Montée jusqu'au dragon par des séances simulées (même fonction que la validation)
  const res = await p.evaluate(() => {
    const out = []; let prevLv = {...creatureState().levels};
    for(let i=0;i<64;i++){
      const t = Date.now() + i*1000;
      const w = {id:"sim"+i, name:"Sim", start:t, end:t+1800e3, exercises:[{exId:"squat", sets:[{w:String(100+i), r:"8", done:true}]}, {exId:"dc-barre", sets:[{w:String(80+i), r:"8", done:true}]}]};
      S.workouts.push(w); creatureFeed(w);
      const c = creatureState(); out.push(c.stage);
      if(MUSCLES.some(m => (c.levels[m]||0) < (prevLv[m]||0))) return {regress:true};
      prevLv = {...c.levels};
    }
    return {stages: out, weight: creatureState().weight, h: creatureHeight(creatureState())};
  });
  ok(!res.regress, "la musculature ne régresse jamais");
  const seen = res.stages.filter((x,i,a) => a.indexOf(x)===i);
  ok(seen.join() === [2,3,4,5,6,7,8,9,10,11,12].join() && res.stages.every((x,i,a) => i===0 || x - a[i-1] <= 1), "progression jusqu'au dragon, une forme à la fois, sans en sauter", seen);
  ok(res.stages.every((x,i,a) => i===0 || x >= a[i-1]), "un stade acquis ne se perd jamais");

  // Satiété (13 nov. 2026, remplace la vitalité) : 100 % pendant 6 h, −1 %/h jusqu'à 50, −1 %/2 h jusqu'à 10, −1 %/jour jusqu'à 0 = mort
  const rule = await p.evaluate(() => { const H = 3600e3, n = Date.now(), c = {born:1, fidelity:1, stage:3, sat:100, satT:n, full:n + 6*H, fridge:[]};
    const at = h => creatureSatiety(c, n + h*H); const r = [at(5), at(6), at(16), at(56), at(96), at(136), at(136 + 24*5), at(136 + 24*10)];
    const c2 = {...c, satT:n, full:n}; return {r, left:creatureDaysLeft(c2), leftPeas:creatureDaysLeft({...c2, peas:{t:n}})}; });
  ok(rule.r.join() === "100,100,90,50,30,10,5,0", "satiété : 100 % pendant 6 h, puis 90 (16 h), 50 (56 h), 30, 10 (136 h), 5, 0 = mort au bout de 15,7 jours", rule.r);
  ok(rule.left === 16 && rule.leftPeas === 24, "jours avant la mort : 16 sans boîte, 24 avec une boîte de pois chiches", rule);
  // Repas de fin de séance (21 nov. 2026) : une séance habituelle remet à 100 %, au prorata des kg, le reste au frigo ; steak (record), omelette (3e séance de la semaine)
  const meal = await p.evaluate(() => { const c = creatureState(), n = Date.now(), H = 3600e3, saved = JSON.stringify(c), W = S.workouts;
    const mk = (id, kg, prs) => ({id, name:"x", start:n, end:n, prs:prs || [], exercises:[{exId:"squat", sets:[{w:String(kg/10), r:"10", done:true}]}]});
    S.workouts = []; c.dead = null; c.sat = 40; c.satT = n; c.full = 0; c.fridge = []; c.born = n - 2*86400000;
    const r1 = satRation(n); const a = mk("fd1", 1000); S.workouts.push(a); const w0 = c.weight, f1 = creatureFeed(a);
    const s1 = Math.round(f1.satAfter), grew = c.weight > w0;
    const b = mk("fd2", 5000, ["squat"]); S.workouts.push(b); const f2 = creatureFeed(b);
    const s2 = Math.round(f2.satAfter), poulet = c.fridge.find(x => x.k === "poulet"), steak = c.fridge.some(x => x.k === "steak");
    const w1 = c.weight, d = mk("fd3", 800); S.workouts.push(d); const f3 = creatureFeed(d); const ome = c.fridge.some(x => x.k === "omelette"), still = Math.abs(c.weight - w1 - gymFood(d) / 1000 * CREATURE_CFG.kgPerTonne) < 1e-9;
    const res = {r1, s1, grew, s2, fr:poulet && poulet.kg, eaten2:Math.round(f2.eaten), steak, ome, still, full:f3.satAfter, plateau:c.full - n};
    S.workouts = W; S.profile.creature = JSON.parse(saved); saveLocal(); return res; });
  ok(meal.r1 === 1000 && meal.s1 === 55 && meal.grew, "nouveau joueur : séance de référence 4 t ; 1 000 kg comblent 1/4 du creux (40 → 55 %), et il grossit", meal);
  ok(meal.s2 === 100 && meal.fr + meal.eaten2 === 5000 && meal.fr > 0, "il mange jusqu'à 100 %, le reste part au frigo", meal);
  // Séance habituelle → 100 % sans stock ; plus que d'habitude → surplus au frigo ; moins → pas 100 %
  const usual = await p.evaluate(() => { const n = Date.now(), D = 864e5, H = 3600e3, W = S.workouts, saved = JSON.stringify(S.profile.creature);
    const mk = (id, t, kg) => ({id, name:"x", start:t - H, end:t, prs:[], exercises:[{exId:"squat", sets:[{w:String(kg/10), r:"10", done:true}]}]});
    S.workouts = Array.from({length:13}, (_, k) => mk("u" + k, n - (30 - k * 7/3) * D, 6000));
    const t = (gapH, kg) => { const c = {sat:100, satT:n - gapH * H, full:0, stage:5, weight:5, fridge:[], fed:[], born:n - 60 * D}, f = gymFood(mk("t", n, kg)), e = satEat(c, f, n); return [Math.round(c.sat), Math.round(f - e)]; };
    const r = {u:Math.round(satUsual(n).U), usual:t(56, 6000), more:t(56, 7800), less:t(56, 4200), long:t(100, 6000)};
    S.workouts = W; S.profile.creature = JSON.parse(saved); saveLocal(); return r; });
  ok(usual.u === 6000 && usual.usual.join() === "100,0" && usual.long.join() === "100,0" && usual.more[0] === 100 && usual.more[1] === 1800 && usual.less[0] < 90 && usual.less[1] === 0,
    "séance habituelle : 100 % sans stock (même après 4 jours) ; +30 % : surplus au frigo ; −30 % : pas 100 %", usual);
  ok(meal.steak && meal.ome, "un record rapporte un steak, la 3e séance de la semaine une omelette (rangés au frigo)", meal);
  ok(meal.still && meal.full === 100 && meal.plateau === 6*3600e3, "déjà rassasié : tout va au frigo, mais la charge soulevée le fait grossir quand même (0,3 kg par tonne) ; 6 h à 100 % après le repas", meal);
  // Frigo : manger depuis le frigo, steak (12 h à 100 %), le plus ancien d'abord, péremption en 5 jours
  const fr = await p.evaluate(() => { const c = creatureState(), n = Date.now(), H = 3600e3, D = 864e5, saved = JSON.stringify(c), W = S.workouts;
    S.workouts = []; c.dead = null; c.sat = 50; c.satT = n; c.full = 0;
    c.fridge = [{id:"f-old", k:"poulet", kg:300, t:n - 4*D}, {id:"f-new", k:"poulet", kg:5000, t:n - D}, {id:"f-st", k:"steak", kg:0, t:n - D}, {id:"f-om", k:"omelette", kg:0, t:n - 9*D}];
    const st = fridgeEat(c, "f-st"); const s1 = Math.round(satExact(c)), pl = Math.round((c.full - n)/H);
    c.sat = 50; c.satT = n; c.full = 0; const kg = fridgeEatOldest(c); const oldGone = !c.fridge.some(x => x.id === "f-old"), s2 = Math.round(satExact(c));
    const again = fridgeEat(c, "f-new");
    c.fridge.push({id:"f-rot", k:"poulet", kg:700, t:n - 5*D - 6e4}); fridgeTick(c); const rot = c.fridge.some(x => x.id === "f-rot" && x.bad) && c.spoiled && c.spoiled.kg === 700, ome = c.fridge.some(x => x.id === "f-om");
    // Périmé (25 nov. 2026) : il reste, grisé et immangeable, ne compte plus dans le frigo ; « Nettoyer le frigo » le jette
    c.sat = 40; c.satT = n; const refuse = fridgeEat(c, "f-rot"), kgBad = fridgeKg(c) - c.fridge.filter(x => !x.bad && (x.k === "poulet" || x.k === "or")).reduce((t, x) => t + x.kg, 0), bubble = gymonLines(c).join(" | ");
    tab = "creature"; render(); fridgeSheet(); const sh = document.getElementById("sheet-in"), btn = !!sh.querySelector('[data-act="fr-clean"]'), grey = /périmé/.test(sh.querySelector('[data-act="fr-clean"]').textContent) && !sh.querySelector(".fr-row.bad");
    sh.querySelector('[data-act="fr-clean"]').click(); const cleaned = !c.fridge.some(x => x.bad) && c.fridge.some(x => x.id === "f-om"); closeSheet();
    S.workouts = W; S.profile.creature = JSON.parse(saved); saveLocal(); return {s1, pl, steak:!c.fridge.some(x => x.id === "f-st"), kg:Math.round(kg), oldGone, s2, full:again && again.full, rot, ome,
      refuse:!!(refuse && refuse.bad), kgBad, bubble:/nettoyer/.test(bubble), btn, grey, cleaned}; });
  ok(fr.steak && fr.s1 === 70 && fr.pl === 12, "steak : +1 ration (50 → 70 %) et 12 h à 100 %… au niveau atteint", fr);
  ok(fr.oldGone && fr.s2 === 100 && fr.full, "« Nourrir avec le plus ancien » : le poulet le plus vieux d'abord, jusqu'à 100 % ; rassasié, il refuse", fr);
  ok(fr.rot && fr.ome, "le poulet périme au bout de 5 jours (message) ; l'omelette ne périme pas", fr);
  ok(fr.refuse && fr.kgBad === 0 && fr.bubble && fr.btn && fr.grey && fr.cleaned, "périmé : reste au frigo (résumé dans le bouton), il le refuse, ne compte plus ; il demande de nettoyer ; « Nettoyer le frigo » le jette (l'omelette reste)", fr);
  // Boîte de pois chiches : après 30 jours, 1 chance sur 40 par jour, une seule ; ouverte toute seule sous 5 % → 50 %
  const peas = await p.evaluate(() => { const c = creatureState(), n = Date.now(), D = 864e5, saved = JSON.stringify(c), W = S.workouts, r0 = PEAS.roll;
    PEAS.roll = () => true; c.dead = null; c.peas = null; c.peasDay = null;
    const fs = localStorage.getItem("gymon.firstSeen");
    S.workouts = [{id:"pz0", name:"x", start:n - 400*D, end:n - 400*D, exercises:[], source:"Gravl"}];   // historique Gravl ancien : ne compte pas
    localStorage.setItem("gymon.firstSeen", String(n - 10*D)); const young = peasDraw(c);
    c.peasDay = null; localStorage.setItem("gymon.firstSeen", String(n - 31*D)); const got = peasDraw(c), again = (c.peas = null, peasDraw(c));
    if(fs) localStorage.setItem("gymon.firstSeen", fs); else localStorage.removeItem("gymon.firstSeen");
    c.peas = {t:n}; c.sat = 6; c.satT = n - 2*D; c.full = 0; satTick(c); const after = {peas:c.peas, used:!!c.peasUsed, v:creatureSatiety(c), dead:!!c.dead};
    PEAS.roll = r0; S.workouts = W; S.profile.creature = JSON.parse(saved); saveLocal(); return {young, got, again, after}; });
  ok(!peas.young && peas.got && !peas.again, "pois chiches : rien avant 30 jours d'utilisation de Gymon (l'historique Gravl ne compte pas) ; un tirage par jour", peas);
  ok(peas.after.peas === null && peas.after.used && peas.after.v === 38 && !peas.after.dead, "sous 5 % : la boîte s'ouvre toute seule et remonte à 50 % (puis −1 % toutes les 2 h : 38 % un jour après)", peas.after);
  // Festin du dimanche : jamais sous 50 % de la semaine → festin et un steak offert, une seule fois
  const fest = await p.evaluate(() => { const c = creatureState(), n = Date.now(), D = 864e5, saved = JSON.stringify(c);
    c.dead = null; c.sat = 90; c.satT = n; c.full = 0; c.fridge = []; c.festDone = null; c.festDue = null;
    c.wk = {k:weekStart(n) - 7*D, min:62, full:true}; const yes = festinCheck(c), steak = c.fridge.some(x => x.k === "steak"), twice = festinCheck(c);
    c.festDone = null; c.wk = {k:weekStart(n) - 7*D, min:45, full:true}; const low = festinCheck(c);
    c.wk = {k:weekStart(n) - 7*D, min:90, full:false}; const partial = festinCheck(c);
    S.profile.creature = JSON.parse(saved); saveLocal(); return {yes, steak, twice, low, partial}; });
  ok(fest.yes && fest.steak && !fest.twice && !fest.low && !fest.partial, "festin : semaine entière jamais sous 50 % → festin + steak, une seule fois ; rien sous 50 % ou semaine incomplète", fest);
  // Frigo regroupé (25 nov. 2026) : une ligne par aliment ; le poulet le plus ancien est mangé d'abord
  const grp = await p.evaluate(() => { const c = creatureState(), n = Date.now(), D = 864e5, saved = JSON.stringify(c);
    c.dead = null; c.stage = Math.max(5, c.stage); c.sat = 60; c.satT = n; c.full = 0; c.peas = null;
    c.fridge = [{id:"g1", k:"poulet", kg:300, t:n - 3*D}, {id:"g2", k:"poulet", kg:300, t:n - 2*D}, {id:"g3", k:"poulet", kg:300, t:n - D}, {id:"g4", k:"steak", kg:0, t:n - D}, {id:"g5", k:"steak", kg:0, t:n}, {id:"g6", k:"poulet", kg:500, t:n - 6*D}];
    fridgeTick(c); fridgeSheet(); const sh = document.getElementById("sheet-in"), rows = sh.querySelectorAll(".fr-row").length, txt = sh.textContent.replace(/\s+/g, " ");
    sh.querySelector('[data-act="fr-eat"][data-k="poulet"]').click(); const oldFirst = !c.fridge.some(x => x.id === "g1"), newKept = c.fridge.some(x => x.id === "g3" || x.id === "g2");
    S.profile.creature = JSON.parse(saved); saveLocal(); closeSheet(); gyAte = null; render(); return {rows, steaks:/Steak du record × 2/.test(txt), poulet:/900 kg/.test(txt), clean:/Nettoyer le frigo/.test(txt), oldFirst, newKept}; });
  ok(grp.rows === 2 && grp.steaks && grp.poulet && grp.clean && grp.oldFirst, "frigo regroupé : une ligne Poulet (900 kg) et une ligne Steak × 2, le périmé dans le bouton ; il mange le poulet le plus ancien d'abord", grp);
  // Interface : la case Satiété ouvre le frigo (option C), on le nourrit depuis le frigo, il attrape la portion
  const ui = await p.evaluate(async () => { const c = creatureState(), n = Date.now(), D = 864e5, saved = JSON.stringify(c);
    c.dead = null; c.stage = Math.max(5, c.stage); c.sat = 40; c.satT = n; c.full = 0; c.peas = {t:n}; c.spoiled = null; c.peasUsed = null; c.lastMeal = null; c.ateTs = 0;
    c.fridge = [{id:"u1", k:"poulet", kg:400, t:n - 4.6*D}, {id:"u2", k:"steak", kg:0, t:n - D}];
    tab = "creature"; render(); const chip = document.querySelector(".gy-sat"), chipTxt = chip.textContent.replace(/\s+/g, " "), bubble = document.querySelector(".gy-bubble").textContent;
    chip.click(); const sh = document.getElementById("sheet-in").textContent, rows = document.querySelectorAll(".fr-row").length;
    document.querySelector('[data-act="fr-eat"][data-id="u1"]').click(); const closed = document.getElementById("sheet").hidden;
    await new Promise(r => setTimeout(r, 30)); const thrown = !!document.querySelector(".fr-throw"), after = creatureSatiety(c), miam = /Miam/.test(document.querySelector(".gy-bubble").textContent), gone = !c.fridge.some(x => x.id === "u1");
    await new Promise(r => setTimeout(r, 700));
    S.profile.creature = JSON.parse(saved); saveLocal(); gyAte = null; render();
    return {chipTxt, bubble, sh, rows, closed, thrown, after, miam, gone}; });
  ok(/Satiété/.test(ui.chipTxt) && /40 %/.test(ui.chipTxt) && /400 kg/.test(ui.chipTxt) && /\+1/.test(ui.chipTxt) && /🥫/.test(ui.chipTxt), "case Satiété : satiété, petit frigo, kg en réserve et boîte de pois chiches", ui.chipTxt);
  ok(/sent bizarre/.test(ui.bubble), "bulle : le poulet qui périme dans moins d'un jour est signalé", ui.bubble);
  ok(/Le frigo de/.test(ui.sh) && ui.rows === 3 && /périme bientôt|périme demain/.test(ui.sh) && /Pois chiches|pois chiches/.test(ui.sh), "toucher la case ouvre le frigo : aliments, péremption, boîte de pois chiches", ui);
  ok(ui.closed && ui.thrown && ui.gone && ui.after > 40 && ui.miam, "nourrir depuis le frigo : la portion est lancée, il mange (satiété en hausse) et dit « Miam »", ui);
  // Fin de séance : nourrir est obligatoire, « Continuer » n'apparaît qu'après
  const cel2 = await p.evaluate(async () => { const c = creatureState(), n = Date.now(); c.dead = null; c.stage = Math.max(5, c.stage);
    celebrate({id:"z9", prs:[], exercises:[]}, {vol:1200, eaten:800, satBefore:60, satAfter:100, fridge:[{k:"poulet", kg:400}, {k:"steak", kg:0}], gain:.1, evolved:false, ups:[]});
    const before = document.getElementById("celeb-btns").hidden; document.getElementById("celeb-food").click(); await new Promise(r => setTimeout(r, 600));
    const after = document.getElementById("celeb-btns").hidden, txt = document.getElementById("celeb-rev").textContent; celebClose(true); return {before, after, txt}; });
  ok(cel2.before && !cel2.after && /60 %/.test(cel2.txt) && /100 %/.test(cel2.txt) && /400 kg au frigo/.test(cel2.txt) && /Steak du record au frigo/.test(cel2.txt), "fin de séance : « Continuer » seulement après le repas ; satiété avant → après et ce qui part au frigo", cel2);
  // Gestes : double toucher = chatouilles, appui long = caresse ; réveil du matin = il s'étire (une fois par jour)
  const gest = await p.evaluate(async () => { const c = creatureState(), saved = JSON.stringify(c); c.dead = null; c.stage = Math.max(5, c.stage); c.sat = 90; c.satT = Date.now(); gyMsg = null; tab = "creature"; render();
    ACT["gy-more-tap"](); ACT["gy-more-tap"](); await new Promise(r => setTimeout(r, 350)); const tickle = /chatouille/.test(document.querySelector(".gy-bubble").textContent) && document.getElementById("sheet").hidden;
    gyMsg = null; render(); const st = document.querySelector(".gy-stage"), r = st.getBoundingClientRect(), x = r.left + r.width/2, y = r.top + r.height/2;
    st.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true, clientX:x, clientY:y})); await new Promise(r => setTimeout(r, 650));
    document.dispatchEvent(new PointerEvent("pointerup", {bubbles:true})); const pet = /encore/.test(document.querySelector(".gy-bubble").textContent) && !!document.querySelector(".gy-heart");
    ACT["gy-more-tap"](); await new Promise(r => setTimeout(r, 350)); const noSheet = document.getElementById("sheet").hidden;   // le relâcher d'un appui long n'ouvre pas la fiche
    gyMsg = null; c.stretchDay = null; gyHourFix = 8; render(); const stretch = /s'étire/.test(document.querySelector(".gy-bubble").textContent) && !!document.querySelector(".creature.gy-stretch");
    gyMsg = null; render(); const once = !/s'étire/.test(document.querySelector(".gy-bubble").textContent); gyHourFix = 12;
    closeSheet(); S.profile.creature = JSON.parse(saved); saveLocal(); render(); return {tickle, pet, noSheet, stretch, once}; });
  ok(gest.tickle && gest.pet && gest.noSheet, "gestes : double toucher = chatouilles, appui long = caresse (cœurs) sans ouvrir sa fiche", gest);
  ok(gest.stretch && gest.once, "le matin, il s'étire à la première ouverture (une fois par jour)", gest);
  // Festin et boîte de pois chiches : écrans d'annonce
  const ann = await p.evaluate(async () => { const c = creatureState(), n = Date.now(), D = 864e5, saved = JSON.stringify(c); c.dead = null; c.sat = 90; c.satT = n; c.full = 0;
    c.festDone = null; c.wk = {k:weekStart(n) - 7*D, min:70, full:true}; tab = "creature"; render(); await new Promise(r => setTimeout(r, 20));
    const fest = /Festin du dimanche/.test((document.getElementById("celebrate")||{}).textContent || ""); celebClose(true);
    c.peas = {t:n}; c.peasNew = 1; render(); await new Promise(r => setTimeout(r, 20)); const pz = /pois chiches/.test(document.getElementById("sheet-in").textContent) && !c.peasNew;
    closeSheet(); S.profile.creature = JSON.parse(saved); saveLocal(); render(); return {fest, pz}; });
  ok(ann.fest && ann.pz, "écrans : festin du dimanche à l'ouverture ; boîte de pois chiches expliquée quand on la reçoit", ann);

  // Mise à jour : la satiété part de la vitalité du moment (40 % au moins)
  const mig2 = await p.evaluate(() => { const saved = S.profile.creature, n = Date.now();
    S.profile.creature = {...JSON.parse(JSON.stringify(saved)), sv:undefined, vit:70, last:n - 864e5, dead:null}; delete S.profile.creature.sat; const a = creatureState().sat;
    S.profile.creature = {...JSON.parse(JSON.stringify(saved)), sv:undefined, vit:20, last:n - 864e5, dead:null}; delete S.profile.creature.sat; const b = creatureState().sat;
    S.profile.creature = saved; saveLocal(); return [a, b]; });
  ok(mig2.join() === "70,40", "mise à jour : satiété = vitalité du moment (70 %), 40 % au moins pour que personne ne meure de la mise à jour", mig2);
  await p.click('.tabs [data-tab="creature"]'); if(SHOTS) await p.screenshot({path:path.join(SHOTS, "c3.png"), fullPage:true});

  // Croissance v4 (24 nov. 2026) : chaque séance rapproche le muscle travaillé de sa force réelle, sans la dépasser
  const grow = await p.evaluate(() => { const bw0 = S.profile.bw, W0 = S.workouts; S.profile.bw = 50; S.workouts = [{id:"gr", name:"x", start:Date.now() - 864e5, end:Date.now() - 864e5, prs:[], exercises:[{exId:"dc-barre", sets:[{w:"75", r:"5", done:true}]}]}];   // 1RM ≈ 87 kg = 1,75 × 50 kg : élite
    const c = {levels:{}}, out = [], n = Date.now(), W = (i, prs) => ({end:n + i*3600000, prs:prs||[], exercises:[{exId:"dc-barre", sets:[1,2,3,4].map(() => ({w:"60", r:"10", done:true}))}]});
    for(let i=0;i<4;i++){ growMuscles(c, W(i)); out.push(c.levels.Pectoraux); }
    for(let i=4;i<120;i++) growMuscles(c, W(i));
    const a = {levels:{Pectoraux:2}}, b = {levels:{Pectoraux:2}}; growMuscles(a, W(1)); growMuscles(b, W(1, ["dc-barre"]));
    const r = {out, last:c.levels.Pectoraux, legs:c.levels.Jambes||0, gain:a.levels.Pectoraux - 2, prGain:b.levels.Pectoraux - 2}; S.profile.bw = bw0; S.workouts = W0; return r; });
  ok(grow.out[0] > 0.1 && grow.out.every((x,i,a) => i===0 || x > a[i-1]), "chaque séance fait grossir le muscle travaillé (4 séries ≈ +0,16)", grow.out);
  ok(grow.last > 4 && grow.last <= 4.5 && grow.legs === 0, "force d'élite : il monte jusqu'à 4,5 (10/10) ; les muscles non travaillés ne bougent pas", grow);
  ok(grow.prGain > grow.gain + 0.1, "un record donne un bonus de croissance", grow);
  // Fonte : après 14 jours sans travailler un muscle, il fond doucement (jamais sous 40 % de son maximum)
  const melt = await p.evaluate(() => { const D = 864e5, n = Date.now(), c = {levels:{Jambes:3}, lastWorked:{Jambes:n - 20*D}, peak:{Jambes:3}};
    const a = muscleLevel(c, "Jambes"); c.lastWorked.Jambes = n - 200*D; const b = muscleLevel(c, "Jambes"); c.lastWorked.Jambes = n - 5*D; const z = muscleLevel(c, "Jambes");
    return [Math.round(a*100)/100, Math.round(b*100)/100, z]; });
  ok(melt[0] === 2.7 && melt[1] === 1.2 && melt[2] === 3, "fonte : 20 jours → 3 devient 2,7 ; 200 jours → plancher 1,2 (40 %) ; 5 jours → rien", melt);

  // Migration : un Gymon de l'ancienne version (4 formes) garde la forme la plus proche
  const mig = await p.evaluate(() => { const keep = S.profile.creature; const out = [];
    for(const [old, fid] of [[0,1],[1,5],[2,15],[3,40]]){
      S.profile.creature = {v:3, at:[0,2,10,30], born:Date.now(), fed:[], fidelity:fid, food:0, weight:1, stage:old, levels:{}, last:Date.now()};
      const c = creatureState(); out.push([c.stage, stageFor(c.fidelity, c) <= c.stage || c.fidelity < c.at[c.stage+1], c.at.length]); }
    S.profile.creature = keep; return out; });
  ok(mig.map(x => x[0]).join() === "0,2,5,9" && mig.every(x => x[2] === 13), "migration : œuf → œuf, poussin → poussin, poulet → poule adulte, dino → dinosaure", mig);

  // Mort de faim à 0 % (16 jours sans manger depuis 100 %), séance mise de côté, résurrection, nouvel œuf
  const death = await p.evaluate(() => { const c = creatureState(); c.sat = 100; c.satT = Date.now() - 16*864e5; c.full = 0; c.peas = null; S.profile.creature = c;
    const d = creatureState(); const keep = {stage:d.stage, levels:JSON.stringify(d.levels), w:d.weight, fid:d.fidelity};
    const w = {id:"after-death", name:"x", start:Date.now(), end:Date.now(), exercises:[{exId:"dc-barre", sets:[{w:"80",r:"8",done:true}]}]};
    S.workouts.push(w); const r = creatureFeed(w);
    return {dead:!!d.dead, vit:creatureSatiety(d), fedWhileDead:r && r.dead, pending:d.pending.length, fid:d.fidelity, keep}; });
  ok(death.dead && death.vit === 0, "16 jours sans manger : satiété à 0 %, le Gymon meurt de faim");
  ok(death.fedWhileDead && death.pending === 1 && death.fid === death.keep.fid, "une séance faite pendant sa mort est mise de côté, pas comptée");
  await p.click('.tabs [data-tab="creature"]');
  ok(/Ressusciter/.test(await p.textContent("#view")) && /nouvel œuf/.test(await p.textContent("#view")), "page Gymon : boutons Ressusciter et Nouvel œuf");
  ok(await p.evaluate(() => document.querySelector('.tabs [data-tab="creature"]').classList.contains("sick")), "pastille rouge sur l'onglet Gymon");
  if(SHOTS) await p.screenshot({path:path.join(SHOTS, "dead.png")});
  await p.click('[data-act="gy-resurrect"]'); await p.waitForTimeout(150);
  const res2 = await p.evaluate(() => { const c = creatureState(); return {dead:!!c.dead, vit:creatureSatiety(c), stage:c.stage, levels:JSON.stringify(c.levels), fid:c.fidelity, w:c.weight, n:c.resurrections}; });
  const kept = JSON.parse(death.keep.levels), now2 = JSON.parse(res2.levels);
  ok(!res2.dead && res2.vit === 100 && res2.stage === death.keep.stage && MUSCLES_LIST.every(m => (now2[m]||0) >= (kept[m]||0) - 1e-9), "ressuscité : vivant, satiété 100 %, stade et muscles conservés (la séance en attente peut les faire grossir)");
  ok(res2.fid === death.keep.fid + 1, "la séance mise de côté est mangée à la résurrection", res2.fid);
  await p.evaluate(() => { const c = creatureState(); c.sat = 100; c.satT = Date.now() - 17*864e5; c.full = 0; c.peas = null; c.fridge = []; creatureState(); render(); });
  await p.click('.tabs [data-tab="creature"]'); await p.click('[data-act="gy-restart"]'); await p.click('[data-act="confirm-ok"]'); await p.waitForTimeout(150);
  const fresh = await p.evaluate(() => { const c = creatureState(); return {stage:c.stage, fid:c.fidelity, dead:!!c.dead, graves:(c.graves||[]).length, workouts:S.workouts.length}; });
  ok(fresh.stage === 0 && fresh.fid === 0 && !fresh.dead && fresh.graves === 1, "nouvel œuf : départ à zéro, l'ancien Gymon reste en souvenir");
  ok(fresh.workouts > 0, "repartir d'un œuf ne touche pas à l'historique des séances");
  await p.evaluate(() => { const c = creatureState(); c.stage = 12; c.fidelity = 70; c.at = CREATURE_CFG.stageAt.slice(); c.last = Date.now(); render(); });

  // Dessin : chaque muscle suit son niveau, et l'ambiance se choisit dans la fiche
  const draw = await p.evaluate(() => { const c = creatureState(); c.stage = 5;
    const w = lv => { MUSCLES.forEach(m => c.levels[m] = lv); return creatureSVG(c); };
    const thin = w(0), big = w(4.5), legs = (MUSCLES.forEach(m => c.levels[m] = 4), c.levels.Jambes = 0, creatureSVG(c));
    return {differs: thin !== big, veinsBig: /stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".9"/.test(big), veinsThin: /opacity=".9"\/>/.test(thin) && /stroke-linecap="round" opacity=".9"/.test(thin), legsThin: /scale\(0\.2 1\)/.test(legs)}; });
  ok(draw.differs && draw.veinsBig && !draw.veinsThin, "veines seulement aux niveaux élevés");
  ok(draw.legsThin, "retard en jambes : jambes en allumettes");
  // Courbes : passé reconstitué (poids, taille), un point par jour ensuite, gardé dans la sauvegarde
  const cv = await p.evaluate(() => { const D = 86400000, n = Date.now(), saved = {c:JSON.stringify(S.profile.creature), w:S.workouts};
    const set = (w, r) => Array.from({length:3}, () => ({w:String(w), r:String(r), done:true, warm:false}));
    S.workouts = []; for(let i = 0; i < 12; i++){ const t = n - (40 - i*3)*D; S.workouts.push({id:"cv"+i, name:"x", start:t, end:t+3600000, prs:[], exercises:[{exId:"squat", feel:3, sets:set(80+i, 8)}]}); }
    const c = creatureState(); c.born = n - 45*D; c.at = CREATURE_CFG.stageAt; c.fed = S.workouts.map(w => w.id); c.fidelity = 12; c.tall = 12; c.stage = stageFor(12, c); c.weight = 1.5; c.last = n - D; c.sat = 90; c.satT = n; c.full = 0; c.hist = null; c.histB = 0; c.dead = null;
    creatureLog(c); const h = c.hist, est = h.filter(p => p[4]).length, last = h[h.length-1], up = h[0][2] <= last[2];
    tab = "creature"; render(); ACT["gy-curve"](document.querySelector('[data-act="gy-curve"][data-k="1"]'), {stopPropagation(){}}); const svg = !!document.querySelector(".curve-box svg"); closeSheet();
    const back = cleanCreature(JSON.parse(JSON.stringify(c))).hist.length === h.length;
    S.profile.creature = JSON.parse(saved.c); S.workouts = saved.w; render();
    return {n:h.length, est, lastReal:last[4] === 0 && last[3] === 90, endsAtWeight:Math.abs(last[1] - 1.5) < 1e-9, up, svg, back}; });
  ok(cv.est === 12 && cv.lastReal && cv.endsAtWeight && cv.up, "courbes : 12 points reconstitués puis le point du jour, recalés sur le poids actuel, taille croissante", cv);
  ok(cv.svg && cv.back, "courbe affichée au toucher du poids ; l'historique suit la sauvegarde", cv);
  // Bras selon la satiété, regard selon la forme (validés le 12 nov. 2026, seuils de la satiété le 13 nov.)
  const ge = await p.evaluate(() => { const D = 86400000, n = Date.now(), lv = Object.fromEntries(MUSCLES.map(m => [m, 2]));
    const mk = (vit, fed) => ({born:n - 60*D, last:n - D, sv:1, sat:vit, satT:n, full:n + 3600e3, fridge:[], weight:3, fidelity:30, at:CREATURE_CFG.stageAt, look:{col:3, shorts:1}, stage:9, levels:lv, fed:fed || []});
    const arm = v => { const svg = creatureSVG(mk(v), false, false, {noFx:true}); return svg.includes("rotate(-82 ") ? 3 : svg.includes("rotate(-72 ") ? 2 : svg.includes("rotate(-38 ") ? 1 : 0; };
    const saved = S.workouts, set = Array.from({length:3}, () => ({w:"50", r:"8", done:true, warm:false}));
    S.workouts = []; for(let i = 0; i < 7; i++) S.workouts.push({id:"ge"+i, name:"x", start:n - (1 + i*2)*D, end:n - (1 + i*2)*D, prs:i < 3 ? ["squat"] : [], exercises:[{exId:"squat", feel:3, sets:set}]});
    const all = S.workouts.map(w => w.id), eyes = [gymonEyes(mk(100, all)), gymonEyes(mk(100, all.slice(3, 6))), gymonEyes(mk(100, all.slice(6))), gymonEyes(mk(100, ["x"]))];
    const sick = creatureSVG(mk(20, all), false, false, {noFx:true}).includes('rx="8.2"');   // affamé : yeux mi-clos, sans iris
    S.workouts = saved; return {arms:[arm(100), arm(60), arm(35), arm(20)], eyes, sick}; });
  ok(ge.arms.join() === "0,1,2,3", "bras : levés à 70 % et plus, mi-hauteur dès 45 %, le long du corps dès 25 %, ballants en dessous", ge.arms);
  ok(ge.eyes[0] === "spark" && ge.eyes[1] === "tired" && ge.eyes[3] === "worn" && !ge.sick, "regard : étincelant si régulier et en progrès, fatigué puis épuisé sinon ; affamé, les yeux restent mi-clos", ge);
  // La page Gymon tient dans l'écran : pas de défilement, bouton de séance au-dessus de la barre d'onglets
  const fit = await p.evaluate(() => { closeSheet(); const c = creatureState(), st0 = c.stage; c.stage = Math.max(2, c.stage); tab = "creature"; render();
    const r = {scroll:document.documentElement.scrollHeight - innerHeight, cta:document.querySelector(".gy-acts").getBoundingClientRect().bottom <= document.getElementById("tabs").getBoundingClientRect().top, noGo:!document.querySelector('.gy .gy-cta')};
    c.stage = st0; render(); return r; });
  ok(fit.scroll <= 1 && fit.cta && fit.noGo, "page Gymon sans défilement, barre d'actions au-dessus des onglets, plus de gros bouton de séance", fit);
  // Glisser sur le Gymon : face ⇄ dos, sans ouvrir sa fiche
  const sw = await p.evaluate(() => { const c = creatureState(), st0 = c.stage; c.stage = Math.max(2, c.stage); gyBack = false; tab = "creature"; render();
    const el = document.querySelector(".gy-stage"), r = el.getBoundingClientRect(), y = r.top + r.height/2;
    const tc = x => new Touch({identifier:1, target:el, clientX:x, clientY:y});
    el.dispatchEvent(new TouchEvent("touchstart", {bubbles:true, touches:[tc(r.left + 60)], changedTouches:[tc(r.left + 60)]}));
    el.dispatchEvent(new TouchEvent("touchend", {bubbles:true, touches:[], changedTouches:[tc(r.left + 220)]}));
    const back = gyBack; ACT["gy-more-tap"](); const sheet = !document.getElementById("sheet").hidden;
    gyBack = false; gySwiped = 0; c.stage = st0; closeSheet(); render(); return {back, sheet}; });
  ok(sw.back && !sw.sheet, "glisser sur le Gymon le retourne (dos), sans ouvrir sa fiche", sw);
  // Réglage d'expression retiré (12 nov. 2026) : plus de choix dans la fiche, mais un clin d'œil déjà choisi est gardé
  await p.evaluate(() => render()); await p.click('.tabs [data-tab="creature"]'); await p.click('[data-act="gy-more-tap"]');
  const noSeg = await p.evaluate(() => !document.querySelector('[data-act="gy-style"]'));
  await p.click('[data-act="close"]');
  const style = await p.evaluate(() => { S.profile.gymonStyle = "competition"; render(); const w = /Q\d+(\.\d+)? \d+(\.\d+)? \d+(\.\d+)? \d+(\.\d+)?" stroke="#2a1a14" stroke-width="3.4"/.test(document.querySelector(".gy-stage .creature").outerHTML); S.profile.gymonStyle = "aesthetic"; render(); return w; });
  ok(noSeg && style, "plus de réglage d'expression dans la fiche ; un clin d'œil déjà choisi reste appliqué", {noSeg, style});
  // Phrase du jour : tirée parmi 50, différente d'un jour à l'autre
  const q = await p.evaluate(() => { const c = creatureState(), real = Date; const at = d => { const t0 = new real(2026, 10, d, 12).getTime();
      window.Date = class extends real { constructor(...a){ a.length ? super(...a) : super(t0); } static now(){ return t0; } }; const r = gymQuote(c); window.Date = real; return r; };
    const days = Array.from({length:50}, (_, i) => at(i+1)); return {n:GYM_QUOTES.length, all:new Set(days).size, diff:days.every((x,i) => !i || x !== days[i-1]), hint:(() => { const c = creatureState(), st = c.stage; c.stage = Math.max(2, st); render(); const h = !document.querySelector(".gy .gy-hint"); c.stage = st; render(); return h; })()}; });
  ok(q.n === 50 && q.all === 50 && q.diff, "phrase du jour : 50 phrases, une différente chaque jour, toutes vues en 50 jours", q);
  ok(q.hint, "plus de phrase sous le Gymon une fois éclos", q.hint);
  // v1.9 : couleur et short tirés à la naissance, gardés à vie ; 3 couleurs rares
  const look = await p.evaluate(() => { const c = creatureState(), keep = JSON.stringify(c.look);
    const svgs = [5, 9, 12].map(st => { c.stage = st; return creatureSVG(c); }); c.stage = 5;
    const N = 20000, cnt = {}; for(let i=0;i<N;i++){ const l = rollLook(); cnt[l.col] = (cnt[l.col]||0) + 1; }
    const rare = GYM_COLORS.reduce((t,g,i) => t + (g.rare ? (cnt[i]||0) : 0), 0) / N;
    return {has:!!c.look, keep: keep === JSON.stringify(c.look), sameColor: svgs.every(x => x.includes(gymColor(c).h)), n:GYM_COLORS.length, rares:GYM_COLORS.filter(g => g.rare).length, rare, shorts:GYM_SHORTS.includes(GYM_SHORTS[c.look.shorts])}; });
  ok(look.has && look.keep && look.sameColor, "couleur tirée à la naissance et gardée à toutes les évolutions", look);
  ok(look.n === 20 && look.rares === 3 && look.rare > 0.045 && look.rare < 0.075 && look.shorts, "20 couleurs dont 3 rares (≈ 6 % au total), short tiré au hasard", look.rare);
  // Muscles qui viennent de grossir en rouge, fumée sur les muscles en récupération
  const fx = await p.evaluate(() => { const c = creatureState(), n = Date.now();
    c.lastMeal = {ts:n - 3600000, ups:["Pectoraux"], dl:{Pectoraux:.2}, vol:1000};
    S.workouts.push({id:"fx", name:"x", start:n - 3600000, end:n - 3600000, exercises:[{exId:"squat", sets:Array.from({length:6}, () => ({w:"100", r:"8", done:true}))}]});
    const a = creatureSVG(c); c.lastMeal.ts = n - 30*3600000; const b2 = creatureSVG(c);
    S.workouts = S.workouts.filter(w => w.id !== "fx");
    return {pump:/url\(#g\w+p\)/.test(a), pumpGone:!/url\(#g\w+p\)/.test(b2), steam:/cr-steam/.test(a)}; });
  ok(fx.pump && fx.pumpGone, "muscles qui viennent de grossir en rouge pendant 24 h", fx);
  ok(fx.steam, "fumée sur les muscles en récupération (jambes après un squat)", fx);
  // Nom, bulles, partage
  await p.evaluate(() => { tab = "creature"; render(); });
  await p.click('[data-act="gy-name"]'); await p.fill("#gy-name-in", "Rocky"); await p.click('[data-act="gy-name-ok"]');
  ok(await p.evaluate(() => creatureState().name === "Rocky" && /Rocky/.test(document.querySelector(".gy-name").textContent)), "nommer son Gymon : nom enregistré et affiché");
  const ba = await p.evaluate(() => { const c = creatureState(), D = 864e5; c.dead = null; c.last = Date.now(); c.sat = 100; c.satT = Date.now(); c.full = 0;
    c.ref = {ts:Date.now() - 16*D, stage:c.stage, weight:c.weight, levels:Object.fromEntries(MUSCLES.map(m => [m, Math.max(0, muscleLevel(c, m) - 0.5)]))};
    render(); const shown = !!document.querySelector(".ba"); c.ref.ts = Date.now() - 5*D; render(); const early = !!document.querySelector(".ba");
    c.ref = {ts:Date.now() - 31*D, stage:c.stage, weight:c.weight, levels:Object.fromEntries(MUSCLES.map(m => [m, muscleLevel(c, m)]))}; render(); const month = !!document.querySelector(".ba");
    return {shown, early, month}; });
  ok(ba.shown && !ba.early && ba.month, "avant / après : à 15 jours si ça a bougé, jamais avant, à 30 jours dans tous les cas", ba);
  await p.click('[data-act="ba-ok"]');
  ok(await p.evaluate(() => !document.querySelector(".ba") && Date.now() - creatureState().ref.ts < 60000), "« Super, on continue » : nouveau point de départ");
  const meltTalk = await p.evaluate(() => { const c = creatureState(), keep = JSON.stringify([c.levels, c.lastWorked, c.peak]);
    c.levels.Quadriceps = 3; c.peak = {...(c.peak||{}), Quadriceps:3}; c.lastWorked = {...(c.lastWorked||{}), Quadriceps:Date.now() - 25*864e5}; const L = gymonLines(c);
    [c.levels, c.lastWorked, c.peak] = JSON.parse(keep); return L; });
  ok(/Mes quadris fondent/.test(meltTalk[0]), "bulle : « Mes quadris fondent » en priorité", meltTalk[0]);
  const bubMelt = await p.evaluate(() => { const c = creatureState(), keep = JSON.stringify([c.levels, c.lastWorked, c.peak]);
    c.levels.Quadriceps = 3; c.peak = {...(c.peak||{}), Quadriceps:3}; c.lastWorked = {...(c.lastWorked||{}), Quadriceps:Date.now() - 25*864e5}; gyTalk = 0; tab = "creature"; render();
    const txt = document.querySelector(".gy-bubble").textContent; [c.levels, c.lastWorked, c.peak] = JSON.parse(keep); render(); return txt; });
  ok(/quadris fondent/.test(bubMelt), "la bulle affiche d'abord la fonte", bubMelt);
  const talk = await p.evaluate(() => { const c = creatureState(); MUSC.forEach(m => c.levels[m] = 3); c.levels.Mollets = 0.5; return gymonLines(c); });
  ok(talk.some(x => /mollets ressemblent à des allumettes/.test(x)), "bulle : un muscle en retard est signalé (mollets)", talk);
  const bub1 = await p.evaluate(() => { render(); return document.querySelector(".gy-bubble").textContent; });
  await p.click(".gy-bubble"); const bub2 = await p.evaluate(() => document.querySelector(".gy-bubble").textContent);
  ok(bub1 && bub2 && bub1 !== bub2, "toucher la bulle : il dit autre chose", [bub1, bub2]);
  const card = await p.evaluate(async () => { const bl = await cardPNG(cardSVG("week")); return {type:bl.type, size:bl.size, svg:/Rocky/.test(cardSVG("week"))}; });
  ok(card.type === "image/png" && card.size > 20000 && card.svg, "carte de partage : image PNG avec le Gymon, son nom et les perfs", card);
  // Célébration de fin de séance et évolution en plein écran
  const cel = await p.evaluate(() => { const c = creatureState(), n = Date.now(); c.dead = null; c.last = n; c.sat = 100; c.satT = n; c.full = 0;
    const w = {id:"cel1", name:"x", start:n - 3000000, end:n, prs:[], exercises:[{exId:"dc-barre", sets:[{w:"60", r:"8", done:true}]}]}; S.workouts.push(w);
    celebrate(w, {vol:480, evolved:true, from:4, stage:5, ups:[]}); const evo = document.getElementById("celebrate").className;
    celebState.main(); const main = !!document.querySelector("#celebrate .celeb-in"); celebClose(true);
    return {evo, main, gone:!document.getElementById("celebrate")}; });
  ok(/evo/.test(cel.evo) && cel.main && cel.gone, "fin de séance : évolution en plein écran puis célébration, fermée par « Continuer »", cel);
  ok(celebSeen.length && celebSeen.every(Boolean), "la célébration s'affiche après chaque séance terminée", celebSeen);

  // Vue de dos : bouton Dos / Face, fessiers et mollets suivent les jambes
  await p.click('[data-act="gy-flip"]');
  const backV = await p.evaluate(() => ({lbl:document.querySelector(".gy-stage .creature").getAttribute("aria-label"), btn:document.querySelector('[data-act="gy-flip"]').textContent, sheet:!!document.querySelector(".sheet.open, .sheet[open]")}));
  ok(/vu de dos/.test(backV.lbl) && /Face/.test(backV.btn), "bouton Dos : le Gymon se retourne", backV);
  const glutes = await p.evaluate(() => { const c = creatureState(); const g = lv => { c.levels.Fessiers = lv; return creatureSVG(c, false, true).match(/scale\(([\d.]+) [\d.]+\) translate\(-120 -200\)/)[1]; }; return [g(0), g(4.5)]; });
  ok(+glutes[1] > +glutes[0], "de dos, les fessiers suivent leur propre niveau", glutes);
  await p.click('[data-act="gy-flip"]');
  ok(!/vu de dos/.test(await p.evaluate(() => document.querySelector(".gy-stage .creature").getAttribute("aria-label"))), "bouton Face : retour de face");

  // Sauvegarde : le Gymon est restauré seulement s'il est plus avancé que celui du téléphone
  const rs = await p.evaluate(async () => {
    const saved = JSON.stringify(S.profile.creature), D = 86400000, now = Date.now();
    const adv = {v:4, born:now - 40*D, fidelity:25, stage:7, weight:12, levels:{Pectoraux:3.2, Quadriceps:9}, look:{col:18, shorts:2}, name:"Rocky<b>", vit:90, last:now - D,
      at:CREATURE_CFG.stages.map((_, i) => i * 3), fed:["w1", "bad id!"], hack:"<script>", mv:3, graves:[{stage:2, fidelity:5, died:now - 30*D}]};
    const backup = s => JSON.stringify({app:"carnet-fonte", profile:{creature:s}, workouts:[]});
    S.profile.creature = null; creatureState();   // téléphone neuf : un œuf
    await importText(backup(adv)); const c1 = S.profile.creature;
    const r1 = {stage:c1.stage, fid:c1.fidelity, name:c1.name, col:c1.look.col, jambes:c1.levels.Quadriceps, hack:"hack" in c1, fed:c1.fed, graves:c1.graves.length};
    c1.fidelity = 40; c1.stage = 9;   // le téléphone est plus avancé : la sauvegarde ne le remplace pas
    await importText(backup(adv)); const r2 = {fid:S.profile.creature.fidelity};
    S.profile.creature.fidelity = 10; S.profile.creature.stage = 4;   // moins avancé : remplacé, l'ancien part dans les souvenirs
    await importText(backup(adv)); const r3 = {fid:S.profile.creature.fidelity, graves:S.profile.creature.graves.length, last:S.profile.creature.graves.slice(-1)[0].fidelity};
    const r4 = cleanCreature({born:now, stage:99, look:{col:999}, levels:{Biceps:-3}}); const bad = cleanCreature({stage:3});
    S.profile.creature = JSON.parse(saved); saveLocal(); closeSheet(); render();
    return {r1, r2, r3, r4:{stage:r4.stage, look:r4.look, biceps:r4.levels.Biceps}, bad};
  });
  ok(rs.r1.stage === 7 && rs.r1.fid === 25 && rs.r1.name === "Rocky<b>" && rs.r1.col === 18 && !(rs.r1.jambes > 4.5), "sauvegarde : un Gymon plus avancé remplace l'œuf (stade, séances, nom, couleur rare, muscles bornés)", rs.r1);
  ok(!rs.r1.hack && rs.r1.fed.join() === "w1" && rs.r1.graves === 1, "sauvegarde : champs inconnus et identifiants douteux écartés ; l'œuf neuf ne laisse pas de souvenir", rs.r1);
  ok(rs.r2.fid === 40, "sauvegarde : un Gymon du téléphone plus avancé est gardé", rs.r2);
  ok(rs.r3.fid === 25 && rs.r3.graves === 2 && rs.r3.last === 10, "sauvegarde : le Gymon remplacé part dans les souvenirs", rs.r3);
  ok(rs.r4.stage === 12 && rs.r4.look === undefined && rs.r4.biceps === 0 && rs.bad === null, "sauvegarde : valeurs hors bornes ramenées, Gymon sans date de naissance refusé", rs);

  // 17 muscles (13 nov. 2026) : croissance au prorata, niveaux recalculés en rejouant l'historique (décision du propriétaire)
  const g17 = await p.evaluate(() => {
    const c = creatureState(), saved = JSON.stringify(c), W = JSON.stringify(S.workouts), D = 864e5, n = Date.now(), set = (w, r) => ({w:String(w), r:String(r), done:true});
    const t = {levels:{}, lastWorked:{}, peak:{}};
    growMuscles(t, {id:"q", start:n, end:n, prs:[], exercises:[{exId:"squat", sets:[set(100,5), set(100,5), set(100,5), set(100,5)]}]});
    const sq = t.levels;
    // Gymon d'avant : niveaux par catégorie (Jambes 3) ; il n'a mangé que des squats
    S.workouts = [1,2,3].map(i => ({id:"m"+i, name:"x", start:n - i*2*D, end:n - i*2*D, prs:[], exercises:[{exId:"squat", sets:[set(100,5), set(100,5), set(100,5)]}]}));
    Object.assign(c, {mv:2, fed:["m1","m2","m3"], levels:{Jambes:3, Pectoraux:2}, lastWorked:{Jambes:n}, peak:{Jambes:3}, ref:{ts:n - 20*D, stage:c.stage, weight:c.weight, levels:{Jambes:2}}});
    creatureFixLevels(); const mig = {mv:c.mv, keys:Object.keys(c.levels).sort(), q:c.levels.Quadriceps, m:c.levels.Mollets || 0, refQ:"Quadriceps" in c.ref.levels};
    tab = "creature"; render(); const bars = document.querySelectorAll(".gy-lv i").length;
    ACT["gy-more"](); const sheet = document.getElementById("sheet-in").textContent; closeSheet();
    const svgOk = /Mollets|Quadriceps|creature/.test(creatureSVG(c, false, true));
    S.workouts = JSON.parse(W); S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {sq, mig, bars, sheet:/Quadriceps/.test(sheet) && /Ischios/.test(sheet) && /JAMBES|Jambes/.test(sheet), svgOk}; });
  ok(g17.sq.Quadriceps > g17.sq.Fessiers && g17.sq.Fessiers > g17.sq.Adducteurs && !g17.sq.Mollets && !g17.sq.Jambes, "squat : quadriceps > fessiers > adducteurs, mollets intacts", g17.sq);
  ok(g17.mig.mv === 5 && !g17.mig.keys.includes("Jambes") && g17.mig.q > 0 && g17.mig.m === 0 && g17.mig.refQ, "mise à jour : niveaux recalculés par muscle depuis l'historique (mollets jamais travaillés : 0), avant/après remis à zéro", g17.mig);
  ok(g17.bars === 7 && g17.sheet && g17.svgOk, "page Gymon : case « Muscles » par catégorie, fiche détaillée par muscle", g17);

  // Souvenirs et douche (14 nov. 2026)
  const sv = await p.evaluate(async () => {
    const D = 86400000, now = Date.now(), c = creatureState(), saved = JSON.stringify(c), W = JSON.stringify(S.workouts);
    c.stage = Math.max(2, c.stage); c.dead = null; c.sv = 1; c.sat = 90; c.satT = now; c.full = 0;
    // Gymon d'avant : journal reconstitué, anniversaires passés notés sans fête
    delete c.journal; delete c.jv; delete c.anniv; delete c.washTs; c.born = now - 100 * D; c.seen = now - 4 * D;
    gyMsg = null; render(); document.querySelector('.tabs [data-tab="creature"]').click(); await new Promise(r => setTimeout(r, 50));
    const keys = (creatureState().journal || []).map(j => j.k).filter(Boolean), anniv = (creatureState().anniv || []).slice(), noParty = !document.getElementById("celebrate");
    const miss = (document.querySelector(".gy-bubble") || {}).textContent || "", reunion = creatureState().journal.some(j => /Retrouvailles après 4 jours/.test(j.t));
    // Anniversaire tout juste atteint : fête avec gâteau
    const c2 = creatureState(); c2.born = now - 30 * D - 3600000; c2.anniv = []; c2.journal = c2.journal.filter(j => !/^a\d/.test(j.k || "")); render();
    await new Promise(r => setTimeout(r, 50)); const cake = (document.getElementById("celebrate") || {}).textContent || ""; celebClose(true);
    // Journal : feuille, entrées échappées
    memAdd(creatureState(), null, "<b>x</b>", now, "🧪"); ACT["gy-journal"](document.body, null);
    const sh = document.querySelector(".sheet") || document.body, jr = sh.textContent, raw = !!sh.querySelector(".jr-t b b"); closeSheet();
    // Odeur après 7 jours sans douche, sueur après une séance
    const c3 = creatureState(); c3.washTs = now - 8 * D; c3.last = now - 8 * D; gyMsg = null; gyTalk = 0; render();
    const smell = !!document.querySelector(".gy-stink"), sbub = (document.querySelector(".gy-bubble") || {}).textContent || "";
    c3.washTs = now - 2 * D; c3.last = now - 3600000; render(); const sweat = !!document.querySelector(".gy-sweat") && !!document.querySelector(".gy-puddle") && !document.querySelector(".gy-stink");
    // Douche depuis la page Gymon : animation puis tout propre
    document.querySelector('[data-act="gy-wash"]').click(); const anim = !!document.querySelector(".gy-shower");
    await new Promise(r => setTimeout(r, 2600)); const clean = !document.querySelector(".gy-sweat,.gy-stink,.gy-shower,.gy-puddle") && Date.now() - creatureState().washTs < 5000;
    const after = (document.querySelector(".gy-bubble") || {}).textContent || "", first = creatureState().journal.some(j => j.k === "wash1");
    // Fin de séance : bouton douche, palier de séances noté
    const c4 = creatureState(); c4.fidelity = 9; S.profile.active = null; startWorkout("D", [{exId:"squat", sets:[blankSet()]}]); A().exercises[0].sets = A().exercises[0].sets.filter(x => !x.warm);
    Object.assign(A().exercises[0].sets[0], {w:"60", r:"10", done:true}); finishWorkout(); await new Promise(r => setTimeout(r, 50));
    const cel = document.getElementById("celebrate"), cwash = !!(cel && cel.querySelector('[data-act="celeb-wash"]')), mile = /10 séances ensemble/.test(cel ? cel.textContent : ""), mj = creatureState().journal.some(j => j.k === "s10");
    celebClose(true);
    // Sauvegarde : les souvenirs survivent à l'export / import
    const back = cleanCreature(JSON.parse(JSON.stringify(creatureState()))), kept = back.journal.length === creatureState().journal.length && back.washTs === creatureState().washTs && back.jv === 1;
    const bad = cleanCreature({...JSON.parse(JSON.stringify(creatureState())), journal:[{ts:"x"}, null, {ts:now, t:5}], anniv:[30, 999]});
    closeSheet(); S.workouts = JSON.parse(W); S.profile.active = null; S.profile.creature = JSON.parse(saved); gyMsg = null; saveLocal(); render();
    return {keys, anniv, noParty, miss, reunion, cake, jr, raw, smell, sbub, sweat, anim, clean, after, first, cwash, mile, mj, kept, badJ:bad.journal.length, badA:bad.anniv}; });
  ok(sv.keys.includes("born") && sv.anniv.join() === "30,91" && sv.noParty, "Gymon d'avant : journal reconstitué, anniversaires passés notés sans fête", sv);
  ok(/manqué/.test(sv.miss) && sv.reunion, "« Tu m'as manqué » après 3 jours sans le voir, noté dans le journal", sv.miss);
  ok(/Joyeux anniversaire/.test(sv.cake) && /1 mois/.test(sv.cake), "anniversaire tout juste atteint : fête avec gâteau", sv.cake);
  ok(/Le carnet de santé de/.test(sv.jr) && /Faits marquants/.test(sv.jr) && /Masse/.test(sv.jr) && /Taille/.test(sv.jr) && /<b>x<\/b>/.test(sv.jr) && !sv.raw, "carnet de santé : masse, taille et faits marquants, texte échappé", sv.jr.slice(0, 160));
  ok(sv.smell && /douche/.test(sv.sbub) && sv.sweat, "il sent mauvais après 7 jours sans douche, il transpire après une séance", sv);
  ok(sv.anim && sv.clean && /propre/.test(sv.after) && sv.first, "douche : animation, puis tout propre", sv);
  ok(sv.cwash && sv.mile && sv.mj, "fin de séance : bouton douche et palier de 10 séances fêté", sv);
  ok(sv.kept && sv.badJ === 0 && sv.badA.join() === "30", "les souvenirs passent la sauvegarde, entrées invalides écartées", sv);

  // Barre d'actions façon Tamagotchi (15 nov. 2026)
  const ac = await p.evaluate(async () => {
    const D = 86400000, now = Date.now(), c = creatureState(), saved = JSON.stringify(c); c.stage = Math.max(2, c.stage); c.dead = null; c.sv = 1; c.sat = 90; c.satT = now; c.full = 0;
    c.washTs = now - 8 * D; c.last = now - 8 * D; c.jSeen = now; gyMsg = null; tab = "creature"; render();
    const labels = [...document.querySelectorAll(".gy-act .ga-l")].map(x => x.textContent).join(), washWarn = document.querySelector('.gy-act[data-act="gy-wash"]').classList.contains("warn");
    const jOff = !document.querySelector('.gy-act[data-act="gy-journal"]').classList.contains("on");
    memAdd(creatureState(), null, "Test", now + 1000, "🧪"); render(); const jOn = document.querySelector('.gy-act[data-act="gy-journal"]').classList.contains("on");
    document.querySelector('.gy-act[data-act="gy-journal"]').click(); closeSheet(); const jRead = !document.querySelector('.gy-act[data-act="gy-journal"]').classList.contains("on");
    c.sat = 40; c.satT = Date.now(); render(); const hungry = document.querySelector('.gy-act[data-act="fridge"]').classList.contains("on");
    document.querySelector('.gy-act[data-act="fridge"]').click(); const fridge = !!document.querySelector(".fr-sheet, .sheet .fr-head"); closeSheet();
    const c5 = creatureState(); c5.hist = [[dayNum() - 3, 0.2, 20, 80, 0], [dayNum() - 1, 0.3, 22, 90, 0], [dayNum(), 0.36, 25, 90, 0]];
    document.querySelector('.gy-act[data-act="gy-journal"]').click(); const curves = document.querySelectorAll(".sheet .curve-box svg").length;
    const sv1 = document.querySelector(".sheet .curve-box svg"), r1 = sv1.getBoundingClientRect(); sv1.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true, clientX:r1.left + r1.width * 0.5, clientY:r1.top + 20}));
    const tip = document.querySelector(".sheet .curve-box .curve-tip").textContent; closeSheet();
    document.querySelector('.gy-act[data-act="gy-pet"]').click(); const pet = /encore/.test((document.querySelector(".gy-bubble") || {}).textContent || "") && !!document.querySelector(".gy-heart");
    gyMsg = null; const act0 = S.profile.active, R0 = S.profile.routines; S.profile.routines = [{id:"u-t", name:"Test", items:[{exId:"squat", sets:3}]}]; document.querySelector('.gy-act[data-act="train-best"]').click(); S.profile.routines = R0; const go = tab + (S.profile.active && S.profile.active !== act0 ? "+séance" : ""); S.profile.active = act0; tab = "creature";
    S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {curves, tip, go, labels, washWarn, jOff, jOn, jRead, hungry, fridge, pet}; });
  ok(ac.labels === "S'entraîner,Nourrir,Laver,Câlin,Carnet de santé,Sociabiliser" && ac.go === "seance+séance", "barre d'actions : S'entraîner (démarre la séance conseillée), Nourrir, Laver, Câlin, Carnet de santé, Sociabiliser", ac);
  ok(ac.curves === 2 && /kg|g/.test(ac.tip), "carnet de santé : deux courbes touchables (masse et taille)", ac);
  ok(ac.washWarn && ac.hungry && ac.jOff && ac.jOn && ac.jRead, "pastilles : il sent mauvais, il a faim, nouveau souvenir (effacée une fois le journal lu)", ac);
  ok(ac.fridge && ac.pet, "Nourrir ouvre le frigo, Câlin le fait ronronner", ac);

  const hb = await p.evaluate(() => { const c = creatureState(), saved = JSON.stringify(c); c.stage = Math.max(2, c.stage); c.dead = null; c.sv = 1; c.sat = 20; c.satT = Date.now(); c.full = 0; c.washTs = Date.now();
    gyMsg = null; gyTalk = 0; tab = "creature"; render(); const b = (document.querySelector(".gy-bubble") || {}).textContent || ""; S.profile.creature = JSON.parse(saved); saveLocal(); render(); return b; });
  ok(/Je meurs de faim ! Plus que \d+ jour/.test(hb), "sous 30 % : l'alerte de faim passe dans sa bulle, en premier", hb);

  // Conseils du Gymon (15 nov. 2026) : après les phrases du jeu, au hasard
  const tp = await p.evaluate(() => {
    const D = 86400000, now = Date.now(), c = creatureState(), saved = JSON.stringify(c), W = JSON.stringify(S.workouts), bw0 = S.profile.bw, eq0 = S.profile.equip, sx0 = S.profile.sex;
    const cats = {}; GYM_TIPS.forEach(t => { const k = t.split("|")[0]; cats[k] = (cats[k] || 0) + 1; });
    const bad = GYM_TIPS.filter(t => t.split("|").length !== 3 || t.split("|")[2].length > 110);
    // Aucune phrase de jeu : un conseil ; un toucher → un autre conseil
    c.stage = Math.max(2, c.stage); c.dead = null; c.sv = 1; c.sat = 100; c.satT = now; c.full = now + 3600000; c.fridge = []; c.washTs = now; c.last = now - 3 * D; c.spoiled = null; c.peasUsed = null;
    S.workouts = []; c.fed = []; c.lastWorked = {}; c.levels = {}; c.peak = {}; MUSC.forEach(m => { c.levels[m] = 1; c.peak[m] = 1; });
    gyMsg = null; gyAte = null; gyWake = 0; gyTalk = 0; tab = "creature"; render();
    const lines = gymonLines(c), b1 = document.querySelector(".gy-bubble").textContent; document.querySelector(".gy-bubble").click(); const b2 = document.querySelector(".gy-bubble").textContent;
    const pool = [...GYM_TIPS.map(t => t.split("|")[2]), ...GYM_QUOTES, ...GYM_CHAT], isTip = x => pool.some(t => !/\{/.test(t) && t === x) || /de protéines|séances ensemble|d'eau par jour/.test(x);
    // Une phrase de jeu passe avant : il sent mauvais → d'abord la douche, puis les conseils
    c.washTs = now - 8 * D; gyTalk = 0; render(); const g1 = document.querySelector(".gy-bubble").textContent; document.querySelector(".gy-bubble").click(); const g2 = document.querySelector(".gy-bubble").textContent;
    c.washTs = now;
    // Variables et conditions
    S.profile.bw = 80; S.profile.equip = "maison"; S.profile.sex = "m"; gyHourFix = 12;
    const seen = Array.from({length:600}, (_, k) => gymonTip(c, k)), prot = seen.find(x => /de protéines par jour/.test(x) && /\d+ à \d+ g/.test(x)) || "";
    const leak = seen.filter(x => /\{|\}/.test(x)), femOnly = seen.some(x => /tes règles/.test(x)), gymOnly = seen.some(x => /sécurités du rack/.test(x)), home = seen.some(x => /sac à dos rempli/.test(x));
    S.profile.bw = bw0; S.profile.equip = eq0; S.profile.sex = sx0; gyHourFix = 12; gyMsg = null; gyTalk = 0;
    S.workouts = JSON.parse(W); S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {n:GYM_TIPS.length, cats, bad:bad.length, lines:lines.length, b1, b2, t1:isTip(b1), t2:isTip(b2), g1, g2, g2tip:isTip(g2), prot, leak:leak.length, femOnly, gymOnly, home, distinct:new Set(seen).size}; });
  ok(tp.n >= 300 && Object.keys(tp.cats).length === 8 && tp.bad === 0, "plus de 300 conseils en 8 catégories (sommeil, alimentation, entraînement, récupération, motivation, humain, sécurité, appli), courts", {n:tp.n, cats:tp.cats});
  ok(tp.lines === 0 && tp.t1 && tp.t2 && tp.b1 !== tp.b2, "rien d'important à dire : il donne un conseil, un autre à chaque toucher", [tp.b1, tp.b2]);
  ok(/douche/.test(tp.g1) && tp.g2tip, "les phrases du jeu passent d'abord (douche), les conseils ensuite", [tp.g1, tp.g2]);
  ok(/130 à 175 g/.test(tp.prot) && tp.leak === 0, "protéines calculées sur le poids de corps (80 kg : 130 à 175 g), aucune variable oubliée", tp.prot);
  ok(!tp.femOnly && !tp.gymOnly && tp.home && tp.distinct > 300, "conseils filtrés : maison sans matériel, règles seulement pour les femmes", tp);

  // Rattrapage selon la force (15 nov. 2026) : un avancé rattrape vite, un novice garde la croissance par séries
  const cu = await p.evaluate(() => {
    const c = creatureState(), saved = JSON.stringify(c), W = JSON.stringify(S.workouts), bw0 = S.profile.bw, sx0 = S.profile.sex, now = Date.now(), D = 86400000;
    S.profile.bw = 80; S.profile.sex = "m";
    const mk = (i, kg) => ({id:"cu" + i + kg, name:"T", start:now - (10 - i) * D, end:now - (10 - i) * D + 3600000, prs:[],
      exercises:[{exId:"dc-barre", sets:[1,2,3,4].map(() => ({w:String(kg), r:"5", done:true}))}]});
    const run = kg => { S.workouts = []; c.levels = {}; c.peak = {}; c.lastWorked = {}; const out = [];
      for(let i = 0; i < 4; i++){ const w = mk(i, kg); S.workouts.push(w); growMuscles(c, w); out.push(c.levels.Pectoraux || 0); }
      return {lv:out, score:strengthByMuscle().res.Pectoraux.score}; };
    const adv = run(95);   // 1RM ≈ 110 kg = 1,38 × poids de corps : avancé
    const nov = run(30);   // 1RM ≈ 35 kg : débutant
    S.profile.bw = 0; const nobw = run(95); S.profile.bw = bw0; S.profile.sex = sx0;
    S.workouts = JSON.parse(W); S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {adv, nov, nobw}; });
  ok(cu.adv.score >= 4 && cu.adv.lv[0] >= 1.4 && cu.adv.lv[3] >= 2.9 && cu.adv.lv[3] <= 0.9 * cu.adv.score + 0.01, "avancé : chaque séance comble 40 % de l'écart à sa force (≈ 1,4 puis ≈ 3 après 4 séances)", cu.adv);
  ok(cu.nov.lv[0] >= 0.16 && cu.nov.lv[0] <= 0.35 && cu.nov.lv[3] < 1 && cu.nov.lv[3] < cu.adv.lv[0], "débutant : jamais moins que la croissance par séries, cible basse (vite atteinte)", cu.nov);
  // Musculature v4 (24 nov. 2026) : le Gymon ne dépasse jamais la force réelle, quel que soit le volume ; plus fort = plus gros
  const v4 = await p.evaluate(() => { const c = creatureState(), saved = JSON.stringify(c), W = JSON.stringify(S.workouts), bw0 = S.profile.bw, sx0 = S.profile.sex, n = Date.now(), D = 864e5;
    S.profile.bw = 80; S.profile.sex = "h"; const set = (w, r) => ({w:String(w), r:String(r), done:true});
    const mk = (i, kg, k) => ({id:"v4" + i, name:"x", start:n - (60 - i) * D, end:n - (60 - i) * D + 36e5, prs:[], exercises:[{exId:"dc-barre", sets:Array.from({length:k}, () => set(kg, 5))}]});
    S.workouts = []; c.levels = {}; c.peak = {}; c.lastWorked = {};
    for(let i = 0; i < 40; i++){ const w = mk(i, 70, 8); S.workouts.push(w); growMuscles(c, w); }
    const flat = c.levels.Pectoraux, T = 0.9 * strengthByMuscle().res.Pectoraux.score;
    for(let i = 40; i < 46; i++){ const w = mk(i, 100, 3); S.workouts.push(w); growMuscles(c, w); }
    const strong = c.levels.Pectoraux;
    S.profile.bw = bw0; S.profile.sex = sx0; S.workouts = JSON.parse(W); S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {flat, T:Math.round(T * 100) / 100, strong, ten:Math.round(flat / 4.5 * 10)}; });
  ok(v4.flat <= v4.T + 0.01 && v4.ten <= 6 && v4.strong > v4.flat + 0.5, "40 séances × 8 séries au même développé (70 kg × 5 pour 80 kg) : bloqué à sa force (≤ 6/10) ; plus fort (100 kg) → plus gros", v4);
  ok(cu.nobw.score === null && Math.max(...cu.nobw.lv) <= 1.35, "sans poids de corps : force non mesurée, muscles plafonnés à ≈ 3/10", cu.nobw);

  // Bandeau de repos : chrono et boutons sur une seule ligne, même avec la réaction du Gymon au-dessus (15 nov. 2026)
  const rl = await p.evaluate(() => { const W = JSON.stringify(S.workouts); S.profile.active = null;
    startWorkout("R", [{exId:"dc-barre", sets:[blankSet(), blankSet()]}]); A().exercises[0].sets = A().exercises[0].sets.filter(x => !x.warm); tab = "seance"; render();
    const s = A().exercises[0].sets[0]; s.w = "60"; s.r = "10"; render(); ACT.check(document.querySelector('tr[data-i="0"][data-j="0"] .check'));
    const t = document.querySelector(".rest-t").getBoundingClientRect(), bs = [...document.querySelectorAll(".rest-row .btn")].map(x => x.getBoundingClientRect());
    const pop = !!document.querySelector(".rest-in #gy-pop"), one = bs.length === 3 && bs.every(x => Math.abs(x.top - bs[0].top) < 1) && Math.abs((t.top + t.bottom) / 2 - (bs[0].top + bs[0].bottom) / 2) < 4;
    stopRest(); S.profile.active = null; S.workouts = JSON.parse(W); saveLocal(); render(); return {pop, one}; });
  ok(rl.pop && rl.one, "repos : réaction du Gymon dans le bandeau, chrono et boutons −15 s, +15 s, Passer sur une seule ligne", rl);

  // Coup critique mérité (15 nov. 2026) : double seulement si l'objectif (charge et reps visées) est atteint
  const cm = await p.evaluate(() => {
    const W = JSON.stringify(S.workouts), c = creatureState(), saved = JSON.stringify(c), now = Date.now(), D = 86400000; c.stage = Math.max(2, c.stage); c.dead = null;
    S.workouts = [{id:"cm0", name:"P", start:now - 4 * D, end:now - 4 * D + 3600000, prs:[], exercises:[{exId:"dc-barre", feel:3, sets:[1,2,3].map(() => ({w:"60", r:"8", done:true}))}]}];
    S.profile.active = null; startWorkout("C", [{exId:"dc-barre", sets:[blankSet(), blankSet(), blankSet()]}]); A().exercises[0].sets = A().exercises[0].sets.filter(x => !x.warm);
    A().exercises[0].sets.forEach(x => x.crit = 1); tab = "seance"; render();
    const g = coach("dc-barre", A().start, A().exercises[0].plan, preLoad(A().exercises, 0, true)), tw = num(g.w), tr = num(g.r);
    const val = (j, w, r) => { const x = A().exercises[0].sets[j]; x.w = String(w); x.r = String(r); render(); ACT.check(document.querySelector(`tr[data-i="0"][data-j="${j}"] .check`)); return (document.getElementById("gy-pop") || {}).textContent || ""; };
    const m1 = val(0, tw, tr - 2), v1 = critVolume(A()), miss = document.querySelector('tr[data-j="0"]').classList.contains("crit-miss");
    const m2 = val(1, tw - 5, tr), v2 = critVolume(A());
    const m3 = val(2, tw, tr), v3 = critVolume(A());
    finishWorkout(); const w = S.workouts[S.workouts.length - 1], saved3 = w.exercises[0].sets.map(x => x.crit ? 1 : 0).join("");
    celebClose(true); closeSheet(); stopRest(); S.workouts = JSON.parse(W); S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {tw, tr, m1, v1, miss, m2, v2, m3, v3, saved3}; });
  ok(/raté/.test(cm.m1) && cm.v1 === 0 && cm.miss, "coup critique : reps visées non atteintes → pas de double, le Gymon le dit", cm);
  ok(/raté/.test(cm.m2) && cm.v2 === 0, "coup critique : charge inférieure à l'objectif → pas de double", cm);
  ok(/CRITIQUE/.test(cm.m3) && cm.v3 === cm.tw * cm.tr && cm.saved3 === "001", "coup critique : objectif atteint → double ration, seule cette série est enregistrée critique", cm);

  // Coup critique plus rare et bien placé (16 nov. 2026)
  const cp = await p.evaluate(() => {
    const W = JSON.stringify(S.workouts), c = creatureState(), saved = JSON.stringify(c), now = Date.now(), D = 86400000; c.stage = Math.max(2, c.stage); c.dead = null;
    const ses = (id, w, r, feel) => ({id:"cp" + id, name:"P", start:now - 4 * D, end:now - 4 * D + 3600000, prs:[], exercises:[{exId:id, feel, sets:[1,2,3].map(() => ({w, r, done:true}))}]});
    S.workouts = [ses("dc-barre", "60", "8", 2), ses("curl-barre", "30", "10", 5)];   // couché trop facile → on progresse ; curl trop dur → on consolide
    const r0 = CRIT.roll; CRIT.roll = () => true; const where = [];
    for(let t = 0; t < 6; t++){ S.profile.active = null; startWorkout("P", [{exId:"curl-barre", sets:[blankSet(), blankSet(), blankSet()]}, {exId:"dc-barre", sets:[blankSet(), blankSet(), blankSet()]}]);
      const a = A(), hit = []; a.exercises.forEach(ex => ex.sets.forEach((s, j) => { if(s.crit) hit.push(ex.exId + ":" + (j === ex.sets.length - 1 ? "last" : j)); })); where.push(hit.join()); S.profile.active = null; }
    // Fréquence : environ 40 % des séances
    CRIT.roll = r0; let n = 0; for(let t = 0; t < 2000; t++){ S.profile.active = null; startWorkout("F", [{exId:"dc-barre", sets:[blankSet(), blankSet(), blankSet(), blankSet()]}]); if(A().exercises.some(ex => ex.sets.some(s => s.crit))) n++; }
    S.profile.active = null; stopRest(); document.getElementById("gy-pop")?.remove(); S.workouts = JSON.parse(W); S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {where, freq:n / 2000}; });
  ok(cp.where.every(x => x === "dc-barre:last"), "coup critique sur la dernière série de l'exercice où l'on progresse (pas sur celui qu'on consolide)", cp.where);
  ok(cp.freq > 0.34 && cp.freq < 0.46, "coup critique dans environ 40 % des séances, un seul", cp.freq);

  // Cardio (18 nov. 2026) : minutes, calories, repas du Gymon, un peu de jambes ; fessiers rouges à travers le short
  const cd = await p.evaluate(async () => {
    const W = JSON.stringify(S.workouts), c = creatureState(), saved = JSON.stringify(c), bw0 = S.profile.bw; c.stage = Math.max(2, c.stage); c.dead = null; S.profile.bw = 80;
    S.profile.active = null; startWorkout("Cardio", [{exId:"course", sets:[blankSet()]}]); tab = "seance"; render();
    const a = A(), sets = a.exercises[0].sets.length, warm = a.exercises[0].sets.some(x => x.warm), head = document.querySelector(".sets thead").textContent, kgOff = !!document.querySelector(".kg-off");
    const noSwap = !document.querySelector('[data-act="ex-swap"]'), noCrit = !a.exercises[0].sets.some(x => x.crit);
    a.start = Date.now() - 40 * 60000; a.exercises[0].feel = 3; const x = a.exercises[0].sets[0]; x.r = "30"; render(); ACT.check(document.querySelector('tr[data-i="0"][data-j="0"] .check'));
    const pop = (document.getElementById("gy-pop") || {}).textContent || "", rest = restState === null;
    const lv0 = (creatureState().levels || {}).Mollets || 0;
    finishWorkout(); const w = S.workouts[S.workouts.length - 1], k = wCalories(w), lm = creatureState().lastMeal, lv1 = (creatureState().levels || {}).Mollets || 0;
    celebClose(true); closeSheet();
    const next = coach("course");
    // fessiers sollicités : dessin de dos avec le voile rouge sur le short
    const c2 = creatureState(); c2.lastMeal = {...(c2.lastMeal || {}), ts:Date.now(), ups:["Fessiers"]};
    const backRed = (creatureSVG(c2, false, true).match(/p\)" opacity="\.62"/g) || []).length, c3 = creatureState(); c3.lastMeal = {...c3.lastMeal, ups:["Biceps"]};
    const backNo = (creatureSVG(c3, false, true).match(/p\)" opacity="\.62"/g) || []).length;
    S.profile.bw = bw0; S.workouts = JSON.parse(W); S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {sets, warm, head, kgOff, noSwap, noCrit, pop, rest, kcal:k.kcal, cardio:k.cardio, vol:wVolume(w), food:lm.vol, lvUp:lv1 > lv0, next:[next.r, next.unit, next.tag], backRed, backNo}; });
  ok(cd.sets === 1 && !cd.warm && /Min\./.test(cd.head) && cd.kgOff && cd.noSwap && cd.noCrit, "cardio : une série en minutes, sans charge, sans échauffement, sans ↻ ni coup critique", cd);
  ok(/kcal/.test(cd.pop) && cd.rest && cd.cardio === 392 && cd.kcal === 390, "cardio : 30 min de course à 80 kg ≈ 392 kcal (9,8 MET), pas de repos chronométré", cd);
  ok(cd.vol === 0 && cd.food === 392 * 15 && !cd.lvUp, "cardio : nourrit le Gymon (1 kcal = 15 kg de poulet), sans changer ses muscles", cd);
  // Chaque séance se compare à son type : un footing habituel remet à 100 % et fait grandir, même avec moins de tonnes que la muscu
  const kind = await p.evaluate(() => { const n = Date.now(), D = 864e5, H = 3600e3, W = S.workouts, saved = JSON.stringify(S.profile.creature), bw = S.profile.bw; S.profile.bw = 75;
    const mu = (id, t) => ({id, name:"m", start:t - H, end:t, prs:[], exercises:[{exId:"squat", sets:[{w:"800", r:"10", done:true}]}]});
    const run = (id, t) => ({id, name:"c", start:t - H, end:t, prs:[], exercises:[{exId:"footing", feel:3, sets:[{w:"", r:"30", done:true}]}]});
    S.workouts = []; for(let k = 0; k < 4; k++){ S.workouts.push(mu("km" + k, n - (20 - k * 4) * D)); S.workouts.push(run("kc" + k, n - (18 - k * 4) * D)); }
    const r = {kindRun:sessionKind(run("x", n)), kindMu:sessionKind(mu("y", n))}, x = run("kc-new", n);
    r.full = sessionFull(x); const c = {sat:100, satT:n - 56 * H, full:0, stage:5, weight:5, fridge:[], fed:[], born:n - 60 * D}; satEat(c, satFood(x), n, undefined, false, "cardio"); r.sat = Math.round(c.sat);
    S.workouts = W; S.profile.creature = JSON.parse(saved); S.profile.bw = bw; saveLocal(); return r; });
  ok(kind.kindRun === "cardio" && kind.kindMu === "muscu" && kind.full && kind.sat > 50 && kind.sat < 100, "footing habituel : séance complète (taille), mais la satiété ne remonte pas plus facilement qu'avec sa muscu habituelle (8 t)", kind);
  ok(cd.next[0] === 32 && cd.next[1] === "min" && /\+2 min/.test(cd.next[2]), "cardio : la prochaine fois, le coach propose 2 min de plus (ressenti idéal)", cd.next);
  ok(cd.backRed === 2 && cd.backNo === 0, "fessiers sollicités : rouges à travers le short, de dos", cd);

  // Idées gaming 1 (12 nov. 2026) : réaction en direct, coup critique, repas du Gymon
  const g1 = await p.evaluate(async () => {
    const c = creatureState(), saved = JSON.stringify(c), W = JSON.stringify(S.workouts); c.stage = Math.max(2, c.stage); c.dead = false;
    const r0 = CRIT.roll; CRIT.roll = () => true;   // les dés tombent toujours sur « critique »
    S.workouts = S.workouts.filter(w => !w.exercises.some(ex => ex.exId === "squat"));   // squat sans historique : l'objectif ne porte que sur les reps (coup critique mérité, 15 nov. 2026)
    S.profile.active = null; startWorkout("G", [{exId:"squat", sets:[blankSet(), blankSet(), blankSet(), blankSet()]}]); A().exercises[0].sets = A().exercises[0].sets.filter(x => !x.warm); render();
    const start = document.getElementById("gy-pop").textContent, marks = A().exercises[0].sets.map(x => x.crit ? 1 : 0).join(""), hint = (document.querySelector(".crit-hint")||{}).textContent || "", crow = document.querySelectorAll("tr.set.crit").length;
    const row = j => document.querySelector(`tr[data-i="0"][data-j="${j}"]`), val = (j, w, r) => { const a = A().exercises[0].sets[j]; a.w = w; a.r = r; render(); ACT.check(row(j).querySelector(".check")); };
    val(0, "60", "10"); const pop1 = document.getElementById("gy-pop"), p1 = pop1 && pop1.textContent, viewSame = !!document.getElementById("w-name");
    const pill1 = document.getElementById("meal").textContent;
    val(1, "60", "10"); val(2, "60", "10");
    val(3, "60", "10"); const p3 = document.getElementById("gy-pop").textContent; ACT.check(row(3).querySelector(".check")); const keep = !!A().exercises[0].sets[3].crit;   // dévalider ne change pas le tirage
    val(3, "60", "10");
    document.querySelector('[data-act="add-set"][data-i="0"]').click(); const added = !A().exercises[0].sets[4].crit;   // « + Série » n'est pas tirée
    document.querySelector('[data-act="del-set"][data-i="0"]').click();
    const pct = document.getElementById("meal").textContent;
    CRIT.roll = r0;
    finishWorkout(); const w = S.workouts[S.workouts.length-1], lm = creatureState().lastMeal;
    const res = {start, marks, hint, crow, p1, viewSame, pill1, p3, keep, added, pct, saved:w.exercises[0].sets.filter(x => x.crit).length, vol:wVolume(w), lm:{vol:lm.vol, bonus:lm.bonus}};
    celebClose(true); closeSheet(); S.workouts = JSON.parse(W); S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return res; });
  ok(g1.p1 && g1.viewSame, "le Gymon réagit à chaque série validée, dans une bulle hors de la page", g1.p1);
  ok(g1.marks === "0001" && g1.crow === 1 && /Série 4/.test(g1.hint) && /Un coup critique/.test(g1.start), "coup critique tiré dès le début, un seul, sur la dernière série, marqué ⚡ et annoncé", g1);
  ok(/CRITIQUE/.test(g1.p3) && g1.keep && g1.added, "série critique validée : annoncée ; dévalider ne la change pas ; « + Série » n'est jamais tirée", g1);
  ok(g1.saved === 1 && g1.vol === 2400 && g1.lm.vol === 2400 && g1.lm.bonus === 600, "le critique nourrit double le Gymon sans changer le volume de la séance", g1);
  ok(/%/.test(g1.pct) && /%|kg|t/.test(g1.pill1), "pastille du repas du Gymon à côté du chrono", g1.pct);
  const g1b = await p.evaluate(() => {   // record battu en pleine séance : bulle spéciale, une fois par exercice
    const c = creatureState(), saved = JSON.stringify(c); c.stage = Math.max(2, c.stage); c.dead = false; const r0 = CRIT.roll; CRIT.roll = () => false;
    S.profile.active = null; startWorkout("P", [{exId:"dc-barre", sets:[blankSet(), blankSet()]}]); A().exercises[0].sets = A().exercises[0].sets.filter(x => !x.warm); render(); document.getElementById("gy-pop")?.remove();
    const row = j => document.querySelector(`tr[data-i="0"][data-j="${j}"]`), val = (j, w, r) => { const a = A().exercises[0].sets[j]; a.w = w; a.r = r; render(); ACT.check(row(j).querySelector(".check")); };
    val(0, "200", "5"); const a = document.getElementById("gy-pop"); const pr = a.className, t = a.textContent;
    val(1, "205", "5"); const pr2 = document.getElementById("gy-pop").className;
    CRIT.roll = r0; S.profile.active = null; S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {pr, t, pr2}; });
  ok(/pop-pr/.test(g1b.pr) && /RECORD/.test(g1b.t) && !/pop-pr/.test(g1b.pr2), "record pendant la séance : bulle « RECORD », une seule fois par exercice", g1b);

  // Idées gaming 4 : saute de joie après un repas, dort la nuit, repas donné à la main
  const g4 = await p.evaluate(async () => {
    const c = creatureState(), saved = JSON.stringify(c); c.stage = Math.max(5, c.stage); c.dead = false; c.last = Date.now();
    c.lastMeal = {w:"x", vol:1000, gain:.1, ts:Date.now(), ups:[], dl:{}}; tab = "creature"; render();
    const hop1 = !!document.querySelector(".gy-stage .creature.gy-hop"), happy = /Q[\d.]+ [\d.]+ [\d.]+ [\d.]+" stroke="#2a1a14" stroke-width="3.4"/.test(document.querySelector(".gy-stage .creature").outerHTML);
    render(); const hop2 = !!document.querySelector(".gy-stage .creature.gy-hop");
    gyHourFix = 2; render(); const zzz = !!document.querySelector(".gy-zzz"), night = /Zzz/.test(document.querySelector(".gy-bubble").textContent);
    ACT["gy-more-tap"](); const sheet = !document.getElementById("sheet").hidden, woke = !document.querySelector(".gy-zzz") && /Hein/.test(document.querySelector(".gy-bubble").textContent);
    gyWake = 0; gyHourFix = 12; render();
    // Fin de séance : le repas attend qu'on le donne
    celebrate({id:"z", prs:[], exercises:[]}, {vol:1500, bonus:500, gain:.2, evolved:false, ups:[]});
    const hid = document.getElementById("celeb-rev").hidden, food = document.getElementById("celeb-food").textContent;
    document.getElementById("celeb-food").click(); await new Promise(r => setTimeout(r, 600));
    const shown = !document.getElementById("celeb-rev").hidden && /Coup critique/.test(document.getElementById("celeb-rev").textContent), chomp = document.getElementById("celeb-gy").classList.contains("chomp");
    celebClose(true); S.profile.creature = JSON.parse(saved); saveLocal(); render();
    return {hop1, hop2, happy, zzz, night, sheet, woke, hid, food, shown, chomp}; });
  ok(g4.hop1 && !g4.hop2 && g4.happy, "après un repas : yeux rieurs, et il saute de joie une seule fois à l'ouverture", g4);
  ok(g4.zzz && g4.night && !g4.sheet && g4.woke, "la nuit il dort (Zzz) ; le toucher le réveille au lieu d'ouvrir sa fiche", g4);
  ok(g4.hid && /2 t|2 000|2000/.test(g4.food.replace(/\s/g, " ")) && g4.shown && g4.chomp, "fin de séance : on lui donne le repas (bonus compris), puis ses gains s'affichent", g4);
  // Glisser le repas jusqu'au Gymon
  await p.evaluate(() => { celebrate({id:"z2", prs:[], exercises:[]}, {vol:900, gain:.1, evolved:false, ups:[]}); });
  const fb = await p.locator("#celeb-food").boundingBox(), gb = await p.locator("#celeb-gy").boundingBox();
  await p.mouse.move(fb.x + fb.width/2, fb.y + fb.height/2); await p.mouse.down();
  for(let i = 1; i <= 8; i++) await p.mouse.move(fb.x + fb.width/2 + (gb.x + gb.width/2 - fb.x - fb.width/2)*i/8, fb.y + fb.height/2 + (gb.y + gb.height/2 - fb.y - fb.height/2)*i/8);
  await p.mouse.up(); await p.waitForTimeout(600);
  ok(await p.evaluate(() => { const r = !document.getElementById("celeb-rev").hidden; celebClose(true); return r; }), "glisser le repas sur le Gymon le nourrit");

  // Noms des stades retirés partout (13 nov. 2026) : page, carte de partage, évolution, avant/après, résumé
  const noName = await p.evaluate(() => { const c = creatureState(), saved = JSON.stringify(c); c.stage = 7; c.dead = false;
    c.ref = {ts:Date.now() - 40*864e5, stage:5, weight:3, levels:{}}; tab = "creature"; render();
    const txt = [document.getElementById("view").innerHTML, cardSVG("week")];
    celebrate({id:"e", prs:[], exercises:[]}, {vol:500, evolved:true, from:6, stage:7, ups:[]}); txt.push(document.getElementById("celebrate").innerHTML); celebClose(true);
    const names = CREATURE_CFG.stages.slice(1), hit = names.filter(n => txt.some(t => t.includes(n)));
    S.profile.creature = JSON.parse(saved); saveLocal(); render(); return hit; });
  ok(noName.length === 0, "aucun nom de stade affiché (page, partage, évolution, avant/après)", noName);

  // Rendu des 4 stades avec muscles faibles puis forts
  if(SHOTS){ for(const st of [5,9,12]) for(const lv of [0,4]){
    await p.evaluate(([st,lv]) => { const c = creatureState(); c.stage = st; MUSCLES.forEach(m => c.levels[m] = m==="Jambes" ? Math.min(lv,1) : lv); c.last = Date.now(); render(); }, [st,lv]);
    await p.locator(".creature").first().screenshot({path:path.join(SHOTS, `st${st}-lv${lv}.png`)}); } }

  // Taille = assiduité : 6 cm + 3,3 cm par séance complète (≥ 60 % du volume habituel ; les 3 premières comptent toujours)
  const tall = await p.evaluate(() => { const n = Date.now(), D = 864e5, H = 3600e3, W = S.workouts, saved = JSON.stringify(S.profile.creature);
    const mk = (id, t, kg) => ({id, name:"x", start:t - H, end:t, prs:[], exercises:[{exId:"squat", sets:[{w:String(kg/10), r:"10", done:true}]}]});
    S.workouts = [mk("t0", n - 20 * D, 5000), mk("t1", n - 18 * D, 5000), mk("t2", n - 16 * D, 5000), mk("t3", n - 14 * D, 1000), mk("t4", n - 12 * D, 4000)];
    const c = S.profile.creature = {...JSON.parse(saved), fed:S.workouts.map(w => w.id), journal:[], hist:[], wv:2, dead:null};
    creatureMassMigrate(c); const r = {mig:Math.round(creatureHeight(c) * 10) / 10, wv:c.wv};   // t3 bâclée (1 t pour 5 t d'habitude) : 4 séances complètes
    const x = mk("t5", n, 1500); S.workouts.push(x); const h0 = creatureHeight(c); creatureFeed(x); r.short = creatureHeight(c) === h0 && c.lastMeal.short;
    const y = mk("t6", n + 1000, 3500); S.workouts.push(y); creatureFeed(y); r.full = Math.round((creatureHeight(c) - h0) * 10) / 10;
    S.workouts = W; S.profile.creature = JSON.parse(saved); saveLocal(); return r; });
  ok(tall.mig === 19.2 && tall.wv === 3 && tall.short && tall.full === 3.3, "taille : 6 cm + 3,3 cm par séance complète ; séance bâclée (< 60 % de l'habituel) : il ne grandit pas", tall);
  // Masse = image de la charge soulevée : 60 g + 0,3 kg par tonne, sans plancher ni bonus ; rejouée sur l'historique à la mise à jour
  const mass = await p.evaluate(() => { const n = Date.now(), D = 864e5, H = 3600e3, W = S.workouts, saved = JSON.stringify(S.profile.creature);
    const mk = (id, t, kg, prs) => ({id, name:"x", start:t - H, end:t, prs:prs || [], exercises:[{exId:"squat", sets:[{w:String(kg/10), r:"10", done:true}]}]});
    S.workouts = Array.from({length:10}, (_, k) => mk("m" + k, n - (20 - k * 2) * D, 5000, k === 3 ? ["squat"] : []));
    const c = S.profile.creature = {...JSON.parse(saved), fed:S.workouts.map(w => w.id), journal:[], hist:[], wv:1, weight:999, dead:null};
    creatureMassMigrate(c); const r = {mig:Math.round(c.weight * 1000) / 1000, wv:c.wv};
    const w0 = c.weight, x = mk("m-new", n, 10000, ["squat"]); S.workouts.push(x); c.sat = 100; c.satT = n; c.full = n + 6 * H; creatureFeed(x);
    r.gain = Math.round((c.weight - w0) * 1000) / 1000; const st = fridgeEatOldest(c); r.fridgeNoGain = Math.abs(c.weight - w0 - 3) < 1e-9;
    S.workouts = W; S.profile.creature = JSON.parse(saved); saveLocal(); return r; });
  ok(mass.mig === 15.06 && mass.wv === 3 && mass.gain === 3 && mass.fridgeNoGain, "masse : 60 g + 0,3 kg par tonne (50 t → 15,06 kg), même rassasié ; le frigo et le steak ne la changent pas", mass);
  // Aura (24 nov. 2026) : le lien joueur–Gymon ; cosmétique (décor et répliques), découverte petit à petit, Noxwell la présente
  const au = await p.evaluate(() => { const saved = JSON.stringify(S.profile.creature), W = S.workouts, D = 864e5, now = Date.now(), r = {};
    const fresh = extra => { const c = creatureState(); delete c.aura; delete c.auraT; delete c.auraLog; delete c.auraSecrets; delete c.auraDay; delete c.auraVisitDay; delete c.auraNight;
      Object.assign(c, {dead:null, stage:5, fidelity:10, sat:90, satT:now, full:0, washTs:now, seen:now}, extra || {}); auraInit(c); return c; };
    let c = fresh(); r.init = c.aura; const stats0 = JSON.stringify([c.stage, c.fidelity, c.levels, c.weight]);
    const a0 = c.aura; auraAdd(c, "hug"); r.hugUp = c.aura > a0; for(let i = 0; i < 5; i++) auraAdd(c, "hug"); r.hugLog = c.auraLog.slice(0, 2).map(e => e.k);
    r.secrets = Object.keys(c.auraSecrets).sort().join(); r.statsSame = JSON.stringify([c.stage, c.fidelity, c.levels, c.weight]) === stats0;
    c = fresh({washTs:now - 12 * D, seen:now - 6 * D}); c.aura = 70; c.auraT = now - 6 * D; auraTick(c); r.decay = [Math.round(c.aura), c.auraLog.map(e => e.k).sort().join()];
    c = fresh({fidelity:200, washTs:now - 40 * D, seen:now - 40 * D, sat:10}); c.aura = 30; c.auraT = now - 40 * D; auraTick(c); r.floor = Math.round(c.aura * 10) / 10;
    c = fresh(); c.dead = {ts:now}; auraTick(c); r.dead = c.aura;
    c = fresh(); c.aura = 60; tab = "creature"; render(); const g = document.querySelector(".aura-g");
    r.gauge = !!g && !/%/.test(g.textContent) && !!document.getElementById("aura-bg");
    g.click(); const sh = document.getElementById("sheet-in").textContent; r.sheet = /Son aura/.test(sh) && /Secrets d'aura/.test(sh) && /\d+ \/ \d+/.test(sh); closeSheet();
    const ph = NOX_PHEN.find(x => x.k === "aura"); r.nox = !!ph && ph.t.length >= 3 && /!/.test(ph.t[0]) && /[A-Z]{4,}/.test(ph.t[0]);
    r.fly = getComputedStyle(document.querySelector("#aura-bg .fl")).width;
    S.workouts = W; S.profile.creature = JSON.parse(saved); saveLocal(); render(); return r; });
  ok(au.init >= 40 && au.init <= 85 && au.dead === 0, "aura de départ calculée sur l'histoire (40 à 85) ; un Gymon mort est à 0", au);
  ok(au.hugUp && au.hugLog[0] === "hugs" && /hug/.test(au.secrets) && au.statsSame, "un câlin la fait monter ; au 6e de la journée, elle baisse ; découverte notée ; stade, fidélité, muscles et poids intacts", au);
  ok(au.decay[0] < 70 && /absent/.test(au.decay[1]) && /smell/.test(au.decay[1]), "absence et odeur : elle s'érode doucement, jour après jour", au.decay);
  ok(au.floor >= 19.9 && au.floor <= 30, "un vieux Gymon ne retombe jamais tout à fait au niveau d'un nouveau-né (plancher selon l'ancienneté)", au.floor);
  ok(au.gauge && au.sheet, "jauge verticale à gauche sans pourcentage, décor en fond ; la toucher ouvre « Son aura » avec ses secrets", au);
  ok(au.nox && au.fly === "3px", "le Pr Noxwell présente l'aura en plusieurs temps, fou d'abord ; lucioles fines (3 px)", au);
  // Bug remonté (25 nov. 2026) : séance en cours, le minuteur de repos recouvrait les boutons de la page Gymon
  const rb = await p.evaluate(async () => { const act = S.profile.active, rs = restState; closeSheet();
    startWorkout("T", [{exId:"dc-barre", sets:[blankSet()]}]); tab = "creature"; render(); startRest(90); await new Promise(r => setTimeout(r, 300));
    await new Promise(r => setTimeout(r, 400)); const rest = document.getElementById("rest").getBoundingClientRect(), acts = [...document.querySelectorAll(".gy-act")].map(x => x.getBoundingClientRect());
    const covered = acts.filter(x => x.bottom > rest.top + 1).length; stopRest(); await new Promise(r => setTimeout(r, 100));
    const after = document.querySelector(".gy-act").getBoundingClientRect().top; S.profile.active = act; restState = rs; render(); return {covered, n:acts.length, grew:after > acts[0].top}; });
  ok(rb.n === 6 && rb.covered === 0 && rb.grew, "séance en cours : le minuteur ne recouvre plus les boutons du Gymon ; la page se rallonge quand il disparaît", rb);
  // Crevettes dorées (25 nov. 2026) : 2 jours au frigo ; comparer son Gymon à celui d'un ami depuis Sociabiliser
  const cmp = await p.evaluate(() => { const c = creatureState(), saved = JSON.stringify(c), fr0 = S.profile.friends, nm = S.profile.firstName, n = Date.now(), D = 864e5;
    c.fridge = [{id:"sh1", k:"or", kg:500, t:n - 2.2 * D}, {id:"po1", k:"poulet", kg:500, t:n - 2.2 * D}]; fridgeTick(c);
    const shrimp = [c.fridge.find(x => x.id === "sh1").bad > 0, !c.fridge.find(x => x.id === "po1").bad, FOODS.or.e === "🍤"];
    S.profile.firstName = "Alex"; c.dead = null; c.stage = Math.max(5, c.stage); const pay = teamPayload("friend").replace(/\|[^|]*\|/, "|ami42|");
    const pr = teamParse(pay.replace(/\|Alex\|/, "|Sam|")); S.profile.friends = []; addFriend(pr, true);
    socialSheet(); const btn = document.querySelector('[data-act="friend-cmp"]'); btn.click();
    const sh = document.getElementById("sheet-in"), txt = sh.textContent.replace(/\s+/g, " "), r = {shrimp, sheet:/Alex et Sam/.test(txt), svgs:sh.querySelectorAll(".cmp-g svg").length,
      rows:sh.querySelectorAll(".cmp-r").length, poids:/Poids/.test(txt) && /Taille/.test(txt) && /Pectoraux/.test(txt), seen:/aujourd'hui/.test(txt)};
    sh.querySelector('[data-act="gy-social-back"]').click(); r.back = /Sociabiliser/.test(document.getElementById("sheet-in").textContent); closeSheet();
    S.profile.friends = fr0; S.profile.firstName = nm; S.profile.creature = JSON.parse(saved); saveLocal(); render(); return r; });
  ok(cmp.shrimp.every(Boolean), "crevettes dorées 🍤 : périmées au bout de 2 jours (le poulet du même jour non)", cmp.shrimp);
  ok(cmp.sheet && cmp.svgs === 2 && cmp.rows === 3 + 7 && cmp.poids && cmp.seen && cmp.back, "Sociabiliser : toucher un ami compare les deux Gymon côte à côte (poids, taille, séances, 7 groupes de muscles), retour à la liste", cmp);
  // Faire connaître Gymon (19 déc. 2026) : 5 fenêtres au plus, dès la 2e séance, 15 jours entre deux, après une bonne séance ; aura une fois par semaine
  const inv = await p.evaluate(() => {
    const r0 = {web:inviteDue({rating:{label:"Très bonne séance"}})}; inviteLink = () => "https://apps.apple.com/fr/app/id6846711517";
    const saved = JSON.stringify(S.profile.creature), ws = S.workouts, iv = S.profile.invite, c = creatureState(), good = {rating:{label:"Très bonne séance"}}, D = 86400000, r = r0;
    c.dead = null; c.stage = Math.max(2, c.stage); c.aura = 50; c.auraT = Date.now(); c.auraDay = null;
    const W = id => ({id, name:"S", start:Date.now() - D, end:Date.now() - D + 3600000, exercises:[], prs:[]});
    S.profile.invite = {}; S.workouts = [W("i1")]; r.one = inviteDue(good);
    S.workouts = [W("i1"), W("i2")]; r.two = inviteDue(good); r.bad = inviteDue({rating:{label:"Séance correcte"}});
    inviteSheet(); r.sheet = /Partager Gymon/.test(document.getElementById("sheet-in").textContent); r.again = inviteDue(good);
    let a = c.aura; inviteShare(); r.gain = c.aura - a; r.closed = document.getElementById("sheet").hidden;
    a = c.aura; c.auraDay = null; inviteShare(); r.week = c.aura - a;
    S.profile.invite = {n:4, t:Date.now() - 16 * D}; r.fifth = inviteDue(good);
    S.profile.invite = {n:1, t:Date.now() - 14 * D}; r.d14 = inviteDue(good);
    S.profile.invite = {n:5, t:Date.now() - 90 * D}; r.sixth = inviteDue(good);
    S.workouts = ws; S.profile.invite = iv; S.profile.creature = JSON.parse(saved); saveLocal(); render(); return r; });
  ok(!inv.web, "partager Gymon : jamais sur la version web (fin du test), seulement dans les apps", inv);
  ok(!inv.one && inv.two && !inv.bad && inv.sheet && !inv.again, "partager Gymon : fenêtre dès la 2e séance, après une bonne séance, pas deux fois de suite", inv);
  ok(inv.gain > 0 && inv.closed && inv.week === 0, "partager Gymon : de l'aura sans vérification, une fois par semaine au plus", inv);
  ok(inv.fifth && !inv.d14 && !inv.sixth, "partager Gymon : 15 jours entre deux fenêtres, 5 au plus", inv);
  ok(errs.length === 0, "aucune erreur JavaScript", errs);
  await b.close();
  console.log(fails ? `\n${fails} échec(s)` : "\nTous les tests de la créature passent");
  process.exit(fails ? 1 : 0);
})();
