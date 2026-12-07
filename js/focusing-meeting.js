/* ===================== 월간 지표·포커싱 미팅 =====================
   "지점·구성원 지표분석"(metricData)의 숫자는 그대로 가져와서 보여주고,
   이 화면에는 해석(①)과 포커싱 수립·점검(②~④), 팀장 코멘트(⑤)만 기록합니다.

   저장 구조 (Firestore, 문서 id = `${지점명}_${YYYY-MM}`):
     focusingMeeting/{id}       - pick, why, member, reflect[], prog[], next[], lead{},
                                   snap{}, snapAt, slCount, impCount, branchName, ym, updatedAt
                                   → 팀장·뷰어 전체 열람, 해당 지점 팀원은 자기 지점만.
     focusingMeetingNames/{id}  - sl[](셀프리더 잘 쓰는 학생), imp[](임팩트 학생 후보)
                                   → 팀장 + 해당 지점 팀원만 열람 (뷰어는 숫자만 보고 이름은 못 봄).
   두 컬렉션으로 나눈 이유: "팀장 모아보기"는 뷰어(이사님)도 볼 수 있어야 하지만,
   학생 이름이 든 명단은 그 지점 원장님과 팀장만 봐야 하기 때문입니다 (firestore.rules 참고).
================================================================ */
import { buildModel, loadPayload, kv, BRANCH_ORDER, shortBranch, ymAdd } from "./deep-metric.js";

const FOCUS_KPI = [
  { m: "월말", l: "월말 학생" },
  { m: "신규/복회", l: "신규/복회" },
  { m: "전체종료", l: "전체종료" },
  { m: "이탈율", l: "이탈율", pct: true, low: true },
  { m: "초기이탈율", l: "초기이탈율", pct: true, low: true },
  { m: "누적이탈율", l: "누적이탈율", pct: true, low: true },
  { m: "프리미엄율", l: "프리미엄율", pct: true },
  { m: "월말콤마", l: "월말콤마" },
  { m: "임팩트학생후보", l: "임팩트 학생 후보", calc: true },
  { m: "셀프리더활용률", l: "셀프리더 활용률", pct: true, calc: true },
];
const FK = Object.fromEntries(FOCUS_KPI.map(k => [k.m, k]));
const LIGHT = { g: ["초록", "var(--green-deep, #2f9e5b)"], o: ["주황", "#e08a12"], r: ["빨강", "var(--danger, #d23b2a)"] };
const SL_CRITERIA_DEFAULT = "지난달 4주 중 3주 이상, 주간 계획과 매일 실행 체크를 스스로 기록하고 매니저 피드백을 반영한 학생";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mLabel = ym => { const [y, m] = ym.split("-").map(Number); return `${y}년 ${m}월`; };
const mShort = ym => `${Number(ym.slice(5))}월`;
const fmt = (v, m) => (v == null || Number.isNaN(v)) ? "—" : (m === "임팩트학생후보" ? v + "명" : (FK[m]?.pct ? (v * 100).toFixed(1) + "%" : (Number.isInteger(v) ? String(v) : v.toFixed(1))));
const fmtD = (d, m) => { if (d == null || Number.isNaN(d)) return "—"; const s = d > 0 ? "+" : d < 0 ? "−" : "±"; const a = Math.abs(d); return s + (FK[m]?.pct ? (a * 100).toFixed(1) + "%p" : (Number.isInteger(a) ? a : a.toFixed(1))); };
const tone = (d, m) => (d == null || Math.abs(d) < (FK[m]?.pct ? 0.005 : 0.5)) ? "eq" : ((d > 0) !== !!FK[m]?.low ? "dn" : "up");
const toneColor = { up: "var(--green-deep, #2f9e5b)", dn: "var(--danger, #d23b2a)", eq: "var(--text-muted)" };
const nowYm = () => new Date().toISOString().slice(0, 7);
const metricLabel = p => p.metric === ETC_METRIC ? (p.customMetric || "기타") : (FK[p.metric]?.l || p.metric);

function monthRange() {
  const n = nowYm();
  const out = [];
  for (let i = -14; i <= 1; i++) out.push(ymAdd(n, i));
  return out;
}

const ETC_METRIC = "__etc__";
function blankPlan() { return { title: "", metric: "", target: "", a: ["", "", ""], owner: "", customMetric: "" }; }
function blankMain() { return { pick: "", why: "", member: "", reflect: [], prog: [], next: [], lead: {}, snap: null, snapAt: "" }; }
function blankNames() { return { sl: [], imp: [] }; }

