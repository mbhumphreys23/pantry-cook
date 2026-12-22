import {S, change, ymd, addDays, fromYmd, addShop, logFood, uid, takeSome, useUp} from "./store.js";
import {h, icon, plate, sheet, toast, stepper, seg, field, empty, plural, mins, list, buzz, confirm, dt, awake, toggle} from "./ui.js";
import {R, get, match, search, FILTERS, KINDS, amount, check, per, servesOf, baseServes, guessed, SOURCE, canMake, needs, usage, readRecipe, makeRecipe, syncMine, photoOf, lastCooked} from "./cookbook.js";
import {food, isStaple, isAlways} from "./foods.js";
import {temps} from "./units.js"; import {keyOf, display, fmtQty, foodOf} from "./names.js";
import {put, del, shrink} from "./photos.js"; import {startTimer} from "./timers.js";
import {go} from "./app.js"; import {pickMeal, planSheet} from "./v-plan.js";

export const lower = (s) => s.toLowerCase();
export function status(r){ const m = match().get(r.i); if (!m || !Object.keys(S.items).length) return null;
  if (!m.miss.length) return m.have ? h("span.st.ok", "You have everything") : null; const n = m.miss.map(l => lower(l[0]));
  return h("span.st", {class: n.length <= 2 ? "amb" : "muted"}, n.length <= 2 ? `Need ${list(n)}` : `Have ${m.have} of ${m.total}`); }
export const meta = (r) => [per(r) && `${Math.round(per(r)[0])} kcal`, r.t && mins(r.t).replace("about ", "")].filter(Boolean).join(", ");
export const dishRow = (r, onclick, end) => h(onclick ? "button.dish" : "a.dish", onclick ? {onclick: () => onclick(r)} : {href: "#r/" + r.i}, plate(r, 78), h("span.t", h("b", r.n), h("small", meta(r)), status(r)), end || (S.favs[r.i] ? icon("heart", "sm fill warn") : null));
export const rail = (rs, onclick) => h("div.rail", rs.map(r => h("a.pt", {href: "#r/" + r.i, onclick: onclick && ((e) => { e.preventDefault(); onclick(r); })}, plate(r, 108), h("b", r.n), h("small", meta(r)))));

