// =====================================================================
// 귀여운 미니 장수 캐릭터 (치비) 그리기
// ---------------------------------------------------------------------
// 이미지 파일 없이 SVG 코드로 장수 얼굴·옷·무기를 그린다.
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
  if (!look.beardColor) look.beardColor = look.hair;
  // 천하통일에서는 세력 색으로 옷을 입힌다
  look.color = g.color || look.color || '#64748b';
  return look;
}

// 색을 조금 어둡게
function chibiShade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v * (1 - amt))));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function chibiWeapon(w, front) {
  const wood = '#7a5230', steel = '#dfe6ee', st = 'stroke-linecap="round"';
  const shaft = `<line x1="47" y1="62" x2="53" y2="6" stroke="${wood}" stroke-width="2.2" ${st}/>`;
  if (front) {
    // 몸 앞에 드는 것
    if (w === 'fan') return `<g><line x1="47" y1="51" x2="44" y2="43" stroke="${wood}" stroke-width="1.8" ${st}/>
      <path d="M44 43 L36 31 Q44 25 53 30 Z" fill="#fff" stroke="#cbd5e1" stroke-width="0.8"/>
      <path d="M44 43 L40 29 M44 43 L45 27 M44 43 L49 28" stroke="#cbd5e1" stroke-width="0.6"/></g>`;
    if (w === 'sword') return `<g><line x1="47" y1="50" x2="59" y2="28" stroke="${steel}" stroke-width="2.6" ${st}/>
      <line x1="44" y1="48" x2="50" y2="51" stroke="#a16207" stroke-width="2" ${st}/></g>`;
    if (w === 'twin') return `<g><line x1="47" y1="50" x2="58" y2="31" stroke="${steel}" stroke-width="2.2" ${st}/>
      <line x1="17" y1="52" x2="6" y2="33" stroke="${steel}" stroke-width="2.2" ${st}/>
      <line x1="44" y1="48" x2="50" y2="51" stroke="#a16207" stroke-width="1.8" ${st}/>
      <line x1="14" y1="51" x2="20" y2="48" stroke="#a16207" stroke-width="1.8" ${st}/></g>`;
    return '';
  }
  // 등 뒤로 세워 드는 긴 무기
  switch (w) {
    case 'glaive': return `<g>${shaft}<path d="M53 5 Q63 10 59 24 Q56 15 51 13 Z" fill="${steel}" stroke="#94a3b8" stroke-width="0.6"/>
      <path d="M52 14 Q56 17 55 21" stroke="#2e7d32" stroke-width="1.4" fill="none"/></g>`;
    case 'spear': return `<g>${shaft}<path d="M53.3 1 L56.5 10 L50.5 9.5 Z" fill="${steel}"/>
      <path d="M50.5 10 Q49 15 51 17 M53.5 10.5 Q55 15 53 17" stroke="#dc2626" stroke-width="1.6" fill="none"/></g>`;
    case 'snake': return `<g>${shaft}<path d="M53 1 Q57 4 53.5 7 Q50 10 53.5 12.5" stroke="${steel}" stroke-width="2.6" fill="none" ${st}/>
      <path d="M50.5 12 Q49 16 51 18" stroke="#dc2626" stroke-width="1.6" fill="none"/></g>`;
    case 'halberd': return `<g>${shaft}<path d="M53.3 0 L55.5 9 L51 9 Z" fill="${steel}"/>
      <path d="M53 10 Q61 9 61 16 Q57 12 53 14 Z M53 10 Q46 9 45 15 Q49 12 52.5 14 Z" fill="${steel}" stroke="#94a3b8" stroke-width="0.5"/></g>`;
    case 'axe': return `<g>${shaft}<path d="M53 8 Q63 6 63 16 Q63 22 52.5 19 Z" fill="${steel}" stroke="#94a3b8" stroke-width="0.6"/></g>`;
    case 'bow': return `<g><path d="M51 22 Q64 40 51 60" stroke="${wood}" stroke-width="2.4" fill="none" ${st}/>
      <line x1="51" y1="22" x2="51" y2="60" stroke="#e5e7eb" stroke-width="0.7"/></g>`;
  }
  return '';
}

