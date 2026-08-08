from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW_PATH = ROOT / "dataset" / "yogyakarta_fnb_reviews_raw.csv"
PROCESSED_PATH = ROOT / "dataset" / "processed_reviews.csv"
PUBLIC_DATA = ROOT / "public" / "data"
SRC_DATA = ROOT / "src" / "data"

ASPECTS = {
    "service": {
        "keywords": [
            "pelayanan", "pelayanannya", "pelayan", "service", "servis", "waiter",
            "waitress", "staff", "staf", "pegawai", "kasir", "barista", "pramusaji",
            "ramah", "responsif", "cepat", "lama", "antri", "antre",
        ],
        "positive": [
            "ramah", "baik", "cepat", "responsif", "sigap", "helpful", "friendly",
            "sopan", "profesional", "bagus", "oke", "memuaskan",
        ],
        "negative": [
            "buruk", "lama", "lambat", "kasar", "jutek", "cuek", "tidak ramah",
            "antri", "antre", "mengecewakan", "parah",
        ],
    },
    "taste": {
        "keywords": [
            "rasa", "rasanya", "enak", "lezat", "nikmat", "hambar", "asin", "manis",
            "pedas", "gurih", "kopi", "makanan", "makanannya", "minuman", "minumannya",
            "menu", "porsi",
        ],
        "positive": [
            "enak", "lezat", "nikmat", "gurih", "mantap", "pas", "sedap", "fresh",
            "segar", "juara", "nagih", "recommended",
        ],
        "negative": [
            "hambar", "tidak enak", "keasinan", "terlalu asin", "kemanisan",
            "terlalu manis", "aneh", "basi", "dingin", "kurang enak",
        ],
    },
    "price": {
        "keywords": [
            "harga", "harganya", "mahal", "murah", "terjangkau", "worth", "overprice",
            "overpriced", "kantong", "value", "kemahalan",
        ],
        "positive": ["murah", "terjangkau", "worth", "sepadan", "worth it", "ramah kantong", "pas"],
        "negative": ["mahal", "kemahalan", "overprice", "overpriced", "tidak worth", "kurang worth"],
    },
    "ambience": {
        "keywords": [
            "suasana", "suasananya", "nyaman", "tempatnya", "tempat", "view", "pemandangan",
            "interior", "outdoor", "indoor", "ramai", "rame", "tenang", "adem", "panas",
            "estetik", "aesthetic", "nongkrong",
        ],
        "positive": [
            "nyaman", "tenang", "adem", "bagus", "cantik", "estetik", "aesthetic", "cozy",
            "luas", "bersih", "instagramable", "instagrammable",
        ],
        "negative": ["panas", "sempit", "berisik", "kotor", "tidak nyaman", "sumpek", "bising", "terlalu ramai"],
    },
    "facility": {
        "keywords": [
            "parkir", "parking", "toilet", "wifi", "wi fi", "mushola", "musala", "ac",
            "colokan", "stopkontak", "fasilitas", "bersih", "kotor",
        ],
        "positive": ["luas", "bersih", "lengkap", "bagus", "tersedia", "mudah", "nyaman"],
        "negative": ["sempit", "kotor", "susah", "tidak ada", "rusak", "kurang", "penuh"],
    },
}


