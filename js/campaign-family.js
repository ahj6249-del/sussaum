// =====================================================================
// 천하통일 — 결혼·출산·육아
// ---------------------------------------------------------------------
//   💍 구혼: 같은 성에 있는 친밀 높은 이성 장수에게 청혼 (행동력 1, 금 100)
//   👶 출산: 부부가 같은 성에 있으면 매달 아이가 생길 수 있다 (이름은 내가 고른다)
//   🧸 육아: 아이에게 무예·병법·학문을 가르친다 (행동력 1). 가르친 만큼 커서 강해진다
//   🎓 성인: 아이는 15세가 되면 장수가 되어 부모 세력에 들어온다 (일족: 충성 100)
// 명단에 있는 역사 속 자식(조비·관흥 등)은 15세가 되는 해에 나타난다. 내 자식이면 미리 가르칠 수 있다.
// =====================================================================

const CP_GROW = 100 / 180;    // 한 달에 자라는 정도 (100 이면 15세 성인) → 180개월
const CP_MAX_KIDS = 6;        // 한 부부가 낳는 아이 수 한도
const CP_EDU_CAP = { atk: 12, def: 6, int: 25 };
const CP_EDU_NAMES = { atk: '🗡️ 무예', def: '🛡️ 병법', int: '📚 학문' };
const CP_SURNAME2 = ['제갈', '하후', '사마', '공손', '태사', '황보', '순우', '사마'];
const CP_GIVEN_M = ['평', '흥', '포', '통', '준', '현', '진', '강', '충', '의', '무', '성', '휘', '소', '건', '찬', '량', '수', '윤', '표', '호', '패', '익', '영', '훈', '형', '선', '담', '경', '승'];
const CP_GIVEN_F = ['란', '화', '월', '희', '설', '연', '향', '옥', '령', '아', '은', '미', '선', '소', '채', '영', '주', '현', '하', '진'];

// ---------- 도우미 ----------
function cpAge(id) { return CPG[id] ? cp.year - CPG[id].born : 0; }
function cpFemale(id) { return !!(CPG[id] && CPG[id].female); }
function cpSpouse(id) { return cp.gens[id] ? cp.gens[id].spouse || null : null; }
function cpKidsOf(id) { return (cp.kids || []).filter(k => k.father === id || k.mother === id); }
function cpAllKidsOf(id) {
  // 아직 어린 아이 + 다 커서 장수가 된 아이
  return [...new Set(Object.keys(cp.extraGens || {}).filter(x => cp.extraGens[x].father === id || cp.extraGens[x].mother === id)
    .concat(CP_KIDS_OF[id] || []))];
}
// 아직 15세가 안 된 역사 속 자식 (가르칠 수 있다)
function cpYoungRosterKids(id) {
  cp.rkidEdu = cp.rkidEdu || {};
  return (CP_KIDS_OF[id] || []).filter(x => !cp.gens[x] && !(cp.dead || {})[x] && CPG[x].born <= cp.year && CPG[x].born + 15 > cp.year)
    .map(x => ({ id: x, name: CPG[x].name, female: CPG[x].female, rid: true, born: CPG[x].born,
      edu: cp.rkidEdu[x] = cp.rkidEdu[x] || { atk: 0, def: 0, int: 0 }, fac: cpMyGen().faction }));
}
function cpSurname(id) {
  const n = CPG[id].name;
  const two = CP_SURNAME2.find(s => n.startsWith(s));
  return two || n[0];
}
function cpKidChibi(k, size) {
  return `<span class="cp-kid">${chibiSVG({ id: k.id, kid: true, female: k.female, color: k.fac ? cpFacColor(k.fac) : '#a8a29e' }, Math.round(size * 0.8))}</span>`;
}
function cpKidAge(k) { return k.rid ? cp.year - k.born : Math.min(15, Math.floor(k.grow * 15 / 100)); }

// 새 게임: 처음부터 부부인 사람과 어린 아이들
function cpFamilyInit(s, migrate) {
  s.kids = [];
  s.extraGens = s.extraGens || {};
  s.kidSeq = s.kidSeq || 0;
  CP_COUPLE_NAMES.forEach(([hn, wn, y]) => {
    const h = CP_NAME_ID[hn], w = CP_NAME_ID[wn];
    if (y <= s.year && s.gens[h] && s.gens[w] && !s.gens[h].spouse && !s.gens[w].spouse) { s.gens[h].spouse = w; s.gens[w].spouse = h; }
  });
  void migrate;
}

