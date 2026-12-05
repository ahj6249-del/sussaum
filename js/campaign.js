// =====================================================================
// 천하통일 모드
// ---------------------------------------------------------------------
// 한 달 = 한 턴. 내 성마다 장수 한 명이 한 가지 일을 한다.
//   내정: 상업·농업 개발, 성벽 보수, 시혜(민심), 징병, 훈련, 등용, 포상, 이동
//   계략: 유언비어·방화·이간·매수
//   출진: 이웃 성 공격 → 수싸움 전투(engine.js 의 resolveRound), 부장·일기토
// 턴을 끝내면 다른 세력(AI)이 움직이고, 내 성을 치면 방어전을 직접 지휘한다.
// 모든 성을 차지하면 천하통일.
// =====================================================================

const CP_SAVE_KEY = 'sussaum_campaign_v1';
const CP_VERSION = 2;
const CP_SCALE = 12;          // 전투 피해 1 = 병사 12명
const CP_MAX_ROUNDS = 20;     // 이 라운드까지 못 끝내면 공격측이 물러난다
const CP_GRACE_MONTHS = 3;    // 처음 몇 달은 AI 가 내 성을 치지 않는다
const CP_MAX_SUBS = 2;        // 출진할 때 데려갈 수 있는 부장 수

// 의형제·일족: 이 세력에 있는 동안 충성 100, 이간·매수가 통하지 않는다
const CP_KIN = {
  guanyu: 'liu', zhangfei: 'liu', xiahoudun: 'cao', xiahouyuan: 'cao', caoren: 'cao', caohong: 'cao',
  chengpu: 'sun', huanggai: 'sun', hantang: 'sun', zhouyu: 'sun', machao: 'ma', madai: 'ma', yuantan: 'yuan'
};

// ---------- 고정 정보 (데이터 파일에서 만든다) ----------
const CPG = {};       // 장수 능력치
const CP_CITY = {};   // 성 이름·좌표
const CP_ADJ = {};    // 이웃 성
const CP_NAME_ID = {};  // 이름 → 장수 id
const CP_KIDS_OF = {};  // 부모 id → 자식 id 들
(function buildCampaignStatic() {
  const rulers = {};
  for (const k in CP_FACTIONS) rulers[CP_FACTIONS[k].ruler] = k;
  const raw = {};
  CP_GENERALS_RAW.forEach(r => { raw[r[1]] = r; });
  const cities = CP_CITIES_RAW.map(r => r[0]);
  const make = (id, name, kingdom, born, r) => {
    const ag = ALL_GENERALS.find(g => g.id === id);
    let atk, def, intel;
    if (r && (r[4] != null || ag)) {
      atk = ag ? ag.atk : r[4]; def = ag ? ag.def : r[5]; intel = ag ? (CP_INT_OF[id] || 60) : r[6];
    } else if (CP_RSTATS[name]) {
      [atk, def, intel] = CP_RSTATS[name];
    } else {
      // 이름으로 정하는 무명 장수 능력치 (무관·문관·균형·평범)
      const h = chibiHash(id + 's');
      const t = h();
      const R = (a, b) => a + Math.floor(h() * (b - a + 1));
      if (t < 0.2) { atk = R(28, 38); def = R(13, 19); intel = R(20, 55); }
      else if (t < 0.35) { atk = R(8, 18); def = R(10, 15); intel = R(66, 86); }
      else if (t < 0.65) { atk = R(20, 31); def = R(13, 18); intel = R(45, 72); }
      else { atk = R(15, 27); def = R(10, 15); intel = R(25, 55); }
    }
    const h2 = chibiHash(id + 'd')();
    const died = Math.max(born + 18, CP_DIED[name] || born + 58 + Math.floor(h2 * 13));
    const home = r ? r[3] : (CP_HOME[kingdom] ? CP_HOME[kingdom][Math.floor(chibiHash(id + 'h')() * CP_HOME[kingdom].length)] : cities[Math.floor(chibiHash(id + 'h')() * cities.length)]);
    CPG[id] = {
      id, name, atk, def, int: intel,
      ruler: !!rulers[id],
      startFaction: r ? r[2] : null, startCity: home, raw: !!r,
      female: CP_FEMALE.includes(id) || CP_FEMALE_NAMES.includes(name),
      born, died, kingdom, parent: CP_PARENT[name] || null
    };
    CP_NAME_ID[name] = id;
  };
  CP_ROSTER.forEach(([no, name, k, born]) => { const r = raw[name]; make(r ? r[0] : 'r' + no, name, k, born, r); });
  // 명단에 없는 기존 장수
  CP_GENERALS_RAW.forEach(r => {
    if (CPG[r[0]]) return;
    make(r[0], r[1], 'g', CP_BORN[r[0]] || 165 + Math.floor(chibiHash(r[0])() * 14), r);
  });
  for (const id in CPG) {
    const p = CPG[id].parent && CP_NAME_ID[CPG[id].parent];
    if (p) (CP_KIDS_OF[p] = CP_KIDS_OF[p] || []).push(id);
  }
  CP_CITIES_RAW.forEach(r => {
    CP_CITY[r[0]] = { id: r[0], name: r[1], x: r[2], y: r[3] };
    CP_ADJ[r[0]] = [];
  });
  CP_ROADS.forEach(([a, b]) => { CP_ADJ[a].push(b); CP_ADJ[b].push(a); });
})();

// ---------- 진행 상태 ----------
let cp = null;          // 저장되는 게임 상태
let cpSel = null;       // 지도에서 고른 성
let cb = null;          // 진행 중인 전투

function cpNewGame(pid, scn) {
  const s = cpScenarioState(scn || 195);
  s.pid = pid;
  s.me = cpNewMe();
  return s;
}

// 예전 저장(민심·충성도가 없던 때)을 새 형식으로
function cpMigrate(s) {
  if (!s) return s;
  for (const id in s.cities) if (s.cities[id].order == null) s.cities[id].order = s.cities[id].owner ? 60 : 50;
  // 시작 시기가 없던 예전 저장 = 195년 군웅할거
  if (!s.scn) s.scn = 195;
  if (!s.dead) s.dead = {};
  if (!s.kids) cpFamilyInit(s, true);
  for (const id in s.gens) if (s.gens[id].loyalty == null) s.gens[id].loyalty = CPG[id] && CPG[id].ruler ? 100 : 75;
  // 세력제(v2) 저장 → 장수제: 그 세력의 군주로
  if (!s.pid) { s.pid = CP_FACTIONS[s.player] ? CP_FACTIONS[s.player].ruler : Object.keys(s.gens)[0]; }
  if (!s.me) s.me = cpNewMe();
  if (!s.bonus) s.bonus = {};
  if (!s.custom) s.custom = {};
  s.v = CP_VERSION;
  return s;
}

function cpSave() { try { localStorage.setItem(CP_SAVE_KEY, JSON.stringify(cp)); } catch (e) {} }
function cpLoad() {
  try { const raw = localStorage.getItem(CP_SAVE_KEY); if (raw) return cpMigrate(JSON.parse(raw)); } catch (e) {}
  return null;
}
function cpClearSave() { try { localStorage.removeItem(CP_SAVE_KEY); } catch (e) {} }

// ---------- 작은 도우미 ----------
function cpRand(n) { return Math.floor(Math.random() * n); }
const cpShuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = cpRand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cpClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cpTrainMul = t => 0.6 + (t / 100) * 0.8;
const cpWallMul = w => 1 - Math.min(w, 1000) / 2500;
const cpOrderMul = o => 0.5 + o / 100;
function cpFacName(f) { return f ? CP_FACTIONS[f].name : '중립'; }
function cpFacColor(f) { return f ? CP_FACTIONS[f].color : '#4b5563'; }
function cpGenColor(id) { const g = cp.gens[id]; return g && g.faction ? cpFacColor(g.faction) : '#78716c'; }
function cpChibi(id, size) {
  const g = CPG[id] || CP_GARRISON;
  return chibiSVG({ id: g.id, name: g.name, atk: g.atk, int: g.int, ruler: g.ruler, color: id === 'garrison' ? '#57534e' : cpGenColor(id) }, size);
}
function cpCitiesOf(f) { return Object.keys(cp.cities).filter(c => cp.cities[c].owner === f); }
function cpGensOf(f) { return Object.keys(cp.gens).filter(id => cp.gens[id].faction === f && !cp.gens[id].prisoner); }
function cpGensIn(city, f) {
  return Object.keys(cp.gens).filter(id => { const g = cp.gens[id]; return g.city === city && g.faction === f && !g.prisoner; });
}
function cpFreeIn(city) {
  return Object.keys(cp.gens).filter(id => { const g = cp.gens[id]; return g.city === city && (g.prisoner || !g.faction); });
}
// 부대 전력: 무력 + 통솔 (일기토는 무력만, 지력은 첩보·계략·내정에 쓴다)
function cpPow(id) {
  const g = typeof id === 'object' ? id : (CPG[id] || CP_GARRISON);
  return Math.round(g.atk * 0.55 + g.def * 0.9);
}
function cpStat(id, key) { return key === 'pow' ? cpPow(id) : CPG[id][key]; }
function cpSortBy(ids, key) { return ids.slice().sort((a, b) => cpStat(b, key) - cpStat(a, key)); }
function cpBest(ids, key) { return cpSortBy(ids, key)[0]; }
function cpFmt(n) { return n >= 10000 ? (n / 10000).toFixed(1) + '만' : String(Math.round(n)); }
function cpNews(msg) { cp.news.push(msg); }
function cpIsKin(id) { const g = cp.gens[id]; return CPG[id].ruler || (g && g.faction && ((CP_KIN[id] && CP_KIN[id] === g.faction) || g.kin === g.faction)); }
function cpFacSpan(f) { return `<span style="color:${cpFacColor(f)}">${cpFacName(f)}</span>`; }
// 부장 보정: 전력·통솔의 15%를 주장에게 더한다
function cpSubBonus(subs, key) { return (subs || []).reduce((s, id) => s + Math.floor(cpStat(id, key) * 0.15), 0); }
function cpCityDefenders(city) {
  const c = cp.cities[city];
  const gs = c.owner ? cpSortBy(cpGensIn(city, c.owner), 'pow') : [];
  return { main: gs[0] || 'garrison', subs: gs.slice(1, 1 + CP_MAX_SUBS) };
}
function cpStrength(city) {
  const c = cp.cities[city];
  const d = cpCityDefenders(city);
  const atk = cpPow(d.main) + cpSubBonus(d.subs, 'pow');
  return c.soldiers * cpTrainMul(c.train) / cpWallMul(c.wall) + atk * 40;
}
// 내 장수가 속한 세력 (군주가 아니어도)
function cpMyFaction() { return cp.pid && cp.gens[cp.pid] ? cp.gens[cp.pid].faction : cp.player; }
function cpMonthIndex() { return (cp.year - 195) * 12 + cp.month; }

// =====================================================================
// 확인 팝업 (브라우저 confirm 대신)
// =====================================================================
let cpConfirmYes = null, cpConfirmNo = null;
function cpConfirm(title, msg, yesLabel, onYes, onNo, noLabel) {
  document.getElementById('cp-confirm-title').innerHTML = title;
  document.getElementById('cp-confirm-msg').innerHTML = msg;
  document.getElementById('cp-confirm-yes').innerText = yesLabel || '확인';
  document.getElementById('cp-confirm-no').innerText = noLabel || '취소';
  cpConfirmYes = onYes; cpConfirmNo = onNo || null;
  openModal('overlay-cp-confirm');
}
function cpConfirmAnswer(yes) {
  closeModal('overlay-cp-confirm');
  const fn = yes ? cpConfirmYes : cpConfirmNo;
  cpConfirmYes = null; cpConfirmNo = null;
  if (fn) fn();
}

// =====================================================================
// 지도 화면 (끌어서 이동, 확대·축소)
// =====================================================================
const CP_MAP_W = 410, CP_MAP_H = 460;
let cpView = null;            // { x, y, w, h } 지도에서 보이는 부분
let cpDrag = null;            // 끌기 상태
let cpDragMoved = false;      // 끌었으면 성 클릭을 무시
const cpPointers = new Map(); // 두 손가락 확대

function cpShowMap() {
  showScreen('screen-cp-map');
  cpRenderMap();
}

function cpApplyView() {
  if (!cpView) cpView = { x: 0, y: 0, w: CP_MAP_W, h: CP_MAP_H };
  const v = cpView;
  v.w = cpClamp(v.w, CP_MAP_W / 3.5, CP_MAP_W);
  v.h = v.w * CP_MAP_H / CP_MAP_W;
  v.x = cpClamp(v.x, -40, CP_MAP_W - v.w + 40);
  v.y = cpClamp(v.y, -40, CP_MAP_H - v.h + 40);
  const svg = document.getElementById('cp-map-svg');
  svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
  const zoomed = v.w < CP_MAP_W * 0.7;
  svg.classList.toggle('zoomed', zoomed);
}

