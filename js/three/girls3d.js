'use strict';
/* =========================================================
 *  星娘防線 — three/girls3d.js
 *  太空美少女塔：程序化 Q 版 3D 模型（卡通著色＋描邊）
 *  模型單位：身高約 100（腳底 y=F），面向 +z（朝向鏡頭）
 * ========================================================= */

const GIRL_SCALE = 0.0144;
const GIRL3D = {
  luna: {
    hair: '#ff8ccc', hairD: '#d04f93', hairL: '#ffd6ee', eye: '#ff4f9e', eyeD: '#7a1048', eyeL: '#ffc4e2',
    skin: '#ffe6db', skinS: '#f3b9aa', blush: '#ff7f9e', brow: '#c0407a', lash: '#3a1424',
    suit: '#ffffff', suitD: '#d9d6ee', acc: '#ff5aa8', acc2: '#7a6cff', glow: '#ff8ad0', glow2: '#ffd36a',
    metal: '#a4a8c8', dark: '#2a2440', white: '#ffffff', gold: '#ffd36a', sock: '#ffffff', leg: '#ffe6db', boot: '#ffffff', gem: '#ff5aa8',
    style: 'twintails', outfit: 'skirt', legs: 'socks', sleeve: 'short', accessory: 'starclip', weapon: 'blaster', wing: 'star', chestPiece: 'bow',
    // 元氣、七人中最可愛：圓形輪廓的大眼、大虹膜與閃亮高光、張嘴笑
    face: { eye: { shape: 'round', w: 1.05, h: 1.26, iris: 1.14, hl: 'sparkle' }, brow: 'arch', mouth: 'open', blush: 'lines' }, bangs: 'wavy', size: 0.95, head: 1.0,
  },
  shion: {
    hair: '#a8e6ff', hairD: '#4f9fd6', hairL: '#f0fcff', eye: '#3aa8ff', eyeD: '#123a8a', eyeL: '#c0ecff',
    skin: '#fff4f2', skinS: '#ecc6c2', blush: '#ff9fb6', brow: '#4f8fc6', lash: '#1a2a4a',
    suit: '#eef8ff', suitD: '#b8d4ec', acc: '#3fb0ff', acc2: '#ffffff', glow: '#9ff0ff', glow2: '#e0faff',
    metal: '#b8c8e0', dark: '#2a3a58', white: '#ffffff', gold: '#e0f4ff', sock: '#e8f4ff', leg: '#e8f4ff', boot: '#d8ecff', gem: '#5fd6ff',
    style: 'hime', outfit: 'dress', legs: 'tights', sleeve: 'short', accessory: 'tiara', weapon: 'staff', wing: 'ice', chestPiece: 'bodice',
    // 沉靜：半垂的眼簾與長睫毛、細眉、小嘴、白瓷般的膚色、齊瀏海
    face: { eye: { w: 1.05, h: 0.9, lid: 0.3, iris: 0.95, hl: 'small', lash: 'long' }, brow: 'thin', mouth: 'small', blush: 'soft' }, bangs: 'blunt', size: 1.03, head: 0.97,
  },
  iris: {
    hair: '#a58bff', hairD: '#5b3fc4', hairL: '#e8e0ff', eye: '#ffc23a', eyeD: '#8a4a00', eyeL: '#fff0b0',
    skin: '#fbe3d8', skinS: '#e4b4a4', blush: '#ff90a8', brow: '#6a4ac8', lash: '#24143a',
    suit: '#2e2e4e', suitD: '#1a1a30', acc: '#b48cff', acc2: '#ffd36a', glow: '#c8a8ff', glow2: '#ffd36a',
    metal: '#8a8eb0', dark: '#1c1a2c', white: '#e8e4ff', gold: '#ffd36a', sock: '#262238', leg: '#262238', boot: '#2e2e4e', gem: '#c8a8ff',
    style: 'ponytail', outfit: 'shorts', legs: 'tights', sleeve: 'long', accessory: 'headset', weapon: 'rail', wing: 'blade', chestPiece: 'harness',
    // 冷靜的狙擊手：細長上挑的眼、銳利的眉、嘴角微揚、淚痣、側分瀏海、高挑
    face: { eye: { w: 1.0, h: 0.84, tilt: 0.2, lid: 0.18, iris: 0.92, hl: 'sharp' }, brow: 'sharp', mouth: 'smirk', blush: 'none', mole: 'eye' }, bangs: 'swept', size: 1.13, head: 0.93,
  },
  akane: {
    hair: '#ff6b3d', hairD: '#c23518', hairL: '#ffc8a8', eye: '#ff3d2a', eyeD: '#7a0a05', eyeL: '#ffb8a0',
    skin: '#f4caa6', skinS: '#da9a76', blush: '#ff7f8a', brow: '#c2401a', lash: '#3a1008',
    suit: '#fff4ea', suitD: '#4b3a46', acc: '#ff7a1a', acc2: '#3a3a48', glow: '#ffb35c', glow2: '#ff6a2a',
    metal: '#9a9aa8', dark: '#2a2a34', white: '#ffffff', gold: '#ffc04a', sock: '#3a3a48', leg: '#f4caa6', boot: '#3a3a48', gem: '#ff8a2a',
    style: 'bob', outfit: 'shorts', legs: 'socks', sleeve: 'short', accessory: 'goggles', weapon: 'cannon', wing: 'jet', chestPiece: 'suspenders',
    // 熱血：圓眼、粗眉上揚、露齒大笑加虎牙、雀斑、曬過的膚色、碎短瀏海、嬌小
    face: { eye: { w: 1.04, h: 1.08, tilt: 0.04 }, brow: 'thick', mouth: 'grin', fang: true, freckles: true, blush: 'lines' }, bangs: 'short', size: 0.86, head: 1.07,
  },
  raina: {
    hair: '#ffe066', hairD: '#d09a1a', hairL: '#fffbe0', eye: '#1fd2ff', eyeD: '#0a4a8a', eyeL: '#c0f6ff',
    skin: '#fadbc4', skinS: '#e6b196', blush: '#ff8fa0', brow: '#c08a10', lash: '#2a2010',
    suit: '#22304e', suitD: '#141c30', acc: '#ffd21a', acc2: '#1fd2ff', glow: '#fff07a', glow2: '#7fe8ff',
    metal: '#8a94b0', dark: '#161c2c', white: '#f0f4ff', gold: '#ffd21a', sock: '#1a2238', leg: '#1a2238', boot: '#ffd21a', gem: '#7fe8ff',
    style: 'sidetail', outfit: 'skirt', legs: 'tights', sleeve: 'long', accessory: 'catears', weapon: 'gauntlet', wing: 'volt', chestPiece: 'bell', collar: 'acc2',
    // 愛惡作劇但可愛：圓圓的大眼（不上斜）、單邊挑眉、貓嘴加虎牙、長短交錯的尖瀏海
    face: { eye: { w: 1.0, h: 1.05, tilt: -0.05, iris: 1.06 }, brow: ['raised', 'arch'], mouth: 'cat', fang: true, blush: 'lines' }, bangs: 'spiky', size: 0.99, head: 1.0,
  },
  amane: {
    hair: '#52e3b4', hairD: '#16977a', hairL: '#d6fff2', eye: '#14b88a', eyeD: '#064a3a', eyeL: '#b0ffe6',
    skin: '#fff0e6', skinS: '#f2c6b4', blush: '#ff9aa8', brow: '#16977a', lash: '#0a2a22',
    suit: '#f4fffb', suitD: '#c2e8dc', acc: '#1fc79a', acc2: '#ff6a8a', glow: '#8affd8', glow2: '#ff8aa8',
    metal: '#a0b4b0', dark: '#1e3a34', white: '#ffffff', gold: '#ffd36a', sock: '#1fc79a', leg: '#fff0e6', boot: '#f4fffb', gem: '#8affd8',
    style: 'buns', outfit: 'skirt', legs: 'socks', sleeve: 'short', accessory: 'antenna', weapon: 'missile', wing: 'pod', chestPiece: 'tie',
    // 冷靜的防空專家：下垂的睏睏眼、眼鏡、平嘴、圓圓的腮紅、圓弧瀏海
    face: { eye: { w: 1.0, h: 0.92, tilt: -0.16, lid: 0.26, hl: 'small' }, brow: 'soft', mouth: 'flat', blush: 'circle', glasses: '#1e5a4c' }, bangs: 'round', size: 0.91, head: 1.04,
  },
  nova: {
    hair: '#d6c8f4', hairD: '#8f78cc', hairL: '#f8f4ff', eye: '#b06aff', eyeD: '#4a1a8a', eyeL: '#f0d8ff',
    skin: '#fbe9e2', skinS: '#e8c2bc', blush: '#ff9ec0', brow: '#a08ad0', lash: '#2a1a40',
    suit: '#f2eefc', suitD: '#d6cdee', acc: '#ffc94a', acc2: '#b06aff', glow: '#ffe28a', glow2: '#e0b0ff', // 白色系偶像服（材質的亮部柔和壓縮讓白衣服的陰影與皺褶看得出來）
    metal: '#d0c8e8', dark: '#3a2a5a', white: '#ffffff', gold: '#ffc94a', sock: '#f4f0fa', leg: '#f4f0fa', boot: '#f4f0fa', gem: '#e0b0ff',
    style: 'wavy', outfit: 'dress', legs: 'tights', sleeve: 'short', accessory: 'halo', weapon: 'mic', wing: 'angel', chestPiece: 'sailor',
    // 銀河偶像：星形高光、長睫毛與眼影、唇彩、嘴邊的痣、中分瀏海、高挑
    face: { eye: { w: 1.0, h: 0.98, tilt: 0.03, hl: 'star', lash: 'long' }, brow: 'thinArch', mouth: 'gentle', shadow: '#c48aff', lips: '#ff8ab8', mole: 'mouth', blush: 'soft' }, bangs: 'parted', size: 1.08, head: 0.95,
  },
};
/** 每位少女的模型縮放（含個人身高 size：最矮的緋音 0.86 ～ 最高的艾莉絲 1.13） */
/**
 * 服裝風格：1 = 星光制服（上面的 GIRL3D 本身）、2 = 星際戰鬥服、3 = 銀河女神。每位少女各自選一種（工程模式「上場風格」）。
 * 只換衣服：服裝款式、配色、頭飾、胸前配件、翅膀；本人（髮型、瀏海、髮色、臉、身高、武器）永遠是 GIRL3D 的樣子，
 * girlSpec 合併時會強制保留 GIRL_PERSON_KEYS。大面積的顏色避開接近純白（主選單燈光下會白成一片）。
 */
