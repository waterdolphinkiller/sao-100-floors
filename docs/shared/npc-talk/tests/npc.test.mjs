import assert from 'node:assert/strict';
import test from 'node:test';
import { createQuestLog, defineQuests } from '../../quest-log/quest-log.js';
import { createShop } from '../../shop/shop.js';
import { goodsFromShop, questsFromLog, standingFromSave } from '../adapters.mjs';
import { KINDS, checkNpc, createNpcTalk, defineNpc, signOf } from '../npc.mjs';

// 假畫面：記下最後一次說了什麼、有哪些回答。真的畫面由 test-gym.html 操作。
function stage(options = {}) {
  const log = [], events = [];
  let now = null;
  const talk = createNpcTalk({
    onOpen: (npc) => events.push(['open', npc.id]), onClose: (npc, reason) => events.push(['close', npc.id, reason]), onWanted: (npc) => events.push(['wanted', npc.id]), onError: (e) => events.push(['error', e.message]),
    ...options,
    createView: ({ onEnd }) => ({
      open: false, held: false,
      say(speaker, lines, answers, extra) { this.open = true; now = { speaker, lines, answers, ...extra }; log.push(now); },
      bark(speaker, text) { log.push({ bark: text, speaker }); },
      close(reason) { if (!this.open) return; this.open = this.held = false; onEnd(reason); },
      dispose() { this.close('dispose'); },
    }),
  });
  return {
    talk, log, events,
    get now() { return now; },
    labels: () => now.answers.map((a) => a.text),
    async pick(text) {
      const found = now.answers.find((a) => a.text === text);
      assert.ok(found, `沒有「${text}」，只有 ${now.answers.map((a) => a.text)}`);
      assert.ok(!found.disabled, `「${text}」不能選`);
      await found.act();
    },
  };
}
const goods = (buy) => ({ goods: [{ id: 'map', label: ['東區地圖', 'Map of the east'], price: 200, buy }] });

test('the five kinds are fixed, and each must bring what it is for', () => {
  assert.deepEqual(Object.keys(KINDS), ['merchant', 'smith', 'informant', 'resident', 'guard']);
  for (const kind of ['merchant', 'smith', 'informant', 'guard']) assert.throws(() => defineNpc({ id: 'a', name: '甲', kind }), /至少要有/);
  assert.ok(defineNpc({ id: 'a', name: '甲', kind: 'resident' }));
  assert.throws(() => defineNpc({ id: 'a', name: '甲', kind: 'wizard' }), /kind/);
  assert.throws(() => defineNpc({ id: '中文', name: '甲', kind: 'resident' }), /id/);
  assert.deepEqual(checkNpc({ id: 'a', name: '甲', kind: 'merchant', trade: {} }), ['trade 要有 goods 或 run']);
  assert.match(checkNpc({ id: 'a', name: '甲', kind: 'resident', topics: [{ id: 'x', label: '一' }, { id: 'x', label: '二' }] })[0], /重複/);
});

test('a resident may also sell: kinds set a minimum, not a limit', () => {
  const s = stage();
  s.talk.open(defineNpc({ id: 'baker', name: '麵包店老闆', kind: 'resident', trade: goods(() => true), topics: [{ id: 'hi', label: '打招呼', say: '早。' }] }));
  assert.deepEqual(s.labels(), ['看看貨架', '打招呼']);
});

test('reports come first, then new requests, services, requests under way and small talk', () => {
  const s = stage();
  s.talk.open(defineNpc({
    id: 'a', name: '甲', kind: 'merchant', trade: goods(() => true), topics: [{ id: 't', label: '閒聊' }],
    quests: [{ title: '進行', state: 'active' }, { title: '新的', state: 'offer' }, { title: '回報', state: 'ready' }, { title: '做完', state: 'done' }],
  }));
  assert.deepEqual(s.labels(), ['回報', '新的', '看看貨架', '進行', '閒聊']);
});

test('buying asks first, charges once and says why when it fails', async () => {
  let sales = 0, answer = { ok: true };
  const seen = new Set();
  const s = stage();
  s.talk.open(defineNpc({ id: 'info', name: '情報商', kind: 'informant', intel: goods(({ txId }) => { assert.ok(!seen.has(txId)); seen.add(txId); if (answer.ok) sales++; return answer; }) }));
  await s.pick('買情報');
  assert.equal(s.now.answers[0].hint, '200 Col');
  await s.pick('東區地圖');
  assert.equal(sales, 0, '還沒確認就扣款');
  assert.match(s.now.lines.at(-1), /東區地圖.*200 Col/);
  await s.pick('就這個');
  assert.equal(sales, 1);
  answer = { ok: false, reason: 'not_enough_col' };
  await s.pick('東區地圖');
  await s.pick('就這個');
  assert.deepEqual([sales, s.now.lines], [1, ['錢不夠。']]);
  answer = { ok: false, reason: '沒見過的原因' };
  await s.pick('東區地圖');
  await s.pick('就這個');
  assert.match(s.now.lines[0], /再試一次/);
});

test('a save that fails or throws never leaves the talk stuck', async () => {
  const s = stage();
  s.talk.open(defineNpc({ id: 'info', name: '情報商', kind: 'informant', intel: goods(async () => { throw new Error('disk'); }) }));
  await s.pick('買情報'); await s.pick('東區地圖'); await s.pick('就這個');
  assert.equal(s.talk.view.held, false);
  assert.ok(s.talk.isOpen);
  assert.deepEqual(s.events.at(-1), ['error', 'disk']);
});