function cpZoom(factor, cx, cy) {
  if (!cpView) cpApplyView();
  const v = cpView;
  const nw = cpClamp(v.w * factor, CP_MAP_W / 3.5, CP_MAP_W);
  if (cx == null) {
    // 버튼으로 확대하면 고른 성을 가운데로
    const C = cpSel && factor < 1 ? CP_CITY[cpSel] : { x: v.x + v.w / 2, y: v.y + v.h / 2 };
    v.w = nw;
    v.x = C.x - nw / 2;
    v.y = C.y - (nw * CP_MAP_H / CP_MAP_W) / 2;
  } else {
    const k = nw / v.w;
    v.x = cx - (cx - v.x) * k;
    v.y = cy - (cy - v.y) * k;
    v.w = nw;
  }
  cpApplyView();
}
function cpZoomReset() { cpView = null; cpApplyView(); }

function cpMapPoint(e) {
  const svg = document.getElementById('cp-map-svg');
  const r = svg.getBoundingClientRect();
  // preserveAspectRatio meet: 실제 그려지는 비율 계산
  const v = cpView;
  const scale = Math.min(r.width / v.w, r.height / v.h);
  const ox = (r.width - v.w * scale) / 2, oy = (r.height - v.h * scale) / 2;
  return { x: v.x + (e.clientX - r.left - ox) / scale, y: v.y + (e.clientY - r.top - oy) / scale, scale };
}

function cpInitMapInput() {
  const wrap = document.querySelector('.cp-map-wrap');
  if (!wrap || wrap.dataset.init) return;
  wrap.dataset.init = '1';
  wrap.addEventListener('pointerdown', e => {
    cpPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (cpPointers.size === 1) {
      cpDrag = { x: e.clientX, y: e.clientY, vx: cpView.x, vy: cpView.y };
      cpDragMoved = false;
    } else if (cpPointers.size === 2) {
      const [a, b] = [...cpPointers.values()];
      cpDrag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), w: cpView.w };
    }
  });
  wrap.addEventListener('pointermove', e => {
    if (!cpPointers.has(e.pointerId) || !cpDrag) return;
    cpPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (cpDrag.pinch && cpPointers.size >= 2) {
      const [a, b] = [...cpPointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = cpMapPoint({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
      cpZoom((cpDrag.w * cpDrag.pinch / d) / cpView.w, mid.x, mid.y);
      cpDragMoved = true;
      return;
    }
    const dx = e.clientX - cpDrag.x, dy = e.clientY - cpDrag.y;
    if (!cpDragMoved && Math.hypot(dx, dy) < 6) return;
    cpDragMoved = true;
    const sc = cpMapPoint(e).scale;
    cpView.x = cpDrag.vx - dx / sc;
    cpView.y = cpDrag.vy - dy / sc;
    cpApplyView();
  });
  const up = e => {
    cpPointers.delete(e.pointerId);
    if (cpPointers.size === 0) cpDrag = null;
    else if (cpPointers.size === 1) {
      const p = [...cpPointers.values()][0];
      cpDrag = { x: p.x, y: p.y, vx: cpView.x, vy: cpView.y };
    }
  };
  wrap.addEventListener('pointerup', up);
  wrap.addEventListener('pointercancel', up);
  wrap.addEventListener('pointerleave', up);
  wrap.addEventListener('wheel', e => {
    e.preventDefault();
    const p = cpMapPoint(e);
    cpZoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, p.x, p.y);
  }, { passive: false });
}

// 지도 위 도트 성 아이콘 (9×8 칸, 한 칸 = 2)
const CP_CASTLE_DEF = (() => {
  const shape = [
    '#.#.#.#.#',
    '#########',
    '#########',
    '.#######.',
    '.#######.',
    '.##ddd##.',
    '.##ddd##.',
    '.#######.'
  ];
  const cells = (border) => {
    let o = '';
    shape.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const fill = ch === 'd' ? '#1c1a24' : 'currentColor';
      o += `<rect x="${x * 2}" y="${y * 2}" width="2" height="2" fill="${fill}"/>`;
    }));
    // 외곽선: 칸을 1씩 키운 진한 판을 뒤에 깐다
    let back = '';
    shape.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') return;
      back += `<rect x="${x * 2 - 0.8}" y="${y * 2 - 0.8}" width="3.6" height="3.6" fill="${border}"/>`;
    }));
    return back + o + `<rect x="2" y="4" width="2" height="2" fill="rgba(255,255,255,0.35)"/>`;
  };
  return `<defs>
    <symbol id="cp-castle" viewBox="-1 -1 20 18" width="18" height="16" shape-rendering="crispEdges">${cells('#0b0b10')}</symbol>
    <symbol id="cp-castle-mine" viewBox="-1 -1 20 18" width="18" height="16" shape-rendering="crispEdges">${cells('#ffffff')}</symbol>
  </defs>`;
})();

// ---------- 영토 색칠 ----------
// 지도를 5×5 칸으로 나누고, 칸마다 가장 가까운 성의 땅으로 정한다 (멀리 떨어진 칸은 바다·황무지로 비움)
const CP_TERR = (() => {
  const cell = 5, W = Math.ceil(CP_MAP_W / cell), H = Math.ceil(CP_MAP_H / cell), maxD = 40;
  const ids = Object.keys(CP_CITY);
  const idx = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const cx = x * cell + cell / 2, cy = y * cell + cell / 2;
      let best = -1, bd = maxD * maxD;
      ids.forEach((id, i) => {
        const d = (CP_CITY[id].x - cx) ** 2 + (CP_CITY[id].y - cy) ** 2;
        if (d < bd) { bd = d; best = i; }
      });
      row.push(best);
    }
    idx.push(row);
  }
  return { cell, W, H, ids, idx };
})();
let cpFlash = null;   // 방금 내 것이 된 성 (영토가 번쩍인다)

function cpTerritorySVG() {
  const T = CP_TERR;
  const own = (x, y) => {
    if (y < 0 || y >= T.H || x < 0 || x >= T.W) return null;
    const i = T.idx[y][x];
    return i < 0 ? null : (cp.cities[T.ids[i]].owner || '_');
  };
  let out = '<g class="cp-terr" shape-rendering="crispEdges">';
  for (let y = 0; y < T.H; y++) {
    let x = 0;
    while (x < T.W) {
      const o = own(x, y);
      if (!o) { x++; continue; }
      const edge = (xx) => [own(xx + 1, y), own(xx - 1, y), own(xx, y + 1), own(xx, y - 1)].some(n => n !== o);
      const style = (xx) => {
        const e = edge(xx);
        if (o === '_') return e ? 'fill="#9ca3af" fill-opacity="0.22"' : 'fill="#9ca3af" fill-opacity="0.06"';
        const col = cpFacColor(o);
        return e ? `fill="${chibiShade(col, 0.15)}" fill-opacity="0.85"` : `fill="${col}" fill-opacity="${o === cpMyFaction() ? 0.42 : 0.3}"`;
      };
      const st = style(x);
      let w = 1;
      while (x + w < T.W && own(x + w, y) === o && style(x + w) === st) w++;
      out += `<rect x="${x * T.cell}" y="${y * T.cell}" width="${w * T.cell}" height="${T.cell}" ${st}/>`;
      x += w;
    }
  }
  // 방금 점령한 땅은 하얗게 번쩍인 뒤 내 색으로
  if (cpFlash) {
    const fi = T.ids.indexOf(cpFlash);
    for (let y = 0; y < T.H; y++) for (let x = 0; x < T.W; x++) {
      if (T.idx[y][x] === fi) out += `<rect class="cp-terr-flash" x="${x * T.cell}" y="${y * T.cell}" width="${T.cell}" height="${T.cell}"/>`;
    }
    cpFlash = null;
  }
  return out + '</g>';
}

function cpRenderMap() {
  cpRenderTopBar();
  const myF = cpMyFaction();
  let svg = CP_CASTLE_DEF + cpTerritorySVG();
  CP_ROADS.forEach(([a, b]) => {
    const A = CP_CITY[a], B = CP_CITY[b];
    svg += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="cp-road"/>`;
  });
  if (cpSel) CP_ADJ[cpSel].forEach(n => {
    const A = CP_CITY[cpSel], B = CP_CITY[n];
    svg += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="cp-road hl"/>`;
  });
  for (const id in CP_CITY) {
    const C = CP_CITY[id], st = cp.cities[id];
    const col = cpFacColor(st.owner);
    const mineCity = !!st.owner && st.owner === myF;
    const sel = id === cpSel;
    const idle = cpCanCommand(id) && cpGensIn(id, st.owner).some(g => g !== cp.pid && !cp.gens[g].acted);
    const meHere = cp.gens[cp.pid].city === id;
    const unrest = mineCity && st.order < 30;
    svg += `<g class="cp-city" onclick="cpSelectCity('${id}')">
      ${sel ? `<circle cx="${C.x}" cy="${C.y}" r="13" class="cp-sel-ring"/>` : ''}
      <circle cx="${C.x}" cy="${C.y}" r="10" fill="transparent"/>
      <use href="#cp-castle${mineCity ? '-mine' : ''}" x="${C.x - 9}" y="${C.y - 8}" style="color:${col}"/>
      ${idle ? `<rect x="${C.x + 6}" y="${C.y - 11}" width="4" height="4" fill="#facc15" stroke="#000" stroke-width="0.8" shape-rendering="crispEdges"/>` : ''}
      ${unrest ? `<text x="${C.x - 9}" y="${C.y - 5}" class="cp-unrest">!</text>` : ''}
      <text x="${C.x}" y="${C.y + 18}" class="cp-city-label${mineCity ? ' mine' : ''}">${C.name}</text>
      <text x="${C.x}" y="${C.y + 25.5}" class="cp-city-sold">${cpFmt(st.soldiers)}</text>
      ${meHere ? `<path class="cp-me-mark" d="M${C.x - 3} ${C.y - 21}h6v3h-1v1h-1v1h-2v-1h-1v-1h-1z" fill="#facc15" stroke="#000" stroke-width="0.7" shape-rendering="crispEdges"/>` : ''}
    </g>`;
  }
  document.getElementById('cp-map-svg').innerHTML = svg;
  cpApplyView();
  cpInitMapInput();
  document.getElementById('cp-hero').innerHTML = cpHeroPanel();
  cpRenderPanel();
}

function cpSelectCity(id) {
  if (cpDragMoved) { cpDragMoved = false; return; }
  cpSel = id;
  cpRenderMap();
  openModal('overlay-cp-city');
  document.getElementById('cp-panel').scrollTop = 0;
}
function cpCloseCity() { closeModal('overlay-cp-city'); }

function cpLoyaltyColor(l) { return l >= 80 ? 'var(--success)' : l >= 55 ? 'var(--accent)' : 'var(--danger)'; }

function cpGenRow(id, opts) {
  const g = CPG[id], st = cp.gens[id];
  const tags = [];
  if (id === cp.pid) tags.push('<span class="cp-tag me">나</span>');
  if (st && st.spouse === cp.pid) tags.push('<span class="cp-tag fam">배우자</span>');
  if (cp.extraGens && cp.extraGens[id] && (cp.extraGens[id].father === cp.pid || cp.extraGens[id].mother === cp.pid)) tags.push('<span class="cp-tag fam">자식</span>');
  if (g.female) tags.push('<span class="cp-tag fem">♀</span>');
  if (g.ruler) tags.push('<span class="cp-tag ruler">군주</span>');
  else if (cpIsKin(id)) tags.push('<span class="cp-tag kin">일족</span>');
  if (st && st.prisoner) tags.push('<span class="cp-tag pris">포로</span>');
  else if (st && !st.faction) tags.push('<span class="cp-tag free">재야</span>');
  if (st && st.acted && id !== cp.pid && st.faction && cpCanCommand(st.city)) tags.push('<span class="cp-tag done">완료</span>');
  const loy = st && st.faction && !g.ruler && id !== cp.pid ? `<span class="cp-loy" style="color:${cpLoyaltyColor(st.loyalty)}">충 ${Math.round(st.loyalty)}</span>` : '';
  const fr = id !== cp.pid && cpFriend(id) > 0 ? `<span class="cp-friend">♥${cpFriend(id)}</span>` : '';
  return `<div class="cp-gen-row${opts && opts.dim ? ' dim' : ''}">
    <span class="cp-gen-chibi">${cpChibi(id, 34)}</span>
    <span class="cp-gen-name">${g.name}<span class="cp-age">${cpAge(id)}세</span> ${tags.join('')}</span>
    <span class="cp-gen-stats"><span class="cp-pow">⚔️${cpPow(id)}</span> 무 <b>${g.atk}</b> · 통 <b>${g.def}</b> · 지 <b>${g.int}</b> ${loy}${fr}</span>
  </div>`;
}

