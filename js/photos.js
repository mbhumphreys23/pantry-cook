// Photos of your own recipes live in IndexedDB, because they'd crowd out the pantry in localStorage.
const open = () => new Promise((ok, no) => { const r = indexedDB.open("pantry-cook-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("p"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction("p", mode), q = fn(t.objectStore("p")); t.oncomplete = () => { ok(q && q.result); db.close(); }; t.onerror = () => { no(t.error); db.close(); }; }); };
export const cache = new Map();
export async function warm(){ try { const [k, v] = await Promise.all([run("readonly", s => s.getAllKeys()), run("readonly", s => s.getAll())]); k.forEach((x, i) => cache.set(x, v[i])); } catch {} }
export async function put(id, data){ cache.set(id, data); await run("readwrite", s => s.put(data, id)); }
export async function del(id){ cache.delete(id); try { await run("readwrite", s => s.delete(id)); } catch {} }
export async function shrink(file, size = 900, q = .72){
  const bmp = await createImageBitmap(file), k = Math.min(1, size / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = bmp.width * k; c.height = bmp.height * k; c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", q);
}
