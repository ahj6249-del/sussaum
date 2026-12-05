// =====================================================================
// 천하통일 — 장수제 (장수 한 명이 되어 플레이)
// ---------------------------------------------------------------------
// 아무 장수나 골라 시작한다.
//   군주: 세력 전체를 지휘 (성 명령) + 개인 행동
//   신하: 임무로 공적을 쌓아 관직이 오른다. 진언으로 출진, 장군이 되면 태수, 독립도 가능
//   재야: 떠돌며 단련·교류하다가 사관(벼슬)하거나 중립 성에서 거병
//   포로: 투항하거나 거절하고 풀려난다
// 매달 행동력 3. 성 명령(군주·태수)은 행동력을 쓰지 않고 장수들의 행동을 쓴다.
// =====================================================================

const CP_AP = 3;
const CP_RANKS = [
  { name: '종사',   merit: 0,    troops: 2000,  salary: 20 },
  { name: '교위',   merit: 100,  troops: 3500,  salary: 40 },
  { name: '중랑장', merit: 300,  troops: 5000,  salary: 70 },
  { name: '장군',   merit: 600,  troops: 7000,  salary: 100 },
  { name: '대장군', merit: 1000, troops: 10000, salary: 150 }
];
const CP_STAT_CAP = 20;      // 단련·보물로 올릴 수 있는 능력치 한도
const CP_NEW_COLORS = ['#f0abfc', '#fde047', '#67e8f9', '#fdba74', '#a5b4fc'];

// ---------- 능력치 성장 (원래 값 + 성장치) ----------
const CPG_BASE = {};
for (const id in CPG) CPG_BASE[id] = { atk: CPG[id].atk, def: CPG[id].def, int: CPG[id].int, ruler: CPG[id].ruler };
function cpApplyBonuses() {
  for (const id in CPG) {
    const b = (cp.bonus && cp.bonus[id]) || {};
    CPG[id].atk = CPG_BASE[id].atk + (b.atk || 0);
    CPG[id].def = CPG_BASE[id].def + (b.def || 0);
    CPG[id].int = CPG_BASE[id].int + (b.int || 0);
    CPG[id].ruler = false;
  }
  for (const k in CP_FACTIONS) if (cp.factions[k] && cp.factions[k].alive && CPG[CP_FACTIONS[k].ruler]) CPG[CP_FACTIONS[k].ruler].ruler = true;
}
function cpBonus(id, key, v) {
  cp.bonus = cp.bonus || {};
  const b = cp.bonus[id] = cp.bonus[id] || {};
  if ((b[key] || 0) >= CP_STAT_CAP) return false;
  b[key] = (b[key] || 0) + v;
  CPG[id][key] += v;
  return true;
}
// 새로 세운 세력 되살리기 (저장에 들어 있다)
function cpRestoreCustom() { cpLoadFactions(cp); }

// ---------- 내 장수 ----------
function cpNewMe() {
  return { ap: CP_AP, merit: 0, fame: 10, gold: 100, exp: { atk: 0, def: 0, int: 0 }, friends: {}, mission: null, governor: null };
}
function cpMyGen() { return cp.gens[cp.pid]; }
function cpRole() {
  const g = cpMyGen();
  if (g.prisoner) return 'prisoner';
  if (!g.faction) return 'free';
  return CP_FACTIONS[g.faction].ruler === cp.pid ? 'ruler' : 'officer';
}
function cpSyncRole() {
  const r = cpRole();
  cp.player = r === 'ruler' ? cpMyGen().faction : null;
  const gov = cp.me.governor;
  if (gov && (r !== 'officer' || cp.cities[gov].owner !== cpMyGen().faction)) cp.me.governor = null;
  if (r !== 'officer') cp.me.mission = null;
}
function cpRankOf(m) { let r = 0; CP_RANKS.forEach((k, i) => { if (m >= k.merit) r = i; }); return r; }
function cpRank() { return CP_RANKS[cpRankOf(cp.me.merit)]; }
function cpFriend(id) { return (cp.me.friends && cp.me.friends[id]) || 0; }
function cpAddFriend(id, v) { cp.me.friends[id] = Math.min(100, cpFriend(id) + v); return cp.me.friends[id]; }
function cpAddFame(v) { cp.me.fame = Math.max(0, Math.min(999, cp.me.fame + v)); }
function cpAddMerit(v) {
  const before = cpRankOf(cp.me.merit);
  cp.me.merit = Math.max(0, cp.me.merit + v);
  const after = cpRankOf(cp.me.merit);
  if (after > before && cpRole() === 'officer') {
    cpNews(`🎖️ 공적을 인정받아 <b>${CP_RANKS[after].name}</b>${josa(CP_RANKS[after].name, '로')} 승진했습니다! 이끌 수 있는 병력 ${CP_RANKS[after].troops}`);
    const here = cpMyGen().city;
    if (after >= 3 && !cp.me.governor && cp.cities[here].owner === cpMyGen().faction) {
      cp.me.governor = here;
      cpNews(`🏯 <b>${CP_CITY[here].name} 태수</b>로 임명되었습니다! 이 성의 내정과 출진을 직접 지휘합니다.`);
    }
  }
}

// 지금 성 명령을 내릴 수 있는 성인가 (군주: 내 세력 성 전부 / 태수: 맡은 성)
function cpCanCommand(city) {
  const c = cp.cities[city];
  if (!c || !c.owner) return false;
  if (cp.player && c.owner === cp.player) return true;
  return cpRole() === 'officer' && cp.me.governor === city && c.owner === cpMyGen().faction;
}
function cpCommandCities() { return Object.keys(cp.cities).filter(cpCanCommand); }
// 명령을 내리는 성의 세력 (지도에서 고른 성)
function cpCF() { return cp.cities[cpSel].owner; }
// 이 성이 공격받으면 내가 직접 막는가
function cpPlayerDefends(city) {
  const c = cp.cities[city], g = cpMyGen();
  if (!c.owner) return false;
  if (cp.player && c.owner === cp.player) return true;
  return !g.prisoner && g.faction && g.faction === c.owner && g.city === city;
}
function cpUseAP(n) {
  if (cp.me.ap < (n || 1)) { showToast('⚡ 이번 달 행동력을 다 썼습니다. 턴을 넘기세요'); return false; }
  cp.me.ap -= (n || 1);
  return true;
}

