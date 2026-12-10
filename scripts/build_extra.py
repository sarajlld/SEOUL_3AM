#!/usr/bin/env python3
"""
소상공인 상가(상권)정보 CSV(서울)에서 다음을 뽑아 data/ 에 저장한다.
  - 보드게임카페: 상호명에 '보드게임'이 들어간 곳 → data/extra_places.json (k = boardgame)
  - 스크린골프:  소분류 '골프 연습장' 중 상호명에 '스크린'이 들어간 곳 → k = golf
  - 오락실:      소분류 '전자 게임장' → k = arcade
  - 식당 소등 대상: 한식 전체 + 김밥/만두/분식 + 버거 + 카페 → data/food_circles.json (좌표만, 원형 점)
        open24.json 식당과 같은 곳(30m 이내 + 이름 비슷함)은 뺀다 (open24 쪽이 아이콘으로 켜짐)

CSV는 프로젝트에 복사하지 않고 원래 위치에서 읽는다.

사용법:
    python3 scripts/build_extra.py "/경로/stores.csv"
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
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
RADIUS = 30.0
ARCADE, GOLF_SMALL, BOARD_NAME = "전자 게임장", "골프 연습장", "보드게임"
KARAOKE_SMALL, BILLIARD_SMALL, BOWLING_SMALL = "노래방", "당구장", "볼링장"   # 소분류 그대로 가져옴
FOOD_SMALL = {"김밥/만두/분식", "버거", "카페"}      # 한식은 중분류 전체로 봄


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


def dedupe(points, against=()):
    """points: [{name,x,y,...}]. against: 이미 있는 점들. 30m 안 같은 이름이면 하나만 남김."""
    def cell(p):
        return (round(p[0] * 1000), round(p[1] * 1000))
    grid = defaultdict(list)
    for o in against:
        grid[cell((o["x"], o["y"]))].append(o)
    out = []
    dropped = 0
    for it in points:
        at = (it["x"], it["y"])
        cx, cy = cell(at)
        near = [o for dx in (-1, 0, 1) for dy in (-1, 0, 1) for o in grid.get((cx + dx, cy + dy), [])]
        if any(dist_m(at, (o["x"], o["y"])) <= RADIUS and same_name(it["name"], o["name"]) for o in near):
            dropped += 1
            continue
        grid[(cx, cy)].append(it)
        out.append(it)
    return out, dropped


def main(path):
    places, foods = [], []
    with open(path, encoding="utf-8", newline="") as f:
        rd = csv.reader(f)
        h = next(rd)
        ix = {k: i for i, k in enumerate(h)}
        for row in rd:
            if len(row) < len(h) or row[ix["시도명"]] != "서울특별시":
                continue
            small = row[ix["상권업종소분류명"]].strip()
            mid = row[ix["상권업종중분류명"]].strip()
            name = row[ix["상호명"]]
            try:
                x, y = float(row[ix["경도"]]), float(row[ix["위도"]])
            except ValueError:
                continue
            addr = row[ix["도로명주소"]] or row[ix["지번주소"]]
            rec = {"name": name, "addr": addr, "x": x, "y": y}
            if small == KARAOKE_SMALL:
                places.append({**rec, "k": "karaoke"})
            elif small == BILLIARD_SMALL:
                places.append({**rec, "k": "billiards"})
            elif small == BOWLING_SMALL:
                places.append({**rec, "k": "bowling"})
            elif small == ARCADE:
                places.append({**rec, "k": "arcade"})
            elif small == GOLF_SMALL and "스크린" in name:
                places.append({**rec, "k": "golf"})
            if BOARD_NAME in name:
                places.append({**rec, "k": "boardgame"})
            if mid == "한식" or small in FOOD_SMALL:
                foods.append(rec)

    # 같은 종류 안에서 중복 제거
    kept, stats = [], {}
    o24_all = json.load(open(os.path.join(DATA, "open24.json"), encoding="utf-8"))["items"]
    for k in ("boardgame", "golf", "arcade", "karaoke", "billiards", "bowling"):
        grp = [p for p in places if p["k"] == k]
        # 노래방은 open24 노래방과 겹치면 뺌 (open24 쪽이 켜짐)
        against = [o for o in o24_all if o["cat"] == k]
        grp_kept, dropped = dedupe(grp, against=against)
        stats[k] = (len(grp), dropped, len(grp_kept))
        kept += grp_kept
    with open(os.path.join(DATA, "extra_places.json"), "w", encoding="utf-8") as f:
        json.dump({"source": "소상공인시장진흥공단 상가(상권)정보 (서울)", "items": kept},
                  f, ensure_ascii=False, separators=(",", ":"))

    # 식당: open24 식당과 겹치는 곳은 뺌
    o24 = json.load(open(os.path.join(DATA, "open24.json"), encoding="utf-8"))["items"]
    o24_food = [i for i in o24 if i.get("cat") == "food"]
    # 이미 지도에 켜 두는 식당(브랜드 공식 매장, 상호 24시)과 open24 식당은 원형 점에서 뺌
    pl = json.load(open(os.path.join(DATA, "places.geojson"), encoding="utf-8"))["features"]
    existing_food = [{"name": f["properties"]["name"], "x": f["geometry"]["coordinates"][0],
                      "y": f["geometry"]["coordinates"][1]} for f in pl if f["properties"].get("cat") == "food"]
    food_kept, dropped_o24 = dedupe(foods, against=o24_food + existing_food)
    food_kept, dropped_self = dedupe(food_kept)
    coords = [[round(p["x"], 5), round(p["y"], 5)] for p in food_kept]
    with open(os.path.join(DATA, "food_circles.json"), "w", encoding="utf-8") as f:
        json.dump({"source": "소상공인시장진흥공단 상가(상권)정보 (서울): 한식·김밥/만두/분식·버거·카페",
                   "items": coords}, f, separators=(",", ":"))

    for k, (n, d, kk) in stats.items():
        print(f"{k}: 원본 {n}곳 → 중복 {d}곳 제외 → {kk}곳")
    print(f"식당 원본 {len(foods)}곳 → open24와 중복 {dropped_o24}곳, 자체 중복 {dropped_self}곳 제외 → {len(coords)}곳")
    print("저장:", os.path.normpath(os.path.join(DATA, "extra_places.json")), ",", os.path.normpath(os.path.join(DATA, "food_circles.json")))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_CSV)
