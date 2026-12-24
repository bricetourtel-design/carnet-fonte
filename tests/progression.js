// Tests de la progression du coach (Node + Playwright) : sportifs simulés sur 16 semaines (force réelle connue),
// plus les règles de l'audit du 19 nov. 2026 une par une (cascade de décharges, ajustement en séance, palier, semaine légère, plateau…).
// Usage : node tests/progression.js
const {chromium} = require("playwright");
const path = require("path");
const URL = "file://" + path.resolve(__dirname, "..", "index.html");
let fails = 0; const ok = (cond, label, extra) => { console.log(`${cond ? "OK  " : "ÉCHEC"} ${label}${extra!==undefined ? " → " + JSON.stringify(extra).slice(0, 400) : ""}`); if(!cond) fails++; };

(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(300);
  // Fenêtre des nouveautés : jamais pendant une séance
  const wn = await p.evaluate(() => { const k = {...S.profile}; Object.assign(S.profile, {onboarded:true, tutoDone:true, wnSeen:"2026-01-01", wnKeys:[]}); closeSheet(); document.getElementById("tuto").hidden = true; const sh = document.getElementById("sheet");
    S.profile.active = {id:"n", name:"x", start:Date.now(), exercises:[]}; maybeWhatsNew(); const a = sh.hidden; S.profile.active = null; maybeWhatsNew(); const c = !sh.hidden; closeSheet(); S.profile = k; S.profile.wnKeys = WHATS_NEW.map(wnKey); S.profile.wnSeen = versionDate(APP_VERSION); clearTimeout(wnRetry); return [a, c]; });
  ok(wn[0] && wn[1], "nouveautés : jamais par-dessus une séance en cours, affichées ensuite", wn);

  // 1. Simulation : 3 séances par semaine, 48 séances, ressenti exact ou bruité (une fois sur trois)
  const sim = await p.evaluate(() => {
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gauss = () => { let u = 0, v = 0; while(!u) u = rnd(); while(!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const P = {debutant:[0.015, {"dc-barre":55, "leg-ext":45, "curl-halteres":11}], intermediaire:[0.005, {"dc-barre":90, "leg-ext":80, "curl-halteres":18}], confirme:[0.0015, {"squat":170, "leg-ext":110, "curl-halteres":26}]};
    const out = [];
    for(const [pn, [g, T0s]] of Object.entries(P)) for(const [exId, T0] of Object.entries(T0s)) for(const noisy of [false, true]){
      S.workouts = []; S.profile.ranges = {}; S.profile.bw = 80; S.profile.nox = {v:1}; S.profile.exOpts = {}; delete S.profile.lightWeek;
      const t0 = Date.now() - 120 * 86400000, rows = [];
      for(let k = 0; k < 48; k++){
        const ts = t0 + Math.floor(k / 3) * 7 * 86400000 + [0, 2, 4][k % 3] * 86400000 + 18 * 3600000;
        const T = T0 * (1 + g * (ts - t0) / (7 * 86400000)) * (1 + 0.03 * gauss()), c = coach(exId, ts);
        let w = num(c.w), rT = num(c.r) || c.lo; if(!w){ w = Math.round(T / (1 + (c.lo + 2) / 30) / 2.5) * 2.5; rT = c.lo; }
        const sets = []; let minRIR = 99;
        for(let s = 0; s < (c.sets || 3); s++){ const maxR = Math.max(0, Math.floor(30 * (T * (1 - 0.015 * s) / w - 1))), d = Math.min(rT, maxR); sets.push({w:String(w), r:String(d), done:true}); minRIR = Math.min(minRIR, maxR - d); }
        let feel = Math.min(...sets.map(x => num(x.r))) < rT ? 5 : minRIR >= 4 ? 1 : minRIR === 3 ? 2 : minRIR >= 1 ? 3 : 4;
        if(noisy && rnd() < 0.35) feel = Math.min(5, Math.max(1, feel + (rnd() < 0.5 ? -1 : 1)));
        S.workouts.push({id:"s" + k, name:"S", start:ts, end:ts + 3600000, exercises:[{exId, feel, sets}], prs:[]});
        rows.push({w, ideal:T / (1 + (rT + 1.5) / 30), deload:/Décharge|Reprise/.test(c.tag || "")});
      }
      const l8 = rows.slice(-8), eff = l8.reduce((t, r) => t + r.w / r.ideal, 0) / l8.length, minW = Math.min(...rows.slice(4).map(r => r.w));
      out.push({cas:`${pn} ${exId}${noisy ? " (ressenti bruité)" : ""}`, eff:+(eff * 100).toFixed(0), deloads:rows.filter(r => r.deload).length, chute:+((1 - minW / rows[1].w) * 100).toFixed(0)});
    }
    return out;
  });
  sim.forEach(r => ok(r.eff >= 85 && r.eff <= 108, `charges proches de l'idéal en fin de simulation : ${r.cas}`, r));
  ok(sim.every(r => r.deloads <= 7), "pas de décharges à répétition (7 au plus en 48 séances)", sim.map(r => r.deloads));
  ok(sim.every(r => r.chute <= 25), "jamais d'effondrement de la charge (cascade de décharges)", sim.map(r => r.chute));

  // 2. Règles une par une
  const t = await p.evaluate(() => {
    const D = 86400000, now = Date.now(), W = (dAgo, exId, feel, sets) => ({id:"x" + dAgo + exId, name:"T", start:now - dAgo * D, end:now - dAgo * D + 3600000, prs:[], exercises:[{exId, feel, sets:sets.map(([w, r]) => ({w:String(w), r:String(r), done:true}))}]});
    const reset = () => { S.workouts = []; S.profile.ranges = {}; S.profile.exOpts = {}; S.profile.nox = {v:1}; delete S.profile.lightWeek; };
    const r = {};
    // exercice repris après 5 semaines, mais le même muscle travaillé la semaine dernière : pas de « Reprise »
    reset(); S.workouts = [W(35, "curl-halteres", 3, [[14, 10], [14, 10]]), W(6, "curl-marteau", 3, [[16, 10], [16, 10]])];
    let cr = coach("curl-halteres"); r.reprise = [cr.tag, cr.w];
    reset(); S.workouts = [W(35, "curl-halteres", 3, [[14, 10], [14, 10]])]; cr = coach("curl-halteres"); r.reprise2 = [cr.tag, cr.w];
    // supersets : paires automatiques quand le joueur les accepte, aucune sinon ; une paire fait gagner du temps
    reset(); S.profile.ssPref = "non"; const g0 = generatePlan(newDraft(3)); S.profile.ssPref = "oui"; const g1 = generatePlan(newDraft(3)); delete S.profile.ssPref;
    r.ss = {sans:g0.days.flatMap(d => d.items.filter(it => it.ss)).length, avec:g1.days.map(d => d.items.filter(it => it.ss).length), firstFree:g1.days.every(d => !d.items[0].ss),
      gain:g1.days.reduce((t, d) => t + estMinutes(d.items.map(({ss, ...x}) => x)) - estMinutes(d.items), 0)};   // 23 déc. 2026 : à programme égal (le temps gagné sert à garder des séries)
    // décharge puis séance facile : on reprend la charge d'avant, sans nouvelle décharge
    reset(); S.workouts = [W(12, "leg-ext", 3, [[60, 10], [60, 10], [60, 10]]), W(8, "leg-ext", 4, [[62.5, 9], [62.5, 9], [62.5, 8]]), W(4, "leg-ext", 1, [[55, 8], [55, 8]])];
    S.workouts[2].exercises[0].dl = 1;   // séance allégée marquée, comme l'app le fait depuis le 22 nov. 2026 (avant : reconnue sans marque)
    let c = coach("leg-ext"); r.rebound = [c.w, c.tag];
    // audit 4 : après une décharge en alternance lourd/volume, le rebond reprend la charge du même type (jamais la charge lourde en volume)
    reset(); const dlw = W(2, "dc-barre", 2, [[72.5, 8], [72.5, 8]]); dlw.exercises[0].dl = 1;
    S.workouts = [W(10, "dc-barre", 3, [[80, 8], [80, 8], [80, 8]]), W(6, "dc-barre", 3, [[95, 5], [95, 5], [95, 5]]), dlw];
    c = coach("dc-barre"); r.dupRebound = [c.mode, c.w, c.r, c.tag];
    // trois séances « Dur » (pas « Trop dur ») : pas de décharge
    reset(); S.workouts = [W(12, "squat", 4, [[100, 8], [100, 8]]), W(8, "squat", 4, [[100, 8], [100, 8]]), W(4, "squat", 4, [[100, 8], [100, 7]])];
    c = coach("squat"); r.dur3 = c.tag;
    // ressenti non noté, objectif largement dépassé : traité comme facile
    reset(); S.workouts = [W(3, "curl-halteres", 0, [[12, 15], [12, 14], [12, 14]])];
    r.infer = inferFeel(sessionsFor("curl-halteres")[0], 8, 12);
    // reprise : −10 % après 4 semaines, −20 % après 8
    reset(); S.workouts = [W(30, "leg-ext", 3, [[60, 10], [60, 10]])]; r.rep4 = coach("leg-ext").w;
    reset(); S.workouts = [W(60, "leg-ext", 3, [[60, 10], [60, 10]])]; r.rep8 = coach("leg-ext").w;
    // palier réglé : machine de 5 en 5 kg
    reset(); S.workouts = [W(3, "leg-ext", 3, [[60, 12], [60, 12], [60, 12]])]; const c0 = coach("leg-ext"); setExOpt("leg-ext", "step", 5); const c5 = coach("leg-ext");
    r.step = [c0.w, c5.w];
    // cardio et gainage plafonnés
    reset(); S.workouts = [W(2, "rameur", 3, [[0, 30]])]; r.cardio = [coach("rameur").r, coach("rameur").tag];
    reset(); S.workouts = [W(2, "gainage", 3, [[0, 60], [0, 60]])]; r.gainage = [coach("gainage").r, coach("gainage").tag];
    // semaine légère : −10 % et une série de moins
    reset(); S.workouts = [W(3, "leg-ext", 3, [[60, 10], [60, 10], [60, 10]])]; const n0 = coach("leg-ext"); S.profile.lightWeek = {from:now - D, until:now + 6 * D, proto:1}; const n1 = coach("leg-ext");
    r.light = [n0.w, n1.w, n0.sets, n1.sets, n1.tag];
    // plateau : 8 séances à la même force
    reset(); for(let k = 0; k < 10; k++) S.workouts.push(W(60 - k * 6, "curl-halteres", 3, [[14, 10], [14, 10], [14, 10]])); S.profile.nox = {v:1, intro:now, exam:{done:now, obj:"muscle", n:3}};
    r.plateau = plateaus().map(x => x.id);
    return r;
  });
  ok(t.reprise[0] === "Retour" && t.reprise[1] === 14, "exercice repris mais muscle travaillé récemment : même charge, pas de « Reprise »", t.reprise);
  ok(t.reprise2[0] === "Reprise" && t.reprise2[1] < 14, "muscle au repos depuis 5 semaines : vraie reprise allégée", t.reprise2);
  ok(t.ss.sans === 0 && t.ss.avec.every(n => n >= 2 && n % 2 === 0) && t.ss.firstFree, "supersets : aucun sans accord, des paires sinon, jamais sur le 1er exercice", t.ss);
  ok(t.ss.gain > 0, "les supersets raccourcissent la séance prévue", t.ss.gain);
  ok(t.rebound[0] === 62.5 && /^(\+|Retour|.*kg)/.test(t.rebound[1] || ""), "après un allègement facile, on reprend la charge d'avant (62,5 kg)", t.rebound);
  ok(t.dupRebound[1] >= 80 && (t.dupRebound[0] !== "volume" || t.dupRebound[1] < 95) && (t.dupRebound[0] !== "lourd" || t.dupRebound[1] >= 95), "alternance : après la décharge, on reprend la charge du même type (volume ≈ 80 kg, lourd ≈ 95 kg)", t.dupRebound);
  ok(t.dur3 !== "Décharge", "trois séances « Dur » ne déclenchent plus de décharge", t.dur3);
  ok(t.infer === 2, "ressenti non noté et objectif dépassé de 2 reps : « Facile »", t.infer);
  ok(t.rep4 === 55 && t.rep8 === 47.5, "reprise : −10 % après 4 semaines, −20 % après 8", [t.rep4, t.rep8]);
  ok(t.step[0] === 62.5 && t.step[1] === 65, "palier de la machine réglé à 5 kg : 65 kg au lieu de 62,5", t.step);
  ok(t.cardio[0] === 30 && t.cardio[1] === "Intensité", "cardio plafonné à la durée visée, puis plus d'intensité", t.cardio);
  ok(t.gainage[0] === 60 && t.gainage[1] === "Variante", "gainage plafonné, puis une variante plus dure", t.gainage);
  ok(t.light[1] < t.light[0] && t.light[3] === t.light[2] - 1 && t.light[4] === "Semaine légère", "semaine légère : charge −10 % et une série de moins", t.light);
  ok(t.plateau.includes("curl-halteres"), "plateau détecté sur 10 séances (9 semaines) sans progrès", t.plateau);

  // 3. Ajustement en cours de séance : 3 reps de plus que l'objectif → charge plus lourde pour les séries suivantes
  const live = await p.evaluate(() => {
    const D = 86400000, now = Date.now(); S.profile.exOpts = {}; S.profile.ranges = {}; delete S.profile.lightWeek;
    S.profile.tutoDone = true; S.profile.onboarded = true; S.profile.welcomed = true; closeSheet(); document.getElementById("tuto").hidden = true;
    S.workouts = [{id:"p1", name:"T", start:now - 3 * D, end:now - 3 * D + 3600000, prs:[], exercises:[{exId:"leg-ext", feel:3, sets:[{w:"60", r:"10", done:true}, {w:"60", r:"10", done:true}, {w:"60", r:"9", done:true}]}]}];
    const c = coach("leg-ext");
    S.profile.active = {id:"a", name:"T", start:now, exercises:[{exId:"leg-ext", sets:[{w:"", r:""}, {w:"", r:""}, {w:"", r:""}]}]}; tab = "seance"; render();
    return {w:c.w, r:c.r};
  });
  await p.fill("#w-0-0", String(live.w)); await p.fill("#r-0-0", String(live.r + 4));
  await p.click('tr[data-j="0"] [data-act="check"]'); await p.waitForTimeout(200);
  const after = await p.evaluate(() => ({adj:A().exercises[0].adj, next:A().exercises[0].sets[1].w, txt:(document.querySelector(".live-adj") || {}).textContent || ""}));
  ok(after.adj && after.adj.w > live.w && Number(after.next) === after.adj.w && /au lieu de/.test(after.txt), "série nettement au-dessus de l'objectif : charge recalculée pour la suite", {live, after});
  // Bug remonté (24 nov. 2026) : série validée avec une erreur de reps, puis corrigée → l'ajustement est annulé et recalculé
  await p.fill("#r-0-0", String(live.r)); await p.press("#r-0-0", "Tab"); await p.waitForTimeout(300);
  const fixed = await p.evaluate(() => ({adj:A().exercises[0].adj || null, next:A().exercises[0].sets[1].w, txt:(document.querySelector(".live-adj") || {}).textContent || ""}));
  ok(!fixed.adj && !/au lieu de/.test(fixed.txt) && (fixed.next === "" || Number(fixed.next) === live.w), "série corrigée après validation (reps visées) : message retiré, charge suivante remise", fixed);
  await p.fill("#r-0-0", String(live.r - 3)); await p.press("#r-0-0", "Tab"); await p.waitForTimeout(300);
  const low = await p.evaluate(() => ({adj:A().exercises[0].adj || null, next:A().exercises[0].sets[1].w}));
  ok(low.adj && low.adj.w < live.w && Number(low.next) === low.adj.w, "corrigée vers moins de reps : nouvel ajustement, plus léger", low);

  const ssLive = await p.evaluate(() => { stopRest(); S.profile.active = {id:"b", name:"T", start:Date.now(), exercises:[{exId:"dc-barre", sets:[{w:"60", r:"8"}]}, {exId:"rowing-barre", sets:[{w:"60", r:"8"}]}]}; tab = "seance"; render();
    ACT["ex-ss"]({dataset:{i:"0"}}); return {ss:A().exercises.map(x => x.ss), wrap:!!document.querySelector(".ss-wrap"), n:document.querySelectorAll(".ss-wrap .ex").length}; });
  ok(ssLive.ss[0] === "A" && ssLive.ss[1] === "A" && ssLive.wrap && ssLive.n === 2, "superset créé à la main en séance : deux exercices regroupés", ssLive);
  await p.click('.ex[data-i="0"] tr[data-j="0"] [data-act="check"]'); await p.waitForTimeout(150);
  const rest1 = await p.evaluate(() => !!restState);
  await p.click('.ex[data-i="1"] tr[data-j="0"] [data-act="check"]'); await p.waitForTimeout(150);
  const rest2 = await p.evaluate(() => !!restState);
  ok(!rest1 && rest2, "superset : pas de repos après le 1er exercice, repos après le 2e", {rest1, rest2});

  // Récupération v2 (audit 3) : la fatigue suit l'effort ; une marche ou une série facile ne « fatiguent » presque plus, les séances s'additionnent
  const rec = await p.evaluate(() => { const H = 36e5, n = Date.now(), W = S.workouts, bw = S.profile.bw, act = S.profile.active; S.profile.bw = 80; S.profile.active = null;
    const set = (w, r, k) => Array.from({length:k}, () => ({w:String(w), r:String(r), done:true}));
    const at = (l, h) => { S.workouts = l.map((w, i) => ({id:"rc" + i, name:"x", start:n - ((w.ago || 0) + 1) * H, end:n - (w.ago || 0) * H, prs:[], ...w})); return recovery("Jambes", n + h * H); };
    const legs = [{exercises:[{exId:"squat", feel:4, sets:set(100, 8, 4)}, {exId:"presse", feel:4, sets:set(150, 10, 3)}, {exId:"leg-ext", feel:4, sets:set(50, 12, 3)}]}];
    const r = {walk:Math.round(at([{act:{k:"marche", min:20}, exercises:[]}], 1).pct * 100), one:Math.round(at([{exercises:[{exId:"leg-ext", feel:2, sets:set(30, 12, 1)}]}], 1).pct * 100),
      legs1:Math.round(at(legs, 1).pct * 100), legs48:Math.round(at(legs, 48).pct * 100), ready:at(legs, 1).readyIn,
      sq1:Math.round(at([{exercises:[{exId:"squat", feel:4, sets:set(100, 8, 4)}]}], 1).pct * 100),
      sq2:Math.round(at([{exercises:[{exId:"squat", feel:4, sets:set(100, 8, 4)}], ago:24}, {exercises:[{exId:"squat", feel:4, sets:set(100, 8, 4)}]}], 1).pct * 100),
      bike:Math.round(at([{exercises:[{exId:"velo", feel:3, sets:[{w:"", r:"60", done:true}]}]}], 1).pct * 100)};
    S.workouts = W; S.profile.bw = bw; S.profile.active = act; return r; });
  ok(rec.walk >= 90 && rec.one >= 85 && rec.legs1 <= 5 && rec.legs48 > 30 && rec.legs48 < 70 && rec.ready > 48 && rec.ready < 84 && rec.sq2 < rec.sq1 && rec.bike < 80,
    "récupération : marche et série facile presque sans fatigue, vraie séance de jambes ≈ 3 jours, séances qui s'additionnent, cardio en séance selon la durée", rec);

  // Audit 4, lot D : marche longue presque neutre, coach prudent sur un muscle pas récupéré, repos conseillé après une séance
  const ld = await p.evaluate(() => { const H = 36e5, D = 864e5, n = Date.now(), W = S.workouts, act = S.profile.active; S.profile.active = null;
    const set = (w, r, k) => Array.from({length:k}, () => ({w:String(w), r:String(r), done:true})), r = {};
    S.workouts = [{id:"wk", name:"x", start:n - 2 * H, end:n - H, act:{k:"marche", min:60}, exercises:[], prs:[]}]; r.walk60 = Math.round(recoveryFine("Quadriceps").pct * 100);
    S.workouts = [{id:"c1", name:"x", start:n - 5 * D, end:n - 5 * D + H, prs:[], exercises:[{exId:"leg-ext", feel:3, sets:set(60, 12, 3)}]}]; r.up = coach("leg-ext").w;
    S.workouts.push({id:"c2", name:"x", start:n - 3 * H, end:n - 2 * H, prs:[], exercises:[{exId:"squat", feel:4, sets:set(100, 8, 3)}]});
    const c = coach("leg-ext"); r.tired = [c.w, c.tag]; const R0 = S.profile.routines; S.profile.routines = [{id:"u-t", name:"Test", items:[{exId:"curl-barre", sets:3}]}];
    r.restAdv = (chooseToday() || {}).restAdvised; S.profile.routines = R0;
    S.workouts = W; S.profile.active = act; return r; });
  ok(ld.walk60 >= 95, "1 h de marche : les quadriceps restent récupérés", ld.walk60);
  ok(ld.up > 60 && ld.tired[0] <= 60 && /Récupération|Même charge/.test(ld.tired[1]), "quadriceps pas récupérés (squat il y a 2 h) : pas de hausse de charge au leg extension", ld);
  // Vérification finale : 1er polyarticulaire à 3 séries au moins, jambes ouvertes par un squat ou un mouvement de hanche
  const fin = await p.evaluate(() => { const W = S.workouts, out = []; S.workouts = []; S.profile.equip = "salle"; S.profile.ssPref = "non"; S.profile.nox = {v:1};
    [[2, 90], [3, 60], [4, 90], [6, 90]].forEach(([nd, min]) => { const tpl = TEMPLATES[nd][0];
      const g = generatePlan({days:DEFAULT_DAYS[nd].map((dow, i) => ({dow, muscles:tpl.days[i].slice(), off:{}, min})), noNovelty:true});
      g.days.forEach(d => { const fc = d.items.filter(i => i.comp).sort((a, b) => PRIO.indexOf(a.muscle) - PRIO.indexOf(b.muscle))[0], lg = d.items.find(i => i.muscle === "Jambes");
        out.push({k:nd + "/" + min + " " + d.name, first:fc ? fc.sets : 3, leg:lg ? ["Quadriceps", "Ischios"].includes(planPrim(exById(lg.exId))) && lg.comp : true}); }); });
    S.workouts = W; return out; });
  ok(fin.every(x => x.first >= 3 && x.leg), "programme : 1er polyarticulaire ≥ 3 séries, jambes ouvertes par un squat ou un mouvement de hanche (2 à 6 séances, 60 à 90 min)", fin.filter(x => x.first < 3 || !x.leg));
  const pill = await p.evaluate(() => { const ex = S.profile.nox; S.profile.nox = {v:1, intro:Date.now(), exam:{done:Date.now(), obj:"muscle", n:3}};
    const r = [routineSrc({id:"x", plan:1}), routineSrc({id:"today-duo-0"}), routineSrc({id:"u1"})]; S.profile.nox = {v:1}; r.push(routineSrc({id:"y", plan:1})); S.profile.nox = ex; return r.join(); });
  ok(pill === "nox,nox,me,me", "pastille d'origine : programme et suggestion du Pr Noxwell, séances créées par le joueur", pill);
  // Plus de programmes de départ : retirés s'ils n'ont pas été modifiés ; page Séance vide → bilan ou séance à soi
  const st = await p.evaluate(() => { const R = S.profile.routines, off = S.profile.startersOff, W = S.workouts, act = S.profile.active;
    S.profile.routines = [clone(OLD_STARTERS[0]), {...clone(OLD_STARTERS[1]), name:"Mon pull"}, {id:"u9", name:"Bras", items:[{exId:"curl-barre", sets:3}]}]; delete S.profile.startersOff; dropStarters();
    const kept = S.profile.routines.map(r => r.id).join(); S.profile.routines = []; S.profile.active = null; tab = "seance"; render();
    const v = document.getElementById("view"), out = {kept, fresh:defaultProfile().routines.length, empty:!!v.querySelector(".seance-empty"), choose:chooseToday(),
      exam:!!v.querySelector('.seance-empty [data-act="nox-exam"]'), mine:!!v.querySelector('.seance-empty [data-act="new-routine"]'), card:!!v.querySelector(".todaycard")};
    S.profile.routines = R; S.profile.startersOff = off; S.workouts = W; S.profile.active = act; render(); return out; });
  ok(st.kept === "r-pull,u9" && st.fresh === 0, "programmes de départ retirés, sauf s'ils ont été modifiés ; un nouveau joueur n'en a aucun", st);
  ok(st.empty && st.choose === null && st.exam && st.mine && !st.card, "sans séance : « Pas encore de séance », bilan du Pr Noxwell ou séance à soi, aucune séance conseillée", st);
  // Satiété (22 nov. 2026) : 20 min de marche ne remontent plus à 100 %, même pour un joueur qui marche souvent
  const sat = await p.evaluate(() => { const D = 864e5, H = 36e5, n = Date.now(), W = S.workouts, saved = JSON.stringify(S.profile.creature || null), bw = S.profile.bw; S.profile.bw = 80;
    const set = (w, r) => ({w:String(w), r:String(r), done:true}), mus = k => ({id:"sm" + k, name:"x", start:n - k * D - H, end:n - k * D, prs:[], exercises:[{exId:"squat", feel:3, sets:[set(80, 8), set(80, 8), set(80, 8)]}, {exId:"dc-barre", feel:3, sets:[set(60, 8), set(60, 8), set(60, 8)]}, {exId:"rowing-barre", feel:3, sets:[set(50, 10), set(50, 10), set(50, 10)]}]});
    const walk = (k, min) => ({id:"sw" + k + "_" + min, name:"m", start:n - k * D - min * 60e3, end:n - k * D, act:{k:"marche", min}, exercises:[], prs:[]});
    const feed = (hist, w) => { S.workouts = [...hist, w]; delete S.profile.creature; Object.assign(creatureState(), {fed:[], fridge:[], meal:null, sat:5, satT:n - 1, full:0, born:n - 100 * D}); return Math.round(creatureFeed(w).satAfter); };
    const h = [mus(2), mus(4), mus(6), walk(3, 20), walk(5, 20), walk(8, 20)];
    const r = {walk:feed(h, walk(0, 20)), mu:feed(h, {...mus(0), id:"sm0x"}), newWalk:feed([], walk(0, 20)), mass:gymFood(walk(0, 20)) > satFood(walk(0, 20))};
    S.workouts = W; S.profile.creature = JSON.parse(saved); if(!S.profile.creature) delete S.profile.creature; S.profile.bw = bw; return r; });
  ok(sat.walk <= 40 && sat.mu === 100 && sat.newWalk <= 40 && sat.mass, "satiété : 20 min de marche ne remontent plus de 5 à 100 % (même habituelles) ; la muscu habituelle oui ; la masse garde ses calories", sat);
  // Heure de fin (24 nov. 2026) : au rythme prévu (série, puis repos entier), elle reste stable d'une série à l'autre, repos en cours compris
  const fin2 = await p.evaluate(() => { const W = S.workouts, act = S.profile.active, rs = restState; S.workouts = [];
    startWorkout("T", ["dc-barre", "elev-lat"].map(id => ({exId:id, sets:[blankSet(), blankSet(), blankSet()]}))); const a = A(); a.exercises.forEach(ex => ex.sets = ex.sets.filter(x => !x.warm));
    const ends = [], endAt = () => a.start + ((Date.now() - a.start) / 60000 + sessLeft(a)) * 60000;
    const first = endAt(); a.start -= 90 * 1000;   // mise en place du 1er exercice
    a.exercises.forEach((ex, i) => ex.sets.forEach((st, j) => { if(j === 0 && i > 0) a.start -= 90 * 1000;
      a.start -= 40 * 1000; st.w = "20"; st.r = "10"; st.done = true; const r = sessRestOf(exById(ex.exId)); restState = {end:Date.now() + r * 1000, total:r * 1000};
      ends.push(endAt()); a.start -= r * 1000; restState = null; }));
    const spread = Math.round((Math.max(...ends.slice(0, -1)) - Math.min(...ends.slice(0, -1))) / 60000 * 10) / 10, txt = sessLeftTxt(a);
    S.profile.active = act; S.workouts = W; restState = rs; return {spread, drift:Math.round((ends[0] - first) / 60000 * 10) / 10, txt}; });
  ok(fin2.spread <= 1.5 && Math.abs(fin2.drift) <= 1.5, "heure de fin stable (±1,5 min) quand la séance suit le rythme prévu, repos en cours compté", fin2);
  // Audit masse musculaire (24 nov. 2026) : double progression garantie, abdos chaque semaine, muscles sans créneau qui suivent leur groupe
  const am = await p.evaluate(() => { const D = 864e5, n = Date.now(), W = S.workouts, eq = S.profile.equip, bw = S.profile.bw, r = {}; S.profile.bw = 80; S.profile.exOpts = {}; S.profile.ranges = {}; delete S.profile.lightWeek;
    S.workouts = []; const seq = [];
    for(let k = 0; k < 6; k++){ const t = n - (30 - k * 4) * D, c = coach("dc-halteres", t, 3), w = num(c.w) || 10, rr = (num(c.r) || c.lo) + 2; seq.push(w);
      S.workouts.push({id:"am" + k, name:"x", start:t, end:t + 36e5, prs:[], exercises:[{exId:"dc-halteres", feel:2, sets:[1, 2, 3].map(() => ({w:String(w), r:String(rr), done:true}))}]}); }
    r.seq = seq; S.profile.equip = "salle"; S.workouts = []; S.profile.nox = {v:1};
    const g = generatePlan({days:DEFAULT_DAYS[3].map((dow, i) => ({dow, muscles:TEMPLATES[3][0].days[i].slice(), off:{}, min:45})), noNovelty:true});
    r.abs = g.days.flatMap(d => d.items).filter(it => it.muscle === "Abdos").length;
    const c = {levels:{}, lastWorked:{}, peak:{}}, set = (w, rr) => ({w:String(w), r:String(rr), done:true});
    S.workouts = [{id:"lw", name:"x", start:n - D, end:n - D, prs:[], exercises:[{exId:"tractions", feel:3, sets:[set("", 12), set("", 12), set("", 12)]}, {exId:"rowing-barre", feel:3, sets:[set(80, 8), set(80, 8), set(80, 8)]}]}];
    growMuscles(c, S.workouts[0]); r.lomb = c.levels.Lombaires || 0; r.dos = c.levels["Grand dorsal"] || 0;
    S.workouts = W; S.profile.equip = eq; S.profile.bw = bw; return r; });
  ok(am.seq[5] > am.seq[1], "objectif dépassé de 2 reps, ressenti facile : la charge monte (plus jamais bloquée par l'arrondi au palier)", am.seq);
  ok(am.abs >= 1, "full body court : au moins un exercice d'abdos dans la semaine", am.abs);
  ok(am.lomb > 0 && am.dos > 0, "muscles sans créneau (lombaires) : ils suivent leur groupe travaillé", am);
  // Exercice sauté (26 nov. 2026) : cocher la 1re série d'un exercice avant un autre non commencé → il remonte
  const sk = await p.evaluate(async () => { const act = S.profile.active, r = {}; closeSheet(); tab = "seance";
    const go = (ids, ss) => { S.profile.active = null; startWorkout("T", ids.map((id, k) => ({exId:id, ...(ss && ss[k] ? {ss:ss[k]} : {}), sets:[blankSet(), blankSet()]})));
      A().exercises.forEach(x => x.sets = x.sets.filter(y => !y.warm)); render(); };
    const tick = (i) => { const tr = document.querySelector(`.ex[data-i="${i}"] tr.set:not(.warm)`); tr.querySelector('[data-f="w"]').value = "20"; tr.querySelector('[data-f="r"]').value = "10";
      tr.querySelector('[data-f="w"]').dispatchEvent(new Event("input", {bubbles:true})); tr.querySelector('[data-f="r"]').dispatchEvent(new Event("input", {bubbles:true})); tr.querySelector('[data-act="check"]').click(); };
    const order = () => A().exercises.map(x => x.exId).join(",");
    go(["dc-barre", "squat", "curl-barre"]); tick(0); r.inOrder = order();
    go(["dc-barre", "squat", "curl-barre"]); tick(1); r.skip = order(); r.toast = (document.querySelector(".toast") || {}).textContent || "";
    tick(0); r.second = order();   // 2e série du même exercice : rien ne bouge
    go(["dc-barre", "elev-lat", "ext-poulie", "curl-barre"], [null, "A", "A", null]); tick(3); r.ss = order();
    go(["dc-barre", "elev-lat", "ext-poulie", "curl-barre"], [null, "A", "A", null]); tick(2); r.ssBlock = order();
    S.profile.active = act; render(); return r; });
  ok(sk.inOrder === "dc-barre,squat,curl-barre" && sk.skip === "squat,dc-barre,curl-barre" && /Squat.*passe avant/.test(sk.toast), "exercice sauté : le squat commencé avant le développé remonte ; dans l'ordre, rien ne bouge", sk);
  ok(sk.second === "squat,dc-barre,curl-barre", "seule la 1re série d'un exercice déclenche le réordonnement", sk.second);
  ok(sk.ss === "curl-barre,dc-barre,elev-lat,ext-poulie" && sk.ssBlock === "elev-lat,ext-poulie,dc-barre,curl-barre", "supersets : jamais coupés, un superset commencé remonte d'un bloc", sk);
  ok(ld.restAdv === true, "déjà une séance aujourd'hui : repos conseillé, la séance reste en option", ld.restAdv);

  // Note par exercice : saisie en séance, affichée sous le nom, retrouvée dans la fiche, gardée à l'import
  await p.evaluate(() => { closeSheet(); if(S.profile.active) S.profile.active = null; delete (S.profile.exOpts || {})["dc-barre"]; startWorkout("N", [{exId:"dc-barre", sets:[blankSet()]}]); tab = "seance"; render(); });
  await p.click('.note-btn[data-id="dc-barre"]'); await p.waitForTimeout(150);
  await p.fill("#ex-note-in", "Banc cran 3 <b>\nprise 1 doigt après l'anneau"); await p.click('[data-act="note-ok"]'); await p.waitForTimeout(150);
  const nt = await p.evaluate(async () => { const r = {saved:exNote("dc-barre"), card:(document.querySelector(".ex-note") || {}).textContent || "", html:!!document.querySelector(".ex-note b"), on:!!document.querySelector(".note-btn.on")};
    document.querySelector('[data-act="ex-info"]').click(); const ta = document.getElementById("ex-note-in"); r.info = ta && ta.value;
    closeSheet(); const save = JSON.parse(JSON.stringify(S.profile.exOpts)); S.profile.exOpts = {"dc-barre":{uni:1}};
    await importText(JSON.stringify({app:"carnet-fonte", profile:{exOpts:{"dc-barre":save["dc-barre"], squat:{note:"x".repeat(900)}}}, workouts:[]}));
    r.imp = exNote("dc-barre"); r.long = exNote("squat").length; r.uni = exOpt("dc-barre").uni;
    S.profile.active = null; render(); return r; });
  ok(/cran 3/.test(nt.saved) && /cran 3 <b>/.test(nt.card) && !nt.html && nt.on && nt.info === nt.saved, "note d'exercice : saisie en séance, affichée échappée sous le nom, retrouvée dans la fiche", nt);
  ok(nt.imp === nt.saved && nt.long === 500 && nt.uni === 1, "note d'exercice : reprise d'une sauvegarde sans écraser les réglages, 500 caractères max", nt);

  // 22 déc. 2026 : la fatigue de la place dans la séance n'efface plus la rep ou le palier accordé
  const f22 = await p.evaluate(() => { const D = 864e5, n = Date.now(), st = (w, r) => ({w:String(w), r:String(r), done:true}), out = {};
    const base = () => { S.workouts = []; S.profile.ranges = {}; S.profile.exOpts = {}; delete S.profile.lightWeek; fatigueMemo = null; };
    const id = EX.find(e => /extension.*poulie/i.test(e.name)).id;
    out.reps = [8, 9, 10, 11].map(r => { base(); for(let k = 0; k < 4; k++) S.workouts.push({id:"f" + k, name:"S", start:n - (3 + k * 7) * D, end:n - (3 + k * 7) * D + 36e5, prs:[],
      exercises:[{exId:"dc-barre", feel:3, sets:Array.from({length:6}, () => st(70, 8))}, {exId:id, feel:3, sets:Array.from({length:3}, () => st(30, k ? Math.max(6, r - k) : r))}]});
      const c = coach(id, undefined, 3, sessionsFor(id)[0].pre); return {r, w:num(c.w), but:c.r, tag:c.tag}; });
    // Semaine légère suivie : jamais « en dessous », pas de demande de raison
    base(); const L = (k, d, dl) => ({id:"l" + k, name:"S", start:n - d * D, end:n - d * D + 36e5, prs:[], exercises:[{exId:"dc-machine", feel:3, ...(dl ? {dl:1} : {}), sets:Array.from({length:dl ? 2 : 3}, () => st(dl ? 55 : 60, dl ? 6 : 9))}]});
    for(let k = 0; k < 6; k++) S.workouts.push(L(k, 30 - k * 4)); const w = L("x", 0, true); S.workouts.push(w); out.leger = rateWorkout(w).label;
    // Exercice sans charge : ni plantage de Progrès, ni faux plateau
    base(); for(let k = 0; k < 20; k++) S.workouts.push({id:"g" + k, name:"S", start:n - (1 + (19 - k) * 3.5) * D, end:n - (1 + (19 - k) * 3.5) * D + 36e5, prs:[], exercises:[{exId:"tirage-vertical", feel:3, sets:[st("", 10 + Math.floor(k * .6))]}]});
    progEx = "tirage-vertical"; out.progres = /Meilleure série/.test(viewProgress()); out.plateau = plateaus().length; base(); return out; });
  ok(f22.reps.every(x => (x.w > 30 || (x.w === 30 && x.but > x.r)) && /^\+/.test(x.tag)), "après 3 séries du même muscle, « Idéal » fait vraiment avancer (reps ou charge), et l'étiquette le dit", f22.reps);
  ok(/allégée/.test(f22.leger) && !/correcte|dessous/.test(f22.leger), "semaine légère suivie : la note ne la reproche pas", f22.leger);
  ok(f22.progres && f22.plateau === 0, "exercice sans charge notée : Progrès s'affiche, pas de faux plateau", {progres:f22.progres, plateau:f22.plateau});

  // Rejeu de séances (22 déc. 2026) : la charge d'une séance volume ne se retrouve jamais avec les reps d'une séance lourde
  const mx = await p.evaluate(() => { const D = 864e5, n = Date.now(), st = (w, r) => ({w:String(w), r:String(r), done:true}), out = {};
    const mk = (d, id, sets, feel) => ({id:"m" + d + id, name:"S", start:n - d * D, end:n - d * D + 36e5, prs:[], exercises:[{exId:id, feel:feel || 3, sets:sets.map(x => st(...x))}]});
    const go = (l, id, pre) => { S.workouts = l; S.profile.ranges = {}; S.profile.exOpts = {}; delete S.profile.lightWeek; fatigueMemo = null; const c = coach(id, undefined, 3, pre || 0); return [num(c.w), c.r, c.tag, c.mode]; };
    out.absent = go([mk(3, "tractions", [[75, 6], [75, 6], [75, 6]]), mk(150, "rowing-barre", [[50, 12], [50, 12], [50, 12]])], "rowing-barre", 4);   // pas fait depuis des mois, dos entraîné
    out.recup = go([mk(1, "di-halteres", [[16, 11], [16, 11], [16, 11], [16, 11], [16, 11]]), mk(8, "di-halteres", [[20, 6], [20, 6], [20, 6]])], "di-halteres");   // muscle pas récupéré, séance lourde prévue
    out.reprise = go([mk(60, "gx-adduction-a-la-machine", [[65, 13], [65, 13], [65, 13]])], "gx-adduction-a-la-machine");
    S.workouts = []; return out; });
  ok(mx.absent[3] === "volume" && mx.absent[0] >= 45 && mx.absent[0] <= 55 && mx.absent[1] >= 7, "exercice absent depuis des mois : retour en volume, charge et reps cohérentes", mx.absent);
  ok(mx.recup[2] === "Récupération" && mx.recup[0] === 20 && mx.recup[1] >= 4 && mx.recup[1] <= 6, "muscle pas récupéré avant une séance lourde : on allège par rapport à la dernière lourde, pas à la dernière volume", mx.recup);
  ok(mx.reprise[0] < 65 && mx.reprise[1] <= 13, "reprise : charge plus légère sans reps en plus", mx.reprise);

  // 22 déc. 2026 : programme stable, « Dur » deux fois de suite, sur-place par type de séance, essai et bilan, semaine légère
  const l2 = await p.evaluate(() => { const D = 864e5, n = Date.now(), r = {}, keepP = JSON.stringify(S.profile), keepW = S.workouts;
    const st = (w, k, q = 3) => Array.from({length:q}, () => ({w:String(w), r:String(k), done:true})), W = (d, id, feel, sets) => ({id:"l" + d + id, name:"x", start:n - d * D, end:n - d * D + 36e5, exercises:[{exId:id, feel, sets}]});
    const reset = () => { S.workouts = []; S.profile.ranges = {}; S.profile.exOpts = {}; S.profile.nox = {v:1, intro:n}; S.profile.goal = null; delete S.profile.lightWeek; delete S.profile.loss; fatigueMemo = null; relMemo = null; planDraft = null; };
    const co = (id, l) => { S.workouts = l; fatigueMemo = null; relMemo = null; const c = coach(id); return [num(c.w), num(c.r), c.sets]; };
    // « Dur » : une fois = même chose ; deux fois = un cran ; une rep ratée = pas de cran
    reset(); r.dur1 = co("rowing-2-halteres", [W(4, "rowing-2-halteres", 4, st(14, 10)), W(9, "rowing-2-halteres", 3, st(14, 9))]);
    r.dur2 = co("rowing-2-halteres", [W(4, "rowing-2-halteres", 4, st(14, 10)), W(9, "rowing-2-halteres", 4, st(14, 10))]);
    r.durRate = co("rowing-2-halteres", [W(4, "rowing-2-halteres", 4, st(14, 9)), W(9, "rowing-2-halteres", 4, st(14, 11))]);
    r.durVol = co("dc-barre", [W(3, "dc-barre", 4, st(75, 5)), W(7, "dc-barre", 4, st(60, 9)), W(10, "dc-barre", 3, st(75, 4)), W(14, "dc-barre", 4, st(60, 9))]);
    // Programme : rien ne bouge quand l'historique change ; un jour modifié ne touche pas les autres ; retouche à la main gardée ; annulation
    reset(); planDraft = newDraft(3); planSave(); const R = () => S.profile.routines.filter(x => x.plan).map(x => JSON.stringify([x.dow, x.items])), a = R();
    S.workouts = ["dc-halteres", "pec-deck", "presse"].flatMap((id, i) => [2, 5, 8, 11].map(d => W(d + i * .1, id, 3, st(30, 10)))); planDraft = initDraft();
    r.vue = JSON.stringify(generatePlan(planDraft).days.map(x => x.items.map(i => [i.exId, i.sets]))) === JSON.stringify(S.profile.routines.filter(x => x.plan).map(x => x.items.map(i => [i.exId, i.sets])));
    planSave(); r.stable = JSON.stringify(R()) === JSON.stringify(a);
    S.profile.routines.find(x => x.plan).items[0].sets = 5; const h = R(); planDraft = initDraft(); planDraft.days[1].min = 30; planAuto(); const c1 = R(); r.autres = c1[0] === h[0] && c1[2] === h[2] && c1[1] !== h[1];
    ACT["plan-undo"](); r.annule = JSON.stringify(R()) === JSON.stringify(h);
    // ↻ remplace un seul exercice
    planDraft = initDraft(); const sl = planDraft.days[0].keep[1].slot; planDraft.days[0].off[sl] = 1; planAuto(); const c2 = R(), i0 = JSON.parse(h[0])[1], i2 = JSON.parse(c2[0])[1]; r.un = i0.length === i2.length && i0.filter((x, i) => x.exId !== i2[i].exId).length === 1 && c2[1] === h[1];
    // Ajouter une séance laisse les autres intactes
    const libre = [0, 1, 2, 3, 4, 5, 6].find(i => !S.profile.plan.days.some(x => x.dow === i)); planDraft = initDraft(); planAddDay(libre); planAuto(); r.ajout = R().length === 4 && c2.every(x => R().includes(x));
    // Sur-place caché par l'alternance lourd / volume
    reset(); const alt = []; for(let k = 0; k < 6; k++){ alt.push(W(4 + k * 8, "dc-barre", 4, st(60, 10)), W(8 + k * 8, "dc-barre", 3, st(k > 2 ? 70 : 72.5, 5))); }
    S.workouts = alt; planDraft = {n:1, tpl:"", days:[{dow:0, muscles:["Pectoraux", "Triceps"], off:{}, min:60}], novOff:0}; planSave(); if(!S.profile.routines.some(x => x.plan && x.items.some(i => i.exId === "dc-barre"))) S.profile.routines.find(x => x.plan).items[0].exId = "dc-barre";
    r.pl = plateaus().map(x => x.id); r.ligne = r.pl.length ? xLine(plateaus()[0].x) : ""; const d = noxDiag("dc-barre"), lv = noxLeversFor(d); r.cause = (d.causes[0] || {}).k; r.niveau = d.level; r.lev = lv.map(l => l.k); r.faits = d.causes.every(c => c.facts.length && c.facts.every(f => /\d/.test(f)));
    noxWhySheet("dc-barre"); r.ecran = ["1. Sur quoi ça bloque", "2. Pourquoi", "3. Pourquoi ce changement", "Lancer l'essai"].every(t => document.getElementById("sheet-in").textContent.includes(t)); closeSheet();
    // Un seul essai ; réussite → bilan ; annulation → programme d'avant
    const av = R(), cr = lv.find(l => l.k === "cran"), pl = lv.find(l => l.k === "plus"); xStart(d, cr); xStart(d, pl); r.seul = xTrials().length === 1; r.enCours = xVerdict(xLive()); const cc = coach("dc-barre"); r.cran = [cc.mode, cc.w, cc.r, cr.W, cr.r, cr.mode];
    S.workouts = [{...W(0, "dc-barre", 4, st(cr.W, cr.r)), start:xLive().start + 1000, end:xLive().start + 2000}, ...alt]; r.oui = (xVerdict(xLive()) || {}).res; xEnd(xLive(), "oui", false); S.workouts = alt;
    xStart(d, pl); r.plus = JSON.stringify(R()) !== JSON.stringify(av); xLive().end = n - 1; r.court = xVerdict(xLive()).res; xEnd(xLive(), "stop", true); r.defait = JSON.stringify(R()) === JSON.stringify(av);
    r.progres = (() => { S.workouts = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => W(4 + k * 7, "curl-halteres", 3, st(20 - k, 10))); return plateaus().length; })();
    // Semaine légère au milieu du contrat : il continue ; après la fin : nouveau cycle
    const pr = s => { reset(); S.profile.nox.proto = {k:2, start:n - s * 7 * D, obj:"muscle", contract:{v:2, items:[], weeks:6}, won:[1]}; S.profile.lightWeek = {from:n - 8 * D, until:n - D, proto:2}; noxCycle(); return [S.profile.nox.proto.k, !!S.profile.nox.proto.contract, !!S.profile.lightWeek]; };
    r.contrat = pr(3); r.cycle = pr(8);
    S.profile = JSON.parse(keepP); S.workouts = keepW; planDraft = null; fatigueMemo = null; relMemo = null; return r; });
  ok(l2.dur1[0] === 14 && l2.dur1[1] === 10 && (l2.dur2[0] > 14 || l2.dur2[1] === 11) && !(l2.durRate[0] >= 14 && l2.durRate[1] > 9), "« Dur » : une fois on garde, deux fois sans rep ratée on avance d'un cran", [l2.dur1, l2.dur2, l2.durRate]);
  ok(l2.durVol[0] > 60 || l2.durVol[1] === 10, "« Dur » deux fois en volume : on avance aussi quand l'exercice alterne", l2.durVol);
  ok(l2.vue && l2.stable && l2.autres && l2.annule && l2.un && l2.ajout, "programme stable : rien ne change sans le joueur, un jour modifié ne touche pas les autres, annulable", {vue:l2.vue, stable:l2.stable, autres:l2.autres, annule:l2.annule, un:l2.un, ajout:l2.ajout});
  ok(l2.pl.includes("dc-barre") && /fois de suite en séance volume/.test(l2.ligne) && !l2.progres, "sur-place repéré même en alternance, pas de faux plateau quand ça monte", {pl:l2.pl, ligne:l2.ligne});
  ok(l2.cause === "consigne" && l2.faits && l2.ecran && l2.lev[0] === "cran", "écran du professeur : cause tirée de faits chiffrés, trois questions", {cause:l2.cause, niveau:l2.niveau, lev:l2.lev});
  ok(l2.seul && l2.enCours === null && l2.oui === "oui" && l2.plus && l2.court === "court" && l2.defait && (l2.cran[0] !== l2.cran[5] || l2.cran[1] >= l2.cran[3]), "essai : un seul à la fois, bilan mesuré, retour en arrière exact", {seul:l2.seul, oui:l2.oui, court:l2.court, defait:l2.defait, cran:l2.cran});
  ok(l2.contrat[0] === 2 && l2.contrat[1] && !l2.contrat[2] && l2.cycle[0] === 3 && !l2.cycle[1], "semaine légère : le contrat en cours continue, nouveau cycle seulement à la fin", [l2.contrat, l2.cycle]);

  // 22 déc. 2026 : retours de séance fondés sur des faits, objectif du jour enregistré, point des 4 semaines
  const l3 = await p.evaluate(() => { const D = 864e5, n = Date.now(), r = {}, keepP = JSON.stringify(S.profile), keepW = S.workouts;
    const st = (w, k, q = 3) => Array.from({length:q}, () => ({w:String(w), r:String(k), done:true})), W = (d, l, x = {}) => ({id:"b" + d, name:"x", start:n - d * D, end:n - d * D + 36e5, prs:[], exercises:l.map(([exId, sets, feel, y]) => ({exId, feel:feel || 3, sets, ...(y || {})})), ...x});
    const base = () => { S.workouts = []; S.profile.ranges = {}; S.profile.exOpts = {}; S.profile.nox = {v:1, intro:n}; S.profile.goal = null; ["lightWeek", "loss", "plan", "review"].forEach(k => delete S.profile[k]); S.profile.routines = []; fatigueMemo = null; relMemo = null; };
    const rate = (h, w) => { base(); S.workouts = h; const x = rateWorkout(w); return {l:x.label, why:x.why, ask:x.ask, fb:x.fb}; }, h = [4, 8].map(d => W(d, [["dc-machine", st(50, 9)], ["curl-marteau", st(10, 10)]]));
    r.first = rate([], W(0, [["dc-machine", st(50, 9)]])); r.up = rate(h, W(0, [["dc-machine", st(50, 10)], ["curl-marteau", st(10, 10)]])); r.same = rate(h, W(0, [["dc-machine", st(50, 9)], ["curl-marteau", st(10, 10)]]));
    r.down = rate(h, W(0, [["dc-machine", st(50, 7), 5], ["curl-marteau", st(10, 8), 5]])); r.rec = rate(h, W(0, [["dc-machine", st(55, 9)], ["curl-marteau", st(10, 10)]], {prs:["dc-machine"]}));
    r.miss = rate(h, W(0, [["dc-machine", st(50, 9), 3, {goal:{w:50, r:11}}]])); r.gain = rate([W(4, [["gainage", st("", 60, 1)]])], W(0, [["gainage", st("", 90, 1)]]));
    // L'objectif affiché est enregistré avec la séance, et survit à une sauvegarde
    base(); S.workouts = h.slice(); const c = coach("dc-machine", undefined, 3, 0); S.profile.active = {id:"act", name:"x", start:n - 6e5, routineId:null, exercises:[{exId:"dc-machine", feel:3, plan:3, sets:st(50, 10)}]}; finishWorkout(); const f = S.workouts[S.workouts.length - 1]; closeSheet(); celebClose(true);
    r.goal = !!f.exercises[0].goal && f.exercises[0].goal.w === num(c.w); const im = cleanImport({workouts:[{...f, rating:{e:"<img>", label:"<b>x", why:["<i>y"]}}]}).workouts[0]; r.imp = JSON.stringify(im.exercises[0].goal) === JSON.stringify(f.exercises[0].goal) && !/[<>]/.test(JSON.stringify(im.rating));
    // Point des 4 semaines : un exercice monte, un autre fait du sur-place
    base(); for(let k = 0; k < 16; k++) S.workouts.push(W(2 + k * 3.5, [["rowing-2-halteres", st(30 - Math.floor(k / 3) * 2, 10)], ["curl-marteau", st(12, 10), 4]]));
    r.due = reviewDue(); const d = reviewData(); r.mu = d.up.map(o => o.id); r.ml = d.low.map(o => o.id); r.done = d.done; reviewSheet(); r.txt = document.getElementById("sheet-in").textContent; closeSheet(); r.due2 = reviewDue(); r.carte = /Point des 4 semaines/.test(viewProgress());
    r.nx = reviewNext({...d, want:16, done:6}).t; S.workouts = S.workouts.slice(0, 2); r.peu = reviewDue();
    S.profile = JSON.parse(keepP); S.workouts = keepW; planDraft = null; fatigueMemo = null; relMemo = null; return r; });
  ok(l3.first.l === "Premiers repères" && /en hausse/.test(l3.up.l) && l3.same.l === "Niveau tenu" && /en baisse/.test(l3.down.l) && l3.down.ask && l3.rec.l === "Un record" && !l3.up.ask, "retour de séance : le titre est un constat", [l3.up.l, l3.same.l, l3.down.l, l3.rec.l]);
  ok([l3.up, l3.down, l3.rec, l3.miss].every(x => /\d/.test(x.why[0]) && x.why.length <= 3) && /contre 3 × 9 reps le/.test(l3.up.why[0]) && l3.miss.why.some(t => /11 reps visées/.test(t)) && !l3.gain.why.some(t => /prochaine fois/.test(t) && / [1-8]\d s par/.test(t)), "retour de séance : chiffres et dates, jamais un objectif sous ce qui vient d'être fait", {up:l3.up.why, miss:l3.miss.why, gain:l3.gain.why});
  ok(l3.goal && l3.imp, "objectif du jour enregistré et gardé à l'import, texte importé nettoyé");
  ok(l3.due && !l3.due2 && !l3.peu && l3.carte && l3.done === 8 && l3.mu.includes("rowing-2-halteres") && l3.ml.includes("curl-marteau") && /Pour les 4 prochaines semaines/.test(l3.txt) && /6 séances faites sur 16/.test(l3.nx), "point des 4 semaines : ce qui avance, ce qui n'avance pas, une priorité, une fois par période", {up:l3.mu, low:l3.ml, done:l3.done, due:[l3.due, l3.due2, l3.peu]});

  // 23 déc. 2026 : personnalisation (priorité, séances courtes, supersets, niveau, volume de départ, durée apprise, habitudes, muscle oublié)
  const l4 = await p.evaluate(() => { const D = 864e5, n = Date.now(), r = {}, keepP = JSON.stringify(S.profile), keepW = S.workouts;
    const st = (w, k, q = 3) => Array.from({length:q}, () => ({w:String(w), r:String(k), done:true}));
    const base = () => { S.workouts = []; S.profile.ranges = {}; S.profile.exOpts = {}; S.profile.nox = {v:1, intro:n}; S.profile.goal = null; ["lightWeek", "loss", "plan", "review", "expHyp", "ssPref", "excl", "swaps", "todayPick", "equip", "bench"].forEach(k => delete S.profile[k]); S.profile.routines = []; S.profile.favs = []; fatigueMemo = null; relMemo = null; planDraft = null; };
    const tot = g => { const o = {}; g.days.forEach(d => d.items.forEach(it => { if(!it.cardio) o[it.muscle] = (o[it.muscle] || 0) + it.sets; })); return o; }, sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const full = (k, min) => ({n:k, tpl:"", days:DEFAULT_DAYS[k].map(dow => ({dow, muscles:G.full.slice(), off:{}, min})), novOff:0, noNovelty:true});
    // Séances de 30 min : jambes, pecs et dos chaque semaine, dans le temps
    base(); const g30 = generatePlan(full(3, 30)), t30 = tot(g30); r.court = ["Jambes", "Pectoraux", "Dos"].every(m => t30[m] >= 3) && g30.days.every(d => d.est <= 33);
    // Supersets : plus de séries dans le même temps
    base(); const s0 = sum(tot(generatePlan({...newDraft(4), noNovelty:true}))); S.profile.ssPref = "oui"; const s1 = sum(tot(generatePlan({...newDraft(4), noNovelty:true}))); r.ss = [s0, s1];
    // Programme enregistré avec supersets : aucune paire ajoutée ensuite, même après une nouvelle séance
    r.fige = [4, 6].every(k => { S.profile.routines = []; delete S.profile.plan; planDraft = newDraft(k); planDraft.days.forEach(x => x.min = 45); planSave(); const g = generatePlan(initDraft()); return S.profile.routines.filter(x => x.plan).every((x, i) => JSON.stringify(x.items.map(it => [it.exId, it.sets, it.ss || 0])) === JSON.stringify(g.days[i].items.map(it => [it.exId, it.sets, it.ss || 0]))); });
    // Exercices créés par le joueur : mollets et abdos jamais traités en gros mouvement, même sans muscle précis
    { const cu = S.profile.custom; S.profile.custom = [{id:"xt1", name:"Calf press", muscle:"Jambes", equip:"Machine"}, {id:"xt2", name:"Abdo machine", muscle:"Abdos", equip:"Machine"}, {id:"xt3", name:"Perfect squat", muscle:"Jambes", equip:"Machine"}];
      r.perso = ["xt1", "xt2", "xt3"].map(id => [defaultRange(exById(id))[0], isCompound(exById(id))]); S.profile.custom = cu; }
    // Priorité au haut du corps : moins de jambes, plus de pecs, dos et bras
    const ex = prec => { base(); S.profile.goal = {obj:"muscle", prec}; return tot(generatePlan({...noxDraftFrom({n:4, org:"deux", obj:"muscle", prec, days:DEFAULT_DAYS[4].slice(), dur:2}), noNovelty:true})); }, eq = ex("equi"), ha = ex("haut"); r.haut = [eq.Jambes, ha.Jambes, eq.Pectoraux + eq.Dos, ha.Pectoraux + ha.Dos];
    // Débutant : pas de mouvement exigeant d'office, gardé s'il l'a déjà fait
    base(); S.profile.expHyp = "deb"; r.deb = candidatesFor("Dos", exStats()).some(c => c.e.id === "tractions"); S.workouts = [{id:"z", name:"x", start:n - 3 * D, end:n - 3 * D + 36e5, prs:[], exercises:[{exId:"tractions", feel:3, sets:st(70, 6)}]}]; r.deb2 = candidatesFor("Dos", exStats()).some(c => c.e.id === "tractions");
    // Volume de départ : celui qui fait peu de séries ne passe pas d'un coup au repère
    const peu = () => { S.workouts = Array.from({length:16}, (_, k) => ({id:"v" + k, name:"x", start:n - (2 + k * 3) * D, end:n - (2 + k * 3) * D + 36e5, prs:[], exercises:[{exId:"dc-barre", feel:3, sets:st(60, 8, 2)}]})); };
    base(); const vA = sum(tot(generatePlan(full(3, 90)))); peu(); const vB = sum(tot(generatePlan(full(3, 90)))); r.dep = [vA, vB]; r.start = startOk();
    // Durée apprise, habitudes : programme enregistré, 4 séances du même jour où un exercice est toujours remplacé
    base(); planDraft = {n:1, tpl:"", days:[{dow:2, muscles:["Pectoraux", "Triceps"], off:{}, min:60}], novOff:0, noNovelty:true}; planSave(); const pl = S.profile.routines.find(x => x.plan), y = pl.items.find(i => exById(i.exId).muscle === "Triceps"), alt = EX.find(e => primOf(e) === "Triceps" && !pl.items.some(i => i.exId === e.id)); S.profile.plan.created = n - 60 * D;
    const ses = (mult, sub) => Array.from({length:6}, (_, k) => { const its = pl.items.map(i => ({exId:sub && i.exId === y.exId ? sub : i.exId, feel:3, sets:st(30, 10, i.sets)})).filter(i => sub !== null || i.exId !== y.exId), s = n - (4 + k * 7) * D; return {id:"q" + k, name:"x", routineId:pl.id, start:s, end:s + Math.round(estMinutes(its.map(i => ({exId:i.exId, sets:i.sets.length, comp:isCompound(exById(i.exId))}))) * mult) * 6e4, prs:[], exercises:its}; });
    S.workouts = ses(1); r.k1 = timeK().k; r.h0 = noxHabit(); S.workouts = ses(1.25); r.k2 = timeK().k; r.kl = [.8, 1.25].map(q => { S.workouts = ses(q).map(w => ({...w, routineId:null})); return timeK().k < 1; }); S.profile.nox.exam = {done:n - 9 * D, obj:"muscle", n:1}; S.workouts = ses(1, alt.id); const h = noxHabit(); r.hab = h && [h.k, h.e.id === y.exId, h.to.id === alt.id]; const av = JSON.stringify(S.profile.routines);
    r.carte = /J'ai remarqué ton choix/.test(noxProposals()); ACT["hab"]({dataset:{k:"swap"}}); r.fait = S.profile.routines.find(x => x.plan).items.some(i => i.exId === alt.id) && noxHabit() === null; ACT["plan-undo"](); r.defait = JSON.stringify(S.profile.routines) === av;
    S.profile.nox.dis = {}; S.profile.routines.find(x => x.plan).mod = n - 5 * D; S.workouts = ses(1, null); r.recent = noxHabit(); delete S.profile.routines.find(x => x.plan).mod; r.skip = pl.items.length > 2 ? (noxHabit() || {}).k : "skip";
    // Ressenti obligatoire
    { const k0 = JSON.stringify(S.profile), w0 = S.workouts, ses0 = f => { S.workouts = []; S.profile.active = {id:"fa", name:"x", start:n - 36e5, routineId:null, exercises:[{exId:"dc-barre", feel:f, sets:st(60, 8)}, {exId:"squat", feel:3, sets:st(80, 8)}]}; }, q = x => document.querySelector(x);
      ses0(0); ACT["finish-w"](); const ouvert = !!q("#feel-ok") && q("#feel-ok").disabled && document.querySelectorAll(".fg-row").length === 1; ACT["feel-done"](); const bloque = !S.workouts.length && !!S.profile.active; closeSheet(); const garde = !!S.profile.active && !S.workouts.length;
      ACT["finish-w"](); q('[data-act="feel-end"][data-v="4"]').click(); const pret = !q("#feel-ok").disabled; q("#feel-ok").click(); const fini = S.workouts.length === 1 && S.workouts[0].exercises[0].feel === 4 && !S.profile.active; celebClose(true); closeSheet();
      ses0(2); ACT["finish-w"](); const direct = S.workouts.length === 1; celebClose(true); closeSheet(); r.fin = [ouvert, bloque, garde, pret, fini, direct];
      // Point enrichi
      S.workouts = [20, 13, 6].map((d, i) => ({id:"m" + d, name:"x", start:n - d * D, end:n - d * D + 36e5, prs:[], routineId:null, exercises:[{exId:"leg-ext", feel:i ? 3 : 0, sets:st(30 + i * 5, 10)}, {exId:"elev-lat", feel:0, sets:st(8, 12)}]}));
      const m = reviewData(); r.mois = [m.first.up.some(o => o.id === "leg-ext"), m.first.flat.some(o => o.id === "elev-lat"), m.habits.some(t => /^Ressenti noté sur 2 exercices sur 6/.test(t)), m.habits.some(t => /60 min/.test(t)), (reviewSheet(), /Comment tu t'entraînes/.test(q("#sheet-in").textContent))]; closeSheet();
      S.profile = JSON.parse(k0); S.workouts = w0; fatigueMemo = null; relMemo = null; }
    // Programme jamais suivi : proposé d'après les vraies séances, annulable ; rien si le programme est suivi
    { const k0 = JSON.stringify(S.profile), w0 = S.workouts; base(); S.profile.nox.exam = {done:n - 60 * D, obj:"muscle", prec:"equi", org:"deux", exp:"mid", n:3, days:[0, 2, 4], dur:2}; planDraft = newDraft(3); planSave(); S.profile.plan.created = n - 60 * D; const pid = S.profile.routines.find(x => x.plan).id, a0 = JSON.stringify(S.profile.routines);
      const mk = id => Array.from({length:12}, (_, k) => ({id:"o" + k, name:"x", routineId:id, start:n - (1 + k * 2.2) * D, end:n - (1 + k * 2.2) * D + 36e5, prs:[], exercises:["dc-barre", "squat"].map(x => ({exId:x, feel:3, sets:st(100 - k * 2.5, 8)}))}));
      S.workouts = mk(pid); const suivi = planOff(); S.workouts = mk(null); const o = planOff(), nx = reviewNext(reviewData()); r.off = [suivi, o && o.n, o && o.k === o.days.length, nx.act, /Aucune de tes/.test(nx.t), /te ressemble/.test(noxProposals())];
      ACT["off-see"](); r.offVu = /Adopter ce programme/.test(document.getElementById("sheet-in").textContent) && JSON.stringify(S.profile.routines) === a0; ACT["off-go"](); r.offFait = S.profile.routines.filter(x => x.plan).length === o.k && JSON.stringify(S.profile.routines) !== a0; ACT["plan-undo"](); r.offDefait = JSON.stringify(S.profile.routines) === a0;
      ACT["off-no"](); r.offNon = !/te ressemble/.test(noxProposals());
      r.offJours = generatePlan(offDraft({k:3, days:[1, 2, 3]})).days.every((d, i, l) => !i || !d.muscles.some(m => m !== "Abdos" && l[i - 1].muscles.includes(m)));
      // Retour : jamais « en hausse (−x kg) »
      const e2 = (d, w, k) => ({id:"f" + d, name:"x", start:n - d * D, end:n - d * D + 36e5, prs:[], exercises:[{exId:"dc-barre", feel:3, sets:st(60 + (10 - d), 8)}, {exId:"leg-ext", feel:3, sets:st(w, k)}]}); S.workouts = [e2(9, 40, 6), e2(2, 35, 12)]; r.baisse = sessionFeedback(S.workouts[1]).why.join(" ");
      S.profile = JSON.parse(k0); S.workouts = w0; planDraft = null; planUndo = null; fatigueMemo = null; relMemo = null; }
    // Point des 4 semaines : ajouter les séries, ou adapter le nombre de séances
    const m = planPrim(exById(S.profile.routines.find(x => x.plan).items[0].exId)), q0 = S.profile.routines.find(x => x.plan).items.reduce((t, i) => t + i.sets, 0); ACT["rev-plus"]({dataset:{m}}); r.plus = S.profile.routines.find(x => x.plan).items.reduce((t, i) => t + i.sets, 0) - q0;
    base(); planDraft = newDraft(4); planSave(); const q = S.profile.routines.filter(x => x.plan).map(x => JSON.stringify(x)); ACT["rev-less"]({dataset:{n:"2"}}); const q2 = S.profile.routines.filter(x => x.plan).map(x => JSON.stringify(x)); r.moins = q2.length === 2 && q2.every(x => q.includes(x)) && ["Jambes", "Pectoraux", "Dos"].every(m => S.profile.plan.days.some(d => d.muscles.includes(m))); ACT["plan-undo"](); r.moins2 = S.profile.routines.filter(x => x.plan).length === 4;
    closeSheet(); S.profile = JSON.parse(keepP); S.workouts = keepW; planDraft = null; planUndo = null; fatigueMemo = null; relMemo = null; tab = "seance"; render(); return r; });
  ok(JSON.stringify(l4.perso) === "[[10,false],[12,false],[6,true]]", "exercices perso : mollets et abdos en isolation, squat en gros mouvement", l4.perso);
  ok(l4.fige, "supersets : programme enregistré jamais modifié", l4.fige);
  ok(l4.court && l4.ss[1] > l4.ss[0], "séances de 30 min : jambes, pecs et dos gardés ; supersets : plus de séries dans le même temps", {court:l4.court, ss:l4.ss});
  ok(l4.haut[1] < l4.haut[0] * .6 && l4.haut[3] > l4.haut[2], "priorité au haut du corps : le programme change vraiment", l4.haut);
  ok(!l4.deb && l4.deb2 && l4.start && l4.dep[1] < l4.dep[0], "débutant sans mouvement trop exigeant ; volume de départ calé sur le réel", {dep:l4.dep});
  ok(l4.k1 === 1 && l4.k2 > 1.15 && l4.k2 <= 1.35, "durée apprise des vraies séances", [l4.k1, l4.k2]);
  ok(!l4.h0 && !l4.recent && l4.hab && l4.hab[0] === "swap" && l4.hab[1] && l4.hab[2] && l4.carte && l4.fait && l4.defait && l4.skip === "skip", "habitudes : exercice toujours remplacé ou sauté, proposé puis annulable", {h0:l4.h0, recent:l4.recent, carte:l4.carte, hab:l4.hab, fait:l4.fait, defait:l4.defait, skip:l4.skip});
  ok(JSON.stringify(l4.off) === '[null,0,true,"off-see",true,true]' && l4.offVu && l4.offFait && l4.offDefait && l4.offNon && l4.offJours, "programme jamais suivi : proposition d'après les vraies séances, montrée avant, annulable", {off:l4.off, vu:l4.offVu, fait:l4.offFait, defait:l4.offDefait, non:l4.offNon, jours:l4.offJours});
  ok(/hausse/.test(l4.baisse) && !/\(−/.test(l4.baisse), "retour : jamais « en hausse (−x kg) »", l4.baisse);
  ok(JSON.stringify(l4.kl || r.kl) === "[true,false]", "durée : les séances libres rapides comptent, les lentes jamais", l4.kl);
  ok(l4.fin && l4.fin.every(Boolean), "ressenti obligatoire : demandé avant de valider, sans rien perdre, jamais redemandé s'il est noté", l4.fin);
  ok(l4.mois && l4.mois.every(Boolean), "point des 4 semaines : habitudes, premiers signes, muscles", l4.mois);
  ok(l4.plus >= 1 && l4.plus <= 2 && l4.moins && l4.moins2, "point des 4 semaines : ajouter des séries ou alléger la semaine, annulable", {plus:l4.plus, moins:l4.moins});

  ok(errs.length === 0, "aucune erreur JavaScript", errs);
  await b.close();
  console.log(fails ? `\n${fails} échec(s)` : "\nTous les tests de progression passent");
  process.exit(fails ? 1 : 0);
})();
