'use strict';
/* =========================================================
 *  星娘防線 — data.js
 *  塔（太空美少女）、怪物（噬星蟲群）、關卡、波次資料
 *  距離單位：格（1 格 = 1 世界單位）；速度：格/秒
 * ========================================================= */

/* ---------------- 塔 ---------------- */
const TOWERS = {
  wall: {
    id: 'wall', name: '星障屏障', title: '能量隔板', role: '建築學・改變路線', hotkey: '1',
    color: '#5fd6ff', wall: true, hits: { ground: false, air: false },
    desc: '廉價的能量屏障，本身不會攻擊，但能阻擋地面蟲群、改變它們的行進路線。用它和塔一起蓋出迷宮，讓怪物在火力網中繞更久！',
    levels: [{ cost: 6 }],
    looks: ['六角能量柱，相鄰屏障之間會自動連起能量牆'],
  },
  luna: {
    id: 'luna', name: '露娜', title: '星光射手', role: '快速單體・對地對空', hotkey: '2',
    color: '#ff6fb5', hits: { ground: true, air: true }, proj: 'star',
    desc: '元氣滿滿的見習星衛隊員，粉色雙馬尾是她的招牌。星光爆能槍高速連射，Lv3 雙槍同時鎖定兩個目標。',
    levels: [
      { cost: 50, dmg: 9, range: 2.7, rate: 2.4 },
      { cost: 70, dmg: 15, range: 2.9, rate: 2.8 },
      { cost: 140, dmg: 24, range: 3.2, rate: 3.2, multi: 2 },
    ],
    looks: ['白粉太空服、星形髮夾、星光爆能槍', '＋肩甲、背部推進器、長管星槍', '＋粉色星光能量翼、全息光環、雙槍'],
  },
  shion: {
    id: 'shion', name: '霜音', title: '冰晶術士', role: '減速控場・對地對空', hotkey: '3',
    color: '#5cc8ff', hits: { ground: true, air: true }, proj: 'ice',
    desc: '沉靜的冰之歌者，姬髮式長髮與冰晶頭冠。冰晶法杖射出的冰稜會讓敵人減速，Lv3 冰晶碎裂時凍結周圍敵人。',
    levels: [
      { cost: 70, dmg: 5, range: 2.5, rate: 1.4, slow: 0.30, slowDur: 1.4 },
      { cost: 85, dmg: 9, range: 2.7, rate: 1.6, slow: 0.40, slowDur: 1.7 },
      { cost: 160, dmg: 15, range: 3.0, rate: 1.8, slow: 0.50, slowDur: 2.0, splash: 1.0 },
    ],
    looks: ['冰藍長洋裝、冰晶頭冠、水晶法杖', '＋冰晶肩甲、環繞冰晶', '＋冰晶之翼、全息光環、巨大冰核法杖'],
  },
  iris: {
    id: 'iris', name: '艾莉絲', title: '軌道狙擊手', role: '超遠程・無視護甲', hotkey: '4',
    color: '#a58bff', hits: { ground: true, air: true }, proj: 'rail',
    desc: '冷靜的王牌狙擊手，紫色高馬尾與戰術耳機。電磁軌道砲射程極遠且無視護甲，Lv2 起可貫穿多個目標，Lv3 戰術目鏡能偵測隱形單位。',
    levels: [
      { cost: 120, dmg: 55, range: 4.6, rate: 0.45, pierce: 1, armorPierce: true },
      { cost: 140, dmg: 95, range: 5.2, rate: 0.5, pierce: 3, armorPierce: true },
      { cost: 260, dmg: 170, range: 6.0, rate: 0.55, pierce: 99, armorPierce: true, detect: 3.5 },
    ],
    looks: ['深色戰術服、耳機、軌道步槍', '＋全息單眼鏡、肩甲、延長加速軌', '＋刃狀機械翼、全息光環、超長軌道砲'],
  },
  akane: {
    id: 'akane', name: '緋音', title: '爆破砲手', role: '範圍爆炸・僅限地面', hotkey: '5',
    color: '#ff7a3a', hits: { ground: true, air: false }, proj: 'shell',
    desc: '熱血的爆破專家，短髮呆毛加上護目鏡。肩扛重砲造成範圍傷害（只能攻擊地面），Lv3 砲彈會留下燃燒地帶。',
    levels: [
      { cost: 100, dmg: 26, range: 3.4, rate: 0.55, splash: 1.0 },
      { cost: 120, dmg: 44, range: 3.7, rate: 0.6, splash: 1.2 },
      { cost: 220, dmg: 72, range: 4.0, rate: 0.65, splash: 1.4, burn: 0.35 },
    ],
    looks: ['工裝短褲、護目鏡、肩扛砲', '＋重型肩甲、雙聯砲管', '＋噴射推進背包、全息光環、熔核巨砲'],
  },
  raina: {
    id: 'raina', name: '雷娜', title: '雷霆機兵', role: '連鎖閃電・對地對空', hotkey: '6',
    color: '#ffd21a', hits: { ground: true, air: true }, proj: 'chain',
    desc: '愛惡作劇的機械天才，金色側馬尾配貓耳耳機。雷霆拳套釋放連鎖閃電在多個敵人間跳躍，Lv3 可使敵人短暫麻痺（首領有麻痺抗性）。',
    levels: [
      { cost: 110, dmg: 20, range: 2.6, rate: 0.85, chain: 3 },
      { cost: 130, dmg: 32, range: 2.8, rate: 0.95, chain: 4 },
      { cost: 230, dmg: 50, range: 3.1, rate: 1.05, chain: 6, stun: 0.3 },
    ],
    looks: ['深藍機兵服、貓耳耳機、雷霆拳套', '＋特斯拉線圈肩甲、強化拳套', '＋雷電之翼、全息光環、雙特斯拉線圈'],
  },
  amane: {
    id: 'amane', name: '天音', title: '蒼穹導彈', role: '防空專精・僅限飛行', hotkey: '7',
    color: '#3fe0b0', hits: { ground: false, air: true }, proj: 'missile',
    desc: '冷靜的防空專家，雙丸子頭與機械耳翼。發射追蹤飛彈，只能攻擊飛行單位，但對空傷害極高。',
    levels: [
      { cost: 80, dmg: 34, range: 4.0, rate: 0.9, missiles: 1, splash: 0.7 },
      { cost: 100, dmg: 50, range: 4.4, rate: 1.0, missiles: 2, splash: 0.8 },
      { cost: 190, dmg: 72, range: 4.8, rate: 1.1, missiles: 3, splash: 1.0 },
    ],
    looks: ['白綠制服、機械耳翼、飛彈發射器', '＋肩部飛彈莢艙、多聯發射管', '＋飛彈翼艙、全息光環、三聯追蹤飛彈'],
  },
  nova: {
    id: 'nova', name: '諾娃', title: '星詠歌姬', role: '增幅輔助・偵測隱形', hotkey: '8',
    color: '#ffd36a', hits: { ground: false, air: false }, support: true,
    desc: '銀河偶像，銀白波浪長髮與天使光環。歌聲提升周圍塔的傷害與攻速，並能偵測範圍內的隱形單位。本身不攻擊。',
    levels: [
      { cost: 140, aura: 2.0, buffDmg: 0.15, buffRate: 0, detect: 2.6 },
      { cost: 160, aura: 2.3, buffDmg: 0.25, buffRate: 0.10, detect: 2.9 },
      { cost: 280, aura: 2.7, buffDmg: 0.40, buffRate: 0.15, buffRange: 0.10, detect: 3.3 },
    ],
    looks: ['偶像禮服、天使光環、星星麥克風', '＋金色肩飾、舞台光環', '＋純白天使之翼、雙重光環、星光舞台'],
  },
};
const TOWER_ORDER = ['wall', 'luna', 'shion', 'iris', 'akane', 'raina', 'amane', 'nova'];
const GIRL_IDS = TOWER_ORDER.filter(id => !TOWERS[id].wall);
const TARGET_MODES = [
  { id: 'first', name: '最前' },
  { id: 'last', name: '最後' },
  { id: 'strong', name: '最強' },
  { id: 'close', name: '最近' },
];

