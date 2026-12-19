// The board's views (Today, History, Leaderboard), built only from the decrypted data: { days }.
// Uses lib/days.js (published next to it as days.js) for ranks and standings.

import { rankDay, standings, dayList, todayDay, DEFAULT_SORT, TIERS, MISS, RANGES, DEFAULT_RANGE, rangeDays, rangeLabel, rangeBack, yearReview } from "./days.js";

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

// The range History and the Leaderboard show (RANGES in days.js) and how many months or years back (the arrows):
// starts with the newest month on every visit, shared by both views until the page is reloaded. Picking another range
// goes back to its newest month or year.
let range = DEFAULT_RANGE;
let back = 0;
const RANGE_NAMES = { month: "Month", year: "Year", all: "All time" };
function rangePicker(data, onPick) {
  const max = rangeBack(data.days, range);
  const step = b => () => { back = b; onPick(); };
  return el("div", { class: "range-bar" },
    el("nav", { class: "range", "aria-label": "Range" }, RANGES.map(r =>
      el("button", { class: r === range ? "on" : null, "aria-pressed": String(r === range), onclick: () => { range = r; back = 0; onPick(); } },
        RANGE_NAMES[r]))),
    range === "all" ? null : el("div", { class: "step" },
      el("button", { class: "step-btn", "aria-label": range === "year" ? "Previous year" : "Previous month", disabled: back >= max, onclick: step(back + 1) }, "‹"),
      el("strong", { class: "step-label", "aria-live": "polite" }, rangeLabel(range, data.days, back)),
      el("button", { class: "step-btn", "aria-label": range === "year" ? "Next year" : "Next month", disabled: back <= 0, onclick: step(back - 1) }, "›")));
}
const noResults = data => el("p", { class: "range-empty" }, `No results in ${rangeLabel(range, data.days, back)}.`);

// History: the stored days in the range with their top 3; a day opens in full (#history/<date>).
export function renderHistory(data, date) {
  if (!dayList(data.days).length) return el("p", { class: "empty" }, "No history yet.");
  const picked = date && data.days[date];
  if (picked) return el("div", {}, el("a", { class: "back", href: "#history" }, "← All days"), renderDay(picked));
  const days = dayList(rangeDays(data.days, range, back));
  const card = el("section", { class: "card dive" },
    el("header", { class: "card-head" }, el("h2", {}, "Days"), el("span", { class: "count" }, `${days.length} ${days.length === 1 ? "day" : "days"}`)),
    rangePicker(data, () => card.replaceWith(renderHistory(data))),
    days.length ? el("ol", { class: "days" }, days.map(d => el("li", { class: "day" }, el("a", { class: "day-link", href: `#history/${d.date}` },
      el("div", { class: "day-head" }, el("strong", {}, fmtDay(d.date)), d.dayNumber != null ? el("span", { class: "puzzle" }, `#${d.dayNumber}`) : null),
      el("div", { class: "podium" }, rankDay(d).filter(r => r.rank != null).slice(0, 3).map(r =>
        el("span", { class: "pod" }, rankBadge(r.rank), `@${r.user}`, el("span", { class: "muted" }, r.score))))))))
      : noResults(data));
  return card;
}

