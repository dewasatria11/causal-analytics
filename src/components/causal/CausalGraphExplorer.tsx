"use client";

import { useState } from "react";
import type { CausalEffect, CausalGraphData, CausalGraphNode } from "@/lib/types";

const NODE_W = 130;
const NODE_H = 48;
const NODE_RX = 12;

const POSITIONS: Record<string, { cx: number; cy: number }> = {
  destination: { cx: 80,  cy: 130 },
  time:        { cx: 80,  cy: 310 },
  taste:       { cx: 290, cy: 40  },
  price:       { cx: 290, cy: 140 },
  ambience:    { cx: 290, cy: 240 },
  facility:    { cx: 290, cy: 340 },
  service:     { cx: 530, cy: 190 },
  rating:      { cx: 760, cy: 190 },
};

const ROLE_STYLE: Record<string, { fill: string; stroke: string; text: string }> = {
  treatment:  { fill: "#eef2ff", stroke: "#4f46e5", text: "#312e81" },
  outcome:    { fill: "#ecfdf3", stroke: "#15803d", text: "#14532d" },
  confounder: { fill: "#fff7ed", stroke: "#f59e0b", text: "#7c2d12" },
  covariate:  { fill: "#f8fafc", stroke: "#cbd5e1", text: "#1e293b" },
};

function nodeStyle(role: string) {
  return ROLE_STYLE[role] ?? ROLE_STYLE.covariate;
}

function edgePoints(src: string, tgt: string) {
  const s = POSITIONS[src];
  const t = POSITIONS[tgt];
  if (!s || !t) return { x1: 0, y1: 0, x2: 0, y2: 0 };
  const dx = t.cx - s.cx;
  const dy = t.cy - s.cy;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const hw = NODE_W / 2 + 2;
  const hh = NODE_H / 2 + 2;
  const srcOff = Math.min(hw / Math.abs(ux || 0.001), hh / Math.abs(uy || 0.001));
  const tgtOff = Math.min(hw / Math.abs(ux || 0.001), hh / Math.abs(uy || 0.001));
  return {
    x1: s.cx + ux * Math.min(srcOff, 70),
    y1: s.cy + uy * Math.min(srcOff, 28),
    x2: t.cx - ux * Math.min(tgtOff, 70),
    y2: t.cy - uy * Math.min(tgtOff, 28),
  };
}

function fmt(n: number) {
  return new Intl.NumberFormat("id-ID").format(n);
}

export default function CausalGraphExplorer({ graph }: { graph: CausalGraphData }) {
  const [selectedId, setSelectedId] = useState<string>("service");
  const selected: CausalGraphNode = graph.nodes.find((n) => n.id === selectedId) ?? graph.nodes[0];
  const effect = selected.effect as CausalEffect | undefined;

  return (
    <div className="causal-layout">
      {/* SVG Graph */}
      <div className="graph-shell">
        <svg viewBox="0 0 900 420" width="100%" height="100%"
          preserveAspectRatio="xMidYMid meet" aria-label="Causal DAG"
          style={{ display: "block" }}>
          <defs>
            <marker id="arrow-default" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L0,6 L8,3 z" fill="#94a3b8" />
            </marker>
            <marker id="arrow-treatment" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L0,6 L8,3 z" fill="#4f46e5" />
            </marker>
          </defs>

          {graph.edges.map((edge, i) => {
            const pts = edgePoints(edge.source, edge.target);
            const isTreat = edge.source === "service";
            return (
              <line key={i} x1={pts.x1} y1={pts.y1} x2={pts.x2} y2={pts.y2}
                stroke={isTreat ? "#4f46e5" : "#94a3b8"}
                strokeWidth={isTreat ? 2.5 : 1.5}
                markerEnd={isTreat ? "url(#arrow-treatment)" : "url(#arrow-default)"}
              />
            );
          })}

          {graph.nodes.map((node) => {
            const pos = POSITIONS[node.id];
            if (!pos) return null;
            const s = nodeStyle(node.role);
            const isSelected = node.id === selectedId;
            return (
              <g key={node.id} onClick={() => setSelectedId(node.id)}
                style={{ cursor: "pointer" }} role="button" aria-label={node.label}>
                <rect
                  x={pos.cx - NODE_W / 2} y={pos.cy - NODE_H / 2}
                  width={NODE_W} height={NODE_H} rx={NODE_RX}
                  fill={s.fill} stroke={s.stroke}
                  strokeWidth={isSelected ? 3 : 1.5}
                  filter={isSelected ? "drop-shadow(0 2px 8px rgba(79,70,229,0.3))" : undefined}
                />
                <text x={pos.cx} y={pos.cy - 5} textAnchor="middle"
                  fontSize={13} fontWeight={700} fill={s.text}>{node.label}</text>
                <text x={pos.cx} y={pos.cy + 11} textAnchor="middle"
                  fontSize={10} fill="#64748b">{node.role}</text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Detail panel */}
      <div className="detail-card">
        <span className={`badge ${selected.role === "treatment" ? "good" : selected.role === "outcome" ? "positive" : "neutral"}`}>
          {selected.role}
        </span>
        <h3 style={{ marginTop: 12 }}>{selected.label}</h3>
        <p className="small-note">{selected.description}</p>

        {effect ? (
          <>
            <div className="detail-grid">
              <div className="detail-stat"><span>Estimated ATE</span><strong>{effect.ate > 0 ? "+" : ""}{effect.ate.toFixed(3)}</strong></div>
              <div className="detail-stat"><span>Sample</span><strong>{fmt(effect.sample_size)}</strong></div>
              <div className="detail-stat"><span>95% CI</span><strong style={{ fontSize: 13 }}>{effect.ci_low.toFixed(3)} → {effect.ci_high.toFixed(3)}</strong></div>
              <div className="detail-stat"><span>Overlap quality</span><strong style={{ fontSize: 13 }}>{effect.reliability}</strong></div>
            </div>
            <div className="callout">
              Di bawah asumsi identifikasi model, service sentiment positif dibanding negatif
              diperkirakan menaikkan rating rata-rata sekitar{" "}
              <strong>{effect.ate.toFixed(2)} poin</strong>.
            </div>
          </>
        ) : (
          <div className="callout warning">
            Klik node <strong>Service</strong> untuk melihat treatment effect utama.
          </div>
        )}
        <p className="small-note" style={{ marginTop: 16 }}>{graph.identification_note}</p>
      </div>
    </div>
  );
}
