// =====================================================================
// 수싸움 공용 도구
// ---------------------------------------------------------------------
// 모든 모드가 같이 쓰는 것: 화면 전환, 팝업, 장수 특성 문장 만들기,
// 계정 저장(최고 기록·전훈·해금한 장수).
// =====================================================================

// 특성 설명의 {P}=내 장수, {E}=적 장수를 이름+색으로 치환
// 받침 유무로 조사를 고른다 (동탁이 / 여포가)
function josa(word, pair) {
  const last = (word || '').charCodeAt((word || '').length - 1);
  const hasJong = (last - 0xAC00) % 28 !== 0;
  const map = {
    '가이': hasJong ? '이' : '가',
    '는은': hasJong ? '은' : '는',
    '를을': hasJong ? '을' : '를',
    '와과': hasJong ? '과' : '와',
    '로으': hasJong ? '으로' : '로'
  };
  for (const k in map) if (k.includes(pair[0])) return map[k];
  return pair;
}
function fillTrait(desc, playerName, enemyName, wrap) {
  if (!desc) return '';
  const P = playerName || '내 장수';
  const E = enemyName || '적 장수';
  // {P}{조사} / {E}{조사} 먼저 처리
  let out = desc.replace(/\{([PE])\}([가는를은을이와과])/g, (m, who, j) => {
    const nm = who === 'P' ? P : E;
    return wrap(nm, who) + josa(nm, j);
  });
  out = out.replace(/\{([PE])\}/g, (m, who) => wrap(who === 'P' ? P : E, who));
  return out;
}
function traitText(desc, playerName, enemyName) {
  return fillTrait(desc, playerName, enemyName,
    (nm, who) => `<b style="color:${who === 'P' ? '#4fd1c5' : '#ff8b96'}">${nm}</b>`);
}
function traitTextPlain(desc, playerName, enemyName) {
  return fillTrait(desc, playerName, enemyName, (nm) => nm);
}

function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
}

function openModal(id) {
  let el = document.getElementById(id);
  if (!el) return;
  el.style.display = 'flex';
  el.style.opacity = '1';
  el.style.visibility = 'visible';
  el.style.pointerEvents = 'auto';
  el.classList.add('active');
}

function closeModal(id) {
  let el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('active');
  el.style.opacity = '0';
  el.style.visibility = 'hidden';
  el.style.pointerEvents = 'none';
  el.style.display = 'none';
}

// ===== 계정 성장(영구 강화): 죽어도 남는다 =====
const META_KEY = 'sussaum_meta_v1';

function loadMeta() {
  let base = { points: 0, upgrades: {}, unlocked: [], bestWave: 1, bestScore: 0, runs: 0 };
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      return Object.assign(base, d);
    }
  } catch(e) {}
  return base;
}

function saveMeta(m) {
  try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch(e) {}
}

let meta = loadMeta();

function metaLv(id) { return (meta.upgrades && meta.upgrades[id]) || 0; }
