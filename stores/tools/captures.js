// Captures d'écran de la fiche App Store, refaites à chaque envoi à partir de l'app elle-même (aucune image dans le dépôt).
// Profil fictif (« Rocky »), 18 séances inventées. Format iPhone 6,7-6,9 pouces : 1290 × 2796.
// Usage : node captures.js ../../index.html dossier-de-sortie   (Playwright et Chromium requis)
const {chromium} = require('playwright'); const path = require('path'); const fs = require('fs');
const URL = 'file://' + path.resolve(process.argv[2]), OUT = path.resolve(process.argv[3]);
fs.mkdirSync(OUT, {recursive: true});
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({viewport:{width:430, height:932}, deviceScaleFactor:3, isMobile:true, hasTouch:true,
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  // Comme dans l'app iPhone (faux pont natif) : aucun bandeau propre à la version web (« Passer à l'app », installation, migration)
  await p.addInitScript(() => { window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'ios', addListener: () => ({remove(){}}),
    nativePromise: (pl, m) => pl === 'Filesystem' && m === 'readFile' ? Promise.reject(new Error('absent')) : Promise.resolve({}) }; });
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { gyHourFix = 12; noxMaybeIntro = () => {}; noxCalm = () => false; }));
  await p.goto(URL); await p.waitForTimeout(400);
  await p.evaluate(() => {
    const D = 864e5, n = Date.now(), set = (w, r) => ({w:String(w), r:String(r), done:true});
    Object.assign(S.profile, {tutoDone:true, tutoAppDone:true, onboarded:true, welcomed:true, installHintOff:true, bw:78, height:178, sex:'h', firstName:'Alex', noStats:true});
    S.profile.wnKeys = WHATS_NEW.map(wnKey);
    const plans = [
      ['Haut du corps', [['dc-barre',60,2.5,8],['rowing-barre',50,2.5,10],['dm-halteres',16,1,10],['tractions',0,0,7],['curl-halteres',10,1,12],['ext-poulie',20,2.5,12]]],
      ['Bas du corps', [['squat',70,2.5,8],['souleve-terre',80,5,6],['presse',120,10,12],['leg-curl',35,2.5,12],['hip-thrust',60,5,10]]],
      ['Épaules et bras', [['dc-halteres',22,2,10],['elev-lat',8,1,15],['curl-halteres',10,1,12],['ext-poulie',20,2.5,12]]]];
    S.profile.creature = null; S.workouts = [];
    const c = creatureState(); c.born = n - 50*D; c.last = n - 50*D;
    for(let k = 0; k < 18; k++){
      const [name, exs] = plans[k % 3], step = Math.floor(k / 3), start = n - (48 - k*2.6) * D;
      const w = {id:'demo'+k, name, start, end:start + 65*60000, exercises:exs.map(([id, w0, inc, r]) => ({exId:id, feel:3, sets:[set(w0 + inc*step, r), set(w0 + inc*step, r), set(w0 + inc*step, Math.max(5, r-1))]}))};
      S.workouts.push(w); creatureFeed(w);
    }
    c.name = 'Rocky';
    saveLocal(); closeSheet(); document.getElementById('tuto').hidden = true; render();
  });
  await p.addStyleTag({content:'#toast,.gy-pop,.gpop,[class*="pop"]{display:none!important}'}); await p.waitForTimeout(500);
  const shot = async (i, t) => p.screenshot({path: `${OUT}/${i}_${t}.png`});
  for (const [i, t] of [[1, 'creature'], [3, 'exercices'], [4, 'progres']]) {
    await p.evaluate(t => { tab = t; render(); window.scrollTo(0, 0); }, t); await p.waitForTimeout(600); await shot(i, t);
  }
  // Séance en cours, en dernier : elle laisse une séance ouverte
  await p.evaluate(() => { tab = 'seance'; startWorkout('Haut du corps', ['dc-barre','rowing-barre','dm-halteres'].map(id => ({exId:id, sets:[blankSet(), blankSet(), blankSet()]}))); render(); window.scrollTo(0,0); });
  await p.waitForTimeout(600); await shot(2, 'seance');
  const web = await p.evaluate(() => !NATIVE || !IN_STORE_APP); if (web) { console.error('Captures hors app : bandeaux web possibles'); process.exit(1); }
  await b.close();
  if (errs.length) { console.error('Erreurs de la page :', errs); process.exit(1); }
  console.log('4 captures dans', OUT);
})();
