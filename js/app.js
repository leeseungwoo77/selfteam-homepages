import {
  auth, db, onAuthStateChanged, signOut,
  collection, doc, addDoc, setDoc, updateDoc, deleteDoc,
  getDoc, getDocs, query, where, orderBy, serverTimestamp,
  storage, ref, uploadBytes, getDownloadURL, deleteObject
} from "./firebase-init.js";
import { renderDeepMetric } from "./deep-metric.js";
import { renderFocusingMeeting } from "./focusing-meeting.js";
import { renderVacationChecklist } from "./vacation-checklist.js";

/* ===================== 섹션(메뉴) 정의 =====================
   collectionName : Firestore 컬렉션 이름
   scope           : 'team'(팀 전체 공용) | 'branch'(지점별 데이터)
   writable        : 'leader'(팀장만 작성/수정) | 'all'(전원 작성/수정)
                      | 'leader-and-branch'(팀장은 전체, 팀원은 자기 지점만)
   fields          : 입력 폼 구성
   columns         : 목록 표에 보여줄 필드 (없으면 fields 앞 3개 사용)
=========================================================== */
const SECTIONS = [
  { key:"schedule", label:"팀장 일정", group:"일정·미팅", color:"green",
    collectionName:"scheduleEntries", scope:"team", writable:"leader",
    desc:"팀장 일정을 월 단위로 직접 입력하고 관리합니다.",
    isMonthlySchedule:true },

  { key:"teamMeeting", label:"팀 회의 일지", group:"일정·미팅", color:"green",
    collectionName:"teamMeetings", scope:"team", writable:"all",
    desc:"팀 전체 회의 내용을 기록합니다.",
    cardView:true, headerFields:["title","date","attendees"],
    extraLink:{ label:"회의록 원본 열기", url:"https://docs.google.com/presentation/d/1xrRu5zRNooseQG-fHA4D8v6SDc1eEsDmMgc7e2pDhUs/edit" },
    fields:[
      { key:"title", label:"제목", type:"text" },
      { key:"date", label:"날짜", type:"date" },
      { key:"attendees", label:"참석자", type:"text" },
      { key:"agenda", label:"안건", type:"richtext", tall:true },
      { key:"followUp", label:"후속조치", type:"richtext" },
      { key:"images", label:"회의 슬라이드 이미지", type:"imageUpload" }
    ], columns:["date","attendees","agenda"] },

  { key:"directorMeeting", label:"지점 원장 미팅 일지", group:"일정·미팅", color:"green",
    collectionName:"directorMeetings", scope:"branch", writable:"leader",
    desc:"지점 원장님과의 미팅 내용을 기록합니다. (팀장만 열람 가능)",
    leaderOnly:true, isMeetingGrid:true, headerFields:["title","date","branchName","director"],
    fields:[
      { key:"title", label:"제목", type:"text" },
      { key:"date", label:"날짜", type:"date" },
      { key:"branchId", label:"지점", type:"branchSelect" },
      { key:"director", label:"원장 이름", type:"text" },
      { key:"content", label:"미팅 내용", type:"richtext" },
      { key:"followUp", label:"후속조치", type:"textarea" },
      { key:"images", label:"첨부파일 (이미지·PDF·PPT)", type:"imageUpload" }
    ], columns:["date","branchName","director"] },

  { key:"memberMeeting", label:"지점 팀원 개별 미팅 일지", group:"일정·미팅", color:"green",
    collectionName:"memberMeetings", scope:"branch", writable:"leader-and-branch",
    desc:"지점 팀원별로 미팅 내용을 이어서 기록합니다. (지점마다 팀원 수가 달라 팀원 단위로 모아 보여줍니다)",
    isMemberLog:true, hasBranchSubmenu:true, headerFields:["date","branchName","memberName"],
    fields:[
      { key:"date", label:"날짜", type:"date" },
      { key:"branchId", label:"지점", type:"branchSelect" },
      { key:"memberName", label:"팀원 이름", type:"text" },
      { key:"content", label:"미팅 내용", type:"textarea" },
      { key:"followUp", label:"후속조치", type:"textarea" },
      { key:"images", label:"첨부파일 (이미지·PDF·PPT)", type:"imageUpload" }
    ], columns:["date","branchName","memberName"] },

  { key:"yearTip", label:"연간 운영 · 월별 원장 TIP", group:"일정·미팅", color:"green",
    desc:"연간 운영 일정(휴무일·시험기간·행사)과 달마다 챙겨야 할 일을 한 화면에서 봅니다. (원장님도 열람 가능, 수정은 팀장만)",
    isYearTip:true },

  { key:"performance", label:"지점 성과 지표", group:"성과·전략", color:"blue",
    desc:"고객지표 · 경영지표 등 평가지표를 그대로 보여줍니다.",
    isEvalSheet:true },

  { key:"deepMetric", label:"지점·구성원 지표분석", group:"성과·전략", color:"blue",
    desc:"고객지표(지점 전체 흐름·전년 대비)와 등록현황(구성원별 흐름·매니저 평균 대비)을 함께 봅니다. 매일 06시 자동 갱신.",
    isDeepMetric:true },

  { key:"focusingMeeting", label:"월간 지표·포커싱 미팅", group:"성과·전략", color:"blue",
    desc:"지난달 지표를 해석하고, 포커싱을 세우고 점검합니다. 지점·구성원 지표분석의 숫자를 그대로 가져와 기록합니다.",
    isFocusingMeeting:true },

  { key:"notice", label:"팀 공지사항", group:"소통·협업", color:"magenta",
    collectionName:"notices", scope:"team", writable:"leader",
    desc:"팀 전체 공지사항입니다.",
    cardView:true, headerFields:["title","important"],
    fields:[
      { key:"title", label:"제목", type:"text" },
      { key:"important", label:"중요 공지", type:"importanceSelect" },
      { key:"content", label:"내용", type:"textarea" },
      { key:"images", label:"첨부파일 (이미지·PDF·PPT)", type:"imageUpload" }
    ], columns:["title","important"] },

  { key:"operation", label:"지점 운영 자료", group:"자료실", color:"neutral",
    desc:"지점별 자료 링크를 한눈에 모아 봅니다. (지점 × 양식 표)",
    isOpsGrid:true },

  { key:"leadership", label:"리더십 자료", group:"자료실", color:"neutral",
    collectionName:"leadership", scope:"team", writable:"leader",
    desc:"리더십 관련 자료입니다.",
    cardView:true, headerFields:["title"],
    fields:[
      { key:"title", label:"제목", type:"text" },
      { key:"content", label:"내용", type:"textarea" },
      { key:"fileLink", label:"첨부 링크(URL)", type:"link" },
      { key:"images", label:"첨부파일 (이미지·PDF·PPT)", type:"imageUpload" }
    ], columns:["title"] },

  { key:"study", label:"팀 스터디 자료", group:"자료실", color:"neutral",
    collectionName:"study", scope:"team", writable:"all",
    desc:"팀 스터디 자료를 함께 공유합니다.",
    cardView:true, headerFields:["title"],
    fields:[
      { key:"title", label:"제목", type:"text" },
      { key:"content", label:"내용", type:"textarea" },
      { key:"fileLink", label:"첨부 링크(URL)", type:"link" },
      { key:"images", label:"첨부파일 (이미지·PDF·PPT)", type:"imageUpload" }
    ], columns:["title"] },

  { key:"roster", label:"지점 인적 구성", group:"자료실", color:"neutral",
    desc:"지점별 인력 이동 현황(잔류/신규입사/이동/퇴사)을 색깔 그대로 보여줍니다.",
    isRosterGrid:true }
];
const GROUP_ORDER = ["일정·미팅", "성과·전략", "소통·협업", "자료실"];
const COLOR_HEX = { blue:"var(--blue-bright)", green:"var(--green-bright)", magenta:"var(--magenta-bright)", neutral:"#9CA88F" };

/* ===================== 팀장 일정 - 구글 시트 연동 (OAuth) =====================
   회사 도메인으로만 공유된 시트라, 사용자가 직접 구글 로그인(OAuth)해서
   Sheets API로 읽어옵니다. 시트 하나(연도별 탭)에 그 해의 모든 날짜가
   열로 쭉 이어져 있고, 1행의 "MM. DD(요일)" 텍스트에서 월을 읽어 필터링합니다.
=========================================================== */
const GOOGLE_CLIENT_ID = "708745145673-j0ljnhqsl7gg0djq5p9j7uop040thqbe.apps.googleusercontent.com";
const GOOGLE_SCOPES = "https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/drive.readonly";
const LOCATION_COLORS = {
  "에듀": "#E03C3C", "에듀본사": "#E03C3C", "상상": "#F5A623", "진학": "#2979FF",
  "돈암": "#00C853", "행당": "#D3339C", "별내": "#FFD600", "다산": "#8E1E1E"
};
// 배경색이 밝아서 흰 글씨는 잘 안 보이는 지점은 검정 글씨로 표시합니다.
const LOCATION_TEXT_COLORS = {
  "별내": "#000000"
};
function matchLocationColor(str) {
  if (LOCATION_COLORS[str]) return LOCATION_COLORS[str];
  for (const key of Object.keys(LOCATION_COLORS)) {
    if (str.includes(key)) return LOCATION_COLORS[key];
  }
  return null;
}
function matchLocationTextColor(str) {
  if (LOCATION_TEXT_COLORS[str]) return LOCATION_TEXT_COLORS[str];
  for (const key of Object.keys(LOCATION_TEXT_COLORS)) {
    if (str.includes(key)) return LOCATION_TEXT_COLORS[key];
  }
  return null;
}

let googleTokenClient = null;
let googleAccessToken = null;

function ensureGoogleTokenClient() {
  if (googleTokenClient || !window.google) return;
  googleTokenClient = google.accounts.oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID,
    scope: GOOGLE_SCOPES,
    callback: () => {} // requestGoogleAuth 안에서 그때그때 덮어씀
  });
}

function requestGoogleAuth() {
  return new Promise((resolve, reject) => {
    ensureGoogleTokenClient();
    if (!googleTokenClient) { reject(new Error("구글 로그인 모듈을 아직 불러오지 못했습니다. 잠시 후 다시 시도해주세요.")); return; }
    googleTokenClient.callback = (resp) => {
      if (resp.error) { reject(new Error("구글 인증에 실패했습니다: " + resp.error)); return; }
      googleAccessToken = resp.access_token;
      resolve(googleAccessToken);
    };
    googleTokenClient.requestAccessToken({ prompt: googleAccessToken ? "" : "consent" });
  });
}

async function fetchSheetValues(spreadsheetId, sheetName) {
  if (!googleAccessToken) await requestGoogleAuth();
  const range = encodeURIComponent(`${sheetName}!A1:ZZ3000`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`;
  let res = await fetch(url, { headers: { Authorization: `Bearer ${googleAccessToken}` } });
  if (res.status === 401) {
    googleAccessToken = null;
    await requestGoogleAuth();
    res = await fetch(url, { headers: { Authorization: `Bearer ${googleAccessToken}` } });
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message || `시트를 불러오지 못했습니다 (${res.status})`);
  }
  const data = await res.json();
  return data.values || [];
}

/* ===================== 팀장 일정 - 홈페이지에서 직접 입력 (월 단위, 30분 단위 시간표) ===================== */
function pad2(n) { return String(n).padStart(2, "0"); }
function ymd(y, m, d) { return `${y}-${pad2(m)}-${pad2(d)}`; }
function daysInMonth(y, m) { return new Date(y, m, 0).getDate(); }
function weekdayLabel(y, m, d) {
  return ["일","월","화","수","목","금","토"][new Date(y, m - 1, d).getDay()];
}
function generateTimeSlots() {
  const slots = [];
  for (let h = 10; h < 22; h++) { slots.push(`${pad2(h)}:00`); slots.push(`${pad2(h)}:30`); }
  return slots; // 10:00 ~ 21:30, 30분 단위
}
const SCHEDULE_TIME_SLOTS = generateTimeSlots();
const SCHEDULE_NOTE_ROWS = ["에듀본사", "상상", "진학", "돈암", "행당", "별내", "다산"];
const SCHEDULE_ROW_ORDER = ["location", ...SCHEDULE_NOTE_ROWS.map(l => "note_" + l), ...SCHEDULE_TIME_SLOTS.map(s => "time_" + s)];

const scheduleViewState = { year: new Date().getFullYear(), month: new Date().getMonth() + 1 };

function scheduleRowKey(kind) { return kind; } // "location" | "note_에듀본사" | "time_10:00" 등

const SCHEDULE_KEYWORD_RULES = [
  { word: "연차", bg: "#000000", color: "#fff" },
  { word: "반차", bg: "#E5E5E5", color: "#000" },
  { word: "식사", bg: "#BFBFBF", color: "#000" },
  { word: "생일", bg: "#8E44AD", color: "#fff" },
  { word: "이동", bg: "#F0E4C8", color: "#000" },
  { word: "휴무", bg: "#FFFFFF", color: "#E03C3C" },
  { word: "코칭", bg: "#00897B", color: "#fff" },
  { word: "스터디", bg: "#9B59B6", color: "#fff" }
];
// "회의"/"미팅"은 지점명보다 우선순위가 낮습니다. (예: "행당 팀원 미팅" → 행당 고유색이 먼저 적용되어야 함)
const SCHEDULE_MEETING_RULE = { words: ["회의", "미팅"], bg: "#E8938C", color: "#fff" };
function computeScheduleCellStyle(text, explicitColor, explicitTextColor) {
  // 지점명이나 "연차/반차/식사" 같은 키워드가 글자에 들어있으면, 예전에 지정해둔(또는 붙여넣기로 딸려온)
  // 수동 색상이 남아있어도 자동 서식이 항상 우선 적용되도록 합니다.
  // 우선순위: ① 위 키워드들 → ② 지점명(돈암/행당/별내/다산/진학 등) → ③ "회의"/"미팅" → ④ 수동 지정 색상.
  if (text) {
    for (const rule of SCHEDULE_KEYWORD_RULES) {
      if (text.includes(rule.word)) return { bg: rule.bg, color: rule.color };
    }
    const autoBg = matchLocationColor(text);
    if (autoBg) {
      const autoTextColor = matchLocationTextColor(text);
      return { bg: autoBg, color: autoTextColor || "#fff" };
    }
    if (SCHEDULE_MEETING_RULE.words.some(w => text.includes(w))) {
      return { bg: SCHEDULE_MEETING_RULE.bg, color: SCHEDULE_MEETING_RULE.color };
    }
  }
  if (explicitColor || explicitTextColor) {
    return { bg: explicitColor || null, color: explicitTextColor || (explicitColor ? "#fff" : "inherit") };
  }
  return { bg: null, color: "inherit" };
}

function findAdjacentCell(input, direction) {
  const td = input.closest("td");
  if (!td) return null;
  const tr = td.parentElement;
  const colIndex = td.cellIndex;
  let targetTd = null;
  if (direction === "up" || direction === "down") {
    const targetRow = direction === "up" ? tr.previousElementSibling : tr.nextElementSibling;
    if (!targetRow) return null;
    targetTd = targetRow.cells[colIndex];
  } else {
    targetTd = direction === "left" ? td.previousElementSibling : td.nextElementSibling;
  }
  return targetTd ? targetTd.querySelector(".sched-cell") : null;
}

async function renderMonthlySchedule(section) {
  const main = document.getElementById("mainContent");
  const canEdit = canWriteSection(section);
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}${canEdit ? " · 칸을 클릭해서 바로 입력하고, 다른 곳을 클릭하면 저장돼요. 마우스로 드래그하면 여러 칸을 한 번에 선택할 수 있어요." : ""}</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button class="icon-btn" id="prevMonthBtn" style="font-size:18px;">‹</button>
        <span id="monthLabel" style="font-weight:800;font-size:15px;min-width:110px;text-align:center;"></span>
        <button class="icon-btn" id="nextMonthBtn" style="font-size:18px;">›</button>
        <button class="btn small secondary" id="scheduleExportBtn" type="button">⬇ 엑셀로 다운로드</button>
      </div>
    </div>
    ${canEdit ? `<div class="card" style="padding:12px 20px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;">
      <span style="font-size:12px;font-weight:700;color:var(--text-muted);">선택한 칸 서식:</span>
      <label style="display:flex;align-items:center;gap:6px;font-size:12px;">배경색 <input type="color" id="cellBgPicker" value="#ffffff"></label>
      <label style="display:flex;align-items:center;gap:6px;font-size:12px;">글자색 <input type="color" id="cellTextPicker" value="#000000"></label>
      <button class="btn small secondary" id="cellClearFormatBtn" type="button">자동 서식으로 되돌리기</button>
      <span id="activeCellHint" style="font-size:11px;color:var(--text-muted);">먼저 표에서 칸을 클릭하거나 드래그해서 선택한 뒤 색을 골라주세요.</span>
    </div>` : ""}
    <div id="scheduleTopScroll" style="overflow-x:auto;overflow-y:hidden;height:16px;margin-bottom:4px;"><div id="scheduleTopScrollInner" style="height:1px;"></div></div>
    <div class="card" id="scheduleScrollCard" style="overflow:auto;max-height:calc(100vh - 190px);"><div id="scheduleCalendar">불러오는 중...</div></div>`;

  document.getElementById("prevMonthBtn").onclick = () => {
    scheduleViewState.month--;
    if (scheduleViewState.month < 1) { scheduleViewState.month = 12; scheduleViewState.year--; }
    renderMonthlySchedule(section);
  };
  document.getElementById("nextMonthBtn").onclick = () => {
    scheduleViewState.month++;
    if (scheduleViewState.month > 12) { scheduleViewState.month = 1; scheduleViewState.year++; }
    renderMonthlySchedule(section);
  };
  document.getElementById("monthLabel").textContent = `${scheduleViewState.year}년 ${scheduleViewState.month}월`;

  const { year, month } = scheduleViewState;
  const start = ymd(year, month, 1);
  const end = ymd(year, month, daysInMonth(year, month));
  const q = query(collection(db, "scheduleEntries"), where("date", ">=", start), where("date", "<=", end));
  const snap = await getDocs(q);
  const byDate = {};
  snap.docs.forEach(d => { byDate[d.id] = d.data(); });

  const nDays = daysInMonth(year, month);
  const dates = [];
  for (let d = 1; d <= nDays; d++) dates.push(d);

  const cellBase = "white-space:normal;word-break:keep-all;overflow-wrap:break-word;min-width:80px;max-width:160px;text-align:center;border-right:1px solid var(--border);";
  const leftLabelStyle = "position:sticky;left:0;background:#fff;z-index:5;white-space:nowrap;font-weight:700;padding:5px 8px;border-right:1px solid var(--border);text-align:center;";
  const rightLabelStyle = "position:sticky;right:0;background:#fff;z-index:5;white-space:normal;word-break:keep-all;font-weight:700;padding:5px 4px;border-left:1px solid var(--border);box-sizing:border-box;text-align:center;line-height:1.2;";

  function getCellValue(dateStr, rowKey) {
    const entry = byDate[dateStr];
    const raw = entry && entry.cells && entry.cells[rowKey];
    if (!raw) return { text: "", color: null, textColor: null };
    if (typeof raw === "string") return { text: raw, color: null, textColor: null }; // 예전 방식(문자열만 저장) 호환
    return { text: raw.text || "", color: raw.color || null, textColor: raw.textColor || null };
  }

  function cellHtml(dateStr, rowKey, extraStyle) {
    const cell = getCellValue(dateStr, rowKey);
    const { bg, color } = computeScheduleCellStyle(cell.text, cell.color, cell.textColor);
    const bgStyle = bg ? `background:${bg};color:${color};font-weight:700;` : "";
    const extra = extraStyle || "";
    if (canEdit) {
      return `<td style="${cellBase}${bgStyle}${extra}padding:0;border-radius:4px;">
        <input type="text" class="sched-cell" data-date="${dateStr}" data-row="${rowKey}" value="${escapeHtml(cell.text)}"
          style="display:block;width:100%;max-width:100%;box-sizing:border-box;border:none;background:transparent;color:inherit;font-weight:inherit;text-align:center;outline:none;font-family:inherit;font-size:inherit;"></td>`;
    }
    return `<td style="${cellBase}${bgStyle}${extra}padding:5px 10px;border-radius:4px;">${escapeHtml(cell.text)}</td>`;
  }

  document.getElementById("scheduleExportBtn").onclick = () => exportScheduleToExcel(year, month, dates, getCellValue);

  let html = `<table class="table-compact" style="width:max-content;border-collapse:separate;border-spacing:0;table-layout:fixed;">
    <colgroup>
      <col style="width:90px;">
      ${dates.map(() => `<col style="width:100px;">`).join("")}
    </colgroup>
    <thead>
    <tr>
      <th style="position:sticky;left:0;top:0;background:#F4FAEF;z-index:6;border-right:1px solid var(--border);">날짜</th>
      ${dates.map(d => {
        const wd = weekdayLabel(year, month, d);
        const wdColor = wd === "토" ? "var(--blue-deep)" : wd === "일" ? "var(--danger)" : "var(--text-main)";
        return `<th data-date="${ymd(year, month, d)}" style="position:sticky;top:0;background:#F4FAEF;z-index:4;color:${wdColor};border-right:1px solid var(--border);">${month}.${pad2(d)}(${wd})</th>`;
      }).join("")}
    </tr>
  </thead><tbody>`;

  // 근무장소 행
  html += `<tr><td style="${leftLabelStyle}">근무장소</td>`;
  dates.forEach(d => { html += cellHtml(ymd(year, month, d), "location"); });
  html += `</tr>`;

  // 지점별 특이사항 행
  SCHEDULE_NOTE_ROWS.forEach(rowLabel => {
    const rowColor = LOCATION_COLORS[rowLabel] || "#9CA88F";
    const rowTextColor = LOCATION_TEXT_COLORS[rowLabel] || "#fff";
    html += `<tr><td style="${leftLabelStyle}background:${rowColor};color:${rowTextColor};">${escapeHtml(rowLabel)}</td>`;
    dates.forEach(d => { html += cellHtml(ymd(year, month, d), "note_" + rowLabel); });
    html += `</tr>`;
  });

  // 30분 단위 시간표 행
  SCHEDULE_TIME_SLOTS.forEach((slot, si) => {
    const dividerStyle = si === 0 ? "border-top:3px solid var(--text-main);" : "";
    html += `<tr><td style="${leftLabelStyle}${dividerStyle}">${slot}</td>`;
    dates.forEach(d => { html += cellHtml(ymd(year, month, d), "time_" + slot, dividerStyle); });
    html += `</tr>`;
  });

  html += `</tbody></table>`;
  document.getElementById("scheduleCalendar").innerHTML = html;

  // 표가 옆으로 길어서 스크롤바가 화면 맨 아래에만 있으면 찾기 불편하니, 표 위에도 스크롤바를 하나 더 만들어서 서로 맞물려 움직이게 합니다.
  const scrollCard = document.getElementById("scheduleScrollCard");
  const topScroll = document.getElementById("scheduleTopScroll");
  const topScrollInner = document.getElementById("scheduleTopScrollInner");
  const scheduleTable = document.querySelector("#scheduleCalendar table");
  if (scrollCard && topScroll && topScrollInner && scheduleTable) {
    // 표 자체에 이미 여유 공간(margin-right:100px)을 넉넉히 붙여놨어요. 위쪽 미러 스크롤바 폭만 실제 폭에 맞춰줍니다.
    const syncWidths = () => {
      topScrollInner.style.width = scheduleTable.scrollWidth + "px";
      const scrollbarGutter = scrollCard.offsetWidth - scrollCard.clientWidth;
      topScroll.style.paddingRight = scrollbarGutter + "px";
    };
    // 폰트/셀 크기가 자리 잡은 뒤에 폭을 재도록 한 프레임 뒤, 그리고 폰트 로딩이 끝난 뒤에도 다시 계산합니다.
    syncWidths();
    requestAnimationFrame(syncWidths);
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(syncWidths); }
    setTimeout(syncWidths, 300);
    window.addEventListener("resize", syncWidths);

    let syncing = false;
    const syncByRatio = (from, to) => {
      if (syncing) return;
      syncing = true;
      const fromMax = from.scrollWidth - from.clientWidth;
      const toMax = to.scrollWidth - to.clientWidth;
      to.scrollLeft = fromMax > 0 ? (from.scrollLeft / fromMax) * toMax : 0;
      syncing = false;
    };
    topScroll.addEventListener("scroll", () => syncByRatio(topScroll, scrollCard));
    scrollCard.addEventListener("scroll", () => syncByRatio(scrollCard, topScroll));


    // 이번 달을 보고 있을 때는, 오늘 날짜 칸이 (왼쪽에 고정된 라벨 열 바로 다음) 화면 맨 왼쪽에 오도록 자동으로 스크롤합니다.
    const today = new Date();
    if (year === today.getFullYear() && month === today.getMonth() + 1) {
      const scrollToToday = () => {
        // th의 offsetLeft를 재는 대신, 이미 고정해둔 칸 폭(날짜 칸 100px)으로 직접 계산합니다.
        // 레이아웃이 아직 자리 잡기 전에 재면 값이 틀어질 수 있어서, 계산 자체를 폰트/레이아웃 타이밍에 영향받지 않게 합니다.
        const dayIndex = today.getDate() - 1; // 이 달의 며칠째인지 (0부터 시작)
        const target = Math.max(0, dayIndex * 100);
        scrollCard.scrollLeft = target;
        syncByRatio(scrollCard, topScroll);
      };
      scrollToToday();
      requestAnimationFrame(scrollToToday);
      if (document.fonts && document.fonts.ready) { document.fonts.ready.then(scrollToToday); }
      setTimeout(scrollToToday, 300);
    }
  }

  let activeCellInput = null;

  // 엑셀처럼 마우스로 드래그해서 여러 칸을 한 번에 선택하고 서식을 바꿀 수 있도록,
  // 칸 하나하나를 key("날짜|행")로 관리하는 지도(cellByKey)와 현재 선택된 칸 목록(selectedKeys)을 둡니다.
  const cellKeyOf = (date, row) => `${date}|${row}`;
  const parseDayNum = (dateStr) => parseInt(dateStr.slice(-2), 10);
  const cellByKey = new Map();
  let dragAnchor = null;
  let isMouseDown = false;
  let selectedKeys = new Set();

  function highlightSelection() {
    cellByKey.forEach(({ td }) => td.classList.remove("sched-cell-selected"));
    selectedKeys.forEach(k => { const ref = cellByKey.get(k); if (ref) ref.td.classList.add("sched-cell-selected"); });
  }

  function selectRectangle(anchor, current) {
    const rowStartIdx = SCHEDULE_ROW_ORDER.indexOf(anchor.row);
    const rowEndIdx = SCHEDULE_ROW_ORDER.indexOf(current.row);
    const colStartIdx = dates.indexOf(parseDayNum(anchor.date));
    const colEndIdx = dates.indexOf(parseDayNum(current.date));
    if (rowStartIdx === -1 || rowEndIdx === -1 || colStartIdx === -1 || colEndIdx === -1) return;
    const rowLo = Math.min(rowStartIdx, rowEndIdx), rowHi = Math.max(rowStartIdx, rowEndIdx);
    const colLo = Math.min(colStartIdx, colEndIdx), colHi = Math.max(colStartIdx, colEndIdx);
    const keys = new Set();
    for (let ri = rowLo; ri <= rowHi; ri++) {
      for (let ci = colLo; ci <= colHi; ci++) {
        keys.add(cellKeyOf(ymd(year, month, dates[ci]), SCHEDULE_ROW_ORDER[ri]));
      }
    }
    selectedKeys = keys;
    highlightSelection();
    document.getElementById("activeCellHint").textContent = keys.size > 1 ? `${keys.size}칸 선택됨 (드래그 범위)` : `${anchor.date} 칸 선택됨`;
  }

  document.onmouseup = () => { isMouseDown = false; };

  if (canEdit) {
    document.querySelectorAll(".sched-cell").forEach(input => {
      cellByKey.set(cellKeyOf(input.dataset.date, input.dataset.row), { td: input.closest("td"), input });
      input.addEventListener("mousedown", (e) => {
        // 브라우저 기본 동작(글자 드래그 선택)을 막아야, 마우스를 누른 채 다른 칸으로 넘어갈 때도
        // 그 칸의 mouseenter 이벤트가 정상적으로 들어와서 여러 칸 선택이 끊기지 않습니다.
        e.preventDefault();
        input.focus();
        input.select();
        isMouseDown = true;
        dragAnchor = { date: input.dataset.date, row: input.dataset.row };
        selectRectangle(dragAnchor, dragAnchor);
      });
      input.addEventListener("mouseenter", () => {
        if (!isMouseDown || !dragAnchor) return;
        selectRectangle(dragAnchor, { date: input.dataset.date, row: input.dataset.row });
      });
      input.addEventListener("focus", () => {
        activeCellInput = input;
        document.querySelectorAll("#scheduleCalendar td.sched-row-active").forEach(td => td.classList.remove("sched-row-active"));
        const rowLabelTd = input.closest("tr")?.querySelector("td:first-child");
        if (rowLabelTd) rowLabelTd.classList.add("sched-row-active");
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const below = findAdjacentCell(input, "down");
          if (below) { below.focus(); below.select(); } else { input.blur(); }
          return;
        }
        // Shift/Ctrl/Cmd/Alt를 누르고 있으면 글자 선택·복사 등 원래 하려던 동작을 방해하지 않도록 그냥 둡니다.
        if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
        const arrowMap = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
        if (!arrowMap[e.key]) return;
        const hasSelection = input.selectionStart !== input.selectionEnd;
        // 좌우 이동은 커서가 글자 맨 앞/맨 끝에 있고 선택된 글자가 없을 때만 옆 칸으로 넘어가고,
        // 글자 중간에 커서가 있을 땐 그냥 커서만 움직이게(원래 입력창 동작) 둡니다.
        if (e.key === "ArrowLeft" && (hasSelection || input.selectionStart !== 0)) return;
        if (e.key === "ArrowRight" && (hasSelection || input.selectionEnd !== input.value.length)) return;
        const target = findAdjacentCell(input, arrowMap[e.key]);
        if (target) { e.preventDefault(); target.focus(); target.select(); }
      });
      input.addEventListener("blur", async () => {
        const dateStr = input.dataset.date;
        const rowKey = input.dataset.row;
        const value = input.value.trim();
        try {
          if (!byDate[dateStr]) byDate[dateStr] = { date: dateStr, cells: {} };
          if (!byDate[dateStr].cells) byDate[dateStr].cells = {};
          const existing = byDate[dateStr].cells[rowKey] || {};
          byDate[dateStr].cells[rowKey] = { text: value, color: existing.color || null, textColor: existing.textColor || null };
          await setDoc(doc(db, "scheduleEntries", dateStr), { date: dateStr, cells: byDate[dateStr].cells });
          const { bg, color } = computeScheduleCellStyle(value, existing.color || null, existing.textColor || null);
          const td = input.closest("td");
          td.style.cssText = `${cellBase}${bg ? `background:${bg};color:${color};font-weight:700;` : ""}padding:0;border-radius:4px;`;
        } catch (err) {
          alert("저장 중 오류: " + err.message);
        }
      });
      input.addEventListener("paste", async (e) => {
        e.preventDefault();
        const grid = parseScheduleClipboard(e.clipboardData);
        if (!grid.length) return;

        const startRowIdx = SCHEDULE_ROW_ORDER.indexOf(input.dataset.row);
        const startDay = parseInt(input.dataset.date.slice(-2), 10);
        const startDateIdx = dates.indexOf(startDay);
        if (startRowIdx === -1 || startDateIdx === -1) return;

        const touchedDates = new Set();
        grid.forEach((row, ri) => {
          row.forEach((cell, ci) => {
            if (!cell) return;
            const rowIdx = startRowIdx + ri;
            const dateIdx = startDateIdx + ci;
            if (rowIdx >= SCHEDULE_ROW_ORDER.length || dateIdx >= dates.length) return;
            const rowKey = SCHEDULE_ROW_ORDER[rowIdx];
            const dStr = ymd(year, month, dates[dateIdx]);
            if (!byDate[dStr]) byDate[dStr] = { date: dStr, cells: {} };
            if (!byDate[dStr].cells) byDate[dStr].cells = {};
            byDate[dStr].cells[rowKey] = { text: cell.text, color: cell.color };
            touchedDates.add(dStr);
          });
        });

        try {
          await Promise.all(Array.from(touchedDates).map(dStr =>
            setDoc(doc(db, "scheduleEntries", dStr), { date: dStr, cells: byDate[dStr].cells })
          ));
          showToast("붙여넣었습니다.");
          renderMonthlySchedule(section);
        } catch (err) {
          alert("붙여넣기 저장 중 오류: " + err.message);
        }
      });
    });

    // 선택된 칸이 하나든(클릭) 여러 개든(드래그) 똑같이 처리합니다. updater가 각 칸의 기존 값(existing)과
    // 지금 입력창에 있는 글자(text)를 받아서, 그 칸에 새로 저장할 값을 돌려줍니다.
    async function commitFormat(updater) {
      if (!selectedKeys.size) { alert("먼저 표에서 칸을 클릭하거나 드래그해서 선택해주세요."); return; }
      const touchedDates = new Set();
      selectedKeys.forEach(k => {
        const [dateStr, rowKey] = k.split("|");
        if (!byDate[dateStr]) byDate[dateStr] = { date: dateStr, cells: {} };
        if (!byDate[dateStr].cells) byDate[dateStr].cells = {};
        const existing = byDate[dateStr].cells[rowKey] || {};
        const ref = cellByKey.get(k);
        const text = ref ? ref.input.value.trim() : (existing.text || "");
        byDate[dateStr].cells[rowKey] = updater(existing, text);
        touchedDates.add(dateStr);
      });
      try {
        await Promise.all(Array.from(touchedDates).map(dateStr =>
          setDoc(doc(db, "scheduleEntries", dateStr), { date: dateStr, cells: byDate[dateStr].cells })
        ));
        selectedKeys.forEach(k => {
          const [dateStr, rowKey] = k.split("|");
          const cell = byDate[dateStr].cells[rowKey];
          const { bg: finalBg, color: finalColor } = computeScheduleCellStyle(cell.text, cell.color, cell.textColor);
          const ref = cellByKey.get(k);
          if (ref) ref.td.style.cssText = `${cellBase}${finalBg ? `background:${finalBg};color:${finalColor};font-weight:700;` : ""}padding:0;border-radius:4px;`;
        });
      } catch (err) {
        alert("저장 중 오류: " + err.message);
      }
    }

    const bgPicker = document.getElementById("cellBgPicker");
    const textPicker = document.getElementById("cellTextPicker");
    bgPicker.addEventListener("change", () => {
      commitFormat((existing, text) => ({ text, color: bgPicker.value, textColor: existing.textColor || textPicker.value }));
    });
    textPicker.addEventListener("change", () => {
      commitFormat((existing, text) => ({ text, color: existing.color || bgPicker.value, textColor: textPicker.value }));
    });
    document.getElementById("cellClearFormatBtn").onclick = () => {
      commitFormat((existing, text) => ({ text, color: null, textColor: null }));
    };
  }
}

// 팀장 일정(월 단위 표)을 화면에 보이는 색깔 그대로 엑셀(.xlsx) 파일로 내려받습니다.
function hexToArgb(hex) {
  if (!hex) return null;
  const h = hex.replace("#", "").toUpperCase();
  return "FF" + (h.length === 3 ? h.split("").map(c => c + c).join("") : h);
}
async function exportScheduleToExcel(year, month, dates, getCellValue) {
  if (typeof ExcelJS === "undefined") {
    alert("엑셀 내보내기 기능을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침 후 다시 시도해주세요.");
    return;
  }
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(`${year}년 ${month}월`.slice(0, 31));

  const headerRow = sheet.addRow(["날짜", ...dates.map(d => `${month}.${pad2(d)}(${weekdayLabel(year, month, d)})`)]);
  headerRow.eachCell((cell, colNumber) => {
    cell.font = { bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    if (colNumber > 1) {
      const wd = weekdayLabel(year, month, dates[colNumber - 2]);
      if (wd === "토") cell.font = { bold: true, color: { argb: hexToArgb("#1565C0") } };
      else if (wd === "일") cell.font = { bold: true, color: { argb: hexToArgb("#E03C3C") } };
    }
  });

  function addRow(label, rowKey, labelBg, labelTextColor) {
    const row = sheet.addRow([label, ...dates.map(d => getCellValue(ymd(year, month, d), rowKey).text)]);
    const labelCell = row.getCell(1);
    labelCell.font = { bold: true, color: { argb: hexToArgb(labelTextColor || "#000000") } };
    if (labelBg) labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: hexToArgb(labelBg) } };
    dates.forEach((d, i) => {
      const cellRef = row.getCell(i + 2);
      cellRef.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      const cellData = getCellValue(ymd(year, month, d), rowKey);
      const { bg, color } = computeScheduleCellStyle(cellData.text, cellData.color, cellData.textColor);
      if (bg) {
        cellRef.fill = { type: "pattern", pattern: "solid", fgColor: { argb: hexToArgb(bg) } };
        cellRef.font = { bold: true, color: { argb: hexToArgb(color || "#ffffff") } };
      }
    });
  }

  addRow("근무장소", "location", null, "#000000");
  SCHEDULE_NOTE_ROWS.forEach(rowLabel => {
    addRow(rowLabel, "note_" + rowLabel, LOCATION_COLORS[rowLabel] || "#9CA88F", LOCATION_TEXT_COLORS[rowLabel] || "#ffffff");
  });
  SCHEDULE_TIME_SLOTS.forEach(slot => {
    addRow(slot, "time_" + slot, null, "#000000");
  });

  sheet.getColumn(1).width = 14;
  for (let i = 2; i <= dates.length + 1; i++) sheet.getColumn(i).width = 13;
  sheet.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }];

  const buf = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `팀장일정_${year}년${pad2(month)}월.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function rgbStringToHex(rgbStr) {
  if (!rgbStr) return null;
  const m = rgbStr.match(/\d+/g);
  if (!m || m.length < 3) return null;
  const [r, g, b] = m.map(Number);
  if (r > 240 && g > 240 && b > 240) return null; // 흰색/거의 흰색은 색 없음 처리
  return `#${[r, g, b].map(x => x.toString(16).padStart(2, "0")).join("")}`;
}

function parseScheduleClipboard(clipboardData) {
  const html = clipboardData.getData("text/html");
  if (html) {
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const rows = parsed.querySelectorAll("tr");
    if (rows.length) return expandMergedGrid(Array.from(rows));
  }
  const text = clipboardData.getData("text/plain");
  if (text) {
    return text.split(/\r?\n/).filter(r => r.length).map(row => row.split("\t").map(t => ({ text: t.trim(), color: null })));
  }
  return [];
}

// 구글 시트에서 병합된 셀(colspan/rowspan)을 실제 칸 수만큼 값을 복제해서 채워 넣는다.
function expandMergedGrid(rowEls) {
  const grid = [];
  const rowSpanTracker = {}; // colIndex -> { remaining, value }
  rowEls.forEach((tr, rIdx) => {
    grid[rIdx] = [];
    const cells = Array.from(tr.querySelectorAll("td,th"));
    let cellPtr = 0;
    let colIdx = 0;
    while (cellPtr < cells.length || rowSpanTracker[colIdx]) {
      if (rowSpanTracker[colIdx] && rowSpanTracker[colIdx].remaining > 0) {
        grid[rIdx][colIdx] = rowSpanTracker[colIdx].value;
        rowSpanTracker[colIdx].remaining--;
        if (rowSpanTracker[colIdx].remaining === 0) delete rowSpanTracker[colIdx];
        colIdx++;
        continue;
      }
      if (cellPtr >= cells.length) break;
      const cell = cells[cellPtr++];
      const colspan = parseInt(cell.getAttribute("colspan") || "1", 10) || 1;
      const rowspan = parseInt(cell.getAttribute("rowspan") || "1", 10) || 1;
      const value = { text: cell.textContent.trim(), color: rgbStringToHex(cell.style.backgroundColor) };
      for (let cs = 0; cs < colspan; cs++) {
        while (rowSpanTracker[colIdx] && rowSpanTracker[colIdx].remaining > 0) colIdx++; // 이미 예약된 칸은 건너뜀
        grid[rIdx][colIdx] = value;
        if (rowspan > 1) rowSpanTracker[colIdx] = { remaining: rowspan - 1, value };
        colIdx++;
      }
    }
  });
  return grid;
}



/* ===================== 전역 상태 ===================== */
const state = { user:null, profile:null, branches:[], customFolders:[], menuOverrides:{}, currentSection:"schedule", branchFilter:{}, navExpanded:{}, openTabs:[] };

function tabStorageKey() {
  return "selfteam_openTabs_" + (state.user ? state.user.uid : "anon");
}
function loadOpenTabs() {
  try {
    const raw = localStorage.getItem(tabStorageKey());
    const parsed = raw ? JSON.parse(raw) : null;
    state.openTabs = Array.isArray(parsed) ? parsed : [];
  } catch (err) { state.openTabs = []; }
}
function saveOpenTabs() {
  try { localStorage.setItem(tabStorageKey(), JSON.stringify(state.openTabs)); } catch (err) { /* 무시 */ }
}

/* ===================== 인증 확인 ===================== */
onAuthStateChanged(auth, async (user) => {
  if (!user) { window.location.href = "index.html"; return; }
  state.user = user;
  let snap;
  try {
    snap = await getDoc(doc(db, "users", user.uid));
  } catch (err) {
    alert("프로필 정보를 불러오지 못했습니다: " + err.message);
    await signOut(auth);
    window.location.href = "index.html";
    return;
  }
  if (!snap.exists()) {
    await renderProfileRepairScreen(user);
    return;
  }
  state.profile = snap.data();

  document.getElementById("whoBox").innerHTML = `
    <div class="name">${escapeHtml(state.profile.name || user.email)}</div>
    <div class="role">${state.profile.role === "leader" ? "팀장" : state.profile.role === "viewer" ? "전체 열람 (뷰어)" : "팀원 · " + escapeHtml(state.profile.branchName || "")}</div>
    <div style="margin-top:8px;"><a href="#" id="whoBoxOpsShortcut" style="font-size:11.5px;color:#DCEFD3;text-decoration:underline;">지점 운영 자료 바로가기 ›</a></div>`;
  document.getElementById("whoBoxOpsShortcut").onclick = (e) => { e.preventDefault(); goToSection("operation"); };

  await loadBranches();
  await loadCustomFolders();
  await loadMenuOverrides();
  loadOpenTabs();
  if (!state.openTabs.includes(state.currentSection)) state.openTabs.unshift(state.currentSection);
  // 로그인하면 "팀장 일정"과 함께 "팀장 업무 체크리스트"도 항상 같이 열리게 합니다. (탭을 닫아도 다음 로그인 때 다시 열립니다)
  const routineChecklistFolder = state.customFolders.find(f => f.template === "routineChecklist");
  if (routineChecklistFolder && (routineChecklistFolder.visibility !== "leader" || canViewAllRole())) {
    const routineTabKey = "folder_" + routineChecklistFolder.id;
    if (!state.openTabs.includes(routineTabKey)) state.openTabs.push(routineTabKey);
  }
  buildNav();
  renderTabBar();
  renderSection(state.currentSection);
});

// 회원가입 중 네트워크 문제 등으로 로그인 계정만 만들어지고 Firestore 프로필 저장이 실패했던 경우를 위한 화면입니다.
// 다시 로그인하면 이 화면이 뜨고, 이름/지점을 입력하면 바로 정상적으로 이용할 수 있습니다.
async function renderProfileRepairScreen(user) {
  let branches = [];
  try {
    const snap = await getDocs(collection(db, "branches"));
    branches = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) { /* 무시하고 빈 목록으로 진행 */ }

  document.body.innerHTML = `<div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-logo"><span style="font-weight:800;font-size:15px;">셀프팀 홈페이지</span></div>
      <p class="auth-sub">로그인 계정은 있는데 프로필 정보가 비어있어요. (가입 중 일시적인 오류였을 수 있어요.) 이름과 담당 지점을 입력하면 바로 이용하실 수 있어요.</p>
      <form id="profileRepairForm">
        <div class="field"><label>이름</label><input type="text" id="repairName" required></div>
        <div class="field"><label>담당 지점</label>
          <select id="repairBranch" required>
            <option value="">${branches.length ? "선택하세요" : "등록된 지점이 없습니다 (팀장 문의)"}</option>
            ${branches.map(b => `<option value="${b.id}" data-name="${escapeHtml(b.name)}">${escapeHtml(b.name)}</option>`).join("")}
          </select>
        </div>
        <button class="btn" type="submit">저장하고 계속하기</button>
        <p class="error-msg" id="repairError"></p>
      </form>
      <p class="hint">${escapeHtml(user.email)} 계정으로 로그인되어 있어요. 문제가 계속되면 팀장에게 문의하세요.</p>
    </div>
  </div>`;

  document.getElementById("profileRepairForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("repairName").value.trim();
    const branchSelect = document.getElementById("repairBranch");
    const branchId = branchSelect.value;
    const branchName = branchSelect.selectedOptions[0]?.dataset.name || "";
    const errEl = document.getElementById("repairError");
    errEl.textContent = "";
    if (!branchId) { errEl.textContent = "담당 지점을 선택해주세요."; return; }
    try {
      await setDoc(doc(db, "users", user.uid), {
        name, email: user.email, branchId, branchName, role: "member",
        createdAt: new Date().toISOString()
      });
      window.location.reload();
    } catch (err) {
      errEl.textContent = "저장 중 오류가 발생했습니다: " + err.message;
    }
  });
}

document.getElementById("logoutBtn").onclick = () => signOut(auth);
document.getElementById("navToggleBtn").onclick = () => {
  document.querySelector(".sidebar").classList.toggle("nav-open");
};

async function moveBranch(bid, direction) {
  const index = state.branches.findIndex(b => b.id === bid);
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= state.branches.length) return;
  const reordered = [...state.branches];
  [reordered[index], reordered[swapWith]] = [reordered[swapWith], reordered[index]];
  await Promise.all(reordered.map((b, i) => updateDoc(doc(db, "branches", b.id), { order: i })));
  await loadBranches();
  buildNav();
  markActiveNav("admin");
  renderAdmin();
}

async function loadBranches() {
  const snap = await getDocs(collection(db, "branches"));
  state.branches = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  state.branches.sort((a, b) => {
    const oa = a.order !== undefined ? a.order : Infinity;
    const ob = b.order !== undefined ? b.order : Infinity;
    if (oa !== ob) return oa - ob;
    return (a.name || "").localeCompare(b.name || "", "ko");
  });
}

async function loadCustomFolders() {
  const snap = await getDocs(collection(db, "customFolders"));
  state.customFolders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function loadMenuOverrides() {
  const snap = await getDocs(collection(db, "menuOverrides"));
  const map = {};
  snap.docs.forEach(d => { map[d.id] = d.data(); });
  state.menuOverrides = map;
}

/* 팀장이 이름/그룹/색상/권한을 바꾼 메뉴가 있으면 기본값 위에 덮어씌우기 */
function withOverride(section) {
  const o = state.menuOverrides[section.key];
  if (!o) return section;
  const visibility = o.visibility || section.visibility;
  return {
    ...section,
    label: o.label || section.label,
    group: o.group || section.group,
    color: o.color || section.color,
    order: o.order ?? section.order,
    writable: o.writable || section.writable,
    visibility,
    leaderOnly: visibility ? visibility === "leader" : section.leaderOnly,
    hidden: !!o.hidden
  };
}

/* 팀장이 만든 "사용자 정의 폴더"를 기존 SECTIONS 항목과 동일한 방식으로 다루기 위한 변환 */
function folderToSection(folder) {
  const base = {
    key: "folder_" + folder.id,
    label: folder.label,
    group: folder.group,
    color: folder.color || "neutral",
    collectionName: "folderEntries",
    scope: "custom",
    folderId: folder.id,
    writable: folder.writable || "leader",
    visibility: folder.visibility || "all",
    leaderOnly: folder.visibility === "leader",
    template: folder.template || "standard",
    order: folder.order ?? 1000,
    desc: folder.desc || ""
  };
  if (folder.template === "okr") {
    return { ...base, isOkr: true, desc: folder.desc || "시즌별 OKR(Objective · Key Result · Key Task)을 관리합니다." };
  }
  if (folder.template === "metricAnalysis") {
    return { ...base, isMetricAnalysis: true, desc: folder.desc || "연결한 구글 시트의 지표를 두 시점 기준으로 비교합니다." };
  }
  if (folder.template === "routineChecklist") {
    return { ...base, isRoutineChecklist: true, desc: folder.desc || "팀장 업무 매뉴얼의 반복 업무를 일간·주간·월간·분기·반기·연간으로 나눠 체크하고, 주기별 완료율을 관리합니다." };
  }
  if (folder.template === "teamDiagnosis") {
    return { ...base, isTeamDiagnosis: true, desc: folder.desc || "지점별 팀 발달 단계와 건강도, 회사 성장 단계(그라이너), 원장 7대 업무 숙련도(=위임 수준)를 월별로 진단합니다." };
  }
  if (folder.template === "taskTracking") {
    return { ...base, isTaskTracking: true, desc: folder.desc || "팀장이 각 지점 원장님에게 동일하게 내린 업무 지시를 지점별로 체크하고, 완료율·마감기한을 관리합니다." };
  }
  if (folder.template === "vacationChecklist") {
    return { ...base, isVacationChecklist: true, desc: folder.desc || "교실장·코칭매니저 방학관리 체크리스트를 지점별로 체크하고, 시기별 진행률과 메모를 관리합니다." };
  }
  return {
    ...base,
    cardView: true,
    headerFields: ["title"],
    fields: [
      { key: "title", label: "제목", type: "text" },
      { key: "content", label: "내용", type: "richtext" },
      { key: "link", label: "첨부 링크(URL)", type: "link" },
      { key: "images", label: "첨부 이미지", type: "imageUpload" }
    ]
  };
}

function getSectionByKey(key) {
  if (key.startsWith("folder_")) {
    const folder = state.customFolders.find(f => "folder_" + f.id === key);
    return folder ? withOverride(folderToSection(folder)) : null;
  }
  const s = SECTIONS.find(s => s.key === key);
  return s ? withOverride(s) : null;
}

/* ===================== 상단 탭 바 ===================== */
function tabMeta(key) {
  if (key === "admin") return { label: "홈페이지 관리", color: "#9CA88F" };
  const s = getSectionByKey(key);
  return s ? { label: s.label, color: COLOR_HEX[s.color] || "#9CA88F" } : null;
}
function renderTabBar() {
  const bar = document.getElementById("tabBar");
  if (!bar) return;
  // 더 이상 존재하지 않는(삭제된 폴더 등) 탭은 자동으로 정리합니다.
  const before = state.openTabs.length;
  state.openTabs = state.openTabs.filter(k => tabMeta(k));
  if (state.openTabs.length !== before) saveOpenTabs();

  if (!state.openTabs.length) { bar.innerHTML = ""; bar.style.display = "none"; return; }
  bar.style.display = "flex";
  bar.innerHTML = state.openTabs.map(key => {
    const meta = tabMeta(key);
    const active = key === state.currentSection;
    return `<div class="tab-item ${active ? "active" : ""}" data-tab-key="${key}" style="--tab-color:${meta.color}">
      <span class="dot" style="background:${meta.color};"></span>
      <span>${escapeHtml(meta.label)}</span>
      <span class="tab-close" data-close-key="${key}">×</span>
    </div>`;
  }).join("");
  bar.querySelectorAll("[data-tab-key]").forEach(el => {
    el.onclick = () => goToSection(el.dataset.tabKey);
  });
  bar.querySelectorAll("[data-close-key]").forEach(el => {
    el.onclick = (e) => { e.stopPropagation(); closeTab(el.dataset.closeKey); };
  });
  const activeEl = bar.querySelector(".tab-item.active");
  if (activeEl) activeEl.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function goToSection(key, branchId) {
  state.currentSection = key;
  if (branchId !== undefined) state.branchFilter[key] = branchId;
  if (!state.openTabs.includes(key)) state.openTabs.push(key);
  saveOpenTabs();
  renderTabBar();
  renderSection(key);
  closeMobileNav();
}
function closeTab(key) {
  const idx = state.openTabs.indexOf(key);
  if (idx === -1) return;
  state.openTabs.splice(idx, 1);
  saveOpenTabs();
  if (state.currentSection === key) {
    const fallback = state.openTabs[idx] || state.openTabs[idx - 1] || state.openTabs[0];
    if (fallback) {
      goToSection(fallback);
      return;
    }
    // 남은 탭이 하나도 없으면 팀장 일정으로 돌아갑니다.
    goToSection("schedule");
    return;
  }
  renderTabBar();
}

/* ===================== 사이드바 네비게이션 ===================== */
function buildNav() {
  const nav = document.getElementById("navGroups");
  let html = "";
  const allBuiltIn = SECTIONS
    .map((s, i) => ({ ...s, order: s.order ?? i }))
    .map(withOverride)
    .filter(s => !s.hidden)
    .filter(s => !s.leaderOnly || canViewAllRole());
  const allFolders = state.customFolders.map(f => withOverride(folderToSection(f))).filter(s => !s.leaderOnly || canViewAllRole());
  // "본사" 지점 소속 팀원(이사님 제외)은 아래 메뉴만 보이게 합니다.
  const isHqStaff = state.profile.role === "member" && state.profile.branchName === "본사";
  const HQ_STAFF_ALLOWED_LABELS = ["팀장 일정", "팀 회의", "전체 회의", "본사 회의", "지표 분석", "지점·구성원 지표분석", "지점 운영 자료", "리더십 자료", "팀 스터디 자료", "지점 인적 구성"];
  const allItems = [...allBuiltIn, ...allFolders].filter(s => !isHqStaff || HQ_STAFF_ALLOWED_LABELS.includes(s.label));
  GROUP_ORDER.forEach(group => {
    const items = allItems.filter(s => s.group === group).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    html += `<div class="nav-group"><div class="nav-group-label">${group}</div>`;
    items.forEach(s => {
      const expandable = s.hasBranchSubmenu && canViewAllRole();
      const expanded = !!state.navExpanded[s.key];
      html += `<div class="nav-item" data-key="${s.key}" data-branch="" data-expandable="${expandable}" style="--nav-color:${COLOR_HEX[s.color]}">
        <span class="nav-label"><span class="dot" style="background:${COLOR_HEX[s.color]}"></span>${s.label}</span>
        ${expandable ? `<span class="nav-chevron ${expanded ? "open" : ""}">›</span>` : ""}
      </div>`;
      if (expandable) {
        html += `<div class="nav-sub" style="display:${expanded ? "block" : "none"};">
          <div class="nav-subitem" data-key="${s.key}" data-branch="">전체</div>
          ${state.branches.map(b => `<div class="nav-subitem" data-key="${s.key}" data-branch="${b.id}">${escapeHtml(b.name)}</div>`).join("")}
        </div>`;
      }
    });
    html += `</div>`;
  });
  if (state.profile.role === "leader") {
    html += `<div class="nav-group"><div class="nav-group-label">관리</div>
      <div class="nav-item" data-key="admin" style="--nav-color:#9CA88F">
        <span class="nav-label"><span class="dot" style="background:#9CA88F"></span>홈페이지 관리</span>
      </div></div>`;
  }
  nav.innerHTML = html;
  nav.querySelectorAll(".nav-item").forEach(el => {
    el.onclick = () => {
      const key = el.dataset.key;
      if (el.dataset.expandable === "true") {
        state.navExpanded[key] = !state.navExpanded[key];
        buildNav();
        return;
      }
      goToSection(key);
    };
  });
  nav.querySelectorAll(".nav-subitem").forEach(el => {
    el.onclick = (e) => {
      e.stopPropagation();
      goToSection(el.dataset.key, el.dataset.branch || null);
    };
  });
}

function closeMobileNav() {
  if (window.innerWidth <= 860) document.querySelector(".sidebar").classList.remove("nav-open");
}

function markActiveNav(key) {
  const branchId = state.branchFilter[key] || "";
  document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.key === key));
  document.querySelectorAll(".nav-subitem").forEach(el => el.classList.toggle("active", el.dataset.key === key && (el.dataset.branch || "") === branchId));
  renderTabBar();
}

/* ===================== 권한 판단 ===================== */
function canViewAllRole() { return state.profile.role === "leader" || state.profile.role === "viewer"; }

function canWriteSection(section) {
  if (state.profile.role === "viewer") return false;
  if (state.profile.role === "leader") return true;
  if (section.writable === "all") return true;
  if (section.writable === "leader-and-branch") return true;
  return false;
}
function canEditDoc(section, data) {
  if (state.profile.role === "viewer") return false;
  if (state.profile.role === "leader") return true;
  if (section.writable === "all") return true;
  if (section.writable === "leader-and-branch") return data.branchId === state.profile.branchId;
  return false;
}
function canCreateForBranch(section, branchId) {
  if (state.profile.role === "viewer") return false;
  if (state.profile.role === "leader") return true;
  if (section.writable === "all") return true;
  if (section.writable === "leader-and-branch") return branchId === state.profile.branchId;
  return false;
}
// "나만의 업무"(원장님 개인 업무)는 폴더의 전체 작성 권한(writable) 설정과 무관하게,
// 팀장과 모든 지점 원장님(팀원)이 항상 등록할 수 있습니다. (뷰어는 등록 불가)
function canAddMyTask() {
  return state.profile.role === "leader" || state.profile.role === "member";
}
function canManageMyTask(task) {
  if (state.profile.role === "viewer") return false;
  if (state.profile.role === "leader") return true;
  return task.ownerBranchId === state.profile.branchId;
}

/* ===================== 섹션 렌더링(목록) ===================== */
async function renderSection(key) {
  markActiveNav(key);
  const main = document.getElementById("mainContent");
  if (key === "admin") { renderAdmin(); return; }

  const section = getSectionByKey(key);
  if (!section) { main.innerHTML = `<div class="empty-state">찾을 수 없는 메뉴입니다.</div>`; return; }
  if (section.hidden && state.profile.role !== "leader") { main.innerHTML = `<div class="empty-state">삭제된 메뉴입니다.</div>`; return; }
  if (section.isMonthlySchedule) { renderMonthlySchedule(section); return; }
  if (section.isEvalSheet) { renderEvalSheet(section); return; }
  if (section.isOpsGrid) { renderOpsGrid(section); return; }
  if (section.isOkr) { renderOkrFolder(section); return; }
  if (section.isMetricAnalysis) { renderMetricAnalysis(section); return; }
  if (section.isDeepMetric) {
    renderDeepMetric(main, { state, db, doc, getDoc, setDoc, section, COLOR_HEX,
      isLeader: state.profile.role === "leader", canViewAll: canViewAllRole() });
    return;
  }
  if (section.isFocusingMeeting) {
    renderFocusingMeeting(main, { state, db, doc, getDoc, setDoc, collection, getDocs, query, where, section, COLOR_HEX,
      isLeader: state.profile.role === "leader", canViewAll: canViewAllRole() });
    return;
  }
  if (section.isRosterGrid) { renderRosterGrid(section); return; }
  if (section.isTaskTracking) { renderTaskTracking(section); return; }
  if (section.isRoutineChecklist) { renderRoutineChecklist(section); return; }
  if (section.isTeamDiagnosis) { renderTeamDiagnosis(section); return; }
  if (section.isVacationChecklist) {
    renderVacationChecklist(main, { state, db, doc, setDoc, section, COLOR_HEX, fetchDocs, escapeHtml, showToast,
      branches: taskTrackingBranches() });
    return;
  }
  if (section.isYearTip) { renderYearTip(section); return; }
  if (section.isMeetingGrid) { renderMeetingGrid(section); return; }
  if (section.isMemberLog) { renderMemberMeetingLog(section); return; }
  if (section.cardView) { renderFolderGrid(section); return; }

  const branchId = state.branchFilter[section.key];
  const branchLabel = section.hasBranchSubmenu
    ? (canViewAllRole()
        ? (branchId ? " · " + (state.branches.find(b => b.id === branchId)?.name || "") : " · 전체")
        : " · " + (state.profile.branchName || ""))
    : "";
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}${branchLabel}</h1>
        <p>${section.desc}</p>
      </div>
      ${canWriteSection(section) ? `<button class="btn small" id="addBtn">+ 새로 등록</button>` : ""}
    </div>
    <div class="card"><div id="tableWrap">불러오는 중...</div></div>`;

  if (canWriteSection(section)) {
    document.getElementById("addBtn").onclick = () => openModal(section, null);
  }

  const docs = await fetchDocs(section);
  renderTable(section, docs);
}

async function fetchDocs(section) {
  const colRef = collection(db, section.collectionName);
  const clauses = [];
  if (section.scope === "custom") {
    clauses.push(where("folderId", "==", section.folderId));
  }
  if (section.scope === "branch" && !canViewAllRole()) {
    clauses.push(where("branchId", "==", state.profile.branchId));
  } else if (section.scope === "branch" && state.branchFilter[section.key]) {
    clauses.push(where("branchId", "==", state.branchFilter[section.key]));
  } else if (section.scope !== "branch" && section.visibility === "branch" && !canViewAllRole()) {
    // 팀 전체/사용자 정의 폴더 메뉴인데 "팀장은 전체 / 팀원은 자기 지점만 열람"으로 설정된 경우
    clauses.push(where("branchId", "==", state.profile.branchId));
  }
  const q = clauses.length ? query(colRef, ...clauses) : colRef;
  const snap = await getDocs(q);
  const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  docs.sort((a, b) => (b.date || b.createdAt || "").localeCompare(a.date || a.createdAt || ""));
  return docs;
}

function renderTable(section, docs) {
  const wrap = document.getElementById("tableWrap");
  if (!docs.length) {
    wrap.innerHTML = `<div class="empty-state"><div class="shape"></div>아직 등록된 자료가 없습니다.</div>`;
    return;
  }
  const cols = section.columns || section.fields.slice(0, 3).map(f => f.key);
  const colsWithBranch = (section.visibility === "branch" && !cols.includes("branchName")) ? ["branchName", ...cols] : cols;
  const fieldMap = Object.fromEntries(section.fields.map(f => [f.key, f]));

  let html = `<table><thead><tr>`;
  colsWithBranch.forEach(c => html += `<th>${fieldMap[c] ? fieldMap[c].label : (c === "branchName" ? "지점" : c)}</th>`);
  html += `<th></th></tr></thead><tbody>`;

  docs.forEach(d => {
    html += `<tr>`;
    colsWithBranch.forEach(c => {
      let val = d[c] ?? "";
      const f = fieldMap[c];
      if (c === "important") {
        val = val === "yes" ? `<span class="pill important">중요</span>` : `<span class="pill normal">일반</span>`;
      } else if (f && f.type === "number") {
        val = `<span class="mono">${val}</span>`;
      } else if (typeof val === "string" && val.length > 60) {
        val = escapeHtml(val.slice(0, 60)) + "…";
      } else {
        val = escapeHtml(String(val));
      }
      html += `<td>${val}</td>`;
    });
    const editable = canEditDoc(section, d);
    html += `<td class="actions">
      ${editable ? `<button class="icon-btn" data-act="edit" data-id="${d.id}">수정</button>
      <button class="icon-btn danger" data-act="del" data-id="${d.id}">삭제</button>` : ""}
    </td></tr>`;
  });
  html += `</tbody></table>`;
  wrap.innerHTML = html;

  wrap.querySelectorAll('[data-act="edit"]').forEach(btn => {
    btn.onclick = () => openModal(section, docs.find(d => d.id === btn.dataset.id));
  });
  wrap.querySelectorAll('[data-act="del"]').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm("정말 삭제하시겠습니까?")) return;
      await deleteDoc(doc(db, section.collectionName, btn.dataset.id));
      showToast("삭제되었습니다.");
      renderSection(section.key);
    };
  });
}

/* ===================== 카드형 목록 (팀 회의 일지, 미팅 일지, 표준 폴더) ===================== */
async function renderLogCards(section) {
  const main = document.getElementById("mainContent");
  const branchId = state.branchFilter[section.key];
  const branchLabel = section.hasBranchSubmenu
    ? (canViewAllRole()
        ? (branchId ? " · " + (state.branches.find(b => b.id === branchId)?.name || "") : " · 전체")
        : " · " + (state.profile.branchName || ""))
    : "";

  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}${branchLabel}</h1>
        <p>${section.desc}</p>
      </div>
      <div style="display:flex;gap:8px;">
        ${section.extraLink ? `<a href="${section.extraLink.url}" target="_blank" rel="noopener" class="btn small secondary" style="text-decoration:none;display:inline-flex;align-items:center;">${escapeHtml(section.extraLink.label)}</a>` : ""}
        ${canWriteSection(section) ? `<button class="btn small" id="addBtn">+ 새로 등록</button>` : ""}
      </div>
    </div>
    <div id="logList">불러오는 중...</div>`;

  if (canWriteSection(section)) {
    document.getElementById("addBtn").onclick = () => openModal(section, null);
  }

  const docs = await fetchDocs(section);
  const wrap = document.getElementById("logList");
  if (!docs.length) {
    wrap.innerHTML = `<div class="card"><div class="empty-state"><div class="shape"></div>아직 등록된 자료가 없습니다.</div></div>`;
    return;
  }

  const imageField = section.fields.find(f => f.type === "imageUpload");
  const bodyFields = section.fields.filter(f =>
    !section.headerFields.includes(f.key) && f.type !== "imageUpload" && f.key !== "branchId"
  );

  wrap.innerHTML = docs.map(d => {
    const editable = canEditDoc(section, d);
    const metaKeys = section.headerFields.filter(k => k !== "title");
    const metaParts = metaKeys.map(k => d[k]).filter(Boolean).map(escapeHtml);
    if (d.branchName && !metaKeys.includes("branchName")) metaParts.unshift(escapeHtml(d.branchName));
    if (d.createdAt) metaParts.push("업로드: " + escapeHtml(String(d.createdAt).slice(0, 10)));
    const metaText = metaParts.join(" · ");
    const titleText = d.title ? escapeHtml(d.title) : (metaParts.length ? "" : "(제목 없음)");
    const images = imageField ? (d[imageField.key] || []).filter(Boolean) : [];

    const bodyHtml = bodyFields.map(f => {
      const val = d[f.key];
      if (!val) return "";
      if (f.type === "link") {
        return `<div style="margin:12px 0 4px;"><a href="${escapeHtml(String(val))}" target="_blank" rel="noopener" class="ops-open-btn" style="background:var(--blue-deep);">🔗 ${escapeHtml(f.label)} 열기</a></div>`;
      }
      const rendered = f.type === "richtext"
        ? sanitizeRichHtml(String(val))
        : escapeHtml(String(val)).replace(/\n/g, "<br>");
      return `<div style="margin:12px 0 4px;"><strong>${escapeHtml(f.label)}</strong><div class="rich-content">${rendered}</div></div>`;
    }).join("");

    return `<div class="card meeting-card">
      <div class="log-summary" data-toggle="${d.id}">
        <div>
          ${titleText ? `<div style="font-weight:800;font-size:15px;">${titleText}</div>` : ""}
          <div style="font-size:12px;color:var(--text-muted);margin-top:${titleText ? "2px" : "0"};${!titleText ? "font-weight:800;font-size:15px;color:var(--text-main);" : ""}">${metaText}<span class="log-chevron">›</span></div>
        </div>
        ${editable ? `<div>
          <button class="icon-btn" data-act="edit" data-id="${d.id}">수정</button>
          <button class="icon-btn danger" data-act="del" data-id="${d.id}">삭제</button>
        </div>` : ""}
      </div>
      <div class="log-body" id="body_${d.id}">
        ${bodyHtml}
        ${renderAttachmentGallery(images)}
      </div>
    </div>`;
  }).join("");

  wrap.querySelectorAll(".log-summary").forEach(el => {
    el.onclick = () => {
      const body = document.getElementById(`body_${el.dataset.toggle}`);
      const opening = !body.classList.contains("open");
      body.classList.toggle("open", opening);
      el.classList.toggle("open", opening);
    };
  });
  wrap.querySelectorAll('[data-act="edit"]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); openModal(section, docs.find(d => d.id === btn.dataset.id)); };
  });
  wrap.querySelectorAll('[data-act="del"]').forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      if (!confirm("정말 삭제하시겠습니까?")) return;
      await deleteDoc(doc(db, section.collectionName, btn.dataset.id));
      showToast("삭제되었습니다.");
      renderSection(section.key);
    };
  });
}

/* ===================== 지점 팀원 개별 미팅 일지 - 팀원별로 이어서 보기 =====================
   지점마다 팀원 수가 다르기 때문에, "미팅 제목" 행으로 지점을 나란히 놓는 표 대신
   팀원 한 명당 카드 하나를 만들고 그 안에 미팅 기록을 최신순으로 이어 붙여 보여줍니다.
   원장님(팀원)은 fetchDocs가 이미 자기 지점 데이터만 가져오므로 자기 지점 사람 기록만 보게 됩니다. =========== */
async function renderMemberMeetingLog(section) {
  const main = document.getElementById("mainContent");
  const branchId = state.branchFilter[section.key];
  const branchLabel = section.hasBranchSubmenu
    ? (canViewAllRole()
        ? (branchId ? " · " + (state.branches.find(b => b.id === branchId)?.name || "") : " · 전체")
        : " · " + (state.profile.branchName || ""))
    : "";

  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}${branchLabel}</h1>
        <p>${section.desc}</p>
      </div>
      ${canWriteSection(section) ? `<button class="btn small" id="addBtn">+ 새로 등록</button>` : ""}
    </div>
    <div id="memberLogList">불러오는 중...</div>`;

  if (canWriteSection(section)) {
    document.getElementById("addBtn").onclick = () => openModal(section, null, branchId ? { branchId } : undefined);
  }

  const docs = await fetchDocs(section); // date/createdAt 기준 최신순으로 이미 정렬돼 있습니다.
  const wrap = document.getElementById("memberLogList");
  if (!docs.length) {
    wrap.innerHTML = `<div class="card"><div class="empty-state"><div class="shape"></div>아직 등록된 미팅 기록이 없습니다.</div></div>`;
    return;
  }

  const imageField = section.fields.find(f => f.type === "imageUpload");
  const showBranchBadge = canViewAllRole() && !branchId; // "전체"로 볼 때만 지점을 함께 표시합니다.

  // 팀원(+지점) 단위로 묶습니다. 다른 지점에 같은 이름의 팀원이 있어도 서로 섞이지 않도록 지점까지 키에 포함합니다.
  const groupMap = new Map();
  docs.forEach(d => {
    const rawName = (d.memberName || "").trim();
    const groupKey = `${d.branchId || ""}|${rawName}`;
    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, { memberName: rawName || "(이름 미정)", memberNameRaw: rawName, branchId: d.branchId || "", branchName: d.branchName || "", docs: [] });
    }
    groupMap.get(groupKey).docs.push(d);
  });
  const groups = [...groupMap.values()].sort((a, b) => {
    const aLatest = a.docs[0]?.date || a.docs[0]?.createdAt || "";
    const bLatest = b.docs[0]?.date || b.docs[0]?.createdAt || "";
    return bLatest.localeCompare(aLatest); // 최근에 기록을 남긴 팀원이 위로 오게
  });

  wrap.innerHTML = groups.map(g => {
    const entriesHtml = g.docs.map(d => {
      const editable = canEditDoc(section, d);
      const images = imageField ? (d[imageField.key] || []).filter(Boolean) : [];
      const contentHtml = d.content ? escapeHtml(String(d.content)).replace(/\n/g, "<br>") : "";
      const followUpHtml = d.followUp ? escapeHtml(String(d.followUp)).replace(/\n/g, "<br>") : "";
      const preview = (d.content || "").replace(/\s+/g, " ").trim();
      return `<div class="member-log-entry">
        <div class="log-summary" data-toggle="${d.id}">
          <div>
            <div style="font-weight:700;font-size:13.5px;">${escapeHtml(d.date || "(날짜 없음)")}</div>
            <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">${escapeHtml(preview.slice(0, 50))}${preview.length > 50 ? "…" : (preview ? "" : "(내용 없음)")}<span class="log-chevron">›</span></div>
          </div>
          ${editable ? `<div>
            <button class="icon-btn" data-act="edit" data-id="${d.id}">수정</button>
            <button class="icon-btn danger" data-act="del" data-id="${d.id}">삭제</button>
          </div>` : ""}
        </div>
        <div class="log-body" id="body_${d.id}">
          ${contentHtml ? `<div style="margin:10px 0 4px;"><strong>미팅 내용</strong><div class="rich-content">${contentHtml}</div></div>` : ""}
          ${followUpHtml ? `<div style="margin:10px 0 4px;"><strong>후속조치</strong><div class="rich-content">${followUpHtml}</div></div>` : ""}
          ${renderAttachmentGallery(images)}
        </div>
      </div>`;
    }).join("");

    return `<div class="card" style="margin-bottom:16px;padding:0;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:16px 22px 12px;">
        <h3 style="margin:0;">${escapeHtml(g.memberName)}${showBranchBadge && g.branchName ? ` <span class="pill normal" style="font-weight:600;">${escapeHtml(g.branchName)}</span>` : ""}</h3>
        ${canWriteSection(section) ? `<button type="button" class="btn small secondary" data-add-for="${escapeHtml(g.memberNameRaw)}" data-add-branch="${escapeHtml(g.branchId)}">+ 미팅 추가</button>` : ""}
      </div>
      ${entriesHtml}
    </div>`;
  }).join("");

  wrap.querySelectorAll(".log-summary").forEach(el => {
    el.onclick = () => {
      const body = document.getElementById(`body_${el.dataset.toggle}`);
      const opening = !body.classList.contains("open");
      body.classList.toggle("open", opening);
      el.classList.toggle("open", opening);
    };
  });
  wrap.querySelectorAll('[data-act="edit"]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); openModal(section, docs.find(d => d.id === btn.dataset.id)); };
  });
  wrap.querySelectorAll('[data-act="del"]').forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      if (!confirm("정말 삭제하시겠습니까?")) return;
      await deleteDoc(doc(db, section.collectionName, btn.dataset.id));
      showToast("삭제되었습니다.");
      renderSection(section.key);
    };
  });
  wrap.querySelectorAll("[data-add-for]").forEach(btn => {
    btn.onclick = () => openModal(section, null, { memberName: btn.dataset.addFor, branchId: btn.dataset.addBranch || "" });
  });
}

function fileExtOf(s) {
  const clean = String(s || "").split("?")[0].split("#")[0];
  const m = clean.match(/\.([a-zA-Z0-9]+)$/);
  return m ? m[1].toLowerCase() : "";
}
function isImageFile(s) { return ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(fileExtOf(s)); }
function fileIconFor(s) {
  const ext = fileExtOf(s);
  if (ext === "pdf") return "📄";
  if (ext === "ppt" || ext === "pptx") return "📊";
  return "📎";
}
function fileNameFromUrl(url) {
  try {
    const pathPart = decodeURIComponent(String(url).split("?")[0]);
    const lastSeg = pathPart.split("%2F").pop().split("/").pop();
    return lastSeg.replace(/^\d+_[a-z0-9]+_/i, "") || "첨부파일";
  } catch (e) { return "첨부파일"; }
}
// 이미지는 예전처럼 확대해서 볼 수 있는 갤러리로, PDF·PPT 등은 클릭하면 새 탭에서 열리는 파일 카드로 보여줍니다.
function renderAttachmentGallery(urls) {
  if (!urls || !urls.length) return "";
  return `<div class="meeting-gallery">${urls.map(url => {
    if (isImageFile(url)) {
      return `<span class="img-zoom-wrap"><img src="${url}" class="meeting-img" data-zoom="0" loading="lazy" onclick="cycleMeetingImgZoom(this)"></span>`;
    }
    return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:8px;padding:10px 14px;background:#F4FAEF;border:1px solid var(--border);border-radius:10px;font-size:12.5px;color:var(--blue-deep);font-weight:700;text-decoration:none;max-width:220px;">
      <span style="font-size:18px;">${fileIconFor(url)}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(fileNameFromUrl(url))}</span>
    </a>`;
  }).join("")}</div>`;
}

/* ===================== 사용자 정의 폴더 - 4칸 그리드 보기 (순서는 ▲▼로 직접 조정) ===================== */
async function renderFolderGrid(section) {
  const main = document.getElementById("mainContent");
  const branchId = state.branchFilter[section.key];
  const branchLabel = section.hasBranchSubmenu
    ? (canViewAllRole()
        ? (branchId ? " · " + (state.branches.find(b => b.id === branchId)?.name || "") : " · 전체")
        : " · " + (state.profile.branchName || ""))
    : "";
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}${branchLabel}</h1>
        <p>${section.desc}</p>
      </div>
      <div style="display:flex;gap:8px;">
        ${section.extraLink ? `<a href="${section.extraLink.url}" target="_blank" rel="noopener" class="btn small secondary" style="text-decoration:none;display:inline-flex;align-items:center;">${escapeHtml(section.extraLink.label)}</a>` : ""}
        ${canWriteSection(section) ? `<button class="btn small" id="addBtn">+ 새로 등록</button>` : ""}
      </div>
    </div>
    <div id="folderGridWrap">불러오는 중...</div>`;

  if (canWriteSection(section)) {
    document.getElementById("addBtn").onclick = () => openModal(section, null);
  }

  const docs = await fetchDocs(section);
  // order 값이 있으면 그 순서대로(작은 값이 먼저), 없는 예전 게시물은 뒤로 보내고 최신순으로 정렬합니다.
  docs.sort((a, b) => {
    const oa = a.order !== undefined ? a.order : Infinity;
    const ob = b.order !== undefined ? b.order : Infinity;
    if (oa !== ob) return oa - ob;
    return (b.createdAt || "").localeCompare(a.createdAt || "");
  });

  const wrap = document.getElementById("folderGridWrap");
  if (!docs.length) {
    wrap.innerHTML = `<div class="card"><div class="empty-state"><div class="shape"></div>아직 등록된 게시물이 없습니다.</div></div>`;
    return;
  }

  const stripHtml = (html) => (html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const previewField = section.fields.find(f => f.type === "richtext" || f.type === "textarea");
  const imageField = section.fields.find(f => f.type === "imageUpload");
  const fieldMap = Object.fromEntries(section.fields.map(f => [f.key, f]));
  const metaKeys = (section.headerFields || []).filter(k => k !== "title");

  wrap.innerHTML = `<div class="folder-grid">${docs.map((d, i) => {
    const editable = canEditDoc(section, d);
    const preview = previewField ? stripHtml(d[previewField.key]) : "";
    const attachments = imageField ? (d[imageField.key] || []).filter(Boolean) : [];
    const thumbUrl = attachments[0] || "";
    const thumbIsImage = thumbUrl && isImageFile(thumbUrl);
    const uploadDate = (d.createdAt || d.updatedAt || "").slice(0, 10);
    const metaParts = metaKeys.map(k => {
      const f = fieldMap[k];
      if (f && f.type === "importanceSelect") return d[k] === "yes" ? "🔴 중요" : "";
      return d[k] ? escapeHtml(d[k]) : "";
    }).filter(Boolean);
    if (uploadDate) metaParts.push("업로드: " + escapeHtml(uploadDate));
    return `<div class="card folder-grid-card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
        <div style="font-weight:800;font-size:14px;cursor:pointer;flex:1;" data-view="${d.id}">${escapeHtml(d.title || "(제목 없음)")}</div>
        ${editable ? `<div style="display:flex;flex-direction:column;">
          <button class="icon-btn" style="padding:0 4px;line-height:1.3;" data-move="up" data-id="${d.id}" ${i === 0 ? "disabled" : ""}>▲</button>
          <button class="icon-btn" style="padding:0 4px;line-height:1.3;" data-move="down" data-id="${d.id}" ${i === docs.length - 1 ? "disabled" : ""}>▼</button>
        </div>` : ""}
      </div>
      ${metaParts.length ? `<div style="font-size:11px;color:var(--text-muted);margin:4px 0 8px;">${metaParts.join(" · ")}</div>` : ""}
      ${thumbIsImage
        ? `<img src="${thumbUrl}" style="width:100%;height:110px;object-fit:cover;border-radius:8px;margin-bottom:8px;cursor:pointer;" data-view="${d.id}">`
        : (thumbUrl ? `<div style="display:flex;align-items:center;gap:6px;padding:8px 10px;background:#F4FAEF;border:1px solid var(--border);border-radius:8px;margin-bottom:8px;cursor:pointer;font-size:12px;color:var(--blue-deep);font-weight:700;" data-view="${d.id}"><span style="font-size:16px;">${fileIconFor(thumbUrl)}</span><span>첨부파일 ${attachments.length}개</span></div>` : "")}
      ${preview ? `<div style="font-size:12.5px;color:var(--text-main);cursor:pointer;line-height:1.5;min-height:20px;" data-view="${d.id}">${escapeHtml(preview.slice(0, 60))}${preview.length > 60 ? "…" : ""}</div>` : ""}
      ${editable ? `<div style="margin-top:10px;display:flex;gap:10px;justify-content:flex-end;">
        <button class="icon-btn" data-act="edit" data-id="${d.id}">수정</button>
        <button class="icon-btn danger" data-act="del" data-id="${d.id}">삭제</button>
      </div>` : ""}
    </div>`;
  }).join("")}</div>`;

  wrap.querySelectorAll("[data-view]").forEach(el => {
    el.onclick = () => openFolderEntryDetailModal(section, docs.find(d => d.id === el.dataset.view));
  });
  wrap.querySelectorAll('[data-act="edit"]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); openModal(section, docs.find(d => d.id === btn.dataset.id)); };
  });
  wrap.querySelectorAll('[data-act="del"]').forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      if (!confirm("정말 삭제하시겠습니까?")) return;
      await deleteDoc(doc(db, section.collectionName, btn.dataset.id));
      showToast("삭제되었습니다.");
      renderSection(section.key);
    };
  });
  wrap.querySelectorAll("[data-move]").forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); moveFolderEntry(section, docs, btn.dataset.id, btn.dataset.move); };
  });
}

async function moveFolderEntry(section, entries, id, direction) {
  const index = entries.findIndex(e => e.id === id);
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= entries.length) return;
  // 두 항목의 order 값을 그냥 맞바꾸지 않고, 전체를 0,1,2...로 다시 매겨서
  // 예전 게시물처럼 order가 아예 없던 경우에도 클릭 즉시 확실히 반영되게 합니다.
  const reordered = [...entries];
  [reordered[index], reordered[swapWith]] = [reordered[swapWith], reordered[index]];
  await Promise.all(reordered.map((e, i) => updateDoc(doc(db, section.collectionName, e.id), { order: i })));
  renderSection(section.key);
}

function openFolderEntryDetailModal(section, entry) {
  const root = document.getElementById("modalRoot");
  const canEdit = canEditDoc(section, entry);
  const uploadDate = (entry.createdAt || entry.updatedAt || "").slice(0, 10);
  const imageField = section.fields.find(f => f.type === "imageUpload");
  const images = (imageField && entry[imageField.key]) || [];

  const bodyHtml = section.fields
    .filter(f => f.key !== "title" && f.type !== "imageUpload" && f.type !== "branchSelect")
    .map(f => {
      const val = entry[f.key];
      if (f.type === "importanceSelect") {
        return val === "yes" ? `<p style="margin:0 0 12px;"><span class="pill important">중요</span></p>` : "";
      }
      if (!val) return "";
      if (f.type === "link") {
        return `<p style="margin-bottom:14px;"><a href="${escapeHtml(val)}" target="_blank" rel="noopener" style="color:var(--blue-deep);font-weight:700;">${escapeHtml(f.label)} 열기 ↗</a></p>`;
      }
      const display = f.type === "richtext" ? sanitizeRichHtml(val) : escapeHtml(val).replace(/\n/g, "<br>");
      return `<div style="margin-bottom:12px;"><div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:4px;">${f.label}</div><div class="rich-content">${display}</div></div>`;
    }).join("");

  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal" style="max-width:1280px;">
      <h3>${escapeHtml(entry.title || "")}</h3>
      ${uploadDate ? `<div style="font-size:12px;color:var(--text-muted);margin-bottom:14px;">업로드: ${escapeHtml(uploadDate)}</div>` : ""}
      ${bodyHtml || `<p style="color:var(--text-muted);font-size:13px;">등록된 내용이 없습니다.</p>`}
      ${renderAttachmentGallery(images)}
      <div class="grid-2" style="margin-top:16px;">
        <button type="button" class="btn secondary" id="closeDetailBtn">닫기</button>
        ${canEdit ? `<button type="button" class="btn" id="editFromDetailBtn">수정</button>` : ""}
      </div>
    </div></div>`;
  document.getElementById("closeDetailBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  if (canEdit) {
    document.getElementById("editFromDetailBtn").onclick = () => openModal(section, entry);
  }
}
// 지점 원장 미팅 일지 맨 위에 고정으로 띄우는 "팀장 미팅 주차별 주제" 안내입니다.
// Firestore(siteLinks/directorMeetingTopics)에 저장된 값을 불러오고, 아직 저장된 적이 없으면 아래 기본값을 보여줍니다.
// 팀장 화면에서 "수정" 버튼으로 직접 고칠 수 있습니다.
const DIRECTOR_MEETING_WEEKLY_TOPICS_DEFAULT = [
  { week: "1주차 전체 회의 + 팀회의", topic: "유입지표(DB) 기입" },
  { week: "2주차 오프라인 2시간", topic: "지난달 포커싱 성찰, 지난달 지표분석, 이번달 포커싱 진행 상황, 다음달 포커싱 수립" },
  { week: "3주차 온라인 1시간", topic: "종료분석, 유입분석(초기학생 브리핑, 지점 DB), 에듀큐브 상담일지, 에듀큐브 신호등 체크" },
  { week: "4주차 온라인 1시간", topic: "이번달 포커싱 진행 상황, 다음달 포커싱 진행 상황, 지난달 손익계산서 분석, 본사 고객만족도조사 리뷰" }
];
async function loadDirectorMeetingTopics() {
  try {
    const snap = await getDoc(doc(db, "siteLinks", "directorMeetingTopics"));
    if (snap.exists() && Array.isArray(snap.data().topics) && snap.data().topics.length) return snap.data().topics;
  } catch (err) { /* 무시하고 기본값 사용 */ }
  return DIRECTOR_MEETING_WEEKLY_TOPICS_DEFAULT;
}
async function renderDirectorMeetingTopicsInto(wrap) {
  const topics = await loadDirectorMeetingTopics();
  const isLeader = state.profile.role === "leader";
  wrap.innerHTML = `<div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <h2 style="margin:0;">팀장 미팅 주차별 주제</h2>
      ${isLeader ? `<button type="button" class="icon-btn" id="editDirectorTopicsBtn">✎ 수정</button>` : ""}
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${topics.map(t => `<div style="display:flex;gap:10px;align-items:baseline;">
        <span class="pill normal" style="flex-shrink:0;white-space:nowrap;">${escapeHtml(t.week)}</span>
        <span style="font-size:13.5px;line-height:1.6;">${escapeHtml(t.topic)}</span>
      </div>`).join("")}
    </div>
  </div>`;
  if (isLeader) {
    document.getElementById("editDirectorTopicsBtn").onclick = () => {
      openDirectorMeetingTopicsModal(topics, async (newTopics) => {
        await setDoc(doc(db, "siteLinks", "directorMeetingTopics"), { topics: newTopics, updatedAt: new Date().toISOString(), updatedBy: state.profile.name });
        renderDirectorMeetingTopicsInto(wrap);
      });
    };
  }
}
function openDirectorMeetingTopicsModal(topics, onSave) {
  const root = document.getElementById("modalRoot");
  const rowHtml = (t, i) => `<div class="field" data-topic-row="${i}" style="border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:10px;">
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <label style="margin-bottom:4px;">주차 표시</label>
      <button type="button" class="icon-btn danger" data-remove-row="${i}" title="이 줄 삭제">삭제</button>
    </div>
    <input type="text" class="topicWeekInput" placeholder="예: 1주차 전체 회의 + 팀회의" value="${escapeHtml(t.week || "")}">
    <label style="margin:8px 0 4px;display:block;">내용</label>
    <textarea class="topicContentInput" rows="2" placeholder="예: 유입지표(DB) 기입">${escapeHtml(t.topic || "")}</textarea>
  </div>`;
  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal" style="max-width:520px;">
      <h3>팀장 미팅 주차별 주제 수정</h3>
      <form id="topicsForm">
        <div id="topicsRowsWrap">${topics.map(rowHtml).join("")}</div>
        <button type="button" class="btn small secondary" id="addTopicRowBtn" style="margin-bottom:10px;">+ 줄 추가</button>
        <div class="grid-2">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn">저장</button>
        </div>
      </form>
    </div></div>`;
  const rowsWrap = document.getElementById("topicsRowsWrap");
  let rowCount = topics.length;
  const bindRemoveButtons = () => {
    rowsWrap.querySelectorAll("[data-remove-row]").forEach(btn => {
      btn.onclick = () => { btn.closest("[data-topic-row]").remove(); };
    });
  };
  bindRemoveButtons();
  document.getElementById("addTopicRowBtn").onclick = () => {
    rowsWrap.insertAdjacentHTML("beforeend", rowHtml({ week: "", topic: "" }, rowCount++));
    bindRemoveButtons();
  };
  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("topicsForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const newTopics = [...rowsWrap.querySelectorAll("[data-topic-row]")].map(rowEl => ({
      week: rowEl.querySelector(".topicWeekInput").value.trim(),
      topic: rowEl.querySelector(".topicContentInput").value.trim()
    })).filter(t => t.week || t.topic);
    root.innerHTML = "";
    await onSave(newTopics);
  });
}

/* ===================== 연간 운영 · 월별 원장 TIP =====================
   구글시트 "2027 월별 원장 TIP"(달마다 "이렇게 해" / "안 하면 이런 일이 벌어져")에,
   "연간지점운영일정_2027"(학기·방학·주말 운영시간, 휴무일, 행사일)의 날짜별 메모를
   해당 월에 합쳐서 하나의 화면으로 보여줍니다.
   Firestore(siteLinks/yearTip)에 저장되고, 아직 저장된 적이 없으면 아래 기본값을 보여줍니다.
   팀장만 "전체 수정"으로 고칠 수 있고, 원장님(팀원)·뷰어는 읽기만 할 수 있습니다.
   주의: "연간지점운영일정_2027" 원본은 2027년 3월~2028년 2월(학사년도) 기준이라, 1월·2월 칸에는
   아직 해당 학사년도 자료가 없어서 "이번달 일정" 줄을 비워뒀습니다. (연간지점운영일정_2026 파일을
   주시면 1월·2월도 채울 수 있어요)
*/
const YEAR_CALENDAR_2027 = [{"month":"2027년 3월","weeks":[[{"day":1,"type":"closed","label":"삼일절"},{"day":2,"type":"semester"},{"day":3,"type":"semester"},{"day":4,"type":"semester"},{"day":5,"type":"semester"},{"day":6,"type":"saturday"},{"day":7,"type":"closed"}],[{"day":8,"type":"semester"},{"day":9,"type":"semester"},{"day":10,"type":"semester"},{"day":11,"type":"semester"},{"day":12,"type":"semester"},{"day":13,"type":"saturday"},{"day":14,"type":"closed"}],[{"day":15,"type":"semester"},{"day":16,"type":"semester"},{"day":17,"type":"semester"},{"day":18,"type":"semester"},{"day":19,"type":"semester"},{"day":20,"type":"saturday"},{"day":21,"type":"closed"}],[{"day":22,"type":"semester"},{"day":23,"type":"semester"},{"day":24,"type":"semester"},{"day":25,"type":"semester"},{"day":26,"type":"semester"},{"day":27,"type":"saturday"},{"day":28,"type":"closed"}],[{"day":29,"type":"semester"},{"day":30,"type":"semester"},{"day":31,"type":"semester"},{"day":1,"type":"semester","adjacent":true},{"day":2,"type":"semester","adjacent":true},{"day":3,"type":"saturday","adjacent":true},{"day":4,"type":"closed","adjacent":true}]],"note":"(5주 적용)"},{"month":"2027년 4월","weeks":[[{"day":5,"type":"semester"},{"day":6,"type":"semester"},{"day":7,"type":"semester"},{"day":8,"type":"semester"},{"day":9,"type":"semester"},{"day":10,"type":"saturday"},{"day":11,"type":"closed"}],[{"day":12,"type":"semester"},{"day":13,"type":"semester"},{"day":14,"type":"semester"},{"day":15,"type":"semester"},{"day":16,"type":"semester"},{"day":17,"type":"saturday"},{"day":18,"type":"saturday"}],[{"day":19,"type":"semester"},{"day":20,"type":"semester"},{"day":21,"type":"semester"},{"day":22,"type":"semester"},{"day":23,"type":"semester"},{"day":24,"type":"saturday"},{"day":25,"type":"saturday"}],[{"day":26,"type":"semester"},{"day":27,"type":"semester"},{"day":28,"type":"semester"},{"day":29,"type":"semester"},{"day":30,"type":"semester"},{"day":1,"type":"saturday","adjacent":true},{"day":2,"type":"saturday","adjacent":true}]],"note":null},{"month":"2027년 5월","weeks":[[{"day":3,"type":"semester","label":"근로자의날 대체공휴일 (1/2근무)"},{"day":4,"type":"semester"},{"day":5,"type":"semester","label":"어린이날 (1/2근무)"},{"day":6,"type":"semester"},{"day":7,"type":"semester"},{"day":8,"type":"saturday"},{"day":9,"type":"closed"}],[{"day":10,"type":"semester"},{"day":11,"type":"semester"},{"day":12,"type":"semester"},{"day":13,"type":"semester","label":"석가탄신일 (1/2근무)"},{"day":14,"type":"semester"},{"day":15,"type":"saturday"},{"day":16,"type":"closed"}],[{"day":17,"type":"semester"},{"day":18,"type":"semester"},{"day":19,"type":"semester"},{"day":20,"type":"semester"},{"day":21,"type":"semester"},{"day":22,"type":"saturday"},{"day":23,"type":"closed"}],[{"day":24,"type":"semester"},{"day":25,"type":"semester"},{"day":26,"type":"semester"},{"day":27,"type":"semester"},{"day":28,"type":"semester"},{"day":29,"type":"saturday"},{"day":30,"type":"closed"}]],"note":null},{"month":"2027년 6월","weeks":[[{"day":31,"type":"semester","adjacent":true},{"day":1,"type":"semester"},{"day":2,"type":"semester"},{"day":3,"type":"semester"},{"day":4,"type":"closed","label":"상상상생데이"},{"day":5,"type":"saturday"},{"day":6,"type":"closed"}],[{"day":7,"type":"semester"},{"day":8,"type":"semester"},{"day":9,"type":"semester"},{"day":10,"type":"semester"},{"day":11,"type":"semester"},{"day":12,"type":"saturday"},{"day":13,"type":"closed"}],[{"day":14,"type":"semester"},{"day":15,"type":"semester"},{"day":16,"type":"semester"},{"day":17,"type":"semester"},{"day":18,"type":"semester"},{"day":19,"type":"saturday"},{"day":20,"type":"saturday"}],[{"day":21,"type":"semester"},{"day":22,"type":"semester"},{"day":23,"type":"semester"},{"day":24,"type":"semester"},{"day":25,"type":"semester"},{"day":26,"type":"saturday"},{"day":27,"type":"saturday"}],[{"day":28,"type":"semester"},{"day":29,"type":"semester"},{"day":30,"type":"semester"},{"day":1,"type":"semester","adjacent":true},{"day":2,"type":"semester","adjacent":true},{"day":3,"type":"saturday","adjacent":true},{"day":4,"type":"saturday","adjacent":true}]],"note":"(5주 적용)"},{"month":"2027년 7월","weeks":[[{"day":5,"type":"semester"},{"day":6,"type":"semester"},{"day":7,"type":"semester"},{"day":8,"type":"semester"},{"day":9,"type":"semester"},{"day":10,"type":"saturday"},{"day":11,"type":"saturday"}],[{"day":12,"type":"semester"},{"day":13,"type":"semester"},{"day":14,"type":"semester"},{"day":15,"type":"semester"},{"day":16,"type":"semester"},{"day":17,"type":"closed"},{"day":18,"type":"closed"}],[{"day":19,"type":"vacation","label":"제헌절 대체공휴일 (1/2근무)"},{"day":20,"type":"vacation"},{"day":21,"type":"vacation"},{"day":22,"type":"vacation"},{"day":23,"type":"vacation"},{"day":24,"type":"closed"},{"day":25,"type":"closed"}],[{"day":26,"type":"vacation"},{"day":27,"type":"vacation"},{"day":28,"type":"vacation"},{"day":29,"type":"vacation"},{"day":30,"type":"vacation"},{"day":31,"type":"closed"},{"day":1,"type":"closed","adjacent":true}]],"note":null},{"month":"2027년 8월","weeks":[[{"day":2,"type":"vacation"},{"day":3,"type":"vacation"},{"day":4,"type":"vacation"},{"day":5,"type":"vacation"},{"day":6,"type":"vacation"},{"day":7,"type":"closed","label":"가치토크"},{"day":8,"type":"closed"}],[{"day":9,"type":"vacation"},{"day":10,"type":"vacation"},{"day":11,"type":"vacation"},{"day":12,"type":"vacation"},{"day":13,"type":"vacation"},{"day":14,"type":"closed"},{"day":15,"type":"closed"}],[{"day":16,"type":"semester","label":"광복절 대체공휴일 (1/2근무)"},{"day":17,"type":"semester"},{"day":18,"type":"semester"},{"day":19,"type":"semester"},{"day":20,"type":"semester"},{"day":21,"type":"saturday"},{"day":22,"type":"closed"}],[{"day":23,"type":"semester"},{"day":24,"type":"semester"},{"day":25,"type":"semester"},{"day":26,"type":"semester"},{"day":27,"type":"semester"},{"day":28,"type":"saturday"},{"day":29,"type":"closed"}]],"note":null},{"month":"2027년 9월","weeks":[[{"day":30,"type":"semester","adjacent":true},{"day":31,"type":"semester","adjacent":true},{"day":1,"type":"semester"},{"day":2,"type":"semester"},{"day":3,"type":"semester"},{"day":4,"type":"saturday"},{"day":5,"type":"closed"}],[{"day":6,"type":"semester"},{"day":7,"type":"semester"},{"day":8,"type":"semester"},{"day":9,"type":"semester"},{"day":10,"type":"semester"},{"day":11,"type":"saturday","label":"승진자 디너"},{"day":12,"type":"closed"}],[{"day":13,"type":"semester"},{"day":14,"type":"closed","label":"추석 휴무"},{"day":15,"type":"closed","label":"추석 휴무"},{"day":16,"type":"closed","label":"추석 휴무"},{"day":17,"type":"semester"},{"day":18,"type":"saturday"},{"day":19,"type":"saturday"}],[{"day":20,"type":"semester"},{"day":21,"type":"semester"},{"day":22,"type":"semester"},{"day":23,"type":"semester"},{"day":24,"type":"semester"},{"day":25,"type":"saturday"},{"day":26,"type":"saturday"}],[{"day":27,"type":"semester"},{"day":28,"type":"semester"},{"day":29,"type":"semester"},{"day":30,"type":"semester"},{"day":1,"type":"semester","adjacent":true},{"day":2,"type":"saturday","adjacent":true},{"day":3,"type":"saturday","adjacent":true}]],"note":"(5주 적용)"},{"month":"2027년 10월","weeks":[[{"day":4,"type":"semester","label":"개천절 대체공휴일 (1/2근무)"},{"day":5,"type":"semester"},{"day":6,"type":"semester"},{"day":7,"type":"semester"},{"day":8,"type":"semester"},{"day":9,"type":"saturday","label":"한글날 (주말근무)"},{"day":10,"type":"saturday"}],[{"day":11,"type":"semester","label":"한글날 대체공휴일 (1/2근무)"},{"day":12,"type":"semester"},{"day":13,"type":"semester"},{"day":14,"type":"semester"},{"day":15,"type":"semester"},{"day":16,"type":"saturday"},{"day":17,"type":"closed"}],[{"day":18,"type":"semester"},{"day":19,"type":"semester"},{"day":20,"type":"semester"},{"day":21,"type":"semester"},{"day":22,"type":"semester"},{"day":23,"type":"saturday"},{"day":24,"type":"closed"}],[{"day":25,"type":"semester"},{"day":26,"type":"semester"},{"day":27,"type":"semester"},{"day":28,"type":"semester"},{"day":29,"type":"semester"},{"day":30,"type":"saturday"},{"day":31,"type":"saturday"}]],"note":null},{"month":"2027년 11월","weeks":[[{"day":1,"type":"semester"},{"day":2,"type":"semester"},{"day":3,"type":"semester"},{"day":4,"type":"semester","label":"원장 워크샵"},{"day":5,"type":"semester"},{"day":6,"type":"saturday"},{"day":7,"type":"saturday"}],[{"day":8,"type":"semester"},{"day":9,"type":"semester"},{"day":10,"type":"semester"},{"day":11,"type":"semester"},{"day":12,"type":"semester"},{"day":13,"type":"saturday"},{"day":14,"type":"closed"}],[{"day":15,"type":"semester"},{"day":16,"type":"semester"},{"day":17,"type":"semester"},{"day":18,"type":"semester"},{"day":19,"type":"semester"},{"day":20,"type":"saturday"},{"day":21,"type":"saturday"}],[{"day":22,"type":"semester"},{"day":23,"type":"semester"},{"day":24,"type":"semester"},{"day":25,"type":"semester"},{"day":26,"type":"semester"},{"day":27,"type":"saturday"},{"day":28,"type":"saturday"}]],"note":null},{"month":"2027년 12월","weeks":[[{"day":29,"type":"semester","adjacent":true},{"day":30,"type":"semester","adjacent":true},{"day":1,"type":"semester"},{"day":2,"type":"semester"},{"day":3,"type":"semester"},{"day":4,"type":"saturday"},{"day":5,"type":"saturday"}],[{"day":6,"type":"semester"},{"day":7,"type":"semester"},{"day":8,"type":"semester"},{"day":9,"type":"semester"},{"day":10,"type":"semester"},{"day":11,"type":"saturday"},{"day":12,"type":"saturday"}],[{"day":13,"type":"semester"},{"day":14,"type":"semester"},{"day":15,"type":"semester"},{"day":16,"type":"semester"},{"day":17,"type":"semester","label":"성찰스타데이"},{"day":18,"type":"saturday"},{"day":19,"type":"closed"}],[{"day":20,"type":"semester"},{"day":21,"type":"semester"},{"day":22,"type":"semester"},{"day":23,"type":"semester"},{"day":24,"type":"semester"},{"day":25,"type":"closed"},{"day":26,"type":"closed"}]],"note":null},{"month":"2028년 1월","weeks":[[{"day":27,"type":"closed","adjacent":true},{"day":28,"type":"vacation","adjacent":true},{"day":29,"type":"vacation","adjacent":true},{"day":30,"type":"vacation","adjacent":true},{"day":31,"type":"vacation","adjacent":true},{"day":1,"type":"closed"},{"day":2,"type":"closed"}],[{"day":3,"type":"vacation"},{"day":4,"type":"vacation"},{"day":5,"type":"vacation"},{"day":6,"type":"vacation"},{"day":7,"type":"vacation"},{"day":8,"type":"closed"},{"day":9,"type":"closed"}],[{"day":10,"type":"vacation"},{"day":11,"type":"vacation"},{"day":12,"type":"vacation"},{"day":13,"type":"vacation"},{"day":14,"type":"vacation"},{"day":15,"type":"closed"},{"day":16,"type":"closed"}],[{"day":17,"type":"vacation"},{"day":18,"type":"vacation"},{"day":19,"type":"vacation"},{"day":20,"type":"vacation"},{"day":21,"type":"vacation"},{"day":22,"type":"closed"},{"day":23,"type":"closed"}],[{"day":24,"type":"vacation"},{"day":25,"type":"vacation"},{"day":26,"type":"closed","label":"설연휴"},{"day":27,"type":"closed","label":"설연휴"},{"day":28,"type":"closed","label":"설연휴"},{"day":29,"type":"closed"},{"day":30,"type":"closed"}]],"note":"(5주 적용)"},{"month":"2028년 2월","weeks":[[{"day":31,"type":"vacation","adjacent":true},{"day":1,"type":"vacation"},{"day":2,"type":"vacation"},{"day":3,"type":"vacation"},{"day":4,"type":"vacation"},{"day":5,"type":"closed"},{"day":6,"type":"closed"}],[{"day":7,"type":"vacation"},{"day":8,"type":"vacation"},{"day":9,"type":"vacation"},{"day":10,"type":"vacation"},{"day":11,"type":"vacation"},{"day":12,"type":"closed"},{"day":13,"type":"closed"}],[{"day":14,"type":"vacation"},{"day":15,"type":"vacation"},{"day":16,"type":"vacation"},{"day":17,"type":"vacation"},{"day":18,"type":"closed","label":"연간 총회(지점 휴무)"},{"day":19,"type":"closed"},{"day":20,"type":"closed"}],[{"day":21,"type":"vacation"},{"day":22,"type":"vacation"},{"day":23,"type":"vacation"},{"day":24,"type":"vacation"},{"day":25,"type":"vacation"},{"day":26,"type":"closed"},{"day":27,"type":"closed"}]],"note":null}];
const YEAR_CAL_TYPE_STYLE = {
  semester: { bg: "#43A047", fg: "#fff", label: "학기 운영(평일) 13~22시" },
  vacation: { bg: "#FDD835", fg: "#2A2230", label: "방학 운영(평일) 08~22시(사이)" },
  saturday: { bg: "#1E88E5", fg: "#fff", label: "주말 운영(토) 11~19시" },
  closed: { bg: "#E53935", fg: "#fff", label: "지점 휴무일" }
};
function yearCalLegendHtml() {
  return `<div style="display:flex;flex-wrap:wrap;gap:10px;">
    ${Object.values(YEAR_CAL_TYPE_STYLE).map(v => `<span style="display:flex;align-items:center;gap:6px;font-size:12px;"><span style="width:14px;height:14px;border-radius:4px;background:${v.bg};border:1px solid var(--border);display:inline-block;"></span>${v.label}</span>`).join("")}
  </div>`;
}
// 달력은 칸 안에 글자를 길게 넣으면 넘치니까, 칸에는 날짜·색(+마우스 올리면 보이는 설명)만 넣고
// 그 날의 행사 이름은 "주요 행사" 목록으로 따로 뽑아서 보여줍니다. (events)
function renderMiniCalendarHtml(calMonth) {
  if (!calMonth) return { html: "", events: [] };
  const events = [];
  calMonth.weeks.forEach(week => week.forEach(c => {
    if (c && c.label && !c.adjacent) events.push({ day: c.day, label: c.label });
  }));
  const weekRows = calMonth.weeks.map(week => `<tr>${week.map(c => {
    if (!c) return `<td></td>`;
    const style = YEAR_CAL_TYPE_STYLE[c.type] || { bg: "#fff", fg: "#2A2230" };
    const dim = c.adjacent ? "opacity:0.4;" : "";
    const title = c.label ? ` title="${escapeHtml(c.label)}"` : "";
    return `<td${title} style="background:${style.bg};color:${style.fg || "#2A2230"};${dim}text-align:center;padding:5px 2px;font-size:12px;font-weight:700;border:1px solid #fff;">${c.day}</td>`;
  }).join("")}</tr>`).join("");
  const html = `<div style="font-weight:800;font-size:12.5px;margin-bottom:6px;">${escapeHtml(calMonth.month)}${calMonth.note ? ` <span class="pill normal" style="font-size:10px;">${escapeHtml(calMonth.note)}</span>` : ""}</div>
    <table style="width:100%;border-collapse:collapse;min-width:200px;">
      <thead><tr>${["月","火","水","木","金","土","日"].map(d => `<th style="font-size:10.5px;color:var(--text-muted);padding:2px;">${d}</th>`).join("")}</tr></thead>
      <tbody>${weekRows}</tbody>
    </table>`;
  return { html, events };
}
function monthEventsListHtml(events) {
  if (!events.length) return "";
  return `<div style="font-size:12px;font-weight:800;color:var(--text-main);margin-bottom:6px;">주요 행사</div>
    <ul style="margin:0;padding-left:16px;display:flex;flex-direction:column;gap:3px;">
      ${events.map(e => `<li style="font-size:12px;line-height:1.5;"><b>${e.day}일</b> ${escapeHtml(e.label)}</li>`).join("")}
    </ul>`;
}

const YEAR_TIP_DEFAULT = {
  year: "2027",
  intro: [
    { title: "수시 접수", body: "9/20~23이 접수 기간이야. 2학기 중간고사(9말 10초) 직전이고 추석 휴무(9/14~16) 바로 다음 주니까 미리 준비해!" },
    { title: "하반기 모평", body: "9월 모평이 8월 말로 당겨져. 수시 접수 전에 나오는 성적표로 수능 최저 충족 가능성을 확인하고 지원시켜!" },
    { title: "대입 개편", body: "새 고3이 개편 대입의 첫 세대야(통합형 수능, 내신 5등급제). 작년 합격선을 그대로 쓰지 마!" }
  ],
  principles: "기본 운영시간은 학기 중 평일 13:00~22:00, 방학 중 평일 08:00~22:00(사이), 토요일(주말) 11:00~19:00이고, 일요일은 기본 휴무예요. 단 중간·기말고사 대비 기간엔 일요일도 1학기 때는 각각 4주, 2학기 때는 최대 6주까지 추가로 열어요(5주 연속 오픈은 안 돼요). 달력에 '(5주)'라고 적힌 달은 그 달에 5주차가 있다는 표시예요.",
  months: [
    { month: "1월", schedule: "",
      doThis: "1. 단기등록은 계속 받지 마! 쫄리지 마!\n2. 방학 등록 상담 때 3월 이후 계획까지 함께 제시해.\n3. 상반기 임팩트 학생 / 셀프리더 타겟팅 해서 방학동안 특별함을 선사해",
      elseText: "1. 방학만 하고 빠져나가서 3월에 학생 수가 뚝 떨어져. 매니저는 성과도 못 보고 지쳐.\n2. 학부모가 방학 특강쯤으로 생각해서 개학하자마자 그만둬.\n3. 나중에 변화된 아이들 못 만들고 아무 생각없이 VLT 검사 후 운만 바라게 돼" },
    { month: "2월", schedule: "",
      doThis: "1. 특성화고·재수생 개별지도 홍보를 기획해(1~2주차).\n2. 홍보 전에 바뀐 특성화고 특별전형 동일계열 기준을 꼭 확인해!\n3. 예체능 학생 일정을 꼼꼼히 확인하고, 예체능 학원보다 먼저 학습의 중요성을 강조해!\n4. 고3 입시 방향을 정해서 학부모님과 면담해.\n5. 연간총회의 대표 키노트의 핵심 내용을 정리하고 어떻게 반영할지 구체적인 실행 계획을 세워!!",
      elseText: "1. 3월에 기획하면 이미 다른 곳에 등록한 뒤야.\n2. 지원할 수 없는 전형을 안내하게 돼. 신뢰를 한 번에 잃어.\n3. 예체능 학원이 시간표를 먼저 차지해서 남는 시간에만 오게 돼. 결국 성적도 출석도 무너져.\n4. 학생, 학부모, 매니저가 서로 다른 목표로 달려. 9월 원서 쓸 때 갈등이 터져.\n5. 내년 총회 시상식에서 박수만 치다가 나올 수 있어." },
    { month: "3월", schedule: "3/1(월) 삼일절 휴무예요.",
      doThis: "1. 고1 첫 모의고사를 타깃으로 홍보해(복회 포함).\n2. 고1 학부모(엄마/아빠)와 학생을 함께 상담해.\n3. 첫 모의고사 상담은 성적보다 공부 습관으로 해.\n4. 상반기 인사평가 객관적 평가 중간 점검을 해",
      elseText: "1. 고1 학부모가 가장 불안해서 움직일 때를 놓쳐. 다음 기회는 중간고사 이후야.\n2. 집에서 말이 엇갈려. 상담에 안 온 쪽이 그만두자고 해도 막을 근거가 없어.\n3. 주로 중학교 범위라 잘 본 학생은 방심해. 중간고사에서 떨어지면 우리 탓이 돼.\n4. 나중에 자기 인사평가 안 챙겨줬다고 투덜거릴 수 있어" },
    { month: "4월", schedule: "4/3 승진자 디너(17~20시) · 1학기 중간고사는 4월말~5월초예요.",
      doThis: "1. 위기 학부모는 시험 전에 내방시켜!\n2. 여름방학 프로그램을 기획해(4월 말).\n3. 다함께 독서토론으로 책을 통한 성장을 도모해.",
      elseText: "1. 시험 후에 만나면 해명 자리가 돼. 성적이 떨어졌으면 이미 그만둘 마음으로 와.\n2. 5월 초 홍보가 밀려. 그사이 학부모는 다른 학원 여름 특강을 예약해.\n3. 매니저가 하던 방식만 반복해. 상담의 깊이가 제자리야." },
    { month: "5월", schedule: "5/3 근로자의 날·5/5 어린이날·5/13 석가탄신일은 대체공휴일로 정상오픈(1/2 근무)이에요 · 1학기 중간고사 마무리 시기예요.",
      doThis: "1. 고1 학부모는 시험 끝나면 무조건 내방시켜!\n2. 5등급제에서 등급이 갖는 의미부터 설명해.\n3. 여름방학 프로그램을 홍보해(5월 초).",
      elseText: "1. 첫 내신 충격을 집에서 혼자 해석하다가 그만둔다는 통보부터 해.\n2. 예전 9등급제로 생각해서 좋은 성적으로 착각하거나 괜히 절망해. 기말 목표도 잘못 잡아.\n3. 기말 준비에 묻혀서 홍보 시기를 놓쳐. 7월에 급하게 모집하게 돼." },
    { month: "6월", schedule: "6/4 상상상생데이 · 1학기 기말고사는 6월말~7월초예요.",
      doThis: "1. 6월 모평을 기준으로 수시·정시 방향을 잡아.\n2. 기말 전에 여름방학 등록 의사를 확인해.",
      elseText: "1. 수시도 정시도 어중간하게 준비하다가 여름방학을 날려.\n2. 기말 끝나고 물어보면 이미 다른 계획이 서 있어. 7월 이탈을 미리 못 막아." },
    { month: "7월", schedule: "7/5~7/18 프리썸머기간 · 7/19 제헌절 대체공휴일 정상오픈(1/2근무) · 7/20부터 썸머스쿨(4주, ~8/14) 시작이에요.",
      doThis: "1. 단기등록은 받지 마!\n2. 시험 전·중·후로 학부모와 긴밀히 소통해. 우선순위와 소통 역할을 분명히 해!\n3. 수시 1차 상담에서 지원 후보군을 넓게 잡되 무조건 최저가 있는 곳 2개를 선정해\n4. 하반기 임팩트 학생 / 셀프리더 타겟팅 해서 방학동안 특별함을 선사해",
      elseText: "1. 8월 말에 한꺼번에 빠져나가서 2학기를 빈자리로 시작해.\n2. 서로 연락한 줄 알고 아무도 안 해. 위기 학부모를 그만둔다는 통보 때 알게 돼.\n3. 방학 이후 공부 이유를 못찾고 방황하다가 수시 / 정시 다 망해\n4. 우리 일에 대한 보람 없이 성적에 매몰되는 팀원을 만들게 돼" },
    { month: "8월", schedule: "8/7 가치토크 · 8/16 광복절 대체공휴일 정상오픈(1/2근무) · 썸머스쿨은 8/14에 끝나요.",
      doThis: "1. 수능 D-100(8/10)을 챙겨!\n2. 8월 말 모평에 대비시켜.\n3. 수시 학생부는 8/31 기준으로 마감돼. 그 전에 점검해!",
      elseText: "1. 고3이 가장 지치는 때를 그냥 지나쳐. 마지막 100일의 긴장감을 못 만들어.\n2. 예전처럼 9월인 줄 알고 있다가 준비 없이 시험을 봐. 수능 최저 판단도 흔들려.\n3. 마감 뒤에는 빠진 내용을 발견해도 수시에 반영하기 어려워." },
    { month: "9월", schedule: "9/11 승진자 디너 · 9/14~16 추석 휴무 · 2학기 중간고사는 9월말~10월초예요.",
      doThis: "1. 수시 원서는 꼼꼼히 2중 3중으로 체크해! 매니저가 모든 것을 책임지지 말고 학생·학부모와 책임을 나눠.\n2. 최종 지원 대학은 학부모 확인을 받아서 기록으로 남겨!\n3. 고3 원서와 고1·2 시험 대비 담당을 미리 나눠.\n4. 수시 시즌에 맞춰 고3 면접 진학입시센터와 연계해.\n5. 하반기 인사평가 객관적 지표 중간 점검 해.",
      elseText: "1. 전형이나 학과를 잘못 넣으면 되돌리기 어려워. 그 책임을 매니저 혼자 떠안아.\n2. 불합격하면 \"거기 쓰라고 했잖아요\"가 돼. 남은 기록이 없으면 설명할 수가 없어.\n3. 모두 원서에 매달리다가 고1·2 중간고사를 놓쳐. 10월에 고1·2가 빠져나가.\n4. 면접 준비하하다가 다른 학생들 신경 못쓰고 2학기 중간고사 망친다.\n5. 연간 총회가 재미없어져." },
    { month: "10월", schedule: "10/4 개천절 대체공휴일 정상오픈(1/2근무) · 10/9 한글날 정상오픈(주말근무) · 10/11 한글날 대체공휴일 정상오픈(1/2근무).",
      doThis: "1. 예비고1 위기 학부모는 이달에 내방시켜!\n2. 고교설명회 자료 서칭해.\n3. 겨울방학 프로그램을 준비해.",
      elseText: "1. 11월이면 고등 학원을 이미 정한 뒤야. 중3 졸업과 함께 빠져나가.\n2. 학부모가 고교 정보를 다른 데서 듣고 와서 우리한테 물어봐. 학습 전문가로 안 보여.\n3. 11~12월에 급하게 만들게 돼. 방학 등록을 단기로 받고 싶은 유혹에 흔들려." },
    { month: "11월", schedule: "11/4 원장 워크샵이 있어요.",
      doThis: "1. 수능일 11/18(목)을 챙겨.\n2. 수능 후 고3 관리와 예비고1 전환 상담 일정을 미리 나눠!\n3. 고교설명회 자료 계속 서칭해.\n4. 지점 연간 성과 준비를 지금부터 시작해! 더 좋은 아이디어를 짜봐.",
      elseText: "1. 응원과 컨디션 관리를 놓쳐. 학생과 학부모는 그 서운함을 오래 기억해.\n2. 두 상담이 겹쳐서 하나는 펑크 나. 고3 마무리도 예비고1 등록도 다 놓쳐.\n3. 고교 선택 상담을 해 줄 마지막 시기를 놓쳐.\n4. 12월에 몰아서 만들다가 작년 내용을 복사하게 돼. 매니저 마음도 안 움직여." },
    { month: "12월", schedule: "12/17 성찰스타데이 · 12/27 성탄절 대체공휴일 휴무 · 12/28부터 윈터스쿨(9주, ~익년 2/25) 시작이에요.",
      doThis: "1. 방학은 무조건 프미로 받아! 단기등록은 안 돼! 흔들리지 마!\n2. 재수·반수 개별지도 PG를 만들어서 팀장 컨펌 받아.\n3. 수능 성적 통지일 12/10을 챙겨.\n4. 정시 컨설팅은 진학입시센터로 무조건 넘겨.\n5. 다음 해 연간일정을 공유하고, 지점 디자인을 진행해.",
      elseText: "1. 한 명 예외를 두면 너도나도 단기로 해 달라고 해. 3월에 또 학생 수가 무너져.\n2. 문의가 와도 보여 줄 게 없어. 재수생은 재수학원으로 가 버려.\n3. 정시 상담이 늦어져. 학부모가 불안해서 다른 컨설팅을 찾아가.\n4. 정시 컨설팅을 매니저가 하면 다른 아이들 겨울방학 준비하다 번-아웃 돼.\n5. 매니저가 1년 흐름을 모른 채 새해를 시작해. 매달 닥쳐서 일하게 돼." }
  ],
  footnote: "입시 날짜는 2028학년도 대입 일정(교육부·대교협 발표) 기준이야. 확정 일정은 대학별 모집요강에서 다시 확인해!"
};
async function loadYearTip() {
  try {
    const snap = await getDoc(doc(db, "siteLinks", "yearTip"));
    if (snap.exists() && Array.isArray(snap.data().months) && snap.data().months.length) return snap.data();
  } catch (err) { /* 무시하고 기본값 사용 */ }
  return YEAR_TIP_DEFAULT;
}
function bulletListHtml(text) {
  const lines = (text || "").split("\n").map(s => s.trim()).filter(Boolean);
  if (!lines.length) return "";
  return `<ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;">${lines.map(l => `<li style="font-size:12.5px;line-height:1.55;">${escapeHtml(l.replace(/^\d+\.\s*/, ""))}</li>`).join("")}</ul>`;
}
async function renderYearTip(section) {
  const main = document.getElementById("mainContent");
  const isLeader = state.profile.role === "leader";
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}</p>
      </div>
      ${isLeader ? `<button type="button" class="btn small secondary" id="editYearTipBtn">✎ 전체 수정</button>` : ""}
    </div>
    <div id="yearTipWrap">불러오는 중...</div>`;
  const data = await loadYearTip();
  const wrap = document.getElementById("yearTipWrap");
  wrap.innerHTML = `<div class="card" style="margin-bottom:14px;">
      <h2 style="margin-top:0;">${escapeHtml(data.year)}년에 먼저 알아둘 변화</h2>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${(data.intro || []).map(it => `<div><span class="pill normal" style="margin-right:8px;">${escapeHtml(it.title)}</span><span style="font-size:13px;line-height:1.6;">${escapeHtml(it.body)}</span></div>`).join("")}
      </div>
    </div>
    <div class="card" style="margin-bottom:14px;">
      <h3 style="margin-top:0;">운영 기본 원칙</h3>
      <p style="font-size:12.5px;line-height:1.6;color:var(--text-muted);margin:0 0 10px;">${escapeHtml(data.principles)}</p>
      ${yearCalLegendHtml()}
      <p style="font-size:11px;color:var(--text-muted);margin:8px 0 0;">아래 달마다 달력에 마우스를 올리면 그날 일정이 한 번 더 보여요. (1·2월 달력은 2028년 1·2월 기준이에요)</p>
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${(data.months || []).map(m => {
        const monthNum = (m.month.match(/(\d+)월/) || [])[1];
        const calMonth = YEAR_CALENDAR_2027.find(cm => (cm.month.match(/(\d+)월/) || [])[1] === monthNum);
        const { html: calHtml, events } = renderMiniCalendarHtml(calMonth);
        return `<div class="card" style="margin:0;">
          <h3 style="margin-top:0;">${escapeHtml(m.month)}</h3>
          ${m.schedule ? `<p style="font-size:12.5px;line-height:1.6;color:var(--blue-deep);font-weight:700;margin:0 0 10px;">📅 ${escapeHtml(m.schedule)}</p>` : ""}
          <div style="display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start;">
            <div style="flex:0 1 220px;width:220px;">${calHtml}</div>
            <div style="flex:0 1 200px;width:200px;">${events.length ? monthEventsListHtml(events) : ""}</div>
            <div style="flex:1 1 260px;min-width:220px;"><div style="font-size:12px;font-weight:800;color:var(--green-deep);margin-bottom:6px;">이렇게 해</div>${bulletListHtml(m.doThis)}</div>
            <div style="flex:1 1 260px;min-width:220px;"><div style="font-size:12px;font-weight:800;color:var(--danger);margin-bottom:6px;">안 하면 이런 일이 벌어져</div>${bulletListHtml(m.elseText)}</div>
          </div>
        </div>`;
      }).join("")}
    </div>
    ${data.footnote ? `<p style="font-size:11.5px;color:var(--text-muted);margin-top:14px;">${escapeHtml(data.footnote)}</p>` : ""}`;
  if (isLeader) {
    document.getElementById("editYearTipBtn").onclick = () => {
      openYearTipModal(data, async (newData) => {
        await setDoc(doc(db, "siteLinks", "yearTip"), { ...newData, updatedAt: new Date().toISOString(), updatedBy: state.profile.name });
        renderYearTip(section);
      });
    };
  }
}
function openYearTipModal(data, onSave) {
  const root = document.getElementById("modalRoot");
  const introRowHtml = (it, i) => `<div data-intro-row="${i}" style="border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:8px;">
    <div class="field" style="margin-bottom:8px;">
      <input type="text" class="introTitleInput" placeholder="예: 수시 접수" value="${escapeHtml(it.title || "")}">
    </div>
    <div class="field" style="margin-bottom:0;">
      <textarea class="introBodyInput" rows="2" placeholder="내용">${escapeHtml(it.body || "")}</textarea>
    </div>
  </div>`;
  const monthRowHtml = (m) => `<details style="border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:8px;" data-month-row="${escapeHtml(m.month)}">
    <summary style="cursor:pointer;font-weight:800;">${escapeHtml(m.month)}</summary>
    <div style="margin-top:10px;">
      <div class="field">
        <label>이번달 일정(운영 캘린더 메모)</label>
        <textarea class="monthScheduleInput" rows="2">${escapeHtml(m.schedule || "")}</textarea>
      </div>
      <div class="field">
        <label>이렇게 해 (줄마다 하나씩)</label>
        <textarea class="monthDoInput" rows="6">${escapeHtml(m.doThis || "")}</textarea>
      </div>
      <div class="field" style="margin-bottom:0;">
        <label>안 하면 이런 일이 벌어져 (줄마다 하나씩)</label>
        <textarea class="monthElseInput" rows="6">${escapeHtml(m.elseText || "")}</textarea>
      </div>
    </div>
  </details>`;
  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal" style="max-width:760px;width:92vw;max-height:86vh;overflow:auto;">
      <h3>연간 운영 · 월별 원장 TIP 전체 수정</h3>
      <form id="yearTipForm">
        <div class="field">
          <label>연도</label>
          <input type="text" id="yearTipYear" value="${escapeHtml(data.year || "")}">
        </div>
        <label style="display:block;font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">먼저 알아둘 변화</label>
        <div id="introRowsWrap">${(data.intro || []).map(introRowHtml).join("")}</div>
        <button type="button" class="btn small secondary" id="addIntroRowBtn" style="margin-bottom:14px;">+ 줄 추가</button>
        <div class="field">
          <label>운영 기본 원칙</label>
          <textarea id="yearTipPrinciples" rows="4">${escapeHtml(data.principles || "")}</textarea>
        </div>
        <label style="display:block;font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">월별 내용</label>
        <div id="monthRowsWrap">${(data.months || []).map(monthRowHtml).join("")}</div>
        <div class="field" style="margin-top:14px;">
          <label>맨 아래 안내 문구</label>
          <textarea id="yearTipFootnote" rows="2">${escapeHtml(data.footnote || "")}</textarea>
        </div>
        <div class="grid-2" style="margin-top:14px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn">저장</button>
        </div>
      </form>
    </div></div>`;
  const introWrap = document.getElementById("introRowsWrap");
  let introCount = (data.intro || []).length;
  document.getElementById("addIntroRowBtn").onclick = () => {
    introWrap.insertAdjacentHTML("beforeend", introRowHtml({ title: "", body: "" }, introCount++));
  };
  document.getElementById("cancelBtn").onclick = () => { root.innerHTML = ""; };
  document.getElementById("yearTipForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const newIntro = [...introWrap.querySelectorAll("[data-intro-row]")].map(rowEl => ({
      title: rowEl.querySelector(".introTitleInput").value.trim(),
      body: rowEl.querySelector(".introBodyInput").value.trim()
    })).filter(it => it.title || it.body);
    const newMonths = [...document.querySelectorAll("[data-month-row]")].map(rowEl => ({
      month: rowEl.getAttribute("data-month-row"),
      schedule: rowEl.querySelector(".monthScheduleInput").value.trim(),
      doThis: rowEl.querySelector(".monthDoInput").value,
      elseText: rowEl.querySelector(".monthElseInput").value
    }));
    const newData = {
      year: document.getElementById("yearTipYear").value.trim(),
      intro: newIntro,
      principles: document.getElementById("yearTipPrinciples").value.trim(),
      months: newMonths,
      footnote: document.getElementById("yearTipFootnote").value.trim()
    };
    root.innerHTML = "";
    await onSave(newData);
  });
}

async function renderMeetingGrid(section) {
  const main = document.getElementById("mainContent");
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}</p>
      </div>
      ${canWriteSection(section) ? `<button class="btn small" id="addBtn">+ 새로 등록</button>` : ""}
    </div>
    ${section.key === "directorMeeting" ? `<div id="directorTopicsWrap"></div>` : ""}
    <div class="card" style="overflow:auto;"><div id="meetingGridWrap">불러오는 중...</div></div>`;

  if (canWriteSection(section)) {
    document.getElementById("addBtn").onclick = () => openModal(section, null);
  }
  if (section.key === "directorMeeting") {
    renderDirectorMeetingTopicsInto(document.getElementById("directorTopicsWrap"));
  }

  const docs = await fetchDocs(section);
  const filterBranchId = state.branchFilter[section.key];
  const branches = canViewAllRole()
    ? (filterBranchId ? state.branches.filter(b => b.id === filterBranchId) : state.branches)
    : state.branches.filter(b => b.id === state.profile.branchId);
  const branchesSorted = branches; // state.branches가 이미 팀장이 지정한 순서대로 정렬돼 있습니다.

  const wrap = document.getElementById("meetingGridWrap");
  if (!branchesSorted.length) { wrap.innerHTML = `<div class="empty-state">등록된 지점이 없습니다.</div>`; return; }

  // 세로축: title(예: "2026년 7월 2주차") 기준으로 한 줄. 같은 제목+지점에 여러 건이 있으면 최신 날짜만 표시.
  const rowMap = {};
  docs.forEach(d => {
    const key = d.title || "(제목 없음)";
    if (!rowMap[key]) rowMap[key] = { title: key, latestDate: d.date || "", rowOrder: d.rowOrder, cells: {} };
    if ((d.date || "") > rowMap[key].latestDate) rowMap[key].latestDate = d.date || "";
    if (d.rowOrder !== undefined && rowMap[key].rowOrder === undefined) rowMap[key].rowOrder = d.rowOrder;
    const cur = rowMap[key].cells[d.branchId];
    if (!cur || (d.date || "") > (cur.date || "")) rowMap[key].cells[d.branchId] = d;
  });
  const rows = Object.values(rowMap).sort((a, b) => {
    const oa = a.rowOrder !== undefined ? a.rowOrder : Infinity;
    const ob = b.rowOrder !== undefined ? b.rowOrder : Infinity;
    if (oa !== ob) return oa - ob;
    return (b.latestDate || "").localeCompare(a.latestDate || "");
  });

  if (!rows.length) { wrap.innerHTML = `<div class="empty-state">등록된 미팅 기록이 없습니다.</div>`; return; }

  const stripHtml = (html) => (html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const extraKey = (section.headerFields || []).find(k => !["title", "date", "branchName"].includes(k));

  let html = `<table class="table-compact" style="border-collapse:separate;border-spacing:8px;"><thead><tr><th style="min-width:130px;font-size:15px;font-weight:800;color:var(--text-main);text-transform:none;letter-spacing:normal;">미팅</th>
    ${branchesSorted.map(b => `<th style="min-width:170px;font-size:15px;font-weight:800;color:var(--text-main);text-transform:none;letter-spacing:normal;">${escapeHtml(b.name)}</th>`).join("")}
  </tr></thead><tbody>`;

  rows.forEach((row, ri) => {
    const canEditRow = canWriteSection(section);
    html += `<tr><td style="font-weight:800;font-size:15px;vertical-align:top;white-space:nowrap;">
      <div style="display:flex;align-items:flex-start;gap:2px;">
        <span>${escapeHtml(row.title)}</span>
        ${canEditRow ? `
          <button class="icon-btn" style="padding:0 3px;font-size:11px;" data-row-edit="${ri}" title="제목 수정">✎</button>
          <span style="display:flex;flex-direction:column;">
            <button class="icon-btn" style="padding:0;line-height:1.1;font-size:10px;" data-row-move="up" data-row-index="${ri}" ${ri === 0 ? "disabled" : ""}>▲</button>
            <button class="icon-btn" style="padding:0;line-height:1.1;font-size:10px;" data-row-move="down" data-row-index="${ri}" ${ri === rows.length - 1 ? "disabled" : ""}>▼</button>
          </span>` : ""}
      </div>
    </td>`;
    branchesSorted.forEach(b => {
      const cell = row.cells[b.id];
      if (cell) {
        const preview = stripHtml(cell.content);
        const imgField = section.fields.find(f => f.type === "imageUpload");
        const hasAttachments = imgField && (cell[imgField.key] || []).length > 0;
        html += `<td style="padding:0;">
          <div class="meeting-grid-card" data-cell-row="${ri}" data-cell-branch="${b.id}">
            <div style="font-size:14px;color:var(--text-main);line-height:1.5;">${escapeHtml(preview.slice(0, 40))}${preview.length > 40 ? "…" : (preview ? "" : "(내용 없음)")}</div>
            <div style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">${escapeHtml(cell.date || "")}${extraKey && cell[extraKey] ? " · " + escapeHtml(cell[extraKey]) : ""}${hasAttachments ? " · 📎" : ""}</div>
          </div>
        </td>`;
      } else if (canCreateForBranch(section, b.id)) {
        html += `<td style="padding:0;"><div class="meeting-grid-empty clickable" data-cell-new-row="${ri}" data-cell-new-branch="${b.id}">+</div></td>`;
      } else {
        html += `<td style="padding:0;"><div class="meeting-grid-empty">-</div></td>`;
      }
    });
    html += `</tr>`;
  });
  html += `</tbody></table>`;
  wrap.innerHTML = html;

  wrap.querySelectorAll("[data-cell-row]").forEach(el => {
    el.onclick = () => {
      const row = rows[parseInt(el.dataset.cellRow, 10)];
      openMeetingDetailModal(section, row.cells[el.dataset.cellBranch]);
    };
  });
  wrap.querySelectorAll("[data-cell-new-row]").forEach(el => {
    el.onclick = () => {
      const row = rows[parseInt(el.dataset.cellNewRow, 10)];
      openModal(section, null, { title: row.title, branchId: el.dataset.cellNewBranch });
    };
  });
  wrap.querySelectorAll("[data-row-edit]").forEach(el => {
    el.onclick = (e) => {
      e.stopPropagation();
      openMeetingRowEditModal(section, rows[parseInt(el.dataset.rowEdit, 10)], docs);
    };
  });
  wrap.querySelectorAll("[data-row-move]").forEach(el => {
    el.onclick = (e) => {
      e.stopPropagation();
      moveMeetingRow(section, rows, docs, parseInt(el.dataset.rowIndex, 10), el.dataset.rowMove);
    };
  });
}

// "미팅" 줄(제목)을 눌러 이동할 때, 같은 제목으로 등록된 모든 지점의 글이 함께 순서가 매겨지도록
// rowOrder 값을 그 제목의 모든 문서에 동일하게 적용합니다.
async function moveMeetingRow(section, rows, docs, index, direction) {
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= rows.length) return;
  const reordered = [...rows];
  [reordered[index], reordered[swapWith]] = [reordered[swapWith], reordered[index]];
  const updates = [];
  reordered.forEach((row, i) => {
    docs.filter(d => (d.title || "(제목 없음)") === row.title).forEach(d => {
      updates.push(updateDoc(doc(db, section.collectionName, d.id), { rowOrder: i }));
    });
  });
  await Promise.all(updates);
  renderSection(section.key);
}

function openMeetingRowEditModal(section, row, docs) {
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal">
      <h3>미팅 제목 수정</h3>
      <form id="rowEditForm">
        <div class="field"><label>제목</label><input type="text" id="rowEditTitle" value="${escapeHtml(row.title)}" required></div>
        <p style="font-size:11px;color:var(--text-muted);margin-top:-8px;">이 제목으로 등록된 모든 지점의 미팅이 한꺼번에 이름이 바뀌어요.</p>
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn">저장</button>
        </div>
      </form>
    </div></div>`;
  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("rowEditForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const newTitle = document.getElementById("rowEditTitle").value.trim();
    if (!newTitle || newTitle === row.title) { root.innerHTML = ""; return; }
    const affected = docs.filter(d => (d.title || "(제목 없음)") === row.title);
    await Promise.all(affected.map(d => updateDoc(doc(db, section.collectionName, d.id), { title: newTitle })));
    root.innerHTML = "";
    showToast("수정되었습니다.");
    renderSection(section.key);
  });
}

function openMeetingDetailModal(section, entry) {
  const root = document.getElementById("modalRoot");
  const canEdit = canEditDoc(section, entry);
  // 뷰어(대표님/이사님)는 원래 글을 못 고치지만, 읽으면서 밑줄·색으로 표시는 할 수 있게 허용합니다.
  const canAnnotate = canEdit || state.profile.role === "viewer";
  const imageField = section.fields.find(f => f.type === "imageUpload");
  const attachments = (imageField && entry[imageField.key]) || [];
  const annotatableFields = section.fields.filter(f => f.type !== "branchSelect" && f.type !== "imageUpload" && f.key !== "title" && f.key !== "date");
  const fieldRows = annotatableFields
    .map(f => {
      const val = entry[f.key];
      if (!val && !canAnnotate) return "";
      const display = f.type === "richtext" ? sanitizeRichHtml(val || "") : escapeHtml(val || "").replace(/\n/g, "<br>");
      if (canAnnotate) {
        return `<div style="margin-bottom:20px;">
          <div style="font-size:22px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">${f.label}</div>
          ${richtextToolbarHtml(`detail_${f.key}`)}
          <div class="rich-content meeting-detail-rich has-toolbar" id="detail_${f.key}" contenteditable="true">${display}</div>
        </div>`;
      }
      return `<div style="margin-bottom:20px;"><div style="font-size:22px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">${f.label}</div><div class="rich-content meeting-detail-rich">${display}</div></div>`;
    }).join("");

  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal" style="max-width:1440px;">
      <h3 style="font-size:32px;">${escapeHtml(entry.title || "")}${entry.branchName ? " · " + escapeHtml(entry.branchName) : ""}</h3>
      <div style="font-size:24px;color:var(--text-muted);margin-bottom:14px;">${escapeHtml(entry.date || "")}</div>
      ${canAnnotate ? `<p style="font-size:12px;color:var(--text-muted);margin:-6px 0 14px;">글자를 드래그해서 굵기·색·크기로 표시할 수 있어요. 표시한 내용은 "표시 저장"을 눌러야 남습니다.</p>` : ""}
      ${fieldRows || `<p style="color:var(--text-muted);font-size:13px;">등록된 내용이 없습니다.</p>`}
      ${renderAttachmentGallery(attachments)}
      <div class="grid-2" style="margin-top:10px;">
        <button type="button" class="btn secondary" id="closeDetailBtn">닫기</button>
        ${canAnnotate ? `<button type="button" class="btn" id="saveAnnotateBtn">표시 저장</button>` : ""}
      </div>
      <div class="grid-2" style="margin-top:10px;">
        ${canEdit ? `<button type="button" class="btn secondary" id="editFromDetailBtn">전체 수정</button>` : "<span></span>"}
        ${canEdit ? `<button type="button" class="icon-btn danger" id="deleteFromDetailBtn" style="text-align:center;">삭제</button>` : ""}
      </div>
    </div></div>`;

  document.getElementById("closeDetailBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });

  if (canAnnotate) {
    annotatableFields.forEach(f => {
      wireRichtextToolbarFor(document.getElementById(`detail_${f.key}`), document.querySelector(`.rt-toolbar[data-for="detail_${f.key}"]`));
    });
    document.getElementById("saveAnnotateBtn").onclick = async () => {
      const btn = document.getElementById("saveAnnotateBtn");
      btn.disabled = true;
      btn.textContent = "저장 중...";
      try {
        const data = {};
        annotatableFields.forEach(f => {
          const el = document.getElementById(`detail_${f.key}`);
          if (el) data[f.key] = sanitizeRichHtml(el.innerHTML);
        });
        await updateDoc(doc(db, section.collectionName, entry.id), data);
        Object.assign(entry, data);
        showToast("표시가 저장되었습니다.");
      } catch (err) {
        alert("저장 중 오류: " + err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "표시 저장";
      }
    };
  }
  if (canEdit) {
    document.getElementById("editFromDetailBtn").onclick = () => openModal(section, entry);
    document.getElementById("deleteFromDetailBtn").onclick = async () => {
      if (!confirm("정말 삭제하시겠습니까?")) return;
      await deleteDoc(doc(db, section.collectionName, entry.id));
      root.innerHTML = "";
      showToast("삭제되었습니다.");
      renderSection(section.key);
    };
  }
}
const EVAL_SPREADSHEET_ID = "1TA3ObFLBQGb9dmKlOEL4XxPmE308ifyOPhxzEzAe-I8";
// 처음 한 번은 이 기본 링크로 "고객지표" 버튼이 보이고, 팀장이 "수정"으로 바꾸면 그 뒤로는 Firestore에 저장된 링크를 사용합니다.
const CUSTOMER_INDEX_DEFAULT_URL = "https://docs.google.com/spreadsheets/d/1uequoelbdG3zLzo-FgqbDsPIlb7NGFIasS_82ZzE6iA/edit?gid=866382572#gid=866382572";

function openSimpleLinkModal(title, currentUrl, onSave) {
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal">
      <h3>${escapeHtml(title)}</h3>
      <form id="simpleLinkForm">
        <div class="field"><label>URL</label><input type="url" id="simpleLinkUrl" placeholder="https://..." value="${escapeHtml(currentUrl || "")}"></div>
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn">저장</button>
        </div>
      </form>
    </div></div>`;
  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("simpleLinkForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = document.getElementById("simpleLinkUrl").value.trim();
    root.innerHTML = "";
    await onSave(url);
  });
}

async function renderEvalSheet(section) {
  const main = document.getElementById("mainContent");
  let plUrl = "";
  let customerUrl = "";
  try {
    const plDoc = await getDoc(doc(db, "siteLinks", "plStatement"));
    if (plDoc.exists()) plUrl = plDoc.data().url || "";
  } catch (err) { /* 무시 */ }
  try {
    const custDoc = await getDoc(doc(db, "siteLinks", "customerIndex"));
    customerUrl = custDoc.exists() && custDoc.data().url ? custDoc.data().url : CUSTOMER_INDEX_DEFAULT_URL;
  } catch (err) { customerUrl = CUSTOMER_INDEX_DEFAULT_URL; }

  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        ${customerUrl
          ? `<a href="${escapeHtml(customerUrl)}" target="_blank" rel="noopener" class="btn small secondary" style="text-decoration:none;display:inline-flex;align-items:center;">고객지표</a>${state.profile.role === "leader" ? `<button class="icon-btn" id="editCustomerLinkBtn" type="button">수정</button>` : ""}`
          : (state.profile.role === "leader" ? `<button class="btn small secondary" id="editCustomerLinkBtn" type="button">+ 고객지표 링크 설정</button>` : "")}
        ${plUrl
          ? `<a href="${escapeHtml(plUrl)}" target="_blank" rel="noopener" class="btn small secondary" style="text-decoration:none;display:inline-flex;align-items:center;">손익계산서</a>${state.profile.role === "leader" ? `<button class="icon-btn" id="editPlLinkBtn" type="button">수정</button>` : ""}`
          : (state.profile.role === "leader" ? `<button class="btn small secondary" id="editPlLinkBtn" type="button">+ 손익계산서 링크 설정</button>` : "")}
        <select id="evalYearSelect" style="padding:8px 12px;border-radius:8px;border:1.5px solid var(--border);font-family:var(--font-display);font-weight:700;"></select>
      </div>
    </div>
    ${state.profile.role === "leader" ? `
    <div class="card" id="evalSheetAdminCard">
      <h2>연도 탭 등록/관리</h2>
      <form id="evalSheetAddForm" class="grid-3" style="align-items:end;">
        <div class="field" style="margin:0;"><label>표시 이름 (예: 2026년)</label><input type="text" id="newEvalLabel" required></div>
        <div class="field" style="margin:0;"><label>엑셀 파일</label><input type="file" id="newEvalFile" accept=".xlsx,.xls" required></div>
        <button class="btn" type="submit">추가</button>
      </form>
      <p style="font-size:12px;color:var(--text-muted);margin:10px 0 0;">엑셀 파일을 올리면 그 파일의 첫 번째 탭을 그대로 표로 보여드려요. 나중에 데이터가 바뀌면 이 연도를 지우고 새 파일로 다시 등록해주세요.</p>
      <div id="evalSheetList" style="margin-top:14px;"></div>
    </div>` : ""}
    <div class="card" style="overflow:auto;max-height:calc(100vh - 210px);"><div id="evalSheetWrap">불러오는 중...</div></div>`;

  if (document.getElementById("editCustomerLinkBtn")) {
    document.getElementById("editCustomerLinkBtn").onclick = () => {
      openSimpleLinkModal("고객지표 링크 설정", customerUrl, async (url) => {
        try {
          await setDoc(doc(db, "siteLinks", "customerIndex"), { url, updatedAt: new Date().toISOString(), updatedBy: state.profile.name });
          showToast("저장되었습니다.");
          renderSection(section.key);
        } catch (err) {
          alert("저장 중 오류: " + err.message);
        }
      });
    };
  }

  if (document.getElementById("editPlLinkBtn")) {
    document.getElementById("editPlLinkBtn").onclick = () => {
      openSimpleLinkModal("손익계산서 링크 설정", plUrl, async (url) => {
        try {
          await setDoc(doc(db, "siteLinks", "plStatement"), { url, updatedAt: new Date().toISOString(), updatedBy: state.profile.name });
          showToast("저장되었습니다.");
          renderSection(section.key);
        } catch (err) {
          alert("저장 중 오류: " + err.message);
        }
      });
    };
  }

  const snap = await getDocs(collection(db, "evalSheets"));
  const tabs = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.label || "").localeCompare(b.label || ""));

  const yearSelect = document.getElementById("evalYearSelect");
  const wrap = document.getElementById("evalSheetWrap");

  if (!tabs.length) {
    yearSelect.innerHTML = `<option value="">등록된 연도가 없습니다</option>`;
    wrap.innerHTML = `<div class="empty-state">등록된 연도가 없습니다. ${state.profile.role === "leader" ? "위에서 엑셀 파일을 먼저 올려주세요." : "팀장에게 문의해주세요."}</div>`;
  } else {
    yearSelect.innerHTML = tabs.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.label)}</option>`).join("");
    yearSelect.onchange = () => loadEvalTab(tabs.find(t => t.id === yearSelect.value));
    loadEvalTab(tabs[tabs.length - 1]);
  }

  if (state.profile.role === "leader") {
    renderEvalSheetList(tabs);
    document.getElementById("evalSheetAddForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const label = document.getElementById("newEvalLabel").value.trim();
      const fileInput = document.getElementById("newEvalFile");
      const file = fileInput.files[0];
      if (!label || !file) return;
      const addBtn = e.target.querySelector('button[type="submit"]');
      addBtn.disabled = true;
      addBtn.textContent = "읽는 중...";
      try {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        const rows = trimSheetRows(XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: "", raw: false }));
        await addDoc(collection(db, "evalSheets"), { label, rows: JSON.stringify(rows), fileName: file.name, createdAt: new Date().toISOString() });
        showToast("연도가 등록되었습니다.");
        renderSection(section.key);
      } catch (err) {
        alert("파일을 읽는 중 오류가 발생했습니다: " + err.message);
        addBtn.disabled = false;
        addBtn.textContent = "추가";
      }
    });
  }
}

function renderEvalSheetList(tabs) {
  const wrap = document.getElementById("evalSheetList");
  if (!tabs.length) { wrap.innerHTML = `<p style="font-size:13px;color:var(--text-muted);">아직 등록된 연도가 없습니다.</p>`; return; }
  wrap.innerHTML = `<table><thead><tr><th>표시 이름</th><th>파일</th><th></th></tr></thead><tbody>
    ${tabs.map(t => `<tr><td>${escapeHtml(t.label)}</td><td class="mono" style="font-size:12px;">${escapeHtml(t.fileName || "")}</td>
      <td class="actions"><button class="icon-btn danger" data-eid="${t.id}">삭제</button></td></tr>`).join("")}
  </tbody></table>`;
  wrap.querySelectorAll("[data-eid]").forEach(btn => {
    btn.onclick = async () => {
      if (!confirm("이 연도 등록을 삭제할까요?")) return;
      await deleteDoc(doc(db, "evalSheets", btn.dataset.eid));
      showToast("삭제되었습니다.");
      renderSection(getSectionByKey("performance").key);
    };
  });
}

function loadEvalTab(tab) {
  const wrap = document.getElementById("evalSheetWrap");
  if (!tab) { wrap.innerHTML = `<div class="empty-state">표시할 연도를 선택해주세요.</div>`; return; }
  try {
    const rows = JSON.parse(tab.rows || "[]");
    renderPlainSheetTable(wrap, rows);
  } catch (err) {
    wrap.innerHTML = `<div class="empty-state">파일 데이터를 읽을 수 없습니다: ${escapeHtml(err.message)}</div>`;
  }
}

function stripBranchSuffix(name) { return String(name || "").replace(/점$/, ""); }

function renderPlainSheetTable(container, rows) {
  if (rows.length < 2) { container.innerHTML = `<div class="empty-state">이 시트에 표시할 데이터가 없습니다.</div>`; return; }
  const dataRows = rows.slice(1);
  const colIndexes = [];
  for (let ci = 1; ci < dataRows[0].length; ci++) colIndexes.push(ci);

  let html = `<table class="table-compact" style="width:max-content;"><tbody>`;
  dataRows.forEach(row => {
    html += `<tr>`;
    colIndexes.forEach((ci, idx) => {
      const isSticky = idx === 0;
      const style = isSticky ? "font-weight:700;white-space:nowrap;position:sticky;left:0;background:#fff;" : "white-space:nowrap;";
      html += `<td style="${style}">${escapeHtml(String(row[ci] ?? ""))}</td>`;
    });
    html += `</tr>`;
  });
  html += `</tbody></table>`;
  container.innerHTML = html;
}

/* ===================== 지점 운영 자료 - 지점 × 양식 링크 대시보드 ===================== */
async function loadOpsCategories() {
  const snap = await getDocs(collection(db, "opsCategories"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.order || 0) - (b.order || 0));
}

async function loadOpsLinks() {
  const snap = await getDocs(collection(db, "opsLinks"));
  const map = {};
  snap.docs.forEach(d => { map[d.id] = { id: d.id, ...d.data() }; });
  return map;
}

function canEditOpsCell(branchId) {
  if (state.profile.role === "leader") return true;
  if (state.profile.role === "viewer") return false;
  return state.profile.branchId === branchId;
}

async function renderOpsGrid(section) {
  const main = document.getElementById("mainContent");
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}</p>
      </div>
    </div>
    ${state.profile.role === "leader" ? `
    <div class="card" id="categoryAdminCard">
      <h2>양식(행) 추가</h2>
      <form id="categoryForm" class="grid-2">
        <input type="text" id="newCategoryLabel" placeholder="예: 등록현황, 주간회의록..." required>
        <button class="btn" type="submit">추가</button>
      </form>
    </div>` : ""}
    <div class="card" style="overflow:auto;max-height:calc(100vh - 210px);"><div id="opsGridWrap">불러오는 중...</div></div>`;

  const [categories, branchesSorted] = await Promise.all([
    loadOpsCategories(),
    Promise.resolve([...state.branches]) // state.branches가 이미 팀장이 지정한 순서대로 정렬돼 있습니다.
  ]);
  const linksMap = await loadOpsLinks();

  if (state.profile.role === "leader") {
    document.getElementById("categoryForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const label = document.getElementById("newCategoryLabel").value.trim();
      if (!label) return;
      const maxOrder = categories.reduce((m, c) => Math.max(m, c.order || 0), 0);
      await addDoc(collection(db, "opsCategories"), { label, order: maxOrder + 1, createdAt: new Date().toISOString() });
      showToast("추가되었습니다.");
      renderOpsGrid(section);
    });
  }

  renderOpsTable(categories, branchesSorted, linksMap);
}

function renderOpsTable(categories, branchesSorted, linksMap) {
  const wrap = document.getElementById("opsGridWrap");
  if (!branchesSorted.length) { wrap.innerHTML = `<div class="empty-state">등록된 지점이 없습니다. "홈페이지 관리"에서 지점을 먼저 추가해주세요.</div>`; return; }
  if (!categories.length) { wrap.innerHTML = `<div class="empty-state">${state.profile.role === "leader" ? "위에서 양식을 먼저 추가해주세요." : "아직 등록된 양식이 없습니다."}</div>`; return; }
  const isLeaderView = state.profile.role === "leader";

  let html = `<table style="min-width:700px;"><thead><tr>
    ${branchesSorted.map(b => `<th>${escapeHtml(b.name)}</th>`).join("")}${isLeaderView ? `<th>관리</th>` : ""}</tr></thead><tbody>`;
  categories.forEach((cat, i) => {
    html += `<tr>`;
    branchesSorted.forEach(b => {
      const cellId = `${b.id}_${cat.id}`;
      const link = linksMap[cellId];
      const editable = canEditOpsCell(b.id);
      const branchColor = matchLocationColor(b.name) || "var(--blue-deep)";
      const branchTextColor = matchLocationTextColor(b.name) || "#fff";
      if (link && link.url) {
        html += `<td style="white-space:nowrap;">
          <a href="${escapeHtml(link.url)}" target="_blank" rel="noopener" class="ops-open-btn" style="background:${branchColor};color:${branchTextColor};">${escapeHtml(link.title || cat.label)} ↗</a>
          ${editable ? `<button type="button" class="icon-btn" data-edit-cell="${cellId}" data-branch="${b.id}" data-cat="${cat.id}">수정</button>` : ""}
        </td>`;
      } else {
        html += `<td>${editable ? `<button type="button" class="icon-btn" data-edit-cell="${cellId}" data-branch="${b.id}" data-cat="${cat.id}">+ 링크 추가</button>` : `<span style="color:var(--text-muted);font-size:12px;">-</span>`}</td>`;
      }
    });
    if (isLeaderView) {
      html += `<td style="white-space:nowrap;">
        <button class="icon-btn" data-move="up" data-idx="${i}" ${i === 0 ? "disabled style='opacity:.3;'" : ""}>▲</button>
        <button class="icon-btn" data-move="down" data-idx="${i}" ${i === categories.length - 1 ? "disabled style='opacity:.3;'" : ""}>▼</button>
        <button class="icon-btn" data-edit-cat="${cat.id}" data-label="${escapeHtml(cat.label)}">수정</button>
        <button class="icon-btn danger" data-cid="${cat.id}">삭제</button>
      </td>`;
    }
    html += `</tr>`;
  });
  html += `</tbody></table>`;
  wrap.innerHTML = html;

  wrap.querySelectorAll("[data-edit-cell]").forEach(btn => {
    btn.onclick = () => {
      const cat = categories.find(c => c.id === btn.dataset.cat);
      const link = linksMap[btn.dataset.editCell];
      openOpsLinkModal(btn.dataset.editCell, btn.dataset.branch, btn.dataset.cat, link?.url || "", link?.title || "", cat?.label || "");
    };
  });
  wrap.querySelectorAll("[data-move]").forEach(btn => {
    btn.onclick = () => moveCategory(categories, parseInt(btn.dataset.idx, 10), btn.dataset.move);
  });
  wrap.querySelectorAll("[data-edit-cat]").forEach(btn => {
    btn.onclick = () => openCategoryEditModal(btn.dataset.editCat, btn.dataset.label);
  });
  wrap.querySelectorAll("[data-cid]").forEach(btn => {
    btn.onclick = async () => {
      if (!confirm("이 양식(행)을 삭제할까요? 등록된 링크들도 함께 안 보이게 됩니다.")) return;
      await deleteDoc(doc(db, "opsCategories", btn.dataset.cid));
      showToast("삭제되었습니다.");
      renderSection("operation");
    };
  });
}

async function moveCategory(categories, index, direction) {
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= categories.length) return;
  const a = categories[index], b = categories[swapWith];
  const orderA = a.order || 0, orderB = b.order || 0;
  await Promise.all([
    updateDoc(doc(db, "opsCategories", a.id), { order: orderB }),
    updateDoc(doc(db, "opsCategories", b.id), { order: orderA })
  ]);
  renderSection("operation");
}

function openOpsLinkModal(cellId, branchId, categoryId, currentUrl, currentTitle, categoryLabel) {
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal">
      <h3>링크 설정</h3>
      <form id="opsLinkForm">
        <div class="field"><label>버튼에 표시할 제목</label><input type="text" id="opsLinkTitle" placeholder="${escapeHtml(categoryLabel || "예: 링크")}" value="${escapeHtml(currentTitle || "")}"></div>
        <p style="font-size:11px;color:var(--text-muted);margin:-8px 0 14px;">비워두면 양식 이름(${escapeHtml(categoryLabel || "")})으로 표시돼요. 같은 행이어도 지점마다 다른 제목을 쓰셔도 됩니다.</p>
        <div class="field"><label>URL (구글 시트, 문서 등)</label><input type="url" id="opsLinkUrl" placeholder="https://..." value="${escapeHtml(currentUrl)}"></div>
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn">저장</button>
        </div>
        ${currentUrl ? `<button type="button" class="btn danger" id="removeLinkBtn" style="width:100%;margin-top:8px;">링크 삭제</button>` : ""}
      </form>
    </div></div>`;
  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("opsLinkForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = document.getElementById("opsLinkUrl").value.trim();
    const title = document.getElementById("opsLinkTitle").value.trim();
    if (!url) { root.innerHTML = ""; return; }
    await setDoc(doc(db, "opsLinks", cellId), {
      branchId, categoryId, url, title, updatedAt: new Date().toISOString(), updatedBy: state.profile.name
    });
    root.innerHTML = "";
    showToast("저장되었습니다.");
    renderSection("operation");
  });
  const removeBtn = document.getElementById("removeLinkBtn");
  if (removeBtn) {
    removeBtn.onclick = async () => {
      if (!confirm("이 링크를 삭제할까요?")) return;
      await deleteDoc(doc(db, "opsLinks", cellId));
      root.innerHTML = "";
      showToast("삭제되었습니다.");
      renderSection("operation");
    };
  }
}

function openCategoryEditModal(categoryId, currentLabel) {
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal">
      <h3>양식 이름 수정</h3>
      <form id="categoryEditForm">
        <div class="field"><label>양식 이름</label><input type="text" id="categoryEditLabel" value="${escapeHtml(currentLabel)}" required></div>
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn">저장</button>
        </div>
      </form>
    </div></div>`;
  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("categoryEditForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const label = document.getElementById("categoryEditLabel").value.trim();
    if (!label) return;
    await updateDoc(doc(db, "opsCategories", categoryId), { label });
    root.innerHTML = "";
    showToast("수정되었습니다.");
    renderSection("operation");
  });
}

/* ===================== 지점 인적 구성 - 홈페이지에서 직접 관리 ===================== */
const ROSTER_LEGEND = [
  { key:"잔류", label:"잔류", color:"#0000FF" },
  { key:"신규입사", label:"신규 입사", color:"#00FFFF" },
  { key:"지점이동In", label:"지점 이동 In", color:"#00FF00" },
  { key:"지점이동Out", label:"지점 이동 Out", color:"#FF9900" },
  { key:"타팀이동Out", label:"타팀 이동 Out", color:"#FFFF00" },
  { key:"퇴사", label:"퇴사", color:"#FF0000" }
];
const ROSTER_STATUS_COLOR = Object.fromEntries(ROSTER_LEGEND.map(l => [l.key, l.color]));

const ROSTER_SEED_DATA = [{"branch": "행당", "years": ["2022년", "2023년", "2024년", "2025년", "2026년"], "people": [[{"name": "윤서연", "status": "잔류"}, {"name": "윤서연", "status": "잔류"}, {"name": "윤서연", "status": "잔류"}, {"name": "윤서연", "status": "잔류"}, {"name": "윤서연", "status": "잔류"}], [{"name": "김선희", "status": "신규입사"}, {"name": "김선희", "status": "잔류"}, {"name": "김선희", "status": "잔류"}, {"name": "김선희", "status": "잔류"}, {"name": "김선희", "status": "잔류"}], [{"name": "조이령", "status": "신규입사"}, {"name": "조이령", "status": "잔류"}, {"name": "조이령", "status": "잔류"}, {"name": "조이령", "status": "잔류"}, {"name": "조이령", "status": "잔류"}], [{"name": "", "status": null}, {"name": "김광수", "status": "신규입사"}, {"name": "김광수", "status": "지점이동Out"}, {"name": "", "status": null}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "박승연", "status": "신규입사"}, {"name": "박승연", "status": "퇴사"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "박화영", "status": "지점이동In"}, {"name": "박화영", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "임승호", "status": "지점이동In"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "류채연", "status": "신규입사"}]]}, {"branch": "전농", "years": ["2022년", "2023년", "2024년", "2025년", "2026년"], "people": [[{"name": "", "status": null}, {"name": "한성호", "status": "잔류"}, {"name": "한성호", "status": "잔류"}, {"name": "한성호", "status": "타팀이동Out"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "김지나", "status": "지점이동In"}, {"name": "김지나", "status": "잔류"}, {"name": "김지나", "status": "잔류"}, {"name": "김지나", "status": "잔류"}], [{"name": "", "status": null}, {"name": "박화영", "status": "잔류"}, {"name": "박화영", "status": "잔류"}, {"name": "박화영", "status": "지점이동Out"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "김성은", "status": "잔류"}, {"name": "김성은", "status": "잔류"}, {"name": "김성은", "status": "잔류"}, {"name": "김성은", "status": "잔류"}], [{"name": "", "status": null}, {"name": "한승희", "status": "잔류"}, {"name": "한승희", "status": "잔류"}, {"name": "한승희", "status": "퇴사"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "강승협", "status": "지점이동In"}, {"name": "강승협", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "임소연", "status": "지점이동In"}, {"name": "임소연", "status": "퇴사"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "윤재원", "status": "신규입사"}]]}, {"branch": "돈암", "years": ["2022년", "2023년", "2024년", "2025년", "2026년"], "people": [[{"name": "", "status": null}, {"name": "이유민", "status": "잔류"}, {"name": "이유민", "status": "잔류"}, {"name": "이유민", "status": "잔류"}, {"name": "이유민", "status": "잔류"}], [{"name": "", "status": null}, {"name": "김지영", "status": "잔류"}, {"name": "김지영", "status": "타팀이동Out"}, {"name": "", "status": null}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "임승호", "status": "지점이동In"}, {"name": "임승호", "status": "지점이동Out"}, {"name": "", "status": null}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "조누리", "status": "잔류"}, {"name": "조누리", "status": "잔류"}, {"name": "조누리", "status": "퇴사"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "이영호", "status": "잔류"}, {"name": "이영호", "status": "잔류"}, {"name": "이영호", "status": "잔류"}, {"name": "이영호", "status": "잔류"}], [{"name": "", "status": null}, {"name": "황희선", "status": "신규입사"}, {"name": "황희선", "status": "잔류"}, {"name": "황희선", "status": "잔류"}, {"name": "황희선", "status": "잔류"}], [{"name": "", "status": null}, {"name": "김태목", "status": "신규입사"}, {"name": "김태목", "status": "퇴사"}, {"name": "", "status": null}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "강승협", "status": "신규입사"}, {"name": "강승협", "status": "지점이동Out"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "김광수", "status": "지점이동In"}, {"name": "김광수", "status": "잔류"}, {"name": "김광수", "status": "타팀이동Out"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "김진혁", "status": "신규입사"}, {"name": "김진혁", "status": "잔류"}, {"name": "김진혁", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "송보경", "status": "잔류"}, {"name": "송보경", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "이정은", "status": "지점이동In"}, {"name": "이정은", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "홍지연", "status": "신규입사"}]]}, {"branch": "별내", "years": ["2022년", "2023년", "2024년", "2025년", "2026년"], "people": [[{"name": "", "status": null}, {"name": "박진희", "status": "잔류"}, {"name": "박진희", "status": "퇴사"}, {"name": "", "status": null}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "이하나", "status": "잔류"}, {"name": "이하나", "status": "타팀이동Out"}, {"name": "", "status": null}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "신축복", "status": "퇴사"}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "은혜리", "status": "잔류"}, {"name": "은혜리", "status": "잔류"}, {"name": "은혜리", "status": "타팀이동Out"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "이혜진", "status": "퇴사"}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "임승호", "status": "지점이동In"}, {"name": "임승호", "status": "잔류"}, {"name": "임승호", "status": "타팀이동Out"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "최윤호", "status": "신규입사"}, {"name": "최윤호", "status": "지점이동Out"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "서지은", "status": "신규입사"}, {"name": "서지은", "status": "잔류"}, {"name": "서지은", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "강건우", "status": "퇴사"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "김영상", "status": "신규입사"}, {"name": "김영상", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "박은별", "status": "지점이동In"}, {"name": "박은별", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "이유진", "status": "신규입사"}, {"name": "이유진", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "이준희", "status": "신규입사"}]]}, {"branch": "다산", "years": ["2022년", "2023년", "2024년", "2025년", "2026년"], "people": [[{"name": "", "status": null}, {"name": "", "status": null}, {"name": "전광수", "status": "지점이동In"}, {"name": "전광수", "status": "잔류"}, {"name": "전광수", "status": "잔류"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "허태강", "status": "퇴사"}, {"name": "", "status": null}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "임소연", "status": "신규입사"}, {"name": "임소연", "status": "지점이동Out"}, {"name": "", "status": null}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "정지은", "status": "지점이동In"}, {"name": "정지은", "status": "잔류"}, {"name": "정지은", "status": "퇴사"}], [{"name": "", "status": null}, {"name": "", "status": null}, {"name": "", "status": null}, {"name": "김상현", "status": "신규입사"}, {"name": "김상현", "status": "잔류"}]]}]
;

function textColorForBg(hex) {
  if (!hex) return "inherit";
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#222" : "#fff";
}

function renderRosterLegend() {
  const el = document.getElementById("rosterLegend");
  el.innerHTML = ROSTER_LEGEND.map(l =>
    `<span style="display:inline-flex;align-items:center;gap:6px;margin:4px 14px 4px 0;font-size:12.5px;">
      <span style="width:14px;height:14px;border-radius:4px;background:${l.color};display:inline-block;border:1px solid rgba(0,0,0,0.1);"></span>${escapeHtml(l.label)}
    </span>`
  ).join("");
}

async function renderRosterGrid(section) {
  const main = document.getElementById("mainContent");
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}</p>
      </div>
    </div>
    <div class="card" id="rosterLegend" style="padding:14px 22px;"></div>
    <div id="rosterWrap">불러오는 중...</div>`;
  renderRosterLegend();

  const branchesSorted = [...state.branches]; // state.branches가 이미 팀장이 지정한 순서대로 정렬돼 있습니다.
  const wrap = document.getElementById("rosterWrap");
  if (!branchesSorted.length) { wrap.innerHTML = `<div class="card"><div class="empty-state">등록된 지점이 없습니다.</div></div>`; return; }

  wrap.innerHTML = branchesSorted.map(b => `<div class="card" id="rosterCard_${b.id}" style="overflow:auto;"><div class="empty-state">불러오는 중...</div></div>`).join("");
  for (const b of branchesSorted) {
    await loadAndRenderRosterBranch(b);
  }
}

async function loadAndRenderRosterBranch(branch) {
  let data = null;
  try {
    const snap = await getDoc(doc(db, "rosterEntries", branch.id));
    if (snap.exists()) data = snap.data();
  } catch (err) { /* 문서 없음 */ }
  renderRosterBranchCard(branch, data);
}

function findSeedForBranch(branch) {
  const short = stripBranchSuffix(branch.name);
  return ROSTER_SEED_DATA.find(s => s.branch === short) || null;
}

function seedToFirestoreShape(seed) {
  return {
    years: [...seed.years],
    people: seed.people.map(row => ({ cells: row.map(c => ({ name: c.name || "", status: c.status || null })) }))
  };
}

async function renderRosterBranchCard(branch, data) {
  const card = document.getElementById(`rosterCard_${branch.id}`);
  const isLeader = state.profile.role === "leader";

  if (!data) {
    const seed = findSeedForBranch(branch);
    card.innerHTML = `<h2 style="margin-bottom:10px;">${escapeHtml(branch.name)}</h2>
      <div class="empty-state">아직 등록된 인력 이력이 없습니다.
      ${isLeader && seed ? `<br><button class="btn small" id="seedBtn_${branch.id}" style="margin-top:10px;">2026년까지 기존 자료 불러오기</button>` : ""}
      ${isLeader ? `<br><button class="btn small secondary" id="newBtn_${branch.id}" style="margin-top:10px;">빈 표로 새로 시작</button>` : ""}
      </div>`;
    if (isLeader && seed) {
      document.getElementById(`seedBtn_${branch.id}`).onclick = async () => {
        try {
          await setDoc(doc(db, "rosterEntries", branch.id), seedToFirestoreShape(seed));
          showToast("불러왔습니다.");
          loadAndRenderRosterBranch(branch);
        } catch (err) { alert("불러오는 중 오류: " + err.message); }
      };
    }
    if (isLeader) {
      document.getElementById(`newBtn_${branch.id}`).onclick = async () => {
        try {
          await setDoc(doc(db, "rosterEntries", branch.id), { years: [], people: [] });
          loadAndRenderRosterBranch(branch);
        } catch (err) { alert("오류: " + err.message); }
      };
    }
    return;
  }

  const years = data.years || [];
  const people = data.people || [];
  const seed = findSeedForBranch(branch);

  let html = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
    <h2 style="margin:0;">${escapeHtml(branch.name)}</h2>
    <div style="display:flex;gap:8px;">
      ${isLeader && seed ? `<button class="btn small secondary" id="reseedBtn_${branch.id}">기존 자료 다시 불러오기(덮어쓰기)</button>` : ""}
      ${isLeader ? `<button class="btn small" id="addYearBtn_${branch.id}">+ 연도 추가</button>` : ""}
    </div>
  </div>`;

  if (!years.length) {
    html += `<div class="empty-state">등록된 연도가 없습니다.</div>`;
  } else {
    html += `<table class="table-compact" style="width:max-content;min-width:100%;"><thead><tr>
      ${years.map((y, yi) => `<th>${escapeHtml(y)}${isLeader ? ` <button type="button" class="icon-btn danger" data-del-year="${yi}" style="padding:2px 4px;">✕</button>` : ""}</th>`).join("")}
      ${isLeader ? `<th></th>` : ""}
    </tr></thead><tbody>
      ${people.map((person, pi) => `<tr>
        ${years.map((y, yi) => {
          const cell = (person.cells && person.cells[yi]) || { name: "", status: null };
          const bg = cell.status ? ROSTER_STATUS_COLOR[cell.status] : null;
          const textColor = cell.status === "지점이동In" ? "#000" : textColorForBg(bg);
          const style = bg ? `background:${bg};color:${textColor};font-weight:700;border-radius:4px;` : "";
          return `<td style="${style}${isLeader ? "cursor:pointer;" : ""}" ${isLeader ? `data-cell-edit="${pi}_${yi}"` : ""}>${escapeHtml(cell.name || "")}</td>`;
        }).join("")}
        ${isLeader ? `<td><button type="button" class="icon-btn danger" data-del-row="${pi}">✕</button></td>` : ""}
      </tr>`).join("")}
    </tbody></table>`;
  }
  if (isLeader) html += `<button class="btn small secondary" id="addPersonBtn_${branch.id}" style="margin-top:10px;">+ 인원 추가</button>`;

  card.innerHTML = html;
  if (!isLeader) return;

  if (document.getElementById(`reseedBtn_${branch.id}`)) {
    document.getElementById(`reseedBtn_${branch.id}`).onclick = async () => {
      if (!confirm("지금 표를 지우고 2026년까지의 기존 자료로 덮어쓸까요? (지금까지 직접 수정한 내용이 있다면 사라집니다)")) return;
      try {
        await setDoc(doc(db, "rosterEntries", branch.id), seedToFirestoreShape(seed));
        showToast("불러왔습니다.");
        loadAndRenderRosterBranch(branch);
      } catch (err) { alert("불러오는 중 오류: " + err.message); }
    };
  }
  if (document.getElementById(`addYearBtn_${branch.id}`)) {
    document.getElementById(`addYearBtn_${branch.id}`).onclick = () => {
      const label = prompt("추가할 연도 이름을 입력하세요 (예: 2027년)");
      if (!label) return;
      data.years = data.years || [];
      data.people = data.people || [];
      data.years.push(label);
      data.people.forEach(person => { person.cells = person.cells || []; person.cells.push({ name: "", status: null }); });
      saveRosterBranch(branch, data);
    };
  }
  if (document.getElementById(`addPersonBtn_${branch.id}`)) {
    document.getElementById(`addPersonBtn_${branch.id}`).onclick = () => {
      data.people = data.people || [];
      data.people.push({ cells: (data.years || []).map(() => ({ name: "", status: null })) });
      saveRosterBranch(branch, data);
    };
  }
  card.querySelectorAll("[data-del-year]").forEach(btn => {
    btn.onclick = () => {
      const yi = parseInt(btn.dataset.delYear, 10);
      if (!confirm("이 연도 열을 삭제할까요?")) return;
      data.years.splice(yi, 1);
      data.people.forEach(person => person.cells && person.cells.splice(yi, 1));
      saveRosterBranch(branch, data);
    };
  });
  card.querySelectorAll("[data-del-row]").forEach(btn => {
    btn.onclick = () => {
      const pi = parseInt(btn.dataset.delRow, 10);
      if (!confirm("이 사람 행을 삭제할까요?")) return;
      data.people.splice(pi, 1);
      saveRosterBranch(branch, data);
    };
  });
  card.querySelectorAll("[data-cell-edit]").forEach(td => {
    td.onclick = () => {
      const [pi, yi] = td.dataset.cellEdit.split("_").map(Number);
      openRosterCellModal(branch, data, pi, yi);
    };
  });
}

async function saveRosterBranch(branch, data) {
  try {
    await setDoc(doc(db, "rosterEntries", branch.id), data);
    renderRosterBranchCard(branch, data);
  } catch (err) {
    alert("저장 중 오류: " + err.message);
  }
}

function openRosterCellModal(branch, data, personIdx, yearIdx) {
  const root = document.getElementById("modalRoot");
  const person = data.people[personIdx] || { cells: [] };
  const cell = person.cells[yearIdx] || { name: "", status: null };
  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal">
      <h3>${escapeHtml(branch.name)} · ${escapeHtml(data.years[yearIdx] || "")}</h3>
      <form id="rosterCellForm">
        <div class="field"><label>이름</label><input type="text" id="rcName" value="${escapeHtml(cell.name || "")}"></div>
        <div class="field"><label>상태</label>
          <select id="rcStatus">
            <option value="">없음(빈 칸)</option>
            ${ROSTER_LEGEND.map(l => `<option value="${l.key}" ${cell.status === l.key ? "selected" : ""}>${escapeHtml(l.label)}</option>`).join("")}
          </select>
        </div>
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn">저장</button>
        </div>
      </form>
    </div></div>`;
  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("rosterCellForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("rcName").value.trim();
    const status = document.getElementById("rcStatus").value || null;
    if (!data.people[personIdx].cells) data.people[personIdx].cells = [];
    data.people[personIdx].cells[yearIdx] = { name, status };
    root.innerHTML = "";
    await saveRosterBranch(branch, data);
  });
}

/* ===================== OKR 폴더 (시즌 · Objective · KR · KT) ===================== */
const SEASON_DEFS = [
  { n: 1, label: "1시즌 (3~5월)" },
  { n: 2, label: "2시즌 (6~8월)" },
  { n: 3, label: "3시즌 (9~11월)" },
  { n: 4, label: "4시즌 (12~2월)" }
];
function seasonLabel(year, seasonDef) { return `${year}년 ${seasonDef.label}`; }
function seasonOptions() {
  const thisYear = new Date().getFullYear();
  const opts = [];
  for (let y = thisYear - 1; y <= thisYear + 1; y++) {
    SEASON_DEFS.forEach(s => opts.push(seasonLabel(y, s)));
  }
  return opts;
}
function extractSeasonYear(season) {
  const m = String(season || "").match(/(\d{4})년/);
  return m ? parseInt(m[1], 10) : null;
}

function parseSeasonKey(season) {
  const m = String(season || "").match(/(\d{4})년\s*(\d)시즌/);
  if (!m) return 0;
  return parseInt(m[1], 10) * 10 + parseInt(m[2], 10);
}

// KT(Key Task)는 예전엔 문자열만 저장했지만, 이제 { text, score(1~5) } 형태로 저장합니다.
// 예전 데이터(문자열)도 그대로 읽을 수 있도록 변환해줍니다.
function normalizeKts(kts) {
  return (kts || []).map(kt => typeof kt === "string" ? { text: kt, score: 0 } : (kt || { text: "", score: 0 }));
}
// KR 달성율 = 그 KR에 속한 KT들의 점수(1~5) 평균을 100점 만점으로 환산한 값
function krAchievement(kr) {
  const kts = normalizeKts(kr && kr.kts).filter(kt => !richTextIsEmpty(kt.text) && kt.score);
  if (!kts.length) return 0;
  const avg = kts.reduce((s, kt) => s + Number(kt.score || 0), 0) / kts.length;
  return Math.round((avg / 5) * 100);
}
// 종합 달성율 = KR들의 달성율 평균
function overallAchievement(krs) {
  if (!krs || !krs.length) return 0;
  return Math.round(krs.reduce((s, k) => s + krAchievement(k), 0) / krs.length);
}

/* ===================== 업무 트레킹 - 지점별 지시 체크리스트 · 완료율 · 마감기한 =====================
   문서 하나 = 업무 하나. branchDone: { [지점ID]: true } 형태로 지점별 지시 완료 여부를 저장합니다.
=========================================================== */
function taskDdayInfo(deadline) {
  if (!deadline) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const dl = new Date(deadline + "T00:00:00");
  const diffDays = Math.round((dl - today) / 86400000);
  if (diffDays < 0) return { label: `기한 ${Math.abs(diffDays)}일 지남`, tone: "overdue" };
  if (diffDays === 0) return { label: "오늘 마감", tone: "soon" };
  if (diffDays <= 3) return { label: `D-${diffDays}`, tone: "soon" };
  return { label: `D-${diffDays}`, tone: "normal" };
}
const TASK_TONE_STYLE = {
  overdue: "background:#FDEAEA;color:#C0392B;",
  soon: "background:#FFF4DE;color:#B9770E;",
  normal: "background:#EEF3FA;color:var(--blue-deep);"
};
// 업무 트레킹 표에는 원장 지시 대상이 아닌 지점(본사)과, 아직 업무 지시 대상에서 제외한 지점(진학중계)은
// 표시하지 않습니다. 완료율·통계도 자동으로 이 지점들을 뺀 나머지 지점 기준으로만 계산됩니다.
const TASK_TRACKING_EXCLUDED_BRANCHES = ["본사", "진학중계"];
function taskTrackingBranches() {
  return state.branches.filter(b => !TASK_TRACKING_EXCLUDED_BRANCHES.includes(b.name));
}
// 공통 업무(팀장이 전 지점에 내린 지시)는 모든 지점이 "대상"이지만,
// 원장님의 "나만의 업무"(private)는 그 원장님 지점 1곳만 대상입니다. 완료율 계산은 항상 "대상 지점" 기준입니다.
function taskApplicableBranches(task, branches) {
  if (task.private && task.ownerBranchId) return branches.filter(b => b.id === task.ownerBranchId);
  return branches;
}
function taskDoneCount(task, branches) {
  const map = task.branchDone || {};
  const applicable = taskApplicableBranches(task, branches);
  return applicable.reduce((n, b) => n + (map[b.id] ? 1 : 0), 0);
}
function taskCompletionRate(task, branches) {
  const applicable = taskApplicableBranches(task, branches);
  if (!applicable.length) return 0;
  return Math.round((taskDoneCount(task, branches) / applicable.length) * 100);
}
function sortTasksForTracking(docs, branches, sortState) {
  const { column, dir } = sortState || { column: "deadline", dir: "asc" };
  const factor = dir === "desc" ? -1 : 1;
  const sorted = [...docs].sort((a, b) => {
    let cmp = 0;
    if (column === "title") {
      cmp = (a.title || "").localeCompare(b.title || "", "ko");
    } else if (column === "rate") {
      cmp = taskCompletionRate(a, branches) - taskCompletionRate(b, branches);
    } else { // deadline (기본값)
      if (a.deadline && b.deadline) cmp = a.deadline < b.deadline ? -1 : (a.deadline > b.deadline ? 1 : 0);
      else if (a.deadline) cmp = -1;
      else if (b.deadline) cmp = 1;
    }
    if (cmp === 0) cmp = (b.createdAt || "").localeCompare(a.createdAt || "");
    return cmp * factor;
  });
  return sorted;
}
const taskSortState = {}; // section.key -> { column, dir }
function getTaskSortState(sectionKey) {
  return taskSortState[sectionKey] || { column: "deadline", dir: "asc" };
}
function sortArrow(sectionKey, column) {
  const s = getTaskSortState(sectionKey);
  if (s.column !== column) return `<span style="opacity:.25;">↕</span>`;
  return s.dir === "asc" ? "↑" : "↓";
}

const taskArchiveView = {}; // section.key -> 지금 "보관함" 화면을 보고 있는지 여부

// 모든 지점이 완료해서 숨겨둔(보관된) 업무 중, 원래 마감일로부터 1년이 거의 다 되어가는(또는 이미 지난)
// 업무를 찾아서 다음 해 일정으로 자동으로 다시 등록합니다. 원본은 "renewed" 표시를 남겨서 두 번 재등록되지 않게 합니다.
function addYearsToDateStr(dateStr, years) {
  const d = new Date(dateStr + "T00:00:00");
  d.setFullYear(d.getFullYear() + years);
  return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
async function autoRenewHiddenTasks(section, allDocs) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const candidates = allDocs.filter(d => d.hidden && d.deadline && !d.renewed);
  const toRenew = [];
  for (const task of candidates) {
    const nextDeadline = addYearsToDateStr(task.deadline, 1);
    const triggerDate = new Date(nextDeadline + "T00:00:00");
    triggerDate.setDate(triggerDate.getDate() - 30); // 돌아오는 마감일 30일 전부터 재등록
    if (today >= triggerDate) toRenew.push({ task, nextDeadline });
  }
  if (!toRenew.length) return 0;
  await Promise.all(toRenew.map(({ task, nextDeadline }) => Promise.all([
    addDoc(collection(db, "folderEntries"), {
      folderId: section.folderId, title: task.title, deadline: nextDeadline, note: task.note || "",
      branchDone: {}, createdAt: new Date().toISOString(), createdBy: "자동 재등록(작년 업무)",
      renewedFromId: task.id,
      ...(task.private ? { private: true, ownerBranchId: task.ownerBranchId, ownerBranchName: task.ownerBranchName } : {})
    }),
    updateDoc(doc(db, "folderEntries", task.id), { renewed: true, renewedAt: new Date().toISOString() })
  ])));
  return toRenew.length;
}

async function renderTaskTracking(section) {
  const main = document.getElementById("mainContent");
  const isArchive = !!taskArchiveView[section.key];
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}${isArchive ? " · 보관함" : ""}</h1>
        <p>${isArchive ? "숨겨둔 지난 업무들이에요. 다시 쓰려면 \"복원\"을 눌러주세요." : section.desc}</p>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn small secondary" id="taskArchiveToggleBtn">${isArchive ? "← 진행 중 업무로" : "보관함 보기"}</button>
        ${!isArchive && canWriteSection(section) ? `<button class="btn small" id="addTaskBtn">+ 새 업무 등록</button>` : ""}
      </div>
    </div>
    <div id="directorTopicsWrap" style="margin-bottom:16px;"></div>
    <div id="taskStatsWrap" style="margin-bottom:16px;"></div>
    <div class="card" style="overflow:auto;"><div id="taskGridWrap">불러오는 중...</div></div>
    <div id="myTaskWrap"></div>`;

  renderDirectorMeetingTopicsInto(document.getElementById("directorTopicsWrap"));

  document.getElementById("taskArchiveToggleBtn").onclick = () => {
    taskArchiveView[section.key] = !isArchive;
    renderTaskTracking(section);
  };
  if (!isArchive && canWriteSection(section)) {
    document.getElementById("addTaskBtn").onclick = () => openTaskModal(section, null);
  }

  let docs = await fetchDocs(section);
  if (canWriteSection(section)) {
    const renewedCount = await autoRenewHiddenTasks(section, docs);
    if (renewedCount > 0) {
      showToast(`완료 후 보관해둔 업무 ${renewedCount}건을 올해 일정으로 자동 재등록했어요.`);
      docs = await fetchDocs(section);
    }
  }
  if (!isArchive) {
    const hiddenCount = docs.filter(d => d.hidden).length;
    const toggleBtn = document.getElementById("taskArchiveToggleBtn");
    if (toggleBtn) toggleBtn.textContent = hiddenCount ? `보관함 보기 (${hiddenCount})` : "보관함 보기";
  }
  renderTaskTrackingBody(section, docs, isArchive);
}

function renderTaskStats(tasks, branches) {
  const wrap = document.getElementById("taskStatsWrap");
  if (!wrap) return;
  if (!tasks.length) { wrap.innerHTML = ""; return; }
  const avgRate = Math.round(tasks.reduce((sum, t) => sum + taskCompletionRate(t, branches), 0) / tasks.length);
  const overdueCount = tasks.filter(t => taskDdayInfo(t.deadline)?.tone === "overdue" && taskCompletionRate(t, branches) < 100).length;
  const doneCount = tasks.filter(t => taskCompletionRate(t, branches) === 100).length;

  // 지점별 완료율은 그 지점이 "대상"인 업무(공통 업무 + 그 지점 원장님의 나만의 업무)만 분모로 계산합니다.
  const branchRates = branches.map(b => {
    const applicableTasks = tasks.filter(t => taskApplicableBranches(t, branches).some(ab => ab.id === b.id));
    const done = applicableTasks.filter(t => t.branchDone && t.branchDone[b.id]).length;
    const rate = applicableTasks.length ? Math.round((done / applicableTasks.length) * 100) : 0;
    return { branch: b, done, total: applicableTasks.length, rate };
  }).sort((a, b) => a.rate - b.rate); // 완료율이 낮은 지점을 먼저 보여줍니다.

  wrap.innerHTML = `<div class="stat-grid">
    <div class="stat-card"><div class="label">전체 업무</div><div class="value">${tasks.length}건</div></div>
    <div class="stat-card"><div class="label">지시 완료율(평균)</div><div class="value">${avgRate}%</div></div>
    <div class="stat-card"><div class="label">전 지점 완료</div><div class="value">${doneCount}건</div></div>
    <div class="stat-card"><div class="label">마감 지남(미완료)</div><div class="value" style="${overdueCount ? "color:#C0392B;" : ""}">${overdueCount}건</div></div>
  </div>
  <div class="card" style="margin-top:0;">
    <h2 style="margin:0 0 12px;">지점별 지시 완료율</h2>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;">
      ${branchRates.map(({ branch, done, total, rate }) => `<div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;">
          <span style="font-weight:700;font-size:13.5px;">${escapeHtml(branch.name)}</span>
          <span class="mono" style="font-size:12.5px;font-weight:700;color:${rate < 50 ? "#C0392B" : "var(--blue-deep)"};">${rate}%</span>
        </div>
        <div style="background:var(--bg-soft,#EEF1EA);border-radius:6px;height:8px;overflow:hidden;">
          <div style="background:${rate === 100 ? "var(--green-bright)" : rate < 50 ? "#E8938C" : "var(--blue-bright)"};height:100%;width:${rate}%;"></div>
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${done}/${total}건 완료</div>
      </div>`).join("")}
    </div>
  </div>`;
}

function renderTaskTrackingBody(section, docs, isArchive) {
  const wrap = document.getElementById("taskGridWrap");
  const branches = taskTrackingBranches();
  const activeDocs = docs.filter(d => !d.hidden);
  const hiddenDocs = docs.filter(d => d.hidden);

  // 완료율 등 통계는 숨긴(보관된) 업무까지 포함해서 누적으로 계산합니다. (지금 보고 있는 화면이 진행 중/보관함 중 무엇이든 동일)
  const statsWrap = document.getElementById("taskStatsWrap");
  renderTaskStats(docs, branches);
  if (isArchive && statsWrap) {
    statsWrap.insertAdjacentHTML("beforeend", `<div class="card" style="padding:14px 20px;font-size:13px;color:var(--text-muted);margin-top:12px;">보관함에는 숨겨둔 업무가 ${hiddenDocs.length}건 있어요. 원래 마감일로부터 1년이 다 되어가면 자동으로 다음 해 일정으로 다시 등록돼요.</div>`);
  }

  if (!branches.length) { wrap.innerHTML = `<div class="empty-state">등록된 지점이 없습니다. "홈페이지 관리"에서 지점을 먼저 추가해주세요.</div>`; return; }

  const sortState = getTaskSortState(section.key);
  // 공통 업무 표에는 "나만의 업무"(private)를 섞지 않고, 아래 별도 섹션에서만 보여줍니다.
  const baseList = (isArchive ? hiddenDocs : activeDocs).filter(t => !t.private);
  const tasks = sortTasksForTracking(baseList, branches, sortState);

  const myTaskPool = (isArchive ? hiddenDocs : activeDocs).filter(t => t.private);
  // 읽기 범위는 화면(클라이언트)에서만 지점별로 제한합니다. 팀장·뷰어는 전체, 원장님(팀원)은 자기 지점 것만 봅니다.
  const myTasks = canViewAllRole() ? myTaskPool : myTaskPool.filter(t => t.ownerBranchId === state.profile.branchId);
  renderMyTasksSection(section, myTasks, isArchive, branches);

  if (!tasks.length) {
    wrap.innerHTML = isArchive
      ? `<div class="empty-state">아직 보관된(숨긴) 공통 업무가 없습니다.</div>`
      : `<div class="empty-state">아직 등록된 공통 업무가 없습니다.${canWriteSection(section) ? " 위에서 새 업무를 등록해보세요." : ""}</div>`;
    return;
  }

  const editableGlobally = canWriteSection(section);
  const sortableTh = (col, label, extraStyle) => `<th data-sort-col="${col}" style="cursor:pointer;user-select:none;${extraStyle || ""}">${label} <span style="font-size:11px;">${sortArrow(section.key, col)}</span></th>`;

  let html = `<table style="min-width:${760 + branches.length * 90}px;"><thead><tr>
    ${sortableTh("title", "업무명", "min-width:220px;")}
    ${sortableTh("deadline", "마감기한", "min-width:110px;")}
    ${branches.map(b => `<th style="text-align:center;min-width:80px;">${escapeHtml(b.name)}</th>`).join("")}
    ${sortableTh("rate", "완료율", "min-width:130px;")}
    ${editableGlobally ? `<th style="min-width:110px;">관리</th>` : ""}
  </tr></thead><tbody>`;

  tasks.forEach(task => {
    const dday = taskDdayInfo(task.deadline);
    const rate = taskCompletionRate(task, branches);
    const rowTone = !isArchive && dday?.tone === "overdue" && rate < 100 ? "background:#FFFBF8;" : "";
    html += `<tr style="${rowTone}">
      <td>
        <div style="font-weight:700;">${escapeHtml(task.title || "")}</div>
        ${task.note ? `<div style="font-size:12px;color:var(--text-muted);margin-top:2px;white-space:pre-wrap;">${escapeHtml(task.note)}</div>` : ""}
      </td>
      <td style="white-space:nowrap;">
        ${task.deadline ? `<div class="mono" style="font-size:12.5px;">${escapeHtml(task.deadline)}</div>` : ""}
        ${!isArchive && dday ? `<span class="pill" style="display:inline-block;margin-top:4px;padding:2px 8px;border-radius:20px;font-size:11px;font-weight:700;${TASK_TONE_STYLE[dday.tone]}">${dday.label}</span>` : (isArchive ? "" : `<span style="font-size:12px;color:var(--text-muted);">-</span>`)}
      </td>
      ${branches.map(b => {
        const checked = !!(task.branchDone && task.branchDone[b.id]);
        const canToggle = !isArchive && (editableGlobally || canCreateForBranch(section, b.id));
        return `<td style="text-align:center;">
          <input type="checkbox" data-task-toggle="${task.id}" data-branch="${b.id}" ${checked ? "checked" : ""} ${canToggle ? "" : "disabled"} style="width:18px;height:18px;cursor:${canToggle ? "pointer" : "default"};">
        </td>`;
      }).join("")}
      <td>
        <div style="display:flex;align-items:center;gap:8px;">
          <div style="flex:1;background:var(--bg-soft,#EEF1EA);border-radius:6px;height:8px;overflow:hidden;min-width:50px;">
            <div style="background:${rate === 100 ? "var(--green-bright)" : "var(--blue-bright)"};height:100%;width:${rate}%;"></div>
          </div>
          <span class="mono" style="font-size:12.5px;font-weight:700;white-space:nowrap;">${taskDoneCount(task, branches)}/${branches.length}</span>
        </div>
      </td>
      ${editableGlobally ? (isArchive ? `<td style="white-space:nowrap;">
        <button class="icon-btn" data-restore-task="${task.id}">복원</button>
        <button class="icon-btn danger" data-del-task="${task.id}">삭제</button>
      </td>` : `<td style="white-space:nowrap;">
        <button class="icon-btn" data-hide-task="${task.id}" title="이 업무를 목록에서 숨기고 보관함으로 옮깁니다 (완료율과 관계없이 숨길 수 있어요)">숨기기</button>
        <button class="icon-btn" data-edit-task="${task.id}">수정</button>
        <button class="icon-btn danger" data-del-task="${task.id}">삭제</button>
      </td>`) : ""}
    </tr>`;
  });
  html += `</tbody></table>`;
  wrap.innerHTML = html;

  wrap.querySelectorAll("[data-sort-col]").forEach(th => {
    th.onclick = () => {
      const col = th.dataset.sortCol;
      const cur = getTaskSortState(section.key);
      taskSortState[section.key] = cur.column === col
        ? { column: col, dir: cur.dir === "asc" ? "desc" : "asc" }
        : { column: col, dir: "asc" };
      renderTaskTrackingBody(section, docs, isArchive);
    };
  });
  if (!isArchive) {
    wrap.querySelectorAll("[data-task-toggle]").forEach(chk => {
      chk.onchange = async () => {
        const taskId = chk.dataset.taskToggle;
        const branchId = chk.dataset.branch;
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        const wasChecked = chk.checked;
        chk.disabled = true;
        try {
          await updateDoc(doc(db, "folderEntries", taskId), { [`branchDone.${branchId}`]: wasChecked });
          task.branchDone = { ...(task.branchDone || {}), [branchId]: wasChecked };
          renderTaskTrackingBody(section, docs, isArchive);
        } catch (err) {
          chk.checked = !wasChecked;
          chk.disabled = false;
          alert("저장 중 오류가 발생했습니다: " + err.message);
        }
      };
    });
  }
  wrap.querySelectorAll("[data-edit-task]").forEach(btn => {
    btn.onclick = () => openTaskModal(section, tasks.find(t => t.id === btn.dataset.editTask));
  });
  wrap.querySelectorAll("[data-del-task]").forEach(btn => {
    btn.onclick = async () => {
      if (!confirm(isArchive ? "보관함에서 이 업무를 완전히 삭제할까요? 되돌릴 수 없습니다." : "이 업무를 삭제할까요?")) return;
      await deleteDoc(doc(db, "folderEntries", btn.dataset.delTask));
      showToast("삭제되었습니다.");
      renderSection(section.key);
    };
  });
  wrap.querySelectorAll("[data-hide-task]").forEach(btn => {
    btn.onclick = async () => {
      await updateDoc(doc(db, "folderEntries", btn.dataset.hideTask), { hidden: true, hiddenAt: new Date().toISOString() });
      showToast("보관함으로 옮겼습니다.");
      renderSection(section.key);
    };
  });
  wrap.querySelectorAll("[data-restore-task]").forEach(btn => {
    btn.onclick = async () => {
      await updateDoc(doc(db, "folderEntries", btn.dataset.restoreTask), { hidden: false });
      showToast("복원되었습니다.");
      renderSection(section.key);
    };
  });
}

function openTaskModal(section, existing) {
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal">
      <h3>${existing ? "업무 수정" : "새 업무 등록"} · ${section.label}</h3>
      <form id="taskForm">
        <div class="field"><label>업무명</label><input type="text" id="taskTitle" value="${escapeHtml(existing?.title || "")}" placeholder="예: 8월 상담 매뉴얼 배포" required></div>
        <div class="field"><label>마감기한</label><input type="date" id="taskDeadline" value="${escapeHtml(existing?.deadline || "")}"></div>
        <div class="field"><label>지시 내용(선택)</label><textarea id="taskNote" rows="3" placeholder="원장님께 전달할 지시 내용을 적어두면 체크리스트 아래에 함께 표시됩니다.">${escapeHtml(existing?.note || "")}</textarea></div>
        <p style="font-size:11px;color:var(--text-muted);margin:-6px 0 10px;">등록 후 목록 표에서 지점별로 체크박스를 눌러 지시 완료 여부를 표시할 수 있어요.</p>
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn" id="saveTaskBtn">저장</button>
        </div>
      </form>
    </div></div>`;
  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("taskForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("taskTitle").value.trim();
    if (!title) return;
    const deadline = document.getElementById("taskDeadline").value;
    const note = document.getElementById("taskNote").value.trim();
    const saveBtn = document.getElementById("saveTaskBtn");
    saveBtn.disabled = true;
    try {
      if (existing) {
        await updateDoc(doc(db, "folderEntries", existing.id), { title, deadline, note });
      } else {
        await addDoc(collection(db, "folderEntries"), {
          folderId: section.folderId, title, deadline, note,
          branchDone: {}, createdAt: new Date().toISOString(), createdBy: state.profile.name
        });
      }
      root.innerHTML = "";
      showToast("저장되었습니다.");
      renderSection(section.key);
    } catch (err) {
      saveBtn.disabled = false;
      alert("저장 중 오류가 발생했습니다: " + err.message);
    }
  });
}

/* ===================== 나만의 업무(원장님 개인 업무) =====================
   지점 업무 체크리스트 안에, 해당 지점 원장님이 혼자 올리고 "자신 + 팀장"만 보는 개인 업무 목록입니다.
   - folderEntries 문서에 private:true, ownerBranchId, ownerBranchName 을 추가로 저장합니다.
   - 완료 체크는 공통 업무와 똑같이 branchDone.{ownerBranchId} 에 저장해서, 완료율 계산 로직을 그대로 재사용합니다.
   - 읽기 범위 제한은 화면(클라이언트)에서만 적용됩니다. (다른 지점 원장님에게는 화면에 보이지 않지만, Firestore 조회 자체를 지점별로
     나눌 수는 없어서 — 같은 폴더의 공통 업무 조회와 쿼리를 공유하기 때문 — 서버 차원의 "읽기" 차단은 아닙니다.
     반면 등록/수정/삭제(쓰기)는 firestore.rules에서 본인 지점 + 팀장만 가능하도록 서버에서도 막아둡니다.)
=========================================================== */
function renderMyTasksSection(section, tasks, isArchive, branches) {
  const wrap = document.getElementById("myTaskWrap");
  if (!wrap) return;
  const isLeaderView = canViewAllRole();
  const canAdd = !isArchive && canAddMyTask();

  let bodyHtml;
  if (!tasks.length) {
    bodyHtml = `<div class="empty-state" style="padding:16px 0;">${isArchive ? "보관된 나만의 업무가 없습니다." : "등록된 나만의 업무가 없습니다."}</div>`;
  } else {
    const groups = isLeaderView
      ? branches.map(b => ({ branch: b, list: tasks.filter(t => t.ownerBranchId === b.id) })).filter(g => g.list.length)
      : [{ branch: null, list: tasks }];
    bodyHtml = groups.map(({ branch, list }) => `
      ${branch ? `<h3 style="margin:16px 0 8px;font-size:13.5px;">${escapeHtml(branch.name)}</h3>` : ""}
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${list.map(task => {
          const checked = !!(task.branchDone && task.branchDone[task.ownerBranchId]);
          const dday = taskDdayInfo(task.deadline);
          const canManage = canManageMyTask(task);
          const canToggle = !isArchive && canManage;
          return `<div style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid var(--border,#E5E7E0);border-radius:8px;${checked ? "opacity:.6;" : ""}">
            <input type="checkbox" data-mytask-toggle="${task.id}" ${checked ? "checked" : ""} ${canToggle ? "" : "disabled"} style="width:18px;height:18px;margin-top:2px;cursor:${canToggle ? "pointer" : "default"};">
            <div style="flex:1;min-width:0;">
              <div style="font-weight:700;${checked ? "text-decoration:line-through;" : ""}">${escapeHtml(task.title || "")}</div>
              ${task.note ? `<div style="font-size:12px;color:var(--text-muted);margin-top:2px;white-space:pre-wrap;">${escapeHtml(task.note)}</div>` : ""}
              <div style="display:flex;gap:8px;align-items:center;margin-top:4px;flex-wrap:wrap;">
                ${task.deadline ? `<span class="mono" style="font-size:12px;color:var(--text-muted);">${escapeHtml(task.deadline)}</span>` : ""}
                ${!isArchive && dday ? `<span class="pill" style="display:inline-block;padding:2px 8px;border-radius:20px;font-size:11px;font-weight:700;${TASK_TONE_STYLE[dday.tone]}">${dday.label}</span>` : ""}
              </div>
            </div>
            ${canManage ? `<div style="display:flex;gap:4px;white-space:nowrap;">
              ${isArchive
                ? `<button class="icon-btn" data-mytask-restore="${task.id}">복원</button><button class="icon-btn danger" data-mytask-del="${task.id}">삭제</button>`
                : `<button class="icon-btn" data-mytask-edit="${task.id}">수정</button><button class="icon-btn" data-mytask-hide="${task.id}">숨기기</button><button class="icon-btn danger" data-mytask-del="${task.id}">삭제</button>`}
            </div>` : ""}
          </div>`;
        }).join("")}
      </div>`).join("");
  }

  wrap.innerHTML = `<div class="card" style="margin-top:16px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;flex-wrap:wrap;gap:8px;">
      <h2 style="margin:0;">나만의 업무${isArchive ? " · 보관함" : ""}</h2>
      ${canAdd ? `<button class="btn small secondary" id="addMyTaskBtn">+ 내 업무 등록</button>` : ""}
    </div>
    <p style="font-size:12px;color:var(--text-muted);margin:0 0 10px;">원장님 자신과 팀장님만 보는 개인 업무예요. (다른 지점에는 보이지 않아요)</p>
    ${bodyHtml}
  </div>`;

  if (canAdd) {
    document.getElementById("addMyTaskBtn").onclick = () => openMyTaskModal(section, null);
  }
  wrap.querySelectorAll("[data-mytask-toggle]").forEach(chk => {
    chk.onchange = async () => {
      const taskId = chk.dataset.mytaskToggle;
      const task = tasks.find(t => t.id === taskId);
      if (!task) return;
      const wasChecked = chk.checked;
      chk.disabled = true;
      try {
        await updateDoc(doc(db, "folderEntries", taskId), { [`branchDone.${task.ownerBranchId}`]: wasChecked });
        renderSection(section.key);
      } catch (err) {
        chk.checked = !wasChecked;
        chk.disabled = false;
        alert("저장 중 오류가 발생했습니다: " + err.message);
      }
    };
  });
  wrap.querySelectorAll("[data-mytask-edit]").forEach(btn => {
    btn.onclick = () => openMyTaskModal(section, tasks.find(t => t.id === btn.dataset.mytaskEdit));
  });
  wrap.querySelectorAll("[data-mytask-hide]").forEach(btn => {
    btn.onclick = async () => {
      await updateDoc(doc(db, "folderEntries", btn.dataset.mytaskHide), { hidden: true, hiddenAt: new Date().toISOString() });
      showToast("보관함으로 옮겼습니다.");
      renderSection(section.key);
    };
  });
  wrap.querySelectorAll("[data-mytask-restore]").forEach(btn => {
    btn.onclick = async () => {
      await updateDoc(doc(db, "folderEntries", btn.dataset.mytaskRestore), { hidden: false });
      showToast("복원되었습니다.");
      renderSection(section.key);
    };
  });
  wrap.querySelectorAll("[data-mytask-del]").forEach(btn => {
    btn.onclick = async () => {
      if (!confirm(isArchive ? "보관함에서 이 업무를 완전히 삭제할까요? 되돌릴 수 없습니다." : "이 업무를 삭제할까요?")) return;
      await deleteDoc(doc(db, "folderEntries", btn.dataset.mytaskDel));
      showToast("삭제되었습니다.");
      renderSection(section.key);
    };
  });
}

function openMyTaskModal(section, existing) {
  const root = document.getElementById("modalRoot");
  const branches = taskTrackingBranches();
  const isLeader = state.profile.role === "leader";
  const showBranchPicker = isLeader && !existing;

  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal">
      <h3>${existing ? "내 업무 수정" : "내 업무 등록"} · 나만의 업무</h3>
      <form id="myTaskForm">
        ${showBranchPicker
          ? `<div class="field"><label>지점</label><select id="myTaskBranch">${branches.map(b => `<option value="${b.id}" data-name="${escapeHtml(b.name)}">${escapeHtml(b.name)}</option>`).join("")}</select></div>`
          : `<p style="font-size:12px;color:var(--text-muted);margin:-4px 0 10px;">지점: ${escapeHtml(existing ? (existing.ownerBranchName || "") : (state.profile.branchName || ""))}</p>`}
        <div class="field"><label>업무명</label><input type="text" id="myTaskTitle" value="${escapeHtml(existing?.title || "")}" placeholder="예: 10월 학부모 상담 정리" required></div>
        <div class="field"><label>마감기한(선택)</label><input type="date" id="myTaskDeadline" value="${escapeHtml(existing?.deadline || "")}"></div>
        <div class="field"><label>메모(선택)</label><textarea id="myTaskNote" rows="3" placeholder="잊지 않게 적어두고 싶은 내용을 써주세요.">${escapeHtml(existing?.note || "")}</textarea></div>
        <p style="font-size:11px;color:var(--text-muted);margin:-6px 0 10px;">이 업무는 나와 팀장님만 볼 수 있어요.</p>
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelMyTaskBtn">취소</button>
          <button type="submit" class="btn" id="saveMyTaskBtn">저장</button>
        </div>
      </form>
    </div></div>`;
  document.getElementById("cancelMyTaskBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("myTaskForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("myTaskTitle").value.trim();
    if (!title) return;
    const deadline = document.getElementById("myTaskDeadline").value;
    const note = document.getElementById("myTaskNote").value.trim();
    const saveBtn = document.getElementById("saveMyTaskBtn");
    saveBtn.disabled = true;
    try {
      if (existing) {
        await updateDoc(doc(db, "folderEntries", existing.id), { title, deadline, note });
      } else {
        let ownerBranchId = state.profile.branchId;
        let ownerBranchName = state.profile.branchName || "";
        const branchSel = document.getElementById("myTaskBranch");
        if (branchSel) {
          ownerBranchId = branchSel.value;
          ownerBranchName = branchSel.selectedOptions[0]?.dataset.name || "";
        }
        await addDoc(collection(db, "folderEntries"), {
          folderId: section.folderId, title, deadline, note,
          private: true, ownerBranchId, ownerBranchName,
          branchDone: {}, createdAt: new Date().toISOString(), createdBy: state.profile.name
        });
      }
      root.innerHTML = "";
      showToast("저장되었습니다.");
      renderSection(section.key);
    } catch (err) {
      saveBtn.disabled = false;
      alert("저장 중 오류가 발생했습니다: " + err.message);
    }
  });
}


/* ===================== 팀장 업무 체크리스트 (주기별 칸반 · 완료율) =====================
   팀장 업무 매뉴얼의 반복 업무를 일간·주간·월간·분기·반기·연간 6개 열로 나눠 체크합니다.
   - 업무 1건 = folderEntries 문서 1개 (kind:"routine")
   - 완료 여부는 문서의 done[기간키]에 저장 → 기간이 바뀌면 자동으로 빈 체크리스트가 되고, 지난 기록은 그대로 남습니다.
     · 일간: "2026-10-14"  · 주간: "W2026-10-12"(그 주 월요일)  · 월간/분기/반기/연간: "2026-10"
   - 지점별 업무(perBranch)는 done[기간키] = { 지점ID: true } 형태로 지점마다 체크합니다.
   - 월간 업무는 week(1~4, 0=주차 무관), 분기·반기·연간 업무는 months([1~12])로 해당 시기를 정합니다.
=========================================================== */
const ROUTINE_CADENCES = [
  { key: "daily",     label: "일간", color: "var(--magenta-bright)" },
  { key: "weekly",    label: "주간", color: "var(--blue-bright)" },
  { key: "monthly",   label: "월간", color: "var(--green-bright)" },
  { key: "quarterly", label: "분기", color: "#E8A33C" },
  { key: "half",      label: "반기", color: "#8E7CC3" },
  { key: "yearly",    label: "연간", color: "#9CA88F" }
];
const ROUTINE_WEEKDAYS = ["", "월", "화", "수", "목", "금"];

// 팀장 업무 매뉴얼(2024.4~2026.10 일정 분석) 기준 기본 업무. "기본 업무 불러오기" 버튼으로 한 번에 등록합니다.
const ROUTINE_DEFAULT_TASKS = [
  // 일간
  { cadence: "daily", title: "고객지표 확인" },
  { cadence: "daily", title: "일일일정표 확인" },
  { cadence: "daily", title: "지출결의서 확인" },
  { cadence: "daily", title: "주말근무표 · 연차 확인" },
  // 주간
  { cadence: "weekly", weekday: 1, title: "포커싱 공유" },
  { cadence: "weekly", weekday: 1, title: "지점 주간회의록 점검" },
  { cadence: "weekly", title: "진학입시센터 회의 (1시간)", note: "1·2·4주차: 김정서·홍다혜 원장 / 3주차: 이사님·한지윤 팀장 참석 전체 회의" },
  { cadence: "weekly", weekday: 5, title: "다음 주 미팅 안건 · 자료 준비" },
  // 월간 - 1주차
  { cadence: "monthly", week: 1, title: "지점별 업무 확인 · 포커싱 점검", perBranch: true },
  { cadence: "monthly", week: 1, title: "팀장스터디" },
  { cadence: "monthly", week: 1, title: "전체 회의 + 팀회의", note: "고객지표 최신화 확인, 유입지표(DB) 기입" },
  { cadence: "monthly", week: 1, title: "전체 회의 정리 · 공유" },
  // 월간 - 2주차
  { cadence: "monthly", week: 2, title: "월간 지표 분석 (3시간)", note: "오프라인 미팅 직전 월요일 오전. 지점별 초기이탈율·임팩트·등록/종료 비교, 지점별 질문 1개씩 도출" },
  { cadence: "monthly", week: 2, title: "지점 오프라인 미팅 (2시간, 팀원 미팅 → 원장 미팅)", perBranch: true, note: "지난달 포커싱 성찰, 지난달 지표분석, 이번 달 포커싱 진행 상황, 다음 달 포커싱 수립" },
  { cadence: "monthly", week: 2, title: "지감 회의" },
  { cadence: "monthly", week: 2, title: "원장별 다음 달 포커싱 기록" },
  // 월간 - 3주차
  { cadence: "monthly", week: 3, title: "종료 · 유입 · 손익 리뷰 (2시간)", note: "3·4주차 온라인 미팅 직전. 종료·유입 분석, 에듀큐브 신호등, 지난달 손익계산서, 고객만족도 결과" },
  { cadence: "monthly", week: 3, title: "지점 온라인 미팅 (1시간)", perBranch: true, note: "종료분석, 유입분석(초기학생 브리핑, 지점 DB), 에듀큐브 상담일지, 에듀큐브 신호등 체크" },
  { cadence: "monthly", week: 3, title: "본사회의 준비" },
  { cadence: "monthly", week: 3, title: "본사(팀장) 회의" },
  { cadence: "monthly", week: 3, title: "팀코칭" },
  // 월간 - 4주차
  { cadence: "monthly", week: 4, title: "지점 온라인 미팅 (1시간)", perBranch: true, note: "이번 달 포커싱 진행 상황, 다음 달 포커싱 진행 상황 및 수정, 지난달 손익계산서 분석, 본사 고객만족도조사 리뷰" },
  { cadence: "monthly", week: 4, title: "리더스터디" },
  { cadence: "monthly", week: 4, title: "이사님 개별미팅" },
  { cadence: "monthly", week: 4, title: "다음 달 일정 조율 · 연차 정리" },
  { cadence: "monthly", week: 4, title: "연간 캘린더 다음 달 항목 확인" },
  // 월간 - 주차 무관
  { cadence: "monthly", week: 0, title: "손익계산서 확인" },
  { cadence: "monthly", week: 0, title: "월간 자주학 점검" },
  { cadence: "monthly", week: 0, title: "BTS 점검" },
  { cadence: "monthly", week: 0, title: "월간 이팀장 영상" },
  { cadence: "monthly", week: 0, title: "지점 회식 · 식사 순회" },
  // 분기
  { cadence: "quarterly", months: [3, 6, 9, 12], title: "분기 전략 데이 (반나절)", note: "분기 마지막 주. 분기 결산, 다음 분기 OKR·지점별 포커싱 방향" },
  { cadence: "quarterly", months: [3, 6, 9, 12], title: "팀장-팀원 분기 개별미팅" },
  { cadence: "quarterly", months: [3, 6, 9, 12], title: "분기 비전 공유" },
  { cadence: "quarterly", months: [3, 6, 9, 12], title: "교육청 행정 서류 점검" },
  { cadence: "quarterly", months: [1, 4, 7, 10], title: "분기 스타 발표" },
  // 반기
  { cadence: "half", months: [6, 12], title: "인사평가 작성 · 검수" },
  { cadence: "half", months: [7, 1], title: "셀프리더 · 임팩트 측정" },
  { cadence: "half", months: [8, 2], title: "셀프리더 인터뷰" },
  { cadence: "half", months: [9, 3], title: "셀프리더 · 임팩트 발표" },
  { cadence: "half", months: [8, 2], title: "승진 신청 · 발표 (승진자 면접)" },
  { cadence: "half", months: [9, 3], title: "승진자 발령 · 승진자 디너" },
  { cadence: "half", months: [8, 2], title: "학부모 만족도 조사" },
  // 연간
  { cadence: "yearly", months: [2], title: "연간총회" },
  { cadence: "yearly", months: [3], title: "연봉 · 근로계약" },
  { cadence: "yearly", months: [3], title: "새학기 설비 점검 · 조치" },
  { cadence: "yearly", months: [5], title: "상상상생데이" },
  { cadence: "yearly", months: [5], title: "전반기 직무 만족도 조사" },
  { cadence: "yearly", months: [5, 6, 10, 11], title: "리더 다면평가 (지점별 순차)" },
  { cadence: "yearly", months: [7], title: "하반기 결원 예상 · 채용 공고", note: "8월 승진·다면평가·채용 몰림을 분산" },
  { cadence: "yearly", months: [7], title: "미소진 연차 지정" },
  { cadence: "yearly", months: [8], title: "전국원장워크샵 · 리더 MT" },
  { cadence: "yearly", months: [9], title: "다음 해 일정표 · 슈퍼바이징 일정 수립" },
  { cadence: "yearly", months: [10], title: "미소진 연차 공지" },
  { cadence: "yearly", months: [11], title: "가치토크 · 에듀코치 시상식" },
  { cadence: "yearly", months: [11], title: "원장 교육 기획" },
  { cadence: "yearly", months: [12], title: "성찰데이" },
  { cadence: "yearly", months: [1], title: "올림피아드" },
  { cadence: "yearly", months: [2], title: "검정고시 · 반수/재수 PG 제작" },
  { cadence: "yearly", months: [3], title: "검정고시 · 반수/재수 PG 홍보" },
  { cadence: "yearly", months: [4], title: "썸머스쿨 PG 제작" },
  { cadence: "yearly", months: [5], title: "썸머스쿨 PG 홍보 · 9모 대비 PG 제작" },
  { cadence: "yearly", months: [6], title: "9모 대비 PG 홍보 · 썸머스쿨 세미나" },
  { cadence: "yearly", months: [7], title: "예비고1 · 2학기 중1 PG 제작" },
  { cadence: "yearly", months: [8], title: "예비고1 · 중1 PG 홍보 · 내신 PG 재홍보" },
  { cadence: "yearly", months: [9], title: "윈터스쿨 PG 제작" },
  { cadence: "yearly", months: [10], title: "윈터스쿨 PG 홍보 · 예비고1 세미나" },
  { cadence: "yearly", months: [11], title: "윈터스쿨 PG 홍보" },
  { cadence: "yearly", months: [12], title: "윈터스쿨 세미나" },
  { cadence: "yearly", months: [1], title: "새학기 내신 대비 PG 제작" },
  { cadence: "yearly", months: [2], title: "새학기 내신 대비 PG 홍보" }
];

function routineToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function routineYmd(d) { return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
function routineMonday(d) {
  const m = new Date(d); const wd = m.getDay(); // 0=일
  m.setDate(m.getDate() - (wd === 0 ? 6 : wd - 1));
  return m;
}
// 그 달의 몇 주차인지 (1~7일=1주차 … 22일 이후=4주차)
function routineWeekOfMonth(d) { return Math.min(4, Math.floor((d.getDate() - 1) / 7) + 1); }
function routinePeriodKey(cadence, d) {
  if (cadence === "daily") return routineYmd(d);
  if (cadence === "weekly") return "W" + routineYmd(routineMonday(d));
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
function routinePeriodLabel(cadence, d) {
  const wd = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
  if (cadence === "daily") return `${d.getMonth() + 1}월 ${d.getDate()}일 (${wd})`;
  if (cadence === "weekly") {
    const mon = routineMonday(d); const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    return `${mon.getMonth() + 1}/${mon.getDate()} ~ ${sun.getMonth() + 1}/${sun.getDate()}`;
  }
  if (cadence === "monthly") return `${d.getMonth() + 1}월 · 지금 ${routineWeekOfMonth(d)}주차`;
  if (cadence === "quarterly") return `${Math.floor(d.getMonth() / 3) + 1}분기 · ${d.getMonth() + 1}월 해당`;
  return `${d.getMonth() + 1}월 해당`;
}
// 이번 기간에 보여줄 업무인지 (분기·반기·연간은 해당 월에만)
function routineIsActive(task, d) {
  if (["quarterly", "half", "yearly"].includes(task.cadence)) {
    return Array.isArray(task.months) && task.months.includes(d.getMonth() + 1);
  }
  return true;
}
// 업무 1건의 완료 비율(0~1). 지점별 업무는 체크한 지점 수 / 전체 지점 수
function routineTaskProgress(task, periodKey, branches) {
  const v = (task.done || {})[periodKey];
  if (!task.perBranch) return v === true ? 1 : 0;
  if (!branches.length || !v || typeof v !== "object") return 0;
  return branches.reduce((n, b) => n + (v[b.id] ? 1 : 0), 0) / branches.length;
}
function routineRate(tasks, periodKey, branches) {
  if (!tasks.length) return { done: 0, total: 0, rate: 0 };
  const sum = tasks.reduce((s, t) => s + routineTaskProgress(t, periodKey, branches), 0);
  return { done: Math.round(sum * 10) / 10, total: tasks.length, rate: Math.round((sum / tasks.length) * 100) };
}
function routineHasRecord(tasks, periodKey) {
  return tasks.some(t => t.done && Object.prototype.hasOwnProperty.call(t.done, periodKey));
}
function routineRateColor(rate) { return rate === 100 ? "var(--green-bright)" : rate < 50 ? "#E8938C" : "var(--blue-bright)"; }
function routineSortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    const wa = a.cadence === "weekly" ? (a.weekday || 9) : (a.week || 9);
    const wb = b.cadence === "weekly" ? (b.weekday || 9) : (b.week || 9);
    if (wa !== wb) return wa - wb;
    const ma = (a.months || [])[0] || 0, mb = (b.months || [])[0] || 0;
    if (ma !== mb) return ma - mb;
    return (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || "").localeCompare(b.createdAt || "");
  });
}

const routineViewState = {}; // section.key -> { showAll: bool, date: Date }

async function renderRoutineChecklist(section) {
  const main = document.getElementById("mainContent");
  const canEdit = canWriteSection(section);
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}</p>
      </div>
      ${canEdit ? `<button class="btn small" id="addRoutineBtn">+ 업무 추가</button>` : ""}
    </div>
    <div id="routineStatsWrap" style="margin-bottom:16px;"></div>
    <div id="routineBoardWrap">불러오는 중...</div>`;
  if (canEdit) document.getElementById("addRoutineBtn").onclick = () => openRoutineModal(section, null, "daily");

  const docs = (await fetchDocs(section)).filter(d => d.kind === "routine");
  renderRoutineBody(section, docs);
}

function renderRoutineBody(section, docs) {
  const wrap = document.getElementById("routineBoardWrap");
  if (!wrap) return;
  const canEdit = canWriteSection(section);
  const view = routineViewState[section.key] || (routineViewState[section.key] = { showAll: false, openWeeks: {} });
  const today = routineToday();
  const branches = taskTrackingBranches();

  if (!docs.length) {
    wrap.innerHTML = `<div class="card"><div class="empty-state">아직 등록된 업무가 없습니다.${canEdit ? `<br><br>
      <button class="btn small" id="seedRoutineBtn">팀장 업무 매뉴얼 기본 업무 불러오기 (${ROUTINE_DEFAULT_TASKS.length}건)</button>` : ""}</div></div>`;
    document.getElementById("routineStatsWrap").innerHTML = "";
    const seedBtn = document.getElementById("seedRoutineBtn");
    if (seedBtn) seedBtn.onclick = () => seedRoutineTasks(section, seedBtn);
    return;
  }

  // 열(주기)별 데이터 계산
  const cols = ROUTINE_CADENCES.map(c => {
    const all = routineSortTasks(docs.filter(t => t.cadence === c.key));
    const active = all.filter(t => routineIsActive(t, today));
    const periodKey = routinePeriodKey(c.key, today);
    return { ...c, all, active, periodKey, stat: routineRate(active, periodKey, branches) };
  });

  // 상단 요약: 이번 기간 완료율 + 지난 4주 주간 · 지난 3개월 월간 기록
  const weekHistory = [1, 2, 3, 4].map(n => {
    const d = new Date(today); d.setDate(d.getDate() - 7 * n);
    const col = cols.find(c => c.key === "weekly");
    const pk = routinePeriodKey("weekly", d);
    return { label: `${n}주 전`, recorded: routineHasRecord(col.all, pk), ...routineRate(col.all, pk, branches) };
  });
  const monthHistory = [1, 2, 3].map(n => {
    const d = new Date(today.getFullYear(), today.getMonth() - n, 1);
    const col = cols.find(c => c.key === "monthly");
    const pk = routinePeriodKey("monthly", d);
    return { label: `${d.getMonth() + 1}월`, recorded: routineHasRecord(col.all, pk), ...routineRate(col.all, pk, branches) };
  });
  const overall = (() => {
    const totals = cols.reduce((acc, c) => ({ sum: acc.sum + c.stat.done, n: acc.n + c.stat.total }), { sum: 0, n: 0 });
    return totals.n ? Math.round((totals.sum / totals.n) * 100) : 0;
  })();
  const histChip = h => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:10px;font-size:11.5px;color:var(--text-muted);">${h.label}
      <b class="mono" style="color:${h.recorded ? routineRateColor(h.rate) : "var(--text-muted)"};">${h.recorded ? h.rate + "%" : "-"}</b></span>`;
  document.getElementById("routineStatsWrap").innerHTML = `<div class="stat-grid">
      <div class="stat-card"><div class="label">지금 해야 할 업무 전체</div><div class="value" style="color:${routineRateColor(overall)};">${overall}%</div></div>
      ${cols.slice(0, 3).map(c => `<div class="stat-card"><div class="label">${c.label} 완료율</div>
        <div class="value" style="color:${c.stat.total ? routineRateColor(c.stat.rate) : "inherit"};">${c.stat.total ? c.stat.rate + "%" : "-"}</div></div>`).join("")}
    </div>
    <div class="card" style="margin-top:0;padding:14px 18px;display:flex;flex-wrap:wrap;gap:6px 22px;align-items:center;">
      <span style="font-size:12.5px;font-weight:700;">지난 기록</span>
      <span>주간 ${weekHistory.map(histChip).join("")}</span>
      <span>월간 ${monthHistory.map(histChip).join("")}</span>
      <label style="margin-left:auto;font-size:12px;color:var(--text-muted);display:flex;align-items:center;gap:6px;cursor:pointer;">
        <input type="checkbox" id="routineShowAll" ${view.showAll ? "checked" : ""}> 분기·반기·연간 전체 업무 보기</label>
    </div>`;
  document.getElementById("routineShowAll").onchange = (e) => { view.showAll = e.target.checked; renderRoutineBody(section, docs); };

  const curWeek = routineWeekOfMonth(today);
  const itemHtml = (t, c) => {
    const progress = routineTaskProgress(t, c.periodKey, branches);
    const isDone = progress === 1;
    const inactive = !routineIsActive(t, today);
    let tag = "";
    if (t.cadence === "weekly" && t.weekday) tag = `${ROUTINE_WEEKDAYS[t.weekday]}요일`;
    if (["quarterly", "half", "yearly"].includes(t.cadence) && t.months?.length) tag = t.months.map(m => m + "월").join("·");
    const branchRow = t.perBranch ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;">
        ${branches.map(b => {
          const on = !!(((t.done || {})[c.periodKey]) || {})[b.id];
          return `<label style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:20px;font-size:11.5px;font-weight:700;cursor:${canEdit && !inactive ? "pointer" : "default"};
            background:${on ? "#EAF3E3" : "#F4F6F1"};color:${on ? "var(--green-deep)" : "var(--text-muted)"};border:1px solid ${on ? "var(--green-bright)" : "var(--border)"};">
            <input type="checkbox" data-routine-branch="${t.id}" data-branch="${b.id}" ${on ? "checked" : ""} ${canEdit && !inactive ? "" : "disabled"} style="width:13px;height:13px;margin:0;">${escapeHtml(b.name)}</label>`;
        }).join("")}</div>` : "";
    return `<div class="routine-item" style="padding:10px 10px 10px 8px;border-radius:10px;background:${isDone ? "#F3F8EE" : "#fff"};border:1px solid var(--border);margin-bottom:8px;${inactive ? "opacity:.5;" : ""}">
      <div style="display:flex;gap:8px;align-items:flex-start;">
        ${t.perBranch
          ? `<span class="mono" style="min-width:34px;font-size:11px;font-weight:700;color:${routineRateColor(Math.round(progress * 100))};padding-top:2px;">${Math.round(progress * 100)}%</span>`
          : `<input type="checkbox" data-routine-toggle="${t.id}" ${isDone ? "checked" : ""} ${canEdit && !inactive ? "" : "disabled"} style="width:18px;height:18px;margin-top:1px;flex-shrink:0;cursor:${canEdit ? "pointer" : "default"};">`}
        <div style="flex:1;min-width:0;">
          <div style="font-weight:700;font-size:13.5px;line-height:1.4;${isDone ? "text-decoration:line-through;color:var(--text-muted);" : ""}">${escapeHtml(t.title || "")}</div>
          ${tag ? `<span class="pill" style="background:#EEF3FA;color:var(--blue-deep);margin-top:4px;">${tag}</span>` : ""}
          ${t.note ? `<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;white-space:pre-wrap;line-height:1.45;">${escapeHtml(t.note)}</div>` : ""}
          ${branchRow}
        </div>
        ${canEdit ? `<div style="display:flex;flex-direction:column;gap:2px;">
          <button class="icon-btn" data-edit-routine="${t.id}" title="수정" style="padding:2px 6px;">✎</button>
          <button class="icon-btn danger" data-del-routine="${t.id}" title="삭제" style="padding:2px 6px;">×</button></div>` : ""}
      </div>
    </div>`;
  };

  const colBody = c => {
    const list = (["quarterly", "half", "yearly"].includes(c.key) && view.showAll) ? c.all : c.active;
    if (!list.length) return `<div style="font-size:12px;color:var(--text-muted);padding:14px 4px;text-align:center;">이번 기간에 해당하는 업무가 없습니다.</div>`;
    if (c.key !== "monthly") return list.map(t => itemHtml(t, c)).join("");
    // 월간은 주차별로 묶고, 이번 주차를 강조합니다.
    return [1, 2, 3, 4, 0].map(w => {
      const group = list.filter(t => (t.week || 0) === w);
      if (!group.length) return "";
      const g = routineRate(group, c.periodKey, branches);
      const isNow = w === curWeek;
      const open = view.openWeeks[w] ?? (isNow || w === 0);
      return `<div style="margin-bottom:10px;">
        <div data-routine-week="${w}" style="display:flex;justify-content:space-between;align-items:center;margin:2px 2px 6px;cursor:pointer;user-select:none;">
          <span style="font-size:12px;font-weight:800;color:${isNow ? "var(--green-deep)" : "var(--text-muted)"};">${open ? "▾" : "▸"} ${w ? w + "주차" : "이번 달 중"}${isNow ? " · 이번 주" : ""}</span>
          <span class="mono" style="font-size:11px;font-weight:700;color:${routineRateColor(g.rate)};">${g.rate}% · ${g.done}/${g.total}</span>
        </div>
        ${open ? `<div style="${isNow ? "padding:6px;border-radius:12px;background:#EEF6E7;" : ""}">${group.map(t => itemHtml(t, c)).join("")}</div>` : ""}
      </div>`;
    }).join("");
  };

  wrap.innerHTML = `<div class="routine-board" style="display:grid;grid-template-columns:repeat(6,minmax(250px,1fr));gap:14px;overflow-x:auto;padding-bottom:8px;align-items:start;">
    ${cols.map(c => `<div class="card" style="margin:0;padding:14px;background:#FAFCF8;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;">
        <h2 style="margin:0;font-size:16px;display:flex;align-items:center;gap:7px;"><span class="dot" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${c.color};"></span>${c.label}</h2>
        <span class="mono" style="font-size:13px;font-weight:800;color:${c.stat.total ? routineRateColor(c.stat.rate) : "var(--text-muted)"};">${c.stat.total ? c.stat.rate + "%" : "-"}</span>
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);margin:3px 0 8px;">${routinePeriodLabel(c.key, today)} · ${c.stat.done}/${c.stat.total}</div>
      <div style="background:var(--bg-soft,#EEF1EA);border-radius:6px;height:8px;overflow:hidden;margin-bottom:12px;">
        <div style="background:${routineRateColor(c.stat.rate)};height:100%;width:${c.stat.rate}%;"></div>
      </div>
      ${colBody(c)}
      ${canEdit ? `<button class="btn secondary small" data-add-routine="${c.key}" style="width:100%;margin-top:4px;opacity:.85;">+ ${c.label} 업무 추가</button>` : ""}
    </div>`).join("")}
  </div>`;

  wrap.querySelectorAll("[data-routine-week]").forEach(el => {
    el.onclick = () => {
      const w = Number(el.dataset.routineWeek);
      const cur = view.openWeeks[w] ?? (w === curWeek || w === 0);
      view.openWeeks[w] = !cur;
      renderRoutineBody(section, docs);
    };
  });
  const findCol = t => cols.find(c => c.key === t.cadence);
  wrap.querySelectorAll("[data-routine-toggle]").forEach(chk => {
    chk.onchange = async () => {
      const t = docs.find(x => x.id === chk.dataset.routineToggle); if (!t) return;
      const pk = findCol(t).periodKey; const val = chk.checked;
      chk.disabled = true;
      try {
        await updateDoc(doc(db, "folderEntries", t.id), { [`done.${pk}`]: val });
        t.done = { ...(t.done || {}), [pk]: val };
        renderRoutineBody(section, docs);
      } catch (err) { chk.checked = !val; chk.disabled = false; alert("저장 중 오류가 발생했습니다: " + err.message); }
    };
  });
  wrap.querySelectorAll("[data-routine-branch]").forEach(chk => {
    chk.onchange = async () => {
      const t = docs.find(x => x.id === chk.dataset.routineBranch); if (!t) return;
      const pk = findCol(t).periodKey; const bid = chk.dataset.branch; const val = chk.checked;
      chk.disabled = true;
      try {
        await updateDoc(doc(db, "folderEntries", t.id), { [`done.${pk}.${bid}`]: val });
        const prev = (t.done || {})[pk];
        t.done = { ...(t.done || {}), [pk]: { ...(prev && typeof prev === "object" ? prev : {}), [bid]: val } };
        renderRoutineBody(section, docs);
      } catch (err) { chk.checked = !val; chk.disabled = false; alert("저장 중 오류가 발생했습니다: " + err.message); }
    };
  });
  wrap.querySelectorAll("[data-add-routine]").forEach(btn => {
    btn.onclick = () => openRoutineModal(section, null, btn.dataset.addRoutine);
  });
  wrap.querySelectorAll("[data-edit-routine]").forEach(btn => {
    btn.onclick = () => openRoutineModal(section, docs.find(t => t.id === btn.dataset.editRoutine));
  });
  wrap.querySelectorAll("[data-del-routine]").forEach(btn => {
    btn.onclick = async () => {
      if (!confirm("이 업무를 삭제할까요? 지난 체크 기록도 함께 지워집니다.")) return;
      await deleteDoc(doc(db, "folderEntries", btn.dataset.delRoutine));
      showToast("삭제되었습니다.");
      renderSection(section.key);
    };
  });
}

async function seedRoutineTasks(section, btn) {
  if (!confirm(`팀장 업무 매뉴얼 기준 기본 업무 ${ROUTINE_DEFAULT_TASKS.length}건을 등록할까요? 등록 후 자유롭게 수정·삭제할 수 있어요.`)) return;
  btn.disabled = true; btn.textContent = "등록 중...";
  try {
    const now = new Date().toISOString();
    await Promise.all(ROUTINE_DEFAULT_TASKS.map((t, i) => addDoc(collection(db, "folderEntries"), {
      folderId: section.folderId, kind: "routine",
      cadence: t.cadence, title: t.title, note: t.note || "",
      weekday: t.weekday || 0, week: t.week || 0, months: t.months || [],
      perBranch: !!t.perBranch, done: {}, order: i,
      createdAt: now, createdBy: state.profile.name
    })));
    showToast("기본 업무를 불러왔습니다.");
    renderSection(section.key);
  } catch (err) {
    btn.disabled = false; btn.textContent = "다시 시도";
    alert("등록 중 오류가 발생했습니다: " + err.message);
  }
}

function openRoutineModal(section, existing, defaultCadence) {
  const root = document.getElementById("modalRoot");
  const cad = existing?.cadence || defaultCadence || "daily";
  const months = existing?.months || [];
  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal">
      <h3>${existing ? "업무 수정" : "업무 추가"} · ${section.label}</h3>
      <form id="routineForm">
        <div class="field"><label>업무명</label><input type="text" id="rtTitle" value="${escapeHtml(existing?.title || "")}" required></div>
        <div class="field"><label>주기</label>
          <select id="rtCadence">${ROUTINE_CADENCES.map(c => `<option value="${c.key}" ${c.key === cad ? "selected" : ""}>${c.label}</option>`).join("")}</select></div>
        <div class="field" id="rtWeekdayField"><label>요일 (주간 업무, 선택)</label>
          <select id="rtWeekday">${ROUTINE_WEEKDAYS.map((w, i) => `<option value="${i}" ${(existing?.weekday || 0) === i ? "selected" : ""}>${w ? w + "요일" : "요일 무관"}</option>`).join("")}</select></div>
        <div class="field" id="rtWeekField"><label>주차 (월간 업무)</label>
          <select id="rtWeek">${[0, 1, 2, 3, 4].map(w => `<option value="${w}" ${(existing?.week || 0) === w ? "selected" : ""}>${w ? w + "주차" : "주차 무관"}</option>`).join("")}</select></div>
        <div class="field" id="rtMonthsField"><label>해당 월 (분기 · 반기 · 연간 업무)</label>
          <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;">
            ${[1,2,3,4,5,6,7,8,9,10,11,12].map(m => `<label style="font-size:12.5px;display:flex;align-items:center;gap:4px;font-weight:600;color:var(--text-main);">
              <input type="checkbox" class="rt-month" value="${m}" ${months.includes(m) ? "checked" : ""}>${m}월</label>`).join("")}
          </div></div>
        <div class="field"><label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="rtPerBranch" ${existing?.perBranch ? "checked" : ""} style="width:auto;"> 지점별로 체크 (돈암·행당·별내·다산 각각)</label></div>
        <div class="field"><label>메모 · 안건 (선택)</label><textarea id="rtNote" rows="3">${escapeHtml(existing?.note || "")}</textarea></div>
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn" id="saveRoutineBtn">저장</button>
        </div>
      </form>
    </div></div>`;
  const syncFields = () => {
    const c = document.getElementById("rtCadence").value;
    document.getElementById("rtWeekdayField").style.display = c === "weekly" ? "" : "none";
    document.getElementById("rtWeekField").style.display = c === "monthly" ? "" : "none";
    document.getElementById("rtMonthsField").style.display = ["quarterly", "half", "yearly"].includes(c) ? "" : "none";
  };
  syncFields();
  document.getElementById("rtCadence").onchange = syncFields;
  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("routineForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("rtTitle").value.trim();
    if (!title) return;
    const cadence = document.getElementById("rtCadence").value;
    const payload = {
      title, cadence,
      weekday: cadence === "weekly" ? Number(document.getElementById("rtWeekday").value) : 0,
      week: cadence === "monthly" ? Number(document.getElementById("rtWeek").value) : 0,
      months: ["quarterly", "half", "yearly"].includes(cadence)
        ? [...document.querySelectorAll(".rt-month:checked")].map(x => Number(x.value)) : [],
      perBranch: document.getElementById("rtPerBranch").checked,
      note: document.getElementById("rtNote").value.trim()
    };
    if (["quarterly", "half", "yearly"].includes(cadence) && !payload.months.length) { alert("해당 월을 하나 이상 선택해주세요."); return; }
    const saveBtn = document.getElementById("saveRoutineBtn");
    saveBtn.disabled = true;
    try {
      if (existing) {
        await updateDoc(doc(db, "folderEntries", existing.id), payload);
      } else {
        await addDoc(collection(db, "folderEntries"), {
          folderId: section.folderId, kind: "routine", ...payload,
          done: {}, order: Date.now(), createdAt: new Date().toISOString(), createdBy: state.profile.name
        });
      }
      root.innerHTML = "";
      showToast("저장되었습니다.");
      renderSection(section.key);
    } catch (err) {
      saveBtn.disabled = false;
      alert("저장 중 오류가 발생했습니다: " + err.message);
    }
  });
}

// "지표 분석"에서 올리는 바로 그 원본 구글 시트 (tools/metric_analysis_sync.gs의 METRIC_ANALYSIS_SHEET_ID와 동일)
const METRIC_ANALYSIS_SHEET_ID = "10KwiAbBdzcP88BKHL2dzFzTN3yzPXuKTSxQRkPct9zo";
/* ===================== 지표 분석 - 연결한 구글 시트 기반 다양한 분석 ===================== */
function extractSheetId(url) {
  const m = String(url || "").match(/\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : String(url || "").trim();
}
function parseMetricNumber(raw) {
  if (raw === undefined || raw === null || raw === "") return null;
  const s = String(raw).trim();
  if (/^#/.test(s)) return null; // #DIV/0! 같은 에러 셀
  const cleaned = s.replace(/[,\s원%₩]/g, "").replace(/^\((.*)\)$/, "-$1");
  const n = parseFloat(cleaned);
  return isNaN(n) ? null : n;
}
async function fetchSheetTabNames(spreadsheetId) {
  if (!googleAccessToken) await requestGoogleAuth();
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`;
  let res = await fetch(url, { headers: { Authorization: `Bearer ${googleAccessToken}` } });
  if (res.status === 401) {
    googleAccessToken = null;
    await requestGoogleAuth();
    res = await fetch(url, { headers: { Authorization: `Bearer ${googleAccessToken}` } });
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message || `시트 목록을 불러오지 못했습니다 (${res.status})`);
  }
  const data = await res.json();
  return (data.sheets || []).map(s => s.properties.title);
}
// 이 조직의 시트 형식: A열=지표명(4줄에 한 번씩만 표시), B열=연도, C열부터=1월~12월(과 다음해 1~2월) 값.
// 같은 지표가 연도별로 4줄씩 반복되고, 빈 줄로 지표 사이가 구분됩니다.
function parseMetricSheet(rows) {
  if (!rows || !rows.length) return { months: [], years: [], metrics: {}, metricOrder: [] };
  const header = rows[0] || [];
  const months = header.slice(2).map(m => (m || "").toString().trim()).filter(Boolean);
  const metrics = {};
  const metricOrder = [];
  const yearSet = new Set();
  let currentMetric = null;
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const label = (row[0] || "").toString().trim();
    const yearLabel = (row[1] || "").toString().trim();
    if (!yearLabel) { currentMetric = null; continue; } // 빈 구분 줄
    if (label) currentMetric = label;
    if (!currentMetric) continue;
    if (!metrics[currentMetric]) { metrics[currentMetric] = {}; metricOrder.push(currentMetric); }
    const monthVals = {};
    months.forEach((m, idx) => { monthVals[m] = parseMetricNumber(row[2 + idx]); });
    metrics[currentMetric][yearLabel] = monthVals;
    yearSet.add(yearLabel);
  }
  return { months, years: [...yearSet], metrics, metricOrder };
}
// "연도 | 지표명(또는 구분) | 지점 | 1월~12월" 형식(여러 지점 데이터를 한 탭에 몰아넣은 "가로형" 표)도 함께 지원합니다.
// 기존 지점별 탭(A=지표명, B=연도, C열부터 월값) 형식과는 첫 줄(헤더) 모양으로 자동 구분합니다.
// B열 제목은 "지표명"이든 "구분"이든 상관없이(그 칸의 실제 역할만 중요) A열=연도, C열=지점이고
// D열부터 "1월"~"12월" 같은 월 칸이 실제로 있는 탭만 가로형 표로 인식합니다. (월 칸이 없으면
// "코드"(검증용 참고 목록) 같은 탭이 섞여 들어올 수 있어서, 월 칸 존재 여부로 한 번 더 걸러냅니다)
function isWideMetricHeader(header) {
  const h = (header || []).map(c => (c || "").toString().trim());
  if (h[0] !== "연도" || h[2] !== "지점") return false;
  return h.slice(3).some(m => /^\d{1,2}월$/.test(m));
}
function parseWideMetricTab(rows) {
  const byBranch = {};
  if (!rows || !rows.length) return byBranch;
  const header = rows[0] || [];
  const months = header.slice(3).map(m => (m || "").toString().trim());
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const year = (row[0] || "").toString().trim();
    const metric = (row[1] || "").toString().trim();
    const branch = (row[2] || "").toString().trim();
    if (!year || !metric || !branch) continue;
    const monthVals = {};
    months.forEach((m, idx) => { if (m) monthVals[m] = parseMetricNumber(row[3 + idx]); });
    if (!byBranch[branch]) byBranch[branch] = [];
    byBranch[branch].push({ metric, year, monthVals });
  }
  return byBranch;
}
// sheetData 안의 모든 탭을 훑어서, "가로형" 표에 들어있는 지점별 지표를 미리 지점 이름별로 묶어둡니다.
// 지점별 탭이 아예 없어도(가로형 표 하나만 있어도) 이 결과만으로 지점 탭을 "가상으로" 만들 수 있도록
// 월 목록(months)도 함께 돌려줍니다.
function buildWideMetricIndex(sheetData) {
  const byBranch = {}; // 지점명 -> [{metric, year, monthVals}, ...]
  let months = null;
  if (!sheetData) return { byBranch, months: [] };
  Object.keys(sheetData).forEach(tabName => {
    const rows = sheetData[tabName];
    if (!rows || !rows.length || !isWideMetricHeader(rows[0])) return;
    if (!months) months = (rows[0] || []).slice(3).map(m => (m || "").toString().trim()).filter(Boolean);
    const parsed = parseWideMetricTab(rows);
    Object.keys(parsed).forEach(branch => {
      if (!byBranch[branch]) byBranch[branch] = [];
      byBranch[branch].push(...parsed[branch]);
    });
  });
  return { byBranch, months: months || [] };
}
function aggregateMetric(parsed, metricName, yearLabel, monthLabels, mode) {
  const yearData = parsed.metrics[metricName] && parsed.metrics[metricName][yearLabel];
  if (!yearData) return null;
  const vals = monthLabels.map(m => yearData[m]).filter(v => v !== null && v !== undefined);
  if (!vals.length) return null;
  const sum = vals.reduce((a, b) => a + b, 0);
  return mode === "sum" ? sum : sum / vals.length;
}
function prevYearLabel(yearLabel) {
  const m = String(yearLabel || "").match(/(\d{4})/);
  return m ? (parseInt(m[1], 10) - 1) + "년" : null;
}
// "N시즌(월~월)" 라벨 하나가 어느 연도의 어느 달들로 이루어지는지. 4시즌(12~2월)만 다음 해 1~2월까지 걸칩니다.
// (예: "2026년 4시즌" = 2026년 12월 + 2027년 1~2월)
function seasonMonthKeys(seasonDef) {
  if (seasonDef.n === 1) return [[0, "3월"], [0, "4월"], [0, "5월"]];
  if (seasonDef.n === 2) return [[0, "6월"], [0, "7월"], [0, "8월"]];
  if (seasonDef.n === 3) return [[0, "9월"], [0, "10월"], [0, "11월"]];
  return [[0, "12월"], [1, "1월"], [1, "2월"]]; // 4시즌
}
function aggregateSeasonMetric(parsed, metricName, seasonYearLabel, seasonDef, mode) {
  const baseYear = parseInt(String(seasonYearLabel || "").match(/(\d{4})/)?.[1], 10);
  if (!baseYear) return null;
  const metricData = parsed.metrics[metricName];
  if (!metricData) return null;
  const vals = seasonMonthKeys(seasonDef)
    .map(([yOff, m]) => { const yd = metricData[(baseYear + yOff) + "년"]; return yd ? yd[m] : null; })
    .filter(v => v !== null && v !== undefined);
  if (!vals.length) return null;
  const sum = vals.reduce((a, b) => a + b, 0);
  return mode === "sum" ? sum : sum / vals.length;
}
// 연도×월을 시간순으로 쭉 이어붙인 타임라인을 만듭니다. (다음해 예고용 칸인 "27년 1월" 같은 건 제외)
function buildTimeline(parsed, metricName) {
  const stdMonths = (parsed.months || []).filter(m => /^\d{1,2}월$/.test(m));
  const years = [...parsed.years].sort();
  // 오늘 이후의 미래 달은 당연히 값이 없거나 0으로 비어있을 뿐이라, 데이터 없음으로 처리해서
  // 추이 그래프·대시보드·이상치 탐지 어디서도 "미래에 0으로 뚝 떨어진 것"처럼 보이지 않게 합니다.
  const now = new Date();
  const curY = now.getFullYear(), curM = now.getMonth() + 1;
  const points = [];
  years.forEach(y => {
    const yNum = parseInt(y, 10);
    stdMonths.forEach(m => {
      const mNum = parseInt(m, 10);
      const isFuture = yNum > curY || (yNum === curY && mNum > curM);
      const raw = parsed.metrics[metricName] && parsed.metrics[metricName][y] ? parsed.metrics[metricName][y][m] : null;
      points.push({ label: `${y.replace("년", "")}.${m.replace("월", "")}`, year: y, month: m, value: isFuture ? null : raw });
    });
  });
  return points;
}
function meanOf(arr) { return arr.reduce((a, b) => a + b, 0) / arr.length; }
function stddevOf(arr) {
  const m = meanOf(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}
function fmtMetricNum(n) {
  return n === null || n === undefined ? "-" : (Math.abs(n) < 5 && Math.abs(n) > 0 ? n.toFixed(3) : n.toLocaleString(undefined, { maximumFractionDigits: 1 }));
}
// "증감" 칸에서 지표별로 소수점 자리수를 고정해서 보여주고 싶은 경우의 설정입니다.
// (예: 전체종료/월말학생수/온리개별지도는 정수만, 초기이탈율/상담관리이탈율은 소수 1자리까지)
const METRIC_DIFF_DECIMALS = {
  "전체종료": 0,
  "월말학생수": 0,
  "온리개별지도": 0,
  "초기이탈율": 1,
  "상담관리이탈율": 1
};
function fmtMetricDiff(name, diff) {
  if (diff === null || diff === undefined) return "-";
  const decimals = METRIC_DIFF_DECIMALS[name];
  if (decimals !== undefined) {
    return Math.abs(diff).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
  return fmtMetricNum(Math.abs(diff));
}
// 두 지표가 같은 기간(지점 하나의 타임라인) 안에서 같이 움직이는 정도를 피어슨 상관계수(r, -1~1)로 계산합니다.
function pearsonCorr(xs, ys) {
  const n = xs.length;
  if (n < 2) return null;
  const mx = meanOf(xs), my = meanOf(ys);
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  return denom ? num / denom : null;
}
function corrStrengthLabel(r) {
  if (r === null || r === undefined || Number.isNaN(r)) return "계산 불가 (한쪽 지표의 값이 전혀 변하지 않아요)";
  const a = Math.abs(r);
  if (a < 0.2) return "거의 상관관계 없음";
  const dir = r > 0 ? "양(+)의 상관관계 (같이 늘고 같이 줄어요)" : "음(-)의 상관관계 (한쪽이 늘면 다른 쪽은 줄어요)";
  const strength = a >= 0.7 ? "매우 강한" : a >= 0.4 ? "뚜렷한" : "약한";
  return `${strength} ${dir}`;
}
// 두 지표의 월별 값 쌍({x,y,label})을 산점도로 그리고, 참고용 추세선(단순 선형회귀)을 함께 표시합니다.
function renderScatterSVG(points, xLabel, yLabel) {
  const width = 620, height = 360;
  const padL = 60, padR = 20, padT = 20, padB = 50;
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const rangeX = (maxX - minX) || 1, rangeY = (maxY - minY) || 1;
  const xScale = (v) => padL + ((v - minX) / rangeX) * (width - padL - padR);
  const yScale = (v) => height - padB - ((v - minY) / rangeY) * (height - padT - padB);

  const mx = meanOf(xs), my = meanOf(ys);
  let num = 0, den = 0;
  points.forEach(p => { num += (p.x - mx) * (p.y - my); den += (p.x - mx) ** 2; });
  const slope = den ? num / den : 0;
  const intercept = my - slope * mx;

  let svg = `<svg viewBox="0 0 ${width} ${height}" style="width:100%;max-width:${width}px;height:auto;">`;
  for (let i = 0; i <= 4; i++) {
    const vy = minY + (maxY - minY) * (i / 4);
    const y = yScale(vy);
    svg += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#E5EDE0" stroke-width="1"/>`;
    svg += `<text x="${padL - 8}" y="${y + 4}" font-size="10" fill="#8A9A82" text-anchor="end">${escapeHtml(fmtMetricNum(vy))}</text>`;
  }
  for (let i = 0; i <= 4; i++) {
    const vx = minX + (maxX - minX) * (i / 4);
    const x = xScale(vx);
    svg += `<text x="${x}" y="${height - padB + 16}" font-size="10" fill="#8A9A82" text-anchor="middle">${escapeHtml(fmtMetricNum(vx))}</text>`;
  }
  const y1 = slope * minX + intercept, y2 = slope * maxX + intercept;
  svg += `<line x1="${xScale(minX)}" y1="${yScale(y1)}" x2="${xScale(maxX)}" y2="${yScale(y2)}" stroke="#F5A623" stroke-width="2" stroke-dasharray="5,4"/>`;
  points.forEach(p => {
    svg += `<circle cx="${xScale(p.x)}" cy="${yScale(p.y)}" r="4.5" fill="#2979FF" fill-opacity="0.78"><title>${escapeHtml(p.label)}: ${escapeHtml(xLabel)} ${escapeHtml(fmtMetricNum(p.x))} / ${escapeHtml(yLabel)} ${escapeHtml(fmtMetricNum(p.y))}</title></circle>`;
  });
  svg += `<text x="${(padL + width - padR) / 2}" y="${height - 8}" font-size="11" fill="#444" text-anchor="middle" font-weight="700">${escapeHtml(xLabel)}</text>`;
  svg += `<text x="14" y="${(padT + height - padB) / 2}" font-size="11" fill="#444" text-anchor="middle" font-weight="700" transform="rotate(-90 14 ${(padT + height - padB) / 2})">${escapeHtml(yLabel)}</text>`;
  svg += `</svg>`;
  return svg;
}
function renderCorrResult(branch, metricA, metricB, paired, r) {
  const rText = (r === null || r === undefined || Number.isNaN(r)) ? "-" : r.toFixed(2);
  return `<div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start;">
      <div style="flex:1;min-width:260px;">
        <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px;"><strong style="color:var(--text);">${escapeHtml(branch)}</strong> · ${escapeHtml(metricA)} × ${escapeHtml(metricB)} (같이 값 있는 ${paired.length}개월 기준)</p>
        <div style="font-size:30px;font-weight:800;color:var(--blue-deep);">r = ${rText}</div>
        <p style="font-size:13px;font-weight:700;margin-top:4px;">${escapeHtml(corrStrengthLabel(r))}</p>
        <p style="font-size:11px;color:var(--text-muted);margin-top:12px;line-height:1.5;">상관계수(r)는 -1~1 사이 값이에요. 1에 가까울수록 두 지표가 같이 늘고 줄고, -1에 가까울수록 한쪽이 늘 때 다른 쪽이 줄어드는 관계라는 뜻이고, 0에 가까우면 뚜렷한 관계가 없다는 뜻이에요. 다만 이건 "같이 움직이는 경향"을 보여줄 뿐 한쪽이 다른 쪽의 원인이라는 걸 증명하는 건 아니라는 점은 참고해주세요.</p>
      </div>
      <div style="flex:1.3;min-width:320px;">${renderScatterSVG(paired, metricA, metricB)}</div>
    </div>
    <table style="margin-top:18px;"><thead><tr><th>시점</th><th>${escapeHtml(metricA)}</th><th>${escapeHtml(metricB)}</th></tr></thead><tbody>
      ${paired.map(p => `<tr><td>${escapeHtml(p.label)}</td><td class="mono">${escapeHtml(fmtMetricNum(p.x))}</td><td class="mono">${escapeHtml(fmtMetricNum(p.y))}</td></tr>`).join("")}
    </tbody></table>`;
}
function renderLineChartSVG(seriesList, opts) {
  opts = opts || {};
  const width = opts.width || 900, height = opts.height || 260;
  const padL = 54, padR = 16, padT = 26, padB = 28;
  const allVals = seriesList.flatMap(s => s.points.map(p => p.value)).filter(v => v !== null && v !== undefined);
  if (!allVals.length) return `<div class="empty-state">표시할 데이터가 없습니다.</div>`;
  const maxV = Math.max(...allVals);
  const minV = Math.min(0, ...allVals);
  const n = seriesList[0].points.length;
  const xStep = (width - padL - padR) / Math.max(1, n - 1);
  const range = (maxV - minV) || 1;
  const yScale = (v) => height - padB - ((v - minV) / range) * (height - padT - padB);
  const xScale = (i) => padL + i * xStep;

  let svg = `<svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;">`;
  for (let i = 0; i <= 4; i++) {
    const v = minV + (maxV - minV) * (i / 4);
    const y = yScale(v);
    svg += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#E5EDE0" stroke-width="1"/>`;
    svg += `<text x="${padL - 8}" y="${y + 4}" font-size="10" fill="#8A9A82" text-anchor="end">${Math.round(v).toLocaleString()}</text>`;
  }
  seriesList.forEach(s => {
    const ptStr = s.points.map((p, i) => p.value === null ? null : `${xScale(i)},${yScale(p.value)}`).filter(Boolean).join(" ");
    svg += `<polyline points="${ptStr}" fill="none" stroke="${s.color}" stroke-width="2.5"/>`;
    s.points.forEach((p, i) => {
      if (p.value === null) return;
      const cx = xScale(i), cy = yScale(p.value);
      svg += `<circle cx="${cx}" cy="${cy}" r="2.4" fill="${s.color}"><title>${escapeHtml(p.label)}: ${fmtMetricNum(p.value)}</title></circle>`;
      svg += `<text x="${cx}" y="${cy - 7}" font-size="9" fill="${s.color}" text-anchor="middle">${escapeHtml(fmtMetricNum(p.value))}</text>`;
    });
  });
  const labelEvery = Math.max(1, Math.ceil(n / 12));
  seriesList[0].points.forEach((p, i) => {
    if (i % labelEvery === 0) svg += `<text x="${xScale(i)}" y="${height - 8}" font-size="9" fill="#8A9A82" text-anchor="middle">${escapeHtml(p.label)}</text>`;
  });
  svg += `</svg>`;
  if (seriesList.length > 1) {
    svg = `<div style="display:flex;gap:14px;margin-bottom:6px;flex-wrap:wrap;">${seriesList.map(s => `<span style="display:flex;align-items:center;gap:5px;font-size:12px;"><span style="width:10px;height:10px;border-radius:2px;background:${s.color};display:inline-block;"></span>${escapeHtml(s.name)}</span>`).join("")}</div>` + svg;
  }
  return svg;
}
function renderSparklineSVG(points, color) {
  const width = 130, height = 32;
  const vals = points.map(p => p.value).filter(v => v !== null && v !== undefined);
  if (!vals.length) return `<span style="font-size:11px;color:var(--text-muted);">데이터 없음</span>`;
  const maxV = Math.max(...vals), minV = Math.min(...vals);
  const range = (maxV - minV) || 1;
  const n = points.length;
  const xStep = width / Math.max(1, n - 1);
  const yScale = (v) => height - 3 - ((v - minV) / range) * (height - 6);
  const ptStr = points.map((p, i) => p.value === null ? null : `${i * xStep},${yScale(p.value)}`).filter(Boolean).join(" ");
  const dots = points.map((p, i) => {
    if (p.value === null) return "";
    // 투명하고 조금 큰 원을 점 위에 겹쳐서, 정확히 점을 안 짚어도 마우스만 가까이 가면 툴팁이 뜨게 합니다.
    return `<circle cx="${i * xStep}" cy="${yScale(p.value)}" r="6" fill="transparent" stroke="none">
      <title>${escapeHtml(p.label)}: ${fmtMetricNum(p.value)}</title>
    </circle><circle cx="${i * xStep}" cy="${yScale(p.value)}" r="1.6" fill="${color}"/>`;
  }).join("");
  return `<svg viewBox="0 0 ${width} ${height}" style="width:100%;height:${height}px;display:block;"><polyline points="${ptStr}" fill="none" stroke="${color}" stroke-width="2"/>${dots}</svg>`;
}

const GRADE_POINTS = { "S": 5, "A": 4, "B+": 3, "B-": 2, "C": 1, "F": 0 };
// 데이터 시트의 지표 이름 -> 점수표(신호등) 시트의 지표 이름. 이름 표기가 서로 달라서 직접 연결해둡니다.
const RUBRIC_METRIC_MAP = {
  "전체학생수": "전체 학생수",
  "상담관리이탈율": "상담 이탈율",
  "개별지도이탈율": "개별 이탈율",
  "프리미엄율": "프리미엄율",
  "수익율": "당기순이익률"
};
// "신호등" 탭 형식: [C열=그룹/지표명, D~I열=S,A,B+,B-,C,F] 헤더 아래로, "공통" 그룹은 각 줄이 지표(전 지점 공통 기준)이고
// 그 외 그룹(전체 학생수, 매출 등)은 각 줄이 지점별 기준입니다.
function parseRubricSheet(rows) {
  const rubric = {};
  let i = 0;
  while (i < rows.length) {
    const row = rows[i] || [];
    const label = (row[2] || "").toString().trim();
    const isHeaderRow = (row[3] || "").toString().trim() === "S" && (row[4] || "").toString().trim() === "A";
    if (isHeaderRow && label) {
      const groupLabel = label;
      const entry = { mode: groupLabel === "공통" ? "universal-group" : "perBranch", perBranch: {} };
      i++;
      while (i < rows.length) {
        const r2 = rows[i] || [];
        const label2 = (r2[2] || "").toString().trim();
        if (!label2) { i++; break; } // 빈 줄이면 이 블록 끝
        const v = [3, 4, 5, 6, 7].map(idx => parseMetricNumber(r2[idx]));
        const thresholds = { S: v[0], A: v[1], "B+": v[2], "B-": v[3], C: v[4] };
        if (groupLabel === "공통") {
          rubric[label2] = { mode: "universal", universal: thresholds };
        } else {
          entry.perBranch[label2] = thresholds;
        }
        i++;
      }
      if (groupLabel !== "공통") rubric[groupLabel] = entry;
    } else {
      i++;
    }
  }
  return rubric;
}
function getThresholdsFor(rubricEntry, branchName) {
  if (!rubricEntry) return null;
  if (rubricEntry.mode === "universal") return rubricEntry.universal;
  return rubricEntry.perBranch[branchName] || null;
}
function gradeForValue(thresholds, value) {
  if (value === null || value === undefined || !thresholds) return null;
  const S = thresholds.S, C = thresholds.C;
  if (typeof S !== "number" || typeof C !== "number") return null;
  const higherBetter = S >= C; // S~C가 내림차순이면 높을수록 좋은 지표, 오름차순이면 낮을수록 좋은 지표
  for (const g of ["S", "A", "B+", "B-", "C"]) {
    const t = thresholds[g];
    if (typeof t !== "number") continue;
    if (higherBetter ? value >= t : value <= t) return g;
  }
  return "F";
}

// 엑셀 파일에는 서식만 적용된 빈 줄/빈 칸이 수백~수천 개씩 딸려오는 경우가 많아서,
// 실제 데이터가 있는 범위까지만 잘라내 Firestore에 저장할 용량을 크게 줄입니다.
function trimSheetRows(rows) {
  const isEmptyCell = (c) => c === "" || c === null || c === undefined;
  while (rows.length && rows[rows.length - 1].every(isEmptyCell)) rows.pop();
  let maxCols = 0;
  rows.forEach(r => {
    let lastNonEmpty = -1;
    r.forEach((c, i) => { if (!isEmptyCell(c)) lastNonEmpty = i; });
    maxCols = Math.max(maxCols, lastNonEmpty + 1);
  });
  return rows.map(r => r.slice(0, maxCols));
}
// 보통은 문자열(ISO 날짜 텍스트)로 저장되지만, 혹시 다른 경로(예: Apps Script)로
// Firestore 타임스탬프 타입이 들어와도 화면이 깨지지 않도록 안전하게 문자열로 바꿔줍니다.
function fmtSheetUpdatedAt(val) {
  if (!val) return "";
  let d = null;
  if (typeof val === "string") {
    d = new Date(val);
  } else if (typeof val.toDate === "function") {
    try { d = val.toDate(); } catch (err) { d = null; }
  }
  if (!d || isNaN(d.getTime())) {
    // 날짜로 못 바꾸면(예전 데이터 등) 기존 방식으로라도 보여줌
    return typeof val === "string" ? val.slice(0, 16).replace("T", " ") : String(val).slice(0, 16);
  }
  // 저장은 UTC(ISO) 기준이라, 화면엔 항상 한국시간(Asia/Seoul)으로 변환해서 보여줌
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(d);
  const get = (type) => parts.find(p => p.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}
async function renderMetricAnalysis(section) {
  const main = document.getElementById("mainContent");
  const folder = state.customFolders.find(f => f.id === section.folderId);
  const isLeader = state.profile.role === "leader";

  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}</p>
      </div>
      <a href="https://docs.google.com/spreadsheets/d/10KwiAbBdzcP88BKHL2dzFzTN3yzPXuKTSxQRkPct9zo/edit?gid=1236409240#gid=1236409240" target="_blank" rel="noopener" class="btn small secondary" style="text-decoration:none;display:inline-flex;align-items:center;white-space:nowrap;">원본 파일 열기 ↗</a>
    </div>
    ${isLeader ? `
    <div class="card">
      <h2>엑셀 파일 업로드</h2>
      <p style="font-size:12px;color:var(--text-muted);margin:0 0 12px;">엑셀 파일(.xlsx)을 올리면 그 안의 모든 탭을 한 번에 읽어서 저장해요. 나중에 데이터가 바뀌면 새 파일을 다시 올려서 덮어쓰시면 돼요 (구글 계정 연결 없이 바로 반영돼요). Apps Script로 구글시트 자동 동기화를 설정해두면 이 버튼을 누르지 않아도 5분마다 자동으로 최신 데이터가 반영돼요 (<code>tools/metric_analysis_sync.gs</code> 참고) — 지금 바로 당겨오고 싶으면 아래 "지금 동기화" 버튼을 눌러도 돼요(처음 누를 땐 구글 로그인 창이 한 번 떠요).</p>
      <input type="file" id="metricFileInput" accept=".xlsx,.xls">
      <button type="button" class="btn small secondary" id="syncNowBtn" style="margin-left:8px;">지금 동기화</button>
      <p id="metricUploadStatus" style="font-size:12px;color:var(--text-muted);margin-top:8px;">${folder?.sheetFileName ? `현재 연결된 데이터: <strong>${escapeHtml(folder.sheetFileName)}</strong> (${escapeHtml(fmtSheetUpdatedAt(folder.sheetUpdatedAt))} ${folder.sheetFileName.includes("자동 동기화") ? "자동 갱신" : "업로드"})` : ""}</p>
      <p style="font-size:11px;color:var(--text-muted);margin:6px 0 0;">각 탭은 A열=지표명, B열=연도, C열부터 1~12월 값 형식이어야 해요.</p>
    </div>` : (!folder?.sheetFileName ? `<div class="card"><div class="empty-state">아직 팀장이 연결한 파일이 없습니다.</div></div>` : "")}
    <div id="metricModeToggle" style="display:none;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
      <button class="btn small secondary" id="modeNoteBtn" type="button" style="background:var(--magenta-deep);">지표 분석</button>
      <button class="btn small secondary" id="modeDashBtn" type="button">요약 대시보드</button>
      <button class="btn small secondary" id="modeTrendBtn" type="button">시간 추이 그래프</button>
      <button class="btn small secondary" id="modeTwoBtn" type="button">두 기준 비교</button>
      <button class="btn small secondary" id="modeCorrBtn" type="button">지표 상관관계</button>
      ${canViewAllRole() ? `<button class="btn small secondary" id="modeAllBtn" type="button">지표별 전체 지점 비교</button>` : ""}
      <button class="btn small secondary" id="modeYoyBtn" type="button">전년 대비 증감률(YoY)</button>
      ${canViewAllRole() ? `<button class="btn small secondary" id="modeRankBtn" type="button">지점 순위</button>` : ""}
      <button class="btn small secondary" id="modeAnomalyBtn" type="button">이상치 탐지</button>
    </div>

    <div class="card" id="metricDashboardCard" style="display:none;">
      <h2>요약 대시보드</h2>
      <p style="font-size:12px;color:var(--text-muted);margin-top:-6px;">고른 지점·시점 기준으로 모든 지표의 현재값·전월 대비·최근 12개월 추이를 한 화면에 보여드려요.</p>
      <div class="grid-3" style="align-items:end;">
        <div class="field" style="margin:0;"><label>지점</label><select id="dashBranch"></select></div>
        <div class="field" style="margin:0;"><label>연도</label><select id="dashYear"></select></div>
        <div class="field" style="margin:0;"><label>월</label><select id="dashMonth"></select></div>
      </div>
      <button class="btn" id="dashRunBtn" type="button" style="width:auto;padding:10px 24px;margin-top:12px;">보기</button>
      ${canWriteSection(section) ? `<button class="btn small secondary" id="dashNoteBtn" type="button" style="width:auto;padding:10px 18px;margin-top:12px;margin-left:8px;">기록</button>` : ""}
      <div id="metricDashboardWrap" style="margin-top:18px;"></div>
    </div>

    <div class="card" id="metricTrendCard" style="display:none;">
      <h2>시간 추이 그래프</h2>
      <p style="font-size:12px;color:var(--text-muted);margin-top:-6px;">지표 하나를 골라 2023년부터 지금까지 어떻게 변해왔는지 지점별로 겹쳐서 볼 수 있어요.</p>
      <div class="grid-2" style="align-items:end;">
        <div class="field" style="margin:0;"><label>지표</label><select id="trendMetric"></select></div>
        <div class="field" style="margin:0;">
          <label>지점 (여러 개 선택 가능)</label>
          <div id="trendBranchHolder" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;"></div>
        </div>
      </div>
      <button class="btn" id="trendRunBtn" type="button" style="width:auto;padding:10px 24px;margin-top:12px;">그래프 보기</button>
      ${canWriteSection(section) ? `<button class="btn small secondary" id="trendNoteBtn" type="button" style="width:auto;padding:10px 18px;margin-top:12px;margin-left:8px;">기록</button>` : ""}
      <div id="metricTrendWrap" style="margin-top:18px;overflow-x:auto;"></div>
    </div>

    <div class="card" id="metricCompareCard" style="display:none;">
      <h2>비교할 두 기준 선택</h2>
      <p style="font-size:12px;color:var(--text-muted);margin-top:-6px;">지점을 다르게 고르면 지점끼리, 연도를 다르게 고르면 전년 동월 비교, 월을 1~3개 고르면 그 기간 합계/평균으로 비교돼요.</p>
      <div class="grid-2" style="align-items:start;gap:16px;">
        <div id="groupA-holder"></div>
        <div id="groupB-holder"></div>
      </div>
      <div style="display:flex;align-items:center;gap:16px;margin-top:16px;flex-wrap:wrap;">
        <div style="font-size:12.5px;font-weight:700;">여러 달을 골랐을 때:</div>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="metricAggMode" value="avg" checked> 평균</label>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="metricAggMode" value="sum"> 합계</label>
        ${canWriteSection(section) ? `<button class="btn small secondary" id="twoNoteBtn" type="button">기록</button>` : ""}
        <button class="btn" id="metricCompareBtn" type="button" style="width:auto;padding:10px 24px;margin-left:auto;">비교하기</button>
      </div>
    </div>

    <div class="card" id="metricCorrCard" style="display:none;">
      <h2>지표 상관관계 분석</h2>
      <p style="font-size:12px;color:var(--text-muted);margin-top:-6px;">한 지점 안에서 서로 다른 지표 두 개가 시간에 따라 같이 움직이는 경향이 있는지(상관관계) 확인해요. 예: 튜터비용과 콤마수, DB유입수와 등록율. 분석할 지표가 아직 이 엑셀에 없다면, 손익계산서·고객지표 자료에서 월별 값을 가져와 같은 엑셀의 해당 지점 탭에 지표 한 줄로 추가해서 올려주세요.</p>
      <div class="grid-3" style="align-items:end;">
        <div class="field" style="margin:0;"><label>지점</label><select id="corrBranch"></select></div>
        <div class="field" style="margin:0;"><label>지표 A</label><select id="corrMetricA"></select></div>
        <div class="field" style="margin:0;"><label>지표 B</label><select id="corrMetricB"></select></div>
      </div>
      <button class="btn" id="corrRunBtn" type="button" style="width:auto;padding:10px 24px;margin-top:12px;">상관관계 분석하기</button>
      ${canWriteSection(section) ? `<button class="btn small secondary" id="corrNoteBtn" type="button" style="width:auto;padding:10px 18px;margin-top:12px;margin-left:8px;">기록</button>` : ""}
    </div>

    <div class="card" id="metricAllCard" style="display:none;">
      <h2>지표 하나로 전체 지점 비교</h2>
      <p style="font-size:12px;color:var(--text-muted);margin-top:-6px;">지표 하나와 시점(연도·월 1~3개)을 고르면, 그 시점 기준으로 모든 지점을 나란히 보여드려요.</p>
      <div class="grid-3" style="align-items:end;">
        <div class="field" style="margin:0;"><label>지표</label><select id="allMetricSelect"></select></div>
        <div class="field" style="margin:0;"><label>연도</label><select id="allYearSelect"></select></div>
        <div class="field" style="margin:0;">
          <label>월 (1~3개 선택)</label>
          <div id="allMonthsHolder" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;"></div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:16px;margin-top:16px;flex-wrap:wrap;">
        <div style="font-size:12.5px;font-weight:700;">여러 달을 골랐을 때:</div>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="metricAllAggMode" value="avg" checked> 평균</label>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="metricAllAggMode" value="sum"> 합계</label>
        ${canWriteSection(section) ? `<button class="btn small secondary" id="allNoteBtn" type="button">기록</button>` : ""}
        <button class="btn" id="metricAllCompareBtn" type="button" style="width:auto;padding:10px 24px;margin-left:auto;">비교하기</button>
      </div>
    </div>

    <div class="card" id="metricYoyCard" style="display:none;">
      <h2>전년 대비 증감률 (전체 지표)</h2>
      <p style="font-size:12px;color:var(--text-muted);margin-top:-6px;">지표를 하나하나 고를 필요 없이, 지점·연도·월(또는 시즌)만 고르면 모든 지표를 같은 기준으로 한 번에 비교해요.</p>
      <div style="display:flex;gap:16px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">
        <span style="font-size:12.5px;font-weight:700;">기준:</span>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="yoyUnitMode" value="month" checked> 월</label>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="yoyUnitMode" value="season"> 시즌 (3개월, 3~5월·6~8월·9~11월·12~2월)</label>
      </div>
      <div class="grid-3" style="align-items:end;">
        <div class="field" style="margin:0;"><label>지점</label><select id="yoyBranch"></select></div>
        <div class="field" style="margin:0;"><label>연도 (올해)</label><select id="yoyYear"></select></div>
        <div class="field" style="margin:0;" id="yoyMonthWrap"><label>월</label><select id="yoyMonth"></select></div>
        <div class="field" style="margin:0;display:none;" id="yoySeasonWrap"><label>시즌</label><select id="yoySeason"></select></div>
      </div>
      <div id="yoySeasonAggWrap" style="display:none;gap:16px;align-items:center;margin:10px 0 4px;flex-wrap:wrap;">
        <span style="font-size:12.5px;font-weight:700;">시즌 3개월을 합칠 때:</span>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="yoySeasonAggMode" value="avg" checked> 평균</label>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="yoySeasonAggMode" value="sum"> 합계</label>
      </div>
      <div style="display:flex;gap:16px;align-items:center;margin:12px 0 4px;flex-wrap:wrap;">
        <span style="font-size:12.5px;font-weight:700;">비교 연도 수:</span>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="yoyYearsMode" value="2" checked> 2개년 (전년 대비)</label>
        <label style="font-size:12.5px;display:flex;align-items:center;gap:5px;"><input type="radio" name="yoyYearsMode" value="3"> 3개년</label>
      </div>
      <button class="btn" id="yoyRunBtn" type="button" style="width:auto;padding:10px 24px;margin-top:12px;">비교하기</button>
      ${canWriteSection(section) ? `<button class="btn small secondary" id="yoyNoteBtn" type="button" style="width:auto;padding:10px 18px;margin-top:12px;margin-left:8px;">기록</button>` : ""}
    </div>

    <div class="card" id="metricRankCard" style="display:none;">
      <h2>지점별 종합 순위 (가중치 점수화)</h2>
      <p style="font-size:12px;color:var(--text-muted);margin-top:-6px;">순위에 반영할 지표를 체크하고, 가중치와 "높을수록/낮을수록 좋음"을 정해주세요. (이탈율처럼 낮은 게 좋은 지표는 꼭 "낮을수록 좋음"으로 바꿔주세요)</p>
      <div class="grid-2" style="align-items:end;">
        <div class="field" style="margin:0;"><label>연도</label><select id="rankYear"></select></div>
        <div class="field" style="margin:0;">
          <label>월 (1~3개)</label>
          <div id="rankMonthsHolder" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;"></div>
        </div>
      </div>
      <div style="display:flex;gap:16px;margin-top:10px;">
        <label style="font-size:12.5px;"><input type="radio" name="rankAggMode" value="avg" checked> 평균</label>
        <label style="font-size:12.5px;"><input type="radio" name="rankAggMode" value="sum"> 합계</label>
      </div>
      <div id="rankMetricsHolder" style="margin-top:14px;"></div>
      <button class="btn" id="rankRunBtn" type="button" style="width:auto;padding:10px 24px;margin-top:12px;">순위 계산하기</button>
      ${canWriteSection(section) ? `<button class="btn small secondary" id="rankNoteBtn" type="button" style="width:auto;padding:10px 18px;margin-top:12px;margin-left:8px;">기록</button>` : ""}
    </div>

    <div class="card" id="metricAnomalyCard" style="display:none;">
      <h2>이상치 탐지</h2>
      <p style="font-size:12px;color:var(--text-muted);margin-top:-6px;">2023년부터 지금까지의 흐름에서 평균과 크게 벗어난 달을 자동으로 찾아드려요.</p>
      <div class="grid-3" style="align-items:end;">
        <div class="field" style="margin:0;"><label>지점</label><select id="anomalyBranch"></select></div>
        <div class="field" style="margin:0;"><label>지표</label><select id="anomalyMetric"></select></div>
        <div class="field" style="margin:0;"><label>민감도</label>
          <select id="anomalySensitivity">
            <option value="2">둔감하게 (2표준편차 이상만)</option>
            <option value="1.5" selected>보통 (1.5표준편차 이상)</option>
            <option value="1">민감하게 (1표준편차 이상)</option>
          </select>
        </div>
      </div>
      <button class="btn" id="anomalyRunBtn" type="button" style="width:auto;padding:10px 24px;margin-top:12px;">찾기</button>
      ${canWriteSection(section) ? `<button class="btn small secondary" id="anomalyNoteBtn" type="button" style="width:auto;padding:10px 18px;margin-top:12px;margin-left:8px;">기록</button>` : ""}
    </div>

    <div class="card" id="metricNoteCard" style="display:none;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:10px;margin-bottom:4px;">
        <div>
          <h2 style="margin-bottom:2px;">분석 기록</h2>
          <p style="font-size:12px;color:var(--text-muted);margin:0;">지표를 보다가 눈에 띈 내용이나 원장님과 나눠야 할 이야기를 지점·시점별로 남겨두는 공간입니다.</p>
        </div>
        ${canWriteSection(section) ? `<button class="btn small" id="addMetricNoteBtn" type="button">+ 새 기록 남기기</button>` : ""}
      </div>
      <div id="noteBranchFilterWrap" style="margin-top:10px;"></div>
      <div id="metricNotesWrap" style="margin-top:14px;">불러오는 중...</div>
    </div>

    <div class="card" style="overflow:auto;"><div id="metricResultWrap"></div></div>`;

  let sheetData = null;
  try { sheetData = folder?.sheetData ? JSON.parse(folder.sheetData) : null; } catch (err) { sheetData = null; }

  if (isLeader) {
    document.getElementById("metricFileInput").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file || !folder) return;
      const statusEl = document.getElementById("metricUploadStatus");
      statusEl.textContent = "읽는 중...";
      try {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        const newSheetData = {};
        wb.SheetNames.forEach(name => {
          newSheetData[name] = trimSheetRows(XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: "", raw: false }));
        });
        await updateDoc(doc(db, "customFolders", folder.id), {
          sheetData: JSON.stringify(newSheetData),
          sheetFileName: file.name,
          sheetUpdatedAt: new Date().toISOString()
        });
        await loadCustomFolders();
        showToast("파일이 저장되었습니다.");
        renderSection(section.key);
      } catch (err) {
        statusEl.textContent = "읽기 실패: " + err.message;
      }
    });

    // "지금 동기화" — Apps Script 자동 동기화(5분 간격)를 기다리지 않고, 지금 이 화면에서
    // 구글 로그인(OAuth)으로 직접 구글시트 최신 값을 읽어와 바로 반영합니다.
    const syncNowBtn = document.getElementById("syncNowBtn");
    syncNowBtn.addEventListener("click", async () => {
      if (!folder) return;
      const statusEl = document.getElementById("metricUploadStatus");
      const prevLabel = syncNowBtn.textContent;
      syncNowBtn.disabled = true;
      syncNowBtn.textContent = "동기화 중...";
      try {
        const tabNames = await fetchSheetTabNames(METRIC_ANALYSIS_SHEET_ID);
        const newSheetData = {};
        for (const name of tabNames) {
          const rows = await fetchSheetValues(METRIC_ANALYSIS_SHEET_ID, name);
          if (rows.length) newSheetData[name] = trimSheetRows(rows);
        }
        await updateDoc(doc(db, "customFolders", folder.id), {
          sheetData: JSON.stringify(newSheetData),
          sheetFileName: "구글시트 자동 동기화 (지금 동기화)",
          sheetUpdatedAt: new Date().toISOString()
        });
        await loadCustomFolders();
        showToast("최신 데이터로 반영했어요.");
        renderSection(section.key);
      } catch (err) {
        if (statusEl) statusEl.textContent = "지금 동기화 실패: " + err.message;
        syncNowBtn.disabled = false;
        syncNowBtn.textContent = prevLabel;
      }
    });
  }

  const tabCache = {}; // tabName -> parseMetricSheet 결과 (같은 탭 반복 파싱 방지)
  let wideIndexCache = null;
  function getWideIndex() {
    if (!wideIndexCache) wideIndexCache = buildWideMetricIndex(sheetData);
    return wideIndexCache;
  }
  function getParsedTab(_unused, tabName) {
    if (tabCache[tabName]) return tabCache[tabName];
    const rows = (sheetData && sheetData[tabName]) || [];
    // 지점별 탭이 있으면 그걸 기본으로 쓰고, "가로형"(연도·지표명·지점) 표에 이 지점 데이터가
    // 있으면 거기서도 지표를 더 가져와 합칩니다. 지점별 탭이 아예 없어도(가로형 표만 있어도)
    // 가로형 표의 데이터만으로 이 지점의 지표를 전부 구성할 수 있습니다.
    const parsed = rows.length ? parseMetricSheet(rows) : { months: [], years: [], metrics: {}, metricOrder: [] };
    const wide = getWideIndex();
    const wideEntries = wide.byBranch[tabName];
    if (wideEntries) {
      wideEntries.forEach(({ metric, year, monthVals }) => {
        if (!parsed.metrics[metric]) { parsed.metrics[metric] = {}; parsed.metricOrder.push(metric); }
        parsed.metrics[metric][year] = monthVals;
        if (!parsed.years.includes(year)) parsed.years.push(year);
      });
      if (!parsed.months.length) parsed.months = wide.months;
    }
    tabCache[tabName] = parsed;
    return parsed;
  }

  function groupSelectorHtml(prefix, title, tabNames, years, months) {
    return `<div style="border:1.5px solid var(--border);border-radius:10px;padding:14px;">
      <div style="font-weight:800;font-size:13px;margin-bottom:10px;">${title}</div>
      <div class="field" style="margin:0 0 10px;"><label>지점</label>
        <select id="${prefix}Branch">${tabNames.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("")}</select>
      </div>
      <div class="field" style="margin:0 0 10px;"><label>연도</label>
        <select id="${prefix}Year">${years.map(y => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join("")}</select>
      </div>
      <div class="field" style="margin:0;"><label>월 (1~3개 선택)</label>
        <div id="${prefix}Months" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">
          ${months.map(m => `<label style="font-size:12px;display:flex;align-items:center;gap:4px;background:#F4FAEF;border:1px solid var(--border);border-radius:6px;padding:4px 8px;cursor:pointer;">
            <input type="checkbox" class="${prefix}MonthChk" value="${escapeHtml(m)}">${escapeHtml(m)}
          </label>`).join("")}
        </div>
      </div>
    </div>`;
  }

  let tabNamesG = [], firstParsedG = null;
  let loadAndRenderMetricNotesG = null; // initAllViews 안에서 정의되므로, 밖에 있는 "분석 기록" 탭 버튼이 참조할 수 있게 여기에 담아둡니다.

  function setCompareMode(mode) {
    const cards = { dash: "metricDashboardCard", trend: "metricTrendCard", two: "metricCompareCard", corr: "metricCorrCard", all: "metricAllCard", yoy: "metricYoyCard", rank: "metricRankCard", anomaly: "metricAnomalyCard", note: "metricNoteCard" };
    const btns = { dash: "modeDashBtn", trend: "modeTrendBtn", two: "modeTwoBtn", corr: "modeCorrBtn", all: "modeAllBtn", yoy: "modeYoyBtn", rank: "modeRankBtn", anomaly: "modeAnomalyBtn", note: "modeNoteBtn" };
    Object.keys(cards).forEach(k => {
      const cardEl = document.getElementById(cards[k]);
      const btnEl = document.getElementById(btns[k]);
      if (!cardEl || !btnEl) return; // 지점 순위처럼 권한이 없어 버튼/카드 자체가 안 그려진 경우
      cardEl.style.display = k === mode ? "block" : "none";
      // 요약 대시보드는 선택 여부와 상관없이 다른 탭들과 같은 회색으로 두고, 나머지 탭만 선택되면 파란색으로 강조합니다.
      // "지표 분석"(분석 기록) 탭은 인라인 스타일로 고정된 색을 갖고 있어서 이 클래스 전환과 무관하게 계속 그 색을 유지합니다.
      btnEl.className = (k !== "dash" && k === mode) ? "btn small" : "btn small secondary";
    });
    if (mode !== "note") document.getElementById("metricResultWrap").innerHTML = "";
  }
  document.getElementById("modeDashBtn").onclick = () => setCompareMode("dash");
  document.getElementById("modeTrendBtn").onclick = () => setCompareMode("trend");
  document.getElementById("modeTwoBtn").onclick = () => setCompareMode("two");
  document.getElementById("modeCorrBtn").onclick = () => setCompareMode("corr");
  if (document.getElementById("modeAllBtn")) document.getElementById("modeAllBtn").onclick = () => setCompareMode("all");
  document.getElementById("modeYoyBtn").onclick = () => setCompareMode("yoy");
  if (document.getElementById("modeRankBtn")) document.getElementById("modeRankBtn").onclick = () => setCompareMode("rank");
  document.getElementById("modeAnomalyBtn").onclick = () => setCompareMode("anomaly");
  document.getElementById("modeNoteBtn").onclick = () => { setCompareMode("note"); if (loadAndRenderMetricNotesG) loadAndRenderMetricNotesG(); };

  async function initAllViews(tabNames, firstParsed, spreadsheetId) {
    tabNamesG = tabNames; firstParsedG = firstParsed;
    // 지점 소속 팀원(원장님)은 자기 지점만 볼 수 있게, 이 지표 분석 안의 모든 "지점" 선택란을 제한합니다.
    const restrictedBranch = canViewAllRole() ? null : (tabNames.includes(state.profile.branchName) ? state.profile.branchName : null);
    const branchOptionsFor = (allTabs) => restrictedBranch ? allTabs.filter(t => t === restrictedBranch) : allTabs;
    // 지표 선택지/연도/월은 첫 지점 탭 하나만 보고 만들면, 그 지점엔 없고 다른 지점에만 있는 지표(예: 특정
    // 지점에서만 입력한 유입지표·튜터인건비 등)가 선택란에 아예 안 뜨는 문제가 생깁니다. 그래서 모든 지점
    // 탭을 합쳐서(합집합) 지표명/연도/월 목록을 만듭니다.
    const metricOrderSeen = new Set();
    const allMetricOrder = [];
    const yearsSeen = new Set();
    const monthsSeen = new Set();
    tabNames.forEach(t => {
      const p = getParsedTab(null, t);
      p.metricOrder.forEach(m => { if (!metricOrderSeen.has(m)) { metricOrderSeen.add(m); allMetricOrder.push(m); } });
      p.years.forEach(y => yearsSeen.add(y));
      p.months.forEach(m => monthsSeen.add(m));
    });
    // 혹시 지표 형식이 아닌 탭이 섞여 있어도, 연도/월처럼 안 생긴 값은 걸러내서 선택란에 이상한 값이 안 뜨게 합니다.
    const years = [...yearsSeen].filter(y => /^\d{4}년$/.test(y)).sort();
    const months = [...monthsSeen].filter(m => /^\d{1,2}월$/.test(m) || /^\d{2}년\s*\d{1,2}월$/.test(m));
    const stdMonths = months.filter(m => /^\d{1,2}월$/.test(m));

    // 두 기준 비교
    document.getElementById("groupA-holder").innerHTML = groupSelectorHtml("gA", "기준 A", branchOptionsFor(tabNames), years, months);
    document.getElementById("groupB-holder").innerHTML = groupSelectorHtml("gB", "기준 B", branchOptionsFor(tabNames), years, months);
    if (years.length > 1) {
      document.getElementById("gAYear").value = years[years.length - 2];
      document.getElementById("gBYear").value = years[years.length - 1];
    }
    if (months.length) {
      document.querySelector(`.gAMonthChk[value="${CSS.escape(months[0])}"]`).checked = true;
      document.querySelector(`.gBMonthChk[value="${CSS.escape(months[0])}"]`).checked = true;
    }

    // 지표 상관관계
    document.getElementById("corrBranch").innerHTML = branchOptionsFor(tabNames).map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
    document.getElementById("corrMetricA").innerHTML = allMetricOrder.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");
    document.getElementById("corrMetricB").innerHTML = allMetricOrder.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");
    if (allMetricOrder.length > 1) document.getElementById("corrMetricB").value = allMetricOrder[1];

    // 지표별 전체 지점 비교
    document.getElementById("allMetricSelect").innerHTML = allMetricOrder.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");
    document.getElementById("allYearSelect").innerHTML = years.map(y => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join("");
    document.getElementById("allYearSelect").value = years[years.length - 1];
    document.getElementById("allMonthsHolder").innerHTML = months.map(m => `<label style="font-size:12px;display:flex;align-items:center;gap:4px;background:#F4FAEF;border:1px solid var(--border);border-radius:6px;padding:4px 8px;cursor:pointer;">
      <input type="checkbox" class="allMonthChk" value="${escapeHtml(m)}">${escapeHtml(m)}
    </label>`).join("");
    if (months.length) document.querySelector(`.allMonthChk[value="${CSS.escape(months[0])}"]`).checked = true;

    // 대시보드
    document.getElementById("dashBranch").innerHTML = branchOptionsFor(tabNames).map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
    document.getElementById("dashYear").innerHTML = years.map(y => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join("");
    document.getElementById("dashYear").value = years[years.length - 1];
    document.getElementById("dashMonth").innerHTML = stdMonths.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");

    // 추이 그래프
    document.getElementById("trendMetric").innerHTML = allMetricOrder.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");
    document.getElementById("trendBranchHolder").innerHTML = branchOptionsFor(tabNames).map((t, i) => `<label style="font-size:12px;display:flex;align-items:center;gap:4px;background:#F4FAEF;border:1px solid var(--border);border-radius:6px;padding:4px 8px;cursor:pointer;">
      <input type="checkbox" class="trendBranchChk" value="${escapeHtml(t)}" ${i === 0 ? "checked" : ""}>${escapeHtml(t)}
    </label>`).join("");

    // YoY
    document.getElementById("yoyBranch").innerHTML = branchOptionsFor(tabNames).map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
    document.getElementById("yoyYear").innerHTML = years.map(y => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join("");
    document.getElementById("yoyYear").value = years[years.length - 1];
    document.getElementById("yoyMonth").innerHTML = stdMonths.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");
    document.getElementById("yoySeason").innerHTML = SEASON_DEFS.map(s => `<option value="${s.n}">${escapeHtml(s.label)}</option>`).join("");
    document.querySelectorAll('input[name="yoyUnitMode"]').forEach(r => {
      r.onchange = () => {
        const mode = document.querySelector('input[name="yoyUnitMode"]:checked').value;
        document.getElementById("yoyMonthWrap").style.display = mode === "month" ? "" : "none";
        document.getElementById("yoySeasonWrap").style.display = mode === "season" ? "" : "none";
        document.getElementById("yoySeasonAggWrap").style.display = mode === "season" ? "flex" : "none";
      };
    });

    // 순위
    document.getElementById("rankYear").innerHTML = years.map(y => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join("");
    document.getElementById("rankYear").value = years[years.length - 1];
    document.getElementById("rankMonthsHolder").innerHTML = months.map(m => `<label style="font-size:12px;display:flex;align-items:center;gap:4px;background:#F4FAEF;border:1px solid var(--border);border-radius:6px;padding:4px 8px;cursor:pointer;">
      <input type="checkbox" class="rankMonthChk" value="${escapeHtml(m)}">${escapeHtml(m)}
    </label>`).join("");
    if (months.length) document.querySelector(`.rankMonthChk[value="${CSS.escape(months[0])}"]`).checked = true;
    document.getElementById("rankMetricsHolder").innerHTML = `<div style="display:grid;grid-template-columns:1fr 90px;gap:8px 10px;align-items:center;border:1px solid var(--border);border-radius:8px;padding:10px;">
      ${allMetricOrder.filter(m => RUBRIC_METRIC_MAP[m]).map(m => `
        <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;"><input type="checkbox" class="rankMetricChk" value="${escapeHtml(m)}" checked>${escapeHtml(m)}</label>
        <input type="number" class="rankMetricWeight" data-metric="${escapeHtml(m)}" value="1" min="0" step="0.5">
      `).join("")}
    </div>
    <p style="font-size:11px;color:var(--text-muted);margin:8px 0 0;">점수표(신호등 탭)에 기준이 있는 지표만 순위 계산에 쓸 수 있어요. 나머지 지표는 점수표가 없어서 자동으로 빠져요.</p>`;

    // 이상치
    document.getElementById("anomalyBranch").innerHTML = (restrictedBranch ? "" : `<option value="__all__">전체 지점</option>`) + branchOptionsFor(tabNames).map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
    document.getElementById("anomalyMetric").innerHTML = allMetricOrder.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");

    document.getElementById("metricModeToggle").style.display = "flex";
    // 메뉴에서 "지표 분석"을 누르면 요약 대시보드가 아니라 "분석 기록"이 바로 보이게 합니다.
    setCompareMode("note");

    // ---------- 분석 기록 ----------
    // "전체"(팀 전체 기준) 기록은 팀장/뷰어만 남길 수 있고, 원장님(팀원)은 자기 지점 기록만 남기고 볼 수 있습니다.
    const noteBranchOptions = canViewAllRole() ? ["전체", ...branchOptionsFor(tabNames)] : branchOptionsFor(tabNames);
    let noteBranchFilterValue = ""; // ""면 전체 보기
    let noteMonthFilterValue = ""; // ""면 전체 보기
    let lastLoadedNotes = []; // 지점·월 필터를 다시 걸 때 다시 불러오지 않도록 캐시해둡니다.
    function applyNoteFilters() {
      renderMetricNotesList(lastLoadedNotes.filter(n =>
        (!noteBranchFilterValue || n.branchLabel === noteBranchFilterValue) &&
        (!noteMonthFilterValue || n.month === noteMonthFilterValue)));
    }
    const noteFilterWrap = document.getElementById("noteBranchFilterWrap");
    if (noteFilterWrap) {
      noteFilterWrap.innerHTML = `<div style="display:flex;gap:12px;flex-wrap:wrap;">
        <div class="field" style="max-width:220px;margin-bottom:0;">
          <label style="font-size:11px;">지점별로 보기</label>
          <select id="noteBranchFilterSelect"><option value="">전체 보기</option>${noteBranchOptions.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("")}</select>
        </div>
        <div class="field" style="max-width:220px;margin-bottom:0;">
          <label style="font-size:11px;">월별로 보기</label>
          <select id="noteMonthFilterSelect"><option value="">전체 보기</option>${months.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("")}</select>
        </div>
      </div>`;
      document.getElementById("noteBranchFilterSelect").addEventListener("change", (e) => {
        noteBranchFilterValue = e.target.value;
        applyNoteFilters();
      });
      document.getElementById("noteMonthFilterSelect").addEventListener("change", (e) => {
        noteMonthFilterValue = e.target.value;
        applyNoteFilters();
      });
    }
    function canEditMetricNote(n) {
      if (state.profile.role === "leader") return true;
      if (state.profile.role === "viewer") return false;
      return canWriteSection(section) && n.createdByUid === state.user.uid;
    }
    function renderMetricNotesList(notes) {
      const wrap = document.getElementById("metricNotesWrap");
      if (!wrap) return;
      if (!notes.length) { wrap.innerHTML = `<div class="empty-state">아직 남긴 분석 기록이 없습니다.</div>`; return; }
      wrap.innerHTML = notes.map((n, i) => {
        // 예전에 남긴 기록은 줄글(순수 텍스트)로 저장돼 있고, 새로 남기는 기록은 서식 있는 글(HTML)로 저장됩니다.
        // 어떤 형태로 저장돼 있는지 자동으로 알아채서 알맞게 보여줍니다.
        const contentHtml = looksLikeRawHtmlText(n.content || "")
          ? sanitizeRichHtml(n.content || "")
          : escapeHtml(n.content || "").replace(/\n/g, "<br>");
        return `<div class="card" style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="pill normal">${escapeHtml(n.branchLabel || "전체")}</span>
            <span style="font-weight:700;font-size:13px;">${escapeHtml(n.year || "")}${n.month ? " " + escapeHtml(n.month) : ""}</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(n.createdBy || "")} · ${escapeHtml((n.createdAt || "").slice(0, 16).replace("T", " "))}</div>
        </div>
        ${renderAttachmentGallery((n.images || []).filter(Boolean))}
        <div class="rich-content" style="white-space:pre-wrap;margin-top:10px;">${contentHtml}</div>
        ${n.followUp ? `<div style="margin-top:10px;padding:10px 12px;background:#F4FAEF;border-radius:8px;font-size:12.5px;"><strong>후속조치</strong><div style="white-space:pre-wrap;margin-top:4px;">${escapeHtml(n.followUp)}</div></div>` : ""}
        ${canEditMetricNote(n) ? `<div style="margin-top:10px;text-align:right;"><button class="icon-btn" data-edit-note="${n.id}">수정</button><button class="icon-btn danger" data-del-note="${n.id}">삭제</button></div>` : ""}
      </div>`;
      }).join("");
      wrap.querySelectorAll("[data-edit-note]").forEach(btn => {
        btn.onclick = () => openMetricNoteModal(notes.find(n => n.id === btn.dataset.editNote));
      });
      wrap.querySelectorAll("[data-del-note]").forEach(btn => {
        btn.onclick = async () => {
          if (!confirm("이 기록을 삭제할까요?")) return;
          try {
            await deleteDoc(doc(db, "metricAnalysisNotes", btn.dataset.delNote));
            showToast("삭제되었습니다.");
            loadAndRenderMetricNotes();
          } catch (err) {
            alert("삭제 중 오류: " + err.message);
          }
        };
      });
    }
    async function loadAndRenderMetricNotes() {
      const wrap = document.getElementById("metricNotesWrap");
      if (!wrap) return;
      wrap.innerHTML = `<div class="empty-state">불러오는 중...</div>`;
      try {
        const notesQuery = query(collection(db, "metricAnalysisNotes"), where("folderId", "==", section.folderId));
        const snap = await getDocs(notesQuery);
        let notes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        if (!canViewAllRole()) {
          notes = notes.filter(n => n.branchLabel === "전체" || n.branchLabel === state.profile.branchName);
        }
        // 가장 최근에 작성한 기록이 항상 맨 위로 자동 정렬됩니다. (지점별/월별 필터는 이 순서 위에 추가로 걸립니다)
        notes.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
        lastLoadedNotes = notes;
        applyNoteFilters();
      } catch (err) {
        wrap.innerHTML = `<div class="empty-state">불러오는 중 오류: ${escapeHtml(err.message)}</div>`;
      }
    }
    function openMetricNoteModal(existing, prefill) {
      const root = document.getElementById("modalRoot");
      const cur = existing || prefill || {};
      const imageState = { urls: [...((cur && cur.images) || [])], files: [] };
      // 예전 기록은 줄글(순수 텍스트)로 저장돼 있어서, 서식 편집창에 그대로 넣기 전에 줄바꿈을 살려 HTML로 바꿔줍니다.
      // 새로 저장되는 기록은 이미 서식 있는 HTML이라 그대로 씁니다.
      const initialContentHtml = cur.content
        ? (looksLikeRawHtmlText(cur.content) ? sanitizeRichHtml(cur.content) : escapeHtml(cur.content).replace(/\n/g, "<br>"))
        : "";
      // 지표 표를 계속 보면서 기록할 수 있도록, 화면 전체를 가리는 팝업 대신 오른쪽에 붙는 서랍형 패널로 엽니다.
      root.innerHTML = `<div class="side-drawer" id="noteDrawer">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <h3>${existing ? "분석 기록 수정" : "새 분석 기록"}</h3>
            <button type="button" class="icon-btn" id="closeNoteDrawerBtn" style="font-size:20px;line-height:1;">×</button>
          </div>
          <form id="metricNoteForm">
            <div class="grid-2">
              <div class="field"><label>지점</label><select id="noteBranch">${noteBranchOptions.map(t => `<option value="${escapeHtml(t)}" ${cur.branchLabel === t ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}</select></div>
              <div class="field"><label>연도</label><select id="noteYear">${years.map(y => `<option value="${escapeHtml(y)}" ${cur.year === y ? "selected" : ""}>${escapeHtml(y)}</option>`).join("")}</select></div>
            </div>
            <div class="field"><label>월 (선택 안 함 가능)</label><select id="noteMonth"><option value="">해당 없음</option>${months.map(m => `<option value="${escapeHtml(m)}" ${cur.month === m ? "selected" : ""}>${escapeHtml(m)}</option>`).join("")}</select></div>
            <div class="field">
              <label>분석 내용</label>
              ${richtextToolbarHtml("noteContent")}
              <div class="richtext-edit has-toolbar" id="noteContent" contenteditable="true">${initialContentHtml}</div>
            </div>
            <div class="field"><label>후속조치 (선택)</label><textarea id="noteFollowUp" rows="2" placeholder="예: 다음 원장 미팅 때 상담 프로세스 재점검 안건으로 올리기">${escapeHtml(cur.followUp || "")}</textarea></div>
            <div class="field">
              <label>사진 첨부 (선택)</label>
              <div class="image-thumbs" id="noteImgThumbs"></div>
              <input type="file" id="noteImgInput" accept="image/*" multiple>
            </div>
            <div class="grid-2" style="margin-top:10px;">
              <button type="button" class="btn secondary" id="cancelBtn">취소</button>
              <button type="submit" class="btn" id="saveNoteBtn">저장</button>
            </div>
          </form>
        </div>`;
      // 서랍이 열려 있는 동안, 뒤에 있는 화면을 좌우로 스크롤해서 서랍에 가려진 부분을 볼 수 있게 여유 폭을 줍니다.
      document.getElementById("mainContent").classList.add("with-side-drawer");
      const closeDrawer = () => {
        document.getElementById("mainContent").classList.remove("with-side-drawer");
        root.innerHTML = "";
      };
      function renderNoteThumbs() {
        const wrap = document.getElementById("noteImgThumbs");
        if (!wrap) return;
        const items = [
          ...imageState.urls.map((url, i) => ({ type: "url", src: url, i, isImage: isImageFile(url), name: fileNameFromUrl(url) })),
          ...imageState.files.map((file, i) => ({ type: "file", src: URL.createObjectURL(file), i, isImage: file.type.startsWith("image/"), name: file.name }))
        ];
        wrap.innerHTML = items.length
          ? items.map(it => `<div class="thumb-item"><img src="${it.src}"><button type="button" class="thumb-remove" data-type="${it.type}" data-i="${it.i}">×</button></div>`).join("")
          : `<p style="font-size:12px;color:var(--text-muted);">첨부된 사진이 없습니다.</p>`;
        wrap.querySelectorAll(".thumb-remove").forEach(btn => {
          btn.onclick = () => {
            const i = parseInt(btn.dataset.i, 10);
            if (btn.dataset.type === "url") imageState.urls.splice(i, 1); else imageState.files.splice(i, 1);
            renderNoteThumbs();
          };
        });
      }
      renderNoteThumbs();
      document.getElementById("noteImgInput").addEventListener("change", (e) => {
        imageState.files.push(...Array.from(e.target.files));
        renderNoteThumbs();
        e.target.value = "";
      });
      wireRichtextToolbarFor(document.getElementById("noteContent"), document.querySelector('.rt-toolbar[data-for="noteContent"]'));
      document.getElementById("cancelBtn").onclick = closeDrawer;
      document.getElementById("closeNoteDrawerBtn").onclick = closeDrawer;
      document.getElementById("metricNoteForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const branchLabel = document.getElementById("noteBranch").value;
        const year = document.getElementById("noteYear").value;
        const month = document.getElementById("noteMonth").value;
        const content = sanitizeRichHtml(document.getElementById("noteContent").innerHTML);
        const followUp = document.getElementById("noteFollowUp").value.trim();
        if (richTextIsEmpty(content)) { alert("분석 내용을 입력해주세요."); return; }
        const saveBtn = document.getElementById("saveNoteBtn");
        saveBtn.disabled = true;
        saveBtn.textContent = "저장 중...";
        try {
          const uploadedUrls = [];
          for (const file of imageState.files) {
            const path = `metricAnalysisNotes/${Date.now()}_${Math.random().toString(36).slice(2)}_${file.name}`;
            const fileRef = ref(storage, path);
            await uploadBytes(fileRef, file);
            uploadedUrls.push(await getDownloadURL(fileRef));
          }
          const images = [...imageState.urls, ...uploadedUrls];
          if (existing) {
            await updateDoc(doc(db, "metricAnalysisNotes", existing.id), { branchLabel, year, month, content, followUp, images });
          } else {
            await addDoc(collection(db, "metricAnalysisNotes"), {
              folderId: section.folderId, branchLabel, year, month, content, followUp, images,
              createdAt: new Date().toISOString(), createdBy: state.profile.name, createdByUid: state.user.uid
            });
          }
          closeDrawer();
          showToast("저장되었습니다.");
          setCompareMode("note");
          loadAndRenderMetricNotes();
        } catch (err) {
          saveBtn.disabled = false;
          saveBtn.textContent = "저장";
          alert("저장 중 오류가 발생했습니다: " + err.message);
        }
      });
    }
    loadAndRenderMetricNotesG = loadAndRenderMetricNotes;
    loadAndRenderMetricNotes(); // 화면이 "분석 기록"으로 기본 선택돼 있으므로, 처음 들어왔을 때 바로 불러옵니다.
    if (document.getElementById("addMetricNoteBtn")) {
      document.getElementById("addMetricNoteBtn").onclick = () => openMetricNoteModal(null);
    }
    if (document.getElementById("dashNoteBtn")) {
      document.getElementById("dashNoteBtn").onclick = () => openMetricNoteModal(null, {
        branchLabel: document.getElementById("dashBranch").value,
        year: document.getElementById("dashYear").value,
        month: document.getElementById("dashMonth").value
      });
    }
    // 지금 보고 있는 화면의 지점·연도·월(고를 수 있는 경우)을 그대로 채워서 "기록" 창을 엽니다.
    if (document.getElementById("trendNoteBtn")) {
      document.getElementById("trendNoteBtn").onclick = () => openMetricNoteModal(null, {
        branchLabel: document.querySelector(".trendBranchChk:checked")?.value || ""
      });
    }
    if (document.getElementById("twoNoteBtn")) {
      document.getElementById("twoNoteBtn").onclick = () => openMetricNoteModal(null, {
        branchLabel: document.getElementById("gABranch")?.value || "",
        year: document.getElementById("gAYear")?.value || "",
        month: document.querySelector(".gAMonthChk:checked")?.value || ""
      });
    }
    if (document.getElementById("corrNoteBtn")) {
      document.getElementById("corrNoteBtn").onclick = () => openMetricNoteModal(null, {
        branchLabel: document.getElementById("corrBranch")?.value || ""
      });
    }
    if (document.getElementById("allNoteBtn")) {
      document.getElementById("allNoteBtn").onclick = () => openMetricNoteModal(null, {
        branchLabel: "전체",
        year: document.getElementById("allYearSelect")?.value || "",
        month: document.querySelector(".allMonthChk:checked")?.value || ""
      });
    }
    if (document.getElementById("yoyNoteBtn")) {
      document.getElementById("yoyNoteBtn").onclick = () => {
        const yoyUnit = document.querySelector('input[name="yoyUnitMode"]:checked')?.value || "month";
        openMetricNoteModal(null, {
          branchLabel: document.getElementById("yoyBranch")?.value || "",
          year: document.getElementById("yoyYear")?.value || "",
          month: yoyUnit === "month" ? (document.getElementById("yoyMonth")?.value || "") : ""
        });
      };
    }
    if (document.getElementById("rankNoteBtn")) {
      document.getElementById("rankNoteBtn").onclick = () => openMetricNoteModal(null, {
        branchLabel: "전체",
        year: document.getElementById("rankYear")?.value || "",
        month: document.querySelector(".rankMonthChk:checked")?.value || ""
      });
    }
    if (document.getElementById("anomalyNoteBtn")) {
      document.getElementById("anomalyNoteBtn").onclick = () => {
        const b = document.getElementById("anomalyBranch")?.value || "";
        openMetricNoteModal(null, { branchLabel: b === "__all__" ? "전체" : b });
      };
    }

    // ---------- 대시보드 실행 ----------
    document.getElementById("dashRunBtn").onclick = async () => {
      const wrap = document.getElementById("metricDashboardWrap");
      wrap.innerHTML = `<div class="empty-state">불러오는 중...</div>`;
      try {
        const branch = document.getElementById("dashBranch").value;
        const year = document.getElementById("dashYear").value;
        const month = document.getElementById("dashMonth").value;
        const parsed = await getParsedTab(spreadsheetId, branch);
        const timelineKeys = years.flatMap(y => stdMonths.map(m => ({ year: y, month: m })));
        const idx = timelineKeys.findIndex(k => k.year === year && k.month === month);
        wrap.innerHTML = `<div class="stat-grid">${parsed.metricOrder.map(name => {
          const full = buildTimeline(parsed, name);
          const cur = idx >= 0 ? full[idx].value : null;
          const prev = idx > 0 ? full[idx - 1].value : null;
          const diff = (cur !== null && prev !== null) ? cur - prev : null;
          const pct = (diff !== null && prev) ? (diff / Math.abs(prev)) * 100 : null;
          const up = diff !== null && diff > 0, down = diff !== null && diff < 0;
          const tone = up ? "#E03C3C" : down ? "#2979FF" : "var(--text-muted)";
          const arrow = up ? "▲" : down ? "▼" : "-";
          // 전년비: 같은 달(12칸 전) 기준으로 비교합니다. (stdMonths가 연도당 12개라 idx-12가 항상 "작년 같은 달"이 됩니다)
          const yoyPrev = (idx >= 12 && full[idx - 12]) ? full[idx - 12].value : null;
          const yoyDiff = (cur !== null && yoyPrev !== null) ? cur - yoyPrev : null;
          const yoyPct = (yoyDiff !== null && yoyPrev) ? (yoyDiff / Math.abs(yoyPrev)) * 100 : null;
          const yoyUp = yoyDiff !== null && yoyDiff > 0, yoyDown = yoyDiff !== null && yoyDiff < 0;
          const yoyTone = yoyUp ? "#E03C3C" : yoyDown ? "#2979FF" : "var(--text-muted)";
          const yoyArrow = yoyUp ? "▲" : yoyDown ? "▼" : "-";
          const spark = idx >= 0 ? full.slice(Math.max(0, idx - 11), idx + 1) : full.slice(-12);
          return `<div class="stat-card">
            <div class="label">${escapeHtml(name)}</div>
            <div class="value">${fmtMetricNum(cur)}</div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:2px;">
              <div class="mono" style="font-size:12px;color:${tone};font-weight:700;">${pct !== null ? `${arrow} ${Math.abs(pct).toFixed(1)}% (전월비)` : "전월 비교 불가"}</div>
              <div class="mono" style="font-size:12px;color:${yoyTone};font-weight:700;">${yoyPct !== null ? `${yoyArrow} ${Math.abs(yoyPct).toFixed(1)}% (전년비)` : "전년 비교 불가"}</div>
            </div>
            <div style="margin-top:8px;">${renderSparklineSVG(spark, "#3B9BE8")}</div>
          </div>`;
        }).join("")}</div>`;
      } catch (err) {
        wrap.innerHTML = `<div class="empty-state">오류: ${escapeHtml(err.message)}</div>`;
      }
    };

    // ---------- 추이 그래프 실행 ----------
    document.getElementById("trendRunBtn").onclick = async () => {
      const wrap = document.getElementById("metricTrendWrap");
      wrap.innerHTML = `<div class="empty-state">불러오는 중...</div>`;
      try {
        const metricName = document.getElementById("trendMetric").value;
        const branches = [...document.querySelectorAll(".trendBranchChk:checked")].map(el => el.value);
        if (!branches.length) { wrap.innerHTML = `<div class="empty-state">지점을 최소 1개 선택해주세요.</div>`; return; }
        const palette = ["#2979FF", "#00C853", "#E03C3C", "#F5A623", "#8E1E5C", "#00B8D9"];
        const parsedList = await Promise.all(branches.map(b => getParsedTab(spreadsheetId, b)));
        const seriesList = branches.map((b, i) => ({ name: b, color: matchLocationColor(b) || palette[i % palette.length], points: buildTimeline(parsedList[i], metricName) }));
        wrap.innerHTML = `<div style="min-width:700px;">${renderLineChartSVG(seriesList, { width: 900, height: 280 })}</div>`;
      } catch (err) {
        wrap.innerHTML = `<div class="empty-state">오류: ${escapeHtml(err.message)}</div>`;
      }
    };

    // ---------- 두 기준 비교 실행 ----------
    document.getElementById("metricCompareBtn").onclick = async () => {
      const resultWrap = document.getElementById("metricResultWrap");
      const monthsA = [...document.querySelectorAll(".gAMonthChk:checked")].map(el => el.value);
      const monthsB = [...document.querySelectorAll(".gBMonthChk:checked")].map(el => el.value);
      if (!monthsA.length || !monthsB.length) { resultWrap.innerHTML = `<div class="empty-state">양쪽 다 월을 최소 1개 선택해주세요.</div>`; return; }
      if (monthsA.length > 3 || monthsB.length > 3) { resultWrap.innerHTML = `<div class="empty-state">월은 최대 3개까지 고를 수 있어요.</div>`; return; }
      const mode = document.querySelector('input[name="metricAggMode"]:checked').value;
      const branchA = document.getElementById("gABranch").value;
      const branchB = document.getElementById("gBBranch").value;
      const yearA = document.getElementById("gAYear").value;
      const yearB = document.getElementById("gBYear").value;

      resultWrap.innerHTML = `<div class="empty-state">불러오는 중...</div>`;
      try {
        const [parsedA, parsedB] = await Promise.all([getParsedTab(spreadsheetId, branchA), getParsedTab(spreadsheetId, branchB)]);
        const metricNames = [...new Set([...parsedA.metricOrder, ...parsedB.metricOrder])];
        const labelA = `${branchA} · ${yearA} · ${monthsA.join("·")}`;
        const labelB = `${branchB} · ${yearB} · ${monthsB.join("·")}`;
        const results = metricNames.map(name => {
          const valA = aggregateMetric(parsedA, name, yearA, monthsA, mode);
          const valB = aggregateMetric(parsedB, name, yearB, monthsB, mode);
          const diff = (valA !== null && valB !== null) ? valB - valA : null;
          const pct = (diff !== null && valA) ? (diff / Math.abs(valA)) * 100 : null;
          return { name, valA, valB, diff, pct };
        });
        resultWrap.innerHTML = renderDiffTable(["지표", labelA, labelB, "증감", "증감율"], results.map(r => [r.name, fmtMetricNum(r.valA), fmtMetricNum(r.valB), r.diff, r.pct]));
      } catch (err) {
        resultWrap.innerHTML = `<div class="empty-state">비교 중 오류: ${escapeHtml(err.message)}</div>`;
      }
    };

    // ---------- 지표 상관관계 분석 실행 ----------
    document.getElementById("corrRunBtn").onclick = async () => {
      const resultWrap = document.getElementById("metricResultWrap");
      const branch = document.getElementById("corrBranch").value;
      const metricA = document.getElementById("corrMetricA").value;
      const metricB = document.getElementById("corrMetricB").value;
      if (metricA === metricB) { resultWrap.innerHTML = `<div class="empty-state">서로 다른 지표 두 개를 골라주세요.</div>`; return; }

      resultWrap.innerHTML = `<div class="empty-state">분석 중...</div>`;
      try {
        const parsed = await getParsedTab(spreadsheetId, branch);
        const timelineA = buildTimeline(parsed, metricA);
        const timelineB = buildTimeline(parsed, metricB);
        const paired = timelineA
          .map((p, i) => ({ label: p.label, x: p.value, y: timelineB[i] ? timelineB[i].value : null }))
          .filter(p => p.x !== null && p.x !== undefined && p.y !== null && p.y !== undefined);
        if (paired.length < 3) {
          resultWrap.innerHTML = `<div class="empty-state">${escapeHtml(branch)}의 "${escapeHtml(metricA)}"와 "${escapeHtml(metricB)}"가 둘 다 값이 있는 달이 ${paired.length}개월뿐이라 상관관계를 계산하기엔 부족해요. 최소 3개월치 데이터가 같이 있어야 해요. (지표가 아직 엑셀에 없다면 손익계산서·고객지표 자료를 보고 해당 지점 탭에 월별 값으로 추가해주세요)</div>`;
          return;
        }
        const r = pearsonCorr(paired.map(p => p.x), paired.map(p => p.y));
        resultWrap.innerHTML = renderCorrResult(branch, metricA, metricB, paired, r);
      } catch (err) {
        resultWrap.innerHTML = `<div class="empty-state">분석 중 오류: ${escapeHtml(err.message)}</div>`;
      }
    };

    // ---------- 지표별 전체 지점 비교 실행 ----------
    document.getElementById("metricAllCompareBtn").onclick = async () => {
      const resultWrap = document.getElementById("metricResultWrap");
      const metricName = document.getElementById("allMetricSelect").value;
      const year = document.getElementById("allYearSelect").value;
      const monthsSel = [...document.querySelectorAll(".allMonthChk:checked")].map(el => el.value);
      if (!monthsSel.length) { resultWrap.innerHTML = `<div class="empty-state">월을 최소 1개 선택해주세요.</div>`; return; }
      if (monthsSel.length > 3) { resultWrap.innerHTML = `<div class="empty-state">월은 최대 3개까지 고를 수 있어요.</div>`; return; }
      const mode = document.querySelector('input[name="metricAllAggMode"]:checked').value;

      resultWrap.innerHTML = `<div class="empty-state">불러오는 중...</div>`;
      try {
        const branchTabs = tabNames.filter(t => t !== "셀프팀");
        const parsedByBranch = {};
        await Promise.all(branchTabs.map(async t => { parsedByBranch[t] = await getParsedTab(spreadsheetId, t); }));
        const results = branchTabs.map(t => ({ branch: t, value: aggregateMetric(parsedByBranch[t], metricName, year, monthsSel, mode) }))
          .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
        // 음수가 있을 수 있는 지표(당기순이익, 수익율 등)를 위해 0을 기준으로 양쪽으로 뻗는 막대로 그립니다.
        const maxPos = Math.max(0, ...results.map(r => r.value ?? 0));
        const maxNegAbs = Math.max(0, ...results.map(r => r.value !== null ? Math.max(0, -r.value) : 0));
        const totalRange = Math.max(1, maxPos + maxNegAbs);
        const zeroPct = (maxNegAbs / totalRange) * 100;
        const periodLabel = `${year} · ${monthsSel.join("·")} (${mode === "sum" ? "합계" : "평균"})`;
        resultWrap.innerHTML = `<p style="font-size:12.5px;color:var(--text-muted);margin:0 0 12px;"><strong>${escapeHtml(metricName)}</strong> · ${escapeHtml(periodLabel)}</p>
          <table><thead><tr><th>지점</th><th>값</th><th style="width:40%;"></th></tr></thead><tbody>
          ${results.map(r => {
            const barColor = matchLocationColor(r.branch) || "var(--blue-deep)";
            let barInner = "";
            if (r.value !== null) {
              const widthPct = Math.max(1, (Math.abs(r.value) / totalRange) * 100);
              const leftPct = r.value >= 0 ? zeroPct : zeroPct - widthPct;
              barInner = `<div style="position:absolute;top:0;bottom:0;left:${leftPct}%;width:${widthPct}%;background:${barColor};border-radius:3px;"></div>`;
            }
            const zeroLine = (zeroPct > 0.5 && zeroPct < 99.5)
              ? `<div style="position:absolute;top:0;bottom:0;left:${zeroPct}%;width:1px;background:#AEC2A0;"></div>` : "";
            return `<tr>
              <td style="font-weight:700;">${escapeHtml(r.branch)}</td>
              <td class="mono" style="font-weight:700;">${fmtMetricNum(r.value)}</td>
              <td><div style="position:relative;background:#EAF3E3;border-radius:6px;height:16px;overflow:hidden;">${zeroLine}${barInner}</div></td>
            </tr>`;
          }).join("")}
        </tbody></table>`;
      } catch (err) {
        resultWrap.innerHTML = `<div class="empty-state">비교 중 오류: ${escapeHtml(err.message)}</div>`;
      }
    };

    // ---------- YoY 실행 ----------
    document.getElementById("yoyRunBtn").onclick = async () => {
      const resultWrap = document.getElementById("metricResultWrap");
      const branch = document.getElementById("yoyBranch").value;
      const year = document.getElementById("yoyYear").value;
      const unitMode = document.querySelector('input[name="yoyUnitMode"]:checked').value; // "month" 또는 "season"
      const month = document.getElementById("yoyMonth").value;
      const seasonDef = SEASON_DEFS.find(s => s.n === parseInt(document.getElementById("yoySeason").value, 10));
      const seasonAggMode = document.querySelector('input[name="yoySeasonAggMode"]:checked')?.value || "avg";
      const periodLabel = unitMode === "season" ? seasonDef.label : month;
      const yearsMode = document.querySelector('input[name="yoyYearsMode"]:checked').value; // "2" 또는 "3"
      const prevYear = prevYearLabel(year);
      resultWrap.innerHTML = `<div class="empty-state">불러오는 중...</div>`;
      try {
        const parsed = await getParsedTab(spreadsheetId, branch);
        if (!parsed.years.includes(prevYear)) {
          resultWrap.innerHTML = `<div class="empty-state">${escapeHtml(prevYear || "작년")} 데이터가 시트에 없어서 비교할 수 없어요.</div>`;
          return;
        }
        // 3개년을 골랐어도, 재작년(2년 전) 데이터가 시트에 없으면 2개년 비교로 자동으로 낮춰서 보여줍니다.
        let yearLabels = [prevYear, year];
        let fallbackNote = "";
        if (yearsMode === "3") {
          const prevYear2 = prevYearLabel(prevYear);
          if (prevYear2 && parsed.years.includes(prevYear2)) {
            yearLabels = [prevYear2, prevYear, year];
          } else {
            fallbackNote = `<p style="font-size:11.5px;color:var(--text-muted);margin:0 0 10px;">${escapeHtml(prevYear2 || "재작년")} 데이터가 시트에 없어서 2개년만 표시했어요.</p>`;
          }
        }
        const rows = parsed.metricOrder.map(name => {
          const values = yearLabels.map(y => unitMode === "season"
            ? aggregateSeasonMetric(parsed, name, y, seasonDef, seasonAggMode)
            : aggregateMetric(parsed, name, y, [month], "avg"));
          const first = values[0], last = values[values.length - 1];
          const diff = (first !== null && last !== null) ? last - first : null;
          const pct = (diff !== null && first) ? (diff / Math.abs(first)) * 100 : null;
          return { name, values: values.map(fmtMetricNum), diff, pct };
        });
        resultWrap.innerHTML = `<p style="font-size:12.5px;color:var(--text-muted);margin:0 0 12px;"><strong>${escapeHtml(branch)}</strong> · ${escapeHtml(periodLabel)} 기준${unitMode === "season" ? `(${seasonAggMode === "sum" ? "3개월 합계" : "3개월 평균"})` : ""}</p>` +
          fallbackNote + renderYoyDiffTable(yearLabels, rows);
      } catch (err) {
        resultWrap.innerHTML = `<div class="empty-state">비교 중 오류: ${escapeHtml(err.message)}</div>`;
      }
    };

    // ---------- 순위 계산 실행 (신호등 점수표 기준) ----------
    let rubricCache = null;
    document.getElementById("rankRunBtn").onclick = async () => {
      const resultWrap = document.getElementById("metricResultWrap");
      const year = document.getElementById("rankYear").value;
      const monthsSel = [...document.querySelectorAll(".rankMonthChk:checked")].map(el => el.value);
      const mode = document.querySelector('input[name="rankAggMode"]:checked').value;
      const selectedMetrics = [...document.querySelectorAll(".rankMetricChk:checked")].map(el => el.value);
      if (!monthsSel.length) { resultWrap.innerHTML = `<div class="empty-state">월을 최소 1개 선택해주세요.</div>`; return; }
      if (!selectedMetrics.length) { resultWrap.innerHTML = `<div class="empty-state">순위에 반영할 지표를 최소 1개 체크해주세요.</div>`; return; }

      resultWrap.innerHTML = `<div class="empty-state">계산 중...</div>`;
      try {
        if (!rubricCache) {
          const rubricRows = (sheetData && sheetData["신호등"]) || [];
          rubricCache = parseRubricSheet(rubricRows);
        }
        const parsedByBranch = {};
        const branches = tabNamesG.filter(t => t !== "셀프팀");
        await Promise.all(branches.map(async t => { parsedByBranch[t] = await getParsedTab(spreadsheetId, t); }));

        const scores = {};
        branches.forEach(b => { scores[b] = { total: 0, totalWeight: 0, detail: [] }; });

        selectedMetrics.forEach(m => {
          const weight = parseFloat(document.querySelector(`.rankMetricWeight[data-metric="${CSS.escape(m)}"]`).value) || 0;
          if (weight <= 0) return;
          const rubricLabel = RUBRIC_METRIC_MAP[m];
          const rubricEntry = rubricLabel ? rubricCache[rubricLabel] : null;
          branches.forEach(b => {
            const raw = aggregateMetric(parsedByBranch[b], m, year, monthsSel, mode);
            const thresholds = getThresholdsFor(rubricEntry, b);
            const grade = gradeForValue(thresholds, raw);
            if (grade === null) return; // 점수표 기준이 없거나 값이 없으면 이 지표는 이 지점 점수에서 제외
            const points = GRADE_POINTS[grade];
            scores[b].total += points * weight;
            scores[b].totalWeight += weight;
            scores[b].detail.push(`${m} ${grade}(${points}점)`);
          });
        });

        const ranked = branches.map(b => ({
          branch: b,
          score: scores[b].totalWeight ? (scores[b].total / scores[b].totalWeight) * 20 : null, // 5점 만점 -> 100점 만점
          detail: scores[b].detail
        })).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

        resultWrap.innerHTML = `<table><thead><tr><th>순위</th><th>지점</th><th>종합 점수</th><th>세부</th></tr></thead><tbody>
          ${ranked.map((r, i) => `<tr>
            <td class="mono" style="font-weight:800;">${i + 1}</td>
            <td style="font-weight:700;">${escapeHtml(r.branch)}</td>
            <td class="mono" style="font-weight:800;color:var(--blue-deep);">${r.score !== null ? r.score.toFixed(1) : "-"}</td>
            <td style="font-size:11.5px;color:var(--text-muted);">${r.detail.map(escapeHtml).join(" · ") || "채점 가능한 지표 없음"}</td>
          </tr>`).join("")}
        </tbody></table>
        <p style="font-size:11px;color:var(--text-muted);margin-top:10px;">"신호등" 탭의 점수표(S=5점·A=4점·B+=3점·B-=2점·C=1점·F=0점) 기준으로 채점한 뒤, 가중치를 곱해 평균내고 100점 만점으로 환산한 값이에요. "셀프팀"(본사 합계) 탭은 순위 비교에서 제외했어요.</p>`;
      } catch (err) {
        resultWrap.innerHTML = `<div class="empty-state">계산 중 오류: ${escapeHtml(err.message)}</div>`;
      }
    };

    // ---------- 이상치 탐지 실행 ----------
    document.getElementById("anomalyRunBtn").onclick = async () => {
      const resultWrap = document.getElementById("metricResultWrap");
      const branchSel = document.getElementById("anomalyBranch").value;
      const metricName = document.getElementById("anomalyMetric").value;
      const threshold = parseFloat(document.getElementById("anomalySensitivity").value);
      const targetBranches = branchSel === "__all__" ? tabNamesG : [branchSel];

      resultWrap.innerHTML = `<div class="empty-state">찾는 중...</div>`;
      try {
        const allFlags = [];
        for (const b of targetBranches) {
          const parsed = await getParsedTab(spreadsheetId, b);
          const timeline = buildTimeline(parsed, metricName);
          const vals = timeline.map(p => p.value).filter(v => v !== null);
          if (vals.length < 4) continue;
          const m = meanOf(vals);
          const sd = stddevOf(vals);
          if (!sd) continue;
          timeline.forEach(p => {
            if (p.value === null) return;
            const z = (p.value - m) / sd;
            if (Math.abs(z) >= threshold) allFlags.push({ branch: b, label: p.label, value: p.value, z, mean: m });
          });
        }
        if (!allFlags.length) { resultWrap.innerHTML = `<div class="empty-state">선택한 기준으로는 눈에 띄는 이상치가 없어요.</div>`; return; }
        allFlags.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
        resultWrap.innerHTML = `<table><thead><tr><th>지점</th><th>시점</th><th>값</th><th>평균</th><th>편차</th></tr></thead><tbody>
          ${allFlags.map(f => {
            const tone = f.z > 0 ? "#E03C3C" : "#2979FF";
            return `<tr>
              <td style="font-weight:700;">${escapeHtml(f.branch)}</td>
              <td>${escapeHtml(f.label)}</td>
              <td class="mono" style="font-weight:700;color:${tone};">${fmtMetricNum(f.value)}</td>
              <td class="mono" style="color:var(--text-muted);">${fmtMetricNum(f.mean)}</td>
              <td class="mono" style="font-weight:700;color:${tone};">${f.z > 0 ? "+" : ""}${f.z.toFixed(2)}σ</td>
            </tr>`;
          }).join("")}
        </tbody></table>
        <p style="font-size:11px;color:var(--text-muted);margin-top:10px;">편차(σ)는 그 지표의 전체 기간 평균에서 표준편차 몇 배만큼 벗어났는지를 뜻해요. 파란색은 평균보다 높게, 빨간색은 낮게 튄 경우예요.</p>`;
      } catch (err) {
        resultWrap.innerHTML = `<div class="empty-state">탐지 중 오류: ${escapeHtml(err.message)}</div>`;
      }
    };
  }

  function renderDiffTable(headers, rows) {
    return `<table><thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>
      ${rows.map(r => {
        const [name, valAtext, valBtext, diff, pct] = r;
        const up = diff !== null && diff > 0, down = diff !== null && diff < 0;
        const arrow = up ? "▲" : down ? "▼" : "-";
        const tone = up ? "#E03C3C" : down ? "#2979FF" : "var(--text-muted)";
        return `<tr>
          <td style="font-weight:700;">${escapeHtml(name)}</td>
          <td>${valAtext}</td>
          <td>${valBtext}</td>
          <td class="mono" style="color:${tone};font-weight:700;">${diff !== null ? `${arrow} ${fmtMetricDiff(name, diff)}` : "-"}</td>
          <td class="mono" style="color:${tone};font-weight:700;">${pct !== null ? `${arrow} ${Math.abs(pct).toFixed(1)}%` : "-"}</td>
        </tr>`;
      }).join("")}
    </tbody></table>`;
  }

  // YoY 비교용: 연도가 2개(전년 대비)든 3개(3개년)든 그대로 열을 늘려서 보여주고,
  // 증감·증감율은 맨 처음 연도 대비 맨 마지막(올해) 연도 기준으로 계산합니다.
  function renderYoyDiffTable(yearLabels, rows) {
    const headers = ["지표", ...yearLabels, "증감", "증감율"];
    return `<table><thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>
      ${rows.map(r => {
        const up = r.diff !== null && r.diff > 0, down = r.diff !== null && r.diff < 0;
        const arrow = up ? "▲" : down ? "▼" : "-";
        const tone = up ? "#E03C3C" : down ? "#2979FF" : "var(--text-muted)";
        return `<tr>
          <td style="font-weight:700;">${escapeHtml(r.name)}</td>
          ${r.values.map(v => `<td>${v}</td>`).join("")}
          <td class="mono" style="color:${tone};font-weight:700;">${r.diff !== null ? `${arrow} ${fmtMetricDiff(r.name, r.diff)}` : "-"}</td>
          <td class="mono" style="color:${tone};font-weight:700;">${r.pct !== null ? `${arrow} ${Math.abs(r.pct).toFixed(1)}%` : "-"}</td>
        </tr>`;
      }).join("")}
    </tbody></table>`;
  }

  if (!sheetData) {
    const wrap = document.getElementById("metricResultWrap");
    if (wrap) wrap.innerHTML = isLeader ? "" : `<div class="empty-state">아직 팀장이 연결한 파일이 없습니다.</div>`;
    return;
  }

  // "가로형"(연도·지표명·지점) 표에만 있고 실제 지점별 탭은 없는 지점도 지점 목록에 포함시킵니다.
  const allTabNames = [...new Set([...Object.keys(sheetData), ...Object.keys(getWideIndex().byBranch)])];
  // 지표 형식(A열=지표명, B열=연도)이 아닌 탭(예: 코드/참고용 시트)은 지점 목록에서 자동으로 빼드려요.
  const tabNames = [];
  let firstParsed = null;
  allTabNames.forEach(t => {
    const parsed = getParsedTab(null, t);
    if (parsed.years.some(y => /^\d{4}년$/.test(y)) && parsed.metricOrder.length) {
      tabNames.push(t);
      if (!firstParsed) firstParsed = parsed;
    }
  });
  if (!firstParsed) {
    document.getElementById("metricResultWrap").innerHTML = `<div class="empty-state">지표 형식(A열=지표명, B열=연도)에 맞는 탭을 찾지 못했어요. 파일 형식을 확인해주세요.</div>`;
    return;
  }
  await initAllViews(tabNames, firstParsed, null);
}

async function renderOkrFolder(section) {
  const main = document.getElementById("mainContent");
  const thisYear = new Date().getFullYear();
  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <select id="okrYearSelect" style="width:auto;padding:8px 10px;border:1.5px solid var(--border);border-radius:10px;font-family:var(--font-display);font-weight:700;"></select>
        ${canWriteSection(section) ? `<button class="btn small" id="addBtn">+ 새 OKR 등록</button>` : ""}
      </div>
    </div>
    <div class="card" style="overflow-x:auto;"><div id="okrGridWrap">불러오는 중...</div></div>`;

  if (canWriteSection(section)) {
    document.getElementById("addBtn").onclick = () => openOkrModal(section, null);
  }

  const docs = await fetchDocs(section);

  const docYears = docs.map(d => extractSeasonYear(d.season)).filter(Boolean);
  const years = [...new Set([thisYear - 1, thisYear, thisYear + 1, thisYear + 2, ...docYears])].sort((a, b) => b - a);
  const yearSelect = document.getElementById("okrYearSelect");
  yearSelect.innerHTML = years.map(y => `<option value="${y}" ${y === thisYear ? "selected" : ""}>${y}년</option>`).join("");
  yearSelect.onchange = () => renderOkrGridBody(section, docs, parseInt(yearSelect.value, 10));

  renderOkrGridBody(section, docs, thisYear);
}

function renderOkrGridBody(section, docs, year) {
  const wrap = document.getElementById("okrGridWrap");
  // 봄(연분홍) · 여름(하늘빛) · 가을(살구빛) · 겨울(차가운 회청빛) 느낌으로 시즌 배경색을 구분합니다.
  const SEASON_BG = ["#FCEEF3", "#E5F6FA", "#FBF0DE", "#EAEEF4"];
  const colStyle = (idx) => `background:${SEASON_BG[idx % SEASON_BG.length]};border-left:2px solid var(--border);`;

  const columns = SEASON_DEFS.map(sd => {
    const label = seasonLabel(year, sd);
    const matches = docs.filter(d => d.season === label).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    return { label, sd, doc: matches[0] || null };
  });

  let html = `<table style="min-width:1200px;width:100%;border-collapse:collapse;table-layout:fixed;">
    <colgroup><col style="width:100px;">${columns.map(() => `<col>`).join("")}</colgroup>
    <thead><tr>
    <th style="border-right:2px solid var(--border);padding-left:6px;padding-right:6px;">구분</th>
    ${columns.map((c, idx) => `<th style="${colStyle(idx)}word-break:break-word;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
        <span style="font-size:20px;font-weight:800;color:var(--text-main);text-transform:none;letter-spacing:normal;">${c.sd.label}</span>
        ${c.doc
          ? (canEditDoc(section, c.doc) ? `<span style="white-space:nowrap;"><button class="icon-btn" data-edit-okr="${c.doc.id}">수정</button><button class="icon-btn danger" data-del-okr="${c.doc.id}">삭제</button></span>` : "")
          : (canWriteSection(section) ? `<button class="icon-btn" data-new-okr="${escapeHtml(c.label)}">+ 등록</button>` : "")}
      </div>
    </th>`).join("")}
  </tr></thead><tbody>
    <tr><td style="font-weight:700;border-right:2px solid var(--border);padding:10px 6px;word-break:keep-all;font-size:16px;">Objective</td>
      ${columns.map((c, idx) => `<td style="${colStyle(idx)}word-break:break-word;font-size:16px;line-height:1.5;">${c.doc && !richTextIsEmpty(c.doc.objective) ? c.doc.objective : `<span style="color:var(--text-muted);">-</span>`}</td>`).join("")}
    </tr>
    ${[0, 1, 2].map(i => `<tr><td style="font-weight:700;vertical-align:top;border-right:2px solid var(--border);padding:10px 6px;word-break:keep-all;font-size:16px;">KR${i + 1}</td>
      ${columns.map((c, idx) => {
        const kr = c.doc && (c.doc.krs || [])[i];
        if (!kr || !kr.title) return `<td style="${colStyle(idx)}word-break:break-word;"><span style="color:var(--text-muted);">-</span></td>`;
        const ach = krAchievement(kr);
        const kts = normalizeKts(kr.kts).filter(kt => !richTextIsEmpty(kt.text));
        return `<td style="${colStyle(idx)}word-break:break-word;">
          <div style="font-size:17px;font-weight:700;margin-bottom:6px;line-height:1.4;">${escapeHtml(kr.title)}</div>
          <div style="background:#FFFFFFAA;border-radius:6px;height:8px;margin:6px 0;overflow:hidden;"><div style="background:var(--green-bright);height:100%;width:${ach}%;"></div></div>
          <div class="mono" style="font-size:16px;color:var(--green-deep);font-weight:700;">${ach}%</div>
          ${kts.length ? `<ul style="margin:6px 0 0 18px;font-size:15px;line-height:1.6;">${kts.map(kt => `<li>${kt.text} <span class="mono" style="color:var(--text-muted);">(${kt.score || 0}점)</span></li>`).join("")}</ul>` : ""}
        </td>`;
      }).join("")}
    </tr>`).join("")}
    <tr><td style="font-weight:700;border-right:2px solid var(--border);padding:10px 6px;word-break:keep-all;font-size:16px;">종합 달성율</td>
      ${columns.map((c, idx) => `<td class="mono" style="font-weight:800;color:var(--blue-deep);font-size:17px;${colStyle(idx)}">${c.doc ? overallAchievement(c.doc.krs || []) + "%" : "-"}</td>`).join("")}
    </tr>
  </tbody></table>`;
  wrap.innerHTML = html;

  wrap.querySelectorAll("[data-edit-okr]").forEach(btn => {
    btn.onclick = () => openOkrModal(section, docs.find(d => d.id === btn.dataset.editOkr));
  });
  wrap.querySelectorAll("[data-del-okr]").forEach(btn => {
    btn.onclick = async () => {
      if (!confirm("정말 삭제하시겠습니까?")) return;
      await deleteDoc(doc(db, "folderEntries", btn.dataset.delOkr));
      showToast("삭제되었습니다.");
      renderSection(section.key);
    };
  });
  wrap.querySelectorAll("[data-new-okr]").forEach(btn => {
    btn.onclick = () => openOkrModal(section, null, btn.dataset.newOkr);
  });
}

function krBlockHtml(i, kr) {
  const k = kr || { title: "", kts: [] };
  const kts = normalizeKts(k.kts);
  return `<div class="card" style="background:#FBFEFA;margin-bottom:12px;padding:16px;">
    <h2 style="font-size:14px;margin:0 0 12px;">Key Result ${i + 1}</h2>
    <div class="field"><label>KR${i + 1} 내용 (정량적 목표)</label><input type="text" id="krTitle_${i}" value="${escapeHtml(k.title || "")}"></div>
    <div class="field"><label>Key Task (최대 3개)</label>
      <p style="font-size:11px;color:var(--text-muted);margin:0 0 8px;">KT마다 1~5점으로 점수를 매기면, 평균을 100점 만점으로 환산해서 이 KR의 달성율이 자동 계산돼요. 도구모음으로 글자 굵기·색·크기도 바꿀 수 있어요.</p>
      ${[0, 1, 2].map(j => `<div style="display:flex;gap:8px;margin-bottom:12px;align-items:flex-start;">
        <div style="flex:1;">
          ${richtextToolbarHtml(`kt_${i}_${j}`)}
          <div class="richtext-edit has-toolbar kt-edit" id="kt_${i}_${j}" contenteditable="true">${sanitizeRichHtml(kts[j] ? kts[j].text || "" : "")}</div>
        </div>
        <select id="ktScore_${i}_${j}" style="width:90px;">
          <option value="">점수</option>
          ${[1, 2, 3, 4, 5].map(v => `<option value="${v}" ${kts[j] && Number(kts[j].score) === v ? "selected" : ""}>${v}점</option>`).join("")}
        </select>
      </div>`).join("")}
    </div>
    <p style="font-size:12px;color:var(--text-muted);margin:0;">이 KR 예상 달성율: <span id="krAchPreview_${i}" class="mono" style="font-weight:700;">${krAchievement(k)}%</span></p>
  </div>`;
}

function openOkrModal(section, existing, prefillSeason) {
  const root = document.getElementById("modalRoot");
  const seasons = seasonOptions();
  const krs = (existing && existing.krs) || [{}, {}, {}];
  const needsBranch = section.visibility === "branch";
  const selectedSeason = (existing && existing.season) || prefillSeason || "";
  const seasonOpts = seasons.includes(selectedSeason) || !selectedSeason ? seasons : [selectedSeason, ...seasons];

  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal" style="max-width:560px;">
      <h3>${existing ? "수정" : "새 OKR 등록"} · ${section.label}</h3>
      <form id="okrForm">
        <div class="field"><label>시즌</label>
          <select id="okrSeason">${seasonOpts.map(s => `<option value="${s}" ${selectedSeason === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        </div>
        ${needsBranch ? `<div class="field"><label>지점</label>${fieldInput({ key: "branchId", type: "branchSelect" }, existing ? existing.branchId : "")}</div>` : ""}
        <div class="field"><label>Objective (목적 · 정성적 서술)</label>
          ${richtextToolbarHtml("okrObjective")}
          <div class="richtext-edit has-toolbar" id="okrObjective" contenteditable="true" style="min-height:70px;">${sanitizeRichHtml((existing && existing.objective) || "")}</div>
        </div>
        ${[0, 1, 2].map(i => krBlockHtml(i, krs[i])).join("")}
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn" id="saveBtn">저장</button>
        </div>
      </form>
    </div></div>`;

  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });

  // Objective와 KT는 여러 줄 입력칸이라 엔터를 누르면 그냥 줄바꿈이 되게 두고,
  // 한 줄짜리 칸(시즌/지점/KR 제목/KT 점수)에서만 엔터로 다음 칸으로 넘어가게 합니다.
  const enterOrder = ["okrSeason"];
  if (needsBranch) enterOrder.push("f_branchId");
  [0, 1, 2].forEach(i => {
    enterOrder.push(`krTitle_${i}`);
    [0, 1, 2].forEach(j => { enterOrder.push(`ktScore_${i}_${j}`); });
  });
  enterOrder.forEach((id, idx) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const nextEl = document.getElementById(enterOrder[idx + 1]);
      if (nextEl) { nextEl.focus(); if (nextEl.select) nextEl.select(); }
      else { document.getElementById("saveBtn").click(); }
    });
  });

  // KT 텍스트/점수를 바꿀 때마다 예상 달성율을 바로 다시 계산해서 보여줍니다.
  [0, 1, 2].forEach(i => {
    const updatePreview = () => {
      const kr = {
        kts: [0, 1, 2].map(j => ({
          text: document.getElementById(`kt_${i}_${j}`).innerHTML,
          score: document.getElementById(`ktScore_${i}_${j}`).value
        }))
      };
      const el = document.getElementById(`krAchPreview_${i}`);
      if (el) el.textContent = krAchievement(kr) + "%";
    };
    [0, 1, 2].forEach(j => {
      document.getElementById(`kt_${i}_${j}`).addEventListener("input", updatePreview);
      document.getElementById(`ktScore_${i}_${j}`).addEventListener("change", updatePreview);
    });
  });

  // Objective와 KT 입력칸의 글자 굵기·색·크기 도구모음을 연결합니다.
  wireRichtextToolbarFor(document.getElementById("okrObjective"), document.querySelector('.rt-toolbar[data-for="okrObjective"]'));
  [0, 1, 2].forEach(i => {
    [0, 1, 2].forEach(j => {
      wireRichtextToolbarFor(document.getElementById(`kt_${i}_${j}`), document.querySelector(`.rt-toolbar[data-for="kt_${i}_${j}"]`));
    });
  });

  document.getElementById("okrForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("saveBtn");
    saveBtn.disabled = true;
    saveBtn.textContent = "저장 중...";
    try {
      const season = document.getElementById("okrSeason").value;
      const objective = sanitizeRichHtml(document.getElementById("okrObjective").innerHTML);
      const krsData = [0, 1, 2].map(i => ({
        title: document.getElementById(`krTitle_${i}`).value.trim(),
        kts: [0, 1, 2].map(j => ({
          text: sanitizeRichHtml(document.getElementById(`kt_${i}_${j}`).innerHTML),
          score: parseInt(document.getElementById(`ktScore_${i}_${j}`).value, 10) || 0
        }))
      }));
      const data = {
        folderId: section.folderId, season, objective, krs: krsData,
        updatedAt: new Date().toISOString(), updatedBy: state.profile.name
      };
      if (needsBranch) {
        const branchEl = document.getElementById("f_branchId");
        const branchId = branchEl ? branchEl.value : "";
        data.branchId = branchId;
        if (state.profile.role !== "leader") {
          data.branchName = state.profile.branchName;
        } else {
          const b = state.branches.find(x => x.id === branchId);
          data.branchName = b ? b.name : "";
        }
      }
      if (existing) {
        await updateDoc(doc(db, "folderEntries", existing.id), data);
      } else {
        data.createdAt = new Date().toISOString();
        data.createdBy = state.profile.name;
        await addDoc(collection(db, "folderEntries"), data);
      }
      root.innerHTML = "";
      showToast("저장되었습니다.");
      renderSection(section.key);
    } catch (err) {
      alert("저장 중 오류: " + err.message);
      saveBtn.disabled = false;
      saveBtn.textContent = "저장";
    }
  });
}

/* ===================== 등록/수정 모달 ===================== */
function richtextToolbarHtml(key) {
  const colors = ["#22301A", "#E03C3C", "#2979FF", "#00C853", "#F5A623", "#8E1E5C"];
  return `<div class="rt-toolbar" data-for="${key}">
    <button type="button" class="rt-btn" data-cmd="bold" title="굵게"><b>B</b></button>
    <span class="rt-sep"></span>
    <button type="button" class="rt-btn rt-size" data-size="rt-small" title="작게">S</button>
    <button type="button" class="rt-btn rt-size" data-size="" title="보통">M</button>
    <button type="button" class="rt-btn rt-size" data-size="rt-large" title="크게">L</button>
    <span class="rt-sep"></span>
    ${colors.map(c => `<button type="button" class="rt-btn rt-color" data-color="${c}" style="background:${c};" title="글자색"></button>`).join("")}
    <span class="rt-sep"></span>
    <button type="button" class="rt-btn" data-cmd="removeFormat" title="서식 지우기" style="width:auto;padding:0 8px;font-size:11px;">지우기</button>
  </div>`;
}
function wrapSelectionWithClass(editEl, className) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  if (!editEl.contains(range.commonAncestorContainer)) return;
  const span = document.createElement("span");
  if (className) span.className = className;
  const finish = () => {
    // 이미 크기가 지정된 글자를 다시 선택해서 새 크기를 적용하면, 안쪽에 예전 크기 클래스가 그대로 남아있어서
    // 화면엔 예전 크기가 계속 이겨버리는 문제가 있었어요. 새로 감싼 범위 안의 예전 크기 지정은 지워줍니다.
    span.querySelectorAll(".rt-small, .rt-large").forEach(el => { el.classList.remove("rt-small", "rt-large"); });
  };
  try {
    range.surroundContents(span);
    finish();
  } catch (err) {
    try {
      const frag = range.extractContents();
      span.appendChild(frag);
      range.insertNode(span);
      finish();
    } catch (err2) { /* 선택 영역이 복잡하면 그냥 포기합니다 */ }
  }
}
function wrapSelectionWithStyle(editEl, styleText) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  if (!editEl.contains(range.commonAncestorContainer)) return;
  const span = document.createElement("span");
  span.setAttribute("style", styleText);
  const propName = styleText.split(":")[0].trim();
  const finish = () => {
    // 이미 색이나 굵기가 지정된 글자를 다시 선택해서 새로 적용하면, 안쪽에 예전 지정이 남아있어서
    // 화면엔 예전 값이 계속 이겨버리는 문제가 있었어요. 새로 감싼 범위 안의 같은 속성은 지워줍니다.
    span.querySelectorAll("[style]").forEach(el => {
      el.style.removeProperty(propName);
      if (!el.getAttribute("style").trim()) el.removeAttribute("style");
    });
  };
  try {
    range.surroundContents(span);
    finish();
  } catch (err) {
    try {
      const frag = range.extractContents();
      span.appendChild(frag);
      range.insertNode(span);
      finish();
    } catch (err2) { /* 선택 영역이 복잡하면 그냥 포기합니다 */ }
  }
}
function clearSelectionFormatting(editEl) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  if (!editEl.contains(range.commonAncestorContainer)) return;
  const text = range.toString();
  range.deleteContents();
  range.insertNode(document.createTextNode(text));
}
// 폼이 그려진 뒤, richtext 필드마다 도구모음 버튼에 실제 동작을 연결합니다.
function positionToolbarFloating(toolbar, rect) {
  if (!toolbar.dataset.staticTop) {
    // 원래 자리(에디터 바로 위)로 되돌릴 수 있도록 처음 한 번만 기억해둡니다.
    toolbar.dataset.staticTop = "1";
  }
  const top = Math.max(8, rect.top - toolbar.offsetHeight - 8);
  const left = Math.min(
    Math.max(8, rect.left + rect.width / 2 - toolbar.offsetWidth / 2),
    window.innerWidth - toolbar.offsetWidth - 8
  );
  toolbar.style.position = "fixed";
  toolbar.style.top = top + "px";
  toolbar.style.left = left + "px";
  toolbar.style.zIndex = "200";
  toolbar.classList.add("rt-toolbar-floating");
}
function resetToolbarPosition(toolbar) {
  toolbar.style.position = "";
  toolbar.style.top = "";
  toolbar.style.left = "";
  toolbar.style.zIndex = "";
  toolbar.classList.remove("rt-toolbar-floating");
}
function wireRichtextToolbarFor(editEl, toolbar) {
  if (!editEl || !toolbar) return;
  let savedRange = null;
  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editEl.contains(sel.anchorNode)) {
      savedRange = sel.getRangeAt(0).cloneRange();
    }
  };
  // 글자를 드래그해서 선택하면, 도구모음이 선택 영역 바로 위로 떠서 따라옵니다 (스크롤해서 위로 안 올라가도 돼요).
  const updateFloatingToolbar = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed && editEl.contains(sel.anchorNode) && editEl.contains(sel.focusNode)) {
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) { positionToolbarFloating(toolbar, rect); return; }
    }
    resetToolbarPosition(toolbar);
  };
  editEl.addEventListener("keyup", () => { saveSelection(); updateFloatingToolbar(); });
  editEl.addEventListener("mouseup", () => { saveSelection(); updateFloatingToolbar(); });
  // 붙여넣기(Ctrl+V)는 직접 처리합니다. 복사한 프로그램이 서식 있는 내용(text/html)을 주면 그대로 살리고,
  // 글자만(text/plain) 온 경우엔 그 글자 자체가 "<span>..." 같은 HTML 태그 글자면 서식으로 되살리고,
  // 진짜 순수한 글자면 줄바꿈만 살려서 넣습니다. (이렇게 하지 않으면 태그 글자가 화면에 그대로 보이는 문제가 생겼습니다.)
  editEl.addEventListener("paste", (e) => {
    e.preventDefault();
    const html = e.clipboardData ? e.clipboardData.getData("text/html") : "";
    const text = e.clipboardData ? e.clipboardData.getData("text/plain") : "";
    let toInsert;
    if (html && html.trim()) {
      toInsert = sanitizeRichHtml(html);
    } else if (looksLikeRawHtmlText(text)) {
      toInsert = sanitizeRichHtml(text);
    } else {
      toInsert = escapeHtml(text || "").replace(/\r\n|\r|\n/g, "<br>");
    }
    document.execCommand("insertHTML", false, toInsert);
  });
  document.addEventListener("mousedown", (e) => {
    if (e.target !== editEl && !editEl.contains(e.target) && e.target !== toolbar && !toolbar.contains(e.target)) {
      resetToolbarPosition(toolbar);
    }
  });
  toolbar.querySelectorAll(".rt-btn").forEach(btn => {
    // mousedown에서 기본 동작을 막아야 버튼을 눌러도 에디터의 선택 영역이 풀리지 않습니다.
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", () => {
      editEl.focus();
      if (savedRange) {
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(savedRange);
      }
      // 브라우저마다 다르게 동작하고(예: <font> 태그) 저장 시 사라져버리는 execCommand 대신,
      // 항상 style 속성이 붙은 <span>으로 직접 감싸서 어디서나 똑같이 저장·표시되게 합니다.
      if (btn.dataset.cmd === "bold") {
        wrapSelectionWithStyle(editEl, "font-weight:700");
      } else if (btn.dataset.cmd === "removeFormat") {
        clearSelectionFormatting(editEl);
      } else if (btn.dataset.color) {
        wrapSelectionWithStyle(editEl, `color:${btn.dataset.color}`);
      } else if (btn.classList.contains("rt-size")) {
        wrapSelectionWithClass(editEl, btn.dataset.size);
      }
      saveSelection();
      resetToolbarPosition(toolbar);
    });
  });
}
function wireRichtextToolbars(formFields) {
  formFields.filter(f => f.type === "richtext").forEach(f => {
    wireRichtextToolbarFor(document.getElementById(`f_${f.key}`), document.querySelector(`.rt-toolbar[data-for="${f.key}"]`));
  });
}
function richTextIsEmpty(html) {
  return !String(html || "").replace(/<[^>]*>/g, "").trim();
}
const RICHTEXT_ALLOWED_TAGS = new Set([
  "P","BR","STRONG","B","EM","I","U","UL","OL","LI","TABLE","THEAD","TBODY","TR","TD","TH",
  "SPAN","DIV","A","H1","H2","H3","H4","BLOCKQUOTE","CODE","PRE","HR"
]);
const RICHTEXT_ALLOWED_ATTRS = new Set(["style","href","target","colspan","rowspan","class"]);
const RICHTEXT_ALLOWED_CLASSES = new Set(["rt-small","rt-large"]);

// 다른 프로그램(Tiro 등)에서 복사한 내용이 "붙여넣기"로 잘못 들어오면, 실제 서식이 아니라
// <span>이런 태그 글자</span> 자체가 화면에 그대로 보이는 문서가 저장될 때가 있습니다.
// 그런 문서를 다시 열었을 때 자동으로 알아채서 진짜 서식으로 되살립니다.
function looksLikeRawHtmlText(str) {
  const s = (str || "").trim();
  if (s.length < 5 || !s.includes("<")) return false;
  return /<\/?(span|p|div|strong|b|i|em|u|ul|ol|li|table|thead|tbody|tr|td|th|br|hr|a|h[1-4]|blockquote|code|pre)\b[^>]*>/i.test(s);
}
function repairIfRawHtmlText(rawHtml) {
  let current = rawHtml;
  for (let i = 0; i < 2; i++) {
    const probe = new DOMParser().parseFromString(current, "text/html");
    const hasElementChild = [...probe.body.childNodes].some(n => n.nodeType === 1);
    const bodyText = probe.body.textContent || "";
    if (!hasElementChild && looksLikeRawHtmlText(bodyText)) {
      current = bodyText; // 이 글자 자체를 HTML로 다시 취급해서 다음 루프(또는 아래 정상 처리)에서 파싱합니다.
    } else {
      break;
    }
  }
  return current;
}
function sanitizeRichHtml(html) {
  const doc = new DOMParser().parseFromString(repairIfRawHtmlText(String(html || "")), "text/html");
  function clean(node) {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === 1) {
        if (!RICHTEXT_ALLOWED_TAGS.has(child.tagName)) {
          while (child.firstChild) node.insertBefore(child.firstChild, child);
          node.removeChild(child);
          return;
        }
        [...child.attributes].forEach(attr => {
          const name = attr.name.toLowerCase();
          if (!RICHTEXT_ALLOWED_ATTRS.has(name)) { child.removeAttribute(attr.name); return; }
          if (name === "href" && !/^https?:/i.test(attr.value)) child.removeAttribute(attr.name);
          if (name === "style" && /expression|javascript:/i.test(attr.value)) child.removeAttribute(attr.name);
          if (name === "class") {
            // 굵기/색/글자크기 도구모음에서 쓰는 클래스만 허용하고, 그 외 붙여넣기로 딸려온 class는 다 지웁니다.
            const kept = attr.value.split(/\s+/).filter(c => RICHTEXT_ALLOWED_CLASSES.has(c));
            if (kept.length) child.setAttribute("class", kept.join(" ")); else child.removeAttribute("class");
          }
        });
        if (child.tagName === "A") child.setAttribute("target", "_blank");
        clean(child);
      } else if (child.nodeType !== 3) {
        node.removeChild(child);
      }
    });
  }
  clean(doc.body);
  return doc.body.innerHTML;
}

function fieldInput(field, value) {
  const v = value ?? "";
  if (field.type === "textarea") {
    return `<textarea id="f_${field.key}" rows="3">${escapeHtml(String(v))}</textarea>`;
  }
  if (field.type === "link") {
    return `<input type="url" id="f_${field.key}" placeholder="https://..." value="${escapeHtml(String(v))}">`;
  }
  if (field.type === "branchSelect") {
    if (state.profile.role !== "leader") {
      // 팀원은 자기 지점으로 고정
      return `<input type="text" value="${escapeHtml(state.profile.branchName)}" disabled>
              <input type="hidden" id="f_${field.key}" value="${state.profile.branchId}">`;
    }
    const opts = state.branches.map(b => `<option value="${b.id}" ${b.id === v ? "selected" : ""}>${escapeHtml(b.name)}</option>`).join("");
    return `<select id="f_${field.key}"><option value="">선택하세요</option>${opts}</select>`;
  }
  if (field.type === "importanceSelect") {
    return `<select id="f_${field.key}">
      <option value="no" ${v === "no" || !v ? "selected" : ""}>일반</option>
      <option value="yes" ${v === "yes" ? "selected" : ""}>중요</option>
    </select>`;
  }
  return `<input type="${field.type}" id="f_${field.key}" value="${escapeHtml(String(v))}">`;
}

function openModal(section, existing, prefill) {
  const root = document.getElementById("modalRoot");
  const imageState = {}; // key -> { urls: [...기존 URL], files: [새로 추가한 File] }

  // "팀장은 전체 / 팀원은 자기 지점만 열람"으로 설정된 메뉴인데 원래 지점 필드가 없다면(팀 회의 일지, 공지사항, 사용자 정의 폴더 등)
  // 등록/수정 폼에 지점 선택 필드를 자동으로 추가합니다.
  const needsBranchField = section.visibility === "branch" && !section.fields.some(f => f.type === "branchSelect");
  const formFields = needsBranchField
    ? [{ key: "branchId", label: "지점", type: "branchSelect" }, ...section.fields]
    : section.fields;

  const fieldsHtml = formFields.map(f => {
    if (f.type === "imageUpload") {
      imageState[f.key] = { urls: [...((existing && existing[f.key]) || [])], files: [] };
      return `<div class="field">
        <label>${f.label}</label>
        <div class="image-thumbs" id="imgthumbs_${f.key}"></div>
        <input type="file" id="imginput_${f.key}" accept="image/*,.pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" multiple>
        <p style="font-size:12px;color:var(--text-muted);margin-top:4px;">이미지, PDF, PPT 파일을 여러 개 한 번에 올릴 수 있어요.</p>
      </div>`;
    }
    if (f.type === "richtext") {
      const initial = sanitizeRichHtml(existing ? existing[f.key] : "");
      const heightStyle = f.tall ? "min-height:480px;" : "";
      return `<div class="field">
        <label>${f.label}</label>
        ${richtextToolbarHtml(f.key)}
        <div class="richtext-edit has-toolbar" id="f_${f.key}" contenteditable="true" style="${heightStyle}">${initial}</div>
        <p style="font-size:11px;color:var(--text-muted);margin-top:4px;">위 도구모음으로 글자 굵기·색·크기를 바꿀 수 있고, Tiro 등에서 복사한 내용을 표까지 그대로 붙여넣기(Ctrl+V) 하실 수 있어요.</p>
      </div>`;
    }
    const currentVal = existing ? existing[f.key] : (prefill && prefill[f.key] !== undefined ? prefill[f.key] : "");
    return `<div class="field"><label>${f.label}</label>${fieldInput(f, currentVal)}</div>`;
  }).join("");

  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal" style="max-width:1440px;">
      <h3>${existing ? "수정" : "새로 등록"} · ${section.label}</h3>
      <form id="entryForm">${fieldsHtml}
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn" id="saveBtn">저장</button>
        </div>
      </form>
    </div></div>`;

  let savedOnce = false;
  document.getElementById("cancelBtn").onclick = () => { root.innerHTML = ""; if (savedOnce) renderSection(section.key); };
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") { root.innerHTML = ""; if (savedOnce) renderSection(section.key); } });

  function renderThumbs(key) {
    const wrap = document.getElementById(`imgthumbs_${key}`);
    if (!wrap) return;
    const st = imageState[key];
    const items = [
      ...st.urls.map((url, i) => ({ type: "url", src: url, i, isImage: isImageFile(url), name: fileNameFromUrl(url) })),
      ...st.files.map((file, i) => ({ type: "file", src: URL.createObjectURL(file), i, isImage: file.type.startsWith("image/"), name: file.name }))
    ];
    wrap.innerHTML = items.length
      ? items.map(it => `<div class="thumb-item">${it.isImage
          ? `<img src="${it.src}">`
          : `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;background:#F4FAEF;border-radius:8px;border:1px solid var(--border);overflow:hidden;padding:2px;"><span style="font-size:20px;">${fileIconFor(it.name)}</span><span style="font-size:8px;color:var(--text-muted);text-align:center;word-break:break-all;line-height:1.1;">${escapeHtml((it.name || "").slice(0, 14))}</span></div>`
        }<button type="button" class="thumb-remove" data-type="${it.type}" data-i="${it.i}">×</button></div>`).join("")
      : `<p style="font-size:12px;color:var(--text-muted);">등록된 파일이 없습니다.</p>`;
    wrap.querySelectorAll(".thumb-remove").forEach(btn => {
      btn.onclick = () => {
        const i = parseInt(btn.dataset.i, 10);
        if (btn.dataset.type === "url") st.urls.splice(i, 1); else st.files.splice(i, 1);
        renderThumbs(key);
      };
    });
  }

  formFields.filter(f => f.type === "imageUpload").forEach(f => {
    renderThumbs(f.key);
    document.getElementById(`imginput_${f.key}`).addEventListener("change", (e) => {
      imageState[f.key].files.push(...Array.from(e.target.files));
      renderThumbs(f.key);
      e.target.value = "";
    });
  });

  wireRichtextToolbars(formFields);

  document.getElementById("entryForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("saveBtn");
    saveBtn.disabled = true;
    saveBtn.textContent = "저장 중...";
    try {
      const data = {};
      for (const f of formFields) {
        if (f.type === "imageUpload") continue;
        const el = document.getElementById(`f_${f.key}`);
        if (f.type === "richtext") {
          data[f.key] = el ? sanitizeRichHtml(el.innerHTML) : "";
        } else {
          data[f.key] = el ? el.value : "";
        }
      }
      for (const f of formFields) {
        if (f.type !== "imageUpload") continue;
        const st = imageState[f.key];
        const uploadedUrls = [];
        for (const file of st.files) {
          const path = `${section.collectionName}/${Date.now()}_${Math.random().toString(36).slice(2)}_${file.name}`;
          const fileRef = ref(storage, path);
          await uploadBytes(fileRef, file);
          uploadedUrls.push(await getDownloadURL(fileRef));
        }
        data[f.key] = [...st.urls, ...uploadedUrls];
        st.urls = data[f.key];
        st.files = [];
        renderThumbs(f.key);
      }
      if (formFields.some(f => f.type === "branchSelect")) {
        if (state.profile.role !== "leader") {
          data.branchId = state.profile.branchId;
          data.branchName = state.profile.branchName;
        } else {
          const b = state.branches.find(x => x.id === data.branchId);
          data.branchName = b ? b.name : "";
        }
      }
      if (section.scope === "custom") {
        data.folderId = section.folderId;
        // 새 게시물은 지금 등록된 것들 중 가장 작은 order보다 더 작은 값을 매겨서,
        // 목록 맨 앞(최신순 맨 위)에 오도록 합니다. (예전엔 Date.now()를 넣어서 반대로 맨 뒤로 가던 버그)
        if (!existing) {
          try {
            const existingDocs = await fetchDocs(section);
            const orders = existingDocs.map(d => d.order).filter(v => typeof v === "number");
            data.order = orders.length ? Math.min(...orders) - 1 : 0;
          } catch (err) {
            data.order = 0;
          }
        }
      }
      // 원장 미팅(이사님 검토)은 "+ 새로 등록"으로 만든 완전히 새 제목의 줄이면 맨 위로 오도록,
      // 현재 등록된 줄들 중 가장 작은 rowOrder보다 더 작은 값을 매겨둡니다. (제목이 이미 있던 줄에 지점만 추가하는 경우는 그대로 둡니다)
      if (!existing && section.key === "directorMeeting") {
        try {
          const existingDocs = await fetchDocs(section);
          const newTitle = (data.title || "").trim() || "(제목 없음)";
          const existingTitles = new Set(existingDocs.map(d => d.title || "(제목 없음)"));
          if (!existingTitles.has(newTitle)) {
            const rowOrderByTitle = {};
            existingDocs.forEach(d => {
              const t = d.title || "(제목 없음)";
              if (d.rowOrder !== undefined && rowOrderByTitle[t] === undefined) rowOrderByTitle[t] = d.rowOrder;
            });
            const defined = Object.values(rowOrderByTitle);
            data.rowOrder = defined.length ? Math.min(...defined) - 1 : 0;
          }
        } catch (err) { /* 순서 계산에 실패해도 저장 자체는 계속 진행합니다 */ }
      }
      data.updatedAt = new Date().toISOString();
      data.updatedBy = state.profile.name;

      if (existing) {
        await updateDoc(doc(db, section.collectionName, existing.id), data);
        Object.assign(existing, data);
      } else {
        data.createdAt = new Date().toISOString();
        data.createdBy = state.profile.name;
        const newRef = await addDoc(collection(db, section.collectionName), data);
        existing = { id: newRef.id, ...data };
        const titleEl = root.querySelector(".modal h3");
        if (titleEl) titleEl.textContent = `수정 · ${section.label}`;
      }
      savedOnce = true;
      showToast("저장되었습니다.");
      saveBtn.disabled = false;
      saveBtn.textContent = "저장";
    } catch (err) {
      alert("저장 중 오류: " + err.message);
      saveBtn.disabled = false;
      saveBtn.textContent = "저장";
    }
  });
}


/* ===================== 관리자 화면 (지점 / 팀원) ===================== */
function renderAllMenuList() {
  const wrap = document.getElementById("allMenuList");
  const allBuiltInRaw = SECTIONS.map((s, i) => ({ ...s, order: s.order ?? i })).map(withOverride).map(s => ({ ...s, isCustom: false }));
  const allFolders = state.customFolders.map(f => ({ ...withOverride(folderToSection(f)), isCustom: true, folderDocId: f.id }));
  const hiddenBuiltIn = allBuiltInRaw.filter(s => s.hidden);
  const allItems = [...allBuiltInRaw.filter(s => !s.hidden), ...allFolders].sort((a, b) => {
    const gi = GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group);
    return gi !== 0 ? gi : (a.order ?? 0) - (b.order ?? 0);
  });

  wrap.innerHTML = `<table><thead><tr><th></th><th>메뉴 이름</th><th>그룹</th><th>색상</th><th></th></tr></thead><tbody>
    ${allItems.map((it, i) => {
      const prevSameGroup = i > 0 && allItems[i - 1].group === it.group;
      const nextSameGroup = i < allItems.length - 1 && allItems[i + 1].group === it.group;
      return `<tr>
      <td style="white-space:nowrap;">
        <button class="icon-btn" data-move="up" data-key="${it.key}" ${prevSameGroup ? "" : "disabled style='opacity:.3;'"}>▲</button>
        <button class="icon-btn" data-move="down" data-key="${it.key}" ${nextSameGroup ? "" : "disabled style='opacity:.3;'"}>▼</button>
      </td>
      <td>${escapeHtml(it.label)}</td>
      <td>${escapeHtml(it.group)}</td>
      <td><span class="dot" style="display:inline-block;background:${COLOR_HEX[it.color]};"></span></td>
      <td class="actions">
        <button class="icon-btn" data-edit-menu="${it.key}">수정</button>
        ${it.isCustom
          ? `<button class="icon-btn danger" data-del-folder="${it.folderDocId}">삭제</button>`
          : `<button class="icon-btn danger" data-hide-menu="${it.key}">삭제</button>`}
      </td>
    </tr>`;
    }).join("")}
  </tbody></table>
  ${hiddenBuiltIn.length ? `
  <div style="margin-top:22px;">
    <p style="font-size:12px;font-weight:700;color:var(--text-muted);margin:0 0 8px;">삭제(숨김)한 기본 메뉴</p>
    <table><tbody>
      ${hiddenBuiltIn.map(it => `<tr>
        <td>${escapeHtml(it.label)}</td>
        <td>${escapeHtml(it.group)}</td>
        <td class="actions"><button class="icon-btn" data-restore-menu="${it.key}">복원</button></td>
      </tr>`).join("")}
    </tbody></table>
  </div>` : ""}`;

  wrap.querySelectorAll("[data-move]").forEach(btn => {
    btn.onclick = () => moveMenuItem(allItems, btn.dataset.key, btn.dataset.move);
  });
  wrap.querySelectorAll("[data-edit-menu]").forEach(btn => {
    btn.onclick = () => {
      const item = allItems.find(it => it.key === btn.dataset.editMenu);
      openMenuEditModal(item);
    };
  });
  wrap.querySelectorAll("[data-del-folder]").forEach(btn => {
    btn.onclick = async () => {
      if (!confirm("이 폴더를 삭제하면 안의 게시물도 더 이상 보이지 않게 됩니다. 삭제할까요?")) return;
      await deleteDoc(doc(db, "customFolders", btn.dataset.delFolder));
      await loadCustomFolders();
      showToast("삭제되었습니다.");
      buildNav();
      markActiveNav("admin");
      renderAdmin();
    };
  });
  wrap.querySelectorAll("[data-hide-menu]").forEach(btn => {
    btn.onclick = async () => {
      if (!confirm("이 메뉴를 목록에서 삭제할까요?\n등록된 데이터는 삭제되지 않고, 아래 '삭제(숨김)한 기본 메뉴' 목록에서 언제든 다시 복원할 수 있습니다.")) return;
      await setDoc(doc(db, "menuOverrides", btn.dataset.hideMenu), { hidden: true }, { merge: true });
      await loadMenuOverrides();
      showToast("삭제되었습니다.");
      buildNav();
      markActiveNav("admin");
      renderAdmin();
    };
  });
  wrap.querySelectorAll("[data-restore-menu]").forEach(btn => {
    btn.onclick = async () => {
      await setDoc(doc(db, "menuOverrides", btn.dataset.restoreMenu), { hidden: false }, { merge: true });
      await loadMenuOverrides();
      showToast("복원되었습니다.");
      buildNav();
      markActiveNav("admin");
      renderAdmin();
    };
  });
}

async function persistItemOrder(item, newOrder) {
  if (item.isCustom) {
    await updateDoc(doc(db, "customFolders", item.folderDocId), { order: newOrder });
  } else {
    await setDoc(doc(db, "menuOverrides", item.key), { label: item.label, group: item.group, color: item.color, order: newOrder }, { merge: true });
  }
}

async function moveMenuItem(allItems, key, direction) {
  const index = allItems.findIndex(it => it.key === key);
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= allItems.length) return;
  if (allItems[swapWith].group !== allItems[index].group) return;

  // 두 항목의 order 값을 그냥 맞바꾸면, 새로 만든 폴더처럼 여러 항목이 같은 기본값(1000)을
  // 가지고 있을 때 값을 바꿔도 여전히 똑같아서 아무 변화가 없어 보일 수 있습니다.
  // 그래서 같은 그룹 안의 모든 항목에 0,1,2...로 순서를 다시 매겨서 항상 확실히 반영되게 합니다.
  const reordered = [...allItems];
  [reordered[index], reordered[swapWith]] = [reordered[swapWith], reordered[index]];
  const group = allItems[index].group;
  const groupItems = reordered.filter(it => it.group === group);

  await Promise.all(groupItems.map((it, i) => persistItemOrder(it, i)));
  await loadCustomFolders();
  await loadMenuOverrides();
  buildNav();
  markActiveNav("admin");
  renderAdmin();
}

function openMenuEditModal(item) {
  const root = document.getElementById("modalRoot");
  // 기본 제공 메뉴 중 작성/열람 권한을 조정할 수 있는 것은 팀 전체(team) 또는 지점별(branch) 데이터를 다루는 메뉴만.
  // (지점 성과 지표 / 지점 운영 자료 / 지점 인적 구성은 항상 팀장 전용으로 동작하는 별도 화면이라 대상에서 제외)
  const supportsPermission = item.isCustom || item.scope === "team" || item.scope === "branch";
  const isBranchScope = !item.isCustom && item.scope === "branch";
  const supportsBranchVisibility = item.isCustom || item.scope === "team";
  const currentWritable = item.writable || "leader";
  const currentVisibility = item.visibility || (item.leaderOnly ? "leader" : "all");

  const permissionHtml = supportsPermission ? `
        <div class="field"><label>작성 권한</label>
          <select id="menuEditWritable">
            <option value="leader" ${currentWritable === "leader" ? "selected" : ""}>팀장만 작성</option>
            ${isBranchScope ? `<option value="leader-and-branch" ${currentWritable === "leader-and-branch" ? "selected" : ""}>팀장은 전체 / 팀원은 자기 지점만 작성</option>` : ""}
            <option value="all" ${currentWritable === "all" ? "selected" : ""}>전원 작성 가능</option>
          </select>
        </div>
        <div class="field"><label>열람 권한</label>
          <select id="menuEditVisibility">
            <option value="all" ${currentVisibility === "all" ? "selected" : ""}>전체 열람 가능</option>
            ${supportsBranchVisibility ? `<option value="branch" ${currentVisibility === "branch" ? "selected" : ""}>팀장은 전체 / 팀원은 자기 지점만 열람</option>` : ""}
            <option value="leader" ${currentVisibility === "leader" ? "selected" : ""}>팀장만 열람 가능</option>
          </select>
          ${isBranchScope ? `<p style="font-size:11px;color:var(--text-muted);margin-top:4px;">이 메뉴는 원래부터 팀원에게는 자기 지점 데이터만 보여요. 여기서는 팀원에게 이 메뉴 자체를 아예 숨길지(팀장만 열람)만 정할 수 있습니다.</p>` : ""}
          ${supportsBranchVisibility ? `<p style="font-size:11px;color:var(--text-muted);margin-top:4px;">"팀원은 자기 지점만 열람"을 선택하면 등록/수정 화면에 지점 선택란이 자동으로 생겨요. 지점을 지정하지 않고 저장한 기존 글은 팀장에게만 보입니다.</p>` : ""}
        </div>` : `
        <p style="font-size:11px;color:var(--text-muted);margin:-4px 0 10px;">이 메뉴는 항상 팀장만 편집할 수 있는 전용 화면이라 작성/열람 권한 설정은 지원하지 않아요. 이름·그룹·색상 변경과 삭제(숨기기)만 가능합니다.</p>`;

  root.innerHTML = `<div class="modal-bg" id="modalBg">
    <div class="modal">
      <h3>메뉴 수정</h3>
      <form id="menuEditForm">
        <div class="field"><label>메뉴 이름</label><input type="text" id="menuEditLabel" value="${escapeHtml(item.label)}" required></div>
        <div class="field"><label>그룹</label>
          <select id="menuEditGroup">${GROUP_ORDER.map(g => `<option value="${g}" ${g === item.group ? "selected" : ""}>${g}</option>`).join("")}</select>
        </div>
        <div class="field"><label>색상</label>
          <select id="menuEditColor">
            <option value="blue" ${item.color === "blue" ? "selected" : ""}>파랑</option>
            <option value="green" ${item.color === "green" ? "selected" : ""}>초록</option>
            <option value="magenta" ${item.color === "magenta" ? "selected" : ""}>마젠타</option>
            <option value="neutral" ${item.color === "neutral" ? "selected" : ""}>회색(기본)</option>
          </select>
        </div>
        ${permissionHtml}
        ${item.isCustom ? `<div class="field"><label>양식 종류</label>
          <select id="menuEditTemplate">
            <option value="standard" ${item.template !== "okr" && item.template !== "metricAnalysis" && item.template !== "taskTracking" && item.template !== "routineChecklist" && item.template !== "teamDiagnosis" && item.template !== "vacationChecklist" ? "selected" : ""}>일반 (제목 + 내용 + 이미지)</option>
            <option value="okr" ${item.template === "okr" ? "selected" : ""}>OKR (시즌 · Objective · KR · KT)</option>
            <option value="metricAnalysis" ${item.template === "metricAnalysis" ? "selected" : ""}>지표 분석 (연결된 구글 시트에서 두 시점 비교)</option>
            <option value="taskTracking" ${item.template === "taskTracking" ? "selected" : ""}>업무 트레킹 (지점별 지시 체크리스트 · 완료율 · 마감기한)</option>
            <option value="routineChecklist" ${item.template === "routineChecklist" ? "selected" : ""}>팀장 업무 체크리스트 (일간~연간 주기별 칸반 · 완료율)</option>
            <option value="teamDiagnosis" ${item.template === "teamDiagnosis" ? "selected" : ""}>원장 팀 진단 (팀 단계 · 지점 건강도 · 원장 7대 업무 위임 수준)</option>
            <option value="vacationChecklist" ${item.template === "vacationChecklist" ? "selected" : ""}>방학관리 체크리스트 (교실장 · 코칭매니저 시기별 체크 · 지점별 진행률)</option>
          </select>
          <p style="font-size:11px;color:var(--text-muted);margin-top:4px;">이미 등록된 게시물이 있는 상태에서 종류를 바꾸면 예전 글이 새 양식으로 안 보일 수 있어요.</p>
        </div>` : ""}
        ${item.isCustom ? `<p style="font-size:11px;color:var(--text-muted);margin:-4px 0 10px;">폴더 ID (Apps Script 자동 연동 등에 쓰는 값): <span class="mono" style="user-select:all;">${escapeHtml(item.folderDocId)}</span></p>` : ""}
        <div class="grid-2" style="margin-top:10px;">
          <button type="button" class="btn secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn">저장</button>
        </div>
      </form>
    </div></div>`;
  document.getElementById("cancelBtn").onclick = () => root.innerHTML = "";
  document.getElementById("modalBg").addEventListener("click", (e) => { if (e.target.id === "modalBg") root.innerHTML = ""; });
  document.getElementById("menuEditForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const label = document.getElementById("menuEditLabel").value.trim();
    const group = document.getElementById("menuEditGroup").value;
    const color = document.getElementById("menuEditColor").value;
    if (!label) return;
    const writable = supportsPermission ? document.getElementById("menuEditWritable").value : undefined;
    const visibility = supportsPermission ? document.getElementById("menuEditVisibility").value : undefined;
    if (item.isCustom) {
      const template = document.getElementById("menuEditTemplate").value;
      await updateDoc(doc(db, "customFolders", item.folderDocId), { label, group, color, template, writable, visibility });
      await loadCustomFolders();
    } else {
      const payload = { label, group, color };
      if (supportsPermission) { payload.writable = writable; payload.visibility = visibility; }
      // merge:true로 저장해야 이름 수정 시 기존에 저장된 순서(order)·삭제(hidden) 상태가 지워지지 않습니다.
      await setDoc(doc(db, "menuOverrides", item.key), payload, { merge: true });
      await loadMenuOverrides();
    }
    root.innerHTML = "";
    showToast("저장되었습니다.");
    buildNav();
    markActiveNav("admin");
    renderAdmin();
  });
}

async function renderAdmin() {
  const main = document.getElementById("mainContent");
  main.innerHTML = `<div class="page-header"><div><h1>홈페이지 관리</h1><p>지점·팀원 권한과 메뉴를 관리합니다.</p></div></div>
    <div class="card">
      <h2>지점 추가</h2>
      <form id="branchForm" class="grid-2">
        <input type="text" id="newBranchName" placeholder="지점 이름 (예: 강남점)" required>
        <button class="btn" type="submit">지점 추가</button>
      </form>
    </div>
    <div class="card"><h2>지점 목록</h2><div id="branchTable">불러오는 중...</div></div>
    <div class="card">
      <h2>전체 메뉴 관리</h2>
      <p style="font-size:12px;color:var(--text-muted);margin:-6px 0 14px;">기존 메뉴를 포함해 모든 메뉴의 이름·그룹·색상을 바꿀 수 있어요. 직접 만든 폴더는 삭제도 가능합니다.</p>
      <div id="allMenuList">불러오는 중...</div>
    </div>
    <div class="card">
      <h2>새 폴더(메뉴) 만들기</h2>
      <p style="font-size:12px;color:var(--text-muted);margin:-6px 0 14px;">제목·내용(표 포함 가능)·이미지를 자유롭게 올릴 수 있는 폴더를 직접 추가할 수 있어요. 코드 수정 없이 바로 메뉴에 반영됩니다.</p>
      <form id="folderForm" class="grid-2" style="align-items:end;">
        <div class="field" style="margin:0;"><label>폴더 이름</label><input type="text" id="newFolderLabel" placeholder="예: 채용 자료" required></div>
        <div class="field" style="margin:0;"><label>어느 그룹에 넣을까요?</label>
          <select id="newFolderGroup">${GROUP_ORDER.map(g => `<option value="${g}">${g}</option>`).join("")}</select>
        </div>
        <div class="field" style="margin:0;"><label>메뉴 색상</label>
          <select id="newFolderColor">
            <option value="blue">파랑</option>
            <option value="green">초록</option>
            <option value="magenta">마젠타</option>
            <option value="neutral" selected>회색(기본)</option>
          </select>
        </div>
        <div class="field" style="margin:0;"><label>작성 권한</label>
          <select id="newFolderWritable">
            <option value="leader">팀장만 작성</option>
            <option value="all">전원 작성 가능</option>
          </select>
        </div>
        <div class="field" style="margin:0;"><label>열람 권한</label>
          <select id="newFolderVisibility">
            <option value="all">전체 열람 가능</option>
            <option value="leader">팀장만 열람 가능</option>
          </select>
        </div>
        <div class="field" style="margin:0;"><label>양식 종류</label>
          <select id="newFolderTemplate">
            <option value="standard">일반 (제목 + 내용 + 이미지)</option>
            <option value="okr">OKR (시즌 · Objective · KR · KT)</option>
            <option value="metricAnalysis">지표 분석 (연결된 구글 시트에서 두 시점 비교)</option>
            <option value="taskTracking">업무 트레킹 (지점별 지시 체크리스트 · 완료율 · 마감기한)</option>
            <option value="routineChecklist">팀장 업무 체크리스트 (일간~연간 주기별 칸반 · 완료율)</option>
            <option value="teamDiagnosis">원장 팀 진단 (팀 단계 · 지점 건강도 · 원장 7대 업무 위임 수준)</option>
            <option value="vacationChecklist">방학관리 체크리스트 (교실장 · 코칭매니저 시기별 체크 · 지점별 진행률)</option>
          </select>
        </div>
        <button class="btn" type="submit" style="grid-column: span 2;">폴더 만들기</button>
      </form>
    </div>
    <div class="card"><h2>팀원 목록</h2><div id="userTable">불러오는 중...</div></div>`;

  renderAllMenuList();

  document.getElementById("branchForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("newBranchName").value.trim();
    if (!name) return;
    await addDoc(collection(db, "branches"), { name, order: Date.now(), createdAt: new Date().toISOString() });
    await loadBranches();
    showToast("지점이 추가되었습니다.");
    buildNav();
    markActiveNav("admin");
    renderAdmin();
  });

  const branchWrap = document.getElementById("branchTable");
  if (!state.branches.length) {
    branchWrap.innerHTML = `<div class="empty-state">등록된 지점이 없습니다.</div>`;
  } else {
    branchWrap.innerHTML = `<table><thead><tr><th></th><th>지점명</th><th></th></tr></thead><tbody>
      ${state.branches.map((b, i) => `<tr>
        <td style="white-space:nowrap;">
          <button class="icon-btn" data-move="up" data-bid="${b.id}" ${i === 0 ? "disabled style='opacity:.3;'" : ""}>▲</button>
          <button class="icon-btn" data-move="down" data-bid="${b.id}" ${i === state.branches.length - 1 ? "disabled style='opacity:.3;'" : ""}>▼</button>
        </td>
        <td>${escapeHtml(b.name)}</td>
        <td class="actions"><button class="icon-btn danger" data-bid="${b.id}">삭제</button></td>
      </tr>`).join("")}
    </tbody></table>`;
    branchWrap.querySelectorAll("[data-move]").forEach(btn => {
      btn.onclick = () => moveBranch(btn.dataset.bid, btn.dataset.move);
    });
    branchWrap.querySelectorAll("button.icon-btn.danger[data-bid]").forEach(btn => {
      btn.onclick = async () => {
        if (!confirm("지점을 삭제하면 소속 데이터는 남아있지만 지점명 표시가 어긋날 수 있습니다. 삭제할까요?")) return;
        await deleteDoc(doc(db, "branches", btn.dataset.bid));
        await loadBranches();
        showToast("삭제되었습니다.");
        buildNav();
        markActiveNav("admin");
        renderAdmin();
      };
    });
  }

  document.getElementById("folderForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const label = document.getElementById("newFolderLabel").value.trim();
    if (!label) return;
    const group = document.getElementById("newFolderGroup").value;
    const color = document.getElementById("newFolderColor").value;
    const writable = document.getElementById("newFolderWritable").value;
    const visibility = document.getElementById("newFolderVisibility").value;
    const template = document.getElementById("newFolderTemplate").value;
    // 같은 그룹 안 항목들 중 가장 큰 order보다 1 큰 값을 줘서, 새 폴더가 기존 폴더와 순서값이
    // 겹치는 일 없이 항상 그룹 맨 끝에 확실히 놓이도록 합니다.
    const groupItems = [
      ...SECTIONS.map((s, i) => withOverride({ ...s, order: s.order ?? i })),
      ...state.customFolders.map(f => withOverride(folderToSection(f)))
    ].filter(s => s.group === group);
    const order = groupItems.length ? Math.max(...groupItems.map(s => s.order ?? 0)) + 1 : 0;
    await addDoc(collection(db, "customFolders"), { label, group, color, writable, visibility, template, order, createdAt: new Date().toISOString() });
    await loadCustomFolders();
    showToast("폴더가 생성되었습니다.");
    buildNav();
    markActiveNav("admin");
    renderAdmin();
  });

  const usersSnap = await getDocs(collection(db, "users"));
  const users = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const userWrap = document.getElementById("userTable");
  const roleLabel = (r) => r === "leader" ? "팀장" : r === "viewer" ? "전체 열람(뷰어)" : "팀원";
  userWrap.innerHTML = `<table><thead><tr><th>이름</th><th>이메일</th><th>지점</th><th>권한</th><th></th></tr></thead><tbody>
    ${users.map(u => `<tr>
      <td>${escapeHtml(u.name || "")}</td>
      <td>${escapeHtml(u.email || "")}</td>
      <td>${escapeHtml(u.branchName || "")}</td>
      <td>${roleLabel(u.role)}</td>
      <td class="actions">
        ${u.role !== "leader" ? `<button class="icon-btn" data-role-btn="leader" data-uid="${u.id}">팀장 권한 부여</button>` : ""}
        ${u.role !== "viewer" ? `<button class="icon-btn" data-role-btn="viewer" data-uid="${u.id}">전체 열람 권한 부여</button>` : ""}
        ${u.role !== "member" ? `<button class="icon-btn" data-role-btn="member" data-uid="${u.id}">일반 팀원으로</button>` : ""}
        ${u.id !== state.user.uid ? `<button class="icon-btn danger" data-withdraw-uid="${u.id}" data-withdraw-name="${escapeHtml(u.name || u.email || "이 사용자")}">탈퇴</button>` : ""}
      </td>
    </tr>`).join("")}
  </tbody></table>`;
  userWrap.querySelectorAll("[data-role-btn]").forEach(btn => {
    btn.onclick = async () => {
      const target = btn.dataset.roleBtn;
      const labels = { leader: "팀장", viewer: "전체 열람(뷰어)", member: "일반 팀원" };
      if (!confirm(`이 사용자를 "${labels[target]}" 권한으로 바꿀까요?`)) return;
      await updateDoc(doc(db, "users", btn.dataset.uid), { role: target });
      showToast("권한이 변경되었습니다.");
      renderAdmin();
    };
  });
  userWrap.querySelectorAll("[data-withdraw-uid]").forEach(btn => {
    btn.onclick = async () => {
      const name = btn.dataset.withdrawName;
      if (!confirm(`${name} 님을 탈퇴 처리할까요?\n계정 프로필과 사이트 접근 권한이 즉시 삭제됩니다. (이 작업은 되돌릴 수 없습니다)\n\n※ 로그인 자체를 완전히 막으려면 Firebase 콘솔 > Authentication에서 해당 계정을 별도로 삭제해주세요.`)) return;
      try {
        await deleteDoc(doc(db, "users", btn.dataset.withdrawUid));
        showToast("탈퇴 처리되었습니다.");
        renderAdmin();
      } catch (err) {
        alert("탈퇴 처리 중 오류: " + err.message);
      }
    };
  });
}

/* ===================== 유틸 ===================== */
window.cycleMeetingImgZoom = function (img) {
  const level = (parseInt(img.dataset.zoom || "0", 10) + 1) % 3;
  img.dataset.zoom = level;
  img.classList.remove("zoomed", "zoomed-more");
  if (level === 1) img.classList.add("zoomed");
  else if (level === 2) img.classList.add("zoomed-more");
  img.parentElement.classList.toggle("full", level > 0);
};

/* ===========================================================
   원장 팀 진단 툴킷 (사용자 정의 폴더 양식: teamDiagnosis)
   - 진단 회차(월) 1개 = folderEntries 문서 1개 (kind:"teamDiag", 문서 ID = 폴더ID_td_YYYY-MM)
   - branches.{지점키}: { stage, health:{항목:1~5}, note }
   - leaders.{원장키}: { scores:{업무:1~5} }
   - 지우기는 null 로 저장 (setDoc merge 로 다른 칸은 그대로 유지)
   - folderEntries 규칙을 그대로 쓰므로 Firestore 규칙 변경은 필요 없습니다.
=========================================================== */
const TD_TEAMS = [
  { id: "self", name: "셀프팀", bg: "#CCDCF7", branches: [
    { id: "donam", name: "돈암", leaders: [{ id: "donam-lee", name: "이유민" }] },
    { id: "haengdang", name: "행당", leaders: [{ id: "haengdang-yoon", name: "윤서연" }] },
    { id: "dasan", name: "다산", leaders: [{ id: "dasan-jeon", name: "전광수" }] },
    { id: "byeollae", name: "별내", leaders: [{ id: "byeollae-park", name: "박은별" }] },
    { id: "jinhak", name: "진학입시센터", leaders: [{ id: "jinhak-kim", name: "김정서" }, { id: "jinhak-hong", name: "홍다혜" }] }
  ]}
];
const TD_STAGES = [
  { id: "forming", name: "형성기", color: "#7C8798", desc: "서로 탐색 중. 리더 의존이 크고 역할이 흐릿하다." },
  { id: "storming", name: "혼란기", color: "#D9692B", desc: "갈등과 역할 충돌이 드러난다. 개입이 가장 필요하다." },
  { id: "norming", name: "규범기", color: "#1F8A78", desc: "일하는 방식과 역할에 합의하고 협력이 자리 잡는다." },
  { id: "performing", name: "성과기", color: "#2F55D4", desc: "팀이 스스로 굴러가고 과제와 성과에 집중한다." }
];
const TD_HEALTH = [
  { id: "goal", name: "목표 명확성", desc: "지점 목표를 모두가 같은 말로 설명한다" },
  { id: "role", name: "역할 명확성", desc: "누가 무엇을 맡고 결정하는지 안다" },
  { id: "trust", name: "신뢰", desc: "서로 믿고 도움을 청한다" },
  { id: "conflict", name: "갈등 처리", desc: "이견을 숨기지 않고 다룬다" },
  { id: "results", name: "성과 공유", desc: "지표와 성과를 함께 보고 이야기한다" }
];
const TD_TASKS = [
  { id: "philosophy", name: "철학(마인드)" },
  { id: "self", name: "셀프 업무(지표 활용)" },
  { id: "acquisition", name: "신규 유입(홍보 마케팅)" },
  { id: "consult", name: "등록 상담(초기 세팅)" },
  { id: "hr", name: "인사(면접 채용)" },
  { id: "managing", name: "매니징(팀원 관리)" },
  { id: "program", name: "프로그램 운영(퀄리티 향상)" }
];
const TD_SCALE = [
  { v: 1, label: "직접 지도", bg: "#EEF2FB", fg: "#1B2440" },
  { v: 2, label: "함께 수행", bg: "#D3DDF6", fg: "#1B2440" },
  { v: 3, label: "지원", bg: "#A8BCEC", fg: "#1B2440" },
  { v: 4, label: "점검 위임", bg: "#5B7FD6", fg: "#FFFFFF" },
  { v: 5, label: "완전 위임", bg: "#24408E", fg: "#FFFFFF" }
];
// 회사 성장 단계 (그라이너 모델) 체크리스트 — branches.{지점키}.growth.{문항id}: true
const TD_GROWTH = [
  { stage: 1, name: "창의성", color: "#9A6B3E", next: "지시", items: [
    { id: "g1f1", type: "f", name: "원장 직접 상담", desc: "신규 상담·등록을 원장이 거의 전부 직접 한다" },
    { id: "g1f2", type: "f", name: "매뉴얼 부재", desc: "운영 매뉴얼·업무분장이 문서로 없거나 지켜지지 않는다" },
    { id: "g1f3", type: "f", name: "구두 소통", desc: "매니저와의 소통이 구두·즉흥 지시 중심이다" },
    { id: "g1c1", type: "c", name: "원장 부재 시 흔들림", desc: "원장이 며칠만 빠져도 운영이 흔들린다" },
    { id: "g1c2", type: "c", name: "원장 번아웃", desc: "야근 일상화, 짜증, 결정 지연 같은 신호가 보인다" }
  ]},
  { stage: 2, name: "지시", color: "#B0892E", next: "위임", items: [
    { id: "g2f1", type: "f", name: "표준 프로세스", desc: "주간 회의, 학생관리 루틴이 정착돼 있다" },
    { id: "g2f2", type: "f", name: "업무분장 명확", desc: "매니저별 업무분장이 명확하다" },
    { id: "g2f3", type: "f", name: "원장 단일 창구", desc: "학부모 이슈의 최종 창구는 항상 원장이다" },
    { id: "g2c1", type: "c", name: "작은 결정도 질문", desc: "매니저가 작은 결정도 대부분 원장에게 묻는다" },
    { id: "g2c2", type: "c", name: "성장 정체", desc: "개선 제안이 적고, 퇴사 사유에 '성장 정체'가 나온다" }
  ]},
  { stage: 3, name: "위임", color: "#4F8A5B", next: "조정", items: [
    { id: "g3f1", type: "f", name: "중간 리더 권한", desc: "교실장 등이 상담·학생관리 결정 권한을 실제로 가진다" },
    { id: "g3f2", type: "f", name: "원장 부재에도 유지", desc: "원장이 1주일 비워도 운영이 유지된다" },
    { id: "g3f3", type: "f", name: "매니저 재량", desc: "매니저가 자기 재량으로 학생관리 방식을 정한다" },
    { id: "g3c1", type: "c", name: "지표 편차 큼", desc: "이탈율·담당 학생수가 매니저마다 편차가 크다" },
    { id: "g3c2", type: "c", name: "이슈 뒤늦은 파악", desc: "원장이 학생·학부모 이슈를 뒤늦게 파악한다" }
  ]},
  { stage: 4, name: "조정", color: "#5A5F8F", next: "협력", items: [
    { id: "g4f1", type: "f", name: "지표 기반 관리", desc: "지표 대시보드와 정기 리뷰로 운영한다" },
    { id: "g4f2", type: "f", name: "평가·보상 공식화", desc: "매니저 평가·보상 기준이 공식화돼 있다" },
    { id: "g4f3", type: "f", name: "본부 표준 준수", desc: "본부 표준과 규정을 충실히 따른다" },
    { id: "g4c1", type: "c", name: "서류가 시간 잠식", desc: "보고·서류 업무가 학생관리 시간을 잠식한다" },
    { id: "g4c2", type: "c", name: "새 시도 없음", desc: "1년간 새 시도가 거의 없고 '원래 이렇게 해왔다'가 잦다" }
  ]}
];

// 판정: 특징 O가 가장 많은 단계 = 현재 단계(인접 동률은 전환기), 현재 단계 위기 2개 모두 O = 전환 시점, 앞 단계 위기 O = 주의
function tdGrowthJudge(g) {
  g = g || {};
  const feat = TD_GROWTH.map(s => s.items.filter(i => i.type === "f" && g[i.id]).length);
  const max = Math.max(...feat);
  if (!max) return null;
  const tops = feat.map((n, i) => n === max ? i : -1).filter(i => i >= 0);
  const cur = tops[tops.length - 1];
  const s = TD_GROWTH[cur];
  let label = tops.length === 2 && tops[1] - tops[0] === 1
    ? `${tops[0] + 1}→${tops[1] + 1}단계 전환기`
    : `${s.stage}단계 ${s.name}`;
  const notes = [];
  if (s.items.filter(i => i.type === "c").every(i => g[i.id])) notes.push(`→ ${s.next} 단계 전환 시점`);
  const left = TD_GROWTH.slice(0, cur).filter(p => p.items.some(i => i.type === "c" && g[i.id])).map(p => p.stage);
  if (left.length) notes.push(`⚠ ${left.join("·")}단계 위기 잔존`);
  return { label, color: s.color, notes, feat };
}

/* ===================== BTS(Basic To Self leader) 7대 업무·3대 원칙 — 원장/교실장/코칭매니저 가이드 =====================
   2024.10.01자 "73S" 자료(상상플렉스) 원문 그대로 옮겨서, 팀 진단 화면 안에 참고용 탭으로 보여줍니다.
=========================================================== */
const BTS_GUIDES = [
  { key: "director", label: "원장 7대 업무", title: "원장편", subtitle: "원장은 자기주도학습의 수호자다.",
    audiences: [
      { label: "고객이 바라는 원장", bullets: [
        "부모와 학생을 이해한다.",
        "고객을 위해 자기주도학습 전문가 집단을 이끈다.",
        "학생들이 주도적으로 성장할 수 있게 돕는다."
      ]},
      { label: "팀원이 바라는 원장", bullets: [
        "팀원이 자기주도학습 전문가로 성장하도록 효과적인 피드백과 교육을 제공한다.",
        "팀원이 건강한 삶 속에서 일의 보람을 느끼도록 돕는다.",
        "팀과 팀원이 함께 기대한 성과를 이룰 수 있도록 지원한다."
      ]},
      { label: "회사가 바라는 원장", bullets: [
        "팀원들을 자기주도학습 전문가로 성장시킨다.",
        "지역에 지속적으로 자기주도학습자를 배출하여 지점의 입지를 확대한다.",
        "고객만족과 지점성과에 집중하여 회사의 비전을 실현한다."
      ]}
    ],
    tasks: [
      { num: 1, title: "홍보마케팅", subtitle: "자기주도학습을 널리 알리는",
        desc: "홍보마케팅은 자기주도학습의 중요성을 강조하고, 지역 내 우리 지점의 인지도를 높여 잠재고객을 유치하는데 매우 중요합니다. 각 지점의 특색에 맞는 에듀플렉스 프로그램을 기획 홍보하여, 자기주도학습이 학생에게 왜 중요하고, 어떤 도움을 줄 수 있는지 알립니다. 시기별, 고객별 프로그램을 상시 개발해 고객의 관심을 향상 이끌어야 합니다.",
        principles: [
          "지점의 생생한 모습과 일관성있는 메시지로 자기주도학습의 철학을 담아야 한다.",
          "고객의 니즈를 최우선 반영하여 학생 유입에 효과적인 컨텐츠를 개발한다.",
          "시대에 맞는 채널을 지속적, 주기적으로 활용하고 법률을 준수한다."
        ]},
      { num: 2, title: "등록/배정", subtitle: "고객의 신뢰를 높이는",
        desc: "등록 상담은 고객과의 첫 접점에서 신뢰를 구축하고 고객의 니즈를 정확히 파악하여 맞춤형 프로그램을 제시하는 중요한 과정입니다. 이를 통해 에듀플렉스의 전문성을 강조하고, 학생의 장기적 발전을 촉진하는 매니지먼트 방향성을 제안할 수 있습니다. 친절하고 구체적인 상담은 고객 만족도를 높이며, 에듀플렉스에 대한 긍정적인 이미지를 강화할 수 있고, 담당 매니저에게 충분한 정보를 제공하여 고객의 초기 안착을 돕게 됩니다.",
        principles: [
          "고객의 니즈를 우선 묻고 공감하며 이해하려는 최선의 태도를 보인다.",
          "문제해결 전략이 담긴 프로그램을 선제시하여 자기주도학습 전문가로 인식하게 한다.",
          "고객 상담 정보를 구성원과 구체적으로 소통하여 학생의 초기적응력을 높인다."
        ]},
      { num: 3, title: "퀄리티 관리", subtitle: "고객의 재등록률을 높이는",
        desc: "퀄리티 관리는 우리의 자기주도학습 철학을 유지하기 위한 핵심입니다. 이는 고객 만족도와 충성도를 높이고, 우리 지점의 평판을 향상시켜 소개유입을 증가시키며, 학생들의 변화를 촉진하여 재등록률을 높입니다. 특히 지속적인 트래킹과 신속한 대응을 통해 퀄리티 향상에 집중하여 만족도를 향상시킬 수 있습니다.",
        principles: [
          "지점의 퀄리티는 객관적 지표로 측정하고, 퀄리티 향상에 대해 모든 팀원이 동참한다.",
          "에듀플렉스 에듀코치 운영 원칙을 반드시 준수하고, 개선 및 보완점을 찾아나간다.",
          "기본을 준수하되 새로운 방법과 노하우를 연구하여 퀄리티 성장을 이끌어낸다."
        ]},
      { num: 4, title: "팀워크 증진", subtitle: "일터가 즐거운",
        desc: "팀워크는 구성원간의 협력과 의사소통을 강화해 지점 및 개인 목표 달성을 돕는데 중요한 역할을 합니다. 효과적인 팀워크는 문제해결과 혁신을 촉진해, 팀원간의 신뢰와 존중을 증진시키고 긍정적인 에너지를 유지해 열정과 의욕을 일으킵니다. 특히 학생성장을 위한 매니저와 교실장의 협업은 매우 중요하므로 팀 내 긍정성을 관리하는 것은 필수입니다.",
        principles: [
          "시스템과 상황에 대한 피드백을 진행하고, 팀원의 역할과 책임을 명확히 정한다.",
          "생산적인 갈등과 지적을 두려워말고, 합리한 의사소통방식을 준수한다.",
          "팀의 목표와 팀 내 화합을 모든 구성원이 함께 고민하여 함께 발전시켜 나간다."
        ]},
      { num: 5, title: "성과 목표 달성", subtitle: "성취감과 자부심을 높이는",
        desc: "명확한 성과목표는 구성원이 일의 방향성을 이해하고 자원과 시간 낭비를 최소화하여 생산성을 향상시키게 합니다. 목표달성을 통해 성취감과 자부심을 느끼고 공정한 평가체계에 따른 보상으로 구성원의 노력을 장려할 수 있습니다. 목표와 전략을 세심하게 정하고 달성하게 도와 팀과 개인이 함께 성장할 수 있도록 합니다.",
        principles: [
          "가중목에 집중할 수 있도록 명확한 목표와 전략을 수립해 팀원 모두와 상시 공유한다.",
          "팀 공동의 목표와 팀원 개인의 목표를 주기적으로 공유하고, 지원을 아끼지 않는다.",
          "성과달성은 성찰로 마무리하고 함께 축하와 인정을 통해 성취감과 자부심을 높인다."
        ]},
      { num: 6, title: "전문가 육성", subtitle: "지속가능한 성장을 이끄는",
        desc: "우수한 인재를 선발하고 양성하는 것은 지점의 경쟁력을 강화합니다. 자기주도학습 전문가로 성장한 팀원은 학생 변화의 가능성을 높이게 되고 우수한 리더로 성장할 가능성도 높여 상상플렉스의 안정적인 운영을 지원할 수 있습니다. 전문가를 육성하는 것은 지점의 자기주도학습 전문가 이미지를 굳건히 하는데 필수적입니다.",
        principles: [
          "학습역량과 소통역량을 중심으로 우리 조직에 부합하는 인재선발기준을 수립한다.",
          "지점별 팀원 성장을 위한 환경과 요소를 파악하고 교육과 피드백시스템을 구축한다.",
          "구성원의 성장속도와 개인 요구를 이해하고 맞춤형 성장기회를 제공한다."
        ]},
      { num: 7, title: "각종 안전 관리", subtitle: "지점이 영속할 수 있는",
        desc: "지점운영과 관련된 법규를 준수하는 것은 우리 지점의 안전과 신뢰를 유지하여 위험요소를 사전에 관리하는데 필수적입니다. 이는 지점운영을 저해하는 급작스러운 위기상황을 방지할 수 있게 되어 에듀플렉스의 지속적인 운영의 기틀이 되며, 고객에게 한결같은 서비스를 제공하고 안정적인 고용환경을 유지하기 위해 필수적입니다.",
        principles: [
          "교육청, 회계, 행정 업무는 일정을 엄격히 준수하고 필요한 자료를 반드시 정리한다.",
          "변화되는 사항에 적극 대처하고 지점운영에 필요한 조치를 신속 처리한다.",
          "안전관리가 지점 존폐에 영향을 주는 것을 이해하고 항상 경각심을 갖는다."
        ]}
    ]
  },
  { key: "classHead", label: "교실장 7대 업무", title: "교실장편", subtitle: "교실장은 팀의 King-pin 이다.",
    audiences: [
      { label: "고객이 원하는 교실장", bullets: [
        "성적향상, 습관 개선을 위한 맞춤형 전략을 제시, 이행한다.",
        "학생별 목표와 계획을 달성할 수 있도록 이끌어준다.",
        "안정감을 느끼고 수업방식에 협조할 수 있는 교실을 만든다."
      ]},
      { label: "지점이 원하는 교실장", bullets: [
        "맞춤형 수업을 기획하여 CM과 함께 과목 성적을 향상시킨다.",
        "CM과의 협력을 통해 효과적 교실관리와 규칙을 주도한다.",
        "학부모와 학생의 신뢰를 구축하고 CM을 지원해 문제해결에 기여한다."
      ]},
      { label: "회사가 원하는 교실장", bullets: [
        "수업 퀄리티를 향상 해 고객에게 신뢰를 주는 교실을 이끈다.",
        "교실 경영자라는 인식을 갖고 적극적인 고객니즈반영 시즌별 PG 개발 및 운영으로 지점 매출에 기여한다.",
        "시즌 별 양적, 질적 목표를 수립해 목표관리에 힘쓴다."
      ]}
    ],
    tasks: [
      { num: 1, title: "수업 운영", subtitle: "자기주도학습 성장의 날개를 다는",
        desc: "각 학생에게 맞춤형 수업을 제공하고 과목에 대한 자신감과 흥미를 가질 수 있도록 지원합니다. 이를 통해 기존의 사교육에서는 찾을 수 없었던 학습의 빈틈을 발견하고 해결해 나가는 과정을 경험하며 작은 성공을 함께 이뤄갑니다. 개별지도 운영 방식은 학생들의 학습에 대한 책임감을 높이고, 강의식 수업과 차별화된 경험을 제공할 수 있습니다.",
        principles: [
          "개별지도 OT시 수업과목관련 CHAMP학습법과 노트정리방식을 설명한다.",
          "역질문이 주가 되는 코칭위주 수업으로 학생의 메타인지를 발달시키고 학생 참여도를 높인다.",
          "1곰마당 45분의 참관과 월 1회의 학생면담으로 맞춤형 수업을 제공한다."
        ]},
      { num: 2, title: "튜터 관리", subtitle: "교실장의 전략을 실현하는",
        desc: "철저한 튜터관리는 교실장의 생각을 현실화하여 수업으로 구현하고, 수업의 퀄리티 향상을 위해서도 매우 중요합니다. 그리고 학생들에게 질높은 설명과 역질문을 하여 개별지도의 효과성을 높일 수 있습니다. 대학 졸업 후 에듀플렉스 정규직 입사를 할 수 있는 인재를 키워낼 수 있고, 아이들에게 따르고 싶은 롤모델로 성장하는데 도움이 됩니다.",
        principles: [
          "튜터 채용 시 MBTI, 과목테스트, 수업 시연을 필수로 진행하고 지점 운영 원칙에 맞게 신입튜터 교육 필수사항을 준수한다.",
          "수업 전-중-후 과정 모두를 교실장 전략대로 수업을 이행할 수 있도록 교육한다.",
          "브리핑, 수업 후 피드백을 반드시 진행하고, 언행을 바르게 하여 튜터의 모범이 된다."
        ]},
      { num: 3, title: "협업", subtitle: "상생하여 성장하는",
        desc: "교실장의 업무는 함께 해야 최상의 효과를 낼 수 있으므로 이해관계자들과 좋은 관계를 형성하는 것은 중요합니다. 학생을 사랑하는 마음은 같으나 방법이 다를 수 있음을 이해하고, 학생의 성장을 위해 더 많이 고민하고 토론하는 과정을 거쳐 올바른 협업을 할 수 있어야 합니다. 각자의 강·약점을 보완하여 시너지를 발휘하고 효율성을 높인다면 학생의 성장에 큰 영향을 줄 수 있습니다.",
        principles: [
          "협업의 취지는 '학생성장'이라는 점을 항상 상기하고, 상대방의 입장에서 생각한 후 상호 신뢰와 존중을 기반으로 의사소통한다.",
          "CT협업은 주1회 이상 30분 이상 진행하며 안건은 교실장이 미리 공지하여 진행한다.",
          "관리 사각지대가 발생치 않도록 협업대상자와 역할을 분담, 명확히 합의해 준수한다."
        ]},
      { num: 4, title: "고객 관리", subtitle: "같은 곳을 바라보는",
        desc: "학생과 학부모가 성장목표를 달성하도록 정확한 진단과 처방을 제공하는 것은 필수적입니다. 이를 통해 학생의 상태를 파악해 전략을 보완, 수정하거나 다양한 초치할 수 있습니다. 학생이 개별지도 도움을 원한지 받을 수 있도록 참관과 면담, 학부모 소통을 적극적으로 하여 1:1 맞춤지도의 역할을 충실히 해야 합니다. 고객의 요구와 피드백을 반영해 서비스를 개선하여 긍정적인 입소문과 높은 고객만족도를 실현할 수 있습니다.",
        principles: [
          "학생 만족도조사를 연 2회이상 진행하여 니즈와 보완점을 파악하여 신속히 대처한다.",
          "프미 학부모 내방 시 교실장이 적극 참여하고, 온라인개별 은 연 6회 내방상담을 한다.",
          "학생/학부모와 소통 시 학습 행동 변화 및 최소 3개월이상의 장기전략을 제시한다."
        ]},
      { num: 5, title: "지표 관리", subtitle: "성장하는 교실을 위한",
        desc: "지표 관리는 교실의 현재 상황을 객관적으로 평가하는 중요한 기준이며, 이를 통해 교실장과 구성원들이 목표를 설정하고 성과를 달성할 수 있는 동기를 가질 수 있습니다. 작년 성과와 비교해 성장을 촉진하고, 과업에 집중하는 상황에서도 객관적인 분석을 통해 문제의 원인을 발견해 개선, 보완해갈 수 있습니다. 이는 앞으로의 교실운영 방향을 설정하는 데 중요한 역할을 합니다.",
        principles: [
          "매 달 10일 전까지 '개별지도경영지표시트'에 전월 지표를 작성한다.",
          "전년 대비 인건비와 비율, 콤마수, 신규유입, 이탈률, 순익률, 매니저별 개별지도 지표 등을 검토하여 원장과 미팅을 필요한 피드백을 받고 논의해 보완, 발전시킨다.",
          "구체적인 수치로 목표를 설정하고 이를 달성하기 위한 지점 구성원 별 세부목표와 행동지침을 마련한다."
        ]},
      { num: 6, title: "교실 운영", subtitle: "집중할 수 있는 환경을 만드는",
        desc: "학생들이 수업에만 집중할 수 있도록 안전하고 쾌적한 환경을 제공해야합니다. 스텝의 동선을 고려한 비품배치와 교실 규칙의 확립은 학생과 스텝 모두 원활히 수업에 참여할 수 있게 하고, 기본업무를 시스템화하여 교실 수업 퀄리티 수준을 균일하게 관리합니다. 환경미화로 쾌적하게 교실을 유지해 학생들이 학습에만 집중할 수 있게 하여 학습효율성을 극대화 하여 학생과 튜터, 교실장 모두가 만족할 수 있는 환경을 만들어야 합니다.",
        principles: [
          "지우개 가루는 매일 1회 이상, 낙서는 주 1회, 대청소와 비품관리는 월 1회 진행한다.",
          "개별지도실 내 학생의 행동규칙을 지점구성원들과 함께 회의하여 확립하고 안내한다.",
          "1년에 2회 이상 수업운영도구에 대한 설문조사를 튜터에게 진행하여 반영, 개선한다."
        ]},
      { num: 7, title: "기획 홍보", subtitle: "이탈을 막고 유입을 늘리는",
        desc: "우리 교실의 강점을 살린 프로그램을 꾸준히 기획하고 홍보하는 것은 신규 고객 유입과 지점운영 성공에 핵심적입니다. 고객니즈를 반영한 프로그램 기획 및 전략 제시는 고객의 만족도를 높이고 재등록률 및 신규등록률을 높일 수 있습니다. 최신 교육 트렌드에 맞춘 발전된 프로그램을 시즌별 상시 제시하는 것은 지점의 경쟁력 강화에 큰 도움이 됩니다. 또한 잠재 고객에게 에듀코치 프로그램에 대한 관심을 꾸준히 유도해 낼 수 있습니다.",
        principles: [
          "PG기획 시 CT회의시간동안 CM의 개설수업니즈를 받고 교재, 수업방식 등을 구체화하여 원장 미팅을 통해 최종 검수를 받는다.",
          "교육과정 개편, 입시제도 변화, 교육 트렌드, 지점 근처 시장 상황, 학교별 시험지분석, 주변학원 정보를 취합해 프로그램 기획에 적용한다.",
          "특정한 PG가 필요한 학생을 교실장이 정리하여 CT회의 시 함께 추천전략을 수립한다. 전략 수립 시 구체적인 수업방식과 주당콤마수, 활용교재까지 확정한다."
        ]}
    ]
  },
  { key: "coach", label: "코칭매니저 7대 업무", title: "코칭매니저편", subtitle: "코칭매니저는 나-너-우리의 셀프리더다.",
    audiences: [
      { label: "고객이 바라는 코칭매니저", bullets: [
        "학생과 학부모에게 따뜻한 멘토십을 제공한다.",
        "전문적인 학습관리로 자기주도학습능력을 강화하고, 동기부여를 통해 학생의 긍정적인 변화와 성장을 이끌어낸다.",
        "학생이 스스로의 인생에 대해 주체성을 키우도록 돕는다."
      ]},
      { label: "팀원이 바라는 코칭매니저", bullets: [
        "긍정의 에너지로 팀원들과 협력해 어려움을 함께 대처한다.",
        "소통을 통해 지점목표를 적극적으로 달성하며 서로의 성장을 촉진한다.",
        "신뢰를 구축하여 안정적인 업무환경을 조성한다."
      ]},
      { label: "회사가 바라는 코칭매니저", bullets: [
        "회사의 비전과 가치를 알고 학생 성장을 중요하게 여긴다.",
        "자기주도적으로 성장하며 선한 영향력을 행사한다.",
        "셀프리더 학생 양성 목표를 실천하고 학생 변화를 이끈다."
      ]}
    ],
    tasks: [
      { num: 1, title: "BASIC 업무", subtitle: "학생을 주도적으로 만드는",
        desc: "BASIC 업무는 학생들의 학습을 올바른 방향으로 이끌어주고 실행하게 하는 역할을 합니다. 이는 학생들이 자기주도적으로 학습 습관을 형성할 수 있도록 기반을 제공하는 중요한 역할입니다. 매일 챙겨야 하는 BASIC 업무는 학생들의 학습 습관 개선을 촉진하여 안정적인 학생 관리를 도모하고, 에듀플렉스를 선택한 고객의 기대와 만족을 충족시키는 기본적인 요소가 됩니다.",
        principles: [
          "에듀플렉스의 기본도구(셀프리더/1010노트/탭/포트)를 에듀플렉스 메뉴얼과 지점 운영 원칙에 맞게 활용한다.",
          "업무 일과 중 SC/EC를 위해 30분 업무시간을 매일 배정한다.",
          "학습실과 개별지도실 순회를 매일 3회 이상 한다."
        ]},
      { num: 2, title: "초기 장악", subtitle: "장기학생으로 만드는",
        desc: "매니저의 초기 장악은 VLT 보고서 결과를 바탕으로 학생의 관리 방향을 설정하고, 에듀플렉스의 학습법을 소개하여 학생들이 학습 성장에 대한 기대감을 갖게 하는 중요한 과정입니다. 초기장악 4주간 학생들은 자기주도학습의 중요성을 이해하고, 에듀플렉스 시스템에 잘 적응할 수 있게 됩니다. 초기장악은 학생과 학부모가 에듀플렉스를 신뢰하게 하고, 장기적으로 학생의 성장을 돕기 위한 것입니다.",
        principles: [
          "초기장악기간 주 2회이상 부모와 양방향 소통을 진행한다.",
          "VLT보고서를 기반으로 신규학생전략보고서를 등원 2주차까지 작성, 피드백받는다.",
          "3~4주차 내방상담을 실시하여 VLT 리뷰 및 6개월 이상의 포트폴리오를 제시한다."
        ]},
      { num: 3, title: "상담", subtitle: "근본적인 학생 성장을 이끄는",
        desc: "상담은 학생을 깊이 이해하고 공감하여 그들의 진정한 목표를 파악해 매니저와의 신뢰 속에서 학습 동기와 목표의식, 바른 학습법을 갖게 하는 중요한 과정입니다. 정신상담은 학생들의 자아정체성과 효능감이 성장하도록 돕고, 자신의 목표와 진로를 발견하게 합니다. 학습 상담은 학생들이 공부의 이유를 알고 공부공식과 CHAMP 학습법을 배워 자기주도학습방법과 공부의 프로세스를 깨닫도록 돕습니다.",
        principles: [
          "16타입 별 상담 컴포넌트 맵을 활용하여 정신/학습 상담 비율을 5:5 준수하여 텀스케줄에 8주간의 상담계획을 수립한다.",
          "모든 학생 상담은 주제와 내용을 상담 익일까지 기록한다.",
          "상담 내용은 주 1회 학부모와 양방향소통을 진행한다."
        ]},
      { num: 4, title: "장기 비전 업무", subtitle: "고객에게 믿음과 신뢰를 주는",
        desc: "장기비전 업무는 학생들이 미래를 내다보고 성장할 수 있도록 돕는 중요한 역할을 합니다. 이는 학생의 잠재력을 분석하고, 단기적인 목표에만 집중하지 않도록 장기적인 성장 계획을 수립하여 안정적인 매니지먼트를 제공함으로써, 학생들이 자신의 성장에 대한 믿음과 신뢰를 갖고 공부할 수 있도록 지원합니다. 특히 학생과 학부모가 눈 앞의 성과에만 매몰되지 않도록 성장해 가는 과정을 바라보고 기대할 수 있게 합니다.",
        principles: [
          "텀스케줄 작성 시 해당 월의 포트폴리오를 반드시 참고하여 반영한다.",
          "시험 준비보고서는 지난 시험 결과분석을 토대로 최소 시험 5주전까지 공유한다.",
          "방학 로드맵은 방학 6주전까지 공유한다."
        ]},
      { num: 5, title: "학부모 관리", subtitle: "같은 목표로 함께 학생을 돌보는",
        desc: "학부모관리는 학생과 학부모 간의 연결고리 역할을 하며, 학생의 잠재력과 성장을 학부모와 함께 공유하여 더 큰 성장을 이룰 수 있도록 지원하는 중요한 역할입니다. 학부모와의 소통과 학생의 변화를 공유함으로써 공감대를 형성하고, 학생의 성장을 촉진하는데 도움이 됩니다. 함께 학생을 돌보는 환경을 조성하는 데 필수적입니다.",
        principles: [
          "학부모 내방 상담은 1년에 최소 6번 사전 계획하여 진행한다.",
          "학부모 소통 방식에 대해 학부모와 합의 후 원장에게 공유한다.",
          "내방상담 시 학부모에게 보여줄 수 있는 가시적 자료를 최소 2가지 준비한다."
        ]},
      { num: 6, title: "지점 업무", subtitle: "한 팀으로 시너지를 만드는",
        desc: "지점 업무는 에듀플렉스의 가치에 따른 일관된 관리를 위해 스터디와 운영규칙에 적극 참여하여 지점 목표를 달성하고 구성원 간 긍정적 영향을 주며, 공동 목표를 향해 함께 성장하고 동료의식을 키우는 중요한 과정입니다. 함께하는 동료들과 지점을 돌보는 일은 서로에게 힘을 주고 성장할 수 있는 기회를 제공합니다.",
        principles: [
          "모든 스터디, 회의는 사전과제에 맞춰 준비해 참석하고, 지점에서 정한 규칙은 최우선으로 준수한다.",
          "지점 선정 목표와 지침을 지키고, 마감일을 준수한다.",
          "동료와 소통 시 공적인 대화태도를 유지하고 지점 공동 목표에 적극적으로 참여한다."
        ]},
      { num: 7, title: "자기 성장 관리", subtitle: "셀프리더의 리더를 위한",
        desc: "자기성장관리는 매니저로서 고객에게 고품질 상담을 제공하기 위해 필수적입니다. 매니저는 사람을 성장시키는 역할을 맡고 있기 때문에 주도적인 태도와 성장 욕구를 가지고, 자신의 부족한 부분을 보완하여 전문가로서의 역량을 향상시켜야 합니다. 자기주도적인 학습을 이끄는 전문가로서 자기 성장 관리는 기본적인 업무역량입니다.",
        principles: [
          "필요한 학습영역은 적극적으로 학습하고 에듀플렉스 필수교육도 성실히 참여한다.",
          "각자의 강점과 약점을 파악하여 학습계획을 수립하고 계획에 맞춰 성장관리를 한다.",
          "매 월 지표관리를 통해 업무역량을 성찰하고 원장님과 정기적인 피드백시간을 갖는다."
        ]}
    ]
  }
];
// BTS 체크판 점수 1–5: 각 지점이 해당 원칙을 얼마나 체화해 실행하고 있는지
const BTS_LEVEL = [
  { v: 1, label: "인지 못함", desc: "이 원칙을 의식하지 못하거나 전혀 실행하지 않는다", bg: "#FBE3E0", fg: "#7A2E22" },
  { v: 2, label: "가끔 시도", desc: "알고는 있으나 생각날 때만 가끔 시도한다", bg: "#FBEFD0", fg: "#6B4A12" },
  { v: 3, label: "절반 정도 실행", desc: "상황에 따라 절반 정도는 실행한다", bg: "#F5F3C8", fg: "#5C5518" },
  { v: 4, label: "대부분 실행", desc: "대부분의 상황에서 꾸준히 실행한다", bg: "#DCEEDC", fg: "#2E5C2E" },
  { v: 5, label: "완전히 체화", desc: "습관처럼 항상 실행하고 팀원에게도 전파한다", bg: "#BFE3BF", fg: "#1F4A1F" }
];
function btsLevelStyle(v) { const s = BTS_LEVEL.find(x => x.v === v); return s ? `background:${s.bg};color:${s.fg};` : ""; }
function btsLevelLegendHtml() {
  return `<div class="card" style="margin:0 0 14px;padding:14px 16px;">
    <div style="font-weight:800;font-size:13.5px;margin-bottom:8px;">실행 수준 1–5: 이 원칙이 얼마나 체화되어 실행되고 있는지</div>
    <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;">
      ${BTS_LEVEL.map(s => `<div style="background:${s.bg};color:${s.fg};border-radius:6px;padding:6px 4px;text-align:center;font-size:12px;line-height:1.35;"><b style="display:block;font-size:15px;">${s.v}</b>${s.label}<small style="display:block;font-weight:400;margin-top:2px;">${s.desc}</small></div>`).join("")}
    </div>
    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-top:4px;"><span>전혀 안 됨</span><span>완전히 체화</span></div>
  </div>`;
}
function renderBtsGuideHtml(guide) {
  return `<div class="card" style="margin-bottom:14px;">
    <div style="font-size:18px;font-weight:800;margin-bottom:2px;">BTS <span style="font-size:13px;font-weight:700;color:var(--text-muted);">Basic To Self leader</span> · ${escapeHtml(guide.title)}</div>
    <div style="font-size:13.5px;color:var(--text-muted);margin-bottom:16px;">${escapeHtml(guide.subtitle)}</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
      ${guide.audiences.map(a => `<div style="background:#F4FAEF;border-radius:10px;padding:12px 14px;">
        <div style="font-weight:700;font-size:12.5px;margin-bottom:8px;">${escapeHtml(a.label)}</div>
        <ul style="margin:0;padding-left:18px;font-size:12.5px;color:var(--text-main);line-height:1.6;">
          ${a.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join("")}
        </ul>
      </div>`).join("")}
    </div>
  </div>
  <div class="card">
    <div style="font-weight:800;font-size:15px;margin-bottom:4px;">${escapeHtml(guide.title)} 7대 업무 · 3대 원칙</div>
    <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">© 2024. 상상플렉스 Corp. 73S 자료 기준</div>
    ${guide.tasks.map((t, i) => `<div style="display:flex;gap:14px;padding:16px 0;${i > 0 ? "border-top:1px solid var(--border);" : ""}">
      <div style="flex:none;width:36px;height:36px;border-radius:50%;background:var(--green-bright);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;">${t.num}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;">${escapeHtml(t.subtitle)}</div>
        <div style="font-size:15px;font-weight:800;margin-bottom:8px;">${escapeHtml(t.title)}</div>
        <div style="font-size:12.5px;color:var(--text-main);line-height:1.65;margin-bottom:10px;">${escapeHtml(t.desc)}</div>
        <div style="background:#F8F9F5;border-radius:8px;padding:10px 12px;">
          <div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">3대 원칙</div>
          <ol style="margin:0;padding-left:18px;font-size:12px;line-height:1.7;">
            ${t.principles.map(p => `<li>${escapeHtml(p)}</li>`).join("")}
          </ol>
        </div>
      </div>
    </div>`).join("")}
  </div>`;
}

const tdViewState = {}; // section.key -> { round, tab: "diag" | guide.key }

function tdBranches() { return TD_TEAMS.flatMap(t => t.branches.map(b => ({ ...b, team: t.id }))); }
function tdLeaders() { return tdBranches().flatMap(b => b.leaders.map(l => ({ ...l, branch: b.id }))); }
function tdThisMonth() { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; }
function tdDocId(section, round) { return `${section.folderId}_td_${round}`; }
function tdAvg(vals) { const v = vals.filter(x => typeof x === "number" && x > 0); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : "-"; }
function tdCellStyle(v) { const s = TD_SCALE.find(x => x.v === v); return s ? `background:${s.bg};color:${s.fg};` : ""; }

async function tdLoad(section, round) {
  try {
    const snap = await getDoc(doc(db, "folderEntries", tdDocId(section, round)));
    return snap.exists() ? snap.data() : {};
  } catch (err) {
    return {};
  }
}

async function renderTeamDiagnosis(section) {
  const main = document.getElementById("mainContent");
  const view = tdViewState[section.key] || (tdViewState[section.key] = { round: tdThisMonth(), tab: "diag" });
  // "원장 팀 진단" 탭(건강도·성장단계·원장숙련도 등 민감 정보)은 팀장·뷰어만 보고,
  // 일반 지점(원장님) 계정은 항상 본인 지점의 BTS 체크판 탭으로만 들어가게 합니다.
  if (!view.tab || (view.tab === "diag" && !canViewAllRole())) view.tab = canViewAllRole() ? "diag" : BTS_GUIDES[0].key;
  const guide = view.tab !== "diag" ? BTS_GUIDES.find(g => g.key === view.tab) : null;
  const tabBtn = (key, label) => `<button type="button" class="btn small ${view.tab === key ? "" : "secondary"}" data-td-tab="${key}">${label}</button>`;
  const tabBar = `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
      ${canViewAllRole() ? tabBtn("diag", "원장 팀 진단") : ""}
      ${BTS_GUIDES.map(g => tabBtn(g.key, g.label + " 체크판")).join("")}
    </div>`;

  main.innerHTML = `<div class="page-header">
      <div>
        <h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${section.label}</h1>
        <p>${section.desc}</p>
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-muted);font-weight:700;">${guide ? "체크 회차" : "진단 회차"}
        <input type="month" id="tdRound" value="${view.round}" style="font:inherit;padding:6px 10px;border:1px solid var(--border);border-radius:8px;">
      </label>
    </div>
    ${tabBar}
    ${guide ? `${btsLevelLegendHtml()}<div class="card" style="margin-bottom:14px;"><details><summary style="cursor:pointer;font-weight:800;font-size:14px;">${escapeHtml(guide.title)} 역할과 책임 · 7대 업무 설명 보기</summary><div style="margin-top:12px;">${renderBtsGuideHtml(guide)}</div></details></div>`
      : `<div id="tdGuide"></div>`}
    <div id="tdDist" style="margin-bottom:14px;"></div>
    <div class="card" style="padding:0;overflow:auto;max-height:calc(100vh - 360px);"><div id="tdGridWrap" style="padding:16px;">불러오는 중...</div></div>
    <p style="font-size:12px;color:var(--text-muted);">칸을 고르면 바로 저장됩니다. 회차(월)를 바꾸면 그 달의 ${guide ? "체크 현황" : "진단"}을 따로 기록합니다.</p>`;
  if (!guide) document.getElementById("tdGuide").innerHTML = tdGuideHtml();
  document.getElementById("tdRound").onchange = (e) => {
    if (!/^\d{4}-\d{2}$/.test(e.target.value)) return;
    view.round = e.target.value;
    tdRefresh(section);
  };
  main.querySelectorAll("[data-td-tab]").forEach(btn => {
    btn.onclick = () => { view.tab = btn.getAttribute("data-td-tab"); renderTeamDiagnosis(section); };
  });
  tdRefresh(section);
}

function tdGuideHtml() {
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin-bottom:14px;">
    <div class="card" style="margin:0;padding:14px 16px;">
      <div style="font-weight:800;font-size:13.5px;margin-bottom:8px;">팀 단계: 단계가 높을수록 '팀 자체'보다 '과제'에 힘을 싣는다</div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        ${TD_STAGES.map(s => `<div style="display:flex;gap:8px;font-size:12.5px;color:var(--text-muted);">
          <span style="width:10px;height:10px;border-radius:50%;background:${s.color};flex:none;margin-top:5px;"></span>
          <span><b style="display:block;color:var(--text-main);">${s.name}</b>${s.desc}</span></div>`).join("")}
      </div>
    </div>
    <div class="card" style="margin:0;padding:14px 16px;">
      <div style="font-weight:800;font-size:13.5px;margin-bottom:8px;">숙련도 1–5 = 위임 수준 · 건강도 1–5 = 그렇다의 정도</div>
      <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;">
        ${TD_SCALE.map(s => `<div style="background:${s.bg};color:${s.fg};border-radius:6px;padding:6px 4px;text-align:center;font-size:12px;line-height:1.35;"><b style="display:block;font-size:15px;">${s.v}</b>${s.label}</div>`).join("")}
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-top:4px;"><span>팀장 관여 많음</span><span>위임 많음</span></div>
    </div>
    <div class="card" style="margin:0;padding:14px 16px;">
      <div style="font-weight:800;font-size:13.5px;margin-bottom:8px;">회사 성장 단계(그라이너): 각 단계의 성공 방식이 다음 단계의 위기를 만든다</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
        ${TD_GROWTH.map(s => `<span style="font-size:12px;padding:3px 8px;border-radius:999px;background:${s.color};color:#fff;font-weight:700;">${s.stage}. ${s.name}</span>`).join("")}
      </div>
      <div style="font-size:12.5px;color:var(--text-muted);line-height:1.55;">
        해당 문항에 O를 표시합니다. <b style="color:var(--text-main);">특징</b> O가 가장 많은 단계가 현재 단계이고, 그 단계의 <b style="color:var(--text-main);">위기</b> 2개가 모두 O면 다음 단계로 넘어갈 때입니다. 앞 단계 위기가 남아 있으면 그것부터 해결합니다.
      </div>
    </div>
  </div>`;
}

async function tdRefresh(section) {
  const view = tdViewState[section.key];
  const data = await tdLoad(section, view.round);
  const guide = view.tab && view.tab !== "diag" ? BTS_GUIDES.find(g => g.key === view.tab) : null;
  if (guide) renderBtsChecklist(section, guide, data);
  else tdRenderGrid(section, data);
}

function renderBtsChecklist(section, guide, data) {
  // 3직급(원장·교실장·코칭매니저) 7대 업무 체크판은 지점이 스스로 체크합니다.
  // 팀장·뷰어는 전 지점을 보고/고칠 수 있고, 일반 지점(원장님) 계정은 본인 지점 칸만 "보이고" 고칠 수 있습니다
  // (다른 지점 칸은 화면에서 아예 빠집니다).
  // (주의: Firestore 읽기·쓰기 권한은 이 폴더 전체 단위로만 열리므로, 다른 지점 칸을 숨기는 것은
  //  이 화면의 UI 단에서만 막는 것이며 — 기존 "팀장 코멘트" 기능과 같은 방식입니다.)
  const isLeader = state.profile.role === "leader";
  const isViewer = state.profile.role === "viewer";
  const myBranchId = state.profile.branchId;
  const canEditBranch = (bid) => isLeader || (!isViewer && bid === myBranchId);
  const anyEditable = isLeader || !isViewer;
  const allBranches = tdBranches();
  // 일반 지점(원장님) 계정은 다른 지점 점수를 아예 볼 수 없게, 본인 지점 칸만 화면에 내보냅니다.
  const branches = canViewAllRole() ? allBranches : allBranches.filter(b => b.id === myBranchId);
  const showAvgCol = branches.length > 1;
  const bd = data.branches || {};
  const gkey = guide.key;
  const cell = "border-bottom:1px solid var(--border);border-right:1px solid var(--border);padding:0;text-align:center;vertical-align:middle;background:#fff;";
  const rowHead = "position:sticky;left:0;z-index:1;background:#fff;text-align:left;padding:8px 12px;min-width:240px;font-weight:600;color:var(--text-main);font-size:12.5px;text-transform:none;letter-spacing:0;border-bottom:1px solid var(--border);border-right:2px solid var(--border);";
  const sectionRow = (label) => `<tr><th colspan="${branches.length + (showAvgCol ? 2 : 1)}" style="background:#F2F6EE;text-align:left;padding:7px 12px;font-size:12px;font-weight:800;color:var(--text-muted);text-transform:none;letter-spacing:.02em;border-bottom:1px solid var(--border);">${label}</th></tr>`;
  const btsOf = (bid) => ((bd[bid] || {}).bts || {})[gkey] || {};

  // 이번 회차 지점별 평균 점수 요약 (원장님 계정에는 본인 지점 칸만)
  document.getElementById("tdDist").innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
    <b style="font-size:13px;margin-right:4px;">이번 회차 ${escapeHtml(guide.label)} 평균 점수(1~5)</b>
    ${branches.map(b => {
      const avg = tdAvg(Object.values(btsOf(b.id)));
      return `<span class="pill" style="background:#fff;border:1px solid var(--border);color:var(--text-main);font-size:12px;padding:4px 10px;">${escapeHtml(b.name)} ${avg}</span>`;
    }).join("")}
  </div>`;

  let html = `<table style="border-collapse:separate;border-spacing:0;min-width:820px;font-size:13px;">
    <thead><tr>
      <th style="${rowHead}position:sticky;top:0;z-index:9;color:var(--text-muted);font-size:12px;">체크 항목 (3대 원칙)</th>
      ${branches.map(b => `<th style="${cell}position:sticky;top:0;z-index:7;min-width:76px;color:var(--text-main);font-size:13px;padding:8px 4px;text-transform:none;">${escapeHtml(b.name)}</th>`).join("")}
      ${showAvgCol ? `<th style="${cell}position:sticky;top:0;z-index:7;min-width:60px;color:var(--text-main);font-size:12px;text-transform:none;">평균</th>` : ""}
    </tr></thead><tbody>`;

  guide.tasks.forEach(t => {
    html += sectionRow(`${t.num}. ${escapeHtml(t.title)} <span style="font-weight:400;">— ${escapeHtml(t.subtitle)}</span>`);
    t.principles.forEach((p, idx) => {
      const itemId = `${t.num}_${idx + 1}`;
      const vals = [];
      html += `<tr><th style="${rowHead}"><span style="color:var(--text-muted);font-weight:700;margin-right:4px;">${idx + 1}.</span>${escapeHtml(p)}</th>`;
      branches.forEach(b => {
        const v = btsOf(b.id)[itemId] || 0; if (v) vals.push(v);
        html += `<td style="${cell}${btsLevelStyle(v)}">${tdScoreSelect(`data-bts-score="${b.id}" data-item="${itemId}" aria-label="${escapeHtml(b.name)} ${escapeHtml(p)}"`, v, !canEditBranch(b.id))}</td>`;
      });
      if (showAvgCol) html += `<td style="${cell}font-weight:700;color:var(--text-muted);">${tdAvg(vals)}</td>`;
      html += `</tr>`;
    });
  });
  html += `<tr><th style="${rowHead}border-top:2px solid var(--border);">전체 평균</th>${branches.map(b => {
    return `<td style="${cell}border-top:2px solid var(--border);font-weight:800;padding:8px 4px;">${tdAvg(Object.values(btsOf(b.id)))}</td>`;
  }).join("")}${showAvgCol ? `<td style="${cell}border-top:2px solid var(--border);"></td>` : ""}</tr>`;
  html += `</tbody></table>`;

  const wrap = document.getElementById("tdGridWrap");
  wrap.innerHTML = html;
  if (!anyEditable) return;
  wrap.querySelectorAll("[data-bts-score]:not([disabled])").forEach(sel => {
    sel.onchange = () => tdSave(section, { branches: { [sel.dataset.btsScore]: { bts: { [gkey]: { [sel.dataset.item]: Number(sel.value) || null } } } } });
  });
}

function tdScoreSelect(attrs, v, disabled) {
  return `<select ${attrs} ${disabled ? "disabled" : ""} style="width:100%;min-height:38px;border:none;background:transparent;font:inherit;font-weight:700;text-align:center;text-align-last:center;color:inherit;cursor:${disabled ? "default" : "pointer"};">
    ${[0, 1, 2, 3, 4, 5].map(n => `<option value="${n}" ${n === (v || 0) ? "selected" : ""}>${n ? n : "–"}</option>`).join("")}
  </select>`;
}

function tdRenderGrid(section, data) {
  // "원장 팀 진단" 메인 표(건강도·성장단계·원장숙련도 등)는 BTS 체크판을 지점에 열어주더라도
  // 항상 팀장만 고칠 수 있게 고정합니다. (이 탭은 애초에 팀장·뷰어에게만 보이지만, 이중 안전장치)
  const canEdit = state.profile.role === "leader";
  const branches = tdBranches();
  const leaders = tdLeaders();
  const bd = data.branches || {};
  const ld = data.leaders || {};
  const cell = "border-bottom:1px solid var(--border);border-right:1px solid var(--border);padding:0;text-align:center;vertical-align:middle;background:#fff;";
  const rowHead = "position:sticky;left:0;z-index:1;background:#fff;text-align:left;padding:8px 12px;min-width:170px;font-weight:700;color:var(--text-main);font-size:13px;text-transform:none;letter-spacing:0;border-bottom:1px solid var(--border);border-right:2px solid var(--border);";
  // 구분·지점·원장 머리글 3개 행을 세로로 스크롤해도 위에 고정해서 보이게 합니다.
  // (표 높이가 길어지는 진단 항목이 많아서, 밑으로 내려가도 어느 지점·원장 칸인지 계속 보이도록)
  const TD_HEAD_ROW_H = [42, 34, 34];
  const TD_HEAD_ROW_TOP = [0, TD_HEAD_ROW_H[0], TD_HEAD_ROW_H[0] + TD_HEAD_ROW_H[1]];
  const tdStickyHead = (i) => `position:sticky;top:${TD_HEAD_ROW_TOP[i]}px;height:${TD_HEAD_ROW_H[i]}px;box-sizing:border-box;z-index:7;`;
  const tdStickyCorner = (i) => `position:sticky;left:0;top:${TD_HEAD_ROW_TOP[i]}px;height:${TD_HEAD_ROW_H[i]}px;box-sizing:border-box;z-index:9;background:#fff;`;
  const sectionRow = (label) => `<tr><th colspan="${leaders.length + 2}" style="background:#F2F6EE;text-align:left;padding:7px 12px;font-size:12px;font-weight:800;color:var(--text-muted);text-transform:none;letter-spacing:.02em;border-bottom:1px solid var(--border);">${label}</th></tr>`;

  // 분포
  const counts = {};
  branches.forEach(b => { const s = (bd[b.id] || {}).stage || "none"; counts[s] = (counts[s] || 0) + 1; });
  document.getElementById("tdDist").innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
    <b style="font-size:13px;margin-right:4px;">이번 회차 단계 분포</b>
    ${TD_STAGES.map(s => `<span class="pill" style="background:#fff;border:1px solid var(--border);color:var(--text-main);font-size:12px;padding:4px 10px;"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${s.color};margin-right:6px;"></span>${s.name} ${counts[s.id] || 0}곳</span>`).join("")}
    ${counts.none ? `<span class="pill" style="background:#fff;border:1px solid var(--border);color:var(--text-muted);font-size:12px;padding:4px 10px;">미진단 ${counts.none}곳</span>` : ""}
  </div>`;

  let html = `<table style="border-collapse:separate;border-spacing:0;min-width:900px;font-size:13px;">
    <thead>
      <tr><th style="${rowHead}${tdStickyCorner(0)}color:var(--text-muted);font-size:12px;">구분</th>
        ${TD_TEAMS.map(t => `<th colspan="${t.branches.reduce((n, b) => n + b.leaders.length, 0)}" style="${cell}${tdStickyHead(0)}background:${t.bg};color:#2A2230;font-weight:800;padding:8px 4px;text-transform:none;">${t.name}</th>`).join("")}
        <th rowspan="3" style="${cell}position:sticky;top:0;z-index:7;min-width:64px;font-size:12px;text-transform:none;">평균</th></tr>
      <tr><th style="${rowHead}${tdStickyCorner(1)}">지점</th>
        ${branches.map(b => `<th colspan="${b.leaders.length}" style="${cell}${tdStickyHead(1)}color:var(--text-main);font-size:14px;padding:8px 4px 2px;border-bottom:none;text-transform:none;">${escapeHtml(b.name)}</th>`).join("")}</tr>
      <tr><th style="${rowHead}${tdStickyCorner(2)}">원장</th>
        ${leaders.map(l => `<th style="${cell}${tdStickyHead(2)}font-weight:500;font-size:12.5px;padding:0 4px 8px;text-transform:none;">${escapeHtml(l.name)}</th>`).join("")}</tr>
    </thead><tbody>`;

  // 팀 단계
  html += sectionRow("팀 진단 (지점 단위)");
  TD_STAGES.forEach(st => {
    html += `<tr><th style="${rowHead}"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${st.color};margin-right:8px;"></span>${st.name}</th>`;
    branches.forEach(b => {
      const on = (bd[b.id] || {}).stage === st.id;
      html += `<td colspan="${b.leaders.length}" style="${cell}">
        <button type="button" data-td-stage="${b.id}" data-stage="${st.id}" ${canEdit ? "" : "disabled"} aria-pressed="${on}"
          style="all:unset;box-sizing:border-box;display:flex;width:100%;min-height:38px;align-items:center;justify-content:center;cursor:${canEdit ? "pointer" : "default"};font-size:12.5px;${on ? `background:${st.color};color:#fff;font-weight:800;` : "color:var(--text-muted);"}">
          ${on ? "✓ " + st.name : `<span style="width:13px;height:13px;border-radius:50%;border:1.5px solid #B9C0CC;"></span>`}</button></td>`;
    });
    html += `<td style="${cell}"></td></tr>`;
  });

  // 지점 건강도
  html += sectionRow("지점 건강도 (1–5, 지점 단위)");
  TD_HEALTH.forEach(h => {
    const vals = [];
    html += `<tr><th style="${rowHead}">${h.name}<small style="display:block;font-weight:400;color:var(--text-muted);font-size:11.5px;">${h.desc}</small></th>`;
    branches.forEach(b => {
      const v = ((bd[b.id] || {}).health || {})[h.id] || 0; if (v) vals.push(v);
      html += `<td colspan="${b.leaders.length}" style="${cell}${tdCellStyle(v)}">${tdScoreSelect(`data-td-health="${b.id}" data-item="${h.id}" aria-label="${escapeHtml(b.name)} ${h.name}"`, v, !canEdit)}</td>`;
    });
    html += `<td style="${cell}font-weight:700;color:var(--text-muted);">${tdAvg(vals)}</td></tr>`;
  });
  html += `<tr><th style="${rowHead}">건강도 평균</th>${branches.map(b => {
    const hs = (bd[b.id] || {}).health || {};
    return `<td colspan="${b.leaders.length}" style="${cell}font-weight:800;padding:8px 4px;">${tdAvg(TD_HEALTH.map(h => hs[h.id]))}</td>`;
  }).join("")}<td style="${cell}"></td></tr>`;

  // 회사 성장 단계 (그라이너)
  html += sectionRow("회사 성장 단계 진단 (그라이너 모델, 지점 단위 · 해당하면 O)");
  TD_GROWTH.forEach(s => {
    s.items.forEach((it, idx) => {
      const tag = it.type === "f"
        ? `<span style="font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:4px;background:${s.color};color:#fff;margin-right:6px;">${s.stage}단계 특징</span>`
        : `<span style="font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:4px;border:1px solid #C9483B;color:#C9483B;margin-right:6px;">${s.stage}단계 위기</span>`;
      const topBorder = idx === 0 ? "border-top:2px solid var(--border);" : "";
      html += `<tr><th style="${rowHead}${topBorder}">${tag}${it.name}<small style="display:block;font-weight:400;color:var(--text-muted);font-size:11.5px;margin-top:2px;">${it.desc}</small></th>`;
      branches.forEach(b => {
        const on = !!(((bd[b.id] || {}).growth || {})[it.id]);
        const onStyle = it.type === "f" ? `background:${s.color};color:#fff;` : "background:#FBE3E0;color:#C9483B;";
        html += `<td colspan="${b.leaders.length}" style="${cell}${topBorder}">
          <button type="button" data-td-growth="${b.id}" data-item="${it.id}" ${canEdit ? "" : "disabled"} aria-pressed="${on}" aria-label="${escapeHtml(b.name)} ${it.name}"
            style="all:unset;box-sizing:border-box;display:flex;width:100%;min-height:38px;align-items:center;justify-content:center;cursor:${canEdit ? "pointer" : "default"};font-size:14px;font-weight:800;${on ? onStyle : "color:#B9C0CC;"}">${on ? "O" : "·"}</button></td>`;
      });
      html += `<td style="${cell}${topBorder}"></td></tr>`;
    });
  });
  html += `<tr><th style="${rowHead}border-top:2px solid var(--border);">성장 단계 판정<small style="display:block;font-weight:400;color:var(--text-muted);font-size:11.5px;">자동 계산 · 특징 O 수(1/2/3/4단계)</small></th>${branches.map(b => {
    const j = tdGrowthJudge((bd[b.id] || {}).growth);
    const body = j
      ? `<b style="display:inline-block;padding:2px 8px;border-radius:999px;background:${j.color};color:#fff;font-size:12px;">${j.label}</b>
         <small style="display:block;color:var(--text-muted);margin-top:3px;">${j.feat.join(" / ")}</small>
         ${j.notes.map(n => `<small style="display:block;font-weight:700;color:${n.startsWith("⚠") ? "#C9483B" : "var(--text-main)"};margin-top:2px;">${n}</small>`).join("")}`
      : `<span style="color:var(--text-muted);">–</span>`;
    return `<td colspan="${b.leaders.length}" style="${cell}border-top:2px solid var(--border);padding:8px 4px;font-size:12.5px;">${body}</td>`;
  }).join("")}<td style="${cell}border-top:2px solid var(--border);"></td></tr>`;

  // 원장 7대 업무
  html += sectionRow("원장 7대 업무 숙련도 (1–5)");
  TD_TASKS.forEach(t => {
    const vals = [];
    html += `<tr><th style="${rowHead}">${t.name}</th>`;
    leaders.forEach(l => {
      const v = ((ld[l.id] || {}).scores || {})[t.id] || 0; if (v) vals.push(v);
      html += `<td style="${cell}${tdCellStyle(v)}">${tdScoreSelect(`data-td-score="${l.id}" data-item="${t.id}" aria-label="${escapeHtml(l.name)} ${t.name}"`, v, !canEdit)}</td>`;
    });
    html += `<td style="${cell}font-weight:700;color:var(--text-muted);">${tdAvg(vals)}</td></tr>`;
  });
  html += `<tr><th style="${rowHead}">원장 평균</th>${leaders.map(l => {
    const sc = (ld[l.id] || {}).scores || {};
    return `<td style="${cell}font-weight:800;padding:8px 4px;">${tdAvg(TD_TASKS.map(t => sc[t.id]))}</td>`;
  }).join("")}<td style="${cell}"></td></tr>`;

  // 코칭 메모
  html += `<tr><th style="${rowHead}">코칭 메모<small style="display:block;font-weight:400;color:var(--text-muted);font-size:11.5px;">지점 단위</small></th>
    ${branches.map(b => `<td colspan="${b.leaders.length}" style="${cell}"><textarea data-td-note="${b.id}" ${canEdit ? "" : "readonly"} placeholder="관찰, 다음 개입…"
      style="width:100%;min-height:64px;border:none;resize:vertical;background:transparent;font:inherit;font-size:12.5px;padding:8px;">${escapeHtml((bd[b.id] || {}).note || "")}</textarea></td>`).join("")}
    <td style="${cell}"></td></tr>`;

  html += `</tbody></table>`;
  const wrap = document.getElementById("tdGridWrap");
  wrap.innerHTML = html;
  if (!canEdit) return;

  wrap.querySelectorAll("[data-td-stage]").forEach(btn => {
    btn.onclick = () => {
      const bid = btn.dataset.tdStage;
      const on = (bd[bid] || {}).stage === btn.dataset.stage;
      tdSave(section, { branches: { [bid]: { stage: on ? null : btn.dataset.stage } } });
    };
  });
  wrap.querySelectorAll("[data-td-growth]").forEach(btn => {
    btn.onclick = () => {
      const bid = btn.dataset.tdGrowth;
      const on = !!(((bd[bid] || {}).growth || {})[btn.dataset.item]);
      tdSave(section, { branches: { [bid]: { growth: { [btn.dataset.item]: on ? null : true } } } });
    };
  });
  wrap.querySelectorAll("[data-td-health]").forEach(sel => {
    sel.onchange = () => tdSave(section, { branches: { [sel.dataset.tdHealth]: { health: { [sel.dataset.item]: Number(sel.value) || null } } } });
  });
  wrap.querySelectorAll("[data-td-score]").forEach(sel => {
    sel.onchange = () => tdSave(section, { leaders: { [sel.dataset.tdScore]: { scores: { [sel.dataset.item]: Number(sel.value) || null } } } });
  });
  wrap.querySelectorAll("[data-td-note]").forEach(ta => {
    ta.onchange = () => tdSave(section, { branches: { [ta.dataset.tdNote]: { note: ta.value } } }, true);
  });
}

async function tdSave(section, patch, quiet) {
  const view = tdViewState[section.key];
  try {
    await setDoc(doc(db, "folderEntries", tdDocId(section, view.round)), {
      folderId: section.folderId, kind: "teamDiag", round: view.round,
      ...patch,
      updatedAt: new Date().toISOString(), updatedBy: state.profile.name || ""
    }, { merge: true });
    showToast("저장되었습니다.");
    if (!quiet) tdRefresh(section);
  } catch (err) {
    alert("저장 중 오류가 발생했습니다: " + err.message);
  }
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, m => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[m]));
}
function showToast(msg) {
  const root = document.getElementById("toastRoot");
  root.innerHTML = `<div class="toast">${msg}</div>`;
  setTimeout(() => root.innerHTML = "", 2200);
}
