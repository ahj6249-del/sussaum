// =====================================================================
// 천하통일 모드 데이터 (195년 군웅할거 시나리오)
// ---------------------------------------------------------------------
// 성 위치·연결 도로, 세력, 장수 능력치만 모아 둔 곳.
// 지도 좌표는 가로 410 × 세로 460 판 기준 (위가 북쪽). 성 51개는 이 시대 실제 지명이고,
// 길은 실제 지리(산길·강·관문)를 기준으로 이었다.
// =====================================================================

// 세력: 색, 군주, 시작 금·식량
const CP_FACTIONS = {
  cao:      { name: '조조',   color: '#3b82f6', ruler: 'caocao',     gold: 900,  food: 6000, desc: '중원의 패자. 인재가 넘친다' },
  yuan:     { name: '원소',   color: '#eab308', ruler: 'yuanshao',   gold: 1100, food: 7000, desc: '하북 4주의 대세력. 병력이 많다' },
  gongsun:  { name: '공손찬', color: '#94a3b8', ruler: 'gongsunzan', gold: 600,  food: 4000, desc: '백마의종. 조운이 있다' },
  liu:      { name: '유비',   color: '#22c55e', ruler: 'liubei',     gold: 500,  food: 3000, desc: '성 하나에서 시작하는 인덕의 군주. 관우·장비' },
  lvbu:     { name: '여포',   color: '#a855f7', ruler: 'lvbu',       gold: 500,  food: 3000, desc: '천하무적의 무력, 진궁·장료·고순' },
  yuanshu:  { name: '원술',   color: '#f97316', ruler: 'yuanshu',    gold: 1000, food: 6000, desc: '회남의 부호. 돈은 많고 장수는 적다' },
  sun:      { name: '손책',   color: '#ef4444', ruler: 'sunce',      gold: 700,  food: 4500, desc: '강동의 소패왕. 주유와 함께' },
  biao:     { name: '유표',   color: '#14b8a6', ruler: 'liubiao',    gold: 900,  food: 6500, desc: '형주의 안정된 땅. 황충이 있다' },
  zhang:    { name: '유장',   color: '#84cc16', ruler: 'liuzhang',   gold: 800,  food: 6000, desc: '천혜의 요새 익주' },
  lu:       { name: '장로',   color: '#a16207', ruler: 'zhanglu',    gold: 500,  food: 4000, desc: '한중의 오두미도' },
  ma:       { name: '마등',   color: '#f472b6', ruler: 'mateng',     gold: 500,  food: 3500, desc: '서량 기병. 마초·방덕' },
  li:       { name: '이각',   color: '#6b7280', ruler: 'lijue',      gold: 700,  food: 4000, desc: '장안을 쥔 동탁의 잔당. 가후' }
};

