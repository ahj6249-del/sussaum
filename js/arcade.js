// =====================================================================
// 아케이드 모드
// ---------------------------------------------------------------------
// 웨이브를 넘기며 강해지는 파밍 모드. 계정 성장(전훈)은 이 모드 전용.
// 한 라운드의 승패·피해 계산은 engine.js 의 resolveRound() 가 한다.
// =====================================================================

let state = {
  wave: 1,
  score: 0,
  gold: 120,
  combo: 0,
  scoutTokens: 3,
  player: {
    hp: 100,
    maxHp: 100,
    atk: 25,
    def: 10,
    cards: { adv: 2, def: 2, fln: 2, fir: 2 },
    activeGeneralId: 'guanyu'
  },
  generals: {
    'guanyu': { level: 1, atk: 42, def: 12 },
    'zhaoyun': { level: 1, atk: 32, def: 15 },
    'zhangfei': { level: 1, atk: 40, def: 10 }
  },
  unlockedGenerals: ['guanyu', 'zhaoyun', 'zhangfei'],
  enemy: {
    name: "장보",
    title: "황건적 선봉장",
    hp: 120,
    maxHp: 120,
    atk: 22,
    def: 8,
    level: 1,
    cards: { adv: 2, def: 2, fln: 2, fir: 2 },
    readSkill: 0.15,
    generalName: "장보",
    generalAtk: 22,
    generalDef: 8,
    generalTrait: "황건적 선봉"
  },
  items: { healKit: 1, shield: 0, fireScroll: 0 },
  upgrades: { atkLevel: 0, defLevel: 0, hpLevel: 0 },
  currentClues: [],
  aiNextCmd: 'adv',
  lastPlayerCmd: null,
  consecutiveCount: 0
};

let selectedStarterId = 'guanyu';

function renderTitleGenerals() {
  let gridEl = document.getElementById('title-gen-grid');
  if (!gridEl) return;
  let starters = ALL_GENERALS.filter(g => g.cost === 0 || (meta.unlocked || []).includes(g.id));
  if (starters.length === 0) starters = ALL_GENERALS.filter(g => g.cost === 0);
  let html = '';
  starters.forEach(g => {
    let isSelected = g.id === selectedStarterId;
    html += `
      <div class="title-gen-card ${isSelected ? 'selected' : ''}" onclick="selectStarterOnTitle('${g.id}')">
        <div class="tgc-chibi">${chibiSVG(g, 44)}</div>
        <div style="font-size: 0.9rem; font-weight: 800;">${g.name}</div>
        <div style="font-size: 0.65rem; color: var(--accent);">${g.type}</div>
        <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 2px;">⚔️ ${g.atk} | 🛡️ ${g.def}</div>
        <div class="tgc-trait">${g.trait}</div>
        <div class="tgc-trait-desc">${traitTextPlain(g.traitDesc, g.name, '적 장수')}</div>
      </div>
    `;
  });
  gridEl.innerHTML = html;
}

function selectStarterOnTitle(genId) {
  selectedStarterId = genId;
  renderTitleGenerals();
}

function startBattleFromTitle() {
  selectStartGeneral(selectedStarterId);
}

function loadHighScore() {
  // 최고 기록은 계정(meta)에 단일 저장한다
  try {
    document.getElementById('high-wave').innerText = meta.bestWave || 1;
    document.getElementById('high-score').innerText = meta.bestScore || 0;
  } catch(e) {}
  renderMetaBox();
  renderTitleGenerals();
}

function saveHighScore() {
  if (state.score > (meta.bestScore || 0)) meta.bestScore = state.score;
  if (state.wave > (meta.bestWave || 1)) meta.bestWave = state.wave;
  saveMeta(meta);
}


function selectStartGeneral(genId) {
  state.wave = 1;
  state.score = 0;
  state.combo = 0;
  state.player.activeGeneralId = genId;
  // 장수 특성: 시작 카드 수량 (여포 카드 감소 / 제갈량 화계 3장)
  let gtStart = GEN_TRAITS[genId] || {};
  let startN = Math.max(1, 2 - (gtStart.cardMinus || 0));
  let startF = gtStart.firCards ? Math.max(startN, gtStart.firCards) : startN;
  state.player.cards = { adv: startN, def: startN, fln: startN, fir: startF };
  state.lastPlayerCmd = null;
  state.consecutiveCount = 0;

  // 계정 성장(영구 강화) 반영
  applyMetaToState();

  state.generals = {};
  state.unlockedGenerals = [];

  // 계정에서 해금한 장수도 함께 출전 가능
  ALL_GENERALS.filter(g => g.cost === 0 || (meta.unlocked || []).includes(g.id)).forEach(g => {
    state.unlockedGenerals.push(g.id);
    let genBonusAtk = metaLv('mGen') * 2;
    let genBonusDef = metaLv('mGen') * 1;
    state.generals[g.id] = { level: 1, atk: g.atk + genBonusAtk, def: g.def + genBonusDef };
  });

  state.items = { healKit: 1, shield: 0, fireScroll: 0 };
  state.upgrades = { atkLevel: 0, defLevel: 0, hpLevel: 0 };
  state.perks = {};
  state.pendingGold = 0;
  state.roundCount = 0;
  state.hurtLastRound = false;
  state.advStreak = 0;
  state.enemyHist = [];

  setupEnemyForWave();
  startNewRound();
  showScreen('screen-battle');
  let activeGen = ALL_GENERALS.find(g => g.id === genId);
  addLog(`전투 개시! 출전 장수 [${activeGen.name}]와 함께 진격합니다.`);
}

// 웨이브에 따른 적 카드 장수 (10웨이브부터 3장, 15웨이브부터 4장)
function enemyCardCount(w) {
  return w >= 15 ? 4 : (w >= 10 ? 3 : 2);
}

function setupEnemyForWave() {
  let w = state.wave;
  let ec = enemyCardCount(w);
  let ecards = { adv: ec, def: ec, fln: ec, fir: ec };
  if (bosses[w]) {
    let b = bosses[w];
    state.enemy = {
      name: b.name, title: b.title, hp: b.hp, maxHp: b.hp, atk: b.atk, def: b.def, level: w, cards: ecards, readSkill: b.readSkill,
      generalName: b.genName, generalAtk: b.genAtk, generalDef: b.genDef, generalTrait: b.trait,
      traitId: (BOSS_TRAITS[w] || {}).id, traitDesc: (BOSS_TRAITS[w] || {}).desc
    };
  } else {
    let info = normalEnemies[(w - 1) % normalEnemies.length];
    // 난이도 곡선: 1~5웨이브는 기존 그대로, 6웨이브부터 가파르게 상승
    let over = Math.max(0, w - 5);
    let hpVal = Math.round(100 + w * 28 + over * 16 + over * over * 1.8);
    let atkVal = 20 + w * 4 + over * 2;
    let defVal = 6 + Math.floor(w * 1.6) + Math.floor(over * 1);
    let readVal = Math.min(0.42, 0.28 + (w - 1) * 0.010);
    let genAtkVal = 20 + Math.floor(w * 4.5) + over * 2;
    let genDefVal = 7 + Math.floor(w * 1.5) + Math.floor(over * 0.8);
    state.enemy = {
      name: `${info[0]} (Lv.${w})`, title: info[1], hp: hpVal, maxHp: hpVal, atk: atkVal, def: defVal, level: w, cards: ecards, readSkill: readVal,
      generalName: info[1].split(" ")[0], generalAtk: genAtkVal, generalDef: genDefVal, generalTrait: info[4],
      traitId: (ENEMY_TRAITS[info[0]] || {}).id, traitDesc: (ENEMY_TRAITS[info[0]] || {}).desc
    };
  }
}


