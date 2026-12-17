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

/* 저녁 모드: 현지 시간 18:00~다음 날 07:00에는 어두운 테마 (html.evening 클래스).
   색만 CSS에서 바뀌고 레이아웃은 낮과 동일합니다. */
function isEvening(d) { const h = d.getHours(); return h >= 18 || h < 7; }
function applyEveningMode() {
  document.documentElement.classList.toggle("evening", isEvening(new Date()));
}

const I18N = {
  ko: {
    parentMode: "부모 모드", parentExit: "부모 모드 나가기", weatherSummary: "날씨 · 오늘 핵심", todayMenu: "오늘 저녁 메뉴",
    menuEmpty: "아직 오늘 저녁 메뉴가 없어요. 부모 모드에서 올려주세요.",
    todaySchedule: "오늘 일정",
    scheduleEmpty: "오늘은 일정이 없어요.",
    todayTasks: "오늘 할 일 · 공부",
    quickInput: "한 줄 입력", catMenu: "오늘 저녁 메뉴", catYerin: "예린 할 일", catIan: "예준 할 일",
    easy: "쉬움", normal: "보통", hard: "어려움", checkOnly: "체크만", pts: "점",
    inputPh: "한 줄로 입력하세요", inputPhMenu: "한 줄로 입력하세요 - 여러 메뉴는 쉼표로 나누어 주세요", post: "올리기", parentPanel: "부모 모드",
    pendingTitle: "승인 대기", pendingEmpty: "승인 대기가 없어요.",
    payoutTitle: "금요일 정산", bonus: "보너스", historyTitle: "최근 지급 기록",
    wallet: "Wallet · 지갑", cashValue: "Cash value · 현금 가치", weekEarned: "이번 주 적립", weekEarnedKid: "Earned this week · 이번 주 적립",
    approve: "승인", reject: "반려", payDone: "지급 완료로 기록",
    stateTodo: "To Do · 할 일", statePending: "Waiting for Mom or Dad's approval (tap to cancel)", stateDone: "Done ✓ · 완료", pendingCanceled: "Approval canceled", saveFailed: "저장에 실패했어요. 다시 눌러주세요.",
    checkAriaTodo: "다 했어요", checkAriaPending: "엄마·아빠 확인 취소", checkAriaDone: "완료",
    posted: "올렸어요!", needUnlock: "이 기기에서는 입력이 잠겨 있어요. (주소의 토큰 확인)",
    demoBanner: "데모 모드: 이 기기에만 저장됩니다. (Supabase 미설정)",
    pinPrompt: "부모 PIN을 입력하세요", pinWrong: "PIN이 틀렸어요.",
    summaryMenu: "Menu today: {n} · 오늘 저녁 메뉴", summaryTasks: "Tasks {done}/{total} done · 할 일 완료",
    summaryPending: "Waiting for Mom or Dad's approval: {n}",
    today: "오늘", tomorrow: "내일", daysLeft: "일 남음", daysAgo: "일 지남",
    noSchedule: "오늘은 일과표가 없어요.", balance: "잔고",
    edit: "편집", save: "저장", cancel: "취소",
    editTitlePh: "제목", editTimePh: "시간 (예: 3:30)", editPtsLabel: "점수",
    editAnytime: "오늘 항목의 ✎를 누르면 제목·시간·점수를 오늘만 바꿀 수 있어요.",
    descPending: "아이가 다 했다고 누른 항목이에요. 확인하고 승인하면 포인트가 쌓여요.",
    descPayout: "모인 포인트를 현금으로 바꿔주는 곳이에요. 10점 = $1, 100점이면 $12예요. 지급하고 나면 '지급 완료로 기록'을 눌러주세요.",
    descHistory: "현금으로 바꿔준 기록이에요.",
    descQuickInput: "오늘 저녁 메뉴나 오늘만 할 일을 한 줄로 올리는 곳이에요. 내일은 원래 일과표로 돌아가요.",
    menuMgmtTitle: "오늘 저녁 메뉴 관리",
    descMenuMgmt: "오늘 올린 메뉴를 지우는 곳이에요. 메뉴를 바꾸려면 여기서 지운 뒤, 위 한 줄 입력에서 새 메뉴를 올리세요.",
    menuMgmtEmpty: "오늘 등록된 메뉴가 없어요.", delMenu: "삭제",
    descAdj: "보너스를 주거나 잘못 쌓인 포인트를 바로잡는 곳이에요. 사유를 적으면 아이 화면에도 그대로 보여요.",
    descAdjHistory: "부모가 더하거나 뺀 내역이에요.",
    adjTitle: "부모 조정", adjHistoryTitle: "최근 조정 기록",
    schedMgmtTitle: "일과표 관리",
    descSchedMgmt: "요일별 기본 일과표를 고치는 곳이에요. 바꾼 내용은 내일부터 적용돼요. 오늘 일정은 항목의 ✎로 따로 바꿔주세요.",
    adjPlus: "보너스 +", adjMinus: "차감 −", adjReasonPh: "사유를 꼭 적어주세요",
    adjApply: "적용", adjEmpty: "조정 기록이 없어요.", adjLabel: "Parent adjustment · 부모 조정",
    adjNeedReason: "사유를 입력하세요.", adjNeedPoints: "점수를 입력하세요.",
    adjOverBalance: "잔액보다 많이 차감할 수 없어요.", adjApplied: "조정했어요!",
  },
  en: {
    parentMode: "Parent Mode", parentExit: "Exit Parent Mode", weatherSummary: "Weather · Today at a Glance", todayMenu: "Dinner Menu",
    menuEmpty: "No dinner menu yet today. Add it in Parent Mode.",
    todaySchedule: "Today's Schedule",
    scheduleEmpty: "No schedule today.",
    todayTasks: "Today's Tasks · Study",
    quickInput: "One-Line Input", catMenu: "Dinner Menu", catYerin: "Ye-rin's Task", catIan: "Ian's Task",
    easy: "Easy", normal: "Normal", hard: "Hard", checkOnly: "Check only", pts: "pts",
    inputPh: "Type one line", inputPhMenu: "Type one line - separate multiple dishes with commas", post: "Post", parentPanel: "Parent Mode",
    pendingTitle: "Waiting for Approval", pendingEmpty: "Nothing waiting.",
    payoutTitle: "Friday Payout", bonus: "bonus", historyTitle: "Recent Payouts",
    wallet: "Wallet · 지갑", cashValue: "Cash value · 현금 가치", weekEarned: "Earned this week", weekEarnedKid: "Earned this week · 이번 주 적립",
    approve: "Approve", reject: "Reject", payDone: "Record as Paid",
    stateTodo: "To Do · 할 일", statePending: "Waiting for Mom or Dad's approval (tap to cancel)", stateDone: "Done ✓ · 완료", pendingCanceled: "Approval canceled", saveFailed: "Save failed. Please tap again.",
    checkAriaTodo: "Mark done", checkAriaPending: "Cancel waiting", checkAriaDone: "Done",
    posted: "Posted!", needUnlock: "Input is locked on this device. (Check the link token.)",
    demoBanner: "Demo mode: saved on this device only. (Supabase not configured)",
    pinPrompt: "Enter parent PIN", pinWrong: "Wrong PIN.",
    summaryMenu: "Menu today: {n} · 오늘 저녁 메뉴", summaryTasks: "Tasks {done}/{total} done · 할 일 완료",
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
    menuMgmtEmpty: "No menu posted for today.", delMenu: "Delete",
    descAdj: "Give a bonus or fix points added by mistake. The reason you write shows on your child's screen too.",
    descAdjHistory: "Points parents added or took away.",
    adjTitle: "Parent Adjustment", adjHistoryTitle: "Recent Adjustments",
    schedMgmtTitle: "Schedule Manager",
    descSchedMgmt: "Edit the base weekday schedules here. Changes apply from tomorrow. For today's items, use the ✎ on each item instead.",
    adjPlus: "Bonus +", adjMinus: "Deduct −", adjReasonPh: "Reason (required)",
    adjApply: "Apply", adjEmpty: "No adjustments yet.", adjLabel: "Parent adjustment · 부모 조정",
    adjNeedReason: "Please enter a reason.", adjNeedPoints: "Please enter points.",
    adjOverBalance: "Cannot deduct more than the balance.", adjApplied: "Adjusted!",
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

if (typeof module !== "undefined" && module.exports) {
  module.exports = { pointsToCash, parseSeedSql, weekdayMon1, mondayOfWeekStr, ddayLabel, dateToStr, timeToMinutes };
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
      this.data = { schedules: [], menus: [], tasks: [], ledger: [], payouts: [], deadlines: [], adjustments: [], seq: 1 };
      this.data.schedules = (seedRows || []).map(r => ({ id: this.nextId(), ...r }));
      this.save();
    }
    if (!Array.isArray(this.data.adjustments)) { this.data.adjustments = []; this.save(); }
    // 일과표 항목에 id가 없으면 부여 (일과표 관리의 편집/삭제 식별용)
    if (this.data.schedules.some(s => s.id == null)) {
      for (const s of this.data.schedules) if (s.id == null) s.id = this.nextId();
      this.save();
    }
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
    const item = { id: this.nextId(), category: row.points > 0 ? "study" : "routine", sort: 0, ...row };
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
  async getTasks(dateStr) { return this.data.tasks.filter(t => t.date === dateStr); }
  async insertTasks(rows) {
    for (const r of rows) {
      if (!this.data.tasks.some(t => t.child === r.child && t.date === r.date && t.title === r.title)) {
        this.data.tasks.push({ id: this.nextId(), status: "todo", source: "schedule", time_label: "", ...r });
      }
    }
    this.save();
  }
  async addTask(row) {
    const task = { id: this.nextId(), status: "todo", source: "input", time_label: "", ...row };
    this.data.tasks.push(task); this.save(); return task;
  }
  async setTaskStatus(id, status) {
    const t = this.data.tasks.find(x => x.id === id); if (t) { t.status = status; this.save(); }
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
  async init() {}
  async getSchedules(weekday) {
    return this.req(`weekday_schedules?weekday=eq.${weekday}&order=sort.asc`);
  }
  // 일과표 관리: 추가/수정 시 같은 아이·요일 그룹의 sort를 시간순으로 재정렬합니다.
  async addSchedule(row) {
    const group = (await this.getSchedules(row.weekday)).filter(s => s.child === row.child);
    const item = { child: row.child, weekday: row.weekday, time_label: row.time_label, title: row.title, points: row.points, category: row.points > 0 ? "study" : "routine", sort: 0 };
    const ordered = [...group, item].sort((a, b) => timeToMinutes(a.time_label) - timeToMinutes(b.time_label) || (a.sort || 0) - (b.sort || 0));
    item.sort = ordered.indexOf(item) + 1;
    const out = await this.req("weekday_schedules", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(item) });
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
    const next = { title: fields.title, time_label: fields.time_label, points: fields.points, category: fields.points > 0 ? "study" : "routine" };
    await this.req(`weekday_schedules?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(next) });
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
  async getTasks(dateStr) { return this.req(`tasks?task_date=eq.${dateStr}&order=id.asc`); }
  async insertTasks(rows) {
    if (!rows.length) return;
    await this.req("tasks", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(rows.map(r => ({
        child: r.child, task_date: r.date, title: r.title, points: r.points,
        status: "todo", source: r.source || "schedule", time_label: r.time_label || "",
      }))),
    });
  }
  async addTask(row) {
    const out = await this.req("tasks", {
      method: "POST", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ child: row.child, task_date: row.date, title: row.title, points: row.points, status: "todo", source: "input", time_label: "" }),
    });
    return out && out[0];
  }
  async setTaskStatus(id, status) {
    await this.req(`tasks?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status }) });
  }
  async updateTask(id, fields) {
    await this.req(`tasks?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ title: fields.title, time_label: fields.time_label, points: fields.points }) });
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
let parentUnlocked = false;
try { parentUnlocked = sessionStorage.getItem("fd_parent") === "1"; } catch {}

function t(key) { return (I18N[lang] && I18N[lang][key]) || I18N.ko[key] || key; }
function todayInfo() {
  const now = nowInTZ(CFG.TIMEZONE);
  return { dateStr: dateToStr(now), weekday: weekdayMon1(now), now };
}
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
  if (!tasks.length && weekday <= 5) {
    const rows = [];
    for (const c of CHILDREN) {
      const sched = (await store.getSchedules(weekday)).filter(s => s.child === c.key);
      for (const s of sched) rows.push({ child: c.key, date: dateStr, title: s.title, points: s.points, time_label: s.time_label, source: "schedule" });
    }
    if (rows.length) { await store.insertTasks(rows); tasks = await store.getTasks(dateStr); }
  }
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
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${CFG.LAT}&longitude=${CFG.LON}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=${encodeURIComponent(CFG.TIMEZONE)}&temperature_unit=fahrenheit&forecast_days=5`;
    const r = await fetch(u); const j = await r.json();
    const code = j.current.weather_code;
    const desc = weatherText(code);
    body.innerHTML = `
      <div class="wx-now">
        <span class="wx-emoji">${desc.emoji}</span>
        <span class="wx-temp">${Math.round(j.current.temperature_2m)}<span class="wx-unit">°F</span></span>
        <span class="wx-meta"><span class="wx-desc">${desc.text}</span><br><span class="wx-hilo">최고 ${Math.round(j.daily.temperature_2m_max[0])}° · 최저 ${Math.round(j.daily.temperature_2m_min[0])}°</span></span>
      </div>`;
    if (fc) {
      fc.innerHTML = forecastDays(j).map((d, i) => `
        <div class="fc-cell${i === 0 ? " fc-today" : ""}">
          <div class="fc-label">${d.label} <span class="fc-date">${d.dateLabel}</span></div>
          <div class="fc-emoji">${d.emoji}</div>
          <div class="fc-temps">${d.max}°<span class="fc-lo">/${d.min}°</span></div>
        </div>`).join("");
    }
  } catch { body.textContent = "🌤️ —"; if (fc) fc.innerHTML = ""; }
}
/* 앞으로 5일 예보 셀 데이터 (순수 함수: API 응답 → 표시용 배열) */
function forecastDays(j) {
  const days = lang === "en" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["일", "월", "화", "수", "목", "금", "토"];
  const d = (j && j.daily) || {};
  const times = d.time || [];
  return times.slice(0, 5).map((timeStr, i) => {
    const [y, m, dd] = String(timeStr).split("-").map(Number);
    const dow = new Date(y, (m || 1) - 1, dd || 1).getDay();
    return {
      label: i === 0 ? (lang === "en" ? "Today" : "오늘") : days[dow],
      dateLabel: m && dd ? `${m}/${dd}` : "",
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
      const opts = [0, 1, 2, 3].map(p => `<option value="${p}" ${p === s.points ? "selected" : ""}>${p}${t("pts")}</option>`).join("");
      return `<form class="edit-form" data-sched-form="${s.id}">
          <input name="sf-title" type="text" value="${escapeHtml(s.title)}" placeholder="${t("editTitlePh")}" maxlength="80" autocomplete="off">
          <input name="sf-time" type="text" value="${escapeHtml(s.time_label || "")}" placeholder="${t("editTimePh")}" maxlength="20" autocomplete="off">
          <label class="edit-pts">${t("editPtsLabel")} <select name="sf-points">${opts}</select></label>
          <span class="edit-actions">
            <button class="btn btn-small btn-ok" type="submit">${t("save")}</button>
            <button class="btn btn-small" type="button" data-sched-cancel="1">${t("cancel")}</button>
          </span>
        </form>`;
    }
    return `<div class="sched-mgmt-row">
        <span class="time">${escapeHtml(s.time_label || "")}</span>
        <span class="title">${escapeHtml(s.title)}</span>
        <span class="pts-badge ${s.points ? "" : "zero"}">${s.points ? s.points + t("pts") : "✓"}</span>
        <span class="task-actions"><button type="button" class="btn btn-small" data-sched-edit="${s.id}" title="${t("edit")}">✎</button><button type="button" class="btn btn-small" data-sched-del="${s.id}" title="삭제">✕</button></span>
      </div>`;
  }).join("") : `<p class="empty">${t("scheduleEmpty")}</p>`;

  list.querySelectorAll("[data-sched-edit]").forEach(el => el.addEventListener("click", () => {
    editingSchedId = Number(el.dataset.schedEdit);
    renderSchedMgmt();
  }));
  list.querySelectorAll("[data-sched-del]").forEach(el => el.addEventListener("click", async () => {
    const id = Number(el.dataset.schedDel);
    if (editingSchedId === id) editingSchedId = null;
    await store.deleteSchedule(id); // 원본 일과표에서 삭제. 오늘 이미 만들어진 항목은 그대로.
    renderSchedMgmt();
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
    points = Math.min(3, Math.max(0, Math.round(points)));
    await store.updateSchedule(Number(f.dataset.schedForm), { title, time_label, points });
    editingSchedId = null;
    renderSchedMgmt();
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

async function renderAll() {
  const { dateStr, weekday } = todayInfo();
  const days = lang === "en" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["월", "화", "수", "목", "금", "토", "일"];
  $("#today-line").textContent = `${dateStr} (${days[weekday - 1]})`;

  const tasks = await ensureTodayTasks();
  const menus = await store.getMenus(dateStr);
  const bal = await balances();
  // 탭 처리가 재조회 없이 참조할 오늘 상태 캐시 (정합성은 이 renderAll과 주기 갱신이 담당)
  todayTasksCache = tasks;
  todayMenuCount = menus.length;

  // 메뉴 (각 행: 왼쪽 이름, 오른쪽 끝에 음식 사진. 사진은 Openverse에서 찾아 캐시)
  const menuList = $("#menu-list");
  menuList.innerHTML = menus.map(m => `<li class="menu-row"><span class="menu-name">🍽️ ${escapeHtml(m.text)}</span>${parentUnlocked ? `<button class="btn btn-small" data-del-menu="${m.id}" title="삭제">✕</button>` : ""}<span class="menu-photo" data-menu-photo="${m.id}"><span class="menu-photo-ph" aria-hidden="true">🍽️</span></span></li>`).join("");
  $("#menu-empty").hidden = menus.length > 0;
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
    return `<div class="wallet"><div class="wallet-name"><span>${childName(c.key)}</span></div><div class="wallet-lines"><div class="wallet-line1">${t("wallet")}: <b>${b.balance}</b>${t("pts")}</div>
      <div class="cash">${t("cashValue")} $${cash.total.toFixed(2)} · ${t("weekEarnedKid")} ${b.week}${t("pts")}</div>${b.lastAdj ? `
      <div class="cash adj-note">${t("adjLabel")} ${fmtAdjPoints(b.lastAdj.points)} · ${escapeHtml(b.lastAdj.reason)}</div>` : ""}</div></div>`;
  }).join("");

  // 오늘 항목 편집·삭제는 부모 모드에서 시각과 무관하게 언제든 가능합니다.
  const canEditToday = parentUnlocked;

  // 체크리스트
  $("#kids").innerHTML = CHILDREN.map(c => {
    const items = tasks.filter(x => x.child === c.key);
    const rows = items.map(x => {
      // 편집·삭제: 부모 모드 + 아직 시작 안 한(todo) 항목만. 일정·입력 항목 모두 오늘분만 대상.
      const editable = canEditToday && x.status === "todo";
      if (editingTaskId === x.id && editable) {
        const opts = [0, 1, 2, 3].map(p => `<option value="${p}" ${p === x.points ? "selected" : ""}>${p}${t("pts")}</option>`).join("");
        return `<form class="edit-form" data-edit-form="${x.id}">
          <input name="ef-title" type="text" value="${escapeHtml(x.title)}" placeholder="${t("editTitlePh")}" maxlength="80" autocomplete="off">
          <input name="ef-time" type="text" value="${escapeHtml(x.time_label || "")}" placeholder="${t("editTimePh")}" maxlength="20" autocomplete="off">
          <label class="edit-pts">${t("editPtsLabel")} <select name="ef-points">${opts}</select></label>
          <span class="edit-actions">
            <button class="btn btn-small btn-ok" type="submit">${t("save")}</button>
            <button class="btn btn-small" type="button" data-edit-cancel="1">${t("cancel")}</button>
          </span>
        </form>`;
      }
      const state = x.status === "pending" ? t("statePending") : x.status === "done" ? t("stateDone") : t("stateTodo");
      // 상태 변경은 오른쪽 끝 원형 체크 버튼으로만 (바 본문을 눌러도 바뀌지 않음: 스크롤 중 실수 방지)
      const checkAria = x.status === "pending" ? t("checkAriaPending") : x.status === "done" ? t("checkAriaDone") : t("checkAriaTodo");
      return `<div class="task-row"><div class="task ${x.status === "pending" ? "is-pending" : ""} ${x.status === "done" ? "is-done" : ""}">
        <span class="time">${escapeHtml(x.time_label || "")}</span>
        <span class="title">${escapeHtml(x.title)}</span>
        <span class="state">${state}</span>
        <span class="pts-badge ${x.points ? "" : "zero"}">${x.points ? x.points + t("pts") : "✓"}</span>
        <button type="button" class="task-check${taskTapBusy.has(x.id) ? " is-busy" : ""}" data-check="${x.id}" aria-label="${checkAria}" ${x.status === "done" ? "disabled" : ""}>${x.status === "done" ? "✓" : x.status === "pending" ? CLOCK_SVG : ""}</button>
      </div>${editable ? `<span class="task-actions"><button type="button" class="btn btn-small" data-edit-task="${x.id}" title="${t("edit")}">✎</button><button type="button" class="btn btn-small" data-del-task="${x.id}" title="삭제">✕</button></span>` : ""}</div>`;
    }).join("");
    return `<div class="kid-col">${rows || `<p class="empty">${t("noSchedule")}</p>`}</div>`;
  }).join("");

  syncParentBtn();

  // 부모 패널의 일정 변경 안내 (마감 없음: 언제든 변경 가능)
  const anytimeNote = $("#edit-anytime-note");
  if (anytimeNote) {
    anytimeNote.hidden = !parentUnlocked;
    if (parentUnlocked) anytimeNote.textContent = "✏️ " + t("editAnytime");
  }

  // 핵심 요약
  const pending = tasks.filter(x => x.status === "pending");
  renderSummary(tasks, menus.length);

  // 부모 패널
  $("#pending-list").innerHTML = pending.map(x => {
    const c = CHILDREN.find(v => v.key === x.child);
    return `<li class="pending-row"><span>${childName(x.child)} · ${escapeHtml(x.title)} (${x.points}${t("pts")})</span><span class="spacer"></span>
      <button class="btn btn-small btn-ok" data-approve="${x.id}">${t("approve")}</button>
      <button class="btn btn-small" data-reject="${x.id}">${t("reject")}</button></li>`;
  }).join("");
  $("#pending-empty").hidden = pending.length > 0;

  $("#payout-body").innerHTML = CHILDREN.map(c => {
    const b = bal[c.key]; const cash = pointsToCash(b.balance);
    return `<div class="payout-card">${childName(c.key)} — ${t("balance")} <b>${b.balance}</b>${t("pts")} = <b>$${cash.total.toFixed(2)}</b>
      ${cash.bonus ? `<span class="weather-sub">(incl. $${cash.bonus.toFixed(2)} ${t("bonus")})</span>` : ""}
      <div class="cash weather-sub">${t("weekEarned")}: ${b.week}${t("pts")}</div>
      <button class="btn btn-primary btn-small" data-payout="${c.key}" ${parentUnlocked && b.balance > 0 ? "" : "disabled"}>${t("payDone")}</button></div>`;
  }).join("");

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

  await renderSchedMgmt();

  document.querySelectorAll("[data-check]").forEach(el => el.addEventListener("click", () => onTaskTap(Number(el.dataset.check))));
  document.querySelectorAll("[data-approve]").forEach(el => el.addEventListener("click", () => onApprove(Number(el.dataset.approve))));
  document.querySelectorAll("[data-reject]").forEach(el => el.addEventListener("click", () => onReject(Number(el.dataset.reject))));
  document.querySelectorAll("[data-payout]").forEach(el => el.addEventListener("click", () => onPayout(el.dataset.payout)));
  document.querySelectorAll("[data-del-menu]").forEach(el => el.addEventListener("click", async () => { await store.deleteMenu(Number(el.dataset.delMenu)); renderAll(); }));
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

/* ---------- 동작 ---------- */
// 탭 낙관적 업데이트용 상태: 오늘 항목 캐시와 항목별 저장 중 잠금
const taskTapBusy = new Set();
let todayTasksCache = [];
let todayMenuCount = 0;

// 핵심 요약 줄만 다시 그립니다 (낙관적 업데이트에서 전체 재렌더 없이 반영).
function renderSummary(tasks, menuCount) {
  const doneCount = tasks.filter(x => x.status === "done").length;
  const pendingCount = tasks.filter(x => x.status === "pending").length;
  const sums = [];
  sums.push(t("summaryMenu").replace("{n}", menuCount));
  if (tasks.length) sums.push(t("summaryTasks").replace("{done}", doneCount).replace("{total}", tasks.length));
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
  btn.setAttribute("aria-label", task.status === "pending" ? t("checkAriaPending") : task.status === "done" ? t("checkAriaDone") : t("checkAriaTodo"));
  btn.disabled = task.status === "done";
  btn.classList.toggle("is-busy", !!busy);
}

async function onTaskTap(id) {
  if (!writeAllowed()) { flash($("#input-msg"), t("needUnlock")); return; }
  if (taskTapBusy.has(id)) return; // 이 항목 저장 중: 연속 탭 무시 (토글 되돌아감 방지)
  const task = todayTasksCache.find(x => x.id === id); // 매 탭마다 getTasks 재조회하지 않고 캐시로 판단
  if (!task || task.status === "done") return;
  const prev = task.status;
  // 공부: todo → 승인 대기 / 루틴: todo → 완료 / 승인 대기 → 취소(todo). 포인트는 승인 때만 적립되므로 취소는 상태만 되돌립니다.
  const next = prev === "pending" ? "todo" : task.points > 0 ? "pending" : "done";
  taskTapBusy.add(id);
  task.status = next;         // 로컬 상태 먼저 반영
  paintTaskRow(task, true);   // 화면(버튼·문구) 즉시 반영 + 처리 중 표시
  renderSummary(todayTasksCache, todayMenuCount);
  try {
    await store.setTaskStatus(id, next); // 저장은 뒤에서
    taskTapBusy.delete(id);
    if (prev === "pending" && next === "todo") { const tm = $("#task-msg"); if (tm) flash(tm, t("pendingCanceled")); }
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
  const tasks = await store.getTasks(dateStr);
  const task = tasks.find(x => x.id === id);
  if (!task || task.status !== "pending") return;
  await store.setTaskStatus(id, "done");
  if (task.points > 0) await store.addLedger(task.child, task.id, task.points, dateStr);
  renderAll();
}
async function onReject(id) {
  if (!parentUnlocked) return;
  await store.setTaskStatus(id, "todo");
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
  points = Math.min(3, Math.max(0, Math.round(points)));
  await store.updateTask(id, { title, time_label, points }); // 오늘분만 갱신
  editingTaskId = null;
  renderAll();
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

function syncParentBtn() {
  const btn = $("#parent-btn");
  if (!btn) return;
  btn.innerHTML = parentUnlocked
    ? `🔓 <span>${t("parentExit")}</span>`
    : `🔒 <span>${t("parentMode")}</span>`;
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
    $("#parent-panel").hidden = false; syncParentBtn(); renderAll();
  });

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
    if (!writeAllowed()) { flash($("#input-msg"), t("needUnlock")); return; }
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
    points = Math.min(3, Math.max(0, Math.round(points)));
    if (schedWeekday == null) schedWeekday = todayInfo().weekday;
    await store.addSchedule({ child: schedChild, weekday: schedWeekday, title, time_label, points });
    titleEl.value = ""; timeEl.value = "";
    renderSchedMgmt();
  });
}

async function boot() {
  applyEveningMode();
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
  await renderWeather();
  await renderAll();
  // 편집 폼이 열려 있는 동안은 자동 새로고침으로 폼이 날아가지 않게 합니다.
  setInterval(() => { renderWeather(); if (editingTaskId == null) renderAll(); }, 5 * 60 * 1000);
  // 저녁 모드 경계(18:00/07:00)를 새로고침 없이 넘기도록 1분마다 확인하고,
  // 화면이 다시 보일 때도(키오스크 절전 복귀 등) 즉시 다시 맞춥니다.
  setInterval(applyEveningMode, 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) applyEveningMode(); });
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
}