// 저장에서 장수가 된 아이들 되살리기
function cpClearExtras() {
  for (const id in CPG) if (CPG[id].extra) { delete CPG[id]; delete CPG_BASE[id]; }
}
function cpRestoreExtras() {
  cpClearExtras();
  for (const id in (cp.extraGens || {})) cpRegisterGen(cp.extraGens[id]);
}
function cpRegisterGen(d) {
  CPG[d.id] = { id: d.id, name: d.name, atk: d.atk, def: d.def, int: d.int, ruler: false, female: d.female,
    startFaction: null, startCity: d.city, born: d.born, extra: true };
  CPG_BASE[d.id] = { atk: d.atk, def: d.def, int: d.int, ruler: false };
}

// =====================================================================
// 구혼
// =====================================================================
function cpProposeChance(x) {
  const pid = cp.pid;
  let ch = (cpFriend(x) - 40) / 60 + cp.me.fame / 400;
  if (cp.gens[x].faction && cp.gens[x].faction !== cpMyGen().faction) ch -= 0.15;
  if (CPG[x].ruler) ch -= 0.2;
  if (cpRole() === 'ruler') ch += 0.1;
  if (cpAge(x) - cpAge(pid) > 15 || cpAge(pid) - cpAge(x) > 25) ch -= 0.15;
  return cpClamp(ch, 0.03, 0.95);
}
function cpMarryCandidates() {
  const pid = cp.pid, here = cpMyGen().city, fem = cpFemale(pid);
  return Object.keys(cp.gens).filter(x => {
    const g = cp.gens[x];
    return x !== pid && g.city === here && !g.prisoner && !g.spouse && cpFemale(x) !== fem && cpAge(x) >= 15 &&
      !cpAllKidsOf(pid).includes(x);
  });
}
function cpHeroMarry() {
  if (cpSpouse(cp.pid)) { showToast('이미 배우자가 있습니다'); return; }
  const list = cpMarryCandidates();
  if (!list.length) { showToast('이 성에는 혼인할 수 있는 상대가 없습니다. 다른 성으로 가 보세요'); return; }
  cpPicker('💍 구혼', '친밀이 높을수록, 명성이 높을수록 잘 받아들여집니다. 금 100 (혼례 비용)', list
    .sort((a, b) => cpFriend(b) - cpFriend(a)).map(x => {
      const ch = cpProposeChance(x);
      return {
        html: `${cpChibi(x, 36)}<span class="cp-pi-main">${CPG[x].name} <small>${cpAge(x)}세</small> ${cp.gens[x].faction ? cpFacSpan(cp.gens[x].faction) : '<span class="cp-tag free">재야</span>'}</span>
          <span class="cp-pi-side">친밀 <b>${cpFriend(x)}</b><br>받아들일 확률 ${Math.round(ch * 100)}%</span>`,
        fn: () => {
          const purse = cpRole() === 'ruler' ? cp.factions[cp.player] : cp.me;
          if (purse.gold < 100) { showToast('💰 혼례 비용(금 100)이 부족합니다'); return; }
          if (!cpUseAP()) return;
          if (Math.random() >= ch) {
            cpAddFriend(x, -5);
            cpHeroDone(null, ['💔 구혼 실패', [`${CPG[x].name}${josa(CPG[x].name, '가')} 정중히 거절했습니다. 교류로 더 가까워져 보세요.`]]);
            return;
          }
          purse.gold -= 100;
          cpWed(cp.pid, x);
          const lines = [`🎉 <b>${CPG[cp.pid].name}</b>${josa(CPG[cp.pid].name, '와')} <b>${CPG[x].name}</b>${josa(CPG[x].name, '가')} 부부가 되었습니다!`];
          const myF = cpMyGen().faction;
          if (myF && cp.gens[x].faction !== myF && !CPG[x].ruler) {
            cpJoin(x, myF, cpMyGen().city, 100);
            cp.gens[x].kin = myF;
            lines.push(`${CPG[x].name}${josa(CPG[x].name, '가')} 우리 세력에 들어왔습니다 (일족: 충성 100).`);
          }
          lines.push('같은 성에 함께 있으면 아이가 생길 수 있습니다. 👪 가족에서 확인하세요.');
          cpAddFame(5);
          cpHeroDone(null, ['💍 혼인', lines]);
        }
      };
    }));
}
function cpWed(a, b) {
  cp.gens[a].spouse = b; cp.gens[b].spouse = a;
  cp.me.friends[a === cp.pid ? b : a] = 100;
}