// 성: [id, 이름, x, y, 주인(null=중립), 병사, 상업, 농업, 성벽]
const CP_CITIES_RAW = [
  ['ji',        '계',   300,  40, 'gongsun', 5000, 300, 400, 400],
  ['beiping',   '북평', 358,  32, 'gongsun', 4000, 250, 350, 350],
  ['jinyang',   '진양', 205,  65, 'yuan',    4000, 250, 350, 400],
  ['ye',        '업',   255, 100, 'yuan',    8000, 550, 550, 600],
  ['nanpi',     '남피', 318,  82, 'yuan',    5000, 350, 400, 350],
  ['pingyuan',  '평원', 332, 122, 'yuan',    4000, 300, 400, 300],
  ['beihai',    '북해', 382, 140, null,      2500, 300, 300, 300],
  ['henei',     '하내', 205, 118, null,      2000, 250, 300, 300],
  ['luoyang',   '낙양', 170, 150, null,      1500, 200, 200, 500],
  ['chenliu',   '진류', 258, 158, 'cao',     5000, 400, 400, 350],
  ['puyang',    '복양', 300, 145, 'cao',     4000, 350, 350, 350],
  ['xuchang',   '허창', 240, 192, 'cao',     6000, 450, 450, 450],
  ['qiao',      '초',   298, 205, 'cao',     4000, 300, 350, 300],
  ['xiaopei',   '소패', 338, 180, 'lvbu',    5000, 250, 300, 300],
  ['xiapi',     '하비', 372, 208, 'liu',     4000, 300, 350, 450],
  ['runan',     '여남', 255, 235, 'yuanshu', 4000, 350, 400, 300],
  ['changan',   '장안', 112, 150, 'li',      7000, 450, 400, 600],
  ['anding',    '안정',  72, 112, null,      2000, 150, 250, 300],
  ['wuwei',     '무위',  30,  75, 'ma',      5000, 200, 300, 350],
  ['tianshui',  '천수',  52, 150, 'ma',      4000, 200, 300, 350],
  ['hanzhong',  '한중', 100, 205, 'lu',      5000, 300, 450, 550],
  ['shangyong', '상용', 158, 210, null,      2000, 200, 250, 400],
  ['wan',       '완',   200, 205, null,      2500, 300, 350, 350],
  ['xiangyang', '양양', 190, 245, 'biao',    6000, 450, 450, 550],
  ['jiangxia',  '강하', 255, 275, 'biao',    4500, 300, 350, 400],
  ['shouchun',  '수춘', 310, 245, 'yuanshu', 7000, 550, 500, 500],
  ['lujiang',   '여강', 320, 282, 'yuanshu', 4000, 300, 350, 350],
  ['jiangling', '강릉', 165, 285, 'biao',    5000, 400, 450, 450],
  ['jianye',    '건업', 365, 262, 'sun',     5000, 400, 400, 450],
  ['wu',        '오',   388, 300, 'sun',     4000, 400, 400, 350],
  ['kuaiji',    '회계', 372, 348, null,      2500, 300, 300, 300],
  ['chaisang',  '시상', 288, 318, null,      2000, 250, 300, 350],
  ['zitong',    '재동',  75, 245, 'zhang',   4000, 200, 350, 500],
  ['chengdu',   '성도',  52, 292, 'zhang',   7000, 450, 600, 550],
  ['jiangzhou', '강주', 110, 312, 'zhang',   4000, 250, 400, 400],
  ['wuling',    '무릉', 168, 338, null,      2000, 150, 300, 250],
  ['changsha',  '장사', 228, 335, 'biao',    4000, 300, 400, 350],
  ['lingling',  '영릉', 195, 388, null,      1500, 150, 300, 250],
  ['guiyang',   '계양', 252, 392, null,      1500, 150, 300, 250],
  ['jianning',  '건녕',  78, 372, null,      2500, 150, 300, 300],
  ['nanhai',    '남해', 292, 432, null,      2000, 300, 250, 300],
  ['jiaozhi',   '교지', 180, 438, null,      2500, 250, 300, 350],
  ['xiangping', '양평', 398,  18, null,      3000, 250, 300, 350],
  ['shangdang', '상당', 230,  88, null,      2000, 200, 300, 400],
  ['xiping',    '서평',  16, 118, null,      2000, 150, 250, 300],
  ['wudu',      '무도',  60, 192, null,      2000, 150, 250, 450],
  ['xinye',     '신야', 214, 226, null,      2000, 250, 300, 250],
  ['yongan',    '영안', 136, 296, null,      2000, 200, 300, 500],
  ['jianan',    '건안', 352, 395, null,      2000, 200, 250, 300],
  ['yunnan',    '운남',  45, 412, null,      2500, 150, 300, 300],
  ['yongchang', '영창',  12, 380, null,      2000, 150, 250, 300]
];

// 성끼리 이어진 길 (양방향)
const CP_ROADS = [
  ['ji','beiping'], ['ji','nanpi'], ['ji','jinyang'], ['beiping','xiangping'],
  ['jinyang','shangdang'], ['shangdang','ye'], ['shangdang','henei'],
  ['ye','nanpi'], ['ye','henei'], ['ye','pingyuan'], ['ye','puyang'],
  ['nanpi','pingyuan'], ['pingyuan','beihai'], ['pingyuan','puyang'],
  ['beihai','xiapi'], ['beihai','xiaopei'],
  ['henei','luoyang'],
  ['luoyang','changan'], ['luoyang','chenliu'], ['luoyang','wan'], ['luoyang','xuchang'],
  ['chenliu','puyang'], ['chenliu','xuchang'], ['chenliu','qiao'],
  ['puyang','xiaopei'],
  ['xuchang','wan'], ['xuchang','runan'], ['xuchang','qiao'], ['runan','xinye'],
  ['qiao','xiaopei'], ['qiao','shouchun'], ['qiao','runan'],
  ['xiaopei','xiapi'],
  ['xiapi','shouchun'], ['xiapi','jianye'],
  ['runan','shouchun'], ['runan','jiangxia'],
  ['changan','anding'], ['changan','tianshui'], ['changan','hanzhong'], ['changan','wan'],
  ['anding','wuwei'], ['anding','tianshui'], ['wuwei','tianshui'], ['wuwei','xiping'], ['xiping','tianshui'],
  ['tianshui','wudu'], ['wudu','hanzhong'], ['wudu','zitong'],
  ['hanzhong','zitong'], ['hanzhong','shangyong'],
  ['shangyong','xiangyang'],
  ['wan','xinye'], ['xinye','xiangyang'],
  ['xiangyang','jiangling'], ['xiangyang','jiangxia'],
  ['jiangxia','jiangling'], ['jiangxia','lujiang'], ['jiangxia','chaisang'],
  ['shouchun','lujiang'], ['shouchun','jianye'],
  ['lujiang','jianye'], ['lujiang','chaisang'],
  ['jiangling','yongan'], ['yongan','jiangzhou'], ['jiangling','wuling'],
  ['jianye','wu'], ['wu','kuaiji'], ['kuaiji','jianan'], ['jianan','nanhai'],
  ['chaisang','changsha'],
  ['zitong','chengdu'], ['chengdu','jiangzhou'], ['chengdu','jianning'],
  ['jiangzhou','jianning'],
  ['wuling','changsha'], ['wuling','lingling'],
  ['changsha','lingling'], ['changsha','guiyang'],
  ['lingling','guiyang'], ['lingling','jiaozhi'],
  ['guiyang','nanhai'], ['nanhai','jiaozhi'], ['jianning','jiaozhi'], ['jianning','yunnan'], ['yunnan','yongchang'], ['yongchang','jianning']
];

