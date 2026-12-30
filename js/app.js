"use strict";
/* 가족 대시보드 앱 로직
   - Supabase가 설정돼 있으면 REST로, 아니면 localStorage 데모 모드로 동작합니다.
   - 순수 함수(pointsToCash, parseSeedSql 등)는 Node 테스트에서도 쓸 수 있게 export 합니다. */

const CFG = (typeof window !== "undefined" && window.FD_CONFIG) || {
  SUPABASE_URL: "", SUPABASE_ANON_KEY: "", PARENT_PIN: "1234",
  ACCESS_TOKEN: "", LAT: 38.99, LON: -77.51, TIMEZONE: "America/New_York",
};

const CHILDREN = [
  { key: "yerin", ko: "예린", en: "Ye-rin" },
  { key: "ian", ko: "예준", en: "Ian" },
];

/* 아빠 도착 시간: day_events 테이블에 title이 정확히 이 값인 행이 그 날짜의 도착 행입니다.
   sort=999라 일반 일정 목록에서는 항상 맨 아래에 오고, 보드에서는 목록과 분리해 타일 하단에 고정 표시합니다. */
const ARRIVAL_TITLE = "아빠 도착";
const ARRIVAL_SORT = 999;

/* 저녁 모드: 현지 시간 18:00~다음 날 07:00에는 어두운 테마 (html.evening 클래스).
   색만 CSS에서 바뀌고 레이아웃은 낮과 동일합니다. */
function isEvening(d) { const h = d.getHours(); return h >= 18 || h < 7; }
function applyEveningMode() {
  document.documentElement.classList.toggle("evening", isEvening(new Date()));
}

/* 요일별 색상 회전: 기기 현지 날짜의 요일(월=1 … 일=7)로 html.day-N 클래스를 겁니다.
   모든 기기가 날짜만으로 같은 팔레트를 고릅니다. 저녁 모드가 켜지면 CSS에서 저녁 팔레트가 우선합니다. */
function applyDayPalette() {
  const root = document.documentElement;
  const want = "day-" + weekdayMon1(new Date());
  for (let i = 1; i <= 7; i++) root.classList.toggle("day-" + i, "day-" + i === want);
}

/* 날짜 인덱스: 기기 현지 날짜(연/월/일) 기준 일 단위 일련번호. 현지 자정에 +1 됩니다.
   말씀 구절과 지갑 사진이 같은 값으로 함께 교체됩니다 (하루 한 번, 자정). */
function daySerial(d) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

/* 헤더 말씀 구절 24개 (하루 한 번 자정에 교체 → 24일 주기) */
const VERSES = [
  { en: "As for me and my house, we will serve the LORD.", ko: "나와 내 집은 여호와를 섬기겠노라", ref: "Joshua 24:15 · 여호수아 24:15" },
  { en: "Children are a heritage from the LORD.", ko: "자식은 여호와의 기업이요", ref: "Psalm 127:3 · 시편 127:3" },
  { en: "Train up a child in the way he should go.", ko: "마땅히 행할 길을 아이에게 가르치라", ref: "Proverbs 22:6 · 잠언 22:6" },
  { en: "Love the LORD your God with all your heart.", ko: "너는 마음을 다하여 네 하나님 여호와를 사랑하라", ref: "Deuteronomy 6:5 · 신명기 6:5" },
  { en: "I can do all things through Christ who strengthens me.", ko: "내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라", ref: "Philippians 4:13 · 빌립보서 4:13" },
  { en: "Do not fear, for I am with you.", ko: "두려워하지 말라 내가 너와 함께 함이라", ref: "Isaiah 41:10 · 이사야 41:10" },
  { en: "God is our refuge and strength.", ko: "하나님은 우리의 피난처시요 힘이시니", ref: "Psalm 46:1 · 시편 46:1" },
  { en: "The LORD bless you and keep you.", ko: "여호와는 네게 복을 주시고 너를 지키시기를 원하며", ref: "Numbers 6:24 · 민수기 6:24" },
  { en: "Do everything in love.", ko: "너희 모든 일을 사랑으로 행하라", ref: "1 Corinthians 16:14 · 고린도전서 16:14" },
  { en: "Be kind to one another, tenderhearted, forgiving one another.", ko: "서로 친절하게 하며 불쌍히 여기며 서로 용서하기를", ref: "Ephesians 4:32 · 에베소서 4:32" },
  { en: "Rejoice always, pray continually, give thanks in all circumstances.", ko: "항상 기뻐하라 쉬지 말고 기도하라 범사에 감사하라", ref: "1 Thessalonians 5:16-18 · 데살로니가전서 5:16-18" },
  { en: "This is the day the LORD has made; let us rejoice and be glad in it.", ko: "이 날은 여호와께서 정하신 것이라 이 날에 우리가 즐거워하고 기뻐하리로다", ref: "Psalm 118:24 · 시편 118:24" },
  { en: "A cheerful heart is good medicine.", ko: "마음의 즐거움은 양약이라도", ref: "Proverbs 17:22 · 잠언 17:22" },
  { en: "Act justly, love mercy, walk humbly with your God.", ko: "정의를 행하며 인자를 사랑하며 겸손하게 네 하나님과 함께 행하는 것", ref: "Micah 6:8 · 미가 6:8" },
  { en: "The fruit of the Spirit is love, joy, peace, patience.", ko: "성령의 열매는 사랑과 희락과 화평과 오래 참음이라", ref: "Galatians 5:22 · 갈라디아서 5:22" },
  { en: "For I know the plans I have for you, plans to give you hope and a future.", ko: "너희를 향한 나의 생각을 내가 아나니 평안이요 재앙이 아니니라 너희에게 미래와 희망을 주는 것이니라", ref: "Jeremiah 29:11 · 예레미야 29:11" },
  { en: "Be joyful in hope, patient in affliction, faithful in prayer.", ko: "소망 중에 즐거워하며 환난 중에 참으며 기도에 항상 힘쓰며", ref: "Romans 12:12 · 로마서 12:12" },
  { en: "The LORD will watch over your coming and going.", ko: "여호와께서 너의 출입을 지금부터 영원까지 지키시리로다", ref: "Psalm 121:8 · 시편 121:8" },
  { en: "Come to me, all you who are weary, and I will give you rest.", ko: "수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라", ref: "Matthew 11:28 · 마태복음 11:28" },
  { en: "God gave us a spirit not of fear but of power and love.", ko: "하나님이 우리에게 주신 것은 두려워하는 마음이 아니요 능력과 사랑과 절제하는 마음이니", ref: "2 Timothy 1:7 · 디모데후서 1:7" },
  { en: "Teach us to number our days, that we may gain a heart of wisdom.", ko: "우리에게 우리 날 계수함을 가르치사 지혜로운 마음을 얻게 하소서", ref: "Psalm 90:12 · 시편 90:12" },
  { en: "Great is Your faithfulness.", ko: "주의 성실하심이 크시도소이다", ref: "Lamentations 3:23 · 예레미야애가 3:23" },
  { en: "Put on love, which binds everything together in perfect harmony.", ko: "사랑을 더하라 이는 온전하게 매는 띠니라", ref: "Colossians 3:14 · 골로새서 3:14" },
  { en: "May the words of my mouth and the meditation of my heart be pleasing to you, LORD.", ko: "내 입의 말과 마음의 묵상이 주님 앞에 열납되기를 원하나이다", ref: "Psalm 19:14 · 시편 19:14" },
];

/* 오늘의 말씀 (날짜 인덱스로 고른 그날의 구절). 헤더와 사진 모드 캡션이 함께 씁니다. */
function todaysVerse() { return VERSES[daySerial(new Date()) % VERSES.length]; }

/* 출처 분리: ref는 "Ephesians 4:32 · 에베소서 4:32" 형식이라 영문/한글 출처를 나눠 각 구절 바로 뒤에 붙입니다. */
function verseRefs(v) { const p = v.ref.split(" · "); return { en: p[0], ko: p[1] || p[0] }; }

/* 말씀은 영어·한글을 10초마다 fade로 번갈아 보여줍니다 (헤더 구절과 사진 모드 캡션이 같은 박자) */
let versePhase = "en";
let verseTimer = null;
function verseHtml() {
  const v = todaysVerse();
  const refs = verseRefs(v);
  return versePhase === "en"
    ? `${escapeHtml(v.en)} <span class="verse-ref">(${escapeHtml(refs.en)})</span>`
    : `${escapeHtml(v.ko)} <span class="verse-ref">(${escapeHtml(refs.ko)})</span>`;
}
function renderVerse() {
  const en = document.querySelector("#verse-en");
  if (!en) return;
  en.innerHTML = verseHtml();
  if (!verseTimer) verseTimer = setInterval(flipVerse, 10000);
}
function flipVerse() {
  versePhase = versePhase === "en" ? "ko" : "en";
  const en = document.querySelector("#verse-en");
  if (en) {
    en.classList.add("verse-fade");
    setTimeout(() => { renderVerse(); en.classList.remove("verse-fade"); }, 450);
  }
  const cap = document.querySelector("#ss-caption");
  if (cap && ssActive) {
    cap.classList.add("verse-fade");
    setTimeout(() => { renderSsCaption(); cap.classList.remove("verse-fade"); }, 450);
  }
}

/* ---------- 기념일 카운터 (푸터 오른쪽 얇은 한 줄) ----------
   경과일은 해당 날짜를 1일째로 셉니다 (백일 방식). 날짜 계산은 현지 날짜 문자열 기준이라 자정에 renderAll이 다시 돌며 갱신됩니다. */
const FAMILY_DATES = { wedding: "2012-12-01", yerin: "2016-10-15", ian: "2020-09-16" };

function daysSinceCount(dateStr, todayStr) {
  const diff = Math.round((new Date(todayStr + "T12:00:00") - new Date(dateStr + "T12:00:00")) / 86400000);
  return diff + 1;
}
/* 부모 생일: 사진 모드(스크린세이버) 캡션에만 표시합니다 (보드 본문에는 넣지 않음). */
const PARENT_BIRTHDAYS = [
  { labelKey: "bdayDad", dateStr: "1982-10-13" },
  { labelKey: "bdayMom", dateStr: "1985-09-02" },
];
// "아빠 생일 10월 13일 · 엄마 생일 9월 2일" 한 줄. 30일 이내면 해당 항목에 D-day를 붙입니다.
function parentBdayLine(todayStr) {
  const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return PARENT_BIRTHDAYS.map(p => {
    const [, m, d] = p.dateStr.split("-").map(Number);
    const datePart = lang === "en" ? `${monthsEn[m - 1]} ${d}` : `${m}월 ${d}일`;
    const n = daysUntilAnniv(p.dateStr, todayStr);
    const dd = n <= 30 ? (n === 0 ? " D-Day" : ` D-${n}`) : "";
    return `${t(p.labelKey)} ${datePart}${dd}`;
  }).join(" · ");
}

// 다음 생일·기념일까지 남은 일수 (오늘이면 0)
function daysUntilAnniv(dateStr, todayStr) {
  const [, m, d] = dateStr.split("-").map(Number);
  const [ty, tm, td] = todayStr.split("-").map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  let cand = Date.UTC(ty, m - 1, d);
  if (cand < todayUtc) cand = Date.UTC(ty + 1, m - 1, d);
  return Math.round((cand - todayUtc) / 86400000);
}

function renderAnniv() {
  const el = document.querySelector("#anniv-line");
  if (!el) return;
  const { dateStr } = todayInfo();
  // 푸터 오른쪽 Day Counter: "숫자 (라벨)" 나열. 순서는 예린·예준·아빠·엄마·결혼기념일.
  const items = [
    [FAMILY_DATES.yerin, "dcYerin"],
    [FAMILY_DATES.ian, "dcIan"],
    [PARENT_BIRTHDAYS[0].dateStr, "dcDad"],
    [PARENT_BIRTHDAYS[1].dateStr, "dcMom"],
    [FAMILY_DATES.wedding, "dcWedding"],
  ];
  el.textContent = items.map(([ds, k]) => `${daysSinceCount(ds, dateStr).toLocaleString("en-US")} (${t(k)})`).join(", ");
}

/* 푸터 왼쪽 라이브 시계 (기기 현지 시간, 12시간제 + 대문자 AM/PM. 예: "07:01 AM")
   사진 모드의 큰 시계(#ss-clock)도 같은 시각을 보여줍니다. */
function renderClock() {
  const d = new Date();
  const h24 = d.getHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const text = `${pad2(h12)}:${pad2(d.getMinutes())} ${h24 < 12 ? "AM" : "PM"}`;
  const el = document.querySelector("#board-clock");
  if (el) el.textContent = text;
  const ss = document.querySelector("#ss-clock");
  if (ss) ss.textContent = text;
  // 날씨 제목 옆 오늘 날짜: month/day/yy (요일) 형식으로 통일 (2026-12-19)
  const wd = document.querySelector("#weather-date");
  if (wd) wd.textContent = fmtMDY(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getDay());
}

/* 오늘의 사진 (daily_photos): 자정 임포트가 채우는 그날 사진 한 세트.
   renderAll이 오늘 날짜 행을 읽어 여기에 둡니다. 테이블·행이 없거나 조회 실패면 null → 기존 내장 사진으로 동작합니다. */
let dailyPhotos = null;

/* 지갑 사진: 오늘의 사진(daily_photos)이 있으면 그 사진을, 없으면 js/photos.js의
   window.KID_PHOTOS에서 날짜 인덱스로 한 장을 고릅니다. 없으면 null. */
function kidPhotoSrc(key) {
  try {
    if (dailyPhotos && dailyPhotos[key]) return dailyPhotos[key];
    const all = (typeof window !== "undefined" && window.KID_PHOTOS) || null;
    const arr = all && Array.isArray(all[key]) ? all[key] : null;
    if (!arr || !arr.length) return null;
    return arr[daySerial(new Date()) % arr.length] || null;
  } catch { return null; }
}

/* ---------- 사진 모드: 5분간 조작이 없으면 전체화면 슬라이드쇼 ----------
   사진은 지갑 사진과 같은 앨범(예린·예준 번갈아 섞어 25장 전부)을 쓰되,
   슬라이드쇼에서는 원본을 줄인 큰 사진(js/photos-full-1~3.js)을 우선 쓰고, 지갑 사진은 360 크롭을 그대로 씁니다.
   건드리면 즉시 보드로 돌아오고, 부모 모드(PIN·패널)가 열려 있으면 넘어가지 않습니다.
   테스트용으로 window.FD_SLIDESHOW_IDLE_MS / FD_SLIDESHOW_PHOTO_MS로 시간을 줄일 수 있고,
   실서비스 기본값은 유휴 5분 · 사진당 40초입니다. */
const SS_IDLE_MS = (typeof window !== "undefined" && window.FD_SLIDESHOW_IDLE_MS) || 40 * 60 * 1000; // 40분 무조작 시 사진 모드 (2026-12-19 사용자 결정)
const SS_PHOTO_MS = (typeof window !== "undefined" && window.FD_SLIDESHOW_PHOTO_MS) || 25000;
let ssActive = false;
let ssIdleTimer = null;
let ssTickTimer = null;
let ssPhotos = [];
let ssIdx = 0;
let ssFrontIsA = true;

/* 슬라이드쇼용 앨범: 큰 사진(photos-full-1~3.js)이 모두 로드돼 합쳐져 있으면 그걸, 아니면 360 크롭을 씁니다. */
function slideshowAlbum() {
  try {
    const full = (typeof window !== "undefined" && window.KID_PHOTOS_FULL) || null;
    if (full && ((full.yerin || []).length || (full.ian || []).length)) return full;
  } catch { /* 폴백 아래 */ }
  return (typeof window !== "undefined" && window.KID_PHOTOS) || {};
}

/* 큰 사진(합계 약 12MB)은 GitHub 푸시 한도 때문에 3개 파일로 나눠져 있습니다 (js/photos-full-1~3.js).
   보드 부팅을 막지 않게 부팅 뒤에 3개를 모두 불러와 window.KID_PHOTOS_FULL로 합치고,
   하나라도 로드에 실패하면 합치지 않아 slideshowAlbum()이 기존 360 크롭으로 폴백합니다 (슬라이드쇼 전용). */
const FULL_PHOTO_FILES = ["js/photos-full-1.js?v=36", "js/photos-full-2.js?v=36", "js/photos-full-3.js?v=36"];
let fullPhotosRequested = false;
function ensureFullPhotos() {
  if (fullPhotosRequested || typeof document === "undefined") return;
  fullPhotosRequested = true;
  if (typeof window !== "undefined" && window.KID_PHOTOS_FULL) return;
  let settled = 0;
  let failed = false;
  const onSettled = ok => {
    if (!ok) failed = true;
    settled += 1;
    if (settled < FULL_PHOTO_FILES.length || failed) return;
    try {
      const parts = window.KID_PHOTOS_FULL_PARTS || [];
      const merged = { yerin: [], ian: [] };
      for (let i = 0; i < FULL_PHOTO_FILES.length; i++) {
        const p = parts[i];
        if (!p) return; // 조각이 하나라도 비면 합치지 않습니다 (폴백 유지)
        if (Array.isArray(p.yerin)) merged.yerin.push(...p.yerin);
        if (Array.isArray(p.ian)) merged.ian.push(...p.ian);
      }
      if (merged.yerin.length || merged.ian.length) window.KID_PHOTOS_FULL = merged;
    } catch { /* 폴백: 360 크롭 */ }
  };
  for (const src of FULL_PHOTO_FILES) {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => onSettled(true);
    s.onerror = () => onSettled(false);
    document.head.appendChild(s);
  }
}

/* 사진 모드 사진의 유일한 출처는 사진 저장소(갤러리 페이지와 같은 목록)입니다.
   뜰 때마다 숨김 목록까지 새로 읽어서, 갤러리에서 지운 사진은 사진 모드에서도 바로 빠집니다 (2026-12-19 사용자 지시). */
let allBucketPhotos = null;
async function ensureBucketPhotos(force) {
  if (allBucketPhotos && !force) return allBucketPhotos;
  try {
    let hidden = [];
    try { const hv = await store.getSetting("hidden_photos"); if (hv) hidden = JSON.parse(hv); } catch { /* 숨김 목록이 없어도 진행 */ }
    const urls = await store.listBucketPhotos();
    allBucketPhotos = (urls || []).filter(u => !hidden.some(h => u.endsWith("/" + h)));
  } catch { if (!allBucketPhotos) allBucketPhotos = []; }
  return allBucketPhotos;
}

function slideshowPhotos() {
  try {
    // 저장소의 모든 사진(숨김 제외)을 무작위 순서로 전부 씁니다. 오늘 사진·내장 사진은 섞지 않습니다.
    const out = Array.isArray(allBucketPhotos) ? allBucketPhotos.slice() : [];
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = out[i]; out[i] = out[j]; out[j] = tmp; }
    return out;
  } catch { return []; }
}

function parentUiOpen() {
  const pp = document.querySelector("#parent-panel");
  const pin = document.querySelector("#pin-panel");
  const km = document.querySelector("#kidmsg-backdrop");
  return !!parentUnlocked || !!(pp && !pp.hidden) || !!(pin && !pin.hidden) || !!(km && !km.hidden);
}

function ssShow(nextIdx) {
  const a = document.querySelector("#ss-img-a");
  const b = document.querySelector("#ss-img-b");
  if (!a || !b || !ssPhotos.length) return;
  ssIdx = ((nextIdx % ssPhotos.length) + ssPhotos.length) % ssPhotos.length;
  const front = ssFrontIsA ? a : b;
  const back = ssFrontIsA ? b : a;
  back.src = ssPhotos[ssIdx];
  back.classList.add("is-on");
  front.classList.remove("is-on");
  ssFrontIsA = !ssFrontIsA;
}

/* 사진 모드 캡션: 그날 날짜와 오늘의 말씀을 사진 위에 작게 얹습니다 (사진 모드에 들어갈 때 채움). */
function renderSsCaption() {
  // 날짜는 왼쪽 맨 위 고정 (시계와 같은 크기, 요일은 다음 줄). 말씀 교대와 함께 움직이지 않게 별도 요소에 둡니다.
  const dateEl = document.querySelector("#ss-date");
  if (dateEl) {
    const now = nowInTZ(CFG.TIMEZONE);
    const days = lang === "en"
      ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
      : ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
    const dowKo = ["일", "월", "화", "수", "목", "금", "토"][now.getDay()];
    const dowEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][now.getDay()];
    // 사진 모드 날짜만: 요일은 괄호 없이 날짜 아래 줄에 "토 · Sat"로, 크기는 날짜·시계와 같게 (사용자 지시 2026-12-19 밤)
    dateEl.innerHTML = `<div>${now.getMonth() + 1}/${now.getDate()}/${String(now.getFullYear()).slice(2)}</div><div>${escapeHtml(dowKo)} · ${escapeHtml(dowEn)}</div>`;
  }
  // 말씀은 왼쪽 맨 아래 박스에 (한·영 교대)
  const cap = document.querySelector("#ss-caption");
  if (!cap) return;
  const v = todaysVerse();
  const refs = verseRefs(v);
  const versePart = versePhase === "en"
    ? `${escapeHtml(v.en)} <span class="ss-ref">(${escapeHtml(refs.en)})</span>`
    : `${escapeHtml(v.ko)} <span class="ss-ref">(${escapeHtml(refs.ko)})</span>`;
  cap.innerHTML = `<div class="ss-verse">${versePart}</div>`;
  fitSsVerse(cap);
}

/* 사진 모드 말씀: 최대 두 줄, 긴 구절은 글자를 줄여서라도 두 줄 안에 넣고
   구절 출처(reference)가 혼자 줄에 떨어지지 않게 합니다 (사용자 지시 2026-12-19 밤) */
function fitSsVerse(cap) {
  requestAnimationFrame(() => {
    const verse = cap && cap.querySelector(".ss-verse");
    if (!verse) return;
    verse.style.fontSize = "";
    const ref = verse.querySelector(".ss-ref");
    let size = parseFloat(getComputedStyle(verse).fontSize) || 32;
    const state = () => {
      const lh = parseFloat(getComputedStyle(verse).lineHeight) || size * 1.45;
      const lines = Math.round(verse.scrollHeight / lh);
      const refAlone = ref ? ref.offsetTop >= (lines - 1) * lh + 2 : false;
      return { lines, refAlone };
    };
    let guard = 0;
    let s = state();
    while ((s.lines > 2 || s.refAlone) && size > 15 && guard++ < 24) {
      size -= 1;
      verse.style.fontSize = size + "px";
      s = state();
    }
  });
}

async function enterSlideshow() {
  if (ssActive || document.hidden) return;
  if (parentUiOpen()) { resetIdleTimer(); return; } // 부모 모드 중에는 넘어가지 않고 타이머만 다시 겁니다
  if (typeof anyTimerRunning === "function" && anyTimerRunning()) { resetIdleTimer(); return; } // 연습 타이머가 도는 중에는 사진을 덮지 않습니다
  await ensureBucketPhotos(true); // 뜰 때마다 저장소 목록과 숨김 목록을 새로 읽습니다
  if (ssActive || document.hidden || parentUiOpen()) { resetIdleTimer(); return; }
  ssPhotos = slideshowPhotos();
  const el = document.querySelector("#slideshow");
  if (!ssPhotos.length || !el) { resetIdleTimer(); return; }
  renderSsCaption();
  const a = document.querySelector("#ss-img-a");
  const b = document.querySelector("#ss-img-b");
  ssIdx = Math.floor(Math.random() * ssPhotos.length); // 매번 무작위 사진부터 시작합니다
  ssFrontIsA = true;
  if (a) { a.src = ssPhotos[ssIdx]; a.classList.add("is-on"); }
  if (b) { b.removeAttribute("src"); b.classList.remove("is-on"); }
  ssActive = true;
  el.hidden = false;
  el.setAttribute("aria-hidden", "false");
  if (ssIdleTimer) { clearTimeout(ssIdleTimer); ssIdleTimer = null; }
  ssTickTimer = setInterval(() => ssShow(ssIdx + 1), SS_PHOTO_MS);
}

function exitSlideshow() {
  if (!ssActive) return;
  ssActive = false;
  if (ssTickTimer) { clearInterval(ssTickTimer); ssTickTimer = null; }
  const el = document.querySelector("#slideshow");
  if (el) { el.hidden = true; el.setAttribute("aria-hidden", "true"); }
}

function resetIdleTimer() {
  if (ssIdleTimer) clearTimeout(ssIdleTimer);
  ssIdleTimer = setTimeout(enterSlideshow, SS_IDLE_MS);
}

function onUserActivity() {
  if (ssActive) exitSlideshow();
  resetIdleTimer();
}

/* 픽셀 이동: 5분마다 화면 전체를 2px 범위에서 천천히 돌려가며 옮깁니다 (잔상 방지, 2026-12-19) */
let pxShiftIdx = 0;
function pixelShiftTick() {
  const steps = [[0, 0], [2, 0], [2, 2], [0, 2]];
  pxShiftIdx = (pxShiftIdx + 1) % steps.length;
  const [x, y] = steps[pxShiftIdx];
  document.documentElement.style.setProperty("--pxs", x + "px");
  document.documentElement.style.setProperty("--pys", y + "px");
  if (typeof placeRails === "function") placeRails();
}
setInterval(pixelShiftTick, 5 * 60 * 1000);

function initSlideshow() {
  for (const ev of ["pointerdown", "touchstart", "keydown", "wheel"]) {
    document.addEventListener(ev, onUserActivity, { passive: true });
  }
  // 비밀 버튼: 왼쪽 아래 시계(푸터)를 누르면 사진 모드를 바로 시작합니다 (2026-12-19)
  const clockEl = document.querySelector("#board-clock");
  if (clockEl) clockEl.addEventListener("click", () => { enterSlideshow(); });
  resetIdleTimer();
}