function startNewRound() {
  // 장수 특성: 기산북벌 (라운드마다 체력 회복)
  let gt = GEN_TRAITS[state.player.activeGeneralId] || {};
  if (gt.regenPerRound && state.player.hp > 0) {
    let before = state.player.hp;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + gt.regenPerRound);
    if (state.player.hp > before) addLog(`🌿 기산북벌: 체력 +${state.player.hp - before}`);
  }

  // 4종 모두 0인지 확인 후 리필 (장수 특성 반영)
  let gtR = GEN_TRAITS[state.player.activeGeneralId] || {};
  if (checkAndRefillCards(state.player.cards, perkLevel('cardUp') - (gtR.cardMinus || 0), gtR.firCards)) {
    let rb = Math.max(1, 2 + perkLevel('cardUp') - (gtR.cardMinus || 0));
    addLog(`🔄 카드 재정비! 아군 각 명령 ${rb}장으로 리필되었습니다.`);
  }
  let enemyBonus = enemyCardCount(state.wave) - 2;
  if (checkAndRefillCards(state.enemy.cards, enemyBonus)) {
    addLog(`🔄 적 카드 재정비! 적 각 명령 ${2 + enemyBonus}장으로 리필되었습니다.`);
  } else if (state.enemy.traitId === 'eombaek') {
    // 엄백호(강동 덕왕): 적 카드가 3종만 0이어도 적이 재정비한다
    let eZeros = ['adv','def','fln','fir'].filter(c => state.enemy.cards[c] === 0).length;
    if (eZeros >= 3) {
      let en = 2 + enemyBonus;
      state.enemy.cards = { adv: en, def: en, fln: en, fir: en };
      addLog(`⚓ 강동 덕왕: 적이 병력을 재정비했습니다. (적 각 명령 ${en}장)`);
    }
  }

  // 정찰은 라운드마다 한 번만
  state.scoutedThisRound = false;

  // 적 AI 명령 결정 (수량이 0인 종류는 절대 내지 않음)
  state.aiNextCmd = determineAiCommand();

  // 기척(단서) 생성
  generateCluesForRound();

  updateUI();
}

function determineAiCommand() {
  let available = [];
  ['adv', 'def', 'fln', 'fir'].forEach(c => {
    if (state.enemy.cards[c] > 0) available.push(c);
  });
  if (available.length === 0) {
    let fc = enemyCardCount(state.wave);
    state.enemy.cards = { adv: fc, def: fc, fln: fc, fir: fc };
    available = ['adv', 'def', 'fln', 'fir'];
  }

  let ET2 = state.enemy.traitId;

  // 황건 선봉: 3라운드마다 진격 확정
  if (ET2 === 'jabo' && ((state.roundCount || 0) + 1) % 3 === 0 && state.enemy.cards.adv > 0) {
    state.enemyForceAdv = true;
    return 'adv';
  }
  state.enemyForceAdv = false;
  // 책략 기습: 내가 쓴 명령을 따라함 (상성 카운터로)
  if (ET2 === 'gwaksa' && state.lastPlayerCmd && Math.random() < 0.60) {
    const cnt = { 'adv': 'fir', 'def': 'adv', 'fln': 'def', 'fir': 'fln' };
    let c = cnt[state.lastPlayerCmd];
    if (c && state.enemy.cards[c] > 0) return c;
  }
  // 천하통일(조조): 내 명령 3개를 기억해 카운터
  if (ET2 === 'jojo' && state.enemyHist && state.enemyHist.length >= 3) {
    const cnt2 = { 'adv': 'fir', 'def': 'adv', 'fln': 'def', 'fir': 'fln' };
    let c2 = cnt2[state.enemyHist[0]];
    if (c2 && state.enemy.cards[c2] > 0 && Math.random() < 0.60) {
      state.enemyHist.shift();
      return c2;
    }
  }

  let choices = [...available];
  if (state.lastPlayerCmd && Math.random() < state.enemy.readSkill) {
    const counters = { 'adv': 'fir', 'def': 'adv', 'fln': 'def', 'fir': 'fln' };
    let c = counters[state.lastPlayerCmd];
    if (c && state.enemy.cards[c] > 0) {
      choices.push(c, c);
    }
  }
  return choices[Math.floor(Math.random() * choices.length)];
}

function generateCluesForRound() {
  let gtc = GEN_TRAITS[state.player.activeGeneralId] || {};
  let acc = Math.min(0.95, 0.55 + (state.wave - 1) * 0.04 + (gtc.clueAcc || 0));
  let numClues = state.wave >= 5 ? 2 : 1;
  state.currentClues = [];

  let trueCmd = state.aiNextCmd;

  if (numClues === 1) {
    let isReal = Math.random() < acc;
    let hintedCmd = isReal ? trueCmd : getRandomOtherCmd(trueCmd);
    state.currentClues.push({
      cmd: hintedCmd,
      text: clueTexts[hintedCmd],
      badge: clueBadge[hintedCmd],
      isReal: isReal,
      scouted: false
    });
  } else {
    let realIdx = Math.random() < 0.5 ? 0 : 1;
    for (let i = 0; i < 2; i++) {
      let isReal = (i === realIdx);
      let hintedCmd = isReal ? trueCmd : getRandomOtherCmd(trueCmd);
      if (isReal && Math.random() > acc) {
        isReal = false;
        hintedCmd = getRandomOtherCmd(trueCmd);
      }
      state.currentClues.push({
        cmd: hintedCmd,
        text: clueTexts[hintedCmd],
        badge: clueBadge[hintedCmd],
        isReal: isReal,
        scouted: false
      });
    }
  }
}


function useScout() {
  if (state.scoutedThisRound) {
    addLog('🔍 이번 라운드는 이미 정찰했습니다.');
    return;
  }
  if (state.scoutTokens <= 0) {
    addLog('⚠️ 정찰 토큰이 부족합니다!');
    return;
  }
  state.scoutedThisRound = true;
  state.scoutTokens--;
  state.currentClues.forEach(c => {
    c.scouted = true;
    c.isReal = (c.cmd === state.aiNextCmd);
  });
  updateUI();
  addLog('🔍 간첩 정찰 완료! 첩보의 진위가 파악되었습니다.');
}