// =====================================================================
// 로비: 장수 고르기
// =====================================================================
let cpPreview = null;   // 로비에서 고른 시작 시기의 미리보기 상태
let cpLobbyScn = null;

function openCampaign() {
  const save = cpLoad();
  const cont = document.getElementById('cp-continue');
  if (save && !save.over) {
    const pid = save.pid;
    cont.style.display = '';
    cont.innerHTML = `▶ 이어하기 <span style="font-size:0.75rem;opacity:0.8">(${CPG[pid] ? CPG[pid].name : ''} · ${save.year}년 ${save.month}월)</span>`;
  } else {
    cont.style.display = 'none';
  }
  document.getElementById('cp-scn-list').innerHTML = CP_SCENARIOS.map(S =>
    `<button class="cp-scn-card" id="cp-scn-${S.id}" onclick="cpLobbyPick(${S.id})">
      <span class="cp-scn-year">${S.icon} ${S.year}년 ${S.month}월</span>
      <span class="cp-scn-title">${S.title}</span>
      <span class="cp-scn-desc">${S.desc}</span>
    </button>`).join('');
  document.getElementById('cp-faction-list').innerHTML = '';
  document.getElementById('cp-gen-title').style.display = 'none';
  cpPreview = null; cpLobbyScn = null;
  showScreen('screen-cp-lobby');
}

function cpLobbyPick(scnId) {
  cpLobbyScn = scnId;
  cpPreview = cpScenarioState(scnId);
  document.querySelectorAll('.cp-scn-card').forEach(el => el.classList.toggle('on', el.id === 'cp-scn-' + scnId));
  const P = cpPreview, year = P.year;
  const groups = Object.keys(P.facDefs).map(k => ({ key: k, name: P.facDefs[k].name, color: P.facDefs[k].color, desc: P.facDefs[k].desc,
    cities: Object.values(P.cities).filter(c => c.owner === k).length }))
    .sort((a, b) => b.cities - a.cities);
  groups.push({ key: null, name: '재야', color: '#a8a29e', desc: '어느 세력에도 속하지 않은 인재들. 사관하거나 거병해 보세요' });
  const T = document.getElementById('cp-gen-title');
  T.style.display = '';
  T.innerHTML = `⭐ 장수 선택 — ${year}년에 15세 이상인 장수 ${Object.keys(P.gens).length}명`;
  document.getElementById('cp-faction-list').innerHTML = groups.map((gr, gi) => {
    const ruler = gr.key ? P.facDefs[gr.key].ruler : null;
    const ids = Object.keys(P.gens).filter(id => P.gens[id].faction === gr.key)
      .sort((a, b) => (b === ruler ? 1 : 0) - (a === ruler ? 1 : 0) || (CPG[b].atk + CPG[b].int) - (CPG[a].atk + CPG[a].int));
    return `<details class="cp-lobby-group" style="border-left-color:${gr.color}" ${gi < 2 ? 'open' : ''}>
      <summary class="cp-lobby-head"><b style="color:${gr.color}">${gr.name}</b> <small>${gr.key ? `🏯${gr.cities} · ` : ''}👤${ids.length}</small> <span>${gr.desc}</span></summary>
      <div class="cp-lobby-grid">${ids.map(id => {
        const g = CPG[id];
        return `<button class="cp-lobby-gen" onclick="cpPickHero('${id}')">
          ${chibiSVG({ id, atk: g.atk, int: g.int, ruler: id === ruler, female: g.female, color: gr.color }, 40)}
          <span class="cp-lg-name">${g.name}</span>
          ${id === ruler ? '<span class="cp-tag ruler">군주</span>' : ''}
          <span class="cp-lg-stat">${g.female ? '♀' : ''}${year - g.born}세 무${g.atk} 지${g.int}</span>
        </button>`;
      }).join('')}</div>
    </details>`;
  }).join('');
  T.scrollIntoView({ behavior: 'smooth' });
}

function cpPickHero(pid) {
  if (!cpPreview) return;
  const g = CPG[pid], st = cpPreview.gens[pid];
  const fac = st.faction;
  const role = fac ? (cpPreview.facDefs[fac].ruler === pid ? 'ruler' : 'officer') : 'free';
  const fname = fac ? cpPreview.facDefs[fac].name : '';
  const roleText = {
    ruler: `<b>군주</b> — ${fname} 세력 전체를 지휘합니다. 성마다 장수들에게 명령하고 천하통일을 노리세요.`,
    officer: `<b>${fname}의 신하</b> — 주군의 임무로 공적을 쌓아 승진하세요. 진언으로 출진하고, 장군이 되면 태수가 되어 성을 다스리며, 독립할 수도 있습니다.`,
    free: `<b>재야</b> — 어디에도 속하지 않았습니다. 떠돌며 단련·교류하다가 마음에 드는 세력에 사관하거나, 명성을 쌓아 중립 성에서 거병하세요.`
  }[role];
  cpConfirm(`${g.name}${josa(g.name, '로')} 시작`,
    `<div style="display:flex;gap:8px;align-items:center">${chibiSVG({ id: pid, atk: g.atk, int: g.int, ruler: role === 'ruler', female: g.female, color: fac ? cpPreview.facDefs[fac].color : '#78716c' }, 56)}
      <div>${cpPreview.year - g.born}세 · 무력 <b>${g.atk}</b> · 통솔 <b>${g.def}</b> · 지력 <b>${g.int}</b><br>📍 ${CP_CITY[st.city].name}</div></div>
     <div style="margin-top:6px">${roleText}</div>`, '이 장수로 시작', () => cpStartNew(pid));
}

