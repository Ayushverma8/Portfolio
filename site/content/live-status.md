---
lastmod: "2026-12-20"
title: "Live homelab status with zero inbound ports"
description: "How Ayush Verma publishes live homelab health on ayush.ca without opening a single port: a push-only, allowlisted feed into a Cloudflare Worker, with uptime history and a watchdog that runs off-site."
url: "/projects/live-status/"
schemaType: "TechArticle"
parent: { name: "Projects", url: "/projects/" }
---

The [homelab page](/homelab/) and the tile on the home page show whether my services are up, right now, along with 90 days of history. This is how that works without letting anything on the internet reach my network.

## The problem

I wanted the site to show the lab is healthy, not just say it. The obvious way to do that is to let the website ask the lab, which means opening a port, running a public endpoint, and trusting that endpoint forever. For a status widget, that's a bad trade: the thing meant to prove the lab is well run would become its biggest risk.

So I set three rules:

1. **Nothing connects in.** No open ports, no tunnels into the lab, no public endpoint on my network.
2. **Only an allowlist leaves.** The site gets yes/no per service and a few numbers. Never IPs, hostnames, ports, versions or paths.
3. **The site must cope with the lab being down.** If the lab goes quiet, the page should say so honestly, and I should hear about it.

## The design

**Push, don't pull.** A systemd timer in the lab runs a small Python script every 5 minutes. It checks each service, reads the hypervisor's own status and the backup result, builds the summary, and POSTs it over HTTPS to `ayush.ca/api/status`. The connection is always outbound, so there's nothing on the inside for anyone to reach.

**An allowlist on both ends.** The script only ever builds these keys: one up/down flag per service role, uptime in days, CPU %, RAM % and whether the last backup worked. The Worker checks it again before storing anything. Any unknown key, wrong type or out-of-range number rejects the whole push. The feed can't leak more by accident, even if the script changes.

**A Cloudflare Worker as the only public surface.** The Worker serves the site and handles `/api/status`:

- **POST** needs a bearer token, compared in constant time, plus a 2 KB size limit and at most one push a minute.
- The latest summary and 24 hours of history live in **Workers KV**. Every push is also written to **D1**, which gives the 90-day uptime bars and incident list.
- **GET** is public and read-only. Visitors only ever read what was pushed.

**A watchdog that doesn't live in the lab.** A Worker cron runs every 10 minutes. If no push has arrived in 20 minutes, it emails me once, then again when pushes resume. It runs on Cloudflare, so it still works when the lab is completely off, which is exactly when a watchdog inside the lab would fail.

**Missing data counts as downtime.** In the uptime history, if the lab goes quiet for more than 15 minutes, the whole gap counts as down for every service. If the lab is silent, it isn't up. That makes the numbers less flattering and more honest.

## Trade-offs

- **Freshness.** Data is up to 5 minutes old, and the page says how old ("live · 3 min ago", or "last seen 2 h ago" once it's over 15 minutes). A pull model could be real-time, but would need an open door.
- **Coarse detail.** Up/down per role is less than a full monitoring dashboard. That's deliberate: the detailed alerts go to me privately, and the public page gets the summary.
- **Trusting one token.** The lab's token can only write a summary that passes the allowlist, and it's rate-limited. If it leaked, the worst case is a fake status, not access to anything.

## What went wrong

The first version filled in the numbers with JavaScript after the page loaded. In a browser that looked fine. But search engines, AI tools and anyone with a slow connection got the raw HTML, which said **"connecting…"** with dashes for every number. The panel meant to show reliability looked broken to every crawler.

The fix: the Worker now reads the last known status and writes it into the HTML before sending the page, using Cloudflare's `HTMLRewriter`. Everyone gets real numbers on first load, and the browser script still takes over and keeps them live. If there's no status stored at all, the page falls back to the plain version, so a missing value can never break the page.

## Outcome

- **Zero inbound ports.** The lab never accepts a connection from the internet.
- **Public 90-day uptime**, measured strictly: silence counts as downtime.
- **Off-site alerting** that works when the lab is completely down.
- **A small footprint:** one Python script and a timer in the lab, and a few hundred lines of Worker code.

Stack: Python, systemd, Cloudflare Workers, Workers KV, D1, Cloudflare Email Routing, HTMLRewriter. The site's source is on [GitHub](https://github.com/Ayushverma8/Portfolio).