function cpRenderPanel() {
  const box = document.getElementById('cp-panel');
  if (!cpSel) { box.innerHTML = '<div class="cp-hint">성을 눌러 보세요</div>'; return; }
  const c = cp.cities[cpSel], C = CP_CITY[cpSel];
  const mine = cpCanCommand(cpSel);
  const gens = c.owner ? cpSortBy(cpGensIn(cpSel, c.owner), 'pow') : [];
  const free = cpFreeIn(cpSel);
  const orderCol = c.order >= 60 ? '' : c.order >= 30 ? 'style="color:var(--accent)"' : 'style="color:var(--danger)"';
  let html = `<div class="cp-city-head">
      <span class="cp-city-title">${C.name}</span>
      <span class="cp-owner" style="background:${cpFacColor(c.owner)}">${cpFacName(c.owner)}</span>
      ${cp.gens[cp.pid].city === cpSel ? '<span class="cp-tag me">📍 내가 있는 곳</span>' : ''}
      <span class="cp-neigh">이웃: ${CP_ADJ[cpSel].map(n => `<span style="color:${cpFacColor(cp.cities[n].owner)}" onclick="cpSelectCity('${n}')">${CP_CITY[n].name}</span>`).join(' ')}</span>
    </div>
    <div class="cp-city-stats">
      <span>👥 병사 <b>${cpFmt(c.soldiers)}</b></span>
      <span>🎯 훈련 <b>${Math.round(c.train)}</b></span>
      <span>🧱 성벽 <b>${Math.round(c.wall)}</b></span>
      <span>💰 상업 <b>${Math.round(c.commerce)}</b></span>
      <span>🌾 농업 <b>${Math.round(c.farm)}</b></span>
      <span>❤️ 민심 <b ${orderCol}>${Math.round(c.order)}</b></span>
    </div>`;
  html += cpHereActions(cpSel);

  if (mine) {
    const idle = gens.filter(g => g !== cp.pid && !cp.gens[g].acted).length;
    const meLead = gens.includes(cp.pid) && !cp.gens[cp.pid].acted && cp.me.ap > 0;
    const cmds = [
      ['commerce', '💰 상업', '50G'], ['farm', '🌾 농업', '50G'], ['wall', '🧱 성벽', '50G'], ['relief', '🍚 시혜', '군량200'],
      ['draft', '👥 징병', '100G'], ['train', '🎯 훈련', ''], ['recruit', '🤝 등용', '30G'], ['reward', '🎁 포상', '100G', true],
      ['move', '🚚 이동', ''], ['scheme', '🦊 계략', '50G~'], ['delegate', '🤖 위임', ''], ['attack', '⚔️ 출진', '']
    ];
    const fs = cp.factions[c.owner];
    html += `<div class="cp-cmd-title">🏯 성 명령 <span>(쉬는 장수 ${idle}/${gens.filter(g => g !== cp.pid).length} · 세력 💰${Math.round(fs.gold)} 🌾${cpFmt(fs.food)})</span></div>
      <div class="cp-cmd-grid">${cmds.map(([k, label, cost, always]) =>
        `<button class="cp-cmd${k === 'attack' ? ' atk' : ''}" ${idle || always || (k === 'attack' && meLead) ? '' : 'disabled'} onclick="cpCommand('${k}')">${label}${cost ? `<small>${cost}</small>` : ''}</button>`).join('')}</div>`;
  }
  if (gens.length) html += `<div class="cp-sub">장수 ${gens.length}명</div>` + gens.map(id => cpGenRow(id, { dim: mine && id !== cp.pid && cp.gens[id].acted })).join('');
  else if (c.owner) html += `<div class="cp-sub">장수 없음 (수비대장이 지킴)</div>`;
  if (free.length) html += `<div class="cp-sub">재야·포로 ${free.length}명</div>` + free.map(id => cpGenRow(id)).join('');
  box.innerHTML = html;
}

// 세력 현황표
function cpShowFactions() {
  const rows = Object.keys(CP_FACTIONS).filter(f => cp.factions[f].alive)
    .map(f => ({ f, cities: cpCitiesOf(f).length, gens: cpGensOf(f).length, sold: cpCitiesOf(f).reduce((s, c) => s + cp.cities[c].soldiers, 0) }))
    .sort((a, b) => b.cities - a.cities || b.sold - a.sold);
  const dead = Object.keys(CP_FACTIONS).filter(f => !cp.factions[f].alive).map(f => CP_FACTIONS[f].name);
  cpReport('📊 세력 현황', rows.map((r, i) =>
    `<div class="cp-fac-row"><b>${i + 1}.</b> <span class="cp-dot" style="background:${cpFacColor(r.f)}"></span><b style="color:${cpFacColor(r.f)}">${CP_FACTIONS[r.f].name}</b>${r.f === cpMyFaction() ? ' (나)' : ''}
      <span>🏯 ${r.cities} · 👤 ${r.gens} · 👥 ${cpFmt(r.sold)}</span></div>`)
    .concat(dead.length ? [`<span style="color:var(--text-muted)">멸망: ${dead.join(', ')}</span>`] : []));
}

// =====================================================================
// 고르기 팝업 (장수·목표·병력)
// =====================================================================
let cpPickFns = [];
let cpMulti = null;
function cpPicker(title, sub, items) {
  cpMulti = null;
  cpPickFns = items.map(it => it.fn);
  document.getElementById('cp-pick-title').innerHTML = title;
  document.getElementById('cp-pick-sub').innerHTML = sub || '';
  document.getElementById('cp-pick-list').innerHTML = items.length
    ? items.map((it, i) => `<button class="cp-pick-item" ${it.disabled ? 'disabled' : ''} onclick="cpPick(${i})">${it.html}</button>`).join('')
    : '<div class="cp-hint">고를 수 있는 것이 없습니다</div>';
  document.getElementById('cp-pick-ok').style.display = 'none';
  openModal('overlay-cp-pick');
}
function cpPick(i) {
  if (cpMulti) {
    const s = cpMulti.sel;
    const k = s.indexOf(i);
    if (k >= 0) s.splice(k, 1);
    else if (s.length < cpMulti.max) s.push(i);
    else { showToast(`최대 ${cpMulti.max}명까지 고를 수 있습니다`); return; }
    document.querySelectorAll('#cp-pick-list .cp-pick-item').forEach((el, j) => el.classList.toggle('picked', s.includes(j)));
    document.getElementById('cp-pick-ok').innerText = `${cpMulti.okLabel} (${s.length}/${cpMulti.max})`;
    return;
  }
  closeModal('overlay-cp-pick');
  const fn = cpPickFns[i];
  if (fn) fn();
}
// 여러 개 고르기 → onDone(고른 값 배열)
function cpMultiPicker(title, sub, items, max, okLabel, onDone) {
  cpPicker(title, sub, items);
  cpMulti = { sel: [], max, okLabel, values: items.map(it => it.value), onDone };
  const ok = document.getElementById('cp-pick-ok');
  ok.style.display = '';
  ok.innerText = `${okLabel} (0/${max})`;
}
function cpPickOk() {
  if (!cpMulti) return;
  const m = cpMulti; cpMulti = null;
  closeModal('overlay-cp-pick');
  m.onDone(m.sel.map(i => m.values[i]));
}

let cpReportThen = null;
function cpReport(title, lines, then) {
  document.getElementById('cp-report-title').innerHTML = title;
  document.getElementById('cp-report-body').innerHTML = lines.map(l => `<div class="cp-report-line">${l}</div>`).join('');
  cpReportThen = then || null;
  openModal('overlay-cp-report');
}
function cpReportClose() {
  closeModal('overlay-cp-report');
  const t = cpReportThen; cpReportThen = null;
  if (t) t();
}

// 쉬는 장수 고르기 → fn(장수id)
function cpPickGeneral(title, statKey, statLabel, fn, extra, allowMe) {
  const ids = cpSortBy(cpGensIn(cpSel, cpCF()).filter(id => !cp.gens[id].acted && (id !== cp.pid || (allowMe && cp.me.ap > 0))), statKey);
  cpPicker(title, extra || `${statLabel}${josa(statLabel, '이')} 높을수록 효과가 큽니다`, ids.map(id => ({
    html: `${cpChibi(id, 36)}<span class="cp-pi-main">${CPG[id].name}</span><span class="cp-pi-side">${statLabel} <b>${cpStat(id, statKey)}</b></span>`,
    fn: () => fn(id)
  })));
}

function cpSpend(gold) {
  const f = cp.factions[cpCF()];
  if (f.gold < gold) { showToast(`💰 금이 부족합니다 (${gold}G 필요)`); return false; }
  f.gold -= gold;
  return true;
}

function cpDone(id, msg) {
  if (id) cp.gens[id].acted = true;
  cpSave();
  cpRenderMap();
  if (msg) showToast(msg);
}

// ---------- 내정 효과 (AI 도 같이 쓴다) ----------
const CP_DEV = {
  commerce: id => Math.round(10 + CPG[id].int * 0.25),
  farm:     id => Math.round(10 + CPG[id].int * 0.25),
  wall:     id => Math.round(10 + CPG[id].def * 1.2),
  draft:    id => Math.round(500 + CPG[id].def * 15),
  train:    id => Math.round(5 + CPG[id].def * 0.4),
  relief:   id => Math.round(6 + CPG[id].int * 0.08)
};
function cpApplyDev(kind, id, city) {
  const c = cp.cities[city];
  const v = CP_DEV[kind](id);
  if (kind === 'draft') {
    // 민심이 낮으면 병사가 덜 모인다
    const got = Math.round(v * (0.6 + c.order / 250));
    c.train = (c.train * c.soldiers + 30 * got) / (c.soldiers + got);
    c.soldiers += got;
    c.order = Math.max(0, c.order - 4);
    return got;
  } else if (kind === 'train') {
    c.train = Math.min(100, c.train + v);
  } else if (kind === 'relief') {
    c.order = Math.min(100, c.order + v);
  } else {
    c[kind] = Math.min(999, c[kind] + v);
  }
  return v;
}
function cpRecruitChance(rid, tid) {
  const free = !cp.gens[tid].prisoner;
  let ch = 0.35 + (CPG[rid].int - CPG[tid].int) / 250 + (free ? 0.15 : 0);
  if (CPG[tid].ruler) ch -= 0.25;
  return cpClamp(ch, 0.08, 0.9);
}
function cpJoin(tid, fac, city, loyalty) {
  const g = cp.gens[tid];
  g.faction = fac; g.prisoner = false; g.city = city; g.acted = true;
  g.loyalty = CP_KIN[tid] === fac ? 100 : (loyalty || 55 + cpRand(20));
  // 아케이드 장수를 등용하면 도감에도 해금된다
  if (fac && fac === cpMyFaction()) {
    const ag = ALL_GENERALS.find(x => x.id === tid);
    if (ag && ag.cost > 0 && !(meta.unlocked || []).includes(tid)) {
      meta.unlocked = meta.unlocked || [];
      meta.unlocked.push(tid);
      saveMeta(meta);
      return true;
    }
  }
  return false;
}
function cpLoyaltyUp(id, v) {
  const g = cp.gens[id];
  if (g && g.faction) g.loyalty = Math.min(100, g.loyalty + v);
}

