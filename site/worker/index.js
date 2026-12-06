// Worker entry for ayush.ca: /api/status goes to the status handler,
// everything else is served from the Hugo build in ./public.
import { onRequestGet, onRequestPost } from "./status.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    // One canonical host: www.ayush.ca -> ayush.ca (keeps path and query).
    if (url.hostname === "www.ayush.ca") {
      url.hostname = "ayush.ca";
      return Response.redirect(url.toString(), 301);
    }
    if (pathname === "/api/status") {
      if (!env.STATUS) {
        // Storage not bound yet: say "no data" instead of failing.
        return request.method === "GET"
          ? Response.json({ latest: null }, { headers: { "cache-control": "no-store" } })
          : Response.json({ error: "status storage not configured" }, { status: 503 });
      }
      if (request.method === "GET") return onRequestGet({ request, env });
      if (request.method === "POST") return onRequestPost({ request, env });
      return new Response("method not allowed", { status: 405, headers: { allow: "GET, POST" } });
    }
    return env.ASSETS.fetch(request);
  },
};