/* ---------------- 怪物（噬星蟲群・原創設計） ---------------- */
const ENEMIES = {
  skitter: { name: '爬行幼蟲', hp: 32, speed: 1.9, armor: 0, reward: 3, lives: 1, size: 0.26,
    desc: '蟲群中最常見的低階個體，六足疾行、成群結隊。' },
  warrior: { name: '鐮刃戰蟲', hp: 85, speed: 1.25, armor: 2, reward: 6, lives: 1, size: 0.36,
    desc: '前肢化為巨大鐮刃的戰鬥型蟲，背部覆有甲殼護甲。' },
  hound: { name: '棘背獵犬', hp: 55, speed: 1.8, armor: 0, reward: 6, lives: 1, size: 0.34, dash: true,
    desc: '背生棘刺的四足獵食者，會週期性衝刺加速。' },
  spitter: { name: '酸囊噴吐蟲', hp: 130, speed: 1.0, armor: 1, reward: 8, lives: 1, size: 0.38, acid: true,
    desc: '背負發光強酸囊袋。死亡時酸液四濺，腐蝕附近的塔使其攻速下降。' },
  brood: { name: '孵化母蟲', hp: 160, speed: 0.8, armor: 1, reward: 10, lives: 2, size: 0.42,
    spawnOnDeath: { type: 'broodling', count: 3 },
    desc: '腹中孕育大量幼體的母蟲，死亡時會孵出 3 隻幼體。' },
  broodling: { name: '幼體', hp: 16, speed: 2.3, armor: 0, reward: 1, lives: 1, size: 0.17, spawned: true,
    desc: '剛孵化的幼蟲，脆弱但迅速。' },
  behemoth: { name: '巨角甲獸', hp: 560, speed: 0.6, armor: 7, reward: 28, lives: 3, size: 0.56,
    desc: '重裝甲巨型甲蟲，頭生巨角。護甲極高，低傷害攻擊幾乎無效。' },
  shade: { name: '幽影刺客', hp: 150, speed: 1.4, armor: 1, reward: 12, lives: 1, size: 0.34, cloak: true,
    desc: '能扭曲光線的隱形刺客，需要諾娃或 Lv3 艾莉絲偵測才能攻擊。' },
  regen: { name: '再生蠕蟲', hp: 280, speed: 0.9, armor: 1, reward: 14, lives: 2, size: 0.36, regen: 0.05,
    desc: '環狀利齒的節肢蠕蟲，每秒恢復 5% 生命。' },
  stinger: { name: '飛刺蟲', hp: 48, speed: 1.6, armor: 0, reward: 5, lives: 1, size: 0.3, flying: true,
    desc: '四翼飛行刺蟲，無視地形直線飛向星核。' },
  jelly: { name: '孢子水母', hp: 260, speed: 0.65, armor: 2, reward: 16, lives: 2, size: 0.46, flying: true,
    desc: '漂浮的巨大孢子生物，飛行緩慢但非常耐打。' },
  raptor: { name: '蝠翼掠食者', hp: 150, speed: 1.3, armor: 2, reward: 12, lives: 1, size: 0.42, flying: true,
    desc: '披著甲殼的蝠翼空中掠食者，具有護甲。' },
  // ---- 首領 ----
  scythelord: { name: '鐮刃領主', hp: 1500, speed: 0.6, armor: 3, reward: 150, lives: 10, size: 0.78, boss: true,
    bossLine: '戰蟲的統領・四把發光的鐮刃',
    desc: '統領戰蟲的四鐮刃首領，胸口跳動著發光核心。艾瑟拉蟲潮的源頭。' },
  wyrm: { name: '沙穴巨蠕', hp: 2800, speed: 0.55, armor: 5, reward: 220, lives: 12, size: 0.62, boss: true,
    burrow: { every: 7, dur: 1.6 }, segments: 9, bossLine: '會鑽入地下：潛地時無法攻擊',
    desc: '潛伏沙海的巨大節肢蠕蟲，三瓣巨顎。會週期性鑽入地下，期間無法被攻擊。' },
  leviathan: { name: '霜淵巨鯨', hp: 3200, speed: 0.45, armor: 6, reward: 300, lives: 15, size: 1.0, boss: true, flying: true,
    frostAura: { radius: 2.0, factor: 0.7 }, bossLine: '寒氣光圈裡的塔攻速 −30%',
    desc: '在冰環中游弋的空中巨獸，背生冰晶。寒氣會使周圍的塔攻速降低 30%。' },
  scorpion: { name: '熔岩巨蠍', hp: 4200, speed: 0.5, armor: 12, reward: 380, lives: 15, size: 0.82, boss: true,
    enrage: { below: 0.4, speed: 1.6 }, bossLine: '重裝甲・生命低於 40% 時狂暴加速',
    desc: '熔岩中誕生的巨蠍，重裝甲；生命低於 40% 時狂暴加速。' },
  mech: { name: '寄生機甲', hp: 4800, speed: 0.45, armor: 8, reward: 450, lives: 18, size: 0.86, boss: true,
    shield: { frac: 0.3, delay: 3, rate: 0.08 }, bossLine: '會再生的能量護盾：先打破護盾',
    desc: '被蟲群寄生的古代機甲，擁有會再生的能量護盾。' },
  matriarch: { name: '噬星主母', hp: 9000, speed: 0.4, armor: 10, reward: 800, lives: 20, size: 1.05, boss: true,
    spawner: { type: 'broodling', every: 4, count: 2 }, regen: 0.004, bossLine: '不斷產下幼體・緩慢再生',
    desc: '蟲群的意志核心。四翼、王冠狀頭冠，會不斷產下幼體並緩慢再生。' },
};

/* ---------------- 關卡 ---------------- */
// 地圖符號：. 空地(可建造)  # 岩石(阻擋)  ~ 危險地(可走不可建)  L 裂谷(阻擋：熔岩裂谷 / 虛空裂隙)  S 出生點  E 星核
function WV(...groups) { return groups.map(g => ({ type: g[0], count: g[1], interval: g[2], delay: g[3] || 0, spawn: g[4] === undefined ? -1 : g[4] })); }

