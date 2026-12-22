import {S, addEntries, useBy, useSoon, placeOf, PLACES, useUp, takeSome, renameItem, regulars, addShop, lastQty, ymd, fromYmd, addDays, replaceAll, change, DAY} from "./store.js";
import {h, icon, sheet, toast, stepper, seg, field, empty, plural, dt, buzz} from "./ui.js";
import {parseEntry, fmtQty, foodOf, itemAisle, UNIT_LIST, Q_UNITS, round2, keyOf, itemName, parseForm} from "./names.js";
import {AISLES, FOODS, food, findFood} from "./foods.js";
import {match, get, search} from "./cookbook.js";
import {openScanner} from "./scan.js";
import {go} from "./app.js"; import {micButton} from "./voice.js";

let place = "all"; export let fresh = new Set();
export const lateText = (by) => { const d = by.days; if (by.est) return d < 0 ? "check it" : d === 0 ? "about today" : `about ${d} d`; return d < 0 ? `${-d} d past` : d === 0 ? "today" : d === 1 ? "tomorrow" : `${d} d`; };
export function tape(key, it, on, showDate){
  const by = useBy(it), q = fmtQty(it.qty), late = by && (by.est ? by.life <= 30 && by.days <= 2 : by.days <= 5);
  return h("button.tape", {class: `a-${itemAisle(it)}${fresh.has(key) ? " new" : ""}`, onclick: on, "aria-label": `${it.name}${q ? ", " + q : ""}${late ? ", " + lateText(by) : ""}`}, h("span", it.name), q && h("span.q", q), (late || showDate) && by && h("span.d", lateText(by)));
}
/* ---- adding ---- */
export function commit(entries, quiet){
  const {added, undo} = addEntries(entries); fresh = new Set(added); setTimeout(() => { fresh = new Set(); }, 900);
  if (added.length && !quiet) toast(added.length === 1 ? `${S.items[added[0]].name} added` : `${added.length} items added`, "Undo", undo);
  buzz(); return added;
}
const unitInput = (v, on) => h("select", {"aria-label": "Unit", value: UNIT_LIST.includes(v) ? v : "", onchange: (e) => on(e.target.value)}, UNIT_LIST.map(u => h("option", {value: u}, u || "each")));
const dateChips = (get, set, f) => { const opts = [[3, "3 days"], [7, "1 week"], [14, "2 weeks"], [30, "1 month"]]; const box = h("div.chips.wrap"); const inp = h("input", {type: "date", value: get() || "", onchange: (e) => { set(e.target.value); draw(); }});
  const draw = () => { box.replaceChildren(...opts.map(([d, t]) => { const v = addDays(ymd(), d); return h("button.chip", {"aria-pressed": String(get() === v), onclick: () => { set(get() === v ? "" : v); inp.value = get() || ""; draw(); }}, t); })); }; draw();
  return h("div", {style: "display:grid;gap:.5rem"}, field("Use-by date", inp, f && f.l ? `Leave empty to go by the usual ${plural(f.l > 60 ? Math.round(f.l / 30) : f.l, f.l > 60 ? "month" : "day")}.` : null), box); };
