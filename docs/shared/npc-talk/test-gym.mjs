// ai_assisted: true · human_reviewed: false
// 演練頁：五類 NPC 加一位什麼都做一點的旅店老闆娘。錢包和背包只在記憶體，重新整理就還原。
import { createQuestLog, defineQuests } from '../quest-log/quest-log.js';
import { createShop } from '../shop/shop.js';
import { goodsFromShop, questsFromLog, standingFromSave } from './adapters.mjs';
import { createNpcTalk, defineNpc } from './npc.mjs';
import { textIn } from './text.mjs';

const $ = (s) => document.querySelector(s);
const set = { skin: 'holo', lang: 'zh', layout: 'subtitle', cursor: 'Green' };
const player = { col: 900, bag: {}, maps: new Set(), durability: 41, broken: false };
const wallet = { col: () => player.col, add: (n) => { player.col += n; paint(); } };
const inventory = {
  count: (id) => player.bag[id] ?? 0,
  add: (id, n) => { player.bag[id] = (player.bag[id] ?? 0) + n; paint(); },
  remove: (id, n) => { if ((player.bag[id] ?? 0) < n) return false; player.bag[id] -= n; paint(); return true; },
};
const shop = createShop({ id: 'gym', shelf: { bread: { price: 30, stock: 2 }, rope: { price: 120, stock: 5 }, lamp: { price: 1500, stock: 1 } }, now: () => 0, wallet, inventory, persist: () => !player.broken });
const quests = defineQuests([{ floor: 43, id: 'lost-bell', title: '找回風鈴', steps: [{ id: 'find', text: '在井邊找到風鈴' }], reward: { col: 150 } }]);
const log = createQuestLog({ quests, memoryOnly: true });
// 付錢的小服務共用這一段：不夠就說不夠，存檔失敗就整筆不算。
const pay = (price, done) => async () => {
  await new Promise((r) => setTimeout(r, 350));
  if (player.col < price) return { ok: false, reason: 'not_enough_col' };
  if (player.broken) return { ok: false, reason: 'save_failed' };
  wallet.add(-price);
  return done();
};