// 장수: [id, 이름, 세력(null=재야), 있는 성, 무력, 통솔(방어), 지력]
// 아케이드 장수(ALL_GENERALS)와 id 가 같으면 무력·방어와 특성은 그쪽 값을 쓴다
const CP_GENERALS_RAW = [
  // 조조
  ['caocao',    '조조',   'cao', 'xuchang', 34, 22, 91],
  ['xiahoudun', '하후돈', 'cao', 'puyang'],
  ['xiahouyuan','하후연', 'cao', 'chenliu', 39, 16, 55],
  ['dianwei',   '전위',   'cao', 'xuchang'],
  ['caoren',    '조인',   'cao', 'qiao',    36, 22, 60],
  ['xuchu',     '허저',   'cao', 'xuchang', 44, 15, 35],
  ['xunyu',     '순욱',   'cao', 'xuchang', 15, 14, 95],
  ['guojia',    '곽가',   'cao', 'chenliu', 14, 13, 97],
  ['yujin',     '우금',   'cao', 'puyang',  33, 20, 65],
  ['caohong',   '조홍',   'cao', 'qiao',    34, 16, 45],
  ['chengyu',   '정욱',   'cao', 'puyang',  18, 16, 88],
  // 원소
  ['yuanshao',  '원소',   'yuan', 'ye',       30, 20, 72],
  ['yanliang',  '안량',   'yuan', 'ye',       44, 14, 40],
  ['wenchou',   '문추',   'yuan', 'nanpi',    44, 13, 30],
  ['zhanghe',   '장합',   'yuan', 'pingyuan', 40, 20, 68],
  ['gaolan',    '고람',   'yuan', 'jinyang',  36, 17, 55],
  ['tianfeng',  '전풍',   'yuan', 'ye',       12, 14, 92],
  ['jushou',    '저수',   'yuan', 'nanpi',    15, 16, 90],
  ['shenpei',   '심배',   'yuan', 'ye',       18, 18, 78],
  ['yuantan',   '원담',   'yuan', 'pingyuan', 28, 14, 48],
  // 공손찬
  ['gongsunzan','공손찬', 'gongsun', 'beiping', 38, 18, 60],
  ['zhaoyun',   '조운',   'gongsun', 'ji'],
  ['gongsunfan','공손범', 'gongsun', 'ji',      28, 14, 40],
  ['zoudan',    '추단',   'gongsun', 'beiping', 30, 15, 40],
  // 유비
  ['liubei',    '유비',   'liu', 'xiapi', 33, 20, 75],
  ['guanyu',    '관우',   'liu', 'xiapi'],
  ['zhangfei',  '장비',   'liu', 'xiapi'],
  ['jianyong',  '간옹',   'liu', 'xiapi', 14, 10, 70],
  ['mizhu',     '미축',   'liu', 'xiapi', 12, 12, 72],
  ['sunqian',   '손건',   'liu', 'xiapi', 13, 11, 74],
  // 여포
  ['lvbu',      '여포',   'lvbu', 'xiaopei'],
  ['chengong',  '진궁',   'lvbu', 'xiaopei', 20, 18, 90],
  ['zhangliao', '장료',   'lvbu', 'xiaopei', 42, 20, 78],
  ['gaoshun',   '고순',   'lvbu', 'xiaopei', 38, 22, 55],
  ['zangba',    '장패',   'lvbu', 'xiaopei', 33, 16, 45],
  // 원술
  ['yuanshu',   '원술',   'yuanshu', 'shouchun', 26, 16, 62],
  ['jiling',    '기령',   'yuanshu', 'shouchun', 38, 16, 40],
  ['zhangxun',  '장훈',   'yuanshu', 'runan',    30, 15, 50],
  ['leibo',     '뇌박',   'yuanshu', 'lujiang',  29, 14, 35],
  ['yanxiang',  '염상',   'yuanshu', 'shouchun', 10, 10, 74],
  // 손책
  ['sunce',     '손책',   'sun', 'jianye', 45, 18, 70],
  ['zhouyu',    '주유',   'sun', 'jianye'],
  ['chengpu',   '정보',   'sun', 'wu',     34, 20, 72],
  ['huanggai',  '황개',   'sun', 'wu',     36, 19, 68],
  ['hantang',   '한당',   'sun', 'jianye', 34, 17, 50],
  ['taishici',  '태사자', 'sun', 'wu',     43, 16, 60],
  ['zhoutai',   '주태',   'sun', 'jianye', 41, 18, 40],
  ['lvmeng',    '여몽',   'sun', 'jianye', 36, 18, 82],
  ['zhangzhao', '장소',   'sun', 'wu',     10, 15, 90],
  // 유표
  ['liubiao',   '유표',   'biao', 'xiangyang', 18, 16, 72],
  ['huangzu',   '황조',   'biao', 'jiangxia',  30, 15, 48],
  ['caimao',    '채모',   'biao', 'xiangyang', 30, 18, 68],
  ['huangzhong','황충',   'biao', 'changsha'],
  ['weiyan',    '위연',   'biao', 'changsha',  40, 17, 58],
  ['wenpin',    '문빙',   'biao', 'jiangling', 35, 22, 62],
  ['kuailiang', '괴량',   'biao', 'xiangyang', 12, 14, 85],
  ['ganning',   '감녕',   'biao', 'jiangxia',  42, 15, 60],
  // 유장
  ['liuzhang',  '유장',   'zhang', 'chengdu',   15, 14, 55],
  ['yanyan',    '엄안',   'zhang', 'jiangzhou', 36, 20, 65],
  ['zhangren',  '장임',   'zhang', 'zitong',    38, 20, 72],
  ['fazheng',   '법정',   'zhang', 'chengdu',   14, 12, 92],
  ['huangquan', '황권',   'zhang', 'chengdu',   18, 16, 80],
  // 장로
  ['zhanglu',   '장로',   'lu', 'hanzhong', 18, 16, 72],
  ['yanpu',     '염포',   'lu', 'hanzhong', 12, 12, 80],
  ['yangang',   '양앙',   'lu', 'hanzhong', 30, 15, 40],
  // 마등
  ['mateng',    '마등',   'ma', 'wuwei',    38, 18, 55],
  ['machao',    '마초',   'ma', 'wuwei'],
  ['pangde',    '방덕',   'ma', 'tianshui', 42, 19, 60],
  ['madai',     '마대',   'ma', 'tianshui', 35, 16, 50],
  // 이각
  ['lijue',     '이각',   'li', 'changan', 34, 15, 30],
  ['guosi',     '곽사',   'li', 'changan', 33, 14, 28],
  ['jiaxu',     '가후',   'li', 'changan', 16, 15, 96],
  ['zhangji',   '장제',   'li', 'changan', 32, 16, 40],
  // 재야 (등용 가능)
  ['zhugeliang','제갈량', null, 'xiangyang'],
  ['simayi',    '사마의', null, 'henei'],
  ['jiangwei',  '강유',   null, 'tianshui'],
  ['pangtong',  '방통',   null, 'jiangling', 14, 13, 94],
  ['xushu',     '서서',   null, 'wan',       25, 14, 88],
  ['zhangxiu',  '장수',   null, 'wan',       36, 18, 60],
  ['lusu',      '노숙',   null, 'lujiang',   12, 15, 90],
  ['luxun',     '육손',   null, 'wu',        18, 18, 93],
  ['xuhuang',   '서황',   null, 'luoyang',   40, 20, 70],
  ['kongrong',  '공융',   null, 'beihai',    12, 12, 80],
  ['shishe',    '사섭',   null, 'jiaozhi',   18, 16, 70],
  ['menghuo',   '맹획',   null, 'yunnan',    40, 14, 30],
  ['wanglang',  '왕랑',   null, 'kuaiji',    14, 13, 70],
  ['zhaofan',   '조범',   null, 'guiyang',   24, 14, 45],
  ['xingdaorong','형도영', null, 'lingling', 34, 13, 25],
  ['shamoke',   '사마가', null, 'wuling',    38, 13, 22],
  ['hanxuan',   '한현',   null, 'changsha',  20, 12, 35]
];

// 아케이드 장수 중 지력 값 (아케이드에는 지력이 없어서 여기서 정한다)
const CP_INT_OF = {
  zhaoyun: 76, guanyu: 75, zhangfei: 30, lvbu: 26, zhugeliang: 100, simayi: 98,
  huangzhong: 60, machao: 44, xiahoudun: 58, zhouyu: 96, jiangwei: 90, dianwei: 35
};

// 중립 성 수비대장 (장수가 없는 성을 지킬 때)
const CP_GARRISON = { id: 'garrison', name: '수비대장', atk: 24, def: 12, int: 30 };
