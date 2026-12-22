// Kitchen timers. Saved with an end time, so they survive leaving the page or locking the phone.
import {S, change, uid} from "./store.js"; import {h, icon, $, toast} from "./ui.js";
const clock = (s) => { s = Math.max(0, Math.round(s)); const H = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, "0"); return H ? `${H}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
let ac, iv; const rung = new Set();
function beep(){ try { ac ||= new AudioContext(); ac.resume(); for (let i = 0; i < 6; i++){ const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .32; o.frequency.value = i % 2 ? 1175 : 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .26); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .3); } } catch {} }
export function startTimer(sec, label){
  try { ac ||= new AudioContext(); ac.resume(); } catch {}
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  change(["timers"], () => { S.timers.push({id: uid(), end: Date.now() + sec * 1000, label}); }); draw(); toast(`Timer set for ${clock(sec)}`);
}
export function draw(){
  const box = $("#timers"); if (!box) return;
  box.replaceChildren(...S.timers.map(t => { const left = (t.end - Date.now()) / 1000, done = left <= 0;
    if (done && !rung.has(t.id)){ rung.add(t.id); if (left > -3600){ beep(); try { navigator.vibrate([300, 150, 300, 150, 300]); } catch {} if (document.hidden && "Notification" in window && Notification.permission === "granted") navigator.serviceWorker?.ready.then(r => r.showNotification("Timer finished", {body: t.label || "Pantry Cook", icon: "icons/fridge-192.png", tag: t.id, vibrate: [300, 150, 300]})).catch(() => {}); } }
    return h("div.tmr", {class: done ? "done" : "", role: "timer"}, done ? "Done" : clock(left), h("span", t.label), h("button", {"aria-label": done ? "Dismiss timer" : "Cancel timer", onclick: () => { change(["timers"], () => { S.timers = S.timers.filter(x => x.id !== t.id); }); draw(); }}, icon("x", "sm"))); }));
  clearInterval(iv); if (S.timers.length) iv = setInterval(draw, 1000);
}
