/* ═════════════════════════════════════════════
   새벽 세 시, 서울 — 「잠 못 드는 밤의 해부」
   1막: 방 안 (타이머 + 타이핑 + 선택)
   2막: 꺼진 도시 (지도 + 장소마다 바뀌는 짧은 이야기)
   3막: 생존 영수증 (장소를 고르면 인쇄됨)
   ═════════════════════════════════════════════ */

/* ───────── 설정 ───────── */
const MAP_STYLE = "https://tiles.openfreemap.org/styles/fiord";   // OpenFreeMap (무료, 키 없음)
const SEOUL = [126.978, 37.5665];
const ROUTE_API = "https://routing.openstreetmap.de/routed-car/route/v1/driving/";

// 지도 색: 익스페리멘털 믹스드 미디어 (흑백 복사기 + 일렉트릭 블루)
// 상황별 컬러 시스템. 공통은 어두운 야간 도시. 지도 색(map)·아이콘·자동차·경로·UI 강조색을 상황마다 따로 가짐 (전체 화면 필터 없음)
// text: 종이 위 글자색 (밝은 색은 종이 위에서 안 보여서 진한 색을 씀)
const MOODS = {
  sick: {   // Cold Midnight: 차가운 병원 밤, 달빛 같은 흰 불빛
    name: "Cold Midnight", main: "#E6EEFB", fg: "#FFFFFF", accent: "#3E61C3", text: "#3E61C3",
    closed: "#1C336A", unknown: "#58619A", cvsDot: "#454545",
    er: "#E6EEFB", conv: "#71B8E1",            // 응급실(가장 밝음) / 편의점(보조 열린 점)
    // 원래 1막 지도 색 (seoul3am_8 / seoul3am_9 copy 의 NIGHT 값 그대로)
    map: { edge: "#000000", base: "#101114", green: "#141519", building: "#1B1C21", road: "#2E2F36", roadMain: "#5A5B63", water: "#1546B8" },
  },
  hungry: {   // Warm Midnight: 따뜻한 가게 창의 불빛
    name: "Warm Midnight", main: "#FAFA79", fg: "#FFFFFF", accent: "#D23D2D", text: "#D23D2D",
    closed: "#43433A", unknown: "#6E433D", cvsDot: "#55513C",
    food: "#FAFA79", conv: "#FAFA79",         // 카페·식당 (정확히 #FAFA79) / 편의점
    // 출출해요 지도 바탕 (따뜻하고 아주 어두움): 땅 #120E0C / 작은 길·건물 #1E1714 / 큰 길 #2A201B / 물 #1F1815
    map: { edge: "#120E0C", base: "#120E0C", green: "#1E1714", building: "#1E1714", road: "#1E1714", roadMain: "#2A201B", water: "#1F1815" },
  },
  nowhere: {  // Neon Midnight: 파스텔 오락실 네온
    name: "Neon Midnight", main: "#F4A7E6", fg: "#16171F", accent: "#ADEBCA", text: "#5C6C82",
    closed: "#5C6C82", unknown: "#7D7794", cvsDot: "#48454F",
    pc: "#F4A7E6", sauna: "#F4A7E6", comic: "#F4A7E6",
    // 심심해요 지도 바탕: 땅 #16171F / 건물·작은 길 #2E3140 / 큰 길·한강 #5C6C82 (바깥은 가장 어두운 #0D0D13)
    map: { edge: "#0D0D13", base: "#0E0F15", green: "#1A1B26", building: "#1A1B26", road: "#1A1B26", roadMain: "#262838", water: "#1C1E2B" },
    // 지도 위 질감(종이·망점·노이즈) 세기: 밝기를 올리지 않도록 이 상황에서만 낮춤
    tex: { paper: 0.1, halftone: 0.02, grain: 0.05 },
  },
};
const ROUTE_COLOR = { sick: "#2060F2", hungry: "#D23D2D", nowhere: "#F28DBE" };   // 탭별 경로선 색 = 자동차 색
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function applyMood(key) {
  const m = MOODS[key] || MOODS.sick;
  const mv = $("mapview");
  mv.style.setProperty("--blue", m.accent);          // 선택 버튼·내 위치·내레이션 테두리 등 강조색
  const tex = m.tex || { paper: 0.35, halftone: 0.10, grain: 0.18 };   // 아파요·출출해요는 원래 값 그대로
  mv.style.setProperty("--paper-strength", tex.paper);
  mv.style.setProperty("--halftone", tex.halftone);
  mv.style.setProperty("--grain", tex.grain);
  mv.style.setProperty("--accent-bg", m.accent);
  mv.style.setProperty("--accent-fg", m.fg);
  mv.style.setProperty("--accent-text", m.text);     // 카드 안의 작은 글자 (종이 위라서 읽히는 진한 색)
  if (map.getLayer("route")) map.setPaintProperty("route", "line-color", ROUTE_COLOR[key] || ROUTE_COLOR.sick);   // 경로선 = 그 탭의 자동차 색 (0.6초 전환)
  if (map.getLayer("places")) {                      // 닫힌 점 색 + 편의점 포인트 색 (0.6초 전환)
    const dot = ["case", ["==", ["get", "cat"], "convenience"], m.cvsDot, m.closed];
    setPaintSmooth("places", "circle-color", dot);
    setPaintSmooth("live", "circle-color", dot);
  }
  if (map.getLayer("sel-ring")) map.setPaintProperty("sel-ring", "circle-stroke-color", m.main);
  if (map.getLayer("live-label")) map.setPaintProperty("live-label", "text-halo-color", m.map.base);
  if (map.getLayer("places-icons")) {   // 아이콘도 상황마다 따로 (이전 상황 아이콘이 남지 않게 통째로 바꿈)
    map.setLayoutProperty("places-icons", "icon-image", iconOfFor(key));
    map.setLayoutProperty("live-icons", "icon-image", iconOfFor(key));
  }
  paintMap(key);
}

// 카테고리: 이름, 색, 새벽 3시 상태(true 열림 / false 닫힘 / null 확인 불가), 설명
const CATS = {
  pharmacy:    { label: "약국",              color: "#D9D9DE", open: false,
                 note: "이 약국의 영업시간: 데이터에 없음<br>서울 공공심야약국 40곳도<br>22:00~01:00 운영 → 03:00엔 닫힘" },
  convenience: { label: "편의점",            color: "#9c9a94", open: true,
                 note: "대형 편의점 브랜드 · 대부분 24시간<br>(일부 점포는 아닐 수 있음)<br>안전상비의약품 구매 가능" },
  er:          { label: "응급실",            color: "#7B9BFF", open: true,
                 note: "응급실 24시간 운영<br>(일반 외래 진료는 닫힘)" },
  shop:        { label: "기타 편의점·소매점", color: "#6E6E75", open: null,
                 note: "영업시간 정보 없음<br>(브랜드 편의점이 아닌 소매점·매점)" },
  pc:          { label: "PC방",              color: "#5C86FF", open: true, note: "24시간 영업 (업종 기준 추정)" },
  sauna:       { label: "찜질방/사우나",      color: "#B8C6FF", open: true, note: "24시간 영업 (업종 기준 추정)" },
  comic:       { label: "만화방",            color: "#E8E8EC", open: true, note: "24시간 영업 (업종 기준 추정)" },
  karaoke:     { label: "노래방",            color: "#F28DBE", open: true, note: "카카오 검색에서 이름에 24시가 있는 곳만 표시" },
  arcade:      { label: "오락실",            color: "#80CDDD", open: true, note: "상가정보의 전자 게임장 (영업시간 확인 필요)" },
  golf:        { label: "스크린골프",        color: "#AEEAE8", open: true, note: "상가정보의 골프 연습장 중 상호명에 '스크린' (영업시간 확인 필요)" },
  billiards:   { label: "당구장",            color: "#9797B5", open: true, note: "상가정보의 당구장 (영업시간 확인 필요)" },
  bowling:     { label: "볼링장",            color: "#9797B5", open: true, note: "상가정보의 볼링장 (영업시간 확인 필요)" },
  study:       { label: "스터디카페",        color: "#CABFE1", open: true, note: "24시간 영업 (업종 기준 추정)" },
  boardgame:   { label: "보드게임카페",      color: "#CABFE1", open: true, note: "카카오 검색에서 이름에 24시가 있는 곳만 표시" },
  food:        { label: "24시 식당·카페",     color: "#F2C14E", open: true,
                 note: "브랜드 공식 매장찾기 / 상호에 '24시'<br>요일·점포 사정에 따라 다를 수 있음" },
};
// 배고파요에서 꺼지는 '일반 식당·카페' 불빛 (좌표만, 누를 수 없음)
const EATERY = { label: "식당·카페", color: "#C9A24A" };

// colors: 이 상황에서만 바뀌는 분류 색 (없으면 ICON_HEX의 기본 색). 지도 아이콘·점·범례·버튼이 모두 이 값을 따름
const SITUATIONS = {
  sick:    { label: "아플 때",        cats: ["pharmacy", "er", "convenience"],
             colors: { convenience: "#4D6BFF" } },
  hungry:  { label: "출출할 때",      cats: ["food", "convenience"],
             // 야식 팔레트: 노랑 = 빨리 사는 것 / 주황 = 따뜻한 식사 / 크림 = 음료·기타
             colors: { convenience: "#EEBC45", ramen: "#EEBC45", icecream: "#F9DD9C",
                       gukbap: "#ED8437", kimbap: "#ED8437", burger: "#F2594B",
                       cafe: "#4FAE7B", shop: "#FFF5E6", food: "#BE7132" } },
  nowhere: { label: "심심할 때", cats: ["pc", "sauna", "comic", "study", "karaoke", "billiards", "bowling", "boardgame", "arcade", "golf"], colors: {} },
};

// 고양이가 들려주는 이야기: 한 장면 = 여러 줄 (줄마다 따로 타이핑). 장면 1~3은 사라지고, 장면 4만 남음
const STORY_SCENES = [
  ["나는 이 지붕 위에 사는 고양이다."],
  ["새벽이 되면,", "서울의 불빛이 하나둘 꺼진다."],
  ["그런데 오늘은…", "아직 잠들지 않은 사람이 있다."],
  ["무슨 일일까?"],
];

// 카테고리마다 지도 핀의 그림과 색

/* ───────── 상태 ───────── */
let places = [], visible = [], situation = null, closingTimer = null;
let closingToken = 0;      // 탭을 바꿀 때마다 올라감: 이전 탭의 소등 타이머는 이 번호가 다르면 아무것도 하지 않음
let closingActive = false;
let sceneActive = false, sceneToken = 0, sceneEls = [], sceneTimers = [], sceneRaf = 0;   // 냥이 출출해요 장면 상태 (showScreen에서 쓰므로 맨 위에 둠) // 아파요·심심해요 원형 점 소등 중 (끝나야 실시간 장소를 다시 불러옴)
let myPos = null, myMarker = null, selected = null;
let seoulBoundary = null, seoulFade = null, meta = { total_stores: 0 };

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gu = (f) => (f.properties.addr || "").split(" ")[1] || "서울";

/* ───────── 화면 전환 ───────── */
function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("is-on", s.id === id));
  $("mapview").hidden = id !== "mapview";
  if (id !== "mapview") cancelCatScene();   // 시작·영수증 화면에서는 장면이 나오지 않음
  if (id === "mapview") { map.resize(); $("mapview").classList.remove("is-revealed"); requestAnimationFrame(() => $("mapview").classList.add("is-revealed")); }
  if (id === "mapview" && !introCatDone) { clearTimeout(runnerTimer); spawnIntroCat(); }   // 지도가 처음 열리는 순간 바로 시작 (한 번만)
}

// 세 가지 상황 모두 켜 둠 ('심심할 때'도 포함)
const ENABLED = new Set(["sick", "hungry", "nowhere"]);
document.querySelectorAll("[data-sit]").forEach((b) => {
  const on = ENABLED.has(b.dataset.sit);
  b.onclick = () => { if (on) pickSituation(b.dataset.sit); };   // 꺼진 버튼은 눌러도 아무 일 없음
});

/* ═════════ 1막: 방 안 ═════════ */
/* ───────── 소리 ─────────
   타자 소리: 글자가 찍히는 동안만 (assets/typing.mp3).
   소리 전체: 첫 화면 버튼을 누른 뒤부터. 단, 고양이 클릭과 03:00 종소리는 브라우저가 허용하면 바로 남 (막히면 조용히 건너뜀).
   배경음·자동차 깜빡이: Web Audio API로 끊김 없이 반복. */
const typingSound = new Audio("assets/typing.mp3");
typingSound.loop = true; typingSound.volume = 0.8; typingSound.preload = "auto";
let typingNow = false;

function tryPlay(a) { const p = a.play(); if (p && p.catch) p.catch(() => {}); }
function unlockAudio() {
  if (soundOn && typingNow && typingSound.paused) tryPlay(typingSound);
}
["pointerdown", "keydown", "touchstart"].forEach((ev) => window.addEventListener(ev, unlockAudio, { passive: true }));

const SND = {
  traffic: "assets/seoul3am_sounds/traffic_day.mp3",   // 시작 애니메이션 (낮 → 밤), 한 번만
  amb: { night: "assets/seoul3am_sounds/loops/ambient_night.wav" },   // 지도 배경음 (세 탭 공통)
};
const UI = { tap: "assets/ui_sounds/ui_tap.mp3", pop: "assets/ui_sounds/ui_pop.mp3", close: "assets/ui_sounds/ui_close.mp3",
  sick: "assets/snd_er.mp3", hungry: "assets/snd_soup.mp3", nowhere: "assets/snd_keyboard.mp3" };   // 상황 버튼 소리 (아파요·출출해요·심심해요)
const AMB_BY_SIT = { sick: ["night"], hungry: ["night"], nowhere: ["night"] };   // 소등 끝난 뒤 배경음
const SOUND_KEY = "seoul3am-sound";
let soundOn = localStorage.getItem(SOUND_KEY) !== "0";   // 기본은 켜짐
let sfxStarted = false;   // 첫 화면 버튼을 누른 뒤부터 소리

// 짧은 한 번짜리 소리 (HTML Audio)
function oneShot(src, vol) {
  if (!soundOn) return;
  const a = new Audio(src); a.volume = vol;
  tryPlay(a);
}
// UI 효과음: 같은 소리가 80ms 안에 겹치면 무시
const lastUi = {};
function uiSound(name, vol = 0.35) {
  if (!soundOn || !sfxStarted) return;
  const now = performance.now();
  if (lastUi[name] && now - lastUi[name] < 80) return;
  lastUi[name] = now;
  oneShot(UI[name], vol);
}
function uiClose() { uiSound("close"); closeCard(); }
// 버튼·탭·내 위치·여기로 갈래요·경로 보기 클릭 = tap (카드 ✕는 close라 제외)
document.addEventListener("click", (e) => {
  const t = e.target.closest(".choice, .tabs [data-sit], #btn-locate, .card .action");
  if (!t) return;
  if (t.classList.contains("choice")) sfxStarted = true;   // 첫 화면 버튼 = 소리 시작
  // 상황 버튼(첫 화면 선택 · 지도 위 탭)은 그 상황의 소리, 나머지는 ui_tap
  const sit = t.dataset && t.dataset.sit;
  uiSound(sit && UI[sit] ? sit : "tap");
}, true);

