// Nightly Strava sync: fetch activities, keep only dates and totals, store in KV.
// Mirrors tools/rides.py. No GPS, names, heart rate or photos ever leave this file.
const API = "https://www.strava.com/api/v3";

async function accessToken(env) {
  const refresh = (await env.STATUS.get("strava_refresh")) || env.STRAVA_REFRESH_TOKEN;
  const r = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: env.STRAVA_CLIENT_ID, client_secret: env.STRAVA_CLIENT_SECRET, grant_type: "refresh_token", refresh_token: refresh }),
  });
  if (!r.ok) throw new Error("token refresh " + r.status);
  const t = await r.json();
  if (t.refresh_token && t.refresh_token !== refresh) await env.STATUS.put("strava_refresh", t.refresh_token); // Strava rotates these
  return t.access_token;
}

export async function syncRides(env) {
  const token = await accessToken(env);
  const acts = [];
  for (let page = 1; page <= 20; page++) {
    const r = await fetch(`${API}/athlete/activities?per_page=200&page=${page}`, { headers: { authorization: "Bearer " + token } });
    if (!r.ok) throw new Error("activities " + r.status);
    const batch = await r.json();
    for (const a of batch) {
      if (!(a.distance > 0)) continue;
      acts.push({ date: a.start_date_local.slice(0, 10), type: a.sport_type || a.type, km: a.distance / 1000, secs: a.moving_time || 0, climb: a.total_elevation_gain || 0 });
    }
    if (batch.length < 200) break;
  }
  const data = summarize(acts);
  if (data) await env.STATUS.put("rides", JSON.stringify(data));
  return data;
}

export function summarize(acts) {
  const rides = acts.filter((a) => /Ride/.test(a.type)).sort((a, b) => a.date.localeCompare(b.date));
  if (!rides.length) return null;
  const foot = acts.filter((a) => /^(Walk|Run|Hike|TrailRun)$/.test(a.type));
  const r1 = (x) => Math.round(x * 10) / 10;
  const days = {}, years = {}, months = Array(12).fill(0);
  for (const r of rides) {
    days[r.date] = (days[r.date] || 0) + r.km;
    years[r.date.slice(0, 4)] = (years[r.date.slice(0, 4)] || 0) + r.km;
    months[+r.date.slice(5, 7) - 1] += r.km;
  }
  const sum = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
  return {
    first: rides[0].date,
    last: rides[rides.length - 1].date,
    rides: rides.length,
    km: Math.round(sum(rides, (r) => r.km)),
    climb: Math.round(sum(rides, (r) => r.climb)),
    hours: Math.round(sum(rides, (r) => r.secs) / 3600),
    longest_km: r1(Math.max(...rides.map((r) => r.km))),
    centuries: rides.filter((r) => r.km >= 100).length,
    foot_km: Math.round(sum(foot, (a) => a.km)),
    foot_count: foot.length,
    by_year: Object.keys(years).sort().map((y) => {
      const yr = rides.filter((r) => r.date.startsWith(y));
      const best = yr.reduce((m, r) => (r.km > m.km ? r : m));
      return { year: y, km: Math.round(years[y]), rides: yr.length, climb: Math.round(sum(yr, (r) => r.climb)), longest_km: r1(best.km), longest_date: best.date };
    }),
    by_month: months.map((k) => Math.round(k)),
    days: Object.fromEntries(Object.entries(days).sort().map(([d, k]) => [d, r1(k)])),
  };
}
