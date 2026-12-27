// Envoi d'un fichier .aab signé dans le test fermé (Alpha) du Play Store, par l'API officielle Google Play. Aucune dépendance (Node 18+).
// Usage : node envoi-play.js verifier                          (la clé marche-t-elle ? ne change rien)
//         node envoi-play.js envoyer fichier.aab numéro version (numéro = versionCode)
// Clé du compte de service dans la variable PLAY_SERVICE_ACCOUNT_JSON (secret du dépôt) : jamais affichée ni écrite dans un fichier.
// La production n'est pas possible d'ici, exprès : elle se demande dans la Play Console.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const PKG = "fr.carnetfonte.app", TRACK = "alpha", HOST = "https://androidpublisher.googleapis.com", TOKEN = "https://oauth2.googleapis.com/token";
const API = `${HOST}/androidpublisher/v3/applications/${PKG}/edits`, UP = `${HOST}/upload/androidpublisher/v3/applications/${PKG}/edits`;
const NOTES = path.join(__dirname, "../metadata/fr-FR/android/release_notes.txt");
const b64 = x => Buffer.from(x).toString("base64url");

function readKey(raw){
  if(!raw || !raw.trim()) throw new Error("Secret manquant : PLAY_SERVICE_ACCOUNT_JSON");
  let k; try{ k = JSON.parse(raw); }catch(e){ throw new Error("PLAY_SERVICE_ACCOUNT_JSON n'est pas complet : recoller tout le fichier, de la première { à la dernière }"); }   // sans le message d'origine, qui cite le contenu
  if(!k || k.type !== "service_account" || !k.client_email || !k.private_key) throw new Error("PLAY_SERVICE_ACCOUNT_JSON n'est pas la clé d'un compte de service (fichier JSON de Google Cloud attendu)");
  return k;
}
function readNotes(file){
  const t = fs.readFileSync(file, "utf8").trim(), n = [...t].length;
  if(!n || n > 500) throw new Error(`Notes de version : ${n} caractères (1 à 500 acceptés par Google)`);
  return t;
}
async function call(fetchFn, what, url, opt){
  const r = await fetchFn(url, {signal:AbortSignal.timeout(300000), ...opt}), txt = await r.text(); let d = {}; try{ d = txt ? JSON.parse(txt) : {}; }catch(e){}
  if(r.ok) return d;
  const msg = (d.error && d.error.message) || d.error_description || d.error || "réponse illisible";
  const hint = r.status === 401 || r.status === 403 ? " → vérifier que l'API est activée et que le compte est invité dans la Play Console avec le droit de publier sur les canaux de test (jusqu'à 24 h d'attente)" : "";
  throw new Error(`${what} : Google répond ${r.status}, ${msg}${hint}`);
}
async function run(mode, {file, code, version, key, notes = NOTES, fetchFn = fetch, log = console.log}){
  if(!["verifier", "envoyer"].includes(mode)) throw new Error("Action inconnue : verifier ou envoyer");
  const k = readKey(key); let aab, note;
  if(mode === "envoyer"){   // tout contrôler avant le premier appel
    if(!Number.isInteger(code) || code < 1 || !version) throw new Error("Numéro ou nom de version manquant");
    aab = fs.readFileSync(file); note = readNotes(notes);
  }
  const now = Math.floor(Date.now() / 1000), head = b64(JSON.stringify({alg:"RS256", typ:"JWT"})) + "." + b64(JSON.stringify({iss:k.client_email, scope:"https://www.googleapis.com/auth/androidpublisher", aud:TOKEN, iat:now, exp:now + 3600}));
  let sig; try{ sig = crypto.sign("RSA-SHA256", Buffer.from(head), k.private_key).toString("base64url"); }catch(e){ throw new Error("La clé privée de PLAY_SERVICE_ACCOUNT_JSON est abîmée : en créer une nouvelle"); }
  const tok = await call(fetchFn, "Connexion", TOKEN, {method:"POST", body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer", assertion:head + "." + sig})});
  const H = {Authorization:"Bearer " + tok.access_token}, J = {...H, "Content-Type":"application/json"};
  const edit = (await call(fetchFn, "Ouverture d'une modification", API, {method:"POST", headers:J, body:"{}"})).id;
  let done = false;
  try{
    const tracks = (await call(fetchFn, "Lecture des canaux", `${API}/${edit}/tracks`, {headers:H})).tracks || [];
    tracks.forEach(t => log(`Canal ${t.track} : ${(t.releases || []).map(r => `${r.name || "?"} (${(r.versionCodes || []).join(", ")}) ${r.status}`).join(" ; ") || "vide"}`));
    if(!tracks.some(t => t.track === TRACK)) throw new Error(`Canal « ${TRACK} » introuvable dans la Play Console`);
    if(mode === "verifier"){ log("La clé marche : accès à Gymon confirmé, rien n'a été modifié."); return {ok:true}; }
    const max = Math.max(0, ...tracks.flatMap(t => (t.releases || []).flatMap(r => (r.versionCodes || []).map(Number))));
    if(code <= max) throw new Error(`Numéro ${code} trop petit : la version ${max} est déjà sur le Play Store`);
    const b = await call(fetchFn, "Envoi du fichier", `${UP}/${edit}/bundles?uploadType=media`, {method:"POST", headers:{...H, "Content-Type":"application/octet-stream"}, body:aab});
    if(Number(b.versionCode) !== code) throw new Error(`Google a lu le numéro ${b.versionCode} au lieu de ${code}`);
    await call(fetchFn, "Mise dans le test fermé", `${API}/${edit}/tracks/${TRACK}`, {method:"PUT", headers:J, body:JSON.stringify({track:TRACK, releases:[{name:`${version} (${code})`, versionCodes:[String(code)], status:"completed", releaseNotes:[{language:"fr-FR", text:note}]}]})});
    await call(fetchFn, "Contrôle", `${API}/${edit}:validate`, {method:"POST", headers:H});
    await call(fetchFn, "Validation", `${API}/${edit}:commit`, {method:"POST", headers:H}); done = true;
    log(`Version ${version} (${code}) envoyée dans le test fermé. Google peut l'examiner avant de la donner aux testeurs.`);
    return {ok:true};
  } finally { if(!done) await fetchFn(`${API}/${edit}`, {method:"DELETE", headers:H}).catch(() => {}); }   // rien ne reste à moitié fait
}
module.exports = {run};
if(require.main === module){ const [mode, file, code, version] = process.argv.slice(2);
  run(mode, {file, code:Number(code), version, key:process.env.PLAY_SERVICE_ACCOUNT_JSON}).catch(e => { console.log("::error::" + String(e.message).replace(/[\r\n]+/g, " ")); process.exit(1); }); }
