// 第 33 層找王要用的配置與文字：五窩蟲的編制、五座沉沙池的線索、營地與鬥場南口。版面在 mazeplan.js，流程在 lair.js。
// ai_assisted: true，human_reviewed: false。
import { maze, DENS, PATROLS, CURTAINS, CAMP, CACHES } from './mazeplan.js';
import { ARENA, LANG } from './data.js';

const at = id => maze.room(id), POSTS = {
  p1: [{ zh: '前渠巢', en: 'Front Nest' }, { zh: '缺翅', en: 'Clipwing' }], p2: [{ zh: '東渠巢', en: 'East Nest' }, { zh: '銅腹', en: 'Copperbelly' }], p3: [{ zh: '西渠巢', en: 'West Nest' }, { zh: '長顎', en: 'Longjaw' }],
  p4: [{ zh: '中渠巢', en: 'Middle Nest' }, { zh: '響尾', en: 'Rattler' }], p5: [{ zh: '北渠巢', en: 'North Nest' }, { zh: '灰殼', en: 'Greyshell' }],
};
/** 每窩一隻領頭的帶兩隻：[種類, 距離巢心的位置]，第一隻領頭 */
const SQUADS = {
  p1: [['wasp', 0, -4.2], ['crawler', -4.6, 2.6], ['wasp', 4.8, 2.4]], p2: [['crawler', -4.2, -2.4], ['wasp', 4.2, 3], ['wasp', 1, 5.4]], p3: [['crawler', 4, -2.8], ['crawler', -5, 3], ['wasp', -1, 5.4]],
  p4: [['wasp', 3.8, 2.4], ['crawler', -4.6, -2.4], ['wasp', -2, 5]], p5: [['crawler', -3.8, 3], ['crawler', 4.8, -2.6], ['wasp', 4, 4.2]],
};
/** 落單的：守在岔路口 */
const LONERS = [['crawler', 'd'], ['wasp', 'e'], ['crawler', 'g'], ['wasp', 'l'], ['crawler', 'm'], ['wasp', 'o'], ['crawler', 'q']];

