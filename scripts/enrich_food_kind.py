#!/usr/bin/env python3
"""
data/places.geojson 의 식당 중 '상호 24시' 점(src = 소상공인 상가정보)에 상권업종 소분류(kind)를 붙인다.
이름(상호명 + 지점명)과 위치(30m 이내)가 같은 상가 행을 찾는다. 이미 kind가 있으면 그대로 둔다.

사용법:
    python3 scripts/enrich_food_kind.py "/경로/stores.csv"
"""
import csv
from pathlib import Path
import json
import math
import os
import sys
from collections import defaultdict

csv.field_size_limit(10 ** 9)
# 상가정보 원본 CSV 기본 위치: 다운로드 폴더 (프로젝트에는 두지 않음). 다른 경로는 인자로 줄 수 있음
DEFAULT_CSV = str(Path.home() / "Downloads" / "소상공인시장진흥공단_상가(상권)정보_20260930" / "stores.csv")
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "places.geojson")
SRC = "소상공인 상가정보"


def dist_m(a, b):
    R = 6371e3
    r = math.pi / 180
    dlat = (b[1] - a[1]) * r
    dlng = (b[0] - a[0]) * r
    x = math.sin(dlat / 2) ** 2 + math.cos(a[1] * r) * math.cos(b[1] * r) * math.sin(dlng / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))


def main(path):
    rows = defaultdict(list)            # 이름 → [(x, y, 소분류)]
    with open(path, encoding="utf-8", newline="") as f:
        rd = csv.reader(f)
        h = next(rd)
        ix = {k: i for i, k in enumerate(h)}
        for row in rd:
            if len(row) < len(h) or row[ix["시도명"]] != "서울특별시" or row[ix["상권업종대분류명"]] != "음식":
                continue
            try:
                x, y = float(row[ix["경도"]]), float(row[ix["위도"]])
            except ValueError:
                continue
            name = row[ix["상호명"]] + (" " + row[ix["지점명"]] if row[ix["지점명"]] else "")
            rows[name].append((x, y, row[ix["상권업종소분류명"]].strip()))
            rows[row[ix["상호명"]]].append((x, y, row[ix["상권업종소분류명"]].strip()))

    pl = json.load(open(DATA, encoding="utf-8"))
    n_set = n_miss = 0
    for f in pl["features"]:
        p = f["properties"]
        if p.get("cat") != "food" or p.get("src") != SRC or p.get("kind"):
            continue
        at = f["geometry"]["coordinates"]
        cands = [c for c in rows.get(p["name"], []) if dist_m(at, (c[0], c[1])) <= 30]
        if cands:
            p["kind"] = cands[0][2]
            n_set += 1
        else:
            n_miss += 1
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(pl, f, ensure_ascii=False, separators=(",", ":"))
    print(f"kind 채움: {n_set}곳, 못 찾음: {n_miss}곳")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_CSV)