// ---------- 계략 (AI 도 같이 쓴다) ----------
const CP_SCHEMES = {
  rumor: { icon: '🗣️', name: '유언비어', cost: 50, desc: '적 성의 민심을 떨어뜨린다' },
  arson: { icon: '🔥', name: '방화',     cost: 50, desc: '적 성의 상업·농업과 병사를 태운다' },
  sow:   { icon: '🐍', name: '이간',     cost: 50, desc: '적 장수의 충성을 떨어뜨린다' },
  bribe: { icon: '💰', name: '매수',     cost: 100, desc: '충성이 낮은 적 장수를 빼 온다' }
};
function cpSchemeChance(kind, aid, city, tid) {
  const c = cp.cities[city];
  const gs = c.owner ? cpGensIn(city, c.owner) : [];
  const defInt = gs.length ? CPG[cpBest(gs, 'int')].int : 30;
  let p = 0.45 + (CPG[aid].int - defInt) / 120;
  if (tid) {
    if (cpIsKin(tid)) return 0;
    if (kind === 'bribe') p = p * (100 - cp.gens[tid].loyalty) / 55;
    if (kind === 'sow') p += (100 - cp.gens[tid].loyalty) / 300;
  }
  return cpClamp(p, kind === 'bribe' ? 0 : 0.05, 0.95);
}
// 계략 실행. 성공하면 결과 문구, 실패하면 null
function cpRunScheme(kind, aid, fromCity, city, tid) {
  const c = cp.cities[city];
  const fac = cp.gens[aid].faction;
  if (Math.random() >= cpSchemeChance(kind, aid, city, tid)) return null;
  const I = CPG[aid].int;
  if (kind === 'rumor') {
    const v = Math.round(10 + I / 6);
    c.order = Math.max(0, c.order - v);
    return `${CP_CITY[city].name} 민심 -${v}`;
  }
  if (kind === 'arson') {
    const v = Math.round(30 + I / 4), s = Math.round(c.soldiers * 0.04);
    c.commerce = Math.max(0, c.commerce - v); c.farm = Math.max(0, c.farm - v); c.soldiers -= s;
    return `${CP_CITY[city].name} 상업·농업 -${v}, 병사 -${s}`;
  }
  if (kind === 'sow') {
    const v = Math.round(8 + I / 8);
    cp.gens[tid].loyalty = Math.max(0, cp.gens[tid].loyalty - v);
    return `${CPG[tid].name}의 충성 -${v} (현재 ${Math.round(cp.gens[tid].loyalty)})`;
  }
  if (kind === 'bribe') {
    cpJoin(tid, fac, fromCity, 50 + cpRand(15));
    return `${CPG[tid].name}${josa(CPG[tid].name, '가')} ${cpFacName(fac)} 세력으로 넘어왔다`;
  }
  return null;
}

// =====================================================================
// 내 명령
// =====================================================================
function cpCommand(kind) {
  const c = cp.cities[cpSel];
  const name = CP_CITY[cpSel].name;
  if (kind === 'commerce' || kind === 'farm' || kind === 'wall') {
    const label = { commerce: '상업 개발', farm: '농업 개발', wall: '성벽 보수' }[kind];
    if (c[kind] >= 999) { showToast('이미 최대입니다'); return; }
    cpPickGeneral(`${label} (50G)`, kind === 'wall' ? 'def' : 'int', kind === 'wall' ? '통솔' : '지력', id => {
      if (!cpSpend(50)) return;
      const v = cpApplyDev(kind, id, cpSel);
      cpDone(id, `${CPG[id].name}: ${name} ${label} +${v}`);
    });
  } else if (kind === 'relief') {
    if (c.order >= 100) { showToast('민심이 이미 최대입니다'); return; }
    cpPickGeneral('시혜 (군량 200)', 'int', '지력', id => {
      const f = cp.factions[cpCF()];
      if (f.food < 200) { showToast('🌾 군량이 부족합니다'); return; }
      f.food -= 200;
      const v = cpApplyDev('relief', id, cpSel);
      cpDone(id, `${CPG[id].name}: 백성에게 군량을 나눠 민심 +${v}`);
    }, '군량을 풀어 백성을 돌봅니다. 민심이 높으면 수입이 늘고 징병이 잘 됩니다');
  } else if (kind === 'draft') {
    cpPickGeneral('징병 (100G)', 'def', '통솔', id => {
      if (!cpSpend(100)) return;
      const v = cpApplyDev('draft', id, cpSel);
      cpDone(id, `${CPG[id].name}: 병사 +${v} (훈련도·민심이 조금 떨어집니다)`);
    }, '통솔이 높을수록, 민심이 높을수록 많이 모입니다. 민심 -4');
  } else if (kind === 'train') {
    if (c.train >= 100) { showToast('훈련도가 이미 최대입니다'); return; }
    cpPickGeneral('훈련', 'def', '통솔', id => {
      const v = cpApplyDev('train', id, cpSel);
      cpDone(id, `${CPG[id].name}: 훈련도 +${v}`);
    });
  } else if (kind === 'recruit') {
    const targets = cpFreeIn(cpSel);
    if (!targets.length) { showToast('이 성에는 재야 장수나 포로가 없습니다. 적 장수는 계략 → 매수'); return; }
    cpPicker('등용할 장수 (30G)', '지력이 높은 장수가 설득하면 성공률이 오릅니다. 재야는 포로보다 쉽습니다', targets.map(tid => ({
      html: `${cpChibi(tid, 36)}<span class="cp-pi-main">${CPG[tid].name} ${cp.gens[tid].prisoner ? '<span class="cp-tag pris">포로</span>' : '<span class="cp-tag free">재야</span>'}</span><span class="cp-pi-side">무 ${CPG[tid].atk} · 통 ${CPG[tid].def} · 지 ${CPG[tid].int}</span>`,
      fn: () => cpPickGeneral(`${CPG[tid].name} 등용`, 'int', '지력', rid => {
        if (!cpSpend(30)) return;
        const ch = cpRecruitChance(rid, tid);
        if (Math.random() < ch) {
          const unlocked = cpJoin(tid, cpCF(), cpSel);
          cpDone(rid);
          cpReport('🤝 등용 성공', [`${CPG[tid].name}${josa(CPG[tid].name, '가')} 우리 세력에 합류했습니다! (충성 ${cp.gens[tid].loyalty})`,
            unlocked ? `📖 <b>${CPG[tid].name}</b> 장수 도감 해금! 아케이드에서도 출전할 수 있습니다.` : '이번 달에는 쉬고 다음 달부터 일할 수 있습니다.']);
        } else {
          cpDone(rid, `${CPG[tid].name} 등용 실패... (성공률 ${Math.round(ch * 100)}%)`);
        }
      }, `성공률은 고른 장수의 지력에 따라 달라집니다`)
    })));
  } else if (kind === 'reward') {
    const ids = cpGensIn(cpSel, cpCF()).filter(id => !CPG[id].ruler && cp.gens[id].loyalty < 100)
      .sort((a, b) => cp.gens[a].loyalty - cp.gens[b].loyalty);
    if (!ids.length) { showToast('포상할 장수가 없습니다 (모두 충성 100)'); return; }
    cpPicker('포상 (100G)', '금을 내려 충성을 높입니다. 장수의 행동은 쓰지 않습니다', ids.map(id => ({
      html: `${cpChibi(id, 36)}<span class="cp-pi-main">${CPG[id].name}</span><span class="cp-pi-side">충성 <b style="color:${cpLoyaltyColor(cp.gens[id].loyalty)}">${Math.round(cp.gens[id].loyalty)}</b> → ${Math.min(100, Math.round(cp.gens[id].loyalty) + 10)}</span>`,
      fn: () => {
        if (!cpSpend(100)) return;
        cpLoyaltyUp(id, 10);
        cpDone(null, `🎁 ${CPG[id].name}의 충성 +10`);
      }
    })));
  } else if (kind === 'move') {
    const dests = CP_ADJ[cpSel].filter(n => cp.cities[n].owner === cpCF());
    if (!dests.length) { showToast('이웃한 내 성이 없습니다'); return; }
    cpPickGeneral('이동할 장수', 'pow', '전력', id => {
      cpPicker(`${CPG[id].name} 이동할 곳`, '', dests.map(d => ({
        html: `<span class="cp-pi-main">🏯 ${CP_CITY[d].name}</span><span class="cp-pi-side">병사 ${cpFmt(cp.cities[d].soldiers)} · 장수 ${cpGensIn(d, cpCF()).length}</span>`,
        fn: () => cpPickAmount(`병사를 얼마나 데려갈까요?`, c.soldiers, true, amt => {
          const from = cp.cities[cpSel], to = cp.cities[d];
          if (amt > 0) {
            to.train = (to.train * to.soldiers + from.train * amt) / (to.soldiers + amt);
            to.soldiers += amt; from.soldiers -= amt;
          }
          cp.gens[id].city = d;
          cpDone(id, `${CPG[id].name}${josa(CPG[id].name, '가')} 병사 ${amt}명과 ${CP_CITY[d].name}${josa(CP_CITY[d].name, '로')} 이동`);
        })
      })));
    }, '장수와 병사를 이웃한 내 성으로 옮깁니다');
  } else if (kind === 'scheme') {
    cpSchemeMenu();
  } else if (kind === 'delegate') {
    const ids = cpGensIn(cpSel, cpCF()).filter(id => !cp.gens[id].acted);
    const before = cp.factions[cpCF()].gold;
    const did = cpDelegate(cpSel, ids);
    cpDone(null, did ? `🤖 ${name}: ${did}건 처리 (금 -${Math.round(before - cp.factions[cpCF()].gold)})` : '🤖 맡길 일이 없습니다');
  } else if (kind === 'attack') {
    const targets = CP_ADJ[cpSel].filter(n => cp.cities[n].owner !== cpCF());
    if (!targets.length) { showToast('공격할 수 있는 이웃 성이 없습니다'); return; }
    if (c.soldiers < 500) { showToast('병사가 500명 이상 있어야 출진할 수 있습니다'); return; }
    cpPickGeneral('출진할 주장', 'pow', '전력', id => {
      cpPicker('공격할 성', '병사·훈련·성벽·수비 장수를 보고 고르세요', targets.map(t => {
        const tc = cp.cities[t];
        const d = cpCityDefenders(t);
        const dn = (CPG[d.main] || CP_GARRISON).name + (d.subs.length ? ` 외 ${d.subs.length}` : '');
        return {
          html: `<span class="cp-pi-main"><span class="cp-dot" style="background:${cpFacColor(tc.owner)}"></span>${CP_CITY[t].name} <small>${cpFacName(tc.owner)}</small></span>
            <span class="cp-pi-side">👥 ${cpFmt(tc.soldiers)} · 🎯 ${Math.round(tc.train)} · 🧱 ${Math.round(tc.wall)}<br>🛡️ ${dn} ⚔️${cpPow(d.main)}</span>`,
          fn: () => cpPickAmount('출진할 병사 수', c.soldiers, false, amt => cpPickSubs(id, subs => {
            if (id === cp.pid && !cpUseAP()) return;
            cpStartAttack(id, subs, cpSel, t, amt);
          }))
        };
      }));
    }, '내 장수가 주장이 되면 직접 싸우고 공적·명성을 얻습니다 (행동력 1)', true);
  }
}

function cpPickSubs(mainId, fn) {
  const ids = cpSortBy(cpGensIn(cpSel, cpCF()).filter(x => x !== mainId && x !== cp.pid && !cp.gens[x].acted), 'pow');
  if (!ids.length) { fn([]); return; }
  cpMultiPicker('부장 고르기', `최대 ${CP_MAX_SUBS}명. 부장의 무력·통솔 15%가 주장에게 더해지고, 지력이 높으면 첩보·정찰이 좋아집니다`, ids.map(id => ({
    value: id,
    html: `${cpChibi(id, 34)}<span class="cp-pi-main">${CPG[id].name}</span><span class="cp-pi-side">무 ${CPG[id].atk} · 통 ${CPG[id].def} · 지 ${CPG[id].int}</span>`
  })), CP_MAX_SUBS, '⚔️ 출진', fn);
}

function cpPickAmount(title, max, allowZero, fn) {
  const opts = [];
  if (allowZero) opts.push(0);
  [0.25, 0.5, 0.75, 1].forEach(p => {
    const v = Math.floor(max * p / 100) * 100;
    if (v > 0 && !opts.includes(v) && (allowZero || v >= 500)) opts.push(v);
  });
  cpPicker(title, `지금 성에 병사 ${max}명`, opts.map(v => ({
    html: `<span class="cp-pi-main">👥 ${v}명</span><span class="cp-pi-side">${max ? Math.round(v / max * 100) : 0}% · 성에 ${max - v}명 남음</span>`,
    fn: () => fn(v)
  })));
}