function cpStartNew(pid) {
  const save = cpLoad();
  const P = cpPreview;
  const go = () => {
    cpClearExtras();
    cp = P || cpScenarioState(195);
    cp.pid = pid;
    cp.me = cpNewMe();
    cpPreview = null;
    cpLoadFactions(cp);
    cpApplyBonuses();
    cpSyncRole();
    cpSel = cpMyGen().city;
    cpView = null;
    cpMonthlyHero(true);
    cpSave();
    cpShowMap();
    const role = cpRole();
    const S = CP_SCENARIOS.find(x => x.id === cp.scn);
    const lines = [`${cp.year}년 ${cp.month}월 「${S.title}」. <b>${CPG[pid].name}</b>(${cpAge(pid)}세)의 이야기가 시작됩니다.`,
      '매달 <b>⚡행동력 3</b>으로 단련·탐색·교류·이동 같은 개인 행동을 합니다.'];
    if (role === 'ruler') lines.push('군주이므로 내 성을 눌러 장수들에게 <b>성 명령</b>도 내릴 수 있습니다 (행동력을 쓰지 않음).');
    if (role === 'officer') lines.push('신하입니다. <b>📜 임무</b>를 해서 공적을 쌓으면 승진하고, 장군이 되면 태수가 됩니다. 주군이 출진 명령을 내리면 직접 지휘합니다.');
    if (role === 'free') lines.push('재야입니다. 성을 떠돌며 인재와 교류하고, <b>🙇 사관</b>으로 세력에 들어가거나 명성 30 이상이면 중립 성에서 <b>🚩 거병</b>할 수 있습니다.');
    lines.push('세월이 흐르면 장수도 나이를 먹습니다. 15세가 된 인재가 새로 나타나고, 나이 든 장수는 세상을 떠납니다. 내가 죽으면 다 큰 자식이 가문을 잇습니다.');
    cpReport('🏯 난세의 시작', lines);
  };
  if (save && !save.over) cpConfirm('새로 시작', '진행 중인 천하통일 기록이 지워집니다. 새로 시작할까요?', '새로 시작', go);
  else go();
}

function cpContinue() {
  cp = cpLoad();
  if (!cp) return;
  cpLoadFactions(cp);
  cpRestoreExtras();
  cpApplyBonuses();
  cpSyncRole();
  cpSel = cpMyGen().city;
  cpView = null;
  cpShowMap();
  if (cp.pending && cp.pending.length) cpProcessPending();
  else cpCheckPrisoner();
}

// =====================================================================
// 화면: 윗줄 + 내 장수 카드
// =====================================================================
function cpRenderTopBar() {
  const role = cpRole();
  const g = cpMyGen();
  const fac = g.faction;
  const badge = document.getElementById('cp-facbadge');
  badge.innerText = fac ? CP_FACTIONS[fac].name : '재야';
  badge.style.color = fac ? cpFacColor(fac) : '#a8a29e';
  document.getElementById('cp-date').innerText = `${cp.year}년 ${cp.month}월`;
  if (role === 'ruler') {
    const f = cp.factions[cp.player];
    document.getElementById('cp-b1').innerHTML = `💰 ${Math.round(f.gold)}`;
    document.getElementById('cp-b2').innerHTML = `🌾 ${cpFmt(f.food)}`;
    document.getElementById('cp-b3').innerHTML = `🏯 ${cpCitiesOf(cp.player).length}/${CP_CITIES_RAW.length}`;
  } else {
    document.getElementById('cp-b1').innerHTML = `💰 ${Math.round(cp.me.gold)}`;
    document.getElementById('cp-b2').innerHTML = `⭐ ${cp.me.merit}`;
    document.getElementById('cp-b3').innerHTML = `📣 ${cp.me.fame}`;
  }
  document.querySelector('.cp-allauto').style.visibility = cpCommandCities().length ? '' : 'hidden';
  document.getElementById('cp-b4').innerHTML = `⚡ ${'●'.repeat(cp.me.ap)}${'○'.repeat(Math.max(0, CP_AP - cp.me.ap))}`;
}

function cpRoleLabel() {
  const r = cpRole();
  if (r === 'ruler') return '<span class="cp-tag ruler">군주</span>';
  if (r === 'officer') return `<span class="cp-tag rank">${cpRank().name}</span>${cp.me.governor ? `<span class="cp-tag gov">${CP_CITY[cp.me.governor].name} 태수</span>` : ''}`;
  if (r === 'free') return '<span class="cp-tag free">재야</span>';
  return '<span class="cp-tag pris">포로</span>';
}

// 지도 아래 한 줄짜리 내 장수 띠 (누르면 자세히)
function cpHeroPanel() {
  const id = cp.pid, g = CPG[id], st = cpMyGen(), r = cpRole(), here = st.city;
  let sub;
  if (r === 'prisoner') sub = `⛓️ ${cpFacName(cp.cities[here].owner)}에 사로잡힘`;
  else if (r === 'officer' && cp.me.mission) {
    const m = cp.me.mission;
    sub = `📜 임무: ${CP_CITY[m.city].name} ${CP_MISSION_NAMES[m.kind]} ${m.done ? '✅' : ''}`;
  } else if (r === 'free') sub = '사관하거나 거병할 수 있습니다';
  else sub = '성을 눌러 명령하세요';
  return `<div class="cp-hero mini">
    <button class="cp-hero-me" onclick="cpShowMe()">
      <span class="cp-hero-chibi">${cpChibi(id, 40)}</span>
      <span class="cp-hero-info">
        <span class="cp-hero-name">${g.name} ${cpRoleLabel()}</span>
        <span class="cp-hero-stat">🎂 ${cpAge(id)}세 · 📣 ${cp.me.fame}${r === 'officer' ? ` · ⭐ ${cp.me.merit}` : ''}</span>
        <span class="cp-hero-stat">${sub}</span>
      </span>
    </button>
    <button class="cp-hero-go" onclick="cpSelectCity('${here}')">📍 ${CP_CITY[here].name}<small>할 일 보기</small></button>
  </div>`;
}

