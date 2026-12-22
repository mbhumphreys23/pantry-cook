// Amounts, units and conversions. Pure functions, shared by the app and the recipe data builder.

const G = 1, ML = 1;
export const UNITS = {
  g: {t: "mass", f: G, sys: "metric"}, kg: {t: "mass", f: 1000, sys: "metric"}, mg: {t: "mass", f: .001, sys: "metric"},
  oz: {t: "mass", f: 28.3495, sys: "us"}, lb: {t: "mass", f: 453.592, sys: "us"},
  ml: {t: "vol", f: ML, sys: "metric"}, cl: {t: "vol", f: 10, sys: "metric"}, dl: {t: "vol", f: 100, sys: "metric"}, l: {t: "vol", f: 1000, sys: "metric"},
  tsp: {t: "vol", f: 4.92892}, tbsp: {t: "vol", f: 14.7868}, cup: {t: "vol", f: 236.588, sys: "us"}, "fl oz": {t: "vol", f: 29.5735, sys: "us"},
  pt: {t: "vol", f: 473.176, sys: "us"}, qt: {t: "vol", f: 946.353, sys: "us"}, gal: {t: "vol", f: 3785.41, sys: "us"},
  pinch: {t: "vol", f: .31, vague: true}, dash: {t: "vol", f: .62, vague: true}, drop: {t: "vol", f: .05, vague: true},
  splash: {t: "vol", f: 7, vague: true}, drizzle: {t: "vol", f: 8, vague: true}, shot: {t: "vol", f: 44},
};
// counted things: rough grams used only when the food itself has no better number
export const COUNTS = {can: 400, jar: 350, bag: 400, box: 450, bottle: 500, pack: 250, carton: 400, bunch: 60, head: 500, loaf: 500, block: 200,
  stick: 113, bar: 100, clove: 4, slice: 25, sprig: 1.5, handful: 30, knob: 15, leaf: .5, stalk: 40, sheet: 60, scoop: 60, cube: 10, fillet: 150, strip: 15,
  ear: 100, wedge: 30, rasher: 25, piece: null, rack: 900, sachet: 7, tub: 250, container: 400, thumb: 15};

const W = {
  g: "g gram grams gr gms gm grammes", kg: "kg kgs kilo kilos kilogram kilograms", mg: "mg", oz: "oz ounce ounces ozs", lb: "lb lbs pound pounds",
  ml: "ml mls milliliter milliliters millilitre millilitres cc", cl: "cl", dl: "dl deciliter deciliters decilitre", l: "l liter liters litre litres ltr",
  tsp: "tsp tsps teaspoon teaspoons ts teaspoonful", tbsp: "tbsp tbsps tbs tblsp tblsps tbls tablespoon tablespoons tb tbp tablespoonful",
  cup: "cup cups c", "fl oz": "floz", pt: "pt pint pints pts", qt: "qt quart quarts qts", gal: "gal gallon gallons",
  pinch: "pinch pinches pinche", dash: "dash dashes", drop: "drop drops", splash: "splash splashes glug", drizzle: "drizzle", shot: "shot shots",
  can: "can cans tin tins", jar: "jar jars", bag: "bag bags", box: "box boxes", bottle: "bottle bottles", pack: "pack packs package packages packet packets pkg pkgs",
  carton: "carton cartons", bunch: "bunch bunches", head: "head heads", loaf: "loaf loaves", block: "block blocks", stick: "stick sticks", bar: "bar bars",
  clove: "clove cloves", slice: "slice slices", sprig: "sprig sprigs", handful: "handful handfuls handfull", knob: "knob knobs", leaf: "leaf leaves",
  stalk: "stalk stalks rib ribs", sheet: "sheet sheets", scoop: "scoop scoops", cube: "cube cubes", fillet: "fillet fillets filet filets", strip: "strip strips",
  ear: "ear ears", wedge: "wedge wedges", rasher: "rasher rashers", piece: "piece pieces pc pcs", rack: "rack racks", sachet: "sachet sachets envelope envelopes",
  tub: "tub tubs", container: "container containers", thumb: "thumb thumbs", dozen: "dozen doz",
};
export const WORD = {};
for (const [u, ws] of Object.entries(W)) for (const w of ws.split(" ")) WORD[w] = u;

