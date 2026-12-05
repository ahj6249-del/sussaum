// =====================================================================
// 천하통일 — 시작 시기(시나리오) 5개, 장수의 나이·등장·사망
// ---------------------------------------------------------------------
// 시나리오마다 세력·성 주인이 다르다. 장수는 그 해에 15세 이상이고 살아 있으면 등장한다.
// 어디에 속하는지는 ① 시나리오에 정해 둔 사람 ② 195년 소속(그 세력이 있으면)
// ③ 부모가 있는 세력(일족) ④ 익주·형주 출신 ⑤ 나라(위·촉·오) 순서로 정한다.
// 게임 중에는 15세가 되는 해 1월에 새 인재로 나타나고, 세상을 떠날 해가 되면 죽는다.
// =====================================================================

const CP_FACTIONS_195 = JSON.parse(JSON.stringify(CP_FACTIONS));
const CP_NEW_FAC_COLORS = {
  dong: '#be123c', han: '#d97706', kong: '#06b6d4', tao: '#7c3aed', liao: '#0f766e', shi: '#e879f9', meng: '#c2410c'
};

// 시나리오: 세력 [이름, 군주, 성들, 설명, 금, 군량]
const CP_SCENARIOS = [
  {
    id: 190, year: 190, month: 1, title: '반동탁연합', icon: '🔥',
    desc: '폭군 동탁이 낙양을 쥐고, 제후들이 연합군을 일으켰다. 유비 삼형제는 아직 공손찬 밑에 있다.',
    factions: {
      dong:    ['동탁', '동탁', ['luoyang', 'changan', 'anding', 'shangdang'], '낙양의 폭군. 여포·화웅·가후', 1500, 9000],
      yuan:    ['원소', '원소', ['nanpi'], '반동탁연합의 맹주. 안량·문추', 700, 5000],
      han:     ['한복', '한복', ['ye', 'jinyang'], '기주목. 장합·저수·심배가 있다', 900, 6000],
      cao:     ['조조', '조조', ['chenliu'], '의병을 일으킨 젊은 영웅', 500, 3000],
      gongsun: ['공손찬', '공손찬', ['beiping', 'ji'], '백마의종. 유비 삼형제가 의탁 중', 700, 4500],
      kong:    ['공융', '공융', ['beihai'], '북해의 명사', 500, 3500],
      tao:     ['도겸', '도겸', ['xiapi', 'xiaopei'], '서주목', 800, 5000],
      yuanshu: ['원술', '원술', ['wan', 'runan'], '남양의 부호', 1000, 6000],
      sun:     ['손견', '손견', ['changsha'], '강동의 호랑이. 정보·황개·한당', 600, 4000],
      biao:    ['유표', '유표', ['xiangyang'], '형주에 막 들어온 명사', 700, 5000],
      zhang:   ['유언', '유언', ['chengdu', 'zitong', 'jiangzhou'], '익주목', 800, 6000],
      ma:      ['마등', '마등', ['wuwei', 'tianshui'], '서량의 군벌. 한수와 함께', 500, 3500],
      liao:    ['공손도', '공손도', ['xiangping'], '요동의 실력자', 400, 3000]
    },
    kingdom: { w: null, s: null, o: null, g: null }, groups: { yi: 'zhang', jing: 'biao' },
    gens: {
      여포: 'dong', 장료: 'dong', 고순: 'dong', 화웅: 'dong', 이각: 'dong', 곽사: 'dong', 장제: 'dong', 이유: 'dong', 가후: 'dong',
      번주: 'dong', 우보: 'dong', 서영: 'dong', 호진: 'dong', 이숙: 'dong', 위속: 'dong', 후성: 'dong', 송헌: 'dong', 단외: 'dong',
      유비: 'gongsun', 관우: 'gongsun', 장비: 'gongsun', 간옹: 'gongsun', 조운: 'gongsun', 전해: 'gongsun',
      정보: 'sun', 황개: 'sun', 한당: 'sun', 조무: 'sun', 손책: 'sun', 오경: 'sun', 손분: 'sun', 손정: 'sun',
      주유: '-', 장소: '-', 장굉: '-', 주태: '-', 장흠: '-', 진무: '-', 태사자: '-', 주치: 'sun',
      저수: 'han', 심배: 'han', 장합: 'han', 고람: 'han', 국의: 'han', 경무: 'han', 민순: 'han',
      하후돈: 'cao', 하후연: 'cao', 조인: 'cao', 조홍: 'cao', 조순: 'cao', 악진: 'cao', 이전: 'cao',
      순욱: '-', 곽가: '-', 정욱: '-', 전위: '-', 허저: '-', 우금: '-', 만총: '-', 순유: '-',
      진궁: '-', 장패: 'tao', 조표: 'tao', 진등: 'tao', 진규: 'tao', 미축: 'tao', 손건: 'tao', 조굉: 'tao', 진란: 'yuanshu', 뇌박: 'yuanshu',
      유장: 'zhang', 장로: 'zhang', 한수: 'ma', 염행: 'ma', 장수: 'dong', 장양: '-', 마초: 'ma'
    }
  },
  { id: 195, year: 195, month: 1, title: '군웅할거', icon: '⚔️',
    desc: '동탁이 죽고 천하가 갈라졌다. 조조·원소·여포·손책이 저마다 땅을 넓힌다.', base195: true,
    kingdom: { w: 'cao', s: null, o: 'sun', g: null }, groups: { yi: 'zhang', jing: 'biao' }, gens: {} },
  {
    id: 200, year: 200, month: 1, title: '관도대전', icon: '🏹',
    desc: '하북을 통일한 원소와 중원의 조조가 관도에서 맞선다. 유비는 여남에서 기회를 엿본다.',
    factions: {
      cao:   ['조조', '조조', ['xuchang', 'chenliu', 'qiao', 'puyang', 'xiapi', 'xiaopei', 'luoyang', 'wan', 'henei', 'shouchun', 'changan'], '중원의 패자', 1800, 14000],
      yuan:  ['원소', '원소', ['ye', 'nanpi', 'pingyuan', 'beihai', 'ji', 'beiping', 'jinyang', 'shangdang'], '하북 4주의 대세력', 2200, 16000],
      liu:   ['유비', '유비', ['runan'], '여남의 유랑 군주. 관우·장비·조운', 400, 2500],
      sun:   ['손책', '손책', ['jianye', 'wu', 'kuaiji', 'lujiang', 'chaisang'], '강동을 평정한 소패왕', 1200, 8000],
      biao:  ['유표', '유표', ['xiangyang', 'jiangling', 'jiangxia', 'changsha', 'wuling', 'lingling', 'guiyang', 'xinye'], '형주 8군', 1600, 13000],
      zhang: ['유장', '유장', ['chengdu', 'zitong', 'jiangzhou', 'yongan'], '익주목', 1000, 9000],
      lu:    ['장로', '장로', ['hanzhong'], '한중의 오두미도', 500, 4000],
      ma:    ['마등', '마등', ['wuwei', 'tianshui', 'anding', 'xiping'], '서량 기병', 700, 5000],
      liao:  ['공손도', '공손도', ['xiangping'], '요동의 실력자', 500, 3500],
      shi:   ['사섭', '사섭', ['jiaozhi', 'nanhai'], '교주의 학자 군주', 700, 5000]
    },
    kingdom: { w: 'cao', s: null, o: 'sun', g: null }, groups: { yi: 'zhang', jing: 'biao' },
    gens: {
      관우: 'liu', 장비: 'liu', 조운: 'liu', 간옹: 'liu', 손건: 'liu', 미축: 'liu', 미방: 'liu', 진도: 'liu', 유벽: 'liu', 공도: 'liu',
      장료: 'cao', 장수: 'cao', 가후: 'cao', 진등: 'cao', 장패: 'cao', 서황: 'cao', 손관: 'cao', 허유: 'yuan', 장합: 'yuan', 고람: 'yuan'
    }
  },
  {
    id: 208, year: 208, month: 9, title: '적벽대전', icon: '🌊',
    desc: '하북과 형주를 손에 넣은 조조가 남하한다. 유비와 손권은 손을 잡을 수밖에 없다.',
    factions: {
      cao:   ['조조', '조조', ['xuchang', 'chenliu', 'qiao', 'puyang', 'xiapi', 'xiaopei', 'runan', 'luoyang', 'wan', 'henei', 'shouchun', 'changan',
        'ye', 'nanpi', 'pingyuan', 'beihai', 'ji', 'beiping', 'jinyang', 'shangdang', 'xiangyang', 'xinye', 'jiangling', 'shangyong'], '천하의 3분의 2를 쥔 승상', 4000, 30000],
      sun:   ['손권', '손권', ['jianye', 'wu', 'kuaiji', 'lujiang', 'chaisang', 'jianan'], '강동의 젊은 군주. 주유·노숙', 1500, 10000],
      liu:   ['유비', '유비', ['jiangxia'], '강하로 몰린 유비. 제갈량을 얻었다', 500, 3000],
      zhang: ['유장', '유장', ['chengdu', 'zitong', 'jiangzhou', 'yongan', 'jianning'], '익주목', 1200, 10000],
      lu:    ['장로', '장로', ['hanzhong'], '한중의 오두미도', 600, 4500],
      ma:    ['마등', '마등', ['wuwei', 'tianshui', 'anding', 'xiping', 'wudu'], '서량. 마초·한수', 800, 6000],
      liao:  ['공손강', '공손강', ['xiangping'], '요동', 500, 3500],
      shi:   ['사섭', '사섭', ['jiaozhi', 'nanhai'], '교주', 800, 5500]
    },
    kingdom: { w: 'cao', s: 'liu', o: 'sun', g: null }, groups: { yi: 'zhang', jing: '-' },
    gens: {
      관우: 'liu', 장비: 'liu', 조운: 'liu', 제갈량: 'liu', 간옹: 'liu', 손건: 'liu', 미축: 'liu', 미방: 'liu', 관평: 'liu', 유봉: 'liu',
      진도: 'liu', 유기: 'liu', 이적: 'liu', 서서: 'cao', 장로: 'lu', 한수: 'ma', 마초: 'ma', 마대: 'ma', 방덕: 'ma',
      한현: '-', 김선: '-', 유도: '-', 조범: '-', 형도영: '-', 채모: 'cao', 장윤: 'cao', 문빙: 'cao', 괴월: 'cao', 괴량: 'cao', 왕찬: 'cao', 유종: 'cao'
    }
  },
  {
    id: 221, year: 221, month: 4, title: '삼국정립', icon: '👑',
    desc: '조비가 위를 세우고, 유비가 촉한의 황제가 되었다. 손권의 오와 함께 천하가 셋으로 나뉜다.',
    factions: {
      cao:  ['위', '조비', ['xuchang', 'chenliu', 'qiao', 'puyang', 'xiapi', 'xiaopei', 'runan', 'luoyang', 'wan', 'henei', 'shouchun', 'changan', 'ye', 'nanpi',
        'pingyuan', 'beihai', 'ji', 'beiping', 'jinyang', 'shangdang', 'xiangyang', 'xinye', 'shangyong', 'tianshui', 'anding', 'wuwei', 'xiping'], '조비의 위. 북방 전체', 4500, 34000],
      liu:  ['촉', '유비', ['chengdu', 'zitong', 'jiangzhou', 'yongan', 'hanzhong', 'wudu', 'jianning', 'yongchang'], '유비의 촉한. 제갈량·조운', 1800, 14000],
      sun:  ['오', '손권', ['jianye', 'wu', 'kuaiji', 'lujiang', 'chaisang', 'jianan', 'jiangxia', 'jiangling', 'wuling', 'changsha', 'lingling', 'guiyang', 'nanhai', 'jiaozhi'], '손권의 오. 육손', 2500, 20000],
      liao: ['공손공', '공손공', ['xiangping'], '요동', 500, 3500],
      meng: ['남만', '맹획', ['yunnan'], '남만왕 맹획과 축융', 500, 4000]
    },
    kingdom: { w: 'cao', s: 'liu', o: 'sun', g: null }, groups: {}, noRaw: true,
    gens: {
      축융: 'meng', 올돌골: 'meng', 목록대왕: 'meng', 대래동주: 'meng', 맹우: 'meng', 화만: 'meng', 동도나: 'meng', 아회남: 'meng',
      금환삼결: 'meng', 아단: 'meng', 타사대왕: 'meng', 망아장: 'meng', 공손연: 'liao', 공손황: 'liao', 사섭: 'sun', 장춘화: 'cao'
    }
  }
];

