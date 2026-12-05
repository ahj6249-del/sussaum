// =====================================================================
// 귀여운 도트(픽셀아트) 장수 캐릭터 그리기
// ---------------------------------------------------------------------
// 이미지 파일 없이 24×24 칸 도트로 장수 얼굴·옷·무기를 찍고, SVG 로 내보낸다.
// 칸을 다 찍은 뒤 바깥에 진한 외곽선을 자동으로 둘러 도트 느낌을 낸다.
// 유명 장수는 CHIBI_LOOKS 에 생김새를 직접 정해 두고,
// 나머지는 능력치(무력·지력)와 이름으로 자동으로 생김새를 만든다.
//
// 사용법: chibiSVG({ id, name, atk, int, color }, 크기px)
// =====================================================================

// 생김새 항목
//  skin  : 피부색          hair : 머리색
//  hat   : helmet(투구) feather(꿩깃 투구) scholar(윤건) crown(관) bandana(두건) topknot(상투) none
//  hatColor : 투구 장식/두건 색
//  beard : long(긴 수염) bushy(덥수룩) short(염소수염) none
//  beardColor : 수염 색
//  weapon: glaive(언월도) spear(창) snake(사모) halberd(화극) sword(검) twin(쌍검) fan(부채) bow(활) axe(도끼) none
//  eyes  : normal happy fierce calm
//  robe  : true 면 갑옷 대신 도포
//  extra : eyepatch(안대)
const CHIBI_LOOKS = {
  guanyu:    { skin: '#d9604a', hat: 'bandana', hatColor: '#2e7d32', beard: 'long', weapon: 'glaive', eyes: 'calm', color: '#2e7d32' },
  zhangfei:  { skin: '#e8b48c', hat: 'bandana', hatColor: '#1f2937', beard: 'bushy', weapon: 'snake', eyes: 'fierce', color: '#374151' },
  zhaoyun:   { hat: 'helmet', hatColor: '#ffffff', weapon: 'spear', eyes: 'happy', color: '#cbd5e1' },
  lvbu:      { hat: 'feather', hatColor: '#d4a017', weapon: 'halberd', eyes: 'fierce', color: '#b91c1c' },
  zhugeliang:{ hat: 'scholar', hatColor: '#1e3a3a', beard: 'short', weapon: 'fan', eyes: 'calm', robe: true, color: '#e2e8f0' },
  simayi:    { hat: 'scholar', hatColor: '#111827', beard: 'short', weapon: 'none', eyes: 'calm', robe: true, color: '#5b21b6' },
  huangzhong:{ hair: '#e5e7eb', hat: 'helmet', hatColor: '#b45309', beard: 'long', beardColor: '#f3f4f6', weapon: 'bow', eyes: 'happy', color: '#b45309' },
  machao:    { hat: 'helmet', hatColor: '#f8fafc', weapon: 'spear', eyes: 'fierce', color: '#94a3b8' },
  xiahoudun: { hat: 'helmet', hatColor: '#1d4ed8', weapon: 'spear', eyes: 'fierce', extra: 'eyepatch', beard: 'short', color: '#1e40af' },
  zhouyu:    { hat: 'topknot', weapon: 'sword', eyes: 'happy', color: '#dc2626' },
  jiangwei:  { hat: 'helmet', hatColor: '#15803d', weapon: 'spear', eyes: 'normal', color: '#166534' },
  dianwei:   { skin: '#d9a77c', hat: 'bandana', hatColor: '#7f1d1d', beard: 'bushy', weapon: 'axe', eyes: 'fierce', color: '#44403c' },
  caocao:    { hat: 'crown', beard: 'short', weapon: 'sword', eyes: 'calm', color: '#1e3a8a' },
  liubei:    { hat: 'crown', beard: 'short', weapon: 'twin', eyes: 'happy', color: '#15803d' },
  sunce:     { hat: 'helmet', hatColor: '#dc2626', weapon: 'spear', eyes: 'happy', color: '#b91c1c' },
  yuanshao:  { hat: 'crown', beard: 'short', weapon: 'sword', eyes: 'calm', color: '#ca8a04' },
  xuchu:     { skin: '#e8b48c', hat: 'none', beard: 'none', weapon: 'axe', eyes: 'happy', color: '#1e40af' },
  menghuo:   { skin: '#a0714f', hat: 'bandana', hatColor: '#b45309', beard: 'bushy', weapon: 'axe', eyes: 'fierce', color: '#78350f' },
  zhangliao: { hat: 'helmet', hatColor: '#7c3aed', weapon: 'glaive', eyes: 'fierce', beard: 'short', color: '#6d28d9' },
  ganning:   { hat: 'bandana', hatColor: '#f59e0b', weapon: 'sword', eyes: 'fierce', color: '#b45309' },
  taishici:  { hat: 'helmet', hatColor: '#ef4444', weapon: 'twin', eyes: 'fierce', color: '#991b1b' },
  pangtong:  { hat: 'scholar', hatColor: '#3f2a14', beard: 'short', weapon: 'none', eyes: 'happy', robe: true, color: '#78716c' },
  guojia:    { hat: 'topknot', weapon: 'fan', eyes: 'happy', robe: true, color: '#60a5fa' },
  '동탁':    { skin: '#f3c9a3', hat: 'crown', beard: 'bushy', weapon: 'sword', eyes: 'fierce', color: '#7f1d1d' },
  sunshangxiang: { hat: 'bun', hatColor: '#ef4444', weapon: 'bow', eyes: 'happy', color: '#dc2626' },
  zhurong:   { skin: '#c68a5e', hat: 'bun', hatColor: '#f59e0b', weapon: 'spear', eyes: 'fierce', color: '#b45309' },
  diaochan:  { hat: 'bun', hatColor: '#f472b6', weapon: 'fan', eyes: 'calm', robe: true, color: '#db2777' },
  huangyueying: { hat: 'bun', hatColor: '#a16207', hair: '#7c4a1e', weapon: 'fan', eyes: 'happy', robe: true, color: '#65a30d' },
  jiaxu:     { hat: 'scholar', hatColor: '#111827', beard: 'short', weapon: 'none', eyes: 'calm', robe: true, color: '#374151' }
};