// Web Audio: 배경음·깜빡이 반복음 (첫 화면 버튼을 누를 때 만듦)
let actx = null, masterG = null, ambG = null;
const AMB_VOL = 0.10;   // 배경음 기본 볼륨
const bufCache = {};
function getBuf(url) {
  if (!bufCache[url]) bufCache[url] = fetch(url).then((r) => r.arrayBuffer()).then((ab) => actx.decodeAudioData(ab));
  return bufCache[url];
}
function audioCtx() {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    masterG = actx.createGain(); masterG.gain.value = soundOn ? 1 : 0; masterG.connect(actx.destination);
    ambG = actx.createGain(); ambG.gain.value = AMB_VOL; ambG.connect(masterG);   // 배경음: 아주 작게
  }
  if (actx.state === "suspended") actx.resume();
  return actx;
}
let ambNodes = [], ambToken = 0, ambKey = "";
// 배경음 바꾸기: 이전 소리는 1초 동안 줄고, 새 소리는 1초 동안 커짐 (반복은 끊김 없이)
// 같은 소리가 이미 나고 있으면 그대로 둠 (탭을 바꿔도 끊기지 않음)
async function setAmbient(names, fade = 1, inFade = 1) {
  if (!actx) return;
  const key = names.join(",");
  if (key && key === ambKey) return;
  ambKey = key;
  const token = ++ambToken, now = actx.currentTime;
  for (const n of ambNodes) {
    n.g.gain.cancelScheduledValues(now); n.g.gain.setValueAtTime(n.g.gain.value, now);
    n.g.gain.linearRampToValueAtTime(0, now + fade); n.src.stop(now + fade + 0.05);
  }
  ambNodes = [];
  for (const name of names) {
    const buf = await getBuf(SND.amb[name]);
    if (token !== ambToken) return;   // 그 사이 다른 탭으로 바뀜
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
    const g = actx.createGain();
    g.gain.setValueAtTime(0, actx.currentTime); g.gain.linearRampToValueAtTime(1, actx.currentTime + inFade);
    src.connect(g).connect(ambG); src.start();
    ambNodes.push({ src, g });
  }
}
// 자동차 소리: 출발할 때 001 한 번 → 끝나면 002 반복(주행 중). 원래 파일 볼륨 그대로 (masterG에만 연결). 배경음은 건드리지 않음
const CAR_SND = { first: "assets/seoul3am_sounds/001.mp3", loop: "assets/seoul3am_sounds/002.mp3" };
let carRun = null;   // 지금 나는 출발 소리 한 묶음 { g, firstSrc, loopSrc, timer, stopped }
// 출발 소리: 001 한 번 → 끝나는 순간 002 반복 시작 + go() (자동차 출발). 소리 꺼짐이면 1초 뒤 go()
function playCarStart(go) {
  stopCarSound(0);
  const run = { g: null, firstSrc: null, loopSrc: null, timer: 0, stopped: false };
  carRun = run;
  const startNow = () => { if (carRun === run && !run.stopped) go(); };
  if (!soundOn) { run.timer = setTimeout(startNow, 1000); return; }
  audioCtx();
  run.g = actx.createGain(); run.g.connect(masterG);
  getBuf(CAR_SND.loop).catch(() => {});   // 002는 미리 읽어 둠 (출발 때 끊기지 않게)
  getBuf(CAR_SND.first).then((buf) => {
    if (carRun !== run || run.stopped) return;
    const src = actx.createBufferSource(); src.buffer = buf; src.connect(run.g);
    src.onended = () => {
      if (carRun !== run || run.stopped) return;
      run.firstSrc = null;
      startCarLoop(run);
      startNow();
    };
    src.start(); run.firstSrc = src;
  }).catch(() => { run.timer = setTimeout(startNow, 1000); });   // 소리를 못 읽으면 1초 뒤 출발
}
function startCarLoop(run) {
  if (run.loopSrc || run.stopped) return;
  getBuf(CAR_SND.loop).then((buf) => {
    if (carRun !== run || run.stopped || run.loopSrc) return;
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(run.g);
    src.start(); run.loopSrc = src;
  });
}
function stopCarSound(fade = 0) {   // 도착·경로 지움·다른 장소 선택 = 두 소리 모두 멈춤 (fade초 동안 줄여서)
  const run = carRun;
  carRun = null;
  if (!run) return;
  run.stopped = true;
  clearTimeout(run.timer);
  if (!run.g) return;   // 소리 꺼짐: 대기만 취소
  const now = actx.currentTime;
  run.g.gain.cancelScheduledValues(now); run.g.gain.setValueAtTime(run.g.gain.value, now);
  run.g.gain.linearRampToValueAtTime(0, now + fade);
  for (const src of [run.firstSrc, run.loopSrc]) if (src) { try { src.onended = null; src.stop(now + fade + 0.05); } catch {} }
}
// 소리 켜기/끄기 (선택은 기억). 버튼은 두 곳: 첫 화면(고정) · 지도 확대/축소 줄 맨 아래
let soundIconsOk = false;
function updateSoundUi() {
  document.querySelectorAll(".sound-toggle").forEach((b) => {
    const ico = b.querySelector(".sound-ico");
    if (soundIconsOk) {   // 픽셀 스피커 그림을 마스크로 써서 버튼 기호(+/−)와 같은 색으로 칠함
      ico.textContent = ""; ico.style.background = "currentColor";
      ico.style.webkitMaskImage = ico.style.maskImage = `url(assets/seoul3am_icons_2/${soundOn ? "sound_on" : "sound_off"}.svg)`;
    } else {   // 그림 파일이 없으면 이모지
      ico.style.background = "none"; ico.style.webkitMaskImage = ico.style.maskImage = "";
      ico.textContent = soundOn ? "🔈" : "🔇";
    }
    b.setAttribute("aria-pressed", String(soundOn));
    b.setAttribute("aria-label", soundOn ? "소리 끄기" : "소리 켜기");
  });
}
function setSoundOn(on) {
  soundOn = on;
  localStorage.setItem(SOUND_KEY, on ? "1" : "0");
  if (masterG) masterG.gain.setTargetAtTime(on ? 1 : 0, actx.currentTime, 0.05);
  updateSoundUi();
}
function toggleSound() { setSoundOn(!soundOn); }
fetch("assets/seoul3am_icons_2/sound_on.svg", { method: "HEAD" }).then((r) => { soundIconsOk = r.ok; updateSoundUi(); }).catch(() => {});
// 지도 오른쪽 아래 컨트롤 (확대/축소와 같은 종이 줄). 확대/축소 아래에 놓임
class SoundControl {
  onAdd() {
    this._c = document.createElement("div");
    this._c.className = "maplibregl-ctrl maplibregl-ctrl-group sound-wrap";
    this._c.innerHTML = `<button class="sound-toggle" type="button"><span class="sound-ico" aria-hidden="true"></span></button>`;
    this._c.querySelector("button").onclick = toggleSound;
    updateSoundUi();
    return this._c;
  }
  onRemove() { this._c.remove(); }
}
// 고양이 소리: 6개 중 랜덤 (바로 전 소리는 다시 안 나옴), 원래 파일 볼륨, 이전 소리가 나는 중이면 멈추고 새로
const CAT_VOL = 0.6;   // 고양이 소리 볼륨 (지금의 60%)
const CAT_SNDS = [1, 2].map((n) => `assets/seoul3am_sounds/cat/Cat_Sound_0${n}.mp3`);
let catLast = -1, catAudio = null;
function meow() {
  if (!soundOn) return;
  let i;
  do { i = Math.floor(Math.random() * CAT_SNDS.length); } while (i === catLast);
  catLast = i;
  if (catAudio) { catAudio.pause(); catAudio.currentTime = 0; }
  catAudio = new Audio(CAT_SNDS[i]); catAudio.volume = CAT_VOL;
  tryPlay(catAudio);
}
$("cat-hit").onclick = meow;
$("cat-bubble").onclick = meow;   // 말풍선을 눌러도 고양이를 누른 것과 같이 야옹   // 시작 전에는 울지 않음 (클릭은 시작으로 넘어감)   // 고양이를 누르면 울음 (이 클릭이 허용을 줌)
setSoundOn(soundOn);

// 1막 시계: PM 03:00 에서 시작해 다음 날 AM 03:00 까지 약 2.5초 (12시간제, 자정에 PM→AM). 일정한 속도, 마지막만 살짝 느려짐
const CLOCK_FROM = 15 * 60;     // PM 03:00 (자정 기준 분)
const CLOCK_SPAN = 720;         // 다음 날 AM 03:00 (1620분) 까지 720분
const CLOCK_END = CLOCK_FROM + CLOCK_SPAN;
const INTRO_MS = 2500;
// 하늘 (시작 후 경과 시간): 낮(기본) → 0.6초 노을 → 1.2초 초저녁 → 1.8초 밤(Seoul_lights_on). 2.5초에 03:00 도착, 불 꺼짐
const SKY_STEPS = [
  { id: "sky-sunset", at: 600 },
  { id: "sky-dusk", at: 1200 },
  { id: "sky-night", at: 1800 },
  { id: "sky-window", at: 1800 },   // 밤 창문 하나 (sky-night과 같이 켜짐)
];
// 밤 창문 하나: 불 꺼진 뒤에도 이 창문만 켜져 남음. 그림 속 실제 창문 (무대 기준 %, clip inset: 위·오른쪽·아래·왼쪽)
// 후보 10개 중 페이지를 열 때마다 하나를 고르고, 그 방문 동안은 그대로
const WINDOW_SPOTS = [
  [85.76, 82.166, 13.284, 17.175], [89.373, 91.622, 9.564, 7.72], [86.61, 89.707, 12.327, 9.635],
  [86.716, 75.404, 12.115, 23.998], [84.06, 73.19, 14.878, 26.272], [88.842, 82.765, 9.989, 16.637],
  [83.741, 91.083, 15.303, 8.139], [86.716, 71.035, 12.009, 28.306], [84.803, 53.68, 14.24, 45.601],
  [83.634, 49.013, 15.409, 50.449],
];
function pickWindow(el) {
  const [t, r, b, l] = WINDOW_SPOTS[Math.floor(Math.random() * WINDOW_SPOTS.length)];
  el.style.setProperty("--win-clip", `inset(${t}% ${r}% ${b}% ${l}%)`);
}
pickWindow($("sky-window"));
const pad2 = (n) => String(n).padStart(2, "0");
function showClock(total) {
  const t = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60), m = t % 60;
  $("timer-am").textContent = h < 12 ? "AM" : "PM";
  const hh = pad2(h % 12 === 0 ? 12 : h % 12), mm = pad2(m);
  const cell = (ch) => `<span class="d">${ch}</span>`;   // 숫자 한 글자 = 고정 너비 칸
  $("timer-t").innerHTML = `${cell(hh[0])}${cell(hh[1])}<span class="colon">:</span>${cell(mm[0])}${cell(mm[1])}`;
}
// 배경음 (ambient_night.wav): 03:00 도착 때 시작. 브라우저가 막으면 첫 입력(pointerdown/keydown/touchstart)에서 한 번만 시작
const INPUT_EVENTS = ["pointerdown", "keydown", "touchstart"];
// gesture: 클릭으로 호출됐으면 브라우저가 소리를 허용한 상태이므로 바로 시작
function startAmbient(gesture = false) {
  if (!soundOn) return;
  audioCtx();
  if (gesture || actx.state === "running") { setAmbient(["night"], 0, 1.5); return; }
  const onInput = () => {
    INPUT_EVENTS.forEach((ev) => window.removeEventListener(ev, onInput, true));
    audioCtx(); setAmbient(["night"], 0, 1.5);   // 1.5초 페이드인
  };
  INPUT_EVENTS.forEach((ev) => window.addEventListener(ev, onInput, { capture: true, passive: true }));
}
let introRaf = 0, introDone = false, trafficNode = null, trafficStopped = false;
// 시작 애니메이션 소리 (traffic_day.mp3): 한 번만 재생, 파일 끝에 페이드아웃이 들어 있음
// 자동재생이 막혀 있으면 애니메이션 중 첫 클릭/키 입력 때부터 재생 (남은 애니메이션 동안)
let trafficPending = false;
function logAudio(tag) {
  console.info(`[traffic] ${tag}`, {
    audioContext: actx ? actx.state : "none",
    hasBeenActive: navigator.userActivation ? navigator.userActivation.hasBeenActive : "n/a",
    soundOn,
  });
}
function playTraffic() {
  audioCtx();
  logAudio("load");
  if (!soundOn) { console.info("[traffic] skipped: sound off (localStorage seoul3am-sound = 0)"); return; }
  if (actx.state === "running") { startTraffic(); return; }
  console.info("[traffic] blocked by autoplay policy: will start on first click/key during the animation");
  trafficPending = true;
  const onGesture = () => {
    INPUT_EVENTS.forEach((ev) => window.removeEventListener(ev, onGesture, true));
    if (!trafficPending || introDone) return;
    trafficPending = false;
    console.info("[traffic] first input during animation: starting");
    startTraffic();
  };
  INPUT_EVENTS.forEach((ev) => window.addEventListener(ev, onGesture, { capture: true, passive: true }));
}
function startTraffic() {
  audioCtx();
  getBuf(SND.traffic).then((buf) => {
    if (trafficStopped) { console.info("[traffic] skipped: already arrived at 03:00"); return; }
    const src = actx.createBufferSource(); src.buffer = buf;
    const g = actx.createGain(); g.gain.value = 0.5;
    src.connect(g).connect(masterG); src.start();
    trafficNode = { src, g };
    logAudio("started");
  }).catch((e) => console.error("[traffic] failed:", e && e.message ? e.message : e));
}
// 03:00 도착 또는 건너뛰기: 아직 나고 있으면 0.5초 페이드아웃
function stopTraffic(fade = 0.5) {
  trafficStopped = true;
  if (!trafficNode) return;
  const { src, g } = trafficNode; trafficNode = null;
  const now = actx.currentTime;
  g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now);
  g.gain.linearRampToValueAtTime(0, now + fade); src.stop(now + fade + 0.05);
}
// 페이지를 열면 시계와 하늘이 함께 흐름 (약 2.5초). 03:00에서 멈춤
function runClockIntro() {
  const t0 = performance.now();
  trafficStopped = false; playTraffic();
  const frame = (now) => {
    if (introDone) return;
    const ms = Math.min(INTRO_MS, Math.max(0, now - t0));
    const p = ms / INTRO_MS;
    // 대부분 일정한 속도 + 마지막에만 살짝 느려짐 (선형 70% + ease-out 30%)
    const f = 0.7 * p + 0.3 * (1 - Math.pow(1 - p, 2));
    showClock(CLOCK_FROM + Math.floor(CLOCK_SPAN * f));
    SKY_STEPS.forEach((s) => { if (ms >= s.at) $(s.id).classList.add("is-on"); });
    if (ms < INTRO_MS) introRaf = requestAnimationFrame(frame); else arrive();
  };
  introRaf = requestAnimationFrame(frame);
}
// 03:00 도착 (자동 또는 클릭으로 건너뜀): 밤 + 콜론 깜빡 + 문구·버튼 페이드인 + 타이핑
function arrive(fromClick = false) {
  if (introDone) return;
  introDone = true;
  cancelAnimationFrame(introRaf);
  stopTraffic(0.5);
  showClock(CLOCK_END);
  SKY_STEPS.forEach((s) => $(s.id).classList.add("is-on"));
  $("timer").classList.add("is-colon");
  document.querySelector(".story-body").classList.add("is-shown");
  startAmbient(fromClick);   // 배경음은 03:00에 1.5초 페이드인 (막혀 있으면 첫 입력에서)
  playStory();
}
// 애니메이션 중 클릭: 바로 밤 + 03:00으로 건너뛰고, 배경음도 이때 시작
function skipIntro() {
  if (introDone) return;
  arrive(true);
}
let storyActive = false, storySkip = false;
let offRaf = 0, offResolve = null;
// 도시 불 끄기: story-bg--off 의 opacity 를 rAF 로 0 → 1 직접 변경 (CSS transition 없음, ease-in-out)
function dimOff(ms) {
  const bg = document.querySelector(".story-bg--off");
  bg.style.transition = "none";
  const t0 = performance.now();
  return new Promise((resolve) => {
    offResolve = resolve;
    const frame = () => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      bg.style.opacity = 0.5 - 0.5 * Math.cos(Math.PI * p);   // ease-in-out
      if (p < 1) { offRaf = requestAnimationFrame(frame); }
      else { offResolve = null; resolve(); }
    };
    offRaf = requestAnimationFrame(frame);
  });
}
// 한 줄 타이핑 (타자 소리 그대로, 커서 ▍는 지금 치는 줄에만). 건너뛰면 멈춤
async function typeLine(el, text, delays) {
  const chars = [...text];
  const ds = delays || chars.map(() => 55 + Math.random() * 35);   // 글자 간격을 미리 정할 수 있게 받음
  el.classList.add("is-typing");
  typingNow = true; typingSound.currentTime = 0; if (soundOn) tryPlay(typingSound);
  for (let i = 0; i < chars.length; i++) {
    if (storySkip) return;
    el.textContent += chars[i];
    await sleep(ds[i]);
  }
  typingNow = false; typingSound.pause();
  el.classList.remove("is-typing");
}
// 한 장면(줄 묶음)을 만들어 붙임. 줄마다 span 하나 (block이라 줄바꿈이 붙지 않음)
function newScene() {
  const g = document.createElement("div");
  g.className = "story-line";
  $("story-text").appendChild(g);
  return g;
}
function newSub(group) {
  const d = document.createElement("span");
  d.className = "story-sub";
  group.appendChild(d);
  return d;
}
// 장면의 모든 줄을 차례로 타이핑
async function typeScene(group, lines) {
  for (const t of lines) {
    if (storySkip) return;
    await typeLine(newSub(group), t);
  }
}
// 1초 유지 → 0.5초 페이드아웃 후 제거
async function fadeScene(group) {
  await sleep(1000);   // 약 1초 유지
  if (storySkip) return;
  group.classList.add("fade");
  await sleep(500);
  group.remove();
}
async function playStory() {
  storyActive = true;
  await sleep(500);
  if (storySkip) return;
  // 1번: 한 줄 타이핑 → 1초 → 페이드아웃
  const s1 = newScene();
  await typeScene(s1, STORY_SCENES[0]);
  if (storySkip) return;
  await fadeScene(s1);
  if (storySkip) return;
  // 2번: "새벽이 되면," 타이핑이 끝나는 순간 불이 꺼지기 시작 → 둘째 줄을 치는 동안 천천히 → 둘째 줄 끝 뒤 1.5초 더 → 완전히 꺼짐
  const s2 = newScene();
  await typeLine(newSub(s2), STORY_SCENES[1][0]);
  if (storySkip) return;
  const d2 = [...STORY_SCENES[1][1]].map(() => 55 + Math.random() * 35);   // 둘째 줄 글자 간격 (합 = 타이핑 시간)
  const typeMs = d2.reduce((x, y) => x + y, 0);
  const offDone = dimOff(typeMs + 1500);   // 불 꺼짐 시작 (지금 이 순간)
  await typeLine(newSub(s2), STORY_SCENES[1][1], d2);
  if (storySkip) return;
  await offDone;   // 완전히 꺼질 때까지 문구는 그대로
  if (storySkip) return;
  await fadeScene(s2);
  if (storySkip) return;
  // 3번: 두 줄 타이핑 → 1초 → 두 줄 함께 페이드아웃 (남기지 않음)
  // 장면 3: 창문 불빛이 은은하게 한 번 밝아졌다가 돌아옴 (1.5초)
  const win = $("sky-window");
  win.classList.remove("breathe"); void win.offsetWidth; win.classList.add("breathe");
  const s3 = newScene();
  await typeScene(s3, STORY_SCENES[2]);
  if (storySkip) return;
  await fadeScene(s3);
  if (storySkip) return;
  // 4번: 한 줄 타이핑 후 그대로 남김
  await typeScene(newScene(), STORY_SCENES[3]);
  if (storySkip) return;
  storyActive = false;
  $("story-text").classList.add("is-one");   // 문구 영역을 한 줄 높이로 (버튼이 숨어 있는 동안 바꿔서 튀지 않음)
  await sleep(300);
  $("choices").hidden = false;
  await sleep(700);   // 버튼 3개가 나타나는 애니메이션(0.6초)이 끝날 때까지 기다림
  showCatBubble();   // 말풍선 페이드인 + 울음 한 번
}
// 이야기 도중 클릭: 바로 마지막 상태 ("무슨 일일까?" 한 줄 + 버튼, 말풍선은 버튼 뒤 규칙대로)
function finishStory() {
  if (!storyActive) return;
  storyActive = false; storySkip = true;
  typingNow = false; typingSound.pause();
  cancelAnimationFrame(offRaf);   // 건너뛰면 바로 다 꺼진 상태
  document.querySelector(".story-bg--off").style.opacity = 1;
  if (offResolve) { offResolve(); offResolve = null; }
  const el = $("story-text");
  el.innerHTML = "";
  el.classList.add("is-one");
  const g = newScene();
  newSub(g).textContent = STORY_SCENES[3][0];
  $("choices").hidden = false;
  setTimeout(showCatBubble, 700 + 300);
}
// 말풍선: 버튼 3개가 나타난 뒤 1.2초 페이드인. 이때 Cat_Sound_01 한 번만 (볼륨 60%, 소리 버튼이 꺼져 있으면 없음)
function showCatBubble() {
  $("cat-bubble").classList.add("is-shown");
  oneShot(CAT_HELLO_SND, CAT_VOL);
}
// 클릭: 애니메이션 중이면 03:00으로 건너뛰기 (이야기는 시작하지 않음), 이야기 중이면 이야기 건너뛰기
$("story").addEventListener("click", () => { if (!introDone) skipIntro(); else finishStory(); });
// 네 장 모두 미리 읽은 뒤 시작 (중간에 깜빡이지 않게)
Promise.all([...document.querySelectorAll("#story .story-bg")].map((i) => i.decode().catch(() => {})))
  .then(() => { if (!introDone) runClockIntro(); });

