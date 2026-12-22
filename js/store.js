// Everything the app remembers, saved on this phone. The storage key and the first six fields
// are the ones the first version of Pantry Cook used, so older pantries and backups open unchanged.
import {keyOf, foodOf, parseForm, round2} from "./names.js";
import {food} from "./foods.js";
import {SHARED, flatten, apply, same} from "./sync-core.js";
export const DAY = 864e5, LS = "pantry-cook-v1", SAFETY = "pantry-cook-before-v2";
const blank = () => ({v: 2, items: {}, log: {}, shop: {}, snooze: {}, sample: false, updated: 0,
  plan: {}, diary: {}, water: {}, goals: null, weight: {}, favs: {}, ratings: {}, notes: {}, mine: {}, codes: {}, pend: [], cooked: [], waste: [], prices: {}, servings: {}, recent: [], timers: [], pics: {}, house: null,
  set: {units: "us", assume: true, serves: 2, theme: "auto", track: true, slots: ["Breakfast", "Lunch", "Dinner", "Snack"]}});
export let S = blank();
const subs = new Set();
export const onChange = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
export function fix(raw){
  const e = blank(); if (!isObj(raw)) return e;
  for (const k of Object.keys(e)) if (raw[k] != null && Array.isArray(raw[k]) === Array.isArray(e[k]) && (e[k] === null || typeof raw[k] === typeof e[k])) e[k] = raw[k];
  e.set = {...blank().set, ...(isObj(raw.set) ? raw.set : {})}; e.v = 2;
  for (const [k, it] of Object.entries(e.items)){ if (!isObj(it) || !it.name){ delete e.items[k]; continue; } if (it.qty && !(it.qty.n > 0)) it.qty = null; }
  for (const [k, it] of Object.entries(e.shop)) if (!isObj(it) || !it.name) delete e.shop[k];
  for (const [k, l] of Object.entries(e.log)) if (!isObj(l) || !Array.isArray(l.times)) delete e.log[k];
  return e;
}
export let storageProblem = "";
export function load(){
  let raw = null; try { raw = localStorage.getItem(LS); } catch { storageProblem = "blocked"; }
  if (raw){
    let p = null; try { p = JSON.parse(raw); } catch { try { localStorage.setItem(LS + "-damaged", raw); } catch {} }
    if (p && p.v !== 2) try { localStorage.setItem(SAFETY, raw); } catch {}   // untouched copy from before the first upgrade
    S = fix(p);
    if (p && p.v !== 2) try { const a = localStorage.getItem("pantry-cook-assume"); if (a != null) S.set.assume = a === "1"; } catch {}
  }
}
let queued = false, onlyRemote = true;
/** remote is true when the change came from someone else in the household */
export function save(remote){
  S.updated = Math.max(Date.now(), S.updated + 1); if (!remote) onlyRemote = false;
  try { localStorage.setItem(LS, JSON.stringify(S)); storageProblem = ""; }
  catch { storageProblem = "full"; }
  if (!queued){ queued = true; queueMicrotask(() => { queued = false; const r = onlyRemote; onlyRemote = true; for (const f of subs) f(r); }); }
  return !storageProblem;
}
/** a backup or sample never brings its own household link; this phone stays linked as it is */
export function replaceAll(raw){ const house = S.house; S = fix(raw); S.house = house; save(); }
/** Run a change and hand back a function that undoes just the parts it touched.
    Shared things go back one by one, so an undo never takes away what someone else added meanwhile. */