const STAGES = [
  {
    key: 'aethra', name: '艾瑟拉', title: '新星前哨', difficulty: 1,
    desc: '覆蓋藍綠發光苔原的邊境星球。蟲群先遣部隊正從裂隙湧出，守住前哨星核！',
    lives: 20, money: 300, hpMul: 1.0, rewardMul: 1.15, growth: 0.075,
    map: [
      '........................',
      '...##..............#....',
      '...#...........#.....#..',
      '..........##..........#.',
      '......#...#.............',
      '......................#.',
      '..#.............##......',
      'S......................E',
      '...........#............',
      '.....#..................',
      '..............#....#....',
      '..#......##.............',
      '.........#.........##...',
      '....#...........#.......',
      '........................',
    ],
    waves: [
      WV(['skitter', 10, 0.9]),
      WV(['skitter', 14, 0.7]),
      WV(['warrior', 6, 1.5]),
      WV(['skitter', 10, 0.6], ['warrior', 5, 1.4, 4]),
      WV(['stinger', 8, 1.0]),
      WV(['warrior', 10, 1.0], ['skitter', 8, 0.5, 6]),
      WV(['skitter', 24, 0.35], ['stinger', 6, 1.2, 4]),
      WV(['warrior', 12, 0.8], ['stinger', 8, 0.9, 5]),
      WV(['skitter', 20, 0.3], ['warrior', 10, 0.9, 3], ['stinger', 10, 0.8, 8]),
      WV(['scythelord', 1, 1], ['warrior', 8, 1.4, 4], ['skitter', 16, 0.4, 10]),
    ],
    theme: {
      ground: '#1d4a48', ground2: '#2c6b5c', ground3: '#0f2c2e', detail: '#5ff0d0', hazard: '#2a7a8a',
      rock: '#3d4f66', rockLight: '#8aa6c4', crystal: '#62f6ff', cliff: '#243246', cliffDark: '#0e1520',
      fog: '#0a1a2e', hemiSky: '#7fd8ff', hemiGround: '#1a2a3a', sun: '#fff1dc', rim: '#7a9cff',
      space1: '#040816', space2: '#0b1430', nebula: ['#1f6f8f', '#5a2a8a', '#1a3a7a'],
      planet: { kind: 'terran', base: '#2f7fa8', c2: '#3fae8a', c3: '#e8f4ff', atmo: '#7fd0ff', ring: '#bfe4ff', rings: true },
      ambient: 'spores', ambientColor: '#8affe0',
    },
    mpal: { shell: '#5b3a8c', light: '#a27ad8', dark: '#24123a', flesh: '#c8708f', glow: '#ffb347', eye: '#ffe066', claw: '#eadcc4', membrane: '#9a6ac8' },
    bgm: { song: 'battle', root: 57, tempo: 120 }, // 戰鬥主題：A 小調
  },
  {
    key: 'tarsa', name: '塔爾薩', title: '赤砂荒原', difficulty: 2,
    desc: '烈日下的紅色沙漠，峽谷岩壁分割戰場。蟲群從兩側出生點同時進攻。',
    lives: 20, money: 460, hpMul: 1.0, rewardMul: 1.25, growth: 0.1,
    map: [
      '....######..............',
      '.....####..........##...',
      '..................####..',
      'S.......................',
      '..........##............',
      '....#.....##......#.....',
      '....#.............#.....',
      '....#..................E',
      '....#.............#.....',
      '....#.....##......#.....',
      '..........##............',
      'S.......................',
      '..................####..',
      '.....####..........##...',
      '....######..............',
    ],
    waves: [
      WV(['skitter', 16, 0.6]),
      WV(['hound', 8, 1.0]),
      WV(['warrior', 10, 1.0], ['skitter', 10, 0.5, 4]),
      WV(['spitter', 6, 1.6], ['skitter', 12, 0.45, 3]),
      WV(['hound', 14, 0.55]),
      WV(['stinger', 12, 0.8]),
      WV(['spitter', 8, 1.2], ['warrior', 8, 1.0, 4]),
      WV(['hound', 12, 0.5], ['skitter', 24, 0.25, 2]),
      WV(['spitter', 10, 1.0], ['stinger', 12, 0.7, 5]),
      WV(['warrior', 16, 0.7], ['hound', 12, 0.55, 6]),
      WV(['spitter', 12, 0.8], ['stinger', 14, 0.55, 4], ['hound', 14, 0.45, 9]),
      WV(['wyrm', 1, 1], ['hound', 12, 0.7, 6], ['spitter', 10, 1.0, 12]),
    ],
    theme: {
      ground: '#844724', ground2: '#a66436', ground3: '#562a12', detail: '#f4c182', hazard: '#6a3018', groundTint: '#cdc3ba',
      rock: '#6a3420', rockLight: '#c07a50', crystal: '#ffb060', cliff: '#5a2a18', cliffDark: '#2a1008',
      fog: '#2a120a', hemiSky: '#edbf93', hemiGround: '#441d0e', sun: '#f9dab3', rim: '#ff9a6a',
      space1: '#100604', space2: '#2a0e08', nebula: ['#8a3a1a', '#6a1a3a', '#a0601a'],
      planet: { kind: 'desert', base: '#c0602a', c2: '#e0a060', c3: '#7a2a10', atmo: '#ffb070', ring: '#e8c090', rings: false, moons: 2 },
      ambient: 'dust', ambientColor: '#ffcf9a',
    },
    mpal: { shell: '#9a5a2a', light: '#e2a868', dark: '#40200c', flesh: '#d8a070', glow: '#ff5a2a', eye: '#ffd040', claw: '#f2e2c2', membrane: '#c88a50' },
    bgm: { song: 'battle', root: 53, tempo: 124 }, // 戰鬥主題：F 小調
  },
  {
    key: 'glacia', name: '格拉希亞', title: '霜冰星環', difficulty: 3,
    desc: '被冰環包圍的寒冷星球。薄冰區無法建造，巨大的飛行巨獸潛伏在冰雲之中。',
    lives: 20, money: 620, hpMul: 1.05, rewardMul: 1.3, growth: 0.1,
    map: [
      '........~~~~............',
      '..#.....~~~~.......#....',
      'S.......~~~~............',
      '........~~~~.....##.....',
      '...##...........##......',
      '......................#.',
      '.........#....~~~~......',
      '.........#....~~~~......',
      '..~~~~........~~~~..#...',
      '..~~~~..##..............',
      '..~~~~..#...............',
      '...............##.......',
      '......#.........#......E',
      '............~~~~........',
      '....#.......~~~~........',
    ],
    waves: [
      WV(['skitter', 18, 0.5], ['warrior', 4, 1.4, 6]),
      WV(['brood', 4, 2.5]),
      WV(['jelly', 4, 2.4]),
      WV(['hound', 12, 0.6], ['warrior', 8, 1.0, 4]),
      WV(['brood', 6, 1.8], ['skitter', 14, 0.4, 3]),
      WV(['stinger', 16, 0.55], ['jelly', 3, 2.5, 6]),
      WV(['spitter', 10, 1.0], ['brood', 4, 2.0, 5]),
      WV(['jelly', 8, 1.5]),
      WV(['warrior', 18, 0.6], ['hound', 12, 0.5, 6]),
      WV(['brood', 10, 1.2], ['stinger', 14, 0.6, 4]),
      WV(['jelly', 8, 1.2], ['spitter', 12, 0.8, 3], ['hound', 16, 0.4, 10]),
      WV(['leviathan', 1, 1], ['jelly', 6, 1.8, 6], ['brood', 6, 1.5, 10]),
    ],
    theme: {
      ground: '#7f9cbc', ground2: '#a9c3dc', ground3: '#58769a', detail: '#e8f6ff', hazard: '#3f86c8', groundTint: '#c4cbd6',
      rock: '#8ab0d8', rockLight: '#eaf6ff', crystal: '#9ff0ff', cliff: '#5a7aa0', cliffDark: '#1e2e48',
      fog: '#0e1a34', hemiSky: '#d8f0ff', hemiGround: '#3a5a8a', sun: '#ffffff', rim: '#9ad8ff',
      space1: '#020814', space2: '#0a1a3a', nebula: ['#2a5aa8', '#1a8ab0', '#4a3aa0'],
      planet: { kind: 'ice', base: '#a8d4f0', c2: '#ffffff', c3: '#5a8ac0', atmo: '#bfe8ff', ring: '#dff4ff', rings: true },
      rockScale: [0.8, 1.9, 0.8], // 冰柱：細長
      ambient: 'snow', ambientColor: '#ffffff',
    },
    mpal: { shell: '#3a4a86', light: '#8ab8ff', dark: '#141c3a', flesh: '#8aa0d8', glow: '#7ff8ff', eye: '#e0ffff', claw: '#f4fbff', membrane: '#6a8ad8' },
    bgm: { song: 'battle', root: 55, tempo: 118 }, // 戰鬥主題：G 小調
  },
  {
    key: 'ignis', name: '伊格尼斯', title: '熔核火山', difficulty: 4,
    desc: '熔岩河流縱橫的火山星。熔岩裂谷只留下兩座天然橋樑，善用隘口打造迷宮。',
    lives: 20, money: 750, hpMul: 1.2, rewardMul: 1.4, growth: 0.11,
    map: [
      '........L...............',
      '........L.......#.......',
      '...#....L...............',
      '........L......LLLL.....',
      'S..............L........',
      '........L......L........',
      '..#.....L.............#.',
      '........L.......#......E',
      '........L...............',
      '........L......L........',
      'S..............L........',
      '........L......LLLL.....',
      '...#....L...............',
      '........L.......#.......',
      '........L...............',
    ],
    waves: [
      WV(['warrior', 14, 0.8]),
      WV(['behemoth', 2, 4]),
      WV(['raptor', 8, 1.2]),
      WV(['hound', 18, 0.4], ['spitter', 6, 1.2, 5]),
      WV(['behemoth', 4, 2.8], ['skitter', 20, 0.3, 2]),
      WV(['brood', 8, 1.5]),
      WV(['raptor', 12, 0.9], ['stinger', 12, 0.6, 3]),
      WV(['behemoth', 5, 2.2], ['warrior', 12, 0.8, 3]),
      WV(['jelly', 8, 1.4], ['hound', 16, 0.4, 4]),
      WV(['spitter', 14, 0.7], ['brood', 6, 1.6, 5]),
      WV(['behemoth', 8, 1.6]),
      WV(['raptor', 16, 0.7], ['jelly', 6, 1.6, 4]),
      WV(['behemoth', 6, 2.0], ['hound', 20, 0.35, 3], ['raptor', 10, 0.9, 8]),
      WV(['scorpion', 1, 1], ['behemoth', 4, 3, 6], ['warrior', 16, 0.6, 10]),
    ],
    theme: {
      ground: '#3a2a26', ground2: '#5a3e34', ground3: '#1e1412', detail: '#ff8a3a', hazard: '#6a2a10',
      rock: '#2e2220', rockLight: '#6a5048', crystal: '#ff7a1a', cliff: '#2a1a16', cliffDark: '#0c0605',
      fog: '#1a0806', hemiSky: '#ffb080', hemiGround: '#3a0e04', sun: '#ffc890', rim: '#ff6a2a',
      space1: '#0a0303', space2: '#260806', nebula: ['#a02a0a', '#6a0a2a', '#c0501a'],
      planet: { kind: 'lava', base: '#2a1210', c2: '#ff5a10', c3: '#ffb030', atmo: '#ff6a2a', ring: '#c06030', rings: false, moons: 1 },
      ambient: 'embers', ambientColor: '#ff8a2a',
    },
    mpal: { shell: '#8a2a1a', light: '#e06a40', dark: '#300a05', flesh: '#c04a2a', glow: '#ffcc33', eye: '#fff07a', claw: '#e8d0b0', membrane: '#a03a20' },
    bgm: { song: 'epic', root: 52, tempo: 132 }, // 決戰主題：E 小調
  },
  {
    key: 'venom', name: '維諾姆', title: '孢毒沼澤', difficulty: 5,
    desc: '瀰漫孢子的毒沼星球。隱形刺客與再生蠕蟲出沒，偵測能力至關重要。',
    lives: 20, money: 1000, hpMul: 1.2, rewardMul: 1.5, growth: 0.11,
    map: [
      '............S...........',
      '...~~................#..',
      '..~~~~.....#............',
      '...~~..........~~~......',
      '..........#....~~~~.....',
      '.....#..........~~......',
      '...........~~...........',
      '..#.......~~~~.........E',
      '...........~~.....#.....',
      '.....~~~...........~~...',
      '....~~~~...#.......~~~..',
      'S....~~.................',
      '............#....~~~....',
      '..#.............~~~.....',
      '........................',
    ],
    waves: [
      WV(['skitter', 14, 0.55], ['hound', 4, 1.0, 7]),
      WV(['shade', 5, 1.8]),
      WV(['regen', 5, 1.8]),
      WV(['warrior', 16, 0.6], ['shade', 6, 1.2, 5]),
      WV(['raptor', 12, 0.9]),
      WV(['regen', 8, 1.2], ['brood', 6, 1.6, 4]),
      WV(['shade', 12, 0.9], ['skitter', 20, 0.3, 3]),
      WV(['behemoth', 6, 2.0], ['jelly', 6, 1.6, 4]),
      WV(['regen', 12, 0.9], ['spitter', 10, 1.0, 5]),
      WV(['shade', 16, 0.7], ['raptor', 10, 0.9, 6]),
      WV(['behemoth', 8, 1.6], ['regen', 8, 1.2, 6]),
      WV(['jelly', 10, 1.2], ['stinger', 20, 0.4, 3]),
      WV(['shade', 20, 0.5], ['regen', 10, 1.0, 5], ['hound', 20, 0.3, 10]),
      WV(['mech', 1, 1], ['shade', 10, 1.0, 6], ['behemoth', 6, 2.4, 12]),
    ],
    theme: {
      ground: '#24301c', ground2: '#3a4a24', ground3: '#141c10', detail: '#b6ff3a', hazard: '#6a8a10',
      rock: '#2e3424', rockLight: '#6a7a4a', crystal: '#c6ff4a', cliff: '#1e2614', cliffDark: '#0a0e06',
      fog: '#0c1408', hemiSky: '#c8ff9a', hemiGround: '#1a2a08', sun: '#f4ffd0', rim: '#9aff6a',
      space1: '#030802', space2: '#0e1a08', nebula: ['#3a6a1a', '#1a5a4a', '#6a7a10'],
      planet: { kind: 'gas', base: '#8aa83a', c2: '#d8e070', c3: '#3a5a20', atmo: '#c8ff6a', ring: '#a0c070', rings: true },
      ambient: 'toxic', ambientColor: '#c6ff4a',
    },
    mpal: { shell: '#8aa82a', light: '#d8f06a', dark: '#2c3a0a', flesh: '#a070c0', glow: '#d0ff3a', eye: '#ff5aa0', claw: '#f0f0c8', membrane: '#8a9a3a' },
    bgm: { song: 'epic', root: 50, tempo: 136 }, // 決戰主題：D 小調
  },
  {
    key: 'hive', name: '母巢', title: '噬星巢穴', difficulty: 6,
    desc: '蟲群的母星，菌毯覆蓋一切。三面夾擊，決戰噬星主母！',
    lives: 20, money: 1150, hpMul: 1.3, rewardMul: 1.55, growth: 0.115,
    map: [
      '........S...............',
      '.......~~~.......#......',
      'S~~.........#...........',
      '.~~...#.................',
      '.......................#',
      '....#.....##.....#......',
      '..........##............',
      '...........#...........E',
      '.....#.............#....',
      '..........##............',
      '.~~......##......#......',
      '.~~.....................',
      'S~~........#............',
      '...............#........',
      '....#...................',
    ],
    waves: [
      WV(['skitter', 18, 0.45], ['warrior', 6, 1.0, 7]),
      WV(['hound', 16, 0.5], ['stinger', 10, 0.7, 4]),
      WV(['brood', 10, 1.2], ['spitter', 10, 1.0, 5]),
      WV(['behemoth', 6, 1.8], ['raptor', 10, 0.9, 4]),
      WV(['shade', 14, 0.7], ['regen', 8, 1.2, 5]),
      WV(['jelly', 10, 1.2], ['stinger', 24, 0.35, 3]),
      WV(['scythelord', 2, 6], ['warrior', 16, 0.6, 3]),
      WV(['behemoth', 10, 1.3], ['hound', 20, 0.35, 5]),
      WV(['wyrm', 1, 1], ['brood', 10, 1.2, 4]),
      WV(['raptor', 18, 0.6], ['jelly', 8, 1.4, 5]),
      WV(['regen', 14, 0.8], ['shade', 14, 0.8, 4]),
      WV(['leviathan', 1, 1], ['stinger', 30, 0.3, 5]),
      WV(['scorpion', 1, 1], ['behemoth', 8, 1.5, 5]),
      WV(['mech', 1, 1], ['shade', 16, 0.6, 4], ['regen', 10, 1.0, 8]),
      WV(['matriarch', 1, 1], ['brood', 8, 2.0, 8], ['behemoth', 6, 2.5, 14], ['raptor', 12, 1.0, 18]),
    ],
    theme: {
      // 母巢：暗灰紫的底色＋低調的灰玫瑰血管紋，水晶與漂浮光點用青綠色做對比（原本整片飽和洋紅太刺眼）；怪物維持粉紅色，在暗底上更好辨認
      ground: '#281e2e', ground2: '#382a42', ground3: '#140d17', detail: '#a2588f', hazard: '#4a1f45',
      rock: '#2e2234', rockLight: '#5e4466', crystal: '#4fd8cc', cliff: '#211826', cliffDark: '#0a070c',
      fog: '#0e0912', hemiSky: '#c6b8d6', hemiGround: '#1c1020', sun: '#f2e8f0', rim: '#a68ad6',
      space1: '#05030a', space2: '#110a1a', nebula: ['#4a2050', '#1e1438', '#552040'],
      planet: { kind: 'hive', base: '#2a0e28', c2: '#6a2a60', c3: '#a45a94', atmo: '#9a5096', ring: '#5a3a5c', rings: true },
      rockScale: [1, 1.25, 1],
      ambient: 'motes', ambientColor: '#9fe6de',
    },
    mpal: { shell: '#9a2a6a', light: '#ff7ac8', dark: '#360a26', flesh: '#ff8ab0', glow: '#ff3af0', eye: '#ffe0ff', claw: '#f6d8f0', membrane: '#b04a90' },
    bgm: { song: 'epic', root: 53, tempo: 140 }, // 決戰主題：F 小調（主線最終關）
  },
  {
    // ---- 隱藏關卡：主線六關都在「困難」通關後才出現；難度固定為「極限」（比困難更強，不受選關的難度按鈕影響） ----
    // 星核在中央，外圍一圈虛空裂隙只留四座橋；四個裂隙從四面八方進攻；歷代首領輪番登場，最後一波三首領齊出
    key: 'nyx', name: '倪克斯', title: '噬星黑洞', difficulty: 7, hidden: true, diff: 'extreme',
    desc: '銀河盡頭的黑洞，蟲群真正的源頭。星核懸在虛空裂隙中央，蟲群從四面八方湧來；歷代首領在此重生，金色精英成群結隊。',
    lives: 20, money: 1250, hpMul: 1.35, rewardMul: 1.6, growth: 0.12,
    map: [
      '.....S.........#........',
      '..#.....~~..............',
      '........~~.........#....',
      '........LLL..LLL........',
      '....#..L........L......S',
      '......L..........L......',
      '~~....L..........L....~~',
      '............E...........',
      '~~....L..........L....~~',
      '......L..........L......',
      'S......L........L..#....',
      '........LLL..LLL........',
      '....#.........~~........',
      '..............~~.....#..',
      '........#.........S.....',
    ],
    // 星核在中央，飛行單位的航程只有其他關卡的一半：飛行怪比較少，飛行首領（霜淵巨鯨）排在後面、塔都蓋好的時候
    waves: [
      WV(['skitter', 20, 0.4], ['hound', 8, 0.8, 5]),
      WV(['warrior', 12, 0.8], ['stinger', 10, 0.7, 4]),
      WV(['spitter', 10, 1.0], ['brood', 5, 2.0, 5]),
      WV(['shade', 8, 1.2], ['hound', 16, 0.45, 4]),
      WV(['scythelord', 2, 5], ['warrior', 12, 0.6, 3], ['skitter', 16, 0.3, 8]),
      WV(['behemoth', 4, 2.4], ['raptor', 6, 1.2, 4]),
      WV(['regen', 10, 1.0], ['jelly', 5, 1.8, 5]),
      WV(['wyrm', 1, 1], ['brood', 8, 1.3, 4], ['hound', 14, 0.45, 9]),
      WV(['stinger', 20, 0.35], ['raptor', 8, 1.0, 4]),
      WV(['shade', 16, 0.6], ['regen', 10, 1.0, 5]),
      WV(['scorpion', 1, 1], ['behemoth', 6, 1.8, 4], ['warrior', 16, 0.5, 9]),
      WV(['jelly', 8, 1.4], ['spitter', 12, 0.8, 4], ['stinger', 14, 0.45, 8]),
      WV(['mech', 1, 1], ['shade', 16, 0.6, 4], ['regen', 8, 1.1, 9]),
      WV(['behemoth', 10, 1.3], ['raptor', 10, 0.9, 5], ['hound', 18, 0.35, 9]),
      WV(['leviathan', 1, 1], ['wyrm', 1, 1, 8], ['brood', 10, 1.3, 4], ['warrior', 16, 0.5, 12]),
      WV(['matriarch', 1, 1], ['scorpion', 1, 1, 14], ['mech', 1, 1, 24], ['brood', 10, 1.6, 6], ['raptor', 10, 1.0, 10], ['shade', 14, 0.7, 18]),
    ],
    theme: {
      // 黑洞：近乎全黑的地表＋紫色星塵與發光裂紋；裂谷是發紫光的虛空裂隙（不是熔岩）；遠景是吸積盤發光的黑洞
      ground: '#17142a', ground2: '#241f3e', ground3: '#0a0814', detail: '#b48cff', hazard: '#3b1d63',
      rock: '#2c2640', rockLight: '#6e5c96', crystal: '#ff5aa8', cliff: '#1c1830', cliffDark: '#07060c',
      fog: '#07050e', hemiSky: '#b9a6ee', hemiGround: '#160c26', sun: '#ffe2c4', rim: '#ff8a5a',
      space1: '#020105', space2: '#0b0716', nebula: ['#3a0e3a', '#160e40', '#4a1a12'],
      planet: { kind: 'void', base: '#000000', c2: '#140a22', c3: '#2a1440', atmo: '#ff9a5a', ring: '#ffa25a', rings: true, disk: true },
      chasm: ['#f2dcff', '#9a4aff', '#16062e'], chasmGlow: '#a45aff', chasmName: '虛空裂隙',
      rockScale: [0.85, 1.6, 0.85], // 尖聳的黑曜石
      ambient: 'motes', ambientColor: '#c9a2ff',
    },
    // 虛空化的蟲群：骨白色甲殼＋血紅的光（在黑色地表上很顯眼）
    mpal: { shell: '#cbc2e0', light: '#f4f0ff', dark: '#3a2c50', flesh: '#c82a5a', glow: '#ff2d6a', eye: '#ff4a4a', claw: '#2c2036', membrane: '#7a3a8a' },
    bgm: { song: 'last', root: 50, tempo: 132 }, // 終局之戰（隱藏關卡專用）：D 小調，後半往下沉到 C 小調
  },
];
/* ---------------- 地圖風格 ----------------
 * 每一關可以有幾套場景風格（地表花紋、配色、燈光、遠景行星、環境粒子），在工程模式「星球・場景」挑，存在存檔。
 * 第一套是原本的 theme；其他套只寫要覆寫的欄位（planet 可以只寫要換的顏色）。deco = 地表花紋（預設用關卡 key 的花紋）。
 * 只換外觀：地圖格子、波次、怪物配色都不變。 */
