// Essai de envoi-play.js avec un faux Google (aucune requête réseau, clé fabriquée pour l'essai). Usage : node essai-envoi-play.js
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto"), {run} = require("./envoi-play.js");
const {privateKey, publicKey} = crypto.generateKeyPairSync("rsa", {modulusLength:2048}), key = JSON.stringify({type:"service_account", client_email:"essai@exemple.invalid", private_key:privateKey.export({type:"pkcs8", format:"pem"})});
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "play-")), file = path.join(dir, "a.aab"), long = path.join(dir, "n.txt"); fs.writeFileSync(file, "AAB"); fs.writeFileSync(long, "x".repeat(501));
let bad = 0; const ok = (c, t, x) => { console.log((c ? "ok    " : "ÉCHEC ") + t + (c ? "" : " " + JSON.stringify(x))); if(!c) bad++; };
async function go(mode, o = {}, g = {}){
  const calls = [], logs = [];
  const fetchFn = async (url, opt = {}) => { const m = opt.method || "GET", u = url.replace(/^.*\/edits/, "edits"); calls.push({m, u, url, body:opt.body});
    const R = (d, s = 200) => new Response(s === 204 ? null : JSON.stringify(d), {status:s});
    if(g.fail && u.includes(g.fail)) return R({error:{message:"refus"}}, g.status || 403);
    if(/oauth2/.test(url)){ const [h, p, s] = opt.body.get("assertion").split("."); return crypto.verify("RSA-SHA256", Buffer.from(h + "." + p), publicKey, Buffer.from(s, "base64url")) ? R({access_token:"T"}) : R({error:"invalid_grant"}, 400); }
    if(opt.headers.Authorization !== "Bearer T") return R({}, 401);
    if(m === "DELETE") return R(null, 204);
    if(u === "edits") return R({id:"E1"});
    if(u.endsWith("/tracks")) return R({tracks:g.tracks || [{track:"production"}, {track:"alpha", releases:[{name:"1.0", versionCodes:["5"], status:"completed"}]}]});
    if(u.includes("/bundles")) return R({versionCode:g.read || 11});
    return R({}); };
  let err = ""; try{ await run(mode, {file, code:11, version:"1.1", key, fetchFn, log:x => logs.push(x), ...o}); }catch(e){ err = e.message; }
  return {err, calls, seq:calls.map(c => c.m + " " + c.u.replace(/^https.*token$/, "token")), logs};
}
(async () => {
  let r = await go("verifier"); ok(!r.err && r.seq.join("|") === "POST token|POST edits|GET edits/E1/tracks|DELETE edits/E1", "vérifier : lit les canaux, ne change rien", r);
  r = await go("envoyer"); const put = r.calls.find(c => c.m === "PUT"), b = put && JSON.parse(put.body);
  ok(!r.err && r.seq.join("|") === "POST token|POST edits|GET edits/E1/tracks|POST edits/E1/bundles?uploadType=media|PUT edits/E1/tracks/alpha|POST edits/E1:validate|POST edits/E1:commit", "envoyer : fichier, test fermé, contrôle, validation", r);
  ok(b && b.track === "alpha" && b.releases[0].versionCodes[0] === "11" && b.releases[0].status === "completed" && b.releases[0].releaseNotes[0].text.length > 50, "bonne version et notes en français", b);
  ok(r.calls.find(c => c.u.includes("bundles")).url.includes("/upload/androidpublisher/v3/applications/fr.carnetfonte.app/"), "fichier envoyé à la bonne app");
  for(const [t, o, g, re, n] of [["droit manquant", {}, {fail:"tracks/alpha"}, /403.*24 h/], ["fichier refusé", {}, {fail:"bundles", status:400}, /400/], ["contrôle refusé", {}, {fail:":validate", status:400}, /Contrôle/], ["autre numéro lu", {}, {read:12}, /12 au lieu de 11/], ["numéro déjà pris", {code:5}, {}, /trop petit/], ["canal absent", {}, {tracks:[]}, /introuvable/]]){
    r = await go("envoyer", o, g); ok(re.test(r.err) && !r.seq.some(x => x.includes(":commit")) && r.seq.at(-1) === "DELETE edits/E1", t + " : rien n'est publié, modification annulée", r); }
  for(const [t, o, re] of [["secret absent", {key:""}, /manquant/], ["secret coupé", {key:key.slice(0, 80)}, /pas complet/], ["mauvais fichier", {key:"{}"}, /compte de service/], ["notes trop longues", {notes:long}, /501/]]){
    r = await go("envoyer", o); ok(re.test(r.err) && !r.calls.length && !/PRIVATE|exemple/.test(r.err), t + " : arrêt avant tout appel, rien de la clé affiché", r); }
  fs.rmSync(dir, {recursive:true}); console.log(bad ? `${bad} échec(s)` : "Tous les essais de l'envoi au Play Store passent"); process.exit(bad ? 1 : 0);
})();
