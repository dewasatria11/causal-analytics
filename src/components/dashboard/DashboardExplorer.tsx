"use client";

import { useEffect, useMemo, useState } from "react";
import type { AspectName, DashboardData, DestinationStats } from "@/lib/types";

const ASPECTS: AspectName[] = ["service", "taste", "price", "ambience", "facility"];
const TOTAL_REVIEWS = 13489;

function fmt(n: number) {
  return new Intl.NumberFormat("id-ID").format(n);
}

function computeStats(
  dests: DestinationStats[],
  rating: string,
  sentiment: string,
) {
  let total = 0;
  let starsSum = 0;
  let starsCount = 0;
  let posCount = 0;
  let sentimentTotal = 0;
  const ratingDist: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  const aspMentioned: Record<AspectName, number> = { service: 0, taste: 0, price: 0, ambience: 0, facility: 0 };
  const aspPositive: Record<AspectName, number> = { service: 0, taste: 0, price: 0, ambience: 0, facility: 0 };

  for (const dest of dests) {
    const hasSent = sentiment !== "all";
    const hasRat = rating !== "all";

    const sentCount =
      hasSent
        ? (dest[sentiment as "positive" | "neutral" | "negative"] ?? 0)
        : dest.count;

    if (sentCount === 0) continue;

    if (hasRat) {
      const rCount = dest.rating_dist[rating] ?? 0;
      if (rCount === 0) continue;
      const matchCount = hasSent
        ? Math.round((rCount / dest.count) * sentCount)
        : rCount;
      if (matchCount === 0) continue;
      total += matchCount;
      ratingDist[rating] += rCount;
      starsSum += Number(rating) * rCount;
      starsCount += rCount;
    } else {
      total += sentCount;
      for (const [s, cnt] of Object.entries(dest.rating_dist)) {
        ratingDist[s] += cnt as number;
        starsSum += Number(s) * (cnt as number);
        starsCount += cnt as number;
      }
    }

    posCount += hasSent
      ? (sentiment === "positive" ? sentCount : 0)
      : dest.positive;
    sentimentTotal += hasSent
      ? sentCount
      : dest.positive + dest.neutral + dest.negative;

    for (const asp of ASPECTS) {
      const a = dest.aspects[asp];
      if (!a) continue;
      aspMentioned[asp] += a.mentioned;
      aspPositive[asp] += Math.round(a.positive_share * a.mentioned);
    }
  }

  const avgRating = starsCount > 0 ? starsSum / starsCount : 0;
  const posShare = sentimentTotal > 0 ? posCount / sentimentTotal : 0;
  const aspectStats = ASPECTS.map((name) => ({
    name,
    mentioned: aspMentioned[name],
    positiveShare: aspMentioned[name] > 0 ? aspPositive[name] / aspMentioned[name] : 0,
  }));

  return { total, avgRating, posShare, ratingDist, aspectStats };
}

export default function DashboardExplorer() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [destination, setDestination] = useState("all");
  const [rating, setRating] = useState("all");
  const [sentiment, setSentiment] = useState("all");
  const [aspect, setAspect] = useState("all");

  useEffect(() => {
    fetch("/data/dashboard-data.json")
      .then((r) => r.json())
      .then((d: DashboardData) => setData(d))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo((): DestinationStats[] => {
    if (!data) return [];
    let dests = data.destinations;
    if (destination !== "all") dests = dests.filter((d) => d.destination === destination);
    if (aspect !== "all") {
      const asp = aspect as AspectName;
      dests = dests.filter((d) => (d.aspects[asp]?.mentioned ?? 0) > 0);
    }
    return dests;
  }, [data, destination, aspect]);

  const stats = useMemo(() => computeStats(filtered, rating, sentiment), [filtered, rating, sentiment]);
  const maxRat = Math.max(1, ...Object.values(stats.ratingDist));

  if (loading) return <div className="panel empty">Memuat data ringkasan…</div>;
  if (!data) return <div className="panel empty">Gagal memuat data dashboard.</div>;

  return (
    <>
      <div className="filters panel">
        <div className="field">
          <label htmlFor="dim-destination">Destination</label>
          <select id="dim-destination" value={destination} onChange={(e) => setDestination(e.target.value)}>
            <option value="all">All destinations ({data.destinations.length})</option>
            {data.destinations.map((d) => <option key={d.destination} value={d.destination}>{d.destination}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="dim-rating">Rating</label>
          <select id="dim-rating" value={rating} onChange={(e) => setRating(e.target.value)}>
            <option value="all">All ratings</option>
            {[5, 4, 3, 2, 1].map((s) => <option key={s} value={s}>{s} stars</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="dim-sentiment">Overall Sentiment</label>
          <select id="dim-sentiment" value={sentiment} onChange={(e) => setSentiment(e.target.value)}>
            <option value="all">All sentiment</option>
            <option value="positive">Positive</option>
            <option value="neutral">Neutral</option>
            <option value="negative">Negative</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="dim-aspect">Aspect Mentioned</label>
          <select id="dim-aspect" value={aspect} onChange={(e) => setAspect(e.target.value)}>
            <option value="all">All aspects</option>
            {ASPECTS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </div>

      <div className="grid-4">
        <div className="metric"><div className="metric-label">Filtered Reviews</div><div className="metric-value">{fmt(stats.total)}</div><div className="metric-note">dari {fmt(TOTAL_REVIEWS)} review</div></div>
        <div className="metric"><div className="metric-label">Average Rating</div><div className="metric-value">{stats.avgRating.toFixed(2)}</div><div className="metric-note">skala 1–5</div></div>
        <div className="metric"><div className="metric-label">Positive Sentiment</div><div className="metric-value">{(stats.posShare * 100).toFixed(1)}%</div><div className="metric-note">dari sentiment terklasifikasi</div></div>
        <div className="metric"><div className="metric-label">Destinations</div><div className="metric-value">{fmt(filtered.length)}</div><div className="metric-note">tempat F&amp;B pada filter</div></div>
      </div>

      <div className="grid-2" style={{ marginTop: 18 }}>
        <section className="panel">
          <div className="panel-head"><div><h2 className="panel-title">Aspect Dimension</h2><p className="panel-subtitle">Share sentimen positif di antara review yang menyebut aspek.</p></div></div>
          <div className="aspect-list">
            {stats.aspectStats.map((item) => (
              <div className="aspect-row" key={item.name}>
                <div className="aspect-name">{item.name}</div>
                <div className="bar"><span style={{ width: `${item.positiveShare * 100}%` }} /></div>
                <div className="aspect-value">{(item.positiveShare * 100).toFixed(0)}%<span className="small-note" style={{ marginLeft: 6 }}>({fmt(item.mentioned)})</span></div>
              </div>
            ))}
          </div>
          <p className="small-note" style={{ marginTop: 18 }}>Aspect sentiment diekstrak dengan lexicon/rule-based agar pipeline reproducible.</p>
        </section>

        <section className="panel">
          <div className="panel-head"><div><h2 className="panel-title">Rating Distribution</h2><p className="panel-subtitle">Distribusi rating setelah filter aktif.</p></div></div>
          <div className="rating-bars">
            {[5, 4, 3, 2, 1].map((star) => {
              const cnt = stats.ratingDist[String(star)] ?? 0;
              return (
                <div className="rating-row" key={star}>
                  <div className="rating-star">{star} ★</div>
                  <div className="bar"><span style={{ width: `${(cnt / maxRat) * 100}%` }} /></div>
                  <div className="aspect-value">{fmt(cnt)}</div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </>
  );
}