const MAP_STYLES = {
  // 第一套是關卡原本的樣子。換風格時避開跟該關怪物顏色太接近的地表（怪物配色 mpal 不變），亮的地表加 groundTint 壓暗。
  // 地表花紋 deco 可以疊好幾種；花紋的顏色：duneLine 沙紋、crackLine 冰裂紋、lavaGlow / lavaCore 熔岩裂紋、blotch 沼澤暗斑、
  // crackCore 虛空裂紋的亮芯、grass / flowerCore 草與花心、pad / padDark 蓮葉、crackW 鹽殼 / 浮冰接縫粗細；diskHot / diskCool 黑洞吸積盤內外緣
  aethra: [
    { id: 'teal', name: '青翠孢原', desc: '原本的樣子：青綠色的地表、漂浮的青色孢子與光點、青藍色水晶，天上是有星環的藍綠色行星' },
    { id: 'meadow', name: '星花草原', desc: '翠綠的草地開滿白色的星形小花，陽光溫暖，空中飄著淡黃色的花粉',
      stageTitle: '新星前哨', stageDesc: '開滿白色星花的翠綠邊境星球。蟲群先遣部隊正從裂隙湧出，守住前哨星核！',
      theme: {
        ground: '#2e5a28', ground2: '#447e36', ground3: '#1c3a18', detail: '#fbf4ff', hazard: '#2a6a5a', groundTint: '#e6e6e6',
        grass: '#6cae48', flowerCore: '#ffd23a',
        rock: '#5a6658', rockLight: '#aab8a2', crystal: '#9af0ff', cliff: '#3a4a2c', cliffDark: '#141c10',
        fog: '#0e1e16', hemiSky: '#d4f0ff', hemiGround: '#24381c', sun: '#fff4dc', rim: '#c8f0ff',
        space1: '#04090e', space2: '#0c1e28', nebula: ['#2a7a6a', '#4a3a8a', '#2a5a8a'],
        planet: { base: '#2a78c0', c2: '#5ab85a', c3: '#ffffff', atmo: '#9ad8ff', ring: '#d8f0ff' },
        deco: 'meadow', ambient: 'spores', ambientColor: '#fff2b0',
      } },
    { id: 'lunar', name: '月面基地', desc: '灰色的月壤上滿是大大小小的隕石坑，漆黑的天空中掛著藍色的母星',
      stageTitle: '月面前哨', stageDesc: '佈滿隕石坑的灰色衛星，藍色的母星就掛在漆黑的天空。蟲群先遣部隊正從裂隙湧出，守住前哨星核！',
      theme: {
        ground: '#5e5e64', ground2: '#78787e', ground3: '#3c3c42', detail: '#dcdce4', hazard: '#3a4a5c', groundTint: '#d4d4d4',
        rock: '#4a4a52', rockLight: '#9c9ca6', crystal: '#7ad8ff', cliff: '#404048', cliffDark: '#141418',
        fog: '#05060c', hemiSky: '#e8ecff', hemiGround: '#2a2a30', sun: '#ffffff', rim: '#9ab8ff',
        space1: '#010204', space2: '#04060e', nebula: ['#14203a', '#1a1430', '#0e2430'],
        planet: { base: '#1a5ab0', c2: '#3a9a5a', c3: '#ffffff', atmo: '#7ac8ff', ring: '#c8e0ff', rings: false },
        rockScale: [1.15, 0.85, 1.15], deco: 'lunar', ambient: 'dust', ambientColor: '#b8bcc8',
      } },
    { id: 'deck', name: '星港甲板', desc: '深灰藍的金屬甲板一塊塊拼起來，板縫間流著青色的電路光，岩石是深色的金屬殘骸',
      stageTitle: '星港前哨', stageDesc: '漂浮在星海中的金屬星港，甲板的板縫流著青色電路光。蟲群先遣部隊正從裂隙湧出，守住前哨星核！',
      theme: {
        ground: '#2a3442', ground2: '#36424f', ground3: '#1a2129', detail: '#4ae0ff', hazard: '#2a5a7a', groundTint: '#e6e6e6',
        rock: '#3a4656', rockLight: '#8a9ab0', crystal: '#4ae0ff', cliff: '#2a3340', cliffDark: '#0c1016',
        fog: '#060a12', hemiSky: '#c8e4ff', hemiGround: '#1a2230', sun: '#f0f6ff', rim: '#5ad0ff',
        space1: '#02040a', space2: '#081224', nebula: ['#1a4a7a', '#2a2a6a', '#0a5a6a'],
        planet: { base: '#3a5a7a', c2: '#8aa8c8', c3: '#e8f4ff', atmo: '#7ad8ff', ring: '#9ab8d8' },
        rockScale: [1.1, 0.75, 1.1], deco: 'circuit', ambient: 'motes', ambientColor: '#6ae8ff',
      } },
    { id: 'sakura', name: '櫻花星原', desc: '嫩綠的草地鋪滿粉紅色的落花，櫻花瓣像雪一樣緩緩飄落，天空是粉紫色的',
      stageTitle: '櫻花前哨', stageDesc: '櫻花瓣終年飄落的粉色邊境星球。蟲群先遣部隊正從裂隙湧出，守住前哨星核！',
      theme: {
        ground: '#4a6a48', ground2: '#5e7e54', ground3: '#30482c', detail: '#ffb4d2', hazard: '#6a4a6a', groundTint: '#e6e6e6',
        rock: '#6a5a6a', rockLight: '#c8b0c8', crystal: '#ff9ad0', cliff: '#4a3e48', cliffDark: '#1a1418',
        fog: '#1a1020', hemiSky: '#ffe0ee', hemiGround: '#2e3a2a', sun: '#fff0f4', rim: '#ffa8d0',
        space1: '#0a0610', space2: '#22102a', nebula: ['#8a3a6a', '#4a2a7a', '#a05a8a'],
        planet: { base: '#c06a9a', c2: '#f0c8e0', c3: '#ffffff', atmo: '#ffb0d8', ring: '#ffd8ea' },
        ambient: 'snow', ambientColor: '#ffb8d8',
      } },
  ],
  tarsa: [
    { id: 'red', name: '赤紅沙原', desc: '原本的樣子：紅褐色的沙地與風吹出的沙紋、橙色水晶、隨風吹的沙塵，天上是有兩顆衛星的沙漠行星' },
    { id: 'salt', name: '白色鹽湖', desc: '一望無際的白色鹽湖，鹽殼裂成一塊塊多邊形，岩縫裡長著粉紅色的鹽晶',
      stageTitle: '白鹽荒原', stageDesc: '一望無際的白色鹽湖，鹽殼裂成一塊塊多邊形，岩壁分割戰場。蟲群從兩側出生點同時進攻。',
      theme: {
        ground: '#b4aca6', ground2: '#ccc4be', ground3: '#8c847e', detail: '#ffffff', hazard: '#7a90a8', groundTint: '#c6c6c6',
        rock: '#9a8a88', rockLight: '#f0e6e2', crystal: '#ff9ac0', cliff: '#7a706c', cliffDark: '#2e2826',
        fog: '#161a26', hemiSky: '#e6f2ff', hemiGround: '#6a6460', sun: '#ffffff', rim: '#ffd0e0',
        space1: '#04060e', space2: '#101a30', nebula: ['#3a5a8a', '#6a4a7a', '#2a6a8a'],
        planet: { base: '#d8d0cc', c2: '#ffffff', c3: '#a08a88', atmo: '#ffe8f0', ring: '#f0e8f0' },
        deco: 'salt', ambient: 'dust', ambientColor: '#ffffff',
      } },
    { id: 'amethyst', name: '紫晶峽谷', desc: '紫紅色的砂岩峽谷，風吹出淡紫色的沙紋，地上散落發光的紫水晶碎片',
      stageTitle: '紫晶峽谷', stageDesc: '紫紅色的砂岩峽谷，岩縫長滿發光的紫水晶，岩壁分割戰場。蟲群從兩側出生點同時進攻。',
      theme: {
        ground: '#5a2e4a', ground2: '#7a4262', ground3: '#3a1a30', detail: '#e4b0ff', hazard: '#4a2a6a', groundTint: '#e0dadc',
        duneLine: 'rgba(240,200,255,0.12)',
        rock: '#4a2440', rockLight: '#a0689a', crystal: '#c87aff', cliff: '#40203a', cliffDark: '#180a16',
        fog: '#160818', hemiSky: '#f0c8ff', hemiGround: '#2e1028', sun: '#ffe8f4', rim: '#c88aff',
        space1: '#08040c', space2: '#1e0a24', nebula: ['#6a2a7a', '#3a1a6a', '#8a3a5a'],
        planet: { base: '#8a3a6a', c2: '#c07aa0', c3: '#4a1a3a', atmo: '#e0a0ff', ring: '#d8b0e8' },
        deco: ['tarsa', 'shards'], ambient: 'dust', ambientColor: '#e8c0ff',
      } },
    { id: 'night', name: '月夜沙海', desc: '深藍色的夜晚沙丘，月光把沙紋照成銀色，水晶發出青光，天上是一顆大大的白色衛星',
      stageTitle: '月夜沙海', stageDesc: '月光把沙丘照成銀色的夜晚沙漠，峽谷岩壁分割戰場。蟲群從兩側出生點同時進攻。',
      theme: {
        ground: '#283450', ground2: '#34446a', ground3: '#18203a', detail: '#a8c8ff', hazard: '#2a4a7a', groundTint: '#e6e6e6',
        duneLine: 'rgba(200,220,255,0.14)',
        rock: '#2a3048', rockLight: '#7a8ab0', crystal: '#6af0ff', cliff: '#222a40', cliffDark: '#0a0c18',
        fog: '#060a18', hemiSky: '#b8d0ff', hemiGround: '#141c30', sun: '#dce8ff', rim: '#8ab0ff',
        space1: '#02030a', space2: '#08102a', nebula: ['#1a2a6a', '#2a1a5a', '#1a4a7a'],
        planet: { base: '#c8ccd8', c2: '#eef0f6', c3: '#8a90a8', atmo: '#d8e4ff', ring: '#e0e8ff' },
        ambient: 'dust', ambientColor: '#b8d4ff',
      } },
    { id: 'ruins', name: '銅綠遺跡', desc: '銅綠色的古代金屬地磚覆著一層薄沙，地磚的溝紋發出淡淡的青光',
      stageTitle: '銅綠遺跡', stageDesc: '埋在薄沙下的古代金屬遺跡，殘垣分割戰場。蟲群從兩側出生點同時進攻。',
      theme: {
        ground: '#2e5a52', ground2: '#3e7068', ground3: '#1c3a34', detail: '#7affd8', hazard: '#2a4a6a', groundTint: '#e6e6e6',
        duneLine: 'rgba(200,255,230,0.10)',
        rock: '#6a5a3a', rockLight: '#c0a070', crystal: '#7affd8', cliff: '#2a4a42', cliffDark: '#0e1c18',
        fog: '#081614', hemiSky: '#c8fff0', hemiGround: '#1a3a30', sun: '#fff4dc', rim: '#6affd0',
        space1: '#020806', space2: '#08201c', nebula: ['#1a6a5a', '#2a4a6a', '#3a6a3a'],
        planet: { base: '#3a8a7a', c2: '#8ac8a8', c3: '#2a4a3a', atmo: '#8affe0', ring: '#b0e8d0' },
        deco: ['circuit', 'tarsa'], ambient: 'dust', ambientColor: '#b8ffe8',
      } },
  ],
  glacia: [
    { id: 'ice', name: '藍冰星環', desc: '原本的樣子：淡藍色的冰原與冰裂紋、細長的冰柱、飄落的白雪，天上是有星環的冰行星' },
    { id: 'snow', name: '粉雪雪原', desc: '白色的粉雪被風吹出一道道雪紋，岩石是圓圓的積雪石塊，大雪不停飄落',
      stageTitle: '粉雪星環', stageDesc: '大雪不停飄落、被冰環包圍的雪原星球。薄冰區無法建造，巨大的飛行巨獸潛伏在雪雲之中。',
      theme: {
        ground: '#b4bccb', ground2: '#ccd4e0', ground3: '#94a0b4', detail: '#ffffff', hazard: '#6a9ad0', groundTint: '#c6cad0',
        duneLine: 'rgba(110,140,190,0.22)',
        rock: '#a8b8d0', rockLight: '#ffffff', crystal: '#bfe8ff', cliff: '#7a8aa8', cliffDark: '#2a3450',
        fog: '#101a2e', hemiSky: '#eef6ff', hemiGround: '#5a6a8a', sun: '#ffffff', rim: '#c8e4ff',
        space1: '#040a16', space2: '#0e1a34', nebula: ['#3a5a9a', '#5a6aa8', '#2a4a8a'],
        planet: { base: '#e8f0ff', c2: '#ffffff', c3: '#9ab0d0', atmo: '#e0f0ff', ring: '#f0f8ff' },
        rockScale: [1.15, 0.95, 1.15], deco: 'tarsa', ambient: 'snow', ambientColor: '#ffffff',
      } },
    { id: 'pack', name: '浮冰海域', desc: '海面結滿一塊塊白色浮冰，冰縫間露出深藍的海水，冰山是低矮的方塊',
      stageTitle: '浮冰星環', stageDesc: '海面結滿浮冰、被冰環包圍的寒冷星球。薄冰區無法建造，巨大的飛行巨獸潛伏在冰雲之中。',
      theme: {
        ground: '#a8bccc', ground2: '#c4d4e0', ground3: '#88a0b4', detail: '#1e4c80', hazard: '#2a5a9a', groundTint: '#c6cad0', crackW: 1.8,
        rock: '#b8d0e8', rockLight: '#ffffff', crystal: '#8ae8ff', cliff: '#5a7a9a', cliffDark: '#122440',
        fog: '#0a1a30', hemiSky: '#e0f0ff', hemiGround: '#3a5a80', sun: '#ffffff', rim: '#9ad0ff',
        space1: '#020814', space2: '#081c3a', nebula: ['#1a4a8a', '#1a6a9a', '#2a3a8a'],
        planet: { base: '#2a5a9a', c2: '#e8f4ff', c3: '#123a6a', atmo: '#9ad8ff', ring: '#d0ecff' },
        rockScale: [1.35, 0.85, 1.35], deco: 'salt', ambient: 'snow', ambientColor: '#e8f4ff',
      } },
    { id: 'amethyst', name: '紫晶冰洞', desc: '淡紫色的冰晶洞窟，冰裂紋是紫色的，地上散落發光的紫水晶碎片',
      stageTitle: '紫晶星環', stageDesc: '淡紫色冰晶包覆、被冰環包圍的洞窟星球。薄冰區無法建造，巨大的飛行巨獸潛伏在冰霧之中。',
      theme: {
        ground: '#8a7aa8', ground2: '#a698c4', ground3: '#6a5a88', detail: '#ecd0ff', hazard: '#7a5ac8', groundTint: '#c8c4d0',
        crackLine: 'rgba(120,80,190,0.38)',
        rock: '#a08ac8', rockLight: '#f4ecff', crystal: '#d8a8ff', cliff: '#5a4a80', cliffDark: '#20183a',
        fog: '#120c24', hemiSky: '#efe0ff', hemiGround: '#4a3a6a', sun: '#ffffff', rim: '#d0a8ff',
        space1: '#06040e', space2: '#160c2e', nebula: ['#5a3a9a', '#3a2a8a', '#7a4a9a'],
        planet: { base: '#b8a0e0', c2: '#ffffff', c3: '#6a4aa8', atmo: '#e0c8ff', ring: '#ecdcff' },
        deco: ['glacia', 'shards'], ambient: 'snow', ambientColor: '#ecd8ff',
      } },
    { id: 'dusk', name: '夕照冰原', desc: '被夕陽染成金粉色的冰原，冰裂紋泛著橘光，天空是橘紅到深紫的晚霞',
      stageTitle: '夕照星環', stageDesc: '被夕陽染成金粉色、被冰環包圍的冰原星球。薄冰區無法建造，巨大的飛行巨獸潛伏在晚霞之中。',
      theme: {
        ground: '#b0948a', ground2: '#c8ac9c', ground3: '#8a7070', detail: '#fff0e0', hazard: '#c07a6a', groundTint: '#ccc4c0',
        crackLine: 'rgba(200,110,80,0.32)',
        rock: '#c0a0a0', rockLight: '#fff0e8', crystal: '#ffc8a0', cliff: '#7a5a6a', cliffDark: '#2a1a2a',
        fog: '#1a0e1e', hemiSky: '#ffd8c0', hemiGround: '#5a3a4a', sun: '#ffc890', rim: '#ff9ab8',
        space1: '#0a0410', space2: '#2a0c26', nebula: ['#a04a3a', '#6a2a6a', '#c07a3a'],
        planet: { base: '#f0c0a0', c2: '#ffffff', c3: '#a06a6a', atmo: '#ffc8a8', ring: '#ffe0d0' },
        ambient: 'snow', ambientColor: '#ffe0d0',
      } },
  ],
  ignis: [
    { id: 'lava', name: '熔岩火山', desc: '原本的樣子：焦黑的岩地、橘紅色的熔岩裂紋與熔岩裂谷、往上飄的火星' },
    { id: 'sulfur', name: '藍焰硫磺', desc: '黃色的硫磺地表，裂縫與裂谷燃著藍色的火焰（真實存在的藍焰火山），藍色的火星往上飄',
      stageTitle: '藍焰火山', stageDesc: '硫磺覆蓋、燃著藍色火焰的火山星。藍焰裂谷只留下兩座天然橋樑，善用隘口打造迷宮。',
      theme: {
        ground: '#5e5a34', ground2: '#7e7640', ground3: '#3a3820', detail: '#5ac8ff', hazard: '#2a5a8a', groundTint: '#e6e6e6',
        lavaGlow: 'rgba(40,140,255,0.28)', lavaCore: 'rgba(180,235,255,0.85)',
        rock: '#3a3626', rockLight: '#a09a50', crystal: '#4ab8ff', cliff: '#2e2a18', cliffDark: '#0e0c06',
        fog: '#060c18', hemiSky: '#c8e0ff', hemiGround: '#2a2a14', sun: '#f0f4ff', rim: '#5aa8ff',
        space1: '#02040a', space2: '#081428', nebula: ['#1a4a9a', '#2a2a7a', '#4a6a2a'],
        planet: { base: '#2a2a1a', c2: '#3a9aff', c3: '#d8f0ff', atmo: '#5ab0ff', ring: '#6a8ab0' },
        chasm: ['#e8f8ff', '#2a8aff', '#04103a'], chasmGlow: '#3a9aff', chasmName: '藍焰裂谷',
        ambient: 'embers', ambientColor: '#6ac0ff',
      } },
    { id: 'ash', name: '灰燼火山', desc: '厚厚的灰色火山灰蓋住大地，只剩幾道暗紅的熔岩裂紋，火山灰像雪一樣不斷落下',
      stageDesc: '火山灰不斷落下的灰色火山星。熔岩裂谷只留下兩座天然橋樑，善用隘口打造迷宮。',
      theme: {
        ground: '#4a4644', ground2: '#5e5a56', ground3: '#2e2b2a', detail: '#ff6a3a', hazard: '#5a2a1a', groundTint: '#e6e6e6',
        duneLine: 'rgba(210,200,190,0.10)', lavaGlow: 'rgba(255,70,20,0.16)', lavaCore: 'rgba(255,150,90,0.55)',
        rock: '#2a2828', rockLight: '#706a66', crystal: '#ff6a2a', cliff: '#2a2624', cliffDark: '#0c0b0a',
        fog: '#16100e', hemiSky: '#d8c8c0', hemiGround: '#2a2220', sun: '#ffd8c0', rim: '#ff8a5a',
        space1: '#080606', space2: '#1a1210', nebula: ['#5a3a2a', '#3a2a2a', '#6a4a3a'],
        planet: { base: '#3a3634', c2: '#ff5a1a', c3: '#ffa050', atmo: '#c08070', ring: '#8a7a70' },
        chasm: ['#ffd8a0', '#e04a10', '#3a0a04'], chasmGlow: '#e85a20',
        deco: ['tarsa', 'ignis'], ambient: 'snow', ambientColor: '#a8a09a',
      } },
    { id: 'obsidian', name: '黑曜熔原', desc: '光亮的黑曜石地表，裂縫與裂谷流著桃紅色的熔岩，岩石是尖尖的黑曜石',
      stageTitle: '黑曜火山', stageDesc: '流著桃紅色熔岩的黑曜石火山星。桃紅熔岩裂谷只留下兩座天然橋樑，善用隘口打造迷宮。',
      theme: {
        ground: '#1e1a24', ground2: '#2c2634', ground3: '#0e0c12', detail: '#ff4ab0', hazard: '#5a1a4a', groundTint: '#e6e6e6',
        lavaGlow: 'rgba(255,40,160,0.25)', lavaCore: 'rgba(255,190,235,0.85)',
        rock: '#1a1620', rockLight: '#5a4a6a', crystal: '#ff5ac8', cliff: '#1a1620', cliffDark: '#060508',
        fog: '#0e0610', hemiSky: '#f0c0e8', hemiGround: '#1e0e1e', sun: '#ffe0f4', rim: '#ff6ac8',
        space1: '#060208', space2: '#1a0618', nebula: ['#8a1a6a', '#3a0a4a', '#a02a5a'],
        planet: { base: '#1a0e1a', c2: '#ff3aa8', c3: '#ffb0e0', atmo: '#ff5ab8', ring: '#a04a8a' },
        chasm: ['#ffe0f4', '#ff3aa8', '#4a0430'], chasmGlow: '#ff4ab8', chasmName: '桃紅熔岩裂谷',
        rockScale: [0.85, 1.5, 0.85], ambient: 'embers', ambientColor: '#ff7ac8',
      } },
    { id: 'gold', name: '熔金之河', desc: '深褐色的岩地，裂縫與裂谷流著金黃色的熔金，金色的火星往上飄',
      stageTitle: '熔金火山', stageDesc: '金色熔流縱橫的火山星。熔金裂谷只留下兩座天然橋樑，善用隘口打造迷宮。',
      theme: {
        ground: '#2e2418', ground2: '#463622', ground3: '#18120a', detail: '#ffd84a', hazard: '#6a4a10', groundTint: '#e6e6e6',
        lavaGlow: 'rgba(255,200,40,0.22)', lavaCore: 'rgba(255,246,190,0.85)',
        rock: '#2a2014', rockLight: '#7a6040', crystal: '#ffd23a', cliff: '#261c10', cliffDark: '#0a0704',
        fog: '#140e04', hemiSky: '#ffe8b0', hemiGround: '#2e2008', sun: '#fff0c8', rim: '#ffc84a',
        space1: '#080602', space2: '#1e1606', nebula: ['#8a6a1a', '#5a3a0a', '#a07a2a'],
        planet: { base: '#2a1e0a', c2: '#ffc83a', c3: '#fff0a0', atmo: '#ffd060', ring: '#c0a050' },
        chasm: ['#fffbe0', '#ffc81a', '#5a3a04'], chasmGlow: '#ffc830', chasmName: '熔金裂谷',
        ambient: 'embers', ambientColor: '#ffd860',
      } },
  ],
  venom: [
    { id: 'swamp', name: '孢毒沼澤', desc: '原本的樣子：墨綠色的沼澤、螢光綠的毒泡、飄散的毒孢子，天上是有星環的黃綠色氣體行星' },
    { id: 'bog', name: '紫霧泥沼', desc: '紫黑色的泥沼冒著桃紅色的毒泡，紫色的毒孢子四處飄散',
      stageTitle: '紫霧毒沼', stageDesc: '紫色毒霧瀰漫的泥沼星球。隱形刺客與再生蠕蟲出沒，偵測能力至關重要。',
      theme: {
        ground: '#2a1e34', ground2: '#3c2a4a', ground3: '#160e1e', detail: '#ff5ad0', hazard: '#6a1a6a', groundTint: '#e6e6e6',
        blotch: '#0a0610',
        rock: '#2e2238', rockLight: '#6a4a7a', crystal: '#ff6ae0', cliff: '#20162a', cliffDark: '#0a060e',
        fog: '#0e0816', hemiSky: '#e8c0ff', hemiGround: '#1e0e2a', sun: '#f8e8ff', rim: '#d07aff',
        space1: '#06030a', space2: '#16081e', nebula: ['#6a1a7a', '#3a1a5a', '#7a2a6a'],
        planet: { base: '#7a3a8a', c2: '#c87ad8', c3: '#3a1a4a', atmo: '#e08aff', ring: '#b08ac8' },
        ambient: 'toxic', ambientColor: '#ff7ae0',
      } },
    { id: 'jungle', name: '螢光雨林', desc: '幽暗的雨林地面，分岔的菌絲網路發出青綠色的螢光，螢火蟲在空中飛舞',
      stageTitle: '螢光雨林', stageDesc: '菌絲發出螢光的幽暗雨林星球。隱形刺客與再生蠕蟲出沒，偵測能力至關重要。',
      theme: {
        ground: '#142218', ground2: '#1e3222', ground3: '#0a140c', detail: '#4affc0', hazard: '#1a4a3a', groundTint: '#e6e6e6',
        rock: '#1e2a20', rockLight: '#4a6a50', crystal: '#5affd0', cliff: '#16201a', cliffDark: '#060a08',
        fog: '#050c08', hemiSky: '#b8ffe0', hemiGround: '#0e1e12', sun: '#e8fff0', rim: '#5affc0',
        space1: '#020604', space2: '#06140e', nebula: ['#0a5a3a', '#1a3a5a', '#2a5a1a'],
        planet: { base: '#1a5a3a', c2: '#4ab87a', c3: '#0a2a1a', atmo: '#6affc0', ring: '#7ac8a0' },
        deco: 'biolume', ambient: 'motes', ambientColor: '#d8ff6a',
      } },
    { id: 'lily', name: '睡蓮池沼', desc: '深青色的水面浮著一叢叢睡蓮葉，開著粉紅色的蓮花，水面有細細的漣漪',
      stageTitle: '睡蓮毒沼', stageDesc: '浮滿睡蓮的深青色毒沼星球。隱形刺客與再生蠕蟲出沒，偵測能力至關重要。',
      theme: {
        ground: '#183a40', ground2: '#22505a', ground3: '#0e2428', detail: '#ff9ac8', hazard: '#2a6a5a', groundTint: '#e6e6e6',
        pad: '#2a6a4a', padDark: '#1a4430',
        rock: '#2a3a36', rockLight: '#6a8a80', crystal: '#ff9ad0', cliff: '#1e2e2c', cliffDark: '#0a1210',
        fog: '#06141a', hemiSky: '#c8f0ff', hemiGround: '#123030', sun: '#f4fff8', rim: '#ffb0d8',
        space1: '#020a0c', space2: '#06202a', nebula: ['#1a5a6a', '#2a3a6a', '#5a3a6a'],
        planet: { base: '#2a7a8a', c2: '#8ad8c8', c3: '#1a3a4a', atmo: '#9ae8ff', ring: '#a8d8e0' },
        deco: 'lilypad', ambient: 'motes', ambientColor: '#ffd0e8',
      } },
    { id: 'fungal', name: '毒菇森林', desc: '深褐色的腐葉土上爬滿白色菌絲，到處長著紅色的毒菇，空中飄著孢子',
      stageTitle: '毒菇森林', stageDesc: '紅色毒菇遍地的腐葉森林星球。隱形刺客與再生蠕蟲出沒，偵測能力至關重要。',
      theme: {
        ground: '#2e2018', ground2: '#42301e', ground3: '#1a120c', detail: '#f0e8d8', hazard: '#6a2a1a', groundTint: '#e6e6e6',
        rock: '#3a2a20', rockLight: '#7a6048', crystal: '#ff4a3a', cliff: '#2a1e16', cliffDark: '#0e0a06',
        fog: '#100a06', hemiSky: '#ffe0c0', hemiGround: '#2a1a0e', sun: '#fff0dc', rim: '#ffa070',
        space1: '#060402', space2: '#1a0e06', nebula: ['#6a3a1a', '#4a2a2a', '#7a4a1a'],
        planet: { base: '#6a4a2a', c2: '#c08a50', c3: '#3a2414', atmo: '#ffb080', ring: '#a08060' },
        deco: 'mycelium', ambient: 'spores', ambientColor: '#fff0c8',
      } },
  ],
  hive: [
    { id: 'mire', name: '暗紫菌毯', desc: '原本的樣子：暗灰紫的菌毯、灰玫瑰色血管紋、青綠色水晶' },
    { id: 'amber', name: '琥珀蜂巢', desc: '深褐色的六角蜂巢格，一塊塊格子填滿發光的琥珀蜜；金色晶體、暖色燈光',
      stageDesc: '蟲群的母星，琥珀色的蜂巢覆蓋一切。三面夾擊，決戰噬星主母！',
      theme: {
        ground: '#2e1d0e', ground2: '#4a3016', ground3: '#160c05', detail: '#ffb43a', hazard: '#7a4a0c',
        rock: '#3c2816', rockLight: '#9a6a3a', crystal: '#ffc640', cliff: '#2a1a0e', cliffDark: '#0c0603',
        fog: '#140a04', hemiSky: '#ffd9a8', hemiGround: '#2a1608', sun: '#fff0d8', rim: '#ffb466',
        space1: '#080402', space2: '#1c1006', nebula: ['#6a3a10', '#3a1a0a', '#7a5014'],
        planet: { base: '#3a1e08', c2: '#a8641c', c3: '#ffc048', atmo: '#ffb050', ring: '#9a6a34' },
        rockScale: [1, 1.1, 1], deco: 'honeycomb', ambient: 'motes', ambientColor: '#ffd56a',
      } },
    { id: 'abyss', name: '深淵螢光', desc: '近乎全黑的深藍地表，分岔的菌絲網路發出青色螢光，像深海的生物光；粉紅色的蟲群最顯眼',
      stageDesc: '蟲群的母星，漆黑的地表爬滿發出青光的菌絲。三面夾擊，決戰噬星主母！',
      theme: {
        ground: '#0d1424', ground2: '#16223a', ground3: '#060a14', detail: '#3cf2d8', hazard: '#0c3a4c',
        rock: '#18223a', rockLight: '#3c5a80', crystal: '#5cffe6', cliff: '#0e1628', cliffDark: '#04060c',
        fog: '#050a14', hemiSky: '#a8d8ff', hemiGround: '#0a1424', sun: '#e0f2ff', rim: '#40d8ff',
        space1: '#02040a', space2: '#06101e', nebula: ['#0a3a5a', '#141a4a', '#0a4a50'],
        planet: { base: '#081428', c2: '#1a4a6a', c3: '#3cf2d8', atmo: '#40c8ff', ring: '#2a5a7a' },
        deco: 'biolume', ambient: 'spores', ambientColor: '#6affe8',
      } },
    { id: 'flesh', name: '血肉巢壁', desc: '暗紅色的肉質巢壁，粗大的血管與發亮的膿包；岩石是骨白色的尖刺',
      stageDesc: '蟲群的母星，蠕動的血肉巢壁覆蓋一切。三面夾擊，決戰噬星主母！',
      theme: {
        ground: '#2c0e14', ground2: '#46161e', ground3: '#14050a', detail: '#e8404e', hazard: '#5c0c1c',
        rock: '#d6c6ae', rockLight: '#fff2dc', crystal: '#ff4a5e', cliff: '#3a1218', cliffDark: '#100408',
        fog: '#12050a', hemiSky: '#ffd0d4', hemiGround: '#2a0a10', sun: '#fff0ec', rim: '#ff7a86',
        space1: '#0a0204', space2: '#1e060c', nebula: ['#6a1020', '#3a0a2a', '#7a2a1a'],
        planet: { base: '#3a0a12', c2: '#8a1a2a', c3: '#ff6a6a', atmo: '#ff5a6a', ring: '#6a2a30' },
        rockScale: [0.7, 1.9, 0.7], deco: 'flesh', ambient: 'embers', ambientColor: '#ff9aa6',
      } },
    { id: 'pale', name: '骨白菌絲', desc: '明亮的淡灰紫地表爬滿白色菌絲，點綴紫色小菇；深紫色岩石、白色孢子像雪一樣飄落',
      stageDesc: '蟲群的母星，骨白色的菌絲覆蓋一切。三面夾擊，決戰噬星主母！',
      theme: {
        ground: '#857b92', ground2: '#a197ae', ground3: '#5e5468', detail: '#ffffff', hazard: '#4e3264', groundTint: '#c4c0cc',
        rock: '#3a2a4a', rockLight: '#7a6a8c', crystal: '#c48aff', cliff: '#4e4258', cliffDark: '#221a2a',
        fog: '#141020', hemiSky: '#f2ecff', hemiGround: '#3e3448', sun: '#ffffff', rim: '#d4bcff',
        space1: '#06040c', space2: '#140c22', nebula: ['#4a3a6a', '#2a1a4a', '#5a4a7a'],
        planet: { base: '#8a7a9a', c2: '#d8ccf0', c3: '#5a3a7a', atmo: '#d8c8ff', ring: '#b8a8d0' },
        deco: 'mycelium', ambient: 'snow', ambientColor: '#ffffff',
      } },
  ],
  nyx: [
    { id: 'void', name: '噬星黑洞', desc: '原本的樣子：撒滿星塵的黑色地表、紫色發光裂紋與虛空裂隙、橘色吸積盤的黑洞' },
    { id: 'nebula', name: '星雲之海', desc: '深靛色的地表映著粉紅與青色的星雲光，裂紋與裂隙是粉紅色的，黑洞的吸積盤也變成粉紅色',
      stageDesc: '銀河盡頭、被粉紅色星雲包圍的黑洞，蟲群真正的源頭。星核懸在虛空裂隙中央，蟲群從四面八方湧來；歷代首領在此重生，金色精英成群結隊。',
      theme: {
        ground: '#1c1838', ground2: '#2a2450', ground3: '#0e0c20', detail: '#ff8ad8', hazard: '#3a2a7a',
        crackCore: 'rgba(255,222,248,0.55)',
        rock: '#2a2448', rockLight: '#7a6aa8', crystal: '#6ae8ff', cliff: '#1e1a38', cliffDark: '#08061a',
        fog: '#0a0818', hemiSky: '#ffc8f0', hemiGround: '#1a1030', sun: '#e8f0ff', rim: '#6ad8ff',
        space1: '#04030c', space2: '#120a2a', nebula: ['#8a2a7a', '#1a4a8a', '#5a2a9a'],
        planet: { atmo: '#ff8ad0', ring: '#ff9ae0', diskHot: '#fff0fa', diskCool: '#6a1a7a' },
        chasm: ['#ffe8fa', '#ff5ad0', '#200a30'], chasmGlow: '#ff6ad8',
        ambient: 'motes', ambientColor: '#ff9ae0',
      } },
    { id: 'quasar', name: '藍白類星', desc: '深藍黑色的地表，裂紋與裂隙發出藍白色的高能光，黑洞的吸積盤是藍白色的',
      stageDesc: '銀河盡頭發出藍白色高能光的黑洞，蟲群真正的源頭。星核懸在虛空裂隙中央，蟲群從四面八方湧來；歷代首領在此重生，金色精英成群結隊。',
      theme: {
        ground: '#101830', ground2: '#18244a', ground3: '#080c1a', detail: '#7ac8ff', hazard: '#1a3a7a',
        crackCore: 'rgba(230,245,255,0.6)',
        rock: '#1a2440', rockLight: '#5a7aa8', crystal: '#9ae0ff', cliff: '#141c34', cliffDark: '#050812',
        fog: '#040814', hemiSky: '#c8e0ff', hemiGround: '#0e1428', sun: '#eaf4ff', rim: '#7ab8ff',
        space1: '#010208', space2: '#040a1e', nebula: ['#1a3a8a', '#0a2a6a', '#2a1a7a'],
        planet: { atmo: '#8ac8ff', ring: '#8ac0ff', diskHot: '#f4faff', diskCool: '#1a3a9a' },
        chasm: ['#ffffff', '#5ab0ff', '#061430'], chasmGlow: '#6ab8ff',
        ambient: 'motes', ambientColor: '#9ad8ff',
      } },
    { id: 'crimson', name: '赤紅殘照', desc: '被紅巨星照成暗紅色的地表，裂紋與裂隙流著血紅色的光，黑洞的吸積盤是暗紅色的',
      stageDesc: '銀河盡頭、被紅巨星照成暗紅色的黑洞，蟲群真正的源頭。星核懸在虛空裂隙中央，蟲群從四面八方湧來；歷代首領在此重生，金色精英成群結隊。',
      theme: {
        ground: '#2a1216', ground2: '#3c1a20', ground3: '#14080a', detail: '#ff5a4a', hazard: '#5a1a1a',
        crackCore: 'rgba(255,214,196,0.55)',
        rock: '#2a1418', rockLight: '#7a4a4a', crystal: '#ff7a4a', cliff: '#20100e', cliffDark: '#0a0404',
        fog: '#100406', hemiSky: '#ffc8b0', hemiGround: '#200a0a', sun: '#ffb890', rim: '#ff6a4a',
        space1: '#060203', space2: '#1a0608', nebula: ['#8a1a1a', '#5a0a2a', '#a03a1a'],
        planet: { atmo: '#ff6a3a', ring: '#ff5a2a', diskHot: '#ffe0b0', diskCool: '#6a0a0a' },
        chasm: ['#ffe0d0', '#ff3a2a', '#2a0406'], chasmGlow: '#ff4a3a',
        ambient: 'embers', ambientColor: '#ff7a5a',
      } },
    { id: 'crystal', name: '水晶虛空', desc: '黑色的地表散落發光的白色水晶碎片，裂隙泛著冷白光，黑洞的吸積盤是白色與紫色',
      stageDesc: '銀河盡頭、散落白色水晶的黑洞，蟲群真正的源頭。星核懸在虛空裂隙中央，蟲群從四面八方湧來；歷代首領在此重生，金色精英成群結隊。',
      theme: {
        ground: '#14121e', ground2: '#1e1a2c', ground3: '#0a0910', detail: '#e8d8ff', hazard: '#2a2a4a',
        rock: '#2a2840', rockLight: '#8a86b0', crystal: '#f0e8ff', cliff: '#1a1828', cliffDark: '#06050a',
        fog: '#06050c', hemiSky: '#e8e0ff', hemiGround: '#14101e', sun: '#ffffff', rim: '#c8b8ff',
        space1: '#020204', space2: '#0a0814', nebula: ['#2a2a4a', '#3a2a5a', '#1a2a4a'],
        planet: { atmo: '#e8e0ff', ring: '#d8d0ff', diskHot: '#ffffff', diskCool: '#3a2a7a' },
        chasm: ['#ffffff', '#b8a8ff', '#100a24'], chasmGlow: '#c8b8ff',
        deco: ['nyx', 'shards'], ambient: 'motes', ambientColor: '#e8e0ff',
      } },
  ],
};
/**
 * 正式版的預設地圖風格（沒寫的關卡是第一套＝原本的樣子）。網頁版沒有工程模式，所有玩家看到的都是這個；
 * 用工程模式的「📋 複製目前設定」把自己挑好的風格整理出來，寫到這裡
 */