// 이름(id)으로 늘 같은 난수를 만든다 → 같은 장수는 항상 같은 얼굴
function chibiHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}

// 능력치로 생김새를 자동으로 만든다
function chibiAutoLook(g) {
  const r = chibiHash(g.id || g.name || 'x');
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const atk = g.atk || 30, intel = g.int || 50;
  const look = {};
  if (g.ruler) {
    look.hat = 'crown';
    look.weapon = pick(['sword', 'sword', 'twin']);
    look.eyes = pick(['calm', 'happy']);
    look.beard = pick(['short', 'short', 'none']);
  } else if (intel >= 78 && atk < 26) {
    look.robe = true;
    look.hat = pick(['scholar', 'topknot', 'scholar']);
    look.weapon = pick(['fan', 'none', 'none']);
    look.eyes = pick(['calm', 'happy', 'calm']);
    look.beard = pick(['short', 'none', 'short']);
  } else if (atk >= 38) {
    look.hat = pick(['helmet', 'helmet', 'bandana']);
    look.weapon = pick(['spear', 'glaive', 'axe', 'spear']);
    look.eyes = pick(['fierce', 'fierce', 'normal']);
    look.beard = pick(['none', 'short', 'bushy', 'long']);
  } else {
    look.hat = pick(['helmet', 'bandana', 'topknot']);
    look.weapon = pick(['sword', 'spear', 'bow']);
    look.eyes = pick(['normal', 'happy', 'normal']);
    look.beard = pick(['none', 'short', 'none']);
  }
  look.hatColor = pick(['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#6d28d9', '#334155']);
  look.skin = pick(['#ffdcc0', '#ffd7b5', '#f3c9a3']);
  look.hair = pick(['#1b1b1b', '#2b1d14', '#1b1b1b', '#3b2a1a']);
  return look;
}

