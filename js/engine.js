// =====================================================================
// 수싸움 공용 전투 엔진
// ---------------------------------------------------------------------
// 화면(버튼·글자)과는 상관없이 "한 라운드의 결과"만 계산하는 곳.
// 아케이드 / 천하통일 / 대전(PvP) 모드가 모두 이 파일을 같이 쓴다.
// 여기 함수들은 게임 상태(state)를 직접 바꾸지 않고, 계산 결과만 돌려준다.
// =====================================================================

const CMDS = ['adv', 'def', 'fln', 'fir'];

// 상성: 각 명령을 이기는 명령 (진격 > 버티기 > 측면 > 화계 > 진격)
const COUNTER_OF = { adv: 'fir', def: 'adv', fln: 'def', fir: 'fln' };

// 상성 판정: 'player' | 'enemy' | 'clash'(교착) | 'draw'(같은 명령)
function checkWin(p, e) {
  if (p === e) return 'draw';
  if (
    (p === 'adv' && e === 'def') ||
    (p === 'def' && e === 'fln') ||
    (p === 'fln' && e === 'fir') ||
    (p === 'fir' && e === 'adv')
  ) {
    return 'player';
  }
  if (
    (p === 'adv' && e === 'fln') ||
    (p === 'fln' && e === 'adv') ||
    (p === 'def' && e === 'fir') ||
    (p === 'fir' && e === 'def')
  ) {
    return 'clash';
  }
  return 'enemy';
}

// 4종이 모두 0장이면 각 n장(화계는 firMin 이상)으로 채운다. 채웠으면 true
function checkAndRefillCards(sideCards, bonus, firMin) {
  if (sideCards.adv === 0 && sideCards.def === 0 && sideCards.fln === 0 && sideCards.fir === 0) {
    let n = Math.max(1, 2 + (bonus || 0));
    let f = firMin ? Math.max(n, firMin) : n;
    sideCards.adv = n;
    sideCards.def = n;
    sideCards.fln = n;
    sideCards.fir = f;
    return true;
  }
  return false;
}

function getRandomOtherCmd(exclude) {
  const cmds = CMDS.filter(c => c !== exclude);
  return cmds[Math.floor(Math.random() * cmds.length)];
}

// 연계(같은 명령 연속 사용) 배율
function consecutiveMultiplier(count) {
  if (count === 2) return 1.3;
  if (count >= 3) return 1.5;
  return 1.0;
}

/**
 * 한 라운드 결과 계산.
 *
 * ctx (입력):
 *   pCmd, eCmd            내 명령 / 적 명령
 *   roundBefore           이번 라운드 전까지 치른 라운드 수 (0이면 첫 라운드)
 *   rn                    이번 라운드 번호 (1부터)
 *   pAtk, eAtk            양쪽 장수 공격력(부대 보정 포함)
 *   pGenDef, eGenDef      양쪽 장수 방어력
 *   eDmgMul               적 타격 배율 (웨이브가 오를수록 커짐)
 *   combo, consecutive    현재 콤보 / 같은 명령 연속 횟수(이번 수 포함)
 *   perks                 { atkUp, atkEnd, sigUp, critUp, critEnd } 강화 레벨
 *   fireScroll            화계 비전서 보유 여부
 *   shield                철갑 방패 개수
 *   GT                    내 장수 특성 값 (GEN_TRAITS 항목)
 *   ET                    적 특성 id
 *   enemyForceAdv         황건 선봉의 확정 진격 라운드인지
 *   hurtLastRound         지난 라운드에 피해를 입었는지 (조운)
 *   pHpRatio, eHpRatio    양쪽 남은 체력 비율 (0~1)
 *   advStreak             진격 연속 사용 횟수 (마초)
 *   rng                   0~1 난수 함수 (없으면 Math.random)
 *
 * 돌려주는 값:
 *   result      상성 판정 결과 (사마의 특성 반영 후)
 *   kind        결과 종류 (화면 문구용)
 *   winner      'player' | 'enemy' | 'clash' | 'draw'
 *   pDmg, eDmg  내가 받는 피해 / 적이 받는 피해
 *   reflect     동탁 반격으로 내가 추가로 받는 피해
 *   shieldUsed  방패를 썼는지
 *   combo       라운드 후 콤보 값
 *   resetConsecutive  연계 횟수를 0으로 돌릴지
 *   advStreakReset    마초 진격 연속 횟수를 0으로 돌릴지
 *   stealCard   주유 특성으로 적 카드를 1장 뺏을지
 *   firstStrike 사마의 특성이 발동했는지
 *   notes       결과 제목 뒤에 붙일 특성 안내 문구
 */
