// The history: merging each check into `days` and the numbers the board shows. No I/O, so it's shared by the
// checker (Node) and the board page (browser) and covered by test/days.test.js.
//
// days: { "<date>": { date, dayNumber?, prompts?: [text], updatedAt, rows: { <username>: { score, answers? } } } }
//   date       Krillion's day (US Eastern), the key. Never the local date.
//   score      null = a friend who hasn't played (yet).
//   answers    [{ answer, tier, score }] per prompt, only when the player shares answers.
// Ranks aren't stored: they follow from the scores (ties share a place).

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const stripTime = ({ updatedAt, ...rest }) => rest;

// Merges one /api/friends answer into days. today: /api/today's answer (for the day number and prompts) or null.
// Returns { locked } while the owner hasn't finished today's dive, else { date, played, total, changed }.
export function mergeFriends(days, friends, today, at) {
  if (!friends || !friends.unlocked) return { locked: true };
  if (typeof friends.date !== "string" || !Array.isArray(friends.leaderboard)) {
    throw Object.assign(new Error("Krillion's friends leaderboard looks unexpected (no date or leaderboard). The site may have changed."), { kind: "format" });
  }
  const date = friends.date;
  const prev = days[date];
  const day = prev ? structuredClone(prev) : { date, rows: {} };
  if (today && today.date === date) {
    if (today.dayNumber != null) day.dayNumber = today.dayNumber;
    if (Array.isArray(today.prompts) && today.prompts.length) day.prompts = today.prompts.map(p => p.text);
  }
  for (const e of friends.leaderboard) {
    if (!e || typeof e.username !== "string") continue;
    const old = day.rows[e.username] || { score: null };
    const row = { score: e.score ?? old.score ?? null };
    if (Array.isArray(e.answers) && e.answers.length) {
      row.answers = e.answers.map(a => ({ answer: a.answer ?? null, tier: a.tier ?? null, score: a.score ?? 0 }));
      if (!day.prompts) day.prompts = e.answers.map(a => a.prompt);
    } else if (old.answers) {
      row.answers = old.answers;
    }
    day.rows[e.username] = row;
  }
  const rows = Object.values(day.rows);
  const res = { date, played: rows.filter(r => r.score != null).length, total: rows.length, changed: false };
  if (prev && sameJson(stripTime(prev), stripTime(day))) return res;
  day.updatedAt = at;
  days[date] = day;
  res.changed = true;
  return res;
}

// Krillion's answer tiers (krillion.io, 2026-11-27), deepest first: emoji and points per prompt. A miss is ⬛.
export const TIERS = {
  krillion: { name: "One in a Krillion", emoji: "🌟", score: 100 },
  deepcut: { name: "Deep Cut", emoji: "🏮", score: 85 },
  rare: { name: "Rare", emoji: "🦑", score: 60 },
  schooler: { name: "Schooler", emoji: "🐟", score: 30 },
  tooclever: { name: "Too Clever", emoji: "🤡", score: 15 },
  plankton: { name: "Plankton", emoji: "🫧", score: 10 }
};
export const MISS = { name: "Miss", emoji: "⬛", score: 0 };
const depth = t => (TIERS[t] || MISS).score;

// The deepest tier among a player's answers, or null (no shared answers, or only misses).
export function deepestTier(answers) {
  let best = null;
  for (const a of answers || []) if (TIERS[a.tier] && (!best || depth(a.tier) > depth(best))) best = a.tier;
  return best;
}

// A day's rows, best first: [{ user, score, rank, deepest, answers? }]. Ties share a place (1, 1, 3); not played:
// rank null, last.
export function rankDay(day) {
  const rows = Object.entries(day.rows || {}).map(([user, r]) => ({ user, ...r, deepest: deepestTier(r.answers) }));
  const played = rows.filter(r => r.score != null).sort((a, b) => b.score - a.score || a.user.localeCompare(b.user));
  played.forEach((r, i) => { r.rank = i && played[i - 1].score === r.score ? played[i - 1].rank : i + 1; });
  const waiting = rows.filter(r => r.score == null).sort((a, b) => a.user.localeCompare(b.user)).map(r => ({ ...r, rank: null }));
  return [...played, ...waiting];
}

export const dayList = days => Object.values(days || {}).sort((a, b) => b.date.localeCompare(a.date));

// Krillion's day ("2026-11-28") at a moment: it changes at midnight US Eastern, whatever the viewer's time zone.
const etDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
export const krillionDate = (now = new Date()) => etDay.format(now);

// What Today shows: the saved day while it's still Krillion's day, else an empty day (the owner hasn't finished
// the new dive yet, so the friends leaderboard is still locked) with the date and, if known, the day number.
export function todayDay(days, now = new Date()) {
  const date = krillionDate(now);
  if (days && days[date]) return { day: days[date] };
  const last = dayList(days).find(d => d.dayNumber != null && d.date < date);
  const gap = last ? Math.round((Date.parse(date) - Date.parse(last.date)) / 864e5) : 0;
  return { day: null, date, dayNumber: last ? last.dayNumber + gap : null };
}

export const DEFAULT_SORT = { key: "total", dir: -1 };

// Everyone who ever played, over all days: days played, average rank, total and per-day points, the deepest tier
// and how often each tier was hit (tiers: null when the player never shared answers; answered = answers counted).
// sort: { key, dir } (dir 1 ascending, -1 descending); ties fall back to total points, then name.
export function standings(days, sort = DEFAULT_SORT) {
  const acc = {};
  for (const day of Object.values(days || {})) {
    for (const r of rankDay(day).filter(r => r.rank != null)) {
      const s = acc[r.user] ||= { user: r.user, played: 0, rankSum: 0, total: 0, tiers: null, answered: 0 };
      s.played++;
      s.rankSum += r.rank;
      s.total += r.score;
      for (const a of r.answers || []) {
        s.tiers ||= Object.fromEntries([...Object.keys(TIERS), "miss"].map(k => [k, 0]));
        s.tiers[TIERS[a.tier] ? a.tier : "miss"]++;
        s.answered++;
      }
    }
  }
  const list = Object.values(acc).map(s => ({
    user: s.user, played: s.played, avgRank: round1(s.rankSum / s.played), total: s.total,
    perDay: Math.round(s.total / s.played),
    deepest: s.tiers ? Object.keys(TIERS).find(k => s.tiers[k] > 0) || null : null,
    tiers: s.tiers, answered: s.answered
  }));
  const val = (x, key) => key === "deepest" ? (x.deepest ? depth(x.deepest) : -1) : x[key];
  const cmp = (a, b, key) => typeof a[key] === "string" && key !== "deepest" ? a[key].localeCompare(b[key]) : val(a, key) - val(b, key);
  return list.sort((a, b) => sort.dir * cmp(a, b, sort.key) || b.total - a.total || a.user.localeCompare(b.user));
}

const round1 = v => Math.round(v * 10) / 10;