function chibiLook(g) {
  const base = { skin: '#ffdcc0', hair: '#1b1b1b', hat: 'none', hatColor: '#b91c1c', beard: 'none', weapon: 'none', eyes: 'normal', robe: false, extra: '' };
  const auto = CHIBI_LOOKS[g.id] ? {} : chibiAutoLook(g);
  const look = Object.assign(base, auto, CHIBI_LOOKS[g.id] || {});
  // 여성·아이 (천하통일 장수 정보에서 성별을 찾는다)
  const meta = (typeof CPG !== 'undefined' && CPG[g.id]) || {};
  if ((g.female || meta.female) && !CHIBI_LOOKS[g.id]) {
    const r = chibiHash((g.id || 'f') + 'f');
    const pick = arr => arr[Math.floor(r() * arr.length)];
    Object.assign(look, { hat: 'bun', beard: 'none', robe: (g.atk || meta.atk || 0) < 28,
      weapon: (g.atk || meta.atk || 0) >= 28 ? pick(['sword', 'twin', 'spear']) : pick(['none', 'fan', 'none']),
      eyes: pick(['happy', 'normal', 'calm']), hair: pick(['#1b1b1b', '#2b1d14', '#3b2a1a']),
      hatColor: pick(['#f472b6', '#facc15', '#a78bfa', '#f87171', '#34d399']) });
  }
  if (g.kid) Object.assign(look, { hat: 'kid', beard: 'none', weapon: 'none', robe: true, eyes: 'happy', girl: !!g.female, hatColor: '#f472b6' });
  if (!look.beardColor) look.beardColor = look.hair;
  // 천하통일에서는 세력 색으로 옷을 입힌다
  look.color = g.color || look.color || '#64748b';
  return look;
}

// 색을 조금 어둡게 (amt<0 이면 밝게)
function chibiShade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v * (1 - amt))));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

// ---------- 도트 캔버스 ----------
const PX = 24;
function pxCanvas() {
  const grid = [];
  for (let y = 0; y < PX; y++) grid.push(new Array(PX).fill(null));
  const set = (x, y, c) => { if (x >= 0 && x < PX && y >= 0 && y < PX) grid[y][x] = c; };
  return {
    grid,
    p: set,
    pts: (list, c) => list.forEach(([x, y]) => set(x, y, c)),
    rect: (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, c); },
    // 가로줄 여러 개: rows = [[y, x시작, x끝], ...]
    rows: (rows, c) => rows.forEach(([y, a, b]) => { for (let x = a; x <= b; x++) set(x, y, c); })
  };
}

// 칠한 칸 바깥에 외곽선 두르기
function pxOutline(grid, color) {
  const add = [];
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    if (grid[y][x]) continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const yy = y + dy, xx = x + dx;
      return yy >= 0 && yy < PX && xx >= 0 && xx < PX && grid[yy][xx] && grid[yy][xx] !== color;
    });
    if (n) add.push([x, y]);
  }
  add.forEach(([x, y]) => { grid[y][x] = color; });
}

// 같은 색이 이어진 가로줄을 사각형 하나로 묶어 SVG 로
function pxToSVG(grid, size, shadow) {
  let out = shadow ? `<rect x="6" y="23" width="12" height="1" fill="rgba(0,0,0,0.35)"/>` : '';
  for (let y = 0; y < PX; y++) {
    let x = 0;
    while (x < PX) {
      const c = grid[y][x];
      if (!c) { x++; continue; }
      let w = 1;
      while (x + w < PX && grid[y][x + w] === c) w++;
      out += `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${c}"/>`;
      x += w;
    }
  }
  return `<svg class="chibi pixel" viewBox="0 0 ${PX} ${PX}" width="${size}" height="${size}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${out}</svg>`;
}