// 내 장수 자세히 (능력치·가족·하야)
function cpShowMe() {
  const id = cp.pid, g = CPG[id], st = cpMyGen(), r = cpRole();
  const b = (cp.bonus && cp.bonus[id]) || {};
  const plus = k => b[k] ? `<small class="cp-plus">+${b[k]}</small>` : '';
  const rk = cpRankOf(cp.me.merit), next = CP_RANKS[rk + 1];
  const kids = cpKidsOf(id).length + cpYoungRosterKids(id).length;
  const grown = cpAllKidsOf(id).filter(x => cp.gens[x]).length;
  const lines = [
    `<div class="cp-me-head">${cpChibi(id, 56)}<div><b class="cp-me-name">${g.name}</b> ${cpRoleLabel()}<br>${st.faction ? cpFacSpan(st.faction) : '<span class="cp-tag free">재야</span>'} · 📍 ${CP_CITY[st.city].name}</div></div>`,
    `🗡️ 무력 <b>${g.atk}</b>${plus('atk')} · 🛡️ 통솔 <b>${g.def}</b>${plus('def')} · 📜 지력 <b>${g.int}</b>${plus('int')}`,
    `⚔️ 부대 전력 <b>${cpPow(id)}</b> <small>(무력+통솔. 일기토는 무력만, 지력은 첩보·계략·내정)</small>`,
    `🎂 ${cpAge(id)}세 · 📣 명성 ${cp.me.fame} · 💰 ${Math.round(cp.me.gold)} · ⚡ ${cp.me.ap}/${CP_AP}`,
  ];
  if (r === 'officer') lines.push(`⭐ 공적 ${cp.me.merit}${next ? ` <small>(${next.name}까지 ${next.merit - cp.me.merit})</small>` : ''}`);
  if (r === 'officer' && cp.me.mission) {
    const m = cp.me.mission;
    lines.push(`<div class="cp-mission">📜 주군의 임무: <b>${CP_CITY[m.city].name} ${CP_MISSION_NAMES[m.kind]}</b> ${m.done ? '✅ 완료' : '(그 성에서 하면 공적 +20)'}</div>`);
  }
  lines.push(`💍 ${cpSpouse(id) ? CPG[cpSpouse(id)].name : '미혼'}${kids ? ` · 👶 ${kids}` : ''}${grown ? ` · 🎓 ${grown}` : ''}`);
  const btns = [`<button class="cp-cmd hero fam" onclick="closeModal('overlay-cp-report'); cpShowFamily()">👪 가족</button>`];
  if (r === 'officer') btns.push(`<button class="cp-cmd hero quit" onclick="closeModal('overlay-cp-report'); cpRetire()">🚪 하야<small>재야로</small></button>`);
  if (r === 'ruler') btns.push(`<button class="cp-cmd hero quit" onclick="closeModal('overlay-cp-report'); cpRetire()">🚪 은퇴<small>자리를 물려줌</small></button>`);
  lines.push(`<div class="cp-me-btns">${btns.join('')}</div>`);
  cpReport('👤 내 장수', lines);
}

// 성 시트 안: 그 성에서 내가 할 수 있는 일
function cpHereActions(cid) {
  const id = cp.pid, st = cpMyGen(), r = cpRole(), here = st.city, me = cp.me;
  const title = `<div class="cp-cmd-title">🧍 ${CPG[id].name}의 행동 <span>(⚡ ${me.ap}/${CP_AP})</span></div>`;
  if (r === 'prisoner') return here === cid ? title + '<div class="cp-hint">⛓️ 사로잡혀 있어 아무것도 할 수 없습니다</div>' : '';
  const mHere = r === 'officer' && me.mission && !me.mission.done && me.mission.city === cid;
  if (cid !== here) {
    const near = CP_ADJ[here].includes(cid);
    const can = near && (r === 'free' || cp.cities[cid].owner === st.faction);
    let h = title;
    if (can) h += `<button class="cp-cmd hero wide" ${me.ap > 0 ? '' : 'disabled'} onclick="cpMoveTo('${cid}')">🚶 ${CP_CITY[cid].name}${josa(CP_CITY[cid].name, '로')} 이동<small>⚡1</small></button>`;
    else h += `<div class="cp-hint">${near ? '다른 세력의 성으로는 들어갈 수 없습니다 (재야는 가능)' : `지금 <a onclick="cpSelectCity('${here}')">${CP_CITY[here].name}</a>에 있습니다. 이웃 성으로만 이동할 수 있습니다`}</div>`;
    if (mHere) h += `<div class="cp-mission">📜 이번 달 임무를 할 성입니다. 이리로 이동해서 하세요</div>`;
    return h;
  }
  const c = cp.cities[here], rk = cpRankOf(me.merit);
  const acts = [['train', '🏋️ 단련'], ['search', '🔎 탐색'], ['visit', '🍶 교류']];
  if (mHere) acts.unshift(['mission', `📜 임무<small>${CP_MISSION_NAMES[me.mission.kind]}</small>`]);
  if (!cpSpouse(id)) acts.push(['marry', '💍 구혼<small>100G</small>']);
  if (r === 'officer') {
    if (rk >= 1 && c.owner === st.faction) acts.push(['propose', '🗣️ 진언<small>출진 건의</small>']);
    if (me.governor === here && rk >= 3) acts.push(['rebel', '🏴 독립']);
  }
  if (r === 'free') {
    if (c.owner) acts.push(['serve', '🙇 사관']);
    else acts.push(['raise', '🚩 거병']);
  }
  return title + `<div class="cp-cmd-grid">${acts.map(([k, l]) =>
    `<button class="cp-cmd hero${k === 'mission' ? ' mis' : ''}" ${me.ap > 0 ? '' : 'disabled'} onclick="cpHero('${k}')">${l}</button>`).join('')}</div>`;
}