// 처음부터 부부 [남편, 아내, 혼인한 해]
const CP_COUPLE_NAMES = [
  ['조조', '변씨', 180], ['유비', '감부인', 194], ['유표', '채부인', 190], ['여포', '엄씨', 188], ['손책', '대교', 199], ['주유', '소교', 199],
  ['조비', '견씨', 204], ['사마의', '장춘화', 205], ['제갈량', '황월영', 200], ['맹획', '축융', 200], ['유비', '손상향', 209], ['유선', '장성채', 223]
];

// ---------- 도우미 ----------
function cpHashPick(id, arr, salt) { return arr[Math.floor(chibiHash(id + (salt || ''))() * arr.length)]; }
function cpAlive(id, year) { const g = CPG[id]; return g && g.born + 15 <= year && g.died >= year; }
function cpLoadFactions(s) {
  for (const k of Object.keys(CP_FACTIONS)) delete CP_FACTIONS[k];
  Object.assign(CP_FACTIONS, s.facDefs || JSON.parse(JSON.stringify(CP_FACTIONS_195)), s.custom || {});
  if (!s.facDefs) s.facDefs = Object.fromEntries(Object.keys(CP_FACTIONS).filter(k => !k.startsWith('pc_')).map(k => [k, CP_FACTIONS[k]]));
}

