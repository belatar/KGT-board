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

// Ranges for History and the Leaderboard: the calendar month and year of the newest results (Krillion's date, not the viewer's
// clock), or everything. The full history stays stored either way. Month and year step back with `back`.
export const RANGES = ["month", "year", "all"];
export const DEFAULT_RANGE = "month";
const newestDate = days => Object.values(days || {}).reduce((m, d) => d.date > m ? d.date : m, "");
// back: how many months or years before the newest results (the step arrows); all time ignores it.
const rangeKey = (newest, range, back) => {
  const [y, m] = newest.split("-").map(Number);
  if (range === "year") return String(y - back);
  return new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 7);
};
export function rangeDays(days, range, back = 0) {
  const len = range === "month" ? 7 : range === "year" ? 4 : 0;
  const newest = newestDate(days);
  if (!len || !newest) return days || {};
  const key = rangeKey(newest, range, back);
  const out = {};
  for (const [k, d] of Object.entries(days)) if (d.date.slice(0, len) === key) out[k] = d;
  return out;
}
// How many steps back there are: to the month or year of the oldest results.
export function rangeBack(days, range) {
  const dates = Object.values(days || {}).map(d => d.date).sort();
  if (!dates.length || (range !== "month" && range !== "year")) return 0;
  const [y0, m0] = dates[0].split("-").map(Number), [y1, m1] = dates.at(-1).split("-").map(Number);
  return range === "year" ? y1 - y0 : (y1 - y0) * 12 + m1 - m0;
}
// "December 2026", "2026", "All time".
export function rangeLabel(range, days, back = 0) {
  if (range !== "month" && range !== "year") return "All time";
  const key = rangeKey(newestDate(days) || krillionDate(), range, back);
  if (range === "year") return key;
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

// Elo (from LGT's eloHistory): every dive is a round of duels, each player against everyone else who played that day. More points win,
// the same score is a draw. The duels are averaged over the opponents, so one dive moves a rating by less than ELO_K
// however many friends played. Nothing is stored: the ratings are worked out from the whole history, whatever range is picked.
//
// Skipping must not pay (the numbers come from simulated seasons with cheaters and honest irregular players). A finished
// day a listed friend missed uses up a freeze, or without one counts as last place; after `maxAbsent` missed days in a
// row the rating pauses. Provisional (faster, shown with "?"): the first `newDays` dives, and `backDays` after `away`
// missed days. Days the history lacks (the owner didn't dive, so Krillion kept the leaderboard locked) count for nobody.
export const ELO_START = 1000;
export const ELO_K = 48; // one dive a day: about the same daily swings as LGT's 16 with nine games a day (simulated)
export const ELO_RULES = { freezes: 3, earn: 14, maxAbsent: 3, newDays: 10, away: 30, backDays: 5, fast: 2 };
export const eloExpect = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));

// { players: { <user>: { user, elo, peak, dives, freezes, missed, provisional, paused } }, byDate: { <date>: { <user>: change } },
// frozen: { <date>: [users who used a freeze] } }. missed: days that used a freeze or counted as last place. Ratings and
// changes are whole numbers that add up (a change is the difference of the rounded ratings). Kept per `days` object and day.
const eloCache = new WeakMap();
export function eloHistory(days, today = krillionDate()) {
  const cached = eloCache.get(days);
  if (cached?.today === today) return cached.out;
  const R = ELO_RULES, exact = {}, own = {}, players = {}, byDate = {}, frozen = {};
  for (const day of dayList(days).reverse()) {
    const played = Object.entries(day.rows || {}).filter(([, r]) => r.score != null).map(([user, r]) => ({ user, score: r.score, elo: exact[user] ?? ELO_START }));
    const changes = byDate[day.date] = {}, sum = {};
    if (played.length < 2) continue;
    for (const { user } of played) {
      players[user] ||= { user, elo: ELO_START, peak: ELO_START, dives: 0, freezes: R.freezes, missed: 0 };
      const o = own[user] ||= { absent: 0, fast: R.newDays };
      if (o.absent >= R.away) o.fast = Math.max(o.fast, R.backDays);
      sum[user] = 0;
    }
    const k = user => ELO_K * (own[user].fast > 0 ? R.fast : 1);
    for (const a of played) for (const b of played) {
      if (a !== b) sum[a.user] += k(a.user) / (played.length - 1) * ((a.score > b.score ? 1 : a.score < b.score ? 0 : 0.5) - eloExpect(a.elo, b.elo));
    }
    if (day.date < today) {
      for (const [user, r] of Object.entries(day.rows)) {
        const p = players[user], o = own[user];
        if (r.score != null || !p || ++o.absent > R.maxAbsent) continue;
        p.missed++;
        if (p.freezes > 0) { p.freezes--; (frozen[day.date] ||= []).push(user); continue; }
        sum[user] = 0;
        for (const b of played) { // last place: everyone who played wins the duel
          const v = eloExpect(exact[user] ?? ELO_START, b.elo) / played.length;
          sum[user] -= k(user) * v;
          sum[b.user] += k(b.user) * v;
        }
      }
    }
    for (const { user } of played) {
      const p = players[user], o = own[user];
      o.absent = 0;
      o.fast--;
      if (++p.dives % R.earn === 0) p.freezes = Math.min(R.freezes, p.freezes + 1);
    }
    for (const user of Object.keys(sum)) {
      const p = players[user], before = p.elo;
      exact[user] = (exact[user] ?? ELO_START) + sum[user];
      p.elo = Math.round(exact[user]);
      p.peak = Math.max(p.peak, p.elo);
      changes[user] = p.elo - before;
    }
  }
  for (const [user, p] of Object.entries(players)) Object.assign(p, { provisional: own[user].fast > 0, paused: own[user].absent > R.maxAbsent });
  const out = { players, byDate, frozen };
  eloCache.set(days, { today, out });
  return out;
}

