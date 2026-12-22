// Small DOM toolkit: elements, icons, plates, sheets, toasts.
import {food, foodColor, lineGrams} from "./foods.js";
import {photoOf} from "./cookbook.js";
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, attrs, ...kids){
  const [t, ...cls] = tag.split("."), el = document.createElement(t || "div"); if (cls.length) el.className = cls.join(" ");
  if (attrs && (typeof attrs !== "object" || attrs.nodeType || Array.isArray(attrs))){ kids.unshift(attrs); attrs = null; }
  if (attrs) for (const [k, v] of Object.entries(attrs)){
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className += (el.className ? " " : "") + v;
    else if (k === "value") el.value = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false && c !== "") el.append(c.nodeType ? c : String(c));
  if (tag.startsWith("button") && !el.hasAttribute("type")) el.type = "button";
  if (attrs && "value" in attrs && t === "select") el.value = attrs.value;
  return el;
}
export const fill = (el, ...kids) => el.replaceChildren(...kids.flat(9).filter(x => x != null && x !== false && x !== ""));
const I = {
  today: "M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-5.5h-5V21H5a1 1 0 0 1-1-1z", pantry: "M4 3h16v18H4zM4 12h16M8 8V6.5M8 17v-1.5M12 3v18", recipes: "M12 6.5C10 4.8 7 4.5 3.5 5v13.5c3.500-.500 6.500-.200 8.500 1.500 2-1.700 5-2 8.500-1.500V5C17 4.500 14 4.800 12 6.500zM12 6.500V20",
  plan: "M4 6h16v14H4zM4 10.500h16M8.500 3.500V7M15.500 3.500V7", shop: "M3 4h2.500l2.200 11h10l2.300-8H6.200M9 20h.01M17 20h.01", scan: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8.500v7M11 8.500v7M13.500 8.500v7M16.500 8.500v7",
  plus: "M12 5v14M5 12h14", minus: "M5 12h14", x: "M6 6l12 12M18 6 6 18", check: "M5 12.500 10 17.500 19.500 7", back: "M14.500 5 7.500 12l7 7", next: "M9.500 5l7 7-7 7", down: "M5 9.500l7 7 7-7", gear: "M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5M15 5v4M9 10v4M13 15v4", search: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500 20.500 20.500",
  heart: "M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7.300 4.200 4.200 0 0 1 20 9.200C20 15 12 20 12 20z", star: "M12 4l2.400 5.200 5.600.700-4.100 3.900 1.100 5.600L12 16.600 7 19.400l1.100-5.600L4 9.900l5.600-.700z", clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2", timer: "M12 6.500a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 10v4M9.500 3h5", flame: "M12 3c.5 3.500 5 5.500 5 10.500A5 5 0 0 1 7 13.500c0-2 1-3 2-4 .3 1.500 1 2 1.500 2C10.500 8.500 10 6 12 3z",
  trash: "M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7M10.500 11v5M13.500 11v5", edit: "M5 19l1-4L16 5l3 3L9 18zM14 7l3 3", share: "M12 15V4M8 7.500 12 3.500l4 4M5 12v8h14v-8", camera: "M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 10.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", light: "M9 3h6v5l-2 3v9h-2v-9L9 8zM9 6h6", mic: "M12 3.500a2.500 2.500 0 0 0-2.500 2.500v5a2.500 2.500 0 0 0 5 0V6A2.500 2.500 0 0 0 12 3.500zM6.500 11a5.500 5.500 0 0 0 11 0M12 16.500V20",
  swap: "M4 8.500h14l-3.500-3.500M20 15.500H6l3.500 3.500", glass: "M6.500 4h11l-1.300 16H7.800zM7.200 10h9.600", bell: "M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10.500 21h3", wand: "M5 19 15 9M17 4v3M15.500 5.500h3M19.500 10v2M18.500 11h2M9.500 4.500v2M8.500 5.500h2", scale: "M5 20h14l-1-9H6zM8 11V8h8v3M6 5h12v3H6zM12 14v3", more: "M6 12h.01M12 12h.01M18 12h.01", box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8", leaf: "M5 19C5 10 10 5 20 5c0 9-5 14-13 13M5 20c2-5 5-8 9-10", chart: "M5 20V11M12 20V4M19 20v-6",
};
export function icon(n, cls = ""){ const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "i " + cls); s.setAttribute("aria-hidden", "true"); const p = document.createElementNS(s.namespaceURI, "path"); p.setAttribute("d", I[n] || ""); s.append(p); return s; }
export const svg = (html, cls) => { const t = document.createElement("template"); t.innerHTML = html.trim(); const e = t.content.firstElementChild; if (cls) e.setAttribute("class", cls); return e; };

