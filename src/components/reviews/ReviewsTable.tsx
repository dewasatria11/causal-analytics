"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReviewRecord } from "@/lib/types";

// ─── Constants ────────────────────────────────────────────────────────────────
const PAGE_SIZE = 25;

// ─── Search helpers ───────────────────────────────────────────────────────────

/**
 * Normalize text: lowercase, NFKC (Unicode-aware), strip non-letter/digit
 * characters, collapse whitespace.  No external library required.
 *
 * NFKC decomposes compatibility equivalents (e.g. full-width chars, ligatures)
 * and then recomposes canonically, giving better cross-keyboard consistency.
 */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s]/gu, " ") // keep letters, digits, spaces
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text: string): string[] {
  return normalize(text).split(" ").filter(Boolean);
}

/**
 * Token-based search with forward-only prefix matching.
 *
 * Every query token must be satisfied by at least one text token via:
 *   - exact equality        ("lama" === "lama")
 *   - text token starts with query token
 *     ("pelayanannya".startsWith("pelayanan") → query "pelayanan" matches)
 *
 * Reverse prefix (qt.startsWith(tt)) is intentionally excluded:
 * it was too broad and caused tokens like "enak" to match unrelated
 * longer words (e.g. "terenak" matching via "enak" → "enak" starts with "en").
 *
 * Handles common Indonesian morphological suffixes (-nya, -an, -lah, etc.)
 * without a stemmer library while remaining precise.
 */
function matchesQuery(searchTarget: string, rawQuery: string): boolean {
  const q = rawQuery.trim();
  if (!q) return true;

  const textTokens = tokenize(searchTarget);
  const queryTokens = tokenize(q);

  return queryTokens.every((qt) =>
    textTokens.some(
      (tt) =>
        tt === qt ||         // exact match
        tt.startsWith(qt),   // "pelayanannya" satisfies query token "pelayanan"
    ),
  );
}

