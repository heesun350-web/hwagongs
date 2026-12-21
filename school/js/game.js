// 화공과 3년 살아보기 — 게임 로직·데이터
// 디자인 작업 시: face()(캐릭터 그림), 각 render*() 함수의 HTML 마크업만 손대고 계산 로직은 그대로 두세요.
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const R = Math.random, ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = (a) => a[Math.floor(R() * a.length)];
const cl = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

/* =============== 성격 특성 (3개 고르기) =============== */
const TRAITS = {
  maladjust:{ em: "🚪", n: "학교 부적응", d: "학교생활이 잘 맞지 않아 자꾸 빠지게 된다", cat: "생활", m: { dil: -40, will: -15 }, x: ["diligent", "morning", "skipper"] },
  morning:  { em: "🌅", n: "아침형 인간", d: "지각이 거의 없다", cat: "생활", m: { dil: 15 }, x: ["sleepy", "maladjust"] },
  sleepy:   { em: "😴", n: "아침잠 많음", d: "지각 확률 2배", cat: "생활", m: { dil: -10 }, x: ["morning"] },
  skipper:  { em: "🏃", n: "땡땡이 기질", d: "틈만 나면 학교를 째려 한다", cat: "생활", m: { dil: -35 }, x: ["diligent", "maladjust"] },
  diligent: { em: "📏", n: "성실 끝판왕", d: "결석·지각과 거리가 멀다", cat: "생활", m: { dil: 30 }, x: ["skipper", "maladjust"] },
  gamer:    { em: "🎮", n: "게임 덕후", d: "게임 이벤트가 자주 뜬다, 멘탈 회복 빠름", cat: "생활", m: { dil: -8, focus: -5 } },
  phone:    { em: "📱", n: "폰 중독", d: "새벽 숏폼… 집중력이 낮다", cat: "생활", m: { focus: -18 } },
  studious: { em: "📘", n: "공부 체질", d: "의지·기초가 높다", cat: "공부", m: { will: 15, base: 18 }, x: ["weakbase", "apathy"] },
  weakbase: { em: "🧱", n: "기초 부족", d: "중학교 과학·수학이 약하다", cat: "공부", m: { base: -32 }, x: ["studious"] },
  apathy:   { em: "😪", n: "무기력", d: "딱히 하고 싶은 게 없다", cat: "공부", m: { will: -35 }, x: ["goal", "studious"] },
  goal:     { em: "🎯", n: "목표 뚜렷", d: "취업이든 진학이든 목표가 있다", cat: "공부", m: { will: 22 }, x: ["apathy"] },
  short:    { em: "🌀", n: "집중력 짧음", d: "수업 효과가 떨어진다", cat: "공부", m: { focus: -25 }, x: ["deep"] },
  deep:     { em: "🧘", n: "몰입형", d: "한번 빠지면 끝까지 판다", cat: "공부", m: { focus: 25 }, x: ["short"] },
  handy:    { em: "✋", n: "손재주 좋음", d: "실험·실기 효과가 크다", cat: "실습", m: { hand: 25 } },
  careful:  { em: "🔍", n: "꼼꼼함", d: "안전 의식이 잘 자란다", cat: "실습", m: { hand: 8 }, x: ["clumsy"] },
  clumsy:   { em: "🫠", n: "덜렁이", d: "실험실 사고 이벤트가 잦다", cat: "실습", m: { hand: -15 }, x: ["careful"] },
  strong:   { em: "💪", n: "체력왕", d: "체력이 잘 안 닳는다", cat: "몸·마음", m: {} },
  glass:    { em: "🥀", n: "유리 멘탈", d: "멘탈이 1.5배로 깎인다", cat: "몸·마음", m: {}, x: ["tough"] },
  tough:    { em: "🪨", n: "강철 멘탈", d: "웬만해선 안 흔들린다", cat: "몸·마음", m: {}, x: ["glass"] },
  shy:      { em: "😶", n: "소심함", d: "면접·발표가 어렵다", cat: "사람", m: { soc: -25 }, x: ["insider"] },
  insider:  { em: "🗣️", n: "인싸", d: "면접에 강하지만 놀자는 친구가 많다", cat: "사람", m: { soc: 25 }, x: ["shy"] },
  loyal:    { em: "🤝", n: "의리파", d: "친구 부탁을 거절하기 힘들다", cat: "사람", m: { soc: 10 } },
  compete:  { em: "🔥", n: "승부욕", d: "시험·대회에 강하다", cat: "사람", m: { will: 8 } }
};
const has = (t) => !!st && st.traits.includes(t);
// 학교 부적응: 상담·지도로 줄일 수 있는 유급 위험은 모두 합쳐 최대 10%p
const MAX_DOWN = 10;
function riskDown(n) { const d = Math.min(n, MAX_DOWN - (st.riskDown || 0)); if (d > 0) { st.riskDown = (st.riskDown || 0) + d; st.risk = cl(st.risk - d, 5, 95); } return d; }
const CORE = [["will", "의지", "#e0a800"], ["base", "기초", "#2f8f6f"], ["dil", "성실", "#3b7dd8"], ["focus", "집중력", "#7a5af8"], ["hand", "손재주", "#e46a3a"], ["soc", "사교성", "#d84f8c"]];
const STATS = [["aca", "국영수", "#ff9f43"], ["k", "전공기초", "#5fb3ff"], ["pr", "전공실무", "#4fd08a"], ["safe", "안전 의식", "#ffb648"], ["hp", "체력", "#ff8aa1"], ["mt", "멘탈", "#b48cff"]];
const NAME = { cab: "화분기 준비", ilk: "일학습병행 준비", func: "기능사 준비", aca: "국영수", pr: "전공실무", k: "전공기초", safe: "안전", hp: "체력", mt: "멘탈", will: "의지", base: "기초", dil: "성실", focus: "집중력", hand: "손재주", soc: "사교성", haz: "위험물 준비", cab: "화분기 연습", gsat: "GSAT", etc: "기타 자격", field: "현장 경험", univ: "수시 준비" };

const SUR = "김이박최정강조윤장임한오서신권황안송류전홍".split("");
const GIV = { m: ["민준", "서준", "도윤", "예준", "시우", "하준", "주원", "지호", "준우", "현우", "건우", "우진", "선우", "민재", "태윤", "승현"], f: ["서연", "지우", "하윤", "서윤", "민서", "지민", "수아", "예린", "채원", "다은"] };
const MID = { "중상": { base: 24, k: 7, aca: 14, d: "중학교 때 꽤 잘했다" }, "중": { base: 12, k: 4, aca: 7, d: "중학교 때 중간은 했다" }, "중하": { base: 0, k: 0, aca: 0, d: "중학교 때 중간보다 조금 아래" }, "하": { base: -18, k: -3, aca: -5, d: "중학교 공부는 거의 놓았다" } };
const HAIR = ["#1c1c22", "#3a2a1f", "#5a3b25", "#7b4a2a"];
const FIELD = { "코스모텍": "반도체", "세라컴": "환경", "에스와이켐": "정밀화학", "이지켐": "반도체", "바이오시엠": "화장품", "뉴앤뉴": "화장품", "기륭산업": "정밀화학" };
const COMPANY = Object.keys(FIELD);
const coName = (c) => c ? `${c}(${FIELD[c] || ""})` : "";

const ENDINGS = {
  E1: { em: "🏢", n: "대기업 입사", g: "S", pts: 1000, d: "대기업에 입사했다!" },
  E9: { em: "🏬", n: "중견기업 입사", g: "A", pts: 830, d: "품질·분석 직무로 탄탄한 중견기업에 입사했다." },
  E2: { em: "🎓", n: "취업 + 일학습병행 학위", g: "A", pts: 840, d: "도제 기업에 그대로 취업! 회사에 다니면서 일학습병행으로 학위 과정도 함께 밟는다." },
  E4: { em: "🏫", n: "4년제 대학 진학", g: "A", pts: 760, d: "탄탄한 내신으로 수시 합격! 화학 계열 학과로 진학했다." },
  E3: { em: "🧪", n: "도제 기업 취업", g: "B", pts: 700, d: "1년 동안 OJT로 일을 배운 회사에 그대로 정규직으로 취업했다." },
  E5: { em: "🔧", n: "현장실습 후 취업", g: "B", pts: 580, d: "3학년 현장실습에서 인정받아 그 회사에 취업했다." },
  E6: { em: "📚", n: "전문대 진학", g: "C", pts: 480, d: "수시로 전문대 화학 계열에 진학했다. 공부는 지금부터!" },
  E7: { em: "🌫️", n: "진로 탐색 중", g: "D", pts: 220, d: "졸업은 했지만… 아직 하고 싶은 걸 찾는 중이다." },
  E8: { em: "⛔", n: "유급", g: "F", pts: 60, d: "결석이 쌓여 수업일수를 채우지 못하고 진급(졸업)하지 못했다." }
};

/* =============== 분기 =============== */
const QS = [
  { n: "1학기 ①", m: [3, 4, 5] }, { n: "1학기 ②", m: [6, 7, 8] },
  { n: "2학기 ①", m: [9, 10, 11] }, { n: "2학기 ②", m: [12, 1, 2] }
];
const VAC = [8, 1, 2];

/* 집중 활동: kind study=기초·집중 영향 / lab=손재주 영향 / care / rest */
const ACT = {
  aca:     { em: "📚", n: "국영수 공부", fx: "국영수↑ (내신·수시·GSAT)", kind: "study", g: { aca: 9, base: 2, mt: -6, hp: -2 } },
  study:   { em: "📖", n: "전공 이론 수업", fx: "전공기초↑ (위산기·기능사 필기)", kind: "study", g: { k: 9, base: 1, mt: -5, hp: -2 } },
  lab:     { em: "🧪", n: "실험 실습", fx: "전공실무·안전↑ (면접·현장)", kind: "lab", g: { pr: 9, safe: 5, mt: -4, hp: -3 } },
  cert:    { em: "📜", n: "기능사 시험 준비", fx: "위험물기능사 준비↑ (위험물 공부에도 도움)", kind: "study", g: { func: 12, haz: 3, k: 2, mt: -5 } },
  counsel: { em: "🗣️", n: "담임쌤과 상담", fx: "멘탈 회복·의지 소폭↑ (학년 내 반복 시 효과↓)", kind: "care", g: { will: 2, mt: 7 } },
  club:    { em: "⚽", n: "동아리·운동", fx: "체력·멘탈·사교성↑", kind: "care", g: { hp: 10, mt: 8, soc: 3, will: 2 } },
  friends: { em: "🧑‍🤝‍🧑", n: "학교생활 적응", fx: "사교성·멘탈↑, 결석 유혹도", kind: "care", g: { soc: 8, mt: 7, dil: 2 } },
  rest:    { em: "🛌", n: "쉬엄쉬엄", fx: "멘탈·체력 회복, 성실↓", kind: "rest", g: { mt: 15, hp: 8, dil: -3, will: -2 } },
  haz:     { em: "🔥", n: "위험물 방과후 집중", fx: "위험물 준비↑↑ (위산기)", kind: "study", g: { haz: 13, k: 2, mt: -6, hp: -3 } },
  cabp:    { em: "🔬", n: "화분기 준비", fx: "화학분석기능사 합격률↑ (1학기 말 시험)", kind: "lab", g: { cab: 14, pr: 3, mt: -4 } },
  ilhak:   { em: "🏭", n: "일학습병행 자격증 준비", fx: "일학습병행자격(화학물질분석 L3)↑", kind: "study", g: { ilk: 14, pr: 3, k: 2, mt: -5 } },
  gsat:    { em: "📝", n: "GSAT 준비", fx: "삼성 직무적성검사↑ (국영수 높을수록 잘 됨)", kind: "study", g: { gsat: 13, aca: 2, mt: -6 } },
  etc:     { em: "💻", n: "기타 자격증", fx: "컴활 등 자격증 하나 더", kind: "do", g: { etc: 14, mt: -4 } },
  field:   { em: "🏭", n: "현장실습 준비", fx: "면접·서류, 현장 경험↑", kind: "do", g: { field: 12, soc: 2, mt: -3 } },
  univ:    { em: "🎒", n: "수시 준비", fx: "자소서·면접↑", kind: "do", g: { univ: 12, mt: -4 } }
};
function actsFor() {
  const y = st.year, sem = st.q % 4 < 2 ? 1 : 2, doje = st.track === "doje";
  const certNow = !st.certs.includes("위험물기능사") && !st.certs.includes("위험물산업기사");
  if (y === 1) return sem === 1 ? ["aca", "study", "cert", "counsel", "club", "friends", "rest"] : ["aca", "study", "lab", "cert", "counsel", "club", "friends", "rest"];
  if (y === 2) return doje ? ["aca", "study", "lab", "counsel", "club", "rest"] : ["aca", "study", "lab", certNow ? "cert" : null, "counsel", "club", "friends", "rest"].filter(Boolean);
  const hazNow = !st.certs.includes("위험물산업기사");
  // 3학년: 국영수 수업 없음. 1학기는 화분기 준비, 2학기는 (도제반) 일학습병행 자격증 준비
  if (sem === 1) return doje ? ["gsat", "etc", "study", "counsel", "rest"]
    : ["cabp", "study", "lab", certNow ? "cert" : null, "field", "univ", "counsel", "rest"].filter(Boolean);
  return doje ? ["ilhak", "gsat", "etc", "study", "counsel", "rest"]
    : ["study", "lab", certNow ? "cert" : null, "field", "univ", "counsel", "rest"].filter(Boolean);
}