function cpMoveTo(d) {
  if (!cpUseAP()) return;
  cpMyGen().city = d;
  cpSel = d;
  cpHeroDone(`🚶 ${CP_CITY[d].name}${josa(CP_CITY[d].name, '로')} 이동했습니다`);
}

// 하야(신하) · 은퇴(군주) → 재야
function cpRetire() {
  const id = cp.pid, st = cpMyGen(), r = cpRole(), fac = st.faction, name = CPG[id].name;
  const leave = () => {
    st.faction = null; st.kin = null; st.acted = false; st.loyalty = 0;
    cp.me.merit = 0; cp.me.governor = null; cp.me.mission = null;
    cpSyncRole();
  };
  if (r === 'officer') {
    cpConfirm('🚪 하야', `${CP_FACTIONS[fac].name}의 관직을 내려놓고 재야로 돌아갑니다.<br><small>공적·관직${cp.me.governor ? '·태수 자리' : ''}를 모두 잃습니다. 명성과 돈은 그대로입니다.</small>`, '하야한다', () => {
      const fname = CP_FACTIONS[fac].name;
      leave();
      cpHeroDone(null, ['🚪 하야', [`${name}${josa(name, '가')} ${fname}의 관직을 내려놓고 재야로 돌아갔습니다.`, '이제 어느 성이든 다닐 수 있고, 다른 세력에 사관하거나 거병할 수 있습니다.']]);
    });
  } else if (r === 'ruler') {
    if (!cpGensOf(fac).some(x => x !== id)) { showToast('뒤를 이을 장수가 없어 은퇴할 수 없습니다'); return; }
    cpConfirm('🚪 은퇴', `군주 자리를 물려주고 재야로 물러납니다.<br>뒤는 자식 → 일족 → 가장 뛰어난 장수 순으로 잇습니다.<br><small>더 이상 ${CP_FACTIONS[fac].name}에 명령할 수 없습니다.</small>`, '은퇴한다', () => {
      cpSuccession(fac, id);
      leave();
      cpHeroDone(null, ['🚪 은퇴', [...cp.news.splice(0), `${name}${josa(name, '는')} 재야로 물러났습니다. 이제 자유로운 몸입니다.`]]);
    });
  }
}

// =====================================================================
// 개인 행동
// =====================================================================
const CP_MISSION_NAMES = { commerce: '상업 개발', farm: '농업 개발', wall: '성벽 보수', train: '병사 훈련', draft: '징병' };
const CP_STAT_NAMES = { atk: '무예(무력)', def: '병법(통솔)', int: '학문(지력)' };

function cpHeroDone(msg, report) {
  cpSave();
  cpRenderMap();
  if (report) cpReport(report[0], report[1]);
  else if (msg) showToast(msg);
}