/* ═════════ 지도 ═════════ */
const map = new maplibregl.Map({
  container: "map", style: MAP_STYLE, attributionControl: false, center: SEOUL, zoom: 11, minZoom: 10,
  maxBounds: [[126.70, 37.39], [127.26, 37.74]],
});
map.addControl(new SoundControl(), "bottom-right");   // 맨 아래 (확대/축소 아래)
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
// 지도 출처 표시는 작은 (i) 버튼으로 접어 둠 (누르면 펼쳐짐)
map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
map.on("load", () => document.querySelectorAll(".maplibregl-ctrl-attrib").forEach((el) => el.classList.remove("maplibregl-compact-show")));

const ready = Promise.all([
  new Promise((r) => map.on("load", r)),
  // 장소: 기존 장소 데이터 + 약국은 '서울시 약국 운영시간 정보'(공공데이터포털)로 대체
  fetch("data/places.geojson").then((r) => r.json()).then(async (g) => {
    const ph = await fetch("data/pharmacies.json").then((r) => r.json());
    places = g.features.filter((f) => f.properties.cat !== "pharmacy").concat(pharmacyFeatures(ph));
    tagFood(places);   // 브랜드·상호 24시 식당 표시 정보 (open24 합치기 전에)
    // 카카오 24시 목록 (scripts/build_open24.py 로 만든 data/open24.json). 없으면 그냥 넘어감
    const o24 = await fetch("data/open24.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (o24) mergeOpen24(places, o24.items);
    // 소상공인 상가정보의 서울 독서실/스터디카페 (scripts/build_study.py 로 만든 data/study_cafes.json, open24와 중복 제거됨)
    const sc = await fetch("data/study_cafes.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (sc) sc.items.forEach((it) => places.push({ type: "Feature", geometry: { type: "Point", coordinates: [it.x, it.y] },
      properties: { name: it.name, cat: "study", kind: "독서실/스터디 카페", addr: it.addr, plain: true } }));
    // 상가정보의 오락실(전자 게임장) · 스크린골프 · 보드게임 (scripts/build_extra.py → data/extra_places.json)
    const ex = await fetch("data/extra_places.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (ex) ex.items.forEach((it) => places.push({ type: "Feature", geometry: { type: "Point", coordinates: [it.x, it.y] },
      properties: { name: it.name, cat: it.k, kind: { arcade: "전자 게임장", golf: "골프 연습장", boardgame: "보드게임", karaoke: "노래방", billiards: "당구장", bowling: "볼링장" }[it.k],
                    addr: it.addr, plain: true } }));
    markEstimated(places);
    places.forEach((f, i) => { f.id = i; });
  }),
  fetch("data/seoul_boundary.geojson").then((r) => r.json()).then((g) => { seoulBoundary = g; }),
  fetch("data/seoul_fade.geojson").then((r) => r.json()).then((g) => { seoulFade = g; }),
  fetch("data/meta.json").then((r) => r.json()).then((m) => { meta = m; }),
]);

ready.then(async () => {
  paintMap("sick");
  // 길·동네 이름은 모두 숨김 (지도 모양만). 우리가 나중에 추가하는 레이어는 아직 없으므로 기본 지도의 글자만 숨김
  for (const l of map.getStyle().layers) if (l.type === "symbol") map.setLayoutProperty(l.id, "visibility", "none");
  await addIcons();
  const world = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
  map.addSource("outside-seoul", { type: "geojson",
    data: { type: "Feature", geometry: { type: "Polygon", coordinates: [world, seoulBoundary.geometry.coordinates[0]] } } });
  map.addLayer({ id: "outside-seoul", type: "fill", source: "outside-seoul",
    paint: { "fill-color": MOODS.sick.map.edge, "fill-opacity": 1 } });
  map.addSource("seoul-fade", { type: "geojson", data: seoulFade });
  map.addLayer({ id: "seoul-fade", type: "fill", source: "seoul-fade",
    paint: { "fill-color": MOODS.sick.map.edge, "fill-opacity": 0.14, "fill-antialias": false } });

  map.addSource("places", { type: "geojson", data: fc([]) });
  // 점 크기: 응급실 크게 / 편의점은 '아플 때'만 약국과 같은 크기, 나머지 상황에선 작게
  const small = (z) => ["case",
    ["==", ["get", "cat"], "er"], z.er,
    ["all", ["==", ["get", "cat"], "convenience"], ["!=", ["get", "sit"], "sick"]], z.cvs,
    z.base];
  const pointPaint = {
      "circle-radius": ["interpolate", ["linear"], ["zoom"],
        11, small({ er: 5, cvs: 1.8, base: 2.5 }),
        16, small({ er: 11, cvs: 5, base: 7 })],
      "circle-color": ["case",
        ["==", ["get", "state"], "closed"], "#34353C",
        ["==", ["get", "state"], "unknown"], "rgba(0,0,0,0)",
        ["match", ["get", "cat"], ...Object.entries(CATS).flatMap(([k, v]) => [k, v.color]), "#fff"]],
      "circle-stroke-width": ["case", ["==", ["get", "state"], "unknown"], 1, ["==", ["get", "cat"], "er"], 1.5, 0],
      "circle-stroke-color": ["case", ["==", ["get", "state"], "unknown"], "#77777f", "#ffffff"],
      "circle-opacity": ["case", ["==", ["get", "state"], "closed"], 0.75,
                                 ["==", ["get", "cat"], "convenience"], 0.55, 0.95],
  };
  // 점은 '출출할 때·심심할 때'의 편의점에만 씀. 나머지는 모두 종이 아이콘 (places-icons)
  // 지금 닫힌 곳: 아이콘 없이 작은 어두운 회색 점
  pointPaint["circle-color"] = MOODS.sick.closed;   // 닫힌 점 색은 상황마다 applyMood가 바꿈
  // 점 크기: 닫힌 곳은 눌러서 고를 수 있을 만큼, 편의점은 기본 줌에서 반지름 1~1.5px의 작은 점 (zoom 식은 최상위에 둬야 함)
  const isCvs = ["==", ["get", "cat"], "convenience"];
  pointPaint["circle-radius"] = ["interpolate", ["linear"], ["zoom"],
    10, ["case", isCvs, 1.0, 2.2], 13, ["case", isCvs, 1.5, 3.5], 15, ["case", isCvs, 2.0, 5], 17, ["case", isCvs, 2.5, 7]];
  // 닫힌 곳: 소등 뒤 fade(0→1)에 따라 0.9에서 0까지 서서히 사라짐 / 편의점 0.5 (40~60% 범위)
  // 편의점 점: 확대하면(14.5→14.9) 사라지고 아이콘이 그 자리에 나타남
  const dotOp = ["*", 0.9, ["-", 1, ["coalesce", ["get", "fade"], 0]]];
  pointPaint["circle-opacity"] = ["interpolate", ["linear"], ["zoom"],
    // 편의점 점: 멀리서는 흐리게(0.15), 확대할수록 밝아지다(0.6), 15 가까이에서 아이콘으로 바뀌며 사라짐
    10, ["case", USES_DOT, dotOp, isCvs, 0.15, 0],
    12, ["case", USES_DOT, dotOp, isCvs, 0.25, 0],
    13, ["case", USES_DOT, dotOp, isCvs, 0.4, 0],
    14.5, ["case", USES_DOT, dotOp, isCvs, 0.6, 0],
    14.9, ["case", USES_DOT, dotOp, isCvs, 0, 0]];
  pointPaint["circle-stroke-opacity"] = 0;
  map.addLayer({ id: "places", type: "circle", source: "places", paint: pointPaint });
  // 멀리서 보는 점 (12.5 미만): 분류 색의 작은 점 + 부드러운 빛 (편의점은 기존 점, 닫힌 곳은 아래 places 레이어가 맡음)
  // 12.0~12.5 사이에서 점이 줄고 아이콘이 나타남
  const DOT_FILTER = ["all", ["!=", ["get", "cat"], "convenience"], ["!=", ["get", "state"], "closed"]];
  map.addLayer({ id: "dot-glow", type: "circle", source: "places", filter: DOT_FILTER,
    paint: { "circle-radius": 4, "circle-blur": 1, "circle-color": ["get", "col"],
             "circle-opacity": ["interpolate", ["linear"], ["zoom"], 12.0, 0.4, 12.5, 0] } });
  map.addLayer({ id: "dot-core", type: "circle", source: "places", filter: DOT_FILTER,
    paint: { "circle-radius": 2, "circle-color": ["get", "col"],
             "circle-opacity": ["interpolate", ["linear"], ["zoom"], 12.0, 1, 12.5, 0] } });
  map.addLayer({ id: "places-icons", type: "symbol", source: "places", layout: iconLayout, paint: iconPaint });
  // 편의점을 누르면 그 점만 테두리로 강조 (그 밖의 평소에는 아무것도 표시하지 않음)
  map.addSource("sel", { type: "geojson", data: fc([]) });
  map.addLayer({ id: "sel-ring", type: "circle", source: "sel",
    paint: { "circle-radius": 5, "circle-color": "rgba(0,0,0,0)", "circle-stroke-width": 1.2, "circle-stroke-color": MOODS.sick.main, "circle-stroke-opacity": 0.9 } });
  // 확대했을 때 카카오에서 실시간으로 받아온 편의점·약국 (저장하지 않고 화면에만 표시)
  map.addSource("live", { type: "geojson", data: fc([]) });
  map.addLayer({ id: "live", type: "circle", source: "live", paint: pointPaint });
  map.addLayer({ id: "live-icons", type: "symbol", source: "live", layout: iconLayout, paint: iconPaint });
  // 실시간 장소 이름 (확대했을 때만) — 지도에 쓰인 한글 글꼴을 그대로 사용
  const baseFont = (map.getStyle().layers.find((l) => l.type === "symbol" && l.layout && l.layout["text-font"]) || {}).layout?.["text-font"] || ["Noto Sans Regular"];
  map.addLayer({ id: "live-label", type: "symbol", source: "live", minzoom: 15.5,
    layout: { "text-field": ["get", "name"], "text-font": baseFont, "text-size": 11,
      "text-offset": [0, 1.1], "text-anchor": "top", "text-max-width": 8, "text-optional": true },
    paint: { "text-color": "#C9C9CF", "text-halo-color": MOODS.sick.map.base, "text-halo-width": 1.5 } });
  // 상세 지도(15.5배 이상)에서 열린 장소의 이름 — 아이콘보다 작고 차분하게 (전체 지도에서는 숨김)
  map.addLayer({ id: "places-label", type: "symbol", source: "places", minzoom: 15.5,
    filter: ["!=", ["get", "state"], "closed"],
    layout: { "text-field": ["get", "name"], "text-font": baseFont, "text-size": 10,
      "text-offset": [0, 1.1], "text-anchor": "top", "text-max-width": 8, "text-optional": true },
    paint: { "text-color": "#C9C9CF", "text-halo-color": MOODS.sick.map.base, "text-halo-width": 1.5 } });
  for (const id of ["live", "live-icons"]) {
    map.on("click", id, (e) => { uiSound("pop"); openCard(livePlaces[e.features[0].properties.idx]); });
    hoverName(id, (i) => livePlaces[i]);
  }
  map.on("moveend", () => { clearTimeout(refreshLive.t); refreshLive.t = setTimeout(refreshLive, 350); });
  map.addSource("route", { type: "geojson", data: fc([]) });
  map.addLayer({ id: "route", type: "line", source: "route",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": ROUTE_COLOR.sick, "line-width": 5, "line-color-transition": { duration: 600 } } }, "places");

  // 이름 없는 식당·카페 점은 영업 정보가 없어 선택할 수 없음 (카드·경로 없음)
  // 영업 종료(소등 중·후) 장소도 선택할 수 없음: 열린 장소만 카드를 띄움
  for (const id of ["places", "places-icons", "places-label"]) {
    map.on("click", id, (e) => { const p = places[e.features[0].properties.idx]; if (p && !p._closed) { uiSound("pop"); openCard(p); } });
    hoverName(id, (i) => (places[i] && !places[i]._closed ? places[i] : null));
  }
});

/* ───────── 지도 아이콘: assets/seoul3am_icons_2 의 SVG 23개 (단색, 배경 투명, 형태는 원본 그대로) ───────── */
// 아이콘 이름 → 지정된 단색 (HEX 하나만 사용)
const ICON_HEX = {
  pharmacy: "#71B8E1", er: "#E6EEFB", food: "#BE7132",
  convenience: "#FAFA79", cafe: "#527536", burger: "#D5221C", gukbap: "#C96A3D", kimbap: "#C96A3D", ramen: "#C96A3D", icecream: "#FAFA79",
  // 심심해요 (분위기별 파스텔: 핑크 = 사교·사진·놀이 / 민트 = 느긋한 곳 / 시안 = 화면 / 라벤더 = 보드·독서·구기)
  karaoke: "#F28DBE", photo: "#F7CAD4", claw: "#F28DBE",
  sauna: "#ADEBCA", laundry: "#ADEBCA", hangang: "#ADEBCA",
  pc: "#80CDDD", arcade: "#80CDDD", golf: "#AEEAE8",
  comic: "#F28DBE", boardgame: "#CABFE1", billiards: "#9797B5", bowling: "#9797B5",
  study: "#CABFE1",
  shop: "#F3D6E4",   // 쇼핑: 목록에 없음 (이 상황의 지도에는 나오지 않음)
};
// 분류(또는 아이콘 이름)의 색: 상황별 색이 있으면 그것, 없으면 기본 색. 지도·점·범례·버튼이 모두 이 함수를 씀
function catColor(cat, sit = situation) {
  return (SITUATIONS[sit] && SITUATIONS[sit].colors && SITUATIONS[sit].colors[cat]) || ICON_HEX[cat] || "#FFFFFF";
}
const curHex = (name) => catColor(name);
const ICON_DIR = "assets/seoul3am_icons_2/";
// 장소 한 곳이 쓰는 아이콘 이름. 식당은 데이터의 업종(kind)으로 나눔 (데이터에 없으면 기본 햄버거)
function iconName(cat, kind, cafe) {
  if (cat === "food") {
    const k = kind || "";
    if (cafe || k.includes("카페")) return "cafe";
    if (/김밥|분식|만두/.test(k)) return "kimbap";
    if (/중국집/.test(k)) return "ramen";
    if (/국|탕|찌개|국수|백반|한정식|한식/.test(k)) return "gukbap";
    if (!k || /패스트푸드|버거|햄버거/.test(k)) return "burger";
    return "food";   // 맞는 그림이 없는 식당(요리 주점, 횟집, 경양식 등)은 수저 그림 '기타 식당'
  }
  // 목록에 없는 분류는 엉뚱한 그림(fallback)을 쓰지 않고 아무 그림도 쓰지 않음 (빈 문자열)
  return { pharmacy: "pharmacy", er: "er", convenience: "convenience", shop: "shop", pc: "pc", sauna: "sauna", comic: "comic",
           karaoke: "karaoke", boardgame: "boardgame", study: "study", arcade: "arcade", golf: "golf", billiards: "billiards", bowling: "bowling" }[cat] || "";
}
// SVG 한 장을 지정 색으로 칠해서 지도용 픽셀 이미지로 바꿈 (96px, 투명 배경)
function svgToImage(svg, hex) {
  const colored = svg.replace(/currentColor/g, hex);
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = 96; c.height = 96;
      const x = c.getContext("2d");
      x.drawImage(im, 0, 0, 96, 96);
      resolve(x.getImageData(0, 0, 96, 96));
    };
    im.onerror = reject;
    im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(colored);
  });
}
function addIcons() {
  map.addImage("none", { width: 1, height: 1, data: new Uint8Array(4) });
  // 상황마다 따로 그림을 만듦: "sv-<상황>-<이름>" (같은 SVG를 그 상황의 색으로 칠함)
  const jobs = [];
  for (const sit of Object.keys(SITUATIONS))
    for (const n of Object.keys(ICON_HEX)) jobs.push(["sv-" + sit + "-" + n, n, catColor(n, sit)]);
  return Promise.all(jobs.map(([id, name, hex]) =>
    fetch(ICON_DIR + name + ".svg").then((r) => r.text())
      .then((svg) => svgToImage(svg, hex))
      .then((img) => map.addImage(id, img))   // 기본 지도 스타일의 그림과 이름이 겹치지 않게 앞에 sv- 를 붙임
      .catch(() => null)
  ));
}
// 범례(카운터)에서 쓰는 작은 아이콘: CSS 마스크로 같은 SVG를 지정 색으로 보여줌
// 범례(영수증 종이 위)에서는 종이보다 너무 밝은 색(밝기 0.7 초과)을 진한 파랑으로 바꿈. 지도 색은 그대로
const icoHtml = (name, hex = curHex(name)) => {
  const c = relLum(hex) > 0.7 ? "#3E61C3" : hex;
  return `<span class="ico" style="--c:${c};--src:url(${ICON_DIR}${name}.svg)"></span>`;
};
// 아이콘의 명암(밝기 차이)은 살리고, 기준 밝기 이상인 픽셀은 정확히 #FAFA79가 되도록 색을 바꿈
function tintIcon(img, rgb = [0xFA, 0xFA, 0x79]) {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const x = c.getContext("2d");
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  const lums = [];
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200) lums.push(0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]);
  lums.sort((a, b) => a - b);
  const ref = lums[Math.floor(lums.length / 2)] || 1;   // 중간 밝기를 기준으로
  for (let i = 0; i < p.length; i += 4) {
    const lum = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
    const k = Math.min(1, lum / ref);
    p[i] = rgb[0] * k; p[i + 1] = rgb[1] * k; p[i + 2] = rgb[2] * k;   // 투명도(alpha)는 그대로
  }
  return d;
}
// 아이콘 픽셀의 채도(saturation)와 밝기(brightness)를 낮춘 ImageData를 만듦
function mutedIcon(img, sat, bright) {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const x = c.getContext("2d");
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const g = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];   // 회색 값
    for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, (g + (p[i + k] - g) * sat) * bright);
  }
  return d;
}
const CLOSED_DOT = "#4A4B52";
const EATERY_ON = "#F2C14D", EATERY_OFF = "#5E4A14";   // 식당·카페: 켜진 노랑 → 꺼진 아주 어두운 노랑
const EATERY_START = "#FAFA79";   // 출출할 때 처음 켜지는 식당·카페 점 (밝은 노랑)
const EATERY_FADE = "#4B4A2C";    // 시간이 지나며 밝기·채도가 줄어 도달하는 색 (불빛이 잦아듦)
const isClosed = ["==", ["get", "state"], "closed"];
const USES_DOT = isClosed;
const oc = (base) => ["case", isClosed, "none", base + "-open"];   // 닫히면 아이콘 대신 점
// 이 상황에서 각 장소가 쓰는 아이콘 (상황마다 색이 다른 그림)
function iconOfFor(key) {
  // 편의점: 확대(15 이상)하면 편의점 SVG 아이콘 (그 전에는 작은 점, 전환은 iconPaint·circle-opacity가 맡음)
  // 나머지: render에서 정해 준 장소별 아이콘 (ic). 목록에 없으면 none
  const p = "sv-" + key + "-";   // 이 상황의 색으로 칠한 그림
  return ["case", isClosed, "none",
    ["==", ["get", "cat"], "convenience"], p + "convenience",
    ["==", ["get", "ic"], ""], "none",
    ["concat", p, ["get", "ic"]]];
}
const iconOf = iconOfFor("sick");
const iconScale = (z) => ["case", ["==", ["get", "cat"], "er"], z * 1.25,
  ["==", ["get", "cat"], "convenience"], z * 0.8, z];   // 편의점 아이콘은 다른 장소보다 조금 작게
