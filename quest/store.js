window.QuestStore = (() => {
'use strict';
// 데이터 저장 계층 — Firebase(Firestore) 또는 체험 모드(localStorage)
// 학생 화면과 교사 화면이 함께 씁니다. 선생님이 고칠 필요는 없습니다.

const CFG = window.OT_CONFIG || {};
const FB_VER = "10.12.2";
const P = "ot_"; // Firestore 컬렉션 접두어 (아르카나 데이터와 섞이지 않게)

function safeLS() {
  const mem = {};
  try {
    const k = "__ot_test";
    localStorage.setItem(k, "1"); localStorage.removeItem(k);
    return {
      get: (key) => { try { return localStorage.getItem(key); } catch { return mem[key] ?? null; } },
      set: (key, v) => { try { localStorage.setItem(key, v); } catch { mem[key] = v; } },
      del: (key) => { try { localStorage.removeItem(key); } catch { delete mem[key]; } }
    };
  } catch {
    return { get: (k) => mem[k] ?? null, set: (k, v) => { mem[k] = v; }, del: (k) => { delete mem[k]; } };
  }
}

function playerId(name, num) {
  return (String(num).padStart(2, "0") + "-" + String(name).trim()).replace(/[\/\s.#$\[\]]/g, "_");
}

// 교사가 가린 닉네임: settings.hiddenList = ["플레이어id::닉네임", ...]
// 학생이 닉네임을 바꾸면 자동으로 다시 보여요.
function isHidden(id, p, hiddenList) {
  return (hiddenList || []).includes(id + "::" + (p.nick || ""));
}
function buildBoard(players, hiddenList = []) {
  const list = Object.entries(players).map(([id, p]) => ({
    id, num: p.num, total: p.total || 0,
    name: isHidden(id, p, hiddenList) ? "🚫 숨긴 닉네임" : (p.nick || p.name),
    ch: [1, 2, 3, 4].map((i) => (p.ch && p.ch[i] && p.ch[i].done) ? 1 : 0)
  }));
  list.sort((a, b) => b.total - a.total || a.num - b.num);
  const ranks = {};
  let prev = null, r = 0;
  list.forEach((p, i) => { if (p.total !== prev) { r = i + 1; prev = p.total; } ranks[p.id] = r; });
  return { top: list.slice(0, 10), ranks, count: list.length };
}

// ---------------------------------------------------------------- local
function makeLocal() {
  const ls = safeLS();
  const KP = "ot_players_v1", KS = "ot_settings_v1";
  const subs = { players: new Set(), settings: new Set() };
  const readP = () => { try { return JSON.parse(ls.get(KP) || "{}"); } catch { return {}; } };
  const readS = () => { try { return Object.assign({ unlocked: 4 }, JSON.parse(ls.get(KS) || "{}")); } catch { return { unlocked: 4 }; } };
  const emit = () => {
    const p = readP(), s = readS();
    subs.players.forEach((cb) => cb(p));
    subs.settings.forEach((cb) => cb(s));
  };
  window.addEventListener("storage", emit);
  setInterval(emit, 2500);
  return {
    mode: "local",
    async loadPlayer(id) { return readP()[id] || null; },
    async savePlayer(id, data) { const p = readP(); p[id] = data; ls.set(KP, JSON.stringify(p)); emit(); },
    watchPlayers(cb) { subs.players.add(cb); cb(readP()); return () => subs.players.delete(cb); },
    watchSettings(cb) { subs.settings.add(cb); cb(readS()); return () => subs.settings.delete(cb); },
    watchBoard(cb) { return this.watchPlayers((p) => cb(buildBoard(p, readS().hiddenList))); },
    async publishBoard() {},
    async setSettings(patch) { ls.set(KS, JSON.stringify(Object.assign(readS(), patch))); emit(); },
    async resetAll() { ls.del(KP); emit(); }
  };
}

// ---------------------------------------------------------------- firebase
async function makeFirebase(conf) {
  const app = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`);
  const fs = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-firestore.js`);
  const db = fs.getFirestore(app.initializeApp(conf, "ot-quest"));
  const col = fs.collection(db, P + "players");
  const settingsRef = fs.doc(db, P + "meta", "settings");
  const boardRef = fs.doc(db, P + "meta", "board");
  return {
    mode: "firebase",
    async loadPlayer(id) { const s = await fs.getDoc(fs.doc(col, id)); return s.exists() ? s.data() : null; },
    async savePlayer(id, data) { await fs.setDoc(fs.doc(col, id), data); },
    watchPlayers(cb) {
      return fs.onSnapshot(col, (snap) => { const o = {}; snap.forEach((d) => { o[d.id] = d.data(); }); cb(o); });
    },
    watchSettings(cb) {
      return fs.onSnapshot(settingsRef, (s) => cb(Object.assign({ unlocked: 1 }, s.exists() ? s.data() : {})));
    },
    // 학생은 전체 명단 대신 교사 화면이 30초마다 올리는 순위표 문서 하나만 구독 (무료 한도 절약)
    watchBoard(cb) {
      return fs.onSnapshot(boardRef, (s) => cb(s.exists() ? s.data() : { top: [], ranks: {}, count: 0 }));
    },
    async publishBoard(board) { await fs.setDoc(boardRef, board); },
    async setSettings(patch) { await fs.setDoc(settingsRef, patch, { merge: true }); },
    async resetAll() {
      const snap = await fs.getDocs(col);
      let batch = fs.writeBatch(db), n = 0;
      for (const d of snap.docs) {
        batch.delete(d.ref); n++;
        if (n % 400 === 0) { await batch.commit(); batch = fs.writeBatch(db); }
      }
      batch.delete(boardRef);
      await batch.commit();
    }
  };
}

async function initStore() {
  const conf = CFG.firebase || {};
  if (conf.apiKey && conf.projectId) {
    try { return await makeFirebase(conf); }
    catch (e) { console.error("Firebase 연결 실패, 체험 모드로 전환", e); }
  }
  return makeLocal();
}

return {initStore,playerId,isHidden,buildBoard};
})();