const I18N = {
  ko: {
    parentMode: "부모 모드", parentExit: "부모 모드 나가기", weatherSummary: "날씨", todayMenu: "오늘 저녁 메뉴",
    menuEmpty: "아직 오늘 저녁 메뉴가 없어요. 부모 모드에서 올려주세요.",
    todaySchedule: "오늘 일정",
    scheduleEmpty: "오늘은 일정이 없어요.",
    upcomingTitle: "다가오는 일정",
    todayTasks: "오늘 할 일 · 공부",
    quickInput: "한 줄 입력", catMenu: "오늘 저녁 메뉴", catYerin: "예린 할 일", catIan: "예준 할 일",
    easy: "쉬움", normal: "보통", hard: "어려움", checkOnly: "체크만", pts: "점",
    inputPh: "한 줄로 입력하세요", inputPhMenu: "한 줄로 입력하세요 - 여러 메뉴는 쉼표로 나누어 주세요", post: "올리기", parentPanel: "부모 모드",
    pendingTitle: "승인 대기", pendingEmpty: "승인 대기가 없어요.",
    payoutTitle: "금요일 정산", bonus: "보너스", historyTitle: "최근 지급 기록",
    moodTitle: "지금 기분", moodParentTitle: "아이들 기분", descMood: "아이들이 자기 지갑에서 고른 오늘 기분과 최근 7일 기록이에요.", moodTodayTrail: "오늘 바뀐 기분",
    wallet: "지갑", cashValue: "현금 가치", weekEarned: "이번 주 적립", weekEarnedKid: "이번주",
    approve: "승인", reject: "반려", payDone: "지급 완료로 기록",
    stateTodo: "To Do", statePending: "Waiting for approval · Tap to cancel", stateDone: "완료 ✓", pendingToast: "부모님 승인 대기 중이에요", pendingPill: "승인 대기", metaTalk: "메타랑 얘기하기", metaTalkHint: "대시보드를 고치고 싶을 때 눌러주세요. Muse가 열리면 전화 버튼으로 말로 얘기할 수 있어요.", pendingCanceled: "승인 대기를 취소했어요", saveFailed: "저장에 실패했어요. 다시 눌러주세요.",
    checkAriaTodo: "다 했어요", checkAriaPending: "엄마·아빠 확인 취소", checkAriaDone: "완료",
    posted: "올렸어요!", needUnlock: "이 기기에서는 입력이 잠겨 있어요. (주소의 토큰 확인)",
    demoBanner: "데모 모드: 이 기기에만 저장됩니다. (Supabase 미설정)",
    pinPrompt: "부모 PIN을 입력하세요", pinWrong: "PIN이 틀렸어요.",
    summaryMenu: "오늘 저녁 메뉴: {n}개", summaryTasks: "할 일 완료 {done}/{total}", lunchNext: "다음 급식",
    summaryPending: "승인 대기 중: {n}개",
    today: "오늘", tomorrow: "내일", daysLeft: "일 남음", daysAgo: "일 지남",
    noSchedule: "오늘은 일과표가 없어요.", balance: "잔고",
    edit: "편집", save: "저장", cancel: "취소",
    editTitlePh: "제목", editTimePh: "시간 (예: 3:30)", editPtsLabel: "점수",
    editAnytime: "오늘 항목의 ✎를 누르면 제목·시간·점수·타이머를 오늘만 바꿀 수 있어요.",
    descPending: "아이가 다 했다고 누른 항목이에요. 확인하고 승인하면 포인트가 쌓여요.",
    descPayout: "모인 포인트를 현금으로 바꿔주는 곳이에요. 10점 = $1, 100점이면 $12예요. 지급하고 나면 '지급 완료로 기록'을 눌러주세요.",
    descHistory: "현금으로 바꿔준 기록이에요.",
    descQuickInput: "오늘 저녁 메뉴나 오늘만 할 일을 한 줄로 올리는 곳이에요. 내일은 원래 일과표로 돌아가요.",
    menuMgmtTitle: "오늘 저녁 메뉴 관리",
    descMenuMgmt: "오늘 올린 메뉴를 지우는 곳이에요. 메뉴를 바꾸려면 여기서 지운 뒤, 위 한 줄 입력에서 새 메뉴를 올리세요.",
    menuMgmtEmpty: "오늘 등록된 메뉴가 없어요.", delMenu: "삭제", confirmDeleteQ: "정말 지울까요?",
    descAdj: "보너스를 주거나 잘못 쌓인 포인트를 바로잡는 곳이에요. 사유를 적으면 아이 화면에도 그대로 보여요.",
    descAdjHistory: "부모가 더하거나 뺀 내역이에요.",
    adjTitle: "부모 조정", adjHistoryTitle: "최근 조정 기록",
    schedMgmtTitle: "일과표 관리",
    descSchedMgmt: "요일별 기본 일과표를 고치는 곳이에요. 점수·타이머를 바꾸면 오늘 이미 나온 같은 항목(아직 안 한 것만)에도 바로 적용되고, 다른 요일에도 그대로 이어져요.",
    adjPlus: "보너스 +", adjMinus: "차감 −", adjReasonPh: "사유를 꼭 적어주세요",
    adjApply: "적용", adjEmpty: "조정 기록이 없어요.", adjLabel: "부모 조정",
    adjNeedReason: "사유를 입력하세요.", adjNeedPoints: "점수를 입력하세요.",
    adjOverBalance: "잔액보다 많이 차감할 수 없어요.", adjApplied: "조정했어요!",
    parentsNoteTitle: "가족 대화창",
    descParentsNote: "아이들 화면 위쪽에 뜨는 가족 대화창이에요. 아빠·엄마 각각 가장 최근에 쓴 것만 보여요.",
    noteDad: "아빠", noteMom: "엄마",
    notePh: "아이들에게 전할 한마디를 적어주세요", noteSave: "저장", noteSaved: "저장했어요!",
    noteDelete: "지우기", noteEmpty: "아직 쓴 코멘트가 없어요.", noteNeedText: "내용을 입력하세요.",
    noteLoadFail: "가족 대화창을 불러오지 못했어요. (테이블 준비 중)",
    listTitle: "장보기 · 준비물", listShopping: "장보기", listPrep: "준비물",
    sideTomorrow: "내일", sideYesterday: "어제", sideTmrEvents: "내일 일정", tmrNoEvents: "일정 없음", yMissedEmpty: "어제 놓친 일이 없어요 ✓",
    listEmpty: "비어 있어요", listLoadFail: "리스트를 불러오지 못했어요. (테이블 준비 중)",
    listMgmtTitle: "장보기·준비물 리스트 관리",
    descListMgmt: "보드의 장보기·준비물 리스트에 항목을 넣고 지우는 곳이에요. 체크는 보드에서 온 가족이 바로 할 수 있어요.",
    listAddPh: "리스트에 넣을 것을 적어주세요", listAdded: "리스트에 넣었어요!", listNeedText: "내용을 입력하세요.",
    kidMsgTitle: "아이들 한마디", kidMsgWrite: "한마디 쓰기",
    kidMsgPh: "부모님께 하고 싶은 말을 적어주세요", kidMsgSave: "올리기",
    kidMsgNeedText: "내용을 입력하세요.", kidMsgSaved: "올렸어요!", kidMsgLeft: "{n}자 남음",
    krBookNeedNote: "읽은 책 내용을 벽 화이트보드에 한 줄로 써주세요", krBookWithDad: "아빠랑 같이 읽은 책만 체크해요",
    kidMsgEmpty: "아직 아이들 한마디가 없어요.", kidMsgLoadFail: "아이들 한마디를 불러오지 못했어요. (테이블 준비 중)",
    checkAriaUndo: "완료 취소", doneCanceled: "완료를 취소했어요",
    allDay: "종일",
    balanceTitle: "오늘 점수 균형",
    descBalance: "오늘 할 일을 전부 했을 때 받는 점수를 비교해요. 부족한 아이에게는 그 아이 일과표에서 오늘 빠진 공부·연습을 골라 추천해요.",
    balAllDone: "전부 하면", balDiff: "차이", balBalanced: "오늘은 두 아이가 전부 하면 같은 점수예요!",
    balRecommend: "{name}에게 추천", balAdd: "오늘에 추가", balAddAll: "추천 전부 추가", balNoCand: "오늘 일과표에서 추가할 만한 항목이 없어요.",
    balWeek: "이번 주 일과표 기준 주간 총 가능",
    evRecTitle: "오늘 일정에서 할 일 추천", evAddTo: "{name}에 추가",
    wxAlertRain: "오늘 비 · 우산 챙기기", wxAlertSnow: "오늘 눈 · 따뜻하게 입기", wxAlertCold: "오늘 추워요 · 겉옷 단단히",
    wxClothHot: "반팔 날씨", wxClothMild: "긴팔 날씨", wxClothJacket: "자켓 날씨", wxClothPadding: "패딩 날씨", wxClothFreezing: "한파 · 두꺼운 패딩",
    wxTmrwRain: "내일 비 · 우산 미리 챙기기", wxTmrwSnow: "내일 눈 · 따뜻하게 입기", wxTmrwCold: "내일 추워요 · 겉옷 단단히",
    fridayPayout: "오늘은 금요일 정산 날이에요!",
    tmrwTitle: "내일", tmrwUnit: "개", tmrwNone: "내일은 일과표가 없어요",
    allDoneToday: "오늘 할 일 전부 완료!", streakDays: "{n}일 연속 전부 완료",
    annivYerin: "예린 태어난 지 {n}일", annivIan: "예준 태어난 지 {n}일", annivWedding: "결혼한 지 {n}일",
    dcYerin: "예린", dcIan: "예준", dcDad: "아빠", dcMom: "엄마", dcWedding: "결혼기념일",
    musicBtn: "공부 음악", musicLogin: "로그인", musicSettingsTitle: "공부 음악 플레이리스트", musicSettingsDesc: "내 유튜브 플레이리스트 링크를 넣으면 위쪽 ⏯ 버튼이 그 목록을 틀어요. 비워 두면 기본 찬송 연주 목록이 재생돼요. 공개·미등록 플레이리스트만 돼요. 플레이어 창의 로그인 버튼으로 유튜브에 로그인하면 프리미엄이 적용될 수 있어요.",
    musicSave: "저장", musicReset: "기본 목록으로", musicSaved: "저장했어요. ⏯ 버튼을 누르면 이 목록이 재생돼요.", musicResetDone: "기본 찬송 목록으로 되돌렸어요.",
    musicNeedLink: "플레이리스트 링크를 넣어 주세요.", musicBadLink: "링크에서 플레이리스트를 찾지 못했어요. 유튜브 플레이리스트 링크를 넣어 주세요.", musicSaveFail: "저장에 실패했어요. 잠시 뒤 다시 해 주세요.", musicLoadFail: "유튜브를 불러오지 못했어요. 인터넷을 확인해 주세요.",
    bdayYerin: "예린 생일", bdayIan: "예준 생일", weddingAnniv: "결혼기념일",
    bdayDad: "아빠 생일", bdayMom: "엄마 생일",
    dayEventMgmtTitle: "오늘 일정 관리",
    descDayEventMgmt: "오늘 일정을 직접 넣는 곳이에요. 넣으면 보드의 오늘 일정에 바로 보여요. 잘못 넣은 일정은 아래에서 지울 수 있어요.",
    dayEventTitlePh: "일정 제목 (예: KidStrong 메이크업)", dayEventTimePh: "시간 (예: 6:15-7:15 PM)",
    dayEventEmpty: "오늘 등록된 일정이 없어요.", dayEventAdded: "일정을 넣었어요!", dayEventNeedTitle: "일정 제목을 입력하세요.",
    voiceAdd: "음성으로 추가", voiceHeard: "들은 말", voiceSave: "이대로 추가", voiceListening: "듣고 있어요… 말씀하세요", voiceUnsupported: "이 기기·브라우저에서는 음성 입력이 안 돼요.", voiceFailed: "잘 못 들었어요. 다시 해보세요.", voiceAllDay: "종일", voiceCmdTitle: "말로 추가", voiceCmdTask: "할 일", voiceCmdMenu: "오늘 저녁 메뉴", voiceCmdEvent: "일정", voiceCmdAdded: "추가했어요", voiceCmdPickChild: "어느 아이 건지 골라주세요",
    noticeTitle: "안내문 사진으로 일정 넣기",
    noticeDesc: "사진을 고르면 글자를 읽어 날짜·제목을 뽑아 드려요. 사진은 저장되지 않아요.",
    noticeReading: "글자를 읽는 중이에요… {n}%", noticeFail: "읽기에 실패했어요. 직접 입력해 주세요.",
    noticeFound: "후보 {n}개를 찾았어요. 확인하고 넣어주세요.", noticeSaved: "넣었어요!",
    noticeAddAll: "전부 넣기", noticeAdd: "넣기", noticeRemove: "지우기",
    noticeDestEvent: "일정", noticeDestPrep: "준비물",
    noticeTimePh: "시간 (예: 3:00 PM)", noticeTitlePh: "제목",
    dadArrival: "아빠 도착",
    descDadArrival: "아빠가 오늘 몇 시쯤 도착하는지 적는 곳이에요. 보드의 오늘 일정 맨 아래에 크게 보여요. 매일 그날 것만 따로 정해요.",
    dadArrivalSaved: "도착 시간을 저장했어요!", dadArrivalCleared: "도착 시간을 지웠어요.",
    dadArrivalNeedTime: "도착 시간을 골라주세요.", dadArrivalClear: "지우기",
    todayMgmtTitle: "오늘 할 일 관리",
    descTodayMgmt: "오늘 할 일을 여기서 바로 고치고 지우는 곳이에요. 폰에서도 패널 안에서 수정·삭제가 돼요. 다 한(완료) 항목은 보호하려고 버튼이 없어요.",
    todayMgmtEmpty: "오늘 할 일이 없어요.",
    editMinLabel: "타이머(분)", timerUnit: "분",
    timerDone: "⏰ {title} 시간이 다 됐어요! 다 했으면 체크를 눌러주세요.",
    timerFinished: "시간 끝!", timerStop: "Stop", timerStartLabel: "타이머 시작", timerRunningLabel: "타이머 진행 중",
    timerPause: "Pause", timerResume: "Resume", timerReset: "Reset", timerPausedWord: "일시정지", timerLeftWord: "남은 시간", bannerDone: "다 했어요",
    bannerResetAsk: "정말 처음부터 다시 시작할까요?", bannerResetYes: "네, 리셋", bannerResetNo: "취소",
    bannerStopAsk: "타이머를 끌까요?", bannerStopYes: "네, 끄기",
    timerTotalDone: "⏱ {title} 총 {min}분 했어요!", timerTotalRunning: "총 {min}분째", weekGoalWord: "이번주 목표",
    editTimerReqLabel: "타이머 시간 확인", timerReqShort: "시간 확인", timerStartWord: "Start",
    timerNeedStart: "타이머를 먼저 시작해주세요.", timerNotYet: "아직 시간이 안 됐어요. 타이머 시간이 끝나야 체크할 수 있어요.",
    timerOneOnly: "⏱ {title} 타이머가 돌고 있어요. 그걸 먼저 끝내요. 한 번에 하나만 켤 수 있어요.",
    timerLockedHint: "타이머 시간이 끝나야 체크할 수 있어요",
    timerReportStart: "시작", timerReportEnd: "마침",
    propagatedDays: "다른 날에도 적용했어요", propagatedToday: "오늘 항목에도 적용했어요",
    dustAlertBad: "오늘 미세먼지 나쁨 · 마스크 챙기기",
  },
  en: {
    parentMode: "Parent Mode", parentExit: "Exit Parent Mode", weatherSummary: "Weather", todayMenu: "Dinner Menu",
    menuEmpty: "No dinner menu yet today. Add it in Parent Mode.",
    todaySchedule: "Today's Schedule",
    scheduleEmpty: "No schedule today.",
    upcomingTitle: "Coming Up",
    todayTasks: "Today's Tasks · Study",
    quickInput: "One-Line Input", catMenu: "Dinner Menu", catYerin: "Ye-rin's Task", catIan: "Ian's Task",
    easy: "Easy", normal: "Normal", hard: "Hard", checkOnly: "Check only", pts: "pts",
    inputPh: "Type one line", inputPhMenu: "Type one line - separate multiple dishes with commas", post: "Post", parentPanel: "Parent Mode",
    pendingTitle: "Waiting for Approval", pendingEmpty: "Nothing waiting.",
    payoutTitle: "Friday Payout", bonus: "bonus", historyTitle: "Recent Payouts",
    moodTitle: "Right now I feel", moodParentTitle: "Kids' Moods", descMood: "The mood each child picked today, with the last 7 days.", moodTodayTrail: "Changed today",
    wallet: "Wallet · 지갑", cashValue: "Cash value · 현금 가치", weekEarned: "Earned this week", weekEarnedKid: "This week",
    approve: "Approve", reject: "Reject", payDone: "Record as Paid",
    stateTodo: "To Do · 할 일", statePending: "Waiting for Mom or Dad's approval (tap to cancel)", stateDone: "Done ✓ · 완료", pendingToast: "Waiting for Mom or Dad's approval", pendingPill: "Waiting", metaTalk: "Talk to Meta", metaTalkHint: "Tap when you want to change the dashboard. In Muse, use the phone button to talk by voice.", pendingCanceled: "Approval canceled", saveFailed: "Save failed. Please tap again.",
    checkAriaTodo: "Mark done", checkAriaPending: "Cancel waiting", checkAriaDone: "Done",
    posted: "Posted!", needUnlock: "Input is locked on this device. (Check the link token.)",
    demoBanner: "Demo mode: saved on this device only. (Supabase not configured)",
    pinPrompt: "Enter parent PIN", pinWrong: "Wrong PIN.",
    summaryMenu: "Menu today: {n} · 오늘 저녁 메뉴", summaryTasks: "Tasks {done}/{total} done · 할 일 완료", lunchNext: "Next school lunch",
    summaryPending: "Waiting for Mom or Dad's approval: {n}",
    today: "Today", tomorrow: "Tomorrow", daysLeft: "days left", daysAgo: "days ago",
    noSchedule: "No schedule today.", balance: "Balance",
    edit: "Edit", save: "Save", cancel: "Cancel",
    editTitlePh: "Title", editTimePh: "Time (e.g. 3:30)", editPtsLabel: "Points",
    editAnytime: "Tap ✎ on today's item to change its title, time, or points for today only.",
    descPending: "Items your child tapped as done. Approve after checking, and the points are added.",
    descPayout: "Where saved points turn into cash. 10 pts = $1, 100 pts = $12. After paying, tap 'Record as Paid'.",
    descHistory: "Record of cash payouts.",
    descQuickInput: "Post today's menu or a one-day-only task in one line. Tomorrow the regular schedule returns.",
    menuMgmtTitle: "Today's Dinner Menu",
    descMenuMgmt: "Delete today's menu items here. To change the menu, delete it here, then post a new one in the one-line input above.",
    menuMgmtEmpty: "No menu posted for today.", delMenu: "Delete", confirmDeleteQ: "Really delete this?",
    descAdj: "Give a bonus or fix points added by mistake. The reason you write shows on your child's screen too.",
    descAdjHistory: "Points parents added or took away.",
    adjTitle: "Parent Adjustment", adjHistoryTitle: "Recent Adjustments",
    schedMgmtTitle: "Schedule Manager",
    descSchedMgmt: "Edit the base weekday schedules here. Changing points or the timer also updates today's matching item (only if not done yet) and carries to other days.",
    adjPlus: "Bonus +", adjMinus: "Deduct −", adjReasonPh: "Reason (required)",
    adjApply: "Apply", adjEmpty: "No adjustments yet.", adjLabel: "Parent adjustment · 부모 조정",
    adjNeedReason: "Please enter a reason.", adjNeedPoints: "Please enter points.",
    adjOverBalance: "Cannot deduct more than the balance.", adjApplied: "Adjusted!",
    parentsNoteTitle: "Family Chat",
    descParentsNote: "The family chat shown at the top of the kids' screen. Only the latest note from each parent is shown.",
    noteDad: "Dad", noteMom: "Mom",
    notePh: "Write a note for the kids", noteSave: "Save", noteSaved: "Saved!",
    noteDelete: "Delete", noteEmpty: "No notes yet.", noteNeedText: "Please write something first.",
    noteLoadFail: "Could not load parents' notes. (Table not ready)",
    listTitle: "Shopping · Prep List", listShopping: "Shopping", listPrep: "Prep",
    sideTomorrow: "Tomorrow", sideYesterday: "Yesterday", sideTmrEvents: "Tomorrow's schedule", tmrNoEvents: "No events", yMissedEmpty: "Nothing missed yesterday ✓",
    listEmpty: "Empty", listLoadFail: "Could not load the list. (Table not ready)",
    listMgmtTitle: "Shopping · Prep List",
    descListMgmt: "Add or delete items on the board's shopping and prep list. Anyone can check items off right on the board.",
    listAddPh: "Type what to add to the list", listAdded: "Added to the list!", listNeedText: "Please write something first.",
    kidMsgTitle: "Kids' Messages", kidMsgWrite: "Write a message",
    kidMsgPh: "Write a message for Mom and Dad", kidMsgSave: "Post",
    kidMsgNeedText: "Please write something first.", kidMsgSaved: "Posted!", kidMsgLeft: "{n} left",
    krBookNeedNote: "Write a one-line note about the book on the whiteboard", krBookWithDad: "Only check this after reading with Dad",
    kidMsgEmpty: "No kids' messages yet.", kidMsgLoadFail: "Could not load kids' messages. (Table not ready)",
    checkAriaUndo: "Undo done", doneCanceled: "Marked as not done",
    allDay: "All day",
    balanceTitle: "Today's Points Balance",
    descBalance: "Compare what each child can earn by finishing everything today. For the child with less, we suggest study/practice items from their schedule that are missing today.",
    balAllDone: "If all done", balDiff: "Difference", balBalanced: "Both children can earn the same points today!",
    balRecommend: "Suggested for {name}", balAdd: "Add for today", balAddAll: "Add all suggestions", balNoCand: "No schedule items left to add today.",
    balWeek: "Weekly total possible from this week's schedules",
    evRecTitle: "Suggested tasks from today's schedule", evAddTo: "Add to {name}",
    wxAlertRain: "Rain today · Take an umbrella", wxAlertSnow: "Snow today · Dress warm", wxAlertCold: "Cold today · Bundle up",
    wxClothHot: "T-shirt weather", wxClothMild: "Long-sleeve weather", wxClothJacket: "Jacket weather", wxClothPadding: "Warm coat weather", wxClothFreezing: "Freezing · Heavy coat",
    wxTmrwRain: "Rain tomorrow · Umbrella ready", wxTmrwSnow: "Snow tomorrow · Dress warm", wxTmrwCold: "Cold tomorrow · Bundle up",
    fridayPayout: "It's Friday payout day!",
    tmrwTitle: "Tomorrow", tmrwUnit: "", tmrwNone: "No schedule tomorrow",
    allDoneToday: "All of today's tasks are done!", streakDays: "All done {n} days in a row",
    annivYerin: "Ye-rin day {n}", annivIan: "Ian day {n}", annivWedding: "Married day {n}",
    dcYerin: "Ye-rin", dcIan: "Ian", dcDad: "Dad", dcMom: "Mom", dcWedding: "Wedding anniversary",
    musicBtn: "Study Music", musicLogin: "Sign in", musicSettingsTitle: "Study Music Playlist", musicSettingsDesc: "Paste your YouTube playlist link and the ⏯ button up top will play it. Leave it empty to use the default hymn list. Public or unlisted playlists only. Signing in to YouTube with the player's login button may apply your Premium.",
    musicSave: "Save", musicReset: "Use default list", musicSaved: "Saved. The ⏯ button will now play this playlist.", musicResetDone: "Back to the default hymn list.",
    musicNeedLink: "Please paste a playlist link.", musicBadLink: "No playlist found in that link. Please paste a YouTube playlist link.", musicSaveFail: "Saving failed. Please try again in a moment.", musicLoadFail: "Could not load YouTube. Please check the internet connection.",
    bdayYerin: "Ye-rin's birthday", bdayIan: "Ian's birthday", weddingAnniv: "Wedding anniversary",
    bdayDad: "Dad's birthday", bdayMom: "Mom's birthday",
    dayEventMgmtTitle: "Today's Schedule",
    descDayEventMgmt: "Add today's schedule items directly here. They show on the board right away. Delete mistakes below.",
    dayEventTitlePh: "Event title (e.g. KidStrong makeup)", dayEventTimePh: "Time (e.g. 6:15-7:15 PM)",
    dayEventEmpty: "No schedule items for today.", dayEventAdded: "Schedule added!", dayEventNeedTitle: "Please enter a title.",
    voiceAdd: "Add by voice", voiceHeard: "Heard", voiceSave: "Add it", voiceListening: "Listening… please speak", voiceUnsupported: "Voice input isn't available on this device or browser.", voiceFailed: "Didn't catch that. Please try again.", voiceAllDay: "All day", voiceCmdTitle: "Add by voice", voiceCmdTask: "Task", voiceCmdMenu: "Tonight's menu", voiceCmdEvent: "Event", voiceCmdAdded: "Added", voiceCmdPickChild: "Please pick a child",
    noticeTitle: "Add from a notice photo",
    noticeDesc: "Pick a photo and the app reads its text to pull out dates and titles. The photo itself is never saved.",
    noticeReading: "Reading the photo… {n}%", noticeFail: "Couldn't read that photo. Please type it in instead.",
    noticeFound: "Found {n} item(s). Check them, then tap Add.", noticeSaved: "Added!",
    noticeAddAll: "Add all", noticeAdd: "Add", noticeRemove: "Remove",
    noticeDestEvent: "Schedule", noticeDestPrep: "Prep list",
    noticeTimePh: "Time (e.g. 3:00 PM)", noticeTitlePh: "Title",
    dadArrival: "Dad Arrives",
    descDadArrival: "Set what time Dad gets home today. It shows big at the bottom of today's schedule on the board. Set it fresh each day.",
    dadArrivalSaved: "Arrival time saved!", dadArrivalCleared: "Arrival time cleared.",
    dadArrivalNeedTime: "Please pick an arrival time.", dadArrivalClear: "Clear",
    todayMgmtTitle: "Today's Tasks",
    descTodayMgmt: "Edit or delete today's tasks right here. On a phone this works inside the panel too. Finished (done) items have no buttons, to protect them.",
    todayMgmtEmpty: "No tasks today.",
    editMinLabel: "Timer (min)", timerUnit: " min",
    timerDone: "⏰ Time's up for {title}! Tap the check when you're done.",
    timerFinished: "Time's up!", timerStop: "Stop", timerStartLabel: "Start timer", timerRunningLabel: "Timer running",
    timerPause: "Pause", timerResume: "Resume", timerReset: "Reset", timerPausedWord: "Paused", timerLeftWord: "left", bannerDone: "All done",
    bannerResetAsk: "Really start over from the beginning?", bannerResetYes: "Yes, reset", bannerResetNo: "Cancel",
    bannerStopAsk: "Turn off the timer?", bannerStopYes: "Yes, turn off",
    timerTotalDone: "⏱ {title}: {min} minutes total!", timerTotalRunning: "{min} min total", weekGoalWord: "Week goal",
    editTimerReqLabel: "Timer check required", timerReqShort: "check req.", timerStartWord: "Start",
    timerNeedStart: "Please start the timer first.", timerNotYet: "Not yet. You can check when the timer finishes.",
    timerOneOnly: "The {title} timer is already going. Finish that one first. Only one timer at a time.",
    timerLockedHint: "You can check when the timer finishes",
    timerReportStart: "started", timerReportEnd: "finished",
    propagatedDays: "Applied to other days too", propagatedToday: "Applied to today's item too",
    dustAlertBad: "Poor air today · Wear a mask",
  },
};

/* ---------- 순수 함수 ---------- */

// 10점=$1, 100점=$12 (100점마다 +$2 보너스)
function pointsToCash(points) {
  const p = Math.max(0, Math.floor(points || 0));
  const hundreds = Math.floor(p / 100);
  const rest = p % 100;
  const base = p * 0.1;
  const bonus = hundreds * 2;
  return { base, bonus, total: hundreds * 12 + rest * 0.1 };
}

// seed.sql 의 weekday_schedules INSERT 튜플을 파싱 (데모 모드 시드용)
function parseSeedSql(sql) {
  const rows = [];
  const re = /\('(\w+)',\s*(\d+),\s*'([^']*)',\s*'([^']*)',\s*'(\w+)',\s*(\d+),\s*(\d+)\)/g;
  let m;
  while ((m = re.exec(sql)) !== null) {
    rows.push({
      child: m[1],       child: m[1], weekday: Number(m[2]), time_label: m[3], title: m[4],
      category: m[5], points: Number(m[6]), sort: Number(m[7]),
    });
  }
  return rows;
}

function pad2(n) { return String(n).padStart(2, "0"); }
function dateToStr(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
/* 보드 날짜 표기 통일: month/day/yy + 요일은 (토) 형식 (사용자 지시 2026-12-19) */
function fmtMDY(y, m, d, dow) {
  const names = lang === "en" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["일", "월", "화", "수", "목", "금", "토"];
  return `${m}/${d}/${String(y).slice(2)} (${names[dow]})`;
}
/* 임의의 시각을 보드 시간대(ET) 날짜 문자열로 바꿉니다 (체크한 리스트 항목의 자정 정리 판정용) */
function etDateStr(d) {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: CFG.TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d); }
  catch { return dateToStr(d); }
}
function nowInTZ(tz) {
  try { return new Date(new Date().toLocaleString("en-US", { timeZone: tz })); }
  catch { return new Date(); }
}
function weekdayMon1(d) { return ((d.getDay() + 6) % 7) + 1; } // 월=1 ... 일=7
function mondayOfWeekStr(dateStr) {
  const d = new Date(dateStr + "T12:00:00");
  const shift = weekdayMon1(d) - 1;
  d.setDate(d.getDate() - shift);
  return dateToStr(d);
}
function ddayLabel(dueStr, todayStr, t) {
  const diff = Math.round((new Date(dueStr + "T12:00:00") - new Date(todayStr + "T12:00:00")) / 86400000);
  if (diff === 0) return { text: "D-Day", soon: true };
  if (diff > 0) return { text: `D-${diff}`, soon: diff <= 3 };
  return { text: `D+${-diff}`, soon: false };
}
// "3:30", "6:20-6:50" 같은 시간 표기를 분으로 변환 (일과표 시간순 정렬용. 아이들 일과는 오후 기준)
function timeToMinutes(label) {
  const m = String(label || "").match(/(\d{1,2}):(\d{2})/);
  if (!m) return 9999;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 12) h += 12;
  return h * 60 + min;
}

// 아빠 도착 행 찾기: 그날 day_events 중 title이 ARRIVAL_TITLE인 첫 행 (없으면 null)
function findArrival(events) {
  return (events || []).find(e => e.title === ARRIVAL_TITLE) || null;
}
// <input type="time"> 값 "18:30" → 표시용 "6:30 PM"
function timeValueToLabel(v) {
  const m = String(v || "").match(/^(\d{1,2}):(\d{2})/);
  if (!m) return "";
  let h = Number(m[1]);
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12; if (h === 0) h = 12;
  return `${h}:${m[2]} ${ap}`;
}
// 저장된 표시 문자열 "6:30 PM" (또는 "18:30") → <input type="time"> 값 "18:30" (해석 불가면 "")
function labelToTimeValue(label) {
  const m = String(label || "").trim().match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])?/);
  if (!m) return "";
  let h = Number(m[1]);
  if (m[3]) {
    const pm = m[3].toUpperCase() === "PM";
    if (pm && h < 12) h += 12;
    if (!pm && h === 12) h = 0;
  }
  return `${pad2(h)}:${m[2]}`;
}

/* ---------- 안내문 사진 파서 (순수 함수): OCR로 읽은 텍스트에서 날짜·시간·제목 후보를 뽑습니다 ----------
   사진 자체는 저장하지 않고, 여기서 뽑은 텍스트 후보만 사용자가 확인해 저장합니다. */
// 한 줄에서 시간 표현을 찾아 표시용 라벨("3:00 PM")로 바꿉니다. 못 찾으면 빈 라벨.
function noticeTimeIn(s) {
  const str = String(s || "");
  let m = str.match(/(오전|오후)\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/);
  if (m) {
    let h = Number(m[2]) % 12;
    if (m[1] === "오후") h += 12;
    return { label: timeValueToLabel(`${pad2(h)}:${pad2(Number(m[3] || 0))}`), text: m[0] };
  }
  m = str.match(/(\d{1,2}:\d{2})\s*[-~]\s*(\d{1,2}:\d{2})\s*([AaPp][Mm])?/);
  if (m) return { label: `${m[1]}-${m[2]}${m[3] ? " " + m[3].toUpperCase() : ""}`, text: m[0] };
  m = str.match(/(\d{1,2}):(\d{2})\s*([AaPp][Mm])?/);
  if (m) {
    let h = Number(m[1]);
    if (m[3]) {
      const pm = m[3].toUpperCase() === "PM";
      if (pm && h < 12) h += 12;
      if (!pm && h === 12) h = 0;
    }
    return { label: timeValueToLabel(`${pad2(h)}:${m[2]}`), text: m[0] };
  }
  return { label: "", text: "" };
}
// 월/일 → 날짜 문자열. 연도는 올해, 단 그 날짜가 오늘보다 30일 넘게 과거면 내년으로 봅니다.
function noticeResolveDate(base, month, day) {
  let d = new Date(base.y, month - 1, day);
  if ((base.today - d) / 86400000 > 30) d = new Date(base.y + 1, month - 1, day);
  return dateToStr(d);
}
// 한 줄에서 날짜 표현을 찾습니다 ("12월 19일", "12/24", "내일", "모레"). 못 찾으면 null.
function noticeDateIn(line, base) {
  let m = line.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (m) return { date: noticeResolveDate(base, Number(m[1]), Number(m[2])), text: m[0] };
  const re = /(\d{1,2})[./](\d{1,2})/g;
  let mm;
  while ((mm = re.exec(line)) !== null) {
    const prev = mm.index > 0 ? line[mm.index - 1] : "";
    if (/[\d.]/.test(prev)) continue; // "2026.12.24"처럼 연도가 붙은 표기의 일부는 건너뜁니다
    const mon = Number(mm[1]), day = Number(mm[2]);
    if (mon < 1 || mon > 12 || day < 1 || day > 31) continue;
    return { date: noticeResolveDate(base, mon, day), text: mm[0] };
  }
  const t0 = base.today;
  if (line.includes("모레")) return { date: dateToStr(new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 2)), text: "모레" };
  if (line.includes("내일")) return { date: dateToStr(new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 1)), text: "내일" };
  return null;
}
// 날짜·시간 표현과 요일 표기를 걷어낸 나머지를 제목으로 씁니다.
function cleanNoticeTitle(line, dateText, timeText) {
  let s = String(line || "");
  if (dateText) s = s.split(dateText).join(" ");
  if (timeText) s = s.split(timeText).join(" ");
  s = s.replace(/\d{4}\s*년/, " ");
  s = s.replace(/\([월화수목금토일](?:요일)?\)/g, " ");
  s = s.replace(/[월화수목금토일]요일/g, " ");
  s = s.replace(/^\s*(일시|날짜|시간)\s*[:：]?\s*/, "");
  s = s.replace(/\s{2,}/g, " ").trim();
  s = s.replace(/^[\s·\-–—:：,]+/, "").replace(/[\s·\-–—:：,]+$/, "").trim();
  return s;
}
// OCR 텍스트 → 후보 배열 [{date, timeLabel, title}]. 날짜를 하나도 못 찾으면 오늘 날짜 후보 1개로 돌려줘 사용자가 고쳐 쓰게 합니다.
function parseNoticeText(text, todayStr) {
  const lines = String(text || "").split(/\r?\n/).map(s => s.trim());
  const [ty, tm, td] = String(todayStr || "").split("-").map(Number);
  const base = { y: ty || 2000, today: new Date(ty || 2000, (tm || 1) - 1, td || 1) };
  const firstLine = lines.find(s => s) || "";
  const out = [];
  const seen = new Set();
  lines.forEach((line, idx) => {
    if (!line) return;
    const d = noticeDateIn(line, base);
    if (!d) return;
    const tmFound = noticeTimeIn(line);
    let title = cleanNoticeTitle(line, d.text, tmFound.text);
    if (!title) {
      // 날짜 줄 자체가 제목이 없으면 다음 줄, 없으면 이전 줄 중 비어 있지 않은 첫 줄을 제목으로 씁니다.
      title = (lines.slice(idx + 1).find(s => s) || lines.slice(0, idx).reverse().find(s => s) || firstLine).trim();
    }
    const key = d.date + "|" + title;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ date: d.date, timeLabel: tmFound.label, title });
  });
  if (!out.length) {
    const tmFound = noticeTimeIn(String(text || ""));
    out.push({ date: todayStr, timeLabel: tmFound.label, title: firstLine });
  }
  return out;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { pointsToCash, parseSeedSql, weekdayMon1, mondayOfWeekStr, ddayLabel, dateToStr, timeToMinutes, daySerial, VERSES, findArrival, timeValueToLabel, labelToTimeValue, ARRIVAL_TITLE, parseNoticeText };
}

/* ---------- 저장소: 데모(localStorage) ---------- */
const DEMO_KEY = "family_dashboard_demo_v1";