function cpSchemeMenu() {
  const targets = CP_ADJ[cpSel].filter(n => cp.cities[n].owner !== cpCF());
  if (!targets.length) { showToast('계략을 걸 이웃 성이 없습니다'); return; }
  cpPicker('🦊 계략', '이웃한 적 성에 계략을 겁니다. 지력이 높은 장수일수록 잘 통합니다', Object.keys(CP_SCHEMES).map(k => {
    const s = CP_SCHEMES[k];
    return {
      html: `<span class="cp-pi-main">${s.icon} ${s.name} <small>${s.cost}G</small></span><span class="cp-pi-side">${s.desc}</span>`,
      fn: () => cpPickGeneral(`${s.icon} ${s.name}`, 'int', '지력', aid => {
        const list = targets.filter(t => (k !== 'sow' && k !== 'bribe') || cp.cities[t].owner);
        cpPicker(`${s.name}: 목표 성`, '', list.map(t => ({
          html: `<span class="cp-pi-main"><span class="cp-dot" style="background:${cpFacColor(cp.cities[t].owner)}"></span>${CP_CITY[t].name} <small>${cpFacName(cp.cities[t].owner)}</small></span>
            <span class="cp-pi-side">${k === 'rumor' ? `민심 ${Math.round(cp.cities[t].order)}` : k === 'arson' ? `상업 ${Math.round(cp.cities[t].commerce)} · 농업 ${Math.round(cp.cities[t].farm)}` : `장수 ${cpGensIn(t, cp.cities[t].owner).length}명`}
            ${k === 'rumor' || k === 'arson' ? ` · 성공률 ${Math.round(cpSchemeChance(k, aid, t) * 100)}%` : ''}</span>`,
          fn: () => {
            if (k === 'rumor' || k === 'arson') { cpDoScheme(k, aid, t, null); return; }
            const gs = cpGensIn(t, cp.cities[t].owner).filter(g => !CPG[g].ruler);
            cpPicker(`${s.name}: 목표 장수`, '일족·군주에게는 통하지 않습니다', gs.map(g => {
              const ch = cpSchemeChance(k, aid, t, g);
              return {
                disabled: ch <= 0,
                html: `${cpChibi(g, 34)}<span class="cp-pi-main">${CPG[g].name}${cpIsKin(g) ? ' <span class="cp-tag kin">일족</span>' : ''}</span>
                  <span class="cp-pi-side">충성 <b style="color:${cpLoyaltyColor(cp.gens[g].loyalty)}">${Math.round(cp.gens[g].loyalty)}</b> · 성공률 ${Math.round(ch * 100)}%</span>`,
                fn: () => cpDoScheme(k, aid, t, g)
              };
            }));
          }
        })));
      })
    };
  }));
}

function cpDoScheme(kind, aid, target, tid) {
  const s = CP_SCHEMES[kind];
  if (!cpSpend(s.cost)) return;
  const res = cpRunScheme(kind, aid, cpSel, target, tid);
  cpDone(aid);
  if (res) {
    cpReport(`${s.icon} ${s.name} 성공!`, [`${CPG[aid].name}의 계략이 통했습니다.`, res]);
  } else {
    showToast(`${s.icon} ${s.name} 실패... ${CPG[aid].name}의 계략이 간파당했습니다`);
  }
}

// 위임: 쉬는 장수에게 알아서 내정을 맡긴다 (출진·계략·등용은 하지 않는다)
function cpDelegate(city, ids, fac) {
  fac = fac || cpCF();
  ids = ids.filter(id => id !== cp.pid);
  const c = cp.cities[city], fs = cp.factions[fac];
  const front = CP_ADJ[city].some(n => cp.cities[n].owner !== fac);
  let n = 0;
  cpSortBy(ids, 'int').forEach(id => {
    if (cp.gens[id].acted) return;
    let did = true;
    if (c.order < 50 && fs.food >= 600) { fs.food -= 200; cpApplyDev('relief', id, city); }
    else if (front && c.soldiers < 4000 && fs.gold >= 250 && c.order >= 40) { fs.gold -= 100; cpApplyDev('draft', id, city); }
    else if (c.train < (front ? 80 : 60)) cpApplyDev('train', id, city);
    else if (fs.gold >= 150) {
      const kinds = ['commerce', 'farm', 'wall'].filter(k => c[k] < 999);
      if (kinds.length) { const k = kinds.sort((a, b) => c[a] - c[b])[0]; fs.gold -= 50; cpApplyDev(k, id, city); }
      else if (c.train < 100) cpApplyDev('train', id, city); else did = false;
    } else if (c.train < 100) cpApplyDev('train', id, city);
    else did = false;
    if (did) { cp.gens[id].acted = true; n++; }
  });
  return n;
}

// =====================================================================
// 턴 진행
// =====================================================================
function cpEndTurn() {
  const idle = cpCommandCities().reduce((n, c) => n + cpGensIn(c, cp.cities[c].owner).filter(g => g !== cp.pid && !cp.gens[g].acted).length, 0);
  const go = () => {
    cpCloseCity();
    cp.news = [];
    cp.pending = [];
    const order = cpShuffle(Object.keys(CP_FACTIONS).filter(f => f !== cp.player && cp.factions[f] && cp.factions[f].alive));
    order.forEach(f => cpAiTurn(f));
    cpSave();
    cpProcessPending();
  };
  const warn = [];
  if (idle > 0) warn.push(`아직 일하지 않은 장수가 <b>${idle}명</b> 있습니다.`);
  if (cp.me.ap > 0) warn.push(`행동력이 <b>⚡${cp.me.ap}</b> 남았습니다.`);
  if (cpRole() === 'officer' && cp.me.mission && !cp.me.mission.done) warn.push('📜 이번 달 임무를 하지 않으면 공적이 깎입니다.');
  if (warn.length) cpConfirm('턴 종료', warn.join('<br>'), '그래도 종료', go);
  else go();
}
function cpDelegateAll() {
  let n = 0;
  cpCommandCities().forEach(c => { n += cpDelegate(c, cpGensIn(c, cp.cities[c].owner), cp.cities[c].owner); });
  cpDone(null, n ? `🤖 모든 성: ${n}건 처리` : '🤖 맡길 일이 없습니다');
}

// 내 성을 노린 공격을 차례로 방어전으로 처리
function cpProcessPending() {
  if (!cp.pending.length) { cpFinishMonth(); return; }
  const atk = cp.pending.shift();
  const t = cp.cities[atk.target];
  // 주군이 내 장수에게 출진을 명령했다
  if (atk.lead) {
    const me = cp.gens[cp.pid];
    if (me.prisoner || me.faction !== atk.fac || me.city !== atk.from || t.owner === atk.fac) {
      if (cp.cities[atk.from].owner === atk.fac) cp.cities[atk.from].soldiers += atk.soldiers;
      cpProcessPending(); return;
    }
    atk.subs = (atk.subs || []).filter(s => cp.gens[s].faction === atk.fac && cp.gens[s].city === atk.from);
    cpSave();
    cpSel = atk.target;
    cpRenderMap();
    cpReport(`📯 출진 명령!`, [
      `주군 <b>${CPG[CP_FACTIONS[atk.fac].ruler].name}</b>의 명령입니다. <b>${CP_CITY[atk.target].name}</b>${josa(CP_CITY[atk.target].name, '를')} 공격하라!`,
      `병사 ${atk.soldiers}명${atk.subs.length ? `, 부장 ${atk.subs.map(x => CPG[x].name).join('·')}` : ''}을 이끌고 출진합니다.`
    ], () => cpStartAttack(cp.pid, atk.subs, atk.from, atk.target, atk.soldiers, { fac: atk.fac, detached: true, lead: true, train: atk.train }));
    return;
  }
  const g = cp.gens[atk.gen];
  if (!cp.factions[atk.fac].alive || !g || g.faction !== atk.fac) {
    if (cp.cities[atk.from].owner === atk.fac) cp.cities[atk.from].soldiers += atk.soldiers;
    cpProcessPending(); return;
  }
  atk.subs = (atk.subs || []).filter(s => cp.gens[s].faction === atk.fac && cp.gens[s].city === atk.from);
  if (t.owner === atk.fac) {
    t.soldiers += atk.soldiers;
    cp.gens[atk.gen].city = atk.target;
    cpProcessPending();
    return;
  }
  if (!cpPlayerDefends(atk.target)) {
    cpAutoAttack(atk.fac, atk.gen, atk.subs, atk.from, atk.target, atk.soldiers, true);
    cpProcessPending();
    return;
  }
  if (t.soldiers <= 0) {
    cpCapture(atk.target, atk.fac, atk.gen, atk.subs, atk.soldiers, atk.train);
    cpNews(`🔥 병사가 없던 ${CP_CITY[atk.target].name}${josa(CP_CITY[atk.target].name, '를')} ${CP_FACTIONS[atk.fac].name}에게 빼앗겼습니다.`);
    cpProcessPending(); return;
  }
  cpSave();
  const subTxt = atk.subs.length ? ` (부장 ${atk.subs.map(s => CPG[s].name).join('·')})` : '';
  cpSel = atk.target;
  cpRenderMap();
  cpReport(`🚨 ${CP_CITY[atk.target].name} 방어전!`, [
    `${cpFacSpan(atk.fac)}군 <b>${CPG[atk.gen].name}</b>${josa(CPG[atk.gen].name, '가')}${subTxt} 병사 ${atk.soldiers}명을 이끌고 ${CP_CITY[atk.from].name}에서 쳐들어왔습니다!`,
    `우리 병사 ${t.soldiers}명. 성벽이 높을수록 우리 병사의 피해가 줄어듭니다.`
  ], () => cpStartDefense(atk));
}

function cpFinishMonth() {
  // 수입과 군량 (민심이 높을수록 많이 걷힌다)
  for (const f in cp.factions) {
    if (!cp.factions[f].alive) continue;
    const fs = cp.factions[f];
    let gold = 0, food = 0, eat = 0;
    cpCitiesOf(f).forEach(id => {
      const c = cp.cities[id];
      gold += c.commerce * 0.2 * cpOrderMul(c.order);
      food += c.farm * 0.5 * cpOrderMul(c.order);
      eat += c.soldiers * 0.02;
    });
    fs.gold += Math.round(gold);
    fs.food += Math.round(food - eat);
    if (fs.food < 0) {
      fs.food = 0;
      cpCitiesOf(f).forEach(id => { cp.cities[id].soldiers = Math.round(cp.cities[id].soldiers * 0.9); cp.cities[id].order = Math.max(0, cp.cities[id].order - 5); });
      if (f === cpMyFaction()) cpNews('🌾 군량이 바닥나 병사 10%가 탈영하고 민심이 떨어졌습니다!');
    }
  }
  cpMonthlyEvents();
  cpFamilyMonthly();
  // 중립 성은 조금씩 병사를 모은다
  for (const id in cp.cities) {
    const c = cp.cities[id];
    if (!c.owner && c.soldiers < c.base) c.soldiers = Math.min(c.base, c.soldiers + 60);
  }
  // 충성이 낮은 장수는 떠난다
  for (const id in cp.gens) {
    const g = cp.gens[id];
    g.acted = false;
    if (id !== cp.pid && g.faction && !g.prisoner && !cpIsKin(id) && g.loyalty < 35 && Math.random() < (40 - g.loyalty) / 250) {
      const was = g.faction;
      g.faction = null;
      if (was === cpMyFaction()) cpNews(`😤 충성이 낮던 <b>${CPG[id].name}</b>${josa(CPG[id].name, '가')} 우리 세력을 떠나 재야가 되었습니다.`);
    }
  }
  cp.month++;
  if (cp.month > 12) { cp.month = 1; cp.year++; }

  // 나이: 세상을 떠나는 장수, 15세가 된 새 인재
  cpLifeMonthly();
  if (!cp.gens[cp.pid]) {
    cp.over = true; cpSave();
    cpReport('🕯️ 이야기의 끝', [...cp.news.slice(-6), `${CPG[cp.pid].name}의 뒤를 이을 다 큰 자식이 없어 이야기가 여기서 끝납니다.`], () => goHome());
    return;
  }
  cpApplyBonuses();
  const wasFac = cp.player;
  cpSyncRole();
  if (wasFac && cpRole() !== 'ruler' && !cpMyGen().prisoner) cpNews(`💀 우리 세력이 무너졌습니다. ${CPG[cp.pid].name}${josa(CPG[cp.pid].name, '는')} 재야가 되어 다시 일어설 날을 기다립니다.`);
  if (cpCheckEnding()) return;
  cpMonthlyHero(false);
  cpSave();
  cpSel = cpSel || cpMyGen().city;
  cpShowMap();
  const lines = cp.news.length ? cp.news.slice(-14) : ['조용한 한 달이었습니다.'];
  if (cp.month === 1) {
    const top = Object.keys(CP_FACTIONS).filter(k => cp.factions[k].alive)
      .sort((a, b) => cpCitiesOf(b).length - cpCitiesOf(a).length).slice(0, 3)
      .map((k, i) => `${i + 1}. ${cpFacSpan(k)} ${cpCitiesOf(k).length}성`).join(' · ');
    lines.unshift(`🎉 ${cp.year}년 새해! 세력 순위 ${top}`);
  }
  const r = cpRole();
  if (r === 'officer' && cp.me.mission) lines.push(`📜 이번 달 임무: <b>${CP_CITY[cp.me.mission.city].name} ${CP_MISSION_NAMES[cp.me.mission.kind]}</b>`);
  const foot = cp.player ? `금 ${Math.round(cp.factions[cp.player].gold)} · 군량 ${cpFmt(cp.factions[cp.player].food)}` : `내 금 ${Math.round(cp.me.gold)} · 공적 ${cp.me.merit} · 명성 ${cp.me.fame}`;
  cpReport(`📜 ${cp.year}년 ${cp.month}월`, [...lines, `<span style="color:var(--text-muted)">${foot}</span>`], () => cpCheckPrisoner(cpFamilyAfterMonth));
}

