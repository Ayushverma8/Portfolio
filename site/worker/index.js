// Worker entry for ayush.ca: canonical host, /api/status, static files,
// and strict security headers on every response.
import { onRequestGet, onRequestPost } from "./status.js";
import { onRequestGet as uptimeGet } from "./uptime.js";
import { watchdog } from "./watchdog.js";
import { prerender, LIVE_PATHS } from "./prerender.js";

const CSP = [
  "default-src 'none'",
  "script-src 'self' https://static.cloudflareinsights.com", // Cloudflare Web Analytics (cookieless)
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'", // chart bar heights only; no inline <style> or scripts
  "img-src 'self' data:",
  "connect-src 'self' https://cloudflareinsights.com",
  "font-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = {
  "content-security-policy": CSP,
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
  "x-permitted-cross-domain-policies": "none",
};

function secure(response) {
  const r = new Response(response.body, response); // make headers mutable
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) r.headers.set(k, v);
  return r;
}

// RFC 9116: where to report security issues.
const SECURITY_TXT = `Contact: mailto:hi@ayush.ca
Expires: 2027-12-31T23:59:59Z
Preferred-Languages: en
Canonical: https://ayush.ca/.well-known/security.txt
`;

const MTA_STS = `version: STSv1
mode: enforce
mx: *.mx.cloudflare.net
max_age: 604800
`;

async function route(request, env) {
  const url = new URL(request.url);
  if (url.pathname === "/.well-known/security.txt" || url.pathname === "/security.txt") {
    return new Response(SECURITY_TXT, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } });
  }
  // MTA-STS: senders must deliver to my MX over verified TLS.
  if (url.hostname === "mta-sts.ayush.ca") {
    if (url.pathname !== "/.well-known/mta-sts.txt") return new Response("not found", { status: 404 });
    return new Response(MTA_STS, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } });
  }
  // One canonical host: www.ayush.ca -> ayush.ca (keeps path and query).
  if (url.hostname === "www.ayush.ca") {
    url.hostname = "ayush.ca";
    return new Response(null, { status: 301, headers: { location: url.toString() } });
  }
  if (url.pathname === "/api/uptime") {
    if (request.method !== "GET") return new Response("method not allowed", { status: 405, headers: { allow: "GET" } });
    if (!env.UPTIME) return Response.json({ days: [], overall: null, incidents: [] });
    return uptimeGet({ request, env });
  }
  if (url.pathname === "/api/status") {
    if (!env.STATUS) {
      return request.method === "GET"
        ? Response.json({ latest: null }, { headers: { "cache-control": "no-store" } })
        : Response.json({ error: "status storage not configured" }, { status: 503 });
    }
    if (request.method === "GET") return onRequestGet({ request, env });
    if (request.method === "POST") return onRequestPost({ request, env });
    return new Response("method not allowed", { status: 405, headers: { allow: "GET, POST" } });
  }
  const asset = await env.ASSETS.fetch(request);
  if (request.method === "GET" && LIVE_PATHS.has(url.pathname)) return prerender(asset, env);
  return asset;
}

export default {
  async fetch(request, env) {
    return secure(await route(request, env));
  },
  async scheduled(event, env, ctx) {
    // Nightly: rebuild so build-time GitHub data stays fresh.
    if (event.cron === "17 9 * * *") {
      if (env.DEPLOY_HOOK) ctx.waitUntil(fetch(env.DEPLOY_HOOK, { method: "POST" }));
      return;
    }
    // Every 10 minutes: alert if the homelab goes silent.
    ctx.waitUntil(watchdog(env));
  },
};