class DemoStore {
  constructor() { this.mode = "demo"; this.data = null; }
  async init(seedRows) {
    let raw = null;
    try { raw = localStorage.getItem(DEMO_KEY); } catch { raw = null; }
    if (raw) { this.data = JSON.parse(raw); }
    if (!this.data || !Array.isArray(this.data.schedules)) {
      this.data = { schedules: [], menus: [], tasks: [], ledger: [], payouts: [], deadlines: [], adjustments: [], parentNotes: [], dayEvents: [], dailyPhotos: [], listItems: [], kidMessages: [], seq: 1 };
      this.data.schedules = (seedRows || []).map(r => ({ id: this.nextId(), ...r }));
      this.save();
    }
    if (!Array.isArray(this.data.adjustments)) { this.data.adjustments = []; this.save(); }
    if (!Array.isArray(this.data.parentNotes)) { this.data.parentNotes = []; this.save(); }
    if (!Array.isArray(this.data.dayEvents)) { this.data.dayEvents = []; this.save(); }
    if (!Array.isArray(this.data.dailyPhotos)) { this.data.dailyPhotos = []; this.save(); }
    if (!Array.isArray(this.data.listItems)) { this.data.listItems = []; this.save(); }
    if (!Array.isArray(this.data.kidMessages)) { this.data.kidMessages = []; this.save(); }
    // 일과표 항목에 id가 없으면 부여 (일과표 관리의 편집/삭제 식별용)
    if (this.data.schedules.some(s => s.id == null)) {
      for (const s of this.data.schedules) if (s.id == null) s.id = this.nextId();
      this.save();
    }
    // 타이머 시간 확인(v36) 이전에 저장된 데이터 정규화: 없는 필드는 기본값으로 채웁니다.
    let dirty = false;
    for (const s of this.data.schedules) {
      if (s.minutes === undefined) { s.minutes = 0; dirty = true; }
      if (s.time_required === undefined) { s.time_required = false; dirty = true; }
    }
    for (const tk of this.data.tasks) {
      if (tk.minutes === undefined) { tk.minutes = 0; dirty = true; }
      if (tk.time_required === undefined) { tk.time_required = false; dirty = true; }
      if (tk.started_at === undefined) { tk.started_at = null; dirty = true; }
      if (tk.ended_at === undefined) { tk.ended_at = null; dirty = true; }
    }
    if (dirty) this.save();
  }
  save() { try { localStorage.setItem(DEMO_KEY, JSON.stringify(this.data)); } catch {} }
  nextId() { return this.data.seq++; }
  async getSchedules(weekday) { return this.data.schedules.filter(s => s.weekday === weekday).sort((a, b) => a.sort - b.sort); }
  // 일과표 관리: 같은 아이·요일 그룹의 sort를 시간순으로 다시 매깁니다.
  reindexSchedules(child, weekday) {
    const group = this.data.schedules.filter(s => s.child === child && s.weekday === weekday)
      .sort((a, b) => timeToMinutes(a.time_label) - timeToMinutes(b.time_label) || a.sort - b.sort);
    group.forEach((s, i) => { s.sort = i + 1; });
  }
  async addSchedule(row) {
    const item = { id: this.nextId(), category: row.points > 0 ? "study" : "routine", sort: 0, minutes: 0, time_required: false, ...row };
    this.data.schedules.push(item);
    this.reindexSchedules(row.child, row.weekday);
    this.save();
    return item;
  }
  async updateSchedule(id, fields) {
    const s = this.data.schedules.find(x => x.id === id);
    if (s) {
      Object.assign(s, fields);
      s.category = s.points > 0 ? "study" : "routine";
      this.reindexSchedules(s.child, s.weekday);
      this.save();
    }
  }
  async deleteSchedule(id) {
    const s = this.data.schedules.find(x => x.id === id);
    this.data.schedules = this.data.schedules.filter(x => x.id !== id);
    if (s) this.reindexSchedules(s.child, s.weekday);
    this.save();
  }
  // 오늘 항목 편집 전파: 같은 아이·같은 제목의 일과표 행 전체(모든 요일)에 점수·분·시간 확인을 반영. 반영한 행 수 반환.
  async updateScheduleByTitle(child, title, fields) {
    let n = 0;
    for (const s of this.data.schedules) {
      if (s.child === child && s.title === title) {
        Object.assign(s, fields);
        s.category = s.points > 0 ? "study" : "routine";
        n++;
      }
    }
    if (n) this.save();
    return n;
  }
  // 일과표 편집 전파: 오늘 이미 생성된 같은 항목이 아직 todo일 때만 반영 (완료·승인된 항목은 건드리지 않음). 반영했으면 true.
  async updateTodayTaskByTitle(child, dateStr, title, fields) {
    const t = this.data.tasks.find(x => x.child === child && x.date === dateStr && x.title === title);
    if (!t || t.status !== "todo") return false;
    Object.assign(t, fields);
    this.save();
    return true;
  }
  async getTasks(dateStr) { return this.data.tasks.filter(t => t.date === dateStr); }
  // 승인 대기 전체 (오늘 이전 날짜 포함): 자정을 넘겨도 부모 패널에서 승인할 수 있게 합니다.
  async getPendingTasks(dateStr) {
    return this.data.tasks
      .filter(t => t.status === "pending" && t.date <= dateStr)
      .sort((a, b) => a.date.localeCompare(b.date) || a.child.localeCompare(b.child) || a.id - b.id);
  }
  async insertTasks(rows) {
    for (const r of rows) {
      if (!this.data.tasks.some(t => t.child === r.child && t.date === r.date && t.title === r.title)) {
        this.data.tasks.push({ id: this.nextId(), status: "todo", source: "schedule", time_label: "", minutes: 0, time_required: false, started_at: null, ended_at: null, ...r });
      }
    }
    this.save();
  }
  async addTask(row) {
    const task = { id: this.nextId(), status: "todo", source: "input", time_label: "", minutes: 0, time_required: false, started_at: null, ended_at: null, ...row };
    this.data.tasks.push(task); this.save(); return task;
  }
  async setTaskStatus(id, status) {
    const t = this.data.tasks.find(x => x.id === id); if (t) { t.status = status; this.save(); }
  }
  // 반려: 상태와 타이머 기록을 한 번에 되돌립니다 (부분 실패로 배너가 되살아나지 않게).
  async rejectTask(id) {
    const t = this.data.tasks.find(x => x.id === id);
    if (t) { t.status = "todo"; t.started_at = null; t.ended_at = null; this.save(); }
  }
  // 타이머 시작·마침 기록 (started_at/ended_at 패치)
  async setTaskTimerState(id, patch) {
    const t = this.data.tasks.find(x => x.id === id);
    if (t) { Object.assign(t, patch); this.save(); }
  }
  async updateTask(id, fields) {
    const t = this.data.tasks.find(x => x.id === id);
    if (t) { Object.assign(t, fields); this.save(); }
  }
  async getMenus(dateStr) { return this.data.menus.filter(m => m.date === dateStr); }
  async addMenu(dateStr, text) { this.data.menus.push({ id: this.nextId(), date: dateStr, text }); this.save(); }
  async deleteMenu(id) { this.data.menus = this.data.menus.filter(m => m.id !== id); this.save(); }
  async deleteTask(id) { this.data.tasks = this.data.tasks.filter(t => t.id !== id); this.save(); }
  async addLedger(child, taskId, points, dateStr) {
    this.data.ledger.push({ id: this.nextId(), child, task_id: taskId, points, date: dateStr }); this.save();
  }
  async approveTask(task) {
    // 적립을 먼저 확인·기록하고 상태를 done으로 바꿉니다. 중간에 실패해도 다시 누르면
    // 이미 적립된 항목은 건너뛰어 중복 적립 없이 이어서 처리됩니다.
    if (task.points > 0 && !this.data.ledger.some(l => l.task_id === task.id)) {
      this.data.ledger.push({ id: this.nextId(), child: task.child, task_id: task.id, points: task.points, date: task.task_date || task.date });
    }
    const t = this.data.tasks.find(x => x.id === task.id);
    if (t) t.status = "done";
    this.save();
  }
  async getLedger() { return this.data.ledger; }
  async getPayouts() { return [...this.data.payouts].sort((a, b) => b.id - a.id); }
  async addPayout(p) { this.data.payouts.push({ id: this.nextId(), ...p }); this.save(); }
  async getAdjustments() { return [...this.data.adjustments].sort((a, b) => a.id - b.id); }
  async addAdjustment(child, points, reason) {
    this.data.adjustments.push({ id: this.nextId(), child, points, reason, created_at: new Date().toISOString() });
    this.save();
  }
  async getDeadlines() { return [...this.data.deadlines].sort((a, b) => a.due_date.localeCompare(b.due_date)); }
  async addDeadline(title, due_date) { this.data.deadlines.push({ id: this.nextId(), title, due_date }); this.save(); }
  async deleteDeadline(id) { this.data.deadlines = this.data.deadlines.filter(d => d.id !== id); this.save(); }
  // 부모님 말씀: 최신순(id 내림차순)으로 반환
  async getParentNotes() { return [...this.data.parentNotes].sort((a, b) => b.id - a.id); }
  async addParentNote(author, body) {
    this.data.parentNotes.push({ id: this.nextId(), author, body, created_at: new Date().toISOString() });
    this.save();
  }
  async deleteParentNote(id) { this.data.parentNotes = this.data.parentNotes.filter(n => n.id !== id); this.save(); }
  // 장보기·준비물 리스트 (데모): sort·id 순으로 반환
  async getListItems() {
    return [...this.data.listItems].sort((a, b) => (a.sort - b.sort) || (a.id - b.id))
      .map(i => ({ id: i.id, section: i.section, title: i.title, done: !!i.done, sort: i.sort || 0, done_at: i.done_at || null }));
  }
  async addListItem(section, title) {
    const mine = this.data.listItems.filter(i => i.section === section);
    const sort = mine.length ? Math.max(...mine.map(i => i.sort || 0)) + 1 : 1;
    const item = { id: this.nextId(), section, title, done: false, sort, created_at: new Date().toISOString() };
    this.data.listItems.push(item);
    this.save();
    return item;
  }
  async setListItemDone(id, done) {
    const it = this.data.listItems.find(i => i.id === id);
    if (it) { it.done = !!done; it.done_at = done ? new Date().toISOString() : null; this.save(); }
  }
  async updateListItem(id, fields) {
    const it = this.data.listItems.find(i => i.id === id);
    if (it) { Object.assign(it, fields); this.save(); }
  }
  async deleteListItem(id) { this.data.listItems = this.data.listItems.filter(i => i.id !== id); this.save(); }
  // 앱 설정 (데모): 찬송 플레이리스트 같은 기기 공통 설정
  async getSetting(key) { return (this.data.settings || {})[key] ?? null; }
  async listBucketPhotos() { return []; }
  async setSetting(key, value) { if (!this.data.settings) this.data.settings = {}; this.data.settings[key] = value; this.save(); }
  // 아이들 한마디 (데모): 최신순(id 내림차순)으로 반환
  async getKidMessages() { return [...this.data.kidMessages].sort((a, b) => b.id - a.id); }
  async addKidMessage(author, text) {
    // 아이별로 한 개만 유지: 새로 쓰면 그 아이의 기존 말을 교체합니다.
    this.data.kidMessages = this.data.kidMessages.filter(m => m.author !== author);
    const msg = { id: this.nextId(), author, text, created_at: new Date().toISOString() };
    this.data.kidMessages.push(msg);
    this.save();
    return msg;
  }
  async deleteKidMessage(id) { this.data.kidMessages = this.data.kidMessages.filter(m => m.id !== id); this.save(); }
  // 오늘 일정 (데모: 로컬 데이터에서 날짜로 필터)
  async getDayEvents(dateStr) {
    return this.data.dayEvents.filter(e => e.event_date === dateStr)
      .sort((a, b) => (a.sort - b.sort) || (a.id - b.id))
      .map(e => ({ id: e.id, title: e.title, start_label: e.start_label || "", all_day: !!e.all_day, sort: e.sort || 0 }));
  }
  // 다가오는 일정 (데모): 오늘 다음날부터 endStr까지, 날짜순
  async getUpcomingEvents(dateStr, endStr) {
    return this.data.dayEvents.filter(e => e.event_date > dateStr && e.event_date <= endStr)
      .sort((a, b) => (a.event_date < b.event_date ? -1 : a.event_date > b.event_date ? 1 : (a.sort - b.sort) || (a.id - b.id)))
      .map(e => ({ id: e.id, event_date: e.event_date, title: e.title, start_label: e.start_label || "", all_day: !!e.all_day, sort: e.sort || 0 }));
  }
  // 오늘 일정 직접 추가 (부모 모드): 그날 목록 맨 뒤 순서로 붙입니다.
  async addDayEvent(dateStr, title, startLabel) {
    const mine = this.data.dayEvents.filter(e => e.event_date === dateStr);
    const sort = mine.length ? Math.max(...mine.map(e => e.sort || 0)) + 1 : 1;
    const item = { id: this.nextId(), event_date: dateStr, title, start_label: startLabel || "", all_day: false, sort };
    this.data.dayEvents.push(item);
    this.save();
    return item;
  }
  async deleteDayEvent(id) { this.data.dayEvents = this.data.dayEvents.filter(e => e.id !== id); this.save(); }
  // 아빠 도착 시간 (데모): 그날 도착 행이 있으면 start_label만 갱신, 없으면 sort=999로 삽입
  async setArrival(dateStr, startLabel) {
    const cur = this.data.dayEvents.find(e => e.event_date === dateStr && e.title === ARRIVAL_TITLE);
    if (cur) { cur.start_label = startLabel; this.save(); return cur; }
    const item = { id: this.nextId(), event_date: dateStr, title: ARRIVAL_TITLE, start_label: startLabel, all_day: false, sort: ARRIVAL_SORT };
    this.data.dayEvents.push(item);
    this.save();
    return item;
  }
  async deleteArrival(dateStr) {
    this.data.dayEvents = this.data.dayEvents.filter(e => !(e.event_date === dateStr && e.title === ARRIVAL_TITLE));
    this.save();
  }
  // 오늘의 사진 (데모: 로컬 데이터에서 날짜로 조회, 없으면 null)
  async getDailyPhotos(dateStr) {
    const row = this.data.dailyPhotos.find(r => r.date === dateStr);
    return row ? { yerin: row.yerin || "", ian: row.ian || "", couple: row.couple || "", family: row.family || "", slides: Array.isArray(row.slides) ? row.slides : [] } : null;
  }
}

/* ---------- 저장소: Supabase (PostgREST) ---------- */
class SupaStore {
  constructor(url, key) { this.mode = "supabase"; this.base = url.replace(/\/$/, "") + "/rest/v1/"; this.key = key; }
  async req(path, opts = {}) {
    const res = await fetch(this.base + path, {
      ...opts,
      headers: {
        apikey: this.key, Authorization: "Bearer " + this.key,
        "Content-Type": "application/json", ...(opts.headers || {}),
      },
    });
    if (!res.ok) throw new Error("Supabase " + res.status + " " + (await res.text()));
    const txt = await res.text();
    return txt ? JSON.parse(txt) : null;
  }
  /* 선택 컬럼 방어: minutes/time_required/started_at/ended_at 컬럼이 아직 없는 DB에서는
     그 컬럼을 넣은 쓰기가 400으로 실패하므로, 실패하면 선택 컬럼만 빼고 한 번 재시도합니다
     (컬럼 적용 전에는 타이머 기능만 안 보일 뿐 앱은 정상 동작). */
  async reqMin(path, opts, body) {
    try {
      return await this.req(path, { ...opts, body: JSON.stringify(body) });
    } catch (e) {
      const OPT = ["minutes", "time_required", "started_at", "ended_at"];
      const strip = r => {
        if (!r || typeof r !== "object") return r;
        const rest = { ...r };
        for (const k of OPT) delete rest[k];
        return rest;
      };
      const hasOpt = r => r && typeof r === "object" && OPT.some(k => k in r);
      if (Array.isArray(body) && body.some(hasOpt)) {
        return this.req(path, { ...opts, body: JSON.stringify(body.map(strip)) });
      }
      if (hasOpt(body)) {
        return this.req(path, { ...opts, body: JSON.stringify(strip(body)) });
      }
      throw e;
    }
  }
  async init() {}
  async getSchedules(weekday) {
    const rows = await this.req(`weekday_schedules?weekday=eq.${weekday}&order=sort.asc`);
    return rows.map(r => ({ minutes: 0, time_required: false, ...r })); // 컬럼이 없으면 타이머 없음으로 정규화
  }
  // 일과표 관리: 추가/수정 시 같은 아이·요일 그룹의 sort를 시간순으로 재정렬합니다.
  async addSchedule(row) {
    const group = (await this.getSchedules(row.weekday)).filter(s => s.child === row.child);
    const item = { child: row.child, weekday: row.weekday, time_label: row.time_label, title: row.title, points: row.points, minutes: row.minutes || 0, time_required: !!row.time_required, category: row.points > 0 ? "study" : "routine", sort: 0 };
    const ordered = [...group, item].sort((a, b) => timeToMinutes(a.time_label) - timeToMinutes(b.time_label) || (a.sort || 0) - (b.sort || 0));
    item.sort = ordered.indexOf(item) + 1;
    const out = await this.reqMin("weekday_schedules", { method: "POST", headers: { Prefer: "return=representation" } }, item);
    for (const s of group) {
      const idx = ordered.indexOf(s) + 1;
      if (idx !== s.sort) await this.req(`weekday_schedules?id=eq.${s.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ sort: idx }) });
    }
    return out && out[0];
  }
  async updateSchedule(id, fields) {
    const rows = await this.req(`weekday_schedules?id=eq.${id}`);
    const cur = rows && rows[0];
    if (!cur) return;
    const next = { title: fields.title, time_label: fields.time_label, points: fields.points, minutes: fields.minutes || 0, time_required: !!fields.time_required, category: fields.points > 0 ? "study" : "routine" };
    await this.reqMin(`weekday_schedules?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" } }, next);
    const group = (await this.getSchedules(cur.weekday)).filter(s => s.child === cur.child);
    const ordered = [...group].sort((a, b) => timeToMinutes(a.time_label) - timeToMinutes(b.time_label) || (a.sort || 0) - (b.sort || 0));
    for (const s of ordered) {
      const idx = ordered.indexOf(s) + 1;
      if (idx !== s.sort) await this.req(`weekday_schedules?id=eq.${s.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ sort: idx }) });
    }
  }
  async deleteSchedule(id) {
    await this.req(`weekday_schedules?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  }
  // 오늘 항목 편집 전파: 같은 아이·같은 제목의 일과표 행 전체(모든 요일)에 반영. 반영한 행 수 반환.
  async updateScheduleByTitle(child, title, fields) {
    const body = { points: fields.points, minutes: fields.minutes || 0, time_required: !!fields.time_required, category: fields.points > 0 ? "study" : "routine" };
    const out = await this.reqMin(`weekday_schedules?child=eq.${child}&title=eq.${encodeURIComponent(title)}`,
      { method: "PATCH", headers: { Prefer: "return=representation" } }, body);
    return Array.isArray(out) ? out.length : 0;
  }
  // 일과표 편집 전파: 오늘 이미 생성된 같은 항목이 아직 todo일 때만 반영 (완료·승인된 항목은 건드리지 않음). 반영했으면 true.
  async updateTodayTaskByTitle(child, dateStr, title, fields) {
    const rows = await this.req(`tasks?task_date=eq.${dateStr}&child=eq.${child}&title=eq.${encodeURIComponent(title)}`);
    const cur = rows && rows[0];
    if (!cur || cur.status !== "todo") return false;
    await this.reqMin(`tasks?id=eq.${cur.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" } },
      { points: fields.points, minutes: fields.minutes || 0, time_required: !!fields.time_required });
    return true;
  }
  async getTasks(dateStr) {
    const rows = await this.req(`tasks?task_date=eq.${dateStr}&order=id.asc`);
    return rows.map(r => ({ minutes: 0, time_required: false, started_at: null, ended_at: null, ...r })); // 컬럼이 없으면 타이머 없음으로 정규화
  }
  // 승인 대기 전체 (오늘 이전 날짜 포함): 저녁 보고 메일이 어제 건까지 알리는 것과 같은 범위입니다.
  async getPendingTasks(dateStr) {
    const rows = await this.req(`tasks?status=eq.pending&task_date=lte.${dateStr}&order=task_date.asc,child.asc,id.asc`);
    return rows.map(r => ({ minutes: 0, time_required: false, started_at: null, ended_at: null, ...r }));
  }
  async insertTasks(rows) {
    if (!rows.length) return;
    await this.reqMin("tasks", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    }, rows.map(r => ({
      child: r.child, task_date: r.date, title: r.title, points: r.points, minutes: r.minutes || 0, time_required: !!r.time_required,
      status: "todo", source: r.source || "schedule", time_label: r.time_label || "",
    })));
  }
  async addTask(row) {
    const out = await this.reqMin("tasks", {
      method: "POST", headers: { Prefer: "return=representation" },
    }, { child: row.child, task_date: row.date, title: row.title, points: row.points, minutes: row.minutes || 0, time_required: !!row.time_required, status: "todo", source: "input", time_label: row.time_label || "" });
    return out && out[0];
  }
  async setTaskStatus(id, status) {
    await this.req(`tasks?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status }) });
  }
  // 반려: 상태+시작·마침 기록을 한 PATCH로 처리해 부분 실패를 없앱니다.
  async rejectTask(id) {
    await this.req(`tasks?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status: "todo", started_at: null, ended_at: null }) });
  }
  // 타이머 시작·마침 기록: 컬럼이 없는 DB에서는 조용히 무시합니다 (이 기기의 화면 상태로 계속 동작).
  async setTaskTimerState(id, patch) {
    try {
      await this.req(`tasks?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(patch) });
    } catch { /* 타이머 컬럼 미적용 DB: 무시 */ }
  }
  async updateTask(id, fields) {
    const body = { title: fields.title, time_label: fields.time_label, points: fields.points, minutes: fields.minutes || 0 };
    if ("time_required" in fields) body.time_required = !!fields.time_required;
    await this.reqMin(`tasks?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" } }, body);
  }
  async getMenus(dateStr) {
    const rows = await this.req(`menus?menu_date=eq.${dateStr}&order=id.asc`);
    return rows.map(r => ({ id: r.id, date: r.menu_date, text: r.text }));
  }
  async addMenu(dateStr, text) { await this.req("menus", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ menu_date: dateStr, text }) }); }
  async deleteMenu(id) { await this.req(`menus?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }); }
  async deleteTask(id) { await this.req(`tasks?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }); }
  async addLedger(child, taskId, points) {
    await this.req("point_ledger", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ child, task_id: taskId, points }) });
  }
  async approveTask(task) {
    // 적립을 먼저 확인·기록하고 상태를 done으로 바꿉니다. 상태 저장이 실패해도
    // 다시 승인하면 적립은 건너뛰고 상태만 마저 바꿔, 점수가 사라지거나 두 번 쌓이지 않습니다.
    if (task.points > 0) {
      const existing = await this.req(`point_ledger?task_id=eq.${task.id}&select=id`);
      if (!existing || !existing.length) await this.addLedger(task.child, task.id, task.points);
    }
    await this.setTaskStatus(task.id, "done");
  }
  async getLedger() {
    const rows = await this.req("point_ledger?order=id.asc");
    return rows.map(r => ({ id: r.id, child: r.child, task_id: r.task_id, points: r.points, date: dateToStr(new Date(new Date(r.created_at).toLocaleString("en-US", { timeZone: CFG.TIMEZONE }))) }));
  }
  async getPayouts() { return this.req("payouts?order=id.desc"); }
  async addPayout(p) {
    await this.req("payouts", { method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ child: p.child, points_redeemed: p.points_redeemed, cash_amount: p.cash_amount, bonus_amount: p.bonus_amount }) });
  }
  async getAdjustments() {
    const rows = await this.req("adjustments?order=id.asc");
    return rows.map(r => ({ id: r.id, child: r.child, points: r.points, reason: r.reason, created_at: r.created_at }));
  }
  async addAdjustment(child, points, reason) {
    await this.req("adjustments", { method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ child, points, reason }) });
  }
  async getDeadlines() { return this.req("deadlines?order=due_date.asc"); }
  async addDeadline(title, due_date) {
    await this.req("deadlines", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ title, due_date }) });
  }
  async deleteDeadline(id) { await this.req(`deadlines?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }); }
  // 부모님 말씀 (parent_notes 테이블이 없으면 req가 throw → 호출부에서 섹션만 숨김)
  async getParentNotes() {
    const rows = await this.req("parent_notes?order=created_at.desc,id.desc&limit=20");
    return rows.map(r => ({ id: r.id, author: r.author, body: r.body, created_at: r.created_at }));
  }
  async addParentNote(author, body) {
    await this.req("parent_notes", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ author, body }) });
  }
  async deleteParentNote(id) { await this.req(`parent_notes?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }); }
  // 장보기·준비물 리스트 (list_items 테이블이 없으면 req가 throw → 호출부에서 섹션만 비움)
  async getListItems() {
    const rows = await this.req("list_items?order=sort.asc,id.asc");
    return rows.map(r => ({ id: r.id, section: r.section, title: r.title, done: !!r.done, sort: r.sort || 0, done_at: r.done_at || null }));
  }
  async addListItem(section, title) {
    const mine = (await this.getListItems()).filter(i => i.section === section);
    const sort = mine.length ? Math.max(...mine.map(i => i.sort || 0)) + 1 : 1;
    const out = await this.req("list_items", { method: "POST", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ section, title, done: false, sort }) });
    return out && out[0];
  }
  async setListItemDone(id, done) {
    await this.req(`list_items?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ done: !!done, done_at: done ? new Date().toISOString() : null }) });
  }
  async updateListItem(id, fields) {
    await this.req(`list_items?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ title: fields.title }) });
  }
  async deleteListItem(id) { await this.req(`list_items?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }); }
  // 앱 설정 (app_settings 테이블이 없으면 throw → 호출부에서 기본값으로 동작)
  async getSetting(key) {
    const rows = await this.req(`app_settings?key=eq.${encodeURIComponent(key)}&select=value`);
    return rows && rows[0] ? rows[0].value : null;
  }
  /* 사진 저장소(photos 버킷) 전체 파일의 공개 URL 목록: 스크린세이버가 오늘분만이 아니라 저장된 전체 사진을 돌리기 위함 */
  async listBucketPhotos() {
    const origin = this.base.replace(/\/rest\/v1\/$/, "");
    const res = await fetch(origin + "/storage/v1/object/list/photos", {
      method: "POST",
      headers: { apikey: this.key, Authorization: "Bearer " + this.key, "Content-Type": "application/json" },
      body: JSON.stringify({ prefix: "", limit: 1000, offset: 0, sortBy: { column: "name", order: "asc" } }),
    });
    if (!res.ok) throw new Error("storage list " + res.status);
    const rows = await res.json();
    return (Array.isArray(rows) ? rows : [])
      .filter(r => r && r.id && /\.(webp|jpe?g|png)$/i.test(r.name || ""))
      .map(r => origin + "/storage/v1/object/public/photos/" + r.name);
  }
  async setSetting(key, value) {
    await this.req("app_settings?on_conflict=key", { method: "POST", headers: { Prefer: "return=minimal,resolution=merge-duplicates" }, body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }) });
  }
  // 아이들 한마디 (kid_messages 테이블이 없으면 req가 throw → 호출부에서 영역만 비움)
  async getKidMessages() {
    const rows = await this.req("kid_messages?order=created_at.desc,id.desc&limit=30");
    return rows.map(r => ({ id: r.id, author: r.author, text: r.text, created_at: r.created_at }));
  }
  async addKidMessage(author, text) {
    // 아이별로 한 개만 유지: 새로 쓰면 그 아이의 기존 말을 먼저 지우고 교체합니다.
    await this.req(`kid_messages?author=eq.${author}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    const out = await this.req("kid_messages", { method: "POST", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ author, text }) });
    return out && out[0];
  }
  async deleteKidMessage(id) { await this.req(`kid_messages?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }); }
  // 오늘 일정 (day_events 테이블이 없으면 req가 throw → 호출부에서 영역만 비움)
  async getDayEvents(dateStr) {
    const rows = await this.req(`day_events?event_date=eq.${dateStr}&order=sort.asc,id.asc`);
    return rows.map(r => ({ id: r.id, title: r.title, start_label: r.start_label || "", all_day: !!r.all_day, sort: r.sort || 0 }));
  }
  // 다가오는 일정: 오늘 다음날부터 endStr까지, 날짜순
  async getUpcomingEvents(dateStr, endStr) {
    const rows = await this.req(`day_events?event_date=gt.${dateStr}&event_date=lte.${endStr}&order=event_date.asc,sort.asc,id.asc`);
    return rows.map(r => ({ id: r.id, event_date: r.event_date, title: r.title, start_label: r.start_label || "", all_day: !!r.all_day, sort: r.sort || 0 }));
  }
  // 오늘 일정 직접 추가 (부모 모드): 그날 목록 맨 뒤 순서로 붙입니다.
  async addDayEvent(dateStr, title, startLabel) {
    const mine = await this.getDayEvents(dateStr);
    const sort = mine.length ? Math.max(...mine.map(e => e.sort || 0)) + 1 : 1;
    const out = await this.req("day_events", { method: "POST", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ event_date: dateStr, title, start_label: startLabel || "", all_day: false, sort }) });
    return out && out[0];
  }
  async deleteDayEvent(id) { await this.req(`day_events?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }); }
  // 아빠 도착 시간: 그날 도착 행이 있으면 start_label만 갱신, 없으면 sort=999로 삽입
  async setArrival(dateStr, startLabel) {
    const rows = await this.req(`day_events?event_date=eq.${dateStr}&title=eq.${encodeURIComponent(ARRIVAL_TITLE)}&select=id`);
    const cur = rows && rows[0];
    if (cur) {
      await this.req(`day_events?id=eq.${cur.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ start_label: startLabel }) });
      return { id: cur.id, title: ARRIVAL_TITLE, start_label: startLabel, all_day: false, sort: ARRIVAL_SORT };
    }
    const out = await this.req("day_events", { method: "POST", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ event_date: dateStr, title: ARRIVAL_TITLE, start_label: startLabel, all_day: false, sort: ARRIVAL_SORT }) });
    return out && out[0];
  }
  async deleteArrival(dateStr) {
    await this.req(`day_events?event_date=eq.${dateStr}&title=eq.${encodeURIComponent(ARRIVAL_TITLE)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  }
  // 오늘의 사진 (daily_photos 테이블이 없으면 req가 throw → 호출부에서 조용히 폴백)
  async getDailyPhotos(dateStr) {
    const rows = await this.req(`daily_photos?date=eq.${dateStr}&select=date,yerin,ian,couple,family,slides`);
    const r = rows && rows[0];
    return r ? { yerin: r.yerin || "", ian: r.ian || "", couple: r.couple || "", family: r.family || "", slides: Array.isArray(r.slides) ? r.slides : [] } : null;
  }
}

/* ---------- 앱 ---------- */
let store = null;
const lang = "ko"; // 한글 전용 (토글 없음)
let inputCat = "menu";
let inputDiff = 2;
let editingTaskId = null; // 부모 모드에서 인라인 편집 중인 오늘 항목 id
let adjSign = { yerin: 1, ian: 1 }; // 부모 조정 폼의 +/- 토글 상태 (아이별)
let schedChild = "yerin";           // 일과표 관리: 선택된 아이
let schedWeekday = null;            // 일과표 관리: 선택된 요일 (null이면 오늘 요일)
let editingSchedId = null;          // 일과표 관리: 편집 중인 항목 id
let noteAuthor = "dad";             // 부모님 말씀: 작성자 선택 (아빠/엄마)
let listSection = "shopping";       // 리스트 관리: 선택된 그룹 (장보기/준비물)
let kidMsgAuthor = "yerin";         // 아이들 한마디 입력 창: 작성자 선택 (예린/예준)
let lastDay = null;                 // 마지막으로 렌더한 날짜 인덱스 (말씀·사진 교체 감지용)
let parentUnlocked = false;
try { parentUnlocked = sessionStorage.getItem("fd_parent") === "1"; } catch {}

function t(key) { return (I18N[lang] && I18N[lang][key]) || I18N.ko[key] || key; }
function todayInfo() {
  const now = nowInTZ(CFG.TIMEZONE);
  return { dateStr: dateToStr(now), weekday: weekdayMon1(now), now };
}
/* 쓰기 게이트: 부모 입력 폼 전용. 아이 입력(할 일 체크·타이머·어제 체크·장보기 체크·한마디)은
   2026-12-20 사용자 결정으로 토큰 없이 동작합니다 (토큰을 잃은 태블릿에서 아이 입력이 막힌 사고). */
function writeAllowed() {
  if (!CFG.ACCESS_TOKEN) return true;
  try {
    const url = new URL(location.href);
    const k = url.searchParams.get("k");
    if (k && k === CFG.ACCESS_TOKEN) { localStorage.setItem("fd_token", k); return true; }
    return localStorage.getItem("fd_token") === CFG.ACCESS_TOKEN;
  } catch { return false; }
}

async function ensureTodayTasks() {
  const { dateStr, weekday } = todayInfo();
  let tasks = await store.getTasks(dateStr);
  // 그날 생성이 끝났다는 표시가 있으면 그대로 둡니다. 부모가 오늘 항목을 지운 경우,
  // 다시 채우면 지운 게 되살아나기 때문입니다.
  let seeded = null;
  try { seeded = await store.getSetting("tasks_seeded_" + dateStr); } catch { seeded = null; }
  if (seeded) return tasks;
  // 없는 항목만 채웁니다 (2026-12-29 사고 수정): 특새처럼 미리 넣어둔 항목이 있어도
  // 정규 일과표 항목이 통째로 빠지지 않게, 기존 항목과 제목이 겹치면 건너뜁니다.
  const have = new Set(tasks.map(x => x.child + "|" + x.title));
  const rows = [];
  for (const c of CHILDREN) {
    const sched = (await store.getSchedules(weekday)).filter(s => s.child === c.key);
    for (const s of sched) {
      if (have.has(c.key + "|" + s.title)) continue;
      rows.push({ child: c.key, date: dateStr, title: s.title, points: s.points, minutes: s.minutes || 0, time_required: !!s.time_required, time_label: s.time_label, source: "schedule" });
    }
  }
  if (rows.length) { await store.insertTasks(rows); tasks = await store.getTasks(dateStr); }
  try { await store.setSetting("tasks_seeded_" + dateStr, "1"); } catch { /* 표시 저장에 실패하면 다음 로드에서 다시 채웁니다 (중복은 제목으로 방지) */ }
  return tasks;
}

function childName(key) { const c = CHILDREN.find(x => x.key === key); return lang === "en" ? c.en : c.ko; }

async function balances() {
  const ledger = await store.getLedger();
  const payouts = await store.getPayouts();
  const adjustments = await store.getAdjustments();
  const { dateStr } = todayInfo();
  const monday = mondayOfWeekStr(dateStr);
  const out = {};
  for (const c of CHILDREN) {
    const earned = ledger.filter(l => l.child === c.key).reduce((s, l) => s + l.points, 0);
    const redeemed = payouts.filter(p => p.child === c.key).reduce((s, p) => s + (p.points_redeemed || 0), 0);
    // 부모 조정(보너스/차감)은 잔액에만 반영. 주간 적립 합계에는 넣지 않습니다.
    const mine = adjustments.filter(a => a.child === c.key);
    const adjusted = mine.reduce((s, a) => s + a.points, 0);
    const lastAdj = mine.length ? mine[mine.length - 1] : null;
    const week = ledger.filter(l => l.child === c.key && l.date >= monday && l.date <= dateStr).reduce((s, l) => s + l.points, 0);
    out[c.key] = { earned, redeemed, adjusted, lastAdj, balance: earned - redeemed + adjusted, week };
  }
  return out;
}

// 조정 시각(ISO)을 앱 시간대 기준 날짜 문자열로
function adjDateStr(a) {
  if (!a || !a.created_at) return "";
  try { return dateToStr(new Date(new Date(a.created_at).toLocaleString("en-US", { timeZone: CFG.TIMEZONE }))); }
  catch { return ""; }
}
function fmtAdjPoints(p) { return (p > 0 ? "+" : "") + p + t("pts"); }

/* ---------- 렌더 ---------- */
const $ = sel => document.querySelector(sel);
// 승인 대기 체크 버튼 안의 시계 아이콘 (꽉 찬 주황 원 위에 흰 시계)
const CLOCK_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.6" fill="none" stroke="#fff" stroke-width="2.3"/><path d="M12 7.6V12l3.2 2" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function applyI18n() {
  document.documentElement.lang = lang === "en" ? "en" : "ko";
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
}

async function renderWeather() {
  const body = $("#weather-body");
  const fc = $("#weather-forecast");
  renderAirQuality(); // 미세먼지는 별도 조회 (실패해도 날씨 본체에 영향 없음)
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${CFG.LAT}&longitude=${CFG.LON}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=${encodeURIComponent(CFG.TIMEZONE)}&temperature_unit=fahrenheit&forecast_days=5`;
    const r = await fetch(u); const j = await r.json();
    const code = j.current.weather_code;
    const desc = weatherText(code);
    body.innerHTML = `
      <div class="wx-now">
        <span class="wx-emoji">${desc.emoji}</span>
        <span class="wx-temp">${Math.round(j.current.temperature_2m)}<span class="wx-unit">°F</span></span>
        <span class="wx-meta"><span class="wx-desc">${desc.text}</span><br><span class="wx-hilo">Min ${Math.round(j.daily.temperature_2m_min[0])}° · Max ${Math.round(j.daily.temperature_2m_max[0])}°</span></span>
      </div>`;
    renderWeatherAlert(weatherAlert((j.daily.weather_code || [])[0], (j.daily.temperature_2m_min || [])[0]), (j.daily.temperature_2m_max || [])[0]);
    renderTmrwHint(weatherAlert((j.daily.weather_code || [])[1], (j.daily.temperature_2m_min || [])[1]));
    if (fc) {
      fc.innerHTML = forecastDays(j).map((d, i) => `
        <div class="fc-cell${i === 0 ? " fc-today" : ""}">
          <div class="fc-label">${d.label} <span class="fc-date">${d.dateLabel}</span></div>
          <div class="fc-emoji">${d.emoji}</div>
          <div class="fc-temps">${d.min}°<span class="fc-lo">/${d.max}°</span></div>
        </div>`).join("");
    }
  } catch { body.textContent = "🌤️ —"; if (fc) fc.innerHTML = ""; renderWeatherAlert(null); renderTmrwHint(null); }
}
/* 앞으로 4일 예보 셀 데이터 (순수 함수: API 응답 → 표시용 배열; 4칸은 사용자 지시 2026-12-19) */
function forecastDays(j) {
  const days = lang === "en" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["일", "월", "화", "수", "목", "금", "토"];
  const d = (j && j.daily) || {};
  const times = d.time || [];
  return times.slice(0, 4).map((timeStr, i) => {
    const [y, m, dd] = String(timeStr).split("-").map(Number);
    const dow = new Date(y, (m || 1) - 1, dd || 1).getDay();
    return {
      label: i === 0 ? (lang === "en" ? `Today (${days[dow]})` : `오늘 (${days[dow]})`) : `(${days[dow]})`,
      dateLabel: m && dd ? `${m}/${dd}/${String(y).slice(2)}` : "",
      emoji: weatherText((d.weather_code || [])[i]).emoji,
      max: Math.round((d.temperature_2m_max || [])[i]),
      min: Math.round((d.temperature_2m_min || [])[i]),
    };
  });
}
function weatherText(code) {
  const map = [
    [0, "☀️", lang === "en" ? "Clear" : "맑음"], [1, "🌤️", lang === "en" ? "Mostly clear" : "대체로 맑음"],
    [2, "⛅", lang === "en" ? "Partly cloudy" : "부분적 흐림"], [3, "☁️", lang === "en" ? "Cloudy" : "흐림"],
    [45, "🌫️", lang === "en" ? "Fog" : "안개"], [48, "🌫️", lang === "en" ? "Fog" : "안개"],
    [51, "🌦️", lang === "en" ? "Drizzle" : "이슬비"], [53, "🌦️", lang === "en" ? "Drizzle" : "이슬비"], [55, "🌦️", lang === "en" ? "Drizzle" : "이슬비"],
    [61, "🌧️", lang === "en" ? "Rain" : "비"], [63, "🌧️", lang === "en" ? "Rain" : "비"], [65, "🌧️", lang === "en" ? "Heavy rain" : "강한 비"],
    [71, "🌨️", lang === "en" ? "Snow" : "눈"], [73, "🌨️", lang === "en" ? "Snow" : "눈"], [75, "🌨️", lang === "en" ? "Heavy snow" : "폭설"],
    [80, "🌦️", lang === "en" ? "Showers" : "소나기"], [95, "⛈️", lang === "en" ? "Thunderstorm" : "천둥번개"],
  ];
  const hit = map.find(([c]) => c === code);
  return hit ? { emoji: hit[1], text: hit[2] } : { emoji: "🌤️", text: "" };
}

/* 오늘 준비물 알림 판정 (순수 함수): 오늘 예보 코드와 최저기온(°F)으로 한 줄 알림 종류를 정합니다.
   우선순위는 눈 > 비 > 한파. 해당 없으면 null. 코드는 Open-Meteo WMO 코드 기준. */