const iconLayout = {
  "icon-image": iconOf,
  // 아이콘 크기: 기본 줌(13)에서 화면 약 18px (그림 원본은 96px). 확대하면 조금 더 커짐
  "icon-size": ["interpolate", ["linear"], ["zoom"], 10, iconScale(0.13), 12, iconScale(0.17), 13, iconScale(0.19), 14, iconScale(0.21), 16, iconScale(0.24)],
  "icon-allow-overlap": true, "icon-ignore-placement": true,
  "symbol-sort-key": ["case", ["==", ["get", "cat"], "er"], 3, isClosed, 0, 2],
};
// 24시 브랜드가 아닌 편의점(영업시간 확인 불가)은 반투명
// 편의점 아이콘: 14.9 전에는 안 보이고 15.2까지 0.6으로 나타남 (같은 자리의 점은 14.5~14.9에 사라짐 → 두 요소가 겹치지 않음)
// 아이콘: 12.0 전에는 안 보이고 12.5에 나타남 (편의점은 15 근처에서 따로 나타남)
const iconPaint = { "icon-opacity": ["interpolate", ["linear"], ["zoom"],
  12.0, 0,
  12.5, ["case", ["==", ["get", "cat"], "convenience"], 0, ["case", ["==", ["get", "state"], "unknown"], 0.5, 1]],
  14.9, ["case", ["==", ["get", "cat"], "convenience"], 0, ["case", ["==", ["get", "state"], "unknown"], 0.5, 1]],
  15.2, ["case", ["==", ["get", "cat"], "convenience"], 0.6, ["case", ["==", ["get", "state"], "unknown"], 0.5, 1]]] };

// 점 위에 마우스를 올리면 이름이 작게 뜸
function hoverName(layer, get) {
  const tip = $("hover-tip");
  map.on("mousemove", layer, (e) => {
    map.getCanvas().style.cursor = "pointer";
    const f = get(e.features[0].properties.idx);
    if (!f) return;
    tip.textContent = f.properties.name; tip.hidden = false;
    tip.style.left = `${e.point.x}px`; tip.style.top = `${e.point.y}px`;
  });
  map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; tip.hidden = true; });
}

/* 지도 색: 상황마다 배경·땅·도로·물을 레이어별로 따로 칠함 (화면 전체 필터 아님). 약 0.6초 동안 부드럽게 바뀜 */
function setPaintSmooth(id, prop, val) {
  map.setPaintProperty(id, prop, val);
  try { map.setPaintProperty(id, prop + "-transition", { duration: 600 }); } catch (e) { /* 전환 설정 미지원 시 즉시 변경 */ }
}
function paintMap(key) {
  const p = (MOODS[key] || MOODS.sick).map;
  for (const layer of map.getStyle().layers) {
    const id = layer.id;
    if (id === "route") continue;   // 경로선 색은 applyMood가 따로 정함 (여기서 덮어쓰지 않음)
    try {
      if (id === "outside-seoul" || id === "seoul-fade") setPaintSmooth(id, "fill-color", p.edge);
      else if (layer.type === "background") setPaintSmooth(id, "background-color", p.base);
      else if (layer.type === "fill") {
        const c = /water/.test(id) ? p.water : /building/.test(id) ? p.building
          : /park|wood|forest|grass|landcover|green/.test(id) ? p.green : p.base;
        setPaintSmooth(id, "fill-color", c);
        if (/building/.test(id)) setPaintSmooth(id, "fill-outline-color", p.road);
      } else if (layer.type === "fill-extrusion") setPaintSmooth(id, "fill-extrusion-color", p.building);
      else if (layer.type === "line") {
        const c = /water|river|stream/.test(id) ? p.water
          : /motorway|trunk|primary|major/.test(id) ? p.roadMain : p.road;
        setPaintSmooth(id, "line-color", c);
      }
    } catch (e) { /* 해당 속성이 없는 레이어 */ }
  }
  $("map").style.background = p.edge;
}

function fc(features) { return { type: "FeatureCollection", features }; }
function stateOf(f) {
  const open = CATS[f.properties.cat].open;
  if (open === null) return "unknown";
  return f._closed ? "closed" : "open";
}
function render() {
  // 아파요·심심해요: 03:00에 닫는 곳은 아이콘·점 레이어에 아예 넣지 않음 (원형 점 소스에서만 보이고 꺼짐). 출출해요는 그대로
  const dotOnly = (f) => situation !== "hungry" && closesAt3(f);
  // 닫힌 장소는 소등 뒤 서서히 어두워지다(fade 0→1) 다 어두워지면 지도에서 빠짐
  map.getSource("places").setData(fc(visible.filter((f) => !f._gone && !dotOnly(f)).map((f) => ({
    type: "Feature", geometry: f.geometry,
    properties: { cat: f.properties.cat, state: stateOf(f), idx: f.id, sit: situation, brand: !!f.properties.brand, cafe: !!f.properties.cafe,
      name: f.properties.name, ic: iconName(f.properties.cat, f.properties.kind, f.properties.cafe),
      col: curHex(iconName(f.properties.cat, f.properties.kind, f.properties.cafe)) || "#FFFFFF", fade: f._fade || 0 },
  }))));
  renderCounter();
}

/* ───────── 약국: 서울시 약국 운영시간 정보 (공공데이터포털) ───────── */
// 공휴일 목록 (고정 공휴일 + 2026년 설·추석·부처님오신날). 대체공휴일·임시공휴일은 빠져 있을 수 있음
const HOLIDAYS = ["2026-01-01", "2026-02-16", "2026-02-17", "2026-02-18", "2026-03-01", "2026-05-05", "2026-05-24",
  "2026-06-06", "2026-08-15", "2026-09-24", "2026-09-25", "2026-09-26", "2026-10-03", "2026-10-09", "2026-12-25"];
