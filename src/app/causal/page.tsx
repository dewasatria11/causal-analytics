import CausalGraphExplorer from "@/components/causal/CausalGraphExplorer";
import graph from "@/data/causal-graph.json";
import effects from "@/data/causal-effects.json";
import type { CausalEffect, CausalGraphData } from "@/lib/types";

export default function CausalPage() {
  const service = (effects as CausalEffect[]).find((e) => e.aspect === "service");
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Causal Graph View</p>
          <h1 className="page-title">Inspect the assumed causal structure</h1>
          <p className="page-subtitle">
            DAG berikut memisahkan treatment, outcome, contextual confounders, dan observed
            experience covariates. Node dapat diklik untuk membaca definisi dan treatment
            effect utama.
          </p>
        </div>
      </div>

      {service && (
        <div className="grid-4" style={{ marginBottom: 18 }}>
          <div className="metric">
            <div className="metric-label">Primary Treatment</div>
            <div className="metric-value" style={{ fontSize: 22 }}>Service</div>
            <div className="metric-note">positive vs negative</div>
          </div>
          <div className="metric">
            <div className="metric-label">Outcome</div>
            <div className="metric-value" style={{ fontSize: 22 }}>Rating</div>
            <div className="metric-note">stars 1–5</div>
          </div>
          <div className="metric">
            <div className="metric-label">Adjusted ATE</div>
            <div className="metric-value">+{service.ate.toFixed(3)}</div>
            <div className="metric-note">AIPW estimate</div>
          </div>
          <div className="metric">
            <div className="metric-label">Overlap</div>
            <div className="metric-value" style={{ fontSize: 22 }}>{service.reliability}</div>
            <div className="metric-note">clipped {(service.propensity_clipped_share * 100).toFixed(1)}%</div>
          </div>
        </div>
      )}

      <CausalGraphExplorer graph={graph as CausalGraphData} />
    </>
  );
}

