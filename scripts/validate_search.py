"""
Validate the token-based search algorithm (mirrors the TypeScript implementation).
Run: python3 scripts/validate_search.py
"""
import json, re, unicodedata, os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REVIEWS_PATH = os.path.join(BASE, "public", "data", "reviews.json")

# ── Mirror of the TypeScript helpers ─────────────────────────────────────────
# Note: Python `re` does not support \p{L} / \p{N} Unicode properties.
# We use \w with re.UNICODE instead, which is equivalent for this dataset.

def normalize(text: str) -> str:
    """NFKC + strip non-word chars + collapse whitespace (mirrors TS normalize)."""
    t = unicodedata.normalize("NFKC", text.lower())
    t = re.sub(r"[^\w\s]", " ", t, flags=re.UNICODE)  # \w ≈ \p{L}\p{N} for this data
    return re.sub(r"\s+", " ", t).strip()

def tokenize(text: str) -> list[str]:
    return [t for t in normalize(text).split(" ") if t]

def matches_query(search_target: str, raw_query: str) -> bool:
    """Forward-only prefix matching — no reverse prefix (mirrors TS matchesQuery)."""
    q = raw_query.strip()
    if not q:
        return True
    text_tokens = tokenize(search_target)
    query_tokens = tokenize(q)
    return all(
        any(tt == qt or tt.startswith(qt) for tt in text_tokens)
        for qt in query_tokens
    )

def old_exact_includes(search_target: str, raw_query: str) -> bool:
    """Original exact substring match (before the token-search rewrite)."""
    return raw_query.lower().strip() in search_target.lower()

# ── Load data ─────────────────────────────────────────────────────────────────
with open(REVIEWS_PATH, encoding="utf-8") as f:
    reviews = json.load(f)

print(f"Total reviews: {len(reviews)}")
print()

# ── Test cases ────────────────────────────────────────────────────────────────
test_queries = [
    "pelayanan lama",
    "pelayanan",
    "pelayanannya",
    "enak",
    "mahal",
    "tempat nyaman",
    "lambat",
    "",
]

print(f"{'Query':<22}  {'exact (old)':>12}  {'token (new)':>12}  {'gain':>6}")
print("-" * 58)
for q in test_queries:
    old = sum(1 for r in reviews
              if old_exact_includes(f"{r['destination']} {r['text']}", q))
    new = sum(1 for r in reviews
              if matches_query(f"{r['destination']} {r['text']}", q))
    marker = "✅" if new >= old else "⚠️ "
    print(f"{marker} {repr(q):<20}  {old:>12}  {new:>12}  {new - old:>+6}")

# ── Spot-check 'pelayanan lama' ───────────────────────────────────────────────
print()
print("── Spot-check: 'pelayanan lama' ────────────────────────────────────────")
exact_hits = sum(1 for r in reviews
                 if old_exact_includes(f"{r['destination']} {r['text']}", "pelayanan lama"))
token_hits = sum(1 for r in reviews
                 if matches_query(f"{r['destination']} {r['text']}", "pelayanan lama"))
print(f"Old exact substring : {exact_hits:>6} reviews")
print(f"New token search    : {token_hits:>6} reviews  (+{token_hits - exact_hits} gained)")
print()
print("Sample newly-found reviews (token match, not exact phrase):")
gained = [r for r in reviews
          if matches_query(f"{r['destination']} {r['text']}", "pelayanan lama")
          and not old_exact_includes(f"{r['destination']} {r['text']}", "pelayanan lama")]
for r in gained[:5]:
    print(f"  {r['text'][:100]}")

