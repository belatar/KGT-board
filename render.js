// The board's views (Today, History, Leaderboard), built only from the decrypted data: { days }.
// Uses lib/days.js (published next to it as days.js) for ranks and standings.

import { rankDay, standings, dayList, todayDay, DEFAULT_SORT, TIERS, MISS } from "./days.js";

const tierEmoji = t => (TIERS[t] || MISS).emoji;
const tierName = t => (TIERS[t] || MISS).name;

export function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : String(k));
  return n;
}

// "Fri, 27 Nov" from "2026-11-27" (the date itself, no time zone shift).
export const fmtDay = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const rankBadge = rank => el("span", { class: `rank${rank <= 3 ? ` r${rank}` : ""}` }, rank);

// The deepest answer's tier: emoji and name, or "–" when the player keeps answers private.
// A depth meter: every tier from shallow to deep, the one reached in colour, the others greyed out.
const SHALLOW_FIRST = Object.keys(TIERS).reverse();
// The tier's name follows on wider screens. compact: the smaller version for the leaderboard table.
const deepCell = (tier, compact = false) => tier
  ? el("span", { class: "deep", title: tierName(tier), "aria-label": `Deepest: ${tierName(tier)}` },
    el("span", { class: `meter${compact ? " compact" : ""}`, "aria-hidden": "true" },
      SHALLOW_FIRST.map(k => el("span", { class: k === tier ? "lvl on" : "lvl" }, tierEmoji(k)))),
    compact ? null : el("span", { class: "deep-name", "aria-hidden": "true" }, tierName(tier)))
  : el("span", { class: "deep muted", title: "Answers are private" }, "–");

function playerRow(day, r) {
  if (r.rank == null) {
    return el("li", { class: "row waiting" }, el("span", { class: "rank" }, "–"), el("span", { class: "name" }, `@${r.user}`),
      el("span", { class: "score muted" }, "yet to dive"));
  }
  const line = [rankBadge(r.rank), el("span", { class: "name" }, `@${r.user}`), deepCell(r.deepest), el("span", { class: "score" }, r.score)];
  if (!r.answers) return el("li", {}, el("div", { class: "row" }, line));
  const prompts = day.prompts || [];
  return el("li", {}, el("details", {},
    el("summary", { class: "row" }, line),
    el("ol", { class: "answers", "aria-label": `Answers from @${r.user}` }, r.answers.map((a, i) => el("li", {},
      el("span", { title: tierName(a.tier) }, tierEmoji(a.tier)),
      el("span", { class: "q" }, prompts[i] || `Prompt ${i + 1}`),
      el("span", { class: "a" }, a.answer ?? "no answer"),
      el("span", { class: "pts-s" }, a.score))))));
}

// One day's card: the ranked friends; rows with shared answers open to show them.
export function renderDay(day, title) {
  const rows = rankDay(day);
  const played = rows.filter(r => r.rank != null).length;
  return el("section", { class: "card dive" },
    el("header", { class: "card-head" },
      el("h2", {}, title || fmtDay(day.date)),
      day.dayNumber != null ? el("span", { class: "puzzle" }, `Dive #${day.dayNumber}`) : null,
      el("span", { class: "count" }, `${played} of ${rows.length} played`)),
    rows.length ? [
      el("div", { class: "row cols", "aria-hidden": "true" }, el("span", { class: "rank" }, "#"), el("span", { class: "name" }, "Player"),
        el("span", { class: "deep head" }, [...deepCell("krillion").childNodes], el("span", { class: "lbl" }, "Deepest")), el("span", { class: "score" }, "Points")),
      el("ol", { class: "rows" }, rows.map(r => playerRow(day, r))),
      rows.some(r => r.answers) ? el("p", { class: "hint-s" }, "Tap a player to see their answers.") : null
    ] : el("p", { class: "muted" }, "No friends on the leaderboard yet."));
}

// Today: Krillion's current day. After the reset it stays empty until the owner has finished the new dive
// (only then does Krillion unlock the friends leaderboard).
export function renderToday(data, now = new Date()) {
  const t = todayDay(data.days, now);
  if (t.day) return renderDay(t.day);
  if (!dayList(data.days).length) return el("p", { class: "empty" }, "No results yet. The first ones appear once the owner has finished today's dive.");
  return el("section", { class: "card dive" },
    el("header", { class: "card-head" },
      el("h2", {}, fmtDay(t.date)),
      t.dayNumber != null ? el("span", { class: "puzzle" }, `Dive #${t.dayNumber}`) : null),
    el("p", { class: "muted" }, "A new dive has started. Today's results appear once the owner has finished it."),
    el("p", { class: "hint-s" }, el("a", { class: "more", href: `#history/${dayList(data.days)[0].date}` }, `Last results: ${fmtDay(dayList(data.days)[0].date)} →`)));
}

