(() => {
'use strict';
const { initStore, playerId, isHidden } = window.QuestStore;

const CFG = window.OT_CONFIG;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = (f) => f.replace(/(\d+)/g, "<sub>$1</sub>");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let store, me = null, pid = null, settings = { unlocked: 1, hiddenList: [] }, board = { top: [], ranks: {}, count: 0 }, view = "login";

/* ------------------------------------------------------------ sound */
let sndOn = true, actx = null;
function sfx(type) {
  if (!sndOn) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const seq = { ok: [[660, .08], [880, .12]], no: [[220, .15], [170, .2]], win: [[523, .1], [659, .1], [784, .1], [1046, .25]], tap: [[520, .04]] }[type] || [[440, .1]];
    let t = actx.currentTime;
    for (const [f, d] of seq) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = "square"; o.frequency.value = f;
      g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d); t += d * .9;
    }
  } catch {}
}
$("#who").style.cursor = "pointer";
$("#who").onclick = () => {
  if (!me) return;
  openModal(`<h3>✏️ 닉네임 바꾸기</h3><p class="desc">순위표에 보이는 이름이에요. 친구를 놀리거나 기분 나쁜 닉네임은 선생님이 숨길 수 있어요.</p>
    <div class="field"><input id="nn" maxlength="8" value="${esc(me.nick || "")}"></div><div class="mfoot"><div class="msg" id="pm"></div><button class="btn gold" id="nsave">바꾸기</button></div>`, (m) => {
    $("#nsave", m).onclick = () => { const v = $("#nn", m).value.trim(); if (v.length < 2) { $("#pm", m).innerHTML = `<span class="no-t">2~8자로 입력해 주세요.</span>`; return; } me.nick = v; save(true); closeModal(); toast("닉네임을 바꿨어요. 순위표에 곧 반영돼요."); };
  });
};
$("#sndBtn").onclick = () => { sndOn = !sndOn; $("#sndBtn").textContent = sndOn ? "🔊" : "🔇"; };

function toast(msg, cls = "") {
  const d = document.createElement("div"); d.className = "t " + cls; d.innerHTML = msg;
  $("#toast").appendChild(d); setTimeout(() => d.remove(), 2600);
}
function confetti(n = 60) {
  const cols = ["#ffd166", "#4cc9f0", "#b388ff", "#ff7a59", "#4fe3a1"];
  for (let i = 0; i < n; i++) {
    const c = document.createElement("div"); c.className = "conf";
    c.style.left = (50 + (Math.random() - .5) * 20) + "vw"; c.style.top = "45vh";
    c.style.background = cols[i % cols.length];
    c.style.setProperty("--dx", (Math.random() - .5) * 900 + "px");
    c.style.setProperty("--dy", (Math.random() * 500 - 150) + "px");
    c.style.setProperty("--r", Math.random() * 720 + "deg");
    document.body.appendChild(c); setTimeout(() => c.remove(), 1700);
  }
}

/* ------------------------------------------------------------ modal */
function openModal(html, onMount) {
  $("#mbox").innerHTML = `<button class="mclose" aria-label="닫기">✕</button>` + html;
  $("#modal").classList.remove("hidden");
  $(".mclose", $("#mbox")).onclick = closeModal;
  onMount && onMount($("#mbox"));
}
function closeModal() { $("#modal").classList.add("hidden"); $("#mbox").innerHTML = ""; render(); }
$("#modal").addEventListener("mousedown", (e) => { if (e.target.id === "modal") closeModal(); });

/* ------------------------------------------------------------ save & score */
let saveT = null;
function recalc() {
  const c = me.ch;
  c[1].score = Object.values(c[1].solved || {}).reduce((a, b) => a + b, 0) + (c[1].escapePts || 0);
  c[2].score = Object.values(c[2].cards || {}).reduce((a, x) => a + (x.name || 0) + (x.use || 0), 0) + Object.values(c[2].missions || {}).reduce((a, b) => a + b, 0);
  c[3].score = Object.values(c[3].found || {}).reduce((a, b) => a + b, 0);
  c[4].score = Object.values(c[4].cards || {}).reduce((a, b) => a + b, 0) + (c[4].bossBest || 0);
  me.total = c[1].score + c[2].score + c[3].score + c[4].score;
}
function save(now = false) {
  recalc(); me.updatedAt = Date.now(); updateTop();
  clearTimeout(saveT);
  const go = () => store.savePlayer(pid, me).catch((e) => { console.error(e); toast("⚠️ 저장 실패 — 인터넷 연결을 확인하세요"); });
  now ? go() : (saveT = setTimeout(go, 700));
}
let shownScore = 0;
function updateTop() {
  const hid = isHidden(pid, me, settings.hiddenList);
  $("#who").innerHTML = hid ? `🚫 ${esc(me.nick)} <small style="color:var(--no)">숨김</small>` : `${esc(me.nick || me.name)} ✏️`;
  const target = me.total, start = shownScore, t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 600); shownScore = Math.round(start + (target - start) * k); $("#scoreChip").textContent = "★ " + shownScore.toLocaleString(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  const r = board.ranks && board.ranks[pid];
  $("#rankChip").textContent = r ? `🏆 ${r}위 / ${board.count}명` : "🏆 집계 중";
}

/* ------------------------------------------------------------ art */
const G = `stroke="#cfeeff" stroke-width="3" fill="rgba(191,233,255,.13)" stroke-linejoin="round"`;
const LQ = (c) => `fill="${c}" opacity=".85"`;
const ticks = (x, y1, y2, n, w = 8) => { let s = ""; for (let i = 0; i <= n; i++) { const y = y1 + (y2 - y1) * i / n; s += `<line x1="${x}" y1="${y}" x2="${x + (i % 5 === 0 ? w + 4 : w)}" y2="${y}" stroke="#cfeeff" stroke-width="1.5"/>`; } return s; };
const EQ = {
  beaker: () => `<path d="M28 150 L92 150 Q100 150 100 142 L100 92 L30 92 L30 142 Q30 150 38 150 Z" ${LQ("#4cc9f0")}/><path d="M22 26 L30 32 L30 142 Q30 150 38 150 L92 150 Q100 150 100 142 L100 30 L104 26" ${G}/>${ticks(34, 50, 130, 4, 10)}`,
  erlen: () => `<path d="M38 104 L24 142 Q22 150 32 150 L88 150 Q98 150 96 142 L82 104 Z" ${LQ("#ff8fab")}/><path d="M50 18 L50 62 L22 140 Q19 150 31 150 L89 150 Q101 150 98 140 L70 62 L70 18" ${G}/><line x1="46" y1="18" x2="74" y2="18" stroke="#cfeeff" stroke-width="3"/>`,
  cylinder: () => `<rect x="50" y="70" width="20" height="72" ${LQ("#80ed99")}/><path d="M48 14 L48 142 L72 142 L72 18 L76 12" ${G}/><path d="M34 142 L86 142 L90 152 L30 152 Z" ${G}/>${ticks(50, 24, 136, 12, 6)}`,
  burette: () => `<rect x="54" y="40" width="12" height="80" ${LQ("#ffd166")}/><rect x="54" y="6" width="12" height="114" ${G}/>${ticks(54, 12, 116, 13, 5)}<rect x="42" y="120" width="36" height="9" rx="3" fill="#cfeeff"/><rect x="74" y="118" width="16" height="13" rx="3" fill="#4cc9f0"/><path d="M56 129 L64 129 L61 154 L59 154 Z" ${G}/>`,
  pipette: () => `<ellipse cx="60" cy="82" rx="15" ry="24" ${LQ("#b388ff")}/><path d="M57 4 L57 58 Q45 64 45 82 Q45 100 57 106 L58 154 L62 154 L63 106 Q75 100 75 82 Q75 64 63 58 L63 4 Z" ${G}/><line x1="53" y1="30" x2="67" y2="30" stroke="#ffd166" stroke-width="2.5"/>`,
  volflask: () => `<circle cx="60" cy="118" r="30" ${LQ("#4cc9f0")}/><path d="M54 14 L54 84 Q28 92 28 118 Q28 150 60 150 Q92 150 92 118 Q92 92 66 84 L66 14" ${G}/><rect x="51" y="6" width="18" height="10" rx="3" fill="#f2c4ce"/><line x1="50" y1="42" x2="70" y2="42" stroke="#ffd166" stroke-width="2.5"/>`,
  testtube: () => `<path d="M48 96 L72 96 L72 128 Q72 142 60 142 Q48 142 48 128 Z" ${LQ("#ff7a59")}/><path d="M48 16 L48 128 Q48 142 60 142 Q72 142 72 128 L72 16" ${G}/><line x1="44" y1="16" x2="76" y2="16" stroke="#cfeeff" stroke-width="3"/>`,
  funnel: () => `<path d="M30 40 L90 40 L66 80 L54 80 Z" fill="#fff" opacity=".55"/><path d="M18 30 L102 30 L66 86 L66 152 L54 152 L54 86 Z" ${G}/>`,
  dropper: () => `<path d="M52 12 Q52 2 60 2 Q68 2 68 12 L68 46 L52 46 Z" fill="#ff7a59"/><path d="M54 46 L66 46 L66 120 L61 154 L59 154 L54 120 Z" ${G}/><rect x="55" y="96" width="10" height="24" ${LQ("#4cc9f0")}/>`,
  rod: () => `<rect x="54" y="8" width="12" height="146" rx="6" transform="rotate(14 60 80)" ${G}/>`,
  balance: () => `<rect x="14" y="98" width="92" height="46" rx="8" fill="#e8eefc" stroke="#9fb0d4" stroke-width="2"/><rect x="26" y="112" width="52" height="20" rx="3" fill="#10331f"/><text x="52" y="127" font-size="11" text-anchor="middle" fill="#4fe3a1" font-family="monospace">0.000 g</text><circle cx="92" cy="122" r="6" fill="#4cc9f0"/><rect x="54" y="84" width="12" height="14" fill="#9fb0d4"/><rect x="22" y="76" width="76" height="9" rx="4" fill="#cfd8ea"/>`,
  desic: () => `<path d="M24 66 Q60 40 96 66" ${G}/><rect x="54" y="38" width="12" height="12" rx="4" fill="#cfeeff"/><path d="M18 70 L102 70 L96 148 L24 148 Z" ${G}/><line x1="26" y1="112" x2="94" y2="112" stroke="#cfeeff" stroke-width="2" stroke-dasharray="4 3"/>${[30, 40, 50, 60, 70, 80, 88, 35, 55, 75].map((x, i) => `<circle cx="${x}" cy="${136 - (i > 6 ? 6 : 0)}" r="4" fill="#4c7bf0"/>`).join("")}`
};
const eqSvg = (id, cls = "") => `<svg viewBox="0 0 120 160" class="${cls}">${EQ[id]()}</svg>`;