/* =============== 상태 =============== */
let st = null, busy = false, dex = LS.get("kiugi_dex_v2") || { endings: {}, traits: {}, best: 0, runs: 0 };
const save = () => LS.set("kiugi_run_v2", st);
const saveDex = () => LS.set("kiugi_dex_v2", dex);
function makeStudent(o) {
  const c = { will: 50, base: 50 + MID[o.mid || "중하"].base, dil: 60, focus: 50, hand: 50, soc: 50 };
  o.traits.forEach((t) => { for (const [k, v] of Object.entries(TRAITS[t].m)) c[k] += v; });
  for (const k in c) c[k] = cl(c[k] + ri(-6, 6), 3, 97);
  return Object.assign({
    q: 0, year: 1, name: o.name, sex: o.sex, hair: o.hair, skin: pick(["#f6d7bc", "#efcaa8", "#f3d2b4"]), traits: o.traits,
    k: 8 + Math.round(c.base * .1) + MID[o.mid || "중하"].k, aca: 10 + Math.round(c.base * .1) + MID[o.mid || "중하"].aca, pr: 8, mid: o.mid || "중하", safe: 18, hp: o.traits.includes("strong") ? 80 : ri(55, 70), mt: ri(55, 70),
    haz: 0, func: 0, cab: 0, ilk: 0, gsat: 0, etc: 0, field: 0, univ: 0,
    absY: [0, 0, 0], lateY: [0, 0, 0], semAbs: 0, semLate: 0, grades: [], track: "gen", company: null, wish: null,
    certs: [], awards: [], log: [], said: "잘 부탁드려요!", ending: null, cabTried: false,
    risk: o.traits.includes("maladjust") ? 50 : 0, riskDown: 0, discipline: 0
  }, c);
}

/* =============== 그림 =============== */
function face(s, size = 210) {
  const girl = s.sex === "f", happy = s.mt >= 60, sad = s.mt < 30;
  const hair = HAIR.includes(s.hair) ? s.hair : HAIR[0];
  const badges = (s.traits || []).slice(0,2).map((t,i) =>
    `<g transform="translate(${i?193:27} ${i?143:58})"><circle r="16" fill="white"/><text y="7" text-anchor="middle" font-size="19">${TRAITS[t].em}</text></g>`).join("");
  return `<svg viewBox="0 0 220 224" width="${size}" style="display:block;margin:0 auto;max-width:100%" role="img" aria-label="${girl?'여학생':'남학생'} · ${happy?'웃는 표정':sad?'슬픈 표정':'평온한 표정'}">
    <circle cx="110" cy="114" r="101" fill="${sad?'#dce5ff':girl?'#ffe1e6':'#cef1ef'}"/>
    <path fill="#fff" d="M26 115l3 9 8 3-8 3-3 9-3-9-8-3 8-3zM186 41l3 10 9 3-9 3-3 10-3-10-9-3 9-3z"/>
    <g stroke="#292238" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path fill="${hair}" d="${girl?'M45 92Q35 158 29 163Q40 171 52 167L48 175Q110 202 172 175L168 166L191 164Q180 150 175 92Z':'M42 85L48 133L55 129L62 147L157 147L169 124L174 130L178 85Z'}"/>
    <path fill="#344b79" d="M51 215Q54 172 86 168H134Q166 172 169 215Z"/>
    <path fill="#fffaf2" d="M80 170L96 158H124L140 170L110 215Z"/>
    <path fill="#edaa94" d="M97 144V165L110 175L123 165V144Z"/>
    <path fill="#6480a5" d="M84 165L70 178L80 182L75 187L104 215L96 194ZM136 165L150 178L140 182L145 187L116 215L124 194Z"/>
    <path stroke-width="2" fill="#ea526b" d="${girl?'M110 181Q85 164 94 196L106 190L101 204L109 201L112 190L118 204L124 201L116 190Q136 202 128 174Z':'M102 177H118L114 187L119 201L110 213L101 201L106 187Z'}"/>
    <path stroke="#ffdd85" stroke-width="3" d="M140 197h10"/>
    <g fill="#ffcebb"><circle cx="53" cy="114" r="13"/><circle cx="167" cy="114" r="13"/></g>
    <path fill="${s.skin || "#ffe2cc"}" d="M52 91Q52 42 110 41Q168 42 168 91V116Q168 154 110 162Q52 154 52 116Z"/>
    <g stroke="none">
    ${[80,140].map((x,i)=>`<g transform="translate(${x} 111) scale(${i?-1:1} 1)">
      <ellipse cx="-8" cy="17" rx="12" ry="6" fill="#ff9a9e" opacity=".66"/>
      <path d="M-12 16l-2 3m7-3-2 3" stroke="#ee767d" stroke-width="1.5"/>
      <path d="M-10 -18q7 ${sad?0:-5} 16 ${sad?-5:0}" stroke="#634049" stroke-width="3" fill="none"/>
      <ellipse rx="10" ry="13" fill="#fff"/>
      <ellipse rx="8" ry="12" fill="#302439"/>
      <ellipse cy="6" rx="6" ry="4" fill="#985956"/>
      <circle cx="-3" cy="-5" r="3.4" fill="white"/><circle cx="3" cy="4" r="1.6" fill="white"/>
      <path d="M-12 -9Q-3 -16 7 -9" fill="none" stroke="#302439" stroke-width="3.5"/>
      ${sad?'<path fill="#72cfff" d="M-9 10q-8 13 0 13t0-13"/>':''}
    </g>`).join("")}
    </g>
    <path fill="${happy?'#f57880':'none'}" stroke="#803e46" stroke-width="2.5" d="${happy?'M100 133Q110 136 120 133Q111 154 100 133Z':sad?'M103 139q7-7 14 0':'M104 136h12'}"/>
    <path fill="${hair}" d="M47 114Q25 69 55 43L44 44Q57 25 91 24Q80 9 73 14Q89 1 107 21Q147 11 169 43Q193 69 172 114L165 98L161 113Q155 86 136 68Q140 81 146 88Q126 86 113 64Q107 84 87 89L92 76Q79 88 66 89L59 112L53 99Z"/>
    <path fill="#ffffff" opacity=".13" stroke="none" d="M51 63Q70 27 119 30L105 36Q136 32 162 55Q137 45 123 47L130 52Q96 44 73 61L78 53Z"/>
    <path fill="none" stroke="white" opacity=".27" stroke-width="4" d="M63 64l7-5m6-3 4-2m65 1 8 5"/>
    ${girl?'<path d="M150 73l13-7m-9 14 13-7" stroke="#ffce6c" stroke-width="4"/>':'<path d="M122 25Q134 6 146 14Q134 15 131 27" fill="'+hair+'"/>'}
    </g>${badges}</svg>`;
}


/* =============== 화면 공통 =============== */
function show(id) { ["scTitle", "scMake", "scGame", "scDex"].forEach((x) => $("#" + x).classList.toggle("hidden", x !== id)); window.scrollTo(0, 0); }
function openModal(html, mount) { $("#mbox").innerHTML = html; $("#modal").classList.remove("hidden"); mount && mount($("#mbox")); }
function closeModal() { $("#modal").classList.add("hidden"); }
const ask = (html, bind) => new Promise((res) => openModal(html, (m) => bind(m, (v) => { closeModal(); res(v); })));
const okModal = (html, btn = "확인") => ask(html + `<div class="choices"><button class="btn" id="ok">${btn}</button></div>`, (m, done) => $("#ok", m).onclick = () => done());

/* =============== 타이틀 =============== */
function renderTitle() {
  $("#cal").classList.add("hidden");
  const run = LS.get("kiugi_run_v2");
  $("#scTitle").innerHTML = `<div class="title"><div>
      <div class="school">천안공업고등학교 · 화학공업과</div>
      <h1>화공과 <span>3년</span> 살아보기</h1>
      <p>오늘부터 화공과 신입생! 어떤 졸업을 맞이할까요?</p>
      <div class="menu">
        ${run && !run.ending ? `<button class="btn" id="contBtn">▶ 이어 하기 · ${esc(run.name)} ${run.year}학년</button>` : ""}
        <button class="btn ${run && !run.ending ? 'ghost' : ''}" id="newBtn">▶ 학생 만들기</button>
        <button class="btn ghost" id="guide">게임 방법</button>
      </div>
      <div class="records">엔딩 ${Object.keys(dex.endings).length}/${Object.keys(ENDINGS).length}　·　특성 ${Object.keys(dex.traits).length}/${Object.keys(TRAITS).length}　·　최고 ${dex.best}점</div>
    </div></div>`;
  $("#guide").onclick = () => okModal(`<h3>게임 방법</h3><ul class="rules">
        <li>🧩 성격 특성 <b>${Object.keys(TRAITS).length}가지</b> 중 3개를 고르기. 아침잠, 땡땡이 기질, 기초 부족, 유리 멘탈…</li>
        <li>💖 분기마다 <b>하고 싶은 것 / 하기 싫은 것</b>이 생겨요. 싫은 걸 억지로 하면 역효과!</li>
        <li>📚 학업은 <b>국영수 / 전공기초 / 전공실무</b> 셋으로! 국영수는 진학·GSAT, 전공기초는 자격증, 전공실무는 취업에 힘을 써요.</li>
        <li>📜 1학년부터 <b>위험물기능사</b>에 도전! 합격률은 낮지만 준비할수록 올라가요.</li>
        <li>📆 <b>분기마다</b> 집중할 일을 정하면 3개월이 흘러가며 출결과 <b>이벤트</b>가 벌어져요. 이벤트에서는 <b>내 성격대로</b> 몸이 먼저 움직여요.</li>
        <li>🔀 2학년 <b>도제반/일반반</b>, 도제반은 방과후 <b>위험물산업기사</b>와 기업 계약.</li>
        <li>🔬 3학년은 국영수 없음! 1학기 말 <b>화학분석기능사</b> 시험, 도제반은 2학기에 <b>일학습병행 자격증 준비</b>.</li>
        <li>🏁 졸업 엔딩 <b>${Object.keys(ENDINGS).length}종</b>, 특성 도감 <b>${Object.keys(TRAITS).length}종</b> 모으기.</li>
      </ul>`, "닫기");
  $("#newBtn").onclick = renderMake;
  const c = $("#contBtn"); if (c) c.onclick = () => { st = run; st.func = st.func || 0; st.aca = st.aca ?? Math.round(st.k * .6); st.pr = st.pr ?? Math.round(st.k * .6); st.ilk = st.ilk || 0; st.cab = st.cab || 0; renderGame(); };
  show("scTitle");
}