function updateUI() {
  document.getElementById('ui-wave').innerText = `${state.wave}웨이브`;
  document.getElementById('ui-gold').innerText = state.gold;
  document.getElementById('ui-scout-tokens').innerText = state.scoutTokens;
  document.getElementById('ui-combo').innerText = state.combo;

  // 상대 카드 현황 및 내 카드 현황 표시
  let pCards = state.player.cards;
  let eCards = state.enemy.cards;

  document.getElementById('ui-player-momentum').innerHTML = `
    <div style="font-size:0.72rem; font-weight:700; margin-bottom:2px;">⚔️ 내 카드 현황</div>
    <div style="display:flex; gap:6px; font-size:0.75rem;">
      ${['adv','def','fln','fir'].map(k => `<span class="pxcount">${pxIconSVG(k, 14)}${pCards[k]}</span>`).join(' ')}
    </div>
  `;
  document.getElementById('ui-enemy-momentum').innerHTML = `
    <div style="font-size:0.72rem; font-weight:700; margin-bottom:2px;">🛡️ 적 카드 현황</div>
    <div style="display:flex; gap:6px; font-size:0.75rem;">
      ${['adv','def','fln','fir'].map(k => `<span class="pxcount">${pxIconSVG(k, 14)}${eCards[k]}</span>`).join(' ')}
    </div>
  `;

  // 체력은 항상 정수로 (소수 누적 방지)
  state.player.hp = Math.round(state.player.hp);
  state.enemy.hp = Math.round(state.enemy.hp);
  state.player.maxHp = Math.round(state.player.maxHp);
  state.enemy.maxHp = Math.round(state.enemy.maxHp);

  // 특성 효과 줄 (체력바 아래)
  let pTraitEl = document.getElementById('player-trait-effect');
  let eTraitEl = document.getElementById('enemy-trait-effect');
  let pGenObj = ALL_GENERALS.find(g => g.id === state.player.activeGeneralId);
  let pName = pGenObj ? pGenObj.name : '내 장수';
  let eName = state.enemy.generalName || '적 장수';
  if (pGenObj) {
    pTraitEl.innerHTML = `<b>${pGenObj.trait}</b> · ${traitText(pGenObj.traitDesc, pName, eName)}`;
  }
  if (state.enemy.traitDesc) {
    eTraitEl.innerHTML = `<b>${state.enemy.generalTrait.split(':')[0]}</b> · ${traitText(state.enemy.traitDesc, pName, eName)}`;
  } else {
    eTraitEl.innerHTML = '';
  }

  // 적 군세
  document.getElementById('enemy-name').innerText = state.enemy.name;
  document.getElementById('enemy-title').innerText = state.enemy.title;
  document.getElementById('enemy-hp-text').innerText = `${Math.round(state.enemy.hp)} / ${Math.round(state.enemy.maxHp)}`;
  let enemyPct = Math.max(0, Math.min(100, (state.enemy.hp / state.enemy.maxHp) * 100));
  let eBar = document.getElementById('enemy-hp-bar');
  eBar.style.width = enemyPct + '%';
  if (enemyPct < 30) eBar.classList.add('low'); else eBar.classList.remove('low');

  document.getElementById('ui-enemy-gen-name').innerText = state.enemy.generalName;
  setMiniChibi('ui-enemy-chibi', arcadeChibiId(state.enemy.generalName), '#7f1d1d');
  document.getElementById('ui-enemy-gen-atk').innerText = state.enemy.generalAtk;
  document.getElementById('ui-enemy-gen-def').innerText = state.enemy.generalDef;
  document.getElementById('ui-enemy-gen-trait').innerText = `특성: ${state.enemy.generalTrait}`;

  let activeGenData = ALL_GENERALS.find(g => g.id === state.player.activeGeneralId);
  let userGenStat = state.generals[state.player.activeGeneralId] || { atk: activeGenData.atk, def: activeGenData.def };
  document.getElementById('ui-player-gen-name').innerText = `${activeGenData.name} (Lv.${userGenStat.level || 1})`;
  setMiniChibi('ui-player-chibi', activeGenData.id, null);
  document.getElementById('ui-player-gen-atk').innerText = userGenStat.atk;
  document.getElementById('ui-player-gen-def').innerText = userGenStat.def;
  document.getElementById('ui-player-gen-trait').innerText = `특성: ${activeGenData.trait.split(':')[0]}`;

  document.getElementById('player-hp-text').innerText = `${Math.round(state.player.hp)} / ${Math.round(state.player.maxHp)}`;
  let playerPct = Math.max(0, Math.min(100, (state.player.hp / state.player.maxHp) * 100));
  let pBar = document.getElementById('player-hp-bar');
  pBar.style.width = playerPct + '%';
  if (playerPct < 30) pBar.classList.add('low'); else pBar.classList.remove('low');

  // 연계 보너스 표시
  let indicator = document.getElementById('combo-bonus-indicator');
  if (state.consecutiveCount >= 2) {
    let bonusPct = state.consecutiveCount >= 3 ? '+50%' : '+30%';
    indicator.innerHTML = `<span style="color:var(--success); font-weight:800;">🔥 연계 ${state.consecutiveCount}연속 — 위력 ${bonusPct}</span>`;
  } else {
    indicator.innerText = `연계 대기중`;
  }

  buildPerkRow();
  buildItemChips();

  // 단서 UI 렌더링
  let clueContainer = document.getElementById('clue-items-container');
  let clueHtml = '';
  state.currentClues.forEach((c, idx) => {
    let statusText = '확인되지 않은 첩보';
    let itemClass = '';
    if (c.scouted) {
      if (c.isReal) {
        statusText = '정찰결과: 진짜 단서 🟢';
        itemClass = 'verified-real';
      } else {
        statusText = '정찰결과: 페이크 🔴';
        itemClass = 'verified-fake';
      }
    }
    clueHtml += `
      <div class="clue-item ${itemClass}">
        <span style="flex-shrink:0; font-size:0.66rem; font-weight:800; color:var(--accent); background:rgba(244,162,97,0.16); border-radius:4px; padding:1px 5px; margin-right:6px; white-space:nowrap;">${c.badge || ''}</span>
        <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">"${c.text}"</span>
        <span style="font-size:0.68rem; font-weight:700; white-space:nowrap; margin-left:6px; flex-shrink:0;">${statusText}</span>
      </div>
    `;
  });
  clueContainer.innerHTML = clueHtml;

  // 정찰 버튼: 이번 라운드에 이미 정찰했거나 토큰이 없으면 비활성화
  let scoutBtn = document.getElementById('btn-scout');
  if (scoutBtn) scoutBtn.disabled = !!state.scoutedThisRound || state.scoutTokens <= 0;

  // 명령 버튼 활성화 여부 (카드 수량 체크 & 소프트락 안전장치)
  ['adv', 'def', 'fln', 'fir'].forEach(cmd => {
    let btn = document.getElementById(`btn-${cmd}`);
    let count = state.player.cards[cmd];
    let descEl = btn.querySelector('.desc');
    let costEl = btn.querySelector('.cost');
    
    if (costEl) costEl.innerText = count;
    if (count <= 0) {
      btn.disabled = true;
      if (descEl) descEl.style.opacity = '0.4';
    } else {
      btn.disabled = false;
      if (descEl) descEl.style.opacity = '1';
    }
  });
}

