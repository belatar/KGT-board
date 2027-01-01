// The board page: fetches the encrypted results, decrypts them in the browser with the passphrase and shows
// Today, History, Elo and Stats. Checks for new results every few minutes. Based on LGT's board.js.

import { decryptJson } from "./crypto.js";
import { renderToday, renderHistory, renderElo, renderStats, el } from "./render.js";
import { startOcean } from "./ocean.js";
import { krillionDate } from "./days.js";

const $ = id => document.getElementById(id);
const DATA_URL = "board.json.enc";
const PASS_KEY = "kgt-board-pass";
const REFRESH_MS = 5 * 60e3;

let passphrase = null;
let data = null;
let lastCt = null;
let shownDate = null; // Krillion's day when the view was last drawn: redraw after the reset

const store = {
  get() { try { return localStorage.getItem(PASS_KEY); } catch { return null; } },
  set(v) { try { localStorage.setItem(PASS_KEY, v); } catch { /* private window */ } },
  clear() { try { localStorage.removeItem(PASS_KEY); } catch { /* ignore */ } }
};

const fmtClock = ts => new Date(ts).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

// Krillion resets at midnight US Eastern: that moment in the viewer's time, e.g. "06:00".
export function resetLocal(now = new Date()) {
  const off = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" })
    .formatToParts(now).find(p => p.type === "timeZoneName").value; // "GMT-5"
  const h = -Number((off.match(/[+-]\d+/) || ["-5"])[0]);
  return fmtClock(Date.UTC(2000, 0, 1, h));
}

async function fetchFile() {
  const r = await fetch(`${DATA_URL}?t=${Date.now()}`, { cache: "no-store" });
  if (r.status === 404) throw new Error("Nothing published yet.");
  if (!r.ok) throw new Error(`Couldn't load the results (HTTP ${r.status}).`);
  return r.json();
}

function route() {
  const [view, arg] = location.hash.slice(1).split("/");
  if (view === "leaderboard") return { view: "elo", arg: null }; // the tab's name before 0.9.0
  return { view: ["history", "elo", "stats"].includes(view) ? view : "today", arg: arg || null };
}

function render() {
  if (!data) return;
  const { view, arg } = route();
  for (const v of ["today", "history", "elo", "stats"]) $(`tab-${v}`).classList.toggle("on", view === v);
  $("status").textContent = `Updated ${fmtClock(data.generatedAt)}`;
  $("reset").replaceChildren("Neuer Tauchgang auf ",
    el("a", { href: "https://krillion.io", target: "_blank", rel: "noreferrer" }, "Krillion"),
    ` um ${resetLocal()} Uhr (Mitternacht in New York).`);
  $("reset").hidden = $("about").hidden = false;
  const d = { days: data.days || {} };
  shownDate = krillionDate();
  $("view").replaceChildren(view === "history" ? renderHistory(d, arg) : view === "elo" ? renderElo(d) : view === "stats" ? renderStats(d) : renderToday(d));
}

function showLocked(message) {
  data = null;
  $("tabs").hidden = $("lock").hidden = $("reset").hidden = $("about").hidden = true;
  $("view").replaceChildren();
  $("status").textContent = "";
  $("unlock").hidden = false;
  $("unlock-error").hidden = !message;
  $("unlock-error").textContent = message || "";
  $("pass").focus();
}

// Loads the file and decrypts it if it changed. A wrong passphrase goes back to the lock screen.
async function refresh() {
  if (!passphrase) return;
  try {
    const file = await fetchFile();
    $("error").hidden = true;
    if (data && file.ct === lastCt) { if (krillionDate() !== shownDate) render(); return; }
    try {
      data = await decryptJson(file, passphrase);
    } catch {
      passphrase = null;
      store.clear();
      showLocked("That passphrase doesn't open these results.");
      return;
    }
    lastCt = file.ct;
    $("unlock").hidden = true;
    $("tabs").hidden = $("lock").hidden = false;
    render();
  } catch (e) {
    $("error").hidden = false;
    $("error").textContent = data ? `${e.message} Showing the results from ${fmtClock(data.generatedAt)}.` : e.message;
  }
}

$("unlock").addEventListener("submit", async ev => {
  ev.preventDefault();
  passphrase = $("pass").value;
  $("unlock-btn").disabled = true;
  $("unlock-btn").textContent = "Unlocking…";
  try {
    await refresh();
    if (passphrase && $("remember").checked) store.set(passphrase);
  } finally {
    $("unlock-btn").disabled = false;
    $("unlock-btn").textContent = "Unlock";
    $("pass").value = "";
  }
});

$("lock").addEventListener("click", () => {
  passphrase = null;
  lastCt = null;
  store.clear();
  showLocked();
});

addEventListener("hashchange", render);
setInterval(refresh, REFRESH_MS);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

startOcean($("ocean"));
passphrase = store.get();
if (passphrase) refresh(); else showLocked();
