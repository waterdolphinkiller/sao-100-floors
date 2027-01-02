// 第 33 層的版面、文字與數值。ai_assisted: true，human_reviewed: false。
// 層主構想（Issue #152）：荒漠的廢墟城市、西部小鎮主城、毒蠍、巨型飛行昆蟲與地面爬蟲、乾燥鐵鏽味的風、砂岩。
import { maze, CAMP } from './mazeplan.js';
export const LANG = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'zh';
export const tr = v => (v && typeof v === 'object' && !Array.isArray(v) ? v[LANG] ?? v.zh : v);

export const WORLD_R = 255;
export const TOWN = { x: 0, z: 95, rx: 48, rz: 72 };
export const ARENA = { x: 0, z: -205, r: 34 };
export const MINE = { x: -128, z: 12 };
export const SPAWN = { x: 0, z: 119 };

/** 舊蓄水道在另一塊地上（z 小於 -700），渠口營地是裡面唯一的安全區 */
export const inMaze = (x, z) => z < -700, inCamp = (x, z) => Math.hypot(x - CAMP.x, z - CAMP.z) < 9.6 && maze.dist(x, z) < 1;
export const isSafe = (x, z) => inTown(x, z) || inCamp(x, z);

export const ZONES = [
  { id: 'camp', name: { zh: '渠口營地', en: 'Canal-head Camp' }, sub: { zh: '安全區・舊蓄水道入口', en: 'Safe zone' }, test: inCamp },
  { id: 'maze', name: { zh: '舊蓄水道', en: 'The Old Waterworks' }, sub: { zh: '迷宮・五窩蟲的地盤', en: 'Labyrinth' }, test: inMaze },
  { id: 'town', name: { zh: '鏽風鎮', en: 'Rustwind' }, sub: { zh: '安全區・西部小鎮', en: 'Safe zone' }, test: (x, z) => inTown(x, z) },
  { id: 'arena', name: { zh: '沉鐘鬥場', en: 'Sunken Bell Arena' }, sub: { zh: '守層 Boss', en: 'Floor boss' }, test: (x, z) => Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 4 },
  { id: 'ruins', name: { zh: '沉沙廢都', en: 'The Sunken City' }, sub: { zh: '圈外', en: 'Field' }, test: (x, z) => z < -58 && Math.abs(x) < 95 },
  { id: 'mine', name: { zh: '沉岩礦坑', en: 'Deeprock Mine' }, sub: { zh: '圈外', en: 'Field' }, test: (x, z) => Math.hypot(x - MINE.x, z - MINE.z) < 34 },
  { id: 'waste', name: { zh: '鏽風荒漠', en: 'Rustwind Wastes' }, sub: { zh: '圈外', en: 'Field' }, test: () => true },
];
export function inTown(x, z) {
  return ((x - TOWN.x) / TOWN.rx) ** 2 + ((z - TOWN.z) / TOWN.rz) ** 2 < 1;
}

/** 馬欄（街北東側）與投擲場（街北西側）：都在圈內 */
export const CORRAL = { x0: 13, x1: 30, z0: 33.5, z1: 45.5 };
export const RANGE = { x: -11.2, z: 40, w: 9, far: -31 };

// side：-1 在街西（門朝東），1 在街東（門朝西）
export const BUILDINGS = [
  { id: 'saloon', side: -1, z: 103, w: 15, d: 12, h: 8.4, color: 0x9a5a3c, sign: ['乾井酒館', 'DRY WELL SALOON'] },
  { id: 'store', side: -1, z: 86, w: 11, d: 10, h: 6.2, color: 0x8a7a55, sign: ['雜貨舖', 'GENERAL STORE'] },
  { id: 'doctor', side: -1, z: 71, w: 10, d: 9, h: 6, color: 0xb9ab8c, sign: ['診所', 'DOCTOR'] },
  { id: 'bank', side: -1, z: 55, w: 12, d: 10, h: 7, color: 0x7b4a38, sign: ['礦券兌換所', 'ASSAY & BANK'] },
  { id: 'sheriff', side: 1, z: 103, w: 11, d: 9, h: 5.8, color: 0x6f5a45, sign: ['警長所', 'SHERIFF'] },
  { id: 'hotel', side: 1, z: 87, w: 14, d: 11, h: 8.8, color: 0xa08458, sign: ['長影旅店', 'LONG SHADOW INN'] },
  { id: 'smith', side: 1, z: 70, w: 11, d: 10, h: 5.6, color: 0x5d4a3d, sign: ['鐵匠舖', 'BLACKSMITH'] },
  { id: 'stable', side: 1, z: 54, w: 13, d: 12, h: 6.6, color: 0x7d5236, sign: ['馬廄', 'LIVERY STABLE'] },
];