/* =============== 학생 만들기 =============== */
let draft = null;
// 성실은 학생당 한 번 판정하고, 나머지는 내신별 상대 가중치로 추첨한다.
const DIL_CHANCE = { "중상": .35, "중": .20, "중하": .07, "하": .02 };
const STUDY_BIAS = { "중상": 2, "중": 1.25, "중하": .8, "하": .5 };
function randomTraits(mid) {
  const traits = R() < DIL_CHANCE[mid] ? ["diligent"] : [];
  const bias = STUDY_BIAS[mid];
  const weights = { studious: bias ** 2, deep: bias, goal: bias,
    weakbase: 1 / bias ** 2, short: 1 / bias, apathy: 1 / bias };
  while (traits.length < 3) {
    const pool = Object.keys(TRAITS).filter(t => t !== "diligent" && !traits.includes(t) && !blocked(t, traits));
    let roll = R() * pool.reduce((sum, t) => sum + (weights[t] ?? 1), 0);
    traits.push(pool.find(t => (roll -= weights[t] ?? 1) < 0) ?? pool[pool.length - 1]);
  }
  return traits;
}
function randomDraft() {
  const sex = R() < .8 ? "m" : "f";
  const r = R(), mid = r < .05 ? "중상" : r < .33 ? "중" : r < .7 ? "중하" : "하";
  const traits = randomTraits(mid);
  return { name: pick(SUR) + pick(GIV[sex]), sex, hair: pick(HAIR), traits, mid };
}
function blocked(t, list) { return list.some((x) => (TRAITS[x].x || []).includes(t) || (TRAITS[t].x || []).includes(x)); }
function renderMake() {
  draft = draft || randomDraft();
  $("#cal").classList.add("hidden");
  const prev = makeStudent({ ...draft, traits: draft.traits });
  const cats = [...new Set(Object.values(TRAITS).map((t) => t.cat))];
  $("#scMake").innerHTML = `<div class="make">
    <div class="paper card" style="text-align:center"><h2>입학 원서</h2>${face({ ...draft, mt: 70 }, 220)}
      <p style="font-family:var(--pix);font-size:22px;margin:6px 0">${esc(draft.name || "이름 없음")}</p><p style="margin:0 0 6px"><span class="tag b">중학교 내신 ${draft.mid || "중하"}</span></p>
      <div>${draft.traits.map((t) => `<span class="tag y">${TRAITS[t].em} ${TRAITS[t].n}</span>`).join("") || `<span class="tag">특성을 골라 주세요</span>`}</div>
      <div class="sec" style="margin-top:16px">예상 성향</div>
      ${CORE.map(([k, n, c]) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${cl(50 + draft.traits.reduce((a, t) => a + (TRAITS[t].m[k] || 0), 0) + (k === "dil" ? 10 : 0) + (k === "base" ? MID[draft.mid || "중하"].base : 0))}%;background:${c}"></i></div><b>≈</b></div>`).join("")}
      <p style="font-size:12px;color:var(--muted)">입학할 때 조금씩 무작위로 흔들려요.</p>
    </div>
    <div class="paper card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2>✏️ 나는 어떤 신입생?</h2><button class="btn ghost" id="rnd">🎲 완전 랜덤</button></div>
      <div class="lbl">이름</div><div class="row"><input class="inp" id="nm" maxlength="6" value="${esc(draft.name)}"><button class="btn ghost" id="rname" style="padding:10px 14px">🎲</button></div>
      <div class="lbl">성별</div><div class="row seg"><button data-sex="m" class="${draft.sex === "m" ? "on" : ""}">남학생</button><button data-sex="f" class="${draft.sex === "f" ? "on" : ""}">여학생</button>
        <span style="flex:1"></span>${HAIR.map((h) => `<button class="sw ${draft.hair === h ? "on" : ""}" data-hair="${h}" style="background:${h}" aria-label="머리색"></button>`).join("")}</div>
      <div class="lbl">중학교 내신 <span style="font-family:inherit;color:var(--muted);font-size:12px">(기초 수준이 달라져요)</span></div>
      <div class="row seg">${Object.entries(MID).map(([g, v]) => `<button data-mid="${g}" class="${(draft.mid || "중하") === g ? "on" : ""}">${g}<small style="display:block;font-size:11px;color:var(--muted)">${v.d}</small></button>`).join("")}</div>
      <div class="lbl">성격 특성 — 3개 골라 주세요 (${draft.traits.length}/3)</div>
      <div class="tgrid">${cats.map((c) => `<div class="tcat">${c}</div>` + Object.entries(TRAITS).filter(([, t]) => t.cat === c).map(([id, t]) => {
        const on = draft.traits.includes(id), dis = !on && (draft.traits.length >= 3 || blocked(id, draft.traits));
        return `<button class="tr ${on ? "on" : ""}" data-t="${id}" ${dis ? "disabled" : ""}><b>${t.em} ${t.n}</b><small>${t.d}</small></button>`;
      }).join("")).join("")}</div>
      <div style="display:flex;justify-content:flex-end;margin-top:18px"><button class="btn" id="go" ${draft.traits.length === 3 && draft.name.trim() ? "" : "disabled"}>🌸 입학하기</button></div>
    </div></div>`;
  $("#nm").oninput = (e) => { draft.name = e.target.value; $("#go").disabled = !(draft.traits.length === 3 && draft.name.trim()); };
  $("#nm").onchange = renderMake;
  $("#rname").onclick = () => { draft.name = pick(SUR) + pick(GIV[draft.sex]); renderMake(); };
  $("#rnd").onclick = () => { draft = randomDraft(); renderMake(); };
  $$("[data-sex]").forEach((b) => b.onclick = () => { draft.sex = b.dataset.sex; renderMake(); });
  $$("[data-mid]").forEach((b) => b.onclick = () => { draft.mid = b.dataset.mid; renderMake(); });
  $$("[data-hair]").forEach((b) => b.onclick = () => { draft.hair = b.dataset.hair; renderMake(); });
  $$("[data-t]").forEach((b) => b.onclick = () => { const t = b.dataset.t, i = draft.traits.indexOf(t); i >= 0 ? draft.traits.splice(i, 1) : draft.traits.push(t); renderMake(); });
  $("#go").onclick = startGame;
  show("scMake");
}
async function startGame() {
  st = makeStudent({ ...draft, name: draft.name.trim() }); draft = null;
  st.traits.forEach((t) => dex.traits[t] = true); saveDex();
  st.said = has("maladjust") ? "학교요? …왜 가야 되는데요." : has("apathy") ? "아… 꼭 해야 돼요?" : has("goal") ? "열심히 해서 꼭 취업할 거예요!" : has("skipper") ? "오늘 학교 쉬는 날 아니에요?" : has("weakbase") ? "열심히 할게요! …근데 몰(mol)이 뭐예요?" : "잘 부탁드려요!";
  addLog(`🌸 ${esc(st.name)} 입학! 특성: ${st.traits.map((t) => TRAITS[t].em + " " + TRAITS[t].n).join(", ")}`, "ev");
  save(); renderGame();
  await okModal(`<h3>🌸 입학식</h3>${face(st, 170)}<p style="text-align:center;font-family:var(--pix);font-size:22px;margin:6px 0">${esc(st.name)}</p>
    <p style="text-align:center">${st.traits.map((t) => `<span class="tag y">${TRAITS[t].em} ${TRAITS[t].n}</span>`).join("")}</p>
    <div class="quote" style="text-align:center">“${esc(st.said)}”</div>
    <p style="font-size:14px;color:var(--muted);margin-top:12px">분기마다(3개월) 내가 집중할 일을 하나 골라요. 3년, 12분기 뒤 졸업식에서 엔딩이 정해져요.</p>`, "입학!");
}

/* =============== 게임 화면 =============== */
function addLog(text, cls = "") { const Q = QS[Math.min(st.q, 11) % 4]; st.log.unshift({ m: `${Math.min(3, Math.floor(st.q / 4) + 1)}학년 ${Q.n}`, text, cls }); st.log = st.log.slice(0, 50); }
const fmtD = (d) => Object.entries(d).filter(([, v]) => Math.round(v) !== 0).map(([k, v]) => `<span class="d ${v > 0 ? "p" : "n"}">${NAME[k]} ${v > 0 ? "+" : ""}${Math.round(v)}</span>`).join("");
const avgTop = () => st.grades.length ? Math.round(st.grades.reduce((a, b) => a + b, 0) / st.grades.length) : null;
const totalAbs = () => st.absY.reduce((a, b) => a + b, 0), totalLate = () => st.lateY.reduce((a, b) => a + b, 0);
const bar = (k, n, c) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${cl(st[k])}%;background:${c}"></i></div><b>${Math.round(st[k])}</b></div>`;

function renderGame(curMonth = null) {
  if (!busy && !st.ending && st.wq !== st.q) { computeWants(); save(); }
  const Q = QS[st.q % 4];
  $("#cal").classList.remove("hidden"); $("#cal").textContent = `📅 ${st.year}학년 ${Q.n} (${Q.m.join("·")}월)`;
  const auto = st.track === "doje" && st.year === 2 ? `<div class="auto">🔥 도제반 방과후: 위험물산업기사 수업이 매달 자동으로 진행돼요. 2학년 말에 시험, 떨어지면 3학년 1학기에 한 번 더! 최종적으로 도제반의 절반 정도가 따요.</div>`
    : st.track === "doje" && st.year === 3 ? `<div class="auto">🏭 월·화는 <b>${esc(st.company)}</b> OJT 출근! 아래는 <b>수·목·금</b>에 집중할 일이에요.</div>` : "";
  const cabNote = st.year === 3 && st.q % 4 < 2 ? `<div class="auto" style="background:#fff6d6;border-color:#e7c75a">🔬 이번 학기 말에 <b>화학분석기능사</b> 시험! ${st.track === "doje" ? "" : "성실도와 출결이 좋으면 합격 확률이 올라가요. '화분기 준비'를 하면 합격률이 올라가요."}${st.track === "doje" && !st.certs.includes("위험물산업기사") ? "<br>🔥 같은 시기에 <b>위험물산업기사 재도전</b>!" : ""}</div>`
    : st.year === 3 && st.track === "doje" ? `<div class="auto" style="background:#fff6d6;border-color:#e7c75a">🏭 졸업 전에 <b>일학습병행자격(화학물질분석 L3)</b> 외부평가! '일학습병행 자격증 준비'를 하면 합격률이 올라가요.</div>` : "";
  const prep = [
    st.func && !st.certs.includes("위험물기능사") ? ["func", "위험물기능사 준비"] : null,
    st.year === 3 && st.q % 4 < 2 && st.track !== "doje" ? ["cab", "화분기 준비"] : null,
    st.year === 3 && st.q % 4 >= 2 && st.track === "doje" ? ["ilk", "일학습병행 준비"] : null, 
    st.track === "doje" && st.year === 3 ? ["gsat", "GSAT"] : null, st.etc ? ["etc", "기타 자격"] : null,
    st.field ? ["field", st.track === "doje" ? "OJT 경험" : "현장실습 준비"] : null, st.univ ? ["univ", "수시 준비"] : null
  ].filter(Boolean);
  $("#scGame").innerHTML = `<div class="game">
    <div class="paper card who">${face(st)}<h2>${esc(st.name)}</h2>
      <div>${st.traits.map((t) => `<span class="tag y" title="${esc(TRAITS[t].d)}">${TRAITS[t].em} ${TRAITS[t].n}</span>`).join("")}</div>
      <span class="tag ${st.track === "doje" ? "g" : "b"}">${st.year === 1 ? "1학년" : st.track === "doje" ? "도제반" : "일반반"}</span><span class="tag">중학교 내신 ${st.mid || "중하"}</span>
      <div class="quote">“${esc(st.said)}”</div>
      <div class="sec" style="margin-top:16px">성향 <span style="font-family:inherit;font-size:12px;color:var(--muted)">(상담·활동으로 변해요)</span></div>
      ${CORE.map(([k, n, c]) => bar(k, n, c)).join("")}
    </div>
    <div class="paper card plan">
      <div class="timeline">${Array.from({ length: 12 }, (_, i) => `<i class="${i < st.q ? "on" : i === st.q ? "now" : ""}"></i>`).join("")}</div>
      <h3>${busy ? `⏳ ${st.year}학년 ${Q.n} 진행 중…` : `${st.year}학년 ${Q.n}, 이번 분기 집중할 일은?`}</h3>
      <p class="hint">${hintLine()}</p>
      ${busy ? `<div class="prog">${Q.m.map((m) => `<div class="${curMonth === m ? "now" : curMonth != null && Q.m.indexOf(m) < Q.m.indexOf(curMonth) ? "done" : ""}">${m}월${VAC.includes(m) ? " 방학" : ""}</div>`).join("")}</div>` : ""}
      ${auto}${cabNote}
      <div class="acts">${actsFor().map((a) => `<button class="act ${a === st.want ? "want" : a === st.hate ? "hate" : ""}" data-a="${a}" ${busy ? "disabled" : ""}>${a === st.want ? `<span class="wb">💖 하고 싶어요</span>` : a === st.hate ? `<span class="wb">😤 싫어요</span>` : ""}<div class="em">${ACT[a].em}</div><div class="nm">${ACT[a].n}</div><div class="fx">${ACT[a].fx}</div></button>`).join("")}</div>
      <div class="log">${st.log.map((l) => `<div class="${l.cls}"><span class="m">${l.m}</span>${l.text}</div>`).join("")}</div>
    </div>
    <div class="paper card">
      <div class="sec">능력치</div>${STATS.map(([k, n, c]) => bar(k, n, c)).join("")}
      <div class="sec">출결</div>
      <div class="kv"><span>결석</span><b style="color:${totalAbs() ? "#c0392b" : "#1b7a45"}">${totalAbs()}일</b></div>
      <div class="kv"><span>지각</span><b style="color:${totalLate() ? "#c0392b" : "#1b7a45"}">${totalLate()}회</b></div>
      <div class="kv"><span>개근</span><b>${totalAbs() + totalLate() === 0 ? "🟢 유지 중" : "❌ 깨짐"}</b></div>
      ${has("maladjust") ? `<div class="kv"><span>생활교육위원회</span><b style="color:${st.discipline ? "#c0392b" : "#1b7a45"}">${st.discipline}회</b></div>
      ${st.q < 4 ? `<div class="kv"><span>유급 위험도</span><b style="color:${st.risk >= 50 ? "#c0392b" : st.risk >= 30 ? "#b07a00" : "#1b7a45"}">${Math.round(st.risk)}%</b></div>` : ""}` : ""}
      <div class="sec">내신</div>
      <div class="kv"><span>학기별</span><b>${st.grades.length ? st.grades.map((g) => g + "%").join(" · ") : "-"}</b></div>
      <div class="kv"><span>평균</span><b>${avgTop() != null ? "상위 " + avgTop() + "%" : "-"}</b></div>
      <div class="sec">진로</div>
      ${st.company ? `<div class="kv"><span>계약 기업</span><b>${esc(coName(st.company))}</b></div>` : ""}
      <div class="kv"><span>자격증</span><b>${st.certs.length ? st.certs.map(esc).join(", ") : "없음"}</b></div>
      ${st.awards.length ? `<div class="kv"><span>수상</span><b>${st.awards.map(esc).join(", ")}</b></div>` : ""}
      ${prep.map(([k, n]) => bar(k, n, "#2b6b55")).join("")}
    </div></div>`;
  $$(".act").forEach((b) => b.onclick = () => runQuarter(b.dataset.a));
  show("scGame");
}
function hintLine() {
  if (busy) return "달마다 출결과 이벤트가 벌어져요.";
  if (has("maladjust") && st.q < 4) return `💡 학교 부적응: 1학년 말 진급 심의에서 유급 위험도(지금 ${Math.round(st.risk)}%)만큼 유급될 수 있어요. 상담·지도로는 모두 합쳐 최대 10%p까지만 줄일 수 있고(지금 -${Math.round(st.riskDown || 0)}%p), 결석·생활교육위원회는 계속 늘려요.`;
  if (st.base < 35) return "💡 기초가 너무 약하면 수업을 들어도 절반은 못 알아들어요. 국영수 공부로 기초를 끌어올려요.";
  if (st.dil < 35) return "💡 성실이 낮으면 지각·결석이 잦고, 결석한 달은 활동이 날아가요. 학교생활 적응 활동으로 성실도를 높여 보세요!";
  if (st.will < 30) return "💡 의지가 낮으면 시킨 일도 대충 해요. 상담이나 동아리로 마음을 움직여 보세요.";
  if (st.mt < 25) return "💡 멘탈이 바닥이에요. 이대로면 학교에 안 나올 수도 있어요.";
  if (st.hp < 20) return "💡 체력이 너무 낮아요. 아파서 결석할 수 있어요.";
  if (st.year === 1) return "💡 꾸준한 성실도와 좋은 출결은 도제반 선발과 화학분석기능사 시험에 유리해요. 도제반은 내신과 전공 이론·실습도 중요해요.";
  if (st.year === 3 && st.track === "doje") return "💡 삼성 입사 조건: 3년 개근 + 내신 상위 20% + GSAT 준비 60 이상";
  return "💡 💖 하고 싶은 걸 하면 효과 1.3배에 기분도 좋아져요. 😤 싫은 걸 억지로 하면 효과가 반토막 나고 스트레스를 받아요.";
}

