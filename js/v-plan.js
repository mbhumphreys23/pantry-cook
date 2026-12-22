import {S, change, ymd, fromYmd, addDays, weekOf, daysTo, uid, logFood, goals} from "./store.js";
import {h, icon, plate, sheet, toast, stepper, seg, field, empty, plural, dt, toggle, download, buzz, confirm} from "./ui.js";
import {get, per, baseServes, suggest, match} from "./cookbook.js"; import {results, finder, status, missingSheet, meta, servingsFor, rail, logSheet} from "./v-recipes.js"; import {go} from "./app.js";
let week = null;
export const planOf = (d) => S.plan[d] || [];
export const order = (a, b) => S.set.slots.indexOf(a.slot) - S.set.slots.indexOf(b.slot);
export const addPlan = (d, e) => change(["plan"], () => { (S.plan[d] ||= []).push({id: uid(), slot: "Dinner", n: S.set.serves || 2, ...e}); });
export const dropPlan = (d, id) => change(["plan"], () => { S.plan[d] = planOf(d).filter(e => e.id !== id); if (!S.plan[d].length) delete S.plan[d]; });
export const mealsBetween = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) for (const e of planOf(d)){ const r = e.r && get(e.r); if (r && !e.done) out.push({r, k: e.n / baseServes(r), d, e}); } return out; };
const dayName = (d) => { const n = daysTo(d); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : dt(fromYmd(d), "day"); };
const defSlot = (r) => r.k === "breakfast" ? S.set.slots[0] : r.k === "dessert" || r.k === "drink" ? S.set.slots[3] : S.set.slots[2];
export function planSheet(r, n){
  let slot = defSlot(r), v = n || servingsFor(r); const t = ymd();
  sheet("Plan this meal", (s) => [h("div.prod", plate(r, 64), h("h3", r.n)), seg(S.set.slots.map(x => [x, x]), slot, (x) => { slot = x; s.refresh(); }, "Meal"), h("div.bar2", h("b", "Servings"), stepper(v, {label: "servings", on: (x) => { v = x; }})),
    h("div.panel.rows", Array.from({length: 10}, (_, i) => addDays(t, i)).map(d => { const has = planOf(d).filter(e => e.slot === slot).map(e => e.r ? get(e.r)?.n : e.text).filter(Boolean); return h("button.row", {onclick: () => { s.close(); const u = addPlan(d, {r: r.i, slot, n: v}); buzz(); toast(`Planned for ${dayName(d).toLowerCase().replace(/^\w+day$/, (w) => w[0].toUpperCase() + w.slice(1))}`, "Undo", u); }}, h("span.row-t", h("b", `${dayName(d)}, ${dt(fromYmd(d), "date")}`), has.length ? h("small", `Already planned: ${has.join(", ")}`) : null), icon("plus", "dim")); }))]);
}
/** choose something for a day and meal */
export function pickMeal(d, slot){
  const st = {q: "", kind: "", area: "", flags: [], sort: "fit"}; let sl = slot;
  sheet(`${dayName(d)}, ${sl.toLowerCase()}`, (s) => { const kind = sl === S.set.slots[0] ? "breakfast" : sl === S.set.slots[3] ? "dessert" : "main"; const pick = (r) => { s.close(); const u = addPlan(d, {r: r.i, slot: sl}); toast(`${r.n} planned`, "Undo", u); };
    let text = ""; const box = h("div"), draw = () => box.replaceChildren(results(st, pick, true)); draw(); let t;
    return [h("form.addbar", {onsubmit: (e) => { e.preventDefault(); if (text.trim()){ s.close(); addPlan(d, {text: text.trim(), slot: sl}); } }}, h("input.inp", {placeholder: "Or type: leftovers, eating out…", "aria-label": "Plan something without a recipe", oninput: (e) => { text = e.target.value; }}), h("button.btn.quiet", {type: "submit"}, "Add")),
      h("section", h("h3", "Good picks from your pantry"), rail(suggest({kind, n: 8}), pick)), h("input.inp", {type: "search", placeholder: "Search every recipe", "aria-label": "Search recipes", oninput: (e) => { st.q = e.target.value; clearTimeout(t); t = setTimeout(draw, 160); }}), box]; }, {full: true});
}
function mealSheet(d, e){
  const r = e.r && get(e.r); let n = e.n;
  sheet(r ? r.n : e.text, (s) => { const upd = (f) => change(["plan"], () => { const x = planOf(d).find(y => y.id === e.id); if (x) f(x); });
    return [r && h("div.bar2", h("b", "Servings"), stepper(n, {label: "servings", on: (v) => { n = v; upd(x => { x.n = v; }); }})),
      h("div.panel.rows", r && h("button.row", {onclick: () => go("#r/" + r.i)}, icon("recipes"), h("span.row-t", h("b", "Open recipe"))),
        h("button.row", {onclick: () => { s.close(); toggleDone(d, e); }}, icon("check"), h("span.row-t", h("b", e.done ? "Mark as not eaten" : "Mark as eaten"), r && per(r) && !e.done && h("small", "Adds a serving to that day's calories"))),
        canLogMine(d, e) && h("button.row", {onclick: () => { s.close(); logMine(d, e); }}, icon("plus"), h("span.row-t", h("b", "Add my serving"), h("small", "Counts it in your own calories"))),
        r && h("button.row", {onclick: () => { s.close(); const alt = suggest({kind: r.k, n: 1, avoid: new Set(Object.values(S.plan).flat().map(x => x.r))})[0]; if (alt){ const u = upd(x => { x.r = alt.i; x.done = false; }); toast(`Swapped for ${alt.n}`, "Undo", u); } }}, icon("swap"), h("span.row-t", h("b", "Swap for something else"))),
        h("button.row", {onclick: () => { s.close(); toast("Taken off the plan", "Undo", dropPlan(d, e.id)); }}, icon("trash"), h("span.row-t", h("b", "Take off the plan")))),
      h("div", h("h3", {style: "margin-bottom:.5rem"}, "Move to"), h("div.chips.wrap", Array.from({length: 8}, (_, i) => addDays(ymd(), i)).filter(x => x !== d).map(x => h("button.chip", {onclick: () => { s.close(); const u = change(["plan"], () => { const it = planOf(d).find(y => y.id === e.id); if (!it) return; S.plan[d] = planOf(d).filter(y => y.id !== e.id); (S.plan[x] ||= []).push(it); }); toast(`Moved to ${dayName(x)}`, "Undo", u); }}, dayName(x)))))]; });
}
/** someone else in the household marked it eaten, and your own serving isn't in your calories yet */
export const canLogMine = (d, e) => { const r = e.r && get(e.r); return !!(S.house && e.done && e.by && e.by !== S.house.uid && S.set.track && r && per(r) && !(S.diary[d] || []).some(y => y.pl === e.id)); };
export function logMine(d, e){ const r = get(e.r), p = per(r); buzz();
  toast(`Logged ${Math.round(p[0])} kcal`, "Undo", logFood(d, {slot: e.slot, name: r.n, r: r.i, a: "1 serving", n: p.map(v => Math.round(v * 10) / 10), pl: e.id})); }