def normalize_text(value: object) -> str:
    text = str(value).lower()
    replacements = {
        "nggak": "tidak",
        "ngga": "tidak",
        "gak": "tidak",
        "ga ": "tidak ",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def parse_days_ago(value: object) -> float:
    if pd.isna(value):
        return np.nan
    text = str(value).lower().replace("diedit ", "").strip()
    if text == "sebulan lalu":
        return 30.44
    if text == "setahun lalu":
        return 365.25
    if text == "seminggu lalu":
        return 7.0

    patterns = [
        (r"(\d+)\s*menit", 1 / 1440),
        (r"(\d+)\s*jam", 1 / 24),
        (r"(\d+)\s*hari", 1.0),
        (r"(\d+)\s*minggu", 7.0),
        (r"(\d+)\s*bulan", 30.44),
        (r"(\d+)\s*tahun", 365.25),
    ]
    for pattern, multiplier in patterns:
        match = re.search(pattern, text)
        if match:
            return float(match.group(1)) * multiplier
    return np.nan


def reviewer_id(username: object) -> str:
    digest = hashlib.sha256(str(username).encode("utf-8")).hexdigest()[:10]
    return f"rvw_{digest}"


def score_aspect(text: str, definition: dict[str, list[str]]) -> tuple[bool, int, str]:
    mentioned = any(keyword in text for keyword in definition["keywords"])
    if not mentioned:
        return False, 0, "not_mentioned"

    score = 0
    for phrase in definition["positive"]:
        if phrase in text:
            score += 1
    for phrase in definition["negative"]:
        if phrase in text:
            score -= 1

    score = max(-3, min(3, score))
    label = "positive" if score > 0 else "negative" if score < 0 else "neutral"
    return True, score, label


def rating_sentiment(stars: float) -> str:
    if pd.isna(stars):
        return "unknown"
    if stars >= 4:
        return "positive"
    if stars <= 2:
        return "negative"
    return "neutral"


def build_processed_dataset(raw: pd.DataFrame) -> pd.DataFrame:
    frame = raw.copy()
    frame.insert(0, "review_id", [f"r{i + 1:05d}" for i in range(len(frame))])
    frame["reviewer_id"] = frame["username"].map(reviewer_id)
    frame["text_clean"] = frame["text"].map(normalize_text)
    frame["days_ago"] = frame["time"].map(parse_days_ago)
    frame["months_ago"] = frame["days_ago"] / 30.44
    frame["rating_sentiment"] = frame["stars"].map(rating_sentiment)

    for aspect, definition in ASPECTS.items():
        values = frame["text_clean"].map(lambda text: score_aspect(text, definition))
        frame[f"{aspect}_mentioned"] = values.map(lambda item: item[0])
        frame[f"{aspect}_score"] = values.map(lambda item: item[1])
        frame[f"{aspect}_label"] = values.map(lambda item: item[2])

    return frame


def make_summary(frame: pd.DataFrame) -> dict:
    rated = frame[frame["stars"].notna()].copy()
    rating_counts = rated["stars"].astype(int).value_counts().sort_index()
    sentiment_counts = frame["rating_sentiment"].value_counts()

    aspect_stats = []
    for aspect in ASPECTS:
        mentioned = frame[frame[f"{aspect}_mentioned"]]
        labels = mentioned[f"{aspect}_label"].value_counts()
        aspect_stats.append(
            {
                "aspect": aspect,
                "mentioned": int(len(mentioned)),
                "mention_rate": round(len(mentioned) / len(frame), 4),
                "positive": int(labels.get("positive", 0)),
                "neutral": int(labels.get("neutral", 0)),
                "negative": int(labels.get("negative", 0)),
                "positive_share": round(labels.get("positive", 0) / len(mentioned), 4) if len(mentioned) else 0,
            }
        )

    destination_summary = (
        rated.groupby("destination")
        .agg(review_count=("review_id", "count"), avg_rating=("stars", "mean"))
        .reset_index()
        .sort_values(["review_count", "avg_rating"], ascending=[False, False])
    )

    return {
        "dataset": "Yogyakarta F&B Reviews Dataset",
        "source": "Kaggle - dewasatria11/yogyakarta-f-and-b-reviews-dataset",
        "total_reviews": int(len(frame)),
        "rated_reviews": int(len(rated)),
        "missing_ratings": int(frame["stars"].isna().sum()),
        "missing_time": int(frame["time"].isna().sum()),
        "destinations": int(frame["destination"].nunique()),
        "reviewers": int(frame["reviewer_id"].nunique()),
        "average_rating": round(float(rated["stars"].mean()), 3),
        "median_rating": round(float(rated["stars"].median()), 3),
        "rating_distribution": [
            {"stars": int(stars), "count": int(rating_counts.get(stars, 0))}
            for stars in range(1, 6)
        ],
        "sentiment_distribution": {
            "positive": int(sentiment_counts.get("positive", 0)),
            "neutral": int(sentiment_counts.get("neutral", 0)),
            "negative": int(sentiment_counts.get("negative", 0)),
            "unknown": int(sentiment_counts.get("unknown", 0)),
        },
        "aspect_stats": aspect_stats,
        "top_destinations": [
            {
                "destination": row.destination,
                "review_count": int(row.review_count),
                "avg_rating": round(float(row.avg_rating), 2),
            }
            for row in destination_summary.head(20).itertuples(index=False)
        ],
        "time_note": (
            "Kolom waktu bersifat relatif (mis. '2 bulan lalu'). days_ago/months_ago adalah aproksimasi, "
            "bukan tanggal kalender absolut karena tanggal referensi scraping tidak tersedia di file raw."
        ),
    }


def export_reviews(frame: pd.DataFrame) -> list[dict]:
    columns = [
        "review_id", "destination", "reviewer_id", "stars", "time", "days_ago", "months_ago",
        "text", "rating_sentiment",
    ]
    for aspect in ASPECTS:
        columns.extend([f"{aspect}_mentioned", f"{aspect}_score", f"{aspect}_label"])

    exported = frame[columns].copy()
    exported = exported.where(pd.notna(exported), None)
    return exported.to_dict(orient="records")


def main() -> None:
    if not RAW_PATH.exists():
        raise FileNotFoundError(
            f"Raw dataset tidak ditemukan di {RAW_PATH}. Letakkan file Kaggle di path tersebut."
        )

    PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    SRC_DATA.mkdir(parents=True, exist_ok=True)

    raw = pd.read_csv(RAW_PATH)
    required = {"destination", "username", "stars", "time", "text"}
    missing = required - set(raw.columns)
    if missing:
        raise ValueError(f"Kolom wajib tidak ditemukan: {sorted(missing)}")

    processed = build_processed_dataset(raw)
    processed.to_csv(PROCESSED_PATH, index=False)

    summary = make_summary(processed)
    reviews = export_reviews(processed)

    for target in [PUBLIC_DATA / "summary.json", SRC_DATA / "summary.json"]:
        target.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    (PUBLIC_DATA / "reviews.json").write_text(
        json.dumps(reviews, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    print(f"Processed {len(processed):,} reviews")
    print(f"Saved: {PROCESSED_PATH}")
    print(f"Saved: {PUBLIC_DATA / 'reviews.json'}")
    print(f"Saved: {SRC_DATA / 'summary.json'}")


if __name__ == "__main__":
    main()
