// The household screen: sign in, start or join, invite, and see who's sharing.
import {S} from "./store.js"; import {h, sheet, toast, seg, field, plural, list, confirm, icon} from "./ui.js"; import {backup} from "./v-more.js";
import {status, onStatus, account, prepare, signIn, switchAccount, look, startHousehold, joinHousehold, reconnect, makeInvite, cleanCode, leave, forget, removePerson, unsent, startSync} from "./sync.js";
const others = () => Object.entries(S.house.people || {}).filter(([id]) => id !== S.house.uid);
const names = () => list(others().map(([, n]) => n));
const STATUS = {off: "Connecting…", connecting: "Connecting…", ok: "Everything is up to date", sending: "Sending your changes…", offline: "No connection. Changes are kept here and sent when you're back online.", full: "Today's free limit is used up. Changes are kept here and sent tomorrow.", error: "Couldn't reach the household. It'll try again by itself."};
/** what to say when sharing can't carry on by itself, or "" */
export const needsYou = () => !S.house ? "" : status === "signin" ? "Sign in again to keep sharing" : status === "gone" ? "This phone isn't in the household any more" : "";
export const houseLine = () => !S.house ? "One pantry, shopping list and meal plan on both phones" : needsYou() || `${others().length ? `Shared with ${names()}` : "Nobody has joined yet"}. ${status === "ok" ? "Up to date" : status === "offline" ? "Offline" : "Connecting"}`;
const WHY = {"auth/popup-blocked": "Chrome blocked the Google window. Tap the button again, or allow pop-ups for this site.", "auth/network-request-failed": "No connection right now. Try again when you're online.", unavailable: "No connection right now. Try again when you're online.", "auth/unauthorized-domain": "Firebase doesn't know this web address yet. Add it under Authentication, Settings, Authorized domains.", "auth/operation-not-allowed": "Google sign-in isn't turned on in Firebase yet.", "auth/configuration-not-found": "Google sign-in isn't turned on in Firebase yet."};
export function houseSheet(){
  let found = null, busy = false, code = "", keep = true, invite = "", oops = "", ready = false, s = null;
  const act = (fn) => async () => { if (busy) return; busy = true; oops = ""; s.refresh(); try { await fn(); } catch (e){ console.warn(e); if (!["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"].includes(e.code)) oops = WHY[e.code] || e.say || "That didn't work. Check your connection and try again."; } busy = false; s.refresh(); };
  const check = async () => { if (account() && !S.house){ found = await look(); if (found === "member") keep = false; } };
  const google = () => h("button.btn.wide", {disabled: busy || !ready, onclick: act(async () => { await signIn(); await check(); })}, ready || oops ? "Sign in with Google" : "Getting ready…");
  const who = () => h("div.bar2", h("small", `Signed in as ${account().email || account().displayName}`), h("button.link", {onclick: act(async () => { await switchAccount(); found = null; })}, "Use another account"));
  const have = () => !S.sample && Object.keys(S.items).length + Object.keys(S.shop).length;
  const choice = () => have() ? h("div.field", h("span", "What's already on this phone"), seg([[true, "Add it to the household"], [false, "Replace it"]], keep, (v) => { keep = v; s.refresh(); }, "What's already on this phone"), h("small", keep ? "Your pantry, list and plan are combined with the household's. Anything in both is kept once." : "This phone's pantry, list, plan and own recipes are swapped for the household's. A backup is saved to your Downloads first.")) : null;
  const safe = () => { if (!keep && have()) backup(); };
  function build(){
    const err = oops && h("p.note", {role: "alert"}, oops);
    if (S.house) return needsYou() ? paused(err) : linked(err);
    if (!found || !account()) return [h("p", "Whatever one of you adds, uses up or ticks off shows up on the other phone."), about(), err, account() ? h("button.btn.wide", {disabled: busy, onclick: act(check)}, busy ? "Checking…" : "Try again") : google()];
    if (found === "none") return [h("p", "Start the household here, then invite your partner. What's in your pantry now becomes the shared pantry."), about(), err, h("button.btn.wide", {disabled: busy, onclick: act(async () => { await startHousehold(); s.setTitle("Your household"); })}, busy ? "Starting…" : "Start our household"), who()];
    if (found === "member") return [h("p", "You're already in the household. Connect this phone to it."), choice(), err, h("button.btn.wide", {disabled: busy, onclick: act(async () => { safe(); await reconnect(keep || !have()); s.setTitle("Your household"); })}, busy ? "Connecting…" : "Connect this phone"), who()];
    return [h("p", "Ask your partner for an invite code. On their phone it's under Tools, then Your household."), h("form.form", {onsubmit: (e) => { e.preventDefault(); join(); }}, field("Invite code", h("input", {value: code, placeholder: "ABCD-2345", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", oninput: (e) => { code = e.target.value; }})), choice(), err, h("button.btn.wide", {type: "submit", disabled: busy}, busy ? "Joining…" : "Join")), who()];
  }
  const join = act(async () => {
    if (cleanCode(code).length !== 8) throw {say: "The code has 8 letters and numbers. Check it and try again."};
    safe(); try { await joinHousehold(code, keep || !have()); } catch (e){ if (e.code === "permission-denied" || e.code === "not-found") throw {say: "That code didn't work. Codes last a day and work once, so ask for a new one."}; throw e; }
    s.setTitle("Your household"); toast("You're in");
  });
  const about = () => h("div.panel.pad.form", h("div", h("b", "Shared"), h("p.muted", "Pantry, shopping list, meal plan, prices, buying history and your own recipes")), h("div", h("b", "Stays on your own phone"), h("p.muted", "Calories, goals, weight, water, saved recipes, ratings, notes and settings")), h("small", "The shared part is kept online in your own Firebase project. Only people you invite can open it."));
  const paused = (err) => status === "signin" ? [h("p", "This phone was signed out, so changes aren't being shared. They're all still here and will be sent once you sign in."), account() && h("p.muted", `You're signed in as ${account().email}, which isn't the account this phone joined with.`), err, google(), h("button.btn.quiet.wide", {disabled: busy, onclick: stopSharing}, "Stop sharing on this phone")]
    : [h("p", "Someone removed this phone from the household, or the household was closed. Your pantry and recipes are still on this phone."), err, h("button.btn.wide", {onclick: () => { forget(); s.close(); toast("This phone has its own pantry again"); }}, "Keep my own copy")];
  function linked(err){
    const left = status === "ok" ? 0 : unsent().length, alone = !others().length;
    return [h("p", {role: "status"}, STATUS[status], left > 0 && status !== "sending" ? ` ${plural(left, "change")} waiting.` : ""),
      h("div.panel.rows", [[S.house.uid, "You"], ...others()].map(([id, n]) => h("div.bar2", {style: "padding:.5rem 0;min-height:48px"}, h("b", n), id !== S.house.uid && h("button.link", {"aria-label": `Remove ${n}`, onclick: () => confirm(`Remove ${n}?`, `${n} keeps a copy of the pantry but stops getting changes. You can invite them again.`, "Remove", act(() => removePerson(id)))}, "Remove")))),
      err, invite ? h("div.panel.pad", {style: "text-align:center"}, h("p.muted", "Your partner's invite code"), h("p", {style: "font:700 2.1rem/1.3 'Barlow Condensed',sans-serif;letter-spacing:.12em"}, invite), h("small", "Works once, for a day."), h("div.btns", {style: "justify-content:center"}, h("button.btn", {onclick: share}, icon("share", "sm"), "Send it")))
        : h("button.btn.wide", {class: alone ? "" : "quiet", disabled: busy || status !== "ok", onclick: act(async () => { invite = await makeInvite(); })}, alone ? "Invite your partner" : "Invite someone else"),
      status === "error" && h("button.btn.quiet.wide", {onclick: () => startSync()}, "Try again now"),
      h("button.link", {disabled: busy, onclick: stopSharing}, "Stop sharing on this phone")];
  }
  const share = async () => { const text = `Join our Pantry Cook household. Open ${location.origin + location.pathname} in Chrome and install it. Then tap the sliders at the top of Today, tap Share with your partner, sign in with Google and enter this code: ${invite}`; try { if (navigator.share) await navigator.share({text}); else { await navigator.clipboard.writeText(text); toast("Invite copied"); } } catch (e){ if (e.name !== "AbortError") toast("Couldn't share it from here. Read them the code instead."); } };
  const stopSharing = () => { const last = !others().length; confirm("Stop sharing on this phone?", `Everything stays on this phone, but it won't change with the household any more.${last ? " You're the only one in it, so the online copy will be deleted." : ""}`, "Stop sharing", act(async () => {
    if (status === "signin") forget(); else try { await leave(); } catch (e){ if (e.message === "unsent") throw {say: "Some changes haven't been sent yet. Try again when you're online."}; throw e; }
    invite = ""; found = null; s.setTitle("Share with your partner"); toast("This phone has its own pantry again"); await prepare(true); ready = true; await check(); })); };
  s = sheet(S.house ? "Your household" : "Share with your partner", build, {onclose: () => off()});
  // the screen follows the connection, but never while you're typing the code
  const off = onStatus(() => { const a = document.activeElement; if (!(s.box.contains(a) && a.tagName === "INPUT")) s.refresh(); });
  if (!S.house || needsYou()) act(async () => { await prepare(true); ready = true; await check(); })();
  return s;
}