function cpHero(kind) {
  const id = cp.pid, me = cp.me, st = cpMyGen(), here = st.city, c = cp.cities[here];
  if (kind === 'family') { cpShowFamily(); return; }
  if (me.ap <= 0) { showToast('⚡ 이번 달 행동력을 다 썼습니다'); return; }
  if (kind === 'marry') { cpHeroMarry(); return; }
  if (kind === 'train') {
    cpPicker('🏋️ 단련', '경험이 100 쌓이면 능력치가 1 오릅니다 (최대 +20)', Object.keys(CP_STAT_NAMES).map(k => ({
      html: `<span class="cp-pi-main">${CP_STAT_NAMES[k]}</span><span class="cp-pi-side">지금 ${CPG[id][k]} · 경험 ${me.exp[k]}/100</span>`,
      fn: () => {
        if (!cpUseAP()) return;
        const v = 25 + cpRand(21) + (k === 'int' ? Math.floor(CPG[id].int / 20) : Math.floor(CPG[id].def / 10));
        me.exp[k] += v;
        let up = 0;
        while (me.exp[k] >= 100) { me.exp[k] -= 100; if (cpBonus(id, k, 1)) up++; }
        cpHeroDone(up ? `🎉 ${CP_STAT_NAMES[k]} 상승! ${CPG[id][k]}` : `🏋️ ${CP_STAT_NAMES[k]} 경험 +${v} (${me.exp[k]}/100)`);
      }
    })));
  } else if (kind === 'search') {
    if (!cpUseAP()) return;
    const r = Math.random();
    const free = cpFreeIn(here).filter(x => x !== id && !cp.gens[x].prisoner);
    let title = '🔎 탐색', line;
    if (r < 0.25) {
      const v = 30 + cpRand(91);
      if (cpRole() === 'ruler') cp.factions[cp.player].gold += v; else me.gold += v;
      line = `길에서 금 ${v}을 주웠습니다! 💰`;
    } else if (r < 0.45 && free.length) {
      const f = free[cpRand(free.length)];
      cpAddFriend(f, 15);
      line = `재야의 인재 <b>${CPG[f].name}</b>${josa(CPG[f].name, '를')} 만나 이야기를 나눴습니다. (친밀 ${cpFriend(f)})`;
    } else if (r < 0.55) {
      const k = ['atk', 'def', 'int'][cpRand(3)];
      const item = { atk: '명검', def: '병법서', int: '고서' }[k];
      line = cpBonus(id, k, 1) ? `✨ <b>${item}</b>을 얻었습니다! ${CP_STAT_NAMES[k]} +1` : `${item}을 찾았지만 더 배울 것이 없었습니다.`;
    } else if (r < 0.7) {
      cpAddFame(5);
      line = `백성의 어려움을 도와 칭송을 받았습니다. 명성 +5 📣`;
    } else {
      line = `${CP_CITY[here].name}을 돌아다녔지만 아무것도 찾지 못했습니다.`;
    }
    cpHeroDone(null, [title, [line]]);
  } else if (kind === 'visit') {
    const others = Object.keys(cp.gens).filter(x => x !== id && cp.gens[x].city === here && !cp.gens[x].prisoner);
    if (!others.length) { showToast('이 성에는 만날 장수가 없습니다'); return; }
    cpPicker('🍶 교류', '친밀이 높으면 등용·매수가 쉬워지고, 출진·독립·거병 때 함께합니다', others.sort((a, b) => cpFriend(b) - cpFriend(a)).map(x => ({
      html: `${cpChibi(x, 34)}<span class="cp-pi-main">${CPG[x].name} ${cp.gens[x].faction ? cpFacSpan(cp.gens[x].faction) : '<span class="cp-tag free">재야</span>'}</span><span class="cp-pi-side">친밀 <b>${cpFriend(x)}</b></span>`,
      fn: () => cpPicker(`${CPG[x].name}와 교류`, '', [
        { html: `<span class="cp-pi-main">🍵 담소를 나눈다</span><span class="cp-pi-side">친밀 +10~18</span>`, fn: () => {
          if (!cpUseAP()) return;
          const v = cpAddFriend(x, 10 + cpRand(9));
          cpHeroDone(`🍵 ${CPG[x].name}와 담소. 친밀 ${v}`);
        } },
        { html: `<span class="cp-pi-main">🎁 선물을 준다</span><span class="cp-pi-side">금 50 · 친밀 +25</span>`, fn: () => {
          const ruler = cpRole() === 'ruler';
          const purse = ruler ? cp.factions[cp.player] : me;
          if (purse.gold < 50) { showToast('금이 부족합니다'); return; }
          if (!cpUseAP()) return;
          purse.gold -= 50;
          const v = cpAddFriend(x, 25);
          cpHeroDone(`🎁 ${CPG[x].name}에게 선물. 친밀 ${v}`);
        } }
      ])
    })));
  } else if (kind === 'go') {
    const r = cpRole();
    const dests = CP_ADJ[here].filter(n => r === 'free' || cp.cities[n].owner === st.faction);
    if (!dests.length) { showToast('갈 수 있는 이웃 성이 없습니다'); return; }
    cpPicker('🚶 이동', r === 'free' ? '재야는 어느 성이든 갈 수 있습니다' : '같은 세력의 이웃 성으로만 갈 수 있습니다', dests.map(d => ({
      html: `<span class="cp-pi-main"><span class="cp-dot" style="background:${cpFacColor(cp.cities[d].owner)}"></span>${CP_CITY[d].name} <small>${cpFacName(cp.cities[d].owner)}</small></span><span class="cp-pi-side">재야 ${cpFreeIn(d).filter(x => !cp.gens[x].prisoner && x !== id).length}명</span>`,
      fn: () => {
        if (!cpUseAP()) return;
        st.city = d;
        if (cp.me.governor && cp.me.governor !== d) { /* 태수는 맡은 성을 떠나도 직위는 유지 */ }
        cpSel = d;
        cpHeroDone(`🚶 ${CP_CITY[d].name}${josa(CP_CITY[d].name, '로')} 이동했습니다`);
      }
    })));
  } else if (kind === 'mission') {
    const m = me.mission;
    if (!m) { showToast('이번 달 임무가 없습니다'); return; }
    if (m.done) { showToast('이번 달 임무는 이미 끝냈습니다'); return; }
    if (here !== m.city) { showToast(`임무는 ${CP_CITY[m.city].name}에서 해야 합니다. 먼저 이동하세요`); return; }
    if (!cpUseAP()) return;
    const fs = cp.factions[st.faction];
    const cost = { commerce: 50, farm: 50, wall: 50, draft: 100, train: 0 }[m.kind];
    if (fs.gold >= cost) fs.gold -= cost;
    const v = cpApplyDev(m.kind, id, here);
    m.done = true;
    const bonus = Math.round(v / 5);
    cpAddMerit(20 + Math.min(15, bonus));
    cpLoyaltyUp(id, 2);
    cpHeroDone(null, ['📜 임무 완수', [`${CP_CITY[here].name} ${CP_MISSION_NAMES[m.kind]} +${v}`, `공적 +${20 + Math.min(15, bonus)} (지금 ${me.merit})`, ...cp.news.splice(0)]]);
  } else if (kind === 'propose') {
    const targets = CP_ADJ[here].filter(n => cp.cities[n].owner !== st.faction);
    if (c.owner !== st.faction) { showToast('우리 세력 성에서만 진언할 수 있습니다'); return; }
    if (!targets.length) { showToast('공격할 수 있는 이웃 성이 없습니다'); return; }
    if (c.soldiers < 1000) { showToast('이 성의 병사가 1000명 이상 있어야 합니다'); return; }
    const rk = cpRankOf(me.merit);
    const amt = Math.min(CP_RANKS[rk].troops, Math.floor(c.soldiers * 0.8 / 100) * 100);
    cpPicker('🗣️ 진언: 출진 건의', `주군이 받아들이면 내가 주장이 되어 병사 ${amt}명을 이끕니다. 행동력 1`, targets.map(t => {
      const tc = cp.cities[t];
      const ratio = (amt * cpTrainMul(c.train) + cpPow(id) * 40) / cpStrength(t);
      const ch = cpClamp(0.15 + rk * 0.15 + (ratio - 1) * 0.3 + cpFriend(CP_FACTIONS[st.faction].ruler) / 300, 0.05, 0.95);
      return {
        html: `<span class="cp-pi-main"><span class="cp-dot" style="background:${cpFacColor(tc.owner)}"></span>${CP_CITY[t].name} <small>${cpFacName(tc.owner)}</small></span><span class="cp-pi-side">👥 ${cpFmt(tc.soldiers)} · 🧱 ${Math.round(tc.wall)}<br>받아들일 확률 ${Math.round(ch * 100)}%</span>`,
        fn: () => {
          if (!cpUseAP()) return;
          if (Math.random() >= ch) {
            cpHeroDone(null, ['🗣️ 진언', [`주군이 ${CP_CITY[t].name} 공격을 받아들이지 않았습니다. "아직 때가 아니다."`]]);
            return;
          }
          const subs = cpSortBy(cpGensIn(here, st.faction).filter(x => x !== id), 'pow')
            .sort((a, b) => cpFriend(b) - cpFriend(a)).slice(0, CP_MAX_SUBS);
          cpSave();
          cpReport('🗣️ 진언 채택!', [`주군이 허락했습니다. <b>${CPG[id].name}</b>${josa(CPG[id].name, '가')} 주장이 되어 ${CP_CITY[t].name}${josa(CP_CITY[t].name, '로')} 출진합니다!`,
            subs.length ? `부장: ${subs.map(x => CPG[x].name).join(', ')}` : '부장 없이 출진합니다.'],
            () => cpStartAttack(id, subs, here, t, amt, { fac: st.faction }));
        }
      };
    }));
  } else if (kind === 'serve') {
    const f = c.owner;
    if (!f) { showToast('주인이 없는 성입니다'); return; }
    const ruler = CP_FACTIONS[f].ruler;
    const ch = cpClamp(0.2 + me.fame / 150 + Math.max(CPG[id].atk, CPG[id].int) / 250 + cpFriend(ruler) / 200, 0.05, 0.95);
    cpConfirm(`🙇 ${CP_FACTIONS[f].name}에게 사관`, `${CP_FACTIONS[f].name}의 신하가 되기를 청합니다.<br>받아들여질 확률 약 <b>${Math.round(ch * 100)}%</b><br><small>명성·능력치·군주와의 친밀이 높을수록 잘 됩니다</small>`, '사관을 청한다', () => {
      if (!cpUseAP()) return;
      if (Math.random() < ch) {
        cpJoin(id, f, here, 70);
        cp.gens[id].acted = false;
        me.merit = Math.floor(me.merit / 2);
        cpSyncRole();
        cpMonthlyHero(true);
        cpHeroDone(null, ['🙇 사관 성공!', [`<b>${CP_FACTIONS[f].name}</b>의 신하가 되었습니다. 관직: ${cpRank().name}`, '임무를 해서 공적을 쌓으세요.']]);
      } else {
        cpAddFame(2);
        cpHeroDone(null, ['🙇 사관 실패', [`${CP_FACTIONS[f].name}${josa(CP_FACTIONS[f].name, '가')} 받아들이지 않았습니다. 명성을 더 쌓아 보세요.`]]);
      }
    });
  } else if (kind === 'raise') {
    if (c.owner) { showToast('중립 성에서만 거병할 수 있습니다'); return; }
    if (me.fame < 30) { showToast(`명성이 30 이상이어야 의병이 모입니다 (지금 ${me.fame})`); return; }
    const friends = cpFreeIn(here).filter(x => x !== id && !cp.gens[x].prisoner && cpFriend(x) >= 50).slice(0, CP_MAX_SUBS);
    const sold = 1000 + me.fame * 20 + friends.length * 500;
    cpConfirm('🚩 거병', `의병 <b>${sold}명</b>을 모아 ${CP_CITY[here].name}${josa(CP_CITY[here].name, '를')} 칩니다 (수비 ${c.soldiers}).<br>${friends.length ? `함께할 동료: ${friends.map(x => CPG[x].name).join(', ')}` : '함께할 동료가 없습니다 (재야 장수와 친밀 50 이상이면 합류)'}<br>이기면 새 세력의 군주가 됩니다!`, '거병한다', () => {
      if (!cpUseAP()) return;
      cpStartAttack(id, friends, here, here, sold, { raise: true, detached: true, fac: null });
    });
  } else if (kind === 'rebel') {
    const gov = cp.me.governor;
    if (here !== gov) { showToast(`독립하려면 맡은 성(${CP_CITY[gov].name})에 있어야 합니다`); return; }
    const old = st.faction;
    const follow = cpGensIn(gov, old).filter(x => x !== id && !CPG[x].ruler && (cpFriend(x) >= 50 || cp.gens[x].loyalty < 60));
    cpConfirm('🏴 독립', `${CP_FACTIONS[old].name}에게서 등을 돌려 <b>${CP_CITY[gov].name}</b>에서 독립합니다.<br>따라올 장수: ${follow.length ? follow.map(x => CPG[x].name).join(', ') : '없음'}<br><small>나머지 장수는 이웃 ${CP_FACTIONS[old].name} 성으로 떠납니다</small>`, '독립한다', () => {
      if (!cpUseAP()) return;
      const key = cpCreateFaction(id);
      const flee = CP_ADJ[gov].filter(n => cp.cities[n].owner === old);
      cpGensIn(gov, old).forEach(x => {
        if (x === id) return;
        if (follow.includes(x)) cpJoin(x, key, gov, 70 + cpRand(20));
        else if (flee.length) cp.gens[x].city = flee[cpRand(flee.length)];
        else cp.gens[x].faction = null;
      });
      cp.cities[gov].owner = key;
      cpFlash = gov;
      const take = Math.round(cp.factions[old].gold * 0.25);
      cp.factions[old].gold -= take; cp.factions[key].gold += take;
      cpSyncRole();
      cpHeroDone(null, ['🏴 독립!', [`<b>${CPG[id].name}</b>${josa(CPG[id].name, '가')} ${CP_CITY[gov].name}에서 독립해 새 세력을 세웠습니다!`, `${CP_FACTIONS[old].name}에게서 금 ${take}을 가져왔습니다.`, '이제 군주입니다. 성을 눌러 장수들에게 명령하세요.']]);
    });
  }
}

