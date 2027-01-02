// 第 33 層的支線任務內容。欄位寫法見 quests.js。
// 《沉岩》依本層任務文件（floors/floor-033/quests/quest-deeprock.md）改寫成可玩的步驟，其餘為 AI 擴寫，待層主審閱。
// ai_assisted: true，human_reviewed: false。
import { CAMP, LOST } from './mazeplan.js';

const T = (zh, en) => ({ zh, en });
/** 任務會發的東西。材料照第四幕（31 到 40 層）的清單，其餘先用 item-f033- 開頭的代號 */
const items = {
  mithril: { id: 'item-f033-highland-mithril', category: 'material', zh: '高地秘銀', en: 'Highland Mithril' }, scale: { id: 'item-f033-earth-drake-scale', category: 'material', zh: '地龍鱗片', en: 'Earth Drake Scale' }, resin: { id: 'item-f033-old-forest-amber', category: 'material', zh: '古森琥珀樹脂', en: 'Old-Forest Amber Resin' },
  wire: { id: 'item-f033-wing-vein-wire', category: 'material', zh: '翅脈絲', en: 'Wing-vein Wire' }, flower: { id: 'item-f033-night-cactus', category: 'material', zh: '夜開仙人掌花', en: 'Night Cactus Bloom' }, copper: { id: 'item-f033-bell-copper', category: 'material', zh: '沉鐘銅屑', en: 'Sunken Bell Copper' },
  blade: { id: 'item-f033-trial-blade-deeprock', category: 'equipment', zh: '試作劍・沉岩', en: 'Trial Blade: Deeprock' }, satchel: { id: 'item-f033-courier-satchel', category: 'equipment', zh: '信差背袋', en: 'Courier Satchel' }, mug: { id: 'item-f033-three-board-mug', category: 'equipment', zh: '三塊黑板的錫杯', en: 'Three-Board Tin Mug' }, band: { id: 'item-f033-panner-band', category: 'equipment', zh: '四色布條', en: 'Four-Colour Band' },
};
const places = {
  maren: T('瑪倫・警長所門口', 'Maren, the sheriff\'s office'), eli: T('伊萊・診所門口', 'Eli, the clinic'), brandt: T('布蘭特・沉岩礦坑', 'Brandt, Deeprock Mine'), owen: T('歐文・乾井酒館', 'Owen, the Dry Well'), lulu: T('露露・酒館的鋼琴', 'Lulu, the saloon piano'), hank: T('漢克・大街上', 'Hank, Main Street'),
  dot: T('朵特・馬欄', 'Dot, the corral'), silas: T('賽拉斯・酒館牌桌', 'Silas, the card table'), nell: T('奈兒・雜貨舖', 'Nell, the general store'), safe: T('兌換所門口的保險箱', 'The safe outside the assay office'),
};
const SAFE = { x: -9.9, z: 52.6, ry: Math.PI / 2 }, VALVE = { x: 31, z: 114.4, ry: Math.PI };
/** 沒有人站在那裡、但可以查看的東西 */
const posts = {
  safe: { x: SAFE.x, z: SAFE.z, y: .9, h: 1.9, r: 2.2, verb: T('查看保險箱', 'Look at the safe'), line: T('鐵櫃上壓著一張字條：「兌換商走了，鑰匙也走了。開得了的人，照良心辦。」', 'A note is pinned under a stone: "The assayer is gone and so is the key. Whoever opens this, do right by it."'), none: T('箱門開著，裡面已經空了。', 'The door stands open. There is nothing left inside.') },
};
/** 礦坑四面岩壁：敲得出空實的地方。ry 朝向礦場中間 */
const FACES = [{ x: -117.6, z: 7.9, ry: 0 }, { x: -135.4, z: 4.3, ry: .4 }, { x: -133.2, z: 24.4, ry: 1.95 }, { x: -131.8, z: 31.2, ry: 1.7 }], NAMES = [T('東邊的岩壁', 'The east wall'), T('北邊的岩壁', 'The north wall'), T('西邊的岩壁', 'The west wall'), T('南邊的岩壁', 'The south wall')];
const face = i => ({ ...FACES[i], zh: NAMES[i].zh, en: NAMES[i].en, r: 2.6 });
const sandfall = (C, p) => { for (let i = 0; i < 3; i++) C.vfx.dust(p.x + (i - 1) * .7, 2.2 + C.floorAt(p.x, p.z), p.z, 1.6); C.shake(.4); C.P.hp = Math.max(1, C.P.hp - 260); };
const PILE = { x: -103.4, z: 30.6 }, MOUTH = { x: -139.2, z: 12.6 }, ORE = { x: -68, z: 44.6 }, BENCH = { x: -111.2, z: 18.4 }, SOAP = { x: 8.4, z: 57.4 }, INN = { x: 9.3, z: 85.4 }, STRAY = { x: 71, z: 2 };
const lost = (i, zh, en) => ({ x: LOST[i].x, z: LOST[i].z, r: 2.4, prop: 'pancamp' + i, zh, en });