function chibiHat(look) {
  const hc = look.hatColor, hair = look.hair;
  switch (look.hat) {
    case 'helmet': return `<g>
      <path d="M14 25 Q13 6 32 5.5 Q51 6 50 25 Q47 18 32 17 Q17 18 14 25 Z" fill="#9aa4b1" stroke="#6b7280" stroke-width="0.8"/>
      <path d="M15.5 20 Q32 12 48.5 20 L48.5 23 Q32 15.5 15.5 23 Z" fill="${hc}"/>
      <ellipse cx="32" cy="4.5" rx="3" ry="4" fill="${hc}"/>
      <circle cx="32" cy="11" r="1.8" fill="#facc15"/></g>`;
    case 'feather': return `<g>
      <path d="M27 9 Q15 -3 2 9" stroke="#c0392b" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M37 9 Q49 -3 62 9" stroke="#c0392b" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M14 25 Q13 6 32 5.5 Q51 6 50 25 Q47 18 32 17 Q17 18 14 25 Z" fill="${hc}" stroke="#92400e" stroke-width="0.8"/>
      <path d="M26 12 L32 7 L38 12 L32 16 Z" fill="#ef4444"/></g>`;
    case 'scholar': return `<g>
      <path d="M16 20 Q16 6.5 32 6.5 Q48 6.5 48 20 Q32 14 16 20 Z" fill="${hc}"/>
      <path d="M22 8.5 L22 14 M28 7 L28 13 M36 7 L36 13 M42 8.5 L42 14" stroke="${chibiShade(hc, -0.6)}" stroke-width="0.8" opacity="0.5"/>
      <path d="M47 18 Q53 26 50 34" stroke="${hc}" stroke-width="2" fill="none"/></g>`;
    case 'crown': return `<g>
      <path d="M15 24 Q15 9 32 9 Q49 9 49 24 Q46 17 32 17 Q18 17 15 24 Z" fill="${hair}"/>
      <rect x="25" y="3.5" width="14" height="8" rx="1.5" fill="#facc15" stroke="#a16207" stroke-width="0.7"/>
      <rect x="20" y="2" width="24" height="2.6" rx="1" fill="#1f2937"/>
      <path d="M21 4.6 L21 9 M24 4.6 L24 8 M40 4.6 L40 8 M43 4.6 L43 9" stroke="#ef4444" stroke-width="1.2" stroke-linecap="round"/></g>`;
    case 'bandana': return `<g>
      <path d="M15 24 Q15 8 32 8 Q49 8 49 24 Q46 17 32 17 Q18 17 15 24 Z" fill="${hair}"/>
      <path d="M15.2 19 Q32 11.5 48.8 19 L48.8 23 Q32 15.5 15.2 23 Z" fill="${hc}"/>
      <path d="M48 20 Q55 18 57 24 M48 21.5 Q54 24 55 29" stroke="${hc}" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
    case 'topknot': return `<g>
      <circle cx="32" cy="7" r="4.5" fill="${hair}"/>
      <rect x="25" y="6" width="14" height="1.6" rx="0.8" fill="#facc15"/>
      <path d="M15 25 Q15 9 32 9 Q49 9 49 25 Q46 17 32 17 Q18 17 15 25 Z" fill="${hair}"/></g>`;
  }
  return `<path d="M15 25 Q15 9 32 9 Q49 9 49 25 Q46 17 32 17 Q18 17 15 25 Z" fill="${hair}"/>`;
}

function chibiEyes(look) {
  const ink = '#2b2b2b';
  const eye = (x, skip) => skip ? '' :
    `<ellipse cx="${x}" cy="28" rx="2.3" ry="2.9" fill="${ink}"/><circle cx="${x + 0.8}" cy="26.9" r="0.85" fill="#fff"/>`;
  const patch = look.extra === 'eyepatch';
  let out = '';
  if (look.eyes === 'happy') {
    out = `<path d="M23.5 29 Q26 25.5 28.5 29" stroke="${ink}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <path d="M35.5 29 Q38 25.5 40.5 29" stroke="${ink}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  } else if (look.eyes === 'calm') {
    out = `<path d="M23.5 28 Q26 30.5 28.5 28" stroke="${ink}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <path d="M35.5 28 Q38 30.5 40.5 28" stroke="${ink}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  } else {
    out = eye(26, patch) + eye(38);
    if (look.eyes === 'fierce') {
      out += `<path d="M22.5 23 L29 25" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M41.5 23 L35 25" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`;
    }
  }
  if (patch) {
    out += `<path d="M16 22 L48 27" stroke="#111" stroke-width="1"/><ellipse cx="26" cy="28" rx="3.6" ry="3.4" fill="#111"/>`;
  }
  return out;
}