// 새 세력 만들기 (거병·독립). 세력 키를 돌려준다
function cpCreateFaction(pid) {
  const key = 'pc_' + pid;
  const used = Object.values(CP_FACTIONS).map(f => f.color);
  const color = CP_NEW_COLORS.find(c => !used.includes(c)) || '#f5f5f4';
  const def = { name: CPG[pid].name, color, ruler: pid, gold: 0, food: 0, desc: '새로 일어난 세력' };
  CP_FACTIONS[key] = def;
  cp.custom = cp.custom || {};
  cp.custom[key] = def;
  cp.factions[key] = { gold: 300 + cp.me.gold, food: 3000, alive: true };
  cp.me.gold = 0;
  const g = cp.gens[pid];
  g.faction = key; g.prisoner = false; g.loyalty = 100;
  CPG[pid].ruler = true;
  return key;
}

// =====================================================================
// 매달: 녹봉·임무·행동력
// =====================================================================
function cpMonthlyHero(fresh) {
  const me = cp.me, r = cpRole();
  if (!fresh) {
    if (r === 'officer') {
      if (me.mission && !me.mission.done) { cpAddMerit(-5); cpNews('📜 지난달 임무를 하지 못해 공적 -5'); }
      me.gold += cpRank().salary;
    }
  }
  me.ap = r === 'prisoner' ? 0 : CP_AP;
  me.mission = null;
  if (r === 'officer') {
    const here = cpMyGen().city;
    const c = cp.cities[here].owner === cpMyGen().faction ? cp.cities[here] : null;
    const city = c ? here : (cpCitiesOf(cpMyGen().faction)[0]);
    if (city) {
      const cc = cp.cities[city];
      const front = CP_ADJ[city].some(n => cp.cities[n].owner !== cpMyGen().faction);
      let kind = ['commerce', 'farm', 'wall'].sort((a, b) => cc[a] - cc[b])[0];
      if (cc.train < 60) kind = 'train';
      else if (front && cc.soldiers < 4000) kind = 'draft';
      else if (Math.random() < 0.3) kind = ['commerce', 'farm', 'wall', 'train'][cpRand(4)];
      me.mission = { kind, city, done: false };
    }
  }
}