const WX_RAIN_CODES = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];
const WX_SNOW_CODES = [71, 73, 75, 77, 85, 86];
function weatherAlert(code, minF) {
  if (WX_SNOW_CODES.includes(code)) return "snow";
  if (WX_RAIN_CODES.includes(code)) return "rain";
  if (typeof minF === "number" && Number.isFinite(minF) && minF <= 25) return "cold";
  return null;
}

/* 준비물 알림 줄 렌더: 비·눈·한파 알림이 우선이고, 없는 날은 오늘 최고기온 기준 옷차림 한 줄을 보여줍니다.
   날씨 타일 제목 옆 알약 자리만 쓰므로 타일 넓이에는 영향이 없습니다 (2026-12-19). */
function renderWeatherAlert(kind, maxF) {
  const el = $("#weather-alert");
  if (!el) return;
  let msg = "";
  if (kind === "rain") msg = "🌂 " + t("wxAlertRain");
  else if (kind === "snow") msg = "🧣 " + t("wxAlertSnow");
  else if (kind === "cold") msg = "🧥 " + t("wxAlertCold");
  else if (typeof maxF === "number" && Number.isFinite(maxF)) {
    if (maxF >= 78) msg = "👕 " + t("wxClothHot");
    else if (maxF >= 63) msg = "👕 " + t("wxClothMild");
    else if (maxF >= 49) msg = "🧥 " + t("wxClothJacket");
    else if (maxF >= 33) msg = "🧥 " + t("wxClothPadding");
    else msg = "🧥 " + t("wxClothFreezing");
  }
  el.textContent = msg;
  el.hidden = !msg;
}

/* 내일 준비물 힌트 (오늘 일정 타일): 내일 예보가 비·눈·한파일 때만 한 줄 보입니다. */
function renderTmrwHint(kind) {
  const el = $("#tmrw-hint");
  if (!el) return;
  const msg = kind === "rain" ? "🌂 " + t("wxTmrwRain")
    : kind === "snow" ? "🧣 " + t("wxTmrwSnow")
    : kind === "cold" ? "🧥 " + t("wxTmrwCold") : "";
  el.textContent = msg;
  el.hidden = !kind;
}

/* 미세먼지 알림 판정 (순수 함수): 미국 AQI가 있으면 그걸 우선 쓰고, 없으면 PM2.5(µg/m³)로 판정합니다.
   나쁨 기준: US AQI 101 이상(민감군 영향) 또는 PM2.5 35 초과. 데이터가 없으면 null(표시 없음). */
function airQualityAlert(usAqi, pm25) {
  if (typeof usAqi === "number" && Number.isFinite(usAqi)) return usAqi > 100 ? "bad" : null;
  if (typeof pm25 === "number" && Number.isFinite(pm25)) return pm25 > 35 ? "bad" : null;
  return null;
}

/* 미세먼지 알림 줄 렌더: 나쁜 날만 "오늘 추워요" 바와 같은 알약으로 보여줍니다. */
function renderDustAlert(kind, usAqi) {
  const el = $("#dust-alert");
  if (!el) return;
  if (kind === "bad") {
    el.textContent = "😷 " + t("dustAlertBad") + (typeof usAqi === "number" && Number.isFinite(usAqi) ? ` (AQI ${Math.round(usAqi)})` : "");
    el.hidden = false;
  } else {
    el.textContent = "";
    el.hidden = true;
  }
}

/* 미세먼지 조회 (Open-Meteo Air Quality API, 키 불필요). 날씨 본체와 분리해 실패해도 날씨 표시는 그대로 둡니다. */
async function renderAirQuality() {
  try {
    const u = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${CFG.LAT}&longitude=${CFG.LON}&current=pm2_5,us_aqi&timezone=${encodeURIComponent(CFG.TIMEZONE)}`;
    const r = await fetch(u);
    if (!r.ok) throw new Error("air quality " + r.status);
    const j = await r.json();
    const cur = (j && j.current) || {};
    renderDustAlert(airQualityAlert(cur.us_aqi, cur.pm2_5), cur.us_aqi);
  } catch { renderDustAlert(null); }
}

/* ---------- 오늘 점수 균형 (부모 모드 전용 카드) ---------- */
let balancePicks = []; // 현재 추천 조합 (항목별 추가 버튼이 인덱스로 참조)

// 후보(points>0) 중 합이 target에 가장 가까운 부분집합.
// 동점이면 target을 넘지 않는 쪽, 그다음 항목 수가 적은 쪽을 고릅니다.
function bestCombo(cands, target) {
  if (!cands.length || target <= 0) return [];
  if (cands.length > 20) { // 후보가 많으면 탐욕법으로 근사
    let sum = 0; const picked = [];
    for (const c of [...cands].sort((x, y) => y.points - x.points)) {
      if (sum + c.points <= target) { picked.push(c); sum += c.points; }
    }
    return picked;
  }
  let best = null;
  const total = 1 << cands.length;
  for (let mask = 1; mask < total; mask++) {
    let sum = 0; const items = [];
    for (let i = 0; i < cands.length; i++) if (mask & (1 << i)) { sum += cands[i].points; items.push(cands[i]); }
    const score = Math.abs(sum - target);
    const better = !best || score < best.score
      || (score === best.score && sum <= target && best.sum > target)
      || (score === best.score && (sum <= target) === (best.sum <= target) && items.length < best.items.length);
    if (better) best = { items, sum, score };
  }
  return best ? best.items : [];
}

async function renderBalance(tasks, weekday, dateStr) {
  const body = $("#balance-body");
  if (!body || !store) return;
  const totals = {};
  for (const c of CHILDREN) totals[c.key] = tasks.filter(x => x.child === c.key).reduce((s, x) => s + (x.points || 0), 0);
  const [a, b] = CHILDREN;
  const diff = Math.abs(totals[a.key] - totals[b.key]);
  let html = `<div class="balance-card"><div class="balance-main">${t("balAllDone")} ${childName(a.key)} <b>${totals[a.key]}${t("pts")}</b> · ${childName(b.key)} <b>${totals[b.key]}${t("pts")}</b>${diff ? ` · ${t("balDiff")} <b>${diff}${t("pts")}</b>` : ""}</div>`;
  balancePicks = [];
  if (!diff) {
    html += `<p class="empty">${t("balBalanced")}</p>`;
  } else {
    const lag = totals[a.key] < totals[b.key] ? a : b;
    const sched = (await store.getSchedules(weekday)).filter(s => s.child === lag.key && s.points > 0);
    const have = new Set(tasks.filter(x => x.child === lag.key).map(x => x.title));
    const cands = sched.filter(s => !have.has(s.title));
    if (!cands.length) {
      html += `<p class="empty">${t("balNoCand")}</p>`;
    } else {
      balancePicks = bestCombo(cands, diff).map(s => ({ child: lag.key, title: s.title, points: s.points, minutes: s.minutes || 0, time_required: !!s.time_required, time_label: s.time_label || "" }));
      const pickSum = balancePicks.reduce((s, p) => s + p.points, 0);
      html += `<div class="balance-rec-title">${t("balRecommend").replace("{name}", childName(lag.key))} · ${pickSum}${t("pts")}</div>`;
      html += balancePicks.map((p, i) => `<div class="balance-rec-row"><span class="time">${escapeHtml(p.time_label)}</span><span class="balance-rec-name">${escapeHtml(p.title)}</span><span class="pts-badge">${p.points}${t("pts")}</span><button class="btn btn-small btn-ok" type="button" data-bal-add="${i}">${t("balAdd")}</button></div>`).join("");
      if (balancePicks.length > 1) html += `<div class="balance-all-row"><button class="btn btn-small" type="button" data-bal-add-all="1">${t("balAddAll")}</button></div>`;
    }
  }
  // 주간 참고줄: 요일별 일과표(월~일) 기준 아이별 주간 총 가능 점수
  const week = { yerin: 0, ian: 0 };
  for (let wd = 1; wd <= 7; wd++) {
    const rows = await store.getSchedules(wd);
    for (const r of rows) if (week[r.child] !== undefined) week[r.child] += r.points || 0;
  }
  html += `<div class="balance-week">${t("balWeek")}: ${childName(a.key)} <b>${week[a.key]}${t("pts")}</b> · ${childName(b.key)} <b>${week[b.key]}${t("pts")}</b></div></div>`;
  body.innerHTML = html;
  body.querySelectorAll("[data-bal-add]").forEach(el => el.addEventListener("click", async () => {
    if (!parentUnlocked) return;
    const pick = balancePicks[Number(el.dataset.balAdd)];
    if (!pick) return;
    el.disabled = true;
    await store.addTask({ child: pick.child, date: dateStr, title: pick.title, points: pick.points, minutes: pick.minutes || 0, time_required: !!pick.time_required, time_label: pick.time_label });
    renderAll();
  }));
  const allBtn = body.querySelector("[data-bal-add-all]");
  if (allBtn) allBtn.addEventListener("click", async () => {
    if (!parentUnlocked) return;
    allBtn.disabled = true;
    for (const pick of balancePicks) {
      await store.addTask({ child: pick.child, date: dateStr, title: pick.title, points: pick.points, minutes: pick.minutes || 0, time_required: !!pick.time_required, time_label: pick.time_label });
    }
    renderAll();
  });
}

/* ---------- 일과표 관리 (부모 모드) ---------- */
async function renderSchedMgmt() {
  const list = $("#sched-mgmt-list");
  if (!list || !store) return;
  if (schedWeekday == null) schedWeekday = todayInfo().weekday;
  document.querySelectorAll("#sched-child-chips .chip").forEach(ch => ch.classList.toggle("is-on", ch.dataset.schild === schedChild));
  document.querySelectorAll("#sched-day-chips .chip").forEach(ch => ch.classList.toggle("is-on", Number(ch.dataset.sday) === schedWeekday));
  if (!parentUnlocked) { list.innerHTML = ""; return; }
  const rows = (await store.getSchedules(schedWeekday)).filter(s => s.child === schedChild)
    .sort((a, b) => timeToMinutes(a.time_label) - timeToMinutes(b.time_label) || a.sort - b.sort);
  list.innerHTML = rows.length ? rows.map(s => {
    if (editingSchedId === s.id) {
      return `<form class="edit-form" data-sched-form="${s.id}">
          <input name="sf-title" type="text" value="${escapeHtml(s.title)}" placeholder="${t("editTitlePh")}" maxlength="80" autocomplete="off">
          <input name="sf-time" type="text" value="${escapeHtml(s.time_label || "")}" placeholder="${t("editTimePh")}" maxlength="20" autocomplete="off">
          <label class="edit-pts">${t("editPtsLabel")} <input type="number" name="sf-points" min="0" max="20" step="1" value="${s.points}"></label>
          <label class="edit-pts">${t("editMinLabel")} <input type="number" name="sf-minutes" min="0" max="600" step="1" value="${s.minutes || 0}"></label>
          <label class="edit-pts edit-timereq"><input type="checkbox" name="sf-timereq" ${s.time_required ? "checked" : ""}> ${t("editTimerReqLabel")}</label>
          <span class="edit-actions">
            <button class="btn btn-small btn-ok" type="submit">${t("save")}</button>
            <button class="btn btn-small" type="button" data-sched-cancel="1">${t("cancel")}</button>
          </span>
        </form>`;
    }
    return `<div class="sched-mgmt-row">
        <span class="time">${escapeHtml(s.time_label || "")}</span>
        <span class="title">${escapeHtml(s.title)}</span>
        <span class="pts-badge ${s.points ? "" : "zero"}">${s.points ? s.points + t("pts") : "✓"}</span>${s.minutes > 0 ? `
        <span class="timer-badge${s.time_required ? " req" : ""}">⏱ ${s.minutes}${t("timerUnit")}${s.time_required ? ` · ${t("timerReqShort")}` : ""}</span>` : ""}
        <span class="task-actions"><button type="button" class="btn btn-small" data-sched-edit="${s.id}" title="${t("edit")}">✎</button><button type="button" class="btn btn-small" data-sched-del="${s.id}" title="삭제">✕</button></span>
      </div>`;
  }).join("") : `<p class="empty">${t("scheduleEmpty")}</p>`;

  list.querySelectorAll("[data-sched-edit]").forEach(el => el.addEventListener("click", () => {
    editingSchedId = Number(el.dataset.schedEdit);
    renderSchedMgmt();
  }));
  list.querySelectorAll("[data-sched-del]").forEach(el => el.addEventListener("click", async () => {
    const id = Number(el.dataset.schedDel);
    const item = rows.find(s => s.id === id);
    if (!(await askDeleteConfirm(item ? item.title : ""))) return; // 확인 창에서 Yes를 눌렀을 때만 삭제
    if (editingSchedId === id) editingSchedId = null;
    await store.deleteSchedule(id); // 원본 일과표에서 삭제. 오늘 이미 만들어진 항목은 그대로.
    renderAll(); // 균형 카드(주간 합계·추천)도 현재 점수 기준으로 함께 갱신
  }));
  list.querySelectorAll("[data-sched-cancel]").forEach(el => el.addEventListener("click", () => {
    editingSchedId = null;
    renderSchedMgmt();
  }));
  list.querySelectorAll("[data-sched-form]").forEach(f => f.addEventListener("submit", async e => {
    e.preventDefault();
    const title = f.querySelector("[name='sf-title']").value.trim();
    if (!title) return;
    const time_label = f.querySelector("[name='sf-time']").value.trim();
    let points = Number(f.querySelector("[name='sf-points']").value);
    if (!Number.isFinite(points)) points = 0;
    points = Math.min(20, Math.max(0, Math.round(points)));
    let minutes = Number(f.querySelector("[name='sf-minutes']").value);
    if (!Number.isFinite(minutes)) minutes = 0;
    minutes = Math.min(600, Math.max(0, Math.round(minutes)));
    const treqEl = f.querySelector("[name='sf-timereq']");
    const time_required = !!(treqEl && treqEl.checked);
    const sid = Number(f.dataset.schedForm);
    // 전파용으로 바꾸기 전 행(아이·제목)을 먼저 확보합니다 (제목을 바꿔도 오늘 항목은 옛 제목으로 찾습니다).
    let orig = null;
    try { orig = (await store.getSchedules(schedWeekday)).find(s => s.id === sid) || null; } catch { orig = null; }
    await store.updateSchedule(sid, { title, time_label, points, minutes, time_required });
    // 전파: 오늘 이미 생성된 같은 항목이 아직 todo이면 점수·분·시간 확인을 함께 반영 (완료·승인된 항목은 제외).
    let appliedToday = false;
    if (orig) {
      try { appliedToday = await store.updateTodayTaskByTitle(orig.child, todayInfo().dateStr, orig.title, { points, minutes, time_required }); } catch { appliedToday = false; }
    }
    editingSchedId = null;
    await renderAll(); // 균형 카드(주간 합계·추천)도 현재 점수 기준으로 함께 갱신
    if (appliedToday) { const sm = $("#sched-msg"); if (sm) flash(sm, t("propagatedToday")); }
  }));
}

/* ---------- 메뉴 음식 사진 (Openverse 무료 이미지, localStorage 캐시) ---------- */
const MENU_PHOTO_KEY = "fd_menu_photos_v1";
const menuPhotoPending = new Set(); // 조회 중인 음식 이름 (중복 요청 방지)

function menuPhotoCache() {
  try { return JSON.parse(localStorage.getItem(MENU_PHOTO_KEY) || "{}"); } catch { return {}; }
}
function menuPhotoCacheSet(key, val) {
  try {
    const c = menuPhotoCache();
    c[key] = val;
    localStorage.setItem(MENU_PHOTO_KEY, JSON.stringify(c));
  } catch { /* 저장 실패 시 캐시 없이 동작 */ }
}

// 후보 사진을 점수화합니다: 가로형·고해상도·실제 음식 사진을 우선, 일러스트/그림은 후순위.
function scoreMenuPhoto(r) {
  let s = 0;
  const w = r.width || 0, h = r.height || 0;
  if (w >= 1000) s += 3; else if (w >= 600) s += 2; else if (!w) s -= 1;
  if (w && h) { if (w > h) s += 2; else if (w === h) s += 1; else s -= 1; }
  if (r.category === "photograph") s += 2;
  const text = `${r.title || ""} ${(r.tags || []).map(tg => tg.name || "").join(" ")}`.toLowerCase();
  if (/(illustrat|vector|drawing|cartoon|clipart|clip-art|logo|icon|painting|sketch|anime)/.test(text)) s -= 4;
  return s;
}

// Openverse에서 음식 사진 한 장을 찾습니다. 후보 여러 장 중 가장 어울리는 것을 골라 반환. 못 찾으면 null.
async function fetchMenuPhoto(text) {
  const tries = [text];
  const firstChunk = text.split(/[\s,·/]+/).filter(Boolean)[0];
  if (firstChunk && firstChunk !== text) tries.push(firstChunk);
  for (const q of tries) {
    try {
      const res = await fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=10`);
      if (!res.ok) continue;
      const data = await res.json();
      const cands = (data.results || []).filter(r => r.thumbnail || r.url);
      if (!cands.length) continue;
      const best = cands
        .map((r, i) => ({ r, i, s: scoreMenuPhoto(r) }))
        .sort((a, b) => b.s - a.s || a.i - b.i)[0].r;
      return { thumb: best.thumbnail || best.url, full: best.url || best.thumbnail };
    } catch { /* 네트워크 실패 시 다음 후보로 */ }
  }
  return null;
}

// 메뉴 행의 사진 자리를 채웁니다: 캐시가 있으면 즉시, 없으면 비동기로 조회 후 그 행만 갱신.
function fillMenuPhotos(menus) {
  for (const m of menus) {
    const slot = document.querySelector(`[data-menu-photo="${m.id}"]`);
    if (!slot) continue;
    const key = String(m.text || "").trim();
    if (!key) continue;
    const cached = menuPhotoCache()[key];
    if (cached && cached.thumb) { setMenuPhotoImg(slot, cached); continue; }
    if (cached && cached.miss && Date.now() - cached.miss < 24 * 3600 * 1000) continue; // 최근에 못 찾은 음식은 하루 동안 재조회 안 함
    if (menuPhotoPending.has(key)) continue;
    menuPhotoPending.add(key);
    fetchMenuPhoto(key).then(found => {
      menuPhotoPending.delete(key);
      if (found) {
        menuPhotoCacheSet(key, found);
        const el = document.querySelector(`[data-menu-photo="${m.id}"]`);
        if (el) setMenuPhotoImg(el, found);
      } else {
        menuPhotoCacheSet(key, { miss: Date.now() });
      }
    }).catch(() => menuPhotoPending.delete(key));
  }
}

// 사진 자리에 이미지를 넣습니다. 썸네일 실패 시 원본, 그것도 실패하면 자리 표시로 복귀.
function setMenuPhotoImg(slot, photo) {
  const img = new Image();
  img.alt = "";
  img.loading = "lazy";
  img.referrerPolicy = "no-referrer";
  img.addEventListener("error", () => {
    if (img.src !== photo.full && photo.full) { img.src = photo.full; return; }
    slot.innerHTML = `<span class="menu-photo-ph" aria-hidden="true">🍽️</span>`;
  });
  img.src = photo.thumb;
  slot.innerHTML = "";
  slot.appendChild(img);
}

/* ---------- 내일 미리보기 (16:00부터 자정까지, 할 일 타일 안 한 줄) ----------
   내일 요일의 일과표(weekday_schedules) 항목 수를 아이별로 짧게 요약합니다.
   표시 조건은 저녁 모드(18:00)와 별개로 16:00부터입니다. */
/* ---------- 전부 완료 연속 기록 (streak) ----------
   오늘 포함, tasks 기록이 있는 날만 거슬러 세는 연속 전부 완료 일수입니다.
   기록이 없는 날(주말 등 자동 생성이 없는 날)은 건너뛰고,
   기록이 있는데 전부 완료(done)가 아닌 날에서 멈춥니다. 최대 30일 전까지만 봅니다. */
async function computeStreak(childKey, todayStr) {
  let streak = 1; // 오늘 (호출 조건: 오늘 전부 완료)
  const d = new Date(todayStr + "T12:00:00");
  for (let i = 0; i < 30; i++) {
    d.setDate(d.getDate() - 1);
    let rows = null;
    try { rows = await store.getTasks(dateToStr(d)); } catch { break; }
    const mine = (rows || []).filter(x => x.child === childKey);
    if (!mine.length) continue;
    if (mine.every(x => x.status === "done")) streak++;
    else break;
  }
  return streak;
}

/* 오늘 일정 타일: 테이블이 없거나 일정이 없으면 영역만 비웁니다.
   events는 renderAll이 한 번만 조회해 넘깁니다 (null = 조회 실패).
   아빠 도착 행은 일반 목록에서 분리해, 스크롤 영역 밖 타일 맨 아래에 고정 표시합니다.
   도착 행이 없으면 도착 줄 자체를 숨깁니다 (빈 자리·안내 문구 없음). */
/* 아이들이 알 필요 없는 어른 일정(카드 결제·청구·대출 등)은 보드에 표시하지 않습니다 (2026-12-19).
   데이터는 그대로 두고 화면에서만 거릅니다. 부모 패널 관리 목록에는 계속 보입니다. */
/* 오늘 일정 타일에는 아이들 일정만 넣습니다 (사용자 지시 2026-12-20): 아이 이름이나 아이 프로그램이
   제목에 있는 일정만 표시하고, 그 외(어른 생일·결제·부모 일정 등)는 전부 숨깁니다. */
const KID_EVENT_ALLOW = /예린|예준|Irene|Ian|KidsStrong|KidStrong|KidsUnited|AWANA|Awana|순모임/i;
function kidVisibleEvent(e) { return KID_EVENT_ALLOW.test((e && e.title) || ""); }

/* 상단 4타일 넓이를 내용 양에 따라 자동으로 조절합니다 (2026-12-19 사용자 승인).
   날씨 고정, 일정은 개수, 대화창은 부모 말 길이, 메뉴는 개수 기준. 최소·최대 넓이를 보장합니다. */
let dynCounts = { events: 0, menus: 0, parentChars: 0 };
function applyTopWidths() {
  const grid = document.querySelector(".grid");
  if (!grid) return;
  if (!window.matchMedia("(min-width: 760px)").matches) { grid.style.gridTemplateColumns = ""; return; }
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wSchedule = clamp(0.62 + 0.10 * dynCounts.events + 0.016 * Math.max(0, (dynCounts.schedChars || 0) - 12), 0.62, 1.50);
  const wParents = clamp(0.88 + 0.014 * dynCounts.parentChars, 0.88, 1.40);
  const wMenu = clamp(0.70 + 0.17 * dynCounts.menus, 0.70, 1.50);
  grid.style.gridTemplateColumns = `1fr ${wSchedule.toFixed(2)}fr ${wParents.toFixed(2)}fr ${wMenu.toFixed(2)}fr`;
  if (typeof placeRails === "function") placeRails();
}
window.addEventListener("resize", () => { applyTopWidths(); });

/* 일정 제목은 절대 줄바꿈하지 않습니다 (사용자 지시 2026-12-19 밤): 섹션 넓이 다이나믹 사이징으로 먼저 넓히고,
   그래도 넘치면 글자를 단계적으로 줄여 한 줄에 넣습니다. */
function fitScheduleTitles(list) {
  requestAnimationFrame(() => {
    if (!list) return;
    const items = [...list.querySelectorAll("li")];
    items.forEach(li => { li.style.fontSize = ""; });
    let size = parseFloat(getComputedStyle(items[0] || list).fontSize) || 15.7;
    const over = () => items.some(li => { const t = li.querySelector(".ev-title"); return t && t.scrollWidth > t.clientWidth + 1; });
    let guard = 0;
    while (over() && size > 11 && guard++ < 12) {
      size -= 1;
      items.forEach(li => { li.style.fontSize = size + "px"; });
    }
  });
}

/* 행 높이·간격 통일 (사용자 지시 2026-12-20): .kid-rows를 CSS 그리드로 두고, 행 개수가 많은 쪽 기준으로
   grid-template-rows: repeat(최대개수, 1fr)를 양쪽에 똑같이 겁니다. 측정값에 의존하지 않는 구조라
   실기기에서도 행 높이가 어긋나지 않습니다. 적은 쪽은 아래 빈 칸이 남고, 넘치면 스크롤됩니다. */

function renderDayEvents(events) {
  const list = $("#day-events-list");
  const empty = $("#day-events-empty");
  const arrBox = $("#day-arrival");
  const arrTime = $("#day-arrival-time");
  if (!list) return;
  let arrival = Array.isArray(events) ? findArrival(events) : null;
  // 도착 시각이 지나고 30분이 더 지나면 도착 표시는 자동으로 리셋됩니다 (사용자 지시 2026-12-18).
  if (arrival && arrival.start_label) {
    const mm = String(arrival.start_label).match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (mm) {
      let hh = Number(mm[1]) % 12; if (/pm/i.test(mm[3])) hh += 12;
      const now = nowInTZ(CFG.TIMEZONE);
      if (now.getHours() * 60 + now.getMinutes() > hh * 60 + Number(mm[2]) + 30) arrival = null;
    }
  }
  const normal = Array.isArray(events) ? events.filter(e => e.title !== ARRIVAL_TITLE && kidVisibleEvent(e)) : [];
  dynCounts.events = normal.length;
  dynCounts.schedChars = normal.reduce((mx, e) => Math.max(mx, String(e.title || "").length), 0);
  applyTopWidths();
  if (arrBox) {
    arrBox.hidden = !arrival;
    if (arrival && arrTime) arrTime.textContent = arrival.start_label || "";
  }
  list.innerHTML = normal.map(ev => `<li><span class="ev-time">${ev.all_day ? t("allDay") : escapeHtml(ev.start_label || "")}</span><span class="ev-title">${escapeHtml(ev.title)}</span></li>`).join("");
  // 일정 개수에 따라 글자·간격을 키우고 줄입니다 (dynamic sizing, 사용자 지시 2026-12-19): 적으면 크게 채우고 많으면 촘촘히.
  list.dataset.size = normal.length <= 2 ? "xl" : normal.length === 3 ? "lg" : normal.length === 4 ? "md" : "sm";
  fitScheduleTitles(list);
  if (empty) { empty.textContent = t("scheduleEmpty"); empty.hidden = normal.length > 0 || !!arrival; }
}

/* 다가오는 일정 날짜 라벨: "12/19 (토)" (영어 모드는 "12/19 (Sat)") */
function upcomingDateLabel(dateStr) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const wd = new Date(y, (m || 1) - 1, d || 1).getDay();
  return fmtMDY(y, m, d, wd);
}

/* 부모 패널의 오늘 일정 관리 목록: 오늘 일정을 그대로 보여주고 항목별 삭제 버튼을 답니다.
   아빠 도착 행은 전용 입력 줄에서 따로 관리하므로 이 목록에서는 제외합니다.
   events가 null(조회 실패)이면 빈 상태로만 표시합니다. */
function renderDayEventMgmt(events) {
  const list = $("#dayevent-mgmt-list");
  const empty = $("#dayevent-mgmt-empty");
  if (!list) return;
  // 오늘 일정만 관리합니다. 미래 일정은 보드에서 뺀 것과 같은 이유로 여기에도 표시하지 않습니다 (2026-12-17 사용자 지시).
  const rows = (Array.isArray(events) ? events : []).filter(e => e.title !== ARRIVAL_TITLE);
  list.innerHTML = rows.map(ev => `<li class="menu-mgmt-row"><span class="ev-time">${ev.all_day ? t("allDay") : escapeHtml(ev.start_label || "")}</span><span class="menu-mgmt-name">${escapeHtml(ev.title)}</span><button class="btn btn-small" type="button" data-del-dayevent="${ev.id}">${t("delMenu")}</button></li>`).join("");
  const allRows = rows;
  if (empty) empty.hidden = allRows.length > 0;
  list.querySelectorAll("[data-del-dayevent]").forEach(el => el.addEventListener("click", async () => {
    if (!parentUnlocked) return;
    const ev = allRows.find(e => e.id === Number(el.dataset.delDayevent));
    if (!(await askDeleteConfirm(ev ? ev.title : ""))) return; // 확인 창에서 Yes를 눌렀을 때만 삭제
    try { await store.deleteDayEvent(Number(el.dataset.delDayevent)); } catch { /* 실패해도 아래 재렌더로 상태 확인 */ }
    renderAll();
  }));
}

/* 부모 패널의 아빠 도착 입력 줄: 오늘 저장된 값이 있으면 불러와 보여주고,
   지우기 버튼은 도착 행이 있을 때만 활성화합니다. 입력 중(포커스 상태)에는 재렌더가 값을 덮지 않습니다. */
function renderArrivalForm(events) {
  const input = $("#dadarrival-time");
  if (!input) return;
  const arrival = Array.isArray(events) ? findArrival(events) : null;
  const clearBtn = $("#dadarrival-clear");
  if (clearBtn) clearBtn.disabled = !arrival;
  if (document.activeElement !== input) input.value = arrival ? labelToTimeValue(arrival.start_label) : "";
}

/* ---------- 안내문 사진 → 일정 (파일럿) ----------
   사진은 이 기기 브라우저 안에서만 OCR(Tesseract.js)하고 파일 자체는 어디에도 저장하지 않습니다.
   저장되는 건 아래 후보 행에서 사용자가 확인한 날짜·제목 텍스트뿐입니다. */
