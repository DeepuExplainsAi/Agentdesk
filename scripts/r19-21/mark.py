"""Update one feature item in artifacts/r19-21/feature-list.json. Only passes and evidence change.

Usage: python3 scripts/r19-21/mark.py <id> <true|false> "<evidence>"
"""
import json
import sys

path = "artifacts/r19-21/feature-list.json"
item_id, passes, evidence = sys.argv[1], sys.argv[2], sys.argv[3]
doc = json.load(open(path, encoding="utf-8"))
matches = [f for f in doc["features"] if f["id"] == item_id]
if len(matches) != 1:
    sys.exit(f"no single feature with id {item_id}")
matches[0]["passes"] = passes == "true"
matches[0]["evidence"] = evidence
with open(path, "w", encoding="utf-8") as handle:
    json.dump(doc, handle, indent=2, ensure_ascii=False)
    handle.write("\n")
print(f"{item_id}: passes={matches[0]['passes']}")