// =====================================================================
// 가족 화면 · 육아
// =====================================================================
function cpShowFamily() {
  const pid = cp.pid, sp = cpSpouse(pid);
  const kids = cpKidsOf(pid).concat(cpYoungRosterKids(pid));
  const grown = cpAllKidsOf(pid).filter(x => cp.gens[x]);
  const items = [];
  if (sp) items.push({
    html: `${cpChibi(sp, 36)}<span class="cp-pi-main">💍 ${CPG[sp].name} <small>${cpAge(sp)}세</small></span><span class="cp-pi-side">📍 ${CP_CITY[cp.gens[sp].city].name}${cp.gens[sp].city === cpMyGen().city ? ' (함께 있음)' : ' (떨어져 있음)'}</span>`,
    fn: () => cpSelectCity(cp.gens[sp].city)
  });
  kids.forEach(k => items.push({
    html: `${cpKidChibi(k, 36)}<span class="cp-pi-main">${k.female ? '👧' : '👦'} ${k.name} <small>${cpKidAge(k)}세</small></span>
      <span class="cp-pi-side">${15 - cpKidAge(k)}년 뒤 장수 · 무예 ${k.edu.atk} 병법 ${k.edu.def} 학문 ${k.edu.int}<br>🧸 눌러서 가르치기</span>`,
    fn: () => cpTeach(k)
  }));
  grown.forEach(x => items.push({
    html: `${cpChibi(x, 36)}<span class="cp-pi-main">🎓 ${CPG[x].name} <small>${cpAge(x)}세</small></span><span class="cp-pi-side">무 ${CPG[x].atk} · 통 ${CPG[x].def} · 지 ${CPG[x].int}<br>📍 ${CP_CITY[cp.gens[x].city].name}</span>`,
    fn: () => cpSelectCity(cp.gens[x].city)
  }));
  const sub = sp
    ? (kids.length || grown.length ? '아이는 15세가 되면 장수가 되어 우리 세력에 들어옵니다' : '같은 성에 함께 있으면 아이가 생길 수 있습니다')
    : '아직 배우자가 없습니다. 친밀한 이성 장수에게 💍 구혼해 보세요';
  cpPicker(`👪 ${CPG[pid].name}의 가족 <small>(${cpAge(pid)}세)</small>`, sub, items);
}

function cpTeach(k) {
  cpPicker(`🧸 ${k.name} 가르치기`, `내 능력이 높을수록 잘 배웁니다. 행동력 1 · 지금 ${cpKidAge(k)}세`, Object.keys(CP_EDU_NAMES).map(key => {
    const full = k.edu[key] >= CP_EDU_CAP[key];
    return {
      disabled: full,
      html: `<span class="cp-pi-main">${CP_EDU_NAMES[key]}</span><span class="cp-pi-side">${k.edu[key]} / ${CP_EDU_CAP[key]}${full ? ' (다 배움)' : ''}</span>`,
      fn: () => {
        if (!cpUseAP()) return;
        const me = CPG[cp.pid];
        const v = key === 'atk' ? 1 + (me.atk >= 35 ? 2 : 1) + cpRand(2)
          : key === 'def' ? 1 + (me.def >= 18 ? 1 : 0)
          : 2 + Math.floor(me.int / 30) + cpRand(2);
        k.edu[key] = Math.min(CP_EDU_CAP[key], k.edu[key] + v);
        const line = { atk: '목검을 들고 함께 땀을 흘렸습니다', def: '모래판에 진을 그리며 병법을 가르쳤습니다', int: '등불 아래서 함께 책을 읽었습니다' }[key];
        cpHeroDone(`🧸 ${k.name}: ${line}. ${CP_EDU_NAMES[key]} +${v}`);
      }
    };
  }));
}

// =====================================================================
// 매달: 아이가 태어나고, 자라고, 장수가 된다
// =====================================================================
let cpNameQueue = [];   // 이번 달 태어난 내 아이 (이름 고르기)