/* =============== 분기 진행 =============== */
function apply(d) {
  const out = {};
  for (let [k, v] of Object.entries(d)) {
    if (v < 0 && k === "mt") v *= has("glass") ? 1.5 : has("tough") ? .6 : 1;
    if (v < 0 && k === "hp" && has("strong")) v *= .5;
    if (v > 0 && k === "safe") v *= has("careful") ? 1.3 : has("clumsy") ? .7 : 1;
    if (v > 0 && k === "mt" && has("gamer")) v *= 1.15;
    const before = st[k]; st[k] = cl(st[k] + v); out[k] = st[k] - before;
  }
  return out;
}
/* 학생이 하고 싶은 것 / 하기 싫은 것 (분기마다 새로 정해짐) */
const LIKE = {
  aca:     { t: { studious: 30, compete: 10, goal: 5, apathy: -30, short: -20, weakbase: -20, maladjust: -25, handy: -5 }, s: { will: .4, base: .2 } },
  study:   { t: { studious: 15, goal: 20, deep: 10, compete: 5, apathy: -25, short: -15, weakbase: -10, maladjust: -20 }, s: { will: .3 } },
  lab:     { t: { handy: 30, careful: 10, deep: 10, clumsy: -10, apathy: -15, maladjust: -10 } },
  cert:    { t: { goal: 20, studious: 15, compete: 10, apathy: -25, short: -10, maladjust: -15 } },
  counsel: { t: { loyal: 10, glass: 10, shy: -15, maladjust: -20, tough: -10 }, s: { mt: -.3 } },
  club:    { t: { strong: 25, insider: 20, compete: 15, shy: -10, gamer: -5 } },
  friends: { t: { insider: 30, loyal: 20, shy: -15 } },
  rest:    { t: { apathy: 30, gamer: 15, phone: 15, maladjust: 20, goal: -20, diligent: -20 }, s: { mt: -.6 } },
  haz:     { t: { goal: 20, studious: 15, compete: 10, apathy: -25, short: -15 } },
  cabp:    { t: { handy: 20, careful: 10, goal: 10, apathy: -20, clumsy: -5 } },
  ilhak:   { t: { goal: 20, handy: 10, diligent: 10, apathy: -25, maladjust: -15 } },
  gsat:    { t: { goal: 25, compete: 15, studious: 10, apathy: -25, weakbase: -15 } },
  etc:     { t: { gamer: 10, phone: 5, goal: 5 } },
  field:   { t: { handy: 15, insider: 10, goal: 10, shy: -10 } },
  univ:    { t: { studious: 20, goal: 10, weakbase: -15 } }
};
function computeWants() {
  const sc = actsFor().map((a) => {
    const L = LIKE[a] || {}; let v = ri(-10, 10);
    for (const [t, w] of Object.entries(L.t || {})) if (has(t)) v += w;
    for (const [k, c] of Object.entries(L.s || {})) v += (st[k] - 50) * c;
    return [a, v];
  }).sort((x, y) => y[1] - x[1]);
  st.wq = st.q; st.want = sc[0][0]; st.hate = sc[sc.length - 1][0];
  st.said = pick([`이번엔 ${ACT[st.want].n} 하고 싶어요!`, `${ACT[st.want].n}… 그거라면 할 만할 것 같아요.`]) + ` ${ACT[st.hate].n}은(는) 진짜 싫어요…`;
}
async function runQuarter(a) {
  if (busy) return; busy = true;
  if (st.q % 4 === 0) st.counselCount = 0;
  if (a === "counsel") st.counselCount = (st.counselCount || 0) + 1;
  const Q = QS[st.q % 4], sum = {}, lines = [];
  const add = (d) => { for (const [k, v] of Object.entries(apply(d))) sum[k] = (sum[k] || 0) + v; };
  let evs = 0;
  const mood = a === st.want ? "want" : a === st.hate ? "hate" : "";
  if (a === "counsel" && st.counselCount > 1) lines.push("이번 학년 반복 상담으로 능력치 상승 효과가 " + Math.round(counselFactor() * 100) + "%로 줄었어요.");
  addLog(`${ACT[a].em} <b>이번 분기 집중: ${ACT[a].n}</b>${mood === "want" ? " 💖 하고 싶던 거라 신났다!" : mood === "hate" ? " 😤 억지로 했다…" : ""}`, mood === "hate" ? "bad" : "");
  for (let i = 0; i < 3; i++) {
    const m = Q.m[i]; renderGame(m); await sleep(380);
    const r = monthTick(a, m, add, mood); if (r) lines.push(`<b>${m}월</b> ${r}`);
    const force = i === 2 && evs === 0;
    if (force || R() < .5) { const ev = rollEvent(m); if (ev) { evs++; renderGame(m); await showEvent(ev); } }
  }
  if (mood === "want") add({ mt: 6, will: 3 });
  if (mood === "hate") { add({ mt: -9, will: -4, dil: -3 }); lines.push("😤 하기 싫은 걸 억지로 했더니 스트레스 폭발. 효과 반토막, 멘탈·의지·성실↓"); }
  if (has("maladjust")) {
    if (a === "counsel") riskDown(mood === "hate" ? 2 : 5);
    else if (a === "club" || a === "friends") riskDown(2);
  }
  // 자연 변화
  if (st.mt > 70 && R() < .4) add({ will: 3 });
  if (st.mt < 25) add({ dil: -3 });
  st.said = sayFor(a);
  addLog((lines.length ? lines.join("<br>") + "<br>" : "") + `분기 결과 ${fmtD(sum) || "변화 없음"}`, lines.some((l) => l.includes("결석")) ? "bad" : "good");
  st.dilSum = (st.dilSum || 0) + st.dil;
  st.dilTerms = (st.dilTerms || 0) + 1;
  st.q++; st.year = Math.min(3, Math.floor(st.q / 4) + 1);
  busy = false; save();
  await specials(st.q - 1);
  if (!st.ending) { save(); renderGame(); }
}
function counselFactor() { return [1, .4, .2, .1][(st.counselCount || 1) - 1] ?? .1; }
function monthTick(a, m, add, mood = "") {
  const A = ACT[a], y = Math.floor(st.q / 4), vac = VAC.includes(m);
  let mult = .7, note = "";
  if (!vac) {
    let pAbs = cl((40 - st.dil) / 100, 0, .45) + (st.mt < 20 ? .15 : 0) + (st.hp < 15 ? .15 : 0) + (has("skipper") ? .08 : 0) + (has("maladjust") ? .22 : 0);
    let pLate = cl((70 - st.dil) / 90, 0, .65) * (has("sleepy") ? 1.8 : has("morning") ? .25 : 1);
    if (a === "friends") pAbs += .04;
    const r = R();
    if (r < pAbs) {
      const days = has("maladjust") ? ri(3, 10) : st.dil < 15 ? ri(4, 14) : ri(1, st.dil < 30 ? 8 : 4);
      if (has("maladjust")) st.risk = cl(st.risk + days * .25, 5, 95);
      st.absY[y] += days; st.semAbs += days;
      if (st.hp < 15) st.sickDays = (st.sickDays || 0) + days;
      const why = st.hp < 15 ? "몸살로" : st.mt < 20 ? "방에서 안 나와서" : has("gamer") ? "밤새 게임하고" : pick(["학교를 째고", "친구들이랑 놀러 가서", "'컨디션이 안 좋다'며"]);
      note = `🚫 ${why} <b>${days}일 결석</b>`;
      mult = A.kind === "care" ? .4 : A.kind === "rest" ? .7 : days >= 5 ? 0 : .3;
      add({ dil: -2 });
    } else if (r < pAbs + pLate) {
      const n = ri(1, st.dil < 30 || has("sleepy") ? 5 : 2); st.lateY[y] += n; st.semLate += n; mult *= .8;
      note = `⏰ 지각 ${n}회`;
    }
  } else { mult = .45; }
  const eff = .5 + st.will / 200;
  if (st.will < 30 && A.kind !== "care" && A.kind !== "rest" && R() < .35) { mult *= .35; note += (note ? " · " : "") + "😮‍💨 대충 했다"; }
  const studyF = Math.min(1.15, (.35 + st.base / 150)) * (.7 + st.focus / 333);
  const labF = .7 + st.hand / 170;
  if (mult > 0) {
    const g = {};
    for (const [k, v] of Object.entries(A.g)) {
      if (v > 0) {
        let f = A.kind === "care" || A.kind === "rest" ? 1 : eff;
        if (a === "counsel") f *= counselFactor();
        if (A.kind === "study" && ["k", "aca", "haz", "gsat", "func", "ilk"].includes(k)) f *= studyF;
        if (k === "gsat") f *= .6 + st.aca / 125;
        if (A.kind === "lab" && (k === "pr" || k === "cab")) f *= labF;
        f *= mood === "want" ? 1.3 : mood === "hate" ? .5 : 1;
        g[k] = v * f * mult * (.85 + R() * .3);
      } else g[k] = v * Math.min(1, mult + .3);
    }
    add(g);
    if (A.kind === "study" && st.base < 35 && !vac && R() < .5) note += (note ? " · " : "") + "🤯 절반은 못 알아들음";
  }
  if (st.track === "doje" && st.year === 2 && !vac) add({ haz: 6 * eff * studyF, mt: -1.5 });
  if (st.track === "doje" && st.year === 3) add({ field: 5, pr: 2.5 * labF, safe: 1, hp: -2 });
  if (vac && !note) note = "";
  return note;
}
function sayFor(a) {
  if (st.mt < 25) return pick(["힘들어요…", "저 좀 쉬면 안 돼요?"]);
  if (has("apathy") && R() < .4) return "…했어요. 됐죠?";
  const m = {
    aca: ["영어 단어 50개 외웠어요!", "수학… 왜 이렇게 어려워요?", "국어 모의고사 한 회 풀었어요."], cabp: ["적정 실기 연습했어요!", "피펫 잡는 게 손에 익었어요."], ilhak: ["외부평가 과제 연습했어요.", "회사에서 배운 거랑 똑같네요!"], cert: ["위험물기능사 기출 한 회 풀었어요!", "제1류 산화성 고체… 외우는 중이에요."], study: ["오, 이거 좀 알 것 같아요!", st.base < 35 ? "…몰이 뭐라고요?" : "시험 범위 어디까지예요?"], lab: ["보안경 썼어요!", "적정 색 바뀌는 거 봤어요?"],
    basic: ["아, 그게 그런 뜻이었구나!", "기초부터 하니까 좀 들려요."], counsel: ["선생님이랑 얘기하니까 좀 낫네요.", "저도 잘하고 싶긴 해요."],
    club: ["오늘 경기 이겼어요!", "운동하니까 개운해요."], friends: ["반 친구들이랑 친해졌어요!", "점심 같이 먹을 친구 생겼어요."],
    rest: ["푹 잤어요~", "충전 완료!"], haz: ["제4류 인화성 액체… 외웠다!", "지정수량 헷갈려요…"], cab: ["피펫 잡는 게 손에 익었어요.", "검량선 그렸어요!"],
    gsat: ["수리 문제 시간이 모자라요…", "추리는 좀 할 만해요."], etc: ["엑셀 함수 재밌네요?", "자격증 하나 더!"],
    field: ["면접 연습했어요.", "자기소개 1분 완성!"], univ: ["자소서 쓰는 중이에요.", "어느 학교 쓸까요?"]
  }[a] || ["네!"];
  return pick(m);
}

