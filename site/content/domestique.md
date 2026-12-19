---
lastmod: "2026-12-19"
title: "Domestique, a Hugo theme for cyclists"
description: "Domestique is a free, open-source Hugo theme for cyclists by Ayush Verma: ride stats, a riding calendar, season charts, goals, ride reports and a bike garage. No trackers, no web fonts."
url: "/projects/domestique/"
schemaType: "TechArticle"
parent: { name: "Projects", url: "/projects/" }
software:
  name: "Domestique"
  description: "A fast, privacy-first Hugo theme for cyclists."
  repo: "https://github.com/Ayushverma8/hugo-theme-domestique"
  demo: "https://ayushverma8.github.io/hugo-theme-domestique/"
  license: "https://opensource.org/licenses/MIT"
---

**Domestique** is a free, open-source [Hugo](https://gohugo.io) theme for cyclists. It shows your riding as a calendar, a season, a set of goals and a garage of bikes, and gives you somewhere to write up the rides worth remembering. I built it out of the [rides](/rides/) page on this site.

[Live demo](https://ayushverma8.github.io/hugo-theme-domestique/) · [Source on GitHub](https://github.com/Ayushverma8/hugo-theme-domestique) · MIT licence

> *Domestique*: the rider who works for the team. This theme stays out of the way and carries the numbers.

## Features

- **Ride stats dashboard:** total distance, rides, time in the saddle, climbing and your longest ride.
- **Riding calendar:** a heatmap of every ride on every day of the year.
- **Season chart:** distance by month, with off-season months greyed out.
- **Goals:** progress bars against any distance or climbing target.
- **Ride reports:** posts with distance, climbing, moving time, average speed and bike, from front matter.
- **Garage:** your bikes, their components and your kit, from a data file.
- **Metric or imperial:** one setting switches every number.
- **Light and dark mode**, following the system setting.
- **Private and fast:** no trackers, no cookies, no web fonts, no external requests.
- **Strava import:** a small script turns a Strava export into the stats file, keeping only dates and distances. No routes or locations are published.

## Quick start

Needs Hugo 0.158.0 or newer.

```bash
hugo new site my-rides && cd my-rides
git init
git submodule add https://github.com/Ayushverma8/hugo-theme-domestique.git themes/hugo-theme-domestique
echo 'theme = "hugo-theme-domestique"' >> hugo.toml
hugo server
```

Then copy `themes/hugo-theme-domestique/exampleSite/*` into your site to start from the demo. The [README](https://github.com/Ayushverma8/hugo-theme-domestique#readme) covers the data format and every page type.
