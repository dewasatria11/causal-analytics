export type AspectName = "service" | "taste" | "price" | "ambience" | "facility";
export type SentimentLabel = "positive" | "neutral" | "negative" | "unknown" | "not_mentioned";

export type ReviewRecord = {
  review_id: string;
  destination: string;
  reviewer_id: string;
  stars: number | null;
  time: string | null;
  days_ago: number | null;
  months_ago: number | null;
  text: string;
  rating_sentiment: SentimentLabel;
  service_mentioned: boolean;
  service_score: number;
  service_label: SentimentLabel;
  taste_mentioned: boolean;
  taste_score: number;
  taste_label: SentimentLabel;
  price_mentioned: boolean;
  price_score: number;
  price_label: SentimentLabel;
  ambience_mentioned: boolean;
  ambience_score: number;
  ambience_label: SentimentLabel;
  facility_mentioned: boolean;
  facility_score: number;
  facility_label: SentimentLabel;
};

export type CausalEffect = {
  aspect: AspectName;
  treatment_definition: string;
  control_definition: string;
  outcome: string;
  sample_size: number;
  treated: number;
  control: number;
  mean_positive: number;
  mean_negative: number;
  naive_difference: number;
  ate: number;
  ci_low: number;
  ci_high: number;
  propensity_auc: number;
  propensity_clipped_share: number;
  reliability: "good" | "moderate" | "weak";
  reliability_note: string;
};

/** Per-destination aggregated stats for the Dimension View dashboard. */
export type DestinationStats = {
  destination: string;
  count: number;
  avg_rating: number | null;
  positive: number;
  neutral: number;
  negative: number;
  unknown: number;
  rating_dist: Record<string, number>;
  aspects: Record<AspectName, { mentioned: number; positive_share: number }>;
};

export type DashboardData = {
  destinations: DestinationStats[];
};

/** Shape of a causal-graph node for the SVG graph. */
export type CausalGraphNode = {
  id: string;
  label: string;
  role: string;
  description: string;
  effect?: CausalEffect;
};

export type CausalGraphEdge = {
  source: string;
  target: string;
  label: string;
};

export type CausalGraphData = {
  nodes: CausalGraphNode[];
  edges: CausalGraphEdge[];
  identification_note: string;
};