function injectStyle() {
  if (document.getElementById("fmStyle")) return;
  const st = document.createElement("style");
  st.id = "fmStyle";
  st.textContent = `
  .fm-chain{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:0 0 14px;border:1.5px solid var(--border);border-radius:12px;overflow:hidden;background:#fff}
  .fm-chain div{padding:12px 14px;border-right:1px solid var(--border)}
  .fm-chain div:last-child{border-right:0;background:#F4FAEF}
  .fm-chain b{display:block;font-size:12px;color:var(--brick,#c8371e)}
  .fm-chain span{font-size:14px;font-weight:700}
  .fm-chain small{display:block;color:var(--text-muted);font-size:12px}
  @media(max-width:640px){.fm-chain{grid-template-columns:1fr}.fm-chain div{border-right:0;border-bottom:1px solid var(--border)}}
  .fm-src{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:12px;color:var(--text-muted);background:#F4FAEF;border-radius:10px;padding:8px 12px;margin-bottom:10px;}
  .fm-kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin:8px 0}
  .fm-kpi{border:1.5px solid var(--border);border-radius:10px;padding:9px 11px;cursor:pointer;background:#fff;text-align:left;font:inherit;}
  .fm-kpi[aria-pressed=true]{border:2px solid var(--brick,#c8371e);padding:8px 10px}
  .fm-kpi small{display:block;color:var(--text-muted);font-size:11.5px}
  .fm-kpi strong{font-size:19px;display:block;white-space:nowrap}
  .fm-kpi em{font-style:normal;font-size:11.5px;display:block;white-space:nowrap}
  .fm-ins{margin:8px 0 0;padding:10px 12px 10px 28px;border-radius:10px;background:#F4FAEF;font-size:13.5px}
  .fm-ins li{margin:3px 0}
  .fm-card{border:1.5px solid var(--border);border-radius:10px;padding:12px 14px;margin-top:10px}
  .fm-card h3{font-size:15.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 6px;}
  .fm-tag{font-size:12px;font-weight:700;padding:2px 9px;border-radius:99px;background:#F4FAEF;color:var(--text-muted)}
  .fm-meas{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:8px;padding:8px 10px;border-radius:8px;background:#F4FAEF;font-size:12.5px}
  .fm-meas b{font-size:15px;white-space:nowrap}
  .fm-g2{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}
  .fm-g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 12px}
  @media(max-width:640px){.fm-g2,.fm-g3{grid-template-columns:1fr}}
  /* 라벨이 입력칸 옆으로 흘러들어가지 않게 (기존 앱은 .field label에만 이 규칙이 있어서, 이 화면 전용으로 따로 둡니다) */
  #fmBody label{display:block;font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:6px;}
  #fmBody input,#fmBody select,#fmBody textarea{width:100%;box-sizing:border-box;font:inherit;padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-top:0;}
  #fmBody textarea{min-height:56px;resize:vertical;}
  .fm-lights{display:flex;gap:6px;flex-wrap:wrap}
  .fm-lights button{min-height:36px;padding:0 12px;border-radius:99px;border:1px solid var(--border);background:#fff;cursor:pointer;display:flex;gap:6px;align-items:center;font-size:12.5px;font:inherit;}
  .fm-dot{width:10px;height:10px;border-radius:50%;display:inline-block;flex:none}
  .fm-lights button[aria-pressed=true]{border-color:currentColor;font-weight:700}
  .fm-weeks{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px}
  @media(max-width:640px){.fm-weeks{grid-template-columns:1fr}}
  .fm-wk{background:#F4FAEF;border-radius:8px;padding:8px 10px}
  .fm-wk b{font-size:12.5px}
  .fm-sl{margin-top:14px;padding-top:12px;border-top:1px solid var(--border)}
  .fm-slh{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
  .fm-slh h3{font-size:14.5px;display:flex;gap:8px;align-items:center;margin:0;}
  .fm-slr{display:grid;grid-template-columns:1.4fr .8fr 1.2fr 80px 34px;gap:6px;margin-top:6px;align-items:center}
  #fmBody .fm-slr input{font:inherit;font-size:12.5px;padding:6px 8px;border:1px solid var(--border);border-radius:6px;width:100%;}
  .fm-slr .fm-bd{font-size:11.5px;white-space:nowrap;text-align:center;padding:3px 6px;border-radius:99px;background:#F4FAEF;color:var(--text-muted)}
  .fm-slr .fm-bd.hot{background:var(--brick,#c8371e);color:#fff}
  .fm-slr .fm-bd.nw{color:var(--green-deep,#2f9e5b)}
  .fm-slr button{min-height:30px;border:1px solid var(--border);border-radius:6px;background:#fff;cursor:pointer;color:var(--text-muted)}
  @media(max-width:640px){.fm-slr{grid-template-columns:1.2fr .8fr 34px}.fm-slr input:nth-child(3){grid-column:1/3}}
  .fm-drop{margin:6px 0 0;font-size:12px;color:var(--text-muted)}
  .fm-save{position:sticky;bottom:0;background:linear-gradient(transparent,#fff 35%);padding:14px 0 6px;display:flex;gap:10px;justify-content:flex-end;align-items:center;flex-wrap:wrap}
  .fm-toast{font-size:12.5px;color:var(--text-muted)}
  .fm-crit{margin:6px 0 0;padding:8px 10px;border-left:3px solid var(--brick,#c8371e);background:#F4FAEF;font-size:12.5px;border-radius:0 8px 8px 0}
  .fm-crit span{color:var(--text-muted);font-size:11.5px}
  table.fm-tbl{width:100%;border-collapse:collapse;margin-top:10px;font-size:13px}
  table.fm-tbl th{font-size:11.5px;font-weight:700;color:var(--text-muted);text-align:left;border-bottom:2px solid #222;padding:6px 8px;}
  table.fm-tbl td{border-bottom:1px solid var(--border);padding:9px 8px;vertical-align:top}
  table.fm-tbl td.num,table.fm-tbl th.num{text-align:right;white-space:nowrap}
  .fm-fl{display:flex;gap:5px;align-items:flex-start;margin:2px 0;font-size:12.5px;}
  .fm-st{font-size:12px;white-space:nowrap}.fm-st.no{color:var(--brick,#c8371e)}
  .fm-legend{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--text-muted);margin-top:10px}
  .fm-legend span{display:flex;gap:5px;align-items:center}
  `;
  document.head.appendChild(st);
}