function ghs(t) {
  const sym = {
    flame: `<path d="M50 26 C59 37 65 44 63 56 C62 65 57 71 50 71 C42 71 37 65 38 56 C39 49 44 46 45 40 C47 46 49 49 51 50 C53 43 53 35 50 26 Z" fill="#111"/><rect x="33" y="74" width="34" height="4" fill="#111"/>`,
    skull: `<circle cx="50" cy="43" r="12" fill="#111"/><circle cx="45" cy="42" r="3.2" fill="#fff"/><circle cx="55" cy="42" r="3.2" fill="#fff"/><rect x="45" y="51" width="10" height="7" fill="#111"/><path d="M34 60 L66 76 M66 60 L34 76" stroke="#111" stroke-width="5" stroke-linecap="round"/>`,
    corr: `<rect x="29" y="24" width="8" height="20" fill="#111" transform="rotate(-35 33 34)"/><rect x="60" y="24" width="8" height="20" fill="#111" transform="rotate(-35 64 34)"/><circle cx="39" cy="52" r="2.5" fill="#111"/><circle cx="40" cy="60" r="2.5" fill="#111"/><circle cx="68" cy="52" r="2.5" fill="#111"/><circle cx="69" cy="60" r="2.5" fill="#111"/><path d="M27 76 L27 68 L32 66 L35 70 L40 66 L48 68 L48 76 Z" fill="#111"/><path d="M54 76 L54 69 Q60 64 66 68 L70 65 L74 69 L74 76 Z" fill="#111"/>`,
    oxid: `<circle cx="50" cy="62" r="10" fill="none" stroke="#111" stroke-width="5"/><path d="M50 24 C56 31 60 36 58 44 C57 49 54 51 50 51 C45 51 42 48 43 43 C44 39 46 37 47 34 C48 38 49 40 50 40 C51 35 51 30 50 24 Z" fill="#111"/><rect x="34" y="75" width="32" height="4" fill="#111"/>`,
    expl: `<polygon points="${Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, r = i % 2 ? 9 : 19; return (50 + r * Math.cos(a)).toFixed(1) + "," + (56 + r * Math.sin(a)).toFixed(1); }).join(" ")}" fill="#111"/><circle cx="28" cy="34" r="3" fill="#111"/><circle cx="72" cy="34" r="3" fill="#111"/><circle cx="50" cy="26" r="3" fill="#111"/>`,
    health: `<circle cx="50" cy="31" r="7" fill="#111"/><path d="M35 76 L37 52 Q50 42 63 52 L65 76 Z" fill="#111"/><polygon points="${Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, r = i % 2 ? 3.5 : 9; return (50 + r * Math.cos(a)).toFixed(1) + "," + (62 + r * Math.sin(a)).toFixed(1); }).join(" ")}" fill="#fff"/>`
  }[t];
  return `<svg viewBox="0 0 100 100"><polygon points="50,5 95,50 50,95 5,50" fill="#fff" stroke="#e3121b" stroke-width="7" stroke-linejoin="round"/>${sym}</svg>`;
}

