// =====================================================================
// 수싸움 게임 데이터
// ---------------------------------------------------------------------
// 장수·적·보스·강화 같은 "숫자와 설명"만 모아 둔 곳.
// 밸런스를 바꾸고 싶으면 대부분 이 파일만 고치면 된다.
// =====================================================================

const ALL_GENERALS = [
  { id: 'zhaoyun', name: '조운', type: '균형형', atk: 32, def: 15, trait: '백은사기', traitDesc: '{P}가 피격당하면 다음 라운드에 주는 피해가 28% 커진다', cost: 0, unlocked: true },
  { id: 'guanyu', name: '관우', type: '공격형', atk: 42, def: 12, trait: '무신재림', traitDesc: '{P}는 승리 피해가 5% 크지만, 교착에서 받는 피해가 40% 크다', cost: 0, unlocked: true },
  { id: 'zhangfei', name: '장비', type: '공격형', atk: 40, def: 10, trait: '당양교', traitDesc: '{P}는 승리 피해가 18% 크지만, 받는 피해도 15% 크다', cost: 0, unlocked: true },
  { id: 'lvbu', name: '여포', type: '공격형', atk: 52, def: 8, trait: '천하무적', traitDesc: '{P}는 카드를 각 1장씩 적게 받지만, 받는 피해가 28% 크다', cost: 160, unlocked: false },
  { id: 'zhugeliang', name: '제갈량', type: '전술형', atk: 28, def: 22, trait: '팔진도', traitDesc: '{P}의 화계 피해가 75% 크고, 화계 카드를 3장 받는다', cost: 120, unlocked: false },
  { id: 'simayi', name: '사마의', type: '전술형', atk: 29, def: 21, trait: '낭고지상', traitDesc: '{P}는 첫 라운드를 확정으로 이기고, 단서 정확도가 20% 높다', cost: 120, unlocked: false },
  { id: 'huangzhong', name: '황충', type: '공격형', atk: 38, def: 11, trait: '백발백중', traitDesc: '{P}는 어떤 경우에도 최소 피해가 기본의 85%로 보장된다', cost: 90, unlocked: false },
  { id: 'machao', name: '마초', type: '공격형', atk: 39, def: 10, trait: '금마초', traitDesc: '{P}가 진격을 3연속 쓰면 그 라운드 피해가 1.8배다', cost: 100, unlocked: false },
  { id: 'xiahoudun', name: '하후돈', type: '방어형', atk: 30, def: 24, trait: '발생백안', traitDesc: '{P}가 받는 피해가 22% 줄어든다', cost: 90, unlocked: false },
  { id: 'zhouyu', name: '주유', type: '전술형', atk: 36, def: 14, trait: '적벽화공', traitDesc: '{P}의 화계 피해가 45% 크고, 화계로 이기면 적 카드를 1장 뺏는다', cost: 110, unlocked: false },
  { id: 'jiangwei', name: '강유', type: '균형형', atk: 34, def: 17, trait: '기산북벌', traitDesc: '{P}는 매 라운드 체력을 5 회복한다', cost: 100, unlocked: false },
  { id: 'dianwei', name: '전위', type: '방어형', atk: 32, def: 25, trait: '고조수', traitDesc: '{P}는 체력 40% 이하에서 공격이 85% 강해진다', cost: 95, unlocked: false }
];

// 장수 특성 파라미터
const GEN_TRAITS = {
  zhaoyun:   { comboOnHurt: 0.28 },
  guanyu:    { winDmg: 1.05, clashDmgTaken: 1.40 },
  zhangfei:  { winDmg: 1.18, dmgTaken: 1.15 },
  lvbu:      { allDmg: 1.0, cardMinus: 1, dmgTaken: 1.28 },
  zhugeliang:{ firDmg: 0.75, firCards: 3 },
  simayi:    { firstStrike: true, clueAcc: 0.20 },
  huangzhong:{ minDmgFloor: 0.85 },
  machao:    { advStreak3x: 1.8 },
  xiahoudun: { dmgTaken: 0.78 },
  zhouyu:    { firDmg: 0.45, firWinStripCard: true },
  jiangwei:  { regenPerRound: 5 },
  dianwei:   { lowHpAtk: 0.85, lowHpThresh: 0.40 }
};