const MAP_STYLE_DEFAULT = { tarsa: 'salt', ignis: 'ash', hive: 'pale' };
/** 在工程模式選過、跟預設不一樣的地圖風格（關卡 key → 風格 id；存在存檔裡，蓋過預設） */
const MAP_STYLE = {};
/** 這一關現在用哪一套：選過的 → 預設 → 第一套 */
function mapStyleId(key) { return MAP_STYLE[key] || MAP_STYLE_DEFAULT[key]; }
function mapStyleOf(st) {
  const L = MAP_STYLES[st.key];
  return L ? (L.find(s => s.id === mapStyleId(st.key)) || L[0]) : null;
}
/** 套用地圖風格（id 沒給就用現在的：選過的或預設）：換掉這一關的 theme（原本的留在 theme0），st.look = 貼圖快取用的標記（原本的風格是空字串） */
function applyMapStyle(st, id) {
  const L = MAP_STYLES[st.key];
  if (!L) return;
  st.theme0 = st.theme0 || st.theme; st.title0 = st.title0 || st.title; st.desc0 = st.desc0 || st.desc;
  const s = L.find(x => x.id === (id || mapStyleId(st.key))) || L[0];
  st.title = s.stageTitle || st.title0; st.desc = s.stageDesc || st.desc0; // 關卡的副標與說明跟著風格（沒寫就用原本的）
  // 跟預設一樣就不記（以後改了預設會跟著變）；不一樣才記（選回原本的樣子也要記，才不會又變回預設）
  if (s.id === (MAP_STYLE_DEFAULT[st.key] || L[0].id)) delete MAP_STYLE[st.key]; else MAP_STYLE[st.key] = s.id;
  const o = s.theme;
  st.theme = !o ? st.theme0 : Object.assign({}, st.theme0, o, o.planet ? { planet: Object.assign({}, st.theme0.planet, o.planet) } : {});
  st.look = s === L[0] ? '' : '@' + st.key + ':' + s.id;
}