const people = [
  defineNpc({
    id: 'npc-gym-merchant', kind: 'merchant', name: ['瑪拉', 'Mara', 'マーラ'], role: ['雜貨商', 'Merchant', '雑貨商'],
    greet: ['剛進的貨，繩子是今早才搓好的。', 'Fresh in. The rope was twisted only this morning.', '入荷したばかり。縄は今朝撚ったものだよ。'],
    bark: ['繩子、燈、黑麵包！', 'Rope, lamps, black bread!', '縄、ランプ、黒パンはいかが！'],
    trade: { goods: goodsFromShop(shop, [
      { id: 'bread', label: ['黑麵包', 'Black bread', '黒パン'], hint: ['頂餓', 'Filling', '腹持ちがいい'] },
      { id: 'rope', label: ['二十公尺麻繩', 'Twenty metres of hemp rope', '麻縄二十メートル'] },
      { id: 'lamp', label: ['防風提燈', 'Storm lantern', '防風ランタン'], about: ['玻璃是雙層的，逆著風走也不會滅。', 'Double glass. It stays lit even against the wind.', '二重ガラスで、向かい風でも消えない。'] },
    ]) },
  }),
  defineNpc({
    id: 'npc-gym-smith', kind: 'smith', name: ['葛倫', 'Glenn', 'グレン'], role: ['鐵匠', 'Blacksmith', '鍛冶屋'],
    greet: ['劍給我看看。刃口捲了也別不好意思。', 'Let me see the sword. No shame in a rolled edge.', '剣を見せてみろ。刃がまくれていても恥じるな。'],
    repair: { say: () => [`耐久剩 ${player.durability}%，要修到哪裡？`, `It is down to ${player.durability}%. How far shall I bring it back?`, `耐久は残り${player.durability}%。どこまで直す？`], goods: [
      { id: 'full', label: ['修到全滿', 'Full repair', '完全に直す'], price: () => (100 - player.durability) * 4, owned: () => player.durability === 100, buy: (c) => pay((100 - player.durability) * 4, () => { player.durability = 100; return { ok: true, say: ['好了。下次早點拿來。', 'Done. Bring it sooner next time.', 'できた。次はもっと早く持ってこい。'] }; })(c) },
    ] },
    forge: { run: () => $('.forge').showModal() },
  }),
  defineNpc({
    id: 'npc-gym-informant', kind: 'informant', name: ['薇珂', 'Vico', 'ヴィコ'], role: ['情報商', 'Information broker', '情報屋'],
    greet: ['情報沒有退貨。聽完才嫌貴的，我見多了。', 'No refunds on information. I have met plenty who complain once they have heard it.', '情報に返品はないよ。聞いてから高いと言う客は見飽きた。'],
    intel: { goods: [
      { id: 'map-east', label: ['東側迷宮區的測繪圖', 'Survey map of the eastern labyrinth', '東側迷宮区の測量図'], price: 200, owned: () => player.maps.has('east'), buy: pay(200, () => { player.maps.add('east'); paint(); return { ok: true, say: ['畫到第三個岔路為止，再過去就要你自己走了。', 'It runs as far as the third fork. Beyond that you walk it yourself.', '三つ目の分かれ道まで描いてある。その先は自分で歩きな。'] }; }) },
      { id: 'boss', label: ['守層首領第二階段的弱點', 'The floor boss: weakness in phase two', 'フロアボス第二段階の弱点'], price: 600, owned: () => player.maps.has('boss'), buy: pay(600, () => { player.maps.add('boss'); paint(); return { ok: true, say: ['牠抬起左前腳的時候，右後方沒有防備。', 'When it lifts the left foreleg, nothing guards the right rear.', '左前脚を上げたとき、右後ろががら空きになる。'] }; }) },
    ] },
  }),
  defineNpc({
    id: 'npc-gym-resident', kind: 'resident', name: ['小禾', 'Ho', 'シャオホー'], role: ['住在井邊的孩子', 'A child from the well', '井戸端の子'],
    greet: ['你是攻略組的人嗎？', 'Are you one of the clearers?', '攻略組の人？'],
    bark: ['井裡有回音喔。', 'The well answers back, you know.', '井戸はね、返事をするんだよ。'],
    quests: questsFromLog(log, 43, [{
      id: 'lost-bell', title: ['找回風鈴', 'The lost wind bell', 'なくした風鈴'],
      about: ['奶奶的風鈴昨晚被風吹走了。她嘴上說沒關係，可是今天早上她站在屋簷下聽了好久。我猜它掉在井邊，可是那裡晚上有狼，媽媽不准我去。', 'The wind took my grandmother’s bell last night. She says it does not matter, but this morning she stood under the eaves and listened for a long time. I think it fell by the well, but there are wolves at night and my mother will not let me go.', 'ゆうべ、おばあちゃんの風鈴が風に飛ばされたの。気にしないって言うけど、今朝は軒下でずっと耳をすませてた。井戸のそばに落ちたと思うんだけど、夜は狼が出るから行っちゃだめって。'],
      remind: ['風鈴是藍色的，很小，響起來像杯子碰到杯子。', 'It is small and blue, and it sounds like one cup touching another.', '小さくて青いの。カップとカップが触れたみたいな音。'],
      thanks: ['就是這個聲音！我現在就掛回去。', 'That is the sound! I will hang it back up right now.', 'この音！すぐ掛けてくる。'],
    }], (reward) => wallet.add(reward.col)),
    topics: [
      { id: 'search', label: ['（在井邊找到風鈴）', '(Find the bell by the well)', '（井戸のそばで風鈴を見つける）'], when: () => log.state(43, 'lost-bell') === 'active', run: async () => { await log.advance(43, 'lost-bell', 'find'); paint(); }, say: ['草叢裡有一點藍光。你撿起風鈴，它輕輕響了一聲。', 'Something blue glints in the grass. You pick the bell up and it rings once.', '草むらに青い光。風鈴を拾うと、かすかに鳴った。'] },
      { id: 'well', label: ['井裡真的有回音？', 'Does the well really answer?', '井戸って本当に返事する？'], say: ['你喊一聲，它會慢一拍才回你。', 'You call down, and it answers a beat late.', '呼ぶとね、ひと呼吸おくれて返ってくる。'], choices: [
        { label: ['你都喊什麼？', 'What do you call?', '何て呼ぶの？'], say: ['喊我爸的名字。他去了上面那層。', 'My father’s name. He went up to the next floor.', 'お父さんの名前。上の層に行ったの。'] },
        { label: ['別靠太近。', 'Do not lean too far.', 'のぞきこむなよ。'], say: ['知道啦，你跟我媽一樣。', 'I know, I know. You sound like my mother.', 'わかってるってば。お母さんみたい。'] },
      ] },
    ],
  }),
  defineNpc({
    id: 'npc-gym-guard', kind: 'guard', name: ['羅德里克', 'Roderick', 'ロデリック'], role: ['西門衛兵', 'West gate guard', '西門の衛兵'],
    standing: standingFromSave(() => ({ cursor_color: set.cursor })),
    greet: ['城裡是安全圈。出了這道門，就看你自己了。', 'Inside is the safe area. Past this gate you look after yourself.', '街の中は安全圏だ。この門を出たら、自分の身は自分で守れ。'],
    topics: [{ id: 'road', label: ['最近的路況？', 'How is the road?', '道の様子は？'], say: ['吊橋斷了兩塊板，走中間。', 'Two planks are gone from the bridge. Keep to the middle.', '吊り橋の板が二枚抜けている。真ん中を歩け。'] }],
  }),
  defineNpc({
    id: 'npc-gym-innkeeper', kind: 'resident', name: ['朵拉', 'Dora', 'ドーラ'], role: ['旅店老闆娘', 'Innkeeper', '宿の女将'],
    greet: ['樓上還有一間房，窗戶對著鐘樓。', 'One room left upstairs, and its window faces the bell tower.', '二階に一部屋空いてるよ。窓は鐘楼向き。'],
    trade: { label: ['住一晚', 'Stay the night', '一晩泊まる'], say: ['要哪一種？', 'Which will it be?', 'どちらにする？'], goods: [
      { id: 'room', label: ['單人房', 'A single room', '一人部屋'], price: 80, buy: pay(80, () => ({ ok: true, say: ['鑰匙給你。早上鐘響六下就有熱湯。', 'Here is the key. Hot soup when the bell strikes six.', '鍵をどうぞ。朝の鐘が六つ鳴ったら温かいスープがあるよ。'] })) },
    ] },
    topics: [{ id: 'rumor', label: ['有什麼傳聞？', 'Any rumours?', '何か噂は？'], say: ['昨天有個公會在這裡吵到半夜，為了誰拿最後一擊。', 'A guild argued here past midnight over who got the last attack.', 'ゆうべギルドがラストアタックのことで夜中まで揉めてたよ。'] }],
  }),
];