/** "How much?" step before anything lands on a shelf */
export function askQty(entries, after){
  const rows = entries.filter(e => e.key).map(e => { const p = e.qty || lastQty(e.key); return {...e, n: p ? p.n : 1, unit: p ? p.unit : "", had: !e.qty && !!p}; });
  if (!rows.length) return;
  sheet(rows.length === 1 ? "How much are you adding?" : `How much of each?`, (s) => [
    h("div.rows.panel", rows.map((r, i) => h("div", {style: "padding:.8rem 0;display:grid;gap:.6rem"},
      h("div.bar2", h("h3", r.name), rows.length > 1 && h("button.ib", {"aria-label": `Don't add ${r.name}`, onclick: () => { rows.splice(i, 1); rows.length ? s.refresh() : s.close(); }}, icon("x"))),
      h("div.grid2", h("div.addbar", h("input.inp", {type: "number", min: 0, step: "any", inputmode: "decimal", value: r.n, "aria-label": `Amount of ${r.name}`, onfocus: (e) => e.target.select(), oninput: (e) => { r.n = parseFloat(e.target.value); }})), h("div.field", unitInput(r.unit, (v) => { r.unit = v; }))),
      r.had && h("small", `Same as last time: ${fmtQty({n: r.n, unit: r.unit})}`)))),
    h("div.foot", h("button.btn.quiet", {onclick: () => { s.close(); commit(rows.map(r => ({...r, qty: null}))); after && after(); }}, "Skip amounts"),
      h("button.btn", {onclick: () => { s.close(); commit(rows.map(r => ({...r, qty: r.n > 0 ? {n: round2(r.n), unit: r.unit} : null}))); after && after(); }}, rows.length === 1 ? "Add to pantry" : `Add ${rows.length} items`))]);
}
export function addTyped(text){
  const es = text.split(/[,;\n]/).map(s => s.trim()).filter(Boolean).map(s => parseEntry(s)).filter(e => e.key); if (!es.length) return;
  es.every(e => e.qty) ? commit(es) : askQty(es);
}
/* ---- one item ---- */
export function itemSheet(key){
  const it0 = S.items[key]; if (!it0) return;
  const d = {name: it0.name, n: it0.qty ? it0.qty.n : "", unit: it0.qty ? it0.qty.unit : "", exp: it0.exp || "", loc: placeOf(it0), fd: it0.fd || ""}, form0 = parseForm(it0.name).form; let form = form0;
  sheet(it0.name, (s) => { const f = d.fd ? food(d.fd) : findFood(d.name), by = useBy(it0), ids = [...match()].filter(([, m]) => m.uses.includes(key)).length;
    const uses = search({}).filter(r => r.k === "main" && match().get(r.i).uses.includes(key)).slice(0, 8);
    const save = () => { const base = parseForm(d.name).base, name = itemName(base, form); const undo = renameItem(key, name || it0.name, {qty: d.n > 0 ? {n: round2(+d.n), unit: d.unit} : null, exp: d.exp, loc: d.loc, fd: d.fd}); s.close(); toast("Changes saved", "Undo", undo); };
    return [
      by && h("p", {class: by.days < 0 ? "warn" : "muted"}, by.est ? (by.life > 60 ? "Keeps for months." : by.days < 0 ? "Past its usual shelf life. Check it before you use it." : `Usually good for about ${plural(by.days, "more day")}.`) : by.days < 0 ? `Use-by date was ${dt(fromYmd(by.date), "date")}.` : `Use by ${dt(fromYmd(by.date), "date")}.`),
      h("div.btns", {style: "margin:0"}, it0.qty && it0.qty.n > 1 && h("button.btn.small.line", {onclick: () => { s.close(); const u = takeSome(key, 1); toast(`Used 1${it0.qty.unit ? " " + it0.qty.unit : ""} of ${it0.name}`, "Undo", u); }}, `Use 1${it0.qty.unit ? " " + it0.qty.unit : ""}`),
        h("button.btn.small.line", {onclick: () => { s.close(); toast(`${it0.name} used up`, "Undo", useUp(key)); }}, "Used up"),
        h("button.btn.small.line", {onclick: () => { s.close(); toast(`${it0.name} thrown out`, "Undo", useUp(key, true)); }}, "Threw it out"),
        h("button.btn.small.line", {onclick: () => { toast(`${it0.name} is on your list`, "Undo", addShop([{key, name: it0.name, qty: lastQty(key), fd: it0.fd}])); }}, "Buy more")),
      h("div.panel.pad.form",
        field("Name", h("input", {value: d.name, oninput: (e) => { d.name = e.target.value; }})),
        h("div.grid2", field("Amount", h("input", {type: "number", min: 0, step: "any", inputmode: "decimal", value: d.n, oninput: (e) => { d.n = e.target.value; }})), field("Unit", unitInput(d.unit, (v) => { d.unit = v; }))),
        dateChips(() => d.exp, (v) => { d.exp = v; }, f),
        h("div.field", h("span", "Kept in"), seg(PLACES, d.loc, (v) => { d.loc = v; s.refresh(); }, "Kept in")),
        h("div.field", h("span", "Type"), seg([["", "Any"], ["fresh", "Fresh"], ["canned", "Canned"], ["frozen", "Frozen"]], form, (v) => { form = v; s.refresh(); }, "Type")),
        field("Counts as, in recipes", h("select", {value: d.fd || (f ? f.n : ""), onchange: (e) => { d.fd = e.target.value; }}, h("option", {value: ""}, "Not matched"), FOODS.map(x => x.n).sort().map(n => h("option", {value: n}, n)))),
        h("button.btn.wide", {onclick: save}, "Save changes")),
      uses.length ? h("section", h("h3", `Cook with it`), rail(uses)) : null];
  });
}
import {rail} from "./v-recipes.js";