function cpFamilyMonthly() {
  cp.kids = cp.kids || [];
  // 출산
  const seen = {};
  for (const id in cp.gens) {
    const sp = cp.gens[id].spouse;
    if (!sp || seen[id] || !cp.gens[sp] || !CPG[id] || !CPG[sp]) continue;
    seen[id] = seen[sp] = true;
    const mother = cpFemale(id) ? id : sp, father = mother === id ? sp : id;
    const mg = cp.gens[mother], fg = cp.gens[father];
    if (mg.prisoner || fg.prisoner) continue;
    const age = cpAge(mother);
    if (age < 15 || age > 42) continue;
    const mine = father === cp.pid || mother === cp.pid;
    const n = cpKidsOf(father).filter(k => k.mother === mother).length + Object.keys(cp.extraGens || {}).filter(x => cp.extraGens[x].mother === mother).length;
    if (n >= CP_MAX_KIDS) continue;
    const together = mg.city === fg.city;
    if (!mine) continue;  // 다른 장수의 자식은 명단(역사)대로 나타난다
    const p = together ? 0.14 : 0.03;
    if (Math.random() >= p) continue;
    const female = Math.random() < 0.45;
    const k = {
      id: 'kid' + (++cp.kidSeq), father, mother, female, grow: 0,
      edu: { atk: 0, def: 0, int: 0 }, fac: fg.faction || mg.faction || null,
      name: cpSurname(father) + (female ? CP_GIVEN_F : CP_GIVEN_M)[cpRand(female ? CP_GIVEN_F.length : CP_GIVEN_M.length)]
    };
    cp.kids.push(k);
    if (mine) { cpNameQueue.push(k); cpNews(`👶 <b>${k.female ? '딸' : '아들'}</b>이 태어났습니다! 축하합니다!`); }
    else if (fg.faction && fg.faction === cpMyFaction()) cpNews(`👶 ${CPG[father].name}${josa(CPG[father].name, '와')} ${CPG[mother].name} 사이에 아이가 태어났습니다.`);
  }
  // 성장 → 성인
  cp.kids.slice().forEach(k => {
    k.grow += CP_GROW;
    if (k.grow < 100) return;
    cp.kids.splice(cp.kids.indexOf(k), 1);
    cpComeOfAge(k);
  });
}

function cpComeOfAge(k) {
  const parent = cp.gens[k.father] ? k.father : k.mother;
  const pg = cp.gens[parent] || cp.gens[k.mother];
  let atk, def, int;
  if (k.fixed) {
    [atk, def, int] = k.fixed;
    atk += Math.floor(k.edu.atk / 2); def += Math.floor(k.edu.def / 2); int += Math.floor(k.edu.int / 2);
  } else {
    const avg = key => {
      const ps = [k.father, k.mother].filter(x => CPG[x]).map(x => CPG[x][key]);
      return ps.reduce((a, b) => a + b, 0) / Math.max(1, ps.length);
    };
    const best = key => Math.max(...[k.father, k.mother].filter(x => CPG[x]).map(x => CPG[x][key]));
    atk = Math.round((avg('atk') + best('atk')) / 2 * 0.8) + k.edu.atk + cpRand(5);
    def = Math.round((avg('def') + best('def')) / 2 * 0.85) + k.edu.def + cpRand(3);
    int = Math.round((avg('int') + best('int')) / 2 * 0.8) + k.edu.int + cpRand(8);
  }
  atk = cpClamp(atk, 5, 48); def = cpClamp(def, 6, 24); int = cpClamp(int, 5, 100);
  const city = pg ? pg.city : CP_CITY_LIST()[0];
  const d = { id: k.id, name: k.name, atk, def, int, female: k.female, born: cp.year - 15, city, father: k.father, mother: k.mother };
  cp.extraGens[k.id] = d;
  cpRegisterGen(d);
  const fac = pg && !pg.prisoner ? pg.faction : null;
  cp.gens[k.id] = { faction: fac, city, prisoner: false, acted: true, loyalty: 100, kin: fac };
  const mine = k.father === cp.pid || k.mother === cp.pid;
  if (mine) {
    cp.me.friends[k.id] = 100;
    cpNews(`🎓 <b>${k.name}</b>${josa(k.name, '가')} 어른이 되어 장수가 되었습니다! 무 ${atk} · 통 ${def} · 지 ${int}${fac ? ` (${cpFacName(fac)} 일족)` : ''}`);
  } else if (fac && fac === cpMyFaction()) {
    cpNews(`🎓 ${CPG[parent] ? CPG[parent].name + '의 자식 ' : ''}<b>${k.name}</b>${josa(k.name, '가')} 장수가 되었습니다.`);
  }
}
function CP_CITY_LIST() { return Object.keys(CP_CITY); }

// 이번 달 태어난 내 아이 이름 짓기
function cpFamilyAfterMonth() {
  const k = cpNameQueue.shift();
  if (!k) return;
  const pool = k.female ? CP_GIVEN_F : CP_GIVEN_M;
  const names = new Set([k.name]);
  while (names.size < 4) names.add(cpSurname(k.father) + pool[cpRand(pool.length)]);
  cpPicker(`👶 ${k.female ? '딸' : '아들'}의 이름을 지어 주세요`, `${CPG[k.father].name}${k.mother ? ` · ${CPG[k.mother].name}` : ''}의 아이`, [...names].map(n => ({
    html: `${cpKidChibi(k, 34)}<span class="cp-pi-main">${n}</span>`,
    fn: () => { k.name = n; cpSave(); cpRenderMap(); showToast(`👶 ${n}! 건강하게 자라렴`); cpFamilyAfterMonth(); }
  })));
}
