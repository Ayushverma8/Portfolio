# ayush.ca

[![ci](https://github.com/Ayushverma8/Portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/Ayushverma8/Portfolio/actions/workflows/ci.yml)
[![site](https://img.shields.io/badge/live-ayush.ca-2d6a4f)](https://ayush.ca)

Source for **[ayush.ca](https://ayush.ca)**: the personal site of Ayush Verma, an infrastructure and DevOps engineer in Toronto.

This repo has been my portfolio since 2016. The hand-written 2017 site is still at the root, untouched; the current site lives in `site/`.

## What's on the site

- **Homelab** with a **live status panel**: my Proxmox lab pushes an anonymised health summary every 5 minutes.
- **Rides**: cycling stats, a riding calendar and the Canadian riding season, built from Strava totals (no routes or locations).
- A Toronto-skyline homepage, light and dark mode, and no tracking.

## How it works

```
GitHub (master) ──► Cloudflare Workers Builds ──► hugo --minify ──► Worker + static assets ──► ayush.ca
                                                                        ▲
homelab (systemd timer, every 5 min) ── HTTPS POST, bearer token ───────┘  /api/status  (KV-backed)
```

- **Static site:** Hugo, with a custom theme (`site/themes/ayush/`). No frameworks, about 5 KB of vanilla JS.
- **Edge:** a small Cloudflare Worker (`site/worker/`) serves the build, redirects `www`, and adds strict security headers.
- **Live status:** the lab only pushes out. Nothing on the internet can reach in. The endpoint accepts an allowlisted schema with size and rate limits, and visitors can only read.

## Security

Strict CSP with no inline scripts, HSTS, TLS 1.2+, DNSSEC, CAA, DMARC `p=reject`, and `gitleaks` on every push.
Found an issue? See [security.txt](https://ayush.ca/.well-known/security.txt).

## Layout

| Path | What it is |
|---|---|
| `site/` | The current site: content, theme, Worker, `wrangler.jsonc` |
| `.github/workflows/` | CI: pinned Hugo build and a full-history secret scan |
| everything else at the root | The original 2017 portfolio, kept as it was |

## Run locally

```bash
hugo server -s site
```

Requires Hugo 0.170+. Pushes to `master` deploy automatically.

## License

Code (theme, Worker, scripts): MIT. Writing, images and personal data: all rights reserved.