// 전투 화면 장수 카드 구석의 미니 캐릭터 (바뀔 때만 다시 그린다)
function arcadeChibiId(name) {
  if (typeof CPG !== 'undefined') for (const id in CPG) if (CPG[id].name === name) return id;
  return name || 'enemy';
}
function setMiniChibi(elId, id, color) {
  const el = document.getElementById(elId);
  if (!el || el.dataset.id === id) return;
  el.dataset.id = id;
  const g = (typeof CPG !== 'undefined' && CPG[id]) || ALL_GENERALS.find(x => x.id === id) || { id, name: id };
  el.innerHTML = chibiSVG(Object.assign({}, g, color ? { color } : {}), 40);
}

function addLog(msg) {
  let logContainer = document.getElementById('battle-log');
  let div = document.createElement('div');
  div.innerHTML = msg;
  logContainer.appendChild(div);
  while (logContainer.children.length > 4) {
    logContainer.removeChild(logContainer.firstChild);
  }
  logContainer.scrollTop = logContainer.scrollHeight;
}


function metaCost(u) { return u.cost + Math.floor(metaLv(u.id) * u.cost * 0.5); }

function renderMetaBox() {
  const pEl = document.getElementById('meta-points');
  if (!pEl) return;
  pEl.innerText = meta.points;

  let grid = document.getElementById('meta-grid');
  let html = '';
  META_UPGRADES.forEach(u => {
    let lv = metaLv(u.id);
    let maxed = lv >= u.max;
    let cost = metaCost(u);
    html += `<div class="meta-item ${maxed ? 'maxed' : ''}" ${maxed ? '' : `onclick="buyMeta('${u.id}')"`}>
      <span class="mi-name">${u.icon} ${u.name}</span>
      <span class="mi-lv">${lv}/${u.max}${maxed ? '' : ' · ' + cost}</span>
    </div>`;
  });
  grid.innerHTML = html;

  let unlockedExtra = (meta.unlocked || []).filter(id => {
    let g = ALL_GENERALS.find(x => x.id === id);
    return g && g.cost > 0;
  });
  document.getElementById('meta-hint').innerHTML =
    `해금한 장수 ${unlockedExtra.length}명 · 최고 ${meta.bestWave}웨이브 · ${meta.runs}판<br>` +
    `칸을 누르면 전훈을 써서 영구 강화합니다.`;
}

function buyMeta(id) {
  let u = META_UPGRADES.find(x => x.id === id);
  if (!u) return;
  if (metaLv(id) >= u.max) return;
  let cost = metaCost(u);
  if (meta.points < cost) {
    renderMetaBox();
    return;
  }
  meta.points -= cost;
  meta.upgrades[id] = metaLv(id) + 1;
  saveMeta(meta);
  renderMetaBox();
  if (document.getElementById('overlay-meta').classList.contains('active')) renderMetaShop();
}

function openMetaShop() {
  closeModal('overlay-gameover');
  renderMetaShop();
  openModal('overlay-meta');
}

function closeMetaShop() {
  closeModal('overlay-meta');
  renderMetaBox();
  // 상점을 닫으면 타이틀로 (다음 판 준비)
  loadHighScore();
  renderTitleGenerals();
  showScreen('screen-title');
}

function renderMetaShop() {
  document.getElementById('ms-points').innerText = meta.points;
  let list = document.getElementById('ms-list');
  let html = '';
  META_UPGRADES.forEach(u => {
    let lv = metaLv(u.id);
    let maxed = lv >= u.max;
    let cost = metaCost(u);
    let canBuy = !maxed && meta.points >= cost;
    html += `<div class="meta-shop-row">
      <div>
        <div class="ms-name">${u.icon} ${u.name} <span style="color:var(--accent);">${lv}/${u.max}</span></div>
        <div class="ms-desc">${u.desc}</div>
      </div>
      <button ${canBuy ? '' : 'disabled'} onclick="buyMeta('${u.id}')">${maxed ? '완료' : cost + 'P'}</button>
    </div>`;
  });
  list.innerHTML = html;
}

// 계정 성장 보너스를 새 판 시작에 적용
function applyMetaToState() {
  state.player.maxHp = 100 + metaLv('mHp') * 15;
  state.player.hp = state.player.maxHp;
  state.player.atk = 25 + metaLv('mAtk') * 3;
  state.player.def = 10 + metaLv('mDef') * 2;
  state.gold = 120 + metaLv('mGold') * 25;
  state.scoutTokens = 3 + metaLv('mScout');
}

// 판이 끝났을 때 전훈 적립
function awardMetaPoints(reachedWave) {
  // 웨이브 비례 + 최고 기록 경신 보너스
  let earned = Math.max(1, Math.floor(reachedWave * 0.8));
  if (reachedWave > meta.bestWave) earned += 3;
  meta.points += earned;
  meta.runs = (meta.runs || 0) + 1;
  if (reachedWave > meta.bestWave) meta.bestWave = reachedWave;
  saveMeta(meta);
  return earned;
}


function perkLevel(id) {
  return (state.perks && state.perks[id]) || 0;
}

function offerPerks() {
  // 아직 최대치가 아닌 강화만 후보로
  let pool = PERKS.filter(p => perkLevel(p.id) < p.max);
  let picks = [];
  while (picks.length < 3 && pool.length > 0) {
    let i = Math.floor(Math.random() * pool.length);
    picks.push(pool.splice(i, 1)[0]);
  }
  if (picks.length === 0) {
    // 안전장치: 고를 강화가 없으면 팝업을 건너뛰고 바로 정비 화면으로
    finishWaveWithoutPerk();
    return;
  }
  let box = document.getElementById('perk-choices');
  box.innerHTML = picks.map(p => `
    <button class="perk-card" onclick="choosePerk('${p.id}')">
      <span class="perk-icon">${p.icon}</span>
      <span>
        <div class="perk-name">${p.name}</div>
        <div class="perk-desc">${p.desc}</div>
        <div class="perk-stack">${p.max === Infinity ? `누적 ${perkLevel(p.id)}회` : `${perkLevel(p.id)} / ${p.max} 보유`}</div>
      </span>
    </button>
  `).join('');
  openModal('overlay-perk');
}

// 강화 없이 웨이브 보상만 정산하고 정비 화면으로 (후보 0개일 때)
function finishWaveWithoutPerk() {
  let goldReward = (state.pendingGold || 0) + perkLevel('goldUp') * 40;
  state.pendingGold = 0;
  state.gold += goldReward;
  state.score += state.wave * 350 + goldReward;
  addLog(`💰 웨이브 보상 +${goldReward}G (고를 강화 없음)`);
  buildPerkRow();
  updateUI();
  document.getElementById('shop-wave-title').innerText = `${state.wave}웨이브 돌파! (+${goldReward}G, 정찰 토큰 1 회복)`;
  document.getElementById('shop-gold').innerText = state.gold;
  buildShopUI();
  buildGeneralShopUI();
  showScreen('screen-shop');
  saveHighScore();
}

