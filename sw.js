// Pantry Cook offline worker. The build fills in the version and the list of files to keep on the phone.
const VERSION = "20261222160623", FILES = ["css/app.css", "css/speckle.webp", "data/foods.json", "data/recipes.json", "fonts/barlow-condensed-latin-700-normal.woff2", "fonts/figtree-latin-wght-normal.woff2", "fonts/sansita-latin-700-normal.woff2", "fonts/sansita-latin-800-normal.woff2", "icons/fridge-192.png", "icons/fridge-512.png", "icons/fridge-apple-touch.png", "icons/fridge-maskable-512.png", "index.html", "js/app.js", "js/cookbook.js", "js/firebase-config.js", "js/foods.js", "js/names.js", "js/photos.js", "js/scan.js", "js/store.js", "js/sync-core.js", "js/sync.js", "js/timers.js", "js/ui.js", "js/units.js", "js/v-house.js", "js/v-insights.js", "js/v-more.js", "js/v-pantry.js", "js/v-plan.js", "js/v-recipes.js", "js/v-shop.js", "js/v-today.js", "js/voice.js", "manifest.webmanifest", "vendor/firebase-LICENSE.txt", "vendor/firebase.js", "vendor/zxing-LICENSE.txt", "vendor/zxing-reader.js", "vendor/zxing_reader.wasm"], CACHE = "pantry-cook-" + VERSION, PICS = "pantry-cook-pictures", MAX_PICS = 1200;
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("pantry-cook-") && k !== CACHE && k !== PICS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const picture = (u) => (u.hostname.endsWith("themealdb.com") && u.pathname.startsWith("/images/")) || u.hostname === "images.openfoodfacts.org" || (u.origin === location.origin && u.pathname.includes("/photos/"));
async function pic(req){
  const c = await caches.open(PICS), hit = await c.match(req); if (hit) return hit;
  // asked for openly, because pictures saved the other way count as several MB each against the phone's storage
  const res = await fetch(req.url, {mode: "cors", credentials: "omit"}).catch(() => fetch(req)); if (res.ok || res.type === "opaque"){ await c.put(req, res.clone()); const ks = await c.keys(); if (ks.length > MAX_PICS) await Promise.all(ks.slice(0, ks.length - MAX_PICS).map(k => c.delete(k))); } return res;
}
self.addEventListener("fetch", (e) => {
  const req = e.request; if (req.method !== "GET") return; const u = new URL(req.url);
  if (picture(u)){ e.respondWith(pic(req)); return; }
  if (u.origin !== location.origin) return;
  // the page and its files always come from the same saved version, so an update can't leave them mismatched
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(req.mode === "navigate" ? "index.html" : req, {ignoreSearch: true})) || fetch(req)));
});
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil(clients.matchAll({type: "window"}).then(ws => ws.length ? ws[0].focus() : clients.openWindow("./"))); });