// 계절 사건
function cpMonthlyEvents() {
  const m = cp.month;
  for (const id in cp.cities) {
    const c = cp.cities[id];
    if (!c.owner) continue;
    const nm = CP_CITY[id].name, mine = c.owner === cpMyFaction();
    const r = Math.random();
    let msg = null;
    if (m >= 8 && m <= 10 && r < 0.05) {
      const v = Math.round(c.farm * 0.8);
      cp.factions[c.owner].food += v;
      c.order = Math.min(100, c.order + 5);
      msg = `🌾 ${nm}에 풍년! 군량 +${v}, 민심 +5`;
    } else if (m >= 5 && m <= 8 && r < 0.03) {
      c.farm = Math.max(0, c.farm - 60);
      msg = `🦗 ${nm}에 메뚜기 떼! 농업 -60`;
    } else if (m >= 6 && m <= 8 && r < 0.045) {
      c.wall = Math.max(0, c.wall - 80); c.commerce = Math.max(0, c.commerce - 40);
      msg = `🌊 ${nm}에 홍수! 성벽 -80, 상업 -40`;
    } else if (r < 0.065 && r >= 0.05) {
      const s = Math.round(c.soldiers * 0.12);
      c.soldiers -= s; c.order = Math.max(0, c.order - 8);
      msg = `🤒 ${nm}에 역병! 병사 -${s}, 민심 -8`;
    }
    // 민심이 너무 낮으면 폭동
    if (!msg && c.order < 25 && Math.random() < 0.3) {
      const s = Math.round(c.soldiers * 0.08);
      c.soldiers -= s; c.commerce = Math.max(0, c.commerce - 30);
      msg = `🔥 ${nm}에서 폭동! 병사 -${s}, 상업 -30 (민심을 올리세요)`;
    }
    // 민심은 아주 천천히 50 쪽으로 돌아간다
    if (c.order < 50) c.order += 1; else if (c.order > 70) c.order -= 1;
    if (msg && mine) cpNews(msg);
  }
}

// =====================================================================
// AI 세력
// =====================================================================
function cpAiTurn(f) {
  const fs = cp.factions[f];
  let attacks = 0, schemes = 0;
  const maxAttacks = 1 + (cpCitiesOf(f).length >= 6 ? 1 : 0);
  const canHitPlayer = cpMonthIndex() > CP_GRACE_MONTHS;
  // 충성이 낮은 장수에게 포상
  cpGensOf(f).forEach(id => {
    if (id !== cp.pid && !CPG[id].ruler && cp.gens[id].loyalty < 60 && fs.gold >= 400) { fs.gold -= 100; cpLoyaltyUp(id, 10); }
  });
  const myF = cpMyFaction();
  const meG = cp.gens[cp.pid];
  cpShuffle(cpCitiesOf(f)).forEach(city => {
    const c = cp.cities[city];
    if (c.owner !== f) return; // 이번 턴에 빼앗긴 성
    if (cpCanCommand(city)) return; // 태수인 내가 맡은 성
    const front = CP_ADJ[city].filter(n => cp.cities[n].owner !== f);
    let attacked = false;
    cpShuffle(cpGensIn(city, f)).forEach(gid => {
      if (gid === cp.pid || cp.gens[gid].city !== city || cp.gens[gid].acted || cp.gens[gid].faction !== f) return;
      // 1) 등용
      const free = cpFreeIn(city).filter(x => x !== cp.pid);
      if (free.length && fs.gold >= 30 && Math.random() < 0.5) {
        fs.gold -= 30;
        const tid = free[0];
        cp.gens[gid].acted = true;
        if (Math.random() < cpRecruitChance(gid, tid)) {
          cpJoin(tid, f, city);
          if (CPG[tid].atk >= 38 || CPG[tid].int >= 85) cpNews(`🤝 ${cpFacSpan(f)}${josa(CP_FACTIONS[f].name, '가')} ${CPG[tid].name}${josa(CPG[tid].name, '를')} 등용했습니다.`);
        }
        return;
      }
      // 2) 출진
      if (front.length && !attacked && attacks < maxAttacks && c.soldiers >= 3000 && Math.random() < 0.5) {
        const targets = front.filter(t => !cp.cities[t].owner || cp.cities[t].owner !== myF || canHitPlayer);
        const gens = cpSortBy(cpGensIn(city, f).filter(x => x !== cp.pid && !cp.gens[x].acted), 'pow');
        const main = gens[0], subs = gens.slice(1, gens.length >= 4 ? 3 : gens.length >= 3 ? 2 : 1);
        const my = c.soldiers * 0.75 * cpTrainMul(c.train) + (cpPow(main) + cpSubBonus(subs, 'pow')) * 40;
        let best = null, bestScore = 0;
        targets.forEach(t => {
          const sc = my / cpStrength(t);
          if (sc > 1.4 && sc > bestScore) { best = t; bestScore = sc; }
        });
        if (best) {
          const amt = Math.floor(c.soldiers * 0.75);
          attacked = true; attacks++;
          [main, ...subs].forEach(x => { cp.gens[x].acted = true; });
          const iGo = f === myF && cpRole() === 'officer' && meG.city === city && !meG.prisoner &&
            (cpRankOf(cp.me.merit) >= 1 || Math.random() < 0.5);
          if (iGo) {
            // 신하인 내 장수에게 출진 명령 (주장은 나, 부장은 원래 고른 장수)
            const n = Math.min(amt, cpRank().troops);
            c.soldiers -= n;
            cp.pending.push({ lead: true, fac: f, gen: cp.pid, subs: [main, ...subs].slice(0, CP_MAX_SUBS), from: city, target: best, soldiers: n, train: c.train });
          } else if (cpPlayerDefends(best)) {
            c.soldiers -= amt;
            cp.pending.push({ fac: f, gen: main, subs, from: city, target: best, soldiers: amt, train: c.train });
          } else {
            cpAutoAttack(f, main, subs, city, best, amt);
          }
          return;
        }
      }
      // 3) 계략
      if (front.length && schemes < 1 && fs.gold >= 200 && CPG[gid].int >= 70 && Math.random() < 0.2) {
        const t = front[cpRand(front.length)];
        const tc = cp.cities[t];
        if (!tc.owner || tc.owner !== myF || canHitPlayer) {
          schemes++; cp.gens[gid].acted = true;
          let kind = ['rumor', 'arson'][cpRand(2)], tid = null;
          if (tc.owner) {
            const weak = cpGensIn(t, tc.owner).filter(x => x !== cp.pid && !cpIsKin(x)).sort((a, b) => cp.gens[a].loyalty - cp.gens[b].loyalty)[0];
            if (weak && cp.gens[weak].loyalty < 60 && fs.gold >= 300) { kind = 'bribe'; tid = weak; }
            else if (weak && Math.random() < 0.4) { kind = 'sow'; tid = weak; }
          }
          fs.gold -= CP_SCHEMES[kind].cost;
          const res = cpRunScheme(kind, gid, city, t, tid);
          if (res && tc.owner && tc.owner === myF) cpNews(`🦊 ${cpFacSpan(f)}의 ${CP_SCHEMES[kind].name}! ${res}`);
          return;
        }
      }
      // 4) 내정
      cpDelegate(city, [gid], f);
    });
    // 후방 성은 병력을 전방으로 보낸다
    if (!front.length && c.soldiers > 2500 && c.owner === f) {
      const nexts = CP_ADJ[city].filter(n => cp.cities[n].owner === f);
      const frontN = nexts.filter(n => CP_ADJ[n].some(m => cp.cities[m].owner !== f));
      const dest = (frontN.length ? frontN : nexts)[0];
      if (dest) {
        const amt = c.soldiers - 1500;
        cp.cities[dest].soldiers += amt; c.soldiers -= amt;
        const gs = cpGensIn(city, f).filter(x => x !== cp.pid);
        if (gs.length > 1) cp.gens[cpBest(gs, 'pow')].city = dest;
      }
    }
  });
}

// AI 끼리 (또는 중립 성) 자동 전투
function cpAutoAttack(f, gid, subs, from, target, amt, detached) {
  const t = cp.cities[target];
  const src = cp.cities[from];
  if (!detached && src.owner === f) {
    if (src.soldiers >= amt) src.soldiers -= amt; else { amt = src.soldiers; src.soldiers = 0; }
  }
  const d = cpCityDefenders(target);
  const dg = CPG[d.main] || CP_GARRISON;
  const ag = CPG[gid];
  const aAtk = cpPow(ag) + cpSubBonus(subs, 'pow'), aDef = ag.def + cpSubBonus(subs, 'def');
  const dAtk = cpPow(dg) + cpSubBonus(d.subs, 'pow'), dDef = dg.def + cpSubBonus(d.subs, 'def');
  let a = amt, dd = t.soldiers;
  const d0 = Math.max(1, t.soldiers);
  for (let r = 0; r < CP_MAX_ROUNDS && a > 0 && dd > 0; r++) {
    const res = resolveRound({
      pCmd: CMDS[cpRand(4)], eCmd: CMDS[cpRand(4)], roundBefore: r, rn: r + 1,
      pAtk: aAtk, eAtk: dAtk, pGenDef: aDef, eGenDef: dDef, eDmgMul: 1,
      combo: 0, consecutive: 1, perks: {}, shield: 0, GT: {}, ET: null,
      pHpRatio: a / amt, eHpRatio: dd / d0, advStreak: 0
    });
    a -= Math.round(res.pDmg * CP_SCALE * cpTrainMul(t.train));
    dd -= Math.round(res.eDmg * CP_SCALE * cpTrainMul(src.train) * cpWallMul(t.wall));
  }
  a = Math.max(0, a); dd = Math.max(0, dd);
  const oldOwner = t.owner;
  if (dd <= 0 && a > 0) {
    cpCapture(target, f, gid, subs, a, src.train);
    cpNews(`⚔️ ${cpFacSpan(f)}${josa(CP_FACTIONS[f].name, '가')} ${oldOwner ? cpFacSpan(oldOwner) + '의 ' : ''}${CP_CITY[target].name}${josa(CP_CITY[target].name, '를')} 빼앗았습니다.`);
  } else {
    t.soldiers = dd;
    if (src.owner === f) src.soldiers += a;
    if (oldOwner) cpNews(`🛡️ ${cpFacSpan(oldOwner)}${josa(CP_FACTIONS[oldOwner].name, '가')} ${CP_CITY[target].name}에서 ${cpFacSpan(f)}의 공격을 막아냈습니다.`);
  }
}

// 성 점령 처리. 붙잡힌 장수 목록을 돌려준다
function cpCapture(target, f, gid, subs, soldiers, train) {
  const t = cp.cities[target];
  const old = t.owner;
  // 전 주인이 잡아 둔 포로는 풀려나 재야가 된다
  cpFreeIn(target).forEach(id => { if (cp.gens[id].prisoner) cp.gens[id].prisoner = false; });
  const captured = [];
  if (old) {
    const flee = CP_ADJ[target].filter(n => cp.cities[n].owner === old);
    cpGensIn(target, old).forEach(id => {
      if (flee.length && (CPG[id].ruler || Math.random() < 0.5)) {
        cp.gens[id].city = flee[cpRand(flee.length)];
      } else {
        cp.gens[id].faction = null; cp.gens[id].prisoner = true;
        captured.push(id);
      }
    });
  }
  t.owner = f;
  if (f && f === cpMyFaction()) cpFlash = target;
  t.soldiers = soldiers;
  t.train = train;
  t.wall = Math.round(t.wall * 0.8);
  t.order = Math.max(20, t.order - 15);
  [gid, ...(subs || [])].forEach(id => { if (cp.gens[id] && cp.gens[id].faction === f) cp.gens[id].city = target; });
  // 성을 모두 잃은 세력은 멸망
  if (old && cpCitiesOf(old).length === 0) {
    cp.factions[old].alive = false;
    Object.keys(cp.gens).forEach(id => { if (cp.gens[id].faction === old) cp.gens[id].faction = null; });
    cpNews(`💀 ${cpFacSpan(old)} 세력이 멸망했습니다!`);
  }
  return captured;
}

// =====================================================================
// 수싸움 전투 (공격 / 방어)
// =====================================================================
function cpStartAttack(gid, subs, from, target, amt, opt) {
  opt = opt || {};
  const t = cp.cities[target];
  if (!opt.detached) cp.cities[from].soldiers -= amt;
  [gid, ...subs].forEach(id => { cp.gens[id].acted = true; });
  const d = cpCityDefenders(target);
  cpBeginBattle({
    attack: true, from, target, pGen: gid, pSubs: subs,
    eGen: d.main, eSubs: d.subs,
    pSold: amt, eSold: t.soldiers, pTrain: opt.raise ? 40 : (opt.train || cp.cities[from].train), eTrain: t.train,
    eFac: t.owner, pFac: 'fac' in opt ? opt.fac : cp.cities[from].owner, raise: !!opt.raise, lead: !!opt.lead
  });
}

