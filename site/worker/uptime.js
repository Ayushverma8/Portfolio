// GET /api/uptime: 90 days of homelab availability from D1, plus recent incidents.
// A "check" is one push from the lab (every 5 minutes). Missing pushes count as
// downtime for every service: if the lab is silent, it isn't up.
const DAYS = 90;
const EXPECTED = 288; // checks per day at 5-minute intervals

export async function onRequestGet({ env }) {
  const since = Date.now() - DAYS * 86400000;
  const { results } = await env.UPTIME.prepare(
    "SELECT ts, ok, total, down FROM checks WHERE ts >= ? ORDER BY ts"
  ).bind(since).all();

  const tz = "America/Toronto";
  const dayOf = (ts) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ts));
  const byDay = new Map();
  for (const r of results) {
    const d = dayOf(r.ts);
    const x = byDay.get(d) || { checks: 0, ok: 0, total: 0 };
    x.checks++; x.ok += r.ok; x.total += r.total;
    byDay.set(d, x);
  }

  const today = dayOf(Date.now());
  const first = results.length ? dayOf(results[0].ts) : today;
  const days = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = dayOf(Date.now() - i * 86400000);
    const x = byDay.get(d);
    if (!results.length || d < first) { days.push({ d, pct: null }); continue; } // before tracking began
    if (!x) { days.push({ d, pct: 0 }); continue; }                      // lab silent all day
    const expected = d === today || d === first ? Math.max(1, x.checks) : EXPECTED; // partial days: judge by checks received
    const coverage = Math.min(1, x.checks / expected);
    days.push({ d, pct: Math.round((x.ok / x.total) * coverage * 1000) / 10 });
  }

  // Incidents: runs of consecutive checks where the same services were down, or gaps > 15 min.
  const incidents = [];
  let cur = null;
  for (let i = 0; i < results.length; i++) {
    const r = results[i], prev = results[i - 1];
    if (prev && r.ts - prev.ts > 15 * 60000) {
      incidents.push({ start: prev.ts, mins: Math.round((r.ts - prev.ts) / 60000), what: "lab offline" });
    }
    if (r.down) {
      if (cur && cur.what === r.down && prev && r.ts - prev.ts <= 15 * 60000) cur.end = r.ts;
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
