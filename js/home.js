// =====================================================================
// 메인 화면 (모드 선택) + 장수 도감
// ---------------------------------------------------------------------
// 천하통일 / 아케이드 / 대전(PvP) 중 하나를 고르는 첫 화면.
// 아직 만들지 않은 모드는 '준비 중'으로 표시한다.
// =====================================================================

// 모드 목록: ready 를 true 로 바꾸고 open 함수를 연결하면 메인 화면에 열린다
const MODES = [
  { id: 'campaign', icon: '🏯', name: '천하통일', desc: '내정으로 나라를 키우고 성을 빼앗아 천하를 통일', ready: true, open: openCampaign },
  { id: 'arcade',   icon: '🎲', name: '아케이드', desc: '웨이브를 넘기며 강해지는 파밍 모드', ready: true, open: openArcade },
  { id: 'pvp',      icon: '🤝', name: '대전',     desc: '친구와 1:1 심리전, 서로 속고 속이는 수싸움', ready: false }
];

// 모든 모드가 같이 쓰는 '해금한 장수' 목록 (기본 장수 + 아케이드에서 영입한 장수)
function isGeneralUnlocked(g) {
  return g.cost === 0 || (meta.unlocked || []).includes(g.id);
}

function renderHome() {
  const box = document.getElementById('home-modes');
  box.innerHTML = MODES.map(m => `
    <button class="mode-card ${m.ready ? '' : 'soon'}" onclick="selectMode('${m.id}')">
      <span class="mode-icon">${m.icon}</span>
      <span class="mode-text">
        <span class="mode-name">${m.name}${m.ready ? '' : ' <span class="soon-tag">준비 중</span>'}</span>
        <span class="mode-desc">${m.desc}</span>
      </span>
      <span class="mode-arrow">${m.ready ? '›' : ''}</span>
    </button>
  `).join('');

  // 해금한 장수들이 메인 화면에서 통통 뛰어다닌다
  const parade = document.getElementById('home-parade');
  if (parade) {
    const ids = ALL_GENERALS.filter(isGeneralUnlocked).map(g => g.id).concat(['caocao', 'liubei', 'sunce']).slice(0, 7);
    parade.innerHTML = ids.map((id, i) => {
      const g = ALL_GENERALS.find(x => x.id === id) || (typeof CPG !== 'undefined' && CPG[id]) || { id };
      return `<span class="parade-unit" style="animation-delay:${i * 0.13}s">${chibiSVG(Object.assign({ ruler: ['caocao', 'liubei', 'sunce'].includes(id) }, g), 52)}</span>`;
    }).join('');
  }

  const total = ALL_GENERALS.length;
  const have = ALL_GENERALS.filter(isGeneralUnlocked).length;
  document.getElementById('home-codex-count').innerText = `${have}/${total}`;
  document.getElementById('home-record').innerText =
    `아케이드 최고 ${meta.bestWave || 1}웨이브 · ${meta.runs || 0}판`;
}

function selectMode(id) {
  const m = MODES.find(x => x.id === id);
  if (!m) return;
  if (!m.ready) {
    showToast(`${m.icon} ${m.name} 모드는 준비 중입니다. 곧 열립니다!`);
    return;
  }
  m.open();
}

function goHome() {
  renderHome();
  showScreen('screen-home');
}

function openArcade() {
  loadHighScore();
  showScreen('screen-title');
}

// ===== 장수 도감 =====
function openCodex() {
  const list = document.getElementById('codex-list');
  list.innerHTML = ALL_GENERALS.map(g => {
    const open = isGeneralUnlocked(g);
    if (!open) {
      return `<div class="codex-card locked">
        <div class="codex-head"><strong>❔ ???</strong><span class="codex-type">미해금</span></div>
        <div class="codex-hint">아케이드 정비 화면에서 ${g.cost}G로 영입하거나, 천하통일에서 등용하면 영구 해금됩니다</div>
      </div>`;
    }
    return `<div class="codex-card codex-open">
      ${chibiSVG(g, 56)}
      <div style="flex:1; min-width:0;">
        <div class="codex-head"><strong>${g.name}</strong><span class="codex-type">${g.type}</span></div>
        <div class="codex-stats">⚔️ 공 ${g.atk} · 🛡️ 방 ${g.def}</div>
        <div class="codex-trait"><b>${g.trait}</b> · ${traitText(g.traitDesc, g.name, '적 장수')}</div>
      </div>
    </div>`;
  }).join('');
  document.getElementById('codex-count').innerText =
    `${ALL_GENERALS.filter(isGeneralUnlocked).length} / ${ALL_GENERALS.length} 해금`;
  openModal('overlay-codex');
}

// 화면 아래에 잠깐 떴다 사라지는 안내 문구
let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.innerText = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

window.onload = function() {
  goHome();
};