const COLS = [
  { key: "user", label: "Player", dir: 1 },
  { key: "played", label: "Days", dir: -1, title: "Days played" },
  { key: "avgRank", label: "Ø Rank", dir: 1, title: "Average rank among friends" },
  { key: "total", label: "Points", dir: -1, title: "Total points" },
  { key: "perDay", label: "Per day", dir: -1, title: "Points per day played", wide: true },
  { key: "deepest", label: "Deepest", dir: -1, title: "Deepest answer in the range (only from shared answers)" }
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

// Phone width: columns marked wide are hidden (board.css, .wide-only); a sort by one falls back to the default.
const narrow = () => matchMedia("(max-width: 480px)").matches;
const shownCols = () => narrow() ? COLS.filter(c => !c.wide) : COLS;

function standingsTable(data) {
  let s = getSort();
  if (!shownCols().some(c => c.key === s.key)) s = DEFAULT_SORT;
  const head = COLS.map(c => {
    const on = c.key === s.key;
    const pick = () => { setSort(on ? { key: c.key, dir: -s.dir } : { key: c.key, dir: c.dir }); table.replaceWith(standingsTable(data)); };
    return el("th", { class: c.key === "user" ? "l" : c.key === "deepest" ? "c" : c.wide ? "wide-only" : null, title: c.title, "aria-sort": on ? (s.dir > 0 ? "ascending" : "descending") : null },
      el("button", { class: `sort${on ? " on" : ""}${c.title ? " help" : ""}`, onclick: pick },
        el("span", { class: "lbl" }, c.label), el("span", { class: "arrow", "aria-hidden": "true" }, on ? (s.dir > 0 ? "▲" : "▼") : "")));
  });
  const table = el("table", { class: "standings" },
    el("thead", {}, el("tr", {}, head)),
    el("tbody", {}, standings(data.days, s).map(x => el("tr", {},
      el("td", { class: "l" }, el("span", { class: "name" }, `@${x.user}`)),
      el("td", {}, x.played), el("td", {}, x.avgRank.toFixed(1)), el("td", { class: "pts" }, x.total), el("td", { class: "wide-only" }, x.perDay),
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


// "27 Nov" from "2026-11-27".
const fmtShort = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const span = (from, to) => from === to ? fmtShort(from) : `${fmtShort(from)} – ${fmtShort(to)}`;

const tile = (cls, icon, label, user, value, unit, sub) => el("div", { class: `tile${cls ? ` ${cls}` : ""}` },
  el("span", { class: "t-lbl" }, el("span", { "aria-hidden": "true" }, icon), label),
  el("span", { class: "t-who" }, `@${user}`),
  el("span", { class: "t-val" }, value, el("small", {}, unit)),
  el("span", { class: "t-sub" }, sub));

// The year review (only when a year is picked): yearReview() in days.js.
function reviewCard(data, year) {
  const r = yearReview(data.days);
  if (!r) return null;
  const { player: p, bestDay: b, deep: d, run } = r;
  return el("section", { class: "card leader review" },
    el("header", { class: "card-head" }, el("h2", {}, `${year} in review`),
      el("span", { class: "count" }, `${span(r.from, r.to)} · ${r.days} ${r.days === 1 ? "day" : "days"}`)),
    el("div", { class: "tiles" },
      tile("star", "👑", "Player of the year", p.user, p.total.toLocaleString("en-GB"), "pts",
        `${p.played} ${p.played === 1 ? "day" : "days"} · Ø rank ${p.avgRank.toFixed(1)}`),
      tile("", "🎯", "Best single day", b.user, b.score, "pts", [fmtDay(b.date), b.dayNumber != null ? `Dive #${b.dayNumber}` : null].filter(Boolean).join(" · ")),
      d ? tile("", "🌟", "Most deep answers", d.user, d.count, "deep", `${d.krillion} 🌟 · ${d.deepcut} 🏮`) : null,
      tile("", "🔥", "Longest run", run.user, run.length, run.length === 1 ? "day" : "days", span(run.from, run.to))),
    el("p", { class: "hint-s" }, d ? "Deep answers (🌟 One in a Krillion, 🏮 Deep Cut) count only players who share their answers."
      : "No deep answers yet: they count only players who share their answers."));
}

export function renderLeaderboard(data) {
  if (!Object.keys(data.days || {}).length) return el("p", { class: "empty" }, "No results yet.");
  const inRange = { days: rangeDays(data.days, range, back) };
  const n = Object.keys(inRange.days).length;
  const view = el("div", {},
    el("section", { class: "card leader" },
      el("header", { class: "card-head" }, el("h2", {}, "Leaderboard"), el("span", { class: "count" }, `${n} ${n === 1 ? "day" : "days"}`)),
      rangePicker(data, () => view.replaceWith(renderLeaderboard(data))),
      n ? standingsTable(inRange) : noResults(data)),
    range === "year" ? reviewCard(inRange, rangeLabel(range, data.days, back)) : null,
    tiersTable(inRange));
  return view;
}