export const BELLS = [
  { id: 'bell-1', x: -44, z: -86, name: { zh: '西區沉鐘', en: 'West bell' } },
  { id: 'bell-2', x: 47, z: -112, name: { zh: '東區沉鐘', en: 'East bell' } },
  { id: 'bell-3', x: -30, z: -146, name: { zh: '北區沉鐘', en: 'North bell' } },
];

export const NPCS = [
  {
    id: 'maren', x: 6.4, z: 103, face: -Math.PI / 2,
    name: { zh: '瑪倫・鐸', en: 'Maren Doe' }, role: { zh: '警長', en: 'Sheriff' },
  },
  {
    id: 'eli', x: -6.4, z: 71, face: Math.PI / 2,
    name: { zh: '伊萊・柯特', en: 'Eli Cote' }, role: { zh: '鎮醫', en: 'Doctor' },
  },
  {
    id: 'brandt', x: MINE.x + 15, z: MINE.z + 5, face: 1.1, short: true,
    name: { zh: '布蘭特・沉岩', en: 'Brandt Deeprock' }, role: { zh: '礦坑工匠', en: 'Mine smith' },
  },
];

export const LINES = {
  maren: [
    { zh: '風裡那股鐵鏽味，是上頭的鋼骨在掉皮。聞久了就不覺得了，聞不到的那天才該擔心。先幫我清掉鎮外的東西：巨蜂三隻，沙地爬蟲三隻。', en: 'That rust on the wind is the castle frame shedding above us. Clear the road first: three wasps, three crawlers.' },
    { zh: '還沒清完。蜂在半空，看牠抬腹就閃開；爬蟲貼著沙走，等牠立起來再打。', en: 'Not done yet. Dodge when a wasp lifts its tail. Wait for a crawler to rear up.' },
    { zh: '路上安靜多了。去對街找伊萊拿解毒劑，再往北。沒帶藥的人，我一個都不放行。', en: 'Quieter already. Get antidotes from Eli across the street before you go north.' },
    { zh: '廢都有三口沉鐘。那隻蠍子看不清東西，牠聽的是沙子在抖。鐘一響，牠就會鑽回鬥場底下。', en: 'Three bells lie in the sunken city. The scorpion is half blind; it hunts by tremor. Ring them and it burrows home beneath the arena.' },
    { zh: '鐘都響了，我在鎮上聽得一清二楚。鬥場南口塌出一條舊蓄水道，牠就躲在底下某一池。先看領頭蟲身上沾了什麼，別亂闖。真碰上了，等尾巴扎進地裡再出手。', en: 'I heard all three from here. The south gate fell in and opened the old waterworks. It hides in one of the basins below. Read what sticks to the alphas before you slide. When its tail sticks in the ground, strike.' },
    { zh: '你回來了。酒館今天開一桶好的，鎮民會把你的名字刻在水塔上。', en: 'You came back. The saloon is opening a good barrel, and your name goes on the water tower.' },
  ],
  eli: [
    { zh: '曬傷去陰影裡坐著，被螫了才來找我。', en: 'Sunburn, sit in the shade. Stings, come to me.' },
    { zh: '解毒劑三瓶，拿好。毒不會馬上要命，但會讓你的血一直掉。中了就喝，別省。', en: 'Three antidotes. The venom is slow, but it does not stop. Drink one when you are stung.' },
    { zh: '用完了？我再補給你。藥草是商隊帶上來的，沙地長不出這種東西。', en: 'Out already? Here, I will top you up.' },
    { zh: '舊蓄水道裡的蟲，螫起來比外面的還狠。渠口營地留了藥箱，不夠就去補。看到腳上帶濕泥的，記下來，那代表牠待的地方滲水。', en: 'The insects in the waterworks sting harder than the ones out here. There is a chest at the camp if you run low. If one has wet mud on its legs, remember it. Water seeps where it sleeps.' },
  ],
  brandt: [
    { zh: '我在敲一把叫「沉岩」的劍，刃是別人留下的，我只是把它敲完。想拿？先替我做三段採礦考驗。礦道還在清沙，改天再來。', en: 'I am finishing a blade called Deeprock. Someone else began it. Want it? Three mining trials first. The shaft is still being dug out, so come back later.' },
  ],
};

