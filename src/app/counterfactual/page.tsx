import CounterfactualSimulator from "@/components/counterfactual/CounterfactualSimulator";
import effects from "@/data/causal-effects.json";
import type { CausalEffect } from "@/lib/types";

export default function CounterfactualPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Rating-Shift Illustration</h1>
          <p className="page-subtitle">Lihat ilustrasi pergeseran rating saat sentimen suatu aspek berubah dari negatif ke positif atau sebaliknya. Aspek dengan overlap lemah tidak disertakan.</p>
        </div>
      </div>
      <CounterfactualSimulator effects={effects as CausalEffect[]} />
    </>
  );
}
