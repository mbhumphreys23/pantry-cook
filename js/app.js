import {S, load, save, onChange, storageProblem, weekOf} from "./store.js"; import {h, icon, $, trimSheets, sheetsOpen, toast, refreshSheets} from "./ui.js"; import {loadAll, ready, failed, syncMine} from "./cookbook.js";
import {todayView} from "./v-today.js"; import {pantryView} from "./v-pantry.js"; import {recipesView, recipeView, cookView, importText} from "./v-recipes.js"; import {planView} from "./v-plan.js"; import {shopView, toBuy} from "./v-shop.js"; import {moreView, setInstaller, theme} from "./v-more.js"; import {openScanner, resolvePending} from "./scan.js"; import {draw as drawTimers} from "./timers.js"; import {warm} from "./photos.js"; import {startSync, onStatus} from "./sync.js";
const TABS = [["today", "Today", todayView], ["pantry", "Pantry", pantryView], ["recipes", "Recipes", recipesView], ["plan", "Plan", planView], ["shop", "Shop", shopView]], pos = new Map(); let shown = "";
const route = () => { const [p, qs] = (location.hash.slice(1) || "today").split("?"), [name, ...rest] = p.split("/"); return {name, arg: decodeURIComponent(rest.join("/")), q: Object.fromEntries(new URLSearchParams(qs || "")), key: p}; };
/** go to a screen; any open sheet closes and its history entry becomes the new screen */
export function go(hash){ if (sheetsOpen()){ trimSheets(0, true); history.replaceState(null, "", hash); render(true); } else if (location.hash === hash) render(true); else location.hash = hash; }
export function render(nav){
  const r = route(), app = $("#app"), a = document.activeElement, keep = a && app.contains(a) && a.id ? [a.id, a.value, a.selectionStart] : null;
  if (nav === true && shown) pos.set(shown, scrollY);
  let out; if (!ready) out = failed ? [h("div.empty", {style: "margin-top:30vh"}, h("h3", "The recipes didn't load"), h("p", "Check your connection and try again. Your pantry is safe on this phone."), h("div.btns", h("button.btn", {onclick: boot}, "Try again")))] : [h("p.muted", {style: "padding:40vh 0;text-align:center"}, "Setting the table…")];
  else if (r.name === "r") out = recipeView(r.arg); else if (r.name === "cook") out = cookView(r.arg); else if (r.name === "more") out = moreView(r.arg); else if (r.name === "import"){ history.replaceState(null, "", "#recipes"); out = recipesView({}); const t = r.q.text || ""; setTimeout(() => importText(t), 60); } else if (r.name === "scan"){ history.replaceState(null, "", "#pantry"); out = pantryView(); setTimeout(() => openScanner(r.arg || "add"), 50); } else out = (TABS.find(t => t[0] === r.name) || TABS[0])[2](r.q);
  const y = scrollY; app.replaceChildren(...out.flat(9).filter(x => x)); app.dataset.v = r.name; const full = r.name === "r" || r.name === "cook" && ready; $("#nav").hidden = $("#fab").hidden = full; if (r.name === "more") $("#fab").hidden = true;
  document.querySelectorAll("#nav a").forEach(x => x.getAttribute("href") === "#" + r.name ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current")); const n = toBuy(); $("#nb").textContent = n > 99 ? "99+" : n; $("#nb").hidden = !n;
  if (nav === true || shown !== r.key){ scrollTo(0, ["r", "cook"].includes(r.name) ? 0 : pos.get(r.key) || 0); shown = r.key; } else scrollTo(0, y);
  if (keep){ const el = document.getElementById(keep[0]); if (el){ if (keep[1] && !el.value) el.value = keep[1] === undefined ? "" : el.id === "q" ? keep[1] : ""; el.focus({preventScroll: true}); try { el.setSelectionRange(keep[2], keep[2]); } catch {} } }
}
go.render = () => render();
function onNav(){ const want = history.state && history.state.sheet || 0; if (sheetsOpen() > want) trimSheets(want); if (route().key !== shown.split("?")[0]) render(true); }
async function boot(){ await Promise.all([loadAll(), warm()]); syncMine(); render(true); resolvePending(); startSync(); }
load(); theme();
{ const p = new URLSearchParams(location.search); if (p.has("share")) history.replaceState(null, "", location.pathname + "#import?" + new URLSearchParams({text: [p.get("title"), p.get("text"), p.get("url")].filter(Boolean).join("\n")})); }
document.body.append(h("main", {id: "app"}), h("button", {id: "fab", "aria-label": "Scan a barcode", onclick: () => openScanner(route().name === "shop" ? "shop" : "add")}, icon("scan")),
  h("nav", {id: "nav", "aria-label": "Main"}, h("div", TABS.map(([k, t]) => h("a", {href: "#" + k}, icon(k), t, k === "shop" && h("span.n", {id: "nb"}))))), h("div", {id: "timers"}), h("div", {id: "toast"}));
render(); drawTimers(); boot();
addEventListener("popstate", onNav); // a change from the other phone waits until you finish typing, so it can't wipe what's half written
let waiting = false; const typing = () => { const a = document.activeElement; return !!a && $("#app").contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !(a.id && (a.id === "q" || !a.value)); };
addEventListener("focusout", () => setTimeout(() => { if (waiting && !typing()){ waiting = false; if (route().name !== "cook") render(); } }, 60));
onStatus(() => { if (["more", "today"].includes(route().name) && ready){ if (typing()) waiting = true; else render(); } });
onChange((remote) => { if (remote && typing()) waiting = true; else if (route().name !== "cook") render(); if (storageProblem === "full") toast("Storage is full, so that change wasn't saved. Open Tools and save a backup."); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", theme); addEventListener("online", resolvePending);
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); setInstaller(e); if (route().name === "more") render(); });
let dayNow = new Date().getDate(); document.addEventListener("visibilitychange", () => { if (!document.hidden){ drawTimers(); if (new Date().getDate() !== dayNow){ dayNow = new Date().getDate(); render(); } } });
if ("serviceWorker" in navigator){ const had = !!navigator.serviceWorker.controller; addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {})); let once = false; navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !once){ once = true; toast("Pantry Cook was updated", "Refresh", () => location.reload()); } }); }
navigator.storage?.persist?.().catch(() => {});