export function toggleDone(d, e){
  const r = e.r && get(e.r), p = r && per(r), on = !e.done;
  const u = change(["plan", "diary"], () => { const x = planOf(d).find(y => y.id === e.id); if (!x) return; x.done = on; if (on && S.house) x.by = S.house.uid; else delete x.by; if (p && S.set.track){ if (on) (S.diary[d] ||= []).push({id: uid(), t: Date.now(), slot: e.slot, name: r.n, r: r.i, a: "1 serving", n: p.map(v => Math.round(v * 10) / 10), pl: e.id}); else S.diary[d] = (S.diary[d] || []).filter(y => y.pl !== e.id); } });
  buzz(); if (on) toast(p && S.set.track ? `Logged ${Math.round(p[0])} kcal` : "Marked as eaten", "Undo", u);
}
function autoSheet(from){
  const o = {slots: ["Dinner"], time: 0, kcal: 0, veg: 0}; const days = Array.from({length: 7}, (_, i) => addDays(from, i)).filter(d => daysTo(d) >= 0);
  sheet("Fill the week", (s) => [h("p.muted", "Picks meals that use up what you have, fills only the gaps, and avoids repeats."), h("div.field", h("span", "Which meals"), h("div.chips.wrap", S.set.slots.slice(0, 3).map(x => h("button.chip", {"aria-pressed": String(o.slots.includes(x)), onclick: () => { o.slots = o.slots.includes(x) ? o.slots.filter(y => y !== x) : [...o.slots, x]; s.refresh(); }}, x)))),
    h("div.field", h("span", "Time to cook"), seg([[0, "Any"], [30, "30 min"], [45, "45 min"], [60, "1 hour"]], o.time, (v) => { o.time = v; s.refresh(); }, "Time")), h("div.field", h("span", "Calories per serving"), seg([[0, "Any"], [500, "Under 500"], [700, "Under 700"]], o.kcal, (v) => { o.kcal = v; s.refresh(); }, "Calories")),
    h("div.field", h("span", "Meat-free days"), seg([[0, "None"], [2, "2 days"], [7, "Every day"]], o.veg, (v) => { o.veg = v; s.refresh(); }, "Meat-free days")),
    h("div.foot", h("button.btn", {disabled: !o.slots.length || !days.length, onclick: () => { s.close(); let count = 0; const u = change(["plan"], () => { const used = new Set(Object.values(S.plan).flat().map(e => e.r).filter(Boolean)); const seed = String(Date.now());
      for (const sl of o.slots){ const gaps = days.filter(d => !planOf(d).some(e => e.slot === sl)), kind = sl === "Breakfast" ? "breakfast" : "main"; const vg = suggest({kind, n: Math.min(o.veg, gaps.length), avoid: used, maxTime: o.time, maxKcal: o.kcal, veg: true, seed}); vg.forEach(r => used.add(r.i)); const rest = suggest({kind, n: gaps.length - vg.length, avoid: used, maxTime: o.time, maxKcal: o.kcal, seed}); const pool = []; const a = vg.slice(), b = rest.slice(); while (a.length || b.length){ if (b.length) pool.push(b.shift()); if (a.length) pool.push(a.shift()); }
        gaps.forEach((d, i) => { const r = pool[i]; if (!r) return; used.add(r.i); (S.plan[d] ||= []).push({id: uid(), r: r.i, slot: sl, n: S.set.serves || 2}); count++; }); } }); toast(count ? `${plural(count, "meal")} planned` : "Nothing fits those limits. Try a longer cooking time.", count ? "Undo" : null, u); }}, "Plan it"))]);
}
const esc = (t) => t.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
function calendarSheet(from){
  const T = S.set.times || {Breakfast: "08:00", Lunch: "12:30", Dinner: "18:30", Snack: "15:30"}; let remind = true;
  sheet("Send to your calendar", (s) => [h("p.muted", "Makes a calendar file for this week. Open it and Google Calendar adds each meal, with a reminder when it's time to start cooking."), h("div.grid2", S.set.slots.map(x => field(x, h("input", {type: "time", value: T[x], onchange: (e) => { T[x] = e.target.value; change(["set"], () => { S.set.times = T; }); }})))), toggle("Remind me when to start", remind, (v) => { remind = v; }),
    h("button.btn.wide", {onclick: () => { const ev = [], f = (dd) => dd.toISOString().replace(/[-:]|\.\d+/g, "");
      for (let i = 0; i < 7; i++){ const d = addDays(from, i); for (const e of planOf(d)){ if (e.done) continue; const r = e.r && get(e.r), [H, M] = (T[e.slot] || "18:30").split(":").map(Number), end = fromYmd(d); end.setHours(H, M); const cook = r ? Math.min(240, Math.abs(r.t) || 45) : 0, st = new Date(end - cook * 6e4);
        ev.push(["BEGIN:VEVENT", `UID:${e.id}@pantry-cook`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(st)}`, `DTEND:${f(new Date(+end + 30 * 6e4))}`, `SUMMARY:${esc(`${r ? "Cook " + r.n : e.text}`)}`, ...(r ? [`DESCRIPTION:${esc(`${e.slot} at ${T[e.slot]}, serves ${e.n}.\n\n` + r.g.map(l => l[0]).join(", "))}`] : []), ...(remind ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(r ? r.n : e.text)}`, "TRIGGER:-PT10M", "END:VALARM"] : []), "END:VEVENT"].join("\r\n")); } }
      if (!ev.length){ toast("There's nothing planned to send"); return; } download("meal-plan.ics", ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pantry Cook//EN", ...ev, "END:VCALENDAR"].join("\r\n"), "text/calendar"); s.close(); toast("Calendar file saved. Open it to add the meals."); }}, "Save calendar file")]);
}
export function planView(){
  const t = ymd(); week ||= weekOf(t); const days = Array.from({length: 7}, (_, i) => addDays(week, i)), end = days[6], todo = mealsBetween(t > week ? t : week, end), any = days.some(d => planOf(d).length);
  const now = weekOf(t), title = week === now ? "This week" : week === addDays(now, 7) ? "Next week" : week === addDays(now, -7) ? "Last week" : `Week of ${dt(fromYmd(week), "date")}`;
  return [h("header.head", h("h1", "Plan"), any && h("button.ib", {"aria-label": "Send to calendar", onclick: () => calendarSheet(week)}, icon("bell"))),
    h("div.wk", h("button.ib", {"aria-label": "Previous week", onclick: () => { week = addDays(week, -7); go.render(); }}, icon("back")), h("button", {onclick: () => { week = now; go.render(); }}, h("h2", title)), h("button.ib", {"aria-label": "Next week", onclick: () => { week = addDays(week, 7); go.render(); }}, icon("next"))),
    end >= t && h("div.btns", {style: "margin:.4rem 0 1rem"}, h("button.btn", {style: "flex:1", class: any ? "line" : "", onclick: () => autoSheet(week)}, icon("wand", "sm"), any ? "Fill the gaps" : "Fill the week for me"), todo.length > 0 && h("button.btn", {style: "flex:1", onclick: () => missingSheet(todo)}, icon("shop", "sm"), "Shop for it")),
    end >= t && !any && Array.from({length: 7}, (_, i) => addDays(week, i - 7)).some(d => planOf(d).length) && h("button.btn.wide.quiet", {style: "margin-bottom:1rem", onclick: () => { let c = 0; const u = change(["plan"], () => { for (const d of days) if (d >= t) for (const e of planOf(addDays(d, -7))){ (S.plan[d] ||= []).push({id: uid(), slot: e.slot, n: e.n, ...(e.r ? {r: e.r} : {text: e.text})}); c++; } }); toast(`${plural(c, "meal")} copied from the week before`, "Undo", u); }}, "Repeat the week before"),
    days.map(d => { const es = planOf(d).slice().sort(order), kc = es.reduce((a, e) => { const r = e.r && get(e.r); return a + (r && per(r) ? per(r)[0] : 0); }, 0);
      return h("section.day", {class: d === t ? "now" : d < t ? "past" : ""}, h("div.dl", h("small", dt(fromYmd(d), "short")), h("b", fromYmd(d).getDate())), h("div", es.map(e => { const r = e.r && get(e.r); return h("button.meal", {class: e.done ? "done" : "", onclick: () => mealSheet(d, e)}, r ? plate(r, 56) : h("span.plate", {style: "--s:56px"}), h("span.t", h("small", `${e.slot}${r ? `, serves ${e.n}` : ""}`), h("b", r ? r.n : e.text || "Recipe no longer here"), r && !e.done && d >= t ? status(r) : null)); }),
        h("div.bar2", h("button.addm", {onclick: () => pickMeal(d, S.set.slots.find((s, i) => i !== 3 && !es.some(e => e.slot === s) && (i === 2 || es.length)) || S.set.slots[2])}, icon("plus", "sm"), es.length ? "Add another" : "Add a meal"), kc > 0 && h("small", `${Math.round(kc).toLocaleString()} kcal planned each`)))); })];
}