const quests = [
  // ── 本層任務文件的一件 ──
  {
    id: 'deeprock', from: 'brandt', when: c => c.save.step >= 1, zh: '沉岩', en: 'Deeprock',
    about: T('一位沒留名字的鍛造師，把一把沒做完的劍寄放在布蘭特這裡。布蘭特敲得完，只是一直沒敲。', 'A smith who left no name left a half-made sword with Brandt. Brandt could finish it. He never has.'),
    ask: [T('先別說話。（他敲了一下岩壁）……好，這面今天沒事。', 'Quiet a moment. (He knocks on the rock.) ...Good. This wall is sound today.'), T('有個人寄了把沒做完的劍在我這，差一塊礦。我不挑人，石頭會挑。三件事，做完再談。', 'Someone left an unfinished sword with me. It wants one more piece of ore. I do not pick people. The rock does. Three jobs, then we talk.')],
    yes: T('先去聽石頭。敲四面，記住聲音。', 'Go and listen first. Knock on all four walls and remember what they say.'),
    steps: [
      { id: 'listen', zh: '敲四面岩壁，記住回聲', en: 'Knock on the four walls and remember the echoes', verb: T('敲岩壁', 'Knock on the rock'), sec: 1.7, do: 'KneelInspect', at: [
        { ...face(0), snd: 'thud', say: T('回聲散開，拖著一條長尾巴。裡面好像有風。', 'The echo spreads and trails off slowly. As if there were wind inside.') }, { ...face(1), snd: 'clink', say: T('很短的一聲，馬上收住。手指麻了一下。', 'One short note, cut off at once. It stings your fingers.') },
        { ...face(2), snd: 'clink', say: T('短，乾淨，像敲在鐵砧上。', 'Short and clean, like a blow on an anvil.') }, { ...face(3), snd: 'thud', say: T('聲音鑽進去，過了一會才從別的地方出來。', 'The sound goes in, and comes out somewhere else a moment later.') }] },
      { id: 'mark', need: 2, zh: '在兩面實心的岩壁畫上記號', en: 'Mark the two walls that are solid', verb: T('畫記號，這面是實的', 'Mark it as solid'), sec: 1.6, do: 'BrowseNoticeBoard', snd: 'tick', fx: null, at: [
        { ...face(0), bad: T('岩壁裂開，落下一大片沙。空的。', 'The wall splits and sand pours out. Hollow.'), fx: sandfall }, { ...face(1), y: 1.5, prop: 'orevein', put: true, say: T('表面的砂岩剝下來，底下一道銅綠色的礦脈。', 'The sandstone flakes away. Under it runs a seam of green copper.') },
        { ...face(2), y: 1.5, prop: 'orevein', put: true, say: T('礦脈從這裡一直往下走，走到礦道底。', 'The seam runs down from here, all the way to the bottom of the shaft.') }, { ...face(3), bad: T('敲下去整塊鬆了，沙子灌出來。空的。', 'The whole face comes loose and sand rushes out. Hollow.'), fx: sandfall }] },
      { id: 'shore', zh: '砂頂在鬆，把三根支柱扛到礦道口', en: 'The roof is loosening. Carry three props to the mine mouth', haul: { n: 3, sec: 64, prop: 'beam', hold: [-.26, 1.56, -.05], turn: 1.45, from: { ...PILE, zh: '支柱堆', en: 'The timber pile', verb: T('扛起支柱', 'Shoulder a prop') }, to: { ...MOUTH, r: 2.6, zh: '礦道口', en: 'The mine mouth', verb: T('立好支柱', 'Set the prop') }, late: T('砂頂撐不住，塌了一截。支柱得重新立', 'The roof gave way. The props have to go up again') } },
      { id: 'wedge', to: 'brandt', zh: '跟布蘭特一起把楔子敲緊', en: 'Drive the wedges home with Brandt', ask: T('三根都立好了', 'All three are standing'), verb: T('接過鎚子', 'Take the hammer'), lines: [T('立著還不算撐著。楔子要在頂板往下坐的那一下敲進去，早了晚了都會滑。', 'Standing is not the same as holding. Hit the wedge as the roof settles. Early or late, it slips.')], riddle: { type: 'bar', rounds: 4, speed: .54, zone: .115, title: T('敲緊支柱的楔子', 'Drive the Wedges'), lead: T('頂板往下坐的時候落鎚。指針進到亮處就按，四下。', 'Strike as the roof settles. Press when the pointer reaches the bright band, four times.'), win: T('頂板哼了一聲，不動了。', 'The roof groans once and stays put.') } },
      { id: 'bear', zh: '把翻車裡的礦石扛回鐵砧，中途不能放下', en: 'Carry the ore from the derailed cart to the anvil without setting it down', haul: { n: 1, sec: 34, prop: 'ore', hold: [-.34, 1.42, -.04], from: { ...ORE, zh: '翻掉的礦車', en: 'The derailed cart', verb: T('扛起礦石', 'Shoulder the ore') }, to: { ...BENCH, r: 2.6, zh: '布蘭特的鐵砧', en: 'Brandt\'s anvil', verb: T('放上鐵砧', 'Set it on the anvil') }, late: T('肩膀撐不住，礦石滾回坡下。再扛一次', 'Your shoulder gives out and the ore rolls back down. Try again') } },
      { id: 'decide', to: 'brandt', zh: '告訴布蘭特，那把劍要怎麼辦', en: 'Tell Brandt what to do with the sword', ask: T('礦石在鐵砧上了', 'The ore is on the anvil'), lines: [T('（他把劍放上鐵砧。刃上有一行字，只刻到一半）', '(He lays the sword on the anvil. Along the blade runs a line of writing, cut only halfway.)'), T('敲下去，劍就完整了，這行字會不見。不敲，它就一直是半把劍。我想了很多年，你來說。', 'If I strike, the sword is whole and the writing is gone. If I do not, it stays half a sword. I have thought about it for years. You say.')], pick: {
        finish: { ...T('完成它', 'Finish it'), flag: 'flag_f033_deeprock_forged', lines: [T('好。（他敲了十一下，每一下都停很久）', 'Right. (Eleven blows, with a long pause after each.)'), T('刃上有兩種鎚痕，一種是他的，一種是我的。拿去用。放著才是糟蹋。', 'There are two kinds of hammer mark on it now, his and mine. Use it. Leaving it on a shelf would be the waste.')] },
        keep: { ...T('保留原樣', 'Leave it as it is'), flag: 'flag_f033_deeprock_inscription_kept', lines: [T('……也對。這行字說不定有人看得懂。', '...Fair enough. Someone may yet be able to read this.'), T('我只補了刃口，字沒碰。上面有層樓的人要是認得，替我問一聲他叫什麼。', 'I only dressed the edge. I did not touch the writing. If someone higher up knows it, ask his name for me.')] } } }],
    flag: 'flag_f033_deeprock_resolved', reward: { col: 6800, items: [['blade', 1], ['mithril', 3]], perk: ['blade', c => (c.b('deeprock') === 'finish' ? 1.08 : 1.04)] },
    gain: c => ({ finish: T('你的攻擊多百分之八', 'your attacks deal 8% more'), keep: T('你的攻擊多百分之四，銘文留給後面的樓層', 'your attacks deal 4% more, and the writing is kept for the floors above') }[c.b('deeprock')] || T('依最後的選擇而定', 'depends on your last choice')),
    end: T('布蘭特現在敲石頭之前，會先敲一下鐵砧。', 'These days Brandt taps the anvil before he taps the rock.'),
  },
  // ── 鏽風鎮 ──
  {
    id: 'last-mailbag', from: 'silas', zh: '最後一袋信', en: 'The Last Mailbag',
    about: T('三十年前的沙暴裡，賽拉斯丟過一袋信。昨天的風把它翻出來了。', 'Thirty years ago Silas lost a mailbag in a sandstorm. Yesterday the wind dug it up.'),
    ask: [T('你要出鎮？正好。昨天的風把西邊那輛破車吹歪了，有人說底下露出一截皮帶扣。', 'Heading out? Good. Yesterday\'s wind shifted the wreck west of town, and somebody saw a buckle under it.'), T('那是我丟的，三十年了。我的腿走不到那裡。信還能送，地址我一個都沒忘。', 'That is mine. I lost it thirty years ago. My legs will not take me there. The letters can still be delivered. I have not forgotten one address.')],
    steps: [
      { id: 'bag', zh: '到西邊的破車底下找信袋', en: 'Find the mailbag under the wreck west of town', verb: T('挖出信袋', 'Dig out the mailbag'), sec: 2.4, do: 'KneelInspect', snd: 'shove', at: [{ x: -43.3, z: 41.6, ry: .8, prop: 'mailbag', zh: '露出來的皮帶扣', en: 'A buckle in the sand', foes: { kind: 'crawler', n: 2, r: 6.5 }, warn: T('沙子底下有東西在動！', 'Something moves under the sand!'), say: T('皮革爛了一半，裡面的信還是乾的。', 'The leather is half rotted. The letters inside are still dry.') }] },
      { id: 'sort', to: 'silas', zh: '把信袋帶回去給賽拉斯分信', en: 'Bring the bag back for Silas to sort', ask: T('信袋找到了', 'I found the bag'), lines: [T('（他一封一封摸過去，沒有戴眼鏡）三封。', '(He goes through them by touch, without his glasses.) Three.'), T('一封給雜貨舖，收信的是奈兒的外婆。一封給礦坑，那時候是布蘭特的師傅。最後一封，沉沙街七號……那條街現在在沙底下，門楣還露著。', 'One for the general store, for Nell\'s grandmother. One for the mine, for Brandt\'s old master. The last is for number seven, Sinksand Street. The street is under the sand now, but the lintel still shows.')] },
      { id: 'nell', to: 'nell', zh: '第一封：送到雜貨舖', en: 'First letter: the general store', ask: T('有你外婆的信', 'A letter for your grandmother'), lines: [T('外婆走了二十年了。……是訂貨單。兩匹藍布，一盒牛角扣。', 'Grandmother has been gone twenty years. ...It is an order. Two bolts of blue cloth, a box of horn buttons.'), T('她等這張單子等到冬天。藍布我這裡有，我去裁。', 'She waited for this until winter. I have blue cloth. I will go and cut it.')] },
      { id: 'brandt', to: 'brandt', zh: '第二封：送到沉岩礦坑', en: 'Second letter: Deeprock Mine', ask: T('有你師傅的信', 'A letter for your old master'), lines: [T('（他看了很久）他兒子問他，什麼時候回家。', '(He reads it for a long time.) His son is asking when he will come home.'), T('師傅以為兒子沒寫。……放著吧，我今晚唸給他聽。', 'My master thought the boy never wrote. ...Leave it here. I will read it to him tonight.')] },
      { id: 'door', zh: '第三封：廢都沉沙街七號', en: 'Third letter: number seven, Sinksand Street', verb: T('把信壓在門檻上', 'Leave the letter on the step'), sec: 2, do: 'KneelInspect', snd: 'flip', at: [{ x: 37.4, z: -86.9, prop: 'letterstone', put: true, zh: '沉沙街七號', en: 'Number seven', foes: { kind: 'wasp', n: 2, r: 6 }, warn: T('屋簷下的蜂窩醒了！', 'The nest under the eaves wakes!'), say: T('收信人那一欄寫著：給還會回來的人。', 'The address line reads: To whoever still comes back.') }] },
      { id: 'own', to: 'silas', zh: '回去告訴賽拉斯，都送到了', en: 'Tell Silas they are all delivered', ask: T('三封都送到了', 'All three are delivered'), lines: [T('袋底還有一封，沒有地址。是我自己寫的，本來那天送完信要拿去給她。', 'There is one more at the bottom, with no address. I wrote it. I meant to take it to her when the round was done.'), T('三十年，拿起來還是重。你說，要拆嗎？', 'Thirty years, and it still weighs. You tell me. Do we open it?')], pick: {
        open: { ...T('拆開吧', 'Open it'), lines: [T('（他看了一會，笑出聲）我問她要不要搬來鏽風鎮。', '(He reads, and laughs out loud.) I asked her to move to Rustwind.'), T('她後來自己搬來了，嫁給開旅店的。……對，就是對面那間。', 'She moved here on her own in the end. Married the innkeeper. ...Yes. That inn, across the street.')] },
        seal: { ...T('留著別拆', 'Leave it sealed'), lines: [T('也好。沒拆的信，怎麼猜都算對。', 'Just as well. As long as it is sealed, every guess is right.')] } } }],
    flag: 'flag_f033_last_mail_delivered', reward: { col: 3600, items: [['satchel', 1], ['resin', 2]], perk: ['map', true] }, gain: T('賽拉斯教你看地形，小地圖邊緣會標出更遠的敵人', 'Silas teaches you to read the land. The minimap edge now shows enemies farther off'),
    end: T('牌桌上多了一個空信袋。賽拉斯把它當坐墊。', 'There is an empty mailbag at the card table now. Silas sits on it.'),
  },
  {
    id: 'three-dead-keys', from: 'lulu', zh: '三個不響的琴鍵', en: 'Three Dead Keys',
    about: T('酒館的鋼琴有三個鍵，以前晴天還肯響，現在怎麼按都沒聲音了。', 'Three keys on the saloon piano used to work on clear days. Now they do not work at all.'),
    ask: [T('你聽。（她按下一個鍵，什麼聲音都沒有）三個都這樣。弦鏽斷了。', 'Listen. (She presses a key. Nothing.) Three of them. The strings have rusted through.'), T('巨蜂的翅脈又細又韌，拉直就是琴弦。三隻的份就夠，扯的時候慢一點。', 'A wasp\'s wing veins are thin and tough. Pull them straight and you have piano wire. Three wasps will do. Draw them out slowly.')],
    steps: [{ id: 'veins', kill: 'wasp', n: 3, zh: '打倒巨蜂，取下翅脈', en: 'Take wing veins from wasps' },
      { id: 'tune', to: 'lulu', zh: '幫露露調音', en: 'Help Lulu tune the strings', ask: T('翅脈拿來了', 'I have the wing veins'), verb: T('坐到琴邊', 'Sit down at the piano'), lines: [T('換好了。音準我一個人聽不出來，我彈，你照著按回去。', 'They are strung. I cannot judge the pitch alone. I play, you play it back.')], riddle: { type: 'echo', n: 5, pads: [['do', 72], ['mi', 76], ['sol', 79], ['la', 81]].map(([s, k]) => ({ zh: s, en: s, snd: 'note', k })), title: T('調音', 'Tuning'), lead: T('露露彈一遍，照順序按回去。', 'Lulu plays it once. Press the same keys in the same order.'), win: T('五個音都準了。樓上有人跟著哼。', 'All five ring true. Someone upstairs hums along.') } }],
    flag: 'flag_f033_piano_restrung', reward: { col: 2400, items: [['wire', 2]] }, end: T('下雨天那三個鍵還是不響。鏽風鎮一年只下兩次雨。', 'The three keys still fail when it rains. It rains twice a year in Rustwind.'),
  },
  {
    id: 'missing-verse', from: 'lulu', when: c => c.done('three-dead-keys') && c.save.step >= 4, zh: '少了一段的歌', en: 'The Missing Verse',
    about: T('鎮上人人會哼同一首歌，哼到第三段就停。露露的外公說，那一段刻在沉鐘上。', 'Everyone in town hums the same song and stops at the third verse. Lulu\'s grandfather said the rest is cut into the sunken bells.'),
    ask: [T('這首你一定聽過。（她彈到一半停下來）到這裡就沒了，全鎮都是到這裡就沒了。', 'You must have heard this one. (She stops halfway.) It ends here. For the whole town, it ends here.'), T('外公說後面刻在鐘上。三口你都敲響過，回去幫我拓下來。', 'My grandfather said the rest is on the bells. You have rung all three. Go back and take a rubbing of each for me.')],
    steps: [
      { id: 'rub', zh: '拓下三口沉鐘上的字', en: 'Take rubbings from the three bells', verb: T('拓印鐘身', 'Take a rubbing'), sec: 2.6, do: 'BrowseNoticeBoard', snd: 'flip', at: [
        { x: -44, z: -83.7, y: 1.4, r: 2.6, zh: '西區沉鐘', en: 'West bell', say: T('「水從底下走，不說話。」', '"The water goes below and does not speak."') }, { x: 47, z: -109.7, y: 1.4, r: 2.6, zh: '東區沉鐘', en: 'East bell', say: T('「人在上頭等，數到三。」', '"We wait above it, counting three."') }, { x: -30, z: -143.7, y: 1.4, r: 2.6, zh: '北區沉鐘', en: 'North bell', foes: { kind: 'wasp', n: 3, r: 7 }, warn: T('鐘裡築了窩！', 'There is a nest inside the bell!'), say: T('「第三聲鐘響，帶燈的人先回家。」', '"At the third bell, whoever carries the lamp goes home first."') }] },
      { id: 'play', to: 'lulu', zh: '把拓片帶回去，跟露露一起彈完', en: 'Take the rubbings back and finish the song with Lulu', ask: T('三段都拓好了', 'I have all three'), verb: T('照著拓片彈', 'Play it from the rubbings'), lines: [T('字旁邊有小點，是音高。……這是放工的歌。以前蓄水道的人聽到第三聲鐘就上來。', 'There are dots beside the words. Those are the notes. ...This is a song for the end of a shift. The waterworks crew came up at the third bell.')], riddle: { type: 'echo', n: 7, pads: [['do', 72], ['re', 74], ['mi', 76], ['sol', 79], ['la', 81]].map(([s, k]) => ({ zh: s, en: s, snd: 'note', k })), title: T('補上第三段', 'The Third Verse'), lead: T('露露照拓片彈一遍，你接著彈回去。', 'Lulu plays from the rubbings. You play it back.'), win: T('酒館裡沒有人說話。過了一會，歐文開始擦同一個杯子。', 'Nobody in the saloon speaks. After a while Owen starts wiping the same mug again.') } }],
    flag: 'flag_f033_waterworks_song_restored', reward: { col: 3800, items: [['copper', 3], ['wire', 1]] }, end: T('打烊前的最後一首換了。唱到第三段，靠門的人會把燈提起來。', 'The last song before closing has changed. At the third verse, whoever sits by the door picks up the lamp.'),
  },
  {
    id: 'night-shift', from: 'dot', zh: '晚班沒回來', en: 'Night Shift Is Out',
    about: T('黑馬晚班自己拱開欄門，往東邊跑了。朵特說牠怕風，不怕人。', 'Night Shift, the black horse, nosed the gate open and ran east. Dot says it is afraid of the wind, not of people.'),
    ask: [T('晚班不見了。欄杆沒斷，是牠自己拱開的，牠會。', 'Night Shift is gone. The fence is whole. It opened the gate itself. It knows how.'), T('腳印往東。找到了別追，把手攤開站著等。牠先認手，再認人。', 'The tracks go east. When you find it, do not chase. Open your hand and wait. It knows a hand before it knows a face.')],
    steps: [
      { id: 'tracks', stray: STRAY, seek: 20, zh: '出鎮往東，沿著蹄印找', en: 'Leave town eastward and follow the hoofprints', hint: { x: 38, z: 27, h: 1.6, far: true }, verb: T('看蹄印', 'Read the tracks'), sec: 1.3, do: 'KneelInspect', at: [{ x: 38, z: 27, ry: 2.3, prop: 'hoofprints', keep: true, say: T('步子很大，是跑過去的。', 'Long strides. It was running here.') }, { x: 50, z: 17, ry: 2.2, prop: 'hoofprints', keep: true, say: T('這裡繞了兩圈，像在找擋風的地方。', 'It circled twice here, looking for shelter.') }, { x: 61, z: 9, ry: 2.1, prop: 'hoofprints', keep: true, say: T('步子變小了。就在前面。', 'The strides shorten. It is close.') }] },
      { id: 'calm', stray: STRAY, zh: '攤開手，讓晚班認出你', en: 'Hold out your hand and let Night Shift know you', verb: T('攤開手心，別動', 'Hold out an open hand'), sec: 3.6, do: 'HandoverItem', snd: 'snort', at: [{ x: STRAY.x + 1.5, z: STRAY.z + 1.2, r: 2.8, zh: '晚班', en: 'Night Shift', foes: { kind: 'crawler', n: 2, r: 8 }, warn: T('嚇到牠的東西還在附近！', 'Whatever scared it is still here!'), say: T('牠把鼻子放進你的手裡，熱的。', 'It puts its nose into your palm. It is warm.') }] },
      { id: 'home', stray: STRAY, escort: 'dusk', take: T('牽晚班回家', 'Lead Night Shift home'), zh: '牽晚班走回馬欄', en: 'Walk Night Shift back to the corral', sec: 3, verb: T('朵特在開欄門', 'Dot is opening the gate'), hail: T('到了，等朵特開門', 'Here. Wait for Dot to open up'), at: [{ x: 21, z: 30.4, zh: '馬欄門口', en: 'The corral gate' }] },
      { id: 'thank', to: 'dot', zh: '跟朵特說一聲', en: 'Tell Dot', ask: T('晚班回來了', 'Night Shift is home'), lines: [T('（她把額頭貼在馬脖子上）……下次要出門，留張字條。', '(Dot leans a forehead against the horse\'s neck.) ...Next time you go out, leave a note.'), T('我說牠。你也是。', 'I meant the horse. You too, though.')] }],
    flag: 'flag_f033_night_shift_home', reward: { col: 3000, items: [['resin', 1], ['scale', 1]] }, end: T('欄門多加了一道閂。晚班隔天就學會了。', 'The gate has a second latch now. Night Shift worked it out the next day.'),
  },
  {
    id: 'dry-tower', from: 'owen', zh: '水塔只吐沙', en: 'The Tower Runs Sand',
    about: T('酒館叫乾井是笑話，水塔乾了就不是了。沙暴把塔下的閥吹亂了。', 'Calling the saloon the Dry Well is a joke. A dry water tower is not. The storm has scrambled the valves.'),
    ask: [T('酒館叫乾井，水塔可不能乾。今早龍頭吐了我一臉沙。', 'We call the place the Dry Well. The tower does not get to join in. This morning the tap spat sand in my face.'), T('水還在上頭，是塔下的閥亂了。轉一個，旁邊的也會跟著動，急不得。', 'The water is still up there. It is the valves below that are scrambled. Turn one and its neighbours move too, so take your time.')],
    steps: [
      { id: 'look', zh: '到鎮東的水塔看閥箱', en: 'Look at the valve box under the water tower', verb: T('檢查閥箱', 'Check the valve box'), sec: 1.8, do: 'KneelInspect', at: [{ x: VALVE.x, z: VALVE.z, ry: VALVE.ry, prop: 'valvebox', keep: true, zh: '閥箱', en: 'The valve box', say: T('九個閥有開有關，最下面那個墊圈磨穿了，轉緊也會漏。', 'Nine valves, some open, some shut. The washer on the lowest is worn through. It leaks even when it is tight.') }] },
      { id: 'leather', to: 'dot', zh: '跟朵特要一塊舊鞍皮當墊圈', en: 'Ask Dot for old saddle leather', ask: T('有不要的鞍皮嗎？', 'Any saddle leather to spare?'), lines: [T('有。這塊跟了灰線九年，軟的地方都磨硬了，剛好。', 'I do. Ashline wore this for nine years. The soft parts have gone hard. Just what you want.')] },
      { id: 'valves', zh: '換上墊圈，把九個閥都關好', en: 'Fit the washer and shut all nine valves', verb: T('轉閥門', 'Turn the valves'), at: [{ x: VALVE.x, z: VALVE.z, ry: VALVE.ry, prop: 'valvebox', keep: true, zh: '閥箱', en: 'The valve box' }], riddle: { type: 'lamps', size: 3, presses: 4, title: T('水塔的閥箱', 'The Valve Box'), lead: T('轉一個，上下左右的也會跟著動。全部關上，水才會乖乖往鎮上流。', 'Turn one and the ones above, below and beside it turn too. Shut them all and the water runs to town.'), win: T('管子咳了兩聲，接著是水聲。', 'The pipe coughs twice. Then comes the sound of water.') } },
      { id: 'tell', to: 'owen', zh: '回酒館告訴歐文', en: 'Tell Owen', ask: T('水來了', 'The water is back'), lines: [T('聽到了。龍頭先咳兩聲才出水，跟我爸一個樣。', 'I heard. The tap coughs twice before it runs. Just like my father.'), T('水袋裝滿再走。往北的人，酒館請。', 'Fill your skins before you go. For anyone heading north, it is on the house.')] }],
    flag: 'flag_f033_water_tower_fixed', reward: { col: 2800, items: [['mithril', 1]], perk: ['water', true] }, gain: T('渠口營地會多補一顆回復結晶', 'the Canal-head Camp tops you up to one extra crystal'), end: T('水塔下長出一小片草，奈兒用木箱圍了起來。', 'A little grass has come up under the tower. Nell has fenced it in with crates.'),
  },
  {
    id: 'soap-for-the-inn', from: 'hank', zh: '旅店的十二箱肥皂', en: 'Twelve Crates of Soap',
    about: T('漢克扛了八箱肥皂，閃了腰。剩下四箱在太陽底下，快軟了。', 'Hank carried eight crates of soap, then a back gave out. Four are left in the sun, going soft.'),
    ask: [T('旅店那十二箱肥皂，我扛了八箱，腰就閃了。', 'Twelve crates of soap for the inn. I carried eight, and there went my back.'), T('剩四箱在貨車旁邊。太陽一曬就軟，軟了會從箱縫流出來。別問我怎麼知道的。', 'Four left by the cart. Soap goes soft in the sun, and then it comes out through the slats. Do not ask how I know.')],
    steps: [{ id: 'carry', zh: '把四箱肥皂從貨車扛到旅店門口', en: 'Carry four crates from the cart to the inn', haul: { n: 4, sec: 62, prop: 'crate', hold: [-.44, 1.42, 0], turn: .1, from: { ...SOAP, zh: '貨車旁邊', en: 'Beside the cart', verb: T('扛起肥皂', 'Shoulder a crate') }, to: { ...INN, r: 2.4, zh: '旅店門口', en: 'The inn door', verb: T('放下肥皂', 'Set it down') }, late: T('曬太久，肥皂流了一地。回貨車那裡重來', 'Too long in the sun. There is soap all over the street. Start again from the cart') } },
      { id: 'tell', to: 'hank', zh: '告訴漢克搬完了', en: 'Tell Hank it is done', ask: T('四箱都搬完了', 'All four are in'), lines: [T('四箱？一個人？（他扶著腰站直）……你有沒有想過換工作？', 'Four? On your own? (Hank straightens up, one hand on the sore back.) ...Ever thought of changing trades?'), T('我問過旅店了。會住進來的都是剛從北邊回來的人，他們要洗的不是澡，是那個味道。', 'I did ask the inn. The guests are all just back from the north. It is the smell they want gone.')] }],
    flag: 'flag_f033_inn_soap_delivered', reward: { col: 1800, items: [['resin', 1]] }, end: T('旅店門口多了塊牌子：從北邊回來的，熱水不收錢。', 'A sign has gone up outside the inn. Back from the north? Hot water is free.'),
  },
  {
    id: 'three-boards', from: 'owen', when: c => c.save.step >= 1, zh: '三塊黑板', en: 'Three Boards',
    about: T('滿杯大賽、飛刃快手賽、正午拔刃，三塊黑板上的名字三年沒換過了。', 'The Brimfull Contest, the throwing range, the noon draw. The names on the three boards have not changed in three years.'),
    ask: [T('滿杯大賽是朵特，飛刃跟拔刃都是瑪倫。三年了，粉筆都沒動過。', 'Dot holds the Brimfull. Maren holds the range and the draw. Three years, and I have not touched the chalk.'), T('一個人在三塊板上都站得住，我就把吧台底下那個錫杯拿出來。', 'Hold your own on all three and I will bring out the tin mug from under the bar.')],
    steps: [{ id: 'beer', on: 'beer', test: r => (r.v >= 255 ? 1 : 0), zh: '滿杯大賽拿到 255 分，贏過布蘭特', en: 'Score 255 in the Brimfull Contest and beat Brandt', hint: { x: -20.6, z: 104, h: 2.4, zh: '酒館吧台', en: 'The saloon bar' } }, { id: 'range', on: 'range', test: r => (r.v >= 3200 ? 1 : 0), zh: '飛刃快手賽拿到銀刃，3200 分', en: 'Win the silver blade on the range with 3,200 points', hint: { x: -9.4, z: 40, h: 2.4, zh: '投擲場', en: 'The range' } }, { id: 'duel', on: 'duel', test: r => (r.col >= 100 ? 1 : 0), zh: '在正午拔刃贏過瑪倫', en: 'Beat Maren in the noon draw', hint: { x: 6.4, z: 103, h: 2.6, zh: '找瑪倫', en: 'Find Maren' } },
      { id: 'mug', to: 'owen', zh: '回酒館領錫杯', en: 'Collect the mug from Owen', ask: T('三塊板都站上去了', 'I am on all three boards'), lines: [T('（他把杯子擦了三遍）上一個拿的人往北走了，杯子寄在我這。', '(He polishes it three times.) The last one to win it went north and left it with me.'), T('規矩一樣。你出門，杯子留下。回來，杯子是你的。', 'Same rule for you. When you leave, the mug stays. When you come back, it is yours.')] }],
    flag: 'flag_f033_three_boards_signed', reward: { col: 3200, items: [['mug', 1], ['mithril', 1]] }, end: T('錫杯掛在吧台後面，杯底刻的名字又多了一個。', 'The tin mug hangs behind the bar. One more name is scratched into the bottom.'),
  },
  {
    id: 'locked-safe', from: 'safe', zh: '沒有鑰匙的保險箱', en: 'The Safe Without a Key',
    about: T('礦券兌換所關了門，兌換商半夜走的，保險箱留在門口。', 'The assay office is shut. The assayer left in the night, and left the safe outside the door.'),
    ask: [T('三個轉盤磨得發亮。字條背面還有一行：「三個數字都不一樣，扳錯不會怎樣，它只是比較重聽。」', 'Three dials, worn bright. On the back of the note: "Three digits, none alike. A wrong try does no harm. It is only hard of hearing."')],
    steps: [{ id: 'open', zh: '打開保險箱', en: 'Open the safe', verb: T('轉動轉盤', 'Turn the dials'), at: [{ x: SAFE.x, z: SAFE.z, r: 2.2, zh: '保險箱', en: 'The safe' }], riddle: { type: 'cows', n: 3, code: '615', title: T('沒有鑰匙的保險箱', 'The Safe Without a Key'), lead: T('三個轉盤，數字都不一樣。扳不開也會告訴你對了幾個。', 'Three dials, no digit twice. Even a wrong try tells you how many are right.'), win: T('門開了。裡面沒有珂爾，是一疊礦券，四十幾個人的名字。', 'The door swings open. No Col inside. Only mining notes, with forty-odd names on them.') } },
      { id: 'ask', to: 'maren', zh: '把礦券拿給瑪倫看', en: 'Show the notes to Maren', ask: T('保險箱裡是這個', 'This was in the safe'), lines: [T('礦工的抵押券。礦坑停工那年，兌換商用一成的價收的。照白紙黑字，這些人現在都還欠他。', 'Miners\' pledges. The year the pit shut, the assayer bought them at a tenth of their worth. On paper, every one of these people still owes.'), T('法條我背得出來。可是門是你開的，你說。', 'I can recite the law. But you opened the door. You say.')], pick: {
        burn: { ...T('還給那四十幾個人', 'Give them back to the forty'), flag: 'flag_f033_miner_notes_returned', lines: [T('好。布蘭特那裡有一半，你順路。剩下的我今晚一家一家敲門。', 'Right. Half of them are Brandt\'s people, and you go that way. I will knock on the other doors tonight.')] },
        file: { ...T('公開對帳，一筆一筆算', 'Settle them in the open, one by one'), flag: 'flag_f033_miner_notes_audited', lines: [T('慢，可是站得住。以後誰也不能說這筆帳是糊過去的。布蘭特的名字在第一張，先請他過來簽。', 'Slow, but it will hold. Nobody can say later that it was hushed up. Brandt\'s name is on the first page. Get him to sign.')] } } },
      { id: 'brandt', to: 'brandt', zh: '把礦券的事告訴布蘭特', en: 'Tell Brandt about the notes', ask: T('這些是礦工的券', 'These are the miners\' notes'), lines: [c => (c.b('locked-safe') === 'burn' ? T('（他翻到自己那一張，看了一眼，塞進爐子）燒得比煤慢。', '(Brandt finds one with a familiar name, glances at it, and feeds it to the forge.) It burns slower than coal.') : T('（他在第一張簽了名，字很大）好。算清楚，睡得著。', '(Brandt signs the first page in large letters.) Good. Once it is counted, a person can sleep.')), T('礦停了之後，每個人走路都看地上。明天應該會有人抬頭。', 'Since the pit closed, everyone walks looking at the ground. Tomorrow a few of them may look up.')] }],
    flag: 'flag_f033_assay_safe_opened', reward: { col: 3200, items: [['mithril', 2]] }, end: T('保險箱還擺在兌換所門口，門開著，有人在裡面放了一盆仙人掌。', 'The safe is still outside the assay office, door open. Someone has put a cactus in it.'),
  },
  // ── 荒漠與廢都 ──
  {
    id: 'ten-days', from: 'eli', when: c => c.save.step >= 1, zh: '只夠十天的藥', en: 'Ten Days of Medicine',
    about: T('伊萊手上的解毒劑只夠十天。鎮外的毒囊和仙人掌花能多撐一陣。', 'Eli has ten days of antidote left. Venom sacs and cactus blooms from outside town would stretch it.'),
    ask: [T('……七、八、九。抱歉，我在數。瑪倫知道，你也該知道：藥只夠十天。', '...Seven, eight, nine. Sorry, I was counting. Maren knows, and you should too. We have ten days of medicine.'), T('毒囊當引子，仙人掌花拿來中和，兩樣鎮外都有。毒囊別擠破，破了就只剩毒。', 'Venom sacs to start it, cactus blooms to temper it. Both are out there. Do not burst the sacs, or venom is all you will have.')],
    steps: [{ id: 'sacs', kill: ['wasp', 'crawler'], n: 4, zh: '從巨蜂或爬蟲身上取四個毒囊', en: 'Take four venom sacs from wasps or crawlers' },
      { id: 'blooms', zh: '採三朵仙人掌花', en: 'Pick three cactus blooms', verb: T('採花', 'Pick the bloom'), sec: 1.7, do: 'KneelInspect', snd: 'flip', at: [{ x: -14.6, z: 20.8, prop: 'cactusflower', ry: .6 }, { x: 29.4, z: 20, prop: 'cactusflower', ry: 2.2 }, { x: -6.2, z: 4.4, prop: 'cactusflower', ry: 4.1 }] },
      { id: 'brew', to: 'eli', zh: '幫伊萊看火', en: 'Watch the fire for Eli', ask: T('毒囊和花都在這裡', 'Sacs and blooms, all here'), verb: T('顧藥鍋', 'Mind the pot'), lines: [T('我倒藥，你顧火。滾起來就離火，等它靜下來再放回去，三次。', 'I pour, you mind the fire. When it boils, lift it off. When it settles, put it back. Three times.')], riddle: { type: 'bar', rounds: 3, speed: .5, zone: .12, hit: 'clink', title: T('熬解毒劑', 'Brew the Antidote'), lead: T('藥汁滾到亮處的時候離火，三次。', 'Lift the pot when the boil reaches the bright band, three times.'), win: T('藥汁從黑的變成琥珀色。伊萊鬆了一口氣。', 'The brew turns from black to amber. Eli breathes out.') } },
      { id: 'share', to: 'eli', zh: '決定多出來的藥給誰', en: 'Decide where the extra goes', ask: T('多出來的怎麼分？', 'Where does the extra go?'), lines: [T('多了二十六瓶。留在診所，夠撐到下一支商隊。給往北走的人，底下的人就多幾條命。', 'Twenty-six extra. Kept here, they last until the next caravan. Given to those going north, they are lives down there.')], pick: {
        north: { ...T('給往北走的人', 'To those going north'), lines: [T('好。你先帶六瓶。空瓶記得拿回來，瓶子也快沒了。', 'All right. Take six to begin with. Bring back the empties. We are short of bottles as well.')] },
        town: { ...T('留在診所', 'Keep them in the clinic'), lines: [T('謝謝。那我今晚可以不數了。你還是帶四瓶，這個不能省。', 'Thank you. Then I can stop counting tonight. Take four all the same. That is not a place to save.')] } } }],
    flag: 'flag_f033_antidote_stock_raised', reward: { col: 3400, items: [['flower', 2], ['resin', 1]], perk: ['antidote', c => (c.b('ten-days') === 'north' ? 6 : 4)] },
    gain: c => ({ north: T('解毒劑可以帶到六瓶', 'you may carry six antidotes'), town: T('解毒劑可以帶到四瓶', 'you may carry four antidotes') }[c.b('ten-days')] || T('解毒劑可以多帶幾瓶', 'you may carry more antidotes')), end: T('診所的窗台多了一排空瓶，每一瓶都有人還。', 'A row of empties stands on the clinic windowsill. Every one was brought back.'),
  },
  {
    id: 'three-wells', from: 'eli', when: c => c.save.step >= 3, zh: '三口老井', en: 'Three Old Wells',
    about: T('有人喝了廢都帶回來的水，躺了三天。伊萊要親自去聞，看是哪一口井壞了。', 'Someone drank water brought back from the ruins and was laid up for three days. Eli means to go and find out which well is bad.'),
    ask: [T('有人從廢都帶水回來喝，躺了三天。哪一口井壞掉的，瓶子裡看不出來，我得到井邊去。', 'Someone brought water back from the ruins, drank it, and was in bed for three days. I cannot tell from a bottle which well it was. I have to stand beside it.'), T('我不會打架，走路也慢。你走前面，我踩你踩過的地方。', 'I cannot fight and I walk slowly. You go first. I will step where you step.')],
    steps: [{ id: 'walk', escort: 'eli', zh: '護送伊萊到廢都的三口老井', en: 'Escort Eli to the three old wells in the ruins', ask: T('走吧，去廢都', 'Let us go to the ruins'), lines: [T('藥箱、試紙、繃帶。……好了，走吧。', 'Medicine case, test strips, bandages. ...Ready. Lead on.')], hail: T('這口我要看久一點，麻煩你了', 'I need a while with this one. Watch for me'), verb: T('伊萊在驗水', 'Eli is testing the water'), sec: 11, arms: 'wipe', pose: { top: .8 }, foes: { kind: 'wasp', n: 2, r: 8, waves: [.08, .55] }, at: [
      { x: 25.6, z: -73.6, prop: 'oldwell', keep: true, zh: '南邊的井', en: 'The south well', say: T('有鐵鏽，沒有毒。煮過能洗東西，別喝。', 'Rust, but no venom. Boil it and wash with it. Do not drink it.') }, { x: 33.4, z: -105.8, prop: 'oldwell', keep: true, ry: 1.2, zh: '東邊的井', en: 'The east well', say: T('就是這口。水面浮著一層油光，是蠍毒，從底下滲上來的。', 'This is the one. There is a sheen on the water. Scorpion venom, seeping up from below.') }, { x: 26.8, z: -146.4, prop: 'oldwell', keep: true, ry: 2.6, zh: '北邊的井', en: 'The north well', say: T('……乾淨的。這口跟蓄水道不同源。能喝。', '...Clean. This one is fed from somewhere else. You can drink it.') }] },
      { id: 'note', to: 'eli', zh: '回診所聽伊萊怎麼說', en: 'Hear what Eli makes of it', ask: T('井的事怎麼處理？', 'What do we do about the wells?'), lines: [T('我在三口井邊都立了樁。藍布能喝，紅布不能。不識字的人也看得懂。', 'I have put a stake by each well. Blue cloth, you can drink. Red, you cannot. Nobody needs to read to understand it.'), T('毒從底下上來，代表牠的窩離水很近。你下去的時候，記得這件事。', 'If the venom comes from below, its nest is close to water. Remember that when you go down.')] }],
    flag: 'flag_f033_ruin_wells_marked', reward: { col: 4200, items: [['resin', 2], ['copper', 1]] }, end: T('廢都北邊那口井，現在每天早上都有人排隊。', 'Every morning now there is a line at the north well.'),
  },
  {
    id: 'ironjaw', from: 'maren', when: c => c.save.step >= 1, zh: '懸賞：鐵顎', en: 'Wanted: Ironjaw',
    about: T('東邊的老商路，一個月少了兩匹馬和一個人。腳印只有一種。', 'Two horses and one person have gone missing on the old eastern road in a month. There is only one kind of track.'),
    ask: [T('東邊那條老商路，上個月少了兩匹馬、一個人。腳印只有一種。', 'The old eastern road lost two horses and one person last month. One kind of track.'), T('顎上卡著一截車軸，商隊叫牠鐵顎。牠立起來之前會停半拍，那半拍別貪刀。', 'It has a piece of axle stuck in its jaw. The caravans call it Ironjaw. It pauses before it rears. Do not get greedy in that half beat.')],
    steps: [{ id: 'hunt', zh: '到東邊的老商路打倒鐵顎', en: 'Bring down Ironjaw on the eastern road', elite: { kind: 'crawler', x: 88, z: -8, tag: T('鐵顎', 'Ironjaw'), leash: 26, def: { hp: 5600, lv: 49, size: 1.3 } } }, { id: 'claim', to: 'maren', zh: '回警長所領賞', en: 'Collect the bounty', ask: T('鐵顎倒了', 'Ironjaw is down'), lines: [T('（她把那截車軸放在桌上，看了一會）這是柯恩家的車。我去說。', '(Maren sets the piece of axle on the desk and looks at it.) This is from the Coen wagon. I will go and tell them.'), T('賞金在這。商路明天開。', 'Here is the bounty. The road opens tomorrow.')] }],
    flag: 'flag_f033_ironjaw_slain', reward: { col: 3600, items: [['scale', 3]] }, end: T('警長所的門上多了一截車軸，拿來當門把。', 'There is a piece of axle on the sheriff\'s door now. It makes a good handle.'),
  },
  {
    id: 'red-wing', from: 'nell', when: c => c.save.step >= 2, zh: '翻掉的那車貨', en: 'The Overturned Wagon',
    about: T('奈兒的貨車翻在北邊，人回來了，貨沒有。車上現在住著一窩蜂。', 'Nell\'s wagon turned over north of town. The driver came back. The goods did not. Wasps live there now.'),
    ask: [T('北邊翻掉那輛貨車是我的。布、燈油、半車豆子。人跑回來了，貨沒有。', 'That overturned wagon to the north is mine. Cloth, lamp oil, half a load of beans. The driver ran home. The goods did not.'), T('蜂在車上做窩，紅翅膀那隻最大。牠在，別的就不走。先打牠，再撿貨。', 'Wasps have nested in it. The one with red wings is the biggest. While it stays, the rest stay. Deal with it first, then pick up the goods.')],
    steps: [{ id: 'hunt', zh: '到北邊的翻車處打倒紅翅', en: 'Bring down Redwing at the overturned wagon', elite: { kind: 'wasp', x: 21, z: -38, tag: T('紅翅', 'Redwing'), leash: 24, look: 'red', def: { hp: 4300, lv: 48, size: 1.4 } } },
      { id: 'gather', zh: '把散掉的貨收回來', en: 'Gather up the scattered goods', verb: T('收好貨物', 'Pack it up'), sec: 1.6, do: 'KneelInspect', snd: 'thunk', at: [{ x: 20.4, z: -43.4, prop: 'sack', zh: '豆子', en: 'Beans' }, { x: 27.6, z: -48.4, prop: 'crate', ry: .5, zh: '布料', en: 'Cloth' }, { x: 21.4, z: -50.4, prop: 'keg', zh: '燈油', en: 'Lamp oil' }] },
      { id: 'home', to: 'nell', zh: '把貨帶回雜貨舖', en: 'Take the goods back to the store', ask: T('貨都在這裡', 'Here are the goods'), lines: [T('布髒了能洗，豆子發芽了也能吃。燈油一滴沒少？……你是不是沒看到漏的那桶。', 'Cloth washes. Sprouted beans still cook. Not a drop of oil lost? ...You did not see the one that leaked, did you.'), T('沒關係。有回來的就好。這句話我也跟趕車的說過。', 'Never mind. What comes back, comes back. I told the driver the same.')] }],
    flag: 'flag_f033_redwing_slain', reward: { col: 3800, items: [['wire', 2], ['scale', 1]] }, end: T('雜貨舖這禮拜豆子半價。', 'Beans are half price at the store this week.'),
  },
  // ── 舊蓄水道 ──
  {
    id: 'four-colours', from: 'nell', when: c => c.save.step >= 4, zh: '四條布條', en: 'Four Colours',
    about: T('上個月有四個淘沙的人下了舊蓄水道。帶頭的是奈兒的哥哥丹恩。', 'Last month four sand-panners went down into the old waterworks. Nell\'s brother Dane led them.'),
    ask: [T('南口塌開了，對吧？上個月有四個人從別的縫下去淘沙，帶頭的是我哥，丹恩。', 'The south gate has fallen in, has it? Last month four people went down another way to pan the sand. My brother Dane led them.'), T('每個人的鏟子上都綁一條布，顏色不一樣。看到了就幫我帶回來。……底下還有別的，也告訴我。', 'Each of them ties a strip of cloth to the shovel, every one a different colour. If you see them, bring them back. ...If there is anything else down there, tell me that too.')],
    steps: [{ id: 'find', seek: 15, zh: '在舊蓄水道的死路裡找四個營位', en: 'Find four camps in the dead ends of the old waterworks', verb: T('解下布條', 'Untie the strip'), sec: 1.9, do: 'KneelInspect', snd: 'flip', at: [
      { ...lost(0, '紅布條', 'Red strip'), say: T('淘盤倒扣著，底下壓著半塊餅，用布包得好好的，像是留給誰的。', 'The pan is upside down. Under it is half a biscuit, wrapped in cloth, as if saved for someone.') }, { ...lost(1, '綠布條', 'Green strip'), say: T('牆上用石頭刻了箭頭：「水聲在這邊，別走。」', 'Scratched on the wall with an arrow: "Water that way. Do not go."') },
      { ...lost(2, '黃布條', 'Yellow strip'), say: T('三個人的腳印往上走，中間那個一腳深一腳淺，旁邊有人扶著。', 'Three sets of prints lead up and out. The middle one limps, held up by someone beside.') }, { ...lost(3, '藍布條', 'Blue strip'), say: T('字條：「他們三個從北邊的縫上去了。水閘卡著，我留下來轉，不然鎮上的井都會壞。——丹恩」', 'A note: "The other three went up through the north crack. The sluice is stuck. I am staying to turn it, or every well in town goes bad. Dane"') }] },
      { id: 'tell', to: 'nell', zh: '回去告訴奈兒', en: 'Go back and tell Nell', ask: T('四條都找到了', 'I found all four'), lines: [T('（她把四條布條排在櫃台上，藍的放最後）三個人上來了。那藍的呢？', '(Nell lays the strips on the counter, the blue one last.) Three of them got out. And the blue?')], pick: {
        note: { ...T('把字條交給奈兒', 'Give Nell the note'), lines: [T('（她看完，摺得很小）他從小就這樣，看到水龍頭在滴就睡不著。', '(Nell reads it and folds it very small.) He was always like this. A dripping tap would keep him up all night.'), T('鎮上的井沒有壞。……那他就是轉好了。', 'The wells in town are not bad. ...Then he turned it.')] },
        wheel: { ...T('告訴她轉輪上沒有灰', 'Say there was no dust on the wheel'), lines: [T('沒有灰？……那就是最近還有人在轉。', 'No dust? ...Then someone has turned it lately.'), T('藍的我先不收，掛在底下。他要是上來，會看到有人來找過。', 'I will not keep the blue one. Hang it down there. If he comes up, he will see that somebody looked.')] } } }],
    flag: 'flag_f033_panners_found', reward: { col: 5200, items: [['band', 1], ['copper', 2], ['mithril', 1]] }, end: T('渠口營地多了一根繩子，掛著四條布條。風一吹，藍的那條飄得最高。', 'There is a line at the Canal-head Camp with four strips on it. When the wind blows, the blue one flies highest.'),
  },
];