// ---------- 부위별 도트 ----------
const PX_INK = '#1c1a24', PX_STEEL = '#dfe6ee', PX_STEEL_D = '#94a3b8', PX_WOOD = '#8a5a2b', PX_GOLD = '#facc15';

// 등 뒤 긴 무기 (몸보다 먼저 찍는다)
function pxWeaponBack(cv, w) {
  const pole = () => cv.rect(19, 3, 1, 19, PX_WOOD);
  switch (w) {
    case 'spear':
      pole();
      cv.pts([[19, 0], [18, 1], [19, 1], [20, 1], [19, 2]], PX_STEEL);
      cv.pts([[18, 3], [20, 3], [18, 4], [20, 4]], '#dc2626');
      break;
    case 'glaive':
      pole();
      cv.rows([[1, 19, 20], [2, 19, 21], [3, 19, 21], [4, 20, 21], [5, 20, 21], [6, 21, 21]], PX_STEEL);
      cv.pts([[20, 3]], PX_STEEL_D);
      cv.pts([[18, 5], [18, 6]], '#16a34a');
      break;
    case 'snake':
      pole();
      cv.pts([[19, 0], [20, 1], [19, 2], [18, 3], [19, 4]], PX_STEEL);
      cv.pts([[18, 5], [20, 5]], '#dc2626');
      break;
    case 'halberd':
      pole();
      cv.pts([[19, 0], [19, 1], [19, 2]], PX_STEEL);
      cv.rows([[2, 16, 17], [3, 16, 18], [4, 17, 18], [2, 21, 22], [3, 20, 22], [4, 20, 21]], PX_STEEL);
      cv.pts([[17, 3], [21, 3]], PX_STEEL_D);
      break;
    case 'axe':
      pole();
      cv.rows([[2, 20, 21], [3, 20, 22], [4, 20, 22], [5, 20, 22], [6, 20, 21]], PX_STEEL);
      cv.pts([[22, 4]], PX_STEEL_D);
      break;
    case 'bow':
      cv.pts([[20, 7], [21, 8], [22, 9], [22, 10], [22, 11], [22, 12], [22, 13], [22, 14], [22, 15], [22, 16], [22, 17], [21, 18], [20, 19]], PX_WOOD);
      cv.rect(20, 8, 1, 11, '#e5e7eb');
      break;
  }
}

// 손에 드는 무기 (몸 다음에 찍는다)
function pxWeaponFront(cv, w) {
  if (w === 'sword' || w === 'twin') {
    cv.pts([[19, 15], [20, 14], [21, 13], [22, 12]], PX_STEEL);
    cv.pts([[18, 15], [19, 16]], '#a16207');
  }
  if (w === 'twin') {
    cv.pts([[4, 15], [3, 14], [2, 13], [1, 12]], PX_STEEL);
    cv.pts([[5, 15], [4, 16]], '#a16207');
  }
  if (w === 'fan') {
    cv.rows([[10, 19, 21], [11, 18, 22], [12, 18, 22], [13, 19, 21], [14, 20, 20]], '#ffffff');
    cv.pts([[20, 11], [19, 12], [21, 12]], '#cbd5e1');
    cv.pts([[19, 15], [19, 16]], PX_WOOD);
  }
}

