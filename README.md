# ayush.ca

My personal portfolio. It started here in 2016 as a hand-written HTML page (its files are still in this repo, just as they were), and it now lives on as a Hugo site at **[ayush.ca](https://ayush.ca)**.

## What's where

| Path | What it is |
|---|---|
| `site/` | The current site: Hugo, with a custom theme in `site/themes/ayush/` |
| everything else at the root | The original 2017–2019 portfolio, kept as it was |

## Run it locally

```bash
hugo server -s site
```

Then open http://localhost:1313.

## Build

```bash
hugo --minify -s site
```

The output goes to `site/public/`. Cloudflare Pages builds from `site/` on every push to `master`.

## Stack

- [Hugo](https://gohugo.io) (extended not required)
- A hand-rolled theme with no JS frameworks
- Hosted on Cloudflare Pages
