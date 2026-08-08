"""
Generate dashboard-data.json from reviews.json.
Per-destination aggregated stats for the Dimension View.
Target: < 100 KB (vs 8.7 MB reviews.json)

NOTE: reviews.json may contain literal NaN values written by Python's
json.dump() when float('nan') is in the data. Those are invalid JSON.
This script sanitizes the file before reading if NaN is detected.
"""
import json
import math
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REVIEWS_PATH = os.path.join(BASE, "public", "data", "reviews.json")
OUT_PATH = os.path.join(BASE, "public", "data", "dashboard-data.json")

# ── Sanitize reviews.json if it contains bare NaN (invalid JSON) ──────────────
with open(REVIEWS_PATH, encoding="utf-8") as f:
    raw = f.read()

if ":NaN" in raw:
    print("⚠  Detected bare NaN in reviews.json — sanitizing to null…")
    fixed = raw.replace(":NaN,", ":null,").replace(":NaN}", ":null}").replace(":NaN]", ":null]")
    with open(REVIEWS_PATH, "w", encoding="utf-8") as f:
        f.write(fixed)
    nan_count = raw.count(":NaN")
    print(f"   Replaced {nan_count} NaN → null and saved reviews.json")
    raw = fixed

reviews = json.loads(raw)
print(f"Loaded {len(reviews)} reviews")

ASPECTS = ["service", "taste", "price", "ambience", "facility"]

dest_map: dict = {}

for r in reviews:
    d = r["destination"]
    if d not in dest_map:
        dest_map[d] = {
            "count": 0,
            "stars_sum": 0.0,
            "stars_count": 0,
            "positive": 0,
            "neutral": 0,
            "negative": 0,
            "unknown": 0,
            "rating_dist": {"1": 0, "2": 0, "3": 0, "4": 0, "5": 0},
            "aspects": {
                asp: {"mentioned": 0, "positive": 0} for asp in ASPECTS
            },
        }

    dm = dest_map[d]
    dm["count"] += 1

    stars = r.get("stars")
    # Guard: skip None and any float NaN that survived sanitization
    if stars is not None and not (isinstance(stars, float) and math.isnan(stars)):
        dm["stars_sum"] += stars
        dm["stars_count"] += 1
        key = str(int(stars))
        if key in dm["rating_dist"]:
            dm["rating_dist"][key] += 1

    sent = r.get("rating_sentiment", "unknown")
    if sent in ("positive", "neutral", "negative", "unknown"):
        dm[sent] += 1

    for asp in ASPECTS:
        if r.get(f"{asp}_mentioned"):
            dm["aspects"][asp]["mentioned"] += 1
            if r.get(f"{asp}_label") == "positive":
                dm["aspects"][asp]["positive"] += 1

# Build output destinations list
destinations = []
for dest, data in dest_map.items():
    avg_rating = None
    if data["stars_count"] > 0:
        avg_rating = round(data["stars_sum"] / data["stars_count"], 4)

    aspects_out = {}
    for asp in ASPECTS:
        t = data["aspects"][asp]["mentioned"]
        p = data["aspects"][asp]["positive"]
        aspects_out[asp] = {
            "mentioned": t,
            "positive_share": round(p / t, 4) if t > 0 else 0.0,
        }

    destinations.append({
        "destination": dest,
        "count": data["count"],
        "avg_rating": avg_rating,
        "positive": data["positive"],
        "neutral": data["neutral"],
        "negative": data["negative"],
        "unknown": data["unknown"],
        "rating_dist": data["rating_dist"],
        "aspects": aspects_out,
    })

destinations.sort(key=lambda x: x["destination"])

output = {"destinations": destinations}

with open(OUT_PATH, "w", encoding="utf-8") as f:
    json.dump(output, f, separators=(",", ":"), ensure_ascii=False)

size_kb = os.path.getsize(OUT_PATH) / 1024
print(f"Written: {OUT_PATH}")
print(f"Size: {size_kb:.1f} KB  (vs 8900 KB reviews.json)")
print(f"Destinations: {len(destinations)}")
print("Sample:", destinations[0]["destination"], "—", destinations[0]["count"], "reviews")