// 천하가 한 세력에게 돌아갔는가
function cpCheckEnding() {
  const owners = new Set(Object.values(cp.cities).map(c => c.owner));
  if (owners.size !== 1) return false;
  const w = [...owners][0];
  if (!w) return false;
  cp.over = true; cpSave();
  const mine = cpMyGen().faction === w, r = cpRole();
  const name = CPG[cp.pid].name;
  let title, lines;
  if (mine && r === 'ruler') {
    title = '👑 천하통일!';
    lines = [`${cp.year}년 ${cp.month}월, <b style="color:${cpFacColor(w)}">${CP_FACTIONS[w].name}</b>${josa(CP_FACTIONS[w].name, '가')} 천하를 통일했습니다!`, `군주 ${name}의 이름이 역사에 길이 남습니다.`];
  } else if (mine) {
    title = '🎖️ 통일의 공신';
    lines = [`${CP_FACTIONS[w].name}${josa(CP_FACTIONS[w].name, '가')} 천하를 통일했습니다.`, `${cpRank().name} ${name}${josa(name, '는')} 통일의 공신으로 칭송받습니다. (공적 ${cp.me.merit})`];
  } else {
    title = '📜 난세의 끝';
    lines = [`${CP_FACTIONS[w].name}${josa(CP_FACTIONS[w].name, '가')} 천하를 통일했습니다.`, `${name}의 이야기는 여기서 끝납니다.`];
  }
  cpReport(title, lines, () => goHome());
  return true;
}

// 내가 포로가 되었으면 투항할지 고른다
function cpCheckPrisoner(then) {
  const g = cpMyGen();
  if (!g.prisoner) { if (then) then(); return; }
  const captor = cp.cities[g.city].owner;
  if (!captor) { g.prisoner = false; cpSyncRole(); if (then) then(); return; }
  const done = () => { cpSyncRole(); cpMonthlyHero(true); cpSave(); cpRenderMap(); if (then) then(); };
  cpConfirm('⛓️ 포로가 되었다', `${CP_FACTIONS[captor].name}에게 사로잡혔습니다.<br>${CP_FACTIONS[captor].name}${josa(CP_FACTIONS[captor].name, '가')} 신하가 되라고 권합니다.`, '투항한다', () => {
    cpJoin(cp.pid, captor, g.city, 55);
    cp.me.merit = Math.floor(cp.me.merit / 2);
    cp.me.governor = null;
    done();
  }, () => {
    g.prisoner = false; g.faction = null;
    const out = CP_ADJ[g.city];
    g.city = out[cpRand(out.length)];
    cpAddFame(5);
    cpSel = g.city;
    showToast('굴하지 않고 거절했습니다. 풀려나 재야가 되었습니다 (명성 +5)');
    done();
  }, '거절한다');
}
