#!/usr/bin/env python3
"""Builds site/data/rides.json from the homelab bot's strava.json.

Privacy: only dates, distances, climbing and time leave this script.
No GPS, no activity names (they can mention places), no heart rate, no photos.

Usage: python3 site/tools/rides.py <path/to/strava.json> [site/data/rides.json]
"""
import collections
import json
import sys
from pathlib import Path

src = sys.argv[1]
dst = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / "data" / "rides.json"

acts = [a for a in json.load(open(src)) if a.get("km", 0) > 0]
rides = sorted((a for a in acts if "Ride" in a["type"]), key=lambda a: a["date"])
foot = [a for a in acts if a["type"] in ("Walk", "Run", "Hike")]

days = collections.defaultdict(float)
years = collections.defaultdict(float)
months = [0.0] * 12
for r in rides:
    days[r["date"]] += r["km"]
    years[r["date"][:4]] += r["km"]
    months[int(r["date"][5:7]) - 1] += r["km"]

out = {
    "first": rides[0]["date"],
    "last": rides[-1]["date"],
    "rides": len(rides),
    "km": round(sum(r["km"] for r in rides)),
    "climb": round(sum(r["climb"] for r in rides)),
    "hours": round(sum(r["secs"] for r in rides) / 3600),
    "longest_km": round(max(r["km"] for r in rides), 1),
    "centuries": sum(1 for r in rides if r["km"] >= 100),
    "foot_km": round(sum(a["km"] for a in foot)),
    "foot_count": len(foot),
    "by_year": [
        {"year": y, "km": round(k),
         "rides": sum(1 for r in rides if r["date"][:4] == y),
         "climb": round(sum(r["climb"] for r in rides if r["date"][:4] == y)),
         "longest_km": round(max(r["km"] for r in rides if r["date"][:4] == y), 1),
         "longest_date": max((r for r in rides if r["date"][:4] == y), key=lambda r: r["km"])["date"]}
        for y, k in sorted(years.items())
    ],
    "by_month": [round(k) for k in months],
    "days": {d: round(k, 1) for d, k in sorted(days.items())},
}
dst.write_text(json.dumps(out, indent=1) + "\n")
print(f"{out['rides']} rides, {out['km']} km -> {dst}")
