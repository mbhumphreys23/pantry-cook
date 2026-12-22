// Knows ~350 foods: what they're called, where they sit in the store, how long they keep, what's in them.
import {parseAmount, UNITS, COUNTS, toBase} from "./units.js";

const KEEP = new Set("hummus couscous asparagus molasses swiss citrus bass anise gas as is less grass cress brussels lens".split(" "));
export function singular(w){
  if (w.length < 4 || KEEP.has(w)) return w;
  if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + "y";
  if (/(tomato|potato|mango|avocado)e?s$/.test(w)) return w.replace(/e?s$/, "");
  if (/(ch|sh|x|ss|zz)es$/.test(w)) return w.slice(0, -2);
  if (/^(leaves|loaves|halves|calves)$/.test(w)) return w.slice(0, -3) + "f";
  if (/[^su]s$/.test(w)) return w.slice(0, -1);
  return w;
}
export const words = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").replace(/\bchill?(?:ie|i|y)(s)?\b/g, "chili")
  .replace(/[^a-z0-9%' -]/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean).map(singular);

export let FOODS = [];
const byName = new Map(), index = new Map(); let maxLen = 1; const memo = new Map();
export function loadFoods(list){
  FOODS = list; byName.clear(); index.clear(); memo.clear();
  for (const f of list){ byName.set(f.n, f); for (const a of [f.n, ...f.a]){ const w = words(a), k = w.join(" "); if (!index.has(k)) index.set(k, f); maxLen = Math.max(maxLen, w.length); } }
}
export const food = (n) => byName.get(n) || null;
const FORM = /^(canned|tinned|frozen|fresh)$/;
/** Best guess at which food a free-text name is. "boneless skinless chicken breasts, diced" -> chicken breast */
export function findFood(raw){
  if (!raw) return null;
  if (memo.has(raw)) return memo.get(raw);
  const s = String(raw).replace(/\([^)]*\)/g, " ").split(/,|;| or | for (?!.*bean)|\/|\+| plus /i)[0];
  let w = words(s), best = null;
  outer: for (let n = Math.min(maxLen, w.length); n >= 1; n--) for (let i = w.length - n; i >= 0; i--){
    const f = index.get(w.slice(i, i + n).join(" "));
    if (f){ best = f; break outer; }
  }
  if (!best && s !== String(raw)){ w = words(String(raw).replace(/[(),;/]/g, " ")); outer2: for (let n = Math.min(maxLen, w.length); n >= 1; n--) for (let i = 0; i + n <= w.length; i++){ const f = index.get(w.slice(i, i + n).join(" ")); if (f){ best = f; break outer2; } } }
  if (memo.size > 6000) memo.clear();
  memo.set(raw, best); return best;
}
function lineage(f){ const out = []; for (let x = f; x && !out.includes(x); x = x.p ? byName.get(x.p) : null) out.push(x); return out; }
const SWAP = new Set(["pasta", "rice", "onion", "oil", "broth", "vinegar", "bread", "bean"]);
/** Does having food a cover a recipe that asks for food b? 0 no, 1 close swap, 2 yes */
export function covers(a, b){
  if (!a || !b) return 0;
  if (a === b) return 2;
  const la = lineage(a), lb = lineage(b);
  if (la.includes(b) || lb.includes(a)) return 2;
  const c = la.find(x => lb.includes(x));
  return c && SWAP.has(c.n) ? 1 : 0;
}
const ALWAYS = new Set(["salt", "pepper", "water", "oil", "olive oil"]);
const STAPLE = new Set(["sugar", "brown sugar", "powdered sugar", "flour", "cornstarch", "baking powder", "baking soda", "vinegar"]);
export const isAlways = (f) => !!f && ALWAYS.has(f.n);
export const isStaple = (f) => !!f && (f.s === "spice" || STAPLE.has(f.n));

/** grams in q of unit u of food f; null when there's no sensible answer */
export function grams(q, u, f){
  if (q == null) return null;
  const U = UNITS[u];
  if (U) return U.t === "mass" ? q * U.f : q * U.f * (f && f.d ? f.d : 1);
  if (!u || u === "piece") return f && f.e ? q * f.e : null;
  if (f){
    if (u === "head") return q * (f.n === "garlic" ? 45 : f.e || 500);
    if (u === "clove") return q * (f.n === "garlic" ? 4 : f.e || .1);
    if (u === "stick" && f.s !== "dairy") return q * (f.e || 40);
    if ((u === "can" || u === "sachet") && f.e && (f.s === "cans" || u === "sachet")) return q * f.e;
    if (u === "slice"){ if (f.s === "bakery") return q * 28; if (["ham", "bacon", "prosciutto", "cheese"].includes(f.n)) return q * f.e; }
    if (u === "stalk" || u === "sheet" || u === "fillet") return q * (f.e || COUNTS[u]);
    if (u === "bunch" && f.s === "produce") return q * (f.e && f.e > 5 ? Math.max(f.e, 100) : 40);
    if (u === "handful") return q * (f.d && f.d < .3 ? 15 : 30);
  }
  return COUNTS[u] ? q * COUNTS[u] : null;
}
/** food amount -> [kcal, protein, carbs, fat, fiber, sugar, sodium mg] */
export const nutri = (f, g) => [f.k, ...f.m].map(v => v * g / 100);
export const addN = (a, b) => a.map((v, i) => v + (b[i] || 0));
export const ZERO = [0, 0, 0, 0, 0, 0, 0];

/** One recipe line, as [name, quantity, unit, note, food name, upper quantity, group] */
export function parseLine(name, measure, group){
  let q = null, q2 = null, u = "", note = "", nm = name;
  if (measure == null){
    let t = String(name).trim(); const opt = /^\(?optional\)?:?\s*|\(optional\)/i.test(t); t = t.replace(/^\(?optional\)?:?\s*|\(optional\)/i, "").trim();
    const jz = t.match(/^(?:the\s+)?(juice|zest|juice and zest|zest and juice)\s+(?:of|from)\s+(.*)$/i);
    if (jz){ const a = parseAmount(jz[2]); q = a.q || 1; nm = a.rest; note = jz[1].toLowerCase() + " of"; }
    else { const a = parseAmount(t); ({q, q2, u} = a); nm = a.rest || t; }
    const paren = [...nm.matchAll(/\(([^)]*)\)/g)].map(m => m[1]); nm = nm.replace(/\([^)]*\)/g, " ");
    const ci = nm.search(/[,;:]| - | – /); let tail = ""; if (ci > 0){ tail = nm.slice(ci + 1).replace(/^[\s-–]+/, ""); nm = nm.slice(0, ci); }
    const tt = nm.match(/\s+(to taste|as needed|for \w.*|if (?:needed|desired).*|at room temperature.*)$/i); if (tt){ tail = tt[1] + (tail ? ", " + tail : ""); nm = nm.slice(0, tt.index); }
    note = [note, ...paren, tail, opt ? "optional" : ""].map(x => x.trim()).filter(Boolean).join(", ").slice(0, 120);
    nm = nm.replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim() || t;
    // leftovers of a second amount, as in "1 stick (113g) butter" or "2 33cl bottles of beer"
    { const m = nm.match(/^[~+<]?\s*(\d+(?:[.,]\d+)?)\s*(g|ml|cl|oz|lbs?|milliliters?|liters?)\)?\s+(?:(?:large |small )?(?:cans?|tins?|bottles?|packs?)\s+)?(?:of\s+)?/i); if (m){ if (q != null && !u && !/^0+$/.test(m[1])){ q *= parseFloat(m[1].replace(",", ".")); u = parseAmount(`1 ${m[2]}`).u; } nm = nm.slice(m[0].length); } nm = nm.replace(/^(?:g?\+|~)\s+(?:\d[\d\s/]*(?:tsp|tbsp|tablespoons?|teaspoons?)\s+)?/i, "") || nm; if (q >= 100 && !u) u = "g"; }
    if (q == null && !jz) for (const part of [...paren, ...tail.split(",")]){ const a = parseAmount(part); if (a.q != null && (a.u || /^\W*$/.test(a.rest))){ ({q, q2, u} = a); note = note.replace(part.trim(), "").replace(/^[\s,|]+|[\s,|]+$/g, "").replace(/,\s*,/g, ","); break; } }
  } else {
    const t = String(measure).trim(), j = t.match(/^(?:grated )?(juice|zest|juice and zest|grated zest)(?: and (?:juice|zest))? of\s+(.*)$/i);
    if (j){ const a = parseAmount(j[2]); q = a.q || 1; note = `${j[1].toLowerCase()} of`; }
    else { const a = parseAmount(t); ({q, q2, u} = a); note = a.rest; if (/^(garnish|serving|to serve|to taste|as required)$/i.test(t)) note = t.toLowerCase(); }
  }
  let f = findFood(nm);
  if (u === "clove" && f && f.s === "spice" && f.n === "clove") u = "";
  // herbs: a spoonful of "coriander" next to other ground spices is the seed, a bunch is the leaf
  if (f && f.n === "cilantro" && /ground|powder|seed/i.test(nm + " " + note)) f = food("ground coriander");
  return [nm, q == null ? null : Math.round(q * 1000) / 1000, u, note, f ? f.n : "", q2, group || ""];
}
export function lineGrams(l){
  const f = food(l[4]); if (!f) return null;
  let g = grams(l[1], l[2], f);
  if (g == null) return null;
  if (/juice of/.test(l[3])) g *= .45; else if (/zest of/.test(l[3])) g *= .05;
  if ((f.n === "oil" || f.n === "olive oil" || f.n === "lard") && (g > 220 || /fry/i.test(l[3]))) g = Math.min(g, 220) * .25; // most frying oil stays in the pan
  return g;
}
/** whole-recipe totals plus how much of the recipe we could account for (0..1) */
export function analyze(lines){
  let n = ZERO, known = 0, counted = 0, mass = 0;
  for (const l of lines){
    const f = food(l[4]); if (f && (isAlways(f) && f.n !== "oil" && f.n !== "olive oil" || f.s === "spice") && l[1] == null) continue;
    const w = f && f.s === "spice" ? .2 : 1; counted += w;
    const g = lineGrams(l); if (g == null) { if (l[1] == null && f) known += w * .6; continue; }
    known += w; mass += g; n = addN(n, nutri(f, g));
  }
  return {n, cover: counted ? known / counted : 0, mass};
}
const COLOR = {tomato: "#d8402f", "canned tomato": "#d8402f", "tomato sauce": "#c93a28", "tomato paste": "#b8301f", carrot: "#ee8428", pumpkin: "#ec8b2c", squash: "#eda63a", "sweet potato": "#e07b35", orange: "#f39a2b", lemon: "#f7d53d", "lemon juice": "#f7d53d", lime: "#9ccb3b", banana: "#f4dc6a", corn: "#f6cb3c", "canned corn": "#f6cb3c", egg: "#f8bf2e", "egg yolk": "#f8b01e", onion: "#efe3d3", "red onion": "#a14d7c", garlic: "#f3ead8", mushroom: "#b99b7c", eggplant: "#5b3a68", beet: "#8e2350", radish: "#e4567a", potato: "#e6c67f", "bell pepper": "#e24a2c", chili: "#c9241f", strawberry: "#e0374a", raspberry: "#d13a63", blueberry: "#4c5fa8", cherry: "#a81f35", cauliflower: "#f4eedd", chocolate: "#54301f", cocoa: "#54301f", "soy sauce": "#43261a", olive: "#6c7436", shrimp: "#f39a7c", salmon: "#f58b69", fish: "#f0e2d2", chicken: "#e2b27a", "chicken breast": "#ecc592", bacon: "#b9493c", ham: "#ee9d96", tofu: "#f5ecd6", "peanut butter": "#c18a4a", honey: "#e9a52c", "curry paste": "#c2461f", "kidney bean": "#7d2a24", "black bean": "#33292e", lentil: "#b9713a", chickpea: "#e2bd77", bread: "#cf9a58", pea: "#6fae3d"};
const AISLE_COLOR = {produce: "#5fa143", meat: "#a5523c", dairy: "#fbf3df", bakery: "#cf9a58", dry: "#e8cd92", cans: "#b97a45", spice: "#b5622a", sauce: "#a8692f", frozen: "#8fb86a", drinks: "#93384a", snacks: "#a9764a"};
export const foodColor = (f) => !f ? "#c9b48c" : COLOR[f.n] || (f.p && COLOR[f.p]) || AISLE_COLOR[f.s] || "#c9b48c";
export const AISLES = [["produce", "Produce"], ["bakery", "Bakery"], ["meat", "Meat & seafood"], ["dairy", "Dairy & eggs"], ["dry", "Pasta, rice & baking"], ["cans", "Cans & jars"], ["sauce", "Oils & sauces"], ["spice", "Spices"], ["snacks", "Snacks & nuts"], ["drinks", "Drinks"], ["frozen", "Frozen"], ["home", "Household"], ["other", "Everything else"]];
const HOME = /\b(paper towel|toilet paper|napkin|detergent|soap|bleach|foil|trash bag|garbage bag|sponge|shampoo|toothpaste|battery|light bulb|parchment|ziploc|plastic wrap|cleaner|dog food|cat food|cat litter|tissue|deodorant|razor)/i;
export function aisleOf(name){ if (/^frozen\b/i.test(name)) return "frozen"; if (/^(canned|tinned)\b/i.test(name)) return "cans"; if (HOME.test(name)) return "home"; const f = findFood(name); return f ? f.s : "other"; }