const FR = {"½": 1/2, "⅓": 1/3, "⅔": 2/3, "¼": 1/4, "¾": 3/4, "⅕": 1/5, "⅖": 2/5, "⅛": 1/8, "⅜": 3/8, "⅝": 5/8, "⅞": 7/8, "⅙": 1/6};
const FRC = Object.keys(FR).join("");
const NUMW = {a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, half: .5};
const N = `(?:\\d+\\s*[${FRC}]|\\d+\\s+\\d+\\s*/\\s*\\d+|\\d+\\s*/\\s*\\d+|[${FRC}]|\\d+(?:[.,]\\d+)?|[.]\\d+)`;
const RE_NUM = new RegExp(`^(${N})`);
const RE_RANGE = new RegExp(`^\\s*(?:-|–|—|to|or|~)\\s*(${N})`, "i");

export function num(t){
  t = t.trim(); let m;
  if ((m = t.match(new RegExp(`^(\\d+)?\\s*([${FRC}])$`)))) return (m[1] ? +m[1] : 0) + FR[m[2]];
  if ((m = t.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) return +m[1] + m[2] / m[3];
  if ((m = t.match(/^(\d+)\s*\/\s*(\d+)$/))) return m[1] / m[2];
  if (/^\d{1,3},\d{3}$/.test(t)) return +t.replace(",", "");
  return parseFloat(t.replace(",", "."));
}

/** "1 1/2 cups chopped onion" -> {q:1.5, q2:null, u:"cup", rest:"chopped onion"} */
export function parseAmount(raw){
  let s = String(raw || "").replace(/\u00a0/g, " ").replace(/⁄/g, "/").trim().replace(/\s+/g, " ");
  s = s.replace(/^(about|approx\.?|approximately|around|roughly|circa|ca\.?|~|up to|at least|heaped|scant|generous|level|good|large|big|small)\s+(?=[\d~½⅓⅔¼¾⅛a])/i, "").replace(/^~\s*/, "");
  s = s.replace(/fl\.?\s*oz\.?|fluid ounces?/gi, "floz");
  let q = null, q2 = null, u = "", m;
  if ((m = s.match(RE_NUM))){
    q = num(m[1]); s = s.slice(m[0].length);
    // "2 x 400g tins"
    let mm;
    if ((mm = s.match(new RegExp(`^\\s*[x×]\\s*(${N})`, "i")))){ q *= num(mm[1]); s = s.slice(mm[0].length); }
    else if ((mm = s.match(RE_RANGE))){ q2 = num(mm[1]); s = s.slice(mm[0].length); if (!(q2 > q)) q2 = null; }
    s = s.replace(/^\s*-\s*/, " ").trim();
  } else if ((m = s.match(/^(half an?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half)\s+/i))){
    const w = m[1].toLowerCase(); q = w.startsWith("half") ? .5 : NUMW[w]; s = s.slice(m[0].length);
    if (/^(few|little|bit)\b/i.test(s)) q = null;
  }
  s = s.replace(/^\+\s*/, "");
  // "1 (14 oz) can" / "1 14-oz can"
  let pm = s.match(new RegExp(`^\\(?\\s*(${N})\\s*-?\\s*(oz|ounces?|g|grams?|ml|lbs?|floz)\\.?\\s*\\)?\\s*(cans?|tins?|jars?|packs?|packages?|packets?|bags?|box(?:es)?|bottles?|cartons?|blocks?|containers?|tubs?)\\b`, "i"));
  if (pm && q != null){ q = q * num(pm[1]); u = WORD[pm[2].toLowerCase()]; return {q, q2: null, u, rest: s.slice(pm[0].length).replace(/^\s*of\s+/i, "").trim()}; }
  s = s.replace(/^(heaped|heaping|scant|level|rounded|generous|large|big|small|medium|good)\s+(?=(tsp|tbsp|tbs|tea|table|cup|handful|pinch|bunch|knob|clove|slice|sprig|can\b|tin\b|jar|head|piece|stalk|stick|splash|dash|pack))/i, "");
  if ((m = s.match(/^([a-z]+)\.?(?=$|[\s,;/()\d-])/i))){
    let w = m[1].toLowerCase(), k = m[1] === "T" ? "tbsp" : m[1] === "t" ? "tsp" : WORD[w];
    if (k && (q != null || ["pinch", "handful", "dash", "splash", "drizzle", "knob", "bunch", "sprig"].includes(k))){
      // "1 clove" the spice vs garlic clove is settled by the caller; "c" alone only with a number
      u = k; s = s.slice(m[0].length); if (q == null) q = 1;
      if (u === "dozen"){ q *= 12; if (q2) q2 *= 12; u = ""; }
    }
  }
  // drop a repeated amount in the other system: "/7oz", "(8 oz)", "or 200g"
  s = s.replace(new RegExp(`^\\s*(?:/|\\(|or\\s|,)?\\s*(?:about |approx\\.? |~)?${N}\\s*(?:g|kg|oz|ounces?|lbs?|pounds?|ml|l|grams?|cups?|tbsp|tsp|floz)\\b\\.?\\s*\\)?`, "i"), (x) => u ? "" : x);
  s = s.replace(/^\s*(of|de)\s+/i, "").replace(/^\s*[-,/]\s*/, "").trim();
  return {q: q != null && isFinite(q) && q > 0 ? q : null, q2, u, rest: s};
}

const NICE = [[0, ""], [1/8, "⅛"], [1/4, "¼"], [1/3, "⅓"], [3/8, "⅜"], [1/2, "½"], [5/8, "⅝"], [2/3, "⅔"], [3/4, "¾"], [7/8, "⅞"], [1, ""]];
export function frac(n){
  if (n == null || !isFinite(n)) return "";
  if (n >= 20) return String(Math.round(n));
  let w = Math.floor(n + 1e-9), r = n - w, best = NICE[0];
  for (const x of NICE) if (Math.abs(x[0] - r) < Math.abs(best[0] - r)) best = x;
  if (n >= 6 && ![1/2].includes(best[0])) best = r < .25 ? NICE[0] : r > .75 ? NICE[10] : NICE[5];
  if (best[0] === 1){ w++; best = NICE[0]; }
  if (!w && !best[1]) return n < 1/16 ? "a little" : "⅛";
  return (w ? String(w) : "") + best[1];
}
export function dec(n){
  if (n >= 1000) return String(Math.round(n / 10) * 10);
  if (n >= 100) return String(Math.round(n / 5) * 5);
  if (n >= 10) return String(Math.round(n));
  return String(Math.round(n * 10) / 10);
}
const PL = {box: "boxes", bunch: "bunches", loaf: "loaves", leaf: "leaves", pinch: "pinches", dash: "dashes", splash: "splashes"};
export function unitWord(u, n){ return !u ? "" : (COUNTS[u] !== undefined || UNITS[u]?.vague || u === "cup" || u === "drop") && n > 1 ? (PL[u] || u + "s") : u; }

/** amount as text. Metric gets decimals, everything else gets kitchen fractions. */
export function fmt(q, u, q2){
  if (q == null) return "";
  const f = UNITS[u] && UNITS[u].sys === "metric" ? dec : frac;
  if (u === "oz" && q >= 3 && !q2) q = Math.round(q * 2) / 2;
  const top = q2 || q;
  return `${f(q)}${q2 ? "–" + f(q2) : ""}${u ? " " + unitWord(u, top) : ""}`;
}
export const toBase = (q, u) => UNITS[u] ? {t: UNITS[u].t, v: q * UNITS[u].f} : null;

function pickVolUS(ml){
  if (ml < 14) return "tsp"; if (ml < 55) return "tbsp"; if (ml < 950) return "cup"; return ml < 3700 ? "qt" : "gal";
}
/** Re-express an amount. sys: "asis" | "us" | "metric". d = grams per ml of this food (or 0 when unknown), wet = pourable. */
export function convert(q, u, sys, d = 0, wet = false){
  const U = UNITS[u];
  if (q == null || !U || U.vague || sys === "asis") return {q, u};
  if (sys === "metric"){
    if (U.t === "mass"){ const g = q * U.f; return g >= 1000 ? {q: g/1000, u: "kg"} : {q: g, u: "g"}; }
    const ml = q * U.f;
    if (u === "tsp" || u === "tbsp") return {q, u};
    if (!wet && d) { const g = ml * d; return g >= 1000 ? {q: g/1000, u: "kg"} : {q: g, u: "g"}; }
    return ml >= 1000 ? {q: ml/1000, u: "l"} : {q: ml, u: "ml"};
  }
  if (U.t === "vol"){
    if (U.sys === "us" || u === "tsp" || u === "tbsp"){ return {q, u}; }
    const ml = q * U.f, k = pickVolUS(ml); return {q: ml / UNITS[k].f, u: k};
  }
  const g = q * U.f;
  if (U.sys === "us") return {q, u};
  if (d){ const ml = g / d, k = pickVolUS(ml); return {q: ml / UNITS[k].f, u: k}; }
  return g >= 340 ? {q: g / 453.592, u: "lb"} : {q: g / 28.3495, u: "oz"};
}
/** After scaling, move to the unit a cook would reach for: 6 tsp -> 2 tbsp, 8 tbsp -> ½ cup. */
export function tidy(q, u){
  if (q == null) return {q, u};
  if (u === "tsp" && q >= 3) return tidy(q / 3, "tbsp");
  if (u === "tbsp" && q < .5) return {q: q * 3, u: "tsp"};
  if (u === "tbsp" && q >= 4) return {q: q / 16, u: "cup"};
  if (u === "cup" && q < .24) return tidy(q * 16, "tbsp");
  if (u === "g" && q >= 1000) return {q: q / 1000, u: "kg"};
  if (u === "kg" && q < 1) return {q: q * 1000, u: "g"};
  if (u === "ml" && q >= 1000) return {q: q / 1000, u: "l"};
  if (u === "l" && q < 1) return {q: q * 1000, u: "ml"};
  if (u === "oz" && q >= 16) return {q: q / 16, u: "lb"};
  if (u === "lb" && q < .5) return {q: q * 16, u: "oz"};
  return {q, u};
}
const c2f = (c) => Math.round((c * 9/5 + 32) / 5) * 5, f2c = (f) => Math.round((f - 32) * 5/9 / 5) * 5;
/** Rewrites oven and pan temperatures in recipe text for the chosen system, leaving text that already has both. */
export function temps(text, sys){
  if (sys === "asis") return text;
  const both = /\d{2,3}\s*°?\s*C[^.\d]{0,12}\d{3}\s*°?\s*F|\d{3}\s*°?\s*F[^.\d]{0,12}\d{2,3}\s*°?\s*C/i;
  if (both.test(text)) return text;
  if (sys === "us") return text.replace(/(\d{2,3})\s*(?:°|º|degrees)?\s*C(?:elsius)?\b(?!\w)/g, (m, c) => +c >= 50 && +c <= 300 ? `${c2f(+c)}°F` : m);
  return text.replace(/(\d{3})\s*(?:°|º|degrees)?\s*F(?:ahrenheit)?\b(?!\w)/g, (m, f) => +f >= 120 && +f <= 575 ? `${f2c(+f)}°C` : m);
}