/** 主線關卡數（隱藏關卡排在最後，不算在主線的解鎖順序裡）與隱藏關卡的索引 */
const MAIN_STAGES = STAGES.filter(s => !s.hidden).length;
const EX_SI = STAGES.findIndex(s => s.hidden);
/** 關卡編號（隱藏關卡是 EX）與「第幾關」的說法 */
function stageNo(si) { return STAGES[si].hidden ? 'EX' : String(si + 1).padStart(2, '0'); }
function stageLabel(si) {
  if (typeof I18N === 'undefined') return STAGES[si].hidden ? '隱藏關卡' : `第 ${si + 1} 關`; // Node 工具裡沒有翻譯
  return STAGES[si].hidden ? I18N.t('隱藏關卡') : I18N.t('第 {n} 關', { n: si + 1 });
}


/* 難度：簡單 = 基本數值；普通 = 怪物生命 +35%；困難 = 「蟲群進化」——開局只比普通稍強，之後每一波都更強。
 *  hp / money：怪物生命、初始晶礦倍率；speed：怪物速度倍率；
 *  evolve（困難）：每過一波，怪物生命再 +hp、數量 +count（最多 +countMax，首領不變），
 *  精英比例 +elite（最多 eliteMax；精英數值見 ELITE）。開局不吃這些加成，起始晶礦有限時不會一開始就被壓垮 */