let tesseractLoad = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (tesseractLoad) return tesseractLoad;
  tesseractLoad = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.0.5/dist/tesseract.min.js";
    s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error("tesseract missing")));
    s.onerror = () => reject(new Error("tesseract load failed"));
    document.head.appendChild(s);
  });
  return tesseractLoad;
}
// OCR 전에 긴 변 2000px로 줄인 canvas로 바꿉니다 (브라우저가 못 읽는 형식이면 throw → 실패 안내).
async function noticePreprocess(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("image decode failed"));
      i.src = url;
    });
    const scale = Math.min(1, 2000 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function syncNoticeAddAll() {
  const row = $("#notice-addall-row");
  const box = $("#notice-candidates");
  if (row) row.hidden = !(box && box.querySelector(".notice-row"));
}
// 파서 후보를 편집 가능한 행으로 그립니다. 행 자체가 입력 상태의 원본이라, 저장 시점에 DOM에서 값을 읽습니다.
function renderNoticeCandidates(cands) {
  const box = $("#notice-candidates");
  if (!box) return;
  box.innerHTML = (cands || []).map(c => `
    <div class="notice-row">
      <input type="date" data-nc-date value="${escapeHtml(c.date || "")}">
      <input type="text" data-nc-time value="${escapeHtml(c.timeLabel || "")}" placeholder="${t("noticeTimePh")}" maxlength="30" autocomplete="off">
      <input type="text" data-nc-title value="${escapeHtml(c.title || "")}" placeholder="${t("noticeTitlePh")}" maxlength="80" autocomplete="off">
      <select data-nc-dest>
        <option value="event">${t("noticeDestEvent")}</option>
        <option value="prep">${t("noticeDestPrep")}</option>
      </select>
      <button class="btn btn-small btn-primary" type="button" data-nc-add>${t("noticeAdd")}</button>
      <button class="btn btn-small" type="button" data-nc-del>${t("noticeRemove")}</button>
    </div>`).join("");
  box.querySelectorAll("[data-nc-add]").forEach(el => el.addEventListener("click", async () => {
    const row = el.closest(".notice-row");
    if (row && (await saveNoticeRow(row))) flash($("#notice-status"), t("noticeSaved"));
  }));
  box.querySelectorAll("[data-nc-del]").forEach(el => el.addEventListener("click", () => {
    const row = el.closest(".notice-row");
    if (row) row.remove();
    syncNoticeAddAll();
  }));
  syncNoticeAddAll();
}
// 후보 한 행 저장: 일정이면 day_events, 준비물이면 prep 리스트로 넣고 성공한 행만 지웁니다.
async function saveNoticeRow(row) {
  if (!parentUnlocked) return false;
  const date = row.querySelector("[data-nc-date]").value;
  const time = row.querySelector("[data-nc-time]").value.trim();
  const title = row.querySelector("[data-nc-title]").value.trim();
  const dest = row.querySelector("[data-nc-dest]").value;
  if (!title) { flash($("#notice-status"), t("dayEventNeedTitle")); return false; }
  try {
    if (dest === "prep") await store.addListItem("prep", title);
    else await store.addDayEvent(date || todayInfo().dateStr, title, time);
  } catch { flash($("#notice-status"), t("saveFailed")); return false; }
  row.remove();
  syncNoticeAddAll();
  await renderAll();
  return true;
}
async function onNoticeFile(file) {
  const status = $("#notice-status");
  if (!file || !status) return;
  try {
    status.textContent = t("noticeReading").replace("{n}", 0);
    const Tesseract = await loadTesseract();
    const canvas = await noticePreprocess(file);
    const { data } = await Tesseract.recognize(canvas, "kor+eng", {
      logger: m => {
        if (m && m.status === "recognizing text") {
          status.textContent = t("noticeReading").replace("{n}", Math.round((m.progress || 0) * 100));
        }
      },
    });
    const cands = parseNoticeText(data && data.text, todayInfo().dateStr);
    renderNoticeCandidates(cands);
    status.textContent = t("noticeFound").replace("{n}", cands.length);
  } catch {
    status.textContent = t("noticeFail");
  }
}

/* 부모 패널의 오늘 할 일 관리: 오늘 tasks를 아이별로 보여주고 패널 안에서 바로 수정·삭제합니다.
   폰(759px 이하)에서는 부모 패널이 화면 전체를 덮어 보드의 ✎·✕에 닿을 수 없어서,
   같은 편집 폼(data-edit-form → onEditSave)과 같은 삭제 흐름(onDeleteTask → askDeleteConfirm)을
   패널 안에서도 쓸 수 있게 한 섹션입니다. 보드 쪽 버튼 동작은 건드리지 않습니다.
   보호 규칙도 보드와 동일: 아직 안 한(todo) 항목만 ✎·✕가 있고, 승인 대기·완료 항목은 버튼이 없습니다. */
function renderTodayMgmt(tasks) {
  const list = $("#today-mgmt-list");
  if (!list) return;
  if (!parentUnlocked) { list.innerHTML = ""; return; }
  const stateOf = x => x.status === "pending"
    ? { cls: "is-pending", label: t("pendingTitle") }
    : x.status === "done"
      ? { cls: "is-done", label: t("stateDone") }
      : { cls: "is-todo", label: t("stateTodo") };
  let html = "";
  for (const c of CHILDREN) {
    const items = (tasks || []).filter(x => x.child === c.key);
    if (!items.length) continue;
    html += `<div class="today-mgmt-child">${childName(c.key)}</div>`;
    html += items.map(x => {
      if (editingTaskId === x.id && x.status === "todo") {
        // 보드와 완전히 같은 편집 폼: 제출·취소는 renderAll 끝의 공통 바인딩(data-edit-form/data-edit-cancel)이 처리합니다.
        return `<form class="edit-form" data-edit-form="${x.id}">
          <input name="ef-title" type="text" value="${escapeHtml(x.title)}" placeholder="${t("editTitlePh")}" maxlength="80" autocomplete="off">
          <input name="ef-time" type="text" value="${escapeHtml(x.time_label || "")}" placeholder="${t("editTimePh")}" maxlength="20" autocomplete="off">
          <label class="edit-pts">${t("editPtsLabel")} <input type="number" name="ef-points" min="0" max="20" step="1" value="${x.points}"></label>
          <label class="edit-pts">${t("editMinLabel")} <input type="number" name="ef-minutes" min="0" max="600" step="1" value="${x.minutes || 0}"></label>
          <label class="edit-pts edit-timereq"><input type="checkbox" name="ef-timereq" ${x.time_required ? "checked" : ""}> ${t("editTimerReqLabel")}</label>
          <span class="edit-actions">
            <button class="btn btn-small btn-ok" type="submit">${t("save")}</button>
            <button class="btn btn-small" type="button" data-edit-cancel="1">${t("cancel")}</button>
          </span>
        </form>`;
      }
      const st = stateOf(x);
      const editable = x.status === "todo";
      return `<div class="today-mgmt-row">
        <span class="time">${escapeHtml(x.time_label || "")}</span>
        <span class="title">${escapeHtml(x.title)}</span>
        <span class="pts-badge ${x.points ? "" : "zero"}">${x.points ? x.points + t("pts") : "✓"}</span>
        <span class="today-state ${st.cls}">${st.label}</span>${editable ? `
        <span class="task-actions"><button type="button" class="btn btn-small" data-today-edit="${x.id}" title="${t("edit")}">✎</button><button type="button" class="btn btn-small" data-today-del="${x.id}" title="삭제">✕</button></span>` : ""}
      </div>`;
    }).join("");
  }
  list.innerHTML = html || `<p class="empty">${t("todayMgmtEmpty")}</p>`;
  list.querySelectorAll("[data-today-edit]").forEach(el => el.addEventListener("click", () => {
    editingTaskId = Number(el.dataset.todayEdit);
    renderAll().then(() => {
      const inp = list.querySelector(".edit-form input[name='ef-title']");
      if (inp) { inp.focus(); inp.select(); }
    });
  }));
  list.querySelectorAll("[data-today-del]").forEach(el => el.addEventListener("click", async () => {
    await onDeleteTask(Number(el.dataset.todayDel)); // 오늘 항목 삭제 공통 흐름 (확인 창 포함)
  }));
}

/* 오늘 일정 → 할 일 추천 (부모 모드 전용, 균형 카드 아래):
   학원·레슨·활동으로 보이는 일정만 골라, 아이별로 골라 오늘 목록에 넣을 수 있게 합니다. */
const ACTIVITY_KEYWORDS = ["학원", "레슨", "수업", "클래스", "수영", "피아노", "바이올린", "태권도", "발레", "축구", "야구", "농구", "코딩", "미술", "댄스", "체스",
  "KidStrong", "Swim", "Piano", "Violin", "Class", "Lesson", "Ballet", "Soccer", "Baseball", "Coding", "Dance", "Chess", "Taekwondo"];
function looksLikeActivity(title) {
  const s = String(title || "");
  const lower = s.toLowerCase();
  if (ACTIVITY_KEYWORDS.some(k => lower.includes(k.toLowerCase()))) return true;
  if (s.includes("예린") || s.includes("예준")) return true; // 아이 이름이 들어간 일정
  return /\bye-?rin\b|\bian\b/i.test(s);
}

function renderEventRecs(events, tasks, dateStr) {
  const body = $("#event-rec-body");
  if (!body) return;
  if (!events || !events.length) { body.innerHTML = ""; return; }
  const have = { yerin: new Set(), ian: new Set() };
  for (const tk of tasks) if (have[tk.child]) have[tk.child].add(tk.title);
  const recs = events.filter(ev => ev.title !== ARRIVAL_TITLE && looksLikeActivity(ev.title))
    .map(ev => ({ ev, kids: CHILDREN.filter(c => !have[c.key].has(ev.title)) }))
    .filter(r => r.kids.length); // 두 아이 모두 이미 오늘 목록에 있으면 추천에서 제외
  if (!recs.length) { body.innerHTML = ""; return; }
  body.innerHTML = `<div class="balance-card event-rec-card"><div class="balance-rec-title">🗓️ ${t("evRecTitle")}</div>` +
    recs.map((r, i) => `<div class="balance-rec-row"><span class="time">${r.ev.all_day ? t("allDay") : escapeHtml(r.ev.start_label || "")}</span><span class="balance-rec-name">${escapeHtml(r.ev.title)}</span><label class="ev-rec-pts">${t("editPtsLabel")} <input type="number" min="0" max="20" step="1" value="2" data-ev-pts="${i}"></label>${r.kids.map(c => `<button class="btn btn-small btn-ok" type="button" data-ev-add="${i}" data-ev-child="${c.key}">${t("evAddTo").replace("{name}", childName(c.key))}</button>`).join("")}</div>`).join("") + `</div>`;
  body.querySelectorAll("[data-ev-add]").forEach(el => el.addEventListener("click", async () => {
    if (!parentUnlocked) return;
    const rec = recs[Number(el.dataset.evAdd)];
    if (!rec) return;
    const inp = body.querySelector(`[data-ev-pts="${el.dataset.evAdd}"]`);
    let points = Math.round(Number(inp && inp.value));
    if (!Number.isFinite(points)) points = 2;
    points = Math.min(20, Math.max(0, points));
    el.disabled = true;
    await store.addTask({ child: el.dataset.evChild, date: dateStr, title: rec.ev.title, points, time_label: rec.ev.all_day ? "" : (rec.ev.start_label || "") });
    renderAll();
  }));
}

/* 부모님 말씀: 보드 섹션(작성자별 최신 1개씩)과 부모 패널의 현재 코멘트 목록을 함께 그립니다.
   notes가 null이면 조회 실패(테이블 없음 등) → 보드 섹션은 숨기고 패널에만 안내를 남깁니다. */
/* 부모 말은 글자 크기를 줄이지 않고 한 줄로만 보여줍니다 (줄바꿈 금지 + 여백 제거로 해결, 2026-12-19) */
function fitParentLines() { /* 호환용 빈 함수: 자동 축소는 하지 않습니다 */ }

function renderParentNotes(notes) {
  const tile = $("#parents-tile");
  const lines = $("#parents-lines");
  const grid = document.querySelector(".grid");
  const latest = {};
  if (Array.isArray(notes)) {
    for (const n of notes) { if (!latest[n.author]) latest[n.author] = n; } // 조회가 최신순이라 첫 건이 최신
  }
  const shown = ["dad", "mom"].filter(a => latest[a]);
  if (tile && lines) {
    // 타일은 아이들 한마디 쓰기 버튼의 자리이기도 해서, 부모 코멘트가 없어도 숨기지 않습니다 (v42).
    lines.innerHTML = shown.map(a => `<p class="parent-line"><span class="parent-who">${a === "dad" ? t("noteDad") : t("noteMom")}</span>${escapeHtml(latest[a].body)}</p>`).join("");
    dynCounts.parentChars = shown.reduce((mx, a) => Math.max(mx, (latest[a].body || "").length), 0); applyTopWidths();
    fitParentLines();
    tile.hidden = false;
    if (grid) grid.classList.toggle("has-notes", shown.length > 0);
  }
  const cur = $("#note-current");
  if (cur) {
    if (notes === null) {
      cur.innerHTML = `<p class="empty">${t("noteLoadFail")}</p>`;
    } else if (!shown.length) {
      cur.innerHTML = `<p class="empty">${t("noteEmpty")}</p>`;
    } else {
      cur.innerHTML = shown.map(a => `<div class="note-current-row"><span class="parent-who">${a === "dad" ? t("noteDad") : t("noteMom")}</span><span class="note-current-body">${escapeHtml(latest[a].body)}</span><button class="btn btn-small" type="button" data-del-note="${latest[a].id}">${t("noteDelete")}</button></div>`).join("");
      cur.querySelectorAll("[data-del-note]").forEach(el => el.addEventListener("click", async () => {
        const note = (notes || []).find(n => n.id === Number(el.dataset.delNote));
        if (!(await askDeleteConfirm(note ? note.body : ""))) return; // 확인 창에서 Yes를 눌렀을 때만 삭제
        try { await store.deleteParentNote(Number(el.dataset.delNote)); } catch { /* 실패해도 아래 재렌더로 상태 확인 */ }
        renderAll();
      }));
    }
  }
}

/* ---------- 장보기·준비물 리스트 ----------
   보드 오른쪽 기둥(메뉴 아래) 섹션. 항목 탭 = 체크 토글 (PIN 없음, 온 가족 가능).
   추가·삭제는 부모 모드 전용입니다. items가 null이면 조회 실패(테이블 없음 등) → 안내만 표시합니다. */
const LIST_SECTIONS = [
  { key: "shopping", icon: "🛒", labelKey: "listShopping" },
  { key: "prep", icon: "🎒", labelKey: "listPrep" },
];
let todayListCache = []; // 탭 토글이 재조회 없이 참조할 캐시 (renderAll이 갱신)

function renderListItems(items) {
  todayListCache = Array.isArray(items) ? items : [];
  // 장보기·준비물은 각각 따로 타일이라 섹션별로 자기 타일에만 그립니다 (소제목 없음).
  for (const s of LIST_SECTIONS) {
    const box = $(s.key === "shopping" ? "#list-shopping" : "#list-prep");
    if (!box) continue;
    if (items === null) {
      box.innerHTML = `<p class="empty">${t("listLoadFail")}</p>`;
      continue;
    }
    const mine = todayListCache.filter(i => i.section === s.key);
    const cnt = document.querySelector(s.key === "shopping" ? "#count-shopping" : "#count-prep");
    if (cnt) { const left = mine.filter(i => !i.done).length; cnt.textContent = left ? "· " + left : ""; }
    box.innerHTML = mine.length ? mine.map(i => `
      <button type="button" class="list-item${i.done ? " is-done" : ""}" data-list-toggle="${i.id}" aria-pressed="${i.done ? "true" : "false"}">
        <span class="list-check" aria-hidden="true">${i.done ? "✓" : ""}</span>
        <span class="list-title">${escapeHtml(i.title)}</span>
      </button>`).join("")
      : `<p class="empty list-group-empty">${t("listEmpty")}</p>`;
    box.querySelectorAll("[data-list-toggle]").forEach(el => el.addEventListener("click", () => onListToggle(Number(el.dataset.listToggle))));
  }
}

/* 세로 탭 위치: 오늘 할일 타일의 오른쪽 테두리에 붙이고 높이를 타일의 절반씩 나눠 가집니다 */
function placeRails() {
  const tasks = document.querySelector(".tile-tasks");
  if (!tasks) return;
  const panel = document.querySelector("#parent-panel");
  const railMode = window.matchMedia("(min-width: 760px)").matches && (!panel || panel.hidden);
  const r = tasks.getBoundingClientRect();
  [".tile-shopping", ".tile-prep"].forEach((sel, i) => {
    const tile = document.querySelector(sel);
    if (!tile || tile.classList.contains("peek-open")) return;
    if (!railMode) { tile.style.left = ""; tile.style.top = ""; tile.style.height = ""; return; }
    tile.style.left = (r.right - 30) + "px";
    tile.style.top = (i === 0 ? r.top : r.top + r.height / 2) + "px";
    tile.style.height = (r.height / 2) + "px";
  });
  // 왼쪽 탭: 위 = 내일, 아래 = 어제 (할일 타일 왼쪽 테두리)
  [".side-tomorrow", ".side-yesterday"].forEach((sel, i) => {
    const tile = document.querySelector(sel);
    if (!tile || tile.classList.contains("peek-open")) return;
    if (!railMode) { tile.style.left = ""; tile.style.top = ""; tile.style.height = ""; return; }
    tile.style.left = r.left + "px";
    tile.style.top = (i === 0 ? r.top : r.top + r.height / 2) + "px";
    tile.style.height = (r.height / 2) + "px";
  });
}

/* 장보기·준비물 세로 탭: 한 번 탭하면 오늘 할일 위로 펼쳐져 머물고, 다시 탭·✕·바깥 탭으로 닫힘 (태블릿 가로, 부모 패널이 닫혔을 때만) */
function setupListPeek() {
  const tasks = document.querySelector(".tile-tasks");
  if (!tasks) return;
  let openTile = null;
  function railRect(tile) {
    const r = tasks.getBoundingClientRect();
    const topHalf = tile.classList.contains("tile-shopping");
    return { left: r.right - 30, top: topHalf ? r.top : r.top + r.height / 2, width: 30, height: r.height / 2 };
  }
  function closePeek(tile) {
    const back = railRect(tile);
    Object.assign(tile.style, { left: back.left + "px", top: back.top + "px", width: back.width + "px", height: back.height + "px" });
    setTimeout(() => { tile.classList.remove("peek-open"); tile.style.cssText = ""; placeRails(); }, 190);
    if (openTile === tile) openTile = null;
  }
  function openPeek(tile) {
    if (openTile && openTile !== tile) closePeek(openTile);
    const from = tile.getBoundingClientRect();
    const r = tasks.getBoundingClientRect();
    // 펼친 패널은 화면 전체가 아니라 상단 한 섹션 넓이만, 오른쪽 탭 자리에 붙여 엽니다 (2026-12-19)
    const sec = document.querySelector(".tile-weather");
    const w = sec ? sec.getBoundingClientRect().width : Math.round(r.width / 4);
    const to = { left: r.right - w, top: r.top, width: w, height: r.height };
    tile.classList.add("peek-open");
    Object.assign(tile.style, { left: from.left + "px", top: from.top + "px", width: from.width + "px", height: from.height + "px" });
    requestAnimationFrame(() => Object.assign(tile.style, { left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px" }));
    openTile = tile;
  }
  for (const sel of [".tile-shopping", ".tile-prep"]) {
    const tile = document.querySelector(sel);
    if (!tile) continue;
    const x = document.createElement("button");
    x.type = "button"; x.className = "peek-x"; x.textContent = "✕"; x.setAttribute("aria-label", "닫기");
    tile.appendChild(x);
    tile.addEventListener("contextmenu", (e) => { const g = tile.querySelector(".list-groups"); if (g && getComputedStyle(g).display === "none") e.preventDefault(); });
    tile.addEventListener("click", (e) => {
      const panel = document.querySelector("#parent-panel");
      if (!window.matchMedia("(min-width: 760px)").matches || (panel && !panel.hidden)) return;
      if (tile.classList.contains("peek-open")) {
        if (pdInList) return; // 항목 탭: 토글이 재렌더해 대상 노드가 분리돼도 닫지 않음 (pointerdown 시점 판정)
        closePeek(tile);
      } else {
        openPeek(tile);
      }
    });
  }
  let pdInList = false;
  document.addEventListener("pointerdown", (e) => {
    pdInList = !!(openTile && e.target.closest && e.target.closest(".list-groups"));
    if (openTile && !openTile.contains(e.target)) closePeek(openTile);
  });
}

/* 왼쪽 세로 탭 내용: 내일(일정+아이별 일과표) / 어제(체크 못 한 항목 마저하기) */
async function renderSidePanels() {
  const { dateStr } = todayInfo();
  const [ty, tm, td] = dateStr.split("-").map(Number);
  const base = new Date(Date.UTC(ty, tm - 1, td));
  const fmt = d => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  const tmr = new Date(base); tmr.setUTCDate(tmr.getUTCDate() + 1);
  const yst = new Date(base); yst.setUTCDate(yst.getUTCDate() - 1);
  const tb = $("#tomorrow-body");
  if (tb) {
    try {
      let html = "";
      // 내일 패널에 내일 일정(캘린더)은 표시하지 않습니다 (사용자 지시 2026-12-19 밤, 아이들 일과표만)
      const wd = weekdayMon1(new Date(tmr.getUTCFullYear(), tmr.getUTCMonth(), tmr.getUTCDate()));
      const sched = await store.getSchedules(wd);
      for (const c of CHILDREN) {
        const mine = sched.filter(s => s.child === c.key);
        if (mine.length) html += `<p class="side-sec">${childName(c.key)}</p><ul class="side-list">${mine.map(s => `<li>${s.time_label ? escapeHtml(s.time_label) + " · " : ""}${escapeHtml(s.title)}</li>`).join("")}</ul>`;
      }
      tb.innerHTML = html;
    } catch { /* 탭 내용이 없어도 보드는 유지 */ }
  }
  const yb = $("#yesterday-body");
  if (yb) {
    try {
      const ytasks = await store.getTasks(fmt(yst));
      const visible = ytasks.filter(x => x.status === "todo" || x.status === "pending" || x.status === "done");
      if (!visible.length || visible.every(x => x.status === "done")) {
        yb.innerHTML = `<p class="side-none">${t("yMissedEmpty")}</p>`;
      } else {
        yb.innerHTML = CHILDREN.map(c => {
          const mine = visible.filter(x => x.child === c.key);
          if (!mine.length) return "";
          const rows = mine.map(x => {
            const state = x.status === "pending" ? t("statePending") : x.status === "done" ? t("stateDone") : t("stateTodo");
            const locked = x.status === "done" && x.points > 0;
            const aria = x.status === "pending" ? t("checkAriaPending") : x.status === "done" ? (x.points > 0 ? t("checkAriaDone") : t("checkAriaUndo")) : t("checkAriaTodo");
            return `<div class="task-row"><div class="task ${x.status === "pending" ? "is-pending" : ""} ${x.status === "done" ? "is-done" : ""}">
            <span class="time">${escapeHtml(x.time_label || "")}</span>
            <span class="title">${escapeHtml(x.title)}</span>
            <span class="state state-mini">${state}</span>
            <span class="pts-badge ${x.points ? "" : "zero"}">${x.points ? x.points + t("pts") : "✓"}</span>
            <button type="button" class="task-check" data-ycheck="${x.id}" aria-label="${aria}" ${locked ? "disabled" : ""}>${x.status === "done" ? "✓" : x.status === "pending" ? CLOCK_SVG : ""}</button>
          </div></div>`;
          }).join("");
          return `<p class="side-sec">${childName(c.key)}</p>${rows}`;
        }).join("");
        yb.querySelectorAll("[data-ycheck]").forEach(el => el.addEventListener("click", () => onYesterdayCheck(Number(el.dataset.ycheck))));
      }
    } catch { /* 위와 동일 */ }
  }
}

/* 어제 항목 마저 체크: 메인 보드와 같은 규칙 (유점 todo→승인 대기, 0점 todo→완료, 승인 대기→취소, 승인 완료된 유점은 잠금).
   타이머 항목도 어제는 타이머 없이 체크하고 승인은 부모가 합니다. 점수는 부모 승인 때 어제 날짜로 적립됩니다. */
async function onYesterdayCheck(id) {
  const { dateStr } = todayInfo();
  const [ty, tm, td] = dateStr.split("-").map(Number);
  const yst = new Date(Date.UTC(ty, tm - 1, td)); yst.setUTCDate(yst.getUTCDate() - 1);
  const ystStr = `${yst.getUTCFullYear()}-${pad2(yst.getUTCMonth() + 1)}-${pad2(yst.getUTCDate())}`;
  try {
    const task = (await store.getTasks(ystStr)).find(x => x.id === id);
    if (!task) return;
    if (task.status === "done" && task.points > 0) return; // 승인 완료된 유점 항목은 되돌릴 수 없음 (메인 보드와 동일)
    const next = task.status === "todo" ? (task.points > 0 ? "pending" : "done") : "todo";
    await store.setTaskStatus(id, next);
    if (task.status === "todo" && next === "pending") boardToast(t("pendingToast"), "ok");
  } catch { return; }
  renderSidePanels();
  renderAll();
}

/* 왼쪽 세로 탭 토글: 오른쪽 탭과 같은 방식, 패널은 왼쪽에 한 섹션 넓이로 열립니다 */
function setupSideTabs() {
  const tasks = document.querySelector(".tile-tasks");
  if (!tasks) return;
  let openTile = null;
  function railRect(tile) {
    const r = tasks.getBoundingClientRect();
    const topHalf = tile.classList.contains("side-tomorrow");
    return { left: r.left, top: topHalf ? r.top : r.top + r.height / 2, width: 30, height: r.height / 2 };
  }
  function closePeek(tile) {
    const back = railRect(tile);
    Object.assign(tile.style, { left: back.left + "px", top: back.top + "px", width: back.width + "px", height: back.height + "px" });
    setTimeout(() => { tile.classList.remove("peek-open"); tile.style.cssText = ""; placeRails(); }, 190);
    if (openTile === tile) openTile = null;
  }
  function openPeek(tile) {
    if (openTile && openTile !== tile) closePeek(openTile);
    const from = tile.getBoundingClientRect();
    const r = tasks.getBoundingClientRect();
    const sec = document.querySelector(".tile-weather");
    const secW = sec ? sec.getBoundingClientRect().width : Math.round(r.width / 4);
    // 어제 패널은 할 일 행(시간·제목·상태·점수·체크)이 한 줄에 들어가야 해서 두 섹션 넓이로 엽니다 (2026-12-19)
    const w = tile.classList.contains("side-yesterday") ? secW * 2 : secW;
    tile.classList.add("peek-open");
    Object.assign(tile.style, { left: from.left + "px", top: from.top + "px", width: from.width + "px", height: from.height + "px" });
    requestAnimationFrame(() => Object.assign(tile.style, { left: r.left + "px", top: r.top + "px", width: w + "px", height: r.height + "px" }));
    openTile = tile;
  }
  for (const sel of [".side-tomorrow", ".side-yesterday"]) {
    const tile = document.querySelector(sel);
    if (!tile) continue;
    const x = document.createElement("button");
    x.type = "button"; x.className = "peek-x"; x.textContent = "✕"; x.setAttribute("aria-label", "닫기");
    tile.appendChild(x);
    tile.addEventListener("click", () => {
      const panel = document.querySelector("#parent-panel");
      if (!window.matchMedia("(min-width: 760px)").matches || (panel && !panel.hidden)) return;
      if (tile.classList.contains("peek-open")) { if (pdInBody) return; closePeek(tile); }
      else openPeek(tile);
    });
  }
  let pdInBody = false;
  document.addEventListener("pointerdown", (e) => {
    pdInBody = !!(openTile && e.target.closest && e.target.closest(".side-body"));
    if (openTile && !openTile.contains(e.target)) closePeek(openTile);
  });
}

async function onListToggle(id) {
  const item = todayListCache.find(i => i.id === id);
  if (!item) return;
  const next = !item.done;
  item.done = next; // 화면 먼저 반영
  renderListItems(todayListCache);
  try { await store.setListItemDone(id, next); }
  catch { item.done = !next; renderListItems(todayListCache); flash($("#list-msg"), t("saveFailed")); return; }
  renderAll(); // 패널 관리 목록과 정합성 재동기화
}

/* 부모 패널의 리스트 관리: 그룹별 목록 + 항목별 삭제 (기존 삭제 확인 창 사용). 이름 수정은 보드·패널 공통으로 제공하지 않고 삭제 후 재등록으로 합니다. */
function renderListMgmt(items) {
  const box = $("#list-mgmt-list");
  if (!box) return;
  if (!parentUnlocked) { box.innerHTML = ""; return; }
  if (items === null) { box.innerHTML = `<p class="empty">${t("listLoadFail")}</p>`; return; }
  const html = LIST_SECTIONS.map(s => {
    const mine = items.filter(i => i.section === s.key);
    if (!mine.length) return "";
    return `<div class="list-group-title">${t(s.labelKey)}</div>` + mine.map(i => `
      <div class="menu-mgmt-row">
        <span class="list-mgmt-state">${i.done ? "✓" : ""}</span>
        <span class="menu-mgmt-name${i.done ? " is-done" : ""}">${escapeHtml(i.title)}</span>
        <button class="btn btn-small" type="button" data-del-list="${i.id}">${t("delMenu")}</button>
      </div>`).join("");
  }).join("");
  box.innerHTML = html || `<p class="empty">${t("listEmpty")}</p>`;
  box.querySelectorAll("[data-del-list]").forEach(el => el.addEventListener("click", async () => {
    if (!parentUnlocked) return;
    const item = items.find(i => i.id === Number(el.dataset.delList));
    if (!(await askDeleteConfirm(item ? item.title : ""))) return; // 확인 창에서 Yes를 눌렀을 때만 삭제
    try { await store.deleteListItem(Number(el.dataset.delList)); } catch { /* 실패해도 아래 재렌더로 상태 확인 */ }
    renderAll();
  }));
}

/* ---------- 아이들 한마디 ----------
   부모님 말씀 타일 아래에 항상 표시 (부모 말 유무 무관, 최신순 최대 4개).
   쓰기·지우기 모두 보드에서 PIN 없이 합니다. 지우기는 기존 삭제 확인 창을 거칩니다.
   msgs가 null이면 조회 실패(테이블 없음 등) → 보드에는 아무것도 그리지 않고 패널에만 안내를 남깁니다. */
const KID_MSG_MAX = 25;
const KID_MSG_SHOW = 4;

function renderKidMessages(msgs) {
  const lines = $("#kid-lines");
  if (lines) {
    // 보드에서는 지우기 버튼을 두지 않습니다 (사용자 지시 2026-12-18: × 제거, 삭제는 부모 패널에서만).
    // 아이별로 최신 한 개만 있고, 글이 없는 아이도 이름 줄을 빈칸으로 항상 표시합니다.
    const byAuthor = {};
    if (Array.isArray(msgs)) for (const m of msgs) { if (!byAuthor[m.author]) byAuthor[m.author] = m; }
    lines.innerHTML = msgs === null ? "" : CHILDREN.map(c => {
      const m = byAuthor[c.key];
      return `<p class="kid-line"><span class="kid-who kid-who-${c.key}">${escapeHtml(childName(c.key))}</span><span class="kid-text">${m ? escapeHtml(m.text) : ""}</span></p>`;
    }).join("");
  }
  // 부모 패널의 부모님 말씀 관리 아래: 아이 말 목록 + 삭제 (부모도 지울 수 있게)
  const cur = $("#kidmsg-current");
  if (cur) {
    if (msgs === null) {
      cur.innerHTML = `<p class="empty">${t("kidMsgLoadFail")}</p>`;
    } else if (!msgs.length) {
      cur.innerHTML = `<div class="today-mgmt-child">${t("kidMsgTitle")}</div><p class="empty">${t("kidMsgEmpty")}</p>`;
    } else {
      cur.innerHTML = `<div class="today-mgmt-child">${t("kidMsgTitle")}</div>` + msgs.slice(0, 10).map(m => `
        <div class="note-current-row"><span class="kid-who kid-who-${m.author}">${escapeHtml(childName(m.author))}</span><span class="note-current-body">${escapeHtml(m.text)}</span><button class="btn btn-small" type="button" data-del-kidmsg-panel="${m.id}">${t("noteDelete")}</button></div>`).join("");
      cur.querySelectorAll("[data-del-kidmsg-panel]").forEach(el => el.addEventListener("click", async () => {
        if (!parentUnlocked) return;
        const msg = msgs.find(m => m.id === Number(el.dataset.delKidmsgPanel));
        if (!(await askDeleteConfirm(msg ? msg.text : ""))) return;
        try { await store.deleteKidMessage(Number(el.dataset.delKidmsgPanel)); } catch { /* 실패해도 아래 재렌더로 상태 확인 */ }
        renderAll();
      }));
    }
  }
}

/* 아이들 한마디 입력 창 열기/닫기/글자 수 */
function openKidMsgDialog() {
  const bd = $("#kidmsg-backdrop");
  if (!bd) return;
  syncKidMsgCount();
  bd.hidden = false;
  const inp = $("#kidmsg-text");
  if (inp) inp.focus();
}
function closeKidMsgDialog() {
  const bd = $("#kidmsg-backdrop");
  if (bd) bd.hidden = true;
}
function syncKidMsgCount() {
  const inp = $("#kidmsg-text");
  const cnt = $("#kidmsg-count");
  if (!inp || !cnt) return;
  cnt.textContent = t("kidMsgLeft").replace("{n}", Math.max(0, KID_MSG_MAX - inp.value.length));
}

let railsSettleTimer = null;
async function renderAll() {
  placeRails();
  clearTimeout(railsSettleTimer);
  railsSettleTimer = setTimeout(placeRails, 350);
  const { dateStr, weekday } = todayInfo();
  const days = lang === "en" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["월", "화", "수", "목", "금", "토", "일"];
  { const [yy, mo, dd] = dateStr.split("-").map(Number); $("#today-line").textContent = fmtMDY(yy, mo, dd, weekday === 7 ? 0 : weekday); }
  renderVerse();
  renderAnniv();
  lastDay = daySerial(new Date());

  const tasks = await ensureTodayTasks();
  const menus = await store.getMenus(dateStr);
  const bal = await balances();

  // 오늘 일정 + 부모님 말씀: 전용 테이블이 없어도 보드 전체가 깨지지 않게 각각 방어합니다.
  let dayEvents = null;
  try { dayEvents = await store.getDayEvents(dateStr); } catch { dayEvents = null; }
  renderDayEvents(dayEvents);
  // 미래 일정은 보드와 부모 패널 관리 목록 모두에 표시하지 않습니다 (2026-12-17 사용자 지시).
  renderDayEventMgmt(dayEvents);
  renderArrivalForm(dayEvents);
  let parentNotes = null;
  try { parentNotes = await store.getParentNotes(); } catch { parentNotes = null; }
  renderParentNotes(parentNotes);
  // 장보기·준비물 리스트 + 아이들 한마디: 전용 테이블이 없어도 보드 전체가 깨지지 않게 각각 방어합니다.
  let listItems = null;
  try { listItems = await store.getListItems(); } catch { listItems = null; }
  // 체크한 항목은 그날 자정에 사라집니다: 어제 이전에 체크된 항목은 목록에서 빼고 실제로도 지웁니다.
  if (Array.isArray(listItems)) {
    const stale = listItems.filter(i => i.done && i.done_at && etDateStr(new Date(i.done_at)) < dateStr);
    if (stale.length) {
      listItems = listItems.filter(i => !stale.includes(i));
      for (const s of stale) { try { await store.deleteListItem(s.id); } catch { /* 다음 렌더에서 다시 시도 */ } }
    }
  }
  renderListItems(listItems);
  renderSidePanels();
  renderListMgmt(listItems);
  let kidMsgs = null;
  try { kidMsgs = await store.getKidMessages(); } catch { kidMsgs = null; }
  renderKidMessages(kidMsgs);
  // 오늘의 사진: 테이블이 없거나 오늘 행이 없으면 조용히 기존 내장 사진으로 동작합니다.
  try { dailyPhotos = await store.getDailyPhotos(dateStr); } catch { dailyPhotos = null; }
  // 아이들 기분 기록 (app_settings의 mood_log JSON: {날짜: {아이: 이모지}}) + 하루 안 변화 이력 (mood_events)
  try { const mv = await store.getSetting("mood_log"); moodLog = mv ? JSON.parse(mv) : {}; } catch { moodLog = {}; }
  try { const ev = await store.getSetting("mood_events"); moodEvents = ev ? JSON.parse(ev) : []; } catch { moodEvents = []; }
  // 탭 처리가 재조회 없이 참조할 오늘 상태 캐시 (정합성은 이 renderAll과 주기 갱신이 담당)
  todayTasksCache = tasks;
  todayMenuCount = menus.length;
  dynCounts.menus = menus.length; applyTopWidths();

  // 메뉴 (가로 한 줄: 사진+이름 덩어리가 왼쪽에서 오른쪽으로 나란히. 사진은 Openverse에서 찾아 캐시)
  const menuList = $("#menu-list");
  menuList.dataset.count = menus.length;
  menuList.innerHTML = menus.map(m => `<li class="menu-row"><span class="menu-photo" data-menu-photo="${m.id}"><span class="menu-photo-ph" aria-hidden="true">🍽️</span></span><span class="menu-name">${escapeHtml(m.text)}</span>${parentUnlocked ? `<button class="btn btn-small" data-del-menu="${m.id}" title="삭제">✕</button>` : ""}</li>`).join("");
  fillMenuPhotos(menus);

  // 부모 패널의 메뉴 관리 목록 (삭제하면 아래 renderAll 재호출로 보드 타일에도 즉시 반영됩니다)
  const mgmtList = $("#menu-mgmt-list");
  if (mgmtList) {
    mgmtList.innerHTML = menus.map(m => `<li class="menu-mgmt-row"><span class="menu-mgmt-name">${escapeHtml(m.text)}</span><button class="btn btn-small" type="button" data-del-menu="${m.id}">${t("delMenu")}</button></li>`).join("");
    $("#menu-mgmt-empty").hidden = menus.length > 0;
  }

  // 지갑 (최근 부모 조정이 있으면 아이 화면에도 표시: 몰래 조정 방지)
  $("#wallets").innerHTML = CHILDREN.map(c => {
    const b = bal[c.key]; const cash = pointsToCash(b.balance);
    const photo = kidPhotoSrc(c.key);
    return `<div class="wallet wallet-${c.key}">${photo ? `<span class="wallet-photo"><img src="${photo}" alt="" loading="lazy"></span>` : ""}<div class="wallet-name"><span>${childName(c.key)}</span></div><div class="wallet-lines"><div class="wallet-line1"><b>${b.balance}</b>${t("pts")} <span class="week-inline">(${t("weekEarnedKid")} ${b.week}${t("pts")})</span></div>${b.lastAdj ? `
      <div class="cash adj-note">${t("adjLabel")} ${fmtAdjPoints(b.lastAdj.points)} · ${escapeHtml(b.lastAdj.reason)}</div>` : ""}</div><div class="mood-row"><span class="mood-label">${t("moodTitle")}</span><span class="mood-btns">${MOODS.map(m => `<button type="button" class="mood-btn${(moodLog[dateStr] || {})[c.key] === m ? " is-on" : ""}" data-mood="${c.key}|${m}" aria-label="${t("moodTitle")} ${m}">${m}</button>`).join("")}</span></div></div>`;
  }).join("");

  // 부모 패널: 아이들 기분 최근 7일
  const mh = $("#mood-history");
  if (mh) {
    const days = [];
    const d0 = new Date(dateStr + "T12:00:00");
    for (let i = 0; i < 7; i++) { const d = new Date(d0); d.setDate(d.getDate() - i); days.push(dateToStr(d)); }
    mh.innerHTML = CHILDREN.map(c => {
      const cells = days.map(ds => `<span class="mood-day"><span class="mood-day-date">${ds.slice(5).replace("-", "/")}</span><span class="mood-day-emoji">${(moodLog[ds] || {})[c.key] || "·"}</span></span>`).join("");
      return `<div class="mood-hist-row"><span class="mood-hist-name">${childName(c.key)}</span>${cells}</div>`;
    }).join("") + CHILDREN.map(c => {
      const evs = moodEvents.filter(e => e.d === dateStr && e.c === c.key);
      if (!evs.length) return "";
      return `<div class="mood-trail"><span class="mood-hist-name">${childName(c.key)}</span><span class="mood-trail-label">${t("moodTodayTrail")}</span><span class="mood-trail-flow">${evs.map(e => `${e.m || "✕"} ${e.t}`).join(" → ")}</span></div>`;
    }).join("");
  }

  // 오늘 항목 편집·삭제는 부모 모드에서 시각과 무관하게 언제든 가능합니다.
  const canEditToday = parentUnlocked;

  // 전부 완료 축하: 그 아이의 오늘 항목이 있고 전부 done(승인까지 끝난 상태)이면 배지 + 연속 기록을 답니다.
  // 축하 오버레이+소리는 아이가 마지막 항목을 체크한 순간(전부 pending/done)에 냅니다.
  // 유점 항목은 체크해도 pending이라, done 기준이면 부모 승인(최대 이틀 뒤 자동 승인)까지 축하가 미뤄집니다.
  const celebrate = {};
  const allChecked = {};
  for (const c of CHILDREN) {
    const items = tasks.filter(x => x.child === c.key);
    allChecked[c.key] = items.length > 0 && items.every(x => x.status === "pending" || x.status === "done");
    if (items.length && items.every(x => x.status === "done")) {
      celebrate[c.key] = await computeStreak(c.key, dateStr);
    }
  }

  // 체크리스트
  const maxKidRows = Math.max(1, ...CHILDREN.map(c => tasks.filter(x => x.child === c.key).length));
  $("#kids").innerHTML = CHILDREN.map(c => {
    const items = tasks.filter(x => x.child === c.key);
    const rows = items.map(x => {
      // 편집·삭제: 부모 모드 + 아직 시작 안 한(todo) 항목만. 일정·입력 항목 모두 오늘분만 대상.
      const editable = canEditToday && x.status === "todo";
      if (editingTaskId === x.id && editable) {
        return `<form class="edit-form" data-edit-form="${x.id}">
          <input name="ef-title" type="text" value="${escapeHtml(x.title)}" placeholder="${t("editTitlePh")}" maxlength="80" autocomplete="off">
          <input name="ef-time" type="text" value="${escapeHtml(x.time_label || "")}" placeholder="${t("editTimePh")}" maxlength="20" autocomplete="off">
          <label class="edit-pts">${t("editPtsLabel")} <input type="number" name="ef-points" min="0" max="20" step="1" value="${x.points}"></label>
          <label class="edit-pts">${t("editMinLabel")} <input type="number" name="ef-minutes" min="0" max="600" step="1" value="${x.minutes || 0}"></label>
          <label class="edit-pts edit-timereq"><input type="checkbox" name="ef-timereq" ${x.time_required ? "checked" : ""}> ${t("editTimerReqLabel")}</label>
          <span class="edit-actions">
            <button class="btn btn-small btn-ok" type="submit">${t("save")}</button>
            <button class="btn btn-small" type="button" data-edit-cancel="1">${t("cancel")}</button>
          </span>
        </form>`;
      }
      // 상태 문구(To Do·완료)는 표시하지 않습니다 (사용자 지시 2026-12-19 밤). 상태 변경은 오른쪽 끝 원형 체크 버튼으로만 (바 본문을 눌러도 바뀌지 않음: 스크롤 중 실수 방지)
      // 완료 상태여도 0점(루틴) 항목은 다시 눌러 완료 취소할 수 있게 버튼을 열어 둡니다. 유점 항목의 승인 완료는 잠금.
      const checkAria = x.status === "pending" ? t("checkAriaPending") : x.status === "done" ? (x.points > 0 ? t("checkAriaDone") : t("checkAriaUndo")) : t("checkAriaTodo");
      return `<div class="task-row"><div class="task ${x.status === "pending" ? "is-pending" : ""} ${x.status === "done" ? "is-done" : ""}">
        <span class="time">${escapeHtml(x.time_label || "")}</span>
        <span class="title">${escapeHtml(x.title)}</span>
        <span class="timer-area" data-timer-area="${x.id}">${timerAreaHtml(x)}</span>
        ${x.status === "pending" ? `<span class="pending-pill">⏳ ${t("pendingPill")}</span>` : ""}<span class="pts-badge ${x.points ? "" : "zero"}">${x.points ? x.points + t("pts") : "✓"}</span>
        <button type="button" class="task-check${taskTapBusy.has(x.id) ? " is-busy" : ""}${checkLocked(x) ? " is-locked" : ""}" data-check="${x.id}" aria-label="${checkAria}" ${checkLocked(x) ? `title="${t("timerLockedHint")}"` : ""} ${(x.status === "done" && x.points > 0) || checkLocked(x) ? "disabled" : ""}>${x.status === "done" ? "✓" : x.status === "pending" ? CLOCK_SVG : ""}</button>
      </div>${editable ? `<span class="task-actions"><button type="button" class="btn btn-small" data-edit-task="${x.id}" title="${t("edit")}">✎</button><button type="button" class="btn btn-small" data-del-task="${x.id}" title="삭제">✕</button></span>` : ""}</div>`;
    }).join("");
    const badge = celebrate[c.key]
      ? `<div class="kid-celebrate">🎉 ${escapeHtml(t("allDoneToday"))}${celebrate[c.key] >= 2 ? ` · ${escapeHtml(t("streakDays").replace("{n}", celebrate[c.key]))}` : ""}</div>`
      : "";
    const focus = kidFocusTimer(c.key);
    const banner = focus ? timerBannerHtml(focus) : "";
    return `<div class="kid-col">${badge}${banner}<div class="kid-rows" style="grid-template-rows: repeat(${maxKidRows}, minmax(60px, 1fr))">${rows || `<p class="empty">${t("noSchedule")}</p>`}</div></div>`;
  }).join("");

  // 타이머 집중: 한 아이만 타이머가 돌면 그쪽 열을 넓힙니다. 둘 다 돌면 반반 그대로, 각자 배너가 뜹니다.
  {
    const kidsEl = $("#kids");
    const fY = !!kidFocusTimer("yerin"), fI = !!kidFocusTimer("ian");
    if (kidsEl) kidsEl.style.gridTemplateColumns = ""; // 열 넓이는 항상 반반 고정 (2026-12-20: 한쪽 확대 제거)
    bindBannerButtons(kidsEl);
  }
  // 아이가 오늘 항목을 전부 체크하는 순간에만 축하 오버레이+소리를 냅니다 (페이지 첫 로드에서는 내지 않음).
  if (celebrateArmed) {
    for (const c of CHILDREN) {
      if (allChecked[c.key] && !prevAllDone[c.key]) { showCelebration(c); break; }
    }
  }
  for (const c of CHILDREN) prevAllDone[c.key] = !!allChecked[c.key];
  celebrateArmed = true;

  syncParentBtn();

  // 부모 패널의 일정 변경 안내 (마감 없음: 언제든 변경 가능)
  const anytimeNote = $("#edit-anytime-note");
  if (anytimeNote) {
    anytimeNote.hidden = !parentUnlocked;
    if (parentUnlocked) anytimeNote.textContent = "✏️ " + t("editAnytime");
  }

  // 핵심 요약은 오늘 기준, 부모 패널 승인 대기는 어제 이전 건까지 함께 보여줍니다.
  // (자정을 넘긴 승인 대기가 패널에서 사라져 승인할 방법이 없어지는 것을 막습니다.)
  let pending = tasks.filter(x => x.status === "pending");
  try { pending = await store.getPendingTasks(dateStr); } catch { /* 조회 실패 시 오늘 건만 표시 */ }
  renderSummary(tasks, menus.length);
  renderLunchLine(dateStr);

  // 부모 패널
  $("#pending-list").innerHTML = pending.map(x => {
    const c = CHILDREN.find(v => v.key === x.child);
    const taskDate = x.task_date || x.date || dateStr;
    const dateTag = taskDate < dateStr ? ` (${taskDate.slice(5).replace("-", "/")})` : "";
    return `<li class="pending-row"><span>${childName(x.child)} · ${escapeHtml(x.title)}${dateTag} (${x.points}${t("pts")})</span><span class="spacer"></span>
      <button class="btn btn-small btn-ok" data-approve="${x.id}">${t("approve")}</button>
      <button class="btn btn-small" data-reject="${x.id}">${t("reject")}</button></li>`;
  }).join("");
  $("#pending-empty").hidden = pending.length > 0;

  // 부모 패널의 오늘 할 일 관리 (폰에서도 패널 안에서 수정·삭제 가능하게)
  renderTodayMgmt(tasks);

  $("#payout-body").innerHTML = CHILDREN.map(c => {
    const b = bal[c.key]; const cash = pointsToCash(b.balance);
    return `<div class="payout-card">${childName(c.key)} — ${t("balance")} <b>${b.balance}</b>${t("pts")} = <b>$${cash.total.toFixed(2)}</b>
      ${cash.bonus ? `<span class="weather-sub">($${cash.bonus.toFixed(2)} ${t("bonus")} 포함)</span>` : ""}
      <div class="cash weather-sub">${t("weekEarned")}: ${b.week}${t("pts")}</div>
      <button class="btn btn-primary btn-small" data-payout="${c.key}" ${parentUnlocked && b.balance > 0 ? "" : "disabled"}>${t("payDone")}</button></div>`;
  }).join("");


  // 금요일 정산 강조: 금요일(weekday=5)에는 같은 정산 내용을 패널 맨 위 카드로도 띄웁니다.
  // 금액·버튼(data-payout)은 아래 정산 섹션과 완전히 같은 계산·동작을 씁니다.
  const fp = $("#friday-payout");
  if (fp) {
    if (weekday === 5) {
      fp.innerHTML = `<div class="friday-payout-card"><div class="fp-title">💵 ${t("fridayPayout")}</div>` +
        CHILDREN.map(c => {
          const b = bal[c.key]; const cash = pointsToCash(b.balance);
          return `<div class="fp-row"><span>${childName(c.key)} — ${t("balance")} <b>${b.balance}</b>${t("pts")} = <b>$${cash.total.toFixed(2)}</b></span><button class="btn btn-primary btn-small" data-payout="${c.key}" ${parentUnlocked && b.balance > 0 ? "" : "disabled"}>${t("payDone")}</button></div>`;
        }).join("") + `</div>`;
      fp.hidden = false;
    } else {
      fp.innerHTML = "";
      fp.hidden = true;
    }
  }

  const payouts = await store.getPayouts();
  $("#payout-history").innerHTML = payouts.slice(0, 8).map(p =>
    `<li>${childName(p.child)} · ${p.points_redeemed}${t("pts")} → $${Number(p.cash_amount).toFixed(2)}</li>`).join("");

  // 부모 조정: 아이별 폼 (+/- 토글, 점수, 사유 필수)
  $("#adjust-body").innerHTML = CHILDREN.map(c => {
    const sign = adjSign[c.key] || 1;
    return `<form class="adjust-card" data-adj-form="${c.key}">
      <div class="adj-head">${childName(c.key)} · ${t("balance")} <b>${bal[c.key].balance}</b>${t("pts")}</div>
      <div class="adj-controls">
        <span class="adj-signs">
          <button type="button" class="btn btn-small ${sign > 0 ? "is-on-plus" : ""}" data-adj-sign="1" data-adj-child="${c.key}">${t("adjPlus")}</button>
          <button type="button" class="btn btn-small ${sign < 0 ? "is-on-minus" : ""}" data-adj-sign="-1" data-adj-child="${c.key}">${t("adjMinus")}</button>
        </span>
        <input name="adj-points" type="number" min="1" step="1" inputmode="numeric" placeholder="${t("pts")}">
        <input name="adj-reason" type="text" maxlength="80" autocomplete="off" placeholder="${t("adjReasonPh")}">
        <button class="btn btn-primary btn-small" type="submit">${t("adjApply")}</button>
      </div>
      <p class="input-msg" data-adj-msg="${c.key}" role="status"></p>
    </form>`;
  }).join("");

  const adjustments = await store.getAdjustments();
  const adjDesc = [...adjustments].sort((a, b) => b.id - a.id);
  $("#adjust-history").innerHTML = adjDesc.slice(0, 8).map(a =>
    `<li>${childName(a.child)} · <b>${fmtAdjPoints(a.points)}</b> · ${escapeHtml(a.reason)} <span class="weather-sub">(${adjDateStr(a)})</span></li>`).join("");
  $("#adjust-empty").hidden = adjDesc.length > 0;

  await renderBalance(tasks, weekday, dateStr);
  renderEventRecs(dayEvents, tasks, dateStr);
  await renderSchedMgmt();

  bindTimerButtons(document);
  document.querySelectorAll("[data-check]").forEach(el => el.addEventListener("click", () => onTaskTap(Number(el.dataset.check))));
  document.querySelectorAll("[data-mood]").forEach(el => el.addEventListener("click", () => onMoodTap(el.dataset.mood)));
  document.querySelectorAll("[data-approve]").forEach(el => el.addEventListener("click", () => onApprove(Number(el.dataset.approve))));
  document.querySelectorAll("[data-reject]").forEach(el => el.addEventListener("click", () => onReject(Number(el.dataset.reject))));
  document.querySelectorAll("[data-payout]").forEach(el => el.addEventListener("click", () => onPayout(el.dataset.payout)));
  document.querySelectorAll("[data-del-menu]").forEach(el => el.addEventListener("click", async () => {
    const row = el.closest("li");
    const name = row ? (row.querySelector(".menu-name, .menu-mgmt-name")?.textContent || "") : "";
    if (!(await askDeleteConfirm(name))) return; // 확인 창에서 Yes를 눌렀을 때만 삭제
    await store.deleteMenu(Number(el.dataset.delMenu)); renderAll();
  }));
  document.querySelectorAll("[data-del-task]").forEach(el => el.addEventListener("click", async () => { await onDeleteTask(Number(el.dataset.delTask)); }));
  document.querySelectorAll("[data-edit-task]").forEach(el => el.addEventListener("click", () => {
    editingTaskId = Number(el.dataset.editTask);
    renderAll().then(() => { const inp = document.querySelector(".edit-form input[name='ef-title']"); if (inp) { inp.focus(); inp.select(); } });
  }));
  document.querySelectorAll("[data-edit-cancel]").forEach(el => el.addEventListener("click", () => { editingTaskId = null; renderAll(); }));
  document.querySelectorAll("[data-edit-form]").forEach(f => f.addEventListener("submit", async e => {
    e.preventDefault();
    await onEditSave(Number(f.dataset.editForm), f);
  }));
  document.querySelectorAll("[data-adj-sign]").forEach(el => el.addEventListener("click", () => {
    const child = el.dataset.adjChild;
    adjSign[child] = Number(el.dataset.adjSign);
    // 입력 중인 값을 지우지 않도록 전체 재렌더 없이 토글 표시만 갱신합니다.
    document.querySelectorAll(`[data-adj-sign][data-adj-child="${child}"]`).forEach(b => {
      const on = Number(b.dataset.adjSign) === adjSign[child];
      b.classList.toggle("is-on-plus", on && adjSign[child] > 0);
      b.classList.toggle("is-on-minus", on && adjSign[child] < 0);
    });
  }));
  document.querySelectorAll("[data-adj-form]").forEach(f => f.addEventListener("submit", async e => {
    e.preventDefault();
    await onAdjust(f.dataset.adjForm, f);
  }));
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

/* ---------- 연습 타이머 (항목별 카운트다운, 이 기기 안에서만 동작) ----------
   타이머가 설정된(minutes > 0) 오늘 항목에서 시작하면 그 시간만큼 카운트다운하고,
   끝나면 "시간 끝" 표시와 안내 문구를 띄웁니다. 체크(완료 처리)는 기존처럼 체크 버튼으로만 합니다. */
const practiceTimers = new Map(); // taskId -> { endAt, finished }

function fmtTimerLeft(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}

/* ---------- 타이머 시간 확인 (time_required: 어떤 항목에든 붙는 일반 타이머 + 부모 보고) ----------
   부모가 "타이머 시간 확인"을 켠 항목은 시작 시각(started_at)이 저장소에 기록되고,
   정해진 분이 지나야만 체크가 풀립니다. 체크하는 순간의 마침 시각(ended_at)도 기록되어
   부모가 승인 대기·현황에서 "3:45 PM 시작 · 4:00 PM 마침 (15분)" 형태로 볼 수 있습니다. */
function isTimedTask(x) { return !!(x && x.time_required && x.minutes > 0); }
function timerElapsed(x, nowMs) {
  if (!isTimedTask(x) || !x.started_at) return false;
  const start = Date.parse(x.started_at);
  if (!Number.isFinite(start)) return false;
  return (nowMs === undefined ? Date.now() : nowMs) - start >= x.minutes * 60000;
}
function timerRunning(x) { return isTimedTask(x) && x.status === "todo" && !!x.started_at && !timerElapsed(x); }
// 체크가 잠겨 있는 상태: 시간 확인 항목인데 아직 시작 안 했거나 시간이 안 된 경우
function checkLocked(x, nowMs) { return isTimedTask(x) && x.status === "todo" && !timerElapsed(x, nowMs); }

function fmtTimeOfDay(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const opts = { hour: "numeric", minute: "2-digit", hour12: true };
  try { return d.toLocaleTimeString("en-US", { ...opts, timeZone: CFG.TIMEZONE }); }
  catch { return d.toLocaleTimeString("en-US", opts); }
}
// 부모 보고 문구: "⏱ 3:45 PM 시작 · 4:00 PM 마침 (15분)" (마침 전이면 시작만)
function timerReportText(x) {
  if (!x || !x.started_at) return "";
  const s = fmtTimeOfDay(x.started_at);
  if (!s) return "";
  let out = `⏱ ${s} ${t("timerReportStart")}`;
  if (x.ended_at) {
    const e = fmtTimeOfDay(x.ended_at);
    if (e) out += ` · ${e} ${t("timerReportEnd")} (${x.minutes}${t("timerUnit")})`;
  }
  return out;
}

const timerElapsedNotified = new Set(); // 시간이 다 됐다고 이미 안내한 항목 (중복 안내 방지)

/* 아이 한 명당 타이머는 한 번에 하나만 (사용자 지시 2026-12-21, 푸시 보류·수집 중).
   실행 중·일시정지·끝났지만 체크 전인 타이머가 있으면 새 시작/재개를 막고 보드 토스트로 안내합니다.
   두 아이가 각자 하나씩 동시에 도는 건 허용합니다. */
function kidTimerOccupiedBy(childKey, exceptId) {
  for (const x of todayTasksCache) {
    if (x.child !== childKey || x.id === exceptId || x.status !== "todo") continue;
    if (timerRunning(x) || isTimedPaused(x) || timerFinishedState(x) || practiceTimers.has(x.id)) return x;
  }
  return null;
}
function blockSecondTimer(task) {
  const other = kidTimerOccupiedBy(task.child, task.id);
  if (!other) return false;
  boardToast(t("timerOneOnly").replace("{title}", other.title));
  return true;
}

async function startTimedTimer(id) {
  const task = todayTasksCache.find(x => x.id === id);
  if (!task || !isTimedTask(task) || task.status !== "todo" || task.started_at) return;
  if (blockSecondTimer(task)) return;
  const iso = new Date().toISOString();
  task.started_at = iso; // 화면 먼저 반영, 저장은 뒤에서
  ttPause.clear(id);
  timerElapsedNotified.delete(id); timerWarned.delete(id);
  paintTimerArea(task);
  paintTaskRow(task, false);
  try { await store.setTaskTimerState(id, { started_at: iso }); } catch { /* 저장 실패해도 이 기기에서는 계속 동작 */ }
  renderAll();
}
async function stopTimedTimer(id) {
  const task = todayTasksCache.find(x => x.id === id);
  if (!task || (!task.started_at && !isTimedPaused(task))) return;
  task.started_at = null; // 처음 상태로: 체크는 다시 잠깁니다
  ttPause.clear(id);
  timerElapsedNotified.delete(id); timerWarned.delete(id);
  paintTimerArea(task);
  paintTaskRow(task, false);
  try { await store.setTaskTimerState(id, { started_at: null }); } catch { /* 무시 */ }
  renderAll();
}

/* 시간 확인 타이머 일시정지: 남은 시간을 이 기기에 저장하고 started_at은 비웁니다.
   다시 시작하면 남은 시간만큼 역산한 started_at으로 복원합니다 (DB 컬럼 추가 없이 동작). */
const ttPause = (() => {
  let map = {};
  try { map = JSON.parse(localStorage.getItem("fd_tt_pause_v1") || "{}"); } catch { map = {}; }
  return {
    get: id => (typeof map[id] === "number" ? map[id] : null),
    set: (id, ms) => { map[id] = ms; try { localStorage.setItem("fd_tt_pause_v1", JSON.stringify(map)); } catch { /* 무시 */ } },
    clear: id => { delete map[id]; try { localStorage.setItem("fd_tt_pause_v1", JSON.stringify(map)); } catch { /* 무시 */ } },
  };
})();
function isTimedPaused(x) { return isTimedTask(x) && x.status === "todo" && !x.started_at && ttPause.get(x.id) !== null; }
async function pauseTimedTimer(id) {
  const task = todayTasksCache.find(x => x.id === id);
  if (!task || !timerRunning(task)) return;
  const leftMs = Math.max(0, Date.parse(task.started_at) + task.minutes * 60000 - Date.now());
  ttPause.set(id, leftMs);
  task.started_at = null;
  paintTimerArea(task);
  paintTaskRow(task, false);
  try { await store.setTaskTimerState(id, { started_at: null }); } catch { /* 무시 */ }
  renderAll();
}
async function resumeTimedTimer(id) {
  const task = todayTasksCache.find(x => x.id === id);
  if (!task || !isTimedPaused(task)) return;
  if (blockSecondTimer(task)) return;
  const leftMs = ttPause.get(id);
  ttPause.clear(id);
  const iso = new Date(Date.now() + leftMs - task.minutes * 60000).toISOString();
  task.started_at = iso;
  timerElapsedNotified.delete(id); timerWarned.delete(id);
  paintTimerArea(task);
  paintTaskRow(task, false);
  try { await store.setTaskTimerState(id, { started_at: iso }); } catch { /* 무시 */ }
  renderAll();
}
/* 연습 타이머(일반 분 항목) 일시정지·재개 */
function pausePracticeTimer(id) {
  const tm = practiceTimers.get(id);
  if (!tm || tm.finished || tm.pausedLeft != null) return;
  tm.pausedLeft = Math.max(0, tm.endAt - Date.now());
  const task = todayTasksCache.find(x => x.id === id);
  if (task) paintTimerArea(task);
  renderAll();
}
function resumePracticeTimer(id) {
  const tm = practiceTimers.get(id);
  if (!tm || tm.pausedLeft == null) return;
  const owner = todayTasksCache.find(x => x.id === id);
  if (owner && blockSecondTimer(owner)) return;
  tm.endAt = Date.now() + tm.pausedLeft;
  tm.pausedLeft = null;
  const task = todayTasksCache.find(x => x.id === id);
  if (task) paintTimerArea(task);
  renderAll();
}
/* 타이머를 시작한 뒤 지금까지의 총 경과 시간 (끝난 뒤 초과 시간 포함).
   시간 확인 항목은 started_at 기준, 연습 타이머는 (endAt - 설정 분) 기준. */
function timerTotalElapsedMs(x) {
  if (isTimedTask(x) && x.started_at) return Math.max(0, Date.now() - Date.parse(x.started_at));
  const tm = practiceTimers.get(x.id);
  if (tm) return Math.max(0, Date.now() - (tm.endAt - x.minutes * 60000));
  return 0;
}
/* 그 아이의 진행 중(또는 일시정지·방금 끝난) 타이머 항목: 집중 배너용 */
function timerFinishedState(x) {
  if (x.status !== "todo") return false;
  if (isTimedTask(x)) return !!x.started_at && timerElapsed(x);
  const tm = practiceTimers.get(x.id);
  return !!(tm && tm.finished);
}
function kidFocusTimer(childKey) {
  let finished = null;
  for (const x of todayTasksCache) {
    if (x.child !== childKey || x.status !== "todo") continue;
    if (timerRunning(x) || isTimedPaused(x)) return x;
    const tm = practiceTimers.get(x.id);
    if (tm && !tm.finished) return x;
    if (!finished && timerFinishedState(x)) finished = x;
  }
  return finished;
}
function timerLeftMs(x) {
  if (isTimedPaused(x)) return ttPause.get(x.id) || 0;
  if (isTimedTask(x) && x.started_at) return Math.max(0, Date.parse(x.started_at) + x.minutes * 60000 - Date.now());
  const tm = practiceTimers.get(x.id);
  if (tm) return tm.pausedLeft != null ? tm.pausedLeft : Math.max(0, tm.endAt - Date.now());
  return 0;
}
function timerIsPaused(x) {
  if (isTimedPaused(x)) return true;
  const tm = practiceTimers.get(x.id);
  return !!(tm && tm.pausedLeft != null);
}

/* 타이머 집중 배너: 타이머가 도는 아이 섹션 맨 위에 약 두 행 높이로 크게 띄웁니다 (사용자 지시 2026-12-20).
   두 아이가 동시에 돌려도 각자 배너가 뜨고, 한 아이만 돌릴 때만 그쪽 열이 넓어집니다. */
let bannerConfirmId = null; // 리셋 확인 중인 항목 (실수 방지: 한 번 더 물어봅니다)
function timerBannerHtml(x) {
  if (timerFinishedState(x)) {
    return `<div class="timer-banner is-done" data-banner="${x.id}">
      <div class="tb-top"><span class="tb-title">⏱ ${escapeHtml(x.title)}</span><span class="tb-left" data-banner-total="${x.id}">⏰ ${t("timerFinished")} · ${t("timerTotalRunning").replace("{min}", Math.max(x.minutes, Math.floor(timerTotalElapsedMs(x) / 60000)))}</span></div>
      <div class="tb-bar"><span style="width:100%"></span></div>
      <div class="tb-btns"><button type="button" class="tb-btn tb-done-btn" data-banner-done="${x.id}">✓ ${t("bannerDone")}</button></div>
    </div>`;
  }
  const paused = timerIsPaused(x);
  const left = timerLeftMs(x);
  const frac = x.minutes > 0 ? left / (x.minutes * 60000) : 1;
  const pct = Math.min(100, Math.max(0, (1 - frac) * 100));
  const warn = !paused && frac <= 0.2;
  if (bannerConfirmId === x.id) {
    const stopAsk = bannerConfirmMode === "stop";
    return `<div class="timer-banner is-confirm" data-banner="${x.id}">
      <div class="tb-top"><span class="tb-title">${stopAsk ? t("bannerStopAsk") : t("bannerResetAsk")}</span></div>
      <div class="tb-btns">${stopAsk
        ? `<button type="button" class="tb-btn tb-yes" data-banner-stop-yes="${x.id}">⏹ ${t("bannerStopYes")}</button>`
        : `<button type="button" class="tb-btn tb-yes" data-banner-reset-yes="${x.id}">↺ ${t("bannerResetYes")}</button>`}<button type="button" class="tb-btn" data-banner-reset-no="${x.id}">${t("bannerResetNo")}</button></div>
    </div>`;
  }
  return `<div class="timer-banner${paused ? " is-paused" : ""}${warn ? " is-warn" : ""}" data-banner="${x.id}">
    <div class="tb-top"><span class="tb-title">⏱ ${escapeHtml(x.title)}</span><span class="tb-left" data-banner-left="${x.id}">${fmtTimerLeft(left)}</span></div>
    <div class="tb-bar"><span data-banner-bar="${x.id}" style="width:${pct.toFixed(1)}%"></span></div>
    <div class="tb-btns">${paused
      ? `<button type="button" class="tb-btn" data-banner-resume="${x.id}">▶ ${t("timerResume")}</button>`
      : `<button type="button" class="tb-btn" data-banner-pause="${x.id}">⏸ ${t("timerPause")}</button>`}<button type="button" class="tb-btn" data-banner-reset="${x.id}">↺ ${t("timerReset")}</button><button type="button" class="tb-btn" data-banner-stop="${x.id}">⏹ ${t("timerStop")}</button><span class="tb-state">${paused ? t("timerPausedWord") : t("timerLeftWord")}</span></div>
  </div>`;
}
function bannerPause(id) { const x = todayTasksCache.find(v => v.id === id); if (!x) return; if (isTimedTask(x)) pauseTimedTimer(id); else pausePracticeTimer(id); }
function bannerResume(id) { const x = todayTasksCache.find(v => v.id === id); if (!x) return; if (isTimedTask(x)) resumeTimedTimer(id); else resumePracticeTimer(id); }
/* 리셋·스톱은 바로 하지 않고 한 번 더 물어봅니다 (사용자 지시 2026-12-20). 5초 지나면 확인 상태가 풀립니다. */
let bannerConfirmTimer = null;
let bannerConfirmMode = "reset"; // "reset" | "stop"
function bannerAskConfirm(id, mode) {
  bannerConfirmId = id;
  bannerConfirmMode = mode;
  renderAll();
  clearTimeout(bannerConfirmTimer);
  bannerConfirmTimer = setTimeout(() => { if (bannerConfirmId === id) { bannerConfirmId = null; renderAll(); } }, 5000);
}
function bannerReset(id) { bannerAskConfirm(id, "reset"); }
function bannerStop(id) { bannerAskConfirm(id, "stop"); }
/* 리셋(2026-12-28 사용자 확정): 상태는 그대로 두고 타이머만 처음부터 다시 시작합니다. 끄는 건 Stop이 담당. */
async function restartTimedTimer(id) {
  const task = todayTasksCache.find(x => x.id === id);
  if (!task || !isTimedTask(task) || task.status !== "todo") return;
  const iso = new Date().toISOString();
  task.started_at = iso;
  ttPause.clear(id);
  timerElapsedNotified.delete(id); timerWarned.delete(id);
  paintTimerArea(task);
  paintTaskRow(task, false);
  try { await store.setTaskTimerState(id, { started_at: iso }); } catch { /* 무시 */ }
  renderAll();
}
function restartPracticeTimer(id) {
  const task = todayTasksCache.find(x => x.id === id);
  if (!task || !(task.minutes > 0)) return;
  practiceTimers.set(id, { endAt: Date.now() + task.minutes * 60000, finished: false, pausedLeft: null });
  timerWarned.delete(id);
  paintTimerArea(task);
  renderAll();
}
function bannerResetYes(id) {
  bannerConfirmId = null;
  clearTimeout(bannerConfirmTimer);
  const x = todayTasksCache.find(v => v.id === id);
  if (!x) return;
  if (isTimedTask(x)) restartTimedTimer(id); else restartPracticeTimer(id);
}
/* 스톱(2026-12-28 사용자 확정): 확인 후 타이머를 끕니다 (시작 기록 제거, 처음 상태로). */
function bannerStopYes(id) {
  bannerConfirmId = null;
  clearTimeout(bannerConfirmTimer);
  const x = todayTasksCache.find(v => v.id === id);
  if (!x) return;
  if (isTimedTask(x)) stopTimedTimer(id); else stopPracticeTimer(id);
}
function bannerResetNo() { bannerConfirmId = null; clearTimeout(bannerConfirmTimer); renderAll(); }
function bindBannerButtons(scope) {
  if (!scope) return;
  scope.querySelectorAll("[data-banner-pause]").forEach(el => el.addEventListener("click", () => bannerPause(Number(el.dataset.bannerPause))));
  scope.querySelectorAll("[data-banner-resume]").forEach(el => el.addEventListener("click", () => bannerResume(Number(el.dataset.bannerResume))));
  scope.querySelectorAll("[data-banner-reset]").forEach(el => el.addEventListener("click", () => bannerReset(Number(el.dataset.bannerReset))));
  scope.querySelectorAll("[data-banner-stop]").forEach(el => el.addEventListener("click", () => bannerStop(Number(el.dataset.bannerStop))));
  scope.querySelectorAll("[data-banner-reset-yes]").forEach(el => el.addEventListener("click", () => bannerResetYes(Number(el.dataset.bannerResetYes))));
  scope.querySelectorAll("[data-banner-stop-yes]").forEach(el => el.addEventListener("click", () => bannerStopYes(Number(el.dataset.bannerStopYes))));
  scope.querySelectorAll("[data-banner-reset-no]").forEach(el => el.addEventListener("click", () => bannerResetNo()));
  scope.querySelectorAll("[data-banner-done]").forEach(el => el.addEventListener("click", () => onTaskTap(Number(el.dataset.bannerDone))));
}

// 행 안 타이머 영역 내용 (상태별): 시작 버튼 / 남은 시간+그만 버튼 / 시간 끝 표시
function timerAreaHtml(x) {
  // 시간 확인 항목: 시작 전 → 시작 버튼 / 진행 중 → 남은 시간+그만 / 경과 → 시간 끝 / 대기·완료 → 시작·마침 보고
  if (isTimedTask(x)) {
    if (x.status === "todo") {
      if (isTimedPaused(x)) {
        return `<span class="timer-left">⏸ ${fmtTimerLeft(ttPause.get(x.id) || 0)}</span><button type="button" class="btn btn-small timer-stop" data-tt-resume="${x.id}">${t("timerResume")}</button>`;
      }
      if (!x.started_at) {
        return `<button type="button" class="btn btn-small timer-start" data-tt-start="${x.id}" aria-label="${t("timerStartLabel")}">⏱ ${x.minutes}${t("timerUnit")} ${t("timerStartWord")}</button>`;
      }
      if (!timerElapsed(x)) {
        const leftMs = Date.parse(x.started_at) + x.minutes * 60000 - Date.now();
        return `<span class="timer-left" data-timer-left="${x.id}" aria-label="${t("timerRunningLabel")}">${fmtTimerLeft(leftMs)}</span><button type="button" class="btn btn-small timer-stop" data-tt-stop="${x.id}">${t("timerStop")}</button>`;
      }
      return `<span class="timer-done">⏰ ${t("timerFinished")}</span>`;
    }
    if ((x.status === "pending" || x.status === "done") && x.started_at) {
      return ""; // 시작·마침 시각은 보드에 표시하지 않고 저녁 이메일로만 보고 (사용자 지시 2026-12-18)
    }
    return "";
  }
  const tm = practiceTimers.get(x.id);
  if (tm && tm.finished) {
    return `<span class="timer-done">⏰ ${t("timerFinished")}</span><button type="button" class="btn btn-small timer-stop" data-timer-stop="${x.id}">${t("timerStop")}</button>`;
  }
  if (tm) {
    if (tm.pausedLeft != null) {
      return `<span class="timer-left">⏸ ${fmtTimerLeft(tm.pausedLeft)}</span><button type="button" class="btn btn-small timer-stop" data-timer-resume="${x.id}">${t("timerResume")}</button>`;
    }
    return `<span class="timer-left" data-timer-left="${x.id}" aria-label="${t("timerRunningLabel")}">${fmtTimerLeft(tm.endAt - Date.now())}</span><button type="button" class="btn btn-small timer-stop" data-timer-stop="${x.id}">${t("timerStop")}</button>`;
  }
  if (x.minutes > 0 && x.status === "todo") {
    return `<button type="button" class="btn btn-small timer-start" data-timer-start="${x.id}" aria-label="${t("timerStartLabel")}">⏱ ${x.minutes}${t("timerUnit")}</button>`;
  }
  return "";
}

function paintTimerArea(task) {
  const area = document.querySelector(`[data-timer-area="${task.id}"]`);
  if (!area) return;
  area.innerHTML = timerAreaHtml(task);
  bindTimerButtons(area);
}

function bindTimerButtons(scope) {
  if (!scope) return;
  scope.querySelectorAll("[data-timer-start]").forEach(el => el.addEventListener("click", () => startPracticeTimer(Number(el.dataset.timerStart))));
  scope.querySelectorAll("[data-timer-stop]").forEach(el => el.addEventListener("click", () => stopPracticeTimer(Number(el.dataset.timerStop))));
  scope.querySelectorAll("[data-tt-start]").forEach(el => el.addEventListener("click", () => startTimedTimer(Number(el.dataset.ttStart))));
  scope.querySelectorAll("[data-tt-stop]").forEach(el => el.addEventListener("click", () => stopTimedTimer(Number(el.dataset.ttStop))));
  scope.querySelectorAll("[data-tt-resume]").forEach(el => el.addEventListener("click", () => resumeTimedTimer(Number(el.dataset.ttResume))));
  scope.querySelectorAll("[data-timer-resume]").forEach(el => el.addEventListener("click", () => resumePracticeTimer(Number(el.dataset.timerResume))));
}

/* ---------- 소리 (타이머 종료·축하) ----------
   브라우저 정책상 소리는 사용자의 첫 터치 이후에만 낼 수 있어서, 첫 터치 때 오디오를 깨워 둡니다.
   소리는 부가 기능이라 실패해도 조용히 넘어갑니다. */
let audioCtx = null;
function ensureAudio() {
  try {
    if (!audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) audioCtx = new AC(); }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  } catch { /* 무시 */ }
}
document.addEventListener("pointerdown", ensureAudio, true);
function playNotes(notes, vol) {
  if (!audioCtx) return;
  const peak = vol || 0.16;
  try {
    const t0 = audioCtx.currentTime;
    for (const [freq, at, dur] of notes) {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(peak, t0 + at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
    }
  } catch { /* 무시 */ }
}
/* 타이머 종료음: 음악이 깔려 있어도 들리게 크고(볼륨 0.5) 길게 3번 반복 (2026-12-28 사용자 지시, 배포 대기) */
function playTimerChime() {
  const notes = [];
  for (let i = 0; i < 3; i++) {
    notes.push([880, i * 0.9, 0.25], [1318.5, i * 0.9 + 0.18, 0.4]);
  }
  playNotes(notes, 0.5);
}
/* 타이머 종료 음성 안내: 기기에 한국어 음성이 있으면 한국어로 말합니다. 없으면 조용히 넘어가고 종료음만 울립니다. */
function announceTimerDone(task) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const isEn = lang === "en";
    const u = new SpeechSynthesisUtterance(isEn ? `${task.title}, time's up!` : `${task.title} 다 했어요!`);
    u.lang = isEn ? "en-US" : "ko-KR";
    const v = synth.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith(isEn ? "en" : "ko"));
    if (v) u.voice = v;
    synth.cancel();
    synth.speak(u);
  } catch { /* 음성 안내는 부가 기능 */ }
}
function playWarnBeep() { playNotes([[660, 0, 0.14], [660, 0.22, 0.14]]); }
const timerWarned = new Set(); // 마지막 20% 구간 진입 소리를 이미 낸 항목
function playCelebrateChime() { playNotes([[523.25, 0, 0.16], [659.25, 0.12, 0.16], [783.99, 0.24, 0.16], [1046.5, 0.36, 0.42]]); }

/* 전부 완료 축하 오버레이: 잠깐 크게 떴다가 사라집니다 (상시 표시는 아이 칸의 배지가 담당). */
let celebrateTimer = null;
function showCelebration(child) {
  const el = $("#celebrate"); if (!el) return;
  const txt = $("#celebrate-text");
  if (txt) txt.textContent = childName(child.key) + " · " + t("allDoneToday");
  const conf = $("#celebrate-confetti");
  if (conf) {
    const colors = ["#f472b6", "#60a5fa", "#34d399", "#fbbf24", "#a78bfa", "#f87171"];
    conf.innerHTML = Array.from({ length: 26 }, (_, i) =>
      `<span style="left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-delay:${(i % 7) * 0.09}s;animation-duration:${2.4 + (i % 5) * 0.3}s"></span>`).join("");
  }
  el.hidden = false;
  playCelebrateChime();
  if (celebrateTimer) clearTimeout(celebrateTimer);
  celebrateTimer = setTimeout(() => { el.hidden = true; }, 5200);
}

/* ---------- 아이들 기분 체크인 ----------
   아이가 자기 지갑에서 오늘 기분 이모지를 고릅니다 (PIN 없이, 한마디 쓰기와 같은 아이 입력).
   저장은 app_settings의 mood_log 한 키에 날짜별 JSON으로 쌓고 최근 7일만 유지합니다. */
const MOODS = ["😄", "😊", "😐", "😢", "😡"];
let moodLog = {};
let moodEvents = [];
async function onMoodTap(spec) {
  const [child, mood] = String(spec || "").split("|");
  if (!CHILDREN.some(c => c.key === child) || !MOODS.includes(mood)) return;
  const { dateStr } = todayInfo();
  // 이미 골라둔 기분을 또 누르면 선택 해제 (사용자 지시 2026-12-19).
  const isDeselect = !!(moodLog[dateStr] && moodLog[dateStr][child] === mood);
  const newMood = isDeselect ? "" : mood;
  if (isDeselect) delete moodLog[dateStr][child];
  else { if (!moodLog[dateStr]) moodLog[dateStr] = {}; moodLog[dateStr][child] = mood; }
  // 하루 안 변화 이력: 바뀔 때마다 시각과 함께 쌓되, 장난으로 빠르게 바꾸는 건 걸러냅니다 (사용자 결정 2026-12-19).
  // 같은 기분 연속 탭은 건너뛰고, 마지막 기록 후 1분이 안 됐으면 그 기록을 새 기분으로 교체합니다 (고르는 중으로 간주).
  // 해제도 변화로 남기되(✕로 표시), 1분 안에 해제하면 방금 기록 자체를 지웁니다 (실수 탭으로 간주).
  const now = new Date();
  const nowMs = now.getTime();
  const hhmm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  let lastIdx = -1;
  for (let i = moodEvents.length - 1; i >= 0; i--) { if (moodEvents[i].d === dateStr && moodEvents[i].c === child) { lastIdx = i; break; } }
  if (lastIdx < 0) {
    if (!isDeselect) moodEvents.push({ d: dateStr, c: child, m: mood, t: hhmm, ts: nowMs });
  } else if (moodEvents[lastIdx].m !== newMood) {
    const last = moodEvents[lastIdx];
    if (last.ts && nowMs - last.ts < 60000) {
      if (isDeselect && last.m === mood) moodEvents.splice(lastIdx, 1);
      else moodEvents[lastIdx] = { ...last, m: newMood, t: hhmm, ts: nowMs };
    } else {
      moodEvents.push({ d: dateStr, c: child, m: newMood, t: hhmm, ts: nowMs });
    }
  }
  // 교체 결과 앞 기록과 기분이 같아졌으면 뒤 기록을 지워 흐름이 겹치지 않게 합니다.
  const mine = moodEvents.map((e, i) => [e, i]).filter(([e]) => e.d === dateStr && e.c === child);
  const drop = new Set();
  for (let i = 1; i < mine.length; i++) if (mine[i][0].m === mine[i - 1][0].m) drop.add(mine[i][1]);
  if (drop.size) moodEvents = moodEvents.filter((_, i) => !drop.has(i));
  // 보관 기간 7일 (사용자 결정 2026-12-19): 오늘 포함 최근 7일만 남깁니다.
  const d = new Date(dateStr + "T12:00:00"); d.setDate(d.getDate() - 6);
  const cut = dateToStr(d);
  for (const k of Object.keys(moodLog)) if (k < cut) delete moodLog[k];
  moodEvents = moodEvents.filter(e => e.d >= cut);
  try { await store.setSetting("mood_log", JSON.stringify(moodLog)); } catch { /* 저장 실패해도 다음 렌더에서 다시 읽음 */ }
  try { await store.setSetting("mood_events", JSON.stringify(moodEvents)); } catch { /* 같은 처리 */ }
  renderAll();
}

/* 음성 문장을 일정으로 나누기: 날짜 표현(오늘/내일/모레/N월 N일/요일)과 시간 표현(오전·오후 N시 [반|N분])을
   뽑아내고 나머지를 제목으로 남깁니다. 못 찾은 날짜는 오늘, 시간은 종일로 둡니다. */
function parseVoiceEvent(text) {
  const { dateStr } = todayInfo();
  const base = new Date(dateStr + "T12:00:00");
  const shift = n => { const d = new Date(base); d.setDate(d.getDate() + n); return dateToStr(d); };
  let rest = " " + String(text || "").replace(/\s+/g, " ").trim() + " ";
  let target = dateStr;
  const md = rest.match(/(\d{1,2})월\s*(\d{1,2})일/);
  if (rest.includes("내일")) { target = shift(1); rest = rest.replace(/내일/g, " "); }
  else if (rest.includes("모레")) { target = shift(2); rest = rest.replace(/모레/g, " "); }
  else if (md) {
    const y = base.getFullYear();
    let d = new Date(y, Number(md[1]) - 1, Number(md[2]));
    if (dateToStr(d) < dateStr) d = new Date(y + 1, Number(md[1]) - 1, Number(md[2]));
    target = dateToStr(d);
    rest = rest.replace(md[0], " ");
  } else {
    const wd = rest.match(/(월|화|수|목|금|토|일)요일/);
    if (wd) {
      const map = { "일": 0, "월": 1, "화": 2, "수": 3, "목": 4, "금": 5, "토": 6 };
      let add = (map[wd[1]] - base.getDay() + 7) % 7;
      if (rest.includes("다음 주") || rest.includes("다음주")) add += 7;
      target = shift(add);
      rest = rest.replace(/다음\s*주/g, " ").replace(wd[0], " ");
    }
  }
  let timeLabel = "";
  const tm = rest.match(/(오전|오후|아침|저녁|밤)?\s*(\d{1,2})시\s*(반|\d{1,2}분)?/);
  if (tm) {
    let h = Number(tm[2]);
    const min = tm[3] === "반" ? 30 : tm[3] ? Number(tm[3].replace("분", "")) : 0;
    let ap = (tm[1] === "오전" || tm[1] === "아침") ? "AM" : tm[1] ? "PM" : "";
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    if (!ap) ap = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    timeLabel = `${h12}:${String(min).padStart(2, "0")} ${ap}`;
    rest = rest.replace(tm[0], " ");
  }
  if (rest.includes("오늘")) rest = rest.replace(/오늘/g, " ");
  return { dateStr: target, title: rest.replace(/\s+/g, " ").trim(), timeLabel };
}

/* 보드 상단 🎤 말로 추가: 말 한 문장을 메뉴·일정·할 일 중 하나로 판별합니다.
   저장은 하지 않고, 확인 창에서 "이대로 추가"를 눌러야 저장됩니다. */
function parseVoiceCommand(text) {
  const raw = String(text || "").replace(/\s+/g, " ").trim();
  if (/메뉴/.test(raw)) {
    const body = raw
      .replace(/오늘/g, " ").replace(/저녁/g, " ").replace(/메뉴(는|은|에|로)?/g, " ")
      .replace(/(넣어|추가해|올려)\s*줘/g, " ").replace(/\s+/g, " ").trim();
    const dishes = body.split(/,|이랑|하고|랑/).map(s => s.trim()).filter(Boolean);
    return { kind: "menu", dishes: dishes.length ? dishes : [body || raw] };
  }
  if (/일정/.test(raw)) {
    const p = parseVoiceEvent(raw.replace(/일정/g, " "));
    return { kind: "event", dateStr: p.dateStr, title: p.title || raw, timeLabel: p.timeLabel };
  }
  const p = parseVoiceEvent(raw);
  let rest = " " + (p.title || raw) + " ";
  let child = null;
  if (/예린/.test(rest)) child = "yerin";
  else if (/예준/.test(rest)) child = "ian";
  rest = rest.replace(/예린이|예준이|예린|예준/g, " ");
  let points = 2; // 한 줄 입력의 기본(보통 2점)과 같습니다
  const pm = rest.match(/(\d+)\s*(점|포인트)/);
  if (pm) { points = Math.min(20, Math.max(0, Number(pm[1]))); rest = rest.replace(pm[0], " "); }
  rest = rest.replace(/할\s*일/g, " ").replace(/(넣어|추가해|올려)\s*줘/g, " ").replace(/\s+/g, " ").trim();
  return { kind: "task", child, dateStr: p.dateStr, title: rest || raw, points, timeLabel: p.timeLabel };
}

function startPracticeTimer(id) {
  const task = todayTasksCache.find(x => x.id === id);
  if (!task || !(task.minutes > 0) || task.status !== "todo" || isTimedTask(task)) return;
  if (blockSecondTimer(task)) return;
  timerWarned.delete(id);
  practiceTimers.set(id, { endAt: Date.now() + task.minutes * 60000, finished: false, pausedLeft: null });
  paintTimerArea(task);
  renderAll();
}
function stopPracticeTimer(id) {
  if (!practiceTimers.delete(id)) return;
  timerWarned.delete(id);
  const task = todayTasksCache.find(x => x.id === id);
  if (task) paintTimerArea(task);
  renderAll();
}
// 250ms 간격: 남은 시간을 갱신하고, 끝나면 알림 상태로 바꿉니다. 항목이 오늘 목록에서 사라지면 정리합니다.
function tickPracticeTimers() {
  // 끝난 타이머 배너: "다 했어요"를 누를 때까지 총 분수를 계속 셉니다 (2026-12-28 사용자 지시)
  for (const task of todayTasksCache) {
    const totalEl = document.querySelector(`[data-banner-total="${task.id}"]`);
    if (totalEl && timerFinishedState(task)) {
      totalEl.textContent = "⏰ " + t("timerFinished") + " · " + t("timerTotalRunning").replace("{min}", Math.max(task.minutes, Math.floor(timerTotalElapsedMs(task) / 60000)));
    }
  }
  // 집중 배너의 남은 시간·진행 막대 갱신 (일시정지 중에는 그대로 둡니다)
  for (const task of todayTasksCache) {
    const b = document.querySelector(`[data-banner-left="${task.id}"]`);
    if (!b || timerIsPaused(task)) continue;
    const left = timerLeftMs(task);
    b.textContent = fmtTimerLeft(left);
    const bar = document.querySelector(`[data-banner-bar="${task.id}"]`);
    if (bar && task.minutes > 0) bar.style.width = Math.min(100, Math.max(0, (1 - left / (task.minutes * 60000)) * 100)).toFixed(1) + "%";
    // 마지막 20%: 막대가 빨개지고 짧은 알림음이 한 번 울립니다
    if (task.minutes > 0 && left > 0) {
      const frac = left / (task.minutes * 60000);
      const banner = document.querySelector(`[data-banner="${task.id}"]`);
      if (banner) banner.classList.toggle("is-warn", frac <= 0.2);
      if (frac <= 0.2 && !timerWarned.has(task.id)) { timerWarned.add(task.id); playWarnBeep(); }
    }
  }
  for (const [id, tm] of practiceTimers) {
    const task = todayTasksCache.find(x => x.id === id);
    if (!task || task.status !== "todo") { practiceTimers.delete(id); continue; }
    if (tm.pausedLeft != null) continue;
    if (!tm.finished && Date.now() >= tm.endAt) {
      tm.finished = true;
      paintTimerArea(task);
      renderAll();
      playTimerChime();
      announceTimerDone(task);
      const msg = $("#task-msg");
      if (msg) flash(msg, t("timerDone").replace("{title}", task.title));
    } else if (!tm.finished) {
      const left = document.querySelector(`[data-timer-left="${id}"]`);
      if (left) left.textContent = fmtTimerLeft(tm.endAt - Date.now());
    }
  }
  // 시간 확인 타이머: started_at 기준으로 남은 시간을 갱신하고, 경과하면 체크 잠금을 풉니다.
  for (const task of todayTasksCache) {
    if (!isTimedTask(task) || task.status !== "todo" || !task.started_at) continue;
    if (timerElapsed(task)) {
      if (!timerElapsedNotified.has(task.id)) {
        timerElapsedNotified.add(task.id);
        paintTimerArea(task);
        paintTaskRow(task, taskTapBusy.has(task.id));
        renderAll();
        playTimerChime();
        announceTimerDone(task);
        const msg = $("#task-msg");
        if (msg) flash(msg, t("timerDone").replace("{title}", task.title));
      }
    } else {
      const left = document.querySelector(`[data-timer-left="${task.id}"]`);
      if (left) left.textContent = fmtTimerLeft(Date.parse(task.started_at) + task.minutes * 60000 - Date.now());
    }
  }
}
function anyTimerRunning() {
  for (const tm of practiceTimers.values()) if (!tm.finished) return true;
  return todayTasksCache.some(x => timerRunning(x));
}

/* ---------- 동작 ---------- */
// 탭 낙관적 업데이트용 상태: 오늘 항목 캐시와 항목별 저장 중 잠금
const taskTapBusy = new Set();
let todayTasksCache = [];
let todayMenuCount = 0;
// 전부 완료 축하 오버레이의 전이 감지용 (renderAll이 아이별 직전 상태를 기억)
const prevAllDone = {};
let celebrateArmed = false;

/* 메뉴 타일 아래 아주 작은 급식 줄: 다음 등교일의 급식을 보여줍니다 (사용자 지시 2026-12-19).
   데이터는 app_settings.lunch_menus ({"2027-01-04": "메뉴", ...})를 수집 작업이 채웁니다. 없으면 숨김. */
async function renderLunchLine(dateStr) {
  const el = $("#lunch-line");
  if (!el) return;
  let menus = {};
  try { const v = await store.getSetting("lunch_menus"); menus = v ? JSON.parse(v) : {}; } catch { menus = {}; }
  const base = new Date(dateStr + "T12:00:00");
  let found = null;
  for (let i = 1; i <= 7 && !found; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const ds = dateToStr(d);
    if (menus[ds]) found = { ds, d, text: menus[ds] };
  }
  if (!found) { el.hidden = true; return; }
  el.textContent = `🍱 ${fmtMDY(found.d.getFullYear(), found.d.getMonth() + 1, found.d.getDate(), found.d.getDay())} ${t("lunchNext")}: ${found.text}`;
  el.hidden = false;
}

// 핵심 요약 줄만 다시 그립니다 (낙관적 업데이트에서 전체 재렌더 없이 반영).
function renderSummary(tasks, menuCount) {
  const doneCount = tasks.filter(x => x.status === "done").length;
  const pendingCount = tasks.filter(x => x.status === "pending").length;
  const sums = [];
  sums.push(t("summaryMenu").replace("{n}", menuCount));
  // "할 일 완료 n/n" 줄은 메뉴 타일에서 뺍니다 (사용자 지시 2026-12-19: 할 일 타일과 저녁 메일에서 확인 가능)
  if (pendingCount) sums.push(t("summaryPending").replace("{n}", pendingCount));
  $("#summary-list").innerHTML = sums.map(s => `<li>${escapeHtml(s)}</li>`).join("");
}

// 한 항목의 행만 현재 캐시 상태대로 다시 칠합니다 (낙관적 업데이트·실패 복구 공용).
function paintTaskRow(task, busy) {
  const btn = document.querySelector(`[data-check="${task.id}"]`);
  if (!btn) return;
  const row = btn.closest(".task");
  if (!row) return;
  row.classList.toggle("is-pending", task.status === "pending");
  row.classList.toggle("is-done", task.status === "done");
  const st = row.querySelector(".state");
  if (st) st.textContent = task.status === "pending" ? t("statePending") : task.status === "done" ? t("stateDone") : t("stateTodo");
  btn.innerHTML = task.status === "done" ? "✓" : task.status === "pending" ? CLOCK_SVG : "";
  btn.setAttribute("aria-label", task.status === "pending" ? t("checkAriaPending") : task.status === "done" ? (task.points > 0 ? t("checkAriaDone") : t("checkAriaUndo")) : t("checkAriaTodo"));
  const locked = checkLocked(task); // 시간 확인 타이머가 끝나기 전에는 체크 잠금
  btn.disabled = (task.status === "done" && task.points > 0) || locked; // 0점 완료는 다시 눌러 취소할 수 있게 열어 둠
  btn.classList.toggle("is-locked", locked);
  if (locked) btn.title = t("timerLockedHint"); else btn.removeAttribute("title");
  btn.classList.toggle("is-busy", !!busy);
  paintTimerArea(task);
}

async function onTaskTap(id) {
  if (taskTapBusy.has(id)) return; // 이 항목 저장 중: 연속 탭 무시 (토글 되돌아감 방지)
  const task = todayTasksCache.find(x => x.id === id); // 매 탭마다 getTasks 재조회하지 않고 캐시로 판단
  if (!task) return;
  if (task.status === "done" && task.points > 0) return; // 승인 완료된 유점 항목은 되돌릴 수 없음
  const prev = task.status;
  // 한국어 책 읽기 (2026-12-29 사용자 지시): 예린은 읽은 책 내용을 집 벽의 실제 화이트보드에 한 줄로 쓰는 게 조건이고,
  // 예준은 아빠와 같이 읽는 것이 전제입니다. 앱이 확인할 수 없는 조건이라 체크를 막지 않고 안내만 띄우고,
  // 실제 확인은 부모 승인이 맡습니다.
  if (prev === "todo" && task.title === "한국어 책 읽기") {
    const tm = $("#task-msg");
    if (tm) flash(tm, t(task.child === "yerin" ? "krBookNeedNote" : "krBookWithDad"));
  }
  // 시간 확인 항목: 타이머를 시작하지 않았거나 시간이 안 됐으면 체크할 수 없습니다 (버튼 잠금의 이중 방어).
  if (prev === "todo" && isTimedTask(task)) {
    const tm = $("#task-msg");
    if (!task.started_at) { if (tm) flash(tm, t("timerNeedStart")); return; }
    if (!timerElapsed(task)) { if (tm) flash(tm, t("timerNotYet")); return; }
  }
  // 끝난 타이머를 체크하는 순간, 총 걸린 분수를 보여줍니다 (2026-12-28 사용자 지시)
  const finishedTotalMin = prev === "todo" && timerFinishedState(task)
    ? Math.max(task.minutes, Math.floor(timerTotalElapsedMs(task) / 60000)) : null;
  // 공부: todo → 승인 대기 / 루틴: todo → 완료 / 승인 대기 → 취소(todo) / 0점 완료 → 취소(todo).
  // 포인트는 승인 때만 적립되므로 어떤 취소도 상태만 되돌립니다.
  const next = prev === "todo" ? (task.points > 0 ? "pending" : "done") : "todo";
  if (next !== "todo") practiceTimers.delete(id); // 상태를 벗어나면 그 항목의 타이머는 정리
  taskTapBusy.add(id);
  task.status = next;         // 로컬 상태 먼저 반영
  paintTaskRow(task, true);   // 화면(버튼·문구) 즉시 반영 + 처리 중 표시
  renderSummary(todayTasksCache, todayMenuCount);
  if (finishedTotalMin !== null) { const m = $("#task-msg"); if (m) flash(m, t("timerTotalDone").replace("{title}", task.title).replace("{min}", finishedTotalMin)); }
  try {
    // 시간 확인 항목: 체크하는 순간 마침 시각을 기록하고, 취소로 돌아오면 마침 기록을 지웁니다 (시작 기록은 유지).
    if (isTimedTask(task) && task.started_at) {
      if (next !== "todo" && !task.ended_at) {
        task.ended_at = new Date().toISOString();
        try { await store.setTaskTimerState(id, { ended_at: task.ended_at }); } catch { /* 무시 */ }
      } else if (next === "todo" && task.ended_at) {
        task.ended_at = null;
        try { await store.setTaskTimerState(id, { ended_at: null }); } catch { /* 무시 */ }
      }
    }
    await store.setTaskStatus(id, next); // 저장은 뒤에서
    taskTapBusy.delete(id);
    if (prev === "todo" && next === "pending") boardToast(t("pendingToast"), "ok");
    if (prev === "pending" && next === "todo") { const tm = $("#task-msg"); if (tm) flash(tm, t("pendingCanceled")); }
    if (prev === "done" && next === "todo") { const tm = $("#task-msg"); if (tm) flash(tm, t("doneCanceled")); }
    renderAll(); // 정합성 재동기화
  } catch (e) {
    const cur = todayTasksCache.find(x => x.id === id) || task;
    cur.status = prev; // 저장 실패: 원래 상태로 되돌리고 안내
    taskTapBusy.delete(id);
    paintTaskRow(cur, false);
    renderSummary(todayTasksCache, todayMenuCount);
    const tm = $("#task-msg");
    if (tm) flash(tm, t("saveFailed"));
  }
}
async function onApprove(id) {
  if (!parentUnlocked) return;
  const { dateStr } = todayInfo();
  // 어제 이전 승인 대기도 승인할 수 있게 전체 대기 목록에서 찾습니다.
  let task = null;
  try { task = (await store.getPendingTasks(dateStr)).find(x => x.id === id); } catch { task = null; }
  if (!task) {
    const tasks = await store.getTasks(dateStr);
    task = tasks.find(x => x.id === id);
  }
  if (!task || task.status !== "pending") return;
  try {
    await store.approveTask(task);
  } catch {
    boardToast(t("saveFailed"));
    return;
  }
  renderAll();
}
async function onReject(id) {
  if (!parentUnlocked) return;
  try {
    // 상태와 시작·마침 기록을 한 번에 지웁니다. 따로 지우면 두 번째 저장이
    // 조용히 실패했을 때 "시간 끝" 배너가 되살아나 반려가 무효가 됩니다 (2026-12-20).
    await store.rejectTask(id);
  } catch {
    // 저장 실패를 조용히 넘기면 반려가 된 줄 아는 사고가 남 (2026-12-20 책 읽기 반려 무반응)
    boardToast(t("saveFailed"));
    return;
  }
  renderAll();
}
// 오늘 항목 편집 가능 여부 재확인 (렌더 시점과 실제 조작 시점 사이에 상태가 바뀔 수 있어 조작 직전에도 검사)
async function todayEditGuard(id) {
  if (!parentUnlocked) return null;
  const { dateStr } = todayInfo();
  const tasks = await store.getTasks(dateStr);
  const task = tasks.find(x => x.id === id);
  if (!task || task.status !== "todo") return null;
  return task;
}
async function onDeleteTask(id) {
  const task = await todayEditGuard(id);
  if (!task) { renderAll(); return; }
  if (!(await askDeleteConfirm(task.title))) return; // 확인 창에서 Yes를 눌렀을 때만 삭제
  if (editingTaskId === id) editingTaskId = null;
  await store.deleteTask(id); // 오늘분(tasks)만 삭제. weekday_schedules 원본은 그대로.
  renderAll();
}
async function onEditSave(id, form) {
  const task = await todayEditGuard(id);
  if (!task) { editingTaskId = null; renderAll(); return; }
  const title = form.querySelector("[name='ef-title']").value.trim();
  if (!title) return;
  const time_label = form.querySelector("[name='ef-time']").value.trim();
  let points = Number(form.querySelector("[name='ef-points']").value);
  if (!Number.isFinite(points)) points = task.points;
  points = Math.min(20, Math.max(0, Math.round(points)));
  let minutes = Number(form.querySelector("[name='ef-minutes']").value);
  if (!Number.isFinite(minutes)) minutes = task.minutes || 0;
  minutes = Math.min(600, Math.max(0, Math.round(minutes)));
  const treqEl = form.querySelector("[name='ef-timereq']");
  const time_required = !!(treqEl && treqEl.checked);
  await store.updateTask(id, { title, time_label, points, minutes, time_required }); // 오늘분 갱신
  // 전파: 같은 아이·같은 이름(바꾸기 전 제목)의 일과표 행 전체(모든 요일)에도 점수·분·시간 확인을 반영합니다.
  // 제목 자체는 전파하지 않습니다 (오늘 제목만 바뀐 채로 남고, 일과표 이름이 기준입니다).
  let propagated = 0;
  try { propagated = await store.updateScheduleByTitle(task.child, task.title, { points, minutes, time_required }); } catch { propagated = 0; }
  editingTaskId = null;
  await renderAll();
  if (propagated > 0) { // 보드 아래 문구와 패널 안 문구 양쪽에 표시 (폰에서는 패널 쪽만 보입니다)
    const tm = $("#task-msg"); if (tm) flash(tm, t("propagatedDays"));
    const pm = $("#today-mgmt-msg"); if (pm) flash(pm, t("propagatedDays"));
  }
}
async function onPayout(child) {
  if (!parentUnlocked) return;
  const bal = await balances();
  const b = bal[child];
  if (!b || b.balance <= 0) return;
  const cash = pointsToCash(b.balance);
  await store.addPayout({ child, points_redeemed: b.balance, cash_amount: cash.total, bonus_amount: cash.bonus, paid_at: new Date().toISOString() });
  renderAll();
}
// 부모 조정 저장: 사유 필수, 차감은 현재 잔액을 넘을 수 없음 (잔액 음수 방지)
async function onAdjust(child, form) {
  if (!parentUnlocked) return;
  const msg = form.querySelector("[data-adj-msg]");
  const amount = Math.abs(Math.round(Number(form.querySelector("[name='adj-points']").value)));
  if (!Number.isFinite(amount) || amount <= 0) { if (msg) flash(msg, t("adjNeedPoints")); return; }
  const reason = form.querySelector("[name='adj-reason']").value.trim();
  if (!reason) { if (msg) flash(msg, t("adjNeedReason")); return; }
  const signed = (adjSign[child] || 1) * amount;
  if (signed < 0) {
    const bal = await balances();
    if (!bal[child] || amount > bal[child].balance) { if (msg) flash(msg, t("adjOverBalance")); return; }
  }
  await store.addAdjustment(child, signed, reason);
  await renderAll();
  const m2 = document.querySelector(`[data-adj-msg="${child}"]`);
  if (m2) flash(m2, t("adjApplied"));
}

function flash(el, msg) { el.textContent = msg; setTimeout(() => { if (el.textContent === msg) el.textContent = ""; }, 2600); }
let toastTimer = null;
function boardToast(msg, kind) {
  const el = $("#board-toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle("is-ok", kind === "ok");
  el.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4000);
}
function lockedNotice() { boardToast(t("needUnlock")); }

function syncParentBtn() {
  const btn = $("#parent-btn");
  if (!btn) return;
  btn.innerHTML = parentUnlocked
    ? `🔓 <span>${t("parentExit")}</span>`
    : `🔒 <span>${t("parentMode")}</span>`;
}
/* 삭제 확인 창: X(삭제) 버튼을 눌러도 바로 지우지 않고 이 창에서 Yes를 눌렀을 때만 지웁니다.
   배경 탭이나 No는 취소(false)로 닫힙니다. 모든 삭제 흐름이 이 함수 하나를 거칩니다. */
let deleteConfirmResolve = null;
function askDeleteConfirm(name) {
  const bd = $("#confirm-backdrop");
  if (!bd) return Promise.resolve(true); // 창이 없으면 기존 동작 유지 (방어)
  if (deleteConfirmResolve) { const r = deleteConfirmResolve; deleteConfirmResolve = null; r(false); }
  $("#confirm-name").textContent = name || "";
  bd.hidden = false;
  return new Promise(resolve => { deleteConfirmResolve = resolve; });
}
function settleDeleteConfirm(ok) {
  const bd = $("#confirm-backdrop");
  if (bd) bd.hidden = true;
  if (deleteConfirmResolve) { const r = deleteConfirmResolve; deleteConfirmResolve = null; r(ok); }
}

function lockParent() {
  parentUnlocked = false;
  editingTaskId = null;
  editingSchedId = null;
  try { sessionStorage.removeItem("fd_parent"); } catch {}
  $("#parent-panel").hidden = true;
  $("#pin-panel").hidden = true;
  syncParentBtn();
  renderAll();
}

// 카테고리에 맞춰 난이도 줄 활성/비활성과 입력 안내 문구를 맞춥니다.
// 메뉴에는 점수가 없으므로 난이도 줄은 흐리게 비활성 (눌러도 선택이 안 바뀜).
function syncInputCatUI() {
  const isMenu = inputCat === "menu";
  const diff = $("#diff-chips");
  if (diff) {
    diff.classList.toggle("is-disabled", isMenu);
    diff.setAttribute("aria-disabled", isMenu ? "true" : "false");
  }
  const input = $("#input-text");
  if (input) input.placeholder = isMenu ? t("inputPhMenu") : t("inputPh");
}

function bindUI() {
  $("#parent-btn").addEventListener("click", () => {
    if (parentUnlocked) { lockParent(); return; }
    const pp = $("#pin-panel");
    pp.hidden = !pp.hidden;
    if (!pp.hidden) { const inp = $("#pin-input"); if (inp) inp.focus(); }
  });
  document.querySelectorAll(".parent-exit-btn").forEach(b => b.addEventListener("click", lockParent));
  if (parentUnlocked) $("#parent-panel").hidden = false;

  $("#pin-form").addEventListener("submit", e => {
    e.preventDefault();
    const pin = $("#pin-input").value.trim();
    if (pin !== String(CFG.PARENT_PIN)) { flash($("#pin-msg"), t("pinWrong")); $("#pin-input").value = ""; return; }
    parentUnlocked = true;
    try { sessionStorage.setItem("fd_parent", "1"); } catch {}
    $("#pin-panel").hidden = true;
    $("#pin-input").value = "";
    $("#parent-panel").hidden = false; syncParentBtn(); fillMusicSettings(); renderAll();
  });

  // PIN 창이 떠 있을 때 창 바깥 배경을 누르면 진입을 취소하고 창을 닫습니다.
  // (부모 모드 버튼 자체는 위쪽 토글이 처리하므로 제외하고, 창 안쪽 클릭도 제외합니다)
  document.addEventListener("click", e => {
    const pp = $("#pin-panel");
    if (!pp || pp.hidden) return;
    if (e.target.closest("#pin-panel") || e.target.closest("#parent-btn")) return;
    pp.hidden = true;
    $("#pin-input").value = "";
  });

  // 삭제 확인 창: Yes를 눌렀을 때만 삭제하고, No나 배경 탭은 지우지 않고 닫습니다.
  const cYes = $("#confirm-yes"), cNo = $("#confirm-no"), cBd = $("#confirm-backdrop");
  if (cYes) cYes.addEventListener("click", () => settleDeleteConfirm(true));
  if (cNo) cNo.addEventListener("click", () => settleDeleteConfirm(false));
  if (cBd) cBd.addEventListener("click", e => { if (e.target === cBd) settleDeleteConfirm(false); });

  document.querySelectorAll("#cat-chips .chip").forEach(ch => ch.addEventListener("click", () => {
    document.querySelectorAll("#cat-chips .chip").forEach(x => x.classList.remove("is-on"));
    ch.classList.add("is-on");
    inputCat = ch.dataset.cat;
    syncInputCatUI();
  }));
  document.querySelectorAll("#diff-chips .chip").forEach(ch => ch.addEventListener("click", () => {
    if (inputCat === "menu") return; // 메뉴 카테고리에서는 난이도 비활성: 선택이 바뀌지 않음
    document.querySelectorAll("#diff-chips .chip").forEach(x => x.classList.remove("is-on"));
    ch.classList.add("is-on");
    inputDiff = Number(ch.dataset.diff);
  }));
  syncInputCatUI();

  $("#input-form").addEventListener("submit", async e => {
    e.preventDefault();
    // 토큰 검사 제거 (2026-12-28 사용자 지시 "부모 폼 토큰검사 아예 빼"): 태블릿에서 토큰이 날아가 메뉴 입력이 막히던 문제.
    const text = $("#input-text").value.trim();
    if (!text) return;
    const { dateStr } = todayInfo();
    if (inputCat === "menu") {
      // 메뉴는 쉼표로 나눠 각각 별도 항목으로 등록 (각 메뉴마다 사진이 따로 붙음)
      const items = text.split(/[,，]/).map(s => s.trim()).filter(Boolean);
      if (!items.length) return;
      for (const item of items) await store.addMenu(dateStr, item);
    }
    else await store.addTask({ child: inputCat, date: dateStr, title: text, points: inputDiff });
    $("#input-text").value = "";
    flash($("#input-msg"), t("posted"));
    renderAll();
  });

  // 부모님 말씀: 작성자 칩 + 저장 폼
  document.querySelectorAll("#note-author-chips .chip").forEach(ch => ch.addEventListener("click", () => {
    document.querySelectorAll("#note-author-chips .chip").forEach(x => x.classList.remove("is-on"));
    ch.classList.add("is-on");
    noteAuthor = ch.dataset.nauthor;
  }));
  const noteForm = $("#note-form");
  if (noteForm) noteForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (!parentUnlocked) return;
    const input = $("#note-text");
    const body = input.value.trim();
    if (!body) { flash($("#note-msg"), t("noteNeedText")); return; }
    try {
      await store.addParentNote(noteAuthor, body);
    } catch { flash($("#note-msg"), t("noteLoadFail")); return; }
    input.value = "";
    await renderAll();
    flash($("#note-msg"), t("noteSaved"));
  });

  // 장보기·준비물 리스트 관리: 그룹 칩 + 추가 폼 (부모 모드 전용)
  document.querySelectorAll("#list-section-chips .chip").forEach(ch => ch.addEventListener("click", () => {
    document.querySelectorAll("#list-section-chips .chip").forEach(x => x.classList.remove("is-on"));
    ch.classList.add("is-on");
    listSection = ch.dataset.lsection;
  }));
  const listForm = $("#list-form");
  if (listForm) listForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (!parentUnlocked) return;
    const input = $("#list-text");
    const title = input.value.trim();
    if (!title) { flash($("#list-mgmt-msg"), t("listNeedText")); return; }
    try { await store.addListItem(listSection, title); }
    catch { flash($("#list-mgmt-msg"), t("saveFailed")); return; }
    input.value = "";
    await renderAll();
    flash($("#list-mgmt-msg"), t("listAdded"));
  });

  // 아이들 한마디: 보드의 쓰기 버튼 (PIN 없음) + 입력 창 (작성자 칩·글자 수·저장/취소·배경 탭 닫기)
  const kidOpen = $("#kidmsg-open");
  if (kidOpen) kidOpen.addEventListener("click", () => {
    openKidMsgDialog();
  });
  document.querySelectorAll("#kidmsg-author-chips .chip").forEach(ch => ch.addEventListener("click", () => {
    document.querySelectorAll("#kidmsg-author-chips .chip").forEach(x => x.classList.remove("is-on"));
    ch.classList.add("is-on");
    kidMsgAuthor = ch.dataset.kauthor;
  }));
  const kidText = $("#kidmsg-text");
  if (kidText) kidText.addEventListener("input", syncKidMsgCount);
  const kidCancel = $("#kidmsg-cancel");
  if (kidCancel) kidCancel.addEventListener("click", closeKidMsgDialog);
  const kidBd = $("#kidmsg-backdrop");
  if (kidBd) kidBd.addEventListener("click", e => { if (e.target === kidBd) closeKidMsgDialog(); });
  const kidForm = $("#kidmsg-form");
  if (kidForm) kidForm.addEventListener("submit", async e => {
    e.preventDefault();
    const input = $("#kidmsg-text");
    const text = input.value.trim().slice(0, KID_MSG_MAX); // maxlength와 별개로 저장 단계에서도 25자 강제
    if (!text) { flash($("#kidmsg-msg"), t("kidMsgNeedText")); return; }
    try { await store.addKidMessage(kidMsgAuthor, text); }
    catch { flash($("#kidmsg-msg"), t("saveFailed")); return; }
    input.value = "";
    syncKidMsgCount();
    closeKidMsgDialog();
    await renderAll();
    flash($("#task-msg"), t("kidMsgSaved"));
  });

  // 오늘 일정 관리: 부모 모드에서 오늘 일정을 직접 추가
  /* ---------- 음성으로 일정 추가 (7번 기능의 음성 입력 부분, 사용자 선택 2026-12-19) ----------
     부모 패널 일정 폼의 마이크 버튼 → 브라우저 음성 인식(ko-KR/en-US) → 날짜·시간·제목으로 나눠
     확인 상자를 띄우고, "이대로 추가"를 눌러야만 저장됩니다. 인식은 기기 브라우저가 처리합니다. */
  let voiceParsed = null;
  const voiceBtn = $("#voice-event-btn");
  if (voiceBtn) voiceBtn.addEventListener("click", () => {
    if (!parentUnlocked) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { flash($("#dayevent-msg"), t("voiceUnsupported")); return; }
    const rec = new SR();
    rec.lang = lang === "ko" ? "ko-KR" : "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    flash($("#dayevent-msg"), t("voiceListening"));
    rec.onresult = e => {
      const text = (e.results[0][0].transcript || "").trim();
      if (!text) { flash($("#dayevent-msg"), t("voiceFailed")); return; }
      voiceParsed = parseVoiceEvent(text);
      if (!voiceParsed.title) voiceParsed.title = text;
      $("#voice-heard-text").textContent = text;
      const d = new Date(voiceParsed.dateStr + "T12:00:00");
      const dateLabel = fmtMDY(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getDay());
      $("#voice-parsed-text").textContent = `📅 ${dateLabel} · 🕒 ${voiceParsed.timeLabel || t("voiceAllDay")} · ${voiceParsed.title}`;
      $("#voice-confirm").hidden = false;
    };
    rec.onerror = () => flash($("#dayevent-msg"), t("voiceFailed"));
    try { rec.start(); } catch { flash($("#dayevent-msg"), t("voiceFailed")); }
  });
  const voiceSave = $("#voice-save"), voiceCancel = $("#voice-cancel");
  if (voiceSave) voiceSave.addEventListener("click", async () => {
    if (!voiceParsed) return;
    try { await store.addDayEvent(voiceParsed.dateStr, voiceParsed.title, voiceParsed.timeLabel); }
    catch { flash($("#dayevent-msg"), t("saveFailed")); return; }
    voiceParsed = null;
    $("#voice-confirm").hidden = true;
    await renderAll();
    flash($("#dayevent-msg"), t("dayEventAdded"));
  });
  if (voiceCancel) voiceCancel.addEventListener("click", () => { voiceParsed = null; $("#voice-confirm").hidden = true; });

  /* 보드 상단 🎤 말로 추가: 부모 모드 없이 쓰고, 확인 창에서 "이대로 추가"를 눌러야 저장됩니다 */
  let voiceCmd = null, voiceCmdChild = null;
  const vcBackdrop = $("#voice-cmd-backdrop");
  function voiceCmdLine() {
    if (!voiceCmd) return "";
    if (voiceCmd.kind === "menu") return `🍲 ${t("voiceCmdMenu")} · ${voiceCmd.dishes.join(", ")}`;
    if (voiceCmd.kind === "event") {
      const d = new Date(voiceCmd.dateStr + "T12:00:00");
      return `📅 ${t("voiceCmdEvent")} · ${fmtMDY(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getDay())} · 🕒 ${voiceCmd.timeLabel || t("voiceAllDay")} · ${voiceCmd.title}`;
    }
    const who = voiceCmdChild === "yerin" ? "예린" : voiceCmdChild === "ian" ? "예준" : "?";
    let datePart = "";
    if (voiceCmd.dateStr !== todayInfo().dateStr) {
      const d = new Date(voiceCmd.dateStr + "T12:00:00");
      datePart = ` · ${fmtMDY(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getDay())}`;
    }
    return `📝 ${t("voiceCmdTask")} · ${who}${datePart}${voiceCmd.timeLabel ? ` · 🕒 ${voiceCmd.timeLabel}` : ""} · ${voiceCmd.title} · ${voiceCmd.points}${t("pts")}`;
  }
  function closeVoiceCmd() { voiceCmd = null; voiceCmdChild = null; if (vcBackdrop) vcBackdrop.hidden = true; }
  function showVoiceCmd(text, parsed) {
    voiceCmd = parsed;
    voiceCmdChild = parsed.kind === "task" ? parsed.child : null;
    $("#voice-cmd-heard").textContent = text;
    const chips = $("#voice-cmd-child-chips");
    chips.hidden = parsed.kind !== "task";
    chips.querySelectorAll(".chip").forEach(ch => ch.classList.toggle("is-on", ch.dataset.vchild === voiceCmdChild));
    $("#voice-cmd-parsed").textContent = voiceCmdLine();
    $("#voice-cmd-msg").textContent = "";
    vcBackdrop.hidden = false;
  }
  const boardMicBtn = $("#board-mic-btn");
  if (boardMicBtn) boardMicBtn.addEventListener("click", () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { boardToast(t("voiceUnsupported")); return; }
    const rec = new SR();
    rec.lang = lang === "ko" ? "ko-KR" : "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    boardToast(t("voiceListening"));
    rec.onresult = e => {
      const text = (e.results[0][0].transcript || "").trim();
      if (!text) { boardToast(t("voiceFailed")); return; }
      showVoiceCmd(text, parseVoiceCommand(text));
    };
    rec.onerror = () => boardToast(t("voiceFailed"));
    try { rec.start(); } catch { boardToast(t("voiceFailed")); }
  });
  document.querySelectorAll("#voice-cmd-child-chips .chip").forEach(ch => ch.addEventListener("click", () => {
    voiceCmdChild = ch.dataset.vchild;
    document.querySelectorAll("#voice-cmd-child-chips .chip").forEach(c => c.classList.toggle("is-on", c === ch));
    $("#voice-cmd-parsed").textContent = voiceCmdLine();
  }));
  const vcSave = $("#voice-cmd-save"), vcCancel = $("#voice-cmd-cancel");
  if (vcSave) vcSave.addEventListener("click", async () => {
    if (!voiceCmd) return;
    try {
      if (voiceCmd.kind === "menu") {
        const { dateStr } = todayInfo();
        for (const dish of voiceCmd.dishes) await store.addMenu(dateStr, dish);
      } else if (voiceCmd.kind === "event") {
        await store.addDayEvent(voiceCmd.dateStr, voiceCmd.title, voiceCmd.timeLabel);
      } else {
        if (!voiceCmdChild) { flash($("#voice-cmd-msg"), t("voiceCmdPickChild")); return; }
        await store.addTask({ child: voiceCmdChild, date: voiceCmd.dateStr, title: voiceCmd.title, points: voiceCmd.points, time_label: voiceCmd.timeLabel || "" });
      }
    } catch { flash($("#voice-cmd-msg"), t("saveFailed")); return; }
    closeVoiceCmd();
    await renderAll();
    boardToast(t("voiceCmdAdded"), "ok");
  });
  if (vcCancel) vcCancel.addEventListener("click", closeVoiceCmd);
  if (vcBackdrop) vcBackdrop.addEventListener("click", e => { if (e.target === vcBackdrop) closeVoiceCmd(); });

  const dayEventForm = $("#dayevent-form");
  if (dayEventForm) dayEventForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (!parentUnlocked) return;
    const titleEl = $("#dayevent-title");
    const timeEl = $("#dayevent-time");
    const title = titleEl.value.trim();
    if (!title) { flash($("#dayevent-msg"), t("dayEventNeedTitle")); return; }
    const { dateStr } = todayInfo();
    try {
      await store.addDayEvent(dateStr, title, timeEl.value.trim());
    } catch { flash($("#dayevent-msg"), t("saveFailed")); return; }
    titleEl.value = ""; timeEl.value = "";
    await renderAll();
    flash($("#dayevent-msg"), t("dayEventAdded"));
  });

  // 안내문 사진으로 일정 넣기: 파일을 고른 순간에만 OCR을 시작합니다 (사진은 저장하지 않음).
  const noticeFile = $("#notice-file");
  if (noticeFile) noticeFile.addEventListener("change", async () => {
    const file = noticeFile.files && noticeFile.files[0];
    noticeFile.value = ""; // 같은 사진을 다시 골라도 change가 다시 일어나게 비웁니다
    if (file) await onNoticeFile(file);
  });
  const noticeAddAll = $("#notice-addall");
  if (noticeAddAll) noticeAddAll.addEventListener("click", async () => {
    if (!parentUnlocked) return;
    const rows = [...document.querySelectorAll("#notice-candidates .notice-row")];
    let saved = 0;
    for (const row of rows) { if (await saveNoticeRow(row)) saved++; }
    if (saved) flash($("#notice-status"), t("noticeSaved"));
  });

  // 아빠 도착 시간: 저장하면 오늘 도착 행을 갱신/삽입하고, 지우면 그 행을 삭제합니다 (확인 창 없는 빠른 지우기).
  const arrivalForm = $("#dadarrival-form");
  if (arrivalForm) arrivalForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (!parentUnlocked) return;
    const label = timeValueToLabel($("#dadarrival-time").value);
    if (!label) { flash($("#dadarrival-msg"), t("dadArrivalNeedTime")); return; }
    const { dateStr } = todayInfo();
    try {
      await store.setArrival(dateStr, label);
    } catch { flash($("#dadarrival-msg"), t("saveFailed")); return; }
    await renderAll();
    flash($("#dadarrival-msg"), t("dadArrivalSaved"));
  });
  const arrivalClear = $("#dadarrival-clear");
  if (arrivalClear) arrivalClear.addEventListener("click", async () => {
    if (!parentUnlocked) return;
    const { dateStr } = todayInfo();
    try {
      await store.deleteArrival(dateStr);
    } catch { flash($("#dadarrival-msg"), t("saveFailed")); return; }
    await renderAll();
    flash($("#dadarrival-msg"), t("dadArrivalCleared"));
  });

  // 일과표 관리: 아이·요일 칩과 추가 폼
  document.querySelectorAll("#sched-child-chips .chip").forEach(ch => ch.addEventListener("click", () => {
    schedChild = ch.dataset.schild;
    editingSchedId = null;
    renderSchedMgmt();
  }));
  document.querySelectorAll("#sched-day-chips .chip").forEach(ch => ch.addEventListener("click", () => {
    schedWeekday = Number(ch.dataset.sday);
    editingSchedId = null;
    renderSchedMgmt();
  }));
  const schedAddForm = $("#sched-add-form");
  if (schedAddForm) schedAddForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (!parentUnlocked) return;
    const titleEl = schedAddForm.querySelector("[name='sf-title']");
    const timeEl = schedAddForm.querySelector("[name='sf-time']");
    const title = titleEl.value.trim();
    if (!title) return;
    const time_label = timeEl.value.trim();
    let points = Number(schedAddForm.querySelector("[name='sf-points']").value);
    if (!Number.isFinite(points)) points = 0;
    points = Math.min(20, Math.max(0, Math.round(points)));
    const minEl = schedAddForm.querySelector("[name='sf-minutes']");
    let minutes = minEl ? Number(minEl.value) : 0;
    if (!Number.isFinite(minutes)) minutes = 0;
    minutes = Math.min(600, Math.max(0, Math.round(minutes)));
    const treqEl = schedAddForm.querySelector("[name='sf-timereq']");
    const time_required = !!(treqEl && treqEl.checked);
    if (schedWeekday == null) schedWeekday = todayInfo().weekday;
    await store.addSchedule({ child: schedChild, weekday: schedWeekday, title, time_label, points, minutes, time_required });
    titleEl.value = ""; timeEl.value = "";
    if (minEl) minEl.value = "0";
    if (treqEl) treqEl.checked = false;
    renderAll(); // 균형 카드(주간 합계·추천)도 현재 점수 기준으로 함께 갱신
  });
}