export const QUEST = [
  { zh: '到警長所門口找瑪倫・鐸', en: 'Find Sheriff Maren Doe' },
  { zh: '清理荒漠', en: 'Clear the wastes' },
  { zh: '到診所找伊萊・柯特拿解毒劑', en: 'Get antidotes from Eli Cote' },
  { zh: '敲響廢都的三口沉鐘', en: 'Ring the three sunken bells' },
  { zh: '穿過舊蓄水道，找到毒蠍', en: 'Cross the waterworks and find the scorpion' },
  { zh: '回鎮上向瑪倫回報', en: 'Report back to Maren' },
  { zh: '第 33 層已攻略', en: 'Floor 33 cleared' },
];

export const MOBS = [
  { kind: 'wasp', x: 26, z: 8 }, { kind: 'wasp', x: -30, z: -6 }, { kind: 'wasp', x: 62, z: -28 }, { kind: 'wasp', x: -70, z: 22 },
  { kind: 'crawler', x: -14, z: 2 }, { kind: 'crawler', x: 44, z: -14 }, { kind: 'crawler', x: -58, z: -34 }, { kind: 'crawler', x: 14, z: -34 },
  { kind: 'wasp', x: 20, z: -98 }, { kind: 'crawler', x: -22, z: -112 }, { kind: 'crawler', x: 30, z: -138 }, { kind: 'wasp', x: -50, z: -128 },
];

export const MOB_DEF = {
  wasp: { name: { zh: '鏽翅巨蜂', en: 'Rustwing Wasp' }, lv: 47, hp: 1500, speed: 5.2, r: .8, near: 5.2, moves: ['dive', 'sting', 'gust'], captain: { hp: 3900, size: 1.2 } },
  crawler: { name: { zh: '沙棘巨蜈', en: 'Thornback Crawler' }, lv: 48, hp: 2100, speed: 3.9, r: 1, near: 3.6, moves: ['bite', 'lunge', 'coil'], captain: { hp: 4800, size: 1.14 } },
};
/** 小怪招式。預警一律 0.8 秒以上；r／arc 是地面標示的形狀，也就是實際判定範圍。at＝出手後多久判定，leap＝騰空高度，push＝擊退距離 */
export const MOVES = {
  dive: { dmg: 620, tell: .85, min: 3.2, max: 7.4, r: 7.8, arc: .5, at: .2, dur: .5, dash: 17 },
  sting: { dmg: 460, tell: .8, min: 0, max: 3.8, r: 3.9, arc: 1, at: .14, dur: .45, dash: 4, poison: 4 },
  gust: { dmg: 240, tell: .9, min: 0, max: 5.4, r: 5.8, arc: 1.7, at: .18, dur: .7, push: 3.6, parry: false },
  bite: { dmg: 780, tell: .95, min: 0, max: 4.4, r: 4.5, arc: 1.2, at: .14, dur: .5, dash: 5, poison: 4 },
  lunge: { dmg: 680, tell: 1, min: 4.4, max: 9.5, r: 2.5, at: .5, dur: .66, leap: 1.4 },
  coil: { dmg: 520, tell: 1, min: 0, max: 3.6, r: 3.9, arc: 6.3, at: .3, dur: .8, parry: false, jump: true },
};

export const BOSS = {
  name: { zh: '鏽尾毒蠍', en: 'The Rusttail Scorpion' }, bars: 5, hp: 42000, phases: [1, 0.6, 0.25],
  la: { id: 'item-f033-rusttail-stinger', zh: '鏽尾蠍刺', en: 'Rusttail Stinger' },
};
