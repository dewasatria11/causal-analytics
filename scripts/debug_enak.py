import json, re, unicodedata, os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(BASE, "public", "data", "reviews.json"), encoding="utf-8") as f:
    reviews = json.load(f)

def normalize(text):
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ",
           unicodedata.normalize("NFC", text.lower()))).strip()

def tokenize(text):
    return [t for t in normalize(text).split(" ") if t]

def matches(target, q):
    toks = tokenize(target)
    qtoks = tokenize(q)
    return all(any(tt == qt or tt.startswith(qt) or qt.startswith(tt)
                   for tt in toks) for qt in qtoks)

old_hits = {r["review_id"] for r in reviews
            if "enak" in (r["destination"] + " " + r["text"]).lower()}
new_hits = {r["review_id"] for r in reviews
            if matches(r["destination"] + " " + r["text"], "enak")}
missed = old_hits - new_hits

print(f"Lost by new search: {len(missed)}")
missed_list = [r for r in reviews if r["review_id"] in missed]
for r in missed_list[:8]:
    t = r["text"]
    idx = t.lower().find("enak")
    print(" -", repr(t[max(0, idx-20):idx+30]))