async function boot() {
  const pl = document.querySelector("#photos-link");
  if (pl && window.FD_CONFIG && FD_CONFIG.ACCESS_TOKEN) pl.href = "photos.html?k=" + encodeURIComponent(FD_CONFIG.ACCESS_TOKEN);
  applyEveningMode();
  applyDayPalette();
  setupListPeek();
  setupSideTabs();
  placeRails();
  window.addEventListener("resize", () => { placeRails(); fitParentLines(); });
  applyI18n();
  const banner = $("#mode-banner");
  if (CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY) {
    store = new SupaStore(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    await store.init();
  } else {
    store = new DemoStore();
    let seedRows = [];
    try {
      const r = await fetch("supabase/seed.sql");
      if (r.ok) seedRows = parseSeedSql(await r.text());
    } catch {}
    await store.init(seedRows);
    banner.textContent = t("demoBanner");
    banner.hidden = false;
  }
  bindUI();
  initMusic().then(() => { try { startMusicAutoplay(); } catch { /* 자동 시작 실패는 무시 */ } });
  initSlideshow();
  setTimeout(ensureFullPhotos, 3000); // 슬라이드쇼용 큰 사진은 부팅을 막지 않게 뒤에 불러옵니다
  renderClock();
  await renderWeather();
  await renderAll();
  // 푸터 시계는 1초마다 갱신합니다 (표시는 12시간제 시:분 + AM/PM).
  setInterval(renderClock, 1000);
  // 연습 타이머 카운트다운 갱신 (실행 중인 타이머가 있을 때만 동작).
  setInterval(tickPracticeTimers, 250);
  // 편집 폼이 열려 있는 동안은 자동 새로고침으로 폼이 날아가지 않게 합니다.
  setInterval(() => { renderWeather(); if (editingTaskId == null) renderAll(); }, 5 * 60 * 1000);
  // 새 버전 반영: 5분마다 업데이트를 확인하고, 새 서비스워커가 활성화돼 있으면
  // 타이머가 돌지 않고 편집 중이 아닐 때만 페이지를 새로고침해 새 코드를 받습니다 (연습 타이머는 메모리에만 있어 새로고침하면 사라짐).
  setInterval(() => { if (window.__swReg) window.__swReg.update().catch(() => {}); }, 5 * 60 * 1000);
  setInterval(() => {
    if (!window.__swUpdateReady || editingTaskId != null) return;
    if (kidFocusTimer("yerin") || kidFocusTimer("ian")) return;
    location.reload();
  }, 5000);
  // 저녁 모드 경계(18:00/07:00)와 자정 경계(말씀·사진 교체)를 새로고침 없이 넘기도록 1분마다 확인하고,
  // 화면이 다시 보일 때도(키오스크 절전 복귀 등) 즉시 다시 맞춥니다.
  setInterval(() => {
    applyEveningMode();
    applyDayPalette();
    if (lastDay !== null && daySerial(new Date()) !== lastDay && editingTaskId == null) renderAll();
  }, 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { applyEveningMode(); applyDayPalette(); } });
}

