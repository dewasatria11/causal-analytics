# CausalYogya — Yogyakarta F&B Causality Explorer

**Visual Analytics for Causal Modeling of Customer Satisfaction in Yogyakarta F&B Reviews**

Project tugas besar yang menggabungkan review F&B Yogyakarta, aspect-based text processing, observational causal modeling, dan interactive analytics website.

## Features

- **Dimension View** — filter destination, rating, overall sentiment, dan aspect mentions.
- **Table View** — search/pagination review dengan aspect sentiment labels.
- **Causal Graph View** — interactive DAG dengan treatment, outcome, confounder/context, dan covariates.
- **Counterfactual Explorer** — simulasi berbasis population-level ATE.
- **Methodology** — estimator, assumptions, overlap diagnostics, dan limitations.

## Dataset audit

Raw file yang digunakan mempunyai:

- 13,489 reviews
- 150 F&B destinations
- 12,241 unique usernames (dihash pada derived data)
- 157 missing star ratings
- 117 missing time values
- Rating: 1–5 stars
- Time berbentuk relatif seperti `sebulan lalu`, `2 bulan lalu`, `3 tahun lalu`

Dataset source: Kaggle — `dewasatria11/yogyakarta-f-and-b-reviews-dataset`.

> Raw CSV dan intermediate CSV sengaja di-ignore oleh Git. Derived JSON pada `public/data/` tetap dapat dideploy ke Vercel.

## Causal design (baseline)

Primary treatment:

- `service_score > 0` → service sentiment positive
- `service_score < 0` → service sentiment negative

Outcome:

- `stars` (1–5)

Observed adjustment variables:

- destination
- relative review age (`months_ago`)
- taste sentiment
- price sentiment
- ambience sentiment
- facility sentiment

Estimator:

- **AIPW (Augmented Inverse Probability Weighting)** / doubly robust estimator
- Propensity model: Logistic Regression
- Outcome models: Ridge Regression
- Propensity clipping: 0.05–0.95

Baseline result from the uploaded raw dataset:

- service sample: 2,433 reviews
- adjusted ATE ≈ **+0.666 rating points**
- approximate 95% CI ≈ **+0.555 to +0.777**
- overlap diagnostic: **good** under the project heuristic

This result must be interpreted **under identification assumptions**, not as proof from a randomized experiment.

## Important limitation

The raw `time` column is relative, not an absolute timestamp. Because the CSV does not contain a reliable scraping reference date or a defined external intervention date, this baseline version **does not claim a quasi-experimental Difference-in-Differences design**.

Treatment/covariates are also extracted from the same review text as the star rating. This can create measurement and unobserved-confounding risks. The website explicitly surfaces these limitations.

## Project structure

```text
.
├── src/
│   ├── app/
│   │   ├── page.tsx
│   │   ├── reviews/page.tsx
│   │   ├── causal/page.tsx
│   │   ├── counterfactual/page.tsx
│   │   └── methodology/page.tsx
│   ├── components/
│   ├── data/
│   └── lib/
├── public/data/
│   ├── reviews.json
│   ├── summary.json
│   ├── causal-effects.json
│   ├── causal-graph.json
│   └── methodology.json
├── scripts/
│   ├── preprocessing.py
│   ├── causal_analysis.py
│   └── run_pipeline.py
├── dataset/
├── requirements.txt
└── package.json
```

## Run the analysis pipeline

Put the raw Kaggle CSV at:

```text
dataset/yogyakarta_fnb_reviews_raw.csv
```

Install Python dependencies:

```bash
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Run:

```bash
python scripts/run_pipeline.py
```

This regenerates the derived data used by the website.

## Run the website

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

## Build

```bash
npm run build
```

## GitHub → Vercel

```bash
git init
git add .
git commit -m "Initial CausalYogya project"
git branch -M main
git remote add origin <YOUR_GITHUB_REPOSITORY_URL>
git push -u origin main
```

Then import the GitHub repository in Vercel. The project is a standard Next.js App Router application; no Python runtime is required on Vercel because the causal analysis is exported as derived JSON before deployment.

## Recommended next research upgrade

1. Replace rule-based aspect sentiment with a validated Indonesian NLP model (e.g. IndoBERT-based classifier).
2. Manually label a validation subset to report aspect extraction accuracy/F1.
3. Add external intervention/timestamp data if a defensible quasi-experiment is required.
4. Run sensitivity analysis for unmeasured confounding.

## Academic interpretation

The application is designed as a **causal modeling explorer**, not a system that proves causality from review text. All treatment effects depend on the stated assumptions and measurement choices.
