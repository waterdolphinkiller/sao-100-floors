// README 的範例原樣拿來跑：接上假的外殼，看它說出去的、聽進來的都對。文件和 scene-port.js 對不上就會失敗。
// 執行：node --test "docs/shared/seed-port/tests/*.test.mjs"
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const dir = new URL('../', import.meta.url);
const kit = readFileSync(new URL('scene-port.js', dir), 'utf8').replace('export function', 'function');
const doc = readFileSync(new URL('README.md', dir), 'utf8').replace(/\r\n/g, '\n');      // 取出的檔案可能是 CRLF
const [code, early] = [...doc.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]);
const example = code.replace(/^import .*scene-port\.js';\n/m, '');
assert.notEqual(example, code, '範例要從 scene-port.js 拿 connectShell');

const pass = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 2)); };
async function run(search, source = example) {
  let close = null;
  const on = {}, posted = [], did = [], log = (n) => (...a) => { did.push([n, ...a]); };
  const add = (type, fn) => { (on[type] ??= []).push(fn); };
  const window = { parent: { postMessage: (m, to) => posted.push([m, to]) }, addEventListener: add };
  const world = vm.createContext({ window, addEventListener: add, location: { search }, URL, URLSearchParams, document: {},
    stopPlayer: log('stopPlayer'), lookAt: log('lookAt'), lookBack: log('lookBack'), showYourOwnLines: log('own'), whoIsClose: () => close });
  vm.runInContext(`${kit}\n${source}`, world);
  /** 玩家走到誰旁邊（或走開），過了一格。 */
  const walk = (npc) => { close = npc; vm.runInContext('frame()', world); };
  return { on, posted, did, window, world, walk, key: (e) => (on.keydown ?? []).forEach((f) => f({ preventDefault() {}, stopImmediatePropagation() {}, ...e })) };
}

test('不在外殼裡：什麼都不說，按 E 是自己的台詞', async () => {
  const alone = await run('');
  alone.key({ code: 'KeyE' });
  assert.deepEqual([alone.posted, alone.did], [[], []], '旁邊沒有人：按 E 什麼都不做');
  alone.walk('guard'); alone.key({ code: 'KeyE' });
  assert.deepEqual([alone.posted, alone.did], [[], [['own', 'guard']]]);
});

test('在外殼裡：接得上，範例說的和聽的都對', async () => {
  const p = await run('?shell=https%3A%2F%2Fplay.example');
  assert.equal(p.posted.length, 1);
  const [hello, to] = p.posted[0];
  assert.equal(to, 'https://play.example');
  assert.deepEqual([hello.type, [...hello.supports].sort()], ['ready', ['near', 'progress']]);
  const { port1, port2 } = new MessageChannel(), heard = [];
  port1.onmessage = (e) => heard.push(e.data);
  p.on.message.forEach((f) => f({ source: p.window.parent, origin: 'https://play.example', data: { seed: 'shell', type: 'hello', version: 1 }, ports: [port2] }));
  port1.postMessage({ type: 'present', npcs: ['musician', 'guard'] });
  await pass();
  assert.deepEqual(heard.filter((m) => m.type === 'progress').at(-1), { type: 'progress', done: 1 }, '範例最後說到 1');
  const press = async () => { p.key({ code: 'KeyE' }); await pass(); (p.on.keyup ?? []).forEach((f) => f({ code: 'KeyE' })); await pass(); };
  const met = () => heard.filter((m) => m.type === 'meet').map((m) => m.npc);
  await press(); assert.deepEqual(met(), [], '旁邊沒有人');
  p.walk('musician'); p.walk('musician'); await press();
  assert.deepEqual([...new Set(met())], ['musician']);
  assert.equal(heard.filter((m) => m.type === 'near').length, 1, '每一格都說，變了才送');
  heard.length = 0; p.walk(null); await press(); assert.deepEqual(met(), [], '走開之後不會再跟他說話');
  p.walk('guard'); await press(); assert.deepEqual([...new Set(met())], ['guard'], '換了一個人');
  p.did.length = 0;
  port1.postMessage({ type: 'talk', open: true, npc: 'musician', clear: 0.5 });
  port1.postMessage({ type: 'talk', open: false }); await pass();
  assert.deepEqual(p.did, [['stopPlayer'], ['lookAt', 'musician', 0.5], ['lookBack']], '開口先停下來、看向他；結束才轉回去');
  port1.close(); port2.close();
});

test('對話鍵只改一處：換成 F，E 就沒有作用', async () => {
  const other = example.replace("TALK_KEY = 'KeyE'", "TALK_KEY = 'KeyF'");
  assert.notEqual(other, example);
  const p = await run('', other);
  p.walk('guard'); p.key({ code: 'KeyE' }); assert.deepEqual(p.did, []);
  p.key({ code: 'KeyF' }); assert.deepEqual(p.did, [['own', 'guard']]);
  assert.match(other, /talkKey: TALK_KEY/);
});