/* ---- browse ---- */
export const Q = {q: "", kind: "", area: "", flags: [], sort: "fit"}; let limit = 24, obs;
export function results(state, onpick, resetLimit){
  const box = h("div"), rs = search(state); if (resetLimit) limit = 24; let n = Math.min(limit, rs.length);
  const ul = h("div.rows"), more = h("div", {style: "height:1px"}); ul.append(...rs.slice(0, n).map(r => dishRow(r, onpick)));
  obs && obs.disconnect(); obs = new IntersectionObserver((e) => { if (!e[0].isIntersecting || n >= rs.length) return; ul.append(...rs.slice(n, n + 24).map(r => dishRow(r, onpick))); n += 24; limit = n; }, {rootMargin: "800px"}); obs.observe(more);
  box.append(h("p.muted", {style: "margin:.9rem 0 .1rem"}, plural(rs.length, "recipe"), state.sort === "fit" && Object.keys(S.items).length ? ", closest to your pantry first" : ""), rs.length ? ul : empty("No recipes match", "Try fewer words, or take off a filter.", h("button.btn.quiet", {onclick: () => { Object.assign(state, {q: "", kind: "", area: "", flags: []}); go.render(); }}, "Clear search and filters")), more); return box;
}
export function filterSheet(state, done){
  const areas = [...new Set(R.map(r => r.a).filter(Boolean))].sort();
  sheet("Filter recipes", (s) => [h("div.chips.wrap", FILTERS.map(([id, t]) => h("button.chip", {"aria-pressed": String(state.flags.includes(id)), onclick: () => { state.flags = state.flags.includes(id) ? state.flags.filter(x => x !== id) : [...state.flags, id]; s.refresh(); }}, t))),
    h("div.grid2", field("Cuisine", h("select", {value: state.area, onchange: (e) => { state.area = e.target.value; s.refresh(); }}, h("option", {value: ""}, "Any"), areas.map(a => h("option", {value: a}, a)))),
      field("Sort by", h("select", {value: state.sort, onchange: (e) => { state.sort = e.target.value; }}, [["fit", "Best match"], ["quick", "Quickest"], ["kcal", "Fewest calories"], ["protein", "Most protein"], ["name", "Name"]].map(([v, t]) => h("option", {value: v}, t))))),
    h("div.foot", h("button.btn.quiet", {onclick: () => { Object.assign(state, {area: "", flags: [], sort: "fit"}); s.refresh(); }}, "Clear"), h("button.btn", {onclick: () => { s.close(); done(); }}, `Show ${plural(search(state).length, "recipe")}`))]);
}
export function finder(state, redraw){
  let t; const n = state.flags.length + (state.area ? 1 : 0) + (state.sort !== "fit" ? 1 : 0);
  return [h("div.addbar", h("input.inp", {id: "q", type: "search", value: state.q, placeholder: `Search ${R.length.toLocaleString()} recipes`, "aria-label": "Search recipes by dish or ingredient", oninput: (e) => { state.q = e.target.value; clearTimeout(t); t = setTimeout(redraw, 160); }}), h("button.btn.quiet", {onclick: () => filterSheet(state, () => go.render()), "aria-label": `Filters${n ? `, ${n} on` : ""}`}, icon("gear", "sm"), n ? String(n) : "Filter")),
    h("div.chips", {style: "margin-top:.6rem"}, [["", "All"], ...KINDS].map(([k, t]) => h("button.chip", {"aria-pressed": String(state.kind === k), onclick: () => { state.kind = state.kind === k ? "" : k; go.render(); }}, t)))];
}
export function recipesView(params){
  if (params.f){ Q.flags = [params.f]; Q.q = ""; Q.kind = ""; history.replaceState(history.state, "", "#recipes"); }
  const plain = !Q.q && !Q.kind && !Q.area && !Q.flags.length && Q.sort === "fit", has = Object.keys(S.items).length;
  const out = h("div"), draw = (reset) => out.replaceChildren(results(Q, null, reset));
  const ready = plain && has ? canMake().slice(0, 14) : [], favs = plain ? Object.entries(S.favs).sort((a, b) => b[1] - a[1]).map(([i]) => get(i)).filter(Boolean).slice(0, 14) : [];
  draw();
  return [h("header.head", h("h1", "Recipes"), h("button.btn.small.line", {onclick: () => editRecipe()}, icon("plus", "sm"), "Add mine")), finder(Q, () => draw(true)),
    ready.length > 0 && h("section.sec", h("header", h("h2", "You can make these now"), h("button.link", {onclick: () => { Q.flags = ["ready"]; go.render(); }}, "See all")), rail(ready)),
    favs.length > 0 && h("section.sec", h("header", h("h2", "Saved")), rail(favs)), plain && (ready.length || favs.length) ? h("section.sec", h("h2", "Everything"), out) : out];
}
/* ---- one recipe ---- */
const want = new Map();
export const servingsFor = (r) => want.get(r.i) || S.set.serves || baseServes(r);
const TIME = /(\d+(?:\.\d+)?|half an|an|one|two|three)(?:\s*(?:-|–|to)\s*(\d+))?(\s*|-)(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;
export function timed(text, label){
  const out = []; let i = 0;
  for (const m of text.matchAll(TIME)){ const w = m[1].toLowerCase(), v = {"half an": .5, an: 1, one: 1, two: 2, three: 3}[w] ?? +w, sec = v * (/^h/i.test(m[4]) ? 3600 : /^m/i.test(m[4]) ? 60 : 1); if (!(sec >= 20) || sec > 43200) continue;
    out.push(text.slice(i, m.index), h("button.tm", {onclick: () => startTimer(sec, label), "aria-label": `Start a ${m[0]} timer`}, m[0])); i = m.index + m[0].length; }
  out.push(text.slice(i)); return out;
}
export function missingSheet(rs){   // rs: [{r, k}]
  const all = needs(rs), rows = all.map(n => ({...n, on: (n.st === "miss" || n.st === "low") && !n.opt && !S.shop[keyOf(n.name)]})).sort((a, b) => b.on - a.on); const lead = rows.some(r => r.on); rows.forEach(r => { r.first = r.on || !lead || r.st === "swap" || r.st === "low" || (r.st === "miss" && !S.shop[keyOf(r.name)]); });
  let all2 = false; const tag = {have: "In your pantry", low: "You have some, not enough", swap: "You have something close", basic: "Assumed on hand", miss: ""};
  sheet("Add to shopping list", (s) => { const n = rows.filter(r => r.on).length; return [h("p.muted", "Amounts already allow for what's in your pantry."),
    h("div.panel.rows", rows.filter(r => all2 || r.first).map(r => h("button.buy", {"aria-pressed": String(r.on), onclick: () => { r.on = !r.on; s.refresh(); }}, h("span.tick", {class: r.on ? "on" : ""}, icon("check")), h("span.t", h("b", display(r.name), r.qty ? ` ${fmtQty(r.qty)}` : ""), h("small", S.shop[keyOf(r.name)] ? "Already on your list" : tag[r.st] || (r.opt ? "Optional" : rs.length > 1 ? r.for.slice(0, 2).join(", ") : "")))))),
    !all2 && rows.some(r => !r.first) && h("button.link", {onclick: () => { all2 = true; s.refresh(); }}, `Show ${rows.filter(r => !r.first).length} you already have`),
    h("div.foot", h("button.btn", {disabled: !n, onclick: () => { const picks = rows.filter(r => r.on); let u; s.close(); const undos = picks.map(p => addShop([{key: keyOf(p.name), name: display(p.name), qty: p.qty}], p.for)); toast(`${plural(n, "item")} added to your list`, "Undo", () => undos.reverse().forEach(x => x())); }}, n ? `Add ${plural(n, "item")}` : "Nothing selected"))]; });
}
export function recipeView(id){
  const r = get(id); if (!r) return [h("header.head", h("button.ib", {"aria-label": "Back", onclick: () => history.back()}, icon("back"))), empty("That recipe isn't here", "It may have been deleted.", h("a.btn", {href: "#recipes"}, "Browse recipes"))];
  const base = baseServes(r), n = servingsFor(r), k = n / base, p = per(r), m = match().get(r.i), [srcName, srcUrl] = SOURCE[r.r];
  let group = null; const st = {have: ["check", "ok", "In your pantry"], basic: ["check", "muted", "Assumed on hand"], low: ["minus", "amb", "Not enough"], swap: ["swap", "amb", "Close match"], miss: ["x", "warn", "Missing"]};
  const ings = r.g.map(l => { const c = check(l, k), a = amount(l, k), out = []; if (l[6] && l[6] !== group){ group = l[6]; out.push(h("p.grp", group)); }
    const it = c.key && S.items[c.key], extra = c.st === "low" ? `You have ${fmtQty(it.qty)}` : c.st === "swap" ? `You have ${lower(it.name)}` : "", [ic, cl, lab] = st[c.st];
    out.push(h("button.ing", {onclick: () => ingSheet(l, k, c)}, h("span.am", a), h("span.nm", display(l[0]), l[3] && h("small", (l[1] == null && !a ? "" : "") + l[3]), extra && h("small.amb", extra)), h("span.mk", {class: cl}, icon(ic), h("span.sr", lab)))); return out; });
  const toBuy = m.miss.length + r.g.filter(l => check(l, k).st === "low").length, y = r.y && r.y.match(/(?:v=|be\/)([\w-]{6,})/);
  return [h("div.rtop", h("div.bar", h("button.ib", {"aria-label": "Back", onclick: () => history.length > 1 ? history.back() : go("#recipes")}, icon("back")), h("div", {style: "display:flex;gap:.5rem"},
        h("button.ib", {class: S.favs[r.i] ? "on" : "", "aria-pressed": String(!!S.favs[r.i]), "aria-label": "Save recipe", onclick: () => { const on = !S.favs[r.i]; change(["favs"], () => { on ? S.favs[r.i] = Date.now() : delete S.favs[r.i]; }); buzz(); toast(on ? "Saved" : "Removed from saved"); }}, icon("heart", S.favs[r.i] ? "fill" : "")),
        h("button.ib", {"aria-label": "More options", onclick: () => moreSheet(r, k)}, icon("more")))), plate(r, 264), h("h1", r.n), h("p.muted", [r.a, r.c].filter((x, i, a) => x && a.indexOf(x) === i).join(", ")), status(r)),
    h("div.facts", p && h("div", h("b", Math.round(p[0])), "kcal each"), p && h("div", h("b", Math.round(p[1]) + " g"), "protein"), r.t ? h("div", h("b", mins(Math.abs(r.t)).replace(" min", " m")), r.t < 0 ? "time, roughly" : "total time") : null, h("div", h("b", r.g.length), "ingredients")),
    r.d && h("p", {style: "margin-top:1rem"}, r.d),
    h("section.sec", h("header", h("h2", "Ingredients"), stepper(n, {min: 1, max: 60, label: "servings", fmt: (v) => String(v), on: (v) => { want.set(r.i, v); clearTimeout(recipeView.t); recipeView.t = setTimeout(go.render, 250); }})),
      h("div.bar2", h("small", `Amounts for ${plural(n, "serving")}. ${guessed(r) ? `The full recipe feeds about ${base}, our estimate. ` : `The full recipe feeds ${base}. `}`, h("button.link", {style: "min-height:0;font-size:.84rem", onclick: () => servesSheet(r)}, "Change"))),
      h("div", {style: "margin:.7rem 0"}, seg([["us", "US cups"], ["metric", "Metric"], ["asis", "As written"]], S.set.units, (v) => { change(["set"], () => { S.set.units = v; }); }, "Units")),
      h("div.rows.panel", ings)),
    h("section.sec", h("header", h("h2", "Method"), y && h("a.link", {href: `https://www.youtube.com/watch?v=${y[1]}`, target: "_blank", rel: "noopener"}, "Watch video")), h("ol.steps", r.s.map((t, i) => h("li", h("p", timed(temps(t, S.set.units), `${r.n}, step ${i + 1}`))))), r.x && h("p.note", r.x)),
    h("section.sec", h("h2", "Your notes"), h("div.bar2", {style: "margin:.3rem 0"}, stars(r), lastCooked(r.i) ? h("small", `Last cooked ${dt(new Date(lastCooked(r.i)), "date")}`) : null), h("label.field", h("span.sr", "Notes"), h("textarea", {placeholder: "What you'd change next time", value: S.notes[r.i] || "", onchange: (e) => { change(["notes"], () => { const v = e.target.value.trim(); v ? S.notes[r.i] = v : delete S.notes[r.i]; }); }}))),
    p && h("section.sec", h("h2", "Nutrition per serving"), h("table", h("tbody", [["Calories", p[0], ""], ["Protein", p[1], " g"], ["Carbs", p[2], " g"], ["  of which sugar", p[5], " g"], ["Fiber", p[4], " g"], ["Fat", p[3], " g"], ["Sodium", p[6], " mg"]].map(([a, v, u]) => h("tr", {class: a[0] === " " ? "sub" : ""}, h("td", a.trim()), h("td", Math.round(v).toLocaleString() + u))))), h("p.muted", {style: "margin-top:.5rem;font-size:.86rem"}, `Worked out from USDA food data and the ingredient list, so treat it as an estimate.`)),
    h("p.muted", {style: "margin-top:1.6rem;font-size:.88rem"}, "Recipe from ", srcUrl(r) ? h("a", {href: srcUrl(r), target: "_blank", rel: "noopener"}, srcName) : srcName, r.r === "w" ? ", CC BY-SA 4.0" : "", "."),
    h("div.dock", h("div", h("button.btn.quiet", {onclick: () => planSheet(r, n)}, icon("plan", "sm"), "Plan"), toBuy > 0 && h("button.btn.quiet", {onclick: () => missingSheet([{r, k}])}, icon("shop", "sm"), `Buy ${toBuy}`), h("button.btn", {onclick: () => go(`#cook/${r.i}`)}, icon("flame", "sm"), "Cook")))];
}
export const stars = (r, on) => h("div.stars", {role: "group", "aria-label": "Your rating"}, [1, 2, 3, 4, 5].map(i => h("button", {class: (S.ratings[r.i] || 0) >= i ? "on" : "", "aria-label": plural(i, "star"), onclick: () => { change(["ratings"], () => { S.ratings[r.i] === i ? delete S.ratings[r.i] : S.ratings[r.i] = i; }); buzz(); on && on(); }}, icon("star"))));
function servesSheet(r){ let v = baseServes(r); sheet("How many does it feed?", (s) => [h("p.muted", "The amounts as written feed this many. Calories per serving follow from it."), stepper(v, {label: "servings", on: (x) => { v = x; }}), h("button.btn.wide", {onclick: () => { s.close(); change(["servings"], () => { v === servesOf(r) && r.sv > 0 ? delete S.servings[r.i] : S.servings[r.i] = v; }); }}, "Save")]); }
const SUBS = {buttermilk: "1 cup milk plus 1 tbsp lemon juice or vinegar, rested 5 minutes", egg: "For baking: ¼ cup applesauce, or 1 tbsp ground flax with 3 tbsp water", butter: "¾ the amount of oil in baking, or margarine one for one", "sour cream": "Plain Greek yogurt, one for one", yogurt: "Sour cream, or buttermilk in batters", cream: "¾ cup milk plus ¼ cup melted butter per cup. It won't whip", "half and half": "Equal parts milk and cream", milk: "Any plant milk, or half evaporated milk and half water", "baking powder": "¼ tsp baking soda plus ½ tsp vinegar or lemon juice per tsp", "baking soda": "3 times the amount of baking powder, and skip some salt", "brown sugar": "1 cup white sugar plus 1 tbsp molasses or maple syrup", honey: "Maple syrup, or 1¼ cups sugar plus ¼ cup water per cup", cornstarch: "2 tbsp flour for each tbsp of cornstarch", flour: "To thicken: half as much cornstarch", breadcrumb: "Crushed crackers, oats or cornflakes", "soy sauce": "Worcestershire with a pinch of salt, or 1:1 tamari", "fish sauce": "Soy sauce with a squeeze of lime", "white wine": "Broth with a splash of vinegar or lemon", "red wine": "Beef broth with a splash of vinegar", vinegar: "Lemon or lime juice, one for one", "lemon juice": "Half as much vinegar, or lime juice", lemon: "Lime, or half as much vinegar for the juice", lime: "Lemon, one for one", garlic: "⅛ tsp garlic powder per clove", onion: "1 tbsp onion powder per onion, or shallots or leeks", shallot: "Onion with a little garlic", "green onion": "Chives, or a little finely sliced onion", "tomato paste": "3 times as much tomato sauce, boiled down", "tomato sauce": "Half tomato paste, half water", "canned tomato": "Fresh tomatoes, cooked 10 minutes longer", "chicken broth": "Bouillon and water, or vegetable broth", "beef broth": "Chicken broth with a dash of soy sauce", broth: "Bouillon and water", "heavy cream": "Coconut milk", "coconut milk": "Cream or evaporated milk", ricotta: "Cottage cheese, drained and mashed", "cream cheese": "Strained Greek yogurt, or mascarpone", mozzarella: "Monterey Jack or provolone", parmesan: "Pecorino, or any hard aged cheese", feta: "Goat cheese, or drained ricotta with salt", mayonnaise: "Greek yogurt with a little mustard", mustard: "1 tsp mustard powder plus 2 tsp vinegar per tbsp", "worcestershire sauce": "Soy sauce plus a pinch of sugar and vinegar", ginger: "¼ tsp ground ginger per tbsp fresh", cilantro: "Parsley with a squeeze of lime", basil: "One third the amount dried, or oregano", parsley: "One third the amount dried, or cilantro", chili: "½ tsp red pepper flakes each", "ground beef": "Ground turkey or pork, or lentils", "ground pork": "Ground chicken or turkey", bacon: "Smoked ham, or 1 tsp smoked paprika for the flavor", "olive oil": "Any cooking oil", yeast: "Same weight active dry for instant, plus 10 minutes to foam", chocolate: "3 tbsp cocoa plus 1 tbsp butter per oz", "bread": "Tortillas or rolls", rice: "Couscous, quinoa or cauliflower rice", "vanilla": "Maple syrup, or a drop of almond extract"};
function ingSheet(l, k, c){
  const f = food(l[4]), key = keyOf(f ? f.n : l[0]), nm = display(l[0]), n = needs([{r: {n: "", g: [l]}, k}])[0]; const alts = f && SUBS[f.n];
  sheet(nm, (s) => [h("table", h("tbody", [["US cups", amount(l, k, "us")], ["Metric", amount(l, k, "metric")], ["As written", amount(l, k, "asis")]].filter(x => x[1]).map(([a, b]) => h("tr", h("td", a), h("td", b))))), l[3] && h("p.muted", display(l[3])),
    alts && h("div", h("h3", "If you don't have it"), h("p", alts, ".")),
    h("div.btns", {style: "margin:0"}, h("button.btn", {onclick: () => { s.close(); toast(`${nm} added to your list`, "Undo", addShop([{key: keyOf(l[0]), name: nm, qty: n && n.qty}])); }}, "Add to shopping list"), c.st === "miss" && h("button.btn.quiet", {onclick: async () => { s.close(); const {commit} = await import("./v-pantry.js"); commit([{key: keyOf(l[0]), name: nm, qty: null}]); }}, "I have this"))]);
}
export const asText = (r, k) => `${r.n}\n\nServes ${Math.round(baseServes(r) * k)}\n\n${r.g.map(l => "- " + [amount(l, k), l[0], l[3] && `(${l[3]})`].filter(Boolean).join(" ")).join("\n")}\n\n${r.s.map((t, i) => `${i + 1}. ${temps(t, S.set.units)}`).join("\n")}`;
function moreSheet(r, k){ sheet(r.n, (s) => h("div.panel.rows",
  row2("shop", "Add ingredients to shopping list", () => { s.close(); setTimeout(() => missingSheet([{r, k}]), 60); }), row2("scale", "Log a serving to today", () => { s.close(); logSheet(r); }),
  row2("share", "Share or copy as text", async () => { const t = asText(r, k); try { if (navigator.share) await navigator.share({title: r.n, text: t}); else { await navigator.clipboard.writeText(t); toast("Recipe copied"); } } catch {} }),
  row2("edit", r.r === "me" ? "Edit recipe" : "Make my own version", () => { s.close(); setTimeout(() => editRecipe(r), 60); }), r.r === "me" && row2("trash", "Delete recipe", () => { s.close(); setTimeout(() => confirm("Delete this recipe?", `${r.n} will be removed from ${S.house ? "both your phones" : "this phone"}.`, "Delete recipe", () => { change(["mine"], () => { delete S.mine[r.i]; }); del(r.i); syncMine(); go("#recipes"); }), 260); }))); }
const row2 = (ic, t, fn) => h("button.row", {onclick: fn}, icon(ic), h("span.row-t", h("b", t)));
export function logSheet(r, day = ymd(), slot){
  let n = 1, sl = slot || slotNow(); const p = per(r);
  sheet("Log what you ate", (s) => [h("div.prod", plate(r, 64), h("h3", r.n)), p ? null : h("p.note", "This recipe has no calorie estimate, so it will be logged as 0 kcal."), h("div.bar2", h("b", "Servings"), stepper(n, {min: .25, max: 12, step: .25, label: "servings", fmt: (v) => String(v), on: (v) => { n = v; }})), seg(S.set.slots.map(x => [x, x]), sl, (v) => { sl = v; s.refresh(); }, "Meal"),
    h("button.btn.wide", {onclick: () => { s.close(); toast(`Logged ${p ? Math.round(p[0] * n) + " kcal" : r.n}`, "Undo", logFood(day, {slot: sl, name: r.n, r: r.i, a: plural(n, "serving"), n: (p || [0, 0, 0, 0, 0, 0, 0]).map(v => Math.round(v * n * 10) / 10)})); }}, "Log it")]);
}
export const slotNow = () => { const t = new Date().getHours(), s = S.set.slots; return t < 10.5 ? s[0] : t < 15 ? s[1] : t < 21 ? s[2] : s[3]; };

/* ---- write or paste your own ---- */
export function editRecipe(r){
  const own = r && r.r === "me" && !r.isNew, txt = (l) => [amount(l, 1, "asis"), l[0]].filter(Boolean).join(" ") + (l[3] ? `, ${l[3]}` : "");
  const d = r ? {n: own || r.isNew ? r.n : `${r.n}, my way`, ing: r.raw ? r.raw : r.g.map(txt), s: r.s, sv: baseServes(r), t: Math.abs(r.t), k: r.k, x: r.x || ""} : {n: "", ing: [], s: [], sv: 4, t: 0, k: "main", x: ""}; let photo = own && r.p === "own" ? "keep" : "", paste = "";
  sheet(own ? "Edit recipe" : "Add a recipe", (s) => { const F = {}; const grab = () => { d.n = F.n.value.trim(); d.ing = F.i.value.split("\n").map(x => x.trim()).filter(Boolean); d.s = F.s.value.split("\n").map(x => x.trim()).filter(Boolean); d.t = +F.t.value || 0; d.k = F.k.value; };
    return [!r && h("details.panel.pad", h("summary", {style: "font-weight:700;min-height:32px"}, "Paste a recipe to fill this in"), h("div.form", {style: "margin-top:.7rem"}, h("p.muted", "Copy a recipe from a website, message or note and paste all of it. The title, ingredients and steps are sorted out for you."), h("label.field", h("span.sr", "Recipe text"), F.p = h("textarea", {value: paste})), h("button.btn.quiet", {onclick: () => { const o = readRecipe(paste = F.p.value); if (!o.ing.length){ toast("Couldn't find ingredients in that. Try including the Ingredients heading."); return; } Object.assign(d, {n: o.n || d.n, ing: o.ing, s: o.s, sv: o.sv || d.sv, t: o.t || d.t}); paste = ""; s.refresh(); toast(`Found ${plural(o.ing.length, "ingredient")} and ${plural(o.s.length, "step")}`); }}, "Fill in from text"))),
      h("div.form", field("Name", F.n = h("input", {value: d.n})), h("div.grid2", h("div.field", h("span", "Serves"), stepper(d.sv, {label: "servings", on: (v) => { d.sv = v; }})), field("Minutes", F.t = h("input", {type: "number", inputmode: "numeric", value: d.t || ""}))),
      field("Kind", F.k = h("select", {value: d.k}, KINDS.map(([v, t]) => h("option", {value: v}, t)))), field("Ingredients, one per line", F.i = h("textarea", {rows: 8, value: d.ing.join("\n"), placeholder: "1 lb ground beef\n2 cups cooked rice\n1 can black beans, drained"})), field("Steps, one per line", F.s = h("textarea", {rows: 8, value: d.s.join("\n")})),
      field("Photo", h("input", {type: "file", accept: "image/*", onchange: async (e) => { const f = e.target.files[0]; if (f) try { photo = await shrink(f); toast("Photo ready"); } catch { toast("That picture couldn't be opened"); } }}))),
      h("div.foot", h("button.btn", {onclick: async () => { grab(); if (!d.n || !d.ing.length){ toast(d.n ? "Add at least one ingredient" : "Give the recipe a name"); return; } const rec = makeRecipe({...d, p: photo ? "own" : ""}, own ? r.i : null); if (photo && photo !== "keep") try { await put(rec.i, photo); } catch { delete rec.p; toast("The photo didn't fit on this phone"); } if (rec.p){ const v = photo === "keep" ? r.pv : uid(); if (v){ rec.pv = v; if (photo !== "keep") S.pics[rec.i] = v; } } change(["mine"], () => { S.mine[rec.i] = rec; }); syncMine(); go(`#r/${rec.i}`); toast("Recipe saved"); }}, "Save recipe"))]; });
}
/** text shared from another app */
export function importText(t){ const o = readRecipe(t); if (o.ing.length){ editRecipe({i: "", n: o.n, r: "me", raw: o.ing, g: [], s: o.s, sv: o.sv || 4, t: o.t, k: "main", isNew: true}); return; }
  sheet("Add this recipe", (s) => [h("p", /^https?:\S+$/m.test(t) ? "Only the link came through, and Pantry Cook can't open websites by itself. In your browser, select the ingredients and steps, then share or copy that text." : "There weren't any ingredients in what was shared."), h("button.btn", {onclick: () => { s.close(); setTimeout(() => editRecipe(), 60); }}, "Type or paste it in")]); }
/* ---- cook mode ---- */
export function cookView(id){
  const r = get(id); if (!r) return recipeView(id); const n = servingsFor(r), k = n / baseServes(r), root = h("div.cook.gran"); let i = -1;
  const using = (t) => { const s = " " + t.toLowerCase().replace(/[^a-z]+/g, " ") + " "; return r.g.filter(l => { const w = lower(l[0]).split(/\s+/).pop().replace(/(es|s)$/, ""); return w.length > 2 && new RegExp(`\\b${w.replace(/[^a-z]/g, "")}`).test(s); }).slice(0, 8); };
  const draw = () => { const st = i < 0; root.replaceChildren(h("div.top", h("button.ib", {"aria-label": "Stop cooking", onclick: () => { awake(false); history.back(); }}, icon("x")), h("p", r.n), h("small", {style: "color:#cfdcf7"}, st ? plural(n, "serving") : `${i + 1} of ${r.s.length}`)), h("div.prog", {"aria-hidden": "true"}, r.s.map((_, j) => h("i", {class: j <= i ? "on" : ""}))),
      h("div.now", st ? [h("h1", "Get these out"), h("div.need", r.g.map(l => h("span", [amount(l, k), lower(l[0])].filter(Boolean).join(" "))))] : [h("p", timed(temps(r.s[i], S.set.units), `Step ${i + 1}`)), h("div.need", using(r.s[i]).map(l => h("span", [amount(l, k), lower(l[0])].filter(Boolean).join(" "))))]),
      h("div.cfoot", !st && h("button.btn.line", {"aria-label": "Previous step", onclick: () => { i--; draw(); }}, icon("back")), i < r.s.length - 1 ? h("button.btn", {onclick: () => { i++; draw(); }}, st ? "Start" : "Next step") : h("button.btn", {onclick: () => finish(r, n)}, "Finished"))); };
  let x0 = 0, y0 = 0; root.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, {passive: true}); root.addEventListener("touchend", (e) => { const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) < 70 || Math.abs(dy) > 60) return; if (dx < 0 && i < r.s.length - 1) i++; else if (dx > 0 && i >= 0) i--; draw(); });
  draw(); awake(true); return [root];
}
export function finish(r, n){
  const k = n / baseServes(r), use = usage(r, k).filter(u => foodOf(S.items[u.key])?.s !== "spice").map(u => ({...u, on: true, mode: u.left == null ? "some" : u.left > 0 ? "some" : "all"})), p = per(r); let log = !!p && S.set.track, ate = 1, left = Math.max(0, n - (S.set.serves || 1)) >= 1;
  const spare = Math.max(0, n - (S.set.serves || 1));
  sheet("Nice work", (s) => [h("div.bar2", h("b", "How was it?"), stars(r, s.refresh)),
    p && h("div.panel", toggle("Log it to today", log, (v) => { log = v; s.refresh(); }, `${Math.round(p[0] * ate)} kcal`), log && h("div.bar2", {style: "padding:.3rem 0 .8rem"}, h("span", "You ate"), stepper(ate, {min: .5, max: 10, step: .5, label: "servings eaten", on: (v) => { ate = v; s.refresh(); }}))),
    spare >= 1 && h("div.panel", toggle("Save leftovers to the fridge", left, (v) => { left = v; }, `${plural(spare, "serving")}, good for about 4 days`)),
    use.length ? h("div", h("h3", "Take off the shelves"), h("p.muted", {style: "margin-bottom:.4rem"}, "Untick anything you didn't use up this way."), h("div.panel.rows", use.map(u => h("button.buy", {"aria-pressed": String(u.on), onclick: () => { u.on = !u.on; s.refresh(); }}, h("span.tick", {class: u.on ? "on" : ""}, icon("check")), h("span.t", h("b", u.name), h("small", u.left == null ? "Not sure how much this took, so it stays on the shelf" : u.left > 0 ? `${fmtQty(u.qty)} down to ${fmtQty({n: u.left, unit: u.qty.unit})}` : "Used up")))))) : null,
    h("div.foot", h("button.btn", {onclick: () => { change(["items", "cooked", "diary", "plan"], () => {
      for (const u of use) if (u.on && u.left != null && S.items[u.key]) u.left > 0 ? S.items[u.key].qty = {n: u.left, unit: u.qty.unit} : delete S.items[u.key];
      S.cooked.push({r: r.i, n, t: Date.now()}); S.cooked = S.cooked.slice(-500);
      if (left && spare >= 1) S.items[keyOf(`Leftover ${r.n}`)] = {name: `Leftover ${r.n}`, added: Date.now(), qty: {n: spare, unit: ""}, exp: addDays(ymd(), 4), loc: "fridge", fd: "-", r: r.i};
      const pl = (S.plan[ymd()] || []).find(e => e.r === r.i && !e.done); if (pl){ pl.done = true; if (S.house) pl.by = S.house.uid; if (log) pl.logged = true; }
      if (log && p) (S.diary[ymd()] ||= []).push({id: uid(), t: Date.now(), slot: slotNow(), name: r.n, r: r.i, a: plural(ate, "serving"), n: p.map(v => Math.round(v * ate * 10) / 10), ...(pl ? {pl: pl.id} : {})}); }); awake(false); go("#today"); toast("Pantry updated"); }}, "Save and finish"))]);
}