function choosePerk(id) {
  let p = PERKS.find(x => x.id === id);
  if (!p) return;
  state.perks[id] = perkLevel(id) + 1;

  if (id === 'hpUp') {
    state.player.maxHp += 25;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 25);
  } else if (id === 'hpEnd') {
    state.player.maxHp += 15;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 15);
  } else if (id === 'scoutUp') {
    state.scoutTokens = Math.min(8, state.scoutTokens + 2);
  } else if (id === 'shieldUp') {
    state.items.shield = (state.items.shield || 0) + 1;
  }

  addLog(`✨ 강화 획득: ${p.icon} ${p.name} (${perkLevel(id)}/${p.max})`);

  // 웨이브 보상 골드 지급 (이번에 고른 병참 확충도 포함)
  let goldReward = (state.pendingGold || 0) + perkLevel('goldUp') * 40;
  state.pendingGold = 0;
  state.gold += goldReward;
  state.score += state.wave * 350 + goldReward;
  addLog(`💰 웨이브 보상 +${goldReward}G`);

  closeModal('overlay-perk');
  buildPerkRow();
  updateUI();

  // 정비 화면으로 이어서
  document.getElementById('shop-wave-title').innerText = `${state.wave}웨이브 돌파! (+${goldReward}G, 정찰 토큰 1 회복)`;
  document.getElementById('shop-gold').innerText = state.gold;
  buildShopUI();
  buildGeneralShopUI();
  showScreen('screen-shop');
  saveHighScore();
}

function buildItemChips() {
  let row = document.getElementById('item-chip-row');
  if (!row) return;
  let html = '';
  if (state.items.shield > 0) html += `<span class="item-chip">🛡️ 방패 ${state.items.shield}</span>`;
  if (state.items.fireScroll > 0) html += `<span class="item-chip">🔥 화계서 ${state.items.fireScroll}</span>`;
  if (state.items.healKit > 0) {
    html += `<span class="item-chip" style="cursor:pointer;" onclick="useHealKit()">📿 군량 ${state.items.healKit} · 눌러서 사용</span>`;
  }
  row.innerHTML = html;
}

function useHealKit() {
  if (!state.items.healKit || state.items.healKit <= 0) return;
  if (state.player.hp >= state.player.maxHp) {
    addLog('⚠️ 병력이 이미 가득 찼습니다.');
    return;
  }
  state.items.healKit--;
  let before = state.player.hp;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 60);
  addLog(`📿 군량미 사용! 병력 ${before} → ${state.player.hp}`);
  updateUI();
}

function buildPerkRow() {
  let row = document.getElementById('perk-row');
  if (!row) return;
  let html = '';
  PERKS.forEach(p => {
    let lv = perkLevel(p.id);
    if (lv > 0) html += `<span class="perk-chip">${p.icon} ${p.name} ${lv}</span>`;
  });
  row.innerHTML = html;
}