/* ---------- 공부 음악 (유튜브 내장 플레이어) ----------
   부모 모드 버튼 왼쪽의 ⏮ ▶/⏸ ⏭ 버튼이 조종합니다. 유튜브 규정상 플레이어가 보여야 재생할 수 있어
   재생할 때는 작은 플레이어 창(200x200)이 함께 뜹니다. v57~v61의 내장 플레이어 설계를 복원한 것으로,
   목록은 부모 모드에서 바꿀 수 있고 비워 두면 기본 찬송 연주 3곡이 반복 재생됩니다.
   내장 플레이어 안에는 로그인 화면이 없어서, 플레이어 창의 로그인 버튼이 유튜브를 새 탭으로 열어
   그 브라우저에서 로그인하게 돕습니다. 로그인 적용 여부는 태블릿 브라우저 설정에 따라 달라집니다. */
const MUSIC_DEFAULT_VIDEOS = ["JqIyOAgg2Ps", "tLxz2hRmFFY", "_1VV0ZiNwQ4"];
let ytPlayer = null, ytApiLoading = false, musicCustomList = null;

function parsePlaylistId(text) {
  const s = String(text || "").trim();
  const m = s.match(/[?&]list=([A-Za-z0-9_-]{10,})/);
  if (m) return m[1];
  const v = s.match(/[?&]v=([A-Za-z0-9_-]{11})/);
  if (v) return v[1];
  if (/^[A-Za-z0-9_-]{10,}$/.test(s)) return s;
  return null;
}