export function pantryView(){
  const all = Object.entries(S.items), soon = useSoon(3);
  const inp = h("input", {id: "add", placeholder: "Eggs, 2 cans corn", "aria-label": "Add to pantry", autocomplete: "off", autocapitalize: "none", enterkeyhint: "done", list: "known"});
  const form = h("form.strip", {onsubmit: (e) => { e.preventDefault(); const v = inp.value; inp.value = ""; addTyped(v); }}, inp, micButton((t) => addTyped(t.join(","))), h("button.ib", {type: "submit", "aria-label": "Add"}, icon("plus")));
  const reg = regulars().filter(r => !S.items[r.key]).slice(0, 10);
  const shown = all.filter(([, it]) => place === "all" || placeOf(it) === place);
  const counts = Object.fromEntries(PLACES.map(([p]) => [p, all.filter(([, it]) => placeOf(it) === p).length]));
  const groups = AISLES.map(([id, label]) => [id, label, shown.filter(([, it]) => itemAisle(it) === id).sort((a, b) => a[1].name.localeCompare(b[1].name))]).filter(g => g[2].length);
  return [
    h("header.head", h("h1", "Pantry"), all.length > 0 && h("span.muted", plural(all.length, "item"))), form, h("datalist", {id: "known"}, Object.values(S.log).map(l => h("option", {value: l.name}))),
    S.sample && h("div.note", "This is a sample pantry with made-up history.", h("br"), h("button.btn.small", {onclick: () => { const prev = structuredClone(S); replaceAll({}); toast("Sample cleared", "Undo", () => replaceAll(prev)); }}, "Clear it and start mine")),
    reg.length > 0 && h("div.chips", reg.map(r => h("button.chip", {onclick: () => askQty([{key: r.key, name: r.name}])}, icon("plus", "sm"), r.name))),
    !all.length ? h("div", {style: "margin-top:1rem"}, empty("Nothing on the shelves yet", "Scan the barcodes in your kitchen, or type a few things above. Recipes are matched as you go.", h("button.btn", {onclick: () => openScanner("add")}, icon("scan"), "Scan barcodes"), !S.house && h("button.btn.quiet", {onclick: loadSample}, "Try a sample pantry"))) : [
      h("div", {style: "margin-top:.7rem"}, seg([["all", "All"], ...PLACES.map(([p, l]) => [p, `${l} ${counts[p] || ""}`.trim()])], place, (v) => { place = v; go.render(); }, "Show")),
      place === "all" && soon.length > 0 && h("section.sec", h("header", h("h2", "Use these first"), h("a.link", {href: "#recipes?f=soon"}, "Find recipes")), h("div.tapes", soon.map(x => tape(x.key, x.it, () => itemSheet(x.key), true)))),
      groups.length ? groups.map(([id, label, items]) => h("section.shelf", h("h3", label, h("small", String(items.length))), h("div.tapes", items.map(([k, it]) => tape(k, it, () => itemSheet(k)))), h("div.board"))) : h("p.muted", {style: "margin-top:1.4rem"}, `Nothing in the ${place} yet.`)]];
}
export function loadSample(){
  const now = Date.now(), H = {"Eggs":[2,9,16,23,30],"Milk":[3,10,17,24],"Bread":[1,6,12,18,25],"Spinach":[4,13,27,41],"Bananas":[20,27,34,41],"Rice":[40,80],"Onions":[5,26],"Garlic":[5],"Canned tomatoes":[8,30],"Cheddar cheese":[11,32,53],"Pasta":[15],"Chickpeas":[19],"Soy sauce":[60],"Butter":[24,51,79],"Lemons":[4],"Chicken thighs":[1,15],"Bell peppers":[3],"Potatoes":[6],"Carrots":[9],"Frozen peas":[20],"Ground beef":[1,9],"Olive oil":[30],"Tortillas":[4],"Sour cream":[5],"Coconut milk":[22],"Curry paste":[22],"Ginger":[8],"Bacon":[3]};
  const Q = {"Eggs":[12,""],"Milk":[1,"gal"],"Canned tomatoes":[3,"can"],"Rice":[2,"lb"],"Pasta":[2,"box"],"Bananas":[6,""],"Chicken thighs":[2,"lb"],"Bell peppers":[3,""],"Potatoes":[5,"lb"],"Carrots":[6,""],"Ground beef":[1,"lb"],"Chickpeas":[2,"can"],"Onions":[4,""],"Lemons":[3,""],"Butter":[4,"stick"],"Tortillas":[8,""],"Coconut milk":[2,"can"],"Cheddar cheese":[8,"oz"],"Bacon":[12,"oz"]}, used = new Set(["Bananas"]);
  const s = {v: 2, items: {}, log: {}, shop: {}, sample: true};
  for (const [name, ago] of Object.entries(H)){ const k = keyOf(name), q = Q[name] ? {n: Q[name][0], unit: Q[name][1]} : null; s.log[k] = {name, times: ago.map(d => now - d * DAY).sort((a, b) => a - b), lastQty: q}; if (!used.has(name)) s.items[k] = {name, added: now - ago[0] * DAY, qty: q}; }
  s.shop[keyOf("Paper towels")] = {name: "Paper towels", added: now}; s.shop[keyOf("Yogurt")] = {name: "Yogurt", added: now, qty: {n: 4, unit: ""}};
  replaceAll(s);
}
