// Keeps this phone and the household's online copy the same. The app always works from the phone's own copy, so
// nothing here is needed to use it. S.house remembers the link:
//   id, uid    which household, and who is signed in here
//   base       what the household last looked like, as {id: {r: revision, v: value}}. Any difference from it still has to be sent.
//   cur        time of the newest change seen, so opening the app only asks for what's new
//   people     names in the household; pics: which recipe photos are online
//   sent       what this phone has tried to send, as {id: [[mark, value]]}. If the connection drops before the answer
//              arrives, the mark shows that the online copy already has the change, so it's never counted twice
import {S, save, onChange, uid as newId} from "./store.js";
import {SHARED, flatten, apply, merge3, same, kindOf, keyIn} from "./sync-core.js";
import {CONFIG} from "./firebase-config.js"; import {syncMine} from "./cookbook.js"; import {cache, put, del} from "./photos.js";
const BATCH = 80, OVERLAP = 10 * 6e4;
let fb = null, app = null, auth = null, db = null, stops = [], heard = false, sending = false, again = false, timer = 0, wait = 5e3;
/** off, connecting, ok, sending, offline, signin (signed out here), gone (no longer in the household), full (free daily limit), error */
export let status = "off"; const watchers = new Set();
export const onStatus = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };
function set(s){ if (s !== status){ status = s; tell(); } }
const tell = () => { for (const f of watchers) f(); };
const home = () => fb.doc(db, "home", "main"), things = () => fb.collection(db, "things");
export const account = () => auth && auth.currentUser;
const firstName = (u) => (u.displayName || "").trim().split(/\s+/)[0].slice(0, 30) || "Someone";

/** Loads Firebase. With signIn, it also gets the Google window ready, so tapping the button opens it straight away. */
export async function prepare(signIn){
  if (!CONFIG) throw new Error("not set up");
  fb ||= await import("../vendor/firebase.js");
  if (!app){
    app = fb.initializeApp(CONFIG); db = fb.getFirestore(app);
    auth = fb.initializeAuth(app, {persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence], ...(signIn ? {popupRedirectResolver: fb.browserPopupRedirectResolver} : {})});
    if (CONFIG.emulator){ fb.connectAuthEmulator(auth, CONFIG.emulator.auth, {disableWarnings: true}); fb.connectFirestoreEmulator(db, ...CONFIG.emulator.firestore); }   // tests only
  }
  await auth.authStateReady();
}
export async function signIn(){
  const g = new fb.GoogleAuthProvider(); g.setCustomParameters({prompt: "select_account"});
  await fb.signInWithPopup(auth, g, fb.browserPopupRedirectResolver);
  if (S.house && account().uid === S.house.uid) await startSync(); else tell();
}
export async function switchAccount(){ stop(); await fb.signOut(auth); if (S.house) set("signin"); else tell(); }

/* ---- starting, joining, leaving ---- */
/** Firebase waits forever without a connection, so give up on the person's behalf */
const patient = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error("no answer"), {code: "unavailable"})), 2e4))]);
/** "none": nobody has started the household. "member": this account is in it. "other": it exists and needs an invite. */
export async function look(){
  try { const d = await fb.getDoc(home()); return !d.exists() ? "none" : "member"; }
  catch (e){ if (e.code === "permission-denied") return "other"; throw e; }
}
function link(id, keepMine){
  if (S.sample || !keepMine) for (const k of SHARED) S[k] = {};
  S.sample = false; S.house = {id, uid: account().uid, base: {}, cur: 0, people: {}, pics: {}, sent: {}};
  save(); syncMine(); return startSync();
}
const meNow = () => ({n: firstName(account()), at: Date.now()});
export async function startHousehold(){ const id = newId(); await patient(fb.setDoc(home(), {id, members: {[account().uid]: meNow()}})); await link(id, true); }
export async function joinHousehold(text, keepMine){
  const code = cleanCode(text), b = fb.writeBatch(db);
  b.update(home(), {["members." + account().uid]: meNow(), code}); b.delete(fb.doc(db, "invites", code)); await patient(b.commit());
  await reconnect(keepMine);
}
export async function reconnect(keepMine){ const d = await fb.getDoc(home()); await link(d.data().id, keepMine); }
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const cleanCode = (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, "");
export async function makeInvite(){
  let code = ""; while (code.length < 8){ const [n] = crypto.getRandomValues(new Uint8Array(1)); if (n < 248) code += LETTERS[n % 31]; }
  await patient(fb.setDoc(fb.doc(db, "invites", code), {at: fb.serverTimestamp(), by: account().uid})); return code.slice(0, 4) + "-" + code.slice(4);
}
/** Stop sharing on this phone. Everything stays here. The last one out deletes the online copy. */
export async function leave(){
  if (status !== "gone"){
    if (!await sendNow()) throw new Error("unsent");
    const d = await fb.getDoc(home()), mine = d.data().members;
    stop();
    if (Object.keys(mine).length > 1) await patient(fb.updateDoc(home(), {["members." + S.house.uid]: fb.deleteField()}));
    else {
      for (const c of ["things", "photos", "invites"]){ const all = (await fb.getDocs(fb.collection(db, c))).docs; for (let i = 0; i < all.length; i += 400){ const b = fb.writeBatch(db); all.slice(i, i + 400).forEach(x => b.delete(x.ref)); await b.commit(); } }
      await fb.deleteDoc(home());
    }
  }
  forget();
}
/** drop the link but keep everything on this phone */
export function forget(){ stop(); S.house = null; save(); set("off"); tell(); }
export async function removePerson(uid){ await patient(fb.updateDoc(home(), {["members." + uid]: fb.deleteField()})); }

