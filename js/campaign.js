// =====================================================================
// 천하통일 모드
// ---------------------------------------------------------------------
// 한 달 = 한 턴. 내 성마다 장수 한 명이 한 가지 일을 한다.
//   내정: 상업·농업 개발, 성벽 보수, 징병, 훈련, 등용, 이동
//   출진: 이웃한 성을 공격 → 수싸움 전투(engine.js 의 resolveRound)
// 턴을 끝내면 다른 세력(AI)이 움직이고, 내 성을 치면 방어전을 직접 지휘한다.
// 모든 성을 차지하면 천하통일.
// =====================================================================

const CP_SAVE_KEY = 'sussaum_campaign_v1';
const CP_SCALE = 12;          // 전투 피해 1 = 병사 12명
const CP_MAX_ROUNDS = 20;     // 이 라운드까지 못 끝내면 공격측이 물러난다
const CP_GRACE_MONTHS = 3;    // 처음 몇 달은 AI 가 내 성을 치지 않는다

// ---------- 고정 정보 (데이터 파일에서 만든다) ----------
const CPG = {};       // 장수 능력치
const CP_CITY = {};   // 성 이름·좌표
const CP_ADJ = {};    // 이웃 성
(function buildCampaignStatic() {
  const rulers = {};
  for (const k in CP_FACTIONS) rulers[CP_FACTIONS[k].ruler] = k;
  CP_GENERALS_RAW.forEach(r => {
    const [id, name, fac, city, atk, def, intel] = r;
    const ag = ALL_GENERALS.find(g => g.id === id);
    CPG[id] = {
      id, name,
      atk: ag ? ag.atk : atk,
      def: ag ? ag.def : def,
      int: ag ? (CP_INT_OF[id] || 60) : intel,
      ruler: !!rulers[id],
      startFaction: fac, startCity: city
    };
  });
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

function cpNewGame(playerFac) {
  const s = {
    v: 1, year: 195, month: 1, player: playerFac,
    factions: {}, cities: {}, gens: {}, pending: [], news: [], over: false
  };
  for (const k in CP_FACTIONS) s.factions[k] = { gold: CP_FACTIONS[k].gold, food: CP_FACTIONS[k].food, alive: true };
  CP_CITIES_RAW.forEach(r => {
    s.cities[r[0]] = { owner: r[4], soldiers: r[5], train: r[4] ? 50 : 35, commerce: r[6], farm: r[7], wall: r[8], base: r[5] };
  });
  for (const id in CPG) {
    const g = CPG[id];
    s.gens[id] = { faction: g.startFaction, city: g.startCity, prisoner: false, acted: false };
  }
  return s;
}

function cpSave() { try { localStorage.setItem(CP_SAVE_KEY, JSON.stringify(cp)); } catch (e) {} }
function cpLoad() {
  try { const raw = localStorage.getItem(CP_SAVE_KEY); if (raw) return JSON.parse(raw); } catch (e) {}
  return null;
}
function cpClearSave() { try { localStorage.removeItem(CP_SAVE_KEY); } catch (e) {} }

// ---------- 작은 도우미 ----------
const cpRand = n => Math.floor(Math.random() * n);
const cpShuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = cpRand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cpTrainMul = t => 0.6 + (t / 100) * 0.8;
const cpWallMul = w => 1 - Math.min(w, 1000) / 2500;
function cpFacName(f) { return f ? CP_FACTIONS[f].name : '중립'; }
function cpFacColor(f) { return f ? CP_FACTIONS[f].color : '#4b5563'; }
function cpGenColor(id) { const g = cp.gens[id]; return g && g.faction ? cpFacColor(g.faction) : '#78716c'; }
function cpChibi(id, size) {
  const g = CPG[id] || CP_GARRISON;
  return chibiSVG({ id: g.id, name: g.name, atk: g.atk, int: g.int, ruler: g.ruler, color: id === 'garrison' ? '#57534e' : cpGenColor(id) }, size);
}
function cpCitiesOf(f) { return Object.keys(cp.cities).filter(c => cp.cities[c].owner === f); }
function cpGensIn(city, f) {
  return Object.keys(cp.gens).filter(id => { const g = cp.gens[id]; return g.city === city && g.faction === f && !g.prisoner; });
}
function cpFreeIn(city) {
  return Object.keys(cp.gens).filter(id => { const g = cp.gens[id]; return g.city === city && (g.prisoner || !g.faction); });
}
function cpBest(ids, key) { return ids.slice().sort((a, b) => CPG[b][key] - CPG[a][key])[0]; }
function cpFmt(n) { return n >= 10000 ? (n / 10000).toFixed(1) + '만' : String(Math.round(n)); }
function cpNews(msg) { cp.news.push(msg); }
function cpStrength(city) {
  const c = cp.cities[city];
  const gs = cpGensIn(city, c.owner);
  const atk = gs.length ? CPG[cpBest(gs, 'atk')].atk : CP_GARRISON.atk;
  return c.soldiers * cpTrainMul(c.train) / cpWallMul(c.wall) + atk * 40;
}

// =====================================================================
// 로비 (세력 선택 / 이어하기)
// =====================================================================
function openCampaign() {
  const save = cpLoad();
  const cont = document.getElementById('cp-continue');
  if (save && !save.over) {
    cont.style.display = '';
    cont.innerHTML = `▶ 이어하기 <span style="font-size:0.75rem;opacity:0.8">(${CP_FACTIONS[save.player].name} · ${save.year}년 ${save.month}월)</span>`;
  } else {
    cont.style.display = 'none';
  }
  const list = document.getElementById('cp-faction-list');
  list.innerHTML = Object.keys(CP_FACTIONS).map(k => {
    const f = CP_FACTIONS[k];
    const cities = CP_CITIES_RAW.filter(r => r[4] === k).length;
    const gens = CP_GENERALS_RAW.filter(r => r[2] === k).length;
    const diff = cities >= 4 ? ['쉬움', '#2a9d8f'] : cities >= 2 ? ['보통', '#f4a261'] : ['어려움', '#e63946'];
    return `<button class="cp-fac-card" style="border-left-color:${f.color}" onclick="cpStartNew('${k}')">
      <span class="cp-fac-chibi">${chibiSVG({ id: f.ruler, ruler: true, color: f.color }, 52)}</span>
      <span class="cp-fac-text">
        <span class="cp-fac-name" style="color:${f.color}">${f.name} <span class="cp-diff" style="background:${diff[1]}">${diff[0]}</span></span>
        <span class="cp-fac-desc">${f.desc}</span>
        <span class="cp-fac-meta">🏯 성 ${cities} · 👤 장수 ${gens} · 💰 ${f.gold}</span>
      </span>
    </button>`;
  }).join('');
  showScreen('screen-cp-lobby');
}

function cpStartNew(fac) {
  const save = cpLoad();
  if (save && !save.over && !confirm('진행 중인 천하통일 기록이 지워집니다. 새로 시작할까요?')) return;
  cp = cpNewGame(fac);
  cpSel = cpCitiesOf(fac)[0];
  cpSave();
  cpShowMap();
  cpReport('🏯 천하통일 시작', [
    `${cp.year}년 ${cp.month}월, <b style="color:${cpFacColor(fac)}">${CP_FACTIONS[fac].name}</b> 세력으로 천하통일에 나섭니다.`,
    '내 성을 눌러 장수에게 일을 맡기세요. 장수 한 명은 한 달에 한 가지 일만 할 수 있습니다.',
    '이웃 성을 <b>출진</b>으로 공격하면 수싸움 전투가 벌어집니다.',
    `처음 ${CP_GRACE_MONTHS}개월은 다른 세력이 내 성을 공격하지 않습니다.`
  ]);
}

function cpContinue() {
  cp = cpLoad();
  if (!cp) return;
  cpSel = cpCitiesOf(cp.player)[0] || null;
  cpShowMap();
  if (cp.pending && cp.pending.length) cpProcessPending();
}

// =====================================================================
// 지도 화면
// =====================================================================
function cpShowMap() {
  showScreen('screen-cp-map');
  cpRenderMap();
}

function cpRenderMap() {
  const f = cp.factions[cp.player];
  document.getElementById('cp-date').innerText = `${cp.year}년 ${cp.month}월`;
  document.getElementById('cp-gold').innerText = Math.round(f.gold);
  document.getElementById('cp-food').innerText = cpFmt(f.food);
  const mine = cpCitiesOf(cp.player).length;
  document.getElementById('cp-citycount').innerText = `${mine}/${CP_CITIES_RAW.length}`;
  const fb = document.getElementById('cp-facbadge');
  fb.innerText = CP_FACTIONS[cp.player].name;
  fb.style.color = cpFacColor(cp.player);

  let svg = '';
  CP_ROADS.forEach(([a, b]) => {
    const A = CP_CITY[a], B = CP_CITY[b];
    svg += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="cp-road"/>`;
  });
  // 고른 성의 이웃은 길을 밝게
  if (cpSel) CP_ADJ[cpSel].forEach(n => {
    const A = CP_CITY[cpSel], B = CP_CITY[n];
    svg += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="cp-road hl"/>`;
  });
  for (const id in CP_CITY) {
    const C = CP_CITY[id], st = cp.cities[id];
    const col = cpFacColor(st.owner);
    const mineCity = st.owner === cp.player;
    const sel = id === cpSel;
    const idle = mineCity && cpGensIn(id, cp.player).some(g => !cp.gens[g].acted);
    svg += `<g class="cp-city" onclick="cpSelectCity('${id}')">
      ${sel ? `<circle cx="${C.x}" cy="${C.y}" r="13" class="cp-sel-ring"/>` : ''}
      <circle cx="${C.x}" cy="${C.y}" r="${mineCity ? 8.5 : 7.5}" fill="${col}" stroke="${mineCity ? '#fff' : 'rgba(0,0,0,0.6)'}" stroke-width="${mineCity ? 2 : 1}"/>
      ${idle ? `<circle cx="${C.x + 7}" cy="${C.y - 7}" r="3" fill="#facc15" stroke="#000" stroke-width="0.6"/>` : ''}
      <text x="${C.x}" y="${C.y + 18}" class="cp-city-label${mineCity ? ' mine' : ''}">${C.name}</text>
    </g>`;
  }
  document.getElementById('cp-map-svg').innerHTML = svg;
  cpRenderPanel();
}

function cpSelectCity(id) {
  cpSel = id;
  cpRenderMap();
}

function cpGenRow(id, opts) {
  const g = CPG[id], st = cp.gens[id];
  const tags = [];
  if (g.ruler) tags.push('<span class="cp-tag ruler">군주</span>');
  if (st && st.prisoner) tags.push('<span class="cp-tag pris">포로</span>');
  else if (st && !st.faction) tags.push('<span class="cp-tag free">재야</span>');
  if (st && st.acted && st.faction === cp.player) tags.push('<span class="cp-tag done">완료</span>');
  return `<div class="cp-gen-row${opts && opts.dim ? ' dim' : ''}">
    <span class="cp-gen-chibi">${cpChibi(id, 34)}</span>
    <span class="cp-gen-name">${g.name} ${tags.join('')}</span>
    <span class="cp-gen-stats">무 <b>${g.atk}</b> · 통 <b>${g.def}</b> · 지 <b>${g.int}</b></span>
  </div>`;
}

function cpRenderPanel() {
  const box = document.getElementById('cp-panel');
  if (!cpSel) { box.innerHTML = '<div class="cp-hint">성을 눌러 보세요</div>'; return; }
  const c = cp.cities[cpSel], C = CP_CITY[cpSel];
  const mine = c.owner === cp.player;
  const gens = c.owner ? cpGensIn(cpSel, c.owner) : [];
  const free = cpFreeIn(cpSel);
  let html = `<div class="cp-city-head">
      <span class="cp-city-title">${C.name}</span>
      <span class="cp-owner" style="background:${cpFacColor(c.owner)}">${cpFacName(c.owner)}</span>
      <span class="cp-neigh">이웃: ${CP_ADJ[cpSel].map(n => `<span style="color:${cpFacColor(cp.cities[n].owner)}" onclick="cpSelectCity('${n}')">${CP_CITY[n].name}</span>`).join(' ')}</span>
    </div>
    <div class="cp-city-stats">
      <span>👥 병사 <b>${cpFmt(c.soldiers)}</b></span>
      <span>🎯 훈련 <b>${Math.round(c.train)}</b></span>
      <span>🧱 성벽 <b>${Math.round(c.wall)}</b></span>
      <span>💰 상업 <b>${Math.round(c.commerce)}</b></span>
      <span>🌾 농업 <b>${Math.round(c.farm)}</b></span>
    </div>`;

  if (mine) {
    const idle = gens.filter(g => !cp.gens[g].acted).length;
    const cmds = [
      ['commerce', '💰 상업', '50G'], ['farm', '🌾 농업', '50G'], ['wall', '🧱 성벽', '50G'],
      ['draft', '👥 징병', '100G'], ['train', '🎯 훈련', ''], ['recruit', '🤝 등용', '30G'],
      ['move', '🚚 이동', ''], ['attack', '⚔️ 출진', '']
    ];
    html += `<div class="cp-cmd-title">명령 <span>(쉬는 장수 ${idle}/${gens.length})</span></div>
      <div class="cp-cmd-grid">${cmds.map(([k, label, cost]) =>
        `<button class="cp-cmd${k === 'attack' ? ' atk' : ''}" ${idle ? '' : 'disabled'} onclick="cpCommand('${k}')">${label}${cost ? `<small>${cost}</small>` : ''}</button>`).join('')}</div>`;
  }
  if (gens.length) html += `<div class="cp-sub">장수 ${gens.length}명</div>` + gens.map(id => cpGenRow(id, { dim: mine && cp.gens[id].acted })).join('');
  else if (c.owner) html += `<div class="cp-sub">장수 없음 (수비대장이 지킴)</div>`;
  if (free.length) html += `<div class="cp-sub">재야·포로 ${free.length}명</div>` + free.map(id => cpGenRow(id)).join('');
  box.innerHTML = html;
}

// =====================================================================
// 고르기 팝업 (장수·목표·병력)
// =====================================================================
let cpPickFns = [];
function cpPicker(title, sub, items) {
  cpPickFns = items.map(it => it.fn);
  document.getElementById('cp-pick-title').innerHTML = title;
  document.getElementById('cp-pick-sub').innerHTML = sub || '';
  document.getElementById('cp-pick-list').innerHTML = items.length
    ? items.map((it, i) => `<button class="cp-pick-item" ${it.disabled ? 'disabled' : ''} onclick="cpPick(${i})">${it.html}</button>`).join('')
    : '<div class="cp-hint">고를 수 있는 것이 없습니다</div>';
  openModal('overlay-cp-pick');
}
function cpPick(i) {
  closeModal('overlay-cp-pick');
  const fn = cpPickFns[i];
  if (fn) fn();
}

function cpReport(title, lines, then) {
  document.getElementById('cp-report-title').innerHTML = title;
  document.getElementById('cp-report-body').innerHTML = lines.map(l => `<div class="cp-report-line">${l}</div>`).join('');
  cpReportThen = then || null;
  openModal('overlay-cp-report');
}
let cpReportThen = null;
function cpReportClose() {
  closeModal('overlay-cp-report');
  const t = cpReportThen; cpReportThen = null;
  if (t) t();
}

// 쉬는 장수 고르기 → fn(장수id)
function cpPickGeneral(title, statKey, statLabel, fn) {
  const ids = cpGensIn(cpSel, cp.player).filter(id => !cp.gens[id].acted)
    .sort((a, b) => CPG[b][statKey] - CPG[a][statKey]);
  cpPicker(title, `${statLabel}이 높을수록 효과가 큽니다`, ids.map(id => ({
    html: `${cpChibi(id, 36)}<span class="cp-pi-main">${CPG[id].name}</span><span class="cp-pi-side">${statLabel} <b>${CPG[id][statKey]}</b></span>`,
    fn: () => fn(id)
  })));
}

function cpSpend(gold) {
  const f = cp.factions[cp.player];
  if (f.gold < gold) { showToast(`💰 금이 부족합니다 (${gold}G 필요)`); return false; }
  f.gold -= gold;
  return true;
}

function cpDone(id, msg) {
  cp.gens[id].acted = true;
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
  train:    id => Math.round(5 + CPG[id].def * 0.4)
};
function cpApplyDev(kind, id, city) {
  const c = cp.cities[city];
  const v = CP_DEV[kind](id);
  if (kind === 'draft') {
    c.train = (c.train * c.soldiers + 30 * v) / (c.soldiers + v);
    c.soldiers += v;
  } else if (kind === 'train') {
    c.train = Math.min(100, c.train + v);
  } else {
    c[kind] = Math.min(999, c[kind] + v);
  }
  return v;
}
function cpRecruitChance(rid, tid) {
  const free = !cp.gens[tid].prisoner;
  let ch = 0.35 + (CPG[rid].int - CPG[tid].int) / 250 + (free ? 0.15 : 0);
  if (CPG[tid].ruler) ch -= 0.25;
  return Math.max(0.08, Math.min(0.9, ch));
}
function cpJoin(tid, fac, city) {
  const g = cp.gens[tid];
  g.faction = fac; g.prisoner = false; g.city = city; g.acted = true;
  // 아케이드 장수를 등용하면 도감에도 해금된다
  if (fac === cp.player) {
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
  } else if (kind === 'draft') {
    cpPickGeneral('징병 (100G)', 'def', '통솔', id => {
      if (!cpSpend(100)) return;
      const v = cpApplyDev('draft', id, cpSel);
      cpDone(id, `${CPG[id].name}: 병사 +${v} (훈련도는 조금 떨어집니다)`);
    });
  } else if (kind === 'train') {
    if (c.train >= 100) { showToast('훈련도가 이미 최대입니다'); return; }
    cpPickGeneral('훈련', 'def', '통솔', id => {
      const v = cpApplyDev('train', id, cpSel);
      cpDone(id, `${CPG[id].name}: 훈련도 +${v}`);
    });
  } else if (kind === 'recruit') {
    const targets = cpFreeIn(cpSel);
    if (!targets.length) { showToast('이 성에는 재야 장수나 포로가 없습니다'); return; }
    cpPicker('등용할 장수 (30G)', '지력이 높은 장수가 설득하면 성공률이 오릅니다. 재야는 포로보다 쉽습니다', targets.map(tid => ({
      html: `${cpChibi(tid, 36)}<span class="cp-pi-main">${CPG[tid].name} ${cp.gens[tid].prisoner ? '<span class="cp-tag pris">포로</span>' : '<span class="cp-tag free">재야</span>'}</span><span class="cp-pi-side">무 ${CPG[tid].atk} · 통 ${CPG[tid].def} · 지 ${CPG[tid].int}</span>`,
      fn: () => cpPickGeneral(`${CPG[tid].name} 등용`, 'int', '지력', rid => {
        if (!cpSpend(30)) return;
        if (Math.random() < cpRecruitChance(rid, tid)) {
          const unlocked = cpJoin(tid, cp.player, cpSel);
          cpDone(rid);
          cpReport('🤝 등용 성공', [`${CPG[tid].name}${josa(CPG[tid].name, '가')} 우리 세력에 합류했습니다!`,
            unlocked ? `📖 <b>${CPG[tid].name}</b> 장수 도감 해금! 아케이드에서도 출전할 수 있습니다.` : '이번 달에는 쉬고 다음 달부터 일할 수 있습니다.']);
        } else {
          cpDone(rid, `${CPG[tid].name} 등용 실패... (성공률 ${Math.round(cpRecruitChance(rid, tid) * 100)}%)`);
        }
      })
    })));
  } else if (kind === 'move') {
    const dests = CP_ADJ[cpSel].filter(n => cp.cities[n].owner === cp.player);
    if (!dests.length) { showToast('이웃한 내 성이 없습니다'); return; }
    cpPickGeneral('이동할 장수', 'atk', '무력', id => {
      cpPicker(`${CPG[id].name} 이동할 곳`, '', dests.map(d => ({
        html: `<span class="cp-pi-main">🏯 ${CP_CITY[d].name}</span><span class="cp-pi-side">병사 ${cpFmt(cp.cities[d].soldiers)}</span>`,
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
    });
  } else if (kind === 'attack') {
    const targets = CP_ADJ[cpSel].filter(n => cp.cities[n].owner !== cp.player);
    if (!targets.length) { showToast('공격할 수 있는 이웃 성이 없습니다'); return; }
    if (c.soldiers < 500) { showToast('병사가 500명 이상 있어야 출진할 수 있습니다'); return; }
    cpPickGeneral('출진할 장수', 'atk', '무력', id => {
      cpPicker('공격할 성', '병사·훈련·성벽을 보고 고르세요', targets.map(t => {
        const tc = cp.cities[t];
        const tg = tc.owner ? cpGensIn(t, tc.owner) : [];
        const def = tg.length ? CPG[cpBest(tg, 'atk')].name : '수비대장';
        return {
          html: `<span class="cp-pi-main"><span class="cp-dot" style="background:${cpFacColor(tc.owner)}"></span>${CP_CITY[t].name} <small>${cpFacName(tc.owner)}</small></span>
            <span class="cp-pi-side">👥 ${cpFmt(tc.soldiers)} · 🎯 ${Math.round(tc.train)} · 🧱 ${Math.round(tc.wall)} · 🛡️ ${def}</span>`,
          fn: () => cpPickAmount('출진할 병사 수', c.soldiers, false, amt => cpStartAttack(id, cpSel, t, amt))
        };
      }));
    });
  }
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

// =====================================================================
// 턴 진행
// =====================================================================
function cpEndTurn() {
  const idle = cpCitiesOf(cp.player).reduce((n, c) => n + cpGensIn(c, cp.player).filter(g => !cp.gens[g].acted).length, 0);
  if (idle > 0 && !confirm(`아직 일하지 않은 장수가 ${idle}명 있습니다. 턴을 끝낼까요?`)) return;
  cp.news = [];
  cp.pending = [];
  const order = cpShuffle(Object.keys(CP_FACTIONS).filter(f => f !== cp.player && cp.factions[f].alive));
  order.forEach(f => cpAiTurn(f));
  cpSave();
  cpProcessPending();
}

// 내 성을 노린 공격을 차례로 방어전으로 처리
function cpProcessPending() {
  if (!cp.pending.length) { cpFinishMonth(); return; }
  const atk = cp.pending.shift();
  const t = cp.cities[atk.target];
  const g = cp.gens[atk.gen];
  if (!cp.factions[atk.fac].alive || !g || g.faction !== atk.fac) {
    if (cp.cities[atk.from].owner === atk.fac) cp.cities[atk.from].soldiers += atk.soldiers;
    cpProcessPending(); return;
  }
  if (t.owner === atk.fac) {
    t.soldiers += atk.soldiers;
    cp.gens[atk.gen].city = atk.target;
    cpProcessPending();
    return;
  }
  if (t.owner !== cp.player) {
    // 그 사이 주인이 바뀐 성 → 자동 전투
    cpAutoAttack(atk.fac, atk.gen, atk.from, atk.target, atk.soldiers, true);
    cpProcessPending();
    return;
  }
  if (t.soldiers <= 0) {
    cpCapture(atk.target, atk.fac, atk.gen, atk.soldiers, atk.train);
    cpNews(`🔥 병사가 없던 ${CP_CITY[atk.target].name}${josa(CP_CITY[atk.target].name, '를')} ${CP_FACTIONS[atk.fac].name}에게 빼앗겼습니다.`);
    cpProcessPending(); return;
  }
  cpSave();
  cpReport(`🚨 ${CP_CITY[atk.target].name} 방어전!`, [
    `<span style="color:${cpFacColor(atk.fac)}">${CP_FACTIONS[atk.fac].name}</span>군 <b>${CPG[atk.gen].name}</b>${josa(CPG[atk.gen].name, '가')} 병사 ${atk.soldiers}명을 이끌고 ${CP_CITY[atk.from].name}에서 쳐들어왔습니다!`,
    '성벽이 높을수록 우리 병사의 피해가 줄어듭니다.'
  ], () => cpStartDefense(atk));
}

function cpFinishMonth() {
  // 수입과 군량
  for (const f in cp.factions) {
    if (!cp.factions[f].alive) continue;
    const fs = cp.factions[f];
    let gold = 0, food = 0, eat = 0;
    cpCitiesOf(f).forEach(id => {
      const c = cp.cities[id];
      gold += c.commerce * 0.2;
      food += c.farm * 0.5;
      eat += c.soldiers * 0.02;
    });
    fs.gold += Math.round(gold);
    fs.food += Math.round(food - eat);
    if (fs.food < 0) {
      fs.food = 0;
      cpCitiesOf(f).forEach(id => { cp.cities[id].soldiers = Math.round(cp.cities[id].soldiers * 0.9); });
      if (f === cp.player) cpNews('🌾 군량이 바닥나 병사 10%가 탈영했습니다!');
    }
  }
  // 중립 성은 조금씩 병사를 모은다
  for (const id in cp.cities) {
    const c = cp.cities[id];
    if (!c.owner && c.soldiers < c.base) c.soldiers = Math.min(c.base, c.soldiers + 60);
  }
  for (const id in cp.gens) cp.gens[id].acted = false;
  cp.month++;
  if (cp.month > 12) { cp.month = 1; cp.year++; }

  const mine = cpCitiesOf(cp.player).length;
  if (mine === 0) {
    cp.over = true; cpSave();
    cpReport('💀 멸망', [`${CP_FACTIONS[cp.player].name} 세력이 모든 성을 잃었습니다.`, `${cp.year}년 ${cp.month}월, 천하통일의 꿈이 끝났습니다.`], () => goHome());
    return;
  }
  if (mine === CP_CITIES_RAW.length) {
    cp.over = true; cpSave();
    cpReport('👑 천하통일!', [`${cp.year}년 ${cp.month}월, <b style="color:${cpFacColor(cp.player)}">${CP_FACTIONS[cp.player].name}</b>${josa(CP_FACTIONS[cp.player].name, '가')} 천하를 통일했습니다!`], () => goHome());
    return;
  }
  cpSave();
  if (cpSel && !cp.cities[cpSel]) cpSel = null;
  cpShowMap();
  const f = cp.factions[cp.player];
  const lines = cp.news.length ? cp.news.slice(-12) : ['조용한 한 달이었습니다.'];
  cpReport(`📜 ${cp.year}년 ${cp.month}월`, [...lines, `<span style="color:var(--text-muted)">금 ${Math.round(f.gold)} · 군량 ${cpFmt(f.food)}</span>`]);
}

// =====================================================================
// AI 세력
// =====================================================================
function cpAiTurn(f) {
  const fs = cp.factions[f];
  let attacks = 0;
  const maxAttacks = 1 + (cpCitiesOf(f).length >= 6 ? 1 : 0);
  cpShuffle(cpCitiesOf(f)).forEach(city => {
    const c = cp.cities[city];
    if (c.owner !== f) return; // 이번 턴에 빼앗긴 성
    const gens = cpShuffle(cpGensIn(city, f));
    const front = CP_ADJ[city].filter(n => cp.cities[n].owner !== f);
    let attacked = false;
    gens.forEach(gid => {
      if (cp.gens[gid].city !== city) return;
      // 1) 등용
      const free = cpFreeIn(city);
      if (free.length && fs.gold >= 30 && Math.random() < 0.5) {
        fs.gold -= 30;
        const tid = free[0];
        if (Math.random() < cpRecruitChance(gid, tid)) {
          cpJoin(tid, f, city);
          if (CPG[tid].atk >= 38 || CPG[tid].int >= 85) cpNews(`🤝 ${CP_FACTIONS[f].name}${josa(CP_FACTIONS[f].name, '가')} ${CPG[tid].name}${josa(CPG[tid].name, '를')} 등용했습니다.`);
        }
        return;
      }
      // 2) 출진
      if (front.length && !attacked && attacks < maxAttacks && c.soldiers >= 2500 && Math.random() < 0.6) {
        const targets = front.filter(t => cp.cities[t].owner !== cp.player || cpMonthIndex() > CP_GRACE_MONTHS);
        const my = c.soldiers * 0.75 * cpTrainMul(c.train) + CPG[gid].atk * 40;
        let best = null, bestScore = 0;
        targets.forEach(t => {
          const sc = my / cpStrength(t);
          if (sc > 1.3 && sc > bestScore) { best = t; bestScore = sc; }
        });
        if (best) {
          const amt = Math.floor(c.soldiers * 0.75);
          const gen = cpBest(cpGensIn(city, f), 'atk');
          attacked = true; attacks++;
          if (cp.cities[best].owner === cp.player) {
            c.soldiers -= amt;
            cp.pending.push({ fac: f, gen, from: city, target: best, soldiers: amt, train: c.train });
          } else {
            cpAutoAttack(f, gen, city, best, amt);
          }
          return;
        }
      }
      // 3) 징병
      if (fs.gold >= 100 && (c.soldiers < (front.length ? 6000 : 2500)) && fs.food > c.soldiers * 0.3) {
        fs.gold -= 100; cpApplyDev('draft', gid, city); return;
      }
      // 4) 훈련
      if (c.train < 70) { cpApplyDev('train', gid, city); return; }
      // 5) 개발
      if (fs.gold >= 50) {
        const kinds = ['commerce', 'farm', 'wall'].filter(k => c[k] < 999);
        if (kinds.length) {
          const k = kinds.sort((a, b) => c[a] - c[b])[0];
          fs.gold -= 50; cpApplyDev(k, gid, city);
        }
      }
    });
    // 후방 성은 병력을 전방으로 보낸다
    if (!front.length && c.soldiers > 2500 && c.owner === f) {
      const nexts = CP_ADJ[city].filter(n => cp.cities[n].owner === f);
      const frontN = nexts.filter(n => CP_ADJ[n].some(m => cp.cities[m].owner !== f));
      const dest = (frontN.length ? frontN : nexts)[0];
      if (dest) {
        const amt = c.soldiers - 1500;
        cp.cities[dest].soldiers += amt; c.soldiers -= amt;
        const gs = cpGensIn(city, f);
        if (gs.length > 1) cp.gens[cpBest(gs, 'atk')].city = dest;
      }
    }
  });
}
function cpMonthIndex() { return (cp.year - 195) * 12 + cp.month; }

// AI 끼리 (또는 중립 성) 자동 전투
function cpAutoAttack(f, gid, from, target, amt, detached) {
  const t = cp.cities[target];
  const src = cp.cities[from];
  if (!detached && src.owner === f) {
    if (src.soldiers >= amt) src.soldiers -= amt; else { amt = src.soldiers; src.soldiers = 0; }
  }
  const defGens = t.owner ? cpGensIn(target, t.owner) : [];
  const dg = defGens.length ? CPG[cpBest(defGens, 'atk')] : CP_GARRISON;
  const ag = CPG[gid];
  let a = amt, d = t.soldiers;
  for (let r = 0; r < CP_MAX_ROUNDS && a > 0 && d > 0; r++) {
    const res = resolveRound({
      pCmd: CMDS[cpRand(4)], eCmd: CMDS[cpRand(4)], roundBefore: r, rn: r + 1,
      pAtk: ag.atk, eAtk: dg.atk, pGenDef: ag.def, eGenDef: dg.def, eDmgMul: 1,
      combo: 0, consecutive: 1, perks: {}, shield: 0, GT: {}, ET: null,
      pHpRatio: a / amt, eHpRatio: d / Math.max(1, t.soldiers), advStreak: 0
    });
    a -= Math.round(res.pDmg * CP_SCALE * cpTrainMul(t.train));
    d -= Math.round(res.eDmg * CP_SCALE * cpTrainMul(src.train) * cpWallMul(t.wall));
  }
  a = Math.max(0, a); d = Math.max(0, d);
  const oldOwner = t.owner;
  if (d <= 0 && a > 0) {
    cpCapture(target, f, gid, a, src.train);
    cpNews(`⚔️ <span style="color:${cpFacColor(f)}">${CP_FACTIONS[f].name}</span>${josa(CP_FACTIONS[f].name, '가')} ${oldOwner ? `<span style="color:${cpFacColor(oldOwner)}">${CP_FACTIONS[oldOwner].name}</span>의 ` : ''}${CP_CITY[target].name}${josa(CP_CITY[target].name, '를')} 빼앗았습니다.`);
  } else {
    t.soldiers = d;
    if (src.owner === f) src.soldiers += a;
    if (oldOwner) cpNews(`🛡️ ${CP_FACTIONS[oldOwner].name}${josa(CP_FACTIONS[oldOwner].name, '가')} ${CP_CITY[target].name}에서 ${CP_FACTIONS[f].name}의 공격을 막아냈습니다.`);
  }
}

// 성 점령 처리
function cpCapture(target, f, gid, soldiers, train) {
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
  t.soldiers = soldiers;
  t.train = train;
  t.wall = Math.round(t.wall * 0.8);
  cp.gens[gid].city = target;
  // 성을 모두 잃은 세력은 멸망
  if (old && cpCitiesOf(old).length === 0) {
    cp.factions[old].alive = false;
    Object.keys(cp.gens).forEach(id => { if (cp.gens[id].faction === old) cp.gens[id].faction = null; });
    if (old !== cp.player) cpNews(`💀 <span style="color:${cpFacColor(old)}">${CP_FACTIONS[old].name}</span> 세력이 멸망했습니다!`);
  }
  return captured;
}

// =====================================================================
// 수싸움 전투 (공격 / 방어)
// =====================================================================
function cpStartAttack(gid, from, target, amt) {
  const t = cp.cities[target];
  cp.cities[from].soldiers -= amt;
  cp.gens[gid].acted = true;
  const defGens = t.owner ? cpGensIn(target, t.owner) : [];
  cpBeginBattle({
    attack: true, from, target, pGen: gid,
    eGen: defGens.length ? cpBest(defGens, 'atk') : 'garrison',
    pSold: amt, eSold: t.soldiers, pTrain: cp.cities[from].train, eTrain: t.train,
    eFac: t.owner
  });
}

function cpStartDefense(atk) {
  const t = cp.cities[atk.target];
  const mine = cpGensIn(atk.target, cp.player);
  cpBeginBattle({
    attack: false, from: atk.from, target: atk.target,
    pGen: mine.length ? cpBest(mine, 'atk') : 'garrison', eGen: atk.gen,
    pSold: t.soldiers, eSold: atk.soldiers, pTrain: t.train, eTrain: atk.train,
    eFac: atk.fac
  });
}

function cpBeginBattle(o) {
  const GT = GEN_TRAITS[o.pGen] || {};
  const n = Math.max(1, 2 - (GT.cardMinus || 0));
  const pg = CPG[o.pGen] || CP_GARRISON, eg = CPG[o.eGen] || CP_GARRISON;
  cb = Object.assign(o, {
    GT, pMax: Math.max(1, o.pSold), eMax: Math.max(1, o.eSold),
    pCards: { adv: n, def: n, fln: n, fir: GT.firCards ? Math.max(n, GT.firCards) : n },
    eCards: { adv: 2, def: 2, fln: 2, fir: 2 },
    round: 0, combo: 0, consecutive: 0, lastCmd: null, advStreak: 0, hurtLast: false,
    scout: 1 + Math.floor(pg.int / 35), scouted: false, busy: false,
    readSkill: Math.min(0.45, eg.int / 250)
  });
  document.getElementById('cpb-log').innerHTML = '';
  showScreen('screen-cp-battle');
  const where = CP_CITY[o.target].name;
  cpbLog(o.attack ? `⚔️ ${where} 공격 개시! ${pg.name} vs ${eg.name}` : `🛡️ ${where} 방어전! ${pg.name} vs ${eg.name}`);
  if (GT && GEN_TRAITS[o.pGen]) {
    const ag = ALL_GENERALS.find(x => x.id === o.pGen);
    if (ag) cpbLog(`✨ ${ag.trait}: ${traitTextPlain(ag.traitDesc, ag.name, eg.name)}`);
  }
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
  // 단서: 지력 차이로 정확도가 달라진다
  const pg = CPG[cb.pGen] || CP_GARRISON, eg = CPG[cb.eGen] || CP_GARRISON;
  const acc = Math.max(0.35, Math.min(0.92, 0.55 + (pg.int - eg.int) / 200 + (GT.clueAcc || 0)));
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
  const pg = CPG[cb.pGen] || CP_GARRISON, eg = CPG[cb.eGen] || CP_GARRISON;
  const pColor = cb.pGen === 'garrison' ? '#57534e' : cpFacColor(cp.player);
  const eColor = cb.eGen === 'garrison' ? '#57534e' : cpFacColor(cb.eFac);
  const side = (gid, g, color, sold, max, train, tag, cls) => `
    <div class="cpb-side ${cls}">
      <div class="cpb-chibi">${chibiSVG({ id: g.id, name: g.name, atk: g.atk, int: g.int, ruler: g.ruler, color }, 64)}</div>
      <div class="cpb-info">
        <span class="gen-tag ${cls === 'me' ? 'p' : 'e'}">${tag}</span>
        <div class="cpb-name">${g.name}</div>
        <div class="cpb-stat">무 ${g.atk} · 통 ${g.def} · 지 ${g.int}</div>
        <div class="cpb-sold">👥 ${Math.max(0, Math.round(sold))} <small>/ ${max}</small></div>
        <div class="hp-bar-container"><div class="hp-bar" style="width:${Math.max(0, sold / max * 100)}%"></div></div>
        <div class="cpb-stat">🎯 훈련 ${Math.round(train)}</div>
      </div>
    </div>`;
  const facName = cb.eFac ? CP_FACTIONS[cb.eFac].name : '중립';
  document.getElementById('cpb-sides').innerHTML =
    side(cb.pGen, pg, pColor, cb.pSold, cb.pMax, cb.pTrain, cb.attack ? '공격 · 아군' : '수비 · 아군', 'me') +
    side(cb.eGen, eg, eColor, cb.eSold, cb.eMax, cb.eTrain, (cb.attack ? '수비 · ' : '공격 · ') + facName, 'foe');
  const t = cp.cities[cb.target];
  document.getElementById('cpb-round').innerText = `${CP_CITY[cb.target].name} · ${cb.round + 1}/${CP_MAX_ROUNDS}라운드`;
  document.getElementById('cpb-wall').innerText = `🧱 성벽 ${Math.round(t.wall)} (${cb.attack ? '적' : '아군'} 피해 -${Math.round((1 - cpWallMul(t.wall)) * 100)}%)`;
  document.getElementById('cpb-combo').innerText = cb.combo;
  const cards = c => CMDS.map(k => `<span>${cmdIcons[k]}${c[k]}</span>`).join(' ');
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
  document.getElementById('cpb-retreat').style.display = cb.attack ? '' : 'none';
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
  const pg = CPG[cb.pGen] || CP_GARRISON, eg = CPG[cb.eGen] || CP_GARRISON;
  const res = resolveRound({
    pCmd, eCmd, roundBefore: cb.round, rn: cb.round + 1,
    pAtk: pg.atk, eAtk: eg.atk, pGenDef: pg.def, eGenDef: eg.def, eDmgMul: 1,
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
    clash: '⚖️ 교착', duel_win: '⚔️ 일기토 승리!', duel_lose: '⚔️ 일기토 패배', draw: '🤝 무승부'
  };
  const title = (titles[res.kind] || '결과') + (res.firstStrike ? ' (낭고지상!)' : '');
  const color = res.winner === 'player' ? 'var(--success)' : res.winner === 'enemy' ? 'var(--danger)' : 'var(--accent)';
  const desc = `적 병사 <b style="color:var(--success)">-${eLoss}</b> · 아군 병사 <b style="color:var(--danger)">-${pLoss}</b>${res.notes ? '<br>' + res.notes : ''}`;
  cpbLog(`${cb.round}R ${cmdIcons[pCmd]} vs ${cmdIcons[eCmd]} — ${title} (적 -${eLoss}, 아군 -${pLoss})${res.notes}`);
  showRoundPopup(`<span style="color:${color}">${title}</span>`, desc, pCmd, eCmd);
  cpbRender();
  setTimeout(() => {
    if (cb.eSold <= 0 && cb.pSold > 0) cpbEnd('win');
    else if (cb.pSold <= 0) cpbEnd('lose');
    else if (cb.round >= CP_MAX_ROUNDS) cpbEnd(cb.attack ? 'timeout_atk' : 'timeout_def');
    else cpbNextRound();
  }, 1300);
}

function cpbRetreat() {
  if (!cb || cb.busy || !cb.attack) return;
  if (!confirm('후퇴할까요? 남은 병사의 10%를 잃고 돌아갑니다.')) return;
  cb.pSold = Math.round(cb.pSold * 0.9);
  cpbEnd('retreat');
}

function cpbEnd(result) {
  const b = cb; cb = null;
  const t = cp.cities[b.target];
  const name = CP_CITY[b.target].name;
  const pS = Math.max(0, Math.round(b.pSold)), eS = Math.max(0, Math.round(b.eSold));
  let title, lines = [];
  if (b.attack) {
    if (result === 'win') {
      const captured = cpCapture(b.target, cp.player, b.pGen, pS, b.pTrain);
      title = `🏯 ${name} 점령!`;
      lines.push(`${CPG[b.pGen].name}${josa(CPG[b.pGen].name, '가')} ${name}${josa(name, '를')} 차지했습니다. 남은 병사 ${pS}명이 성에 들어갑니다.`);
      if (captured.length) lines.push(`포로: ${captured.map(id => CPG[id].name).join(', ')} — <b>등용</b> 명령으로 데려올 수 있습니다.`);
      if (b.eFac && !cp.factions[b.eFac].alive) lines.push(`💀 ${CP_FACTIONS[b.eFac].name} 세력을 멸망시켰습니다!`);
      cpSel = b.target;
    } else {
      cp.cities[b.from].soldiers += pS;
      t.soldiers = eS;
      title = result === 'retreat' ? '🏳️ 후퇴' : result === 'timeout_atk' ? '⏳ 공략 실패' : '💥 패배';
      lines.push(result === 'timeout_atk' ? `${CP_MAX_ROUNDS}라운드 안에 ${name}${josa(name, '를')} 떨어뜨리지 못했습니다.` : `${name} 공격에 실패했습니다.`);
      lines.push(`살아남은 병사 ${pS}명이 ${CP_CITY[b.from].name}${josa(CP_CITY[b.from].name, '로')} 돌아갑니다.`);
    }
  } else {
    if (result === 'lose') {
      const captured = cpCapture(b.target, b.eFac, b.eGen, Math.max(100, eS), b.eTrain);
      title = `🔥 ${name} 함락`;
      lines.push(`${CP_FACTIONS[b.eFac].name}에게 ${name}${josa(name, '를')} 빼앗겼습니다.`);
      if (captured.length) lines.push(`사로잡힌 장수: ${captured.map(id => CPG[id].name).join(', ')}`);
    } else {
      t.soldiers = pS;
      const src = cp.cities[b.from];
      if (src.owner === b.eFac) src.soldiers += eS;
      title = `🛡️ ${name} 방어 성공!`;
      lines.push(result === 'win' ? '적군을 섬멸했습니다!' : `${CP_MAX_ROUNDS}라운드를 버텨 적이 물러갔습니다.`);
    }
  }
  cpSave();
  cpShowMap();
  cpReport(title, lines, () => {
    if (cpCitiesOf(cp.player).length === CP_CITIES_RAW.length || cpCitiesOf(cp.player).length === 0) { cpFinishMonth(); return; }
    // 방어전 중이었으면 남은 공격을 이어서 처리
    if (!b.attack) cpProcessPending();
  });
}

function cpExitToHome() {
  if (cp) cpSave();
  goHome();
}