const cmdNames = { 'adv': '진격', 'def': '버티기', 'fln': '측면', 'fir': '화계' };
const cmdIcons = { 'adv': '⚔️', 'def': '🛡️', 'fln': '🐎', 'fir': '🔥' };

const clueTexts = {
  'adv': '적 본진이 대열을 앞으로 밀고 나온다',
  'def': '적이 방패를 세우고 진을 굳힌다',
  'fln': '적 기병이 측면으로 크게 돈다',
  'fir': '적 후방에 화공 물자가 쌓인다'
};
// 단서가 가리키는 명령 배지
const clueBadge = {
  'adv': '⚔️ 진격 조짐',
  'def': '🛡️ 버티기 조짐',
  'fln': '🐎 측면 조짐',
  'fir': '🔥 화계 조짐'
};

const bosses = {
  5:  { name: "동탁 군세", title: "폭군 승상", hp: 340, atk: 38, def: 18, readSkill: 0.45, genName: "동탁", genAtk: 46, genDef: 20, trait: "폭군의 위압" },
  10: { name: "여포 군세", title: "천하무적 비장", hp: 650, atk: 60, def: 24, readSkill: 0.34, genName: "여포", genAtk: 68, genDef: 22, trait: "귀신무쌍: 치명적 무력" },
  15: { name: "조조 군세", title: "난세의 간웅", hp: 950, atk: 84, def: 32, readSkill: 0.38, genName: "조조", genAtk: 96, genDef: 30, trait: "천하통일: 완벽한 통솔" },
  20: { name: "여포 진군", title: "무쌍의 폭풍", hp: 1400, atk: 108, def: 42, readSkill: 0.42, genName: "여포", genAtk: 124, genDef: 38, trait: "무쌍난무: 압도적 무력" }
};

const normalEnemies = [
  ["황건적 본진", "장보 군세", 22, 8, "황건 선봉"],
  ["서량 기병대", "화웅 군세", 28, 10, "서량 맹격"],
  ["이각 군세", "곽사 군세", 30, 12, "책략 기습"],
  ["원술 군단", "원술 군세", 34, 14, "맹주 위엄"],
  ["건업 수군", "엄백호 군세", 36, 15, "강동 덕왕"],
  ["완성 수비대", "장수 군세", 39, 16, "기습 돌파"],
  ["조위 정예", "하후연 군세", 42, 18, "신속 병법"],
  ["오나라 도독부", "육손 군세", 45, 19, "화계 통찰"],
  ["사마가문", "사마의 군세", 48, 21, "천계 심판"]
];

// 적 군세 특성 (id 로 매칭)
const ENEMY_TRAITS = {
  '황건적 본진':   { id:'jabo',    desc:'{E}의 군세는 3라운드마다 진격을 확정으로 내고, 그 진격의 피해가 1.45배다' },
  '서량 기병대':   { id:'hwoong',  desc:'{E}의 군세는 1라운드 진격 피해가 2배지만, 그 뒤로는 주는 피해가 20% 줄어든다' },
  '이각 군세':     { id:'gwaksa',  desc:'{E}의 군세는 60% 확률로 {P}가 쓴 명령을 따라 카운터를 친다' },
  '원술 군단':     { id:'wonsul',  desc:'{P}의 체력이 70% 이상이면 {E}의 군세가 주는 피해가 25% 커진다' },
  '건업 수군':     { id:'eombaek', desc:'{E}의 군세는 카드가 3종만 0이어도 재정비한다' },
  '완성 수비대':   { id:'jangsu',  desc:'교착에서 {E}의 군세가 받는 피해가 55% 줄어든다' },
  '조위 정예':     { id:'hahuyeon',desc:'{E}의 군세는 30% 확률로 2연타를 친다' },
  '오나라 도독부': { id:'yuksson', desc:'{E}의 군세는 화계를 간파해 {P}의 화계 피해를 40% 줄인다' },
  '사마가문':      { id:'samaui',  desc:'{E}의 군세는 5라운드마다 {P}의 최대 체력 5%를 깎는다' }
};

