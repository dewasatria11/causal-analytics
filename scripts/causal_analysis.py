from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parents[1]
PROCESSED_PATH = ROOT / "dataset" / "processed_reviews.csv"
PUBLIC_DATA = ROOT / "public" / "data"
SRC_DATA = ROOT / "src" / "data"

ASPECTS = ["service", "taste", "price", "ambience", "facility"]


def reliability_label(clipped_share: float, control_n: int, treated_n: int) -> tuple[str, str]:
    min_group = min(control_n, treated_n)
    if clipped_share <= 0.10 and min_group >= 250:
        return "good", "Overlap treatment/control memadai untuk eksplorasi utama."
    if clipped_share <= 0.30 and min_group >= 150:
        return "moderate", "Overlap cukup, tetapi interpretasi perlu kehati-hatian."
    return "weak", "Overlap lemah/imbalanced; jangan dipakai sebagai klaim kausal utama."


def estimate_effect(frame: pd.DataFrame, treatment_aspect: str) -> dict | None:
    score_col = f"{treatment_aspect}_score"
    data = frame[frame["stars"].notna() & (frame[score_col] != 0)].copy()
    if len(data) < 100:
        return None

    data["treatment"] = (data[score_col] > 0).astype(int)
    data["outcome"] = data["stars"].astype(float)
    data["time_missing"] = data["months_ago"].isna().astype(int)

    treated_n = int(data["treatment"].sum())
    control_n = int((1 - data["treatment"]).sum())
    if min(treated_n, control_n) < 20:
        return None

    covariate_aspects = [aspect for aspect in ASPECTS if aspect != treatment_aspect]
    numeric = []
    for aspect in covariate_aspects:
        numeric.extend([f"{aspect}_score", f"{aspect}_mentioned"])
    numeric.extend(["months_ago", "time_missing"])
    categorical = ["destination"]

    X = data[numeric + categorical]
    T = data["treatment"].to_numpy()
    Y = data["outcome"].to_numpy()

    preprocessor = ColumnTransformer(
        [
            (
                "num",
                Pipeline(
                    [
                        ("imputer", SimpleImputer(strategy="median")),
                        ("scaler", StandardScaler()),
                    ]
                ),
                numeric,
            ),
            ("cat", OneHotEncoder(handle_unknown="ignore", min_frequency=5), categorical),
        ]
    )

    propensity_model = Pipeline(
        [
            ("prep", clone(preprocessor)),
            ("model", LogisticRegression(max_iter=2000, C=1.0, random_state=42)),
        ]
    )
    propensity_model.fit(X, T)
    propensity_raw = propensity_model.predict_proba(X)[:, 1]
    propensity = np.clip(propensity_raw, 0.05, 0.95)

    outcome_treated = Pipeline(
        [("prep", clone(preprocessor)), ("model", Ridge(alpha=1.0))]
    )
    outcome_control = Pipeline(
        [("prep", clone(preprocessor)), ("model", Ridge(alpha=1.0))]
    )
    outcome_treated.fit(X[T == 1], Y[T == 1])
    outcome_control.fit(X[T == 0], Y[T == 0])

    mu1 = outcome_treated.predict(X)
    mu0 = outcome_control.predict(X)

    # Augmented Inverse Probability Weighting (AIPW / doubly robust estimator)
    influence = (
        (mu1 - mu0)
        + T * (Y - mu1) / propensity
        - (1 - T) * (Y - mu0) / (1 - propensity)
    )
    ate = float(influence.mean())
    se = float(influence.std(ddof=1) / np.sqrt(len(influence)))
    ci_low = ate - 1.96 * se
    ci_high = ate + 1.96 * se
    clipped_share = float(np.mean((propensity_raw < 0.05) | (propensity_raw > 0.95)))
    reliability, reliability_note = reliability_label(clipped_share, control_n, treated_n)

    return {
        "aspect": treatment_aspect,
        "treatment_definition": f"{treatment_aspect}_score > 0",
        "control_definition": f"{treatment_aspect}_score < 0",
        "outcome": "stars (1-5)",
        "sample_size": int(len(data)),
        "treated": treated_n,
        "control": control_n,
        "mean_positive": round(float(Y[T == 1].mean()), 4),
        "mean_negative": round(float(Y[T == 0].mean()), 4),
        "naive_difference": round(float(Y[T == 1].mean() - Y[T == 0].mean()), 4),
        "ate": round(ate, 4),
        "ci_low": round(float(ci_low), 4),
        "ci_high": round(float(ci_high), 4),
        "propensity_auc": round(float(roc_auc_score(T, propensity_raw)), 4),
        "propensity_clipped_share": round(clipped_share, 4),
        "reliability": reliability,
        "reliability_note": reliability_note,
    }