// 시나리오로 새 게임 상태 만들기 (pid·me 는 나중에 넣는다)
function cpScenarioState(scnId) {
  const S = CP_SCENARIOS.find(x => x.id === scnId) || CP_SCENARIOS[1];
  const year = S.year;
  const facDefs = {}, owner = {};
  if (S.base195) {
    Object.assign(facDefs, JSON.parse(JSON.stringify(CP_FACTIONS_195)));
    CP_CITIES_RAW.forEach(r => { owner[r[0]] = r[4]; });
  } else {
    for (const k in S.factions) {
      const [name, ruler, cities, desc, gold, food] = S.factions[k];
      facDefs[k] = { name, ruler: CP_NAME_ID[ruler], color: (CP_FACTIONS_195[k] || {}).color || CP_NEW_FAC_COLORS[k], gold, food, desc };
      cities.forEach(c => { owner[c] = k; });
    }
  }
  const s = {
    v: CP_VERSION, year, month: S.month, scn: S.id, player: null, pid: null,
    factions: {}, cities: {}, gens: {}, pending: [], news: [], over: false,
    me: null, bonus: {}, custom: {}, facDefs, dead: {}, kids: [], extraGens: {}, kidSeq: 0
  };
  cpLoadFactions(s);
  for (const k in facDefs) s.factions[k] = { gold: facDefs[k].gold, food: facDefs[k].food, alive: true };
  const capital = {};
  for (const k in facDefs) capital[k] = S.base195 ? (CPG[facDefs[k].ruler] || {}).startCity : S.factions[k][2][0];
  CP_CITIES_RAW.forEach(r => {
    const o = owner[r[0]] || null;
    let sold = r[5];
    if (!S.base195) sold = o ? Math.max(2500, r[5]) + (capital[o] === r[0] ? 2500 : 0) + Math.floor((year - 190) * 80) : Math.min(r[5], 2500);
    s.cities[r[0]] = { owner: o, soldiers: sold, train: o ? 50 : 35, commerce: r[6], farm: r[7], wall: r[8], order: o ? 60 : 50, base: Math.min(r[5], 3000) };
  });

  // 누가 어느 세력에 속하는가
  const rulerOf = {};
  for (const k in facDefs) rulerOf[facDefs[k].ruler] = k;
  const present = Object.keys(CPG).filter(id => !CPG[id].extra && cpAlive(id, year));
  const facOf = {}, explicit = {};
  present.forEach(id => {
    const g = CPG[id];
    let f;
    if (rulerOf[id]) { f = rulerOf[id]; explicit[id] = true; }
    else if (S.gens[g.name] !== undefined) { f = S.gens[g.name] === '-' ? null : S.gens[g.name]; explicit[id] = true; }
    else if (!S.noRaw && g.startFaction && facDefs[g.startFaction]) f = g.startFaction;
    else if (CP_YI_GROUP.includes(g.name) && S.groups.yi !== undefined) f = S.groups.yi === '-' ? null : S.groups.yi;
    else if (CP_JING_GROUP.includes(g.name) && S.groups.jing !== undefined) f = S.groups.jing === '-' ? null : S.groups.jing;
    else {
      // 아직 섬길 주군을 찾지 못한 사람도 있다 (초반일수록 재야가 많다)
      const rate = { 190: 0.3, 195: 0.45, 200: 0.65, 208: 0.85, 221: 1 }[S.id];
      f = chibiHash(id + 'k')() < rate ? S.kingdom[g.kingdom] || null : null;
    }
    if (S.base195 && g.startFaction !== undefined && g.raw) f = g.startFaction;  // 195년은 원래 자료 그대로
    facOf[id] = f && facDefs[f] ? f : null;
  });
  // 부모가 있는 세력으로 (일족)
  present.forEach(id => {
    const p = CPG[id].parent && CP_NAME_ID[CPG[id].parent];
    if (!explicit[id] && !(S.base195 && CPG[id].raw) && p && facOf[p] !== undefined && facOf[p]) facOf[id] = facOf[p];
  });
  // 자리 잡기
  const citiesOf = {};
  for (const c in s.cities) if (s.cities[c].owner) (citiesOf[s.cities[c].owner] = citiesOf[s.cities[c].owner] || []).push(c);
  const order = present.slice().sort((a, b) => (rulerOf[b] ? 1 : 0) - (rulerOf[a] ? 1 : 0));
  order.forEach(id => {
    const g = CPG[id], f = facOf[id];
    let city;
    if (f) {
      const mine = citiesOf[f];
      const p = g.parent && CP_NAME_ID[g.parent];
      if (rulerOf[id]) city = capital[f];
      else if (g.startCity && s.cities[g.startCity] && s.cities[g.startCity].owner === f) city = g.startCity;
      else if (p && s.gens[p] && s.gens[p].faction === f) city = s.gens[p].city;
      else city = chibiHash(id + 'c')() < 0.35 ? capital[f] : cpHashPick(id, mine, 'c2');
    } else {
      city = g.startCity && s.cities[g.startCity] ? g.startCity : cpHashPick(id, Object.keys(CP_CITY), 'h');
    }
    const kin = f && (rulerOf[id] || CP_KIN[id] === f || (g.parent && CP_NAME_ID[g.parent] && facOf[CP_NAME_ID[g.parent]] === f)) ? f : null;
    s.gens[id] = { faction: f, city, prisoner: false, acted: false, loyalty: kin ? 100 : 68 + cpRand(28), kin };
  });
  cpFamilyInit(s);
  return s;
}

