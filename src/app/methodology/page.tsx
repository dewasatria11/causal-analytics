import methodology from "@/data/methodology.json";
import effects from "@/data/causal-effects.json";
import summary from "@/data/summary.json";
import type { CausalEffect } from "@/lib/types";

export default function MethodologyPage() {
  const effectRows = effects as CausalEffect[];
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Methodology</p>
          <h1 className="page-title">From raw reviews to causal estimates</h1>
          <p className="page-subtitle">Bagian ini menjelaskan preprocessing, operationalization variabel, estimator, asumsi, dan batas interpretasi agar visual analytics tetap dapat dipertanggungjawabkan.</p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head"><div><h2 className="panel-title">Data pipeline</h2><p className="panel-subtitle">Dataset: {summary.dataset}</p></div></div>
        <div className="pipeline">
          {["Raw CSV", "Cleaning", "Relative time", "Aspect extraction", "Treatment definition", "AIPW", "Visual analytics"].map((step, index, arr) => (
            <span key={step} style={{ display: "contents" }}><span className="pipeline-step">{step}</span>{index < arr.length - 1 && <span className="pipeline-arrow">→</span>}</span>
          ))}
        </div>
      </section>

      <div className="grid-2" style={{ marginTop: 18 }}>
        <section className="panel">
          <h2 className="panel-title">Primary causal question</h2>
          <p className="page-subtitle" style={{ marginTop: 8 }}>Berapa perubahan rata-rata rating yang diasosiasikan secara kausal dengan perubahan <strong>service sentiment</strong> dari negatif menjadi positif, setelah adjustment terhadap kovariat yang tersedia?</p>
          <div className="detail-grid">
            <div className="detail-stat"><span>Treatment</span><strong style={{ fontSize: 14 }}>{methodology.primary_treatment}</strong></div>
            <div className="detail-stat"><span>Outcome</span><strong style={{ fontSize: 14 }}>{methodology.outcome}</strong></div>
            <div className="detail-stat"><span>Estimator</span><strong style={{ fontSize: 14 }}>AIPW</strong></div>
            <div className="detail-stat"><span>Reviews</span><strong style={{ fontSize: 14 }}>{summary.total_reviews.toLocaleString("id-ID")}</strong></div>
          </div>
          <p className="small-note">AIPW menggabungkan propensity model dan outcome regression sehingga sering disebut doubly robust estimator.</p>
        </section>

        <section className="panel">
          <h2 className="panel-title">Observed covariates</h2>
          <ul className="method-list">{methodology.covariates.map((item) => <li key={item}>{item}</li>)}</ul>
          <div className="callout warning">Kolom <span className="code-inline">time</span> hanya berisi usia review relatif, misalnya “2 bulan lalu”. Karena tanggal scraping absolut tidak tersedia di raw CSV, project ini tidak mengklaim desain Difference-in-Differences.</div>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 18 }}>
        <div className="panel-head"><div><h2 className="panel-title">Effect diagnostics</h2><p className="panel-subtitle">Aspek dengan propensity overlap lemah tidak dipakai sebagai klaim utama.</p></div></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Aspect</th><th>N</th><th>ATE</th><th>95% CI</th><th>Naive diff.</th><th>Clipped propensity</th><th>Reliability</th></tr></thead>
            <tbody>{effectRows.map((effect) => (
              <tr key={effect.aspect}>
                <td><strong style={{ textTransform: "capitalize" }}>{effect.aspect}</strong></td>
                <td>{effect.sample_size.toLocaleString("id-ID")}</td>
                <td>{effect.ate > 0 ? "+" : ""}{effect.ate.toFixed(3)}</td>
                <td>{effect.ci_low.toFixed(3)} → {effect.ci_high.toFixed(3)}</td>
                <td>{effect.naive_difference > 0 ? "+" : ""}{effect.naive_difference.toFixed(3)}</td>
                <td>{(effect.propensity_clipped_share * 100).toFixed(1)}%</td>
                <td><span className={`badge ${effect.reliability}`}>{effect.reliability}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <div className="grid-2" style={{ marginTop: 18 }}>
        <section className="panel"><h2 className="panel-title">Identification assumptions</h2><ul className="method-list">{methodology.assumptions.map((item) => <li key={item}>{item}</li>)}</ul></section>
        <section className="panel"><h2 className="panel-title">Limitations</h2><ul className="method-list">{methodology.limitations.map((item) => <li key={item}>{item}</li>)}</ul></section>
      </div>
    </>
  );
}