// 열 순서: 월 화 수 목 금 토 일 공휴일 (CSV의 요일 열과 같음)
function dayIdx(d) {
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return HOLIDAYS.includes(ymd) ? 7 : (d.getDay() + 6) % 7;
}
// "0900-2100" → [시작, 끝) 분 단위. 끝이 시작보다 빠르면 다음 날로 (예: 2200-0200)
function spanOf(s) {
  if (!s) return null;
  const m = (v) => +v.slice(0, 2) * 60 + +v.slice(2, 4);
  const [a, b] = s.split("-");
  let st = m(a), en = m(b);
  if (en <= st) en += 1440;
  return [st, en];
}
// 새벽 3시(180분)에 열려 있나: 오늘 열 기준 또는 어제 밤부터 이어져 3시에 걸친 기준
function openAt3(hrs, today, prev) {
  const t = spanOf(hrs[today]);
  if (t && t[0] <= 180 && 180 < t[1]) return true;
  const y = spanOf(hrs[prev]);
  return !!y && y[0] <= 1620 && 1620 < y[1];   // 1620 = 전날 27:00 = 새벽 3시
}
// 카드에 보이는 오늘 진료시간 문장
function hoursText(s) {
  if (!s) return "오늘 진료시간 정보 없음";
  const t = (min) => `${String(Math.floor((min % 1440) / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  const [st, en] = spanOf(s);
  const end = en > 1440 ? `익일 ${t(en)}` : en === 1440 ? "24:00" : t(en);   // 0000-2400 은 24:00, 2500 은 익일 01:00
  return `오늘 ${t(st)}–${end}`;
}
function pharmacyFeatures(list) {
  const now = new Date(), yday = new Date(now);
  yday.setDate(now.getDate() - 1);
  const today = dayIdx(now), prev = dayIdx(yday);
  return list.map((r) => ({
    type: "Feature", geometry: { type: "Point", coordinates: [r.x, r.y] },
    properties: { name: r.n, cat: "pharmacy", addr: r.a, phone: r.p,
      open3: openAt3(r.h, today, prev), hours: hoursText(r.h[today]) },
  }));
}
// 새벽 3시에 꺼지는 장소인가: 약국은 시간표로, 나머지는 분류 표로
// 출출해요 식당: 카카오로 확인한 24시 곳(open24)만 03:00에 켜져 있음. 나머지는 꺼짐
const OFF_AT_3 = ["arcade", "golf", "boardgame", "karaoke", "billiards", "bowling"];
const closesAt3 = (f) => {
  const p = f.properties;
  if (p.cat === "pharmacy") return !p.open3;
  if (p.cat === "food") return !(p.keep || p.open24);   // 브랜드·상호 24시·open24 식당은 켜짐
  if (p.cat === "study") return false;   // 스터디카페는 03:00에도 켜져 있음 (소등 애니메이션 없음)
  if (OFF_AT_3.includes(p.cat)) return !p.open24;        // 오락실·스크린골프·보드게임·노래방·당구장·볼링장: open24만 켜짐
  return CATS[p.cat].open === false;
};

// 카카오 24시 목록(open24.json)을 장소에 합침.
// 같은 곳(30m 이내 + 이름이 비슷함)이면 기존 점에 표시만 하고, 없으면 새 점을 만듦. 심심해요 기존 점은 (추정)으로 둠
const OPEN24_TEXT = "24시간 영업 (가게 이름 기준)";
// 요일별 문구 판정. 요일 번호: 0=일 ... 6=토. 문구 예: "수~토 24시 (일~화 07:00~23:00)", "24시간 (토 ~04:00, 일 ~24:00)"
const DAY_CH = "월화수목금토일";
function daysOf(txt) {   // "수~토", "평일", "주말", "일~화" → 요일 번호 배열 (일=0 … 토=6)
  const idx = (ch) => ({ 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 })[ch];
  if (/평일/.test(txt)) return [1, 2, 3, 4, 5];
  if (/주말/.test(txt)) return [6, 0];
  const out = new Set();
  for (const m of txt.matchAll(/([일월화수목금토])(?:~([일월화수목금토]))?/g)) {
    const a = idx(m[1]), b = m[2] !== undefined ? idx(m[2]) : a;
    for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
  }
  return [...out];
}
function brandOpenToday(text, today) {
  const main = text.split("(")[0].trim();
  const paren = (text.match(/\((.*)\)/) || [])[1] || "";
  // 본문에 요일이 있으면 그 요일만, 없으면 모든 요일
  const mainDays = /[일월화수목금토]|평일|주말/.test(main) ? daysOf(main) : [0, 1, 2, 3, 4, 5, 6];
  if (!mainDays.includes(today)) return false;
  let open = false;
  const t = main.match(/(\d{2}):?(\d{2})\s*~\s*(\d{2}):?(\d{2})/);
  if (/24시/.test(main)) open = true;
  else if (t) {
    const st = +t[1] * 60 + +t[2], en = +t[3] * 60 + +t[4];
    // 종료가 시작보다 이르면 자정을 넘김 (예: 08:00~04:30) → 03:00은 이 영업 중 (03:00 < 종료)
    open = en <= st ? 180 < en : (st <= 180 && 180 < en);
  }
  if (!open) return false;
  // 괄호 안 요일은 시간이 다름 (예: 일~화 07:00~23:00) → 그 날은 이 시간이 아님
  const offDays = paren.split(",").flatMap((part) => {
    const dayPart = part.split(/\d/)[0];
    return /[일월화수목금토]|평일|주말/.test(dayPart) ? daysOf(dayPart) : [];
  });
  return !offDays.includes(today);
}
// 식당 점 표시 정보: 브랜드 공식 매장(맥도날드·버거킹·탐앤탐스·할리스)과 상호 24시 점은 03:00에 켜짐
const BRAND_OPEN = "24시간 영업 (브랜드 공식 사이트 기준)";
function tagFood(list) {
  for (const f of list) {
    const p = f.properties;
    if (p.cat !== "food") continue;
    if (p.brand) {
      if (!p.kind) p.kind = /맥도날드|버거킹/.test(p.name) ? "패스트푸드" : "카페";   // 탐앤탐스·할리스 = 카페
      p.cafe = /카페/.test(p.kind) || /탐앤탐스|할리스/.test(p.name);
      const h = p.hours || "";
      if (/^(24시간|00:00~24:00|24시)$/.test(h)) {
        p.keep = true;
        p.hours = BRAND_OPEN;
      } else {
        // 요일별 문구(탐앤탐스 등): 오늘 요일이 24시간 영업일이면 켜고, 아니면 다른 식당처럼 꺼짐. 카드 문구는 원문 그대로
        p.keep = brandOpenToday(h, new Date().getDay());
        p.hours = h;
      }
    } else if (p.src === "소상공인 상가정보") {
      p.keep = true;
      p.hours = OPEN24_TEXT;
    }
  }
  return list;
}
function mergeOpen24(list, items) {
  const norm = (s) => String(s || "").replace(/24시|점|지점|\s|[·\-_.()]/g, "").toLowerCase();
  const sameName = (a, b) => {
    a = norm(a); b = norm(b);
    if (!a || !b) return false;
    return a === b || (Math.min(a.length, b.length) >= 3 && (a.includes(b) || b.includes(a)));
  };
  // 식당·카페 종류는 카카오 업종(category_name)으로 정함 (검색어가 아님). 출출해요 식당은 이 종류 중 하나만 씀
  const FOOD_KIND = { cafe: "카페", gukbap: "국밥", kimbap: "김밥", burger: "패스트푸드" };
  for (const it of items) {
    if (it.type === "other") continue;   // 분류 안 되는 곳은 출출해요에 넣지 않음 (목록으로 따로 확인)
    const at = [it.x, it.y];
    // 스터디카페는 기존 식당·카페 점(food)과도 대조하고, 맞으면 스터디카페로 옮김
    const sameCat = (f) => f.properties.cat === it.cat || (it.cat === "study" && f.properties.cat === "food");
    const hit = list.find((f) => sameCat(f) && distance(f.geometry.coordinates, at) <= 30 && sameName(f.properties.name, it.name));
    const kindLabel = it.category.split(" > ").pop();
    if (hit) {
      hit.properties.open24 = true;
      if (!hit.properties.keep) hit.properties.hours = OPEN24_TEXT;   // 브랜드·상호 24시 점은 원래 문구 유지 (브랜드 우선)
      if (it.cat === "study") hit.properties.cat = "study";
      if (it.cat === "food" && !hit.properties.keep) Object.assign(hit.properties, { kind: FOOD_KIND[it.type] || it.category, cafe: it.type === "cafe", kindLabel });
      continue;
    }
    list.push({ type: "Feature", geometry: { type: "Point", coordinates: at },
      properties: { name: it.name, cat: it.cat, kind: it.cat === "food" ? (FOOD_KIND[it.type] || it.category) : it.category,
                    cafe: it.type === "cafe", kindLabel, addr: "", open24: true, hours: OPEN24_TEXT, plain: true } });
  }
  return list;
}
// 심심해요 점 중 24시 목록에 없는 곳 → 카드에 (추정) 표시 (켜진 채로 둠)
function markEstimated(list) {
  for (const f of list) {
    if (["pc", "sauna", "comic"].includes(f.properties.cat) && !f.properties.open24) f.properties.hours = "24시간 영업 (업종 기준 추정)";
    if (f.properties.cat === "study" && !f.properties.open24) f.properties.hours = "24시간 영업 (업종 기준 추정)";
    if (OFF_AT_3.includes(f.properties.cat) && !f.properties.open24) f.properties.hours = "영업시간 확인 필요 (추정)";
  }
}

/* ═════════ 2막: 꺼진 도시 ═════════ */
async function pickSituation(key) {
  const token = ++closingToken;   // 이 탭 선택의 번호 (나중에 탭이 바뀌면 이 번호의 타이머는 실행되지 않음)
  closingActive = false;
  showScreen("mapview");
  audioCtx();   // 첫 버튼 클릭 = 소리 허용 (배경음은 소등 뒤에 시작해 탭을 바꿔도 계속 이어짐)
  await ready;
  situation = key;
  applyMood(key);
  closeCard(); clearRoute();
  document.querySelectorAll(".tabs [data-sit]").forEach((b) => b.classList.toggle("is-selected", b.dataset.sit === key));

  setLive(false);
  visible = places.filter((f) => SITUATIONS[key].cats.includes(f.properties.cat));
  visible.forEach((f) => { f._closed = false; f._fade = 0; f._gone = false; });
  render();
  narrate("낮에는 이 모든 곳에 불이 켜져 있었습니다…");
  // 원형 점: 출출해요는 식당 점, 아파요·심심해요는 각자의 원형 점. 다른 탭의 점과 타이머는 모두 지움
  clearInterval(foodTimer);
  clearInterval(circleTimer); circleBusy = false;
  removeCircles();
  if (key === "hungry") {
    await loadFoodCircles();
    if (token !== closingToken) return;
    map.removeFeatureState({ source: "foodpts" });
    map.setLayoutProperty("foodpts", "visibility", "visible");
  } else {
    removeFoodLayer();
    if (CIRCLE_SIT[key]) await loadCircles(key, token);   // 아파요·심심해요: 출출해요와 같은 방식의 원형 점
    if (token !== closingToken) return;
  }

  clearInterval(closingTimer);
  const closing = visible.filter(closesAt3).sort(() => Math.random() - 0.5);
  if (key !== "hungry") {
    // 아파요·심심해요: 원형 점만 꺼짐. places 레이어는 건드리지 않음 (setData 없음, 100ms마다 다시 그리지 않음)
    closingActive = true;
    setTimeout(() => {
      if (token !== closingToken) return;   // 그 사이 탭을 바꿨으면 소등하지 않음
      closing.forEach((f) => { f._closed = true; });   // 세는 숫자(남은 불빛)와 문구용
      renderCounter();
      const open = visible.filter((f) => stateOf(f) === "open").length;
      startCircleClosing(() => {   // 점이 모두 꺼진 뒤
        if (token !== closingToken) return;
        closingActive = false;
        if (key === "nowhere") {
          narrate(`03:00. 놀 곳 ${closing.length.toLocaleString()}곳이 사라졌어요. 남은 불빛 ${open.toLocaleString()}개.`);
        } else {
          narrate(`03:00. 남은 불빛 ${open.toLocaleString()}개. 점을 눌러 당신의 밤을 따라가 보세요.`);
        }
        setAmbient(AMB_BY_SIT[key] || []);   // 소등이 끝난 뒤 배경음
        refreshLive();
      });
    }, 1000);   // 약 1초 뒤부터 03:00에 닫는 곳이 원형 점으로 꺼짐
    return;
  }
  const step = Math.ceil(closing.length / 25);
  let i = 0;
  setTimeout(() => {
    if (token !== closingToken) return;   // 그 사이 탭을 바꿨으면 취소
    startFoodClosing();
    closingTimer = setInterval(() => {
      const now = performance.now(), FADE_MS = 1600;   // 한 장소가 꺼지고 완전히 사라지기까지 1.6초
      for (let k = 0; k < step && i < closing.length; k++, i++) { closing[i]._closed = true; closing[i]._t0 = now; }
      let fading = 0;
      for (const f of closing) {
        if (!f._closed || f._gone) continue;
        f._fade = Math.min(1, (now - f._t0) / FADE_MS);
        if (f._fade >= 1) f._gone = true; else fading++;
      }
      render();
      if (i >= closing.length && fading === 0 && !foodBusy && !circleBusy) {
        clearInterval(closingTimer);
        const open = visible.filter((f) => stateOf(f) === "open").length;
        if (situation === "hungry") {
          const food = closing.filter((f) => f.properties.cat === "food").length + (foodCircles ? foodCircles.length : 0);
          narrate(`03:00. 식당 ${food.toLocaleString()}곳이 사라졌어요. 남은 불빛 ${open.toLocaleString()}개.`);
        } else if (situation === "nowhere") {
          narrate(`03:00. 놀 곳 ${closing.length.toLocaleString()}곳이 사라졌어요. 남은 불빛 ${open.toLocaleString()}개.`);
        } else {
          narrate(`03:00. 남은 불빛 ${open.toLocaleString()}개. 점을 눌러 당신의 밤을 따라가 보세요.`);
        }
        setAmbient(AMB_BY_SIT[situation] || []);   // 소등이 끝난 뒤 배경음
        refreshLive();
      }
    }, 100);
  }, 1000);   // 약 1초 뒤부터 03:00에 닫는 곳이 하나씩 꺼짐
}

// 배고파요: 서울의 식당·카페 14만 곳이 켜졌다가 한꺼번에 꺼짐

// 출출해요 식당 원형 점: 처음 한 번만 불러옴 (data/food_circles.json, 좌표만)
let foodCircles = null, foodTimer = null;
// 식당 원형 점 레이어: 필요할 때 만들고, 소등이 끝나면 지움
function ensureFoodLayer() {
  if (map.getSource("foodpts")) return;
  map.addSource("foodpts", { type: "geojson", data: fc([]), promoteId: "i" });
  map.addLayer({ id: "foodpts", type: "circle", source: "foodpts", layout: { visibility: "none" },
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 0.8, 13, 1.6, 15, 2.6, 17, 4],
             "circle-color": EATERY_START,
             "circle-opacity": ["case", ["boolean", ["feature-state", "off"], false], 0, 0.5],
             "circle-opacity-transition": { duration: 1600 } } });
}
function removeFoodLayer() {
  if (map.getLayer("foodpts")) map.removeLayer("foodpts");
  if (map.getSource("foodpts")) map.removeSource("foodpts");
}
async function loadFoodCircles() {
  if (!foodCircles) foodCircles = await fetch("data/food_circles.json").then((r) => r.json()).then((j) => j.items);
  ensureFoodLayer();
  const src = map.getSource("foodpts");
  if (!src._loaded) {
    src.setData(fc(foodCircles.map((c, i) => ({ type: "Feature", id: i, geometry: { type: "Point", coordinates: c }, properties: { i } }))));
    src._loaded = true;
  }
}
// 03:00 소등: 식당 점을 무작위 순서로 25번에 나눠 끔 (한 번에 3,000~4,000곳씩)
let foodBusy = false;   // 식당 원형 점이 아직 꺼지는 중인지 (끝나야 '사라졌어요' 내레이션)
function startFoodClosing() {
  clearInterval(foodTimer);
  const tok = closingToken;
  map.removeFeatureState({ source: "foodpts" });
  const n = foodCircles ? foodCircles.length : 0;
  const order = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
  const chunk = Math.ceil(n / 25);
  let j = 0;
  foodBusy = n > 0;
  foodTimer = setInterval(() => {
    for (let k = 0; k < chunk && j < n; k++, j++) map.setFeatureState({ source: "foodpts", id: order[j] }, { off: true });
    if (j >= n) { clearInterval(foodTimer); setTimeout(() => { if (tok !== closingToken) return; removeFoodLayer(); foodBusy = false; }, 1600); }   // 페이드가 끝난 뒤 레이어 제거 (탭이 바뀌었으면 건드리지 않음)
  }, 100);
}

// 아파요·심심해요 원형 점: 출출해요(food)와 같은 방식 (같은 크기·색 규칙·페이드 1.6초·25번 나눠 끔).
// 점 색 = 그 장소 카테고리 아이콘 색 (cats의 아이콘 이름 → curHex). 출출해요 함수는 그대로 둠
const CIRCLE_SIT = {
  sick: { file: "data/sick_circles.json", pfx: "sickpts" },
  nowhere: { file: "data/bored_circles.json", pfx: "boredpts" },
};
const circleData = {};
const circleCount = {};   // 탭별 원형 점 개수 (파일 점 + 03:00에 닫는 장소 점)
let circleBusy = false, circleTimer = null;
function removeCircleLayer(pfx) {
  if (map.getLayer(pfx + "-glow")) map.removeLayer(pfx + "-glow");
  if (map.getLayer(pfx)) map.removeLayer(pfx);
  if (map.getSource(pfx)) map.removeSource(pfx);
}
function removeCircles() {
  Object.values(CIRCLE_SIT).forEach((c) => removeCircleLayer(c.pfx));
}
async function loadCircles(key, token) {
  const c = CIRCLE_SIT[key];
  if (!circleData[key]) circleData[key] = await fetch(c.file).then((r) => r.json());
  if (token !== closingToken) return;   // 그 사이 탭을 바꿨으면 이 탭의 점은 만들지 않음
  const d = circleData[key];
  if (map.getSource(c.pfx)) return;
  map.addSource(c.pfx, { type: "geojson", data: fc([]), promoteId: "i" });
  // 글로우(빛 번짐): 코어 아래, 같은 색, 코어의 약 2.5배, 꺼지면 0
  map.addLayer({ id: c.pfx + "-glow", type: "circle", source: c.pfx, layout: { visibility: "visible" },
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 3, 13, 6, 15, 9.75, 17, 15],
             "circle-color": ["get", "col"], "circle-blur": 1,
             "circle-opacity": ["case", ["boolean", ["feature-state", "off"], false], 0, 0.35],
             "circle-opacity-transition": { duration: 1600 } } });
  map.addLayer({ id: c.pfx, type: "circle", source: c.pfx, layout: { visibility: "visible" },
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 1.2, 13, 2.4, 15, 3.9, 17, 6],
             "circle-color": ["get", "col"],
             "circle-opacity": ["case", ["boolean", ["feature-state", "off"], false], 0, 1.0],
             "circle-opacity-transition": { duration: 1600 } } });
  const colOf = d.cats.map((n) => curHex(n) || "#FFFFFF");
  const items = d.items.map((it, i) => ({ type: "Feature", id: i,
    geometry: { type: "Point", coordinates: [it[0], it[1]] }, properties: { i, col: colOf[it[2]] } }));
  // 03:00에 닫는 장소(아이콘 없이 점으로만 보이던 곳)도 같은 원형 점에 넣음. 파일에 같은 좌표가 있으면 중복하지 않음
  const ck = (c) => `${c[0].toFixed(5)},${c[1].toFixed(5)}`;
  const have = new Set(d.items.map((it) => ck(it)));
  for (const f of visible) {
    if (!closesAt3(f) || have.has(ck(f.geometry.coordinates))) continue;
    have.add(ck(f.geometry.coordinates));
    const id = items.length;
    items.push({ type: "Feature", id, geometry: { type: "Point", coordinates: f.geometry.coordinates },
      properties: { i: id, col: curHex(iconName(f.properties.cat, f.properties.kind, f.properties.cafe)) || "#FFFFFF" } });
  }
  circleCount[key] = items.length;
  map.getSource(c.pfx).setData(fc(items));
}
// 03:00 소등: 원형 점을 무작위 순서로 25번에 나눠 끔 (출출해요 startFoodClosing 과 같은 방식: feature-state + 1.6초 전환, setData 없음)
function startCircleClosing(onDone) {
  const c = CIRCLE_SIT[situation], src = c.pfx;
  const tok = closingToken;
  clearInterval(circleTimer);
  if (!map.getSource(src)) return;
  map.moveLayer(src);   // 소등 중에는 아이콘 레이어보다 위에
  map.removeFeatureState({ source: src });
  const n = circleCount[situation] || 0;
  const order = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
  const chunk = Math.ceil(n / 25);
  let j = 0;
  circleBusy = n > 0;
  circleTimer = setInterval(() => {
    for (let k = 0; k < chunk && j < n; k++, j++) map.setFeatureState({ source: src, id: order[j] }, { off: true });
    if (j >= n) {
      clearInterval(circleTimer);
      setTimeout(() => {   // 다 꺼진 뒤: 점 레이어(코어·글로우)와 소스를 모두 지움 (탭이 바뀌었으면 건드리지 않음)
        if (tok !== closingToken) return;
        removeCircleLayer(src);
        circleBusy = false;
        if (onDone) onDone();
      }, 1600);
    }
  }, 100);
}

function renderCounter() {
  const s = SITUATIONS[situation];
  const lines = s.cats.map((c) => {
    const all = visible.filter((f) => f.properties.cat === c);
    const open = all.filter((f) => stateOf(f) === "open").length;
    const right = CATS[c].open === null ? "확인불가" : `${open.toLocaleString()}곳`;
    const ico = c === "food" ? icoHtml("cafe") + icoHtml("burger") : icoHtml(iconName(c));   // 식당·카페 줄: 카페·햄버거 아이콘 함께
    return `<div class="r-row"><span>${ico}${CATS[c].label}</span><span class="lead"></span><span>${right}</span></div>`;
  });
  if (situation === "hungry") {   // 수저 그림인 '기타 식당' 줄
    const n = visible.filter((f) => f.properties.cat === "food" && stateOf(f) === "open" &&
      iconName(f.properties.cat, f.properties.kind, f.properties.cafe) === "food").length;
    lines.push(`<div class="r-row"><span>${icoHtml("food")}기타 식당</span><span class="lead"></span><span>${n.toLocaleString()}곳</span></div>`);
  }
  $("counter").innerHTML = lines.join("");
}

/* 장소마다 바뀌는 짧은 이야기 (모두 데이터로 계산) */
function narrate(text) {
  const n = $("narration");
  if (!n) return;   // 미니멀 버전: 화면 아래 설명 문장은 쓰지 않음
  n.classList.remove("is-new"); void n.offsetWidth; n.classList.add("is-new");
  n.textContent = text;
}
function storyFor(f) {
  const g = gu(f);
  const inGu = visible.filter((x) => gu(x) === g);
  // 같은 건물(15m 이내)의 다른 가게는 '다음 불빛'으로 치지 않음
  const far = (x) => distance(f.geometry.coordinates, x.geometry.coordinates) > 15;
  const openInGu = inGu.filter((x) => stateOf(x) === "open" && x !== f && far(x));
  let nearest = Infinity;
  for (const x of openInGu.length ? openInGu : visible.filter((x) => stateOf(x) === "open" && x !== f && far(x))) {
    nearest = Math.min(nearest, distance(f.geometry.coordinates, x.geometry.coordinates));
  }
  const pharm = inGu.filter((x) => x.properties.cat === "pharmacy").length;
  const pharmOpen = inGu.filter((x) => x.properties.cat === "pharmacy" && stateOf(x) === "open").length;
  const parts = [`${g}.`];
  if (situation === "sick" && pharm) parts.push(`이 동네 약국 ${pharm}곳 중 지금 열린 곳은 ${pharmOpen}곳.`);
  else parts.push(`이 동네에서 지금 불이 켜진 곳 ${inGu.filter((x) => stateOf(x) === "open").length}곳.`);
  if (isFinite(nearest)) parts.push(`여기서 다음 불빛까지 ${fmt(nearest)}.`);
  if (myPos) parts.push(`당신으로부터 ${fmt(distance(myPos, f.geometry.coordinates))}.`);
  parts.push("대부분의 버스는 이미 끊겼습니다 (심야 N버스 제외).");
  return parts.join(" ");
}

/* ───────── 장소 카드 ───────── */
function esc(s) { return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

// 영수증 한 줄: 왼쪽 항목 ········ 오른쪽 값
function rrow(k, v, cls = "") {
  return `<div class="r-row ${cls}"><span>${k}</span><span class="lead"></span><span>${v}</span></div>`;
}

function openCard(f) {
  stopCarSound(0.3);   // 다른 장소를 누르면 자동차 소리 멈춤
  selected = f;
  map.getSource("sel")?.setData(fc(f.properties.cat === "convenience" ? [f] : []));   // 편의점이면 강조 링
  const p = f.properties, c = CATS[p.cat], st = stateOf(f);
  const status = { open: ["지금 열려 있음", "OPEN"], closed: ["지금 닫혀 있음", "CLOSED"], unknown: ["영업 여부", "확인 불가"] }[st];
  const rows = [];
  if (p.hours) rows.push(["영업시간", esc(p.hours)]);
  const dist = myPos ? fmt(distance(myPos, f.geometry.coordinates)) : "◎ 내 위치를 켜 주세요";
  const showNote = !["convenience", "shop", "pharmacy"].includes(p.cat) && !p.kakao && !p.plain && !p.hours;   // 편의점 설명 문구는 뺌, 시간표·24시 표시가 있으면 그것을 씀
  $("card").innerHTML = `
    <button class="close" onclick="uiClose()" aria-label="닫기">✕</button>
    <div class="c-kind">${p.kindLabel || c.label}${p.cat === "er" && p.level ? " · " + esc(p.level) : ""}</div>
    <h3 class="c-title">${esc(p.name)}</h3>
    ${rows.map(([k, v]) => rrow(k, v)).join("")}
    ${rrow(status[0], status[1], `r-status r-${st}`)}
    ${showNote ? `<div class="r-note">${c.note}</div>` : ""}
    ${rrow("나와의 거리", dist)}
    ${st === "open" ? `<button class="action action--main" onclick="chooseHere()">여기로 갈래요 → 영수증 받기</button>` : ""}
    <button class="action" onclick="routeTo()">여기까지 차로 가는 경로 보기</button>
    <span class="card-tip" aria-hidden="true"></span>`;
  // 주 버튼 색 = 이 장소 분류의 색 (지도 아이콘·범례와 같은 값). 글자색은 밝기에 따라 검정/흰색
  // 응급실만 예외: 버튼은 진한 파랑 #3E61C3 + 흰 글자 (지도 아이콘 색은 그대로 #E6EEFB)
  const cc = p.cat === "er" ? "#3E61C3" : (curHex(iconName(p.cat, p.kind, p.cafe)) || "#FFFFFF");
  const card = $("card");
  card.style.setProperty("--cat-color", cc);
  card.style.setProperty("--cat-fg", p.cat === "er" ? "#FFFFFF" : (relLum(cc) > 0.5 ? "#16171F" : "#FFFFFF"));
  card.style.setProperty("--cat-hover", "#" + hexRgb(cc).map((v) => Math.round(v * 0.9).toString(16).padStart(2, "0")).join(""));   // 10% 어둡게
  $("card").hidden = false;
  placeCard();
  narrate(storyFor(f));
}
// 상대 밝기 (WCAG 상대 휘도, 0~1)
function relLum(hex) {
  const [r, g, b] = hexRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function closeCard() { $("card").hidden = true; map.getSource("sel")?.setData(fc([])); }

// 카드를 고른 점 바로 위에 띄움 (위쪽 공간이 부족하면 점 아래로). 지도를 움직이면 따라감
function placeCard() {
  const card = $("card");
  if (card.hidden || !selected) return;
  const pt = map.project(selected.geometry.coordinates);
  const w = card.offsetWidth, h = card.offsetHeight, gap = 16;
  const left = Math.min(Math.max(pt.x - w / 2, 8), window.innerWidth - w - 8);
  const above = pt.y - h - gap >= 8;
  card.style.left = `${left}px`;
  card.style.top = `${above ? pt.y - h - gap : pt.y + gap}px`;
  card.classList.toggle("is-below", !above);
  card.style.setProperty("--tip-x", `${Math.min(Math.max(pt.x - left, 14), w - 14)}px`);
}
map.on("move", placeCard);
window.addEventListener("resize", placeCard);

/* ───────── 알림 ───────── */
function toast(text, ms = 3000) {
  $("toast").textContent = text; $("toast").hidden = false;
  clearTimeout(toast.t);
  if (isFinite(ms)) toast.t = setTimeout(() => $("toast").hidden = true, ms);   // Infinity = 직접 지울 때까지
}

/* ───────── 내 위치 · 가까운 곳 · 경로 ───────── */
function locate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { toast("이 브라우저에서는 위치를 쓸 수 없어요"); return reject(); }
    toast("위치를 찾는 중…", 10000);
    navigator.geolocation.getCurrentPosition((pos) => {
      myPos = [pos.coords.longitude, pos.coords.latitude];
      if (!myMarker) { const el = document.createElement("div"); el.className = "me"; myMarker = new maplibregl.Marker({ element: el }); }
      myMarker.setLngLat(myPos).addTo(map);
      $("btn-locate").classList.add("is-selected");   // 위치를 켜면 버튼이 밝아짐
      if (!$("card").hidden && selected) openCard(selected);   // 열린 카드의 '나와의 거리' 갱신
      map.flyTo({ center: myPos, zoom: 15.5 });
      toast("현재 위치"); resolve(myPos);
    }, (err) => {
      toast(err.code === 1 ? "위치 권한이 거부되었어요" : "위치를 가져올 수 없어요", 4000); reject(err);
    }, { enableHighAccuracy: true, timeout: 10000 });
  });
}
$("btn-locate").onclick = () => locate().catch(() => {});

function distance(a, b) {
  const R = 6371e3, r = Math.PI / 180, dLat = (b[1] - a[1]) * r, dLng = (b[0] - a[0]) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const fmt = (m) => m < 1000 ? `${Math.round(m)}m` : `${(m / 1000).toFixed(1)}km`;


function clearRoute() {
  hideRouteMsg();
  driving = false; scheduleRunner(CAT_GAP);   // 경로를 지우면 다시 약 10초마다
  if (map.getSource("route")) map.getSource("route").setData(fc([]));
  if (car) { car.remove(); car = null; }
  cancelAnimationFrame(drive.raf);
  stopCarSound(0.3);
}

/* ───────── 지도 위 고양이 (assets/Playful_Cat, 20장 모두 사용) ─────────
   지도 화면이 열리면 약 10초마다 한 마리가 지나감 (한 번에 한 마리, 6가지 길 중 랜덤).
   가끔(약 3~4번에 한 번) 왼쪽 아래 구석에 앉아 장난친 뒤 다시 달려 나감.
   자동차가 움직이는 동안에는 나오지 않음 (도착하면 다시 10초마다). 목적지를 확정하면 다시 나오지 않음. */
const CAT_DIR = "assets/Playful_Cat/";
const CAT_IMG = {
  sit: ["01_sitting_profile_right", "02_sitting_front", "03_sitting_back", "04_sitting_profile_left"].map((f) => `${CAT_DIR}${f}.png`),
  rightLeft: [1, 2, 3, 4].map((n) => `${CAT_DIR}05_run_right_to_left_${n}.png`),
  leftRight: [1, 2, 3, 4].map((n) => `${CAT_DIR}06_run_left_to_right_${n}.png`),
};
Object.values(CAT_IMG).flat().forEach((src) => { const im = new Image(); im.src = src; });   // 미리 읽어 둠
const CAT_EAT_SND = "assets/seoul3am_sounds/cat/Cat_Sound_01.mp3";   // 밥 먹는 소리 (냥이 출출해요)
const CAT_HELLO_SND = "assets/seoul3am_sounds/cat/Cat_Sound_01.mp3";   // 시작 화면 말풍선이 나타날 때 한 번
const CAT_PASS_SND = "assets/seoul3am_sounds/cat/Cat_Sound_01.mp3";   // 지나갈 때마다 한 번
const CAT_PX = 72;   // 고양이 크기 (화면 픽셀)
const CAT_GAP = 10000;   // 약 10초마다
const CAT_SPEED = () => (innerWidth + 2 * CAT_PX) / 7000;   // 화면을 가로로 건너는 데 약 7초 (px/ms, 화면 폭에 맞춤)
let catRetired = false, driving = false;   // driving: 자동차가 움직이는 중 / catRetired: 목적지 확정 뒤
let runnerEl = null, runnerTimer = 0, runnerFrame = 0, runnerRaf = 0, sitTimer = 0;
let introCatDone = false;   // 지도 처음 열릴 때 한 번 나오는 고양이
let runnerMove = null;   // 지금 달리는 구간 (시작·끝 좌표, 시작 시각): 장면이 이어받을 때 씀
const mapShowing = () => !$("mapview").hidden && !$("ending").classList.contains("is-on");   // 시작 화면·영수증에서는 안 나옴
function stopRunnerTimers() {
  clearInterval(runnerFrame); cancelAnimationFrame(runnerRaf); clearTimeout(sitTimer);
  runnerFrame = 0; runnerRaf = 0; sitTimer = 0; runnerMove = null;
}
function removeRunner() {
  stopRunnerTimers();
  if (runnerEl) runnerEl.remove();
  runnerEl = null;
}
// 고양이를 0.5초 동안 서서히 지움 (자동차가 출발할 때)
function dismissRunner() {
  stopRunnerTimers();
  const el = runnerEl;
  runnerEl = null;
  if (!el) return;
  el.style.transition = "opacity .5s linear"; el.style.opacity = "0";
  setTimeout(() => el.remove(), 500);
}
function scheduleRunner(delay) {
  clearTimeout(runnerTimer);
  if (!catRetired) runnerTimer = setTimeout(tryRunner, delay);
}
function tryRunner() {
  if (catRetired || driving || runnerEl || sceneActive) return;   // 자동차가 도착하면 scheduleRunner가 다시 예약함 (장면 중에도 나오지 않음)
  if (!mapShowing()) { scheduleRunner(1000); return; }   // 지도가 열릴 때까지 기다림
  if (!introCatDone) { spawnIntroCat(); return; }   // 지도가 처음 열린 순간: 구석에 앉은 고양이
  spawnCat(Math.random() < 1 / 3.5);   // 약 3~4번에 한 번은 장난
}
// 지도가 처음 열리면 (한 번만): 오른쪽 아래 또는 왼쪽 아래 구석(랜덤)으로 걸어 들어와 앉고, 4초 뒤 일어나서 반대쪽으로 달려 나감
const INTRO_IMG = {
  sit: `${CAT_DIR}03_sitting_back.png`,
  standRight: `${CAT_DIR}13_stand_sit_middle_left.png`,   // 오른쪽에서 들어왔을 때 앉기 전 동작
  standLeft: `${CAT_DIR}14_stand_sit_middle_right.png`,   // 왼쪽에서 들어왔을 때 앉기 전 동작
  riseLeft: `${CAT_DIR}11_sit_stand_middle_left.png`,     // 왼쪽으로 나갈 때 일어나는 동작
  riseRight: `${CAT_DIR}12_sit_stand_middle_right.png`,   // 오른쪽으로 나갈 때 일어나는 동작
};
Object.values(INTRO_IMG).forEach((src) => { const im = new Image(); im.src = src; });   // 미리 읽어 둠
// 보이는 그림(알파 128 기준, 800px) 의 가로 가운데(cx)·바닥(bottom): 그림이 바뀌어도 가운데·바닥이 튀지 않게 맞춤
const CAT_VIS = {
  "03_sitting_back.png": [400, 707], "11_sit_stand_middle_left.png": [446.5, 705], "12_sit_stand_middle_right.png": [353.5, 705],
  "13_stand_sit_middle_left.png": [439.5, 699], "14_stand_sit_middle_right.png": [360.5, 699],
  "05_run_right_to_left_1.png": [423, 566], "05_run_right_to_left_2.png": [441.5, 585], "05_run_right_to_left_3.png": [433.5, 616], "05_run_right_to_left_4.png": [428.5, 620],
  "06_run_left_to_right_1.png": [377, 566], "06_run_left_to_right_2.png": [358.5, 585], "06_run_left_to_right_3.png": [366.5, 616], "06_run_left_to_right_4.png": [371.5, 620],
};
const CAT_VIS_REF = [400, 707];   // 기준: 03_sitting_back 의 가운데·바닥
// (x, y): 03_sitting_back 기준 위치 → 이 그림을 같은 가운데·바닥에 맞추는 화면 위치
function catVisPos(src, x, y) {
  const v = CAT_VIS[src.split("/").pop()];
  if (!v) return [x, y];
  const k = CAT_PX / 800;
  return [x + (CAT_VIS_REF[0] - v[0]) * k, y + (CAT_VIS_REF[1] - v[1]) * k];
}
function placeCat(el, src, x, y) {
  const p = catVisPos(src, x, y);
  el.style.transform = `translate3d(${p[0]}px, ${p[1]}px, 0)`;
}
// frames로 x0 → x1 을 dur 동안 걸어감 (프레임 0.2초마다). 끝나면 done()
function introMove(el, frames, x0, x1, y, dur, done) {
  let f = 0;
  el.src = frames[0];
  runnerFrame = setInterval(() => { f = (f + 1) % 4; el.src = frames[f]; }, 200);
  const t0 = performance.now();
  runnerMove = { frames, from: { x: x0, y }, to: { x: x1, y }, t0, dur };   // 자동차 '냥이 밥'이 이어받을 수 있게 기록
  const step = () => {
    if (runnerEl !== el) return;
    const k = Math.min(1, (performance.now() - t0) / dur);
    placeCat(el, el.src, x0 + (x1 - x0) * k, y);
    if (k >= 1) { clearInterval(runnerFrame); runnerFrame = 0; runnerMove = null; done(); return; }
    runnerRaf = requestAnimationFrame(step);
  };
  runnerRaf = requestAnimationFrame(step);
}
function spawnIntroCat() {
  introCatDone = true;
  const W = innerWidth, H = innerHeight, S = CAT_PX, y = H - S - 6;
  const right = Math.random() < 0.5;   // 오른쪽 아래 구석이면 오른쪽에서 들어옴
  const xs = right ? W - S - 8 : 8;   // 앉을 자리
  const xStart = right ? W + 10 : -S - 10;   // 화면 밖에서 시작
  const el = document.createElement("img");
  el.className = "runner-cat"; el.alt = "";
  el.addEventListener("click", meow);
  el.src = right ? CAT_IMG.rightLeft[0] : CAT_IMG.leftRight[0];
  placeCat(el, el.src, xStart, y);   // 붙이기 전에 시작 위치를 먼저 줌 (0,0에 번쩍 안 나오게)
  $("mapview").appendChild(el);
  runnerEl = el;
  const later = (ms, fn) => { sitTimer = setTimeout(() => { if (runnerEl === el) fn(); }, ms); };
  // 걸어 들어오기 (약 0.8초, 짧게 천천히)
  introMove(el, right ? CAT_IMG.rightLeft : CAT_IMG.leftRight, xStart, xs, y, 800, () => {
    el.src = right ? INTRO_IMG.standRight : INTRO_IMG.standLeft; placeCat(el, el.src, xs, y);   // 앉기 전 동작 0.3초
    later(300, () => {
      el.src = INTRO_IMG.sit; placeCat(el, el.src, xs, y);   // 앉아 있음
      later(4000, () => {   // 4초 뒤: 소리 한 번 → 일어나서 반대쪽으로 달려 나감
        oneShot(CAT_PASS_SND, CAT_VOL);
        el.src = right ? INTRO_IMG.riseLeft : INTRO_IMG.riseRight; placeCat(el, el.src, xs, y);
        later(300, () => {
          const x1 = right ? -S - 10 : W + S + 10;
          introMove(el, right ? CAT_IMG.rightLeft : CAT_IMG.leftRight, xs, x1, y, Math.abs(x1 - xs) / CAT_SPEED(), () => { removeRunner(); scheduleRunner(CAT_GAP); });
        });
      });
    });
  });
}
// 지나가는 길 6가지 (화면 밖에서 들어와 화면 밖으로). 가로는 맨 아래/맨 위 가장자리, 세로는 맨 왼쪽/맨 오른쪽 가장자리
function pickPath() {
  const W = innerWidth, H = innerHeight, S = CAT_PX;
  const yBottom = H - S - 6, yTop = TOP_EAR_MIN - 107 * (S / 800);   // 위쪽 줄: 귀 끝이 화면 위에서 12px (달리기 그림 중 가장 위가 107px)
  const k = Math.floor(Math.random() * 2);
  const edgeY = Math.random() < 0.5 ? yBottom : yTop;
  if (k === 0) return { frames: CAT_IMG.rightLeft, from: { x: W + S, y: edgeY }, to: { x: -S, y: edgeY } };   // 오른쪽 → 왼쪽 (맨 아래 또는 맨 위 가장자리)
  return { frames: CAT_IMG.leftRight, from: { x: -S, y: edgeY }, to: { x: W + S, y: edgeY } };               // 왼쪽 → 오른쪽 (맨 아래 또는 맨 위 가장자리)
}
function spawnCat(playful) {
  const el = document.createElement("img");
  el.className = "runner-cat"; el.alt = ""; el.src = CAT_IMG.rightLeft[0];
  const p = playful ? null : pickPath();
  const start = playful ? { x: innerWidth + CAT_PX, y: innerHeight - CAT_PX - 6 } : p.from;
  el.style.transform = `translate3d(${start.x}px, ${start.y}px, 0)`;   // 붙이기 전에 시작 위치(화면 밖)를 먼저 줌 → 0,0에 번쩍 안 나옴
  el.addEventListener("click", meow);   // 누르면 랜덤 고양이 소리 (움직임은 그대로)
  $("mapview").appendChild(el);
  runnerEl = el;
  oneShot(CAT_PASS_SND, CAT_VOL);   // 지나갈 때 Cat_Sound_01 한 번
  if (playful) { playfulCat(el); return; }
  runPath(el, p.frames, p.from, p.to, () => { removeRunner(); scheduleRunner(CAT_GAP); });
}
// 프레임 4개를 0.2초마다 바꾸며 from → to 로 이동 (속도는 화면 폭 기준으로 일정). 끝나면 done()
function runPath(el, frames, from, to, done) {
  let f = 0;
  runnerFrame = setInterval(() => { f = (f + 1) % 4; el.src = frames[f]; }, 200);
  const dur = Math.hypot(to.x - from.x, to.y - from.y) / CAT_SPEED();
  const t0 = performance.now();
  runnerMove = { frames, from, to, t0, dur };
  el.style.transform = `translate3d(${from.x}px, ${from.y}px, 0)`;   // 첫 위치를 먼저 설정 (붙어 있는 요소가 0,0에 그려지지 않게)
  const step = (now) => {
    if (runnerEl !== el) return;
    const k = Math.min(1, (performance.now() - t0) / dur);
    el.style.transform = `translate3d(${from.x + (to.x - from.x) * k}px, ${from.y + (to.y - from.y) * k}px, 0)`;
    if (k >= 1) { clearInterval(runnerFrame); runnerFrame = 0; runnerMove = null; done(); return; }
    runnerRaf = requestAnimationFrame(step);
  };
  runnerRaf = requestAnimationFrame(step);
}
// 장난: 오른쪽에서 달려와 왼쪽 아래 구석에 앉음 (앉는 모습 4가지 중 랜덤, 4~5초) → 다시 달려서 오른쪽으로 나감
function playfulCat(el) {
  const W = innerWidth, H = innerHeight, S = CAT_PX, y = H - S - 6;
  runPath(el, CAT_IMG.rightLeft, { x: W + S, y }, { x: 8, y }, () => {
    el.src = CAT_IMG.sit[Math.floor(Math.random() * CAT_IMG.sit.length)];
    sitTimer = setTimeout(() => {
      if (runnerEl !== el) return;
      runPath(el, CAT_IMG.leftRight, { x: 8, y }, { x: W + S, y }, () => { removeRunner(); scheduleRunner(CAT_GAP); });
    }, 4000 + Math.random() * 1000);
  });
}
scheduleRunner(CAT_GAP);

/* ───────── 냥이 출출해요 (실험용 장면): 지금 보고 있는 지도 위에서 재생. 탭(상황)은 바꾸지 않음 ───────── */
const SCENE_BOWL = { full: `${CAT_DIR}cat_food_bowl_full.png`, half: `${CAT_DIR}cat_food_bowl_half.png`, empty: `${CAT_DIR}cat_food_bowl_empty.png` };
const SCENE_EAT = { left: `${CAT_DIR}eating_cat_left.png`, right: `${CAT_DIR}eating_cat_right.png` };
Object.values(SCENE_BOWL).concat(Object.values(SCENE_EAT)).forEach((src) => { const im = new Image(); im.src = src; });
const BOWL_W = 30;   // 밥그릇 보이는 부분의 폭 (px) — 이전(60)의 절반
const BOWL_BOX = { size: 1254, x: 323, y: 491, w: 606, h: 349 };   // 밥그릇 그림 (1254px) 안에서 실제로 보이는 부분 (알파 기준)
const EAT_X0 = { left: 77, right: 76 };   // 앉아 먹는 그림 (800px) 안에서 보이는 부분 왼쪽 끝 (왼쪽 그림 77, 오른쪽 그림 76)
const EAT_W = 647;   // 보이는 부분 폭 (800px 기준)
const EAT_FOOT = 705;   // 보이는 바닥 y (800px 기준, 알파 기준)
// 달리기 그림마다 보이는 바닥 y (800px 기준). 장면에서는 모든 프레임의 바닥을 EAT_FOOT에 맞춤
const RUN_FOOT = { "05_run_right_to_left_1.png": 566, "05_run_right_to_left_2.png": 585, "05_run_right_to_left_3.png": 616, "05_run_right_to_left_4.png": 620,
                   "06_run_left_to_right_1.png": 566, "06_run_left_to_right_2.png": 585, "06_run_left_to_right_3.png": 616, "06_run_left_to_right_4.png": 620 };
const TOP_EAR_MIN = 12;   // 위쪽 줄: 고양이 귀 끝이 화면 위쪽 가장자리에서 이만큼 아래 (잘리지 않게)
const EAT_TOP = 310;   // 앉아 먹는 그림의 보이는 맨 위 (귀 끝, 800px 기준)
function footDy(src) {   // 이 프레임의 바닥을 밥그릇 바닥과 맞추기 위한 세로 보정 (px)
  const b = RUN_FOOT[src.split("/").pop()];
  return b === undefined ? 0 : (EAT_FOOT - b) * (CAT_PX / 800);
}
const SCENE_OVERLAP = 4;   // 고양이 보이는 끝이 밥그릇 보이는 끝에서 이만큼 안쪽 (얼굴이 테두리에 살짝 닿게)
function sceneWait(ms, fn, tok) {
  sceneTimers.push(setTimeout(() => { if (tok === sceneToken) fn(); }, ms));
}
// 고양이 한 마리가 frames로 (x0, y0) → (x1, y1) 달려감 (속도는 지도 위 고양이와 같음). 끝나면 done()
function sceneRun(el, frames, x0, x1, y0, y1, tok, done) {
  let f = 0, dy = footDy(frames[0]);
  el.src = frames[0];
  const iv = setInterval(() => { if (tok === sceneToken) { f = (f + 1) % 4; el.src = frames[f]; dy = footDy(frames[f]); } }, 200);   // 0.2초마다 다리 전환 (바닥 맞춤 포함)
  sceneTimers.push(iv);
  const dur = Math.max(1, Math.hypot(x1 - x0, y1 - y0) / CAT_SPEED());
  const t0 = performance.now();
  const step = () => {
    if (tok !== sceneToken) return;
    const k = Math.min(1, (performance.now() - t0) / dur);
    el.style.transform = `translate3d(${x0 + (x1 - x0) * k}px, ${y0 + (y1 - y0) * k + dy}px, 0)`;
    if (k >= 1) { clearInterval(iv); done(); return; }
    sceneRaf = requestAnimationFrame(step);
  };
  sceneRaf = requestAnimationFrame(step);
}
// 지도 위에 이미 있는 고양이를 이어받음 (한 마리만 있도록 같은 요소를 씀). 없으면 null
function takeoverCat() {
  const el = runnerEl;
  if (!el) return null;
  let cur;
  if (runnerMove) {   // 달리는 중: 지금 위치와 방향
    const m = runnerMove;
    const k = Math.min(1, (performance.now() - m.t0) / m.dur);
    cur = { el, x: m.from.x + (m.to.x - m.from.x) * k, y: m.from.y + (m.to.y - m.from.y) * k,
            dir: m.to.x < m.from.x ? -1 : 1, frames: m.frames, sit: false };
  } else {            // 왼쪽 아래 구석에 앉아 있음
    cur = { el, x: el.getBoundingClientRect().left, y: innerHeight - CAT_PX - 6, dir: 0, sit: true, frames: null };   // 앉은 자리 (왼쪽 또는 오른쪽 아래)
  }
  stopRunnerTimers(); runnerEl = null;
  return cur;
}
// 밥그릇 자리 계산 (corner: tl 왼쪽 위 / bl 왼쪽 아래 / br 오른쪽 아래)
function sceneGeom(corner) {
  const W = innerWidth, H = innerHeight, M = 20, S = CAT_PX;
  const bs = BOWL_W / BOWL_BOX.w;   // 밥그릇 축소 비율
  const bowlH = BOWL_BOX.h * bs;   // 밥그릇 보이는 부분 높이
  const cs = S / 800;   // 고양이 그림 축소 비율 (지도 위 고양이와 같음)
  const bowlLeftSide = corner !== "br", bowlBottom = corner !== "tl";
  const visL = bowlLeftSide ? M : W - 60 - BOWL_W;
  // 바닥 맞추기: 고양이 보이는 바닥(EAT_FOOT)과 밥그릇 보이는 바닥이 같은 높이. 위쪽 줄은 앉은 고양이의 귀 끝이 TOP_EAR_MIN(12px)에 오도록 내림
  const feetY = bowlBottom ? H - M : (TOP_EAR_MIN - EAT_TOP * cs) + EAT_FOOT * cs;
  const visT = feetY - bowlH;
  const catY = feetY - EAT_FOOT * cs;   // 고양이 요소의 위쪽 (앉은 그림 기준; 달리기 그림은 footDy로 보정)
  // 간격: 고양이 보이는 끝이 밥그릇 보이는 끝에서 SCENE_OVERLAP(4px) 안쪽
  const catVisL = bowlLeftSide ? visL + BOWL_W - SCENE_OVERLAP : visL + SCENE_OVERLAP - EAT_W * cs;
  const stopX = catVisL - (bowlLeftSide ? EAT_X0.left : EAT_X0.right) * cs;   // 고양이 요소의 왼쪽 위치
  return {
    corner, bs, bowlH, bowlLeftSide, bowlBottom, visL, visT, catY, stopX, cs,
    eatImg: bowlLeftSide ? SCENE_EAT.left : SCENE_EAT.right,   // 얼굴이 밥그릇 쪽
    enterX: bowlLeftSide ? W + 10 : -S - 10,   // 밥그릇 반대쪽 화면 밖
    enterFrames: bowlLeftSide ? CAT_IMG.rightLeft : CAT_IMG.leftRight,
    exitX: bowlLeftSide ? W + S + 10 : -S - 10,   // 먹은 뒤 왔던 쪽으로 나감
    exitFrames: bowlLeftSide ? CAT_IMG.leftRight : CAT_IMG.rightLeft,
    leftOff: -S - 10, rightOff: W + S + 10,
  };
}
function startCatScene() {
  if (sceneActive || !mapShowing() || driving) return;   // 장면 중이거나 자동차가 움직이는 동안에는 무시
  sceneActive = true;
  const tok = ++sceneToken;
  const H = innerHeight;
  const cur = takeoverCat();   // 지도 위 고양이가 있으면 이어받음 (없으면 null)
  // 밥그릇 구석: 고양이가 없으면 3구석 중 랜덤, 있으면 고양이 앞쪽 같은 줄 구석
  const randomBottom = () => (Math.random() < 0.5 ? "bl" : "br");
  let corner, fallback = false;
  if (!cur) corner = ["tl", "bl", "br"][Math.floor(Math.random() * 3)];
  else if (cur.sit) corner = cur.x > innerWidth / 2 ? "bl" : "br";   // 왼쪽 아래에 앉아 있었음 → 오른쪽 아래, 오른쪽 아래에 앉아 있었음 → 왼쪽 아래
  else {
    const want = cur.y > H / 2 ? (cur.dir < 0 ? "bl" : "br") : (cur.dir < 0 ? "tl" : null);   // 아래 줄은 아래 구석, 위 줄 왼쪽 이동은 왼쪽 위
    const g0 = want ? sceneGeom(want) : null;
    const ahead = g0 && (g0.bowlLeftSide ? cur.x > g0.stopX : cur.x < g0.stopX);   // 아직 구석을 지나치지 않음
    if (want && ahead) corner = want;
    else { corner = randomBottom(); fallback = true; }   // 앞쪽에 둘 수 없음 → 다른 줄 구석, 고양이는 나갔다가 다시 들어옴
  }
  const g = sceneGeom(corner);
  const { bs, bowlH, visL, visT, catY, stopX, eatImg, enterX, enterFrames, exitX, exitFrames, leftOff, rightOff } = g;
  const bowl = document.createElement("img");
  bowl.className = "scene-bowl"; bowl.alt = ""; bowl.src = SCENE_BOWL.full;
  bowl.style.width = `${BOWL_BOX.size * bs}px`; bowl.style.height = `${BOWL_BOX.size * bs}px`;
  bowl.style.left = `${visL - BOWL_BOX.x * bs}px`; bowl.style.top = `${visT - BOWL_BOX.y * bs}px`;
  $("mapview").appendChild(bowl); sceneEls.push(bowl);
  void bowl.offsetWidth; bowl.classList.add("is-shown");   // 0.5초 페이드인
  const cat = cur ? cur.el : document.createElement("img");
  if (!cur) {   // 새 고양이: 화면 밖 시작 위치를 먼저 주고 붙임 (0,0에 번쩍 안 나옴)
    cat.className = "runner-cat"; cat.alt = ""; cat.src = enterFrames[0];
    cat.style.transform = `translate3d(${enterX}px, ${catY}px, 0)`;
    $("mapview").appendChild(cat);
  }
  cat.classList.add("scene-cat");
  sceneEls.push(cat);
  // 먹는 소리: 앉은 순간부터 1~2초마다 (밥그릇이 빌 때까지)
  let stage = 0;   // 0 가득, 1 반, 2 빔
  const eatSound = () => {
    if (stage >= 2) return;
    oneShot(CAT_EAT_SND, CAT_VOL);
    sceneWait(1000 + Math.random() * 1000, eatSound, tok);
  };
  const leave = () => {   // 밥그릇이 빈 뒤 1.5초 → 왔던 쪽으로 달려 나감
    sceneWait(1500, () => {
      cat.src = exitFrames[0];
      sceneRun(cat, exitFrames, stopX, exitX, catY, catY, tok, () => {
        cat.remove(); sceneEls = sceneEls.filter((e) => e !== cat);
        bowl.classList.remove("is-shown");   // 밥그릇 페이드아웃 (0.5초)
        sceneWait(500, () => {
          bowl.remove(); sceneEls = sceneEls.filter((e) => e !== bowl);
          sceneActive = false; sceneEls = [];
          scheduleRunner(CAT_GAP);   // 끝나면 다시 약 10초 간격
        }, tok);
      });
    }, tok);
  };
  const eatStart = () => {   // 밥그릇 앞에서 앉아 먹음
    cat.src = eatImg;
    cat.style.transform = `translate3d(${stopX}px, ${catY}px, 0)`;
    eatSound();
    sceneWait(1000 + Math.random() * 1000, () => {   // 가득 → 반
      bowl.src = SCENE_BOWL.half; stage = 1;
      sceneWait(1000 + Math.random() * 1000, () => {   // 반 → 빔
        bowl.src = SCENE_BOWL.empty; stage = 2;
        leave();
      }, tok);
    }, tok);
  };
  const enterAndEat = () => {   // 밥그릇 반대쪽 화면 밖에서 들어와 밥그릇 앞까지 달려감
    cat.style.transform = `translate3d(${enterX}px, ${catY}px, 0)`;
    sceneRun(cat, enterFrames, enterX, stopX, catY, catY, tok, eatStart);
  };
  const exitThen = (next) => {   // 하던 방향으로 화면 밖까지 간 뒤 next
    const x1 = cur.dir < 0 ? leftOff : rightOff;
    sceneRun(cat, cur.frames, cur.x, x1, cur.y, cur.y, tok, next);
  };
  if (!cur) {
    sceneWait(500, enterAndEat, tok);   // 밥그릇이 나타난 뒤 고양이가 달려옴
  } else if (cur.sit) {
    sceneRun(cat, stopX >= cur.x ? CAT_IMG.leftRight : CAT_IMG.rightLeft, cur.x, stopX, cur.y, catY, tok, eatStart);   // 일어나서 밥그릇 쪽으로 달려가 먹기
  } else if (!fallback) {
    sceneRun(cat, cur.frames, cur.x, stopX, cur.y, catY, tok, eatStart);   // 그대로 달려가서 밥그릇 앞에서 먹기
  } else {
    exitThen(enterAndEat);   // 하던 길로 나간 뒤 밥그릇 반대쪽에서 다시 들어옴
  }
}
function cancelCatScene() {
  if (!sceneActive) return;
  sceneToken++;   // 이전 장면의 남은 콜백은 실행되지 않음
  sceneTimers.forEach((t) => clearTimeout(t)); sceneTimers = [];
  cancelAnimationFrame(sceneRaf); sceneRaf = 0;
  sceneEls.forEach((e) => e.remove()); sceneEls = [];
  sceneActive = false;
  scheduleRunner(CAT_GAP);
}
$("btn-cat-scene").onclick = startCatScene;

/* 경로를 따라 출발지 → 목적지로 달리는 자동차: 상황마다 다른 그림 (크기·움직임은 같음) */
const CAR_IMG = {
  sick: "assets/car/car.png",                    // 아파요: 파란 자동차 (기존 그림)
  hungry: "assets/car/car_hungry_red.png",       // 출출해요: 빨간 자동차
  nowhere: "assets/car/car_bored_pink.png",      // 심심해요: 분홍 자동차
};
// 세 그림을 미리 읽어 둠 (자동차는 지도 위의 HTML 마커라서 map.addImage 대신 미리 불러 둠 → 첫 경로에서 깜빡이지 않음)
Object.values(CAR_IMG).forEach((src) => { const im = new Image(); im.src = src; });
let car = null;
function bearing(a, b) {
  const r = Math.PI / 180, y = Math.sin((b[0] - a[0]) * r) * Math.cos(b[1] * r);
  const x = Math.cos(a[1] * r) * Math.sin(b[1] * r) - Math.sin(a[1] * r) * Math.cos(b[1] * r) * Math.cos((b[0] - a[0]) * r);
  return Math.atan2(y, x) / r;
}
// 출발 디테일 1: 진행 반대쪽으로 5px 살짝 뒤로 갔다가 (0.2초) 제자리에서 출발
function backNudge(bx, by, done) {   // (bx, by): 자동차 뒤쪽 방향 (화면 단위 벡터)
  const amt = 5, t0 = performance.now(), dur = 200;
  const tick = () => {
    if (!car) return;   // 그 사이 경로가 지워짐
    const k = Math.min(1, (performance.now() - t0) / dur);
    const off = k < 0.5 ? k / 0.5 : 1 - (k - 0.5) / 0.5;   // 0 → 1 → 0
    car.setOffset([bx * amt * off, by * amt * off]);
    if (k < 1) requestAnimationFrame(tick); else { car.setOffset([0, 0]); done(); }
  };
  requestAnimationFrame(tick);
}
// 출발 디테일 2: 자동차 뒤쪽에서 픽셀 배기 연기 3개가 조금씩 시간차로 퐁퐁 (0.6초 동안 커지며 흐려짐)
// 배기 연기 n개를 자동차 뒤쪽(bx, by 방향 약 14px)에서 냄. gap초 간격으로 퐁퐁
function emitPuffs(p, bx, by, n, gap) {
  const ox = p.x + bx * 14, oy = p.y + by * 14;   // 배기구 위치
  for (let i = 0; i < n; i++) {
    const puff = document.createElement("div");
    puff.className = "exhaust-puff";
    puff.style.left = `${ox + (Math.random() * 6 - 3)}px`;
    puff.style.top = `${oy + (Math.random() * 6 - 3)}px`;
    puff.style.animationDelay = `${i * gap}s`;
    $("mapview").appendChild(puff);
    setTimeout(() => puff.remove(), 900 + i * gap * 1000);
  }
}
// 뒤쪽 방향 (화면 기준, 진행 방향의 반대)
function backDir(a, b) {
  const p0 = map.project(a), p1 = map.project(b);
  const dx = p1.x - p0.x, dy = p1.y - p0.y, L = Math.hypot(dx, dy) || 1;
  return [-dx / L, -dy / L];
}
// 출발할 때: 연기 3개가 0.08초 간격으로 퐁퐁
function exhaustPuffs(coords) {
  const [bx, by] = backDir(coords[0], coords[1] || coords[0]);
  emitPuffs(map.project(coords[0]), bx, by, 3, 0.08);
  return [bx, by];
}
function drive(coords) {
  if (car) car.remove();
  cancelAnimationFrame(drive.raf);
  const el = document.createElement("img");
  el.src = CAR_IMG[situation] || CAR_IMG.sick; el.className = "car"; el.alt = "";   // 상황마다 다른 자동차 그림 (색 필터 없음)
  car = new maplibregl.Marker({ element: el, rotationAlignment: "map", pitchAlignment: "map" }).setLngLat(coords[0]).addTo(map);
  const seg = []; let total = 0;
  for (let i = 1; i < coords.length; i++) { const d = distance(coords[i - 1], coords[i]); seg.push(d); total += d; }
  const dur = Math.min(12000, Math.max(5000, total * 1.5));   // 거리에 따라 5~12초
  let t0 = 0, puffT = 0;   // puffT: 마지막 배기 연기가 나온 시각
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    let want = k * total, i = 0;
    while (i < seg.length - 1 && want > seg[i]) { want -= seg[i]; i++; }
    const a = coords[i], b = coords[i + 1] || a, f = seg[i] ? want / seg[i] : 0;
    car.setLngLat([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    if (seg[i]) car.setRotation(bearing(a, b));          // 그림의 앞이 위쪽(북)이라 진행 방향으로 돌림
    if (k < 1) {
      // 달리는 동안: 0.3~0.4초마다 뒤쪽에서 연기 하나
      if (seg[i] && performance.now() - puffT >= 300 + Math.random() * 100) {
        puffT = performance.now();
        const [bx, by] = backDir(a, b);
        emitPuffs(map.project(car.getLngLat()), bx, by, 1, 0);
      }
      drive.raf = requestAnimationFrame(step);
    }
    else { stopCarSound(0.3); hideRouteMsg(); driving = false; scheduleRunner(CAT_GAP); }   // 도착: 두 소리 멈춤, 경로 문구 지움, 고양이 다시 10초 간격
  };
  // 출발점에서 001이 나오는 동안 자동차는 멈춰 있다가, 002가 시작되는 순간 출발 (소리 꺼짐이면 1초 뒤)
  playCarStart(() => {   // 002 시작 = 출발: 뒤로 살짝 → 배기 연기 → 경로 따라 출발
    driving = true;   // 자동차가 움직이는 동안 새로 나오지 않음 (지나가던 고양이는 하던 길을 끝까지 감)
    const [bx, by] = exhaustPuffs(coords);
    backNudge(bx, by, () => { t0 = performance.now(); puffT = t0; drive.raf = requestAnimationFrame(step); });
  });
}
// 사이트 안의 가상 시계 (화면에 표시하지 않음): 페이지가 로드된 순간 = 03:00:00, 실제 시간과 같은 속도
// 탭을 바꿔도 리셋되지 않고, 새로고침하면 다시 03:00부터
const SIM_T0 = Date.now();
function simClockMin() { return 180 + (Date.now() - SIM_T0) / 60000; }   // 분 단위 (03:00 = 180)
function simHHMM(min) {
  const m = Math.floor(min) % 1440;   // 24시간 안의 분
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
let routeMsg = "";   // 지금 보이는 경로 문구 (도착하면 지움)
function hideRouteMsg() { if (routeMsg) { routeMsg = ""; $("toast").hidden = true; } }
async function routeTo() {
  if (!selected) return;
  const clickMin = simClockMin();              // "경로 보기"를 누른 순간의 가상 시각
  closeCard();                                 // 카드를 닫고 지도와 경로만 보이게
  if (!myPos) { try { await locate(); } catch { stopCarSound(0.3); return; } }
  toast("경로를 찾는 중…", 10000);
  const to = selected.geometry.coordinates;
  try {
    const j = await (await fetch(`${ROUTE_API}${myPos[0]},${myPos[1]};${to[0]},${to[1]}?overview=full&geometries=geojson`)).json();
    const r = j.routes[0];
    map.getSource("route").setData(fc([{ type: "Feature", geometry: r.geometry, properties: {} }]));
    const b = new maplibregl.LngLatBounds(); r.geometry.coordinates.forEach((c) => b.extend(c));
    map.fitBounds(b, { padding: 100 });
    const mins = Math.max(1, Math.round(r.duration / 60));
    routeMsg = `${mins}분 · ${simHHMM(clickMin + r.duration / 60)} 도착 예정`;
    toast(routeMsg, Infinity);   // 도착할 때까지 계속 보임
    drive(r.geometry.coordinates);
  } catch { stopCarSound(0.3); toast("경로를 불러오지 못했어요. 카카오지도를 이용해 주세요", 5000); }
}

/* ═════════ 3막: 생존 영수증 ═════════ */
const receiptSound = new Audio("assets/receipt.mp3");
receiptSound.preload = "auto";
function chooseHere() {
  catRetired = true; dismissRunner(); clearTimeout(runnerTimer);   // 목적지 확정: 이후 고양이는 다시 안 나옴
  // 영수증으로 넘어가면 배경음과 깜빡이는 0.5초 동안 줄어들어 멈추고, 영수증 출력 소리만 남음
  setAmbient([], 0.5); stopCarSound(0.5);
  printReceipt(selected);
}

// 카카오맵 주소: 카카오에서 받아온 장소는 장소 페이지, 아니면 좌표로 표시 (route=true면 길찾기)
function kakaoMapUrl(place, route = false) {
  const p = place.properties, [lng, lat] = place.geometry.coordinates;
  if (!route && p.url) return p.url.replace(/^http:/, "https:");
  return `https://map.kakao.com/link/${route ? "to" : "map"}/${encodeURIComponent(p.name)},${lat},${lng}`;
}

