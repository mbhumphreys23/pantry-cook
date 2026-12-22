// The recipe collection: loading, searching, matching against the pantry, scaling and shopping maths.
import {S, useSoon, DAY, addDays, ymd} from "./store.js";
import {FOODS, loadFoods, food, covers, isAlways, isStaple, grams, analyze, parseLine, nutri, lineGrams, words} from "./foods.js";
import {foodOf, keyOf, parseForm, round2} from "./names.js";
import {fmt, convert, tidy, UNITS} from "./units.js";
import {cache as photoCache} from "./photos.js";

export let R = []; export const byId = new Map(); export let ready = false, failed = false;
const hay = (r) => (r.n + " " + r.a + " " + r.c + " " + r.g.map(l => l[0]).join(" ")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function add(r){ r.hay = hay(r); byId.set(r.i, r); }
export async function loadAll(){
  failed = false;
  try {
    const [f, r] = await Promise.all([fetch("data/foods.json"), fetch("data/recipes.json")].map(p => p.then(x => { if (!x.ok) throw new Error(x.status); return x.json(); })));
    loadFoods(f); R = r; byId.clear(); R.forEach(add); syncMine(); ready = true;
  } catch { failed = true; }
}
export function syncMine(){
  for (const id of [...byId.keys()]) if (id.startsWith("me-") && !S.mine[id]) byId.delete(id);
  R = R.filter(r => !r.i.startsWith("me-"));
  for (const r of Object.values(S.mine)){ add(r); R.push(r); }
  match.at = -1;
}
export const get = (id) => byId.get(id) || null;
export const photoOf = (r) => r.p === "own" ? photoCache.get(r.i) || "" : r.p || "";
export const servesOf = (r) => Math.abs(r.sv) || 4;
export const baseServes = (r) => S.servings[r.i] || servesOf(r);        // how many the written amounts feed
export const guessed = (r) => r.sv < 0 && !S.servings[r.i];
export function per(r){ if (!r.u) return null; const k = servesOf(r) / baseServes(r); return r.u.map(v => v * k); }
export const SOURCE = {m: ["TheMealDB", (r) => `https://www.themealdb.com/meal/${encodeURIComponent(r.i)}`], p: ["Public Domain Recipes", (r) => `https://publicdomainrecipes.com/${encodeURIComponent(r.i.slice(3))}/`], w: ["Wikibooks Cookbook", (r) => r.l || ""], me: ["Your recipe", () => ""]};

/** what the pantry can do about each food: {name: {lvl, key, g}} */
let cover = new Map(), coverAt = -1;
function pantryCover(){
  if (coverAt === S.updated && cover.size) return cover; coverAt = S.updated; cover = new Map();
  const have = Object.entries(S.items).map(([key, it]) => { const f = foodOf(it); return {key, it, f, g: it.qty && f ? grams(it.qty.n, it.qty.unit, f) : null}; }).filter(x => x.f);
  for (const f of FOODS){
    let best = null;
    for (const h of have){ const l = covers(h.f, f); if (!l) continue; if (!best) best = {lvl: l, key: h.key, g: h.g, keys: [h.key]}; else { best.keys.push(h.key); best.g = best.g == null || h.g == null ? null : best.g + h.g; if (l > best.lvl || (h.f === f && l === best.lvl)){ best.lvl = l; best.key = h.key; } } }
    if (best) cover.set(f.n, best);
  }
  return cover;
}
/** One ingredient against the pantry. st: basic | have | low | swap | miss */
export function check(line, k = 1){
  const f = food(line[4]);
  if (f && isAlways(f)) return {st: "basic"};
  const c = f ? pantryCover().get(f.n) : S.items[keyOf(line[0])] ? {lvl: 2, key: keyOf(line[0]), g: null} : null;
  if (c){
    if (c.lvl === 1) return {st: "swap", key: c.key};
    const need = lineGrams(line); if (need != null && c.g != null && need * k > c.g * 1.15 && f.s !== "spice") return {st: "low", key: c.key, have: c.g, need: need * k};
    return {st: "have", key: c.key};
  }
  return f && S.set.assume && isStaple(f) ? {st: "basic"} : {st: "miss"};
}
export function match(){
  if (match.at === S.updated && match.res) return match.res;
  const soon = new Set(useSoon(4).map(x => x.key)), res = new Map();
  for (const r of R){
    const seen = new Set(), miss = [], uses = []; let have = 0, total = 0, urgent = 0;
    for (const l of r.g){
      const id = l[4] || l[0].toLowerCase(); if (seen.has(id) || /optional|garnish|to serve|for serving/i.test(l[3] || "")) continue; seen.add(id);
      const c = check(l); if (c.st === "basic") continue; total++;
      if (c.st === "miss") miss.push(l); else { have++; if (!uses.includes(c.key)) uses.push(c.key); if (soon.has(c.key)) urgent++; }
    }
    res.set(r.i, {miss, uses, have, total, urgent});
  }
  match.at = S.updated; return (match.res = res);
}
match.at = -1;
export function canMake(maxMiss = 0){ const m = match(); return R.filter(r => { const x = m.get(r.i); return r.k !== "sauce" && x.miss.length <= maxMiss && x.have >= (maxMiss ? 2 : 1); }).sort((a, b) => { const x = m.get(a.i), y = m.get(b.i); return x.miss.length - y.miss.length || y.urgent - x.urgent || y.have - x.have; }); }

export const FILTERS = [
  ["ready", "Can make now", (r, m) => m && !m.miss.length && m.have > 0], ["near", "Missing 1 or 2", (r, m) => m && m.miss.length > 0 && m.miss.length <= 2 && m.have >= 2],
  ["soon", "Uses food going off", (r, m) => m && m.urgent > 0], ["fav", "Saved", (r) => !!S.favs[r.i]], ["mine", "My recipes", (r) => r.r === "me"],
  ["quick", "30 min or less", (r) => r.t && Math.abs(r.t) <= 30], ["light", "Under 500 kcal", (r) => r.u && per(r)[0] < 500], ["protein", "30 g+ protein", (r) => r.u && per(r)[1] >= 30],
  ["veg", "Meat-free", (r) => !!r.v], ["few", "7 ingredients or fewer", (r) => r.g.length <= 7]];
export const KINDS = [["main", "Mains"], ["breakfast", "Breakfast"], ["side", "Sides & starters"], ["dessert", "Desserts"], ["bread", "Breads"], ["sauce", "Sauces"], ["drink", "Drinks"]];
export function search({q = "", kind = "", area = "", flags = [], sort = "fit"} = {}){
  const m = match(), ws = q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[\s,]+/).filter(Boolean);
  const fs = FILTERS.filter(f => flags.includes(f[0]));
  const out = R.filter(r => (!kind || r.k === kind) && (!area || r.a === area) && ws.every(w => r.hay.includes(w) || (w.length > 4 && r.hay.includes(w.replace(/e?s$/, "")))) && fs.every(f => f[2](r, m.get(r.i))));
  const title = (r) => ws.length && ws.every(w => r.n.toLowerCase().includes(w)) ? 0 : 1, x = (r) => m.get(r.i);
  const cmp = {fit: (a, b) => title(a) - title(b) || (x(a).miss.length - x(b).miss.length) || x(b).urgent - x(a).urgent || x(b).have - x(a).have || !!photoOf(b) - !!photoOf(a),
    quick: (a, b) => (Math.abs(a.t) || 999) - (Math.abs(b.t) || 999), kcal: (a, b) => (a.u ? per(a)[0] : 9999) - (b.u ? per(b)[0] : 9999), protein: (a, b) => (b.u ? per(b)[1] : 0) - (a.u ? per(a)[1] : 0), name: (a, b) => a.n.localeCompare(b.n)}[sort];
  return out.sort(cmp);
}
/* ---- amounts ---- */
const wet = (f) => !!f && (f.s === "drinks" || ["milk", "buttermilk", "almond milk", "cream", "half and half", "coconut milk", "evaporated milk", "chicken broth", "beef broth", "broth", "oil", "olive oil", "sesame oil", "vinegar", "balsamic vinegar", "soy sauce", "lemon juice", "lime juice", "fish sauce", "water", "tomato sauce", "hot sauce"].includes(f.n));
const CUPPY = new Set(["dry", "spice", "sauce", "snacks", "drinks"]);
/** amount text for a line at k times the recipe, in the units you chose */
export function amount(l, k = 1, sys = S.set.units){
  let [, q, u, note, fn, q2] = l; if (q == null) return "";
  const f = food(fn), U = UNITS[u]; let a = {q: q * k, u};
  if (U && sys !== "asis"){
    // cups only make sense for things you'd pour or scoop; meat, cheese blocks and vegetables stay in weight
    const cups = f && f.d && (CUPPY.has(f.s) && !/pasta|spaghetti|noodle|chocolate|puff pastry|lasagne/.test(f.n + (f.p || "")) || ["milk", "cream", "yogurt", "greek yogurt", "sour cream", "buttermilk", "butter"].includes(f.n) || wet(f)) ? f.d : 0;
    a = convert(q * k, u, sys, sys === "metric" ? (f && f.d) || 0 : cups, wet(f));
  }
  a = tidy(a.q, a.u); const r2 = q2 && a.u === u ? q2 * k : 0;
  return fmt(a.q, a.u, r2) || "";
}
/** Sum what a list of {r, k} meals needs, take off what's in the pantry, and say what to buy. */
export function needs(meals){
  const m = new Map();
  for (const {r, k} of meals) for (const l of r.g){
    const f = food(l[4]); if (f && isAlways(f)) continue;
    const id = f ? f.n : keyOf(l[0]); if (!id) continue;
    const e = m.get(id) || {id, f, name: f ? f.n : l[0], lines: [], g: 0, unknown: 0, for: new Set(), opt: true};
    const g = lineGrams(l); if (g == null) e.unknown++; else e.g += g * k;
    e.lines.push([l, k]); e.for.add(r.n); if (!/optional|garnish|to serve/i.test(l[3] || "")) e.opt = false; m.set(id, e);
  }
  const out = [];
  for (const e of m.values()){
    const c = e.f ? pantryCover().get(e.f.n) : S.items[e.id] ? {lvl: 2, key: e.id, g: null} : null;
    const assumed = !c && e.f && S.set.assume && isStaple(e.f);
    let short = e.g, st = c ? (c.lvl === 1 ? "swap" : "have") : assumed ? "basic" : "miss";
    if (c && c.lvl === 2 && c.g != null && e.g > c.g * 1.15){ st = "low"; short = e.g - c.g; }
    out.push({...e, for: [...e.for], st, key: c?.key, qty: buyQty(e, short), need: e.g});
  }
  return out;
}
/** how you'd ask for it in a store */
function buyQty(e, g){
  const f = e.f; if (!g) return null;
  if (f && f.e >= 25 && (f.s === "produce" || f.n === "egg" || f.s === "bakery")) return {n: Math.max(1, Math.ceil(g / f.e - .15)), unit: ""};
  if (f && f.n === "garlic") return {n: Math.max(1, Math.ceil(g / 40)), unit: "head"};
  if (f && ["cilantro", "parsley", "mint", "basil", "dill", "chive", "green onion"].includes(f.n)) return {n: Math.max(1, Math.ceil(g / 80)), unit: "bunch"};
  if (f && f.s === "cans" && f.e >= 100) return {n: Math.max(1, Math.ceil(g / f.e - .15)), unit: "can"};
  if (f && f.s === "spice") return null;
  if (S.set.units === "metric") return g >= 1000 ? {n: round2(Math.ceil(g / 100) / 10), unit: "kg"} : {n: Math.ceil(g / 10) * 10, unit: "g"};
  if (f && ["milk", "cream", "broth", "chicken broth", "beef broth", "buttermilk"].includes(f.n)){ const c = g / 240; return c > 4 ? {n: Math.ceil(c / 4), unit: "qt"} : c > 2 ? {n: 1, unit: "qt"} : {n: 1, unit: "pt"}; }
  const lb = g / 453.6; return lb >= .7 ? {n: Math.ceil(lb * 4) / 4, unit: "lb"} : {n: Math.max(1, Math.ceil(g / 28.35)), unit: "oz"};
}
/** what cooking this takes out of the pantry: [{key, name, before, after}] */
export function usage(r, k){
  const take = new Map();
  for (const l of r.g){ const f = food(l[4]); if (!f || isAlways(f)) continue; const c = pantryCover().get(f.n); if (!c || c.lvl < 2) continue; const g = lineGrams(l); take.set(c.key, (take.get(c.key) || 0) + (g || 0) * k); }
  const out = [];
  for (const [key, g] of take){ const it = S.items[key], f = foodOf(it); if (!it) continue; const one = it.qty ? grams(1, it.qty.unit, f) : null;
    const left = it.qty && one && g ? round2(Math.max(0, it.qty.n - g / one)) : null;
    out.push({key, name: it.name, qty: it.qty, left: left != null && left * one < 8 ? 0 : left}); }
  return out;
}
/* ---- picking meals ---- */
export const lastCooked = (id) => { for (let i = S.cooked.length - 1; i >= 0; i--) if (S.cooked[i].r === id) return S.cooked[i].t; return 0; };
export function suggest({kind = "main", n = 1, avoid = new Set(), maxTime = 0, maxKcal = 0, veg = false, seed = Math.random()} = {}){
  const m = match(), pool = [], cats = {};
  for (const r of R){
    if (kind === "main" ? r.k !== "main" : r.k !== kind) continue; if (avoid.has(r.i) || (S.ratings[r.i] && S.ratings[r.i] < 3)) continue;
    if (maxTime && (!r.t || Math.abs(r.t) > maxTime)) continue; if (maxKcal && (!r.u || per(r)[0] > maxKcal)) continue; if (veg && !r.v) continue; if (kind === "main" && (r.g.length < 4 || (r.u && per(r)[0] < 180) || /\b(dough|masala powder|garam masala|stock|broth|crust|seasoning|paste)$/i.test(r.n))) continue;
    const x = m.get(r.i), ago = (Date.now() - lastCooked(r.i)) / DAY;
    let s = -x.miss.length * 1.6 + x.have * .8 + x.urgent * 3 + (S.favs[r.i] ? 2.5 : 0) + (S.ratings[r.i] || 0) * .5 + (photoOf(r) ? (m.size && Object.keys(S.items).length ? 1 : 6) : 0) - (ago < 12 ? 6 : 0) - (r.g.length > 14 ? 1.5 : 0);
    let hsh = 0; const t = r.i + seed; for (let i = 0; i < t.length; i++) hsh = (hsh * 31 + t.charCodeAt(i)) | 0; s += (Math.abs(hsh) % 1000) / 1000 * 3.2; pool.push([s, r]);
  }
  pool.sort((a, b) => b[0] - a[0]); const out = [];
  for (const [, r] of pool){ if (out.length >= n) break; if (n > 2 && (cats[r.c] || 0) >= Math.ceil(n / 3)) continue; cats[r.c] = (cats[r.c] || 0) + 1; out.push(r); }
  return out;
}
/** Turn pasted recipe text (or a recipe site's embedded data) into a recipe draft. */
export function readRecipe(text){
  const t = text.trim();
  if (/"recipeIngredient"/.test(t)) try {
    const blobs = t.startsWith("{") || t.startsWith("[") ? [t] : [...t.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
    for (const b of blobs){ const walk = (x) => { if (!x || typeof x !== "object") return null; if (Array.isArray(x)){ for (const y of x){ const z = walk(y); if (z) return z; } return null; } return x.recipeIngredient ? x : walk(x["@graph"]) || null; }; const j = walk(JSON.parse(b)); if (!j) continue;
      const dur = (d) => { const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(d || ""); return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
      const st = [].concat(j.recipeInstructions || []).flatMap(s => typeof s === "string" ? s.split(/\n+/) : s.itemListElement ? s.itemListElement.map(q => q.text || q.name || "") : [s.text || s.name || ""]);
      const un = (s) => { const d = document.createElement("textarea"); d.innerHTML = String(s).replace(/<[^>]+>/g, " "); return d.value.replace(/\s+/g, " ").trim(); };
      return {n: un(j.name || ""), ing: j.recipeIngredient.map(un), s: st.map(un).filter(Boolean), sv: parseInt([].concat(j.recipeYield || "")[0]) || 0, t: dur(j.totalTime) || dur(j.prepTime) + dur(j.cookTime)}; }
  } catch {}
  const ls = t.split(/\r?\n/).map(l => l.trim()).filter(Boolean), out = {n: "", ing: [], s: [], sv: 0, t: 0}; let mode = "";
  for (const raw of ls){
    const l = raw.replace(/^[-*•▢◦\u2022]\s*/, ""); let m;
    if (/^ingredients\b/i.test(l)){ mode = "i"; continue; } if (/^(directions|instructions|method|steps|preparation)\b/i.test(l)){ mode = "s"; continue; } if (/^(notes?|nutrition|tips?)\b:?$/i.test(l)){ mode = "x"; continue; }
    if ((m = l.match(/^(?:serves|servings|yield|makes)\D{0,6}(\d+)/i))){ out.sv = +m[1]; continue; }
    if ((m = l.match(/^total time\D*(.*)$/i))){ const h = /(\d+)\s*h/i.exec(l), mm = /(\d+)\s*m/i.exec(l); out.t = (h ? +h[1] * 60 : 0) + (mm ? +mm[1] : 0); continue; } if (/^(prep|cook) time/i.test(l)) continue;
    if (!out.n && !mode){ out.n = l.replace(/^#+\s*/, ""); continue; }
    if (mode === "i") out.ing.push(l); else if (mode === "s") out.s.push(l.replace(/^(step\s*)?\d+[.):]?\s*/i, "")); else if (!mode){ if (/^(\d|[½¼¾⅓⅔]|a |an |one |pinch)/i.test(l) && l.length < 90) out.ing.push(l); else if (out.ing.length) out.s.push(l.replace(/^(step\s*)?\d+[.):]?\s*/i, "")); }
  }
  return out;
}
export function makeRecipe(d, id){
  const g = d.ing.map(l => parseLine(l, null)), a = analyze(g), sv = d.sv || 4, u = a.cover >= .6 ? a.n.map(v => round2(v / sv)) : 0;
  return {i: id || "me-" + Date.now().toString(36), n: d.n || "Untitled recipe", c: d.c || "My recipe", a: d.a || "", k: d.k || "main", g, raw: d.ing, s: d.s, sv, t: d.t || 0, u, v: g.some(l => food(l[4])?.s === "meat") ? 0 : 1, r: "me", ...(d.p ? {p: d.p} : {}), ...(d.x ? {x: d.x} : {})};
}