// 15세가 된 인재가 나타난다 (게임 중, 매년 1월)
function cpSpawn(id) {
  const g = CPG[id];
  const p = g.parent && CP_NAME_ID[g.parent];
  const pg = p && cp.gens[p];
  let f = null, city = g.startCity && cp.cities[g.startCity] ? g.startCity : cpHashPick(id, Object.keys(CP_CITY), 'h');
  if (pg && pg.faction && !pg.prisoner) { f = pg.faction; city = pg.city; }
  cp.gens[id] = { faction: f, city, prisoner: false, acted: false, loyalty: f ? 100 : 70, kin: f };
  // 어릴 때 내가 가르친 만큼 (절반) 능력이 오른다
  const edu = cp.rkidEdu && cp.rkidEdu[id];
  if (edu) ['atk', 'def', 'int'].forEach(k => { for (let i = 0; i < Math.floor(edu[k] / 2); i++) cpBonus(id, k, 1); });
  if (p === cp.pid) cp.me.friends[id] = 100;
  const myF = cpMyFaction();
  if ((f && f === myF) || (cp.cities[city].owner && cp.cities[city].owner === myF) || (pg && p === cp.pid)) {
    cpNews(`🌱 ${f ? cpFacSpan(f) + '의 ' : ''}<b>${g.name}</b>(15세)${josa(g.name, '가')} ${CP_CITY[city].name}에 나타났습니다.${f ? ` (${CPG[p].name}의 자식)` : ' 재야 인재입니다.'}`);
  }
}