def build_graph(effects: list[dict]) -> dict:
    effect_map = {item["aspect"]: item for item in effects}
    return {
        "nodes": [
            {"id": "destination", "label": "Destination", "role": "confounder", "description": "Perbedaan karakteristik antar tempat F&B."},
            {"id": "time", "label": "Review Age", "role": "confounder", "description": "Usia review relatif dari waktu scraping."},
            {"id": "taste", "label": "Taste", "role": "covariate", "description": "Sentimen aspek rasa dari teks review."},
            {"id": "price", "label": "Price", "role": "covariate", "description": "Sentimen aspek harga/value."},
            {"id": "ambience", "label": "Ambience", "role": "covariate", "description": "Sentimen suasana dan kenyamanan."},
            {"id": "facility", "label": "Facility", "role": "covariate", "description": "Sentimen fasilitas seperti parkir/toilet/Wi-Fi."},
            {
                "id": "service",
                "label": "Service",
                "role": "treatment",
                "description": "Treatment utama: sentimen pelayanan positif vs negatif.",
                "effect": effect_map.get("service"),
            },
            {"id": "rating", "label": "Rating", "role": "outcome", "description": "Outcome kepuasan: stars 1-5."},
        ],
        "edges": [
            {"source": "destination", "target": "service", "label": "context"},
            {"source": "destination", "target": "rating", "label": "context"},
            {"source": "time", "target": "service", "label": "temporal"},
            {"source": "time", "target": "rating", "label": "temporal"},
            {"source": "taste", "target": "rating", "label": "experience"},
            {"source": "price", "target": "rating", "label": "experience"},
            {"source": "ambience", "target": "rating", "label": "experience"},
            {"source": "facility", "target": "rating", "label": "experience"},
            {"source": "service", "target": "rating", "label": "estimated causal effect"},
        ],
        "identification_note": (
            "Model utama mengestimasi efek service sentiment terhadap rating dengan adjustment atas destination, "
            "review age, dan dimensi pengalaman teramati. Interpretasi kausal bergantung pada asumsi no unmeasured confounding, "
            "consistency, positivity, dan correct measurement."
        ),
    }


def main() -> None:
    if not PROCESSED_PATH.exists():
        raise FileNotFoundError("Jalankan scripts/preprocessing.py terlebih dahulu.")

    frame = pd.read_csv(PROCESSED_PATH)
    effects = [item for aspect in ASPECTS if (item := estimate_effect(frame, aspect)) is not None]
    graph = build_graph(effects)

    methodology = {
        "project_title": "Visual Analytics for Causal Modeling of Customer Satisfaction in Yogyakarta F&B Reviews",
        "primary_treatment": "service sentiment: positive vs negative",
        "outcome": "Google review star rating (1-5)",
        "estimator": "AIPW (Augmented Inverse Probability Weighting / doubly robust)",
        "covariates": ["destination", "relative review age", "taste", "price", "ambience", "facility"],
        "primary_effect": next((item for item in effects if item["aspect"] == "service"), None),
        "assumptions": [
            "No unmeasured confounding setelah adjustment pada kovariat yang tersedia.",
            "Positivity: peluang menerima treatment/control tidak nol pada strata kovariat yang relevan.",
            "Consistency/SUTVA untuk definisi treatment berbasis sentimen pelayanan.",
            "Aspect sentiment yang diekstrak dari teks merupakan proxy yang cukup untuk pengalaman pelanggan.",
        ],
        "limitations": [
            "Dataset observasional; bukan randomized experiment.",
            "Kolom waktu relatif dan tidak memiliki tanggal referensi scraping pada file raw.",
            "Treatment dan beberapa kovariat diekstrak dari review yang sama dengan outcome rating, sehingga measurement bias tetap mungkin.",
            "Aspect extraction baseline menggunakan lexicon/rule-based agar reproducible; dapat ditingkatkan dengan IndoBERT.",
            "Efek dengan overlap lemah hanya ditampilkan sebagai eksplorasi, bukan klaim utama.",
        ],
    }

    PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    SRC_DATA.mkdir(parents=True, exist_ok=True)

    for name, payload in [
        ("causal-effects.json", effects),
        ("causal-graph.json", graph),
        ("methodology.json", methodology),
    ]:
        (PUBLIC_DATA / name).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        (SRC_DATA / name).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    primary = methodology["primary_effect"]
    print(f"Estimated {len(effects)} aspect effects")
    if primary:
        print(
            f"Primary service ATE: {primary['ate']:+.3f} stars "
            f"(95% CI {primary['ci_low']:+.3f} to {primary['ci_high']:+.3f}), "
            f"reliability={primary['reliability']}"
        )


if __name__ == "__main__":
    main()