// ─── Badge helper ─────────────────────────────────────────────────────────────
function badge(label: string) {
  const cls = label === "not_mentioned" ? "not-mentioned" : label;
  return (
    <span className={`badge ${cls}`}>
      {label === "not_mentioned" ? "n/a" : label}
    </span>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function ReviewsTable() {
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [query, setQuery] = useState("");
  const [destination, setDestination] = useState("all");
  const [sentiment, setSentiment] = useState("all");
  const [rating, setRating] = useState("all");
  const [page, setPage] = useState(1);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    fetch("/data/reviews.json")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: ReviewRecord[]) => {
        if (!Array.isArray(data)) throw new Error("Unexpected data shape");
        setReviews(data);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        console.error("[ReviewsTable] fetch failed:", msg);
        setError("Failed to load review data. (" + msg + ")");
      })
      .finally(() => setLoading(false));
  }, []);

  // ── Derived lists ──────────────────────────────────────────────────────────
  const destinations = useMemo(
    () => Array.from(new Set(reviews.map((r) => r.destination))).sort(),
    [reviews],
  );

  // ── Filtered rows (single useMemo, all filters) ───────────────────────────
  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (destination !== "all" && r.destination !== destination) return false;
      if (sentiment !== "all" && r.rating_sentiment !== sentiment) return false;
      if (rating !== "all" && r.stars !== Number(rating)) return false;
      if (query.trim()) {
        // Search across destination + full review text
        const searchTarget = `${r.destination} ${r.text}`;
        if (!matchesQuery(searchTarget, query)) return false;
      }
      return true;
    });
  }, [reviews, query, destination, sentiment, rating]);

  // ── Pagination ────────────────────────────────────────────────────────────
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const safePage = filtered.length === 0 ? 1 : Math.min(Math.max(page, 1), totalPages);
  const currentRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // ── Helpers ───────────────────────────────────────────────────────────────
  function go<T>(setter: (v: T) => void, value: T) {
    setter(value);
    setPage(1); // always reset to page 1 when any filter changes
  }

  function clearAll() {
    setQuery("");
    setDestination("all");
    setSentiment("all");
    setRating("all");
    setPage(1);
  }

  const hasActiveFilter =
    query.trim() !== "" ||
    destination !== "all" ||
    sentiment !== "all" ||
    rating !== "all";

  const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(n);

  // ── Render states ─────────────────────────────────────────────────────────
  if (loading) return <div className="panel empty">Memuat review…</div>;
  if (error)
    return (
      <div className="panel empty" style={{ color: "var(--negative)" }}>
        {error}
      </div>
    );

  return (
    <section className="panel">

      {/* ── Filters ────────────────────────────────────────────────── */}
      <div className="filters reviews-filters" style={{ marginTop: 0 }}>
        <div className="field">
          <label htmlFor="rv-search">Search review</label>
          <input id="rv-search" type="text"
            placeholder='cth: "pelayanan lama", "enak", "mahal"'
            value={query}
            onChange={(e) => go(setQuery, e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rv-destination">Destination</label>
          <select id="rv-destination" value={destination}
            onChange={(e) => go(setDestination, e.target.value)}>
            <option value="all">All destinations</option>
            {destinations.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rv-sentiment">Overall Sentiment</label>
          <select id="rv-sentiment" value={sentiment}
            onChange={(e) => go(setSentiment, e.target.value)}>
            <option value="all">All sentiment</option>
            <option value="positive">Positive</option>
            <option value="neutral">Neutral</option>
            <option value="negative">Negative</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="rv-rating">Rating</label>
          <select id="rv-rating" value={rating}
            onChange={(e) => go(setRating, e.target.value)}>
            <option value="all">All ratings</option>
            {[5, 4, 3, 2, 1].map((s) =>
              <option key={s} value={s}>{s} star{s > 1 ? "s" : ""}</option>
            )}
          </select>
        </div>
        <div className="field">
          <label>Results</label>
          <div className="rv-result-count">
            {fmt(filtered.length)}{" "}
            <span className="small-note">review{filtered.length !== 1 ? "s" : ""}</span>
          </div>
        </div>
      </div>

      {/* ── Table or empty state ──────────────────────────────────── */}
      {filtered.length === 0 ? (
        <div className="table-empty-state">
          <div className="table-empty-icon">🔍</div>
          <p className="table-empty-title">
            {hasActiveFilter ? "Tidak ada review yang cocok" : "Belum ada data"}
          </p>
          <p className="table-empty-body">
            {hasActiveFilter && query.trim()
              ? <>Tidak ditemukan review untuk kata kunci <strong>&ldquo;{query}&rdquo;</strong>.</>
              : hasActiveFilter
              ? "Filter aktif tidak menghasilkan review."
              : "Data review belum tersedia."}
            {hasActiveFilter && <> Coba kata kunci lain atau hapus salah satu filter.</>}
          </p>
          {hasActiveFilter && (
            <button className="btn" onClick={clearAll}>Clear filters</button>
          )}
        </div>
      ) : (
        <TableBody rows={currentRows} />
      )}

      {/* ── Pagination ──────────────────────────────────────────────── */}
      <div className="pagination">
        {filtered.length === 0 ? (
          <span className="small-note">0 results</span>
        ) : (
          <>
            <div className="small-note">
              Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
              {" · "}
              {fmt(filtered.length)} result{filtered.length !== 1 ? "s" : ""}
              {hasActiveFilter && reviews.length > 0 && (
                <> ({((filtered.length / reviews.length) * 100).toFixed(1)}% dari {fmt(reviews.length)})</>
              )}
            </div>
            <div className="pagination-actions">
              <button className="btn" disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}>← Previous</button>
              <button className="btn" disabled={safePage >= totalPages}
                onClick={() => setPage(safePage + 1)}>Next →</button>
            </div>
          </>
        )}
      </div>

    </section>
  );
}

// ─── Sub-component: table body ────────────────────────────────────────────────
// Extracted to keep the main component JSX readable.
function TableBody({ rows }: { rows: ReviewRecord[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Destination</th>
            <th>Rating</th>
            <th>Sentiment</th>
            <th>Review</th>
            <th>Service</th>
            <th>Taste</th>
            <th>Price</th>
            <th>Ambience</th>
            <th>Facility</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.review_id}>
              <td>
                <strong>{r.destination}</strong>
                <div className="small-note">{r.time ?? "—"}</div>
              </td>
              <td>{r.stars != null ? `${r.stars.toFixed(0)} ★` : "—"}</td>
              <td>{badge(r.rating_sentiment)}</td>
              <td className="review-text">{r.text}</td>
              <td>{badge(r.service_label)}</td>
              <td>{badge(r.taste_label)}</td>
              <td>{badge(r.price_label)}</td>
              <td>{badge(r.ambience_label)}</td>
              <td>{badge(r.facility_label)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}