/* =============== 이벤트 =============== */
const E = (o) => o;
const EVENTS = [
  E({ id: "game", w: (s) => has("gamer") ? 5 : 2, t: "🎮 신작 게임 출시!", d: (s) => `${s.name}(이)가 기다리던 게임이 나왔다. 오늘 밤은?`,
    c: () => [["밤새 달린다", "멘탈↑ 성실↓", { mt: 10, dil: -7, hp: -4 }, "새벽 4시까지 했다…", "late"], ["주말에 하기로 참는다", "의지↑", { will: 4, mt: -3 }, "꾹 참았다. 대견하다."]] }),
  E({ id: "skip", w: (s) => (s.dil < 70 ? 3 : 1) * (has("insider") || has("loyal") ? 2 : 1), school: true, t: "😎 친구의 유혹", d: () => `"야, 내일 학교 째고 놀러 가자!"`,
    c: () => [["따라간다", "결석 + 멘탈↑ 성실↓", { mt: 8, dil: -9 }, "결국 따라갔다…", "abs"], ["단호하게 거절한다", has("loyal") ? "성실↑ 하지만 의리파라 마음이 불편" : "성실↑", has("loyal") ? { dil: 6, mt: -8 } : { dil: 6, mt: -2 }, "\"난 학교 간다.\""]] }),
  E({ id: "smell", w: (s) => has("clumsy") ? 5 : 2, school: true, t: "⚠️ 실험 중 이상한 냄새", d: () => "실습 중 시약병 쪽에서 자극적인 냄새가 난다.",
    c: () => [["바로 선생님께 알리고 환기한다", "안전↑", { safe: 9 }, "잘했다! 이게 안전 의식이다."], ["괜찮겠지… 계속한다", "운에 맡기기", null, "", "risk"]] }),
  E({ id: "beaker", w: (s) => has("clumsy") ? 4 : 1, school: true, t: "💥 쨍그랑!", d: (s) => `${s.name}(이)가 비커를 떨어뜨렸다. 유리 조각이 흩어졌다.`,
    c: () => [["빗자루로 모아 깨진 유리 수거함에", "안전↑", { safe: 7 }, "침착하게 처리했다."], ["손으로 대충 줍는다", "위험!", { hp: -8, safe: 4, mt: -4 }, "손가락을 베였다. 다음엔 꼭 도구를 쓰자."]] }),
  E({ id: "senior", w: () => 2, school: true, t: "🧑‍🏭 졸업한 선배의 방문", d: () => "도제로 취업한 선배가 학교에 와서 회사 생활 이야기를 해 준다.",
    c: () => [["맨 앞에서 듣는다", "의지↑", { will: 8 }, "\"나도 저렇게 되고 싶다!\""], ["엎드려 잔다", "", { mt: 2 }, "쿨쿨…"]] }),
  E({ id: "sports", w: (s, m) => [5, 10].includes(m) ? 4 : 0, school: true, t: "🏃 체육대회", d: () => "반 대항 계주에 나갈 사람!",
    c: () => [["내가 뛴다!", "체력·멘탈·사교성↑", { hp: 6, mt: 9, soc: 4 }, "반 1등! 인기 폭발!"], ["응원만 한다", "멘탈↑", { mt: 4 }, "목이 쉬도록 응원했다."]] }),
  E({ id: "fest", w: (s, m) => m === 11 ? 4 : 0, school: true, t: "🎪 학교 축제", d: () => "화공과 부스에서 '색 변하는 용액' 체험을 열기로 했다.",
    c: () => [["부스 운영을 맡는다", "사교성·실무↑", { soc: 6, pr: 3, mt: 4 }, "중학생들 반응 최고!"], ["놀러만 다닌다", "멘탈↑", { mt: 7 }, "떡볶이 맛있다."]] }),
  E({ id: "cram", w: (s, m) => [7, 12].includes(m) ? 6 : 0, t: "📚 기말고사 전날", d: () => "내일이 기말고사다. 오늘 밤은?",
    c: () => [["밤새 벼락치기", "국영수·전공↑ 체력↓", { aca: has("compete") ? 5 : 3, k: has("compete") ? 5 : 3, hp: -10, mt: -6 }, "눈이 퀭하다."], ["복습하고 일찍 잔다", "체력↑", { hp: 5, mt: 3, k: 2 }, "컨디션 최고!"]] }),
  E({ id: "parent", w: () => 2, t: "🏠 부모님과 진로 이야기", d: (s) => `저녁 식탁에서 부모님이 "${s.name}아, 넌 뭐 하고 싶니?" 하고 물으셨다.`,
    c: () => [["솔직하게 이야기한다", "의지·멘탈↑", { will: 6, mt: 4 }, "생각보다 응원해 주셨다."], ["\"몰라요\" 하고 방에 들어간다", "멘탈↓", { mt: -3 }, "괜히 미안하다."]] }),
  E({ id: "phone", w: (s) => has("phone") ? 6 : s.dil < 65 ? 2 : 0, t: "📱 새벽 2시의 숏폼", d: () => "딱 하나만 더 보고 자려 했는데…",
    c: () => [["폰을 거실에 두고 잔다", "성실·집중↑", { dil: 4, focus: 3, mt: -2 }, "내일은 안 늦겠다."], ["계속 본다", "체력↓ 지각 위험", { hp: -6, focus: -3 }, "또 해가 떴다…", "late"]] }),
  E({ id: "alarm", w: (s) => has("sleepy") ? 5 : 0, school: true, t: "⏰ 알람 3개 다 껐다", d: () => "눈을 떠 보니 8시 25분…",
    c: () => [["택시 타고 달린다", "용돈 탈탈, 지각은 면함", { mt: -4 }, "아슬아슬 세이프!"], ["그냥 늦게 간다", "지각", { dil: -2 }, "교문에서 학생부 선생님과 눈이 마주쳤다.", "late"]] }),
  E({ id: "teach", w: (s) => s.k > 45 ? 2 : 0, school: true, t: "🙋 친구의 질문", d: () => "기초가 약한 친구가 몰 농도를 물어본다.",
    c: () => [["친절하게 알려 준다", "전공·사교성↑", { k: 4, soc: 3 }, "가르치면서 나도 더 잘 알게 됐다."], ["귀찮다고 한다", "", { mt: 1, soc: -2 }, "친구가 서운해한다."]] }),
  E({ id: "group", w: () => 2, school: true, t: "👥 조별 수행평가", d: () => "실험 보고서 조별 과제. 발표자를 정해야 한다.",
    c: () => [["내가 발표할게!", has("shy") ? "소심해서 멘탈↓ 대신 사교성↑↑" : "사교성↑", has("shy") ? { soc: 8, mt: -8 } : { soc: 5, k: 2 }, has("shy") ? "떨렸지만 해냈다!" : "발표 잘했다는 칭찬을 들었다."], ["자료 조사만 할게", "지식↑", { k: 3 }, "묵묵히 맡은 일을 했다."]] }),
  E({ id: "cold", w: (s) => s.hp < 45 ? 3 : 0, school: true, t: "🤧 독감 유행", d: () => "반에 독감이 돌고 있다. 몸이 으슬으슬하다.",
    c: () => [["병원 가고 푹 쉰다", "병결 2일, 체력↑", { hp: 10 }, "병결 처리했다.", "sick"], ["참고 등교한다", "체력↓↓", { hp: -12, mt: -4 }, "버텼지만 너무 힘들다…"]] }),
  E({ id: "job", w: (s) => s.year >= 2 ? 2 : 0, t: "💸 아르바이트 제안", d: () => "편의점 야간 알바 자리가 났다. 시급이 꽤 좋다.",
    c: () => [["한다!", "멘탈↑ 체력↓ 지각 위험", { mt: 5, hp: -8, dil: -4 }, "돈은 좋은데 피곤하다…", "late"], ["졸업 후에 하자", "의지↑", { will: 3 }, "지금은 학교가 먼저."]] }),
  E({ id: "contest", w: (s) => s.s > 50 ? 2 : 0, school: true, t: "🏆 화학 실험 경진대회", d: () => "교내 실험 경진대회 참가자를 모집한다.",
    c: () => [["출전한다", "실력 승부!", null, "", "contest"], ["구경만 한다", "", { mt: 2 }, "다음엔 나가 볼까?"]] }),
  E({ id: "praise", w: (s) => s.will > 60 ? 2 : 0, school: true, t: "🌟 담임쌤의 칭찬", d: (s) => `"${s.name}, 요즘 정말 열심히 하네!"`,
    c: () => [["\"감사합니다!\"", "의지·멘탈↑", { will: 5, mt: 6 }, "기분 최고!"]] }),
  E({ id: "night", w: (s) => s.track === "doje" && s.year === 2 ? 4 : 0, school: true, t: "🌙 방과후 위험물 수업, 졸음 폭발", d: () => "8교시 끝나고 또 위험물 수업. 눈이 감긴다…",
    c: () => [["찬물 세수하고 버틴다", "위험물↑ 체력↓", { haz: 5, hp: -5 }, "지정수량 표를 끝까지 외웠다."], ["살짝 존다", "멘탈↑", { mt: 4 }, "한 페이지가 통째로 날아갔다."]] }),
  E({ id: "ojt", w: (s) => s.track === "doje" && s.year === 3 ? 4 : 0, t: "🏭 OJT 중 실수", d: () => "회사에서 시료 라벨을 잘못 붙였다!",
    c: () => [["바로 사수에게 보고한다", "안전·현장↑", { safe: 6, field: 5, mt: -4 }, "\"잘 말했다. 다음부터 조심하자.\""], ["몰래 고친다", "멘탈↓", { field: -4, mt: -8 }, "들킬까 봐 조마조마하다…"]] }),
  E({ id: "tip", w: (s) => s.track === "doje" && s.year === 3 ? 3 : 0, t: "💼 회사 선배의 GSAT 꿀팁", d: () => "삼성 공채를 본 회사 선배가 GSAT 공부법을 알려 준다.",
    c: () => [["노트에 적는다", "GSAT↑", { gsat: 7 }, "든든하다!"], ["흘려듣는다", "", {}, "…"]] }),
  E({ id: "smoke", w: (s) => has("maladjust") ? 5 : 0, school: true, t: "🚬 흡연 적발", d: (s) => `${s.name}(이)가 학교 뒤편에서 담배를 피우다 학생부에 걸렸다. 생활교육위원회에 회부됐다.`,
    c: () => [["반성하고 금연 프로그램에 참여한다", "유급 위험 조금↓ 성실↑ 멘탈↓", { dil: 5, mt: -5, hp: 3 }, "담임과 함께 금연 클리닉에 등록했다.", "disc-"], ["\"제가 뭘요?\" 반항한다", "유급 위험↑↑ 의지↓", { will: -5, mt: 3 }, "선도 처분이 무거워졌다…", "disc+"]] }),
  E({ id: "earlyout", w: (s) => has("maladjust") ? 4 : 0, school: true, t: "🏃‍♂️ 무단 조퇴", d: () => "점심시간에 몰래 학교를 빠져나왔다. 담임쌤 전화가 울린다.",
    c: () => [["전화를 받고 솔직하게 털어놓는다", "유급 위험↓ 의지↑", { will: 6, mt: 4 }, "\"사실 집에 일이 좀 있어서요…\" 처음으로 속마음을 털어놓았다.", "talk"], ["전화를 씹는다", "생활교육위원회 회부", { dil: 3, mt: -6 }, "무단결과가 쌓여 생활교육위원회에 회부됐다.", "disc+"]] }),
  E({ id: "fair", w: (s) => s.year >= 2 && s.track !== "doje" ? 3 : 0, t: "🎪 진로 박람회", d: () => "대학·기업 부스가 모인 진로 박람회에 갔다.",
    c: () => [["기업 부스를 돈다", "현장 준비↑", { field: 6, will: 3 }, "현장실습 정보를 잔뜩 얻었다."], ["대학 부스를 돈다", "수시 준비↑", { univ: 6, will: 3 }, "가고 싶은 학과가 생겼다."]] })
];
function rollEvent(m) {
  const vac = VAC.includes(m);
  const noLab = st.q < 2; // 1학년 1학기엔 실습 수업이 없다
  const pool = EVENTS.map((e) => ({ e, w: (vac && e.school) || (noLab && ["smell", "beaker", "contest"].includes(e.id)) ? 0 : e.w(st, m) })).filter((x) => x.w > 0 && x.e.id !== st.lastEv);
  const tot = pool.reduce((a, x) => a + x.w, 0); if (!tot) return null;
  let r = R() * tot; for (const x of pool) { if ((r -= x.w) < 0) { st.lastEv = x.e.id; return x.e; } } return null;
}
/* 학생 이벤트: 첫 번째 선택지를 고를 확률 = base + 특성 보정 + 성향 보정. 담임 이벤트만 플레이어가 고른다. */
const TEACHER_EV = new Set([]);
const PICK = {
  game:    { b: 35, t: { gamer: 40, phone: 10, maladjust: 10, diligent: -25, goal: -15 }, s: { dil: -.4 } },
  skip:    { b: 20, t: { skipper: 35, maladjust: 35, loyal: 25, insider: 10, diligent: -30, goal: -15 }, s: { dil: -.4 } },
  smell:   { b: 60, t: { careful: 25, clumsy: -20, shy: -10 }, s: { safe: .4 } },
  beaker:  { b: 55, t: { careful: 25, clumsy: -15 }, s: { safe: .4 } },
  senior:  { b: 55, t: { goal: 20, studious: 10, apathy: -30, short: -10, maladjust: -15 }, s: { will: .3 } },
  sports:  { b: 45, t: { strong: 25, insider: 20, compete: 15, shy: -25, apathy: -10 } },
  fest:    { b: 45, t: { insider: 25, handy: 10, shy: -25, apathy: -15 } },
  cram:    { b: 40, t: { compete: 15, short: 10, phone: 5, diligent: -15, deep: -10 } },
  parent:  { b: 50, t: { goal: 20, apathy: -20, maladjust: -25, shy: -10 }, s: { soc: .3 } },
  phone:   { b: 50, t: { phone: -35, diligent: 20, goal: 10, morning: 10 }, s: { dil: .3 } },
  alarm:   { b: 45, t: { diligent: 20, goal: 10, apathy: -20 }, s: { dil: .4 } },
  teach:   { b: 50, t: { loyal: 20, insider: 15, shy: -15, apathy: -20 } },
  group:   { b: 35, t: { insider: 35, compete: 10, goal: 5, shy: -30 } },
  cold:    { b: 55, t: { compete: -10, diligent: -15, tough: -10, glass: 10 } },
  job:     { b: 30, t: { maladjust: 25, gamer: 5, goal: -15, studious: -15 }, s: { will: -.2 } },
  contest: { b: 35, t: { compete: 35, handy: 15, shy: -20, apathy: -20 }, s: { pr: .3 } },
  night:   { b: 45, t: { goal: 20, diligent: 15, tough: 10, short: -20, apathy: -20 }, s: { will: .2 } },
  ojt:     { b: 55, t: { careful: 15, diligent: 10, shy: -15, glass: -10 } },
  tip:     { b: 50, t: { goal: 25, studious: 10, apathy: -25 } },
  fair:    { b: 50, t: { handy: 10, studious: -15, goal: 0 }, s: { field: .5, univ: -.5 } },
  earlyout:{ b: 35, t: { loyal: 10, goal: 10, shy: -10 }, s: { will: .3 } },
  smoke:   { b: 35, t: { goal: 15, shy: 10 }, s: { will: .4, mt: .2 } }
};
function pickProb(id) {
  const P = PICK[id]; if (!P) return { p: 50, why: [] };
  let p = P.b; const why = [];
  for (const [t, v] of Object.entries(P.t || {})) if (v && has(t)) { p += v; why.push(`${TRAITS[t].em} ${TRAITS[t].n} ${v > 0 ? "+" : ""}${v}`); }
  for (const [k, c] of Object.entries(P.s || {})) { const v = Math.round((st[k] - 50) * c); if (Math.abs(v) >= 4) { p += v; why.push(`${NAME[k]} ${Math.round(st[k])} → ${v > 0 ? "+" : ""}${v}`); } }
  return { p: Math.round(cl(p, 5, 95)), why };
}
function applyChoice(e, CH, i) {
  const [lab, , d, msg, special] = CH[i]; let text = msg, delta = d ? apply(d) : {};
  const y = Math.floor(st.q / 4);
  if (special === "abs") { const n = ri(1, 3); st.absY[y] += n; st.semAbs += n; text += ` (결석 ${n}일)`; }
  if (special === "disc+") { st.discipline++; st.risk = cl(st.risk + 6, 5, 95); text += ` (생활교육위원회 ${st.discipline}회 · 유급 위험 ${Math.round(st.risk)}%)`; }
  if (special === "disc-") { st.discipline++; riskDown(2); text += ` (생활교육위원회 ${st.discipline}회 · 유급 위험 ${Math.round(st.risk)}%)`; }
  if (special === "talk") { riskDown(4); text += ` (유급 위험 ${Math.round(st.risk)}%)`; }
  if (special === "late") { st.lateY[y] += 1; st.semLate += 1; text += " (지각 1회)"; }
  if (special === "risk") {
    if (st.safe < 45 || has("clumsy")) { delta = apply({ hp: -14, mt: -10, safe: 12 }); text = "결국 어지러워 보건실에 실려 갔다. 크게 다치진 않았지만… 안전이 왜 중요한지 몸으로 배웠다."; }
    else { delta = apply({ safe: -3 }); text = "다행히 별일은 없었다. 운이 좋았을 뿐이다."; }
  }
  if (special === "contest") {
    const sc = st.pr * .65 + st.k * .2 + st.hand * .1 + (has("compete") ? 12 : 0) + ri(-10, 10);
    if (sc >= 60) { st.awards.push("실험 경진대회 입상"); delta = apply({ will: 8, mt: 8 }); text = "🏆 입상! 상장을 받았다."; }
    else { delta = apply({ pr: 3, mt: -3 }); text = "아쉽게 입상은 못 했지만 많이 배웠다."; }
  }
  return { lab, text, delta };
}
function showEvent(e) {
  const CH = e.c();
  const head = `<h3>${e.t}</h3><p>${esc(e.d(st))}</p>`;
  if (TEACHER_EV.has(e.id)) {
    return ask(`<span class="evtag">담임의 선택</span>${head}<div class="choices">${CH.map((c, i) => `<button class="choice" data-i="${i}">${c[0]}${c[1] ? `<small>${c[1]}</small>` : ""}</button>`).join("")}</div>`, (m, done) => {
      $$(".choice", m).forEach((b) => b.onclick = () => { const r = applyChoice(e, CH, +b.dataset.i); addLog(`<b>${e.t}</b> → 담임: ${r.lab}<br>${r.text} ${fmtD(r.delta)}`, "ev"); done(); });
    });
  }
  // 학생이 성격대로 결정
  const { p, why } = CH.length > 1 ? pickProb(e.id) : { p: 100, why: [] };
  const idx = R() * 100 < p ? 0 : 1, probs = CH.length > 1 ? [p, 100 - p] : [100];
  const r = applyChoice(e, CH, idx);
  addLog(`<b>${e.t}</b> → ${esc(st.name)}: ${r.lab}<br>${r.text} ${fmtD(r.delta)}`, "ev");
  return ask(`<span class="evtag">${esc(st.name)}의 선택</span>${head}
    <div class="choices">${CH.map((c, i) => `<div class="choice" style="cursor:default;${i === idx ? "border-color:var(--deep);background:#dcefe6" : "opacity:.55"}">
      <div style="display:flex;justify-content:space-between;gap:8px"><span>${i === idx ? "👉 " : ""}${c[0]}</span><b style="font-family:var(--pix);font-weight:400">${probs[i]}%</b></div>
      <div style="height:6px;border-radius:9px;background:#e3e7de;margin-top:6px;overflow:hidden"><i style="display:block;height:100%;width:${probs[i]}%;background:${i === idx ? "var(--deep)" : "#b9bfb2"}"></i></div></div>`).join("")}</div>
    ${why.length ? `<p style="font-size:13px;color:var(--muted);margin:12px 0 0">이렇게 고른 이유: ${why.map(esc).join(" · ")}</p>` : `<p style="font-size:13px;color:var(--muted);margin:12px 0 0">특별히 끌리는 쪽이 없었다.</p>`}
    <p style="margin:12px 0 0">${r.text} ${fmtD(r.delta)}</p>
    <div class="choices"><button class="btn" id="ok">확인</button></div>`, (m, done) => $("#ok", m).onclick = () => done());
}

/* =============== 특별 단계 =============== */
async function specials(q) {
  const steps = [];
  if (q % 4 === 1 || q % 4 === 3) steps.push(examStep);
  if (q % 4 === 3) steps.push(yearEndCheck);
  if (q % 4 === 3) steps.push(funcExamStep);
  if (q === 3) steps.push(trackStep);
  if (q === 5) steps.push(visitStep);
  if (q === 7) steps.push(hazResultStep, interviewStep);
  if (q === 9) steps.push(cabExamStep);
  if (q === 11) steps.push(gradStep);
  for (const f of steps) { if (st.ending) return; await f(); }
}
async function examStep() {
  const n = st.grades.length + 1, yr = Math.ceil(n / 2), sm = n % 2 ? 1 : 2;
  const ex = 10 + 4.8 * n, exA = 10 + 4.8 * Math.min(n, 4), exS = 18 + 4.5 * n;
  const att = 14 - st.semAbs * 1.6 - st.semLate * .7;
  const rel = .4 * (st.aca - exA) + .3 * (st.k - ex) + .15 * (st.pr - ex) + .1 * (st.safe - exS) + att + (has("compete") ? 4 : 0) + (R() * 12 - 6);
  const top = Math.round(cl(50 - rel * 1.5, 1, 99));
  st.grades.push(top);
  const ga = top <= 10 ? "최상위" : top <= 20 ? "상위권" : top <= 50 ? "중위권" : top <= 80 ? "중하위권" : "하위권";
  addLog(`📝 ${yr}학년 ${sm}학기 성적: <b>상위 ${top}%</b> (${ga})`, top <= 30 ? "good" : top >= 70 ? "bad" : "");
  if (top <= 20) apply({ will: 4, mt: 5 }); else if (top >= 80) apply({ mt: -5 });
  await okModal(`<h3>📝 ${yr}학년 ${sm}학기 성적표</h3><div class="grade">상위 ${top}%</div><p style="text-align:center;color:var(--muted)">${ga}</p>
    <table class="rc"><tr><th>이번 학기 결석</th><td>${st.semAbs}일</td><th>지각</th><td>${st.semLate}회</td></tr>
    <tr><th>국영수</th><td>${Math.round(st.aca)}</td><th>전공기초</th><td>${Math.round(st.k)}</td></tr><tr><th>전공실무</th><td>${Math.round(st.pr)}</td><th>안전 의식</th><td>${Math.round(st.safe)}</td></tr>
    <tr><th>지금까지 평균</th><td colspan="3">상위 ${avgTop()}%</td></tr></table>
    <p style="font-size:14px;color:var(--muted)">${top <= 20 ? "이대로면 삼성 내신 조건(상위 20%)도 문제없어요!" : st.semAbs + st.semLate ? "결석·지각도 성적에 영향을 줘요." : "전공 실력을 더 올려 보세요."}</p>`);
  st.semAbs = 0; st.semLate = 0;
}
async function yearEndCheck() {
  const y = Math.floor((st.q - 1) / 4);
  if (st.absY[y] >= 64) return finish("E8");
  if (has("maladjust") && y === 0) {
    const r = Math.round(st.risk), fail = R() * 100 < r;
    await okModal(`<h3>⚖️ 진급 심의</h3><p>${esc(st.name)}의 1학년 출결과 생활 기록을 두고 진급 심의가 열렸다.</p>
      <table class="rc"><tr><th>1학년 결석</th><td>${st.absY[0]}일</td><th>생활교육위원회</th><td>${st.discipline}회</td></tr><tr><th>유급 위험도</th><td colspan="3"><b>${r}%</b></td></tr></table>
      <div class="big">${fail ? "⛔" : "😮‍💨"}</div><p style="text-align:center;font-family:var(--pix);font-size:20px">${fail ? "유급 결정…" : "가까스로 2학년 진급!"}</p>
      <p style="text-align:center;color:var(--muted)">${fail ? "끝내 수업일수를 채우지 못했다." : "운이 따랐다. 하지만 아직 안심은 이르다."}</p>`);
    if (fail) return finish("E8");
    addLog(`⚖️ 진급 심의 통과 (유급 위험도 ${r}%)`, "good");
  }
  if (st.absY[y] >= 35) addLog(`⚠️ ${y + 1}학년 결석 ${st.absY[y]}일! 1년에 64일(수업일수의 1/3)을 넘기면 유급이에요.`, "bad");
}
async function funcExamStep() {
  if ((st.func || 0) < 10 || st.certs.includes("위험물기능사") || st.certs.includes("위험물산업기사")) return;
  const p = Math.round(Math.min(45, 10 + st.func * .25 + Math.max(0, st.k - 40) * .2));
  const pass = R() * 100 < p;
  if (pass) { st.certs.push("위험물기능사"); apply({ will: 6, mt: 8 }); } else apply({ mt: -4 });
  addLog(pass ? `📜 <b>위험물기능사 합격!</b> (합격 확률 ${p}%)` : `📜 위험물기능사 불합격… (합격 확률 ${p}%)`, pass ? "good" : "bad");
  await okModal(`<h3>📜 위험물기능사 결과</h3><div class="big">${pass ? "🎉" : "😭"}</div><p style="text-align:center;font-family:var(--pix);font-size:22px">${pass ? "합격!" : "불합격"}</p>
    <p style="text-align:center;color:var(--muted)">이번 합격 확률 ${p}% · 준비도 ${Math.round(st.func)}<br>${pass ? "고등학생이 위험물기능사라니!" : "합격률이 낮은 시험이에요. 준비를 더 쌓으면 확률이 올라가요."}</p>`);
}
// 이전 저장 파일은 기록이 생기기 전까지 현재 성실도를 사용한다.
function consistency() {
  const mean = st.dilTerms ? st.dilSum / st.dilTerms : st.dil;
  const terms = Math.max(1, st.q);
  const missed = Math.max(0, totalAbs() - (st.sickDays || 0));
  const attendance = Math.max(0, 1 - (missed + totalLate() / 3) / terms);
  return Math.min(1, Math.max(0, (mean - 50) / 30)) * attendance;
}
async function trackStep() {
  // 내 성향에 따라 도제반이 끌리는지/싫은지
  let d = ri(-10, 10) + (st.will - 50) * .3 + (st.pr - st.aca) * .3;
  const why = [];
  const T = { goal: 20, handy: 15, diligent: 10, insider: 5, strong: 5, apathy: -25, maladjust: -20, studious: -12, shy: -5, gamer: -5 };
  for (const [t, v] of Object.entries(T)) if (has(t)) { d += v; why.push(`${TRAITS[t].em} ${TRAITS[t].n}`); }
  const mood = d >= 8 ? "want" : d <= -8 ? "hate" : "";
  st.said = mood === "want" ? "도제반 가고 싶어요! 회사 다니면서 돈도 벌고, 자격증도 따고!" : mood === "hate" ? "도제반… 방과후까지? 솔직히 귀찮은데…" : "도제반이랑 일반반… 뭐가 나을까?";
  const badge = (v) => (mood === "want" && v === "doje") || (mood === "hate" && v === "gen") ? `<span class="tag" style="background:#ffd6e2;border-color:#e889a6;color:#b0305a">💖 하고 싶어요</span>`
    : (mood === "hate" && v === "doje") || (mood === "want" && v === "gen") ? `<span class="tag" style="background:#dfe3ea;color:#4a5468">😤 내키지 않아요</span>` : "";
  const choice = await ask(`<h3>🔀 2학년 반 편성 — 도제반 모집</h3>
    <p>산학일체형 도제반은 방과후에 <b>위험물산업기사</b>를 준비하고, 기업 견학과 면접을 거쳐 <b>협약 기업과 계약</b>해요. 3학년이 되면 월·화는 회사에서 OJT로 일을 배워요.</p>
    <div class="quote">“${esc(st.said)}”</div>
    ${why.length ? `<p style="font-size:13px;color:var(--muted);margin-top:10px">내 성향: ${why.map(esc).join(" · ")}</p>` : ""}
    <p>도제반 합격선은 55점이에요. 내신 50점, 전공·실습 20점, 성실·의지 20점, 면접 10점에서 출결 감점을 빼요. 전공기초는 10, 전공실무는 8을 넘긴 만큼 각각 최대 10점을 받아요. 분기마다 성실하게 생활하고 출결을 잘 관리하면 최대 4점을 더 받아요.</p>
    <div class="choices"><button class="choice" data-v="doje">🏭 도제반에 지원한다 ${badge("doje")}<small>바쁘지만 취업·진학 선택지가 넓어져요</small></button>
    <button class="choice" data-v="gen">🏫 일반반으로 간다 ${badge("gen")}<small>3학년 때 현장실습 또는 수시 진학</small></button></div>`, (m, done) => $$(".choice", m).forEach((b) => b.onclick = () => done(b.dataset.v)));
  if (choice === "gen") {
    st.track = "gen";
    if (mood === "want") { apply({ mt: -6, will: -4 }); addLog("🏫 일반반으로 진급했다. 사실 도제반 가고 싶었는데… 아쉽다.", "bad"); }
    else { if (mood === "hate") apply({ mt: 4 }); addLog("🏫 일반반으로 진급했다.", "ev"); }
    return;
  }
  if (mood === "hate" && R() < .65) {
    const v = await ask(`<h3>😮‍💨 마음속 갈등</h3><div class="quote">“${esc(st.said)}”</div><p style="margin-top:12px">도제반이 내키지 않는다. 그래도 마음을 다잡아 볼까?</p>
      <div class="choices"><button class="choice" data-v="push">그래도 해 본다<small>마음을 다잡을 수도, 결국 포기할 수도</small></button><button class="choice" data-v="give">그냥 일반반 갈래</button></div>`, (m, done) => $$(".choice", m).forEach((b) => b.onclick = () => done(b.dataset.v)));
    if (v === "give") { st.track = "gen"; addLog("🏫 내키지 않아서 일반반으로 갔다.", "ev"); return; }
    if (R() > .45) { st.track = "gen"; apply({ mt: -5 }); addLog("🙅 결국 마음을 못 다잡고 일반반으로 갔다.", "bad"); await okModal(`<h3>🙅 결국 포기</h3><p>지원서를 쓰다 말았다. 일반반으로 진급한다.</p>`); return; }
    apply({ mt: -6 });
  }
  const answers = [
    ["실습 중 실수를 줄인 경험을 말씀드릴게요.", "전공실무·안전", (st.pr + st.safe) / 80],
    ["수업에서 배운 원리를 현장에 적용하고 싶어요.", "전공기초·국영수", (st.k + st.aca) / 75],
    ["팀원과 역할을 나눠 과제를 마친 경험이 있어요.", "사교성·성실", (st.soc + st.dil) / 165]
  ];
  const answer = await ask(`<h3>🏭 도제반 선발 면접</h3><p>“회사와 학교를 오가며 배울 때, 본인의 어떤 강점이 도움이 될까요?”</p>
    <p class="hint">답변과 관련된 능력치가 높을수록 좋은 평가를 받아요.</p>
    <div class="choices">${answers.map(([label, skill], i) => `<button class="choice" data-answer="${i}">${label}<small>${skill}</small></button>`).join("")}</div>`,
    (m, done) => $$("[data-answer]", m).forEach(b => b.onclick = () => done(Number(b.dataset.answer))));
  const abs = totalAbs() - (st.sickDays || 0);
  const parts = [
    ["내신", (100 - (avgTop() ?? 50)) * .5],
    ["전공기초", Math.min(10, Math.max(0, st.k - 10))],
    ["전공실무", Math.min(10, Math.max(0, st.pr - 8))],
    ["성실·의지", (st.dil + st.will) / 10],
    ["꾸준한 학교생활 가산점", 4 * consistency()],
    ["면접 · " + answers[answer][1], Math.min(10, answers[answer][2] * 10)],
    [`몸살 제외 결석 ${abs}일 · 지각 ${totalLate()}회`, -abs * 1.5 - totalLate() * .5]
  ].map(([label, value]) => [label, Math.round(value * 10) / 10]);
  const score = Math.round(parts.reduce((sum, [, v]) => sum + v, 0) * 10) / 10;
  const ok = score >= 55;
  if (ok) { st.track = "doje"; apply({ will: 5 }); addLog("🏭 <b>도제반 선발!</b> 방과후 위험물산업기사 수업이 시작된다.", "good"); }
  else { st.track = "gen"; apply({ mt: -6 }); addLog("😢 도제반 선발에서 떨어져 일반반으로 갔다.", "bad"); }
  await okModal(`<h3>${ok ? "🎉 도제반 선발!" : "😢 도제반 불합격"}</h3><p>선발 점수 <b>${score}점</b> · 합격선 55점</p>
    ${parts.map(([label, v]) => `<div class="kv"><span>${label}</span><b>${v}점</b></div>`).join("")}
    <p>${ok ? "방과후 위험물산업기사 수업이 시작돼요." : "일반반에서도 현장실습과 수시 진학을 준비할 수 있어요."}</p>`);
}
async function visitStep() {
  if (st.track !== "doje") return;
  const opts = [...COMPANY].sort(() => R() - .5).slice(0, 3);
  st.wish = await ask(`<h3>🚌 협약 기업 견학</h3><p>도제반 친구들과 협약 기업을 둘러봤다. 가장 가고 싶은 회사는?</p>
    <div class="choices">${opts.map((c) => `<button class="choice" data-c="${c}">🏭 ${c}<small>${FIELD[c]} 분야</small></button>`).join("")}</div>`,
    (m, done) => $$(".choice", m).forEach((b) => b.onclick = () => done(b.dataset.c)));
  apply({ will: 4 }); addLog(`🚌 기업 견학. 1지망: <b>${esc(st.wish)}</b>`, "ev");
}
async function hazResultStep() {
  if (st.track !== "doje") return;
  const pass = R() < .35; // 2학년 35% + 3학년 재도전 23% → 누적 약 50%
  if (pass) { st.certs.push("위험물산업기사"); apply({ will: 8, mt: 10 }); } else apply({ mt: -8 });
  addLog(pass ? "🔥 <b>위험물산업기사 합격!</b> 고등학생이 산업기사라니!" : "💧 위험물산업기사 불합격…", pass ? "good" : "bad");
  await okModal(`<h3>🔥 위험물산업기사 결과</h3><div class="big">${pass ? "🎉" : "😭"}</div><p style="text-align:center;font-family:var(--pix);font-size:22px">${pass ? "최종 합격!" : "아쉽게 불합격"}</p><p style="text-align:center;color:var(--muted)">${pass ? "도제반의 약 3분의 1이 2학년에 합격해요." : "3학년 1학기에 한 번 더 기회가 있어요. (최종적으로 도제반의 절반 정도가 따요)"}</p>`);
}
async function interviewStep() {
  if (st.track !== "doje") return;
  const wish = st.wish || COMPANY[0];
  const sc = st.mt * .15 + st.dil * .25 + st.pr * .2 + st.safe * .1 + st.soc * .2 + (st.certs.includes("위험물산업기사") ? 15 : 0) - totalAbs() * .5 + (R() * 10 - 5);
  const ok = sc >= 52;
  st.company = ok ? wish : pick(COMPANY.filter((c) => c !== wish));
  addLog(ok ? `🤝 1지망 <b>${esc(wish)}</b> 면접 합격! 도제 계약을 맺었다.` : `🤝 1지망은 떨어졌지만 2차 매칭으로 <b>${esc(st.company)}</b>와 계약했다.`, ok ? "good" : "");
  await okModal(`<h3>🤝 기업 면접 & 도제 계약</h3><p>${ok ? `면접관: "출결도 좋고 기본기가 탄탄하네요. 함께합시다!"` : has("shy") ? `면접관: "너무 긴장했나 봐요…"` : `면접관: "조금 더 성실함을 보여 줬으면 좋았을 텐데요…"`}</p>
    <p><b>${ok ? "1지망 합격" : "2차 매칭"}</b> → <b>${esc(coName(st.company))}</b>와 도제 계약!</p><p style="color:var(--muted);font-size:14px">3학년부터 월·화는 이 회사로 출근해요.</p>`, "3학년 시작!");
}
async function cabExamStep() {
  const doje = st.track === "doje";
  const baseChance = doje ? 90 : Math.min(80, 50 + (st.cab || 0) * .6);
  const bonus = Math.round(consistency() * (doje ? 7 : 12));
  const p = (baseChance + bonus) / 100;
  const pass = R() < p;
  if (pass) { st.certs.push("화학분석기능사"); apply({ will: 5, mt: 6 }); } else apply({ mt: -6 });
  addLog(pass ? "🔬 <b>화학분석기능사 합격!</b>" : "🔬 화학분석기능사 불합격…", pass ? "good" : "bad");
  let hazHtml = "";
  if (doje && !st.certs.includes("위험물산업기사")) {
    const hp = R() < .23;
    if (hp) { st.certs.push("위험물산업기사"); apply({ will: 6, mt: 8 }); }
    addLog(hp ? "🔥 <b>위험물산업기사 재도전 합격!</b>" : "💧 위험물산업기사 재도전도 불합격…", hp ? "good" : "bad");
    hazHtml = `<hr style="border:none;border-top:1px dashed var(--line);margin:16px 0"><p style="text-align:center;font-family:var(--pix);font-size:18px">🔥 위험물산업기사 재도전: ${hp ? "합격!" : "불합격"}</p>`;
  }
  await okModal(`<h3>🔬 3학년 1학기 자격증 결과</h3><div class="big">${pass ? "🎉" : "😭"}</div><p style="text-align:center;font-family:var(--pix);font-size:22px">화학분석기능사 ${pass ? "합격!" : "불합격"}</p>
    <p style="text-align:center">게임 내 합격 확률 ${Math.round(p * 100)}% · 꾸준한 학교생활 보너스 +${bonus}%p 포함</p>${hazHtml}`);
}
async function gradStep() {
  if (st.etc >= 50) st.certs.push("컴퓨터활용능력 등");
  if (st.track === "doje") {
    const p = Math.min(.95, .6 + (st.ilk || 0) * .006), pass = R() < p;
    if (pass) st.certs.push("일학습병행자격(화학물질분석 L3)");
    addLog(pass ? "🏭 <b>일학습병행자격(화학물질분석 L3) 취득!</b>" : "🏭 일학습병행자격 외부평가 불합격…", pass ? "good" : "bad");
    await okModal(`<h3>🏭 일학습병행 외부평가 결과</h3><div class="big">${pass ? "🎉" : "😭"}</div><p style="text-align:center;font-family:var(--pix);font-size:20px">화학물질분석 L3 ${pass ? "합격!" : "불합격"}</p><p style="text-align:center;color:var(--muted)">이번 합격률 ${Math.round(p * 100)}% (일학습병행 준비 ${Math.round(st.ilk || 0)})</p>`, "졸업식으로");
  }
  const at = avgTop(), perfect = totalAbs() === 0 && totalLate() === 0;
  let e;
  if (st.track === "doje") {
    if (perfect && at <= 20 && st.gsat >= 60) e = "E1";
    else { const p = .5 + (st.field >= 70 ? .1 : 0) - (at <= 40 ? .1 : 0); e = R() < p ? "E2" : (at <= 35 && st.will >= 45 && st.aca >= 45 ? "E4" : "E3"); }
  } else {
    if (st.field < 35 && st.univ < 35 && st.will < 35) e = "E7";
    else {
      const job = st.field + st.pr * .3 + (st.certs.includes("위험물기능사") ? 15 : 0), uni = st.univ + st.aca * .3;
      if (job >= uni) e = job >= 40 ? "E5" : "E7";
      else e = at <= 50 && st.aca >= 40 ? "E4" : "E6";
    }
  }
  // 여학생: 중간 이상(내신 상위 50% 이내)이면 품질·분석 직무 채용 수요로 대기업·중견기업 취업 가능성이 높다
  if (e !== "E1" && st.sex === "f" && at <= 50 && R() < .6) { e = at <= 25 && totalAbs() <= 5 ? "E1" : "E9"; st.fRoute = true; }
  if (at != null && at <= 10) {
    st.admission = pick(["국립공주대학교", "한국기술교육대학교(한기대)"]);
    const job = ["E1", "E2", "E3", "E5", "E9"].includes(e);
    const enroll = !job || await ask(`<h3>🎓 ${st.admission} 합격!</h3>
      <p>내신 평균 상위 ${at}%로 4년제 대학에 합격했어요. 졸업 후 어느 길을 택할까요?</p>
      <div class="choices"><button class="choice" id="enroll">${st.admission} 진학</button>
      <button class="choice" id="work">${ENDINGS[e].n}</button></div>`, (m, done) => {
        $("#enroll", m).onclick = () => done(true);
        $("#work", m).onclick = () => done(false);
      });
    if (enroll) { e = "E4"; st.fRoute = false; }
  }
  finish(e);
}
function finish(e) {
  st.ending = e; const EN = ENDINGS[e];
  const at = avgTop(), perfect = totalAbs() === 0 && totalLate() === 0;
  const score = EN.pts + Math.round((st.aca + st.k + st.pr + st.safe) / 4) + st.certs.length * 40 + st.awards.length * 30;
  dex.endings[e] = (dex.endings[e] || 0) + 1; dex.runs++; const best = score > dex.best; if (best) dex.best = score; saveDex();
  LS.set("kiugi_run_v2", null); renderGame();
  const chk = st.track === "doje" && !["E1", "E4", "E8", "E9"].includes(e) ? `<p style="margin-top:14px"><b>🏢 삼성 입사 조건 체크</b></p><ul class="check">
      <li>${perfect ? "✅" : "❌"} 3년 개근 (결석 ${totalAbs()}일, 지각 ${totalLate()}회)</li><li>${at <= 20 ? "✅" : "❌"} 내신 상위 20% (평균 상위 ${at}%)</li>
      <li>${st.gsat >= 60 ? "✅" : "❌"} GSAT 준비 60 이상 (${Math.round(st.gsat)})</li></ul>` : "";
  const uni = pick(["공주대학교", "한국기술교육대학교", "순천향대학교", "한국폴리텍대학"]);
  const extra = e === "E2" ? `<p>🏭 ${esc(coName(st.company) || "도제 기업")} 입사 + 🎓 ${uni} 일학습병행 과정</p>${st.sex === "m" ? (st.certs.includes("화학분석기능사") ? "<p>🪖 산업기능요원(병역특례)으로 회사에 다니며 병역 의무를 대신한다.</p>" : "<p>🪖 화학분석기능사가 없어 산업기능요원(병역특례) 편입은 못 했다… 입대했다가 제대 후 복직한다.</p>") : ""}`
    : st.fRoute ? `<p>📩 ${e === "E1" ? "대기업" : "중견기업"}에서 먼저 스카우트 제의가 들어왔다! 품질·분석 직무로 입사한다.</p>`
    : e === "E1" ? "<p>🏢 3년 개근, 내신 상위 20%, GSAT 통과! <b>삼성</b>에 입사했다.</p>" : "";
  openModal(`${face(st, 140)}<p style="text-align:center;color:var(--muted);margin:4px 0">${esc(st.name)} · ${st.traits.map((t) => TRAITS[t].em).join("")} · ${st.track === "doje" ? "도제반" : st.q >= 4 ? "일반반" : "1학년"}</p>
    <div class="big">${EN.em}</div><h3 style="text-align:center;font-size:26px">ENDING · ${EN.n}</h3>
    ${st.admission ? `<p class="quote" style="text-align:center">🎓 내신 평균 상위 ${at}% · 4년제 대학<br><b>${esc(st.admission)} 합격!</b></p>` : ""}
    <p style="text-align:center">${EN.d}</p>${extra}
    <table class="rc"><tr><th>내신 평균</th><td>${at != null ? "상위 " + at + "%" : "-"}</td><th>결석/지각</th><td>${totalAbs()}일 / ${totalLate()}회</td></tr>
    <tr><th>자격증</th><td colspan="3">${st.certs.length ? st.certs.map(esc).join(", ") : "없음"}</td></tr>
    ${st.awards.length ? `<tr><th>수상</th><td colspan="3">${st.awards.map(esc).join(", ")}</td></tr>` : ""}
    <tr><th>최종 점수</th><td colspan="3"><b style="font-family:var(--pix);font-size:18px">${score}점</b> ${best ? "🏆 최고 기록!" : ""} · 등급 ${EN.g}</td></tr></table>${chk}
    <div class="choices"><button class="btn" id="again">✏️ 다른 신입생으로 다시</button><button class="btn ghost" id="toDex">📖 도감 보기 (엔딩 ${Object.keys(dex.endings).length}/${Object.keys(ENDINGS).length})</button></div>`, (m) => {
    $("#again", m).onclick = () => { closeModal(); renderMake(); };
    $("#toDex", m).onclick = () => { closeModal(); renderDex(); };
  });
}

/* =============== 도감 =============== */
function renderDex() {
  $("#cal").classList.add("hidden");
  $("#scDex").innerHTML = `<div class="paper card dex" style="padding:26px">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px"><h2>📖 졸업 엔딩 도감 ${Object.keys(dex.endings).length} / ${Object.keys(ENDINGS).length}</h2><button class="btn" id="back">← 돌아가기</button></div>
    <p style="color:var(--muted)">지금까지 ${dex.runs}명 졸업 · 최고 점수 ${dex.best}점</p>
    <div class="dgrid">${Object.entries(ENDINGS).map(([id, EN]) => { const got = dex.endings[id]; return `<div class="dcell ${got ? "" : "lock"}"><div class="em">${EN.em}</div><div class="nm">${got ? EN.n : "???"}</div><div class="ds">${got ? EN.d + `<br><b>${got}회</b>` : "아직 보지 못한 엔딩"}</div></div>`; }).join("")}</div>
    <h2>🧩 특성 도감 ${Object.keys(dex.traits).length} / ${Object.keys(TRAITS).length}</h2><p style="color:var(--muted);margin:0">입학시킨 학생의 특성이 모여요.</p>
    <div class="dgrid sm">${Object.entries(TRAITS).map(([id, T]) => { const got = dex.traits[id]; return `<div class="dcell ${got ? "" : "lock"}"><div class="em">${T.em}</div><div class="nm">${got ? T.n : "???"}</div><div class="ds">${got ? T.d : ""}</div></div>`; }).join("")}</div>
  </div>`;
  $("#back").onclick = () => st && !st.ending ? renderGame() : renderTitle();
  show("scDex");
}

$("#home").onclick = () => { if (busy) return; closeModal(); renderTitle(); };
$("#dexBtn").onclick = () => { if (busy) return; closeModal(); renderDex(); };
const run = LS.get("kiugi_run_v2"); if (run && !run.ending) { st = run; st.func = st.func || 0; st.aca = st.aca ?? Math.round(st.k * .6); st.pr = st.pr ?? Math.round(st.k * .6); st.ilk = st.ilk || 0; st.cab = st.cab || 0; }
renderTitle();
}