const LOOK = { merchant: ['#8a4f3a', '#e0b07a'], smith: ['#4a4f5c', '#b9763f'], informant: ['#5a4b2e', '#d8c38a'], resident: ['#4f7a63', '#cfe3b4'], guard: ['#39507f', '#c9d3e4'] };
const figure = ([cloth, trim], tall) => `<svg viewBox="0 0 80 150" aria-hidden="true"><ellipse cx="40" cy="144" rx="27" ry="5" fill="#0006"/><g transform="translate(40 142) scale(${tall}) translate(-40 -142)"><path fill="${cloth}" d="M40 44c15 0 22 11 24 30l5 62c-18 8-40 8-58 0l5-62c2-19 9-30 24-30z"/><path fill="${trim}" d="M36 46h8l3 93h-14z"/><path fill="${trim}" d="M14 96h52v7H14z" opacity=".75"/><circle cx="40" cy="28" r="16" fill="#eec9a6"/><path fill="${cloth}" d="M22 30c-2-17 8-25 18-25s20 8 18 25c-6-9-12-12-18-12s-12 3-18 12z"/></g></svg>`;
const talk = createNpcTalk({
  locale: () => set.lang,
  onClose: () => paint(),
});
const buttons = new Map(people.map((npc) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'person'; b.innerHTML = figure(LOOK[npc.kind], npc.id.includes('resident') ? .74 : 1) + '<i></i><span></span><small></small>';
  b.onclick = () => talk.open(npc);
  b.onpointerenter = (e) => { if (npc.bark && e.pointerType === 'mouse') talk.bark(npc); };
  $('.people').append(b);
  return [npc, b];
}));

function paint() {
  const t = (v) => textIn(v, set.lang);
  for (const [npc, b] of buttons) {
    const sign = talk.sign(npc), mark = b.querySelector('i');
    mark.textContent = { ready: '?', quest: '!', trade: '$', repair: '⚒', intel: 'i' }[sign] ?? '';
    mark.dataset.sign = ['ready', 'quest'].includes(sign) ? sign : 'shop';
    b.querySelector('span').textContent = t(npc.name);
    b.querySelector('small').textContent = t(npc.role);
  }
  $('[data-col]').textContent = `${player.col.toLocaleString()} Col`;
  $('[data-cursor]').textContent = `${t(['游標', 'Cursor', 'カーソル'])} ${set.cursor}`;
  $('[data-bag]').textContent = Object.entries(player.bag).filter(([, n]) => n).map(([id, n]) => `${id} ×${n}`).join('　');
  for (const b of document.querySelectorAll('[data-set]')) b.setAttribute('aria-pressed', String(set[b.dataset.set] === b.dataset.value));
  document.documentElement.dataset.uiSkin = set.skin;
  document.documentElement.lang = { zh: 'zh-Hant', en: 'en', ja: 'ja' }[set.lang];
}
for (const b of document.querySelectorAll('[data-set]')) b.onclick = () => { set[b.dataset.set] = b.dataset.value; talk.view.layout = set.layout; paint(); talk.refresh(); };
$('[data-do="save"]').onclick = (e) => { player.broken = !player.broken; e.currentTarget.querySelector('output').textContent = player.broken ? '是' : '否'; };
$('.forge button').onclick = () => $('.forge').close();
paint();
window.gym = { talk, people, set, player, log };
