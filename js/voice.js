// Say it instead of typing it: "eggs, two cans of corn and milk"
import {h, icon, toast, buzz} from "./ui.js";
export function micButton(done){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null; let on = null;
  const b = h("button.ib", {"aria-label": "Say what to add", onclick: () => { if (on){ on.stop(); return; } const r = on = new SR(); r.lang = "en-US"; r.interimResults = false; b.classList.add("live"); buzz(); toast("Listening. Say something like “eggs, milk and two cans of corn”.");
    r.onresult = (e) => { const t = [...e.results].map(x => x[0].transcript).join(", ").replace(/\band\b(?=\s)/gi, ",").replace(/\bplus\b/gi, ","); const items = t.split(",").map(x => x.trim()).filter(Boolean); if (items.length) done(items); };
    r.onerror = (e) => toast(e.error === "not-allowed" ? "The microphone is blocked. Allow it in the app's settings." : e.error === "network" ? "Voice needs a connection" : "Didn't catch that. Try again."); r.onend = () => { on = null; b.classList.remove("live"); }; try { r.start(); } catch { on = null; b.classList.remove("live"); } }}, icon("mic")); return b;
}