function cpStartDefense(atk) {
  const t = cp.cities[atk.target];
  const d = cpCityDefenders(atk.target);
  const me = cp.gens[cp.pid];
  // 내 장수가 이 성에 있으면 직접 수비를 지휘한다
  if (!me.prisoner && me.city === atk.target && me.faction === t.owner && d.main !== cp.pid) {
    d.subs = [d.main, ...d.subs].filter(x => x !== cp.pid && x !== 'garrison').slice(0, CP_MAX_SUBS);
    d.main = cp.pid;
  }
  cpBeginBattle({
    attack: false, from: atk.from, target: atk.target,
    pGen: d.main, pSubs: d.subs, eGen: atk.gen, eSubs: atk.subs || [],
    pSold: t.soldiers, eSold: atk.soldiers, pTrain: t.train, eTrain: atk.train,
    eFac: atk.fac, pFac: t.owner
  });
}

function cpbG(id) { return CPG[id] || CP_GARRISON; }

function cpBeginBattle(o) {
  const GT = GEN_TRAITS[o.pGen] || {};
  const n = Math.max(1, 2 - (GT.cardMinus || 0));
  const pg = cpbG(o.pGen), eg = cpbG(o.eGen);
  const subInt = Math.max(0, ...o.pSubs.map(s => CPG[s].int));
  cb = Object.assign(o, {
    GT, pMax: Math.max(1, o.pSold), eMax: Math.max(1, o.eSold),
    pAtk: cpPow(pg) + cpSubBonus(o.pSubs, 'pow'), pDef: pg.def + cpSubBonus(o.pSubs, 'def'),
    eAtk: cpPow(eg) + cpSubBonus(o.eSubs, 'pow'), eDef: eg.def + cpSubBonus(o.eSubs, 'def'),
    pInt: Math.max(pg.int, subInt), eInt: Math.max(eg.int, ...o.eSubs.map(s => CPG[s].int)),
    pCards: { adv: n, def: n, fln: n, fir: GT.firCards ? Math.max(n, GT.firCards) : n },
    eCards: { adv: 2, def: 2, fln: 2, fir: 2 },
    round: 0, combo: 0, consecutive: 0, lastCmd: null, advStreak: 0, hurtLast: false,
    scouted: false, busy: false, duelUsed: o.pGen === 'garrison' || o.eGen === 'garrison'
  });
  cb.scout = 1 + Math.floor(cb.pInt / 35) + o.pSubs.filter(s => CPG[s].int >= 70).length;
  cb.readSkill = Math.min(0.45, cb.eInt / 250);
  document.getElementById('cpb-log').innerHTML = '';
  cpCloseCity();
  showScreen('screen-cp-battle');
  const where = CP_CITY[o.target].name;
  cpbLog(o.attack ? `⚔️ ${where} 공격 개시! ${pg.name} vs ${eg.name}` : `🛡️ ${where} 방어전! ${pg.name} vs ${eg.name}`);
  if (o.pSubs.length || o.eSubs.length) cpbLog(`🎖️ 부장 보정 — 아군 전력 ${cpPow(pg)}→${cb.pAtk}, 적 전력 ${cpPow(eg)}→${cb.eAtk}`);
  const ag = ALL_GENERALS.find(x => x.id === o.pGen);
  if (ag) cpbLog(`✨ ${ag.trait}: ${traitTextPlain(ag.traitDesc, ag.name, eg.name)}`);
  cpbNextRound();
}

function cpbLog(msg) {
  const el = document.getElementById('cpb-log');
  const div = document.createElement('div');
  div.innerHTML = msg;
  el.appendChild(div);
  while (el.children.length > 8) el.removeChild(el.firstChild);
  el.scrollTop = el.scrollHeight;
}

function cpbNextRound() {
  const GT = cb.GT;
  if (GT.regenPerRound && cb.round > 0) {
    const heal = Math.min(cb.pMax - cb.pSold, GT.regenPerRound * CP_SCALE);
    if (heal > 0) { cb.pSold += heal; cpbLog(`🌿 기산북벌: 병사 +${heal}`); }
  }
  if (checkAndRefillCards(cb.pCards, -(GT.cardMinus || 0), GT.firCards)) cpbLog('🔄 아군 카드 재정비!');
  if (checkAndRefillCards(cb.eCards, 0)) cpbLog('🔄 적 카드 재정비!');
  // 적 명령 정하기
  const avail = CMDS.filter(c => cb.eCards[c] > 0);
  const choices = avail.slice();
  if (cb.lastCmd && Math.random() < cb.readSkill && cb.eCards[COUNTER_OF[cb.lastCmd]] > 0) {
    choices.push(COUNTER_OF[cb.lastCmd], COUNTER_OF[cb.lastCmd]);
  }
  cb.aiCmd = choices[cpRand(choices.length)];
  // 단서: 지력 차이로 정확도가 달라진다 (부장 지력 포함)
  const acc = cpClamp(0.55 + (cb.pInt - cb.eInt) / 200 + (GT.clueAcc || 0), 0.35, 0.92);
  const real = Math.random() < acc;
  const hint = real ? cb.aiCmd : getRandomOtherCmd(cb.aiCmd);
  cb.clue = { cmd: hint, real, acc };
  cb.scouted = false;
  cb.busy = false;
  cpbRender();
}

function cpbScout() {
  if (cb.busy || cb.scouted) return;
  if (cb.scout <= 0) { showToast('정찰 토큰이 없습니다'); return; }
  cb.scout--; cb.scouted = true;
  cpbLog(cb.clue.real ? '🔍 정찰 결과: 단서가 <b style="color:var(--success)">진짜</b>입니다!' : '🔍 정찰 결과: 단서는 <b style="color:var(--danger)">거짓</b>입니다!');
  cpbRender();
}

function cpbRender() {
  const pg = cpbG(cb.pGen), eg = cpbG(cb.eGen);
  const pColor = cb.pGen === 'garrison' ? '#57534e' : cb.pFac ? cpFacColor(cb.pFac) : '#a8a29e';
  const eColor = cb.eGen === 'garrison' ? '#57534e' : cpFacColor(cb.eFac);
  const side = (g, subs, color, sold, max, train, atk, tag, cls) => `
    <div class="cpb-side ${cls}">
      <div class="cpb-chibi">${chibiSVG({ id: g.id, name: g.name, atk: g.atk, int: g.int, ruler: g.ruler, color }, 64)}
        ${subs.length ? `<div class="cpb-subs">${subs.map(s => `<span title="${CPG[s].name}">${chibiSVG({ id: s, atk: CPG[s].atk, int: CPG[s].int, ruler: CPG[s].ruler, color }, 24)}</span>`).join('')}</div>` : ''}
      </div>
      <div class="cpb-info">
        <span class="gen-tag ${cls === 'me' ? 'p' : 'e'}">${tag}</span>
        <div class="cpb-name">${g.name}${subs.length ? `<small> +${subs.length}</small>` : ''}</div>
        <div class="cpb-stat">⚔️ 전력 <b>${atk}</b>${atk !== cpPow(g) ? '↑' : ''} <small>(무 ${g.atk} · 통 ${g.def} · 지 ${g.int})</small></div>
        <div class="cpb-sold">👥 ${Math.max(0, Math.round(sold))} <small>/ ${max}</small></div>
        <div class="hp-bar-container"><div class="hp-bar" style="width:${Math.max(0, sold / max * 100)}%"></div></div>
        <div class="cpb-stat">🎯 훈련 ${Math.round(train)}</div>
      </div>
    </div>`;
  const facName = cb.eFac ? CP_FACTIONS[cb.eFac].name : '중립';
  document.getElementById('cpb-sides').innerHTML =
    side(pg, cb.pSubs, pColor, cb.pSold, cb.pMax, cb.pTrain, cb.pAtk, cb.attack ? '공격 · 아군' : '수비 · 아군', 'me') +
    side(eg, cb.eSubs, eColor, cb.eSold, cb.eMax, cb.eTrain, cb.eAtk, (cb.attack ? '수비 · ' : '공격 · ') + facName, 'foe');
  const t = cp.cities[cb.target];
  document.getElementById('cpb-round').innerText = `${CP_CITY[cb.target].name} · ${cb.round + 1}/${CP_MAX_ROUNDS}R`;
  document.getElementById('cpb-wall').innerText = `🧱 ${Math.round(t.wall)} (${cb.attack ? '적' : '아군'} 피해 -${Math.round((1 - cpWallMul(t.wall)) * 100)}%)`;
  document.getElementById('cpb-combo').innerText = cb.combo;
  const cards = c => CMDS.map(k => `<span class="pxcount">${pxIconSVG(k, 14)}${c[k]}</span>`).join(' ');
  document.getElementById('cpb-cards').innerHTML =
    `<div><b>내 카드</b> ${cards(cb.pCards)}</div><div><b>적 카드</b> ${cards(cb.eCards)}</div>`;
  const cl = cb.clue;
  let cls = '', mark = `정확도 약 ${Math.round(cl.acc * 100)}%`;
  if (cb.scouted) { cls = cl.real ? 'verified-real' : 'verified-fake'; mark = cl.real ? '✅ 진짜' : '❌ 거짓'; }
  document.getElementById('cpb-clue').innerHTML =
    `<div class="clue-item ${cls}"><span>${clueBadge[cl.cmd]} · ${clueTexts[cl.cmd]}</span><b>${mark}</b></div>`;
  const sb = document.getElementById('cpb-scout');
  sb.innerText = `🔍 정찰 (${cb.scout})`;
  sb.disabled = cb.scouted || cb.scout <= 0;
  const rb = document.getElementById('cpb-retreat');
  rb.style.display = cb.attack ? '' : 'none';
  rb.disabled = cb.busy;
  const db = document.getElementById('cpb-duel');
  db.style.display = cb.duelUsed ? 'none' : '';
  db.disabled = cb.busy;
  CMDS.forEach(k => {
    const b = document.getElementById('cpb-' + k);
    b.querySelector('.cost').innerText = cb.pCards[k];
    b.disabled = cb.busy || cb.pCards[k] <= 0;
  });
}

function cpbChoice(pCmd) {
  if (!cb || cb.busy || cb.pCards[pCmd] <= 0) return;
  cb.busy = true;
  const eCmd = cb.aiCmd;
  cb.pCards[pCmd]--; cb.eCards[eCmd]--;
  cb.consecutive = pCmd === cb.lastCmd ? cb.consecutive + 1 : 1;
  cb.advStreak = pCmd === 'adv' ? cb.advStreak + 1 : 0;
  const res = resolveRound({
    pCmd, eCmd, roundBefore: cb.round, rn: cb.round + 1,
    pAtk: cb.pAtk, eAtk: cb.eAtk, pGenDef: cb.pDef, eGenDef: cb.eDef, eDmgMul: 1,
    combo: cb.combo, consecutive: cb.consecutive, perks: {}, fireScroll: false, shield: 0,
    GT: cb.GT, ET: null, enemyForceAdv: false, hurtLastRound: cb.hurtLast,
    pHpRatio: cb.pSold / cb.pMax, eHpRatio: cb.eSold / cb.eMax, advStreak: cb.advStreak
  });
  const wall = cpWallMul(cp.cities[cb.target].wall);
  const pLoss = Math.round(res.pDmg * CP_SCALE * cpTrainMul(cb.eTrain) * (cb.attack ? 1 : wall));
  const eLoss = Math.round(res.eDmg * CP_SCALE * cpTrainMul(cb.pTrain) * (cb.attack ? wall : 1));
  cb.pSold -= pLoss; cb.eSold -= eLoss;
  cb.combo = res.combo;
  if (res.resetConsecutive) cb.consecutive = 0;
  if (res.advStreakReset) cb.advStreak = 0;
  cb.hurtLast = pLoss > 0;
  cb.lastCmd = pCmd;
  if (res.stealCard) {
    const has = CMDS.filter(c => cb.eCards[c] > 0);
    if (has.length) { cb.eCards[has[cpRand(has.length)]]--; res.notes += ' [적벽화공: 적 카드 1장 강탈]'; }
  }
  cb.round++;
  const titles = {
    win: `${cmdIcons[pCmd]} ${cmdNames[pCmd]} 승리!`, lose: `${cmdIcons[eCmd]} 적의 ${cmdNames[eCmd]}에 패배`,
    clash: '⚖️ 교착', duel_win: '⚔️ 장수 대결 승리!', duel_lose: '⚔️ 장수 대결 패배', draw: '🤝 무승부'
  };
  const title = (titles[res.kind] || '결과') + (res.firstStrike ? ' (낭고지상!)' : '');
  const color = res.winner === 'player' ? 'var(--success)' : res.winner === 'enemy' ? 'var(--danger)' : 'var(--accent)';
  const desc = `적 병사 <b style="color:var(--success)">-${eLoss}</b> · 아군 병사 <b style="color:var(--danger)">-${pLoss}</b>${res.notes ? '<br>' + res.notes : ''}`;
  cpbLog(`${cb.round}R ${cmdIcons[pCmd]} vs ${cmdIcons[eCmd]} — ${title} (적 -${eLoss}, 아군 -${pLoss})${res.notes}`);
  showRoundPopup(`<span style="color:${color}">${title}</span>`, desc, pCmd, eCmd);
  cpbRender();
  if (eLoss > pLoss) cpbHit('foe'); else if (pLoss > eLoss) cpbHit('me');
  setTimeout(cpbAfterRound, 1300);
}