function playerChoice(pCmd) {
  // 소프트락 방지 안전장치: 카드가 모두 0이면 즉시 리필
  if (state.player.cards.adv === 0 && state.player.cards.def === 0 && state.player.cards.fln === 0 && state.player.cards.fir === 0) {
    let gtS = GEN_TRAITS[state.player.activeGeneralId] || {};
    let bn = Math.max(1, 2 + perkLevel('cardUp') - (gtS.cardMinus || 0));
    let bnF = gtS.firCards ? Math.max(bn, gtS.firCards) : bn;
    state.player.cards = { adv: bn, def: bn, fln: bn, fir: bnF };
    addLog(`🔄 카드 재정비! 아군 각 명령 ${bn}장으로 리필되었습니다.`);
  }

  if (state.player.cards[pCmd] <= 0) {
    addLog('⚠️ 해당 카드가 소진되었습니다! 다른 명령을 선택하세요.');
    return;
  }
  if (state.player.hp <= 0 || state.enemy.hp <= 0) return;
  if (state.roundLocked) return;

  // 카드 수량 감소
  state.player.cards[pCmd]--;

  // 연계 보너스 체크
  if (state.lastPlayerCmd === pCmd) {
    state.consecutiveCount++;
  } else {
    state.consecutiveCount = 1;
  }
  state.lastPlayerCmd = pCmd;
  state.enemyHist = (state.enemyHist || []);
  state.enemyHist.push(pCmd);
  if (state.enemyHist.length > 3) state.enemyHist.shift();

  // 적 카드 소모 (소프트락 방지 체크)
  if (state.enemy.cards.adv === 0 && state.enemy.cards.def === 0 && state.enemy.cards.fln === 0 && state.enemy.cards.fir === 0) {
    let eb = enemyCardCount(state.wave) - 2;
    state.enemy.cards = { adv: 2 + eb, def: 2 + eb, fln: 2 + eb, fir: 2 + eb };
    addLog(`🔄 적 카드 재정비! 적 각 명령 ${2 + eb}장으로 리필되었습니다.`);
  }

  let eCmd = state.aiNextCmd;
  if (state.enemy.cards[eCmd] > 0) {
    state.enemy.cards[eCmd]--;
  } else {
    // 혹시라도 0인 카드를 골랐을 경우 남은 카드 중 고름
    let avail = ['adv', 'def', 'fln', 'fir'].filter(c => state.enemy.cards[c] > 0);
    if (avail.length > 0) {
      eCmd = avail[0];
      state.enemy.cards[eCmd]--;
    }
  }

  let GT = GEN_TRAITS[state.player.activeGeneralId] || {};
  let ET = state.enemy.traitId || null;

  let activeGenData = ALL_GENERALS.find(g => g.id === state.player.activeGeneralId);
  let pGenStat = state.generals[state.player.activeGeneralId] || { atk: activeGenData.atk };

  let roundBefore = state.roundCount || 0;
  state.roundCount = roundBefore + 1;
  let rn = state.roundCount;

  // ===== 적 특성: 라운드 시작 시 개입 =====
  // 사마의(천계 심판): 5라운드마다 내 최대 체력 5% 감소
  if (ET === 'samaui' && rn % 5 === 0) {
    let loss = Math.round(state.player.maxHp * 0.05);
    state.player.hp -= loss;
    addLog(`⚡ 천계 심판: 최대 체력 5% 감소 (-${loss})`);
  }
  // 엄백호(강동 덕왕)는 startNewRound 에서 적 카드에 적용한다

  // 마초(금마초): 진격을 연속으로 쓴 횟수 (다른 명령을 쓰면 0으로)
  state.advStreak = (pCmd === 'adv') ? (state.advStreak || 0) + 1 : 0;

  let pAtkVal = pGenStat.atk + Math.floor(state.player.atk * 0.3);
  let eAtkVal = state.enemy.generalAtk + Math.floor(state.enemy.atk * 0.3);
  // 적 타격 배율: 5웨이브까지 1.0, 이후 웨이브마다 상승 (읽기 대신 타격으로 압박)
  let eDmgMul = 1 + Math.max(0, state.wave - 5) * 0.020;

  // ===== 공용 전투 엔진으로 이번 라운드 결과 계산 =====
  let R = resolveRound({
    pCmd, eCmd, roundBefore, rn,
    pAtk: pAtkVal, eAtk: eAtkVal,
    pGenDef: pGenStat.def, eGenDef: state.enemy.generalDef,
    eDmgMul,
    combo: state.combo, consecutive: state.consecutiveCount,
    perks: {
      atkUp: perkLevel('atkUp'), atkEnd: perkLevel('atkEnd'), sigUp: perkLevel('sigUp'),
      critUp: perkLevel('critUp'), critEnd: perkLevel('critEnd')
    },
    fireScroll: state.items.fireScroll > 0,
    shield: state.items.shield,
    GT, ET,
    enemyForceAdv: !!state.enemyForceAdv,
    hurtLastRound: !!state.hurtLastRound,
    pHpRatio: state.player.hp / state.player.maxHp,
    eHpRatio: state.enemy.hp / state.enemy.maxHp,
    advStreak: state.advStreak
  });

  // ===== 계산 결과를 게임 상태에 반영 =====
  if (R.firstStrike) addLog('🔮 낭고지상: 첫 수를 읽어 상성 우위를 확보했습니다!');
  state.combo = R.combo;
  if (R.resetConsecutive) state.consecutiveCount = 0;
  if (R.advStreakReset) state.advStreak = 0;
  if (R.shieldUsed) state.items.shield--;
  state.player.hp -= R.pDmg + R.reflect;
  state.enemy.hp -= R.eDmg;

  let roundWinner = R.winner;
  let roundTitleNote = R.notes;
  let eDmg = R.eDmg, pDmg = R.pDmg;

  // 주유: 화계 승리 시 적 카드 1장 강탈
  if (R.stealCard) {
    let stealable = CMDS.filter(c => state.enemy.cards[c] > 0);
    if (stealable.length > 0) {
      let pick = stealable[Math.floor(Math.random() * stealable.length)];
      state.enemy.cards[pick]--;
      roundTitleNote += ` [적벽화공: 적 ${cmdNames[pick]} 카드 강탈]`;
    }
  }

  // ===== 결과 문구 =====
  const matchupNames = {
    'adv': '진격 > 버티기',
    'def': '버티기 > 측면',
    'fln': '측면 > 화계',
    'fir': '화계 > 진격'
  };
  const P = cmdNames[pCmd], E = cmdNames[eCmd];
  const pName = activeGenData.name, eName = state.enemy.generalName;
  let roundTitle = '';
  let roundDesc = '';

  if (R.result === 'draw') addLog(`[무승부 발생] 양측 모두 ${P} 선택! 장수 공격력 대결 개시.`);

  switch (R.kind) {
    case 'win': {
      let 연계Msg = state.consecutiveCount >= 2 ? ` (연계 ${state.consecutiveCount}연속 위력증폭!)` : '';
      roundTitle = `⚔️ 나: ${P} / 적: ${E} → 승 (적 -${eDmg})`;
      roundDesc = `[상성 우위] 나의 ${P} vs 적의 ${E} (${matchupNames[pCmd] || '상성 승리'})${연계Msg}<br>장수 <strong style="color:var(--success)">${pName}</strong>의 공세로 적에게 <strong style="color:var(--danger)">-${eDmg}</strong> 피해!`;
      addLog(`[라운드 승리] 나: ${P} / 적: ${E} → 승 (적 -${eDmg})`);
      break;
    }
    case 'lose_shield':
      roundTitle = "🛡️ 철갑 방패 방어!";
      roundDesc = `적의 ${E} 공세를 방패로 완벽히 방어했습니다!`;
      addLog(`[철갑 방어] 적의 공세를 방패로 막아냈습니다.`);
      break;
    case 'lose':
      roundTitle = `💥 나: ${P} / 적: ${E} → 패 (아군 -${pDmg})`;
      roundDesc = `[전술 열패] 나의 ${P} vs 적의 ${E} (${matchupNames[eCmd] || '상성 승리'})<br>적 장수 <strong style="color:var(--danger)">${eName}</strong>의 반격으로 아군 피해 <strong style="color:var(--danger)">-${pDmg}</strong>`;
      addLog(`[라운드 패배] 나: ${P} / 적: ${E} → 패 (아군 -${pDmg})`);
      break;
    case 'clash':
      roundTitle = `🤝 교착 — 나: ${P} / 적: ${E}`;
      roundDesc = `[교착] ${P}과(와) ${E}은(는) 서로 물리지 않습니다.<br>맞부딪힌 충격으로 양측 소모 — 적 <strong style="color:var(--danger)">-${eDmg}</strong> / 아군 <strong style="color:var(--danger)">-${pDmg}</strong>`;
      addLog(`[교착] 나: ${P} / 적: ${E} → 양측 소모 (적 -${eDmg}, 아군 -${pDmg})`);
      break;
    case 'ryeopo_shield':
      roundTitle = "🛡️ 방패 방어!";
      roundDesc = `귀신무쌍의 일기토를 철갑 방패로 막아냈습니다!`;
      addLog(`[방어 성공] 귀신무쌍 일기토를 방패로 막아냄.`);
      break;
    case 'ryeopo':
      roundTitle = "💀 귀신무쌍 — 일기토 패배";
      roundDesc = `여포의 <strong style="color:var(--danger)">귀신무쌍</strong> 앞에서 일기토는 승산이 없습니다.<br>아군 피해 <strong style="color:var(--danger)">-${pDmg}</strong>`;
      addLog(`[귀신무쌍] 일기토 무조건 패배 (아군 -${pDmg})`);
      break;
    case 'duel_win':
      roundTitle = "⚔️ 장수 공격력 대결 승리!";
      roundDesc = `무승부 명령 (${P})<br><strong>장수 공격력 대결 — ${pName} ${pAtkVal} vs ${eName} ${eAtkVal} → 승!</strong><br>적에게 <strong style="color:var(--danger)">-${eDmg}</strong> 타격!`;
      addLog(`[장수 대결 승리] ${pName}(${pAtkVal}) > ${eName}(${eAtkVal}) (적 -${eDmg})`);
      break;
    case 'duel_lose_shield':
      roundTitle = "🛡️ 방패 방어!";
      roundDesc = `장수 대결 패배이나 철갑 방패로 피해를 무효화했습니다!`;
      addLog(`[방어 성공] 장수 대결 열세를 방패로 막아냄.`);
      break;
    case 'duel_lose':
      roundTitle = "⚔️ 장수 공격력 대결 패배...";
      roundDesc = `무승부 명령 (${P})<br><strong>장수 공격력 대결 — ${pName} ${pAtkVal} vs ${eName} ${eAtkVal} → 패</strong><br>아군 피해 <strong style="color:var(--danger)">-${pDmg}</strong>`;
      addLog(`[장수 대결 패배] ${pName}(${pAtkVal}) < ${eName}(${eAtkVal}) (아군 -${pDmg})`);
      break;
    default: // 'draw'
      roundTitle = "🤝 완벽한 무승부";
      roundDesc = `명령도 같고 장수 공격력도 동일 (${pAtkVal} vs ${eAtkVal})!<br>치열한 공방으로 양측 모두 소모 (적 -10, 아군 -10)`;
      addLog(`[진짜 무승부] 공격력 완벽히 일치 (${pAtkVal})`);
  }

  // 다음 라운드용: 이번에 맞았는지 기록 (조운 백은사기)
  state.hurtLastRound = (roundWinner === 'enemy' || roundWinner === 'clash');
  if (roundTitleNote) roundTitle += roundTitleNote;

  // 체력은 항상 정수로 유지 (소수 누적 방지)
  state.player.hp = Math.round(state.player.hp);
  state.enemy.hp = Math.round(state.enemy.hp);

  updateUI();
  roundDesc += `<br><span style="font-size:0.78rem; color:var(--text-dim);">${cmdIcons[pCmd]} ${cmdNames[pCmd]} vs ${cmdIcons[eCmd]} ${cmdNames[eCmd]}</span>`;
  showRoundPopup(roundTitle, roundDesc, pCmd, eCmd);

  // 결과 판정 중에는 명령 버튼을 잠가 연타로 라운드가 겹치지 않게 한다
  state.roundLocked = true;
  setTimeout(() => {
    state.roundLocked = false;
    // 내 병력이 먼저 확인된다: 동시에 쓰러지면 패배 (체력 0 으로 다음 웨이브에 넘어가 멈추는 문제 방지)
    if (state.player.hp <= 0) {
      triggerGameOver();
    } else if (state.enemy.hp <= 0) {
      triggerVictory();
    } else {
      startNewRound();
    }
  }, 900);
}

