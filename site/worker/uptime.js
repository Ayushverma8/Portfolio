// GET /api/uptime: 90 days of homelab availability from D1, plus recent incidents.
// A "check" is one push from the lab (every 5 minutes). If the lab is silent for more
// than 15 minutes it isn't up: the whole silent stretch counts as downtime for every
// service. Measured in time, not number of checks, so a change in how often the lab
// pushes never looks like an outage.
const DAYS = 90;
const DAY_MS = 86400000;
const MAX_GAP_MS = 15 * 60000;
const DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" });
const dayOf = (ts) => DATE.format(new Date(ts));
const addDays = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * DAY_MS).toISOString().slice(0, 10);

// Midnight in Toronto is 04:00 or 05:00 UTC, depending on daylight saving.
function startOf(d) {
  const t = Date.parse(d + "T04:00:00Z");
  return dayOf(t) === d ? t : t + 3600000;
}

// Availability per day, oldest first. `rows` are checks sorted by time.
export function dailyUptime(rows, now) {
  const today = dayOf(now);
  const silent = []; // [from, to] stretches with no checks
  for (let i = 0; i < rows.length; i++) {
    const next = i + 1 < rows.length ? rows[i + 1].ts : now;
    if (next - rows[i].ts > MAX_GAP_MS) silent.push([rows[i].ts, next]);
  }
  const days = [];
  let r = 0;
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const from = Math.max(startOf(d), rows.length ? rows[0].ts : Infinity); // first day starts at the first check
    const to = Math.min(startOf(addDays(d, 1)), now);
    let ok = 0, total = 0;
    for (; r < rows.length && rows[r].ts < to; r++) { ok += rows[r].ok; total += rows[r].total; }
    if (from >= to) { days.push({ d, pct: null }); continue; } // before tracking began
    const quiet = silent.reduce((s, [a, b]) => s + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0);
    if (!total) { days.push({ d, pct: quiet ? 0 : null }); continue; } // silent all day, or just past midnight
    days.push({ d, pct: Math.round((ok / total) * (1 - quiet / (to - from)) * 1000) / 10 });
  }
  return days;
}

export async function onRequestGet({ env }) {
  const now = Date.now();
  const { results } = await env.UPTIME.prepare(
    "SELECT ts, ok, total, down FROM checks WHERE ts >= ? ORDER BY ts"
  ).bind(now - DAYS * DAY_MS).all();
  const days = dailyUptime(results, now);

  // Incidents: runs of consecutive checks where the same services were down, or gaps > 15 min.
  const incidents = [];
  let cur = null;
  for (let i = 0; i < results.length; i++) {
    const r = results[i], prev = results[i - 1];
    if (prev && r.ts - prev.ts > MAX_GAP_MS) {
      incidents.push({ start: prev.ts, mins: Math.round((r.ts - prev.ts) / 60000), what: "lab offline" });
    }
    if (r.down) {
      if (cur && cur.what === r.down && prev && r.ts - prev.ts <= MAX_GAP_MS) cur.end = r.ts;
      else { if (cur) incidents.push(fin(cur)); cur = { start: r.ts, end: r.ts, what: r.down }; }
    } else if (cur) { incidents.push(fin(cur)); cur = null; }
  }
  if (cur) incidents.push(fin(cur));
  function fin(c) { return { start: c.start, mins: Math.max(5, Math.round((c.end - c.start) / 60000) + 5), what: c.what.replace(/,/g, ", ") + " down" }; }

  const counted = days.filter((x) => x.pct !== null);
  const overall = counted.length ? Math.round((counted.reduce((s, x) => s + x.pct, 0) / counted.length) * 100) / 100 : null;
  return Response.json(
    { days, overall, tracked_days: counted.length, incidents: incidents.sort((a, b) => b.start - a.start).slice(0, 8) },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
