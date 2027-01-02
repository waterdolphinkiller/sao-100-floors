// The Seed 的對話不一定暫停模擬。只跑 main.js 的輸入和出招入口，不建場景。
// AI-assisted；human_reviewed: false
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const main = readFileSync(new URL('./main.js', import.meta.url), 'utf8');
const part = (a, b) => main.slice(main.indexOf(a), main.indexOf(b, main.indexOf(a)));
const events = {}, listen = (key, fn) => { events[key] = fn; };
const seed = { talking: true }, player = { active: true, rig: {} }, P = { hp: 10, cds: {} };
const acts = [], action = (name) => () => acts.push(name);
const ctx = vm.createContext({
  menu: { isOpen: () => false, show: action('skills') }, mountBar: (_, manage) => { events.manage = manage; },
  seed, player, P, SHELL: true, S: {}, view: { mode: 'walk' }, CHOSEN: { dodge: {} },
  addEventListener: listen, renderer: { domElement: { addEventListener: listen, setPointerCapture() {} } },
  $: (id) => ({ addEventListener: (_, fn) => listen(id, fn) }),
  craftOpen: false, bigMap: {}, roomPanel: () => false, talkFirst: () => false, innAct: action('E'),
  startGather: action('gather'), skillDef: () => ({}), readSlot: () => 1,
  document: { querySelector: () => ({ getAttribute() {} }) }
});
vm.runInContext(part('const keys = new Set()', 'const audio =') + part('function startAttack(', 'function updateCombat(') + part('mountBar((id)', 'const skillBar ='), ctx);
const key = (code, repeat = false) => events.keydown({ code, repeat, preventDefault() {} });
const mouse = { button: 0, pointerType: 'mouse', pointerId: 1, clientX: 5, clientY: 5, timeStamp: 1 };
for (const code of ['Space', 'KeyE', 'KeyF', 'Digit1', 'KeyW']) { key(code); key(code, true); }
for (const id of ['npcPrompt', 'npcTalk', 'actPrompt', 'gatherPrompt']) events[id]();
events.manage(null);
ctx.startAttack('basic'); ctx.startAttack(1); ctx.startDodge();
assert.equal(vm.runInContext('keys.size', ctx), 0);
ctx.startAttack = (id) => acts.push(id); ctx.startDodge = action('dodge');
events.pointerdown(mouse); events.mousedown({ ...mouse, button: 2 });
seed.talking = false;
events.pointerup(mouse); events.mouseup({ ...mouse, button: 2 });
assert.deepEqual(acts, [], '說話時按下，說完才放開');
events.pointerdown(mouse); events.pointerup(mouse); key('Space'); key('Digit1'); key('KeyE');
assert.deepEqual(acts, ['basic', 'dodge', 1, 'E']);