// 보스 특성
const BOSS_TRAITS = {
  5:  { id:'dongtak', desc:'{P}가 이겨도 {E}가 반격 피해 10%를 입힌다' },
  10: { id:'ryeopo',  desc:'{E}는 장수 대결(무승부)에서 무조건 이긴다' },
  15: { id:'jojo',    desc:'{E}는 {P}의 명령 3개를 기억해 3라운드 뒤 60% 확률로 카운터를 친다' },
  20: { id:'ryeopo2', desc:'{E}의 체력이 50% 이하가 되면 자신이 주는 모든 피해가 1.22배가 된다' }
};


const META_UPGRADES = [
  { id: 'mHp',   icon: '❤️', name: '기본 병력',   desc: '시작 최대 체력 +15',        max: 10, cost: 3 },
  { id: 'mAtk',  icon: '⚔️', name: '부대 훈련',   desc: '부대 공격 보정 +3',         max: 10, cost: 3 },
  { id: 'mDef',  icon: '🛡️', name: '방어 훈련',   desc: '부대 방어 보정 +2',         max: 10, cost: 3 },
  { id: 'mGold', icon: '💰', name: '병참 기반',   desc: '시작 골드 +25',             max: 8,  cost: 4 },
  { id: 'mScout',icon: '🔍', name: '척후 조직',   desc: '시작 정찰 토큰 +1',         max: 4,  cost: 5 },
  { id: 'mGen',  icon: '🐎', name: '장수 훈련',   desc: '출전 장수 공격 +2, 방어 +1', max: 8,  cost: 4 }
];


// ===== 웨이브 돌파 보상: 3택 1 강화 =====
const PERKS = [
  { id: 'atkUp',   icon: '⚔️', name: '공세 강화',   desc: '명령 승리 피해 +18%',            max: 5 },
  { id: 'hpUp',    icon: '❤️', name: '군세 확장',   desc: '최대 체력 +25, 즉시 회복',       max: 5 },
  { id: 'scoutUp', icon: '🔍', name: '척후대 증원', desc: '정찰 토큰 +2 (즉시)',            max: 3 },
  { id: 'sigUp',   icon: '🎯', name: '예측 훈련',   desc: '강한 명령일수록 피해 +6%씩',     max: 4 },
  { id: 'shieldUp',icon: '🛡️', name: '철갑 보급',   desc: '철갑 방패 1개 지급',             max: 3 },
  { id: 'cardUp',  icon: '🃏', name: '예비 병력',   desc: '리필 시 각 명령 +1장 추가',      max: 2 },
  { id: 'critUp',  icon: '💥', name: '일기토 단련', desc: '장수 대결 피해 +30%',            max: 3 },
  { id: 'goldUp',  icon: '💰', name: '병참 확충',   desc: '웨이브 보상 골드 +40',             max: 4 },
  { id: 'healUp',  icon: '🌿', name: '야전 의술',   desc: '웨이브 시작 회복량 +15%',        max: 3 },
  // 만렙 이후에도 계속 고를 수 있는 반복 강화 (총 만렙 32 이후 대비)
  { id: 'atkEnd',  icon: '🗡️', name: '무한 공세',   desc: '명령 승리 피해 +8% (무제한)',     max: Infinity },
  { id: 'hpEnd',   icon: '💗', name: '무한 군세',   desc: '최대 체력 +15, 즉시 회복 (무제한)', max: Infinity },
  { id: 'critEnd', icon: '⚡', name: '무한 일기토', desc: '장수 대결 피해 +12% (무제한)',    max: Infinity }
];