function pxBody(cv, look) {
  const body = look.color, dark = chibiShade(body, 0.3), light = chibiShade(body, -0.25);
  if (look.robe) {
    cv.rows([[14, 7, 16], [15, 7, 16], [16, 6, 17], [17, 6, 17], [18, 6, 17], [19, 6, 17], [20, 6, 17], [21, 6, 17], [22, 7, 16]], body);
    cv.pts([[10, 14], [11, 15], [12, 15], [13, 14]], light);   // 깃
    cv.rect(7, 18, 10, 1, dark);                               // 허리띠
    cv.rect(11, 16, 2, 6, chibiShade(body, 0.12));             // 앞섶
  } else {
    cv.rows([[14, 7, 16], [15, 7, 16], [16, 7, 16], [17, 7, 16], [18, 7, 16], [19, 8, 15], [20, 8, 15]], body);
    cv.rows([[14, 5, 7], [15, 5, 7], [14, 16, 18], [15, 16, 18]], dark);  // 어깨 갑
    cv.pts([[9, 16], [10, 16], [13, 16], [14, 16]], light);              // 갑옷 비늘
    cv.rect(7, 18, 10, 1, '#6b4423');                                   // 허리띠
    cv.pts([[11, 18], [12, 18]], PX_GOLD);
    cv.rect(8, 21, 3, 2, '#2a2a35'); cv.rect(13, 21, 3, 2, '#2a2a35');  // 다리
  }
  // 손
  cv.rect(5, 16, 2, 2, look.skin);
  cv.rect(17, 16, 2, 2, look.skin);
}

function pxHead(cv, look) {
  const skin = look.skin, hair = look.hair;
  // 얼굴 (모서리를 깎은 큰 머리)
  cv.rows([[4, 8, 15], [5, 7, 16], [6, 6, 17], [7, 6, 17], [8, 6, 17], [9, 6, 17], [10, 6, 17], [11, 7, 16], [12, 8, 15], [13, 9, 14]], skin);
  cv.pts([[5, 8], [18, 8]], skin); // 귀
  // 기본 머리카락
  const hairTop = () => {
    cv.rows([[2, 8, 15], [3, 7, 16], [4, 6, 17], [5, 6, 7], [5, 16, 17], [6, 6, 6], [6, 17, 17], [7, 6, 6], [7, 17, 17]], hair);
  };
  const hc = look.hatColor;
  switch (look.hat) {
    case 'helmet':
      cv.rows([[1, 8, 15], [2, 7, 16], [3, 6, 17], [4, 5, 18], [5, 5, 18]], '#9aa4b1');
      cv.rows([[5, 5, 18]], hc);
      cv.pts([[6, 6], [6, 7], [17, 6], [17, 7]], '#9aa4b1');           // 볼가리개
      cv.pts([[11, 0], [12, 0], [11, 1], [12, 1]], hc);                // 술
      cv.pts([[11, 3], [12, 3]], PX_GOLD);
      cv.pts([[8, 2], [7, 3]], '#cbd5e1');                             // 반짝
      break;
    case 'feather':
      cv.pts([[10, 2], [9, 1], [8, 0], [7, 0], [6, 0], [5, 1], [4, 1], [3, 2], [2, 3]], '#dc2626');
      cv.pts([[13, 2], [14, 1], [15, 0], [16, 0], [17, 0], [18, 1], [19, 1], [20, 2], [21, 3]], '#dc2626');
      cv.rows([[1, 9, 14], [2, 7, 16], [3, 6, 17], [4, 5, 18], [5, 5, 18]], hc);
      cv.pts([[11, 2], [12, 2], [10, 3], [11, 3], [12, 3], [13, 3], [11, 4], [12, 4]], '#ef4444');
      cv.pts([[6, 6], [6, 7], [17, 6], [17, 7]], hc);
      break;
    case 'scholar':
      hairTop();
      cv.rows([[0, 9, 14], [1, 8, 15], [2, 7, 16], [3, 6, 17], [4, 6, 17]], hc);
      cv.pts([[9, 1], [12, 1], [15, 2]], chibiShade(hc, -0.6));
      cv.pts([[18, 5], [18, 6], [19, 7], [19, 8], [19, 9]], hc);      // 뒤 끈
      break;
    case 'crown':
      hairTop();
      cv.rect(6, 0, 12, 1, '#222');
      cv.rect(9, 1, 6, 3, PX_GOLD);
      cv.pts([[10, 2], [13, 2]], '#ef4444');
      cv.pts([[6, 1], [6, 2], [17, 1], [17, 2]], '#ef4444');           // 면류 구슬
      break;
    case 'bandana':
      hairTop();
      cv.rows([[4, 6, 17], [5, 6, 17]], hc);
      cv.pts([[18, 5], [19, 6], [20, 6], [19, 7], [20, 8]], hc);       // 매듭 꼬리
      break;
    case 'bun':
      cv.rows([[0, 10, 13], [1, 9, 14]], hair);                        // 쪽머리
      hairTop();
      for (let y = 5; y <= 14; y++) cv.pts([[5, y], [18, y]], hair);   // 긴 머리
      cv.pts([[4, 11], [4, 12], [4, 13], [19, 11], [19, 12], [19, 13]], hair);
      cv.pts([[14, 0], [15, 0], [16, 1], [8, 1]], hc);                 // 비녀·꽃
      cv.p(15, 1, PX_GOLD);
      break;
    case 'kid':
      hairTop();
      cv.pts([[11, 1], [12, 0], [12, 1], [13, 0]], hair);              // 삐친 머리
      cv.pts([[7, 3], [16, 3]], hair);
      if (look.girl) {                                                 // 양갈래 머리 + 리본
        cv.rows([[3, 3, 5], [4, 3, 5], [5, 4, 5], [3, 18, 20], [4, 18, 20], [5, 18, 19]], hair);
        cv.pts([[5, 2], [18, 2]], hc);
      }
      break;
    case 'topknot':
      cv.rows([[0, 10, 13], [1, 10, 13]], hair);
      cv.rect(9, 1, 6, 1, PX_GOLD);
      hairTop();
      break;
    default:
      hairTop();
  }
}