/* A recipe is always shown on an enamel plate. With no photo, the plate is filled from its own ingredients:
   colour per food, area by weight, so a tomato pasta and a green curry look like themselves. */
const artCache = new Map();
function rng(seed){ let x = 7; for (const c of seed) x = (x * 33 + c.charCodeAt(0)) >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function art(r){
  if (artCache.has(r.i)) return artCache.get(r.i);
  const by = new Map(); for (const l of r.g){ const f = food(l[4]); if (!f || ["water", "salt", "pepper", "oil", "olive oil", "sugar", "flour", "milk", "broth", "chicken broth", "beef broth"].includes(f.n) && r.g.length > 3) continue; const g = Math.min(lineGrams(l) || (f.s === "produce" ? 12 : 4), 700), c = foodColor(f); by.set(c, (by.get(c) || 0) + g); }
  let list = [...by].sort((a, b) => b[1] - a[1]).slice(0, 7); if (!list.length) list = [["#e8cd92", 1]];
  const rnd = rng(r.i), sum = list.reduce((a, x) => a + Math.sqrt(x[1]), 0); let s = `<rect width="100" height="100" fill="${list[0][0]}"/>`;
  const soup = r.k === "drink" || r.k === "sauce" || /soup|stew|curry|chili|broth/i.test(r.n);
  const pieces = []; list.forEach(([c, g], li) => { const share = Math.sqrt(g) / sum, n = li ? Math.round(5 + share * 26) : 9; for (let j = 0; j < n; j++){ const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 45, sz = (li ? 4 + share * 20 : 12) * (.6 + rnd() * .8); pieces.push([50 + Math.cos(a) * d, 50 + Math.sin(a) * d, sz, c, rnd()]); } });
  if (!(r.k === "drink")) for (const [x, y, z, c, t] of pieces.sort((a, b) => b[2] - a[2])) s += t < .4 ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(z * .55).toFixed(1)}" fill="${c}"/>` : `<rect x="${(x - z/2).toFixed(1)}" y="${(y - z/3).toFixed(1)}" width="${z.toFixed(1)}" height="${(z * .62).toFixed(1)}" rx="${(z * .28).toFixed(1)}" fill="${c}" transform="rotate(${Math.round(t * 360)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  if (soup) s += `<circle cx="50" cy="50" r="50" fill="${list[0][0]}" opacity=".38"/>`;
  const u = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${s}<circle cx="50" cy="50" r="49" fill="none" stroke="#000" stroke-width="5" opacity=".07"/></svg>`);
  artCache.set(r.i, u); return u;
}
export function plate(r, size = 72, cls = ""){
  const src = r && photoOf(r), el = h("span.plate", {class: cls, style: `--s:${size}px`, "aria-hidden": "true"});
  if (!r) return el;
  const thumb = /themealdb\.com\/images\/media\/meals\//.test(src) ? src + (size < 160 ? "/small" : "/medium") : src;
  const img = h("img", {src: thumb || art(r), alt: "", loading: size < 200 ? "lazy" : null, decoding: "async"});
  if (src) img.addEventListener("error", () => { img.src = art(r); }, {once: true});
  el.append(img); return el;
}
/* ---- sheets: slide up from the bottom, close with the phone's back button ---- */
const stack = [];
export const sheetsOpen = () => stack.length;
export function sheet(title, build, {full = false, onclose, cls = ""} = {}){
  const prev = document.activeElement, body = h("div.sheet-body");
  const box = h("section.sheet", {role: "dialog", "aria-modal": "true", "aria-label": title, class: (full ? "full " : "") + cls},
    h("header.sheet-head", h("h2", title), h("button.ib", {"aria-label": "Close", onclick: () => close()}, icon("x"))), body);
  const wrap = h("div.scrim", {onclick: (e) => { if (e.target === wrap) close(); }}, box);
  const me = {wrap, onclose, prev, refresh};
  function refresh(){ const y = box.scrollTop; body.replaceChildren(...[build(api)].flat(9).filter(Boolean)); box.scrollTop = y; }
  const api = {close, refresh, body, box, setTitle: (t) => { $("h2", box).textContent = t; }};
  function close(){ if (stack.includes(me)) history.back(); }
  me.api = api; stack.push(me); document.body.append(wrap); document.body.classList.add("locked"); history.pushState({sheet: stack.length}, "");
  refresh(); requestAnimationFrame(() => { wrap.classList.add("in"); if (!box.contains(document.activeElement)) (body.querySelector("[autofocus]") || box.querySelector("button")).focus({preventScroll: true}); });
  box.addEventListener("keydown", (e) => { if (e.key === "Escape"){ e.stopPropagation(); close(); } if (e.key === "Tab"){ const f = [...box.querySelectorAll("button,input,select,textarea,a[href]")].filter(x => !x.disabled && x.offsetParent); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]){ f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === f.at(-1)){ f[0].focus(); e.preventDefault(); } } });
  return api;
}
function drop(me, quick){ me.wrap.classList.remove("in"); me.onclose && me.onclose(); setTimeout(() => me.wrap.remove(), quick ? 0 : 220); if (!stack.length) document.body.classList.remove("locked"); if (me.prev && me.prev.isConnected) me.prev.focus({preventScroll: true}); }
export function trimSheets(n, quick){ while (stack.length > n) drop(stack.pop(), quick); }
export const refreshSheets = () => stack.forEach(s => s.live && s.refresh());

let tt;
export function toast(msg, label, fn){
  $("#toast").replaceChildren(h("div.toast", {role: "status"}, h("span", msg), label && h("button", {onclick: () => { $("#toast").replaceChildren(); fn(); }}, label)));
  clearTimeout(tt); tt = setTimeout(() => $("#toast").replaceChildren(), label ? 6000 : 3500);
}
export const buzz = (p = 12) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
/* ---- form bits ---- */
export function stepper(val, {min = 1, max = 99, step = 1, label, fmt = String, on}){
  let v = val; const out = h("output", {"aria-live": "polite"}, fmt(v));
  const set = (n) => { v = Math.min(max, Math.max(min, Math.round(n * 100) / 100)); out.textContent = fmt(v); on(v); };
  return h("div.stepper", {role: "group", "aria-label": label}, h("button", {"aria-label": `Fewer, ${label}`, onclick: () => set(v - step)}, icon("minus")), out, h("button", {"aria-label": `More, ${label}`, onclick: () => set(v + step)}, icon("plus")));
}
export const seg = (opts, val, on, label) => h("div.seg", {role: "group", "aria-label": label}, opts.map(([v, t]) => h("button", {"aria-pressed": String(v === val), onclick: () => on(v)}, t)));
export const field = (label, input, hint) => h("label.field", h("span", label), input, hint && h("small", hint));
export const toggle = (label, on, fn, hint) => { const i = h("input", {type: "checkbox", role: "switch", onchange: (e) => fn(e.target.checked)}); i.checked = !!on; return h("label.toggle", h("span", label, hint && h("small", hint)), i); };
export const row = (ic, label, sub, fn, end) => h("button.row", {onclick: fn}, ic && icon(ic), h("span.row-t", h("b", label), sub && h("small", sub)), end || icon("next", "dim"));
export const empty = (title, text, ...btns) => h("div.empty", h("h3", title), h("p", text), btns.length ? h("div.btns", btns) : null);
export const plural = (n, w, p) => `${n.toLocaleString()} ${n === 1 ? w : p || w + "s"}`;
export const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
export const mins = (t) => { const m = Math.abs(t); return !m ? "" : (t < 0 ? "about " : "") + (m < 90 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h${m % 60 >= 10 ? ` ${m % 60} min` : ""}` : plural(Math.round(m / 1440), "day")); };
const DF = {day: {weekday: "long"}, short: {weekday: "short"}, date: {month: "short", day: "numeric"}, full: {weekday: "long", month: "long", day: "numeric"}};
export const dt = (d, k) => d.toLocaleDateString("en-US", DF[k]);
export function confirm(title, text, yes, fn){ sheet(title, (s) => [h("p", text), h("div.btns", h("button.btn.danger", {onclick: () => { s.close(); fn(); }}, yes), h("button.btn.quiet", {onclick: s.close}, "Cancel"))]); }
let lock = null; export async function awake(on){ try { if (on && "wakeLock" in navigator && !lock) lock = await navigator.wakeLock.request("screen"); else if (!on && lock){ await lock.release(); lock = null; } } catch { lock = null; } }
export function download(name, text, type){ const a = h("a", {href: URL.createObjectURL(new Blob([text], {type})), download: name}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