/* ---- keeping up to date ---- */
function stop(){ stops.forEach(f => f()); stops = []; heard = false; clearTimeout(timer); }
function retry(){ clearTimeout(timer); timer = setTimeout(() => stops.length ? send() : startSync(), wait); wait = Math.min(wait * 2, 3e5); }
function trouble(e){
  if (e.code === "permission-denied"){ stop(); set("gone"); return; }
  set(!navigator.onLine || e.code === "unavailable" ? "offline" : e.code === "resource-exhausted" ? "full" : "error"); retry();
}
export async function startSync(){
  if (!CONFIG || !S.house) return; stop(); if (status === "off") set("connecting");
  try { await prepare(); } catch (e){ console.warn(e); set(navigator.onLine ? "error" : "offline"); retry(); return; }
  if (!S.house) return; if (account()?.uid !== S.house.uid){ set("signin"); return; }
  stop(); const broke = (e) => { stops.forEach(f => f()); stops = []; heard = false; trouble(e); };
  stops.push(fb.onSnapshot(home(), (d) => {
    if (d.metadata.fromCache && !d.exists()) return;
    if (!d.exists() || d.data().id !== S.house.id || !d.data().members[S.house.uid]){ stop(); set("gone"); return; }
    const people = Object.fromEntries(Object.entries(d.data().members).map(([k, v]) => [k, v.n])); if (!same(people, S.house.people)){ S.house.people = people; save(true); tell(); }
  }, broke));
  const since = fb.query(things(), fb.where("t", ">", fb.Timestamp.fromMillis(Math.max(0, S.house.cur - OVERLAP))));
  stops.push(fb.onSnapshot(since, {includeMetadataChanges: true}, (snap) => {
    receive(snap.docChanges().filter(c => c.type !== "removed" && !c.doc.metadata.hasPendingWrites).map(c => [c.doc.id, c.doc.data()]));
    if (snap.metadata.fromCache){ if (heard) set("offline"); return; }
    heard = true; wait = 5e3; if (!sending) set("ok"); send();
  }, broke));
}
const read = (d) => d && d.j ? JSON.parse(d.j) : null;
/** what this phone and the online value d last had in common */
const common = (H, id, d) => { const mine = d && (H.sent[id] || []).find(([mark]) => mark === d.op); return mine ? mine[1] : H.base[id]?.v ?? null; };
function receive(docs){
  if (!S.house) return; const H = S.house; let changed = false, recipes = false, cur = H.cur, here = null;
  for (const [id, d] of docs){
    if (d.t) cur = Math.max(cur, d.t.toMillis());
    const b = H.base[id]; if (b && b.r >= d.rev) continue;   // already have this or something newer
    here ||= flatten(S); const theirs = read(d), mine = here.get(id) ?? null, next = merge3(kindOf(id), common(H, id, d), mine, theirs);
    H.base[id] = {r: d.rev, v: theirs};
    if (!same(next, mine)) recipes = put1(id, next) || recipes;
    changed = true;
  }
  if (changed || cur - H.cur > 6e4){ H.cur = cur; save(true); if (recipes) syncMine(); }
  pictures();
}
/** put a value from the household on this phone; says whether it was a recipe */
function put1(id, value){ apply(S, id, value); if (kindOf(id) !== "mine") return false; if (!value) del(keyIn(id)); return true; }
/** the ids that differ from what the household last had */
export function unsent(){
  if (!S.house) return []; const here = flatten(S), base = S.house.base;
  return [...new Set([...here.keys(), ...Object.keys(base)])].filter(id => !same(here.get(id), base[id]?.v));
}
async function send(){
  if (sending){ again = true; return; } if (!S.house || !heard) return;
  sending = true; const H = S.house;
  try {
    do {
      again = false; await pictures(true); const ids = unsent(); if (ids.length) set("sending");
      for (let i = 0; i < ids.length && S.house === H; i += BATCH) await sendSome(H, ids.slice(i, i + BATCH));
    } while (again && S.house === H);
    if (S.house === H && heard){ wait = 5e3; set("ok"); }
  } catch (e){ if (S.house === H) trouble(e); }
  finally { sending = false; }
}
async function sendSome(H, ids){
  const here = flatten(S), mine = new Map(ids.map(id => [id, structuredClone(here.get(id) ?? null)]));
  const marks = new Map(), op = newId();
  for (const [id, v] of mine){ const tries = H.sent[id] ||= []; let t = tries.find(x => same(x[1], v)); if (!t) tries.push(t = [op, v]); H.sent[id] = tries.slice(-6); marks.set(id, t[0]); }
  save(true);
  const done = await fb.runTransaction(db, async (tx) => {
    const got = await Promise.all(ids.map(id => tx.get(fb.doc(things(), id)))), out = [];
    ids.forEach((id, i) => {
      const d = got[i].data(), theirs = read(d), next = merge3(kindOf(id), common(H, id, d), mine.get(id), theirs); let r = d ? d.rev : 0;
      if (!same(next, theirs)) tx.set(got[i].ref, {j: next == null ? null : JSON.stringify(next), rev: ++r, t: fb.serverTimestamp(), by: H.uid, op: marks.get(id)});
      out.push([id, r, next]);
    }); return out;
  });
  if (S.house !== H) return;
  const now = flatten(S); let recipes = false, moved = false;
  for (const [id, r, v] of done){
    if (r && H.base[id]?.r >= r){ delete H.sent[id]; continue; }   // already came back, or something newer did, while this was on its way
    const cur = now.get(id) ?? null, next = merge3(kindOf(id), mine.get(id), cur, v);   // you may have changed it again meanwhile
    H.base[id] = {r, v}; delete H.sent[id]; if (!same(next, cur)){ recipes = put1(id, next) || recipes; moved = true; }
  }
  save(true); if (recipes) syncMine();
}
/** send whatever is waiting; true when nothing is left */
async function sendNow(){ for (let i = 0; i < 40 && sending; i++) await new Promise(r => setTimeout(r, 250)); await send(); return heard && !unsent().length; }