function showRoundPopup(title, desc, pCmd, eCmd) {
  let overlay = document.getElementById('overlay-round');
  document.getElementById('round-winner-title').innerHTML = title;
  document.getElementById('round-detail-desc').innerHTML = desc;

  document.getElementById('round-p-icon').innerHTML = pxIconSVG(pCmd, 40) || (cmdIcons[pCmd] || '⚔️');
  document.getElementById('round-p-label').innerText = cmdNames[pCmd] || pCmd;
  document.getElementById('round-e-icon').innerHTML = pxIconSVG(eCmd, 40) || (cmdIcons[eCmd] || '🔥');
  document.getElementById('round-e-label').innerText = cmdNames[eCmd] || eCmd;

  openModal('overlay-round');
  setTimeout(() => {
    closeModal('overlay-round');
  }, 1200);
}

function triggerVictory() {
  // 골드는 강화 선택 후에 지급한다 (이번 웨이브에 고른 '병참 확충'도 즉시 반영되도록)
  state.pendingGold = 60 + state.wave * 30 + Math.max(0, state.wave - 5) * 15;
  state.scoutTokens = Math.min(8, state.scoutTokens + 1); // 웨이브 클리어마다 정찰 토큰 1 회복
  offerPerks();
}

function switchShopTab(tabName) {
  document.querySelectorAll('.shop-tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.shop-panel').forEach(panel => panel.classList.remove('active'));
  
  if (tabName === 'stat') {
    document.querySelectorAll('.shop-tab-btn')[0].classList.add('active');
    document.getElementById('panel-stat').classList.add('active');
  } else {
    document.querySelectorAll('.shop-tab-btn')[1].classList.add('active');
    document.getElementById('panel-general').classList.add('active');
  }
}

function buildShopUI() {
  let statList = document.getElementById('stat-upgrades-list');
  let atkCost = 45 + state.upgrades.atkLevel * 30;
  let defCost = 40 + state.upgrades.defLevel * 25;
  let hpCost = 50 + state.upgrades.hpLevel * 35;

  statList.innerHTML = `
    <div class="upgrade-row">
      <div><strong>부대 공격력 증강</strong><br><span style="font-size:0.7rem; color:var(--text-muted);">현재 부대 기본 보정: ${state.player.atk} (Lv.${state.upgrades.atkLevel})</span></div>
      <button class="btn" style="width:auto; padding:8px 12px; font-size:0.8rem;" onclick="buyUpgrade('atk', ${atkCost})">${atkCost}G</button>
    </div>
    <div class="upgrade-row">
      <div><strong>부대 방어력 증강</strong><br><span style="font-size:0.7rem; color:var(--text-muted);">현재 부대 기본 보정: ${state.player.def} (Lv.${state.upgrades.defLevel})</span></div>
      <button class="btn" style="width:auto; padding:8px 12px; font-size:0.8rem;" onclick="buyUpgrade('def', ${defCost})">${defCost}G</button>
    </div>
    <div class="upgrade-row">
      <div><strong>최대 병력(HP) 증원</strong><br><span style="font-size:0.7rem; color:var(--text-muted);">현재 최대 병력: ${state.player.maxHp} (Lv.${state.upgrades.hpLevel})</span></div>
      <button class="btn" style="width:auto; padding:8px 12px; font-size:0.8rem;" onclick="buyUpgrade('hp', ${hpCost})">${hpCost}G</button>
    </div>
  `;

  let itemList = document.getElementById('items-shop-list');
  itemList.innerHTML = `
    <div class="item-card">
      <div><strong>📿 군량미 (전투 중 눌러서 병력 +60)</strong><br><span style="font-size:0.7rem; color:var(--text-muted);">보유: ${state.items.healKit}개</span></div>
      <button class="btn secondary" style="width:auto; padding:8px 12px; font-size:0.8rem;" onclick="buyItem('heal', 45)">45G</button>
    </div>
    <div class="item-card">
      <div><strong>🛡️ 철갑 방패 (적 공격 1회 무효)</strong><br><span style="font-size:0.7rem; color:var(--text-muted);">보유: ${state.items.shield}개${state.wave > 20 ? ` · 21웨이브부터 +5G씩 인상` : ''}</span></div>
      <button class="btn secondary" style="width:auto; padding:8px 12px; font-size:0.8rem;" onclick="buyItem('shield')">${shieldPrice()}G</button>
    </div>
    <div class="item-card">
      <div><strong>🔥 화계 비전서 (화계 전술 위력 +35%)</strong><br><span style="font-size:0.7rem; color:var(--text-muted);">보유: ${state.items.fireScroll}개</span></div>
      <button class="btn secondary" style="width:auto; padding:8px 12px; font-size:0.8rem;" onclick="buyItem('fire', 85)">85G</button>
    </div>
  `;
}