function loadYouTubeApi() {
  if (window.YT && YT.Player) return Promise.resolve();
  if (ytApiLoading) return new Promise(res => { const iv = setInterval(() => { if (window.YT && YT.Player) { clearInterval(iv); res(); } }, 200); });
  ytApiLoading = true;
  return new Promise((res, rej) => {
    window.onYouTubeIframeAPIReady = () => res();
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.onerror = () => rej(new Error("yt api load failed"));
    document.head.appendChild(tag);
    setTimeout(() => { if (!(window.YT && YT.Player)) rej(new Error("yt api timeout")); }, 8000);
  });
}

function shuffleArr(a) {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = x[i]; x[i] = x[j]; x[j] = t;
  }
  return x;
}
function cueMusic() {
  if (!ytPlayer || !ytPlayer.loadPlaylist) return;
  try {
    ytPlayer.setLoop(true);
    if (!musicCustomList) { ytPlayer.loadPlaylist(shuffleArr(MUSIC_DEFAULT_VIDEOS)); return; }
    if (/^[A-Za-z0-9_-]{11}$/.test(musicCustomList)) { ytPlayer.loadPlaylist([musicCustomList]); ytPlayer.setLoop(true); return; }
    // 유튜브 자체 셔플은 약해서, 목록의 영상 ID를 받아 직접 섞은 순서로 재생합니다.
    if (ytPlayer.cuePlaylist) ytPlayer.cuePlaylist({ list: musicCustomList, listType: "playlist" });
    else ytPlayer.loadPlaylist({ list: musicCustomList, listType: "playlist" });
    let tries = 0;
    const iv = setInterval(() => {
      tries++;
      let ids = null;
      try { ids = ytPlayer.getPlaylist ? ytPlayer.getPlaylist() : null; } catch { /* 아직 준비 전 */ }
      if (ids && ids.length > 1) {
        clearInterval(iv);
        try { ytPlayer.loadPlaylist(shuffleArr(ids)); ytPlayer.setLoop(true); } catch { /* 무시 */ }
      } else if (tries >= 12) {
        clearInterval(iv);
        try {
          ytPlayer.loadPlaylist({ list: musicCustomList, listType: "playlist" });
          if (ytPlayer.setShuffle) ytPlayer.setShuffle(true);
        } catch { /* 무시 */ }
      }
    }, 300);
  } catch { /* 플레이어가 아직 준비 전이면 무시 */ }
}

function updateMusicUi() {
  const btn = $("#music-playpause");
  const now = $("#music-now");
  if (!ytPlayer || !ytPlayer.getPlayerState) { if (btn) btn.textContent = "▶"; return; }
  const st = ytPlayer.getPlayerState();
  if (btn) btn.textContent = st === 1 ? "⏸" : "▶";
  if (now) {
    const d = ytPlayer.getVideoData ? ytPlayer.getVideoData() : null;
    now.textContent = d && d.title ? "🎵 " + d.title : "🎵";
  }
}

async function startMusicAutoplay() {
  const panel = $("#music-panel");
  if (!panel) return;
  if (panel.style.left || panel.style.top) {
    const topY = parseFloat(panel.style.top);
    panel.style.left = Math.max(0, window.innerWidth - MUSIC_DOCK_PX) + "px";
    if (!isNaN(topY)) panel.style.top = Math.min(Math.max(0, topY), Math.max(0, window.innerHeight - MUSIC_DOCK_PX)) + "px";
    panel.style.right = "auto"; panel.style.bottom = "auto";
  }
  await toggleMusicPanel(true);
  setTimeout(() => {
    if (!ytPlayer || !ytPlayer.getPlayerState) return;
    if (ytPlayer.getPlayerState() === 1) return;
    const kick = () => {
      document.removeEventListener("pointerdown", kick);
      try { if (ytPlayer.getPlayerState() !== 1) ytPlayer.playVideo(); } catch { /* 무시 */ }
    };
    document.addEventListener("pointerdown", kick);
    setTimeout(() => document.removeEventListener("pointerdown", kick), 60000);
  }, 2500);
}

async function toggleMusicPanel(forceOpen) {
  const panel = $("#music-panel");
  if (!panel) return;
  const open = typeof forceOpen === "boolean" ? forceOpen : panel.hidden;
  if (!open) {
    panel.hidden = true;
    if (ytPlayer && ytPlayer.pauseVideo) { try { ytPlayer.pauseVideo(); } catch {} }
    updateMusicUi();
    return;
  }
  panel.hidden = false;
  if (!panel.style.left && !panel.style.top) {
    const menu = document.querySelector(".tile-menu");
    const topY = menu ? Math.round(menu.getBoundingClientRect().top) : 64;
    panel.style.top = Math.min(topY, Math.max(0, window.innerHeight - MUSIC_DOCK_PX)) + "px";
    panel.style.left = Math.max(0, window.innerWidth - MUSIC_DOCK_PX) + "px";
    panel.style.right = "auto"; panel.style.bottom = "auto";
  }
  applyMusicDock(panel);
  try {
    await loadYouTubeApi();
    if (!ytPlayer) {
      ytPlayer = new YT.Player("yt-player", {
        width: "200", height: "200",
        playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: () => { cueMusic(); updateMusicUi(); },
          onStateChange: () => updateMusicUi(),
        },
      });
    } else {
      if (ytPlayer.getPlayerState && ytPlayer.getPlayerState() !== 1) ytPlayer.playVideo();
      updateMusicUi();
    }
  } catch {
    const now = $("#music-now");
    if (now) now.textContent = "🎵 " + t("musicLoadFail");
  }
}

async function onMusicPlayPause() {
  const panel = $("#music-panel");
  if (!panel) return;
  if (panel.hidden) { await toggleMusicPanel(true); return; }
  if (!ytPlayer || !ytPlayer.getPlayerState) return;
  if (ytPlayer.getPlayerState() === 1) ytPlayer.pauseVideo(); else ytPlayer.playVideo();
  setTimeout(updateMusicUi, 300);
}

async function initMusic() {
  initMusicDrag();
  try { musicCustomList = await store.getSetting("music_playlist"); } catch { musicCustomList = null; }
  const pp = $("#music-playpause");
  if (pp) pp.addEventListener("click", () => onMusicPlayPause());
  const nx = $("#music-next");
  if (nx) nx.addEventListener("click", async () => {
    const panel = $("#music-panel");
    if (panel && panel.hidden) { await toggleMusicPanel(true); return; }
    if (ytPlayer && ytPlayer.nextVideo) ytPlayer.nextVideo();
  });
  const pv = $("#music-prev");
  if (pv) pv.addEventListener("click", async () => {
    const panel = $("#music-panel");
    if (panel && panel.hidden) { await toggleMusicPanel(true); return; }
    if (ytPlayer && ytPlayer.previousVideo) ytPlayer.previousVideo();
  });
  const close = $("#music-close");
  if (close) close.addEventListener("click", () => toggleMusicPanel(false));
  const form = $("#music-form");
  if (form) form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("#music-playlist-input");
    const msg = $("#music-msg");
    const raw = input ? input.value : "";
    if (!raw.trim()) { if (msg) msg.textContent = t("musicNeedLink"); return; }
    const id = parsePlaylistId(raw);
    if (!id) { if (msg) msg.textContent = t("musicBadLink"); return; }
    try {
      await store.setSetting("music_playlist", id);
      musicCustomList = id;
      if (msg) msg.textContent = t("musicSaved");
      if (ytPlayer) cueMusic();
    } catch { if (msg) msg.textContent = t("musicSaveFail"); }
  });
  const reset = $("#music-reset");
  if (reset) reset.addEventListener("click", async () => {
    const msg = $("#music-msg");
    const input = $("#music-playlist-input");
    try {
      await store.setSetting("music_playlist", null);
      musicCustomList = null;
      if (input) input.value = "";
      if (msg) msg.textContent = t("musicResetDone");
      if (ytPlayer) cueMusic();
    } catch { if (msg) msg.textContent = t("musicSaveFail"); }
  });
}

function fillMusicSettings() {
  const input = $("#music-playlist-input");
  if (input) input.value = musicCustomList ? `https://www.youtube.com/playlist?list=${musicCustomList}` : "";
}

/* 플레이어 창 끌어서 옮기기: 머리줄을 잡고 끌면 이동하고, 마지막 위치는 이 기기에 기억합니다. */
const MUSIC_DOCK_PX = 10;
function musicDockState(panel) {
  const r = panel.getBoundingClientRect();
  if (r.left >= window.innerWidth - MUSIC_DOCK_PX - 2) return "r";
  if (r.top >= window.innerHeight - MUSIC_DOCK_PX - 2) return "b";
  return "";
}
function applyMusicDock(panel) {
  const st = panel.hidden ? "" : musicDockState(panel);
  panel.classList.toggle("docked-r", st === "r");
  panel.classList.toggle("docked-b", st === "b");
  const grip = $("#music-grip");
  if (grip) { grip.hidden = !st; grip.textContent = ""; }
}
function initMusicDrag() {
  const panel = $("#music-panel");
  const head = panel ? panel.querySelector(".music-head") : null;
  if (!panel || !head) return;
  const grip = $("#music-grip");
  try {
    const saved = JSON.parse(localStorage.getItem("fd_music_pos2") || "null");
    if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
      const x = Math.min(Math.max(0, saved.x), Math.max(0, window.innerWidth - MUSIC_DOCK_PX));
      const y = Math.min(Math.max(0, saved.y), Math.max(0, window.innerHeight - MUSIC_DOCK_PX));
      panel.style.left = x + "px"; panel.style.top = y + "px";
      panel.style.right = "auto"; panel.style.bottom = "auto";
    }
  } catch { /* 저장값이 깨졌으면 기본 위치 */ }
  let drag = null;
  const startDrag = (e) => {
    if (e.target.closest("button") || e.target.closest("a")) return; // 닫기·로그인 버튼은 끌기로 취급하지 않음
    const r = panel.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, fromGrip: e.currentTarget === grip };
    panel.style.left = r.left + "px"; panel.style.top = r.top + "px";
    panel.style.right = "auto"; panel.style.bottom = "auto";
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const moveDrag = (e) => {
    if (!drag) return;
    const x = Math.min(Math.max(0, e.clientX - drag.dx), Math.max(0, window.innerWidth - MUSIC_DOCK_PX));
    const y = Math.min(Math.max(0, e.clientY - drag.dy), Math.max(0, window.innerHeight - MUSIC_DOCK_PX));
    panel.style.left = x + "px"; panel.style.top = y + "px";
  };
  const endDrag = (e) => {
    if (!drag) return;
    const wasGripTap = drag.fromGrip && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6;
    drag = null;
    const w = panel.offsetWidth, hgt = panel.offsetHeight;
    let x = parseFloat(panel.style.left) || 0, y = parseFloat(panel.style.top) || 0;
    if (wasGripTap) {
      if (panel.classList.contains("docked-r")) x = window.innerWidth - w;
      if (panel.classList.contains("docked-b")) y = window.innerHeight - hgt;
    } else {
      if (x > window.innerWidth - w / 2) x = window.innerWidth - MUSIC_DOCK_PX;
      if (y > window.innerHeight - hgt / 2) y = window.innerHeight - MUSIC_DOCK_PX;
    }
    panel.style.left = x + "px"; panel.style.top = y + "px";
    try { localStorage.setItem("fd_music_pos2", JSON.stringify({ x: Math.round(x), y: Math.round(y) })); } catch { /* 저장 실패는 무시 */ }
    applyMusicDock(panel);
  };
  head.addEventListener("pointerdown", startDrag);
  head.addEventListener("pointermove", moveDrag);
  head.addEventListener("pointerup", endDrag);
  head.addEventListener("pointercancel", endDrag);
  if (grip) {
    grip.addEventListener("pointerdown", startDrag);
    grip.addEventListener("pointermove", moveDrag);
    grip.addEventListener("pointerup", endDrag);
    grip.addEventListener("pointercancel", endDrag);
  }
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => boot().catch(err => {
    const b = $("#mode-banner"); if (b) { b.hidden = false; b.textContent = "Error: " + err.message; }
    console.error(err);
  }));
}

if (typeof module !== "undefined" && module.exports) {
  module.exports.DemoStore = DemoStore;
  module.exports.SupaStore = SupaStore;
  module.exports.forecastDays = forecastDays;
  module.exports.weatherText = weatherText;
  module.exports.isEvening = isEvening;
  module.exports.bestCombo = bestCombo;
  module.exports.looksLikeActivity = looksLikeActivity;
  module.exports.weatherAlert = weatherAlert;
  module.exports.weekdayMon1 = weekdayMon1;
  module.exports.daysSinceCount = daysSinceCount;
  module.exports.daysUntilAnniv = daysUntilAnniv;
  module.exports.todaysVerse = todaysVerse;
  module.exports.verseRefs = verseRefs;
  module.exports.parentBdayLine = parentBdayLine;
  module.exports.isTomorrowPreviewTime = isTomorrowPreviewTime;
  module.exports.airQualityAlert = airQualityAlert;
  module.exports.fmtTimerLeft = fmtTimerLeft;
  module.exports.isTimedTask = isTimedTask;
  module.exports.timerElapsed = timerElapsed;
  module.exports.checkLocked = checkLocked;
  module.exports.fmtTimeOfDay = fmtTimeOfDay;
  module.exports.timerReportText = timerReportText;
}
