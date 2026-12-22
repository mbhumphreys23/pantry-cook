// The rules for sharing a household, with no network in them so they can be tested alone (tests/sync.test.js).
// Every shared thing has an id like "items~milk". Each phone remembers what the household last looked like, so when
// two people change the same thing apart, both changes can be combined rather than the last one winning.
export const SHARED = ["items", "shop", "plan", "mine", "log", "prices"];
const idOf = (kind, key) => `${kind}~${encodeURIComponent(key)}`;
const split = (id) => { const i = id.indexOf("~"); return [id.slice(0, i), decodeURIComponent(id.slice(i + 1))]; };
export const kindOf = (id) => split(id)[0];
export const keyIn = (id) => split(id)[1];
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const round2 = (n) => Math.round(n * 100) / 100;

/** same words for the same value, whatever order its fields were written in; empty fields don't count */
export function canon(v){
  if (Array.isArray(v)) return "[" + v.map(x => canon(x)).join() + "]";
  if (isObj(v)) return "{" + Object.keys(v).sort().filter(k => v[k] != null).map(k => JSON.stringify(k) + ":" + canon(v[k])).join() + "}";
  return JSON.stringify(v ?? null);
}
export const same = (a, b) => canon(a) === canon(b);

/** the shared part of the app's data as a Map of id to value */
export function flatten(S, kinds = SHARED){
  const out = new Map();
  for (const kind of kinds){
    if (kind === "plan"){ for (const [d, es] of Object.entries(S.plan)) for (const e of es) if (e.id) out.set(idOf("plan", e.id), {...e, d}); }
    else for (const [k, v] of Object.entries(S[kind])){
      if (kind === "mine"){ const {hay, ...rest} = v; out.set(idOf(kind, k), rest); }   // hay is search text the app adds for itself
      else out.set(idOf(kind, k), v);
    }
  }
  return out;
}
/** put one shared value (or null, for gone) into the app's data */
export function apply(S, id, value){
  const [kind, key] = split(id); if (!SHARED.includes(kind)) return;
  const v = value == null ? null : structuredClone(value);
  if (kind !== "plan"){ if (v == null) delete S[kind][key]; else S[kind][key] = v; return; }
  const {d, ...entry} = v || {};
  for (const [day, es] of Object.entries(S.plan)){
    const i = es.findIndex(e => e.id === key); if (i < 0) continue;
    if (v && day === d){ es[i] = entry; return; }
    es.splice(i, 1); if (!es.length) delete S.plan[day];
  }
  if (v) (S.plan[d] ||= []).push(entry);
}

const times = (a, b) => [...new Set([...(a || []), ...(b || [])])].sort((x, y) => x - y).slice(-16);
function mergeQty(base, mine, theirs){
  if (!mine || !theirs || mine.unit !== theirs.unit) return mine || theirs;
  if (base && base.unit === mine.unit) return {n: round2(mine.n + theirs.n - base.n), unit: mine.unit};   // both took some, or both added some
  return mine.n >= theirs.n ? mine : theirs;   // most likely the same food entered twice, so it isn't added up
}
/** base is what both sides last agreed on. Returns the value both should end up with, or null for gone. */
export function merge3(kind, base, mine, theirs){
  const twice = kind === "items" && mine?.qty && theirs?.qty && base?.qty && !same(mine.qty, base.qty);   // each used one: that's two gone, not one
  if (same(mine, theirs) && !twice) return theirs ?? null;
  if (same(mine, base)) return theirs ?? null;
  if (same(theirs, base)) return mine ?? null;
  if (mine == null || theirs == null){   // one side removed it while the other changed it
    const kept = mine ?? theirs;
    if (kind === "shop" || kind === "plan") return null;
    if (kind !== "items") return kept;
    if (kept.added === base?.added) return null;   // used up beats a smaller change, but not newly bought food
    const q = kept.qty, b = base?.qty;
    return q && b && q.unit === b.unit && q.n > b.n ? {...kept, qty: {n: round2(q.n - b.n), unit: q.unit}} : kept;
  }
  if (!isObj(mine) || !isObj(theirs)) return mine;
  const B = isObj(base) ? base : {}, out = {};
  for (const f of new Set([...Object.keys(theirs), ...Object.keys(mine)])){
    const b = B[f], m = mine[f], t = theirs[f];
    let v = same(m, t) && !(f === "qty" && twice) ? t : same(m, b) ? t : same(t, b) ? m
      : f === "qty" ? mergeQty(b, m, t) : f === "times" ? times(m, t) : f === "for" ? [...new Set([...(t || []), ...(m || [])])] : f === "added" ? Math.max(m || 0, t || 0) : m;
    if (v != null) out[f] = v;
  }
  if (kind === "items" && out.qty && out.qty.n <= .005) return null;
  return out;
}