const DIFFICULTIES = [
  { id: 'easy', name: '簡單', hp: 1.0, money: 1.0, desc: '基本數值：怪物生命與初始晶礦都不加成，適合熟悉建築學' },
  { id: 'normal', name: '普通', hp: 1.35, money: 0.9, desc: '怪物生命 +35%、初始晶礦 −10%' },
  { id: 'hard', name: '困難', hp: 1.40, money: 0.9, speed: 1.05,
    evolve: { hp: 0.0225, count: 0.0225, countMax: 0.22, elite: 0.013, eliteMax: 0.13 },
    desc: '蟲群進化：怪物生命 +40%、速度 +5%，而且每過一波都更強——生命與數量逐波增加，金色精英（生命 ×2、護甲 +2、獎勵 ×2）也越來越多' },
];
/** 「極限」：隱藏關卡固定使用（不在選關的難度按鈕裡）。比困難更強——生命、速度更高，蟲群進化得更快、精英更多 */
const DIFF_EXTREME = { id: 'extreme', name: '極限', hp: 1.55, money: 0.9, speed: 1.08,
  evolve: { hp: 0.03, count: 0.03, countMax: 0.3, elite: 0.02, eliteMax: 0.2 },
  desc: '超越困難：怪物生命 +55%、速度 +8%，蟲群進化得比困難更快——生命與數量每波 +3%，金色精英最多兩成' };
