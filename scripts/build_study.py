#!/usr/bin/env python3
"""
소상공인 상가(상권)정보 CSV에서 서울 '독서실/스터디 카페'를 뽑아 data/study_cafes.json 을 만든다.
open24.json 의 스터디카페와 같은 곳(30m 이내 + 이름이 비슷함)은 뺀다 (open24 쪽이 '24시간 영업 (가게 이름 기준)'을 씀).

사용법:
    python3 scripts/build_study.py "/경로/stores.csv"
"""
import csv
from pathlib import Path
import json
import math
import os
import re
import sys
from collections import defaultdict

csv.field_size_limit(10 ** 9)
# 상가정보 원본 CSV 기본 위치: 다운로드 폴더 (프로젝트에는 두지 않음). 다른 경로는 인자로 줄 수 있음
DEFAULT_CSV = str(Path.home() / "Downloads" / "소상공인시장진흥공단_상가(상권)정보_20260930" / "stores.csv")
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
SMALL = "독서실/스터디 카페"          # 상권업종소분류명 (상가 CSV에 있는 실제 이름)
RADIUS = 30.0                        # 같은 곳으로 보는 거리 (m)


def dist_m(a, b):
    R = 6371e3
    r = math.pi / 180
    dlat = (b[1] - a[1]) * r
    dlng = (b[0] - a[0]) * r
    x = math.sin(dlat / 2) ** 2 + math.cos(a[1] * r) * math.cos(b[1] * r) * math.sin(dlng / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))


def norm(s):
    return re.sub(r"24시|점|지점|\s|[·\-_.()]", "", str(s or "")).lower()


def same_name(a, b):
    # 이름이 너무 짧거나 흔하면(예: '카페', '국밥') 다른 가게와 헷갈리므로 같은 곳으로 보지 않음
    a, b = norm(a), norm(b)
    if len(a) < 3 or len(b) < 3:
        return False
    return a == b or (min(len(a), len(b)) >= 4 and (a in b or b in a))


def main(path):
    items = []
    with open(path, encoding="utf-8", newline="") as f:
        rd = csv.reader(f)
        h = next(rd)
        ix = {k: i for i, k in enumerate(h)}
        for row in rd:
            if len(row) < len(h):
                continue
            if row[ix["시도명"]] != "서울특별시" or row[ix["상권업종소분류명"]] != SMALL:
                continue
            try:
                x, y = float(row[ix["경도"]]), float(row[ix["위도"]])
            except ValueError:
                continue
            items.append({"name": row[ix["상호명"]], "branch": row[ix["지점명"]],
                          "addr": row[ix["도로명주소"]] or row[ix["지번주소"]], "x": x, "y": y})
    total_raw = len(items)

    # 이미 open24 쪽에 있는 스터디카페는 뺌
    o24 = json.load(open(os.path.join(DATA, "open24.json"), encoding="utf-8"))["items"]
    o24s = [i for i in o24 if i.get("cat") == "study"]

    # 격자로 나눠서 30m 안의 후보만 비교 (빠르게)
    def cell(p):
        return (round(p[0] * 1000), round(p[1] * 1000))
    grid = defaultdict(list)
    for it in o24s:
        grid[cell((it["x"], it["y"]))].append(it)

    keep = []
    dup_o24 = 0
    dup_self = 0
    kept_grid = defaultdict(list)
    for it in items:
        at = (it["x"], it["y"])
        cx, cy = cell(at)
        near = [o for dx in (-1, 0, 1) for dy in (-1, 0, 1) for o in grid.get((cx + dx, cy + dy), [])]
        if any(dist_m(at, (o["x"], o["y"])) <= RADIUS and same_name(it["name"], o["name"]) for o in near):
            dup_o24 += 1
            continue
        # 상가 데이터 안에서도 같은 곳이면 한 번만
        near2 = [o for dx in (-1, 0, 1) for dy in (-1, 0, 1) for o in kept_grid.get((cx + dx, cy + dy), [])]
        if any(dist_m(at, (o["x"], o["y"])) <= RADIUS and same_name(it["name"], o["name"]) for o in near2):
            dup_self += 1
            continue
        kept_grid[(cx, cy)].append(it)
        keep.append(it)

    keep.sort(key=lambda v: (v["name"], v["x"]))
    out = os.path.join(DATA, "study_cafes.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"source": "소상공인시장진흥공단 상가(상권)정보 · 소분류 '독서실/스터디 카페' (서울)",
                   "count": len(keep), "items": keep}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"상가 서울 스터디카페 {total_raw}곳 → open24와 중복 {dup_o24}곳, 상가 안 중복 {dup_self}곳 제외 → 저장 {len(keep)}곳")
    print(f"open24 스터디카페 {len(o24s)}곳 (별도 유지). 합계 {len(keep) + len(o24s)}곳")
    print(os.path.normpath(out))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_CSV)