const GIRL_COSTUME_NAMES = { 1: '星光制服', 2: '星際戰鬥服', 3: '銀河女神' };
const GIRL_PERSON_KEYS = ['style', 'bangs', 'hair', 'hairD', 'hairL', 'eye', 'eyeD', 'eyeL', 'skin', 'skinS', 'blush', 'brow', 'lash', 'face', 'size', 'head', 'weapon'];
const GIRL_COSTUMES = {
  // 星際戰鬥服：深色戰鬥服＋各自的霓虹強調色、長袖與褲襪、戰術配件、機械翅膀
  2: {
    luna: {
      look: '星際遊騎兵：通訊耳機、深色戰鬥服＋粉紅背帶、噴射背包',
      outfit: 'shorts', legs: 'tights', sleeve: 'long', accessory: 'headset', chestPiece: 'harness', wing: 'jet',
      suit: '#2c2552', suitD: '#1c1838', acc: '#ff4fa3', acc2: '#5fd6ff', glow: '#ff8ad0', glow2: '#7fe8ff',
      metal: '#9aa0c8', dark: '#15122a', white: '#e4e0fa', sock: '#2c2552', leg: '#2c2552', boot: '#ff4fa3', gem: '#5fd6ff',
    },
    shion: {
      look: '冰晶騎士：深藍戰甲＋天藍色短裙與馬甲、刃狀機械翼',
      outfit: 'skirt', legs: 'tights', sleeve: 'long', accessory: 'tiara', chestPiece: 'bodice', wing: 'blade',
      suit: '#20406e', suitD: '#152c50', acc: '#3a9ad8', acc2: '#dff2ff', glow: '#bff6ff', glow2: '#e8fbff',
      metal: '#c0d4ee', dark: '#0e1a30', white: '#d6eaff', gold: '#d6eaff', sock: '#20406e', leg: '#20406e', boot: '#c0d4ee', gem: '#7fe0ff',
    },
    iris: {
      look: '夜鷹狙擊手：黑色潛行服＋紅色領帶與紅色瞄準光',
      outfit: 'shorts', legs: 'tights', sleeve: 'long', chestPiece: 'tie', wing: 'blade',
      suit: '#1d1d2a', suitD: '#12121a', acc: '#a07cff', acc2: '#ff4a5e', glow: '#ff8a9a', glow2: '#ffd36a',
      metal: '#6c6c84', dark: '#0c0c14', white: '#d4d0ea', sock: '#1d1d2a', leg: '#1d1d2a', boot: '#2c2c3c', gem: '#ff4a5e',
    },
    akane: {
      look: '重裝爆破兵：深灰工作服＋警示黃吊帶、護目鏡、噴射背包',
      outfit: 'shorts', legs: 'socks', sleeve: 'long', chestPiece: 'suspenders', wing: 'jet',
      suit: '#3a3a48', suitD: '#262630', acc: '#ffc21a', acc2: '#ff7a1a', glow: '#ffb35c', glow2: '#ff6a2a',
      metal: '#9a9aa8', dark: '#1e1e26', white: '#e6e6ee', sock: '#ff7a1a', boot: '#262630', gem: '#ffc21a',
    },
    raina: {
      look: '雷光機兵：黑色外套＋青色貓咪項圈、雷電之翼',
      outfit: 'shorts', legs: 'tights', sleeve: 'long', chestPiece: 'bell', collar: 'acc', wing: 'volt',
      suit: '#22222c', suitD: '#16161e', acc: '#1fd2ff', acc2: '#ffd21a', glow: '#7fe8ff', glow2: '#fff07a',
      metal: '#8a94b0', dark: '#0e0e16', white: '#d8f2ff', sock: '#22222c', leg: '#22222c', boot: '#1fd2ff', gem: '#ffd21a',
    },
    amane: {
      look: '蒼穹管制官：管制耳機、深色制服＋綠色水手領、飛彈翼艙',
      outfit: 'skirt', legs: 'tights', sleeve: 'long', accessory: 'headset', chestPiece: 'sailor', wing: 'pod',
      suit: '#22323a', suitD: '#18242a', acc: '#1fc79a', acc2: '#ff6a8a', glow: '#8affd8', glow2: '#ff8aa8',
      metal: '#8aa4a0', dark: '#101a1e', white: '#d6f2ea', sock: '#22323a', leg: '#22323a', boot: '#1fc79a', gem: '#8affd8',
    },
    nova: {
      look: '電音歌姬：白色舞台裝＋霓虹桃紅短裙與蝴蝶結、光環、星光翼',
      outfit: 'skirt', legs: 'tights', sleeve: 'short', chestPiece: 'bow', wing: 'star',
      suit: '#f0ecfa', suitD: '#d4cceb', acc: '#ff4fd0', acc2: '#5fd6ff', glow: '#ff9ae8', glow2: '#9ae8ff',
      metal: '#9a8ac8', dark: '#2a1e4a', white: '#ffffff', sock: '#f0ecfa', leg: '#f0ecfa', boot: '#ff4fd0', gem: '#5fd6ff',
    },
  },
  // 銀河女神：寶石色禮服＋金色、皇冠 / 光環、天使與星光翅膀
  3: {
    luna: {
      look: '星光天使：玫瑰粉禮服＋金色外裙與蝴蝶結、皇冠、天使羽翼',
      outfit: 'dress', legs: 'tights', sleeve: 'short', accessory: 'tiara', chestPiece: 'bow', wing: 'angel',
      suit: '#dc6aa6', suitD: '#bc4e8a', acc: '#ffd36a', acc2: '#ff9ad2', glow: '#fff2a8', glow2: '#ffd0ee',
      white: '#fff0f6', gold: '#ffd36a', sock: '#dc6aa6', leg: '#f6c4dc', boot: '#ffd36a', gem: '#ff9ad2',
    },
    shion: {
      look: '午夜冰之女王：冰藍上衣與底裙＋深藍寶石色的外裙與馬甲、冰晶之翼',
      outfit: 'dress', legs: 'tights', sleeve: 'long', accessory: 'tiara', chestPiece: 'bodice', wing: 'ice',
      suit: '#8ccaf4', suitD: '#6aaee0', acc: '#2a3c7a', acc2: '#ffffff', glow: '#dffaff', glow2: '#ffffff',
      white: '#eef8ff', gold: '#d6ecff', metal: '#c8dcf0', sock: '#4f9ee0', leg: '#cfe6fb', boot: '#c8dcf0', gem: '#9ff0ff',
    },
    iris: {
      look: '星界觀測者：皇家紫禮服＋金色水手領、金色耳機、星光翅膀',
      outfit: 'dress', legs: 'tights', sleeve: 'long', chestPiece: 'sailor', wing: 'star',
      suit: '#4a3a8a', suitD: '#34286a', acc: '#b8b4e8', acc2: '#ffd36a', glow: '#fff0a0', glow2: '#ffd36a',
      metal: '#c8b880', dark: '#1e1640', white: '#ece6ff', gold: '#ffd36a', sock: '#4a3a8a', leg: '#2a2050', boot: '#ffd36a', gem: '#ffd36a',
    },
    akane: {
      look: '煌焰姬：深紅禮服＋金色背帶與皇冠、火焰噴射翼',
      outfit: 'dress', legs: 'tights', sleeve: 'short', accessory: 'tiara', chestPiece: 'harness', wing: 'jet',
      suit: '#b8321e', suitD: '#8e2414', acc: '#ffc04a', acc2: '#ff8a3a', glow: '#ffe08a', glow2: '#ff8a3a',
      metal: '#d0a060', dark: '#3a1410', white: '#ffeede', gold: '#ffc04a', sock: '#b8321e', leg: '#3a1a14', boot: '#ffc04a', gem: '#ffd36a',
    },
    raina: {
      look: '雷霆女帝：深紫禮服＋金色外裙、青色貓咪項圈與金鈴、雷電之翼',
      outfit: 'dress', legs: 'tights', sleeve: 'short', chestPiece: 'bell', wing: 'volt',
      suit: '#3a2a6e', suitD: '#281c50', acc: '#ffd21a', acc2: '#1fd2ff', glow: '#fff07a', glow2: '#7fe8ff',
      metal: '#c8b060', dark: '#16102c', white: '#ece6ff', gold: '#ffd21a', sock: '#3a2a6e', leg: '#3a2a6e', boot: '#ffd21a', gem: '#7fe8ff',
    },
    amane: {
      look: '翡翠賢者：翡翠綠禮服＋金色外裙與領帶、皇冠、天使羽翼',
      outfit: 'dress', legs: 'tights', sleeve: 'long', accessory: 'tiara', chestPiece: 'tie', wing: 'angel',
      suit: '#16806a', suitD: '#0e5e4c', acc: '#9ee8cc', acc2: '#ff6a8a', glow: '#d0ffe8', glow2: '#ffd36a',
      metal: '#c8b070', dark: '#0a2a22', white: '#e6fff6', gold: '#ffd36a', sock: '#16806a', leg: '#0e5e4c', boot: '#ffd36a', gem: '#8affd8',
    },
    nova: {
      look: '星詠女神：白色禮服＋淡紫外裙與蝴蝶結、金色點綴、光環、天使羽翼',
      chestPiece: 'bow', wing: 'angel',
      suit: '#f4f0fc', suitD: '#d8d0ee', acc: '#b8a4f0', acc2: '#ffd36a', glow: '#fff0a0', glow2: '#ffe08a',
      white: '#ffffff', gold: '#ffc94a', sock: '#f4f0fc', leg: '#f4f0fc', boot: '#ffd36a', gem: '#ffd36a',
    },
  },
};
/** 每位少女目前上場的服裝風格（工程模式「上場風格」設定，存在存檔） */
const GIRL_COSTUME = {};
function girlCostume(id) { return GIRL_COSTUME[id] || 1; }
/** 指定風格的完整規格（沒指定就用目前上場的風格）：衣服換掉，本人的欄位一律用第一代 */
function girlSpec(id, cos) {
  cos = cos || girlCostume(id);
  const base = GIRL3D[id], o = cos > 1 && GIRL_COSTUMES[cos] && GIRL_COSTUMES[cos][id];
  if (!o) return base;
  const S = Object.assign({}, base, o);
  for (const k of GIRL_PERSON_KEYS) S[k] = base[k];
  return S;
}
function girlScale(id) { return GIRL_SCALE * ((GIRL3D[id] && GIRL3D[id].size) || 1); }

/** 每位少女的材質組：單一貼圖集（臉＋閉眼臉＋色塊）→ 整個模型一個材質；另有能量翼用的加亮材質 */
const _girlMats = {};
function girlMaterials(id, cos) {
  cos = cos || girlCostume(id);
  const mk = id + '|' + cos;
  if (_girlMats[mk]) return _girlMats[mk];
  const S = girlSpec(id, cos);
  const colors = Object.assign({}, S, { line: '#24142e', pad: '#3a4260', padL: S.glow });
  const faces = makeFaceTextures(S);
  const atlas = makeGirlAtlas(GIRL_SWATCH, colors, GIRL_EMISSIVE, faces.face, faces.lids);
  const m = {
    pal: girlToonMaterial(atlas),
    energy: energyMaterial(S.glow, 0.62),
    faceCanvas: faces.face,
  };
  _girlMats[mk] = m;
  return m;
}

/** 頭的半徑（模型單位）；頭髮外殼是 1.075 倍 */
const GIRL_HEAD_R = 19.5;
/**
 * 瀏海的每一束：從頭頂往下沿著頭髮外殼長出來，角度 ph0 → ph1、th0 → th1（跟 sphPt 同一套球座標），
 * r(s) 是離頭中心的距離、width(s) 是寬度（s = 0 髮根 → 1 髮尖）。建模型和畫臉上的瀏海陰影共用這一份
 */
function bangStrands(S, nB) {
  const bangs = S.bangs || 'wavy', HR = GIRL_HEAD_R * 1.075, out = [];
  for (let i = 0; i < nB; i++) {
    const f = i / (nB - 1), c = f - 0.5;
    let len = 0.42 + 0.14 * Math.sin(f * Math.PI * 3.3 + 1.1) + (f === 0.5 ? -0.06 : 0), sweep = 0, wid = 7.6, blunt = false;
    if (bangs === 'blunt') { len = 0.5; wid = 8.6; blunt = true; }                                   // 齊瀏海（姬髮切）
    else if (bangs === 'swept') { len = 0.26 + 0.42 * f; sweep = 0.34; }                             // 側分：往一邊撥，越往那邊越長
    else if (bangs === 'parted') { len = 0.18 + 0.66 * Math.abs(c); sweep = (c < 0 ? -1 : 1) * 0.24; } // 中分：中間露出額頭
    else if (bangs === 'short') { len = 0.2 + 0.07 * ((i * 5) % 3); wid = 8.4; }                    // 碎短瀏海
    else if (bangs === 'spiky') { len = 0.3 + (i % 2 ? 0.2 : 0.02); wid = 7; }                       // 長短交錯的尖瀏海
    else if (bangs === 'round') { len = 0.42 - 0.8 * c * c; wid = 8.2; }                             // 圓弧：中間長、兩側短
    out.push({
      ph0: Math.PI / 2 + lerp(-1.08, 1.08, f), ph1: Math.PI / 2 + lerp(-0.98, 0.98, f) * 0.94 + sweep, th0: 0.62, th1: 0.98 + len,
      r: s => HR * lerp(1.02, 0.985, s) + 0.5,
      width: blunt ? (s => wid * (s < 0.8 ? 1 - 0.15 * s : 0.88 * (1 - ((s - 0.8) / 0.2) * 0.55)) + 0.3) : (s => wid * Math.pow(1 - s, 0.75) + 0.3),
    });
  }
  return out;
}

