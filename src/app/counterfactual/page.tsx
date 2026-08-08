import CounterfactualSimulator from "@/components/counterfactual/CounterfactualSimulator";
import effects from "@/data/causal-effects.json";
import type { CausalEffect } from "@/lib/types";

export default function CounterfactualPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Counterfactual Explorer</p>
          <h1 className="page-title">What if the experience changed?</h1>
          <p className="page-subtitle">Simulasikan perubahan treatment dari sentimen negatif ke positif atau sebaliknya. Untuk menjaga interpretasi, aspek dengan overlap lemah tidak dimasukkan ke simulator utama.</p>
        </div>
      </div>
      <CounterfactualSimulator effects={effects as CausalEffect[]} />
    </>
  );
}