/* ---- photos of your own recipes: sent before the recipe, fetched after it ---- */
let busy = null;
async function pictures(sendOnly){
  if (busy){ await busy; if (!sendOnly) return; } if (!S.house) return;
  busy = (async () => {
    const H = S.house; let got = false;
    for (const r of Object.values(S.mine)){
      if (r.p !== "own" || S.house !== H) continue; const v = r.pv || "1", ref = fb.doc(db, "photos", r.i);
      if (cache.has(r.i) && (S.pics[r.i] || "1") === v){
        if (H.pics[r.i] !== v && heard && cache.get(r.i).length < 1e6){ await fb.setDoc(ref, {d: cache.get(r.i), v}); H.pics[r.i] = v; save(true); }
      } else if (!sendOnly){
        const d = (await fb.getDoc(ref)).data(); if (!d || d.v !== v) continue;
        await put(r.i, d.d); S.pics[r.i] = v; H.pics[r.i] = v; got = true;
      }
    }
    for (const i of Object.keys(H.pics)) if (!S.mine[i] && heard){ await fb.deleteDoc(fb.doc(db, "photos", i)); delete H.pics[i]; got = true; }
    if (got) save(true);
  })();
  try { await busy; } catch (e){ if (sendOnly) throw e; } finally { busy = null; }
}

let soon = 0;
onChange((remote) => { if (!remote && S.house){ clearTimeout(soon); soon = setTimeout(send, 600); } });
addEventListener("online", () => { if (S.house && !["signin", "gone"].includes(status)){ wait = 5e3; stops.length && heard ? send() : startSync(); } });
addEventListener("offline", () => { if (S.house && ["ok", "sending"].includes(status)) set("offline"); });
document.addEventListener("visibilitychange", () => { if (S.house && heard){ clearTimeout(soon); send(); } });