/* ---------- 幾何小工具 ---------- */
function sphPt(c, r, phi, th) {
  return [c[0] - r * Math.cos(phi) * Math.sin(th), c[1] + r * Math.cos(th), c[2] + r * Math.sin(phi) * Math.sin(th)];
}
/** 下巴收尖的頭部變形 */
function deformHead(g, R) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < 0) {
      const t = Math.min(1, -y / R), k = Math.pow(t, 1.7);
      x *= 1 - 0.27 * k;
      z *= 1 - 0.1 * k;
      if (z > 0) z *= 1 + 0.05 * t;
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
/**
 * 貼著百褶裙摺痕的環（裙邊、發光環）：參數和 pleated() 相同，再給高度 y、環的粗細 tube、往外推 out。
 * 正圓的環會一段埋進摺痕、一段露出來，看起來像虛線；所以環用和裙子相同的分段與頂點角度，
 * 每個頂點都算出裙子表面在那個角度、那個高度的實際半徑，再往外推，環就完全貼著裙子起伏
 */
const PLEAT_SEGS = 40;
function pleatRing(rt, rb, yt, yb, n, amp, y, tube, out) {
  const t = (y - yb) / (yt + 0.3 - yb);          // 在裙子外側斜面上的位置（0 = 下緣）
  const R0 = rb + (rt - rb) * t;
  const g = new THREE.TorusGeometry(R0, tube, 4, sg(PLEAT_SEGS, 5));
  g.rotateX(Math.PI / 2);
  g.rotateY(-Math.PI / 2);                        // 頂點角度對齊 LatheGeometry（從 +z 開始）
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), rho = Math.hypot(x, z);
    const fb = 1 + amp * (0.5 - 0.5 * Math.cos(n * Math.atan2(z, x)));   // 下緣頂點的摺痕倍率（k = 1）
    const surf = rb * fb * (1 - t) + rt * t;                              // 裙子表面在這個角度、高度 y 的半徑
    const k = (surf + (out || 0) + rho - R0) / rho;
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  g.translate(0, y, 0);
  g.computeVertexNormals();
  return g;
}
/** 百褶裙 / 洋裙：薄殼旋轉體＋角度方向的摺痕 */
function pleated(rt, rb, yt, yb, n, amp) {
  const g = GEO.lathe([[rt * 0.93, yt], [rb * 0.95, yb + 0.4], [rb, yb], [rt, yt + 0.3]], PLEAT_SEGS);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const a = Math.atan2(z, x), k = clamp((yt - y) / (yt - yb), 0, 1);
    const f = 1 + amp * k * (0.5 - 0.5 * Math.cos(n * a));
    p.setXYZ(i, (x / r) * r * f, y, (z / r) * r * f);
  }
  g.computeVertexNormals();
  return g;
}
/** 水平環（圓環沿 XZ 平面），arc 置中於 +z 前方 */
function hring(R, r, y, arc, cx, cz) {
  const g = GEO.torus(R, r, 4, 28, arc === undefined ? TAU : arc);
  g.rotateX(Math.PI / 2);
  if (arc !== undefined) g.rotateY(arc / 2 - Math.PI / 2 + Math.PI);
  g.translate(cx || 0, y, cz || 0);
  return g;
}
function leaf(L, w, depth) {
  return GEO.shape([[0, 0], [L * 0.22, w * 0.5], [L * 0.62, w * 0.55], [L, 0], [L * 0.6, -w * 0.28], [L * 0.22, -w * 0.32]], depth || 0.6);
}

/* ---------- 武器姿勢（右手 / 左手位置；F 之前的相對座標） ---------- */
function weaponPose(w, lv) {
  const P = {
    elbowR: [12.5, 37.5, 5.5], handR: [10, 36, 12.5],
    elbowL: [-12.8, 35.5, 1], handL: [-13, 28.5, 2],
  };
  if (w === 'rail') { P.elbowR = [12.8, 37, 3.5]; P.handR = [8, 37.5, 9]; P.elbowL = [-8, 37, 8]; P.handL = [3, 38.6, 16]; }
  if (w === 'staff') { P.elbowR = [13.5, 37.5, 4]; P.handR = [12, 38.5, 9]; }
  if (w === 'cannon') { P.elbowR = [15.8, 40.5, 3]; P.handR = [13.2, 44.5, 7.5]; }
  if (w === 'mic') { P.elbowR = [13, 37.5, 4.5]; P.handR = [6.8, 46.2, 9.6]; P.elbowL = [-15.5, 49, 1.5]; P.handL = [-16.5, 57, 3.5]; }
  if (w === 'blaster' && lv >= 2) { P.elbowL = [-12.5, 37.5, 5.5]; P.handL = [-10, 36, 12.5]; }
  return P;
}
/**
 * 槍口：子彈、雷射、閃電、飛彈發出的位置（模型座標，跟 buildGirlTemplate「武器」的尺寸一致——改了武器的大小這裡要一起改）。
 * 回傳陣列；有好幾個槍口的武器（露娜 Lv3 雙槍、天音的發射管與肩部莢艙）輪流發射。諾娃的麥克風沒有子彈
 */
function weaponMuzzles(w, lv) {
  const F = 5, P = weaponPose(w, lv), H = [P.handR[0], P.handR[1] + F, P.handR[2]];
  if (w === 'blaster') { // 槍管尾端（發光環）
    const out = [[H[0], H[1] + 1.6, H[2] + 14 + lv * 2]];
    if (lv >= 2) out.push([P.handL[0], P.handL[1] + F + 1.6, P.handL[2] + 14 + lv * 2]);
    return out;
  }
  if (w === 'staff') { // 杖頭圓環中間的冰晶
    const sb = [H[0] - 0.6, H[1] - 14, H[2] - 1.5], st = [H[0] + 4.6, H[1] + 19, H[2] + 3];
    const sd = [st[0] - sb[0], st[1] - sb[1], st[2] - sb[2]], k = 1 + (3.8 + lv * 0.45 + 1.9) / Math.hypot(sd[0], sd[1], sd[2]);
    return [[sb[0] + sd[0] * k, sb[1] + sd[1] * k, sb[2] + sd[2] * k]];
  }
  if (w === 'rail') return [[H[0], H[1] + 1.8, H[2] + 14 + 18 + lv * 6]]; // 加速軌的前端
  if (w === 'cannon') { const L = 26 + lv * 4; return [[13, 49 + F, -2 + L * 0.18 + L / 2 + 3.4]]; } // 肩扛砲的砲口
  if (w === 'gauntlet') return [[H[0], H[1] + 5.8, H[2] + 8.4]]; // 拳套上方兩根電極之間的電弧球
  if (w === 'missile') { // 手上莢艙的發射管＋（Lv2 起）肩部莢艙
    const tubes = lv === 0 ? [[0, 0]] : lv === 1 ? [[-1.7, 0], [1.7, 0]] : [[-1.8, 1.4], [1.8, 1.4], [0, -1.6]];
    const out = tubes.map(([ox, oy]) => [H[0] + 1 + ox, H[1] + 2.5 + oy, H[2] + 2.5 + 10.1]);
    if (lv >= 1) for (const sx of [-1, 1]) for (const ox of [-1.4, 1.4]) out.push([sx * 12.5 + ox, 49.5 + F, 4.4]);
    return out;
  }
  return [];
}
// 給遊戲邏輯用的槍口（game.js 的 muzzle）：各等級的 [側向, 高度, 前方]，乘上個人身高後的世界單位（= 格）
for (const id of GIRL_IDS) if (GIRL3D[id]) TOWERS[id].muzzle = [0, 1, 2].map(lv => weaponMuzzles(GIRL3D[id].weapon, lv).map(p => p.map(v => v * girlScale(id))));