test('每一個方法文件都有提到，提到的也都真的有', async () => {
  const own = [...kit.slice(kit.lastIndexOf('  return {')).matchAll(/^ {4}(?:get )?(\w+)(?:\(|:)/gm)].map((m) => m[1]).filter((n) => !['present', 'open'].includes(n));
  const told = new Set([...doc.matchAll(/shell\?\.(\w+)\(/g)].map((m) => m[1]));
  assert.deepEqual([...told].sort(), own.sort());
});

test('先接上，再載入場景：載入前聽到的，載入後照做，每一種只做最後一次', async () => {
  const done = [], plain = () => done.map((d) => [...d]);
  let given, built;
  const world = vm.createContext({ Map, done, connectShell: (o) => { given = o; return { progress: (n) => done.push(['progress', n]) }; }, buildScene: (say) => { say(0.5); return new Promise((ok) => { built = ok; }); } });
  const filled = early.replace('talk({ open, npc }) {}', "talk({ open, npc }) { done.push(['talk', open, npc]); }").replace('time(phase) {}', "time(phase) { done.push(['time', phase]); }");
  assert.equal(filled.split('done.push').length, 3, '範例的回呼換了寫法，這裡要跟著改');
  const end = vm.runInContext(`(async () => {${filled}})()`, world);
  given.onTime('noon'); given.onTime('night'); given.onTalk({ open: true, npc: 'guard' });
  assert.deepEqual(plain(), [['progress', 0.495]], '還沒載入：先記著');
  built(); await end;
  assert.deepEqual(plain().slice(1), [['time', 'night'], ['talk', true, 'guard'], ['progress', 1]]);
  given.onTime('noon');
  assert.deepEqual(plain().at(-1), ['time', 'noon'], '載入後當場就做');
});

const ends = [];
afterEach(() => { ends.splice(0).forEach((e) => e.close()); });          // 測試失敗也要關，不然整支會停在那裡
// 接上假的外殼：heard 是外殼聽到的。greet 可以重複呼叫，像外殼重新接上一次
async function join(options) {
  const p = await run('?shell=https%3A%2F%2Fplay.example', `globalThis.shell = connectShell(${options});`);
  const heard = [];
  const greet = async () => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (e) => heard.push(e.data); ends.push(port1, port2);
    p.on.message.forEach((f) => f({ source: p.window.parent, origin: 'https://play.example', data: { seed: 'shell', type: 'hello', version: 1 }, ports: [port2] }));
    await pass();
    return port1;
  };
  return { ...p, shell: p.world.shell, supports: [...p.posted[0][0].supports], heard, greet };
}

test('目標提示與新手教學：寫了才宣告，沒寫的樓層收到通知也沒事', async () => {
  const both = await join('{ steps: true, onGuide: (on) => { (globalThis.guided ??= []).push(on); } }');
  assert.deepEqual(both.supports, ['near', 'guide', 'steps']);
  const outside = await both.greet();
  for (const on of [true, false, 'yes']) outside.postMessage({ type: 'guide', on });
  await pass();
  assert.deepEqual([...both.world.guided], [true, false, false], '只有 true 算開');

  for (const [options, own] of [['{ onGuide() {} }', 'guide'], ['{ steps: true }', 'steps']]) {
    const one = await join(options);
    assert.deepEqual(one.supports, ['near', own], '各自宣告，不靠另一個');
  }

  const neither = await join('{}');
  assert.deepEqual(neither.supports, ['near']);
  (await neither.greet()).postMessage({ type: 'guide', on: true });
  await pass();
});

test('did()：每一次都送出去，不只第一次', async () => {
  const p = await join('{ steps: true }');
  await p.greet();
  for (const what of ['walk', 'walk', 'talk', 'quests']) p.shell.did(what);
  await pass();
  assert.deepEqual(p.heard, ['walk', 'walk', 'talk', 'quests'].map((what) => ({ type: 'did', what })));
});

test('failed()：接上之前就壞了，接上時補送；之後又有進度就不再說壞了', async () => {
  const p = await join('{ progress: true }');
  p.shell.progress(0.3); p.shell.failed();
  await pass();
  assert.deepEqual(p.heard, [], '還沒接上，送不出去');
  await p.greet();
  assert.deepEqual(p.heard, [{ type: 'progress', done: 0.3 }, { type: 'failed' }], '先說到哪裡，再說壞了');
  p.heard.length = 0;
  await p.greet();
  assert.deepEqual(p.heard, [{ type: 'progress', done: 0.3 }, { type: 'failed' }], '沒有新進度：再接上一次，還是壞的');
  p.heard.length = 0;
  p.shell.progress(0.6); await p.greet();
  assert.deepEqual(p.heard, [{ type: 'progress', done: 0.6 }, { type: 'progress', done: 0.6 }], '又動起來了：重新接上時不再補送');
});

test('failed()：一點進度都還沒有就壞了（例如沒有 WebGL），接上時也補送', async () => {
  const p = await join('{ progress: true }');
  p.shell.failed();
  await p.greet();
  assert.deepEqual(p.heard, [{ type: 'failed' }]);
});