export function change(keys, fn){
  const own = keys.filter(k => !SHARED.includes(k)), shared = keys.filter(k => SHARED.includes(k)), before = {};
  for (const k of own) before[k] = structuredClone(S[k]);
  const was = structuredClone(flatten(S, shared));
  const r = fn(S), now = flatten(S, shared), touched = [...new Set([...was.keys(), ...now.keys()])].filter(id => !same(was.get(id), now.get(id)));
  save();
  return Object.assign(() => { for (const k of own) S[k] = before[k]; for (const id of touched) apply(S, id, was.get(id)); save(); }, {result: r});
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* dates are local calendar days, written 2026-12-22 */
export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = fromYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const daysTo = (s) => Math.round((fromYmd(s) - fromYmd(ymd())) / DAY);
export const weekOf = (s) => { const d = fromYmd(s); return addDays(s, -((d.getDay() + 6) % 7)); };

/* ---- pantry ---- */
export const PLACES = [["fridge", "Fridge"], ["freezer", "Freezer"], ["pantry", "Pantry"]];
export function placeOf(it){
  if (it.loc) return it.loc;
  const {form} = parseForm(it.name); if (form === "frozen") return "freezer"; if (form === "canned") return "pantry";
  const f = foodOf(it); return !f ? "pantry" : f.w === "z" ? "freezer" : f.w === "f" ? "fridge" : "pantry";
}
/** {date, days, est}: the date typed or scanned, else a typical shelf life counted from when it was added */
export function useBy(it){
  if (it.exp) return {date: it.exp, days: daysTo(it.exp), est: false};
  const f = foodOf(it), {form} = parseForm(it.name); if (!f || !f.l) return null;
  const place = placeOf(it); let life = f.l;
  if (form === "canned") life = 720; else if (place === "freezer") life = Math.max(life, f.s === "meat" ? 180 : 240); else if (place === "pantry" && f.w === "f" && f.l < 30) life = Math.min(life, 5);
  const date = ymd(new Date((it.added || Date.now()) + life * DAY)); return {date, days: daysTo(date), est: true, life};
}
/** Things worth cooking first. Long-life food only shows once its real date is close. */
export function useSoon(within = 3){
  return Object.entries(S.items).map(([key, it]) => ({key, it, by: useBy(it)}))
    .filter(x => x.by && (x.by.est ? x.by.life <= 30 && x.by.days <= within && x.by.days > -10 : x.by.days <= Math.max(within, 5))).sort((a, b) => a.by.days - b.by.days);
}
export function addEntries(entries, when){
  const now = when || Date.now(), added = [];
  const undo = change(["items", "log", "shop", "snooze"], () => {
    for (const e of entries){
      if (!e.key) continue;
      const prev = S.items[e.key]; let qty = prev && prev.qty ? prev.qty : null;
      if (e.qty) qty = qty && qty.unit === e.qty.unit ? {n: round2(qty.n + e.qty.n), unit: qty.unit} : {...e.qty};
      const it = {...(prev || {}), name: prev ? prev.name : e.name, added: now, qty};
      for (const k of ["fd", "code", "brand", "loc"]) if (e[k]) it[k] = e[k];
      if (e.exp) it.exp = prev && prev.exp && prev.exp < e.exp && daysTo(prev.exp) >= 0 ? prev.exp : e.exp; else if (prev && prev.exp && daysTo(prev.exp) < 0) delete it.exp;
      S.items[e.key] = it;
      const L = S.log[e.key] || {name: e.name, times: []};
      L.name = L.name || e.name; L.times = L.times.concat(now).slice(-16); if (e.qty) L.lastQty = {...e.qty};
      S.log[e.key] = L; delete S.shop[e.key]; delete S.snooze[e.key]; added.push(e.key);
    }
  });
  return {added, undo};
}
export const lastQty = (key) => S.log[key]?.lastQty || null;
export function useUp(key, wasted){
  return change(["items", "waste"], () => { const it = S.items[key]; if (!it) return; if (wasted) S.waste.push({name: it.name, qty: it.qty, t: Date.now()}); delete S.items[key]; });
}
/** take an amount off; removes the item when nothing is left */
export function takeSome(key, n){
  return change(["items"], () => { const it = S.items[key]; if (!it) return; if (!it.qty || it.qty.n - n <= .005) delete S.items[key]; else it.qty = {n: round2(it.qty.n - n), unit: it.qty.unit}; });
}
export function renameItem(key, name, patch){
  return change(["items", "log"], () => {
    const it = S.items[key], nk = keyOf(name) || key; if (!it) return;
    const next = {...it, ...patch, name}; for (const k of Object.keys(next)) if (next[k] === "" || next[k] === undefined) delete next[k];
    if (nk !== key){
      delete S.items[key]; const other = S.items[nk];
      if (other && other.qty && next.qty && other.qty.unit === next.qty.unit) next.qty = {n: round2(other.qty.n + next.qty.n), unit: next.qty.unit};
      if (S.log[key]){ const L = S.log[nk] || {name, times: []}; L.times = L.times.concat(S.log[key].times).sort((a, b) => a - b).slice(-16); L.lastQty = S.log[key].lastQty || L.lastQty || null; S.log[nk] = L; delete S.log[key]; }
    }
    S.items[nk] = next;
  });
}
/* ---- how often things are bought ---- */
export function stats(key){
  const t = ((S.log[key] && S.log[key].times) || []).slice().sort((a, b) => a - b), gaps = [];
  for (let i = 1; i < t.length; i++){ const g = t[i] - t[i-1]; if (g > DAY / 4) gaps.push(g); }
  gaps.sort((a, b) => a - b);
  return {count: t.length, last: t[t.length-1] || 0, every: gaps.length ? gaps[Math.floor(gaps.length / 2)] : null};
}
export const daysOf = (ms) => Math.max(1, Math.round(ms / DAY));
export const regulars = () => Object.keys(S.log).map(k => ({key: k, name: S.log[k].name, ...stats(k)})).filter(r => r.count >= 3).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
export function suggestions(){
  const now = Date.now(), out = [];
  for (const r of regulars()){
    if (S.shop[r.key] || (S.snooze[r.key] || 0) > now) continue;
    if (!S.items[r.key]) out.push({...r, why: `Used up${r.every ? `, usually bought every ${daysOf(r.every)} days` : ""}`});
    else if (r.every && now - r.last >= r.every) out.push({...r, why: `Usually bought every ${daysOf(r.every)} days, last ${daysOf(now - r.last)} days ago`});
  }
  return out;
}
export function addShop(entries, forName){
  return change(["shop"], () => { for (const e of entries){ if (!e.key) continue; const p = S.shop[e.key];
    let qty = e.qty || (p && p.qty) || null; if (p && !p.done && p.qty && e.qty && p.qty.unit === e.qty.unit) qty = {n: round2(p.qty.n + e.qty.n), unit: e.qty.unit};
    S.shop[e.key] = {name: p ? p.name : e.name, added: p ? p.added : Date.now(), qty, ...(e.code || p?.code ? {code: e.code || p.code} : {}), ...(e.fd ? {fd: e.fd} : {}), ...(forName || p?.for ? {for: [...new Set([...(p?.for || []), ...(forName ? [].concat(forName) : [])])]} : {})}; } });
}
/* ---- food diary ---- */
export const diaryOf = (d) => S.diary[d] || [];
export const totals = (d) => diaryOf(d).reduce((a, e) => a.map((v, i) => v + (e.n[i] || 0)), [0, 0, 0, 0, 0, 0, 0]);
export const logFood = (d, e) => change(["diary"], () => { (S.diary[d] ||= []).push({id: uid(), t: Date.now(), ...e}); });
export const goals = () => S.goals || {k: 2000, p: 100, c: 225, f: 70, w: 8};