// History: every stored day with its top 3; a day opens in full (#history/<date>).
export function renderHistory(data, date) {
  const days = dayList(data.days);
  if (!days.length) return el("p", { class: "empty" }, "No history yet.");
  const picked = date && data.days[date];
  if (picked) return el("div", {}, el("a", { class: "back", href: "#history" }, "← All days"), renderDay(picked));
  return el("section", { class: "card dive" },
    el("header", { class: "card-head" }, el("h2", {}, "Days"), el("span", { class: "count" }, `${days.length} ${days.length === 1 ? "day" : "days"}`)),
    el("ol", { class: "days" }, days.map(d => el("li", { class: "day" }, el("a", { class: "day-link", href: `#history/${d.date}` },
      el("div", { class: "day-head" }, el("strong", {}, fmtDay(d.date)), d.dayNumber != null ? el("span", { class: "puzzle" }, `#${d.dayNumber}`) : null),
      el("div", { class: "podium" }, rankDay(d).filter(r => r.rank != null).slice(0, 3).map(r =>
        el("span", { class: "pod" }, rankBadge(r.rank), `@${r.user}`, el("span", { class: "muted" }, r.score)))))))));
}

const COLS = [
  { key: "user", label: "Player", dir: 1 },
  { key: "played", label: "Days", dir: -1, title: "Days played" },
  { key: "avgRank", label: "Ø Rank", dir: 1, title: "Average rank among friends" },
  { key: "total", label: "Points", dir: -1, title: "Total points" },
  { key: "perDay", label: "Per day", dir: -1, title: "Points per day played" },
  { key: "deepest", label: "Deepest", dir: -1, title: "Deepest answer ever (only from shared answers)" }
];

// The leaderboard's sort, remembered per browser (falls back to the default without storage).
let sort = null;
function getSort() {
  if (!sort) {
    try { sort = JSON.parse(localStorage.getItem("kgt-sort")); } catch { /* no storage */ }
    if (!sort || !COLS.some(c => c.key === sort.key)) sort = DEFAULT_SORT;
  }
  return sort;
}
function setSort(s) {
  sort = s;
  try { localStorage.setItem("kgt-sort", JSON.stringify(s)); } catch { /* no storage */ }
}

function standingsTable(data) {
  const s = getSort();
  const head = COLS.map(c => {
    const on = c.key === s.key;
    const pick = () => { setSort(on ? { key: c.key, dir: -s.dir } : { key: c.key, dir: c.dir }); table.replaceWith(standingsTable(data)); };
    return el("th", { class: c.key === "user" ? "l" : c.key === "deepest" ? "c" : null, title: c.title, "aria-sort": on ? (s.dir > 0 ? "ascending" : "descending") : null },
      el("button", { class: `sort${on ? " on" : ""}${c.title ? " help" : ""}`, onclick: pick },
        el("span", { class: "lbl" }, c.label), el("span", { class: "arrow", "aria-hidden": "true" }, on ? (s.dir > 0 ? "▲" : "▼") : "")));
  });
  const table = el("table", { class: "standings" },
    el("thead", {}, el("tr", {}, head)),
    el("tbody", {}, standings(data.days, s).map(x => el("tr", {},
      el("td", { class: "l" }, el("span", { class: "name" }, `@${x.user}`)),
      el("td", {}, x.played), el("td", {}, x.avgRank.toFixed(1)), el("td", { class: "pts" }, x.total), el("td", {}, x.perDay),
      el("td", { class: "c" }, deepCell(x.deepest, true))))));
  return table;
}

// How often each player's answers hit each tier, deepest first. Only players who share their answers.
function tiersTable(data) {
  const list = standings(data.days, getSort()).filter(x => x.tiers);
  if (!list.length) return null;
  const keys = [...Object.keys(TIERS), "miss"];
  return el("section", { class: "card leader levels" },
    el("header", { class: "card-head" }, el("h2", {}, "Levels reached"), el("span", { class: "count" }, "from shared answers")),
    el("table", { class: "standings" },
      el("thead", {}, el("tr", {}, el("th", { class: "l" }, el("span", { class: "sort" }, "Player")),
        keys.map(k => el("th", { title: tierName(k) }, el("span", { class: "sort" }, tierEmoji(k)))))),
      el("tbody", {}, list.map(x => el("tr", {},
        el("td", { class: "l" }, el("span", { class: "name" }, `@${x.user}`)),
        keys.map(k => el("td", { class: x.tiers[k] ? null : "muted" }, x.tiers[k])))))));
}

export function renderLeaderboard(data) {
  const n = Object.keys(data.days || {}).length;
  if (!n) return el("p", { class: "empty" }, "No results yet.");
  return el("div", {},
    el("section", { class: "card leader" },
      el("header", { class: "card-head" }, el("h2", {}, "Leaderboard"), el("span", { class: "count" }, `${n} ${n === 1 ? "day" : "days"}`)),
      standingsTable(data)),
    tiersTable(data));
}
