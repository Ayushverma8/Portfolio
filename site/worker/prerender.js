// Fills the live-status panels with the last known status before the page is sent,
// so crawlers, AI tools and visitors without JavaScript never see "connecting…".
// theme.js still loads /api/status and keeps the panel live after that.
// Mirrors render() in themes/ayush/assets/js/theme.js; every value is a number or a fixed string.
import { summary } from "./status.js";

const FRESH_MS = 15 * 60 * 1000;
export const LIVE_PATHS = new Set(["/", "/homelab/"]);

function ago(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return "just now";
  if (m < 60) return m + " min ago";
  const h = Math.round(m / 60);
  return h < 48 ? h + " h ago" : Math.round(h / 24) + " d ago";
}

export async function prerender(response, env) {
  const type = response.headers.get("content-type") || "";
  if (response.status !== 200 || !type.includes("text/html") || !env.STATUS) return response;
  let d;
  try { d = await summary(env); } catch { return response; }
  const s = d && d.latest;
  if (!s || !s.up) return response;

  const age = Date.now() - s.at, fresh = age < FRESH_MS;
  const big = { uptime: s.uptime_days + " d", cpu: s.cpu + "%", ram: s.ram + "%", backup: s.backup_ok ? "✓ ok" : "✗ failed" };
  const vitals = `up <b>${s.uptime_days}d</b> · cpu <b>${s.cpu}%</b> · ram <b>${s.ram}%</b> · backup <b>${s.backup_ok ? "✓" : "✗"}</b>`;
  const spark = Array.isArray(d.spark) && d.spark.length
    ? d.spark.map((p) => `<span${p < 100 ? ' class="bad"' : ""} style="height: ${Math.max(12, Math.min(100, +p || 0))}%"></span>`).join("")
    : null;

  const out = new HTMLRewriter()
    .on("[data-live-badge]", {
      element(el) {
        el.setAttribute("class", "live-badge mono " + (fresh ? "fresh" : "stale"));
        el.setInnerContent(fresh ? "live · " + ago(age) : "last seen " + ago(age));
      },
    })
    .on("[data-role]", {
      element(el) {
        const v = s.up[el.getAttribute("data-role")];
        const cls = fresh && v === true ? "up" : v === false ? "down" : "";
        if (cls) el.setAttribute("class", ((el.getAttribute("class") || "") + " " + cls).trim());
      },
    })
    .on("[data-v]", { element(el) { const v = big[el.getAttribute("data-v")]; if (v) el.setInnerContent(v); } })
    .on("[data-vitals]", { element(el) { el.setInnerContent(vitals, { html: true }); } })
    .on("[data-spark]", { element(el) { if (spark) el.setInnerContent(spark, { html: true }); } })
    .on("[data-avail-text]", {
      element(el) { if (spark && d.availability_24h != null) el.setInnerContent("24 h · " + d.availability_24h + "%"); },
    })
    .transform(response);

  const r = new Response(out.body, out);
  r.headers.delete("etag");
  r.headers.delete("content-length");
  r.headers.set("cache-control", "no-cache");
  return r;
}