/* ---------- 主建構 ---------- */
function buildGirlTemplate(id, lv, cos) {
  cos = cos || girlCostume(id);
  const S = girlSpec(id, cos);
  const T = new Template('girl_' + id + '_' + lv + '_c' + cos, { swatches: GIRL_SWATCH, layout: GIRL_ATLAS, outline: true, height: 1.25 });
  const F = 5, Y = v => v + F;
  const P3 = a => [a[0], Y(a[1]), a[2]];
  const hi = GQ.level >= 2, ultra = GQ.level >= 4, low = GQ.level <= 0;
  const A = (b, m, g, o) => T.add(b, m, g, o);
  const pose = weaponPose(S.weapon, lv);
  const HC = [0, Y(62), 0.5], R = GIRL_HEAD_R, HR = R * 1.075;

  // 骨骼
  T.bone('padBase', 'root', [0, 0, 0]); // 底座：反向抵銷個人身高，每個人的底座一樣大
  T.bone('padRing', 'padBase', [0, 3, 0]);
  T.bone('spine', 'root', [0, Y(30), 0]);
  T.bone('head', 'spine', [0, Y(49), 0]);
  T.bone('lids', 'head', HC);
  T.bone('armL', 'spine', [-10.2, Y(43.5), 0]);
  T.bone('armR', 'spine', [10.2, Y(43.5), 0]);
  T.bone('hand', 'armR', P3(pose.handR));
  T.bone('handL', 'armL', P3(pose.handL));
  T.bone('wingL', 'spine', [-3, Y(41), -6]);
  T.bone('wingR', 'spine', [3, Y(41), -6]);
  T.bone('ring', 'head', [0, Y(63), -13]);

  /* --- 底座 --- */
  A('padBase', 'p:pad', GEO.cyl(30, 33, 5, 8), { r: [0, Math.PI / 8, 0], p: [0, 2.5, 0] });
  A('padBase', 'p:dark', GEO.cyl(26, 26, 0.8, 8), { r: [0, Math.PI / 8, 0], p: [0, 5.05, 0] });
  A('padBase', 'p:padL', hring(28, 1.0, 5.2));
  if (lv >= 1) {
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      A('padBase', 'p:padL', GEO.box(5, 2, 2.4), { r: [0, -a, 0], p: [Math.cos(a) * 31.5, 4, Math.sin(a) * 31.5] });
    }
  }
  if (lv >= 2) {
    A('padRing', 'p:glow', hring(35, 0.7, 3.5));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      A('padRing', 'p:glow2', GEO.box(3, 0.8, 1.2), { r: [0, -a, 0], p: [Math.cos(a) * 35, 3.5, Math.sin(a) * 35] });
    }
  }
  if (S.weapon === 'mic' && lv >= 1) A('padRing', 'p:glow2', hring(23, 0.6, 5.8));

  /* --- 腿 --- */
  for (const sx of [-1, 1]) {
    const x = sx * 4.4;
    const legM = S.legs === 'socks' ? 'p:skin' : 'p:leg';
    A('root', legM, limb(3.1, [x, Y(22), 0], [x * 1.03, Y(7), 0.3], 10));
    if (S.legs === 'socks') {
      A('root', 'p:sock', GEO.cyl(3.4, 3.3, 9.5, 12, true), { p: [x * 1.02, Y(11), 0.25] });
      A('root', 'p:acc', GEO.torus(3.4, 0.7, 4, 14), { r: [Math.PI / 2, 0, 0], p: [x * 1.02, Y(15.6), 0.25] });
    }
    A('root', 'p:boot', GEO.cyl(3.8, 4.15, 9, 12), { p: [x * 1.03, Y(4.5), 0.3] });
    A('root', 'p:boot', GEO.ellipsoid(3.9, 3.0, 5.4, 12, 8), { p: [x * 1.03, Y(2.3), 2.5] });
    A('root', 'p:dark', GEO.cyl(4.4, 4.4, 1.3, 12), { s: [1, 1, 1.4], p: [x * 1.03, Y(0.65), 1.2] });
    A('root', 'p:acc', GEO.torus(3.95, 0.85, 4, 14), { r: [Math.PI / 2, 0, 0], p: [x * 1.03, Y(9.2), 0.3] });
    if (lv >= 1) {
      A('root', 'p:glow', GEO.box(1.1, 6, 0.8), { p: [x * 1.03, Y(5), 4.25] });
      A('root', 'p:acc', GEO.ellipsoid(2.7, 2.5, 1.7, 10, 8), { p: [x * 1.02, Y(13.2), 2.9] });
    }
  }

  /* --- 裙 / 褲（掛在軀幹上：閒置晃動時和上半身一起動，腰線不會滑動） --- */
  if (S.outfit === 'skirt') {
    const SK = [8.7, 15.5, Y(31), Y(17.5), 12, 0.08];
    A('spine', 'p:acc', pleated(...SK));
    A('spine', 'p:white', pleatRing(...SK, Y(17.85), 0.75, 0.15));
    if (lv >= 1) A('spine', 'p:glow', pleatRing(...SK, Y(19.4), 0.42, 0.15));
  } else if (S.outfit === 'dress') {
    const UD = [8.7, 18.5, Y(31), Y(10.5), 16, 0.06], OD = [8.9, 16.6, Y(31), Y(16), 10, 0.1];
    A('spine', 'p:suit', pleated(...UD));
    A('spine', 'p:acc', pleated(...OD));
    A('spine', 'p:white', pleatRing(...OD, Y(16.3), 0.7, 0.15));
    A('spine', 'p:acc', pleatRing(...UD, Y(10.85), 0.85, 0.15)); // 襯裙下緣的彩色裙邊：和淺色褲襪、靴子分得開
    if (lv >= 1) A('spine', 'p:glow', pleatRing(...UD, Y(12.5), 0.45, 0.2));
  } else {
    A('spine', 'p:suitD', GEO.lathe([[0.01, Y(21.5)], [8.6, Y(21.5)], [9.8, Y(24.5)], [9.2, Y(31)], [0.01, Y(31.5)]], 16), { s: [1, 1, 0.88] });
    A('spine', 'p:acc', hring(9.6, 0.9, Y(22.2)));
    if (lv >= 1) for (const sx of [-1, 1]) A('spine', 'p:acc', GEO.box(6.5, 8, 1.2), { r: [0.15, sx * 0.55, 0], p: [sx * 7.2, Y(25.5), 4.6] });
  }

  /* --- 軀幹 --- */
  A('spine', 'p:suit', GEO.lathe([[0.01, Y(29.5)], [8.1, Y(30)], [8.9, Y(33)], [9.4, Y(37)], [9.6, Y(40.5)], [8.6, Y(43.6)], [5.3, Y(45.7)], [3.2, Y(46.6)], [0.01, Y(46.8)]], 20), { s: [1, 1, 0.8] });
  // ---- 胸前的個人特色服裝（取代原本大家共用的星星徽章）----
  // 軀幹（旋轉體，前後壓扁 0.8）表面上的點：onChest(x, y, 往外推)
  const TP = [[Y(29.5), 0.01], [Y(30), 8.1], [Y(33), 8.9], [Y(37), 9.4], [Y(40.5), 9.6], [Y(43.6), 8.6], [Y(45.7), 5.3]];
  const torsoR = y => { for (let i = 1; i < TP.length; i++) if (y <= TP[i][0]) { const [y0, r0] = TP[i - 1], [y1, r1] = TP[i]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); } return 5.3; };
  const onChest = (x, y, out) => [x, y, 0.8 * Math.sqrt(Math.max(0, torsoR(y) ** 2 - x * x)) + (out || 0)];
  const strap = (mat, pts, w, d) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; A('spine', mat, between(GEO.box(w, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + 0.4, d), a, b)); } };
  const star3 = lv >= 2; // Lv3：配件的重點部位發光或鑲寶石
  const piece = S.chestPiece;
  if (piece === 'bow') {
    // 露娜：胸前粉紅大蝴蝶結，中間一顆愛心，兩條緞帶垂下
    const c = onChest(0, Y(40.6), 0.6);
    for (const sx of [-1, 1]) {
      A('spine', 'p:acc', GEO.ellipsoid(3.4, 2.3, 1.3, 12, 8), { r: [0, 0, sx * 0.32], p: [sx * 3.3, Y(41), c[2] - 0.3] });
      strap('p:acc', [onChest(sx * 0.9, Y(39.6), 0.5), onChest(sx * 2.7, Y(35), 0.5)], 1.5, 0.5);
    }
    A('spine', 'p:acc2', GEO.ellipsoid(1.6, 1.8, 1.2, 10, 8), { p: [0, Y(40.7), c[2] + 0.2] });
    A('spine', star3 ? 'p:gem' : 'p:glow2', GEO.shape([[0, -1.6], [1.6, 0.2], [1.5, 1.1], [0.8, 1.5], [0, 0.9], [-0.8, 1.5], [-1.5, 1.1], [-1.6, 0.2]], 0.6, 0.15), { p: [0, Y(40.6), c[2] + 1.2] });
  } else if (piece === 'bodice') {
    // 霜音：藍色馬甲（貼著胸口的弧形片，有厚度）＋白色交叉綁帶，頂端別一顆冰晶胸針（魔法師風）
    const ys = [Y(31.6), Y(33), Y(37), Y(40.6)];
    const prof = ys.slice().reverse().map(y => [torsoR(y) + 0.05, y]).concat(ys.map(y => [torsoR(y) + 0.5, y]));
    A('spine', 'p:acc', new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(q[0], q[1])), sg(16, 6), -1.05, 2.1), { s: [1, 1, 0.8] });
    const ly = [Y(39.8), Y(38), Y(36.2), Y(34.4), Y(32.6)];
    for (const sx of [-1, 1]) strap('p:white', ly.map((y, i) => onChest((i % 2 ? -sx : sx) * 1.15, y, 0.62)), 0.34, 0.26);
    A('spine', star3 ? 'p:gem' : 'p:glow', GEO.octa(star3 ? 1.8 : 1.5), { s: [1, 1.5, 0.8], p: onChest(0, Y(41.4), 1.0) });
  } else if (piece === 'harness') {
    // 艾莉絲：戰術背帶（兩條肩帶＋胸前橫帶）、準星胸章、腰間彈藥小包
    for (const sx of [-1, 1]) {
      strap('p:acc', [[sx * 5.6, Y(45.4), 4.2], onChest(sx * 5.0, Y(41.5), 0.35), onChest(sx * 4.3, Y(32.4), 0.35)], 1.8, 0.5);
      A('spine', 'p:suitD', GEO.box(2.6, 2.8, 1.6), { r: [0, sx * 0.62, 0], p: onChest(sx * 6.3, Y(31.1), 1.1) });
      A('spine', 'p:acc2', GEO.box(2.8, 0.7, 1.8), { r: [0, sx * 0.62, 0], p: onChest(sx * 6.3, Y(32.4), 1.15) });
    }
    A('spine', 'p:acc', hring(9.9, 0.5, Y(38), 1.05), { s: [1, 1, 0.8] });
    const pc = onChest(0, Y(38), 0.75);
    A('spine', 'p:metal', GEO.cyl(2.0, 2.0, 0.7, 14), { r: [Math.PI / 2, 0, 0], p: pc });
    A('spine', star3 ? 'p:glow2' : 'p:glow', GEO.torus(1.15, 0.22, 3, 16), { p: [pc[0], pc[1], pc[2] + 0.4] });
    for (const [bw, bh, ox, oy] of [[0.9, 0.22, 0.95, 0], [0.9, 0.22, -0.95, 0], [0.22, 0.9, 0, 0.95], [0.22, 0.9, 0, -0.95]]) A('spine', star3 ? 'p:glow2' : 'p:glow', GEO.box(bw, bh, 0.3), { p: [pc[0] + ox, pc[1] + oy, pc[2] + 0.4] });
  } else if (piece === 'suspenders') {
    // 緋音：橘色吊帶＋金屬釦，中間的胸前口袋插著一支螺絲起子（技師風）
    for (const sx of [-1, 1]) {
      strap('p:acc', [[sx * 5.3, Y(45.6), 3.6], onChest(sx * 5.0, Y(41), 0.35), onChest(sx * 4.7, Y(31.8), 0.35)], 1.7, 0.5);
      A('spine', star3 ? 'p:gold' : 'p:metal', GEO.sphere(0.8, 8, 6), { p: onChest(sx * 4.7, Y(32.6), 0.85) });
    }
    const pk = onChest(0, Y(37.2), 0.35);
    A('spine', 'p:suitD', GEO.box(3.8, 3.2, 0.6), { p: pk });
    A('spine', 'p:acc', GEO.box(3.9, 0.6, 0.7), { p: [pk[0], pk[1] + 1.4, pk[2] + 0.05] });
    A('spine', 'p:acc2', GEO.cyl(0.42, 0.42, 1.8, 8), { p: [1.0, Y(39.6), pk[2] - 0.1] });
    A('spine', 'p:metal', GEO.cyl(0.16, 0.16, 1.4, 6), { p: [1.0, Y(41.1), pk[2] - 0.1] });
    if (star3) A('spine', 'p:gold', GEO.torus(0.75, 0.3, 4, 12), { p: [pk[0] - 0.9, pk[1] - 0.2, pk[2] + 0.4] });
  } else if (piece === 'bell') {
    // 雷娜：貓咪鈴鐺項圈（青色領環＋金色鈴鐺）、外套拉鍊、胸前閃電徽章
    const bc = [0, Y(41.5), onChest(0, Y(41.5), 0)[2] + 1.3];
    A('spine', star3 ? 'p:glow' : 'p:gold', GEO.sphere(1.75, 12, 10), { p: bc });
    A('spine', 'p:dark', GEO.box(2.0, 0.32, 0.5), { p: [0, bc[1] - 0.55, bc[2] + 1.45] });
    A('spine', 'p:dark', GEO.sphere(0.36, 6, 5), { p: [0, bc[1] - 0.95, bc[2] + 1.35] });
    A('spine', 'p:gold', GEO.torus(0.55, 0.2, 4, 10), { p: [0, bc[1] + 1.8, bc[2] - 0.4] });
    strap('p:metal', [onChest(0, Y(40), 0.15), onChest(0, Y(36.5), 0.15), onChest(0, Y(32.2), 0.15)], 0.6, 0.4);
    for (const sx of [-1, 1]) strap('p:acc', [onChest(sx * 0.8, Y(40), 0.1), onChest(sx * 0.8, Y(36.5), 0.1), onChest(sx * 0.8, Y(32.2), 0.1)], 0.5, 0.4);
    A('spine', 'p:metal', GEO.box(0.8, 1.5, 0.5), { p: onChest(0.35, Y(38.8), 0.5) });
    A('spine', 'p:acc', GEO.shape([[0, 3.2], [1.7, 0.4], [0.5, 0.4], [1.5, -3.2], [-1.5, 0.7], [-0.3, 0.7]], 0.5), { s: [0.55, 0.5, 1], r: [0, -0.55, 0], p: onChest(-5.1, Y(38.6), 0.3) });
  } else if (piece === 'tie') {
    // 天音：領帶＋領帶夾，左胸別著識別證（冷靜的防空專家）
    const kz = onChest(0, Y(42.6), 0.45)[2];
    A('spine', 'p:acc2', GEO.box(2.0, 1.6, 1.0), { p: [0, Y(42.6), kz] });
    A('spine', 'p:acc2', GEO.shape([[-0.95, 0], [0.95, 0], [1.7, -7.0], [0, -8.6], [-1.7, -7.0]], 0.5), { r: [0.06, 0, 0], p: [0, Y(41.9), onChest(0, Y(38), 0.35)[2]] });
    A('spine', 'p:metal', GEO.box(3.0, 0.42, 0.42), { p: onChest(0, Y(37.6), 0.9) });
    if (star3) A('spine', 'p:gem', GEO.sphere(0.6, 8, 6), { p: onChest(0.9, Y(37.6), 1.3) });
    const bd = onChest(-5.3, Y(38.2), 0.3);
    A('spine', 'p:white', GEO.box(2.6, 3.3, 0.35), { r: [0, -0.62, 0], p: bd });
    A('spine', 'p:acc', GEO.box(2.7, 0.8, 0.4), { r: [0, -0.62, 0], p: [bd[0], bd[1] + 1.25, bd[2] + 0.02] });
    A('spine', 'p:metal', GEO.box(0.9, 0.9, 0.5), { r: [0, -0.62, 0], p: [bd[0], bd[1] + 2.0, bd[2]] });
  } else if (piece === 'sailor') {
    // 諾娃：偶像風的水手服領——紫色 V 字領片（外緣白色滾邊）從領口斜斜收到胸口，底部打一個黃色領巾結、兩條領巾垂下，結上別著音符（Lv3 變成寶石色）
    for (const sx of [-1, 1]) {
      strap('p:acc2', [onChest(sx * 6.2, Y(43.1), 0.4), onChest(sx * 3.4, Y(40.5), 0.45), onChest(sx * 0.7, Y(38.0), 0.45)], 2.7, 0.4);
      strap('p:gold', [onChest(sx * 7.1, Y(42.4), 0.62), onChest(sx * 4.3, Y(39.8), 0.68), onChest(sx * 1.7, Y(37.4), 0.66)], 0.42, 0.3);
      strap('p:acc', [onChest(sx * 0.5, Y(37.1), 0.8), onChest(sx * 1.7, Y(33.6), 0.6)], 1.5, 0.35);
    }
    const kc = onChest(0, Y(37.7), 1.0);
    A('spine', 'p:acc', GEO.ellipsoid(1.8, 1.3, 1.0, 12, 8), { p: kc });
    for (const by of [Y(35.4), Y(33.3)]) A('spine', 'p:gold', GEO.sphere(0.62, 8, 6), { p: onChest(0, by, 0.55) });
    A('spine', star3 ? 'p:gem' : 'p:acc2', GEO.shape([[-1.7, -2.2], [-1.2, -2.8], [-0.3, -2.9], [0.5, -2.5], [0.8, -2.0], [0.8, 1.2], [1.9, 0.4], [2.0, 1.4], [0.8, 2.6], [0.4, 2.6], [0.4, -1.7], [-0.2, -1.5], [-1.1, -1.6]], 0.5, 0.08), { s: [0.45, 0.45, 1], p: [kc[0] + 0.1, kc[1], kc[2] + 0.95] });
  }
  // 衣領：彩色領環剛好露在下巴下方，臉和上衣之間有清楚的分界（雷娜是青色的貓咪項圈）
  A('spine', 'p:' + (S.collar || 'acc'), hring(8.4, 1.3, Y(43.4)), { s: [1, 1, 0.8] });
  A('spine', 'p:acc2', hring(8.25, 1.15, Y(31)), { s: [1, 1, 0.8] });
  A('spine', lv >= 1 ? 'p:gem' : 'p:metal', GEO.box(3.6, 2.6, 1.2), { p: [0, Y(31), 6.9] });
  A('spine', 'p:skin', GEO.cyl(2.6, 2.8, 5.5, 10), { p: [0, Y(47.8), 0] });
  for (const sx of [-1, 1]) A('spine', 'p:suit', GEO.ellipsoid(4.4, 4.0, 4.2, 12, 10), { p: [sx * 10.9, Y(42.2), 0] });
  if (lv >= 1) {
    for (const sx of [-1, 1]) {
      A('spine', 'p:acc', GEO.ellipsoid(5.4, 2.6, 5.2, 12, 8), { r: [0, 0, -sx * 0.35], p: [sx * 11.4, Y(45.3), 0] });
      A('spine', 'p:white', GEO.torus(4.6, 0.5, 3, 16), { r: [Math.PI / 2, 0, -sx * 0.35], p: [sx * 11.4, Y(44.4), 0] });
      if (S.wing !== 'jet') {
        A('spine', 'p:metal', GEO.cyl(2.0, 1.4, 9, 10), { r: [0.35, 0, -sx * 0.15], p: [sx * 4.4, Y(41), -7.6] });
        A('spine', 'p:glow', GEO.cyl(1.25, 1.25, 1, 10), { r: [0.35, 0, -sx * 0.15], p: [sx * 4.2, Y(36.6), -6.1] });
      }
    }
  }

  /* --- 手臂 --- */
  const arm = (side, elbow, hand) => {
    const b = side < 0 ? 'armL' : 'armR', hb = side < 0 ? 'handL' : 'hand';
    const sh = [side * 10.4, Y(42), 0], el = P3(elbow), ha = P3(hand);
    const sleeveM = S.sleeve === 'long' ? 'p:suit' : 'p:skin';
    A(b, sleeveM, limb(2.35, sh, el, 9));
    A(b, sleeveM, limb(2.2, el, ha, 9));
    const w0 = [lerp(el[0], ha[0], 0.66), lerp(el[1], ha[1], 0.66), lerp(el[2], ha[2], 0.66)];
    const w1 = [lerp(el[0], ha[0], 0.8), lerp(el[1], ha[1], 0.8), lerp(el[2], ha[2], 0.8)];
    A(b, 'p:acc', rod(2.65, 2.65, w0, w1, 10));
    A(hb, 'p:' + (S.sleeve === 'long' ? 'acc' : 'white'), GEO.sphere(2.75, 10, 8), { p: ha });
  };
  arm(1, pose.elbowR, pose.handR);
  arm(-1, pose.elbowL, pose.handL);

  /* --- 頭部 --- */
  // 頭：下巴底下（JAW_TH 之後）是陰影的膚色——臉和身體之間有一道下巴陰影（動畫常見的畫法，模型的脖子藏在頭裡，沒有脖子可以畫陰影）；
  // 顏色取自臉貼圖左上角（瀏海陰影區）
  const JAW_TH = 2.55, hsAll = sg(24, 3), hsJaw = Math.max(2, Math.round(hsAll * (Math.PI - JAW_TH) / Math.PI));
  A('head', 'face', solidUV(deformHead(new THREE.SphereGeometry(R, sg(30, 5), Math.max(3, hsAll - hsJaw), 0, TAU, 0, JAW_TH), R), 0.03, 0.4), { p: HC });
  A('head', 'face', solidUV(deformHead(new THREE.SphereGeometry(R, sg(30, 5), hsJaw, 0, TAU, JAW_TH, Math.PI - JAW_TH), R), 0.03, 0.95), { p: HC });
  const faceG = new THREE.SphereGeometry(R * 1.006, sg(28, 10), sg(20, 8), FACE.phiStart, FACE.phiLen, FACE.thetaStart, FACE.thetaLen);
  A('head', 'face', deformHead(faceG, R * 1.006), { p: HC });
  const lidG = new THREE.SphereGeometry(R * 1.013, sg(28, 10), sg(20, 8), FACE.phiStart, FACE.phiLen, FACE.thetaStart, FACE.thetaLen);
  A('lids', 'lids', deformHead(lidG, R * 1.013), { p: HC });

  /* --- 頭髮 --- */
  const capC = [HC[0], HC[1] + 0.4, HC[2] - 0.5];
  A('head', 'p:hair', new THREE.SphereGeometry(HR, sg(30, 10), sg(12, 5), 0, TAU, 0, 1.22), { p: capC });
  A('head', 'p:hair', deformHead(new THREE.SphereGeometry(HR, sg(24, 8), sg(12, 4), FACE.phiStart + FACE.phiLen - 0.12, TAU - FACE.phiLen + 0.24, 1.1, 1.35), HR), { p: capC });
  // 天使光環（髮絲高光）
  if (!low) A('head', 'p:hairL', hring(15.9, 0.85, Y(76.6), 2.3, HC[0], HC[2]));
  // 瀏海：每個人的剪法不同（S.bangs）；臉上的瀏海陰影用同一份形狀（bangStrands）
  for (const b of bangStrands(S, hi ? 9 : 6)) {
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const s = k / 4;
      pts.push(sphPt(HC, b.r(s), lerp(b.ph0, b.ph1, s), lerp(b.th0, b.th1, s)));
    }
    A('head', 'p:hair', strand(pts, b.width, s => 2.7 * (1 - s * 0.6), { center: HC, along: 6, around: 6 }));
  }
  // 側髮
  for (const sx of [-1, 1]) {
    if (S.style === 'hime') {
      const pts = [[sx * 17.5, Y(74), 7], [sx * 20.2, Y(64), 8], [sx * 20, Y(55), 7.5], [sx * 19.5, Y(49), 7]];
      A('head', 'p:hair', strand(pts, s => (s < 0.88 ? 7.4 * (1 - 0.1 * s) : 7.4 * 0.91 * (1 - s) / 0.12), s => 3 * (1 - 0.3 * s), { out: [sx, 0, 0.35], along: 7 }));
    } else {
      const pts = [[sx * 17.5, Y(74), 6], [sx * 20.6, Y(64), 6.8], [sx * 19.8, Y(54), 6.2], [sx * 17, Y(46.5), 5]];
      A('head', 'p:hair', strand(pts, taper(7.6, 0.8), s => 3 * (1 - 0.5 * s), { out: [sx, 0, 0.35], along: 7 }));
    }
  }
  // 頭髮的旋轉體：輪廓寫成由上往下，建立時反過來（由下往上）排，面的法線才會朝外；
  // 法線朝內的話，描邊外殼會和頭髮表面疊在同一個深度互相搶畫面，後腦勺出現黑色斑點
  const hairLathe = (prof, segs, a0, al) => new THREE.LatheGeometry(prof.slice().reverse().map(p => new THREE.Vector2(p[0], p[1])), segs, a0, al);
  // 後頸髮
  const napeShell = (bottom, rad, flare) => {
    const prof = [[HR * 0.98, HC[1] + 4], [HR * 1.02, HC[1] - 6], [rad, bottom + 3], [rad + flare, bottom]];
    const g = hairLathe(prof, sg(22, 8), 1.0, TAU - 2.0);
    g.translate(HC[0], 0, HC[2] - 0.5);
    return g;
  };
  const style = S.style;
  if (style === 'twintails' || style === 'buns' || style === 'sidetail') {
    A('head', 'p:hair', napeShell(Y(48), 17, 1.5));
  }
  if (style === 'twintails') {
    T.bone('tailL', 'head', [-15.5, Y(77), -3]);
    T.bone('tailR', 'head', [15.5, Y(77), -3]);
    for (const sx of [-1, 1]) {
      const b = sx < 0 ? 'tailL' : 'tailR';
      const pts = [[sx * 15.5, Y(77), -3], [sx * 24, Y(73), -5], [sx * 28.5, Y(60), -4], [sx * 27.8, Y(45), -2], [sx * 23.5, Y(31), 0], [sx * 20, Y(22), 1.5]];
      A(b, 'p:hair', strand(pts, s => 10.5 * (1 + 0.3 * Math.sin(Math.PI * Math.min(1, s * 1.5))) * Math.pow(1 - s, 0.7) + 0.2, s => 7.5 * (1 - 0.6 * s) + 0.2, { out: [sx, 0, -0.4], along: 12, around: 9 }));
      if (hi) {
        const p2 = pts.map(p => [p[0] * 0.97, p[1] - 1.5, p[2] - 3]);
        A(b, 'p:hairD', strand(p2, s => 7 * Math.pow(1 - s, 0.8) + 0.2, s => 5 * (1 - 0.5 * s), { out: [sx, 0, -0.6], along: 10, around: 7 }));
      }
      A(b, 'p:acc', GEO.torus(3.8, 1.4, 5, 14), { r: [0, Math.PI / 2, 0], p: [sx * 15.8, Y(77), -3] });
      A(b, 'p:glow2', GEO.star(4.6, 2.0, 5, 1.6), { r: [0, sx * 0.6, 0], p: [sx * 16.5, Y(80), 0.5] });
    }
  } else if (style === 'sidetail') {
    T.bone('tailL', 'head', [-16, Y(76), -2]);
    const pts = [[-16, Y(76), -2], [-25, Y(70), -3], [-28, Y(56), -2], [-26.5, Y(42), 0], [-22, Y(30), 2]];
    A('tailL', 'p:hair', strand(pts, s => 11 * (1 + 0.3 * Math.sin(Math.PI * Math.min(1, s * 1.5))) * Math.pow(1 - s, 0.7) + 0.2, s => 8 * (1 - 0.6 * s) + 0.2, { out: [-1, 0, -0.3], along: 12, around: 9 }));
    A('tailL', 'p:acc', GEO.torus(4, 1.4, 5, 14), { r: [0, Math.PI / 2, 0], p: [-16.3, Y(76), -2] });
    A('tailL', 'p:glow', GEO.shape([[0, 6], [3, 1], [1, 1], [3, -6], [-2, 0], [0, 0]], 1.4), { r: [0, -0.6, 0.3], p: [-18, Y(80), 2] });
  } else if (style === 'buns') {
    T.bone('tailL', 'head', [-14, Y(80), -6]);
    T.bone('tailR', 'head', [14, Y(80), -6]);
    for (const sx of [-1, 1]) {
      const b = sx < 0 ? 'tailL' : 'tailR';
      A('head', 'p:hair', GEO.sphere(7.4, 16, 12), { p: [sx * 12.8, Y(84), -4] });
      A('head', 'p:acc', GEO.torus(5.4, 1.1, 4, 16), { r: [0.9, 0, sx * 0.6], p: [sx * 12, Y(81), -4] });
      const pts = [[sx * 14, Y(80), -6], [sx * 18, Y(70), -8], [sx * 19.5, Y(58), -7], [sx * 18, Y(48), -5]];
      A(b, 'p:hair', strand(pts, taper(7, 0.8), s => 4.5 * (1 - 0.5 * s), { out: [sx, 0, -0.5], along: 9 }));
    }
  } else if (style === 'ponytail') {
    A('head', 'p:hair', napeShell(Y(49), 16.5, 1));
    T.bone('tailR', 'head', [0, Y(82), -14]);
    const pts = [[0, Y(82), -14], [0, Y(87), -24], [0, Y(75), -31], [0, Y(59), -30], [0, Y(43), -26], [0, Y(31), -22]];
    A('tailR', 'p:hair', strand(pts, s => 10.5 * (1 + 0.35 * Math.sin(Math.PI * Math.min(1, s * 1.5))) * Math.pow(1 - s, 0.65) + 0.2, s => 8.5 * (1 - 0.55 * s) + 0.2, { out: [0, 0, -1], along: 13, around: 9 }));
    A('tailR', 'p:gold', GEO.torus(4.2, 1.5, 5, 14), { r: [1.2, 0, 0], p: [0, Y(83), -15] });
  } else if (style === 'bob') {
    const prof = [[HR * 0.98, HC[1] + 5], [HR * 1.04, HC[1] - 5], [HR * 1.02, Y(50)], [HR * 1.12, Y(46.5)]];
    const g = hairLathe(prof, sg(26, 8), 0.85, TAU - 1.7);
    g.translate(HC[0], 0, HC[2] - 0.5);
    A('head', 'p:hair', g);
    A('head', 'p:hair', strand([[0, Y(82.5), 3], [1.5, Y(92), 5], [5, Y(95.5), 9], [7.5, Y(91), 11]], taper(2.8, 0.7), taper(1.6, 0.5), { out: [1, 0, 0], along: 8, around: 5 }));
  } else if (style === 'hime' || style === 'wavy') {
    const wavy = style === 'wavy';
    const bottom = wavy ? Y(8) : Y(17);
    const prof = [[HR * 0.98, HC[1] + 4], [HR * 1.03, HC[1] - 8], [16.5, Y(46)], [14.5, Y(38)], [wavy ? 16.5 : 14.5, Y(27)], [wavy ? 18.5 : 15, bottom + 1], [wavy ? 17 : 14, bottom]];
    const g = hairLathe(prof, sg(30, 9), 1.15, TAU - 2.3);
    if (wavy) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
        if (r < 1e-3 || y > Y(52)) continue;
        const a = Math.atan2(z, x), k = clamp((Y(52) - y) / 40, 0, 1);
        const f = 1 + 0.09 * k * Math.sin(a * 7 + y * 0.18);
        p.setXYZ(i, x * f, y, z * f);
      }
      g.computeVertexNormals();
    }
    g.scale(1, 1, 0.78);
    g.translate(HC[0], 0, HC[2] - 2.5);
    A('head', 'p:hair', g);
    if (hi) {
      const n = wavy ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + lerp(-0.95, 0.95, i / (n - 1));
        const r0 = 15.5, xs = Math.sin(a), zs = Math.cos(a);
        const pts = [[xs * r0, Y(52), zs * r0 * 0.8 - 2], [xs * (r0 + 1), Y(38), zs * (r0 + 1) * 0.8 - 2], [xs * (r0 + 2), Y(24), zs * (r0 + 2) * 0.8 - 2], [xs * (r0 + (wavy ? 4 : 1.5)), bottom - 1.5, zs * (r0 + 2) * 0.8 - 2]];
        if (wavy) { pts[1][0] += 2.2 * Math.cos(i); pts[2][0] -= 2.2 * Math.cos(i); }
        A('head', 'p:hairD', strand(pts, s => 6 * Math.pow(1 - s, 0.4) + 0.3, s => 2.8, { out: [xs, 0, zs], along: 8, around: 6 }));
      }
    }
  }

  /* --- 頭飾 --- */
  const acc = S.accessory;
  if (acc === 'starclip') {
    A('head', 'p:glow2', GEO.star(3.2, 1.3, 5, 1.2), { r: [-0.3, 0, 0.3], p: [-12.5, Y(78), 15.5] });
  } else if (acc === 'tiara') {
    A('head', 'p:white', hring(17.2, 0.9, Y(75.5), 2.0, HC[0], HC[2] + 1.5));
    A('head', 'p:glow', GEO.octa(3.2), { s: [1, 2.2, 0.8], p: [0, Y(81.5), 16.5], r: [0.3, 0, 0] });
    for (const sx of [-1, 1]) A('head', 'p:glow', GEO.octa(2.2), { s: [1, 2, 0.8], r: [0.3, 0, -sx * 0.4], p: [sx * 7.5, Y(79), 15] });
  } else if (acc === 'headset') {
    for (const sx of [-1, 1]) {
      A('head', 'p:dark', GEO.cyl(4.6, 4.6, 3.2, 14), { r: [0, 0, Math.PI / 2], p: [sx * 20.6, Y(62.5), 0.5] });
      A('head', 'p:glow', GEO.torus(3.4, 0.55, 3, 16), { r: [0, Math.PI / 2, 0], p: [sx * 22.3, Y(62.5), 0.5] });
    }
    A('head', 'p:dark', GEO.torus(21.3, 0.9, 4, 24, Math.PI), { p: HC });
    A('head', 'p:dark', rod(0.6, 0.6, [19.5, Y(60), 3], [10.5, Y(52.5), 15]));
    A('head', 'p:glow', GEO.sphere(1.2, 8, 6), { p: [10.5, Y(52.5), 15] });
    if (lv >= 1 && S.weapon === 'rail') { // 只有拿狙擊槍的艾莉絲有（其他人換上戰鬥服也會戴耳機）
      // 戰術目鏡（單眼狙擊鏡）：深色金屬框＋發光內圈＋十字準星，中間透空看得到眼睛；鏡臂從耳機接過來
      const sc = [7.8, Y(60.2), 20.9], r = [-0.05, 0.42, 0];
      A('head', 'p:dark', GEO.torus(4.5, 0.85, 5, 22), { r, p: sc });
      A('head', 'p:glow', GEO.torus(3.35, 0.28, 3, 22), { r, p: sc });
      for (const [bw, bh, ox, oy] of [[2.1, 0.32, 2.25, 0], [2.1, 0.32, -2.25, 0], [0.32, 2.1, 0, 2.25], [0.32, 2.1, 0, -2.25]]) {
        const bar = GEO.box(bw, bh, 0.3); bar.translate(ox, oy, 0);
        A('head', 'p:glow', bar, { r, p: sc });
      }
      A('head', 'p:dark', rod(0.55, 0.55, [19.8, Y(61.5), 4], [12.2, Y(60.6), 19]));
      A('head', 'p:acc', GEO.cyl(1.05, 1.05, 1.8, 10), { r: [0, 0, Math.PI / 2], p: [12.2, Y(60.6), 19] });
    }
  } else if (acc === 'goggles') {
    // 護目鏡推到頭頂：扁平綁帶貼著頭髮的球面繞一圈（前高後低，後半圈藏進頭髮裡），
    // 兩片橘色鏡片扣在綁帶上、朝頭頂前上方，中間鼻樑相連，鏡片上一點白色反光
    const C = [HC[0], HC[1] + 0.4, HC[2] - 0.5], Rs = HR + 1.0; // 與頭髮球面同心
    const aF = 0.77, aB = 1.75; // 綁帶最前端 / 最後端在球面上的角度（從頭頂量起）
    const F = [Math.cos(aF), Math.sin(aF)], B = [Math.cos(aB), -Math.sin(aB)]; // [y, z]
    const cl = Math.hypot(F[0] - B[0], F[1] - B[1]);
    const n = [(F[1] - B[1]) / cl, -(F[0] - B[0]) / cl]; // 綁帶平面的法線 [y, z]（往後上方傾）
    const d = Rs * (n[0] * F[0] + n[1] * F[1]), rr = Math.sqrt(Rs * Rs - d * d);
    const cc = [C[0], C[1] + n[0] * d, C[2] + n[1] * d];
    const v = [-n[1], n[0]]; // 平面內朝前上方的方向 [y, z]
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const orient = (g, from, N, P) => { g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(from, N)); g.translate(P.x, P.y, P.z); return g; };
    // 前方與兩側要壓過瀏海、鬢髮的髮根（不然綁帶會從頭髮中間穿過去）：越靠前越往外推，後半圈貼著頭髮
    const liftAt = (x, z) => { const t = clamp((Math.abs(Math.atan2(x - C[0], z - C[2])) - 1.29) / 0.37, 0, 1); return 2.1 * (1 - t * t * (3 - 2 * t)); }; // 前方 ±74° 全推、到 ±95° 回到貼著頭髮
    const strap = orient((() => { const g = GEO.torus(rr, 0.7, 6, 40); g.scale(1, 1, 1.9); return g; })(), V3(0, 0, 1), V3(0, n[0], n[1]), V3(cc[0], cc[1], cc[2]));
    const sp = strap.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const v = V3(sp.getX(i) - C[0], sp.getY(i) - C[1], sp.getZ(i) - C[2]), l = v.length();
      v.multiplyScalar((l + liftAt(sp.getX(i), sp.getZ(i))) / l);
      sp.setXYZ(i, C[0] + v.x, C[1] + v.y, C[2] + v.z);
    }
    A('head', 'p:acc2', strap);
    const onStrap = x => { const sp = x / rr, cp = Math.sqrt(1 - sp * sp); return V3(x, cc[1] + rr * cp * v[0], cc[2] + rr * cp * v[1]); };
    const normalAt = P => V3(P.x - C[0], P.y - C[1], P.z - C[2]).normalize();
    const lens = [];
    for (const sx of [-1, 1]) {
      const P = onStrap(sx * 6.8), N = normalAt(P), L = P.clone().addScaledVector(N, 1.5 + liftAt(P.x, P.z));
      A('head', 'p:metal', orient(GEO.torus(4.4, 1.2, 5, 18), V3(0, 0, 1), N, L));
      A('head', 'p:glow2', orient(GEO.cyl(3.6, 3.6, 1.2, 18), V3(0, 1, 0), N, L.clone().addScaledVector(N, -0.2)));
      const up = V3(0, 1, 0).addScaledVector(N, -N.y).normalize(), side = V3().crossVectors(N, up);
      A('head', 'p:white', GEO.sphere(0.9, 8, 6), { p: L.clone().addScaledVector(up, 1.6).addScaledVector(side, -sx * 1.4).addScaledVector(N, 0.75).toArray() });
      lens.push(L);
    }
    const br = onStrap(0), bN = normalAt(br);
    A('head', 'p:metal', rod(0.75, 0.75, lens[0].clone().addScaledVector(V3(1, 0, 0), 4.2).toArray(), lens[1].clone().addScaledVector(V3(-1, 0, 0), 4.2).toArray(), 8));
    A('head', 'p:acc', GEO.box(2.6, 1.2, 1.6), { p: br.clone().addScaledVector(bN, 1.3 + liftAt(br.x, br.z)).toArray() });
  } else if (acc === 'catears') {
    A('head', 'p:dark', GEO.torus(21.6, 1.1, 4, 24, Math.PI), { p: HC });
    for (const sx of [-1, 1]) {
      A('head', 'p:acc2', GEO.cyl(5.2, 5.2, 3.8, 14), { r: [0, 0, Math.PI / 2], p: [sx * 21, Y(62), 0.5] });
      A('head', 'p:glow', GEO.torus(3.6, 0.6, 3, 16), { r: [0, Math.PI / 2, 0], p: [sx * 23, Y(62), 0.5] });
      A('head', 'p:dark', GEO.cone(5.2, 10, 4), { r: [0, Math.PI / 4, -sx * 0.38], p: [sx * 12.5, Y(85.5), 1] });
      A('head', 'p:glow', GEO.cone(3, 6, 4), { r: [0, Math.PI / 4, -sx * 0.38], p: [sx * 12.4, Y(85), 2.6] });
    }
  } else if (acc === 'antenna') {
    for (const sx of [-1, 1]) {
      A('head', 'p:white', GEO.shape([[0, 0], [9, 2], [13, 9], [6, 5], [0, 3]], 1.4), { r: [0, -sx * 1.1, sx * 0.3], s: [sx, 1, 1], p: [sx * 20, Y(65), -2] });
      A('head', 'p:glow', GEO.sphere(1.3, 8, 6), { p: [sx * 21.3, Y(66), 1] });
    }
  } else if (acc === 'halo') {
    A('head', 'p:glow', GEO.torus(11.5, 1.1, 5, 32), { r: [Math.PI / 2 - 0.15, 0, 0], p: [0, Y(93.5), -1] });
    A('head', 'p:glow2', GEO.star(3, 1.2, 5, 1.1), { r: [-0.2, 0.3, 0.2], p: [-13.5, Y(78), 14.5] });
  }

  /* --- 武器 --- */
  const H = P3(pose.handR), [hx, hy, hz] = H;
  const wpn = S.weapon;
  const blaster = (bone, px, py, pz) => {
    A(bone, 'p:white', GEO.capsule(2.7, 7, 10), { r: [Math.PI / 2, 0, 0], p: [px, py + 1.6, pz + 4.5] });
    A(bone, 'p:acc', GEO.box(1.2, 2.4, 6), { p: [px, py + 4.2, pz + 4] });
    A(bone, 'p:metal', GEO.cyl(1.25, 1.45, 6 + lv * 2, 10), { r: [Math.PI / 2, 0, 0], p: [px, py + 1.6, pz + 11 + lv] });
    A(bone, 'p:glow', GEO.torus(1.55, 0.6, 4, 12), { p: [px, py + 1.6, pz + 14 + lv * 2] });
    A(bone, 'p:white', GEO.box(2.2, 5.5, 2.6), { r: [-0.35, 0, 0], p: [px, py - 1.6, pz + 1.6] });
    A(bone, 'p:glow2', GEO.star(2, 0.85, 5, 0.8), { r: [0, Math.PI / 2, 0], p: [px + 2.85, py + 1.8, pz + 4] });
    if (lv >= 1) A(bone, 'p:acc', GEO.cyl(0.9, 0.9, 6, 8), { r: [Math.PI / 2, 0, 0], p: [px, py - 0.3, pz + 10] });
  };
  if (wpn === 'blaster') {
    blaster('hand', hx, hy, hz);
    if (lv >= 2) { const L = P3(pose.handL); blaster('handL', L[0], L[1], L[2]); }
  } else if (wpn === 'staff') {
    // 冰晶法杖：杖身略往外傾（杖頭才不會被大大的頭擋住），兩道藍色握環；
    // 杖頭是面向前方的藍色圓環，中間懸著發光冰晶，圓環外圍五根白色冰刺（雪花的感覺，正上方最長）
    const sb = [hx - 0.6, hy - 14, hz - 1.5], st = [hx + 4.6, hy + 19, hz + 3];
    const sd = [st[0] - sb[0], st[1] - sb[1], st[2] - sb[2]], sl = Math.hypot(sd[0], sd[1], sd[2]);
    const sAt = t => [sb[0] + sd[0] * t, sb[1] + sd[1] * t, sb[2] + sd[2] * t];
    const lean = Math.atan2(sd[0], sd[1]), cl = Math.cos(lean), sl2 = Math.sin(lean);
    A('hand', 'p:white', rod(0.85, 0.85, sb, st, 8));
    for (const t of [0.2, 0.6]) A('hand', 'p:acc', rod(1.3, 1.3, sAt(t), sAt(t + 0.04), 8));
    const R = 3.8 + lv * 0.45, cH = sAt(1 + (R + 1.9) / sl);
    A('hand', 'p:acc', rod(1.0, 1.5, sAt(1 - 1.2 / sl), sAt(1 + 1.2 / sl), 10));
    A('hand', 'p:acc', GEO.torus(R, 0.75, 5, 22), { r: [0, 0, -lean], p: cH });
    A('hand', 'p:glow', GEO.octa(2.3 + lv * 0.45), { r: [0, 0, -lean], s: [1, 1.7, 0.8], p: cH });
    for (let k = 0; k < 6; k++) {
      if (k === 3) continue; // 正下方接杖身
      const ang = Math.PI / 2 + k * TAU / 6, c = Math.cos(ang), sn = Math.sin(ang), L = k === 0 ? 3.4 + lv * 0.7 : 2.1 + lv * 0.4;
      const dx = c * cl + sn * sl2, dy = -c * sl2 + sn * cl; // 跟著杖身傾斜
      A('hand', 'p:acc2', spike(0.7, [cH[0] + dx * (R + 0.3), cH[1] + dy * (R + 0.3), cH[2]], [cH[0] + dx * (R + 0.3 + L), cH[1] + dy * (R + 0.3 + L), cH[2]], 5));
    }
    if (lv >= 1) {
      T.bone('orb', 'hand', cH);
      const n = lv >= 2 ? 4 : 2;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU;
        A('orb', 'p:glow', GEO.octa(1.5), { s: [1, 2, 1], p: [cH[0] + Math.cos(a) * 8, cH[1], cH[2] + Math.sin(a) * 8] });
      }
    }
  } else if (wpn === 'rail') {
    A('hand', 'p:dark', GEO.box(3.2, 4.2, 9), { p: [hx, hy + 1.5, hz - 1] });
    A('hand', 'p:suit', GEO.box(3.6, 4.6, 12), { p: [hx, hy + 1.8, hz + 8] });
    A('hand', 'p:acc', GEO.box(3.8, 1.2, 12.4), { p: [hx, hy + 4.3, hz + 8] });
    const L = 18 + lv * 6;
    for (const s2 of [1, -1]) A('hand', 'p:metal', GEO.box(1, 0.9, L), { p: [hx, hy + 1.8 + s2 * 1.3, hz + 14 + L / 2] });
    const nc = 3 + lv;
    for (let k = 0; k < nc; k++) A('hand', 'p:glow', GEO.torus(2.3, 0.55, 4, 14), { p: [hx, hy + 1.8, hz + 16 + (k * (L - 4)) / Math.max(1, nc - 1)] });
    A('hand', 'p:dark', GEO.cyl(1.3, 1.3, 7, 10), { r: [Math.PI / 2, 0, 0], p: [hx, hy + 6.4, hz + 6] });
    A('hand', 'p:glow2', GEO.cyl(1.1, 1.1, 0.4, 10), { r: [Math.PI / 2, 0, 0], p: [hx, hy + 6.4, hz + 9.6] });
    A('hand', 'p:dark', GEO.box(2, 5, 2.4), { r: [-0.3, 0, 0], p: [hx, hy - 1.6, hz + 2] });
    if (lv >= 2) for (const s2 of [-1, 1]) A('hand', 'p:acc', GEO.box(0.6, 5, 9), { r: [0, 0, s2 * 0.3], p: [hx + s2 * 2.6, hy + 2.5, hz + 9] });
  } else if (wpn === 'cannon') {
    T.bone('gun', 'spine', [13, Y(49), -2]);
    const L = 26 + lv * 4, Rr = 4.6 + lv * 0.6, z0 = -2 + L * 0.18;
    A('gun', 'p:acc', GEO.cyl(Rr, Rr, L, 14), { r: [Math.PI / 2, 0, 0], p: [13, Y(49), z0] });
    for (const t of [-0.3, 0.05, 0.3]) A('gun', 'p:white', GEO.torus(Rr + 0.2, 0.7, 4, 16), { p: [13, Y(49), z0 + L * t] });
    A('gun', 'p:metal', GEO.cyl(Rr + 1.3, Rr + 0.9, 4, 14), { r: [Math.PI / 2, 0, 0], p: [13, Y(49), z0 + L / 2 + 1.5] });
    // 砲口：深色砲膛＋一圈發光內環＋深處的小能量核心（不再是一整片發光圓盤）
    const mz = z0 + L / 2 + 3.4;
    A('gun', 'p:dark', GEO.cyl(Rr - 0.6, Rr - 0.6, 0.6, 16), { r: [Math.PI / 2, 0, 0], p: [13, Y(49), mz - 0.1] });
    A('gun', 'p:glow', GEO.torus(Rr - 0.9, 0.42, 4, 20), { p: [13, Y(49), mz + 0.25] });
    A('gun', 'p:glow2', GEO.cyl(Rr * 0.3, Rr * 0.3, 0.3, 12), { r: [Math.PI / 2, 0, 0], p: [13, Y(49), mz + 0.22] });
    // 砲口制退器、上方瞄準鏡
    for (const sx of [-1, 1]) A('gun', 'p:metal', GEO.box(1.5, Rr * 1.1, 3.2), { p: [13 + sx * (Rr + 1.7), Y(49), mz - 1.6] });
    A('gun', 'p:dark', GEO.box(1.8, 2.2, 5), { p: [13, Y(49) + Rr + 1.3, z0 + L * 0.15] });
    A('gun', 'p:glow2', GEO.cyl(0.85, 0.85, 0.4, 10), { r: [Math.PI / 2, 0, 0], p: [13, Y(49) + Rr + 1.5, z0 + L * 0.15 + 2.6] });
    A('gun', 'p:dark', GEO.cone(Rr, 6, 12), { r: [-Math.PI / 2, 0, 0], p: [13, Y(49), z0 - L / 2 - 3] });
    A('gun', 'p:dark', GEO.box(2.5, 6, 3), { p: [13, Y(44.5), z0 + 2] });
    if (lv >= 1) {
      A('gun', 'p:suit', GEO.cyl(2.4, 2.4, L * 0.7, 12), { r: [Math.PI / 2, 0, 0], p: [13 + Rr + 2.2, Y(50), z0 + 2] });
      A('gun', 'p:glow', GEO.cyl(1.6, 1.6, 0.4, 12), { r: [Math.PI / 2, 0, 0], p: [13 + Rr + 2.2, Y(50), z0 + 2 + L * 0.35 + 0.3] });
    }
    if (lv >= 2) for (const t of [-0.15, 0.15]) A('gun', 'p:glow2', GEO.torus(Rr + 0.6, 0.45, 3, 16), { p: [13, Y(49), z0 + L * t] });
  } else if (wpn === 'gauntlet') {
    // 雷霆拳套：前臂護腕（黃色條紋）＋黃色拳甲、深色指節護板與鉚釘、正面發光閃電標誌、青色腕環，拳頭上方兩根電極夾著電弧球
    const EL = P3(pose.elbowR), fa = t => [lerp(EL[0], hx, t), lerp(EL[1], hy, t), lerp(EL[2], hz, t)];
    A('hand', 'p:metal', rod(3.3, 3.0, fa(0.3), fa(0.95), 12));
    for (const t of [0.4, 0.62, 0.84]) A('hand', 'p:acc', rod(3.55, 3.5, fa(t), fa(t + 0.06), 12));
    A('hand', 'p:acc', GEO.box(6.6, 6.2, 6.4), { p: [hx, hy + 0.6, hz + 2.8] });
    A('hand', 'p:acc2', GEO.box(7.2, 6.8, 1.3), { p: [hx, hy + 0.6, hz - 0.5] });
    A('hand', 'p:dark', GEO.box(7.1, 2.5, 2), { p: [hx, hy + 2.6, hz + 5.6] });
    for (const k of [-1.5, -0.5, 0.5, 1.5]) A('hand', 'p:metal', GEO.sphere(0.85, 8, 6), { p: [hx + k * 1.65, hy + 2.6, hz + 6.6] });
    A('hand', 'p:glow2', GEO.shape([[0, 3.2], [1.7, 0.4], [0.5, 0.4], [1.5, -3.2], [-1.5, 0.7], [-0.3, 0.7]], 0.5), { s: [0.62, 0.5, 1], p: [hx, hy - 0.6, hz + 6.05] });
    for (const sx of [-1, 1]) A('hand', 'p:metal', spike(0.75, [hx + sx * 2.4, hy + 3.4, hz + 3.6], [hx + sx * 1.5, hy + 6.2, hz + 8.8], 6));
    A('hand', 'p:glow', GEO.sphere(1.3 + lv * 0.25, 10, 8), { p: [hx, hy + 5.8, hz + 8.4] });
    if (lv >= 1) {
      for (const sx of [-1, 1]) {
        A('spine', 'p:metal', GEO.cyl(1.4, 1.8, 9 + lv * 3, 10), { p: [sx * 7, Y(50 + lv * 1.5), -7.5] });
        const n = 2 + lv;
        for (let k = 0; k < n; k++) A('spine', 'p:glow2', hring(2.6 - k * 0.25, 0.55, Y(47 + k * 3), undefined, sx * 7, -7.5));
        A('spine', 'p:glow', GEO.sphere(1.6, 8, 6), { p: [sx * 7, Y(55 + lv * 3), -7.5] });
      }
    }
  } else if (wpn === 'missile') {
    // 飛彈莢艙：綠色外殼＋深色前後框、白色頂條與提把、露出白色彈身和粉紅彈頭的發射管、側面發光瞄準螢幕
    const mx = hx + 1, my = hy + 2.5, mz = hz + 2.5;
    A('hand', 'p:acc', GEO.box(7.6, 7.6, 13), { p: [mx, my, mz] });
    A('hand', 'p:dark', GEO.box(8.2, 8.2, 1.4), { p: [mx, my, mz - 6.2] });
    for (const sy of [-1, 1]) A('hand', 'p:dark', GEO.box(8.2, 1.1, 1.4), { p: [mx, my + sy * 3.55, mz + 6.2] }); // 正面只留一圈框，露出綠色面板
    for (const sx of [-1, 1]) A('hand', 'p:dark', GEO.box(1.1, 8.2, 1.4), { p: [mx + sx * 3.55, my, mz + 6.2] });
    A('hand', 'p:white', GEO.box(7.9, 1.5, 9), { p: [mx, my + 3.9, mz] });
    for (const sx of [-1, 1]) A('hand', 'p:dark', GEO.box(0.8, 2.2, 0.8), { p: [mx + sx * 2.4, my + 5.5, mz - 1] });
    A('hand', 'p:dark', GEO.box(5.6, 0.8, 0.8), { p: [mx, my + 6.6, mz - 1] });
    A('hand', 'p:glow', GEO.box(0.3, 3, 5), { p: [mx + 3.95, my + 0.4, mz] });
    const tubes = lv === 0 ? [[0, 0]] : lv === 1 ? [[-1.7, 0], [1.7, 0]] : [[-1.8, 1.4], [1.8, 1.4], [0, -1.6]];
    for (const [ox, oy] of tubes) {
      A('hand', 'p:dark', GEO.cyl(1.55, 1.55, 1.2, 12), { r: [Math.PI / 2, 0, 0], p: [mx + ox, my + oy, mz + 7] });
      A('hand', 'p:white', GEO.cyl(1.1, 1.1, 2, 10), { r: [Math.PI / 2, 0, 0], p: [mx + ox, my + oy, mz + 7.8] });
      A('hand', 'p:acc2', GEO.cone(1.1, 2.6, 10), { r: [Math.PI / 2, 0, 0], p: [mx + ox, my + oy, mz + 10.1] });
    }
    if (lv >= 1) {
      for (const sx of [-1, 1]) {
        A('spine', 'p:acc', GEO.box(6, 5, 9), { p: [sx * 12.5, Y(49.5), -3] });
        A('spine', 'p:white', GEO.box(6.2, 1.3, 9.2), { p: [sx * 12.5, Y(52.3), -3] });
        A('spine', 'p:dark', GEO.box(6.4, 5.4, 1.2), { p: [sx * 12.5, Y(49.5), 1.6] });
        for (const ox of [-1.4, 1.4]) {
          A('spine', 'p:white', GEO.cyl(0.9, 0.9, 1.4, 8), { r: [Math.PI / 2, 0, 0], p: [sx * 12.5 + ox, Y(49.5), 2.6] });
          A('spine', 'p:acc2', GEO.cone(0.9, 2.2, 8), { r: [Math.PI / 2, 0, 0], p: [sx * 12.5 + ox, Y(49.5), 4.4] });
        }
      }
    }
  } else if (wpn === 'mic') {
    A('hand', 'p:gold', rod(1.0, 1.25, [hx + 0.5, hy - 2.5, hz - 1], [hx - 2.2, hy + 3.5, hz + 2]));
    A('hand', 'p:white', GEO.sphere(2.8, 12, 10), { p: [hx - 2.8, hy + 5.2, hz + 2.6] });
    A('hand', 'p:acc2', GEO.torus(2.85, 0.5, 4, 18), { r: [0.9, 0, 0.42], p: [hx - 2.75, hy + 5.0, hz + 2.6] });
    A('hand', 'p:glow', GEO.star(2.8, 1.2, 5, 0.8), { p: [hx - 3.6, hy + 9.2, hz + 2.6] });
  }

  /* --- Lv3：全息光環與翅膀 --- */
  if (lv >= 2) {
    if (S.accessory === 'halo') {
      T.bone('halo2', 'head', [0, Y(97), -2]);
      A('halo2', 'p:glow2', GEO.torus(15, 0.7, 4, 36), { r: [Math.PI / 2 - 0.15, 0, 0], p: [0, Y(97), -2] });
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; A('halo2', 'p:glow', GEO.star(1.6, 0.7, 4, 0.5), { p: [Math.cos(a) * 15, Y(97) + Math.sin(a) * 15 * Math.sin(0.15), -2 + Math.sin(a) * 15 * Math.cos(0.15)] }); }
    } else {
      A('ring', 'p:glow', GEO.torus(24, 0.55, 3, 40), { p: [0, Y(63), -13] });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        A('ring', 'p:glow2', GEO.box(1.6, 3.2, 0.6), { r: [0, 0, a], p: [Math.cos(a) * 24, Y(63) + Math.sin(a) * 24, -13] });
      }
    }
    buildWings(T, S, A, Y);
  }

  /* --- 動畫 --- */
  const bi = T.boneIdx;
  const iSpine = bi.spine * 3, iHead = bi.head * 3, iLids = bi.lids * 3, iArmL = bi.armL * 3, iArmR = bi.armR * 3, iHand = bi.hand * 3;
  const iTL = bi.tailL !== undefined ? bi.tailL * 3 : -1, iTR = bi.tailR !== undefined ? bi.tailR * 3 : -1;
  const iWL = bi.wingL * 3, iWR = bi.wingR * 3, iRing = bi.ring * 3, iPad = bi.padRing * 3;
  const iBase = bi.padBase * 3, baseS = 1 / (S.size || 1);
  const iOrb = bi.orb !== undefined ? bi.orb * 3 : -1, iGun = bi.gun !== undefined ? bi.gun * 3 : -1;
  const iFl = bi.flame !== undefined ? bi.flame * 3 : -1;
  const iHalo = bi.halo2 !== undefined ? bi.halo2 * 3 : -1;
  const isNova = S.weapon === 'mic';
  const headS = S.head || 1; // 頭身比例：嬌小的頭大一點、高挑的頭小一點
  T.anim = (P, s) => {
    const t = s.t || 0, fire = s.fire || 0;
    P.p[iSpine + 1] = Math.sin(t * 2.2) * 0.4;
    P.r[iHead + 2] = Math.sin(t * 1.3) * 0.045;
    P.r[iHead + 0] = (s.look || 0) * 0.12;
    P.s[iHead] = headS; P.s[iHead + 1] = headS; P.s[iHead + 2] = headS;
    P.s[iBase] = baseS; P.s[iBase + 1] = baseS; P.s[iBase + 2] = baseS;
    if (isNova) {
      P.r[iSpine + 2] = Math.sin(t * 2.0) * 0.07;
      P.r[iArmL + 2] = Math.sin(t * 4.0) * 0.22;
      P.r[iHead + 2] += Math.sin(t * 2.0 + 0.6) * 0.06;
    } else {
      P.r[iArmL + 0] = Math.sin(t * 1.6) * 0.04;
    }
    const k = s.blink ? 1 : 0.962;
    P.s[iLids] = k; P.s[iLids + 1] = k; P.s[iLids + 2] = k;
    P.p[iHand + 2] = -fire * 2.4;
    P.r[iArmR + 0] = -fire * 0.08;
    if (iGun >= 0) { P.p[iGun + 2] = -fire * 4; P.r[iGun + 1] = 0.32; P.r[iGun] = -0.1; } // 重砲略朝外上方，正面也看得到砲管
    if (iTL >= 0) { P.r[iTL + 2] = Math.sin(t * 1.8) * 0.07; P.r[iTL + 0] = Math.sin(t * 1.4 + 1) * 0.05; }
    if (iTR >= 0) { P.r[iTR + 2] = -Math.sin(t * 1.8 + 0.5) * 0.07; P.r[iTR + 0] = Math.sin(t * 1.4) * 0.05; }
    P.r[iWL + 1] = -0.08 + Math.sin(t * 2.6) * 0.12;
    P.r[iWR + 1] = 0.08 - Math.sin(t * 2.6) * 0.12;
    P.r[iRing + 2] = t * 0.7;
    if (iHalo >= 0) P.r[iHalo + 1] = t * 0.9;
    P.r[iPad + 1] = t * 0.6;
    if (iOrb >= 0) P.r[iOrb + 1] = t * 2.2;
    if (iFl >= 0) { const f = 0.8 + Math.sin(t * 31) * 0.15 + fire * 0.3; P.s[iFl] = 1; P.s[iFl + 1] = f; P.s[iFl + 2] = 1; }
  };
  return T;
}