// 장수가 세상을 떠난다
function cpKill(id) {
  const g = cp.gens[id], d = CPG[id];
  if (!g) return;
  const fac = g.faction, age = cpAge(id);
  if (g.spouse && cp.gens[g.spouse]) cp.gens[g.spouse].spouse = null;
  delete cp.gens[id];
  cp.dead[id] = true;
  cp.pending = cp.pending.filter(p => p.gen !== id);
  const famous = d.atk >= 40 || d.int >= 88 || (fac && CP_FACTIONS[fac] && CP_FACTIONS[fac].ruler === id);
  if (id === cp.pid || (fac && fac === cpMyFaction()) || famous || cp.me.friends[id] >= 50) {
    cpNews(`🕯️ <b>${d.name}</b>${josa(d.name, '가')} ${age}세로 세상을 떠났습니다.`);
  }
  if (fac && CP_FACTIONS[fac] && CP_FACTIONS[fac].ruler === id) cpSuccession(fac, id);
  if (id === cp.pid) cpHeir(id);
}

// 군주가 죽으면 자식이나 가장 뛰어난 장수가 뒤를 잇는다
function cpSuccession(fac, oldId) {
  const gens = cpGensOf(fac).filter(x => x !== oldId);
  if (!gens.length) {
    cpCitiesOf(fac).forEach(c => { cp.cities[c].owner = null; });
    cp.factions[fac].alive = false;
    cpNews(`💀 ${cpFacSpan(fac)} 세력이 뒤를 이을 사람이 없어 무너졌습니다.`);
    return;
  }
  const kids = cpAllKidsOf(oldId);
  const heir = gens.filter(x => kids.includes(x)).sort((a, b) => CPG[a].born - CPG[b].born)[0]
    || gens.filter(x => cp.gens[x].kin === fac).sort((a, b) => (CPG[b].atk + CPG[b].int) - (CPG[a].atk + CPG[a].int))[0]
    || gens.sort((a, b) => (CPG[b].atk + CPG[b].int + CPG[b].def) - (CPG[a].atk + CPG[a].int + CPG[a].def))[0];
  CP_FACTIONS[fac].ruler = heir;
  const oldName = CP_FACTIONS[fac].name;
  if (oldName === CPG[oldId].name) CP_FACTIONS[fac].name = CPG[heir].name;  // 군주 이름을 딴 세력은 이름도 바뀐다
  CPG[oldId].ruler = false; CPG[heir].ruler = true;
  cp.gens[heir].loyalty = 100; cp.gens[heir].kin = fac;
  cpNews(`👑 <b>${CPG[heir].name}</b>${josa(CPG[heir].name, '가')} ${CPG[oldId].name}의 뒤를 이어 군주가 되었습니다.${oldName !== CP_FACTIONS[fac].name ? ` (${oldName} → ${cpFacSpan(fac)})` : ''}`);
}