test('an answer that arrives after the player left says nothing', async () => {
  let finish;
  const s = stage();
  const npc = defineNpc({ id: 'info', name: '情報商', kind: 'informant', intel: goods(() => new Promise((r) => { finish = r; })) });
  s.talk.open(npc);
  await s.pick('買情報'); await s.pick('東區地圖');
  const waiting = s.pick('就這個');
  await Promise.resolve();
  s.talk.close('escape');
  s.talk.open(npc);
  const said = s.log.length;
  finish({ ok: true });
  await waiting;
  assert.equal(s.log.length, said);
  assert.equal(s.talk.view.held, false);
});

test('a guard stops orange and red players, in either spelling, and talks to the rest', () => {
  for (const [color, stopped] of [['Green', false], ['Orange', true], ['red', true], [undefined, false]]) {
    const s = stage();
    s.talk.open(defineNpc({ id: 'guard', name: '衛兵', kind: 'guard', standing: standingFromSave(() => ({ cursor_color: color })), greet: '路上小心。', topics: [{ id: 'way', label: '問路', say: '往東。' }] }));
    assert.equal(s.events.some((e) => e[0] === 'wanted'), stopped, String(color));
    assert.deepEqual(s.labels(), stopped ? [] : ['問路']);
  }
  assert.equal(standingFromSave(() => { throw new Error('no save'); })(), 'Green');
});

test('topics branch with to and choices, and can end the talk', async () => {
  const s = stage();
  s.talk.open(defineNpc({
    id: 'a', name: '甲', kind: 'resident',
    topics: [
      { id: 'river', label: '河的事', say: '水退了。', choices: [{ label: '為什麼？', to: 'why', say: '你也聽到了？' }, { label: '告辭', leave: true }] },
      { id: 'why', hidden: true, say: '上游的閘門開了。' },
      { id: 'secret', label: '秘密', when: (ctx) => ctx.trusted },
    ],
  }));
  assert.deepEqual(s.labels(), ['河的事']);
  await s.pick('河的事');
  await s.pick('為什麼？');
  await s.pick('繼續');
  assert.deepEqual(s.now.lines, ['上游的閘門開了。']);
  await s.pick('河的事');
  await s.pick('告辭');
  assert.deepEqual(s.events.at(-1), ['close', 'a', 'done']);
});

test('a panel of the floor opens only after the talk has closed', async () => {
  const s = stage();
  s.talk.open(defineNpc({ id: 'smith', name: '鐵匠', kind: 'smith', forge: { run: () => s.events.push(['panel', s.talk.isOpen]) } }));
  await s.pick('強化武器');
  await new Promise((r) => setTimeout(r));
  assert.deepEqual(s.events.slice(-2), [['close', 'smith', 'service'], ['panel', false]]);
});

test('the Seed shell takes over whom it knows; the rest are told to it as busy', () => {
  const busy = [];
  const s = stage({ shell: { meet: (id) => id === 'known', busy: (on) => busy.push(on) } });
  assert.equal(s.talk.open(defineNpc({ id: 'known', name: '甲', kind: 'resident' })), 'shell');
  assert.equal(s.talk.isOpen, false);
  assert.equal(s.talk.open(defineNpc({ id: 'other', name: '乙', kind: 'resident' })), 'open');
  s.talk.close();
  assert.deepEqual(busy, [true, false]);
});

test('changing the language redraws the page that is open', async () => {
  let lang = 'zh-Hant';
  const s = stage({ locale: () => lang });
  s.talk.open(defineNpc({ id: 'info', name: ['情報商', 'Broker'], kind: 'informant', greet: ['要買什麼？', 'What will it be?'], intel: goods(() => true) }));
  lang = 'en';
  s.talk.refresh();
  assert.deepEqual([s.now.speaker.name, s.now.lines, s.labels()], ['Broker', ['What will it be?'], ['Buy information']]);
});

test('S19 shop: price, stock and payment stay with the shop', async () => {
  let col = 100;
  const bag = {};
  const shop = createShop({ id: 'shop', shelf: { bread: { price: 60, stock: 2 } }, now: () => 0, wallet: { col: () => col, add: (n) => { col += n; } }, inventory: { count: (i) => bag[i] ?? 0, add: (i, n) => { bag[i] = (bag[i] ?? 0) + n; }, remove: (i, n) => { bag[i] -= n; return true; } } });
  const s = stage();
  s.talk.open(defineNpc({ id: 'm', name: '商人', kind: 'merchant', trade: { goods: goodsFromShop(shop, [{ id: 'bread', label: '黑麵包' }]) } }));
  await s.pick('看看貨架'); await s.pick('黑麵包'); await s.pick('就這個');
  assert.deepEqual([col, bag.bread, shop.stock('bread')], [40, 1, 1]);
  await s.pick('黑麵包'); await s.pick('就這個');
  assert.deepEqual([col, bag.bread, s.now.lines[0]], [40, 1, '錢不夠。']);
});

test('S15 quest log: take, work, report, and the reward is paid once', async () => {
  const quests = defineQuests([{ floor: 43, id: 'herbs', title: '採藥', steps: [{ id: 'pick', text: '採三株' }], reward: { col: 50 } }]);
  const log = createQuestLog({ quests, memoryOnly: true });
  const paid = [];
  const npc = defineNpc({ id: 'healer', name: '藥師', kind: 'resident', quests: questsFromLog(log, 43, [{ id: 'herbs', title: '採藥' }], (reward) => paid.push(reward.col)) });
  const s = stage();
  assert.equal(signOf(npc), 'quest');
  s.talk.open(npc);
  await s.pick('採藥'); await s.pick('接下委託');
  assert.equal(log.state(43, 'herbs'), 'active');
  assert.equal(signOf(npc), null);
  await log.advance(43, 'herbs', 'pick');
  assert.equal(signOf(npc), 'ready');
  s.talk.open(npc);
  const report = s.now.answers[0];
  await report.act(); await report.act();
  assert.deepEqual(paid, [50]);
});