export const LAIR = {
  maze, line: -700, dens: DENS, curtains: CURTAINS, caches: CACHES, posts: PATROLS.map(p => ({ ...p, name: POSTS[p.id][0], captain: POSTS[p.id][1] })),
  /** 廢都裡的蟲會在水道進出，身上可能纏著淘沙隊的布圖 */
  scout: m => m.home.z < -58 && m.home.z > -160,
  squads: PATROLS.flatMap(p => SQUADS[p.id].map(([kind, x, z], i) => ({ kind, x: p.x + x, z: p.z + z, pack: p.id, captain: !i, leash: 17 }))),
  loners: [...LONERS.map(([kind, id]) => ({ kind, ...at(id), lone: true, leash: 14 })), ...DENS.map((d, i) => ({ kind: i % 2 ? 'wasp' : 'crawler', x: d.x + d.u * 1.5, z: d.z + d.v * 1.5, lone: true, leash: 13 }))],
  camp: { ...CAMP, spawn: [CAMP.x + .7, CAMP.z + 4.6, Math.PI], mouth: CAMP.z + 9.6, supply: [CAMP.x + 4, CAMP.z - 2.4], get board() { return CAMP.board; } },
  /** 鬥場南口：從南邊走進塌口會下到水道；從鬥場往外走會回到沉沙池 */
  gate: { x: 0, half: 3.4, south: -163.4, north: -169.3, out: [0, -159.6, 0], side: [0, -162.6] }, arena: { x: ARENA.x, z: ARENA.z, r: ARENA.r, in: [0, -176, Math.PI] },
  /** 斷旗插在領頭蟲背上的哪裡；g 是牠的模型 */
  flag(o, kind) { if (kind === 'wasp') { o.position.set(0, .3, -.12); o.rotation.x = -.35; } else { o.position.set(0, .42, -.5); o.rotation.x = -.3; o.scale.setScalar(.9); } },
  /** 地圖上沙池的顏色，和其他配色 */
  chart: { path: [206, 172, 122], wall: [112, 72, 46], edge: [244, 220, 170], wet: (x, z) => { for (const d of DENS) if (Math.hypot(x - d.hole[0], z - d.hole[1]) < 4.4) return [150, 108, 64]; return null; } },
  map: { bg: ['#4a3322', '#33231a'], way: '#ffb347', post: '#8e2f1f', den: '#7a4a1c', edge: '#f0d49a', camp: '#4d6a3c', glyph: LANG === 'en' ? ['C', 'N', 'B'] : ['營', '窩', '池'] }, trail: { color: 0xffa24a, mud: 0x261006, low: -9, lift: .17, crawl: 1 },
  fx: ({ sound, vfx, P, floorAt }) => ({
    chip: 0x9a6a3c, dive() { sound.play('rumble'); vfx.dust(P.pos.x, P.pos.y, P.pos.z, 1.8, 0xe2b77c, 1.6); vfx.chips(P.pos.x, P.pos.y + .3, P.pos.z, 30, 0xd8a868, 1.1); },
    cut(c) { const y = floorAt(c.x, c.z); sound.play('thunk'); for (const k of [-1, 0, 1]) vfx.dust(c.x + Math.cos(c.yaw) * k * 1.6, y, c.z - Math.sin(c.yaw) * k * 1.6, 1.1, 0xe2b77c, 1.2); vfx.chips(c.x, y + 1.6, c.z, 26, 0x8a5a34, 1.4); },
    /** 朽木閘往前倒下，最後半秒沉進沙裡 */
    fall(c) { c.node.rotation.x = -Math.min(1.5, c.fall * c.fall * 2.4); c.node.position.y = c.y0 - Math.max(0, c.fall - .7) * 1.6; },
  }),
  /** 滑錯沙道會被吐回這裡 */
  wash: { ...at('a'), yaw: Math.PI, kind: 'crawler' }, step: 4,
  feats: [
    { name: { zh: '碎鐘', en: 'Broken bells' }, yes: { zh: '埋著碎鐘', en: 'broken bells in the sand' }, no: { zh: '沒有鐘', en: 'no bells' }, clue: [{ zh: '腹節的縫裡卡著綠色的銅屑，是從鐘上掉下來的。牠跟著毒蠍待過的地方，有碎鐘。', en: 'Green copper flakes are wedged between the belly plates, shed from a bell. The scorpion beds down among broken bells.' }, { zh: '殼上全是石粉，一點銅屑都沒有。毒蠍的巢邊沒有鐘。', en: 'Stone dust coats the shell and not one flake of copper. No bells lie by the scorpion\'s nest.' }] },
    { name: { zh: '滲水', en: 'Seeping water' }, yes: { zh: '牆縫滲著水', en: 'water seeping from the wall' }, no: { zh: '乾得沒有一滴水', en: 'bone dry' }, clue: [{ zh: '腳上的泥還是濕的，聞得到鐵鏽水。毒蠍的巢邊滲著水。', en: 'The mud on its legs is still wet and smells of rusty water. Water seeps by the scorpion\'s nest.' }, { zh: '腳縫裡的沙乾得像粉，一捏就散。毒蠍的巢邊沒有水。', en: 'The sand in its joints is dry as flour. There is no water by the scorpion\'s nest.' }] },
    { name: { zh: '大骨頭', en: 'Great bones' }, yes: { zh: '堆著大骨頭', en: 'great bones piled up' }, no: { zh: '沒有骨頭', en: 'no bones' }, clue: [{ zh: '顎裡夾著一截磨白的肋骨，比人還粗。毒蠍的巢邊堆著大骨頭。', en: 'A bleached rib thicker than a man is stuck in its jaws. Great bones lie by the scorpion\'s nest.' }, { zh: '顎裡只有沙和碎石，沒有半點骨屑。毒蠍的巢邊沒有骨頭。', en: 'Only sand and grit in its jaws, not a splinter of bone. No bones lie by the scorpion\'s nest.' }] },
  ],
  text: {
    rank: { zh: '領頭・', en: 'Alpha ' }, title: { zh: '舊蓄水道', en: 'The Old Waterworks' }, intel: { zh: '毒蠍躲在哪一池', en: 'Which basin hides the scorpion?' },
    first: { zh: '鐘聲震開了南口的沙，底下是廢都的舊蓄水道。毒蠍從某一座沉沙池鑽進鬥場底下，可是池子有五座。五窩蟲都跟著牠撿剩下的吃，領頭的那隻身上會沾著證據。', en: 'The bells shook the sand off the south gate. Below runs the old waterworks. The scorpion slips under the arena through one of five sand basins. Five nests feed on its leavings, and each alpha carries traces of where it has been.' },
    toGate: { zh: '鬥場南口塌開了，往最北邊走', en: 'The arena\'s south gate has caved in. Head due north' }, toFind: { zh: '打倒領頭蟲，從牠身上的痕跡找出毒蠍躲在哪一池', en: 'Beat the alphas and read the traces to find the scorpion\'s basin' }, left: { zh: n => `：還有 ${n} 處可能`, en: n => `: ${n} basins still fit` },
    toDive: { zh: d => `去${d}，順著流沙滑下去`, en: d => `Reach the ${d} and slide down the sand` }, toKill: { zh: '擊敗鏽尾毒蠍', en: 'Defeat the Rusttail Scorpion' },
    clue: { zh: '領頭蟲身上的痕跡', en: 'Traces on the alpha' }, still: { zh: n => (n > 1 ? `還有 ${n} 座沉沙池對得上` : ''), en: n => (n > 1 ? `${n} basins still fit` : '') }, solved: { zh: '痕跡對上了', en: 'It all fits' }, solvedAt: { zh: d => `只剩${d}。沙上有一道很寬的爬痕，掉下來的銅屑一路閃著光，順著走。`, en: d => `Only the ${d} is left. Something wide crawled through the sand, and copper flakes glint along its track. Follow it.` },
    map: { zh: '淘沙隊的布圖', en: 'Panners\' cloth map' }, mapPost: { zh: p => `腳上纏著一塊布圖，標著${p}的位置`, en: p => `A cloth map is tangled round its leg. It marks the ${p}` }, mapDen: { zh: d => `腳上纏著一塊布圖，畫著${d}的位置`, en: d => `A cloth map is tangled round its leg. It shows the ${d}` },
    loot: { zh: '該知道的都知道了，這隻身上只有淘沙隊掉的錢', en: 'You already know enough. This one only carried the panners\' lost coin' }, found: { zh: d => `找到${d}`, en: d => `${d} found` }, fits: { zh: '和手上的痕跡對得上', en: 'This fits what you know' }, clash: { zh: '和手上的痕跡對不上', en: 'This does not fit what you know' },
    dive: { zh: '順著流沙滑下去', en: 'Slide down the sand' }, early: { zh: '每一座池子的沙都在往下流，看不出毒蠍走哪一條。先從領頭蟲身上找線索', en: 'Sand drains from every basin alike. Look for traces on the alphas first' }, wrong: { zh: '沙道半路塌了，把你吐回水道前段', en: 'The chute caves in and spits you out near the entrance' }, right: { zh: '沙道盡頭透著光，上面就是鬥場', en: 'Light at the end of the chute. The arena is above' },
    veil: { zh: '朽木閘擋住了去路，揮劍劈開', en: 'A rotten sluice gate blocks the way. Cut it down' }, cut: { zh: '朽木閘倒進沙裡，路通了', en: 'The gate topples into the sand. The way is open' },
    board: { zh: '看木牌', en: 'Read the board' }, boardName: { zh: '淘沙隊留下的字', en: 'Words from the panning crew' }, boardText: { zh: '「背上插著旗的是領頭蟲，那是我們隊的旗，別問怎麼插上去的。看牠身上沾了什麼，就知道那隻大的窩在哪一池。別亂滑，滑錯了會被吐回來。」', en: '"The one with the flag in its back leads the nest. That is our flag; do not ask how it got there. See what sticks to it and you will know which basin the big one sleeps in. Do not slide on a guess. The sand spits you back."' },
    leave: { zh: '走上石階，回到鬥場南口', en: 'Climb back to the south gate' }, straight: { zh: '直接去鬥場', en: 'Go straight to the arena' }, again: { zh: '走下舊蓄水道', en: 'Go down to the waterworks' }, supply: { zh: '補滿結晶與解毒劑', en: 'Refill crystals and antidotes' }, supplied: { zh: '結晶與解毒劑都補滿了', en: 'Crystals and antidotes refilled' }, box: { zh: '打開補給箱', en: 'Open the supply box' }, ferry: { zh: '搭馬車去鬥場南口', en: 'Ride the wagon to the south gate' },
    down: { zh: '你會在渠口營地醒來。已經找到的痕跡、走過的路都還在。', en: 'You will wake at the Canal-head Camp. Every trace you found and every path you walked is kept.' }, wake: { zh: '回到營地', en: 'Return to camp' }, enter: { zh: '石階往下，風聲忽然停了', en: 'Down the steps, the wind falls silent' },
    post: { zh: '蟲巢', en: 'Nests' }, den: { zh: '沉沙池', en: 'Basins' }, beaten: { zh: '已打倒', en: 'Beaten' }, marked: { zh: '地圖上有標', en: 'On the map' }, unknown: { zh: '還沒找到', en: 'Not found' }, unseen: { zh: '還沒去看過', en: 'Not visited' }, noClue: { zh: '打倒領頭蟲，才看得到牠身上的痕跡', en: 'Beat an alpha to read its traces' }, before: { zh: '敲響廢都的三口沉鐘，鬥場南口的沙才會塌開。廢都裡的蟲身上可能纏著淘沙隊的布圖。', en: 'Ring the three sunken bells to break the sand off the south gate. Insects in the ruins may carry the panners\' cloth maps.' }, king: { zh: '毒蠍在這裡', en: 'The scorpion is here' },
  },
};