function buildGeneralShopUI() {
  let container = document.getElementById('generals-shop-list');
  let html = '';

  ALL_GENERALS.forEach(g => {
    let isUnlocked = state.unlockedGenerals.includes(g.id);
    let isActive = (state.player.activeGeneralId === g.id);
    let genStat = state.generals[g.id] || { level: 1, atk: g.atk, def: g.def };
    let upgradeCost = 50 * genStat.level;

    html += `
      <div class="general-shop-card ${isUnlocked ? 'owned' : ''}">
        <div style="flex:1; min-width:0;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <strong style="font-size:0.9rem;">${g.name}</strong>
            <span style="font-size:0.65rem; color:var(--accent);">(${g.type})</span>
            ${isActive ? '<span style="font-size:0.6rem; background:var(--success); color:white; padding:1px 5px; border-radius:4px; font-weight:700;">출전중</span>' : ''}
          </div>
          <div style="font-size:0.72rem; color:var(--text-dim); margin-top:2px;">
            ⚔️ 공: <strong>${genStat.atk}</strong> | 🛡️ 방: <strong>${genStat.def}</strong> (Lv.${genStat.level})
          </div>
          <div class="shop-trait-line">
            <strong>${g.trait}</strong> · ${traitText(g.traitDesc, g.name, '적 장수')}
          </div>
        </div>
        <div style="display:flex; flex-direction:column; gap:4px; align-items:flex-end; flex-shrink:0;">
          ${isUnlocked ? `
            ${!isActive ? `<button class="btn secondary" style="width:auto; padding:5px 10px; font-size:0.7rem;" onclick="setActiveGeneral('${g.id}')">출전</button>` : ''}
            <button class="btn" style="width:auto; padding:5px 10px; font-size:0.7rem;" onclick="upgradeGeneral('${g.id}', ${upgradeCost})">강화 (${upgradeCost}G)</button>
          ` : `
            <button class="btn" style="width:auto; padding:6px 12px; font-size:0.75rem;" onclick="recruitGeneral('${g.id}', ${g.cost})">영입 (${g.cost}G)</button>
          `}
        </div>
      </div>
    `;
  });
  container.innerHTML = html;
}

function setActiveGeneral(genId) {
  state.player.activeGeneralId = genId;
  let genObj = ALL_GENERALS.find(g => g.id === genId);
  addLog(`출전 장수가 [${genObj.name}]으로 교체되었습니다.`);
  buildGeneralShopUI();
}

function upgradeGeneral(genId, cost) {
  if (state.gold < cost) {
    addLog('⚠️ 골드가 부족합니다!');
    return;
  }
  state.gold -= cost;
  if (!state.generals[genId]) {
    let base = ALL_GENERALS.find(g => g.id === genId);
    state.generals[genId] = { level: 1, atk: base.atk, def: base.def };
  }
  state.generals[genId].level++;
  state.generals[genId].atk += 6;
  state.generals[genId].def += 3;

  document.getElementById('shop-gold').innerText = state.gold;
  buildGeneralShopUI();
  let genObj = ALL_GENERALS.find(g => g.id === genId);
  addLog(`${genObj.name} 강화 완료! (Lv.${state.generals[genId].level})`);
}

function recruitGeneral(genId, cost) {
  if (state.gold < cost) {
    addLog('⚠️ 골드가 부족합니다!');
    return;
  }
  state.gold -= cost;
  state.unlockedGenerals.push(genId);
  let base = ALL_GENERALS.find(g => g.id === genId);
  state.generals[genId] = {
    level: 1,
    atk: base.atk + metaLv('mGen') * 2,
    def: base.def + metaLv('mGen') * 1
  };

  // 영입한 장수는 계정에도 영구 해금 (죽어도 남는다)
  meta.unlocked = meta.unlocked || [];
  if (!meta.unlocked.includes(genId)) {
    meta.unlocked.push(genId);
    saveMeta(meta);
  }

  document.getElementById('shop-gold').innerText = state.gold;
  buildGeneralShopUI();
  addLog(`명장 [${base.name}]을(를) 휘하에 영입했습니다! (계정에 영구 해금)`);
}

function buyUpgrade(type, cost) {
  if (state.gold < cost) {
    addLog('⚠️ 골드가 부족합니다!');
    return;
  }
  state.gold -= cost;
  if (type === 'atk') {
    state.upgrades.atkLevel++;
    state.player.atk += 6;
  } else if (type === 'def') {
    state.upgrades.defLevel++;
    state.player.def += 4;
  } else if (type === 'hp') {
    state.upgrades.hpLevel++;
    state.player.maxHp += 45;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 45);
  }
  buildShopUI();
  document.getElementById('shop-gold').innerText = state.gold;
}

// 철갑 방패 가격: 21웨이브부터 웨이브마다 5G씩 인상 (21=75, 22=80, …)
function shieldPrice() {
  return 70 + Math.max(0, state.wave - 20) * 5;
}

function buyItem(type, cost) {
  // 방패는 웨이브에 따라 가격이 오르므로 서버(로직) 쪽에서 다시 계산
  if (type === 'shield') cost = shieldPrice();
  if (state.gold < cost) {
    addLog('⚠️ 골드가 부족합니다!');
    return;
  }
  state.gold -= cost;
  if (type === 'heal') {
    // 군량미는 비축해 두고 전투 중에 쓴다
    state.items.healKit++;
  } else if (type === 'shield') {
    state.items.shield++;
  } else if (type === 'fire') {
    state.items.fireScroll++;
  }
  buildShopUI();
  document.getElementById('shop-gold').innerText = state.gold;
}

function nextWaveStart() {
  state.wave++;
  setupEnemyForWave();
  let gtC = GEN_TRAITS[state.player.activeGeneralId] || {};
  let waveCards = Math.max(1, 2 + perkLevel('cardUp') - (gtC.cardMinus || 0));
  let firCards = gtC.firCards ? Math.max(waveCards, gtC.firCards) : waveCards;
  state.player.cards = { adv: waveCards, def: waveCards, fln: waveCards, fir: firCards };
  state.roundCount = 0;
  state.hurtLastRound = false;
  state.advStreak = 0;
  state.enemyHist = [];
  state.player.hp = Math.max(1, state.player.hp);
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + Math.round(state.player.maxHp * (0.3 + perkLevel('healUp') * 0.15)));
  startNewRound();
  addLog(`🔄 새 웨이브! 아군 카드가 각 ${waveCards}장으로 재정비되었습니다.`);
  showScreen('screen-battle');
  addLog(`제 ${state.wave}웨이브 전투 개시! 적 군세 '${state.enemy.name}' 출현!`);
}

function triggerGameOver() {
  // 전훈(최고 기록 경신 보너스 포함)을 먼저 계산한 뒤에 최고 기록을 저장한다
  let earned = awardMetaPoints(state.wave);
  saveHighScore();
  document.getElementById('go-wave').innerText = state.wave;
  document.getElementById('go-score').innerText = state.score;
  document.getElementById('go-earned').innerText = earned;
  document.getElementById('go-total').innerText = meta.points;
  document.getElementById('gameover-desc').innerText = `제${state.wave}웨이브에서 군세가 무너졌습니다. 전훈을 쌓아 더 강해지세요!`;
  openModal('overlay-gameover');
}

function returnToTitle() {
  closeModal('overlay-gameover');
  closeModal('overlay-meta');
  loadHighScore();
  renderMetaBox();
  renderTitleGenerals();
  showScreen('screen-title');
}