const chapArt = {
  1: `<svg viewBox="0 0 100 100"><rect x="26" y="14" width="48" height="76" rx="4" fill="#5b3a2a" stroke="#ff7a59" stroke-width="3"/><rect x="32" y="20" width="36" height="28" rx="2" fill="#20304f"/><circle cx="64" cy="58" r="4" fill="#ffd166"/><rect x="74" y="44" width="12" height="22" rx="2" fill="#20304f" stroke="#ff7a59" stroke-width="2"/></svg>`,
  2: `<svg viewBox="0 0 120 160">${EQ.erlen()}</svg>`,
  3: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="10" fill="#b388ff"/><ellipse cx="50" cy="50" rx="40" ry="14" fill="none" stroke="#b388ff" stroke-width="3"/><ellipse cx="50" cy="50" rx="40" ry="14" fill="none" stroke="#b388ff" stroke-width="3" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="40" ry="14" fill="none" stroke="#b388ff" stroke-width="3" transform="rotate(-60 50 50)"/></svg>`,
  4: `<svg viewBox="0 0 100 100"><path d="M50 12 L60 38 L88 38 L65 55 L74 84 L50 66 L26 84 L35 55 L12 38 L40 38 Z" fill="#ffd166" stroke="#a66a00" stroke-width="3" stroke-linejoin="round"/></svg>`
};
const slime = `<svg viewBox="0 0 260 230" id="slime"><ellipse cx="130" cy="212" rx="100" ry="12" fill="#000" opacity=".35"/><path d="M30 200 Q18 120 70 80 Q100 30 140 40 Q200 48 220 110 Q240 160 228 200 Q190 214 130 212 Q70 214 30 200 Z" fill="#8b5cf6"/><path d="M50 190 Q44 130 82 98 Q105 64 135 66" fill="none" stroke="#c4b5fd" stroke-width="8" stroke-linecap="round" opacity=".6"/><circle cx="182" cy="86" r="10" fill="#c4b5fd" opacity=".5"/><circle cx="198" cy="140" r="6" fill="#c4b5fd" opacity=".5"/><path d="M78 112 L112 126 M182 112 L148 126" stroke="#1b0b3a" stroke-width="8" stroke-linecap="round"/><circle cx="100" cy="140" r="14" fill="#fff"/><circle cx="160" cy="140" r="14" fill="#fff"/><circle cx="104" cy="143" r="7" fill="#1b0b3a"/><circle cx="156" cy="143" r="7" fill="#1b0b3a"/><path d="M104 178 Q130 164 156 178" fill="none" stroke="#1b0b3a" stroke-width="7" stroke-linecap="round"/><rect x="118" y="168" width="8" height="9" fill="#fff"/><rect x="134" y="168" width="8" height="9" fill="#fff"/></svg>`;

/* ------------------------------------------------------------ data */
const CH = {
  1: { title: "실험실 탈출", sub: "보호구·안전 표지·MSDS 단서로 잠긴 실험실을 빠져나가요.", color: "var(--c1)" },
  2: { title: "실험기구 도감", sub: "실험실 기구 12종을 찾아 이름과 쓰임을 익히고 도감을 채워요.", color: "var(--c2)" },
  3: { title: "원소 연금술", sub: "원소를 조합해 숨겨진 화합물 33종을 발견해요.", color: "var(--c3)" },
  4: { title: "학과 탐방 & 보스전", sub: "화공과의 미래를 둘러보고, 최종 보스 카오스 슬라임에 도전!", color: "var(--c4)" }
};

// ch1
const SLOT = { A: { c: "#ff6b6b", n: "빨강" }, B: { c: "#4cc9f0", n: "파랑" }, C: { c: "#4fe3a1", n: "초록" }, D: { c: "#ffd166", n: "노랑" } };
const PPE = [
  { id: "goggle", em: "🥽", t: "보안경", ok: 1 }, { id: "coat", em: "🥼", t: "실험복", ok: 1 }, { id: "nitrile", em: "🧤", t: "니트릴(화학물질용) 장갑", ok: 1 },
  { id: "shoes", em: "👟", t: "발을 다 덮는 신발", ok: 1 }, { id: "hairtie", em: "🎀", t: "긴 머리 묶기", ok: 1 },
  { id: "slipper", em: "🩴", t: "슬리퍼", ok: 0 }, { id: "shorts", em: "🩳", t: "반바지", ok: 0 }, { id: "cotton", em: "🧶", t: "목장갑(면장갑)", ok: 0 },
  { id: "sunglass", em: "🕶️", t: "선글라스", ok: 0 }, { id: "earphone", em: "🎧", t: "이어폰 끼고 실험", ok: 0 }
];
const GHS = [
  { id: "flame", m: "인화성 — 불이 잘 붙음" }, { id: "skull", m: "급성 독성 — 적은 양도 치명적" },
  { id: "corr", m: "부식성 — 피부·금속을 녹임" }, { id: "oxid", m: "산화성 — 다른 물질을 더 잘 타게 함" },
  { id: "expl", m: "폭발성 — 충격·열에 폭발" }, { id: "health", m: "건강 유해성 — 오래 노출되면 해로움" }
];
const MSDSQ = [
  { q: "이 물질의 인화점은?", o: ["13 ℃", "78 ℃", "0 ℃", "100 ℃"], a: 0 },
  { q: "에탄올 근처에서 절대 하면 안 되는 행동은?", o: ["환기를 위해 창문 열기", "보안경 쓰기", "라이터·알코올램프 불 켜기", "뚜껑 닫아 보관하기"], a: 2 },
  { q: "우리나라 MSDS는 모두 몇 개 항목으로 되어 있을까?", o: ["8개", "10개", "16개", "24개"], a: 2 }
];
const EMQ = [
  { q: "산(acid)이 손에 튀었다! 가장 먼저 할 일은?", o: ["염기를 부어 중화시킨다", "흐르는 물로 15분 이상 씻는다", "휴지로 닦고 실험을 계속한다", "그냥 마를 때까지 둔다"], a: 1 },
  { q: "시약이 눈에 들어갔다면?", o: ["눈을 세게 비빈다", "안약을 넣고 기다린다", "세안기로 15분 이상 씻고 선생님께 알린다", "눈을 감고 쉰다"], a: 2 },
  { q: "비커가 깨졌다! 올바른 처리는?", o: ["맨손으로 주워 일반 쓰레기통에", "빗자루·쓰레받기로 모아 깨진 유리 전용 수거함에", "발로 구석에 밀어 둔다", "싱크대 물로 흘려보낸다"], a: 1 }
];
const PASS = ["안전핀 뽑기", "노즐(호스)을 불 쪽으로 향하기", "손잡이 힘껏 움켜쥐기", "빗자루로 쓸듯이 골고루 뿌리기"];

// ch2
const EQUIP = [
  { id: "beaker", n: "비커", u: "용액을 담거나 섞고, 대략적인 부피를 볼 때", f: "비커의 눈금은 '대충' 보는 용도! 정확한 부피는 다른 기구로 재요." },
  { id: "erlen", n: "삼각플라스크", u: "흔들어 섞어도 잘 넘치지 않아 적정할 때 받는 용기로", f: "입구가 좁아 흔들어도 잘 튀지 않아요. 영어로는 Erlenmeyer flask." },
  { id: "cylinder", n: "메스실린더", u: "액체의 부피를 비교적 정확하게 잴 때", f: "눈금은 액면의 오목한 부분 맨 아래를 눈높이에서 읽어요." },
  { id: "burette", n: "뷰렛", u: "적정에서 떨어뜨린 용액의 부피를 정밀하게 잴 때", f: "아래쪽 꼭지(콕)로 한 방울씩 조절해요. 2학년 중화적정 실습의 주인공!" },
  { id: "pipette", n: "홀피펫", u: "정해진 부피(예: 10 mL)를 정확하게 옮길 때", f: "표선까지 빨아올린 뒤 옮겨요. 입으로 빨면 절대 안 돼요 — 피펫 필러 사용!" },
  { id: "volflask", n: "부피플라스크", u: "정확한 농도의 용액을 만들 때 (표선까지 채움)", f: "목에 있는 표선 하나가 핵심. 250 mL짜리면 정확히 250 mL가 돼요." },
  { id: "testtube", n: "시험관", u: "적은 양으로 반응을 확인해 볼 때", f: "가열할 땐 입구를 사람 없는 쪽으로 향해야 해요." },
  { id: "funnel", n: "깔때기", u: "여과지를 끼워 거르거나(여과), 좁은 입구로 옮겨 부을 때", f: "여과지를 원뿔 모양으로 접어 끼우고, 끝은 비커 벽에 닿게 해요." },
  { id: "dropper", n: "스포이트", u: "용액을 몇 방울씩 떨어뜨릴 때", f: "지시약을 2~3방울 넣을 때 자주 써요." },
  { id: "rod", n: "유리막대", u: "용액을 저어 섞거나, 흘리지 않게 따라 부을 때", f: "용액을 옮길 때 유리막대를 타고 흐르게 하면 튀지 않아요." },
  { id: "balance", n: "전자저울", u: "시료의 질량을 정밀하게 잴 때", f: "재기 전 '영점(TARE)'을 맞추는 게 기본 중의 기본!" },
  { id: "desic", n: "데시케이터", u: "시료를 습기 없이 보관하거나 식힐 때", f: "바닥의 파란 실리카겔이 습기를 먹으면 색이 바뀌어요." }
];
const MISSIONS = [
  { t: "중화적정에서 NaOH 용액을 한 방울씩 떨어뜨리며 부피를 읽어야 해요.", a: "burette" },
  { t: "0.1 M 용액을 정확히 250 mL 만들어야 해요.", a: "volflask" },
  { t: "시료 용액을 정확히 10.00 mL 옮겨야 해요.", a: "pipette" },
  { t: "건조한 시료가 공기 중 습기를 먹지 않게 식혀야 해요.", a: "desic" },
  { t: "흙탕물에서 흙 알갱이를 걸러내야 해요.", a: "funnel" }
];

// ch3
const ELS = [
  ["H", "수소", 1, "#8fe3ff"], ["C", "탄소", 6, "#8fe3ff"], ["N", "질소", 7, "#8fe3ff"], ["O", "산소", 8, "#8fe3ff"],
  ["Na", "나트륨", 11, "#ffab76"], ["Mg", "마그네슘", 12, "#ffd98a"], ["Al", "알루미늄", 13, "#b9d4ff"], ["Si", "규소", 14, "#d4c2ff"],
  ["S", "황", 16, "#8fe3ff"], ["Cl", "염소", 17, "#9af0b0"], ["K", "칼륨", 19, "#ffab76"], ["Ca", "칼슘", 20, "#ffd98a"],
  ["Fe", "철", 26, "#f7a6a6"], ["Cu", "구리", 29, "#f7a6a6"]
];
const ELC = Object.fromEntries(ELS.map((e) => [e[0], e[3]]));
const PTS3 = { 1: 20, 2: 40, 3: 60, 4: 100 };
const CMP = [
  ["H2O", { H: 2, O: 1 }, "물", 1, "지구 표면의 약 70%를 덮고 있어요. 화학 실험의 기본 용매!"],
  ["O2", { O: 2 }, "산소", 1, "공기의 약 21%. 물질이 타려면 꼭 필요해요."],
  ["H2", { H: 2 }, "수소", 1, "가장 가벼운 기체. 수소차의 연료예요."],
  ["N2", { N: 2 }, "질소", 1, "공기의 약 78%! 과자 봉지 충전 기체로도 써요."],
  ["CO2", { C: 1, O: 2 }, "이산화탄소", 1, "탄산음료의 톡 쏘는 맛, 드라이아이스의 정체."],
  ["CO", { C: 1, O: 1 }, "일산화탄소", 1, "색도 냄새도 없는 유독 기체. 불완전 연소 때 생겨요."],
  ["NaCl", { Na: 1, Cl: 1 }, "염화나트륨", 1, "우리가 먹는 소금! 이온 결합 물질의 대표."],
  ["HCl", { H: 1, Cl: 1 }, "염화수소", 1, "물에 녹으면 염산. 위액 속에도 있어요."],
  ["NH3", { N: 1, H: 3 }, "암모니아", 2, "코를 찌르는 냄새. 비료를 만드는 핵심 원료예요."],
  ["CH4", { C: 1, H: 4 }, "메테인", 2, "도시가스(LNG)의 주성분이에요."],
  ["NaOH", { Na: 1, O: 1, H: 1 }, "수산화나트륨", 2, "'가성소다'. 비누를 만드는 강한 염기예요."],
  ["H2O2", { H: 2, O: 2 }, "과산화수소", 2, "상처 소독약(약 3%)으로 쓰여요. 거품이 나는 이유는 산소 발생!"],
  ["O3", { O: 3 }, "오존", 2, "성층권에서 자외선을 막아 주는 기체."],
  ["KCl", { K: 1, Cl: 1 }, "염화칼륨", 2, "저나트륨 소금, 칼륨 비료로 쓰여요."],
  ["MgO", { Mg: 1, O: 1 }, "산화마그네슘", 2, "마그네슘 리본을 태우면 눈부신 빛과 함께 생기는 흰 가루."],
  ["CaO", { Ca: 1, O: 1 }, "산화칼슘", 2, "'생석회'. 물과 만나면 뜨거운 열을 내요."],
  ["SO2", { S: 1, O: 2 }, "이산화황", 2, "산성비의 원인 물질 중 하나예요."],
  ["NO2", { N: 1, O: 2 }, "이산화질소", 2, "적갈색 기체. 자동차 배기가스 속 대기오염 물질."],
  ["SiO2", { Si: 1, O: 2 }, "이산화규소", 2, "모래·유리의 주성분. 반도체 공정에서도 중요한 절연막!"],
  ["H2SO4", { H: 2, S: 1, O: 4 }, "황산", 3, "세계에서 가장 많이 생산되는 화학물질 중 하나. 공업의 핵심."],
  ["HNO3", { H: 1, N: 1, O: 3 }, "질산", 3, "비료·폭약·염료를 만드는 강산이에요."],
  ["CaCO3", { Ca: 1, C: 1, O: 3 }, "탄산칼슘", 3, "석회석, 달걀 껍데기, 조개껍데기의 주성분."],
  ["NaHCO3", { Na: 1, H: 1, C: 1, O: 3 }, "탄산수소나트륨", 3, "베이킹소다! 빵을 부풀리고 위산도 중화해요."],
  ["Na2CO3", { Na: 2, C: 1, O: 3 }, "탄산나트륨", 3, "'소다회'. 유리와 세제를 만드는 원료."],
  ["Ca(OH)2", { Ca: 1, O: 2, H: 2 }, "수산화칼슘", 3, "'소석회'. 이산화탄소 검출용 석회수가 바로 이것."],
  ["Fe2O3", { Fe: 2, O: 3 }, "산화철(III)", 3, "철이 녹슬면 생기는 붉은 녹의 주성분."],
  ["Al2O3", { Al: 2, O: 3 }, "산화알루미늄", 3, "알루미늄을 지켜 주는 얇은 보호막. 루비·사파이어의 주성분이기도!"],
  ["CuSO4", { Cu: 1, S: 1, O: 4 }, "황산구리(II)", 3, "물을 머금으면 예쁜 파란색 결정이 돼요."],
  ["C2H4", { C: 2, H: 4 }, "에틸렌", 3, "비닐·플라스틱(폴리에틸렌)의 원료. 과일을 익게 하는 기체이기도."],
  ["C3H8", { C: 3, H: 8 }, "프로페인", 3, "LPG(캠핑 가스)의 주성분이에요."],
  ["C2H5OH", { C: 2, H: 6, O: 1 }, "에탄올", 3, "손 소독제·술의 성분. 1교시 MSDS에서 만났죠? 인화점 13 ℃!"],
  ["CH3COOH", { C: 2, H: 4, O: 2 }, "아세트산", 4, "식초의 신맛을 내는 물질이에요."],
  ["C6H12O6", { C: 6, H: 12, O: 6 }, "포도당", 4, "우리 몸의 에너지원. 광합성으로 만들어져요."]
].map(([f, c, k, d, fact]) => ({ f, c, k, d, fact, key: keyOf(c), atoms: Object.values(c).reduce((a, b) => a + b, 0) }));
function keyOf(c) { return Object.keys(c).filter((k) => c[k] > 0).sort().map((k) => k + c[k]).join("|"); }
const DONE3 = 20;

// ch4 boss
const BOSSQ = [
  ["시약이 눈에 들어갔을 때 가장 먼저 할 일은?", ["세안기로 15분 이상 씻는다", "눈을 손으로 비빈다", "안약을 넣고 기다린다", "수건으로 닦는다"]],
  ["소화기 사용 순서의 첫 단계는?", ["안전핀 뽑기", "손잡이 누르기", "노즐 조준하기", "빗자루 쓸듯 뿌리기"]],
  ["산·염기 실험에서 꼭 써야 하는 보호구는?", ["보안경", "선글라스", "이어폰", "목장갑"]],
  ["우리나라 MSDS는 몇 개 항목으로 구성될까?", ["16개", "8개", "10개", "24개"]],
  ["불꽃 모양 GHS 그림문자의 뜻은?", ["인화성", "부식성", "급성 독성", "폭발성"]],
  ["해골 모양 GHS 그림문자의 뜻은?", ["급성 독성", "폭발성", "산화성", "인화성"]],
  ["원 위에 불꽃이 있는 그림문자의 뜻은?", ["산화성", "인화성", "부식성", "건강 유해성"]],
  ["깨진 유리를 처리하는 올바른 방법은?", ["빗자루로 모아 깨진 유리 전용 수거함에", "맨손으로 주워 일반 쓰레기통에", "발로 구석에 밀어 둔다", "물로 흘려보낸다"]],
  ["적정에서 떨어뜨린 용액의 부피를 읽는 기구는?", ["뷰렛", "비커", "깔때기", "시험관"]],
  ["정확한 농도의 용액을 만들 때 표선까지 채우는 기구는?", ["부피플라스크", "삼각플라스크", "비커", "시험관"]],
  ["일정한 부피를 정확하게 옮기는 기구는?", ["홀피펫", "스포이트", "유리막대", "비커"]],
  ["시료를 습기 없이 보관하는 기구는?", ["데시케이터", "전자저울", "깔때기", "비커"]],
  ["여과지와 함께 써서 거르는 기구는?", ["깔때기", "뷰렛", "부피플라스크", "데시케이터"]],
  ["메스실린더 눈금을 읽는 올바른 방법은?", ["오목한 액면 맨 아래를 눈높이에서", "위에서 내려다보며", "액면의 가장 높은 곳을", "아래에서 올려다보며"]],
  ["전자저울로 무게를 재기 전 먼저 할 일은?", ["영점(TARE) 맞추기", "저울 흔들기", "시료에 물 붓기", "전원 끄기"]],
  ["H₂O의 이름은?", ["물", "과산화수소", "수소", "오존"]],
  ["NaCl을 생활에서 부르는 이름은?", ["소금", "설탕", "베이킹소다", "식초"]],
  ["이산화탄소의 화학식은?", ["CO₂", "CO", "CH₄", "C₂H₄"]],
  ["도시가스(LNG)의 주성분은?", ["메테인(CH₄)", "프로페인(C₃H₈)", "산소(O₂)", "암모니아(NH₃)"]],
  ["베이킹소다의 화학 이름은?", ["탄산수소나트륨", "수산화나트륨", "염화나트륨", "탄산칼슘"]],
  ["식초의 신맛을 내는 물질은?", ["아세트산", "황산", "에탄올", "포도당"]],
  ["원소기호 Na는?", ["나트륨", "질소", "네온", "니켈"]],
  ["원소기호 Fe는?", ["철", "플루오린", "구리", "납"]],
  ["원소기호 Cl은?", ["염소", "탄소", "칼슘", "구리"]],
  ["물 분자 하나에 들어 있는 수소 원자 수는?", ["2개", "1개", "3개", "4개"]],
  ["공기 중에 가장 많은 기체는?", ["질소", "산소", "이산화탄소", "아르곤"]],
  ["붉은 녹의 주성분은?", ["산화철", "산화알루미늄", "염화나트륨", "이산화규소"]],
  ["모래·유리의 주성분 SiO₂의 이름은?", ["이산화규소", "이산화황", "이산화탄소", "산화마그네슘"]],
  ["화학공업과의 주력 자격증은?", ["화학분석기능사", "전기기능사", "용접기능사", "조리기능사"]],
  ["3학년 도제 과정에서 취득하는 자격은?", ["일학습병행자격", "운전면허", "토익", "한국사능력검정"]],
  ["화공과 도제 협약 분야가 아닌 것은?", ["게임 개발", "제약", "화장품", "반도체"]]
];
const BOSS_HP = 1500, BOSS_Q = 12, BOSS_T = 20;

/* ------------------------------------------------------------ player */
function blank(name, num) {
  return { name, num, total: 0, updatedAt: Date.now(), ch: {
    1: { done: false, score: 0, solved: {}, tries: {}, code: null, start: null, end: null, escapePts: 0 },
    2: { done: false, score: 0, cards: {}, missions: {} },
    3: { done: false, score: 0, found: {}, hints: {} },
    4: { done: false, score: 0, cards: {}, bossBest: 0, bossWin: false, bossTries: 0 }
  } };
}
function fixShape(p) {
  const b = blank(p.name, p.num);
  p.ch = p.ch || {};
  for (const i of [1, 2, 3, 4]) p.ch[i] = Object.assign(b.ch[i], p.ch[i] || {});
  return p;
}

/* ------------------------------------------------------------ router */
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-go]");
  if (g && me) { go(g.dataset.go); }
});
function go(v) { view = v; stopTimers(); render(); window.scrollTo(0, 0); }
let timers = [];
function stopTimers() { timers.forEach(clearInterval); timers = []; }
function render() {
  stopTimers();
  const app = $("#app");
  if (!me) { $("#top").classList.add("hidden"); app.innerHTML = loginHTML(); mountLogin(); return; }
  $("#top").classList.remove("hidden");
  if (view === "hub") { app.innerHTML = hubHTML(); mountHub(); }
  else if (view === "ch1") renderCh1();
  else if (view === "ch2") renderCh2();
  else if (view === "ch3") renderCh3();
  else if (view === "ch4") renderCh4();
}

/* ------------------------------------------------------------ login */
function loginHTML() {
  return `<section id="login"><div class="login-card">
    <div class="flask-hero">${eqSvg("erlen")}</div>
    <div class="pix" style="color:var(--muted);font-size:13px;letter-spacing:2px">천안공업고등학교 · ${esc(CFG.dept.name)}</div>
    <h1>화공과 <span>입학 퀘스트</span></h1>
    <p>4개의 챕터를 깨고 최고의 신입생이 되어 보세요!</p>
    <div class="field"><label>이름</label><input id="inName" maxlength="10" placeholder="실명 대신 가명을 입력하세요" autocomplete="off"></div>
    <div class="field"><label>번호</label><input id="inNum" type="number" min="1" max="${CFG.maxNumber}" placeholder="체험용 번호 입력"></div>
    <div class="field"><label>닉네임 <span style="font-size:12px">(순위표에 보여요 · 2~8자)</span></label><input id="inNick" maxlength="8" placeholder="예: 연금술사" autocomplete="off"></div>
    <div class="err" id="lerr"></div>
    <button class="btn gold" id="startBtn" style="width:100%;font-size:18px;padding:15px">게임 시작 ▶</button>
    <p style="margin:14px 0 0;font-size:13px">같은 이름·번호로 다시 들어오면 이어서 할 수 있어요.</p>
  </div></section>`;
}
function mountLogin() {
  const go2 = async () => {
    const name = $("#inName").value.trim(), num = parseInt($("#inNum").value, 10);
    if (!name) return ($("#lerr").textContent = "이름을 입력해 주세요.");
    if (!num || num < 1 || num > CFG.maxNumber) return ($("#lerr").textContent = `번호는 1~${CFG.maxNumber} 사이로 입력해 주세요.`);
    const nick = $("#inNick").value.trim();
    if (nick && (nick.length < 2 || nick.length > 8)) return ($("#lerr").textContent = "닉네임은 2~8자로 입력해 주세요.");
    $("#startBtn").disabled = true; $("#lerr").textContent = "접속 중...";
    try {
      pid = playerId(name, num);
      const saved = await store.loadPlayer(pid);
      me = fixShape(saved || blank(name, num));
      if (nick) me.nick = nick;
      if (!me.nick) { $("#lerr").textContent = "닉네임을 입력해 주세요."; $("#startBtn").disabled = false; me = null; return; }
      if (nick && saved && saved.nick !== nick) save(true);
      shownScore = me.total || 0;
      if (!saved) save(true); else updateTop();
      sfx("win"); toast(saved ? `다시 왔군요, ${esc(name)}! 이어서 진행해요.` : `환영해요, ${esc(name)}! 퀘스트를 시작합니다.`, "gold");
      go("hub");
    } catch (e) {
      console.error(e); $("#lerr").textContent = "접속 실패 — 인터넷 연결을 확인하고 다시 눌러 주세요."; $("#startBtn").disabled = false;
    }
  };
  $("#startBtn").onclick = go2;
  $("#inNum").addEventListener("keydown", (e) => e.key === "Enter" && $("#inNick").focus());
  $("#inName").addEventListener("keydown", (e) => e.key === "Enter" && $("#inNum").focus());
  $("#inNick").addEventListener("keydown", (e) => e.key === "Enter" && go2());
}

/* ------------------------------------------------------------ hub */
function progressOf(i) {
  const c = me.ch[i];
  if (i === 1) return (Object.keys(c.solved).length + (c.end ? 1 : 0)) / 5;
  if (i === 2) return (Object.values(c.cards).filter((x) => x.name != null && x.use != null).length + Object.keys(c.missions).length) / (EQUIP.length + MISSIONS.length);
  if (i === 3) return Math.min(1, Object.keys(c.found).length / CMP.length);
  if (i === 4) return (Object.keys(c.cards).length + (c.bossTries ? 1 : 0)) / (CFG.dept.cards.length + 1);
}
function hubHTML() {
  const cards = [1, 2, 3, 4].map((i) => {
    const locked = i > (settings.unlocked || 1), c = me.ch[i], p = Math.round(progressOf(i) * 100);
    return `<button class="chap ${locked ? "locked" : ""}" style="--cc:${CH[i].color}" data-ch="${i}">
      <div class="art">${chapArt[i]}</div>
      <div class="no">CHAPTER ${i} · ${i}교시</div>
      <h3>${CH[i].title}</h3><p>${CH[i].sub}</p>
      <div class="bar"><i style="width:${p}%"></i></div>
      <div class="meta"><span>${c.done ? '<span class="done-tag">CLEAR</span>' : p ? "진행 중 " + p + "%" : "시작 전"}</span><span>점수 <b>${c.score.toLocaleString()}</b></span></div>
      ${locked ? `<div class="lock">🔒<br>선생님이 열어 줄 때까지<br>기다려요</div>` : ""}
    </button>`;
  }).join("");
  const r = board.ranks && board.ranks[pid];
  const list = (board.top || []).map((p, i) => `<li class="${p.id === pid ? "me" : ""}"><span class="r">${i + 1}</span><span class="n">${esc(p.name)}</span><span class="s">${p.total.toLocaleString()}</span></li>`).join("") || `<li><span class="n" style="color:var(--muted)">아직 순위가 없어요</span></li>`;
  return `<div class="hub"><div>
      <h2 class="hub-title">퀘스트 맵</h2>
      <p class="hub-sub">챕터를 골라 도전하세요. 점수는 자동 저장되고 실시간 순위에 반영돼요.</p>
      <div class="chapters">${cards}</div>
    </div>
    <aside class="board"><h4><span>🏆 실시간 순위</span><span style="color:var(--muted);font-size:13px">${board.count || 0}명</span></h4>
      <ol>${list}</ol>
      <div class="myrank">내 순위<br><b>${r ? r + "위" : "-"}</b></div>
      ${store.mode === "firebase" ? `<p style="font-size:12px;color:var(--muted);margin:10px 0 0">순위는 30초마다 갱신돼요.</p>` : ""}
    </aside></div>`;
}
function mountHub() {
  $$(".chap").forEach((b) => b.onclick = () => {
    const i = +b.dataset.ch;
    if (i > (settings.unlocked || 1)) { sfx("no"); toast("🔒 아직 잠겨 있어요. 선생님 신호를 기다려요!"); return; }
    sfx("tap"); go("ch" + i);
  });
}
function head(i, right = "") {
  return `<div class="ch-head" style="--cc:${CH[i].color}"><button class="btn ghost" data-go="hub">← 맵</button>
    <div><div class="no">CHAPTER ${i}</div><h2>${CH[i].title}</h2></div><div class="sp"></div>${right}
    <span class="chip score">챕터 점수 ★ ${me.ch[i].score.toLocaleString()}</span></div>`;
}

/* ------------------------------------------------------------ CH1 */
function renderCh1() {
  const c = me.ch[1];
  if (!c.code) { c.code = { A: rnd9(), B: rnd9(), C: rnd9(), D: rnd9() }; }
  if (!c.start) { c.start = Date.now(); save(); }
  const tag = (k, x, y) => c.solved[k] != null ? `<g><rect x="${x}" y="${y}" width="44" height="44" rx="10" fill="${SLOT[k].c}" stroke="#0b1020" stroke-width="3"/><text x="${x + 22}" y="${y + 32}" text-anchor="middle" font-family="Galmuri11" font-size="26" fill="#0b1020">${c.code[k]}</text></g>` : `<g><rect x="${x}" y="${y}" width="44" height="44" rx="10" fill="#0b1020" stroke="${SLOT[k].c}" stroke-width="3" stroke-dasharray="5 4"/><text x="${x + 22}" y="${y + 30}" text-anchor="middle" font-family="Galmuri11" font-size="20" fill="${SLOT[k].c}">?</text></g>`;
  const scene = `<svg viewBox="0 0 960 520">
    <defs><linearGradient id="wall" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#22325a"/><stop offset="1" stop-color="#1a2747"/></linearGradient></defs>
    <rect width="960" height="380" fill="url(#wall)"/>
    <rect x="0" y="0" width="960" height="18" fill="#141e36"/><rect x="300" y="18" width="360" height="8" rx="4" fill="#e9f6ff" opacity=".8"/>
    <polygon points="0,380 960,380 960,520 0,520" fill="#121b31"/>
    ${Array.from({ length: 12 }, (_, i) => `<line x1="${i * 90}" y1="380" x2="${i * 120 - 180}" y2="520" stroke="#1b2747" stroke-width="2"/>`).join("")}
    <line x1="0" y1="430" x2="960" y2="430" stroke="#1b2747" stroke-width="2"/><line x1="0" y1="480" x2="960" y2="480" stroke="#1b2747" stroke-width="2"/>
    <rect x="0" y="372" width="960" height="10" fill="#0e1528"/>

    <g class="hot" data-p="A"><rect x="30" y="80" width="190" height="305" fill="transparent"/>
      <rect x="40" y="110" width="170" height="270" rx="6" fill="#3a4a6e" stroke="#0b1020" stroke-width="4"/>
      <line x1="125" y1="114" x2="125" y2="376" stroke="#0b1020" stroke-width="4"/>
      ${[0, 1, 2, 3].map((i) => `<rect x="${58}" y="${140 + i * 10}" width="50" height="4" rx="2" fill="#26324d"/><rect x="${142}" y="${140 + i * 10}" width="50" height="4" rx="2" fill="#26324d"/>`).join("")}
      <rect x="110" y="230" width="8" height="30" rx="3" fill="#cfd8ea"/><rect x="132" y="230" width="8" height="30" rx="3" fill="#cfd8ea"/>
      <text x="88" y="320" font-size="34" text-anchor="middle">🥽</text><text x="168" y="320" font-size="34" text-anchor="middle">🥼</text>
      <text class="lbl" x="125" y="100" text-anchor="middle">보호구 사물함</text>
    </g>
    ${tag("A", 103, 395)}

    <g class="hot" data-p="B"><rect x="250" y="26" width="250" height="196" fill="transparent"/>
      <rect x="260" y="56" width="230" height="160" rx="8" fill="#f3efe3" stroke="#0b1020" stroke-width="4"/>
      <rect x="260" y="56" width="230" height="30" rx="8" fill="#e3121b"/><text x="375" y="78" text-anchor="middle" font-family="Galmuri11" font-size="16" fill="#fff">⚠ 안전 표지</text>
      ${["flame", "skull", "corr"].map((t, i) => ghs(t).replace('<svg viewBox="0 0 100 100">', `<svg x="${276 + i * 70}" y="100" width="62" height="62" viewBox="0 0 100 100">`)).join("")}
      <text x="375" y="198" text-anchor="middle" font-size="13" fill="#555">그림문자가 무슨 뜻일까?</text>
      <text class="lbl" x="375" y="46" text-anchor="middle">안전 표지판</text>
    </g>
    ${tag("B", 500, 112)}

    <rect x="290" y="300" width="360" height="18" rx="4" fill="#5b6f99" stroke="#0b1020" stroke-width="3"/>
    <rect x="306" y="318" width="14" height="62" fill="#3a4a6e"/><rect x="620" y="318" width="14" height="62" fill="#3a4a6e"/>
    <g transform="translate(318 218) scale(.55)">${EQ.erlen()}</g><g transform="translate(566 214) scale(.55)">${EQ.beaker()}</g>
    <g class="hot" data-p="C"><rect x="400" y="226" width="130" height="80" fill="transparent"/>
      <rect x="410" y="256" width="110" height="46" rx="4" fill="#f2c14e" stroke="#0b1020" stroke-width="3" transform="rotate(-4 465 279)"/>
      <rect x="420" y="262" width="90" height="34" rx="2" fill="#fffdf4" transform="rotate(-4 465 279)"/>
      <text x="465" y="286" text-anchor="middle" font-family="Galmuri11" font-size="16" fill="#1b1b1b" transform="rotate(-4 465 279)">MSDS</text>
      <text class="lbl" x="465" y="246" text-anchor="middle">책상 위 서류</text>
    </g>
    ${tag("C", 443, 395)}

    <g class="hot" data-p="D"><rect x="655" y="20" width="135" height="360" fill="transparent"/>
      <rect x="716" y="18" width="10" height="70" fill="#9aa8c7"/><ellipse cx="721" cy="92" rx="36" ry="10" fill="#3fbf6f" stroke="#0b1020" stroke-width="3"/>
      <line x1="745" y1="96" x2="745" y2="170" stroke="#3fbf6f" stroke-width="4"/><rect x="738" y="168" width="14" height="22" rx="4" fill="#3fbf6f"/>
      <rect x="680" y="210" width="80" height="16" rx="6" fill="#3fbf6f" stroke="#0b1020" stroke-width="3"/><rect x="714" y="226" width="12" height="154" fill="#9aa8c7"/>
      <rect x="664" y="300" width="34" height="78" rx="12" fill="#e3121b" stroke="#0b1020" stroke-width="3"/><rect x="672" y="288" width="18" height="14" rx="3" fill="#222"/><path d="M690 292 Q706 290 704 318" stroke="#222" stroke-width="5" fill="none"/>
      <text class="lbl" x="722" y="250" text-anchor="middle">비상 설비</text>
    </g>
    ${tag("D", 655, 395)}

    <g class="hot" data-p="DOOR"><rect x="765" y="70" width="185" height="312" fill="transparent"/>
      <rect x="800" y="100" width="140" height="280" rx="6" fill="#56423a" stroke="#0b1020" stroke-width="4"/>
      <rect x="822" y="124" width="96" height="70" rx="4" fill="#9fd8ff" opacity=".35" stroke="#0b1020" stroke-width="3"/>
      <circle cx="918" cy="250" r="7" fill="#ffd166"/>
      <rect x="772" y="220" width="22" height="46" rx="4" fill="#111" stroke="#4fe3a1" stroke-width="2"/>
      ${[0, 1, 2].map((r) => [0, 1].map((cc) => `<rect x="${776 + cc * 9}" y="${230 + r * 10}" width="6" height="6" fill="#4fe3a1" opacity=".8"/>`).join("")).join("")}
      <text class="lbl" x="870" y="90" text-anchor="middle">${c.end ? "문 열림!" : "잠긴 문 🔒"}</text>
    </g>
  </svg>`;
  const slots = ["A", "B", "C", "D"].map((k) => `<div class="slot" style="border-color:${SLOT[k].c};color:${SLOT[k].c}">${c.solved[k] != null ? c.code[k] : "?"}</div>`).join("");
  $("#app").innerHTML = head(1, `<span class="chip timer" id="t1">⏱ 00:00</span>`) +
    `<div class="help">🔒 <b>실험실 문이 잠겼다!</b> 반짝이는 물건을 클릭해서 퍼즐을 풀면 <b>색깔 숫자</b>를 얻어요. 숫자 4개를 <b>빨강 → 파랑 → 초록 → 노랑</b> 순서로 문 옆 키패드에 입력하면 탈출! 빨리 탈출할수록 보너스 점수가 커요.</div>
     <div class="scene-wrap">${scene}</div>
     <div class="clues"><span class="pix" style="color:var(--muted)">단서 노트</span>${slots}<div style="flex:1"></div>
       ${c.end ? `<span class="done-tag" style="font-size:15px;padding:8px 12px">탈출 성공! +${c.escapePts}점</span><button class="btn gold" data-go="hub">맵으로 ▶</button>` : ""}</div>`;
  $$(".hot").forEach((g) => g.addEventListener("click", () => { sfx("tap"); openPuzzle(g.dataset.p); }));
  const tick = () => { const el = $("#t1"); if (!el) return; const s = Math.floor(((c.end || Date.now()) - c.start) / 1000); el.textContent = `⏱ ${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  tick(); if (!c.end) timers.push(setInterval(tick, 1000));
}
const rnd9 = () => 1 + Math.floor(Math.random() * 9);
function puzzlePts(k) { const t = me.ch[1].tries[k] || 0; return Math.max(50, 150 - 30 * t); }
function solvedMsg(k) {
  const c = me.ch[1];
  return `<span class="ok-t">해결! <b style="color:${SLOT[k].c}">${SLOT[k].n} 숫자 = ${c.code[k]}</b> (+${c.solved[k]}점)</span>`;
}
function markSolved(k) {
  const c = me.ch[1];
  c.solved[k] = puzzlePts(k); sfx("ok"); confetti(30); save();
  toast(`🔑 ${SLOT[k].n} 숫자 획득: <b>${c.code[k]}</b>`, "gold");
}
function fail(k) { me.ch[1].tries[k] = (me.ch[1].tries[k] || 0) + 1; sfx("no"); save(); $("#mbox").classList.add("shake"); setTimeout(() => $("#mbox") && $("#mbox").classList.remove("shake"), 420); }

function openPuzzle(p) {
  const c = me.ch[1];
  if (p === "DOOR") return openDoor();
  const done = c.solved[p] != null;
  if (p === "A") {
    const sel = new Set(done ? PPE.filter((x) => x.ok).map((x) => x.id) : []);
    openModal(`<h3>🥽 보호구 사물함</h3><p class="desc">산·염기 시약 실험을 하려고 해요. <b>필요한 것만 모두</b> 골라 주세요. (정답 5개)</p>
      <div class="pick">${PPE.map((x) => `<button data-id="${x.id}" class="${sel.has(x.id) ? "sel" : ""}"><span class="em">${x.em}</span>${x.t}</button>`).join("")}</div>
      <div class="mfoot"><div class="msg" id="pm">${done ? solvedMsg("A") : `<span style="color:var(--muted)">지금 풀면 ${puzzlePts("A")}점</span>`}</div><button class="btn green" id="chk" ${done ? "disabled" : ""}>확인</button></div>`, (m) => {
      $$(".pick button", m).forEach((b) => b.onclick = () => { if (done) return; $$(".pick button", m).forEach((x) => x.classList.remove("good", "bad")); sel.has(b.dataset.id) ? sel.delete(b.dataset.id) : sel.add(b.dataset.id); b.classList.toggle("sel"); sfx("tap"); });
      $("#chk", m).onclick = () => {
        let ok = true;
        PPE.forEach((x) => { const b = $(`[data-id="${x.id}"]`, m); const s = sel.has(x.id); if (s && !x.ok) { b.classList.add("bad"); ok = false; } else if (!s && x.ok) ok = false; else if (s && x.ok) b.classList.add("good"); });
        if (ok) { markSolved("A"); $("#pm", m).innerHTML = solvedMsg("A") + "<br><small style='color:var(--muted)'>목장갑은 액체가 스며들어 화학물질을 막지 못해요!</small>"; $("#chk", m).disabled = true; }
        else { fail("A"); const miss = PPE.filter((x) => x.ok && !sel.has(x.id)).length; $("#pm", m).innerHTML = `<span class="no-t">아직이에요! 빨간 테두리는 빼고${miss ? `, 빠진 보호구가 ${miss}개 더 있어요` : ""}.</span>`; }
      };
    });
  }
  if (p === "B") {
    const order = shuffle(GHS), mean = shuffle(GHS.map((g) => g.m));
    openModal(`<h3>⚠ 안전 표지판 — GHS 그림문자</h3><p class="desc">시약병에 붙은 그림문자예요. 각 그림의 뜻을 골라 주세요.</p>
      <div class="ghs-grid">${order.map((g) => `<div class="ghs-item" data-id="${g.id}">${ghs(g.id)}<select><option value="">— 뜻 고르기 —</option>${mean.map((mm) => `<option ${done && mm === g.m ? "selected" : ""}>${mm}</option>`).join("")}</select></div>`).join("")}</div>
      <div class="mfoot"><div class="msg" id="pm">${done ? solvedMsg("B") : `<span style="color:var(--muted)">지금 풀면 ${puzzlePts("B")}점</span>`}</div><button class="btn green" id="chk" ${done ? "disabled" : ""}>확인</button></div>`, (m) => {
      $("#chk", m).onclick = () => {
        let ok = true, empty = false;
        $$(".ghs-item", m).forEach((it) => { const g = GHS.find((x) => x.id === it.dataset.id), v = $("select", it).value; it.classList.remove("good", "bad"); if (!v) { empty = true; ok = false; return; } if (v === g.m) it.classList.add("good"); else { it.classList.add("bad"); ok = false; } });
        if (empty && !$$(".ghs-item.bad", m).length) { $("#pm", m).innerHTML = `<span class="no-t">모든 그림의 뜻을 골라 주세요.</span>`; return; }
        if (ok) { markSolved("B"); $("#pm", m).innerHTML = solvedMsg("B"); $("#chk", m).disabled = true; }
        else { fail("B"); $("#pm", m).innerHTML = `<span class="no-t">빨간 칸을 다시 골라 보세요.</span>`; }
      };
    });
  }
  if (p === "C" || p === "D") {
    const isC = p === "C";
    const qs = isC ? MSDSQ : EMQ;
    const ans = qs.map(() => null); let seq = done && !isC ? [...PASS] : [];
    const passShuf = shuffle(PASS);
    const msds = `<div class="msds"><h5>물질안전보건자료(MSDS) — 발췌</h5><table>
      <tr><td>1. 화학제품명</td><td>에탄올 (Ethanol) · C₂H₅OH · CAS No. 64-17-5</td></tr>
      <tr><td>2. 유해성·위험성</td><td>고인화성 액체 및 증기 · 눈에 심한 자극을 일으킴 · 그림문자: 불꽃, 느낌표</td></tr>
      <tr><td>5. 폭발·화재 시</td><td>적절한 소화제: 알코올 포, 이산화탄소, 분말</td></tr>
      <tr><td>7. 취급·저장</td><td>열·스파크·화염 등 점화원에서 멀리 · 환기가 잘 되는 곳 · 용기를 밀폐</td></tr>
      <tr><td>9. 물리화학적 특성</td><td>무색 액체 · 끓는점 78 ℃ · <b>인화점 13 ℃</b></td></tr></table></div>`;
    openModal(`<h3>${isC ? "📄 책상 위 서류 — MSDS 읽기" : "🚿 비상 설비 — 사고 대처"}</h3>
      <p class="desc">${isC ? "MSDS는 화학물질의 '설명서'예요. 아래 자료를 읽고 문제를 풀어요." : "실험실 사고가 났을 때 어떻게 해야 할까요? 모두 맞혀야 숫자가 나와요."}</p>
      ${isC ? msds : ""}
      ${qs.map((q, qi) => `<div class="q" data-q="${qi}"><div class="qt">Q${qi + 1}. ${q.q}</div><div class="opts">${q.o.map((o, oi) => `<button class="opt ${done && oi === q.a ? "good" : ""}" data-o="${oi}">${o}</button>`).join("")}</div></div>`).join("")}
      ${!isC ? `<div class="q"><div class="qt">Q4. 소화기 사용 순서대로 클릭하세요.</div><div class="seq" id="seq">${passShuf.map((s) => `<button data-s="${esc(s)}">${s}</button>`).join("")}</div>
        <button class="btn ghost" id="sreset" style="margin-top:10px;padding:6px 12px;font-size:13px">순서 다시</button></div>` : ""}
      <div class="mfoot"><div class="msg" id="pm">${done ? solvedMsg(p) : `<span style="color:var(--muted)">지금 풀면 ${puzzlePts(p)}점</span>`}</div><button class="btn green" id="chk" ${done ? "disabled" : ""}>확인</button></div>`, (m) => {
      $$(".q[data-q]", m).forEach((qd) => $$(".opt", qd).forEach((b) => b.onclick = () => { if (done) return; $$(".opt", qd).forEach((x) => x.classList.remove("sel", "good", "bad")); b.classList.add("sel"); ans[+qd.dataset.q] = +b.dataset.o; sfx("tap"); }));
      const drawSeq = () => $$("#seq button", m).forEach((b) => { const i = seq.indexOf(b.dataset.s); if (i >= 0) { b.dataset.n = i + 1; b.classList.add("used"); } else { delete b.dataset.n; b.classList.remove("used"); } });
      if (!isC) {
        drawSeq();
        $$("#seq button", m).forEach((b) => b.onclick = () => { if (done || seq.includes(b.dataset.s)) return; seq.push(b.dataset.s); sfx("tap"); drawSeq(); });
        $("#sreset", m).onclick = () => { if (done) return; seq = []; drawSeq(); };
      }
      $("#chk", m).onclick = () => {
        let ok = true;
        qs.forEach((q, qi) => { const qd = $(`.q[data-q="${qi}"]`, m), a = ans[qi]; if (a == null) { ok = false; return; } const b = $(`.opt[data-o="${a}"]`, qd); b.classList.remove("sel"); if (a === q.a) b.classList.add("good"); else { b.classList.add("bad"); ok = false; } });
        let seqOk = true;
        if (!isC) seqOk = seq.length === 4 && seq.every((s, i) => s === PASS[i]);
        if (ok && seqOk) { markSolved(p); $("#pm", m).innerHTML = solvedMsg(p); $("#chk", m).disabled = true; }
        else { fail(p); $("#pm", m).innerHTML = `<span class="no-t">${ans.includes(null) ? "아직 안 고른 문제가 있어요. " : ""}${!isC && !seqOk ? "소화기 순서가 틀렸어요(순서 다시 → 재도전). " : ""}${ok ? "" : "빨간 답을 고쳐 보세요."}</span>`; if (!isC && !seqOk) { seq = []; drawSeq(); } }
      };
    });
  }
}
function openDoor() {
  const c = me.ch[1];
  if (c.end) { openModal(`<h3>🚪 탈출 성공!</h3><p class="desc">이미 탈출했어요. 맵에서 다음 챕터로 가요.</p><div class="mfoot"><button class="btn gold" data-go="hub" onclick="">맵으로</button></div>`, (m) => $("[data-go]", m).addEventListener("click", () => $("#modal").classList.add("hidden"))); return; }
  let code = [];
  const box = () => ["A", "B", "C", "D"].map((k, i) => `<div style="border-color:${SLOT[k].c};color:${SLOT[k].c}">${code[i] ?? ""}</div>`).join("");
  openModal(`<h3>🔢 출입문 키패드</h3><p class="desc"><b style="color:#ff6b6b">빨강</b> → <b style="color:#4cc9f0">파랑</b> → <b style="color:#4fe3a1">초록</b> → <b style="color:#ffd166">노랑</b> 순서로 입력하세요.</p>
    <div class="codebox" id="cb">${box()}</div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join("")}<button data-k="del">⌫</button><button data-k="0" disabled style="opacity:.3">0</button><button data-k="ok" style="color:var(--ok)">✔</button></div>
    <div class="msg" id="pm" style="text-align:center"></div>`, (m) => {
    $$(".keypad button", m).forEach((b) => b.onclick = () => {
      const k = b.dataset.k; sfx("tap");
      if (k === "del") code.pop();
      else if (k === "ok") {
        if (code.length < 4) { $("#pm", m).innerHTML = `<span class="no-t">숫자 4개를 입력하세요.</span>`; return; }
        const right = ["A", "B", "C", "D"].every((kk, i) => code[i] === c.code[kk]);
        if (right) {
          c.end = Date.now();
          const mins = (c.end - c.start) / 60000;
          const bonus = Math.round(200 * Math.max(0, Math.min(1, (45 - mins) / 30)));
          c.escapePts = 100 + bonus; c.done = true; save(true); sfx("win"); confetti(120);
          $("#mbox").innerHTML = `<h3 style="font-size:28px">🎉 탈출 성공!</h3><p class="desc">기록 ${Math.floor(mins)}분 ${Math.round((mins % 1) * 60)}초 · 탈출 점수 100 + 시간 보너스 ${bonus} = <b style="color:var(--gold)">${c.escapePts}점</b></p>
            <p>실험실 안전의 기본을 익혔어요. 다음 챕터에서 실험기구를 만나 봐요!</p><div class="mfoot"><button class="btn gold" id="toHub">맵으로 ▶</button></div>`;
          $("#toHub").onclick = () => { $("#modal").classList.add("hidden"); go("hub"); };
          return;
        }
        const missing = ["A", "B", "C", "D"].filter((kk) => c.solved[kk] == null).length;
        sfx("no"); $("#cb", m).classList.add("shake"); setTimeout(() => $("#cb", m)?.classList.remove("shake"), 420);
        $("#pm", m).innerHTML = `<span class="no-t">삐— 비밀번호가 틀렸어요.${missing ? ` 아직 못 찾은 숫자가 ${missing}개 있어요!` : ""}</span>`; code = [];
      } else if (code.length < 4) code.push(+k);
      $("#cb", m).innerHTML = box();
    });
  });
}

/* ------------------------------------------------------------ CH2 */
function renderCh2() {
  const c = me.ch[2];
  const got = EQUIP.filter((e) => c.cards[e.id] && c.cards[e.id].name != null && c.cards[e.id].use != null).length;
  const allGot = got === EQUIP.length;
  const cards = EQUIP.map((e, i) => {
    const st = c.cards[e.id], ok = st && st.name != null && st.use != null;
    return `<button class="ecard ${ok ? "got" : "unk"}" data-id="${e.id}">${ok ? `<span class="pts">+${st.name + st.use}</span>` : ""}${eqSvg(e.id)}<div class="nm">${ok ? e.n : "No." + String(i + 1).padStart(2, "0") + " ???"}</div></button>`;
  }).join("");
  const mDone = Object.keys(c.missions).length;
  $("#app").innerHTML = head(2, `<span class="chip">📘 도감 ${got} / ${EQUIP.length}</span><span class="chip">🎯 미션 ${mDone} / ${MISSIONS.length}</span>`) +
    `<div class="help">🔍 회색 카드를 클릭해 <b>이름</b>과 <b>쓰임</b>을 맞히면 도감에 등록돼요. 한 번에 맞히면 점수가 가장 높아요. 12종을 모두 모으면 <b>실전 미션</b>이 열려요!</div>
     <div class="cards">${cards}</div>
     <div class="missions" style="${allGot ? "" : "opacity:.55"}"><h3>🎯 실전 미션 ${allGot ? "" : "🔒"}</h3>
       <p style="color:var(--muted);margin:0">${allGot ? "상황에 딱 맞는 기구를 골라요. (한 번에 40점)" : "도감 12종을 모두 모으면 열려요."}</p>
       <div class="mlist">${MISSIONS.map((ms, i) => `<div class="mrow ${c.missions[i] != null ? "done" : ""}"><span class="pix" style="color:var(--c2)">M${i + 1}</span><span class="mt">${ms.t}</span>${c.missions[i] != null ? `<span class="done-tag">${EQUIP.find((e) => e.id === ms.a).n} +${c.missions[i]}</span>` : `<button class="btn" data-m="${i}" ${allGot ? "" : "disabled"} style="padding:8px 14px;font-size:14px">도전</button>`}</div>`).join("")}</div>
     </div>`;
  $$(".ecard").forEach((b) => b.onclick = () => { sfx("tap"); openEquip(b.dataset.id); });
  $$("[data-m]").forEach((b) => b.onclick = () => openMission(+b.dataset.m));
}
function openEquip(id) {
  const c = me.ch[2], e = EQUIP.find((x) => x.id === id);
  const st = c.cards[id] = c.cards[id] || { name: null, use: null, nt: 0, ut: 0 };
  const names = shuffle([e.n, ...shuffle(EQUIP.filter((x) => x.id !== id)).slice(0, 3).map((x) => x.n)]);
  const uses = shuffle([e.u, ...shuffle(EQUIP.filter((x) => x.id !== id)).slice(0, 3).map((x) => x.u)]);
  const NP = [40, 20, 10], UP = [30, 15, 10];
  const body = () => {
    if (st.name == null) return `<p class="step-t">STEP 1 · 이 기구의 이름은? <span style="color:var(--gold)">(+${NP[Math.min(st.nt, 2)]})</span></p><div class="opts" id="o">${names.map((n) => `<button class="opt" data-v="${esc(n)}">${n}</button>`).join("")}</div>`;
    if (st.use == null) return `<p class="step-t">✔ ${e.n}</p><p class="step-t">STEP 2 · 주로 언제 쓸까? <span style="color:var(--gold)">(+${UP[Math.min(st.ut, 2)]})</span></p><div class="opts" id="o" style="grid-template-columns:1fr">${uses.map((u) => `<button class="opt" data-v="${esc(u)}">${u}</button>`).join("")}</div>`;
    return `<p class="step-t" style="font-size:20px">📘 ${e.n} — 도감 등록!</p><p>${e.u}</p><div class="fact">💡 ${e.f}</div><div class="mfoot"><span class="msg" style="color:var(--gold)">+${st.name + st.use}점</span><button class="btn gold" id="nx">확인</button></div>`;
  };
  openModal(`<div class="eq-big"><div class="pic">${eqSvg(id)}</div><div class="body" id="eb"></div></div>`, (m) => {
    const draw = () => {
      $("#eb", m).innerHTML = body();
      $$("#o .opt", m).forEach((b) => b.onclick = () => {
        const step = st.name == null ? "name" : "use";
        const right = step === "name" ? b.dataset.v === e.n : b.dataset.v === e.u;
        if (right) { b.classList.add("good"); sfx("ok"); if (step === "name") st.name = NP[Math.min(st.nt, 2)]; else { st.use = UP[Math.min(st.ut, 2)]; confetti(25); } save(); setTimeout(draw, 450); }
        else { b.classList.add("bad"); b.disabled = true; sfx("no"); step === "name" ? st.nt++ : st.ut++; save(); }
      });
      const nx = $("#nx", m); if (nx) nx.onclick = closeModal;
    };
    draw();
  });
}
function openMission(i) {
  const c = me.ch[2], ms = MISSIONS[i]; let tries = 0;
  openModal(`<h3>🎯 실전 미션 M${i + 1}</h3><p class="desc" style="font-size:17px;color:var(--text)">${ms.t}</p>
    <div class="tools">${EQUIP.map((e) => `<button data-id="${e.id}">${eqSvg(e.id)}${e.n}</button>`).join("")}</div><div class="mfoot"><div class="msg" id="pm"></div></div>`, (m) => {
    $$(".tools button", m).forEach((b) => b.onclick = () => {
      if (b.dataset.id === ms.a) {
        b.classList.add("good"); c.missions[i] = [40, 20, 10][Math.min(tries, 2)]; sfx("ok"); confetti(30);
        if (Object.keys(c.missions).length === MISSIONS.length) { c.done = true; toast("📘 CHAPTER 2 CLEAR!", "gold"); sfx("win"); }
        save(); $("#pm", m).innerHTML = `<span class="ok-t">정답! +${c.missions[i]}점</span>`; setTimeout(closeModal, 900);
      } else { tries++; b.classList.add("bad"); b.disabled = true; sfx("no"); $("#pm", m).innerHTML = `<span class="no-t">그 기구는 이 상황에 맞지 않아요.</span>`; }
    });
  });
}

/* ------------------------------------------------------------ CH3 */
let flask = {}, lastResult = "";
function renderCh3() {
  const c = me.ch[3], nFound = Object.keys(c.found).length;
  const flaskAtoms = Object.entries(flask).filter(([, n]) => n > 0);
  const total = flaskAtoms.reduce((a, [, n]) => a + n, 0);
  const liquid = Math.min(1, total / 14);
  const mix = flaskAtoms.length ? ELC[flaskAtoms[flaskAtoms.length - 1][0]] : "#4cc9f0";
  const bigFlask = `<svg viewBox="0 0 120 160" class="big"><defs><clipPath id="fc"><path d="M50 18 L50 62 L22 140 Q19 150 31 150 L89 150 Q101 150 98 140 L70 62 L70 18 Z"/></clipPath></defs>
    <g clip-path="url(#fc)"><rect x="0" y="${150 - 100 * liquid}" width="120" height="160" fill="${mix}" opacity=".7"></rect>
    ${total ? Array.from({ length: 6 }, (_, i) => `<circle cx="${38 + i * 9}" cy="140" r="${2 + (i % 3)}" fill="#fff" opacity=".7"><animate attributeName="cy" values="145;${150 - 100 * liquid}" dur="${1.2 + i * .3}s" repeatCount="indefinite"/></circle>`).join("") : ""}</g>
    <path d="M50 18 L50 62 L22 140 Q19 150 31 150 L89 150 Q101 150 98 140 L70 62 L70 18" stroke="#cfeeff" stroke-width="3" fill="rgba(191,233,255,.08)"/><line x1="44" y1="18" x2="76" y2="18" stroke="#cfeeff" stroke-width="3"/></svg>`;
  const dex = CMP.map((x) => {
    const f = c.found[x.f] != null, h = c.hints[x.f];
    return `<div class="cmp ${f ? "found" : ""}"><div class="f">${f ? fmt(x.f) : "???"}</div><div class="k">${x.k}</div><div class="st">${"★".repeat(x.d)} <span style="color:var(--muted)">${f ? "+" + c.found[x.f] : PTS3[x.d] / (h ? 2 : 1) + "점"}</span></div>
      <div class="h">${f ? x.fact : `원소 ${Object.keys(x.c).length}종 · 원자 ${x.atoms}개${h ? `<br>원소: <b style="color:var(--text)">${Object.keys(x.c).join(", ")}</b>` : ""}`}</div>
      ${!f && !h ? `<button class="hint" data-h="${x.f}">💡 원소 힌트 (½점)</button>` : ""}</div>`;
  }).join("");
  $("#app").innerHTML = head(3, `<span class="chip">🧪 발견 ${nFound} / ${CMP.length}</span>`) +
    `<div class="help">⚗️ 왼쪽 원소를 클릭해 플라스크에 넣고 <b>합성!</b>을 누르세요. 원자 개수까지 딱 맞으면 화합물 발견! 예) 물 = <b>H 2개 + O 1개</b>. ${DONE3}종 이상 발견하면 CLEAR, 전부 모으면 연금술 마스터!</div>
     <div class="lab3">
       <div class="panel"><h4>원소 주기율표 (일부)</h4><div class="ptable">${ELS.map(([s, k, z, col]) => `<button class="el" data-el="${s}" style="--elc:${col}"><span class="z">${z}</span><span class="sy">${s}</span><span class="kn">${k}</span></button>`).join("")}</div>
         <p style="font-size:12px;color:var(--muted);margin:12px 0 0">색: <span style="color:#8fe3ff">비금속</span> · <span style="color:#ffab76">알칼리 금속</span> · <span style="color:#ffd98a">알칼리 토금속</span> · <span style="color:#9af0b0">할로젠</span> · <span style="color:#f7a6a6">전이 금속</span></p></div>
       <div class="panel reactor"><h4 style="align-self:flex-start">반응 플라스크</h4>${bigFlask}
         <div class="atoms">${flaskAtoms.length ? flaskAtoms.map(([s, n]) => `<button class="atom" data-rm="${s}" style="--elc:${ELC[s]}" title="클릭하면 하나 빼기">${s}<small>×${n}</small></button>`).join("") : `<span style="color:var(--muted)">원소를 클릭해서 넣어 보세요</span>`}</div>
         <div style="display:flex;gap:10px"><button class="btn ghost" id="clr">비우기</button><button class="btn gold" id="mix" ${total ? "" : "disabled"} style="font-size:18px;padding:12px 30px">⚗️ 합성!</button></div>
         <div class="result" id="res">${lastResult}</div></div>
       <div class="panel"><h4>화합물 도감</h4><div class="dex">${dex}</div></div>
     </div>`;
  $$(".el").forEach((b) => b.onclick = () => { if (total >= 30) return toast("플라스크가 가득 찼어요!"); flask[b.dataset.el] = (flask[b.dataset.el] || 0) + 1; sfx("tap"); lastResult = ""; renderCh3(); });
  $$(".atom").forEach((b) => b.onclick = () => { flask[b.dataset.rm]--; if (flask[b.dataset.rm] <= 0) delete flask[b.dataset.rm]; lastResult = ""; renderCh3(); });
  $("#clr").onclick = () => { flask = {}; lastResult = ""; renderCh3(); };
  $("#mix").onclick = synth;
  $$("[data-h]").forEach((b) => b.onclick = () => { c.hints[b.dataset.h] = true; save(); renderCh3(); });
}
function synth() {
  const c = me.ch[3], k = keyOf(flask), hit = CMP.find((x) => x.key === k);
  if (hit) {
    if (c.found[hit.f] != null) { lastResult = `<span class="big" style="color:var(--muted)">${fmt(hit.f)}</span>${hit.k} — 이미 발견한 화합물이에요.`; sfx("tap"); }
    else {
      const pts = PTS3[hit.d] / (c.hints[hit.f] ? 2 : 1);
      c.found[hit.f] = pts; sfx("ok"); confetti(hit.d >= 3 ? 70 : 35);
      lastResult = `<span class="big" style="color:#e4d6ff">✨ ${fmt(hit.f)} ✨</span><b>${hit.k}</b> 발견! <span style="color:var(--gold)">+${pts}점</span><br><span style="color:var(--muted)">${hit.fact}</span>`;
      const n = Object.keys(c.found).length;
      if (n === DONE3 && !c.done) { c.done = true; toast("🧪 CHAPTER 3 CLEAR! 계속 모아서 마스터에 도전!", "gold"); sfx("win"); }
      if (n === CMP.length) { toast("👑 연금술 마스터! 33종 모두 발견!", "gold"); confetti(150); }
      save();
    }
    flask = {};
  } else {
    sfx("no");
    const els = Object.keys(flask).sort().join("|");
    const near = CMP.find((x) => c.found[x.f] == null && Object.keys(x.c).sort().join("|") === els);
    const msgs = ["펑! 아무 일도 일어나지 않았어요…", "부글부글… 이건 도감에 없는 조합이에요.", "연기만 피어올랐어요. 다시 도전!"];
    lastResult = near ? `<span style="color:var(--gold)">🤔 원소 종류는 맞는 화합물이 있어요! <b>개수</b>를 조절해 보세요.</span>` : `<span style="color:var(--muted)">${msgs[Math.floor(Math.random() * msgs.length)]}</span>`;
  }
  renderCh3();
}

/* ------------------------------------------------------------ CH4 */
let ch4tab = "dept", boss = null;
function renderCh4() {
  const c = me.ch[4], cards = CFG.dept.cards, nRead = Object.keys(c.cards).length, bossOpen = nRead >= cards.length;
  const tabs = `<div class="tabs"><button class="tab ${ch4tab === "dept" ? "on" : ""}" data-t="dept">🏫 학과 탐방 ${nRead}/${cards.length}</button><button class="tab ${ch4tab === "boss" ? "on" : ""}" data-t="boss">${bossOpen ? "👾" : "🔒"} 최종 보스전</button></div>`;
  let body = "";
  if (ch4tab === "dept") {
    body = `<div class="help">🏫 카드를 눌러 <b>${esc(CFG.dept.name)}</b>의 미래를 살펴보고, 확인 퀴즈를 맞히세요. 3장을 모두 읽으면 <b>최종 보스전</b>이 열려요!</div>
      <div class="dcards">${cards.map((d, i) => `<button class="dcard ${c.cards[i] != null ? "done" : ""}" data-d="${i}"><div class="ic">${d.icon}</div><h3>${esc(d.title)}</h3><p style="color:var(--muted);margin:0 0 12px">${esc(d.lines[0])}</p>${c.cards[i] != null ? `<span class="done-tag">확인 완료 +${c.cards[i]}</span>` : `<span class="chip">읽고 퀴즈 풀기 ▶</span>`}</button>`).join("")}</div>`;
  } else {
    body = bossOpen ? bossHTML() : `<div class="help">🔒 학과 탐방 카드 3장을 먼저 모두 확인해 주세요.</div>`;
  }
  $("#app").innerHTML = head(4, c.bossTries ? `<span class="chip">👾 보스 최고 ${c.bossBest}점${c.bossWin ? " · 처치!" : ""}</span>` : "") + tabs + body;
  $$(".tab").forEach((b) => b.onclick = () => { if (boss && boss.running) return; ch4tab = b.dataset.t; renderCh4(); });
  $$(".dcard").forEach((b) => b.onclick = () => openDept(+b.dataset.d));
  if (ch4tab === "boss" && bossOpen) mountBoss();
}
function openDept(i) {
  const c = me.ch[4], d = CFG.dept.cards[i], done = c.cards[i] != null; let tries = 0;
  openModal(`<h3>${d.icon} ${esc(d.title)}</h3><ul class="dlines">${d.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
    <div class="q"><div class="qt">✅ 확인 퀴즈 — ${esc(d.quiz.q)}</div><div class="opts">${d.quiz.options.map((o, oi) => `<button class="opt ${done && oi === d.quiz.answer ? "good" : ""}" data-o="${oi}">${esc(o)}</button>`).join("")}</div></div>
    <div class="mfoot"><div class="msg" id="pm">${done ? `<span class="ok-t">확인 완료 (+${c.cards[i]}점)</span>` : ""}</div></div>`, (m) => {
    if (done) return;
    $$(".opt", m).forEach((b) => b.onclick = () => {
      if (c.cards[i] != null) return;
      if (+b.dataset.o === d.quiz.answer) {
        b.classList.add("good"); c.cards[i] = [100, 50, 20][Math.min(tries, 2)]; sfx("ok"); confetti(30); save();
        $("#pm", m).innerHTML = `<span class="ok-t">정답! +${c.cards[i]}점</span>`;
        if (Object.keys(c.cards).length === CFG.dept.cards.length) toast("👾 최종 보스전이 열렸어요!", "gold");
      } else { tries++; b.classList.add("bad"); b.disabled = true; sfx("no"); $("#pm", m).innerHTML = `<span class="no-t">다시 읽어 보고 골라 보세요.</span>`; }
    });
  });
}
function bossHTML() {
  const c = me.ch[4];
  return `<div class="boss-arena"><div class="boss-box" id="bbox" style="position:relative">
      <div class="pix" style="font-size:18px">카오스 슬라임 <span style="color:#ff8fa3">Lv.99</span></div>
      <div class="hp"><i id="hpbar" style="width:100%"></i></div><div class="pix" id="hptxt" style="font-size:13px;color:#ffb3c1">HP ${BOSS_HP} / ${BOSS_HP}</div>
      <div id="slimeWrap">${slime}</div><div class="hearts" id="hearts">❤️❤️❤️</div></div>
    <div class="panel" id="bpanel" style="padding:24px">
      <h3 class="pix" style="margin:0 0 8px">👾 최종 보스전</h3>
      <p style="color:var(--muted)">오늘 배운 모든 것을 무기로! 문제 ${BOSS_Q}개, 문제당 ${BOSS_T}초. <b style="color:var(--text)">빨리 맞힐수록 큰 데미지</b>(최대 150). 틀리거나 시간이 지나면 ❤️가 하나 줄어요. 보스를 쓰러뜨리면 <b style="color:var(--gold)">+300 보너스</b>!</p>
      <p style="color:var(--muted)">여러 번 도전할 수 있고, <b style="color:var(--text)">최고 점수</b>만 기록돼요.${c.bossTries ? ` (지금 최고: ${c.bossBest}점)` : ""}</p>
      <button class="btn gold" id="bstart" style="font-size:20px;padding:14px 34px">⚔️ 전투 시작</button>
    </div></div>`;
}
function mountBoss() { $("#bstart").onclick = startBoss; }
function startBoss() {
  boss = { hp: BOSS_HP, hearts: 3, qi: 0, dmg: 0, qs: shuffle(BOSSQ).slice(0, BOSS_Q), running: true, combo: 0 };
  sfx("win"); nextBossQ();
}
function nextBossQ() {
  const b = boss;
  if (b.hp <= 0 || b.hearts <= 0 || b.qi >= b.qs.length) return endBoss();
  const [q, opts] = b.qs[b.qi], order = shuffle(opts.map((o, i) => ({ o, i })));
  $("#bpanel").innerHTML = `<div style="display:flex;justify-content:space-between" class="pix"><span>문제 ${b.qi + 1} / ${b.qs.length}</span><span style="color:var(--gold)">데미지 ${b.dmg}${b.combo >= 2 ? ` · 🔥${b.combo}콤보` : ""}</span></div>
    <div class="qtimer"><i id="qt" style="width:100%"></i></div><div class="bossq">${q}</div>
    <div class="opts">${order.map((x) => `<button class="opt" data-i="${x.i}">${x.o}</button>`).join("")}</div>`;
  const t0 = performance.now(); let answered = false;
  const iv = setInterval(() => {
    const left = Math.max(0, BOSS_T - (performance.now() - t0) / 1000);
    const el = $("#qt"); if (el) el.style.width = (left / BOSS_T * 100) + "%";
    if (left <= 0 && !answered) { answered = true; clearInterval(iv); bossMiss("⏰ 시간 초과!"); }
  }, 100);
  timers.push(iv);
  $$("#bpanel .opt").forEach((btn) => btn.onclick = () => {
    if (answered) return; answered = true; clearInterval(iv);
    const left = Math.max(0, BOSS_T - (performance.now() - t0) / 1000);
    if (+btn.dataset.i === 0) {
      btn.classList.add("good"); b.combo++;
      const d = Math.round((80 + 70 * left / BOSS_T) * (b.combo >= 3 ? 1.1 : 1));
      b.hp = Math.max(0, b.hp - d); b.dmg += d; sfx("ok"); bossHit(d);
    } else {
      btn.classList.add("bad"); $$("#bpanel .opt").find((x) => +x.dataset.i === 0)?.classList.add("good"); b.combo = 0; bossMiss("❌ 오답!", true);
      return;
    }
    b.qi++; setTimeout(nextBossQ, 800);
  });
}
function bossHit(d) {
  const w = $("#slimeWrap"); w.classList.remove("hit"); void w.offsetWidth; w.classList.add("hit");
  const n = document.createElement("div"); n.className = "dmg"; n.textContent = "-" + d; n.style.left = (45 + Math.random() * 20) + "%"; n.style.top = "38%";
  $("#bbox").appendChild(n); setTimeout(() => n.remove(), 1000);
  $("#hpbar").style.width = (boss.hp / BOSS_HP * 100) + "%"; $("#hptxt").textContent = `HP ${boss.hp} / ${BOSS_HP}`;
}
function bossMiss(msg, shown) {
  boss.hearts--; boss.combo = 0; sfx("no");
  $("#hearts").textContent = "❤️".repeat(boss.hearts) + "🖤".repeat(3 - boss.hearts);
  $("#bbox").classList.add("shake"); setTimeout(() => $("#bbox")?.classList.remove("shake"), 420);
  toast(msg); boss.qi++; setTimeout(nextBossQ, shown ? 1300 : 600);
}
function endBoss() {
  const c = me.ch[4], b = boss; b.running = false;
  const win = b.hp <= 0, score = b.dmg + (win ? 300 : 0);
  c.bossTries++; c.done = true;
  const best = score > c.bossBest; if (best) c.bossBest = score; if (win) c.bossWin = true;
  save(true); if (win) { sfx("win"); confetti(160); }
  $("#bpanel").innerHTML = `<h3 class="pix" style="font-size:26px;margin:0 0 10px">${win ? "🏆 보스 처치!" : b.hearts <= 0 ? "💀 쓰러졌다…" : "⌛ 전투 종료"}</h3>
    <p>준 데미지 <b>${b.dmg}</b>${win ? " + 처치 보너스 <b>300</b>" : ""} = <b style="color:var(--gold);font-size:22px">${score}점</b> ${best ? `<span class="done-tag">최고 기록!</span>` : `<span style="color:var(--muted)">(최고 ${c.bossBest}점)</span>`}</p>
    <p style="color:var(--muted)">${win ? "오늘의 퀘스트를 모두 마쳤어요. 화학공업과에 온 걸 환영해요! 🎉" : "다시 도전해서 최고 기록을 갱신해 보세요!"}</p>
    <div style="display:flex;gap:10px;margin-top:16px"><button class="btn gold" id="bretry">⚔️ 다시 도전</button><button class="btn ghost" data-go="hub">맵으로</button></div>`;
  $("#bretry").onclick = () => { stopTimers(); renderCh4(); startBoss(); };
}

/* ------------------------------------------------------------ boot */
(async () => {
  store = await initStore();
  $("#modeTag").textContent = store.mode === "firebase" ? "● 온라인" : "● 체험 모드(이 PC에만 저장)";
  store.watchSettings((s) => {
    const prevHid = me && isHidden(pid, me, settings.hiddenList);
    const prev = settings.unlocked; settings = s;
    if (me) { updateTop(); if (!prevHid && isHidden(pid, me, s.hiddenList)) toast("🚫 선생님이 닉네임을 숨겼어요. 위쪽 닉네임을 눌러 바꿔 주세요."); }
    if (prev === s.unlocked) return;
    if (me && s.unlocked > prev) { toast(`🔓 CHAPTER ${s.unlocked}이(가) 열렸어요!`, "gold"); sfx("win"); }
    if (me && view === "hub" && $("#modal").classList.contains("hidden")) render();
  });
  let lastBoard = "";
  store.watchBoard((bd) => {
    const j = JSON.stringify(bd || {});
    if (j === lastBoard) return; lastBoard = j;
    board = bd || board;
    if (me) { updateTop(); if (view === "hub" && $("#modal").classList.contains("hidden")) render(); }
  });
  render();
})();

})();