function pxFace(cv, look) {
  const ink = PX_INK;
  const patch = look.extra === 'eyepatch';
  if (look.eyes === 'happy') {
    cv.pts([[7, 9], [8, 8], [9, 9]], ink);
    cv.pts([[14, 9], [15, 8], [16, 9]], ink);
  } else if (look.eyes === 'calm') {
    cv.pts([[8, 9], [9, 9], [14, 9], [15, 9]], ink);
  } else {
    if (!patch) { cv.pts([[8, 8], [8, 9], [9, 9]], ink); cv.p(9, 8, '#ffffff'); }
    cv.pts([[14, 8], [14, 9], [15, 9]], ink); cv.p(15, 8, '#ffffff');
    if (look.eyes === 'fierce') {
      cv.pts([[7, 6], [8, 6], [9, 7]], ink);
      cv.pts([[16, 6], [15, 6], [14, 7]], ink);
    }
  }
  if (patch) {
    cv.rows([[7, 6, 17]], ink);
    cv.rect(7, 8, 3, 2, ink);
  }
  cv.pts([[7, 10], [16, 10]], '#ff8a9a');  // 볼 터치
  const bc = look.beardColor;
  if (look.beard === 'long') {
    cv.rows([[11, 8, 15], [12, 8, 15], [13, 9, 14], [14, 9, 14], [15, 10, 13], [16, 10, 13], [17, 11, 12]], bc);
    cv.pts([[10, 10], [11, 10], [12, 10], [13, 10]], bc);
  } else if (look.beard === 'bushy') {
    cv.rows([[10, 6, 6], [10, 17, 17], [11, 6, 17], [12, 7, 16], [13, 8, 15]], bc);
    cv.pts([[8, 14], [10, 14], [13, 14], [15, 14]], bc);
    cv.pts([[10, 10], [13, 10]], bc);
  } else {
    if (look.beard === 'short') {
      cv.pts([[9, 11], [10, 11], [13, 11], [14, 11]], bc);  // 콧수염
      cv.pts([[11, 13], [12, 13], [11, 14]], bc);           // 염소수염
    }
    cv.pts([[11, 11], [12, 11]], look.hat === 'bun' ? '#e11d48' : '#9b3b3b');  // 입
  }
}