function chibiBeard(look) {
  const c = look.beardColor;
  switch (look.beard) {
    case 'long': return `<path d="M21.5 32 Q23 43 32 57 Q41 43 42.5 32 Q37.5 38.5 32 38.5 Q26.5 38.5 21.5 32 Z" fill="${c}"/>
      <path d="M27 34 Q30 32.5 32 34 Q34 32.5 37 34" stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    case 'bushy': return `<path d="M17.5 29 L19.5 36 L22.5 34 L24.5 40 L28 37 L32 42 L36 37 L39.5 40 L41.5 34 L44.5 36 L46.5 29 Q40 37.5 32 37.5 Q24 37.5 17.5 29 Z" fill="${c}"/>
      <path d="M27 33.5 Q30 32 32 33.8 Q34 32 37 33.5" stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    case 'short': return `<path d="M29.5 36.5 Q32 42 34.5 36.5 Q32 37.8 29.5 36.5 Z" fill="${c}"/>
      <path d="M27.5 33.4 Q30 32.4 32 33.6 Q34 32.4 36.5 33.4" stroke="${c}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
  }
  return '';
}

function chibiSVG(g, size) {
  const look = chibiLook(g || {});
  const s = size || 48;
  const body = look.color, dark = chibiShade(body, 0.3);
  const skin = look.skin;
  const torso = look.robe
    ? `<path d="M19 45 Q19 39 26 38.5 L38 38.5 Q45 39 45 45 L47 61 Q32 64 17 61 Z" fill="${body}" stroke="${dark}" stroke-width="0.8"/>
       <path d="M27 39 L32 48 L37 39" stroke="${dark}" stroke-width="1.2" fill="none"/>
       <rect x="20" y="50" width="24" height="2.4" fill="${dark}"/>`
    : `<path d="M20 46 Q20 40 26 39 L38 39 Q44 40 44 46 L45 58 Q32 62 19 58 Z" fill="${body}" stroke="${dark}" stroke-width="0.8"/>
       <path d="M24 44 L40 44 M23.5 48 L40.5 48" stroke="${dark}" stroke-width="0.8" opacity="0.6"/>
       <rect x="20.5" y="50.5" width="23" height="3" rx="1" fill="#6b4423"/>
       <circle cx="32" cy="52" r="1.6" fill="#facc15"/>
       <ellipse cx="20" cy="42.5" rx="5" ry="3.6" fill="${dark}"/>
       <ellipse cx="44" cy="42.5" rx="5" ry="3.6" fill="${dark}"/>`;
  return `<svg class="chibi" viewBox="0 0 64 64" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="32" cy="62" rx="16" ry="2" fill="rgba(0,0,0,0.35)"/>
    ${chibiWeapon(look.weapon, false)}
    <rect x="24.5" y="56" width="6" height="6" rx="1.5" fill="#1f2937"/>
    <rect x="33.5" y="56" width="6" height="6" rx="1.5" fill="#1f2937"/>
    ${torso}
    <circle cx="17" cy="52" r="3.4" fill="${skin}"/>
    <circle cx="47" cy="50.5" r="3.4" fill="${skin}"/>
    <circle cx="16.5" cy="28" r="2.6" fill="${skin}"/>
    <circle cx="47.5" cy="28" r="2.6" fill="${skin}"/>
    <circle cx="32" cy="26" r="16" fill="${skin}"/>
    ${chibiHat(look)}
    ${chibiEyes(look)}
    <ellipse cx="22.5" cy="32.3" rx="2.6" ry="1.5" fill="#ff8a9a" opacity="0.55"/>
    <ellipse cx="41.5" cy="32.3" rx="2.6" ry="1.5" fill="#ff8a9a" opacity="0.55"/>
    ${chibiBeard(look)}
    ${look.beard === 'long' || look.beard === 'bushy' ? '' : `<path d="M30 34.6 Q32 36.3 34 34.6" stroke="#7a3b2e" stroke-width="1.2" fill="none" stroke-linecap="round"/>`}
    ${chibiWeapon(look.weapon, true)}
  </svg>`;
}
