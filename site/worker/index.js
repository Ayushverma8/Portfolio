// Worker entry for ayush.ca: canonical host, /api/status, static files,
// and strict security headers on every response.
import { onRequestGet, onRequestPost } from "./status.js";

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'", // chart bar heights only; no inline <style> or scripts
  "img-src 'self' data:",
  "connect-src 'self'",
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

async function route(request, env) {
  const url = new URL(request.url);
  // One canonical host: www.ayush.ca -> ayush.ca (keeps path and query).
  if (url.hostname === "www.ayush.ca") {
    url.hostname = "ayush.ca";
    return new Response(null, { status: 301, headers: { location: url.toString() } });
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
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request, env) {
    return secure(await route(request, env));
  },
};