function printReceipt(place) {
  // '잠든 서울' = 서울 전체 상가 중, 새벽 3시에 열려 있다고 분류한 곳을 뺀 비율 (추정)
  const awake = places.filter((f) => CATS[f.properties.cat].open === true).length;
  const asleep = meta.total_stores ? ((1 - awake / meta.total_stores) * 100).toFixed(1) : "—";
  const row = rrow;
  const why = situation ? SITUATIONS[situation].label : "—";
  const pp = place ? place.properties : null;
  const placeRows = place
    ? row("동네", esc(gu(place))) + row("도착한 곳", esc(pp.name))
      + (pp.addr ? rrow("주소", esc(pp.addr), "r-wrap") : "")
      + (pp.tel ? row("전화", esc(pp.tel)) : "")
      + (pp.hours ? row("영업시간", esc(pp.hours)) : "")
    : row("도착한 곳", "찾지 못함");
  $("final").innerHTML = `
    <div class="r-head">생존 영수증</div>
    <div class="r-sub">발급자 · 지붕 위 고양이</div>
    <div class="r-rule"></div>
    ${row("깨어 있던 이유", why)}
    ${placeRows}
    ${row("잠든 서울*", asleep + "%")}
    <div class="r-small">* 서울 상가 ${meta.total_stores.toLocaleString()}곳 중 새벽 3시에 열려 있다고 분류한 ${awake.toLocaleString()}곳을 뺀 비율 (추정)</div>
    <div class="r-rule"></div>
    <div class="r-closing-wrap"><div class="r-closing">오늘 새벽 03:00, 지붕 위에서<br>아직 안 자는 너를 봤다.<br>조심히 다녀와.</div><img class="r-paw" src="assets/paper/paw_stamp_black.svg" alt=""></div>
    <div class="qr" id="qr"></div>`;
  // QR: 스캔하면 카카오맵에서 이 장소가 열림
  if (place) {
    const url = kakaoMapUrl(place);
    try { new QRCode($("qr"), { text: url, width: 112, height: 112, colorDark: "#26262a", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M }); }
    catch (e) { $("qr").hidden = true; }
    $("btn-way").href = kakaoMapUrl(place, true);
    $("btn-way").hidden = false;
  } else { $("qr").hidden = true; $("btn-way").hidden = true; }
  showScreen("ending");
  // 인쇄 애니메이션과 영수증 소리를 같은 순간에 시작 (애니메이션 길이 = 소리 길이)
  const w = document.querySelector(".print-wrap");
  w.classList.remove("is-printing"); void w.offsetWidth;
  const startPrint = () => {
    if (isFinite(receiptSound.duration)) w.style.setProperty("--print-dur", `${receiptSound.duration}s`);
    w.classList.add("is-printing");
  };
  receiptSound.currentTime = 0;
  const pr = receiptSound.play();
  if (pr && pr.then) pr.then(startPrint).catch(startPrint); else startPrint();
}