// 피해를 더 크게 입은 쪽 캐릭터가 흔들린다
function cpbHit(side) {
  const el = document.querySelector(`.cpb-side.${side} .cpb-chibi`);
  if (!el) return;
  el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
}

function cpbAfterRound() {
  if (!cb) return;
  if (cb.eSold <= 0 && cb.pSold > 0) cpbEnd('win');
  else if (cb.pSold <= 0) cpbEnd('lose');
  else if (cb.round >= CP_MAX_ROUNDS) cpbEnd(cb.attack ? 'timeout_atk' : 'timeout_def');
  else cpbNextRound();
}

function cpbRetreat() {
  if (!cb || cb.busy || !cb.attack) return;
  cpConfirm('🏳️ 후퇴', '남은 병사의 10%를 잃고 돌아갑니다. 후퇴할까요?', '후퇴', () => {
    cb.pSold = Math.round(cb.pSold * 0.9);
    cpbEnd('retreat');
  });
}

// ---------- 일기토 ----------
// 강공 > 견제 > 방어 > 강공. 적의 자세(단서)를 보고 고른다. 진 쪽 주장은 부상(무력 -20%), 군사 사기 저하.
const DUEL_MOVES = {
  power: { icon: '💥', name: '강공', beats: 'feint' },
  feint: { icon: '🌀', name: '견제', beats: 'guard' },
  guard: { icon: '🛡️', name: '방어', beats: 'power' }
};
const DUEL_TELLS = {
  power: '적장이 무기를 크게 치켜든다',
  feint: '적장의 발놀림이 가볍다',
  guard: '적장이 자세를 낮추고 웅크린다'
};
let cd = null;
function cpbDuel() {
  if (!cb || cb.busy || cb.duelUsed) return;
  cb.duelUsed = true;
  const pg = cpbG(cb.pGen), eg = cpbG(cb.eGen);
  // 적장은 자신 있으면 받아들인다
  const accept = eg.atk >= pg.atk - 4 || Math.random() < 0.35;
  if (!accept) {
    const loss = Math.round(cb.eSold * 0.05);
    cb.eSold -= loss;
    cpbLog(`⚔️ ${eg.name}${josa(eg.name, '가')} 일기토를 피했다! 적 사기 저하, 적 병사 -${loss}`);
    cpbRender();
    return;
  }
  cd = { php: 100, ehp: 100, turn: 0, done: false };
  document.getElementById('cpd-p').innerHTML = chibiSVG({ id: pg.id, atk: pg.atk, int: pg.int, ruler: pg.ruler, color: cb.pFac ? cpFacColor(cb.pFac) : '#a8a29e' }, 72);
  document.getElementById('cpd-e').innerHTML = chibiSVG({ id: eg.id, atk: eg.atk, int: eg.int, ruler: eg.ruler, color: cpFacColor(cb.eFac) }, 72);
  document.getElementById('cpd-pname').innerText = `${pg.name} (무 ${pg.atk})`;
  document.getElementById('cpd-ename').innerText = `${eg.name} (무 ${eg.atk})`;
  document.getElementById('cpd-log').innerHTML = `${pg.name}${josa(pg.name, '와')} ${eg.name}의 일기토!`;
  cpdNext();
  openModal('overlay-cp-duel');
}
function cpdNext() {
  const keys = Object.keys(DUEL_MOVES);
  cd.eMove = keys[cpRand(3)];
  const real = Math.random() < 0.65;
  cd.tell = real ? cd.eMove : keys.filter(k => k !== cd.eMove)[cpRand(2)];
  cpdRender();
}
function cpdRender() {
  document.getElementById('cpd-php').style.width = Math.max(0, cd.php) + '%';
  document.getElementById('cpd-ehp').style.width = Math.max(0, cd.ehp) + '%';
  document.getElementById('cpd-tell').innerText = cd.done ? '' : `👁️ ${DUEL_TELLS[cd.tell]}... (65% 정확)`;
  document.querySelectorAll('.cpd-btn').forEach(b => { b.disabled = cd.done; });
  document.getElementById('cpd-close').style.display = cd.done ? '' : 'none';
}
function cpdMove(m) {
  if (!cd || cd.done) return;
  const pg = cpbG(cb.pGen), eg = cpbG(cb.eGen);
  const e = cd.eMove;
  const dmg = (w, l) => Math.max(10, Math.round(22 + (w.atk - l.atk) * 1.2));
  let line;
  if (m === e) {
    const pd = Math.max(4, Math.round(8 + (eg.atk - pg.atk) * 0.5)), ed = Math.max(4, Math.round(8 + (pg.atk - eg.atk) * 0.5));
    cd.php -= pd; cd.ehp -= ed;
    line = `${DUEL_MOVES[m].icon} 맞부딪힘! 아군 -${pd} · 적 -${ed}`;
  } else if (DUEL_MOVES[m].beats === e) {
    const d = dmg(pg, eg); cd.ehp -= d;
    line = `${DUEL_MOVES[m].icon}${DUEL_MOVES[m].name}${josa(DUEL_MOVES[m].name, '가')} ${DUEL_MOVES[e].icon}${DUEL_MOVES[e].name}${josa(DUEL_MOVES[e].name, '를')} 꺾었다! 적 -${d}`;
  } else {
    const d = dmg(eg, pg); cd.php -= d;
    line = `적의 ${DUEL_MOVES[e].icon}${DUEL_MOVES[e].name}에 ${DUEL_MOVES[m].icon}${DUEL_MOVES[m].name}${josa(DUEL_MOVES[m].name, '가')} 밀렸다! 아군 -${d}`;
  }
  cd.turn++;
  const log = document.getElementById('cpd-log');
  log.innerHTML = line + '<br>' + log.innerHTML;
  if (cd.php <= 0 || cd.ehp <= 0 || cd.turn >= 6) {
    cd.done = true;
    const win = cd.php > cd.ehp;
    const tie = cd.php === cd.ehp;
    if (tie) {
      log.innerHTML = `🤝 승부가 나지 않았다!<br>` + log.innerHTML;
    } else if (win) {
      const loss = Math.round(cb.eSold * 0.15);
      cb.eSold -= loss; cb.eAtk = Math.round(cb.eAtk * 0.8); cb.combo += 2;
      log.innerHTML = `🏆 <b>${pg.name} 승리!</b> 적장 부상(무력 -20%), 적 병사 -${loss}, 콤보 +2<br>` + log.innerHTML;
      cpbLog(`⚔️ 일기토 승리! ${eg.name} 부상, 적 병사 -${loss}`);
      if (cb.pGen && cp.gens[cb.pGen]) cpLoyaltyUp(cb.pGen, 5);
    } else {
      const loss = Math.round(cb.pSold * 0.15);
      cb.pSold -= loss; cb.pAtk = Math.round(cb.pAtk * 0.8);
      log.innerHTML = `💥 <b>${pg.name} 패배...</b> 아군 장수 부상(무력 -20%), 아군 병사 -${loss}<br>` + log.innerHTML;
      cpbLog(`⚔️ 일기토 패배... ${pg.name} 부상, 아군 병사 -${loss}`);
    }
    cpdRender();
    return;
  }
  cpdNext();
}
function cpdClose() {
  closeModal('overlay-cp-duel');
  cd = null;
  cpbRender();
  if (cb && (cb.eSold <= 0 || cb.pSold <= 0)) { cb.busy = true; cpbAfterRound(); }
}

function cpbEnd(result) {
  const b = cb; cb = null;
  const t = cp.cities[b.target];
  const name = CP_CITY[b.target].name;
  const pS = Math.max(0, Math.round(b.pSold)), eS = Math.max(0, Math.round(b.eSold));
  const pTeam = [b.pGen, ...b.pSubs].filter(id => cp.gens[id]);
  let title, lines = [];
  const iFought = pTeam.includes(cp.pid);
  let merit = 0, fame = 0;
  if (b.attack) {
    if (result === 'win') {
      let fac = b.pFac;
      if (b.raise) {
        fac = cpCreateFaction(cp.pid);
        b.pSubs.forEach(id => cpJoin(id, fac, b.target, 80 + cpRand(15)));
      }
      const captured = cpCapture(b.target, fac, b.pGen, b.pSubs, pS, b.pTrain);
      if (b.raise) cpFlash = b.target;
      merit = 60 + captured.length * 10; fame = 8;
      pTeam.forEach(id => cpLoyaltyUp(id, 3));
      title = `🏯 ${name} 점령!`;
      lines.push(`${CPG[b.pGen].name}${josa(CPG[b.pGen].name, '가')} ${name}${josa(name, '를')} 차지했습니다. 남은 병사 ${pS}명이 성에 들어갑니다.`);
      if (captured.length) lines.push(`포로: ${captured.map(id => CPG[id].name).join(', ')} — <b>등용</b> 명령으로 데려올 수 있습니다.`);
      if (b.eFac && !cp.factions[b.eFac].alive) lines.push(`💀 ${CP_FACTIONS[b.eFac].name} 세력을 멸망시켰습니다!`);
      if (b.raise) lines.push(`🚩 <b>${CPG[cp.pid].name}</b>${josa(CPG[cp.pid].name, '가')} 거병에 성공해 새 세력의 군주가 되었습니다!`);
      lines.push('점령 직후라 민심이 낮습니다. 시혜로 달래 주세요.');
      cpSel = b.target;
    } else {
      if (!b.raise && cp.cities[b.from].owner === b.pFac) cp.cities[b.from].soldiers += pS;
      fame = result === 'retreat' ? -1 : 1;
      t.soldiers = eS;
      title = result === 'retreat' ? '🏳️ 후퇴' : result === 'timeout_atk' ? '⏳ 공략 실패' : '💥 패배';
      lines.push(result === 'timeout_atk' ? `${CP_MAX_ROUNDS}라운드 안에 ${name}${josa(name, '를')} 떨어뜨리지 못했습니다.` : `${name} 공격에 실패했습니다.`);
      lines.push(b.raise ? '의병이 흩어졌습니다. 명성을 더 쌓아 다시 도전하세요.' : `살아남은 병사 ${pS}명이 ${CP_CITY[b.from].name}${josa(CP_CITY[b.from].name, '로')} 돌아갑니다.`);
    }
  } else {
    if (result === 'lose') {
      const captured = cpCapture(b.target, b.eFac, b.eGen, b.eSubs, Math.max(100, eS), b.eTrain);
      title = `🔥 ${name} 함락`;
      lines.push(`${CP_FACTIONS[b.eFac].name}에게 ${name}${josa(name, '를')} 빼앗겼습니다.`);
      if (captured.length) lines.push(`사로잡힌 장수: ${captured.map(id => CPG[id].name).join(', ')}`);
    } else {
      t.soldiers = pS;
      pTeam.forEach(id => cpLoyaltyUp(id, 3));
      merit = result === 'win' ? 50 : 35; fame = 5;
      const src = cp.cities[b.from];
      if (src.owner === b.eFac) src.soldiers += eS;
      title = `🛡️ ${name} 방어 성공!`;
      lines.push(result === 'win' ? '적군을 섬멸했습니다!' : `${CP_MAX_ROUNDS}라운드를 버텨 적이 물러갔습니다.`);
    }
  }
  if (iFought) {
    if (merit && cpRole() === 'officer') { lines.push(`⭐ 공적 +${merit}`); cpAddMerit(merit); }
    if (fame) { cpAddFame(fame); lines.push(`📣 명성 ${fame > 0 ? '+' : ''}${fame}`); }
    lines.push(...cp.news.splice(0).filter(n => n.includes('승진') || n.includes('태수')));
  }
  cpSyncRole();
  cpSave();
  cpShowMap();
  cpReport(title, lines, () => {
    if (cpCheckEnding()) return;
    if (!b.attack || b.lead) cpProcessPending();
    else cpCheckPrisoner();
  });
}

function cpExitToHome() {
  cpCloseCity();
  if (cp) cpSave();
  goHome();
}
