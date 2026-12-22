// Item names and typed amounts: "2 cans of corn", "4 lbs frozen hamburger", "a dozen eggs".
// The keys made here identify everything saved on the phone, so keyOf() must keep giving the same answers.
import {findFood, food, aisleOf} from "./foods.js";
import {frac} from "./units.js";
const KEEP = new Set(["hummus","couscous","asparagus","molasses","swiss","grits","oats","lettuce","cheese","rice","citrus","bass","series","jus","chips"]);
function singular(w){
  if (KEEP.has(w) || w.length < 4) return w === "oats" ? "oat" : w;
  if (/ies$/.test(w)) return w.slice(0,-3) + "y";
  if (/(tomato|potato|mango|avocado)es$/.test(w)) return w.slice(0,-2);
  if (/(ch|sh|x|ss)es$/.test(w)) return w.slice(0,-2);
  if (/leaves$/.test(w)) return w.slice(0,-6) + "leaf";
  if (/[^su]s$/.test(w)) return w.slice(0,-1);
  return w;
}
export function keyOf(s){
  const parts = String(s).toLowerCase().replace(/[^a-z0-9 '&-]/g," ").replace(/\s+/g," ").trim().split(" ");
  if (!parts[0]) return "";
  parts[parts.length-1] = singular(parts[parts.length-1]);
  return parts.join(" ");
}
export function display(s){ const t = String(s).trim().replace(/\s+/g," "); return t.charAt(0).toUpperCase() + t.slice(1); }
const FORM_RE = [[/^(canned|tinned|cans? of|tins? of)\s+/i, "canned"], [/^frozen\s+/i, "frozen"], [/^fresh\s+/i, "fresh"]];
export function parseForm(raw){
  const s = String(raw).trim().replace(/\s+/g, " ");
  for (const [re, form] of FORM_RE) if (re.test(s)) return {form, base: s.replace(re, "")};
  return {form: "", base: s};
}
export function itemName(raw, fallback){
  const {form, base} = parseForm(raw), f = form || fallback || "";
  return !base ? "" : f ? display(f) + " " + base : display(base);
}
export const Q_UNITS = {can:"can",cans:"can",tin:"can",tins:"can",jar:"jar",jars:"jar",bag:"bag",bags:"bag",box:"box",boxes:"box",bottle:"bottle",bottles:"bottle",
  pack:"pack",packs:"pack",package:"pack",packages:"pack",pkg:"pack",pkgs:"pack",packet:"pack",packets:"pack",carton:"carton",cartons:"carton",
  bunch:"bunch",bunches:"bunch",head:"head",heads:"head",loaf:"loaf",loaves:"loaf",block:"block",blocks:"block",stick:"stick",sticks:"stick",bar:"bar",bars:"bar",
  lb:"lb",lbs:"lb",pound:"lb",pounds:"lb",oz:"oz",ounce:"oz",ounces:"oz",g:"g",gram:"g",grams:"g",kg:"kg",kgs:"kg",kilo:"kg",kilos:"kg",kilogram:"kg",kilograms:"kg",
  ml:"ml",l:"l",liter:"l",liters:"l",litre:"l",litres:"l",gal:"gal",gallon:"gal",gallons:"gal",qt:"qt",quart:"qt",quarts:"qt",pt:"pt",pint:"pt",pints:"pt",
  cup:"cup",cups:"cup",tbsp:"tbsp",tsp:"tsp",dozen:"dozen",doz:"dozen"};
export const UNIT_LIST = ["", "can","jar","bag","box","bottle","pack","carton","bunch","head","loaf","block","stick","bar","lb","oz","g","kg","gal","qt","pt","cup","l","ml","tbsp","tsp"];
const COUNTED = new Set(["can","jar","bag","box","bottle","pack","carton","bunch","head","loaf","block","stick","bar","cup"]);
const WORDNUM = {a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
export const round2 = (n) => Math.round(n * 100) / 100;
function numVal(t){
  t = t.trim(); let m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/); if (m) return +m[1] + m[2]/m[3];
  m = t.match(/^(\d+)\/(\d+)$/); if (m) return m[1]/m[2];
  return parseFloat(t);
}
export function parseQty(raw){
  let s = String(raw).trim().replace(/\s+/g, " "), n = null, unit = "", m;
  if ((m = s.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.\d+|\d+)(\s+|(?=[a-z]))/i))){
    const after = s.slice(m[0].length), word = (after.match(/^([a-z]+)\.?(\s|$)/i) || [])[1];
    if (m[2] || (word && Q_UNITS[word.toLowerCase()])){ n = numVal(m[1]); s = after; }
  } else if ((m = s.match(/^(a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+/i))){ n = WORDNUM[m[1].toLowerCase()]; s = s.slice(m[0].length); }
  if ((m = s.match(/^([a-z]+)\.?\s+/i)) && Q_UNITS[m[1].toLowerCase()]){
    const u = Q_UNITS[m[1].toLowerCase()], rest = s.slice(m[0].length), hasOf = /^of\s+/i.test(rest);
    if (n != null || hasOf || u === "dozen"){ unit = u; s = rest.replace(/^of\s+/i, ""); if (n == null) n = 1; }
  }
  if (unit === "dozen"){ n = n * 12; unit = ""; }
  if (n == null && (m = s.match(/\s*(?:[x×]\s*(\d+(?:\.\d+)?)|\((\d+(?:\.\d+)?)\))$/i))){ n = parseFloat(m[1] || m[2]); s = s.slice(0, m.index); }
  return {qty: n != null && isFinite(n) && n > 0 ? {n: round2(n), unit} : null, rest: s.trim(), form: unit === "can" ? "canned" : ""};
}
const METRIC = new Set(["g", "kg", "mg", "ml", "l", "cl", "dl"]);
export function fmtQty(q){
  if (!q || !q.n) return "";
  const u = q.unit || "", r = round2(q.n), n = r % 1 && !METRIC.has(u) && r < 20 ? frac(r) : r;
  return !u ? String(n) : `${n} ${COUNTED.has(u) && r > 1 ? ({box:"boxes", bunch:"bunches", loaf:"loaves"}[u] || u + "s") : u}`;
}
export function parseEntry(raw, fallbackForm){
  const p = parseQty(raw), name = itemName(p.rest, p.form || fallbackForm);
  return {name, key: keyOf(name), qty: p.qty};
}
/** the food behind a pantry item: chosen by hand or by barcode first, otherwise read from its name */
export const foodOf = (it) => !it ? null : it.fd ? food(it.fd) : findFood(it.name);
export const itemAisle = (it) => { const {form} = parseForm(it.name); if (form === "frozen") return "frozen"; if (form === "canned") return "cans"; const f = foodOf(it); return f ? f.s : aisleOf(it.name); };