function resolveRound(ctx) {
  const GT = ctx.GT || {};
  const ET = ctx.ET || null;
  const perks = ctx.perks || {};
  const rng = ctx.rng || Math.random;
  const pCmd = ctx.pCmd, eCmd = ctx.eCmd;
  const pAtk = ctx.pAtk, eAtk = ctx.eAtk;
  const eDmgMul = ctx.eDmgMul;
  const consMul = consecutiveMultiplier(ctx.consecutive);

  const out = {
    result: checkWin(pCmd, eCmd), kind: '', winner: '',
    pDmg: 0, eDmg: 0, reflect: 0, shieldUsed: false,
    combo: ctx.combo, resetConsecutive: false, advStreakReset: false,
    stealCard: false, firstStrike: false, notes: ''
  };

  // 사마의 낭고지상: 첫 라운드 확정 상성승
  if (GT.firstStrike && ctx.roundBefore === 0 && out.result !== 'player') {
    out.result = 'player';
    out.firstStrike = true;
  }

  if (out.result === 'player') {
    out.winner = 'player';
    out.kind = 'win';
    out.combo = ctx.combo + 1;

    let baseDmg = pAtk * 1.2 * consMul;
    if (pCmd === 'fir' && ctx.fireScroll) baseDmg *= 1.35;
    // 강화: 공세 강화 / 예측 훈련(순환 상성 4종일수록 강함)
    baseDmg *= (1 + (perks.atkUp || 0) * 0.18 + (perks.atkEnd || 0) * 0.08);
    let cycleRank = { adv: 1, def: 2, fln: 3, fir: 4 }[pCmd] || 1;
    baseDmg *= (1 + (perks.sigUp || 0) * 0.06 * cycleRank);

    // 아군 장수 특성
    baseDmg *= (GT.allDmg || 1.0);
    baseDmg *= (GT.winDmg || 1.0);
    if (pCmd === 'fir' && GT.firDmg) baseDmg *= (1 + GT.firDmg);
    // 육손 화계 통찰: 화계 피해 40% 감소
    if (pCmd === 'fir' && ET === 'yuksson') {
      baseDmg *= 0.60;
      out.notes += ' [화계 통찰 -40%]';
    }
    if (GT.comboOnHurt && ctx.hurtLastRound) {
      baseDmg *= (1 + GT.comboOnHurt);
      out.notes += ` [백은사기 +${Math.round(GT.comboOnHurt * 100)}%]`;
    }
    if (GT.lowHpAtk && ctx.pHpRatio <= (GT.lowHpThresh || 0.3)) {
      baseDmg *= (1 + GT.lowHpAtk);
      out.notes += ` [고조수 +${Math.round(GT.lowHpAtk * 100)}%]`;
    }
    if (GT.advStreak3x && pCmd === 'adv' && ctx.advStreak >= 3) {
      baseDmg *= GT.advStreak3x;
      out.notes += ` [금마초 ${GT.advStreak3x}배!]`;
      out.advStreakReset = true;
    }

    let eDmg = Math.round(baseDmg * (1 + out.combo * 0.1) - (ctx.eGenDef * 0.4));
    eDmg = Math.max(16, eDmg);
    // 황충: 최소 피해 보장
    if (GT.minDmgFloor) eDmg = Math.max(eDmg, Math.round(pAtk * 1.2 * GT.minDmgFloor));
    out.eDmg = eDmg;

    // 동탁 폭군의 위압: 내가 이겨도 반격 10%
    if (ET === 'dongtak') {
      out.reflect = Math.round(eDmg * 0.10);
      out.notes += ` [폭군의 위압 반격 -${out.reflect}]`;
    }
    // 주유: 화계 승리 시 적 카드 1장 강탈
    if (GT.firWinStripCard && pCmd === 'fir') out.stealCard = true;

  } else if (out.result === 'enemy') {
    out.winner = 'enemy';
    out.combo = 0;
    out.resetConsecutive = true;

    let baseDmg = eAtk * 1.2 * eDmgMul;
    if (ET === 'wonsul' && ctx.pHpRatio >= 0.70) baseDmg *= 1.25;
    if (ET === 'hwoong') baseDmg *= (ctx.rn === 1 ? 2.0 : 0.80);
    if (ET === 'ryeopo2' && ctx.eHpRatio <= 0.50) baseDmg *= 1.22;
    // 황건 선봉: 확정 진격은 화력이 실린다
    if (ET === 'jabo' && ctx.enemyForceAdv) {
      baseDmg *= 1.45;
      out.notes += ' [황건 선봉 집중 돌격!]';
    }
    let pDmg = Math.round(baseDmg - (ctx.pGenDef * 0.4));
    pDmg = Math.max(12, pDmg);
    // 하후연 신속 병법: 30% 확률로 2연타
    if (ET === 'hahuyeon' && rng() < 0.30) {
      pDmg = Math.round(pDmg * 1.7);
      out.notes += ' [신속 병법 2연타!]';
    }
    if (GT.dmgTaken) pDmg = Math.round(pDmg * GT.dmgTaken);

    if (ctx.shield > 0) {
      out.shieldUsed = true;
      out.kind = 'lose_shield';
      pDmg = 0;
    } else {
      out.kind = 'lose';
    }
    out.pDmg = pDmg;

  } else if (out.result === 'clash') {
    out.winner = 'clash';
    out.kind = 'clash';
    out.combo = 0;
    out.resetConsecutive = true;

    let pDmg = Math.max(8, Math.round(eAtk * 0.5 * eDmgMul - ctx.pGenDef * 0.2));
    let eDmg = Math.max(8, Math.round(pAtk * 0.5 - ctx.eGenDef * 0.2));
    if (GT.clashDmgTaken) pDmg = Math.round(pDmg * GT.clashDmgTaken);
    if (GT.dmgTaken) pDmg = Math.round(pDmg * GT.dmgTaken);
    if (GT.allDmg) eDmg = Math.round(eDmg * GT.allDmg);
    // 장수(기습 돌파): 교착에서 적 피해 경감
    if (ET === 'jangsu') eDmg = Math.max(4, Math.round(eDmg * 0.45));
    // 철갑 방패는 교착의 소량 피해에는 쓰지 않는다
    out.pDmg = pDmg;
    out.eDmg = eDmg;

  } else {
    // 같은 명령 → 장수 공격력 대결
    out.combo = 0;
    if (ET === 'ryeopo') {
      // 여포 귀신무쌍: 일기토 무조건 승리 (내 공격력이 더 높아도 최소 15)
      out.winner = 'enemy';
      out.resetConsecutive = true;
      let pDmg = Math.max(15, Math.round((eAtk - pAtk) * 1.5 * eDmgMul + 15));
      if (ctx.shield > 0) { out.shieldUsed = true; out.kind = 'ryeopo_shield'; pDmg = 0; }
      else out.kind = 'ryeopo';
      out.pDmg = pDmg;
    } else if (pAtk > eAtk) {
      out.winner = 'player';
      out.kind = 'duel_win';
      out.eDmg = Math.round(((pAtk - eAtk) * 1.5 * consMul + 15) *
        (1 + (perks.critUp || 0) * 0.30 + (perks.critEnd || 0) * 0.12));
    } else if (pAtk < eAtk) {
      out.winner = 'enemy';
      out.resetConsecutive = true;
      // '일기토 단련'은 내가 주는 피해만 키운다
      let pDmg = Math.round(((eAtk - pAtk) * 1.5 + 15) * eDmgMul);
      if (ctx.shield > 0) { out.shieldUsed = true; out.kind = 'duel_lose_shield'; pDmg = 0; }
      else out.kind = 'duel_lose';
      out.pDmg = pDmg;
    } else {
      out.winner = 'draw';
      out.kind = 'draw';
      out.eDmg = 10;
      out.pDmg = 10;
    }
  }
  return out;
}