// 내 장수가 죽으면 다 큰 자식이 가문을 잇는다
function cpHeir(oldId) {
  const kids = cpAllKidsOf(oldId).filter(x => cp.gens[x]);
  if (!kids.length) { cp.heirless = true; return; }
  const heir = kids.sort((a, b) => CPG[a].born - CPG[b].born)[0];
  cp.pid = heir;
  cp.me.ap = 0; cp.me.mission = null; cp.me.governor = null;
  cp.me.merit = Math.floor(cp.me.merit / 2);
  cp.me.friends[heir] = 0;
  cpNews(`🏮 가문을 이어 <b>${CPG[heir].name}</b>${josa(CPG[heir].name, '로')} 이야기가 계속됩니다.`);
}

// 매달: 나이 든 장수의 죽음, 1월에는 새 인재
function cpLifeMonthly() {
  cp.dead = cp.dead || {};
  for (const id of Object.keys(cp.gens)) {
    const d = CPG[id];
    if (!d || cp.year < d.died) continue;
    if (Math.random() < (cp.year > d.died ? 0.5 : 0.1)) cpKill(id);
  }
  if (cp.month === 1) {
    for (const id in CPG) {
      if (CPG[id].extra || cp.gens[id] || cp.dead[id]) continue;
      if (cpAlive(id, cp.year)) cpSpawn(id);
    }
  }
}