function buildWings(T, S, A, Y) {
  const w = S.wing;
  if (w === 'jet' && T.boneIdx.flame === undefined) T.bone('flame', 'spine', [0, Y(28), -11]);
  for (const sx of [-1, 1]) {
    const b = sx < 0 ? 'wingL' : 'wingR';
    const base = [sx * 3, Y(41), -6.5];
    if (w === 'star' || w === 'angel') {
      const rows = w === 'angel' ? [[18, 34, 8], [40, 30, 7.5], [62, 24, 7], [86, 17, 6]] : [[16, 30, 9], [42, 34, 10], [70, 24, 8]];
      rows.forEach(([deg, L, wd], k) => {
        const a = (deg * Math.PI) / 180;
        const g = leaf(L, wd, w === 'angel' ? 1.4 : 0.6);
        g.rotateZ(a);
        if (sx < 0) mirrorX(g);
        g.rotateY(sx * 0.35);
        g.translate(base[0], base[1] - 2 + k * 0.5, base[2] - 1 - k * 0.6);
        A(b, w === 'angel' ? 'p:white' : 'energy', g);
        if (w === 'angel') {
          const tip = leaf(L * 0.35, wd * 0.6, 1.6);
          tip.translate(L * 0.68, 0, 0); tip.rotateZ(a);
          if (sx < 0) mirrorX(tip);
          tip.rotateY(sx * 0.35);
          tip.translate(base[0], base[1] - 2 + k * 0.5, base[2] - 0.2 - k * 0.6);
          A(b, 'p:glow', tip);
        }
      });
      if (w === 'star') A(b, 'p:glow2', GEO.star(3.5, 1.4, 5, 1), { p: [sx * 30, Y(66), -12] });
    } else if (w === 'ice') {
      [[20, 22], [40, 28], [60, 24], [80, 18], [100, 12]].forEach(([deg, L]) => {
        const a = (deg * Math.PI) / 180;
        const g = GEO.octa(1); g.scale(L / 2, 2.4, 1.2); g.translate(L / 2, 0, 0); g.rotateZ(a);
        if (sx < 0) mirrorX(g);
        g.rotateY(sx * 0.3);
        g.translate(base[0], base[1], base[2] - 1);
        A(b, 'p:glow', g);
      });
    } else if (w === 'blade') {
      [[12, 34], [34, 30], [56, 24]].forEach(([deg, L], k) => {
        const a = (deg * Math.PI) / 180;
        const g = GEO.box(L, 3.2, 0.9); g.translate(L / 2, 0, 0); g.rotateZ(a);
        const e = GEO.box(L * 0.92, 0.7, 1.1); e.translate(L * 0.5, -1.9, 0); e.rotateZ(a);
        for (const gg of [g, e]) { if (sx < 0) mirrorX(gg); gg.rotateY(sx * 0.4); gg.translate(base[0], base[1] + 1, base[2] - 1.5 - k); }
        A(b, 'p:metal', g); A(b, 'p:glow', e);
      });
    } else if (w === 'volt') {
      [[25, 28], [55, 24]].forEach(([deg, L], k) => {
        const a = (deg * Math.PI) / 180;
        const g = GEO.shape([[0, -1.5], [L * 0.35, 3], [L * 0.3, -0.5], [L * 0.7, 4], [L * 0.62, 0.5], [L, 3.5], [L * 0.6, -3], [L * 0.66, 0], [L * 0.3, -4]], 0.8);
        g.rotateZ(a); if (sx < 0) mirrorX(g); g.rotateY(sx * 0.35);
        g.translate(base[0], base[1], base[2] - 1 - k);
        A(b, 'energy', g);
      });
      A(b, 'p:metal', GEO.cyl(1.6, 1.6, 8, 10), { r: [0, 0, sx * 0.9], p: [sx * 6, Y(44), -8] });
    } else if (w === 'pod') {
      const g = GEO.box(22, 4.5, 3); g.translate(11, 0, 0); g.rotateZ(0.5); if (sx < 0) mirrorX(g); g.rotateY(sx * 0.3); g.translate(base[0], base[1], base[2] - 1);
      A(b, 'p:suit', g);
      const s2 = GEO.box(20, 1.2, 3.2); s2.translate(11, 2.4, 0); s2.rotateZ(0.5); if (sx < 0) mirrorX(s2); s2.rotateY(sx * 0.3); s2.translate(base[0], base[1], base[2] - 1);
      A(b, 'p:acc', s2);
      for (let k = 0; k < 3; k++) {
        const m = GEO.cyl(1, 1, 7, 8); m.rotateZ(Math.PI / 2); m.translate(7 + k * 6, -3.4, 0); m.rotateZ(0.5); if (sx < 0) mirrorX(m); m.rotateY(sx * 0.3); m.translate(base[0], base[1], base[2] - 1);
        A(b, 'p:white', m);
        const tip = GEO.cone(1, 2.4, 8); tip.rotateZ(-Math.PI / 2); tip.translate(7 + k * 6 + 4.6, -3.4, 0); tip.rotateZ(0.5); if (sx < 0) mirrorX(tip); tip.rotateY(sx * 0.3); tip.translate(base[0], base[1], base[2] - 1);
        A(b, 'p:acc2', tip);
      }
    } else if (w === 'jet') {
      A('spine', 'p:metal', GEO.cyl(4, 3.4, 15, 12), { p: [sx * 5.5, Y(40), -11] });
      A('spine', 'p:acc', GEO.cone(4, 5, 12), { p: [sx * 5.5, Y(50), -11] });
      A('spine', 'p:dark', GEO.cyl(3, 4.2, 3, 12), { p: [sx * 5.5, Y(31.5), -11] });
      A('spine', 'p:acc', GEO.box(1.2, 9, 7), { r: [0, 0, sx * 0.3], p: [sx * 10.5, Y(40), -11] });
      const fl = GEO.cone(2.8, 12, 10); fl.rotateX(Math.PI); fl.translate(sx * 5.5, Y(24), -11);
      A('flame', 'energy', fl);
    }
  }
}