/** 依編號取得難度（關卡指定的固定難度優先） */
function difficultyFor(stage, chosen) {
  const id = stage.diff || chosen || 'easy';
  return id === DIFF_EXTREME.id ? DIFF_EXTREME : DIFFICULTIES.find(d => d.id === id) || DIFFICULTIES[0];
}
/** 精英個體（困難以上）：生命、護甲、體型、擊殺獎勵 */
const ELITE = { hp: 2, armor: 2, size: 1.18, reward: 2 };
function enemyHp(stage, type, waveIdx, diffHp) {
  return Math.round(ENEMIES[type].hp * stage.hpMul * (1 + stage.growth * waveIdx) * (diffHp || 1));
}
function enemyReward(stage, type) {
  return Math.max(1, Math.round(ENEMIES[type].reward * stage.rewardMul));
}
function waveClearBonus(stage, waveIdx) {
  return Math.round((20 + 5 * waveIdx) * stage.rewardMul);
}
/** 關卡中出現的怪物（含死亡孵化的種類），依首次出現排序 */
function stageRoster(si) {
  const st = STAGES[si], seen = [];
  st.waves.forEach(w => w.forEach(g => {
    if (!seen.includes(g.type)) seen.push(g.type);
    const so = ENEMIES[g.type].spawnOnDeath || ENEMIES[g.type].spawner;
    if (so && !seen.includes(so.type)) seen.push(so.type);
  }));
  return seen;
}
/** 某怪物在關卡中出現在哪些波次 */
function stageAppearances(si, type) {
  const out = [];
  STAGES[si].waves.forEach((w, i) => {
    let n = 0;
    w.forEach(g => { if (g.type === type) n += g.count; });
    if (n) out.push({ wave: i + 1, count: n });
  });
  return out;
}
function towerSellValue(t) {
  return t.fullRefund ? t.invested : Math.floor(t.invested * 0.7);
}

if (typeof module !== 'undefined') {
  module.exports = { TOWERS, TOWER_ORDER, GIRL_IDS, TARGET_MODES, ENEMIES, STAGES, MAIN_STAGES, EX_SI, MAP_STYLES, MAP_STYLE, mapStyleOf, applyMapStyle, DIFFICULTIES, DIFF_EXTREME, difficultyFor, stageNo, stageLabel, enemyHp, enemyReward, waveClearBonus, stageRoster, stageAppearances, towerSellValue };
}
