#!/usr/bin/env python3
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "web" / "data" / "study.json").read_text(encoding="utf-8"))
assert len(DATA["cities"]) == 10
for c in DATA["cities"]:
    assert len(c["bins"]) == 30
    tot = sum(b[1] for b in c["bins"]) + c["hrs_above_18_yr"]
    assert 8740 <= tot <= 8785, (c["id"], tot)
    assert c["hdd18_yr"] > 2000
print("OK: 10 Canadian cities and 5-year ERA5 temperature histograms verified")