function chibiSVG(g, size) {
  const look = chibiLook(g || {});
  const cv = pxCanvas();
  pxWeaponBack(cv, look.weapon);
  pxBody(cv, look);
  pxHead(cv, look);
  pxFace(cv, look);
  pxWeaponFront(cv, look.weapon);
  pxOutline(cv.grid, PX_INK);
  return pxToSVG(cv.grid, size || 48, true);
}

// =====================================================================
// 도트 아이콘 (16×16) — 명령 4종
// =====================================================================
const PX_ICONS = {
  adv: { pal: { w: '#e5e7eb', g: '#facc15', b: '#7c4a1e', y: '#fde68a' }, rows: [
    '.............ww.', '............www.', '...........www..', '..........www...',
    '.........www....', '........www.....', '.......www......', '..g...www.......',
    '..gg.www........', '...ggww.........', '....gg..........', '...bbgg.........',
    '..bb..gg........', '.bb.............', 'yb..............', '................'] },
  def: { pal: { w: '#e5e7eb', s: '#2563eb', y: '#facc15' }, rows: [
    '................', '..wwwwwwwwwwww..', '..wssssssssssw..', '..wssssyyssssw..',
    '..wsssyyyysssw..', '..wssyyyyyyssw..', '..wsssyyyysssw..', '..wssssyyssssw..',
    '..wssssssssssw..', '...wssssssssw...', '...wssssssssw...', '....wssssssw....',
    '.....wssssw.....', '......wssw......', '.......ww.......', '................'] },
  fln: { pal: { b: '#b7703a', m: '#4a2a12', k: '#111111', r: '#dc2626', n: '#5a3418' }, rows: [
    '................', '.....b.b........', '.....bbbb.......', '....bbbbbbm.....',
    '...bbkbbbbmm....', '..bbbbbbbbbmm...', '.bbbbbbbbbbbmm..', '.bbb..bbbbbbbmm.',
    '.nb....bbbbbbbm.', '........bbbbbbm.', '........bbbbbbb.', '.......bbbbbbbb.',
    '.......bbbbbbbb.', '......rrrrrrrrr.', '......bbbbbbbbb.', '................'] },
  fir: { pal: { r: '#dc2626', o: '#f97316', y: '#facc15', w: '#fff7cc' }, rows: [
    '........r.......', '.......rr.......', '.......rrr......', '......rrorr.....',
    '.....rroorr..r..', '.r...rroorrr.rr.', '.rr.rrooyoorrrr.', '.rrrrroyyoorrrr.',
    '..rrrooyyyoorrr.', '..rrooyyyyyoorr.', '..rrooyywyyoor..', '...roooywwyoor..',
    '...rrooyyyyorr..', '....rrooooorr...', '.....rrrrrrr....', '................'] }
};
function pxIconSVG(kind, size) {
  const ic = PX_ICONS[kind];
  if (!ic) return '';
  const N = 16;
  const grid = ic.rows.map(r => [...r].map(ch => ic.pal[ch] || null));
  // 외곽선
  const add = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (grid[y][x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy] && grid[y + dy][x + dx])) add.push([x, y]);
  }
  add.forEach(([x, y]) => { grid[y][x] = PX_INK; });
  let out = '';
  grid.forEach((row, y) => {
    let x = 0;
    while (x < N) {
      const c = row[x];
      if (!c) { x++; continue; }
      let w = 1;
      while (x + w < N && row[x + w] === c) w++;
      out += `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${c}"/>`;
      x += w;
    }
  });
  return `<svg class="pxicon" viewBox="0 0 16 16" width="${size || 18}" height="${size || 18}" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
}
// 화면의 <i class="pxi" data-px="adv"> 자리에 도트 아이콘을 채운다
function pxFillIcons(root) {
  (root || document).querySelectorAll('i.pxi[data-px]').forEach(el => {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    el.innerHTML = pxIconSVG(el.dataset.px, el.classList.contains('big') ? 40 : 18);
  });
}
document.addEventListener('DOMContentLoaded', () => pxFillIcons());