/* ═════════ 카카오 실시간 장소 (확대했을 때) ═════════
   공공데이터는 같은 주소(예: 대학 캠퍼스)의 가게를 한 점에 모아 버려서 위치가 틀린다.
   그래서 지도를 확대하면, 화면 안의 편의점·약국만 카카오에서 그 자리에서 받아와 보여준다.
   카카오 정책상 결과는 저장하지 않고 메모리에서만 쓴다. */
const LIVE_ZOOM = 14.5;
let kakaoPlaces = null, livePlaces = [], liveReq = 0;

function loadKakao() {
  if (kakaoPlaces) return kakaoPlaces;
  kakaoPlaces = new Promise((resolve, reject) => {
    if (!window.KAKAO_JS_KEY) return reject(new Error("no key"));
    const s = document.createElement("script");
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${window.KAKAO_JS_KEY}&libraries=services&autoload=false`;
    s.onload = () => kakao.maps.load(() => resolve(new kakao.maps.services.Places()));
    s.onerror = reject;
    document.head.appendChild(s);
  });
  kakaoPlaces.catch(() => { kakaoPlaces = null; });
  return kakaoPlaces;
}

// 한 번에 최대 45곳까지만 주므로, 넘치면 화면을 4칸으로 나눠 다시 찾는다
// code가 {keyword, cat}이면 키워드 검색 (예: "24시" + 음식점)
function searchRect(ps, code, w, s, e, n, depth = 0) {
  return new Promise((resolve) => {
    const found = [];
    const bounds = new kakao.maps.LatLngBounds(new kakao.maps.LatLng(s, w), new kakao.maps.LatLng(n, e));
    const cb = (data, status, page) => {
      if (status !== kakao.maps.services.Status.OK) return resolve(found);
      if (page.current === 1 && page.totalCount > 45 && depth < 2) {
        const mx = (w + e) / 2, my = (s + n) / 2;
        Promise.all([[w, s, mx, my], [mx, s, e, my], [w, my, mx, n], [mx, my, e, n]]
          .map((r) => searchRect(ps, code, ...r, depth + 1))).then((rs) => resolve(rs.flat()));
        return;
      }
      found.push(...data);
      if (page.hasNextPage) page.nextPage(); else resolve(found);
    };
    if (typeof code === "string") ps.categorySearch(code, cb, { bounds, size: 15 });
    else ps.keywordSearch(code.keyword, cb, { bounds, size: 15, category_group_code: code.cat });
  });
}

function setLive(on) {
  $("hud-live").hidden = !on;
  if (!map.getLayer("places")) return;
  // 실시간 모드에선 공공데이터의 편의점·약국 점을 숨기고 카카오 점을 보여줌 (응급실은 그대로)
  // 배고파요: 브랜드 공식 24시 매장은 그대로 두고, 상가정보의 '24시' 식당은 카카오 결과로 대신함
  const flt = on ? ["all",
    ["!", ["in", ["get", "cat"], ["literal", ["convenience", "shop", "pharmacy"]]]],
    ["any", ["!=", ["get", "cat"], "food"], ["get", "brand"]]] : null;
  map.setFilter("places", flt); map.setFilter("places-icons", flt);
  const dotF = ["all", ["!=", ["get", "cat"], "convenience"], ["!=", ["get", "state"], "closed"]];
  map.setFilter("dot-glow", on ? ["all", dotF, flt] : dotF); map.setFilter("dot-core", on ? ["all", dotF, flt] : dotF);
  map.setFilter("places-label", on ? ["all", ["!=", ["get", "state"], "closed"], flt] : ["!=", ["get", "state"], "closed"]);
  if (!on && map.getSource("live")) { livePlaces = []; map.getSource("live").setData(fc([])); }
}

async function refreshLive() {
  if (!map.getLayer("places")) return;
  const req = ++liveReq;
  if (!["sick", "hungry"].includes(situation) || map.getZoom() < LIVE_ZOOM || closingActive || closingTimer && visible.some((f) => closesAt3(f) && !f._closed)) {
    setLive(false); return;
  }
  let ps;
  try { ps = await loadKakao(); } catch { setLive(false); return; }
  const b = map.getBounds();
  const box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
  const sit = situation;
  const jobs = sit === "sick"
    ? [["cvs", "CS2"], ["ph", "PM9"]]
    : [["cvs", "CS2"], ["food", { keyword: "24시", cat: "FD6" }], ["cafe", { keyword: "24시", cat: "CE7" }]];
  const results = await Promise.all(jobs.map(([, code]) => searchRect(ps, code, ...box)));
  if (req !== liveReq || sit !== situation) return;          // 그 사이 지도를 또 움직였으면 버림
  const seen = new Set();
  livePlaces = [];
  const all = results.flatMap((r, i) => r.map((d) => [d, jobs[i][0]]));
  for (const [d, kind] of all) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    if (kind === "ph") continue;   // 약국은 새벽 3시에 모두 닫힘 → 지도에서 제외
    const name = d.place_name;
    const eat = kind === "food" || kind === "cafe";
    if (eat && !/24/.test(name)) continue;        // 이름에 24가 없는 결과는 뺌
    const cat = eat ? "food" : (is24Brand(name) ? "convenience" : "shop");
    if (cat === "shop") continue;   // 편의점 브랜드가 아닌 소매점은 이 상황의 장소가 아님 (쇼핑 아이콘이 끼어들지 않게 뺌)
    livePlaces.push({
      id: Number(d.id) % 100000, _closed: false,
      geometry: { type: "Point", coordinates: [Number(d.x), Number(d.y)] },
      properties: { name, cat, addr: d.road_address_name || d.address_name, tel: d.phone, url: d.place_url, kakao: true,
                    ...(eat ? { hours: "24시 (상호 기준)", cafe: kind === "cafe" } : {}) },
    });
  }
  map.getSource("live").setData(fc(livePlaces.map((f, i) => ({
    type: "Feature", geometry: f.geometry,
    properties: { cat: f.properties.cat, state: stateOf(f), idx: i, sit: situation, name: f.properties.name, cafe: !!f.properties.cafe,
      ic: iconName(f.properties.cat, null, false) },
  }))));
  setLive(true);
}

function is24Brand(name) {
  const n = name.toUpperCase().replace(/\s/g, "");
  return ["CU", "GS25", "세븐일레븐", "이마트24", "미니스톱", "7-ELEVEN"].some((b) => n.includes(b));
}