// Everyone's rating, best first, with the change on the newest day and in its month (null when it didn't change).
export function eloTable(days, today) {
  const { players, byDate } = eloHistory(days, today), newest = newestDate(days), latest = byDate[newest] || {}, month = {};
  for (const [date, c] of Object.entries(byDate)) if (date.slice(0, 7) === newest.slice(0, 7)) for (const [user, v] of Object.entries(c)) month[user] = (month[user] || 0) + v;
  return Object.values(players).map(p => ({ ...p, change: latest[p.user] ?? null, month: month[p.user] ?? null }))
    .sort((a, b) => b.elo - a.elo || a.user.localeCompare(b.user));
}

// The year review on the Leaderboard (for the days of one year, rangeDays(days, "year", back)), or null without results.
// player: most points (ties: better average rank, then name). bestDay: highest score on one day (ties: earlier day,
// then name). deep: most 🌟 One in a Krillion + 🏮 Deep Cut answers (ties: more 🌟, then name), only from shared
// answers, null when there are none. run: most stored days played in a row (ties: name); a day the history lacks
// doesn't break a run, a day with the player "yet to dive" does.
export function yearReview(days) {
  const list = dayList(days).reverse();
  if (!list.length) return null;
  const all = standings(days);
  if (!all.length) return null;
  const p = [...all].sort((a, b) => b.total - a.total || a.avgRank - b.avgRank || a.user.localeCompare(b.user))[0];
  let best = null;
  const deep = {}, run = {}, cur = {};
  for (const day of list) {
    const played = new Set();
    for (const [user, r] of Object.entries(day.rows || {})) {
      if (r.score == null) continue;
      played.add(user);
      if (!best || r.score > best.score || (r.score === best.score && day.date === best.date && user < best.user)) {
        best = { user, score: r.score, date: day.date, dayNumber: day.dayNumber ?? null };
      }
      for (const a of r.answers || []) {
        if (a.tier !== "krillion" && a.tier !== "deepcut") continue;
        const x = deep[user] ||= { user, count: 0, krillion: 0, deepcut: 0 };
        x.count++; x[a.tier]++;
      }
    }
    for (const user of new Set([...Object.keys(cur), ...played])) {
      if (!played.has(user)) { cur[user] = null; continue; }
      const c = cur[user] = cur[user] ? { ...cur[user], length: cur[user].length + 1, to: day.date } : { user, length: 1, from: day.date, to: day.date };
      if (!run[user] || c.length > run[user].length) run[user] = c;
    }
  }
  const top = (xs, cmp) => xs.sort((a, b) => cmp(a, b) || a.user.localeCompare(b.user))[0] || null;
  return {
    from: list[0].date, to: list.at(-1).date, days: list.length,
    player: { user: p.user, total: p.total, played: p.played, avgRank: p.avgRank },
    bestDay: best,
    deep: top(Object.values(deep), (a, b) => b.count - a.count || b.krillion - a.krillion),
    run: top(Object.values(run), (a, b) => b.length - a.length)
  };
}