/** 任務做到一半或做完之後，留在場上看得見的東西 */
const traces = c => [
  ...(c.on('deeprock') && !c.did('deeprock', 'shore') ? [{ x: PILE.x - 1.7, z: PILE.z + .6, ry: 1.2, prop: 'timberpile' }] : []),
  ...(c.did('deeprock', 'mark') ? [1, 2].map(i => ({ ...FACES[i], y: 1.5, prop: 'orevein' })) : []), ...(c.did('last-mailbag', 'door') ? [{ x: 37.4, z: -86.9, prop: 'letterstone' }] : []),
  ...(c.on('soap-for-the-inn') && !c.did('soap-for-the-inn', 'carry') ? [[0, 0, .2], [.86, .1, 1.1], [.42, .75, .5]].map(([x, y, a]) => ({ x: SOAP.x + .2 + x, z: SOAP.z - 1.3, y, ry: a, prop: 'crate' })) : []), ...(c.did('soap-for-the-inn', 'carry') ? [[0, 0], [0, .86], [.72, .4]].map(([y, z], i) => ({ x: INN.x + .55, z: INN.z - .9 + z, y, ry: i * .7, prop: 'crate' })) : []),
  ...(c.did('three-wells', 'walk') ? [[25.6, -73.6, 'markred', 0], [33.4, -105.8, 'markred', 1.2], [26.8, -146.4, 'markblue', 2.6]].flatMap(([x, z, m, a]) => [{ x, z, ry: a, prop: 'oldwell' }, { x: x + 1.7, z: z + .8, prop: m }]) : []),
  ...(c.done('four-colours') ? [{ x: CAMP.x - 5.6, z: CAMP.z + 2.4, ry: 1.2, prop: 'fourstrips' }] : []), { x: SAFE.x, z: SAFE.z, ry: SAFE.ry, prop: 'strongbox' },
];
const solids = [{ x: SAFE.x, z: SAFE.z, hx: .4, hz: .46, top: 1 }];

export const SIDE = { floor: 33, quests, posts, items, places, traces, solids, low: -9, snd: 'shove' };
