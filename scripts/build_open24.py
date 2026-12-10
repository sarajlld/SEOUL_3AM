#!/usr/bin/env python3
"""
카카오 로컬 API로 '24시' 장소를 찾아 data/open24.json 을 만든다.
사이트는 이 파일만 읽고, 로드할 때마다 카카오를 부르지 않는다.

사용법 (REST API 키는 카카오디벨로퍼스 > 앱 > 앱 키 > REST API 키):
    KAKAO_REST_KEY=발급받은키 python3 scripts/build_open24.py

주의: config.js 의 JavaScript 키는 브라우저 전용이라 이 스크립트에서 쓸 수 없다.
"""
import json
import os
import re
import time
import urllib.parse
import urllib.request

KEY = os.environ.get("KAKAO_REST_KEY", "").strip()
if not KEY:
    raise SystemExit("KAKAO_REST_KEY 환경변수가 없습니다 (REST API 키를 넣어 주세요).")

OUT = os.path.join(os.path.dirname(__file__), "..", "data", "open24.json")
DELAY = 0.25          # 호출 사이 간격 (초) — 카카오 속도 제한 배려
PAGES = 3             # 검색어 하나당 최대 3쪽 (쪽당 15개, 최대 45개)

GUS = ["종로구", "중구", "용산구", "성동구", "광진구", "동대문구", "중랑구", "성북구", "강북구", "도봉구",
       "노원구", "은평구", "서대문구", "마포구", "양천구", "강서구", "구로구", "금천구", "영등포구", "동작구",
       "관악구", "서초구", "강남구", "송파구", "강동구"]

# 검색어 → (지도 분류, 카카오 업종 이름에 들어 있어야 하는 말)
QUERIES = {
    # 출출해요
    "24시 국밥":      ("food", r"국밥|해장국|한식"),
    "24시 해장국":    ("food", r"국밥|해장국|한식"),
    "24시 김밥":      ("food", r"김밥|분식"),
    "24시 분식":      ("food", r"분식|김밥"),
    "24시 카페":      ("food", r"카페"),
    "24시 맥도날드":  ("food", r"패스트푸드|햄버거"),
    "24시 롯데리아":  ("food", r"패스트푸드|햄버거"),
    # 심심해요
    "24시 PC방":      ("pc", r"PC방|게임"),
    "24시 찜질방":    ("sauna", r"찜질|사우나"),
    "24시 사우나":    ("sauna", r"찜질|사우나"),
    "24시 만화카페":  ("comic", r"만화"),
    "24시 노래방":    ("karaoke", r"노래"),
    "24시 스터디카페": ("study", r"스터디|독서실"),
    "24시 보드게임":  ("boardgame", r"보드|게임"),
}


def search(query, page):
    url = "https://dapi.kakao.com/v2/local/search/keyword.json?" + urllib.parse.urlencode(
        {"query": query, "page": page, "size": 15})
    req = urllib.request.Request(url, headers={"Authorization": "KakaoAK " + KEY})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    found = {}          # 카카오 장소 id → 항목 (중복 제거)
    calls = 0
    for gu in GUS:
        for q, (cat, cat_re) in QUERIES.items():
            for page in range(1, PAGES + 1):
                data = search(f"서울 {gu} {q}", page)
                calls += 1
                time.sleep(DELAY)
                for d in data.get("documents", []):
                    name = d.get("place_name", "")
                    category = d.get("category_name", "")
                    if "24" not in name:                       # 이름에 24 / 24시 가 있어야 함
                        continue
                    if not re.search(cat_re, category):         # 업종이 맞아야 함
                        continue
                    if d["id"] in found:
                        continue
                    # 스터디카페·독서실은 심심해요의 '스터디카페'로 따로 모음 (식당·카페에서 뺌)
                    if re.search(r"스터디|독서실", name + " " + category):
                        cat = "study"
                    found[d["id"]] = {
                        "id": d["id"], "name": name, "cat": cat, "category": category,
                        "x": float(d["x"]), "y": float(d["y"]),
                        "place_url": d.get("place_url", ""), "gu": gu, "query": q,
                    }
                if data.get("meta", {}).get("is_end"):
                    break
    items = sorted(found.values(), key=lambda v: (v["gu"], v["cat"], v["name"]))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"source": "카카오 로컬 API (키워드 검색, 이름에 24 포함)", "count": len(items), "items": items},
                  f, ensure_ascii=False, separators=(",", ":"))
    print(f"호출 {calls}회, 저장 {len(items)}곳 → {os.path.normpath(OUT)}")


if __name__ == "__main__":
    main()
