"use client";

import { useMemo, useState } from "react";
import type { CausalEffect, AspectName } from "@/lib/types";

function clamp(v: number) { return Math.max(1, Math.min(5, v)); }
const ASPECT_LABELS: Record<AspectName, string> = {
  service: "Service", taste: "Taste", price: "Price",
  ambience: "Ambience", facility: "Facility",
};

export default function CounterfactualSimulator({ effects }: { effects: CausalEffect[] }) {
  const usable = useMemo(() => effects.filter((e) => e.reliability !== "weak"), [effects]);
  const [aspect, setAspect] = useState<AspectName>(
    () => (usable.find((e) => e.aspect === "service")?.aspect ?? usable[0]?.aspect ?? "service") as AspectName,
  );
  const [rating, setRating] = useState(3.2);
  const [direction, setDirection] = useState("negative-positive");

  const effect = useMemo(
    () => usable.find((e) => e.aspect === aspect) ?? usable[0],
    [usable, aspect],
  );

  if (!effect) {
    return <div className="panel empty">Tidak ada treatment effect dengan overlap memadai.</div>;
  }

  const signedEffect = direction === "negative-positive" ? effect.ate : -effect.ate;
  const counterfactual = clamp(rating + signedEffect);

  return (
    <div className="simulator">
      {/* Left panel — controls */}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Intervention setup</h2>
            <p className="panel-subtitle">Population-level approximation menggunakan adjusted ATE.</p>
          </div>
        </div>

        <div className="field">
          <label htmlFor="cf-aspect">Treatment aspect</label>
          <select id="cf-aspect" value={aspect}
            onChange={(e) => setAspect(e.target.value as AspectName)}>
            {usable.map((e) => (
              <option key={e.aspect} value={e.aspect}>
                {ASPECT_LABELS[e.aspect] ?? e.aspect} · {e.reliability} overlap
              </option>
            ))}
          </select>
        </div>

        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor="cf-direction">Intervention</label>
          <select id="cf-direction" value={direction}
            onChange={(e) => setDirection(e.target.value)}>
            <option value="negative-positive">Negative → Positive</option>
            <option value="positive-negative">Positive → Negative</option>
          </select>
        </div>

        <div className="range-row">
          <label htmlFor="current-rating" style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
            <span>Observed Rating</span>
            <span>{rating.toFixed(1)} ★</span>
          </label>
          <input id="current-rating" type="range"
            min={1} max={5} step={0.1} value={rating}
            onChange={(e) => setRating(Number(e.target.value))} />
        </div>

        <div className="detail-grid">
          <div className="detail-stat">
            <span>ATE</span>
            <strong>{effect.ate > 0 ? "+" : ""}{effect.ate.toFixed(3)}</strong>
          </div>
          <div className="detail-stat">
            <span>95% CI</span>
            <strong style={{ fontSize: 13 }}>
              {effect.ci_low.toFixed(3)} → {effect.ci_high.toFixed(3)}
            </strong>
          </div>
        </div>

        <div className={`callout ${effect.reliability === "moderate" ? "warning" : ""}`}>
          {effect.reliability_note}
        </div>
      </section>

      {/* Right panel — result */}
      <section className="counter-result" aria-live="polite">
        <div>
          <div className="metric-label">Observed</div>
          <div className="big">{rating.toFixed(2)} ★</div>

          <p style={{ margin: "18px 0 0", fontSize: 15, color: "var(--muted)" }}>
            → Intervention:<br />
            <strong style={{ color: "var(--text)" }}>
              {direction === "negative-positive"
                ? `${ASPECT_LABELS[aspect] ?? aspect} Negative → Positive`
                : `${ASPECT_LABELS[aspect] ?? aspect} Positive → Negative`}
            </strong>
          </p>

          <div style={{ marginTop: 22 }}>
            <div className="metric-label">Rating-Shift Illustration</div>
            <div className="big">{counterfactual.toFixed(2)} ★</div>
          </div>

          <div className="delta">
            {signedEffect >= 0 ? "+" : ""}{signedEffect.toFixed(2)} estimated change
          </div>

          <p className="small-note" style={{ maxWidth: 400, margin: "14px auto 0" }}>
            This illustration applies the estimated average treatment effect (ATE)
            to the observed rating. The ATE describes a population average and
            does not predict an individual review’s rating.
          </p>
        </div>
      </section>
    </div>
  );
}