export async function renderFocusingMeeting(main, ctx) {
  injectStyle();
  const { section, state, db, doc, getDoc, setDoc, collection, getDocs, query, where, COLOR_HEX, isLeader, canViewAll } = ctx;

  main.innerHTML = `<div class="page-header"><div>
      <h1><span class="badge" style="background:${COLOR_HEX?.[section.color] || "var(--blue-bright)"}"></span>${esc(section.label)}</h1>
      <p>${esc(section.desc)}</p></div></div>
    <div id="fmBody"><div class="card"><div class="empty-state">데이터를 불러오는 중...</div></div></div>`;
  const body = document.getElementById("fmBody");

  let payload, model;
  try { payload = await loadPayload(ctx); model = buildModel(payload); }
  catch (e) { body.innerHTML = `<div class="card"><div class="empty-state">${esc(e.message)}</div></div>`; return; }

  const myBranch = shortBranch(state.profile.branchName);
  const branches = canViewAll ? BRANCH_ORDER.slice() : [myBranch].filter(b => BRANCH_ORDER.includes(b));
  if (!branches.length) {
    body.innerHTML = `<div class="card"><div class="empty-state">이 화면은 지점·구성원 지표분석에 연결된 지점(${BRANCH_ORDER.join("·")})만 쓸 수 있어요. 소속 지점이 아직 연결되지 않았습니다.</div></div>`;
    return;
  }
  const MONTHS = monthRange();
  const ui = { view: "form", branch: branches[0], month: nowYm() };
  if (!MONTHS.includes(ui.month)) MONTHS.push(ui.month);

  // 학생 명단(focusingMeetingNames)은 팀장 + 해당 지점 팀원만 읽을 수 있습니다(뷰어 제외) — firestore.rules 참고.
  // 그래서 "팀장 모아보기"에서 다른 지점 명단을 열람 권한이 없는 뷰어가 조회하면 permission-denied가 나므로,
  // 허용된 범위에서만 names 컬렉션을 불러오고, 나머지는 main 문서에 저장해둔 slCount/impCount 숫자로 대체합니다.
  function canReadNamesOf(branch) { return isLeader || branch === myBranch; }

  // 지점별 Firestore 캐시: cache[branch] = { main:{ym:doc}, names:{ym:doc}|null, namesLoaded:bool, mainLoaded:bool }
  const cache = {};
  function ensureCache(branch) { return cache[branch] || (cache[branch] = { main: {}, names: {}, mainLoaded: false, namesLoaded: false }); }
  async function ensureBranchMain(branch) {
    const c = ensureCache(branch);
    if (c.mainLoaded) return c;
    const snap = await getDocs(query(collection(db, "focusingMeeting"), where("branchName", "==", branch)));
    snap.forEach(d => { c.main[d.data().ym] = d.data(); });
    c.mainLoaded = true;
    return c;
  }
  async function ensureBranchNames(branch) {
    const c = ensureCache(branch);
    if (c.namesLoaded || !canReadNamesOf(branch)) return c;
    const snap = await getDocs(query(collection(db, "focusingMeetingNames"), where("branchName", "==", branch)));
    snap.forEach(d => { c.names[d.data().ym] = d.data(); });
    c.namesLoaded = true;
    return c;
  }
  async function ensureBranchLoaded(branch) {
    await ensureBranchMain(branch);
    await ensureBranchNames(branch);
    return cache[branch];
  }
  function recMain(branch, ym) { const c = cache[branch]; const v = c?.main[ym]; return v ? JSON.parse(JSON.stringify(v)) : blankMain(); }
  function recNames(branch, ym) { const c = cache[branch]; const v = c?.names[ym]; return v ? JSON.parse(JSON.stringify(v)) : blankNames(); }
  // 이름 목록을 못 불러온(= 권한이 없는) 지점·달은 main 문서의 slCount/impCount로 대체합니다.
  function slCountOf(branch, ym) {
    const c = cache[branch];
    if (c?.namesLoaded) return (c.names[ym]?.sl || []).filter(x => x.name).length;
    return c?.main[ym]?.slCount ?? null;
  }
  function impCountOf(branch, ym) {
    const c = cache[branch];
    if (c?.namesLoaded) return (c.names[ym]?.imp || []).filter(x => x.name).length;
    return c?.main[ym]?.impCount ?? null;
  }

  // 현재 편집 중인 branch+month의 작업용 사본 (저장 전까지 여기서만 바뀝니다)
  let draft = null; // { main, names, dirty }
  function loadDraft() {
    draft = { main: recMain(ui.branch, ui.month), names: recNames(ui.branch, ui.month), dirty: false };
  }

  // ---- metricData 기반 지표값 ----
  function denom(branch, ym) {
    const recs = model.M.filter(r => r.branch === branch && r.ym === ym && r.area === "상담관리");
    if (!recs.length) return null;
    return recs.reduce((a, r) => a + (r.finish || 0), 0);
  }
  function impOf(branch, ym) { return impCountOf(branch, ymAdd(ym, 1)); } // ym월 임팩트 후보 수 = ym+1월 미팅 기록의 imp 명단
  function slRate(branch, ym) {
    const d = denom(branch, ym);
    const n = slCountOf(branch, ymAdd(ym, 1));
    return (d != null && n != null) ? (d ? n / d : 0) : null;
  }
  function mv(branch, ym, m) {
    if (m === "임팩트학생후보") return impOf(branch, ym);
    if (m === "셀프리더활용률") return slRate(branch, ym);
    const [y, mo] = ym.split("-").map(Number);
    return kv(model, branch, m, y, mo);
  }
  function hasMetricMonth(branch, ym) {
    const [y, mo] = ym.split("-").map(Number);
    return model.B[branch]?.["월말"]?.[y]?.[mo] !== undefined;
  }

  function judgePlan(p, actual) {
    if (actual == null || p.target === "" || p.target == null) return null;
    const t = Number(p.target);
    const ok = FK[p.metric]?.low ? actual <= t : actual >= t;
    return { ok, gap: actual - t };
  }
  const targetInput = p => (p.target === "" || p.target == null) ? "" : (FK[p.metric]?.pct ? +(p.target * 100).toFixed(2) : p.target);

  function measBox(p, ym, label) {
    const a = mv(ui.branch, ym, p.metric);
    const j = judgePlan(p, a);
    return `<div class="fm-meas"><span>목표 <b>${fmt(Number(p.target), p.metric)}</b></span><span>${esc(label)} <b>${fmt(a, p.metric)}</b></span>${j ? `<span style="color:${j.ok ? toneColor.up : toneColor.dn}"><b>${j.ok ? "달성" : "미달"}</b> (${fmtD(j.gap, p.metric)})</span>` : `<span style="color:var(--text-muted)">${mLabel(ym)} 지표 집계 전</span>`}</div>`;
  }

  // 연속 개월 수: 이번 기록 바로 이전 달부터 거슬러 가며 같은 이름이 있는 달 수를 셉니다. (해당 지점의 불러온 범위 안에서만)
  function streak(k, name) {
    if (!name) return 0;
    let n = 1, m = ymAdd(ui.month, -1);
    for (let g = 0; g < 36; g++) {
      const names = recNames(ui.branch, m);
      if (!(names[k] || []).some(x => x.name === name)) break;
      n++; m = ymAdd(m, -1);
    }
    return n;
  }

  function canEdit() { return isLeader || (!canViewAll && ui.branch === myBranch); }

  function drawKpis() {
    const ym = ymAdd(ui.month, -1);
    const has = hasMetricMonth(ui.branch, ym);
    const snap = draft.main.snap;
    const srcLabel = has
      ? `<span>기준 <b>${mLabel(ym)}</b> 확정 지표</span><span>${draft.main.snapAt ? `이 기록에 저장된 숫자 · ${esc(draft.main.snapAt)}` : `지점·구성원 지표분석 최신값 (매일 06시 자동 갱신)`}</span>`
      : `<span>${mLabel(ym)} 지표가 아직 지점·구성원 지표분석에 없습니다.</span>`;
    document.getElementById("fmSrc").innerHTML = srcLabel;
    if (!has && !snap) { document.getElementById("fmKpis").innerHTML = ""; document.getElementById("fmIns").innerHTML = ""; return; }
    const ly = ymAdd(ym, -12), pm = ymAdd(ym, -1);
    document.getElementById("fmKpis").innerHTML = FOCUS_KPI.map(k => {
      const v = mv(ui.branch, ym, k.m), vl = mv(ui.branch, ly, k.m), vp = mv(ui.branch, pm, k.m);
      const dp = (v != null && vp != null) ? v - vp : null, dl = (v != null && vl != null) ? v - vl : null;
      return `<button type="button" class="fm-kpi" data-pick="${esc(k.m)}" aria-pressed="${draft.main.pick === k.m}"><small>${esc(k.l)}</small><strong>${fmt(v, k.m)}</strong><em style="color:${toneColor[tone(dp, k.m)]}">전월 ${fmtD(dp, k.m)}</em><em style="color:${toneColor[tone(dl, k.m)]}">전년 ${fmtD(dl, k.m)}</em></button>`;
    }).join("");
    document.querySelectorAll("#fmKpis [data-pick]").forEach(btn => {
      btn.onclick = () => { draft.main.pick = btn.dataset.pick; draft.dirty = true; drawKpis(); };
    });
    const v = (m, yy = ym) => mv(ui.branch, yy, m), o = [];
    const fin = v("월말"), finLy = v("월말", ly);
    if (fin != null && finLy != null) o.push(`월말 학생 <b>${fin}명</b>, 전년 동월 대비 <b style="color:${toneColor[tone(fin - finLy, "월말")]}">${fmtD(fin - finLy, "월말")}명</b>`);
    const ch = v("이탈율"), chLy = v("이탈율", ly);
    if (ch != null && chLy != null && ch - chLy >= 0.01) o.push(`이탈율 ${fmt(ch, "이탈율")}로 전년 동월보다 <b style="color:${toneColor.dn}">${fmtD(ch - chLy, "이탈율")}</b> 높음`);
    const endAll = v("전체종료");
    if (endAll) o.push(`종료 ${endAll}명 중 초기이탈율 ${fmt(v("초기이탈율"), "초기이탈율")}`);
    document.getElementById("fmIns").innerHTML = o.map(s => `<li>${s}</li>`).join("");
  }

  function lightBtns(name, val) {
    return `<div class="fm-lights" role="group" aria-label="신호등">${Object.entries(LIGHT).map(([k, [t, c]]) => `<button type="button" data-light="${esc(name)}" data-v="${k}" aria-pressed="${val === k}" style="color:${c}"><i class="fm-dot" style="background:currentColor"></i>${t}</button>`).join("")}</div>`;
  }
  function bindLights() {
    document.querySelectorAll("[data-light]").forEach(btn => {
      btn.onclick = () => {
        if (!canEdit()) return;
        const [kind, i, w] = btn.dataset.light.split("|");
        if (kind === "reflect") { draft.main.reflect[+i] = draft.main.reflect[+i] || {}; draft.main.reflect[+i].light = btn.dataset.v; }
        else { draft.main.prog[+i] = draft.main.prog[+i] || { w2: {}, w4: {} }; draft.main.prog[+i][w] = draft.main.prog[+i][w] || {}; draft.main.prog[+i][w].light = btn.dataset.v; }
        draft.dirty = true;
        btn.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      };
    });
  }

  function lHead(k) {
    const ym = ymAdd(ui.month, -1);
    if (!canReadNamesOf(ui.branch)) {
      const cntField = k === "sl" ? "slCount" : "impCount";
      const cnt = (k === "sl" ? slCountOf(ui.branch, ui.month) : impCountOf(ui.branch, ui.month)) ?? 0;
      const elc = document.getElementById(cntField); if (elc) elc.textContent = `${cnt}명 (뷰어 권한 · 숫자만)`;
      const denEl = document.getElementById(k === "sl" ? "slDen" : "impDen"); if (denEl) denEl.textContent = "";
      return;
    }
    const prevNames = recNames(ui.branch, ymAdd(ui.month, -1))[k] || [];
    const curNames = (draft.names[k] || []).filter(x => x.name);
    const curSet = new Set(curNames.map(x => x.name));
    const prevFiltered = prevNames.filter(x => x.name);
    const dropped = prevFiltered.filter(x => !curSet.has(x.name)).map(x => x.name);
    const added = curNames.filter(x => !prevFiltered.some(p => p.name === x.name)).length;
    if (k === "sl") {
      const d = denom(ui.branch, ym);
      document.getElementById("slCount").textContent = d ? `${curNames.length}명 / ${d}명 · ${(curNames.length / d * 100).toFixed(1)}%` : `${curNames.length}명`;
      document.getElementById("slDen").textContent = d ? `활용률 분모: ${mShort(ym)} 상담관리 구성원(원장 포함) 월말 합계 ${d}명 · 지점·구성원 지표분석에서 자동 계산` : "상담관리 학생수가 아직 없습니다.";
    } else {
      document.getElementById("impCount").textContent = `${curNames.length}명`;
      document.getElementById("impDen").textContent = prevFiltered.length ? `지난달 ${prevFiltered.length}명 → 이번 ${curNames.length}명 · 새로 들어온 학생 ${added}명, 빠진 학생 ${dropped.length}명` : "지난달 명단이 없습니다.";
    }
    let dp = document.getElementById(k + "Drop");
    if (dp) dp.innerHTML = dropped.length ? `지난달 명단에서 빠진 학생: <b>${dropped.map(esc).join(", ")}</b>` : "";
  }

  function drawList(k) {
    const wrap = document.getElementById(k + "List");
    if (!canReadNamesOf(ui.branch)) {
      wrap.innerHTML = `<div class="empty-state" style="margin-top:4px;">이 지점의 학생 명단은 팀장과 해당 지점 원장님만 볼 수 있어요. (뷰어 권한으로는 숫자만 "팀장 모아보기"에서 볼 수 있어요)</div>`;
      lHead(k);
      return;
    }
    const list = draft.names[k] || (draft.names[k] = []);
    lHead(k);
    wrap.innerHTML = list.length ? `<div class="fm-slr" style="font-size:11.5px;color:var(--text-muted);font-weight:700;"><span>이름</span><span>학년</span><span>담당 매니저</span><span>연속</span><span></span></div>` +
      list.map((x, i) => {
        const st = streak(k, x.name);
        return `<div class="fm-slr">
          <input data-l="${k}" data-i="${i}" data-k="name" value="${esc(x.name)}" maxlength="12" ${canEdit() ? "" : "disabled"}>
          <input data-l="${k}" data-i="${i}" data-k="grade" value="${esc(x.grade || "")}" maxlength="6" placeholder="중2" ${canEdit() ? "" : "disabled"}>
          <input data-l="${k}" data-i="${i}" data-k="mgr" value="${esc(x.mgr || "")}" maxlength="12" ${canEdit() ? "" : "disabled"}>
          <span class="fm-bd${st >= 3 ? " hot" : st === 1 ? " nw" : ""}">${!x.name ? "" : st === 1 ? "신규" : st + "개월 연속"}</span>
          ${canEdit() ? `<button type="button" data-ldel="${k}|${i}">×</button>` : "<span></span>"}
        </div>`;
      }).join("") : `<div class="empty-state" style="margin-top:4px;">아직 적은 학생이 없습니다.</div>`;
    wrap.querySelectorAll("[data-l]").forEach(inp => {
      inp.oninput = () => {
        const i = +inp.dataset.i, kk = inp.dataset.k, kind = inp.dataset.l;
        draft.names[kind][i][kk] = inp.value; draft.dirty = true;
        if (kk === "name") {
          lHead(kind);
          const st = streak(kind, inp.value);
          const row = inp.closest(".fm-slr");
          const bd = row.querySelector(".fm-bd");
          bd.textContent = !inp.value ? "" : st === 1 ? "신규" : st + "개월 연속";
          bd.className = "fm-bd" + (st >= 3 ? " hot" : st === 1 ? " nw" : "");
        }
      };
    });
    wrap.querySelectorAll("[data-ldel]").forEach(btn => {
      btn.onclick = () => { const [k2, i] = btn.dataset.ldel.split("|"); draft.names[k2].splice(+i, 1); draft.dirty = true; drawList(k2); };
    });
  }

  function render() {
    const prev2 = recMain(ui.branch, ymAdd(ui.month, -2)).next || [];
    const prev1 = recMain(ui.branch, ymAdd(ui.month, -1)).next || [];
    const src2 = prev2.filter(p => p.title), src1 = prev1.filter(p => p.title);

    document.getElementById("fmChain").innerHTML = `
      <div><b>② 성찰</b><span>${mLabel(ymAdd(ui.month, -1))} 포커싱</span><small>${mShort(ymAdd(ui.month, -1))} 지표로 결과 자동 판정</small></div>
      <div><b>③ 진행 점검</b><span>${mLabel(ui.month)} 포커싱</span><small>2주차 · 4주차에 업데이트</small></div>
      <div><b>④ 오늘 수립</b><span>${mLabel(ymAdd(ui.month, 1))} 포커싱</span><small>다음 미팅 ③, 다다음 미팅 ②로 이어짐</small></div>`;

    drawKpis();
    drawList("sl"); drawList("imp");
    document.getElementById("fm_why").value = draft.main.why || "";
    document.getElementById("fm_member").value = draft.main.member || "";

    document.getElementById("reflectList").innerHTML = src2.length ? src2.map((p, i) => {
      const x = draft.main.reflect[i] || {};
      return `<div class="fm-card"><h3>${esc(p.title)} <span class="fm-tag">${esc(metricLabel(p))}</span></h3>
        ${measBox(p, ymAdd(ui.month, -1), `${mShort(ymAdd(ui.month, -1))} 실제`)}
        <label style="font-size:12.5px;font-weight:700;display:block;margin:8px 0 4px;">신호등</label>${lightBtns("reflect|" + i, x.light)}
        <div class="fm-g3" style="margin-top:8px;">
          <div><label style="font-size:12px;">잘된 점</label><textarea data-r="reflect" data-i="${i}" data-k="good" maxlength="120" ${canEdit() ? "" : "disabled"}>${esc(x.good)}</textarea></div>
          <div><label style="font-size:12px;">아쉬운 점</label><textarea data-r="reflect" data-i="${i}" data-k="bad" maxlength="120" ${canEdit() ? "" : "disabled"}>${esc(x.bad)}</textarea></div>
          <div><label style="font-size:12px;">다음에 바꿀 것</label><textarea data-r="reflect" data-i="${i}" data-k="change" maxlength="120" ${canEdit() ? "" : "disabled"}>${esc(x.change)}</textarea></div>
        </div></div>`;
    }).join("") : `<div class="empty-state">${mLabel(ymAdd(ui.month, -2))} 미팅에서 세운 포커싱이 없습니다.</div>`;

    document.getElementById("progList").innerHTML = src1.length ? src1.map((p, i) => {
      const x = draft.main.prog[i] || {}; x.w2 = x.w2 || {}; x.w4 = x.w4 || {};
      const wk = (w, t) => `<div class="fm-wk"><b>${t}</b><div style="margin-top:6px">${lightBtns("prog|" + i + "|" + w, x[w].light)}</div>
        <label style="font-size:11.5px;">${w === "w2" ? "진행 상황 · 막힌 지점" : "막힌 지점 · 수정 사항"}</label>
        <textarea data-r="prog" data-i="${i}" data-w="${w}" data-k="note" maxlength="140" ${canEdit() ? "" : "disabled"}>${esc(x[w].note)}</textarea></div>`;
      return `<div class="fm-card"><h3>${esc(p.title)} <span class="fm-tag">${esc(metricLabel(p))}</span></h3>
        <p style="font-size:12px;color:var(--text-muted);margin:2px 0 0;">담당 ${esc(p.owner)} · 실행: ${p.a.filter(Boolean).map(esc).join(" / ")}</p>
        ${measBox(p, ui.month, `${mShort(ui.month)} 현재`)}<div class="fm-weeks">${wk("w2", "2주차 오프라인")}${wk("w4", "4주차 온라인")}</div></div>`;
    }).join("") : `<div class="empty-state">${mLabel(ymAdd(ui.month, -1))} 미팅에서 세운 포커싱이 없습니다.</div>`;

    draft.main.next = draft.main.next && draft.main.next.length ? draft.main.next : [blankPlan()];
    const lastYm = ymAdd(ui.month, -1);
    document.getElementById("planList").innerHTML = draft.main.next.map((p, i) => {
      const cur = p.metric ? mv(ui.branch, lastYm, p.metric) : null;
      return `<div class="fm-card"><h3>포커싱 ${i + 1}${draft.main.next.length > 1 && canEdit() ? ` <button type="button" data-delplan="${i}" class="btn small secondary" style="min-height:30px;padding:0 10px;margin-left:auto;font-weight:500;">삭제</button>` : ""}</h3>
        <label style="font-size:12px;">포커싱</label><input data-r="next" data-i="${i}" data-k="title" value="${esc(p.title)}" maxlength="40" placeholder="한 문장으로" ${canEdit() ? "" : "disabled"}>
        <div class="fm-g3" style="margin-top:8px;">
          <div><label style="font-size:12px;">움직일 지표 (필수)</label><select data-r="next" data-i="${i}" data-k="metric" ${canEdit() ? "" : "disabled"}><option value="">선택</option>${FOCUS_KPI.map(k => `<option value="${esc(k.m)}" ${p.metric === k.m ? "selected" : ""}>${esc(k.l)}</option>`).join("")}<option value="${ETC_METRIC}" ${p.metric === ETC_METRIC ? "selected" : ""}>기타 (직접 입력)</option></select></div>
          <div><label style="font-size:12px;">목표값${FK[p.metric]?.pct ? " (%)" : ""}</label><input type="number" step="any" data-r="next" data-i="${i}" data-k="target" value="${esc(targetInput(p))}" placeholder="${cur != null ? "현재 " + fmt(cur, p.metric) : ""}" ${canEdit() ? "" : "disabled"}></div>
          <div><label style="font-size:12px;">담당</label><input data-r="next" data-i="${i}" data-k="owner" value="${esc(p.owner)}" maxlength="20" ${canEdit() ? "" : "disabled"}></div>
        </div>
        ${p.metric === ETC_METRIC ? `<div style="margin-top:8px;"><label style="font-size:12px;">기타 지표명</label><input data-r="next" data-i="${i}" data-k="customMetric" value="${esc(p.customMetric)}" maxlength="20" placeholder="예: 체험 전환율" ${canEdit() ? "" : "disabled"}></div>` : ""}
        ${cur != null ? `<p style="font-size:11.5px;color:var(--text-muted);margin:6px 0 0;">${mShort(lastYm)} 현재 ${fmt(cur, p.metric)} · ${FK[p.metric].low ? "낮출수록 좋은 지표" : "높일수록 좋은 지표"}</p>` : ""}
        <label style="font-size:12px;display:block;margin-top:8px;">핵심 실행 3가지</label><div class="fm-g3">${[0, 1, 2].map(j => `<input data-r="next" data-i="${i}" data-a="${j}" value="${esc(p.a[j])}" maxlength="40" ${canEdit() ? "" : "disabled"}>`).join("")}</div>
      </div>`;
    }).join("") + (canEdit() ? (draft.main.next.length < 2 ? `<button type="button" id="fmAddPlan" class="btn small secondary" style="margin-top:10px;">포커싱 추가 (최대 2개)</button>` : `<p style="font-size:12px;color:var(--brick,#c8371e);margin-top:8px;">포커싱은 2개까지입니다.</p>`) : "");

    document.getElementById("fm_l_cmt").value = draft.main.lead.cmt || "";
    document.getElementById("fm_l_sup").value = draft.main.lead.sup || "";
    document.getElementById("fm_l_due").value = draft.main.lead.due || "";

    bindInputs(); bindLights();
    const addSl = document.getElementById("fmAddSl"); if (addSl) addSl.onclick = () => { if (!canEdit()) return; draft.names.sl = draft.names.sl || []; draft.names.sl.push({ name: "", grade: "", mgr: "" }); draft.dirty = true; drawList("sl"); };
    const addImp = document.getElementById("fmAddImp"); if (addImp) addImp.onclick = () => { if (!canEdit()) return; draft.names.imp = draft.names.imp || []; draft.names.imp.push({ name: "", grade: "", mgr: "" }); draft.dirty = true; drawList("imp"); };
    const copySl = document.getElementById("fmCopySl"); if (copySl) copySl.onclick = () => copyPrevList("sl");
    const copyImp = document.getElementById("fmCopyImp"); if (copyImp) copyImp.onclick = () => copyPrevList("imp");
    const addPlan = document.getElementById("fmAddPlan"); if (addPlan) addPlan.onclick = () => { draft.main.next.push(blankPlan()); draft.dirty = true; render(); };
    document.querySelectorAll("[data-delplan]").forEach(btn => btn.onclick = () => { draft.main.next.splice(+btn.dataset.delplan, 1); draft.dirty = true; render(); });
  }

  function copyPrevList(k) {
    if (!canEdit()) return;
    const prev = (recNames(ui.branch, ymAdd(ui.month, -1))[k] || []).filter(x => x.name);
    const have = new Set((draft.names[k] || []).map(x => x.name));
    const add = prev.filter(x => !have.has(x.name)).map(x => ({ ...x }));
    draft.names[k] = [...(draft.names[k] || []), ...add];
    draft.dirty = true;
    drawList(k);
    setToast(!prev.length ? "지난달 명단이 없습니다." : add.length ? `지난달 명단에서 ${add.length}명을 더했습니다. 이번 달에 해당하지 않는 학생은 지워 주세요.` : "지난달 학생이 이미 모두 들어 있습니다.");
  }

  function bindInputs() {
    document.getElementById("fm_why").oninput = e => { draft.main.why = e.target.value; draft.dirty = true; };
    document.getElementById("fm_member").oninput = e => { draft.main.member = e.target.value; draft.dirty = true; };
    document.getElementById("fm_l_cmt").oninput = e => { draft.main.lead.cmt = e.target.value; draft.dirty = true; };
    document.getElementById("fm_l_sup").oninput = e => { draft.main.lead.sup = e.target.value; draft.dirty = true; };
    document.getElementById("fm_l_due").oninput = e => { draft.main.lead.due = e.target.value; draft.dirty = true; };
    document.querySelectorAll('[data-r="reflect"]').forEach(t => t.oninput = () => { const i = +t.dataset.i; draft.main.reflect[i] = draft.main.reflect[i] || {}; draft.main.reflect[i][t.dataset.k] = t.value; draft.dirty = true; });
    document.querySelectorAll('[data-r="prog"]').forEach(t => t.oninput = () => { const i = +t.dataset.i, w = t.dataset.w; draft.main.prog[i] = draft.main.prog[i] || { w2: {}, w4: {} }; draft.main.prog[i][w] = draft.main.prog[i][w] || {}; draft.main.prog[i][w][t.dataset.k] = t.value; draft.dirty = true; });
    document.querySelectorAll('[data-r="next"]').forEach(t => {
      t.oninput = () => {
        const i = +t.dataset.i, p = draft.main.next[i];
        if (t.dataset.a != null) { p.a[+t.dataset.a] = t.value; draft.dirty = true; return; }
        if (t.dataset.k === "target") { p.target = t.value === "" ? "" : (FK[p.metric]?.pct ? Number(t.value) / 100 : Number(t.value)); draft.dirty = true; return; }
        p[t.dataset.k] = t.value; draft.dirty = true;
        if (t.dataset.k === "metric") { p.target = ""; if (p.metric !== ETC_METRIC) p.customMetric = ""; render(); }
      };
    });
  }

  function setToast(msg, isErr) {
    const t = document.getElementById("fmToast");
    if (!t) return;
    t.textContent = msg; t.style.color = isErr ? "var(--brick,#c8371e)" : "var(--text-muted)";
  }

  async function save() {
    const bad = (draft.main.next || []).some(p => p.title && (!p.metric || (p.metric === ETC_METRIC && !String(p.customMetric || "").trim()) || p.target === ""));
    if (bad) { setToast("포커싱마다 지표와 목표값을 정해 주세요. (기타 지표는 이름도 적어 주세요)", true); return; }
    const btn = document.getElementById("fmSaveBtn");
    btn.disabled = true; const prevLabel = btn.textContent; btn.textContent = "저장 중...";
    try {
      const ym = ymAdd(ui.month, -1);
      const snap = {};
      [ym, ymAdd(ym, -1), ymAdd(ym, -12)].forEach(k => {
        const [yy, mm] = k.split("-").map(Number);
        if (model.B[ui.branch]?.["월말"]?.[yy]?.[mm] !== undefined) {
          snap[k] = {}; Object.keys(model.B[ui.branch]).forEach(metric => { if (model.B[ui.branch][metric][yy]?.[mm] !== undefined) snap[k][metric] = model.B[ui.branch][metric][yy][mm]; });
        }
      });
      draft.main.snap = snap;
      const n = new Date(); draft.main.snapAt = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")} ${n.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false })}`;
      const id = `${ui.branch}_${ui.month}`;
      const slCount = (draft.names.sl || []).filter(x => x.name).length;
      const impCount = (draft.names.imp || []).filter(x => x.name).length;
      await Promise.all([
        setDoc(doc(db, "focusingMeeting", id), { ...draft.main, branchName: ui.branch, ym: ui.month, slCount, impCount, updatedAt: new Date().toISOString() }),
        setDoc(doc(db, "focusingMeetingNames", id), { ...draft.names, branchName: ui.branch, ym: ui.month, updatedAt: new Date().toISOString() }),
      ]);
      // 캐시 갱신
      cache[ui.branch].main[ui.month] = { ...draft.main, branchName: ui.branch, ym: ui.month, slCount, impCount };
      cache[ui.branch].names[ui.month] = { ...draft.names, branchName: ui.branch, ym: ui.month };
      draft.dirty = false;
      setToast(`${ui.branch} ${mLabel(ui.month)} 저장됨 · 지표 숫자도 함께 기록`);
      drawKpis();
    } catch (err) {
      setToast("저장 실패: " + err.message, true);
    } finally {
      btn.disabled = false; btn.textContent = prevLabel;
    }
  }

  async function renderTeam() {
    const el = document.getElementById("fmTeamWrap");
    el.innerHTML = `<div class="empty-state">불러오는 중...</div>`;
    await Promise.all(branches.map(b => ensureBranchLoaded(b)));
    const ym = ymAdd(ui.month, -1), ly = ymAdd(ym, -12);
    const rows = branches.map(b => {
      const r = recMain(b, ui.month);
      const src = (recMain(b, ymAdd(ui.month, -1)).next || []).filter(p => p.title);
      const cell = m => {
        const v = mv(b, ym, m), l = mv(b, ly, m);
        if (v == null) return "—";
        return `${fmt(v, m)}<br><span style="font-size:12px;color:${toneColor[tone(l == null ? null : v - l, m)]}">${fmtD(l == null ? null : v - l, m)}</span>`;
      };
      const slN = slCountOf(b, ui.month) ?? 0;
      const fl = src.map((p, i) => { const x = (r.prog || [])[i] || {}; const l = (x.w4 && x.w4.light) || (x.w2 && x.w2.light); return `<div class="fm-fl"><i class="fm-dot" style="background:${l ? LIGHT[l][1] : "var(--border)"}"></i><span>${esc(p.title)}</span></div>`; }).join("") || `<span class="fm-st no">수립된 포커싱 없음</span>`;
      const done = r.pick && r.why; const planned = (r.next || []).some(p => p.title && p.metric && p.target !== "");
      return `<tr><td><b>${esc(b)}</b></td><td class="num">${cell("월말")}</td><td class="num">${cell("이탈율")}</td><td class="num">${cell("초기이탈율")}</td>
        <td class="num">${mv(b, ym, "임팩트학생후보") ?? "—"}명</td><td class="num">${fmt(mv(b, ym, "셀프리더활용률"), "셀프리더활용률")}<br><span style="font-size:12px;color:var(--text-muted)">${slN}명</span></td>
        <td>${r.pick ? esc(FK[r.pick]?.l || r.pick) : `<span class="fm-st no">미선택</span>`}</td><td>${fl}</td>
        <td><span class="fm-st${done ? "" : " no"}">${done ? "① 해석 완료" : "① 미작성"}</span><br><span class="fm-st${planned ? "" : " no"}">${planned ? "④ 수립 완료" : "④ 미수립"}</span></td></tr>`;
    });
    el.innerHTML = `<div class="card"><h2>${mLabel(ui.month)} 미팅 · 지점 현황 (${mShort(ym)} 지표)</h2>
      <p style="font-size:12px;color:var(--text-muted);margin:4px 0 0;">지난달 핵심 지표(전년 동월 대비)와 각 지점이 고른 주목 지표, 이번달 포커싱의 최신 신호등을 한 번에 봅니다. 학생 명단(셀프리더·임팩트 후보)은 숫자만 보이고, 이름은 해당 지점 원장님과 팀장만 볼 수 있어요.</p>
      <div style="overflow-x:auto;"><table class="fm-tbl"><thead><tr><th>지점</th><th class="num">월말 학생</th><th class="num">이탈율</th><th class="num">초기이탈율</th><th class="num">임팩트 후보</th><th class="num">셀프리더 활용률</th><th>주목 지표</th><th>이번달 포커싱</th><th>작성</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>
      <div class="fm-legend"><span><i class="fm-dot" style="background:${LIGHT.g[1]}"></i>초록 · 인정</span><span><i class="fm-dot" style="background:${LIGHT.o[1]}"></i>주황 · 개선 논의</span><span><i class="fm-dot" style="background:${LIGHT.r[1]}"></i>빨강 · 즉각 조치</span></div></div>`;
  }

  function setView(v) {
    ui.view = v;
    const onStyle = "border:0;background:var(--blue-deep,#1B5A96);color:#fff;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer;";
    const offStyle = "border:0;background:transparent;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer;";
    const fBtn = document.getElementById("fmVForm"), tBtn = document.getElementById("fmVTeam");
    fBtn.setAttribute("aria-pressed", String(v === "form")); fBtn.style.cssText = v === "form" ? onStyle : offStyle;
    if (tBtn) { tBtn.setAttribute("aria-pressed", String(v === "team")); tBtn.style.cssText = v === "team" ? onStyle : offStyle; }
    document.getElementById("fmFormView").style.display = v === "form" ? "" : "none";
    if (document.getElementById("fmTeamView")) document.getElementById("fmTeamView").style.display = v === "team" ? "" : "none";
    if (v === "team") renderTeam();
  }

  async function draw() {
    await ensureBranchLoaded(ui.branch);
    loadDraft();
    body.innerHTML = `
      <div class="card" style="margin-bottom:14px;">
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <div class="dm-seg" style="display:inline-flex;border:1px solid var(--border);border-radius:9px;overflow:hidden;">
            <button type="button" id="fmVForm" aria-pressed="true" style="border:0;background:var(--blue-deep,#1B5A96);color:#fff;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer;">원장 작성</button>
            ${canViewAll ? `<button type="button" id="fmVTeam" aria-pressed="false" style="border:0;background:transparent;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer;">팀장 모아보기</button>` : ""}
          </div>
          ${branches.length > 1 ? `<select id="fmBranch" style="width:auto;flex:0 1 auto;">${branches.map(b => `<option ${b === ui.branch ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>` : `<strong>${esc(ui.branch)}점</strong>`}
          <select id="fmMonth" style="width:auto;flex:0 1 auto;">${MONTHS.map(m => `<option value="${m}" ${m === ui.month ? "selected" : ""}>${mLabel(m)} 미팅</option>`).join("")}</select>
        </div>
      </div>
      <div id="fmFormView">
        <div class="fm-chain" id="fmChain"></div>
        <div class="card"><h2><span style="color:var(--brick,#c8371e)">①</span> 지난달 지표 읽기 <span style="font-size:12px;font-weight:400;color:var(--text-muted);float:right;">원장 작성 · 숫자는 자동</span></h2>
          <p style="font-size:12.5px;color:var(--text-muted);">지점·구성원 지표분석 화면을 보고 와서 해석만 적습니다. 저장하는 순간의 숫자가 이 기록에 함께 남습니다. 임팩트 학생 후보 수만 자동 집계가 안 돼서 직접 입력합니다.</p>
          <div class="fm-src" id="fmSrc"></div>
          <div class="fm-kpis" id="fmKpis"></div>
          <p style="font-size:12px;color:var(--text-muted);margin:6px 0 0;">카드를 눌러 이번 달 가장 주목할 지표 1개를 고르세요.</p>
          <ul class="fm-ins" id="fmIns"></ul>
          <div class="fm-g2" style="margin-top:8px;">
            <div><label style="font-size:12px;">고른 지표가 그렇게 움직인 이유</label><textarea id="fm_why" maxlength="160" placeholder="한두 줄로" ${canEdit() ? "" : "disabled"}></textarea></div>
            <div><label style="font-size:12px;">구성원 탭에서 확인한 것</label><textarea id="fm_member" maxlength="160" placeholder="평균보다 크게 벗어난 담당, 반복되는 패턴" ${canEdit() ? "" : "disabled"}></textarea></div>
          </div>
          <div class="fm-sl">
            <div class="fm-slh"><h3>셀프리더 잘 쓰는 학생 <span class="fm-tag" id="slCount"></span></h3>${canEdit() ? `<button type="button" id="fmCopySl" class="btn small secondary" style="min-height:30px;">지난달 명단 불러오기</button>` : ""}</div>
            <p style="font-size:12px;color:var(--text-muted);margin:4px 0 2px;" id="slDen"></p>
            <p class="fm-crit"><b>잘 쓰는 기준</b> ${esc(SL_CRITERIA_DEFAULT)} <span>· 팀장이 정한 기준으로 고정</span></p>
            <div id="slList"></div><div id="slDrop" class="fm-drop"></div>
            ${canEdit() ? `<button type="button" id="fmAddSl" class="btn small secondary" style="margin-top:6px;">학생 추가</button>` : ""}
          </div>
          <div class="fm-sl">
            <div class="fm-slh"><h3>임팩트 학생 후보 <span class="fm-tag" id="impCount"></span></h3>${canEdit() ? `<button type="button" id="fmCopyImp" class="btn small secondary" style="min-height:30px;">지난달 명단 불러오기</button>` : ""}</div>
            <p style="font-size:12px;color:var(--text-muted);margin:4px 0 2px;" id="impDen"></p>
            <div id="impList"></div><div id="impDrop" class="fm-drop"></div>
            ${canEdit() ? `<button type="button" id="fmAddImp" class="btn small secondary" style="margin-top:6px;">학생 추가</button>` : ""}
          </div>
          <p style="font-size:11.5px;color:var(--text-muted);margin:10px 0 0;">두 명단 모두 이 지점 원장님과 팀장만 볼 수 있습니다 (뷰어는 숫자만 봄). 연속 개월 수는 이전 달 명단에서 같은 이름을 찾아 자동으로 셉니다.</p>
        </div>
        <div class="card"><h2><span style="color:var(--brick,#c8371e)">②</span> 지난달 포커싱 성찰 <span style="font-size:12px;font-weight:400;color:var(--text-muted);float:right;">원장 작성</span></h2>
          <p style="font-size:12.5px;color:var(--text-muted);">두 달 전에 세운 포커싱입니다. 목표값과 실제값은 지표분석에서 자동으로 비교됩니다.</p>
          <div id="reflectList"></div></div>
        <div class="card"><h2><span style="color:var(--brick,#c8371e)">③</span> 이번달 포커싱 진행 <span style="font-size:12px;font-weight:400;color:var(--text-muted);float:right;">2주차 · 4주차 업데이트</span></h2>
          <p style="font-size:12.5px;color:var(--text-muted);">지난달에 세운 포커싱입니다. 2주차 오프라인에서 한 번, 4주차 온라인에서 한 번 더 점검하고 필요하면 수정합니다.</p>
          <div id="progList"></div></div>
        <div class="card"><h2><span style="color:var(--brick,#c8371e)">④</span> 다음달 포커싱 수립 <span style="font-size:12px;font-weight:400;color:var(--text-muted);float:right;">미팅 중 합의</span></h2>
          <p style="font-size:12.5px;color:var(--text-muted);">최대 2개까지 세웁니다. 지표분석에 있는 지표 중 하나를 고르고 목표값을 정합니다. 그래야 다다음 미팅에 결과가 자동으로 나옵니다.</p>
          <div id="planList"></div></div>
        <div class="card"><h2><span style="color:var(--brick,#c8371e)">⑤</span> 팀장 코멘트 · 지원 약속 <span style="font-size:12px;font-weight:400;color:var(--text-muted);float:right;">팀장 작성</span></h2>
          <label style="font-size:12px;">코멘트</label><textarea id="fm_l_cmt" maxlength="300" ${isLeader ? "" : "disabled"}></textarea>
          <div class="fm-g2" style="margin-top:8px;">
            <div><label style="font-size:12px;">팀장이 지원할 것</label><input id="fm_l_sup" maxlength="80" ${isLeader ? "" : "disabled"}></div>
            <div><label style="font-size:12px;">지원 기한</label><input id="fm_l_due" type="date" ${isLeader ? "" : "disabled"}></div>
          </div>
          ${!isLeader ? `<p style="font-size:11px;color:var(--text-muted);margin:6px 0 0;">이 영역은 팀장만 작성할 수 있어요.</p>` : ""}
        </div>
        <div class="fm-save"><span class="fm-toast" id="fmToast"></span>${canEdit() ? `<button type="button" class="btn" id="fmSaveBtn">저장</button>` : ""}</div>
      </div>
      ${canViewAll ? `<div id="fmTeamView" style="display:none;"><div id="fmTeamWrap"></div></div>` : ""}`;

    document.getElementById("fmVForm").onclick = () => setView("form");
    if (document.getElementById("fmVTeam")) document.getElementById("fmVTeam").onclick = () => setView("team");
    if (branches.length > 1) document.getElementById("fmBranch").onchange = async e => { ui.branch = e.target.value; await draw(); };
    document.getElementById("fmMonth").onchange = async e => { ui.month = e.target.value; await ensureBranchLoaded(ui.branch); loadDraft(); render(); };
    if (document.getElementById("fmSaveBtn")) document.getElementById("fmSaveBtn").onclick = save;
    render();
    setView(ui.view);
  }

  await draw();
}
