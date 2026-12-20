// /api/status handlers: live homelab status for the homepage (used by worker/index.js).
//
// POST: the homelab pushes a small, allowlisted summary every 5 minutes.
//       Needs `Authorization: Bearer <STATUS_TOKEN>` (a Pages secret).
// GET:  anyone can read the latest summary plus 24 h of availability.
//
// Nothing here can reach the homelab: the lab pushes out, visitors only read KV.
// Bindings (Worker settings): KV namespace STATUS, secret STATUS_TOKEN.

const ROLES = ["dns", "proxy", "vpn", "dashboard", "media", "files", "notify", "dev-vm"];
const NUMS = { uptime_days: [0, 36500], cpu: [0, 100], ram: [0, 100] };
const KEY = "status";
const HISTORY = 288;          // 24 h of 5-minute checks
const MIN_GAP_MS = 60_000;    // at most one push a minute
const MAX_BODY = 2048;

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "x-content-type-options": "nosniff", ...extra },
  });

async function sameToken(given, expected) {
  if (!given || !expected) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(given)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// Returns a clean copy with only allowlisted fields, or null if anything is off.
export function clean(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const allowed = new Set(["up", "backup_ok", ...Object.keys(NUMS)]);
  if (Object.keys(input).some((k) => !allowed.has(k))) return null;

  const up = input.up;
  if (!up || typeof up !== "object" || Array.isArray(up)) return null;
  const out = { up: {} };
  for (const [role, v] of Object.entries(up)) {
    if (!ROLES.includes(role) || typeof v !== "boolean") return null;
    out.up[role] = v;
  }
  for (const [k, [lo, hi]] of Object.entries(NUMS)) {
    const v = input[k];
    if (!Number.isInteger(v) || v < lo || v > hi) return null;
    out[k] = v;
  }
  if (typeof input.backup_ok !== "boolean") return null;
  out.backup_ok = input.backup_ok;
  return out;
}

export async function onRequestPost({ request, env }) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!(await sameToken(token, env.STATUS_TOKEN))) return json({ error: "unauthorized" }, 401);

  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_BODY) return json({ error: "too large" }, 413);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ error: "too large" }, 413);

  let body;
  try { body = JSON.parse(text); } catch { return json({ error: "bad json" }, 400); }
  const data = clean(body);
  if (!data) return json({ error: "rejected" }, 422);

  const now = Date.now();
  const prev = (await env.STATUS.get(KEY, "json")) || { history: [] };
  if (prev.latest && now - prev.latest.at < MIN_GAP_MS) return json({ error: "slow down" }, 429);

  const total = Object.keys(data.up).length;
  const ok = Object.values(data.up).filter(Boolean).length;
  const history = [...(prev.history || []), [now, ok, total]].slice(-HISTORY);
  await env.STATUS.put(KEY, JSON.stringify({ latest: { at: now, ...data }, history }));
  if (env.UPTIME) {
    const down = Object.entries(data.up).filter(([, v]) => !v).map(([k]) => k).sort().join(",");
    await env.UPTIME.prepare("INSERT OR REPLACE INTO checks (ts, ok, total, down) VALUES (?, ?, ?, ?)").bind(now, ok, total, down).run();
    if (Math.random() < 0.01) await env.UPTIME.prepare("DELETE FROM checks WHERE ts < ?").bind(now - 100 * 86400000).run();
  }
  return json({ ok: true });
}

// The public view of the latest status: what GET returns and what the HTML is filled with.
export async function summary(env) {
  const stored = await env.STATUS.get(KEY, "json");
  if (!stored || !stored.latest) return null;
  const day = Date.now() - 24 * 3600 * 1000;
  const recent = (stored.history || []).filter(([t]) => t >= day);
  const okSum = recent.reduce((s, [, ok]) => s + ok, 0);
  const totSum = recent.reduce((s, [, , tot]) => s + tot, 0);
  return {
    latest: stored.latest,
    availability_24h: totSum ? Math.round((okSum / totSum) * 1000) / 10 : null,
    spark: recent.slice(-48).map(([, ok, tot]) => (tot ? Math.round((ok / tot) * 100) : 0)),
  };
}

export async function onRequestGet({ env }) {
  const d = await summary(env);
  return json(d || { latest: null }, 200, { "cache-control": "public, max-age=60" });
}
