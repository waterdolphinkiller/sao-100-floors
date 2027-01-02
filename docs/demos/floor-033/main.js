// 第 33 層《鏽風荒漠與沉沙廢都》主程式。層主：@isc777。ai_assisted: true，human_reviewed: false。
// 共用模組：Link Start（S01）、主角 Avatar（S03）、天空（S04）、共用存檔（S06）、觸控 HUD（S08）、HP 公式（S16），一律引用不複製。
import { createVfx, createPost } from './vfx.js';
import * as THREE from 'three';
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadSkyData, loadPreset } from '../../shared/sky/sky-render.js';
import { launchLinkStartLogin } from '../../shared/link-start-login.js';
import { createActionBridge } from '../../shared/aincrad-hud/action-bridge.js';
import { createTouchHud } from '../../shared/aincrad-hud/hud.js';
import { openSave } from '../../shared/aincrad-save/save.js';
import { hpMax } from '../../shared/stats/stats-core.js';
import { buildWorld, height } from './world.js';
import { shadowLayer, shadowBody, createPools, stats } from './batch.js';
import { setAniso } from './surface.js';
import { lampLit, firstEnv } from './glow.js';
import { createWasp, createCrawler, createScorpion } from './creatures.js';
import { createTownsfolk, cast } from './townsfolk.js';
import { loadHero, createSheath } from './hero.js';
import { createLife, PEOPLE } from './life.js';
import { createStage } from './stage.js';
import { createReach } from './reach.js';
import { createBeer } from './beer.js';
import { createTargets, createRange, createDuel } from './range.js';
import { createSound } from './sound.js';
import { createLair } from './lair.js';
import { LAIR } from './lairdata.js';
import { createCards, createJournal } from './journal.js';
import { createQuests } from './quests.js';
import { SIDE } from './sidequests.js';
import { breathe, createFps, createPace, loginKeys, progress, software } from './smooth.js';
import { LANG, tr, ZONES, SPAWN, TOWN, ARENA, NPCS, LINES, QUEST, MOBS, MOB_DEF, MOVES, BOSS, inTown, isSafe, inMaze } from './data.js';

const $ = id => document.getElementById(id), L = (zh, en) => (LANG === 'en' ? en : zh), Q = new URLSearchParams(location.search);
const DEV = Q.get('dev') === '1', clamp = THREE.MathUtils.clamp, KEY = 'sao_floor033_save', PREF = 'sao_floor033_prefs';
document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-Hant';
const read = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return { ...d }; } };
const write = (k, v) => { if (!DEV) try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 私密瀏覽：只留在記憶體 */ } };
const prefs = read(PREF, { quality: 'auto', volume: .6, reduce: false, hour: document.documentElement.dataset.hour || 'live' });
const save = DEV ? { step: 0, wasp: 0, crawler: 0, bells: [], antidote: 0, cleared: false } : read(KEY, { step: 0, wasp: 0, crawler: 0, bells: [], antidote: 0, cleared: false });
const persist = () => write(KEY, save);

// ── 渲染 ──
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
const canvas = $('scene'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; shadowLayer(renderer); renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .1, 1400);
const sun = new THREE.DirectionalLight(0xfff0d8, 3), hemi = new THREE.HemisphereLight(0xd8e4f0, 0xb98a5a, 1);
sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 260 });
scene.add(sun, sun.target, hemi); scene.fog = new THREE.FogExp2(0xe0bd8c, .0032);
const TIERS = { high: [1.55, 2048, 'high', 8, 1], medium: [1.25, 2048, 'medium', 4, .8], low: [.85, 1024, 'mobile', 1, .55] }; // 像素密度、陰影、天空、斜看取樣、精細距離
let sky = null, flatEnv = null; const soft = !DEV && software(renderer);
const pace = createPace({ off: () => DEV || !!TIERS[prefs.quality], start: touch ? 'low' : 'medium', soft, apply: () => applyQuality(), rescale: () => density(), lowered: () => toast(L('畫面跑得慢，已自動改用「流暢」畫質。選單裡可以調回來', 'Running slowly, so quality is now set to Fast. You can change it in the menu'), 6) });
const tier = () => (TIERS[prefs.quality] ? prefs.quality : pace.tier), fps = createFps(() => pace.scale);
function density() { renderer.setPixelRatio(Math.min(devicePixelRatio, TIERS[tier()][0]) * pace.scale); resize(); }
function applyQuality() { vfx.setQuality(tier()); world.setQuality(tier()); const [, sh, sq, an, near] = TIERS[tier()]; setAniso(DEV ? +(Q.get('aniso') || 1) : an); stats.lod = near; if (sun.shadow.mapSize.x !== sh) { sun.shadow.mapSize.set(sh, sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } sky?.setQuality(sq); density(); }
let drawn = -1e9; // 上次畫到螢幕的時間；歸零就會馬上重畫
function resize() { drawn = -1e9; renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

// ── 狀態 ──
await progress(.12);
const HP = hpMax(48), sound = createSound(), clock = new AincradClock(), world = buildWorld(scene);
const P = { pos: new THREE.Vector3(SPAWN.x, 0, SPAWN.z), yaw: Math.PI, hp: HP, speed: 0, phase: 0, air: 0, vy: 0, act: 0, busy: '', combo: 0, comboT: 0, inv: 0, parry: 0, dodge: 0, counter: 0, lunge: 0, lungeT: 0, trail: 0, trailCol: 0, step: null, bank: 0, dir: new THREE.Vector3(), poison: 0, crystals: 3, ground: 0, lift: 0, dead: false, combat: 0, sprint: false };
/** 腳下高度：沙地、棧道、台階與酒館樓上；y 是目前站的高度，只踩得上半步以內的面 */
const floorAt = (x, z, y = P.ground) => world.floorAt(x, z, y);
const cam = { yaw: Math.PI, pitch: .2, dist: touch ? 7.2 : 6.2, shake: 0 }; cam.yaw = 0;
const input = { f: 0, b: 0, l: 0, r: 0, charge: 0 };
let running = false, paused = true, talking = null, T = 0, zone = null, lock = null, avatar = null, playerId = 'KIRITO', target = null, ended = false;
let game = null, life = null, reach = null, targets = null, sitting = null, snapCam = false, sheath = null, lair = null, quests = null; const stage = createStage({ L, touch, reduce: () => prefs.reduce });
const mobs = [], npcs = [], fx = [], pools = createPools(scene), cards = createCards();

const toast = (() => { let h; return (s, sec = 2.6) => { const e = $('toast'); e.textContent = s; e.classList.toggle('on', !!s); clearTimeout(h); h = setTimeout(() => e.classList.remove('on'), sec * 1000); }; })();
function label(cls = '') { const e = document.createElement('div'); e.className = cls; $('labels').append(e); return e; }
const proj = new THREE.Vector3();
function place(e, x, y, z, max = 60) { proj.set(x, y, z); const d = proj.distanceTo(camera.position); proj.project(camera); const on = proj.z < 1 && d < max && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1; const show = on ? '' : 'none', at = `translate(${((proj.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - proj.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; if (e.style.display !== show) e.style.display = show; if (on && e._at !== at) e.style.transform = e._at = at; return on; }
function damageText(x, y, z, text, cls = '') { const e = label('dmg ' + cls); e.textContent = text; fx.push({ t: 0, life: .9, step(k) { place(e, x, y + k * 1.3, z); e.style.opacity = 1 - k * k; }, end: () => e.remove() }); }
const vfx = createVfx(scene, { reduce: () => prefs.reduce }), post = createPost(renderer, { warm: [1.05, 1.01, .95], shade: [.97, .98, 1.05], bloom: .42 });
/** 沙塵；n 與 size 沿用舊呼叫的大小感 */
function puff(x, y, z, n = 8, size = .5, color) { vfx.dust(x, Math.max(y, height(x, z)), z, clamp(size * (.8 + n * .045), .2, 2.6), color ?? 0xe2b77c); }
/** 劍技弧光 */
function slashArc(A, combo) { const heavy = !!A.skill; if (A.line) vfx.pierce(P.pos, P.yaw, 0xcfe8f2); else vfx.arc(P.pos, P.yaw, { heavy, combo, steep: A.clip === 'SkillVertical', color: A.gold ? 0xffc65a : null }); for (const a of heavy ? [-.9, 0, .9] : [0]) { const q = P.yaw + a, px = P.pos.x + Math.sin(q) * 2.3, pz = P.pos.z + Math.cos(q) * 2.3; vfx.dust(px, height(px, pz), pz, heavy ? .4 : .22, 0xe2b77c); } }
/** 命中頓幀：整個戰場一起慢下來，不影響判定順序 */
let stopT = 0; const freeze = s => { stopT = Math.max(stopT, s); };
const from3 = (x, z) => { const d = Math.hypot(x - P.pos.x, z - P.pos.z) || 1; return { x: (x - P.pos.x) / d, y: .15, z: (z - P.pos.z) / d }; };
/** 地面預警圈：從外緣向內填滿，填滿時判定 */
function marker(x, z, r, sec, arc = Math.PI * 2, yaw = 0) { const o = vfx.marker(r, arc), u = o.material.uniforms, p = o.geometry.attributes.position, was = [1e9, 0, 0]; let ry = yaw; const drape = (x, z) => { if (Math.hypot(x - was[0], z - was[1]) < .04 && Math.abs(ry - was[2]) < .01) return; was[0] = x; was[1] = z; was[2] = ry; o.position.set(x, 0, z); o.rotation.y = ry; const s = Math.sin(ry), c = Math.cos(ry); for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i); p.setY(i, height(x + a * c + b * s, z - a * s + b * c) + .13); } p.needsUpdate = true; }; drape(x, z); // 逐點貼著地形，坡地上也看得到完整範圍
  const f = { t: 0, life: sec, step(k) { u.uK.value = k; u.uTime.value = T; }, end() { scene.remove(o); o.geometry.dispose(); o.material.dispose(); }, aim(y) { ry = y; drape(o.position.x, o.position.z); }, move: drape }; fx.push(f); return f; }

// ── 對話、任務 ──
const goals = [() => npcs[0].pos, () => nearestMob()?.pos, () => npcs[1].pos, () => world.bells.find(b => !b.rung), () => (Math.hypot(P.pos.x - ARENA.x, P.pos.z - ARENA.z) < ARENA.r ? boss.pos : lair.goal()), () => npcs[0].pos, () => null];
function nearestMob() { const need = k => save[k] < 3; return mobs.filter(m => !m.dead && need(m.kind)).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0]; }
function drawQuest() {
  $('q-title').textContent = L('主線《沉鐘與鏽尾》', 'Main: Bells and Rusttail');
  $('q-text').textContent = save.step === 4 && lair ? lair.quest() : tr(QUEST[save.step]) + (save.step === 1 ? L(`：巨蜂 ${save.wasp}/3、巨蜈 ${save.crawler}/3`, `: wasps ${save.wasp}/3, crawlers ${save.crawler}/3`) : save.step === 3 ? ` ${save.bells.length}/3` : '');
  $('i-crystal').textContent = L('回復結晶 ', 'Crystal ') + P.crystals + (touch ? '' : ' [F]'); $('i-antidote').textContent = L('解毒劑 ', 'Antidote ') + save.antidote + (touch ? '' : ' [G]');
}
function advance(n) { save.step = n; persist(); drawQuest(); toast(L('任務更新：', 'Quest: ') + tr(QUEST[n])); sound.play('ui'); }
function talk(n) {
  let i = 0; const s = save.step;
  if (n.id === 'maren') { i = [0, 1, 2, 3, 4, 5, 5][s]; if (s === 0) advance(1); else if (s === 5) { advance(6); sound.play('win'); } }
  if (n.id === 'eli') { if (s < 2) i = 0; else if (s === 2) { i = 1; save.antidote = 3; advance(3); } else { i = s === 4 ? 3 : 2; save.antidote = Math.max(3, quests?.perk('antidote') || 0); P.crystals = Math.max(3, P.crystals); persist(); drawQuest(); } }
  n.turn = Math.atan2(P.pos.x - n.pos.x, P.pos.z - n.pos.z); say(n, `${tr(n.name)}・${tr(n.role)}`, tr(LINES[n.id][i]), [...(quests?.offers(n.id) || []), ...(n.id === 'maren' && s !== 0 && s !== 5 ? [[L('來一場正午拔刃', 'High noon draw'), () => play(createDuel)]] : [])]);
}
/** 對話框；choices 為 [[按鈕文字, 函式]]，放在「知道了」前面 */
function say(who, name, line, choices = [], ok = L('知道了', 'Got it')) {
  talking = who; stopInput(); $('talk-name').textContent = name; $('talk-line').textContent = line; $('talk-row').querySelectorAll('.pick').forEach(b => b.remove());
  for (const [text, fn] of choices) { const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.textContent = text; b.onclick = () => { hush(); fn(); }; $('talk-ok').before(b); }
  $('talk-ok').className = choices.length ? 'alt' : ''; $('talk-ok').textContent = ok; $('talk').hidden = false; document.body.classList.add('talking'); ($('talk-row').querySelector('.pick') || $('talk-ok')).focus({ preventScroll: true });
}
function hush() { document.body.classList.remove('talking'); talking = null; $('talk').hidden = true; canvas.focus({ preventScroll: true }); }
$('talk-ok').onclick = hush;

// ── 日常活動 ──
const HOUSE = { beer: [[L('朵特', 'Dot'), 271], [L('漢克', 'Hank'), 262], [L('布蘭特', 'Brandt'), 255], [L('賽拉斯', 'Silas'), 240]], range: [[L('瑪倫', 'Maren'), 5000], [L('朵特', 'Dot'), 4180], [L('賽拉斯', 'Silas'), 2900], [L('伊萊', 'Eli'), 2150]] };
/** 酒館黑板與投擲場記分牌 */
function boards() { for (const [id, cell, zh, en, foot] of [['beer', 'chalk', '滿杯大賽', 'Brimfull Contest', L('報名找歐文，仙人掌麥泡不含酒精', 'Ask Owen. No alcohol in it')], ['range', 'score', '飛刃快手賽', 'Quick Hands', L('先看旗，再出手', 'Read the flag first')]]) { const me = save.best?.[id], rows = [...HOUSE[id], ...(me ? [[playerId, me, true]] : [])].sort((a, b) => b[1] - a[1]).slice(0, 5); world.signs.table(cell, L(zh, en), rows, foot); } }
/** 記錄成績並付獎金；同一項比賽每個塔鐘日只付一次 */
function record(id, v, col) {
  const best = save.best ||= {}, paid = save.paid ||= {}, low = id === 'duel', better = v > 0 && (best[id] === undefined || (low ? v < best[id] : v > best[id])), day = clock.time.aincradDay, pay = paid[id] !== day; quests?.emit(id, { v, col }); if (better) best[id] = v; if (pay) { paid[id] = day; purse(col); } persist(); boards();
  return { best: better, top: best[id] || 0, prize: pay ? L(`獎金 ${col} 珂爾`, `Prize: ${col} Col`) : L('今天的獎金領過了，成績照記', 'Prize already paid today. The score still counts') };
}
async function purse(col) { if (DEV) return; try { const store = openSave({ floor: 33 }), st = await store.load(); if (st.status === 'ok' || st.status === 'empty') await store.patch(w => { w.enterFloor(); w.addCol(col); }); store.close(); } catch (e) { console.warn('[floor-033] 獎金未寫入共用存檔', e); } }
/** 支線的報酬與世界旗標寫進共用存檔。有 id 的報酬會在同一次寫入裡記下「發過了」，所以載入時可以放心補發，不會多給 */
async function pay(list) {
  if (DEV) return; try {
    const store = openSave({ floor: 33 }), st = await store.load(), had = st.doc?.floor033_world?.paid || [], due = [list].flat().filter(r => !r.id || !had.includes(r.id));
    if (due.length && (st.status === 'ok' || st.status === 'empty')) {
      const r = await store.patch(w => {
        const own = w.world() || {}, paid = [...own.paid || []], n = paid.length; w.enterFloor();
        for (const { id, col = 0, items = [], flags = [] } of due) { if (id && paid.includes(id)) continue; if (id) paid.push(id); if (col) w.addCol(col); for (const q of items) w.addItem(q.id, q.n, { category: q.category, name_zh: q.zh, name_en: q.en }); for (const f of flags) w.setFlag(f, true); }
        if (paid.length > n) w.setWorld({ ...own, paid });
      }); if (!r.ok) throw new Error(r.reason || r.status);
    } store.close();
  } catch (e) { console.warn('[floor-033] 支線報酬未寫入共用存檔，下次載入會再補', e); }
}
/** 開始一場活動；結束一律走 quit() */
function play(make, ...a) {
  if (game || P.dead || boss.active || P.air > 0 || P.load) return false; standUp(); stopInput(); lock = null; target = null; P.act = P.combat = 0; P.step = null; P.busy = ''; avatar.setForm?.('relaxed', { animate: false }); avatar.setEmote?.(null); const ev = make(HOOK, targets, ...a);
  stage.cut(() => { game = ev; ev.begin(); snapCam = true; }).then(() => { if (game === ev) ev.ready?.(); }); return true;
}
function quit() { const ev = game; if (!ev || ev.closing) return; ev.closing = true; stage.cut(() => { ev.end(); stage.close(); game = null; reach.free(); P.pos.y = P.ground = floorAt(P.pos.x, P.pos.z, P.pos.y); cam.yaw = P.yaw + Math.PI; cam.pitch = .2; snapCam = true; canvas.focus({ preventScroll: true }); }); }
/** 把主角搬到別處：站起來、鏡頭直接跟上 */
function warp(x, z, yaw) { standUp(); stopInput(); lock = target = null; P.air = P.vy = P.act = P.speed = P.lift = 0; P.busy = ''; P.step = null; P.ground = 0; P.pos.set(x, 0, z); P.pos.y = P.ground = floorAt(x, z, 1); P.yaw = yaw; cam.yaw = yaw + Math.PI; cam.pitch = .2; snapCam = true; }
/** 撿到東西：錢進共用存檔，結晶最多帶五顆。回傳一句說明 */
function loot(col, n = 0) { purse(col); const k = Math.min(5, P.crystals + n) - P.crystals; P.crystals += Math.max(0, k); drawQuest(); return L(`獲得 ${col} 珂爾${k > 0 ? `、回復結晶 ${k} 顆` : ''}`, `You gain ${col} Col${k > 0 ? ` and ${k} crystal${k > 1 ? 's' : ''}` : ''}`); }
/** 營地補給；水塔修好之後會多一顆結晶 */
function refill() { P.crystals = Math.max(P.crystals, quests?.perk('water') ? 4 : 3); save.antidote = Math.max(save.antidote, 3, quests?.perk('antidote') || 0); P.hp = HP; P.poison = 0; persist(); drawQuest(); }
const HOOK = { tr, warp, loot, refill, stop: () => stopInput(), say, hush, card: (...a) => cards.push(...a), drawQuest: () => drawQuest(), spawnMob: s => spawnMob(s), removeMob: m => removeMob(m), save, persist, clock, toast, touch, shake(k) { cam.shake = Math.max(cam.shake, k); }, get mobs() { return mobs; }, get npcs() { return npcs; }, boards: () => boards(),
  // ── 支線用 ──
  dev: DEV, pay, label, place, busy: () => !!game || (boss.active && !boss.dead), hold() { paused = true; stopInput(); }, unhold() { paused = false; canvas.focus({ preventScroll: true }); }, emit: (n, d) => quests?.emit(n, d), perk: k => quests?.perk(k), story: () => [$('q-title').textContent, $('q-text').textContent], reveal: (x, z, r) => LAIR.maze.reveal(x, z, r),
  /** 水道地圖上的支線標記 */
  marks: draw => quests?.marks((x, z, k) => { if (k === 'now' || k === 'new' || k === 'back') draw(x, z, PIN[k]); }),
  /** 讓某個人（或某塊告示）開口說話，附選項 */
  speak(id, text, choices, ok) { const n = npcs.find(q => q.id === id), q = n ? null : life.folk[id]; if (n) { if (!n.held) n.turn = Math.atan2(P.pos.x - n.pos.x, P.pos.z - n.pos.z); say(n, `${tr(n.name)}・${tr(n.role)}`, text, choices, ok); } else if (q) { q.tell = 9; say({ pos: q.pos, q }, `${tr(PEOPLE[id].name)}・${tr(PEOPLE[id].role)}`, text, choices, ok); } else { const p = quests.post(id); say({ pos: new THREE.Vector3(p.x, P.pos.y, p.z) }, tr(SIDE.places[id]), text, choices, ok); } },
  /** 這個人（或這匹馬）現在在哪裡；h 為頭上標記的高度 */
  whereIs(id) { const n = npcs.find(q => q.id === id); if (n) return n.held ? null : { x: n.pos.x, y: n.pos.y, z: n.pos.z, h: n.short ? 2.35 : 2.62 }; const h = life?.horses.find(q => q.d.id === id); if (h) return { x: h.pos.x, y: h.pos.y, z: h.pos.z, h: 2.6 }; const q = life?.folk[id]; return q && !q.held ? { x: q.pos.x, y: q.pos.y, z: q.pos.z, h: (q.base === 'sit' ? 1.5 : 2.15) * q.group.scale.y } : null; },
  /** 在另一個區域的目標，改指向通往那裡的門 */
  via(z) { const a = inMaze(0, z), b = inMaze(0, P.pos.z); return a === b ? null : b ? { x: LAIR.camp.x, z: LAIR.camp.mouth } : { x: LAIR.gate.x, z: LAIR.gate.south }; },
  /** 借一個人（或一匹馬）跟著主角走；free() 後回到原來的位置 */
  borrow(id) {
    if (life.horses.some(h => h.d.id === id)) return life.lead(id); const n = npcs.find(q => q.id === id); if (!n) { const q = life.hold(id), s = q.stops[0].p; return { pos: q.pos, g: q.group, p: q, home: { x: s.x, y: s.y, z: s.z, h: 2.15 }, turn(a) { q.yaw = a; }, free: () => life.free(id) }; }
    const home = n.pos.clone(), p = n.person, was = { base: p.base, arms: p.arms, o: p.o, speed: p.speed }; n.held = true; n.solid.off = true; return { pos: n.pos, g: n.g, p, home: { x: home.x, y: home.y, z: home.z, h: 2.62 }, free() { n.held = false; n.solid.off = false; n.pos.copy(home); n.g.position.copy(home); n.g.rotation.y = n.face; Object.assign(p, was); } };
  },
  L, stage, world, scene, P, sound, vfx, after, quit, record, floorAt, get life() { return life; }, get reach() { return reach; }, get avatar() { return avatar; }, get npc() { return npcs[0]; }, cam: camera, player: P, snap() { snapCam = true; }, playerId: () => playerId,
  /** 世界座標換成畫面像素；背後的點回傳 null */
  project(p, dy = 0) { proj.copy(p).y += dy; proj.project(camera); return proj.z < 1 ? [(proj.x + 1) / 2 * innerWidth, (1 - proj.y) / 2 * innerHeight] : null; } };
const PIN = { new: '#ffd24a', back: '#7fd6ea', now: '#7fd6ea' };
/** 頭上的短句 */
let bubble = null; function chat(id) { const r = life.say(id); bubble?.e.remove(); const e = label('say'); e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = r.name; e.lastChild.textContent = r.text; bubble = { e, q: r.q }; sound.play('ui'); }
function greet(t) {
  const more = quests?.offers(t.id) || [];
  if (t.id === 'owen') return say({ q: t.q }, L('歐文・乾井酒館老闆', 'Owen, saloon keeper'), L('今晚的滿杯大賽還缺一個人。倒得滿、滑得準、喝得快，三回合。', 'I am one short for the contest. Fill it, slide it, drink it. Three rounds.'), [...more, [L('參加滿杯大賽', 'Join the contest'), () => play(createBeer)], [L('聊兩句', 'Just talking'), () => chat('owen')]], L('下次吧', 'Next time'));
  if (t.id === 'lulu') return say({ q: t.q }, L('露露・琴師', 'Lulu, pianist'), tr(PEOPLE.lulu.lines[0]), [...more, [L('快的', 'Fast'), () => { sound.tempo = 'fast'; life.folk.lulu.o.beat = 2.8; life.cheer(2); }], [L('慢的', 'Slow'), () => { sound.tempo = 'slow'; life.folk.lulu.o.beat = 1.6; }]], L('都好', 'Either'));
  if (t.id === 'hank' && lair?.chasing()) more.push(...lair.ferry());
  if (!more.length) { chat(t.id); return; } const r = life.say(t.id); t.q.tell = 9; say({ pos: t.q.pos, q: t.q }, `${r.name}・${tr(PEOPLE[t.id].role)}`, r.text, more, L('下次吧', 'Not now'));
}
function yard() { say({}, L('投擲場', 'Throwing range'), L('檯上的刃隨你用。快手賽四十五秒，拔刃三戰兩勝，瑪倫聽見鐘聲就會走過來。', 'Take any blade on the counter. Quick Hands runs forty-five seconds. The draw is best of three; Maren walks over when she hears the bell.'), [[L('飛刃快手賽', 'Quick Hands'), () => play(createRange)], [L('正午拔刃', 'High noon draw'), () => play(createDuel)]], L('先看看', 'Just looking')); }
/** 餵馬：伸手、低頭吃，記住這匹 */
function feed(h) { if (P.act > 0 || P.load) return false; face(h.pos.x + Math.sin(h.yaw) * .9, h.pos.z + Math.cos(h.yaw) * .9); P.act = 1.5; P.busy = 'item'; avatar.playAction('HandoverItem', { duration: 1.5 }); life.pet(h); const first = !(save.horses ||= []).includes(h.d.id); if (first) { save.horses.push(h.d.id); persist(); } after(.55, () => { sound.play('snort'); vfx.chips(h.pos.x + Math.sin(h.yaw) * 1.35, h.pos.y + 1.2, h.pos.z + Math.cos(h.yaw) * 1.35, 7, 0xd8b45c, .35); }); toast(first ? L(`${h.d.name.zh}把穀草吃了，鼻子在你手心蹭了一下。認得 ${save.horses.length}／${life.horses.length} 匹`, `${h.d.name.en} takes the hay and nudges your palm. ${save.horses.length}/${life.horses.length} horses know you`) : L(`${h.d.name.zh}認得你，先湊過來了`, `${h.d.name.en} knows you and leans in first`)); return true; }
/** 坐下：椅子、高腳凳與長椅，一走動就站起來 */
function sit(s) { sitting = s; stopInput(); P.pos.set(s.p.x, s.p.y, s.p.z); P.yaw = s.yaw; P.speed = 0; avatar.setEmote('SitBench', { fadeIn: .25 }); toast(L('坐下歇一會兒，走動就會起身', 'You take a seat. Move to stand up')); return true; }
function standUp() { if (!sitting) return; const s = sitting; sitting = null; avatar.setEmote(null, { fadeIn: .2 }); P.pos.x += Math.sin(s.yaw) * .3; P.pos.z += Math.cos(s.yaw) * .3; }
function interact() {
  if (talking || P.dead || !target) return false; if (target.run) { target.run(); return true; }
  if (target.kind === 'npc') talk(target.o); else if (target.kind === 'folk') greet(target); else if (target.kind === 'horse') return feed(target.h); else if (target.kind === 'range') yard(); else if (target.kind === 'seat') return sit(target.o);
  else { const b = target.o; b.ring(); sound.play('bell'); cam.shake = .25; if (!save.bells.includes(b.id)) { save.bells.push(b.id); persist(); } drawQuest(); if (save.bells.length === 3 && save.step === 3) advance(4); else toast(L(`${b.name.zh}的震動沿著沙地傳向北方`, `The ${b.name.en} shakes the sand to the north`)); }
  return true;
}
/** 附近沒有東西時也要有反應，不然會以為按鍵壞了 */
function reachOut() {
  if (target || talking || P.dead || game) return interact(); const n = npcs.filter(n => !n.held).map(n => [n.pos.distanceTo(P.pos), n]).sort((a, b) => a[0] - b[0])[0];
  toast(n?.[0] < 10 ? L(`再靠近${tr(n[1].name)}一點`, `Step closer to ${tr(n[1].name)}`) : L('這裡沒有可以互動的東西，靠近人或物品會出現 [E]', 'Nothing to use here. [E] appears when you are close to someone or something')); return false;
}
function findTarget() {
  target = null; let best = 3.4; if (!P.dead && !sitting) target = lair?.target() || quests?.target() || null; if (target) best = 0;
  for (const n of npcs) { if (n.held) continue; const d = n.pos.distanceTo(P.pos); if (d < best) { best = d; target = { kind: 'npc', o: n, text: L('和 ', 'Talk to ') + tr(n.name) + L(' 交談', '') }; } }
  for (const b of world.bells) { const d = Math.hypot(b.x - P.pos.x, b.z - P.pos.z); if (d < best + .4 && !b.rung) { if (save.step !== 3) continue; best = d; target = { kind: 'bell', o: b, text: L('敲響', 'Ring the ') + tr(b.name) }; } }
  if (!target && life && !sitting && !P.load) {
    const n = life.near(2.5); if (n?.kind === 'folk') target = { ...n, o: n, text: n.id === 'owen' ? L('找歐文報名', 'Ask Owen') : L('和', 'Talk to ') + tr(PEOPLE[n.id].name) + L('說話', '') }; else if (n) target = { ...n, o: n, text: L('餵', 'Feed ') + tr(n.h.d.name) };
    const R = world.spots.range.stand; if (Math.hypot(R.x - P.pos.x, (R.z - P.pos.z) * .4) < 2) target = { kind: 'range', o: { id: 'range' }, text: L('投擲場', 'Throwing range') };
    if (!target && P.speed < 3) { let d0 = 1; for (const q of world.spots.rest) { const d = Math.hypot(q.p.x - P.pos.x, q.p.z - P.pos.z); if (d < d0 && Math.abs(q.p.y - P.pos.y) < .5 && !Object.values(life.folk).some(f => f.group.visible && Math.hypot(f.pos.x - q.p.x, f.pos.z - q.p.z) < .5)) { d0 = d; target = { kind: 'seat', o: q, text: L('坐下', 'Sit') }; } } }
  }
  if (game) target = null; const on = !!target && !talking; $('prompt').hidden = !on || touch; if (on) $('prompt').textContent = `[E] ${target.text}`;
}

// ── 玩家動作 ──
const face = (x, z) => { P.yaw = Math.atan2(x - P.pos.x, z - P.pos.z); };
const foes = () => [...mobs.filter(m => !m.dead).map(m => ({ x: m.pos.x, z: m.pos.z, y: m.pos.y + 1.4, r: m.def.r, hit: m.hit, m })), ...(boss.active && !boss.under && !boss.dead ? [{ x: boss.pos.x, z: boss.pos.z, y: 3, r: 3.1, hit: boss.hit, m: boss }] : []), ...(lair?.foes() || [])];
function autoAim() { const c = foes().filter(f => !f.prop && (!lock || f.m === lock)).map(f => ({ f, d: Math.hypot(f.x - P.pos.x, f.z - P.pos.z) - f.r })).sort((a, b) => a.d - b.d)[0]; if (c && c.d < 5.5) face(c.f.x, c.f.z); }
function canAct() { return running && !paused && !talking && !game && !sitting && !P.dead && P.act <= 0 && !P.load; }
/** 劍招：四段連斬、疾跑突刺、躍起下劈、彈反後的居合反擊與重劍技。at＝揮出後多久判定，step＝踏進速度 */
const ART = {
  s0: { clip: 'Slash1', dur: .42, at: .16, dmg: 380, reach: 3, arc: 1.15, step: 2.4 }, s1: { clip: 'Slash2', dur: .42, at: .16, dmg: 400, reach: 3, arc: 1.15, step: 2.4 }, s2: { clip: 'SkillSlant', dur: .47, at: .19, dmg: 430, reach: 3.1, arc: 1.2, step: 2.8 }, s3: { clip: 'Slash3', dur: .58, at: .22, dmg: 560, reach: 3.2, arc: 1.3, step: 3.4, big: true },
  dash: { clip: 'SkillThrust', dur: .6, at: .2, dmg: 620, reach: 3.7, arc: .6, step: 10, big: true, line: true }, drop: { clip: 'SkillVertical', dur: .62, at: .2, dmg: 680, reach: 3.1, arc: 1, step: 3, big: true }, counter: { clip: 'IaidoSlash', dur: .56, at: .17, dmg: 860, reach: 3.7, arc: 1.5, step: 7, big: true, gold: true },
  heavy: { clip: 'SkillHorizontal', dur: .95, at: .3, dmg: 1080, reach: 4, arc: 1.7, step: 2, big: true, skill: true },
};
function attack(heavy) {
  if (!canAct()) return false; if (isSafe(P.pos.x, P.pos.z)) { toast(L('圈內不能傷人，也沒東西可砍', 'You are inside the safe zone')); return false; }
  const kind = heavy ? 'heavy' : P.counter > 0 ? 'counter' : P.air > .25 ? 'drop' : P.sprint && P.speed > 6 ? 'dash' : 's', plain = kind === 's';
  autoAim(); if (plain) P.combo = P.comboT > 0 ? (P.combo + 1) % 4 : 0; else P.combo = 3; const A = ART[plain ? 's' + P.combo : kind], dur = A.dur; P.act = dur; P.busy = A.skill ? 'skill' : 'slash'; P.comboT = plain ? dur + .4 : 0; P.combat = 5; P.counter = 0; P.step = null; P.lunge = A.step; P.lungeT = A.at + .04; if (kind === 'drop') P.vy = Math.max(P.vy, 1.5);
  avatar?.setForm('combat', { animate: false }); avatar?.playAction(A.clip, { duration: dur, fadeIn: .05 }); P.trail = A.at + .16; P.trailCol = A.skill ? 0x49b4ff : A.gold ? 0xffd27a : 0xcfe8f2; if (A.skill) after(.05, () => vfx.charge(() => P.pos, P.yaw, 0x6cc6ff));
  sound.play('swing');
  after(A.at, () => { if (P.dead) return; if (kind === 'drop' && P.air > 0) { P.vy = -13; } slashArc(A, plain ? P.combo : 3); let any = false; for (const f of foes()) { const dx = f.x - P.pos.x, dz = f.z - P.pos.z, d = Math.hypot(dx, dz), a = Math.abs(((Math.atan2(dx, dz) - P.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (d - f.r > A.reach || (a > A.arc && d > f.r)) continue; any = true; const crit = Math.random() < .12, dmg = Math.round(A.dmg * (quests?.perk('blade') || 1) * (.92 + Math.random() * .16) * (crit ? 1.5 : 1)); f.hit(dmg, A.skill || crit || kind === 'counter', A.skill); } if (any) { sound.play(A.big ? 'heavy' : 'hit'); cam.shake = Math.max(cam.shake, A.skill ? .22 : A.big ? .15 : .08); avatar?.triggerHitstop(A.big ? .1 : .05); freeze(A.skill ? .085 : A.big ? .065 : .045); } });
  return true;
}
/** 收招前 0.18 秒內的輸入先記著，一能動就出手 */
let buffered = null;
function press(f, a) { if (f(a)) return true; if (running && !paused && !talking && !P.dead && P.act > 0) buffered = { f, a, t: .18 }; return false; }
function parry() { if (!canAct()) return false; P.act = .55; P.busy = 'parry'; P.parry = .34; P.combat = 5; autoAim(); avatar?.setForm('combat', { animate: false }); avatar?.playAction('Parry', { duration: .5, loop: false }); return true; }
function jump() { if (!running || paused || talking || game || sitting || P.dead || P.load || P.air > 0 || P.act > 0 || P.dodge > 0) return false; P.vy = 6.4; P.air = .01; P.step = null; vfx.dust(P.pos.x, P.pos.y, P.pos.z, .3, 0xe2b77c); return true; }
function dodge() { if (!running || paused || talking || game || sitting || P.dead || P.load || P.busy === 'dodge' || (P.act > .2 && P.busy === 'skill')) return false; const m = moveDir(); P.dir.copy(m.lengthSq() ? m : new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw))); const back = !m.lengthSq(), rel = ((Math.atan2(P.dir.x, P.dir.z) - P.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, clip = back || (lock && Math.abs(rel) > 2.3) ? 'DodgeBackstep' : lock && Math.abs(rel) > .8 ? (rel > 0 ? 'DodgeLeft' : 'DodgeRight') : 'DodgeRoll'; if (clip === 'DodgeRoll') P.yaw = Math.atan2(P.dir.x, P.dir.z); P.step = null; P.act = .46; P.busy = 'dodge'; P.dodge = .36; P.inv = .32; avatar?.playAction(clip, { duration: .46, fadeIn: .04 }); puff(P.pos.x, P.pos.y + .1, P.pos.z, 5, .22); return true; }
function crystal() { if (!canAct() || P.crystals < 1 || P.hp >= HP) return false; P.crystals--; P.act = .7; P.busy = 'item'; avatar?.playAction('UseCrystal', { duration: .7 }); after(.45, () => { if (P.dead) return; P.hp = Math.min(HP, P.hp + HP * .5); sound.play('heal'); drawQuest(); }); drawQuest(); return true; }
function antidote() { if (!canAct() || save.antidote < 1 || P.poison <= 0) return false; save.antidote--; persist(); P.act = .7; P.busy = 'item'; avatar?.playAction('DrinkPotion', { duration: .7 }); after(.5, () => { P.poison = 0; sound.play('heal'); }); drawQuest(); return true; }
function toggleLock() { if (lock) { lock = null; return; } const c = foes().filter(f => !f.prop && f.m.see !== false).map(f => ({ f, d: Math.hypot(f.x - P.pos.x, f.z - P.pos.z) })).sort((a, b) => a.d - b.d)[0]; lock = c && c.d < 34 ? c.f.m : null; }
function after(sec, fn) { fx.push({ t: 0, life: sec, step() {}, end: fn }); }
/** 回傳 'parry' | 'dodge' | 'hit' */
function hurt(dmg, { from, canParry = true, poison = 0, jumpable = false, daze = 0 } = {}) {
  if (P.dead || ended) return 'dodge'; if (P.inv > 0 || (jumpable && P.air > .35)) return 'dodge';
  if (canParry && P.parry > 0) { sound.play('parry'); avatar?.playAction('ParryDeflect', { duration: .35 }); P.act = .1; P.inv = .5; P.counter = 1.1; cam.shake = .3; vfx.parry(P.pos.x + Math.sin(P.yaw), P.pos.y + 1.3, P.pos.z + Math.cos(P.yaw)); freeze(.12); damageText(P.pos.x, P.pos.y + 2.2, P.pos.z, L('彈反', 'PARRY'), 'big'); return 'parry'; }
  P.hp -= dmg; P.inv = .55; P.combat = 5; if (poison) P.poison = Math.max(P.poison, poison); sound.play('hurt'); cam.shake = .35; freeze(.05); vfx.hit(P.pos.x, P.pos.y + 1.2, P.pos.z, { dir: from ? from3(2 * P.pos.x - from.pos.x, 2 * P.pos.z - from.pos.z) : null }); $('hurt').style.opacity = .9; damageText(P.pos.x, P.pos.y + 2, P.pos.z, dmg, 'me'); if (from && P.busy !== 'skill') { P.act = daze || .3; P.busy = 'stagger'; P.step = null; avatar?.playAction(daze ? 'KnockdownGetup' : 'HitStagger', { duration: daze || .4 }); }
  if (P.hp <= 0) die(); return 'hit';
}
function die() { P.hp = 0; P.dead = true; lock = null; stopInput(); avatar?.playAction('LowHpKneel', { loop: true }); const q = lair?.refuge; showOver(L('你倒下了', 'You have fallen'), q?.text || L('試玩版會送你回轉移門，任務進度保留，Boss 會重新開始。', 'This demo returns you to the gate. Quest progress is kept; the boss resets.'), q?.ok || L('回到鏽風鎮', 'Return to Rustwind'), () => respawn(q?.at)); }
function respawn(at) { P.dead = false; P.hp = HP; P.poison = 0; P.crystals = 3; warp(...(at || [SPAWN.x, SPAWN.z, Math.PI])); lair?.regroup(); quests?.regroup(); avatar?.setForm('relaxed', { animate: false }); avatar?.playAction('Idle', { duration: .1, loop: false }); boss.reset(); drawQuest(); }
function showOver(h, p, b, fn) { $('over-title').textContent = h; $('over-text').textContent = p; $('over-ok').textContent = b; $('over').hidden = false; $('over-ok').onclick = () => { $('over').hidden = true; fn?.(); canvas.focus({ preventScroll: true }); }; setTimeout(() => $('over-ok').focus({ preventScroll: true }), 60); }

// ── 野怪 ──
/** 把落點推出岩石與牆外 */
function clearOf(x, z, r) { for (let n = 0; n < 6; n++) { let hit = false; for (const s of world.solids) { const k = s.r ?? Math.max(s.hx, s.hz) * 1.3, dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || .01; if (d < k + r) { x = s.x + dx / d * (k + r + .05); z = s.z + dz / d * (k + r + .05); hit = true; } } if (!hit) break; } return [x, z]; }
function spawnMob(s) {
  if (!inMaze(s.x, s.z)) [s.x, s.z] = clearOf(s.x, s.z, .8);
  const base = MOB_DEF[s.kind], def = s.captain ? { ...base, ...base.captain, lv: base.lv + 1 } : s.def ? { ...base, ...s.def } : base, c = s.kind === 'wasp' ? createWasp({ red: s.look === 'red' }) : createCrawler(), e = label(s.captain || s.elite ? 'cap' : ''); e.innerHTML = '<span></span><div class="hpb"><i></i></div>'; e.firstChild.textContent = `${s.tag || tr(def.name)} Lv.${def.lv}`; if (def.size) c.group.scale.multiplyScalar(def.size); scene.add(c.group);
  const m = { kind: s.kind, def, c, e, home: s, summoned: !!s.summoned, pos: new THREE.Vector3(s.x, 0, s.z), yaw: Math.random() * 6, hp: def.hp, state: 'idle', t: Math.random() * 3, clock: Math.random() * 9, tell: 0, strike: 0, dead: false, fall: 0, speed: 0, aggro: false, scale: c.group.scale.x,
    move: null, k: 0, flinch: 0, look: 0, last: '', mark: null, orbit: Math.random() < .5 ? -1 : 1, slide: 0, from: new THREE.Vector3(), aim: new THREE.Vector3(), air: 0, vert: 0,
    hit(d, big) { if (m.dead) return; const q = from3(m.pos.x, m.pos.z), open = m.kind === 'crawler' && m.state === 'tell' && m.move !== 'coil' && m.tell > .25; if (open) d = Math.round(d * 1.5); // 巨蜈立起前半身時腹部外露
      m.hp -= d; m.aggro = true; m.flinch = 1; damageText(m.pos.x, m.pos.y + 2.2, m.pos.z, d, big || open ? 'big' : ''); vfx.hit(m.pos.x - q.x * m.def.r * .6, m.pos.y + (m.kind === 'wasp' ? 1.6 : 1), m.pos.z - q.z * m.def.r * .6, { heavy: big || open, dir: q, blood: 0x8a6a1e }); if (m.state !== 'strike') { m.pos.x += q.x * (big ? .5 : .16); m.pos.z += q.z * (big ? .5 : .16); }
      if (big && m.state === 'tell') stagger(m, .9); if (m.hp <= 0) kill(m); } };
  c.pose(m.clock, {}); pools.adopt(c.group); mobs.push(m); return m;
}
const unmark = m => { if (m.mark) m.mark.t = m.mark.life; m.mark = null; };
function stagger(m, sec) { unmark(m); m.state = 'rest'; m.t = sec; m.flinch = 1; m.queue = null; }
function kill(m) { unmark(m); m.dead = true; m.t = 0; if (lock === m) lock = null; lair?.killed(m); quests?.killed(m); if (save.step === 1) { save[m.kind] = Math.min(3, save[m.kind] + 1); persist(); drawQuest(); if (save.wasp >= 3 && save.crawler >= 3) advance(2); } }
function removeMob(m) { unmark(m); m.off?.(); if (lock === m) lock = null; pools.release(m.c.group); m.c.dispose(); scene.remove(m.c.group); m.e.remove(); mobs.splice(mobs.indexOf(m), 1); }
/** 依距離與方位選招；同一招不連用 */
function pickMove(m, d, off) { const pool = m.def.moves.filter(n => { const q = MOVES[n]; return d >= q.min && d <= q.max && off < 1.2; }); if (!pool.length) return null; const fresh = pool.filter(n => n !== m.last); return (fresh.length ? fresh : pool)[Math.random() * (fresh.length || pool.length) | 0]; }
function startMove(m, name) { const M = MOVES[name]; m.move = m.last = name; m.state = 'tell'; m.t = M.tell; m.k = 0; m.side = Math.random() < .5 ? -1 : 1; m.mark = marker(m.pos.x, m.pos.z, M.r, M.tell, M.leap ? Math.PI * 2 : M.arc, m.yaw); aimMove(m); }
/** 預警期間讓標示跟著瞄準；跳躍技標在落點 */
function aimMove(m) { const M = MOVES[m.move]; if (M.leap) { const dx = P.pos.x - m.pos.x, dz = P.pos.z - m.pos.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, M.max / d); m.aim.set(m.pos.x + dx * k, 0, m.pos.z + dz * k); m.mark?.move(m.aim.x, m.aim.z); } else { m.aim.copy(m.pos); m.mark?.move(m.pos.x, m.pos.z); m.mark?.aim(m.yaw); } }
/** 判定＝地面標示的形狀，加上玩家半徑 */
/** 判定＝地面標示的形狀，加上玩家半徑 */
function impact(m, M) {
  const dx = P.pos.x - m.aim.x, dz = P.pos.z - m.aim.z, d = Math.hypot(dx, dz), a = Math.abs(((Math.atan2(dx, dz) - m.yaw + Math.PI * 5) % (Math.PI * 2)) - Math.PI), sx = Math.sin(m.yaw), cz = Math.cos(m.yaw), x = M.leap ? m.aim.x : m.pos.x + sx * 1.8, z = M.leap ? m.aim.z : m.pos.z + cz * 1.8, y = height(x, z);
  if (M.leap) { vfx.dust(x, y, z, 1.4, 0xe2b77c); vfx.chips(x, y + .1, z, 16, 0x9a7048, 1); vfx.slam(x, y, z, M.r); sound.play('heavy'); if (Math.hypot(P.pos.x - x, P.pos.z - z) < 9) cam.shake = Math.max(cam.shake, .2); }
  if (m.move === 'dive' || m.move === 'sting') vfx.pierce({ x: m.pos.x, y: m.pos.y, z: m.pos.z }, m.yaw, 0xffd9a0); if (m.move === 'dive') vfx.dust(m.pos.x + sx, height(m.pos.x + sx, m.pos.z + cz), m.pos.z + cz, .9, 0xe2b77c, 1.4);
  if (m.move === 'gust') for (let i = 0; i < 9; i++) { const q = m.yaw + (i / 8 - .5) * M.arc * .9, r = 1.6 + (i % 3) * 1.5, ex = m.pos.x + Math.sin(q) * r, ez = m.pos.z + Math.cos(q) * r; vfx.drift(ex, height(ex, ez) + .7, ez, 1.8, 0xe2b77c, { alpha: .5, life: .8, wind: [Math.sin(q) * 11, Math.cos(q) * 11], ground: height(ex, ez) - .1, rise: .4 }); }
  if (m.move === 'bite') { vfx.chips(x + sx, y + .1, z + cz, 14, 0x9a7048, 1); vfx.dust(x + sx * .6, y, z + cz * .6, .8, 0xe2b77c); } if (m.move === 'coil') for (let i = 0; i < 8; i++) { const q = i * .785 + m.clock, ex = m.pos.x + Math.sin(q) * 2.6, ez = m.pos.z + Math.cos(q) * 2.6; vfx.dust(ex, height(ex, ez), ez, .8, 0xe2b77c, 1.3); }
  if (d > M.r + .35 || (!M.leap && M.arc < 6.2 && a > M.arc / 2 + .12 && d > m.def.r + .3)) return;
  const r = hurt(M.dmg, { from: m, poison: M.poison || 0, canParry: M.parry !== false, jumpable: !!M.jump }); if (r === 'parry') { stagger(m, 2); m.hit(420, true); return; }
  if (r === 'hit' && M.push) { let n = 0; const go = () => { if (P.dead || n++ > 9) return; P.pos.x += dx / (d || 1) * M.push / 10; P.pos.z += dz / (d || 1) * M.push / 10; after(.02, go); }; go(); }
}
function updateMob(m, dt) {
  m.clock += dt; m.t -= dt; const { def } = m, dx = P.pos.x - m.pos.x, dz = P.pos.z - m.pos.z, d = Math.hypot(dx, dz), deep = inMaze(0, m.pos.z), far = d > (deep ? 48 : 95); if (deep && !m.dead) lair.watch(m, d, dt); const blind = deep && !m.see;
  m.c.group.visible = !far; if (far && !m.dead) { m.e.style.display = 'none'; return; }
  if (m.dead) { m.fall = Math.min(1, m.fall + dt * 2.2); m.c.pose(m.clock, { dead: m.fall, dt, ground: height }); m.e.style.display = 'none'; if (m.t < -1.8) m.c.group.scale.multiplyScalar(Math.max(0, 1 - dt * 4)); if (m.t < -2.8) { if (m.summoned) { removeMob(m); return; } m.c.group.visible = false; if (!m.home.captain && !m.home.elite && m.t < (deep ? -150 : -38) && d > 30 && !(deep && lair.sees(m))) { m.dead = false; m.fall = 0; m.hp = def.hp; m.aggro = false; m.state = 'idle'; m.move = null; m.tell = m.strike = m.air = m.vert = m.k = 0; m.c.group.scale.setScalar(m.scale); m.pos.set(m.home.x, 0, m.home.z); } } return; }
  const safe = P.dead || game || isSafe(P.pos.x, P.pos.z) || (!m.summoned && (Math.hypot(m.pos.x - m.home.x, m.pos.z - m.home.z) > (m.home.leash || 42) || boss.active)); if (safe) { m.aggro = false; if (m.state === 'tell') stagger(m, .3); } else if ((d < (deep ? 14 : 15) && !blind) || m.summoned) m.aggro = true;
  const sp = def.speed, want = Math.atan2(dx, dz), turn = (a, k) => { m.yaw += (((a - m.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * k); }; let go = 0, slide = 0;
  const rel = ((want - m.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, off = Math.abs(rel), M = m.move && MOVES[m.move]; m.look += ((m.aggro ? clamp(rel, -1, 1) : 0) - m.look) * Math.min(1, dt * 6); m.flinch *= Math.exp(-dt * 7);
  if (m.state === 'idle') { if (m.aggro) { const a = m.t <= 0 && !blind && !(deep && lair.crowded(m)) ? pickMove(m, d, off) : null; if (a) startMove(m, a); else { turn(want, 5); if (d > def.near) go = sp; else slide = m.orbit * sp * (m.kind === 'wasp' ? .55 : .25); } } else { const hx = m.home.x + Math.sin(m.clock * .21) * 7 - m.pos.x, hz = m.home.z + Math.cos(m.clock * .17) * 7 - m.pos.z; if (Math.hypot(hx, hz) > 1) { turn(Math.atan2(hx, hz), 1.8); go = sp * .35; } } }
  else if (m.state === 'tell') { m.tell = 1 - Math.max(0, m.t) / M.tell; if (m.tell < .7) { turn(want, 4.5); aimMove(m); } // 七成後鎖定方向，看懂了就躲得開
    if (m.t <= 0) { m.state = 'strike'; m.t = M.dur; m.did = false; m.mark = null; m.from.copy(m.pos); sound.play('swing'); if (M.leap) vfx.dust(m.pos.x, height(m.pos.x, m.pos.z), m.pos.z, .9, 0xe2b77c); } }
  else if (m.state === 'strike') { const el = M.dur - Math.max(0, m.t), k = m.k = el / M.dur; m.tell *= Math.exp(-dt * 20); m.strike = k < .3 ? 1 - (1 - k / .3) ** 3 : 1 - ((k - .3) / .7) ** 2.2;
    if (M.leap) { const f = Math.min(1, el / M.at); m.air = 4 * f * (1 - f); m.vert = 1 - 2 * f; m.pos.x = m.from.x + (m.aim.x - m.from.x) * f; m.pos.z = m.from.z + (m.aim.z - m.from.z) * f; } else if (el < .34) go = M.dash || 0;
    if (!m.did && el >= M.at) { m.did = true; if (M.leap) m.air = m.vert = 0; impact(m, M); } if (m.t <= 0 && m.state === 'strike') { m.state = 'rest'; m.t = 1.05 + Math.random() * .8; } }
  else { m.tell *= Math.exp(-dt * 9); m.strike *= Math.exp(-dt * 10); m.air = m.vert = 0; if (m.t < .6 && m.aggro) { turn(want, 3.5); if (d < def.near + 1) slide = m.orbit * sp * .4; } if (m.t <= 0) { m.k = 0; m.state = 'idle'; m.t = .25; if (Math.random() < .4) m.orbit *= -1; } }
  const ox = m.pos.x, oz = m.pos.z; m.pos.x += Math.sin(m.yaw) * go * dt; m.pos.z += Math.cos(m.yaw) * go * dt; if (slide) { m.pos.x += Math.cos(m.yaw) * slide * dt; m.pos.z -= Math.sin(m.yaw) * slide * dt; } world.collide(m.pos, def.r * .8); if (inTown(m.pos.x, m.pos.z)) { m.pos.x = ox; m.pos.z = oz; } if (d < def.r + .45 && !P.dead) { m.pos.x -= dx / (d || 1) * dt * 3; m.pos.z -= dz / (d || 1) * dt * 3; }
  m.pos.y = height(m.pos.x, m.pos.z) + m.air * (M?.leap || 0); m.speed += (Math.min(1.6, Math.max(go, Math.abs(slide)) / sp) - m.speed) * Math.min(1, dt * 6); m.slide += (slide / sp - m.slide) * Math.min(1, dt * 5);
  if (m.kind === 'crawler' && m.speed > .5 && d < 40 && Math.random() < dt * 5) vfx.dust(m.pos.x - Math.sin(m.yaw) * 1.6, m.pos.y - m.air * (M?.leap || 0), m.pos.z - Math.cos(m.yaw) * 1.6, .3, 0xe2b77c); if (m.kind === 'wasp' && d < 26 && Math.random() < dt * (2 + m.tell * 14)) vfx.dust(m.pos.x + Math.random() - .5, m.pos.y, m.pos.z + Math.random() - .5, .22 + m.tell * .25, 0xe2b77c);
  m.c.group.position.copy(m.pos); m.c.group.rotation.y = m.yaw; m.c.pose(m.clock, { move: m.move || undefined, tell: m.tell, strike: m.strike, k: m.k, air: m.air, vert: m.vert, flinch: m.flinch, look: m.look, slide: m.slide, speed: m.speed, dt, ground: height }); m.e.lastChild.firstChild.style.width = m.hp / def.hp * 100 + '%'; if (blind) m.e.style.display = 'none'; else place(m.e, m.pos.x, m.pos.y + m.c.height * (def.size || 1) + .5, m.pos.z, 30);
}

// ── 守層 Boss：鏽尾毒蠍 ──
const boss = (() => {
  const c = createScorpion(); scene.add(c.group); c.pose(.016, 0, height); pools.adopt(c.group, { near: 34 }); c.resetFeet(); const s = c.state, home = new THREE.Vector3(ARENA.x, 0, ARENA.z - 8);
  const b = { c, pos: home.clone(), yaw: 0, hp: BOSS.hp, active: false, dead: false, under: false, sink: 0, mode: 'sleep', t: 0, phase: 1, fall: 0, last: '', moving: 0, look: 0, roar: 0, flinch: 0, pitch: 0, foot: 0, aim: new THREE.Vector3(), mark: null };
  const setMode = (m, t = 0) => { b.mode = m; b.t = t; };
  b.hit = (d, big) => { if (b.dead || !b.active) return; const stuck = b.mode === 'stuck'; d = Math.round(d * (stuck ? 1.8 : 1)); b.hp = Math.max(0, b.hp - d); b.flinch = Math.max(b.flinch, b.mode === 'tell' || b.mode === 'strike' ? .12 : big ? .7 : .3); const a = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); damageText(b.pos.x + Math.sin(a) * 2.6, 2.8, b.pos.z + Math.cos(a) * 2.6, d, big || stuck ? 'big' : ''); vfx.hit(b.pos.x + Math.sin(a) * 2.6, 1.7, b.pos.z + Math.cos(a) * 2.6, { heavy: big, dir: { x: -Math.sin(a), y: .15, z: -Math.cos(a) }, blood: 0x4a3a1a, spark: 0xffd9a0 }); bars(); const ph = b.hp / BOSS.hp <= .25 ? 3 : b.hp / BOSS.hp <= .6 ? 2 : 1; if (ph > b.phase) { b.phase = ph; b.queue = ph === 2 ? 'burrow' : 'rage'; world.storm.target = ph === 3 ? 1 : .35; toast(ph === 2 ? L('牠鑽進沙裡了。看隆起的沙線，別站在原地', 'It dives under. Watch the moving mound') : L('沙暴起來了，看尾尖的黃光', 'Sandstorm. Follow the glow of its tail')); bars(); } if (b.hp <= 0) win(); };
  function bars() { const per = BOSS.hp / BOSS.bars; [...$('boss-bars').children].forEach((e, i) => { e.firstChild.style.width = clamp((b.hp - per * i) / per, 0, 1) * 100 + '%'; }); $('boss-phase').textContent = L(`第 ${b.phase} 階段`, `Phase ${b.phase}`); }
  $('boss-bars').innerHTML = '<div><i></i></div>'.repeat(BOSS.bars); $('boss-name').textContent = tr(BOSS.name);
  b.reset = () => { b.mark && (b.mark.t = b.mark.life); b.mark = null; Object.assign(b, { hp: BOSS.hp, active: false, dead: false, under: false, sink: 0, phase: 1, fall: 0, queue: null, yaw: 0 }); setMode('sleep'); b.pos.copy(home); Object.assign(s, { sweep: 0, slam: 0, strike: 0, coil: 0, tailTo: null, mode: '' }); c.resetFeet(); $('boss').hidden = true; world.storm.target = 0; bars(); };
  function win() { freeze(.16); b.dead = true; ended = true; lock = null; b.mark && (b.mark.t = b.mark.life); s.tailTo = null; s.strike = s.coil = 0; world.storm.target = 0; sound.play('win'); cam.shake = .6; save.cleared = true; if (save.step === 4) save.step = 5; persist(); drawQuest(); recordClear();
    after(3.4, () => { $('boss').hidden = true; showOver('Congratulations!!', L(`鏽尾毒蠍倒下，沙暴停了。Last Attack 獎勵：${BOSS.la.zh}。回鏽風鎮向瑪倫回報吧。`, `The Rusttail has fallen. Last Attack bonus: ${BOSS.la.en}. Report back to Maren.`), L('繼續', 'Continue'), () => { ended = false; b.active = false; }); }); }
  const local = (r, a = 0) => [b.pos.x + Math.sin(b.yaw + a) * r, b.pos.z + Math.cos(b.yaw + a) * r];
  const inCircle = (x, z, r) => Math.hypot(P.pos.x - x, P.pos.z - z) < r + .35;
  function choose(d) { const pool = b.phase >= 2 ? ['sweep', 'slam', 'sting', 'sting', 'burrow'] : ['sweep', 'slam', 'sting']; if (b.phase === 3) pool.push('rain', 'rain'); if (d > 9) pool.push('sting', 'sting'); if (b.queue) { const q = b.queue; b.queue = null; return q === 'burrow' ? 'burrow' : 'rain'; } let a; do a = pool[Math.floor(Math.random() * pool.length)]; while (a === b.last && Math.random() < .75); return a; }
  function begin(a) { const k = b.phase === 3 ? .82 : 1; b.last = a; s.mode = a; s.coil = 0; s.clawSide = Math.random() < .5 ? -1 : 1; if (a === 'sweep') { b.mark = marker(b.pos.x, b.pos.z, 8.6, .95 * k, 2.3, b.yaw); setMode('tell', .95 * k); } if (a === 'slam') { b.aim.set(...((q) => [q[0], 0, q[1]])(local(6.3, s.clawSide * .12))); b.mark = marker(b.aim.x, b.aim.z, 3.3, 1 * k); setMode('tell', 1 * k); } if (a === 'sting') { b.aim.copy(P.pos); b.mark = marker(b.aim.x, b.aim.z, 2.1, 1.2 * k); setMode('tell', 1.2 * k); } if (a === 'rain') { setMode('tell', .7); } if (a === 'burrow') { setMode('dive', 1.1); sound.play('rumble'); cam.shake = .3; } b.dur = b.t; }
  function strike() { const a = s.mode; setMode('strike', a === 'sweep' ? .38 : .26); b.dur = b.t; sound.play('swing');
    if (a === 'sweep') { for (let i = 0; i < 9; i++) after(i * .028, () => { if (b.dead) return; const [x, z] = local(6.4 + Math.random() * 1.6, s.clawSide * (i / 8 - .5) * 2.2); vfx.dust(x, .1, z, .75); }); const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z, off = Math.abs(((Math.atan2(dx, dz) - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (Math.hypot(dx, dz) < 8.8 && off < 1.2 && hurt(1050, { from: b }) === 'parry') { setMode('stuck', 1.4); } }
    if (a === 'slam') after(.12, () => { if (b.dead || !b.active) return; vfx.dust(b.aim.x, .1, b.aim.z, 1.7); vfx.slam(b.aim.x, height(b.aim.x, b.aim.z), b.aim.z, 5); vfx.chips(b.aim.x, .3, b.aim.z, 24, 0x9a7048, 1.4); freeze(.05); sound.play('heavy'); cam.shake = .4; if (inCircle(b.aim.x, b.aim.z, 3.3)) hurt(1400, { from: b, canParry: false }); });
    if (a === 'sting') { s.tailTo = b.aim.clone(); s.tailTo.y = height(b.aim.x, b.aim.z); after(.13, () => { if (b.dead || !b.active) return; vfx.dust(b.aim.x, .1, b.aim.z, 1.1, 0xe2b77c, 1.6); vfx.chips(b.aim.x, .3, b.aim.z, 22, 0x9a7048, 1.2); vfx.slam(b.aim.x, height(b.aim.x, b.aim.z), b.aim.z, 3); sound.play('heavy'); cam.shake = .3; let r = 'dodge'; if (inCircle(b.aim.x, b.aim.z, 2)) r = hurt(1500, { from: b, poison: 12 }); setMode('stuck', r === 'parry' ? 4.2 : r === 'hit' ? .7 : 2.2); if (r !== 'hit') toast(r === 'parry' ? L('尾巴卡死了，全力輸出', 'The tail is jammed. Go all in') : L('尾巴扎進地裡了，趁現在', 'Its tail is stuck. Now')); }); }
    if (a === 'rain') { for (let i = 0; i < 5; i++) after(i * .22, () => { if (b.dead || !b.active) return; const l = i ? 2 + Math.random() * 4 : 0, q = Math.random() * 6.28, x = P.pos.x + Math.cos(q) * l, z = P.pos.z + Math.sin(q) * l; marker(x, z, 2, .95); after(.95, () => { if (b.dead || !b.active) return; venom(x, z); if (inCircle(x, z, 2)) hurt(620, { canParry: false, poison: 8 }); }); }); } }
  b.update = (dt, t) => {
    const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z, d = Math.hypot(dx, dz), near = Math.hypot(P.pos.x - ARENA.x, P.pos.z - ARENA.z); c.group.visible = near < 150 && (!save.cleared || b.active || b.dead);
    if (!c.group.visible) return; const want = Math.atan2(dx, dz), turn = k => { const o = ((want - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; b.yaw += clamp(o, -k * dt, k * dt); return Math.abs(o); }; let go = 0;
    if (!b.active && !b.dead && b.mode === 'sleep') { b.sink = 1; if (near < 26 && save.step >= 4 && !save.cleared && !P.dead) { b.active = true; lock = b; $('boss').hidden = false; bars(); setMode('rise', 2); sound.play('rumble'); cam.shake = .7; for (let i = 0; i < 4; i++) after(i * .25, () => puff(b.pos.x + (Math.random() - .5) * 5, .3, b.pos.z + (Math.random() - .5) * 5, 12, 1.1)); } }
    b.t -= dt; const k = 1 - Math.max(0, b.t) / (b.dur || 1);
    if (b.dead) { b.fall = Math.min(1, b.fall + dt * .8); }
    else if (b.active) switch (b.mode) {
      case 'rise': b.sink = Math.max(0, b.t / 2); turn(1.5); if (b.t <= 0) setMode('walk', .4); break;
      case 'walk': { const off = turn(b.phase === 3 ? 2.1 : 1.6); if (d > 7.2 && off < 1) go = b.phase === 3 ? 6.2 : 4.6; if (b.t <= 0 && off < .5 && (d < 9.5 || b.t < -2.2)) begin(choose(d)); break; }
      case 'tell': s.coil = Math.min(1, k * 1.5); if (s.mode === 'sting' && k < .68) { turn(1.8); b.aim.copy(P.pos); const ad = Math.hypot(b.aim.x - b.pos.x, b.aim.z - b.pos.z), m = clamp(ad, 3.4, 12.5) / (ad || 1); b.aim.set(b.pos.x + (b.aim.x - b.pos.x) * m, 0, b.pos.z + (b.aim.z - b.pos.z) * m); b.mark?.move(b.aim.x, b.aim.z); } if (b.t <= 0) strike(); break;
      case 'strike': s.coil *= .8; if (s.mode === 'sweep') s.sweep = Math.min(1, k * 1.2); if (s.mode === 'slam') s.slam = Math.min(1, k * 1.6); if (s.mode === 'sting') s.strike = Math.min(1, k * 2.4); if (b.t <= 0 && s.mode !== 'sting') setMode('rest', s.mode === 'rain' ? 1.6 : 1.15); break;
      case 'stuck': s.coil = 0; if (s.mode === 'sting') s.strike = 1; else s.sweep *= .9; if (b.t <= 0) setMode('rest', .5); break;
      case 'rest': s.sweep *= .86; s.slam *= .86; s.strike *= .84; s.coil *= .8; if (s.strike < .05) s.tailTo = null; if (b.t <= 0) { s.sweep = s.slam = s.strike = 0; s.tailTo = null; s.mode = ''; setMode('walk', b.phase === 3 ? .25 : .6); } break;
      case 'dive': b.sink = k; b.under = k > .5; if (Math.random() < dt * 9) puff(b.pos.x + (Math.random() - .5) * 5, .2, b.pos.z + (Math.random() - .5) * 5, 8, 1); if (b.t <= 0) { setMode('tunnel', 2.8); b.dur = 2.8; } break;
      case 'tunnel': b.sink = 1; turn(6); if (d > .6) { b.pos.x += dx / d * 7.4 * dt; b.pos.z += dz / d * 7.4 * dt; } if (Math.random() < dt * 9) { puff(b.pos.x, .1, b.pos.z, 7, .85); vfx.chips(b.pos.x, .3, b.pos.z, 8, 0xa87c50, 1); } cam.shake = Math.max(cam.shake, .07); if (b.t <= 0) { b.mark = marker(b.pos.x, b.pos.z, 5, .95); setMode('burst', .95); b.dur = .95; sound.play('rumble'); } break;
      case 'burst': if (b.t <= 0) { b.under = false; if (inCircle(b.pos.x, b.pos.z, 5)) hurt(1700, { from: b, canParry: false }); vfx.dust(b.pos.x, .2, b.pos.z, 3.2, 0xe2b77c, 2.2); for (let i = 0; i < 6; i++) vfx.dust(b.pos.x + Math.sin(i * 1.05) * 3.6, .1, b.pos.z + Math.cos(i * 1.05) * 3.6, 1.3, 0xc99a5e, 1.3); vfx.chips(b.pos.x, .5, b.pos.z, 60, 0x8a6442, 2.2); vfx.slam(b.pos.x, height(b.pos.x, b.pos.z), b.pos.z, 8); freeze(.05); sound.play('heavy'); cam.shake = .8; c.resetFeet(); setMode('emerge', .5); b.dur = .5; } break;
      case 'emerge': b.sink = Math.max(0, 1 - k * 1.3); if (b.t <= 0) { b.sink = 0; s.mode = ''; setMode('rest', 1.5); } break;
    }
    b.pos.x += Math.sin(b.yaw) * go * dt; b.pos.z += Math.cos(b.yaw) * go * dt; const ax = b.pos.x - ARENA.x, az = b.pos.z - ARENA.z, ad = Math.hypot(ax, az), lim = ARENA.r - 7; if (ad > lim) { b.pos.x = ARENA.x + ax / ad * lim; b.pos.z = ARENA.z + az / ad * lim; }
    b.flinch *= Math.exp(-dt * 8); b.moving += (go - b.moving) * Math.min(1, dt * 6); b.look += ((b.active && !b.dead && b.mode !== 'stuck' ? clamp(((want - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -.9, .9) : 0) - b.look) * Math.min(1, dt * 4);
    { const loud = !b.dead && b.active && ((b.mode === 'rise' && b.t < 1.3 && b.t > .15) || (b.mode === 'tell' && s.mode === 'rain')); b.roar += ((loud ? 1 : 0) - b.roar) * Math.min(1, dt * 7); const up = b.mode === 'emerge' ? Math.max(0, 1 - k * 1.4) : b.mode === 'dive' ? -Math.sin(Math.min(1, k * 1.3) * Math.PI) * .6 : 0; b.pitch += (up - b.pitch) * Math.min(1, dt * 10); }
    if (b.active && !b.dead && !b.under && b.moving > 1) { b.foot += b.moving * dt / 2.1; if (b.foot >= 1) { b.foot = 0; const l = c.feet[Math.random() * 8 | 0]; if (l.foot) vfx.dust(l.foot.x, height(l.foot.x, l.foot.z), l.foot.z, .55); if (d < 15) cam.shake = Math.max(cam.shake, .05); } } // 腳步揚沙
    if ((b.mode === 'rise' || b.mode === 'emerge') && !b.dead && b.sink < .75 && Math.random() < dt * 26) { const q = Math.random() * 6.28, r = 1 + Math.random() * 2.4, x = b.pos.x + Math.sin(q) * r, z = b.pos.z + Math.cos(q) * r; vfx.chips(x, height(x, z) + 1.5 + Math.random() * 2, z, 5, 0xd9ae74, .5); } // 沙子從甲殼上瀉下
    c.group.position.set(b.pos.x, height(b.pos.x, b.pos.z) - b.sink * 9.6, b.pos.z); c.group.rotation.y = b.yaw;
    c.pose(dt, t, height, { dead: b.fall, sink: b.sink, moving: b.moving, look: b.look, roar: b.roar, flinch: b.flinch, pitch: b.pitch, stuck: b.mode === 'stuck' && s.mode === 'sting' ? 1 : 0 });
    if (!b.dead && b.active && !b.under && b.sink < .3) { const m = 2.5; const ex = P.pos.x - b.pos.x, ez = P.pos.z - b.pos.z, e = Math.hypot(ex, ez); if (e < m && e > .01) { P.pos.x = b.pos.x + ex / e * m; P.pos.z = b.pos.z + ez / e * m; } }
    if (b.active && !b.dead && (P.dead ? false : near > ARENA.r + 9)) { b.reset(); toast(L('你離開鬥場，毒蠍鑽回沙裡', 'You left the arena. The scorpion sinks back into the sand')); }
  };
  b.bars = bars; bars(); return b;
})();

// 正常擊破才寫入共用存檔；?dev=1 或存檔狀態不明時只留在本層。
async function recordClear() {
  if (DEV) return;
  try { const store = openSave({ floor: 33 }), st = await store.load(); if (st.status === 'ok' || st.status === 'empty') await store.patch(w => { w.enterFloor(); w.setFlag('flag_f033_rusttail_defeated', true); w.clearBoss(); w.addLastAttackBonus(BOSS.la.id); if (!w.count(BOSS.la.id)) w.addItem(BOSS.la.id, 1, { category: 'material', name_zh: BOSS.la.zh, name_en: BOSS.la.en }); }); store.close(); } catch (e) { console.warn('[floor-033] 共用存檔未寫入', e); }
}

// ── 輸入 ──
function moveDir() { const x = input.r - input.l, z = input.b - input.f, v = new THREE.Vector3(); if (!x && !z) return v; const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); return v.set(x * c + z * s, 0, -x * s + z * c).normalize(); }
function stopInput() { input.f = input.b = input.l = input.r = 0; input.charge = 0; P.sprint = false; }
const typing = e => e.isComposing || e.target.closest?.('input,select,textarea,[contenteditable]');
const DIR = { KeyW: 'f', KeyS: 'b', KeyA: 'l', KeyD: 'r' };
addEventListener('keydown', e => {
  if (!running || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') { if ($('menu').open || journal.open) return; e.preventDefault(); openMenu(); return; }
  if (paused || talking) return; if ((e.code === 'KeyJ' || e.code === 'KeyM') && !game && !P.dead) { e.preventDefault(); journal.show(e.code === 'KeyM' ? 'intel' : undefined); return; } if (e.target.closest?.('button') && ['Space', 'Enter', 'Tab'].includes(e.code)) return;
  if (DIR[e.code]) { input[DIR[e.code]] = 1; e.preventDefault(); return; }
  if (e.code === 'ShiftLeft') { P.sprint = true; return; } if (e.repeat) return;
  const f = { Space: dodge, KeyE: reachOut, KeyF: crystal, KeyG: antidote, KeyC: jump, Tab: toggleLock }[e.code]; if (f) { e.preventDefault(); press(f); }
});
addEventListener('keyup', e => { if (DIR[e.code]) input[DIR[e.code]] = 0; if (e.code === 'ShiftLeft') P.sprint = false; });
addEventListener('blur', stopInput); document.addEventListener('visibilitychange', () => document.hidden && stopInput());
let drag = null; const look = (dx, dy) => { cam.yaw -= dx * .0052; cam.pitch = clamp(cam.pitch + dy * .0036, -.25, 1.1); };
canvas.addEventListener('contextmenu', e => e.preventDefault());
if (!touch) {
  canvas.addEventListener('pointerdown', e => { canvas.focus({ preventScroll: true }); if (e.button === 2) { press(parry); return; } if (e.button) return; drag = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() }; input.charge = 1; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag || paused) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.hypot(dx, dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.moved > 7) { input.charge = 0; look(dx, dy); } });
  canvas.addEventListener('pointerup', e => { if (!drag || e.button) return; const d = drag; drag = null; input.charge = 0; if (d.moved <= 7) press(attack, performance.now() - d.t > 380); }); canvas.addEventListener('pointercancel', () => { drag = null; input.charge = 0; });
  canvas.addEventListener('wheel', e => { cam.dist = clamp(cam.dist + e.deltaY * .006, 3.2, 13); e.preventDefault(); }, { passive: false });
}
let hud = null;
function mountTouch() {
  if (!touch) return; const mv = { 'move.forward': 'f', 'move.back': 'b', 'move.left': 'l', 'move.right': 'r' }, ok = v => (v ? 'accepted' : 'rejected');
  const bridge = createActionBridge({ dispatch(e) {
    if (e.id === 'ui.back') { openMenu(); return 'accepted'; } if (mv[e.id]) { if (e.phase === 'start' && (paused || talking)) return 'rejected'; input[mv[e.id]] = e.phase === 'start' ? 1 : 0; return 'accepted'; }
    if (paused || talking) return 'rejected'; if (e.id === 'camera.look') { look(e.dx * 1.3, e.dy * 1.3); return 'accepted'; } if (e.id === 'world.interact') return ok(interact());
    if (e.id === 'move.jump') return e.phase === 'start' ? ok(jump()) : 'accepted'; if (e.id === 'move.sprint') { if (e.phase === 'tap') return ok(dodge()); P.sprint = e.phase === 'hold'; return 'accepted'; } if (e.id === 'combat.attack') return ok(attack(false)); if (e.id === 'combat.skill') return ok(attack(true)); if (e.id === 'combat.burst') return ok(parry());
    if (e.id === 'item.crystal') return ok(crystal()); if (e.id === 'item.antidote') return ok(antidote()); return 'unsupported'; }, reset: stopInput });
  hud = createTouchHud({ bridge }); hud.setSkills([{ id: 'horizontal', label: ['劍技', 'Skill'] }, { id: 'parry', label: ['彈反', 'Parry'] }]); hud.setWheel([{ dir: 'up', id: 'item.crystal', label: ['結晶', 'Crystal'] }, { dir: 'right', id: 'item.antidote', label: ['解毒', 'Antidote'] }]);
}

// ── 日誌 ──
const journal = createJournal({ L, onOpen() { paused = true; stopInput(); }, onClose() { paused = false; canvas.focus({ preventScroll: true }); }, pages: [{ id: 'quests', name: L('任務', 'Quests'), draw: (root, again) => quests.panel(root, again) }, { id: 'intel', name: L('情報', 'Intel'), draw: root => lair.panel(root) }] });
{ const b = document.createElement('button'); b.id = 'journal-btn'; b.type = 'button'; b.textContent = L('日誌', 'Journal') + (touch ? '' : ' [J]'); b.onclick = () => { if (running && !paused && !talking && !game && !P.dead) journal.show(); }; $('quest').append(b); }

// ── 選單 ──
$('menu-btn').textContent = L('選單', 'Menu'); $('menu-btn').onclick = () => openMenu();
function applyHour() { if (prefs.hour === 'live') clock.sync(); else clock.setHours(+prefs.hour); }
function openMenu() {
  if ($('menu').open) return; paused = true; stopInput(); const m = $('menu'), opt = (v, l, c) => `<option value="${v}" ${String(c) === v ? 'selected' : ''}>${l}</option>`;
  m.innerHTML = `<h2>${L('選單', 'Menu')}</h2>
<label>${L('畫質', 'Quality')}<select data-k="quality">${opt('auto', L(`自動（目前：${{ medium: '均衡', low: '流暢' }[pace.tier]}）`, `Auto (now ${{ medium: 'Balanced', low: 'Fast' }[pace.tier]})`), prefs.quality)}${opt('high', L('精細', 'High'), prefs.quality)}${opt('medium', L('均衡', 'Balanced'), prefs.quality)}${opt('low', L('流暢', 'Fast'), prefs.quality)}</select></label>
<label>${L('音量', 'Volume')}<input data-k="volume" type="range" min="0" max="1" step=".05" value="${prefs.volume}"></label>
<label>${L('塔鐘', 'Tower clock')}<select data-k="hour">${opt('live', L('與現實同步', 'Real time (JST)'), prefs.hour)}${opt('9.5', L('上午', 'Morning'), prefs.hour)}${opt('12.5', L('正午', 'Noon'), prefs.hour)}${opt('16', L('傍晚', 'Dusk'), prefs.hour)}${opt('21', L('夜晚', 'Night'), prefs.hour)}</select></label>
<label>${L('減少閃爍與鏡頭震動', 'Reduce flicker and camera shake')}<input data-k="reduce" type="checkbox" ${prefs.reduce ? 'checked' : ''}></label>
<label>${L('顯示幀率', 'Show frame rate')}<input data-k="fps" type="checkbox" ${fps.on ? 'checked' : ''}></label>
<dl>${(touch ? [[L('左側拖曳', 'Left side'), L('移動', 'Move')], [L('右側拖曳', 'Right side'), L('視角', 'Look')], [L('輪盤', 'Wheel'), L('上：回復結晶，右：解毒劑', 'Up: crystal, right: antidote')]] : [['WASD／Shift', L('移動／疾跑', 'Move / sprint')], [L('滑鼠拖曳／滾輪', 'Drag / wheel'), L('視角／遠近', 'Look / zoom')], [L('左鍵', 'Left click'), L('四段連斬，按住 0.4 秒放開是劍技。疾跑中突刺，跳起後下劈，彈反後反擊', 'Four-hit combo. Hold 0.4 s and release for a sword skill. Sprint, jump or parry first for other strikes')], [L('右鍵', 'Right click'), L('彈反', 'Parry')], ['Space／C', L('閃避／跳躍', 'Dodge / jump')], ['Tab', L('鎖定', 'Lock on')], ['E／F／G', L('互動／回復結晶／解毒劑', 'Interact / crystal / antidote')], ['J／M', L('任務日誌／情報與地圖', 'Quest journal / intel and map')]]).map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>
<h3>${L('鎮上能玩的', 'Around town')}</h3><dl>${[[L('滿杯大賽', 'Brimfull Contest'), L('乾井酒館，找歐文報名', 'Dry Well Saloon, ask Owen')], [L('飛刃快手賽', 'Quick Hands'), L('街尾投擲場，或找朵特', 'The throwing range, or ask Dot')], [L('正午拔刃', 'High Noon Draw'), L('投擲場，或直接找瑪倫', 'The range, or ask Maren')]].map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>
<div class="row"><button data-a="close" type="button">${L('繼續遊玩', 'Resume')}</button><button data-a="gate" type="button">${L('回轉移門', 'Return to gate')}</button><button data-a="reset" type="button">${L('重來本層', 'Restart floor')}</button><a href="../../">${L('觀測塔首頁', 'Tower home')}</a></div>`;
  m.showModal();
}
$('menu').addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; drawn = -1e9; prefs[k] = e.target.type === 'checkbox' ? e.target.checked : k === 'volume' ? +e.target.value : e.target.value; write(PREF, prefs); if (k === 'quality') applyQuality(); if (k === 'fps') fps.set(prefs.fps); if (k === 'volume') sound.setVolume(prefs.volume); if (k === 'hour') { applyHour(); life?.arrange(true); } if (k === 'reduce') sky?.setReduceFlicker(prefs.reduce ? true : 'auto'); });
$('menu').addEventListener('click', e => { const a = e.target.dataset.a; if (!a) return; if (a === 'gate') { respawn(); lair.follow(); } if (a === 'reset') { if (e.target.dataset.sure !== '1') { e.target.dataset.sure = '1'; e.target.textContent = L('再按一次，清除本層任務', 'Press again to clear this floor'); return; } Object.assign(save, { step: 0, wasp: 0, crawler: 0, bells: [], antidote: 0, cleared: false, hunt: null, side: null }); lair.sync(); quests.clear(false); persist(); cards.clear(); world.bells.forEach(b => b.reset()); world.door.k = 0; respawn(); } $('menu').close(); });
$('menu').addEventListener('close', () => { paused = false; canvas.focus({ preventScroll: true }); });

// ── 小地圖 ──
const mapBase = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), k = 512 / 560, X = v => (v + 280) * k; g.fillStyle = '#d9b27a'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#c69a66'; g.fillRect(X(-92), X(-172), 184 * k, 112 * k); g.fillStyle = '#eeddb8'; g.beginPath(); g.ellipse(X(TOWN.x), X(TOWN.z), TOWN.rx * k, TOWN.rz * k, 0, 0, 7); g.fill(); g.strokeStyle = '#7d4a2c'; g.lineWidth = 4; g.beginPath(); g.arc(X(ARENA.x), X(ARENA.z), ARENA.r * k, 0, 7); g.stroke(); g.fillStyle = '#8a5a3a'; for (const s of world.solids) { g.beginPath(); if (s.skip) continue; if (s.r) { if (s.r > 1.5) g.arc(X(s.x), X(s.z), s.r * k, 0, 7); } else g.rect(X(s.x - s.hx), X(s.z - s.hz), s.hx * 2 * k, s.hz * 2 * k); g.fill(); } return c; })();
let mapT = 0; const SPOTS = [[-19, 104, L('杯', 'M')], [-13, 40, L('靶', 'T')]]; // 小地圖上標出能玩活動的地方
function drawMap(dt) { if ((mapT -= dt) > 0) return; mapT = .1; const c = $('map'), g = c.getContext('2d'), W = c.width; if (lair.inside) { lair.plot(g, W, 3, T); return; } const k = 512 / 560, z = 2.3, z0 = z; g.save(); g.clearRect(0, 0, W, W); g.fillStyle = '#c39a68'; g.fillRect(0, 0, W, W); g.translate(W / 2, W / 2); g.scale(z, z); g.drawImage(mapBase, -(P.pos.x + 280) * k, -(P.pos.z + 280) * k); const dot = (x, y, col, r, clampR) => { let dx = (x - P.pos.x) * k, dy = (y - P.pos.z) * k; const d = Math.hypot(dx, dy), m = W / 2 / z - 5; if (d > m) { if (!clampR) return; dx *= m / d; dy *= m / d; } g.fillStyle = col; g.beginPath(); g.arc(dx, dy, r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = .8; g.stroke(); };
  const wide = quests?.perk('map'); for (const m of mobs) if (!m.dead) dot(m.pos.x, m.pos.z, '#c0301c', 2, wide && m.pos.distanceTo(P.pos) < 95); for (const n of npcs) dot(n.pos.x, n.pos.z, '#2f7a55', 2.2); for (const [x, z, t] of SPOTS) { const dx = (x - P.pos.x) * k, dy = (z - P.pos.z) * k; if (Math.hypot(dx, dy) > W / 2 / z0 - 5) continue; g.fillStyle = '#5a2a1c'; g.beginPath(); g.arc(dx, dy, 4.6, 0, 7); g.fill(); g.fillStyle = '#f3ebda'; g.font = '700 6px "Noto Sans TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, dx, dy + .3); } quests?.marks((x, z, k) => dot(x, z, k === 'also' ? '#e6dcc4' : PIN[k], k === 'now' ? 3.2 : k === 'also' ? 1.8 : 2.8, k === 'now')); const q = goals[save.step]?.(); if (q) dot(q.x, q.z, '#ffce3a', 3.6, true); g.rotate(-P.yaw + Math.PI); g.fillStyle = '#1d5f9c'; g.beginPath(); g.moveTo(0, -5.5); g.lineTo(3.8, 4.5); g.lineTo(-3.8, 4.5); g.fill(); g.restore(); }

// ── 主迴圈 ──
const smooth01 = k => (k = clamp(k, 0, 1)) * k * (3 - 2 * k), v = new THREE.Vector3(), look3 = new THREE.Vector3(); let bannerT = 0, night = 0, indoor = 0; const WARM = [new THREE.Color(0xffdcae), new THREE.Color(0x8a5a34)], MOON = new THREE.Color(0x7d9ad6); // 屋裡的光被木牆染暖
function updatePlayer(dt) {
  if (sitting && !game) { if (moveDir().lengthSq() > 0 || P.dead) standUp(); else { P.speed = 0; pose(dt, 0); return; } }
  if (game) { for (const k of ['act', 'inv', 'combat']) P[k] = 0; P.hp = Math.min(HP, P.hp + HP * dt * .12); P.speed = 0; pose(dt, 0); return; }
  for (const k of ['act', 'inv', 'parry', 'comboT', 'combat', 'dodge', 'counter', 'lungeT', 'trail']) P[k] = Math.max(0, P[k] - dt); if (P.act <= 0) P.busy = ''; if (buffered && (buffered.t -= dt) < 0) buffered = null; if (buffered && P.act <= 0) { const q = buffered; buffered = null; q.f(q.a); }
  const m = P.dead || talking ? v.set(0, 0, 0) : moveDir(), moving = m.lengthSq() > 0, aim = lock && !lock.under && !P.sprint && !P.dead && P.air <= 0 ? Math.atan2(lock.pos.x - P.pos.x, lock.pos.z - P.pos.z) : null, rel = aim === null || !moving ? 0 : ((Math.atan2(m.x, m.z) - aim + Math.PI * 3) % (Math.PI * 2)) - Math.PI, side = aim !== null && moving && Math.abs(rel) > .7, sp = (P.dodge > 0 ? 11 : P.act > 0 ? (P.busy === 'slash' ? 1.6 : 0) : moving ? (P.load ? 4.6 : P.sprint ? 9.4 : side ? 4.7 : 5.2) : 0);
  if (P.dodge > 0) P.pos.addScaledVector(P.dir, sp * dt); else if (moving && sp) { const a = Math.atan2(m.x, m.z); if (P.act <= 0) P.yaw += ((((side ? aim : a) - P.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 13); P.pos.addScaledVector(m, sp * dt); }
  if (P.lungeT > 0 && P.busy !== 'dodge' && !P.dead) { const c = foes().reduce((n, f) => Math.min(n, Math.hypot(f.x - P.pos.x, f.z - P.pos.z) - f.r), 9); if (c > 1) { P.pos.x += Math.sin(P.yaw) * P.lunge * dt; P.pos.z += Math.cos(P.yaw) * P.lunge * dt; } } // 踏進
  world.collide(P.pos, .42); { const g = floorAt(P.pos.x, P.pos.z); if (P.air <= 0 && Math.abs(g - P.ground) < .7) P.lift += P.ground - g; P.ground = g; P.lift *= Math.exp(-dt * 13); P.pos.y = g; }
  if (P.sprint && moving && P.air <= 0 && P.act <= 0 && !inTown(P.pos.x, P.pos.z) && (P.wet = (P.wet || 0) - dt) < 0) { P.wet = .16; vfx.dust(P.pos.x, P.pos.y, P.pos.z, .24, 0xe2b77c); }
  if (P.air > 0) { P.vy -= 17 * dt; P.air = Math.max(0, P.air + P.vy * dt); P.pos.y += P.air; if (P.air <= 0) land(-P.vy); }
  const v0 = P.speed, y0 = P.yaw0 ?? P.yaw; P.speed += ((P.dodge > 0 || P.act > 0 ? 0 : sp) - P.speed) * Math.min(1, dt * 11); P.phase += P.speed * dt * 1.55; P.yaw0 = P.yaw; const spin = clamp((((P.yaw - y0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / Math.max(dt, .001), -7, 7); P.bank += (-spin * .028 * Math.min(1, P.speed / 5) - P.bank) * Math.min(1, dt * 7);
  if (P.poison > 0) { P.poison -= dt; P.hp -= dt * HP * .012; if (P.hp <= 0 && !P.dead) die(); } else if (P.combat <= 0 && !P.dead) P.hp = Math.min(HP, P.hp + HP * dt * (isSafe(P.pos.x, P.pos.z) ? .12 : .025));
  if (avatar) { avatar.group.position.copy(P.pos).y += P.air > 0 ? 0 : P.lift; avatar.group.rotation.y = P.yaw; sheath?.update(dt, P.combat <= 0 && P.act <= 0 && avatar.getState().form === 'combat' && !P.dead);
    if (P.act <= 0 && !P.dead && P.air <= 0) { const want = side && sp > 1 ? (Math.abs(rel) > 2.25 ? 'WalkBackward' : rel > 0 ? 'StrafeLeft' : 'StrafeRight') : !moving && v0 > 7.2 && P.step !== 'StopBrake' ? 'StopBrake' : null; // 鎖定時側移面向敵人；疾跑放開會煞步
      if (want && want !== P.step) { P.step = want; avatar.playAction(want, want === 'StopBrake' ? { duration: .5, loop: false, fadeIn: .08, onComplete() { P.step = null; } } : { loop: true, fadeIn: .14, timeScale: 1.3 * 1 }); } else if (!want && P.step && (P.step !== 'StopBrake' || moving)) { P.step = null; avatar.setEmote(null, { fadeIn: .16 }); } }
    // 共用骨架的速度是正規化值：.35 走、.72 跑、1.15 疾跑
    const gait = P.speed > 6.6 ? .96 + (P.speed - 6.6) * .068 : P.speed / 5.2 * .72; avatar.group.rotation.z = P.bank; reach.before(); avatar.update(dt, { speed: gait, walkPhase: P.phase, grounded: P.air <= 0, time: T }); reach.after(dt);
    if (P.trail > 0 && P.busy === 'slash' || P.busy === 'skill') { const g = avatar.getBladeWorldSegment?.('right', bladeA, bladeB); if (g) vfx.blade(g.base, g.tip, P.trailCol, P.busy === 'skill' ? 1.5 : 1); } }
}
/** 站定或坐著時的主角：位置由活動決定，手由 reach 接管 */
function pose(dt, lift) { avatar.group.position.copy(P.pos).y += lift + (sitting ? sitting.h - .46 : 0); avatar.group.rotation.set(0, P.yaw, 0); reach.before(); avatar.update(dt, { speed: 0, walkPhase: P.phase, grounded: true, time: T }); reach.after(dt); }
const bladeA = new THREE.Vector3(), bladeB = new THREE.Vector3();
/** 落地：下劈會震開沙土，一般落地只有腳邊一圈 */
function land(v) { const hard = v > 9; vfx.dust(P.pos.x, P.pos.y, P.pos.z, hard ? .8 : .34, 0xe2b77c); if (hard) { const x = P.pos.x + Math.sin(P.yaw) * 1.4, z = P.pos.z + Math.cos(P.yaw) * 1.4, y = height(x, z); vfx.slam(x, y, z, 2.6); vfx.chips(x, y + .1, z, 14, 0x9a7048, .9); cam.shake = Math.max(cam.shake, .2); sound.play('heavy'); } }
const RAD = 180 / Math.PI;
function updateCamera(dt) {
  const fov = game ? Math.min(86, 2 * RAD * Math.atan(Math.tan(game.view.fov / 2 / RAD) / Math.min(1, camera.aspect / 1.35))) : 58; // 直式手機把視角放寬，主體才不會出框
  if (Math.abs(camera.fov - fov) > .01) { camera.fov += (fov - camera.fov) * (snapCam ? 1 : 1 - Math.exp(-dt * 5)); camera.updateProjectionMatrix(); }
  if (game) { const k = snapCam ? 1 : 1 - Math.exp(-dt * 5.5); snapCam = false; camera.position.lerp(game.view.p, k); look3.lerp(game.view.l, k); indoor += ((world.roomAt(P.pos.x, P.pos.z) ? 1 : 0) - indoor) * Math.min(1, dt * 5); cam.shake = 0; camera.lookAt(look3); return; }
  if (lock && (lock.dead || (lock === boss && !boss.active))) lock = null;
  if (lock && !lock.under && !drag) { const a = Math.atan2(P.pos.x - lock.pos.x, P.pos.z - lock.pos.z); cam.yaw += (((a - cam.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 3.2); }
  const big = lock === boss ? 2.6 : 0, d = cam.dist + big, tx = P.pos.x, ty = P.pos.y + P.lift + 1.55 + big * .35, tz = P.pos.z; let k = 1;
  const room = world.roomAt(tx, tz), sx = Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, sy = Math.sin(cam.pitch) * d, sz = Math.cos(cam.yaw) * Math.cos(cam.pitch) * d; indoor += ((room ? 1 : 0) - indoor) * Math.min(1, dt * 5);
  for (; k > .14; k -= .06) { const x = tx + sx * k, y = ty + sy * k, z = tz + sz * k; if (!world.blocks(x, y, z, room)) break; }
  v.set(tx + sx * k, ty + sy * k, tz + sz * k); v.y = Math.max(v.y, height(v.x, v.z) + (room ? .5 : .45));
  camera.position.lerp(v, snapCam ? 1 : 1 - Math.exp(-dt * 14)); look3.lerp(v.set(tx, ty, tz), snapCam ? 1 : 1 - Math.exp(-dt * 18)); snapCam = false; cam.shake = Math.max(0, cam.shake - dt * 1.6); const s = prefs.reduce ? 0 : cam.shake * .16; camera.lookAt(look3.x + (Math.random() - .5) * s, look3.y + (Math.random() - .5) * s, look3.z);
}
function step(dt) {
  T += dt; world.door.k += ((save.step >= 4 ? 1 : 0) - world.door.k) * Math.min(1, dt * .8); game?.update(dt); updatePlayer(dt); lair.update(dt, T); quests.update(dt, T); { const s = quests.stat('night-shift') === 'on' && quests.step('night-shift')?.stray; life.stray(s ? { id: 'dusk', ...s } : null); } if (talking?.q) talking.q.tell = Math.max(talking.q.tell, 5); cards.update(dt); life.update(T, dt, camera.position); targets.update(dt, T); for (const m of mobs) updateMob(m, dt); boss.update(dt, T);
  for (const n of npcs) { if (n.held) { n.person.update(T, dt); continue; } const f = talking === n ? n.turn : n.face; n.g.rotation.y += (((f - n.g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 5); n.pose(T, talking === n ? 1 : 0); }
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; const k = Math.min(1, f.t / f.life); f.step(k); if (k >= 1) { fx.splice(fx.indexOf(f), 1); f.end?.(); } }
  updateCamera(dt); findTarget();
}
/** 毒液落地：黏液飛濺與毒霧（生物毒腺，不是法術） */
function venom(x, z) { const y = height(x, z); vfx.add(vfx.K.crown, x, y, z, { life: .5, size: 2.2, color: 0xb6cf3a, aux: .8, alpha: .95, in: .01, hold: .8 }); vfx.add(vfx.K.ring, x, y + .06, z, { life: 1.6, size: 2.1, grow: 1.7, color: 0x9db62e, alpha: .85, hold: .4 }); for (let i = 3; i--;) vfx.add(vfx.K.smoke, x, y + .4, z, { vx: (Math.random() - .5) * 2, vz: (Math.random() - .5) * 2, vy: .7, drag: 2, life: 1.1, size: 1, grow: 1.8, color: 0xa9bd4a, alpha: .4, ground: y - .1, rot: Math.random() * 6, hold: .2 }); }
/** 常駐氣氛：貼地流沙，沙暴時整片捲過來 */
let mistT = 0;
function ambience(dt) {
  if ((mistT -= dt) > 0) return; const g = world.storm.v, low = tier() === 'low', C = camera.position; mistT = (low ? .5 : .2) / (1 + g * 3); const a = cam.yaw + Math.PI + (Math.random() - .5) * 2.1, d = 6 + Math.random() * 34, x = C.x + Math.sin(a) * d - 3 - g * 6, z = C.z + Math.cos(a) * d, y = height(x, z), s = 4 + Math.random() * 5 + g * 5;
  vfx.drift(x, y + .5 + Math.random() * (.6 + g * 2.6), z, s, 0xdcb27a, { alpha: .13 + g * .22, life: 3.4 - g, wind: [2.6 + g * 12, .6 + g * 2.6], ground: y - .2, rise: .1 });
}
let hpShown = -1, illShown = -1; // 數字變了才改畫面上的文字
function hudFrame(dt) {
  if (bubble) { const q = bubble.q; if (q.tell <= 0 || game) { bubble.e.remove(); bubble = null; } else place(bubble.e, q.pos.x, q.pos.y + (q.base === 'sit' ? 1.6 : 1.95) * q.group.scale.y, q.pos.z, 14); }
  stage.frame(dt); if (game) { sound.setMood(world.roomAt(P.pos.x, P.pos.z) ? 'saloon' : 'town'); return; }
  for (const n of npcs) place(n.e, n.pos.x, n.pos.y + (n.short ? 1.95 : 2.25), n.pos.z, 26);
  const hp = Math.ceil(P.hp); if (hp !== hpShown) { hpShown = hp; $('hp').style.width = P.hp / HP * 100 + '%'; $('hp').style.background = P.hp / HP < .25 ? '#c8321e' : P.hp / HP < .5 ? '#d9a21e' : ''; $('hpn').textContent = `${hp} / ${HP}`; } const ill = Math.max(0, Math.ceil(P.poison)); if (ill !== illShown) { illShown = ill; $('poison').hidden = !ill; $('poison').textContent = L(`中毒 ${ill}`, `Poison ${ill}`); }
  const h = $('hurt'); h.style.opacity = Math.max(0, (+h.style.opacity || 0) - dt * 2.2);
  const z = ZONES.find(q => q.test(P.pos.x, P.pos.z)); if (z !== zone) { zone = z; $('zone').children[0].textContent = tr(z.name); $('zone').children[1].textContent = tr(z.sub); $('zone').classList.add('on'); bannerT = 2.6; } if (bannerT > 0 && (bannerT -= dt) <= 0) $('zone').classList.remove('on');
  sound.setMood(boss.active && !boss.dead ? 'boss' : indoor > .5 ? 'saloon' : zone.id === 'town' ? 'town' : zone.id === 'ruins' || zone.id === 'arena' || zone.id === 'maze' ? 'ruins' : 'waste');
  if (hud) { hud.setHp(Math.ceil(P.hp), HP); v.copy(P.pos).y += 1.4; v.project(camera); hud.setAnchor((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight); const id = target && !talking ? target.o.id || target.kind : null; if (id !== hud._f033) { if (hud._f033) hud.unregisterInteract?.(hud._f033); if (id) hud.registerInteract({ id, label: [target.text, target.text], icon: target.kind === 'npc' ? 'read' : 'hand' }); hud._f033 = id; } }
  drawMap(dt);
}
let last = 0;
let veil = false; // 登入畫面整個蓋住時不畫，過場才會順
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.max(0, (now - last) / 1000 || 0), dt = Math.min(.05, raw); last = now; /* 第一格的時間戳可能早於開場記下的時間 */ if (veil) return; fps.tick(now); if (running && !paused) pace.watch(now, raw);
  if (running && !paused) { if (stopT > 0) { stopT -= dt; step(dt * .06); } else step(dt); vfx.update(stopT > 0 ? dt * .35 : dt, camera.position); ambience(dt); } else if (!running) { T += dt; updateCamera(dt); avatar?.update(dt, { speed: 0 }); npcs.forEach(n => n.pose(T, 0)); life?.update(T, dt, camera.position); }
  if (sky) { sky.update(clock.tick(dt), dt); sky.applyLighting({ sun, hemi, fog: scene.fog, scene, distance: 120, target: P.pos }); night = clamp((1.1 - sun.intensity) / 1.1, 0, 1); { const k = smooth01((night - .35) / .35); sun.intensity *= 1 + k * 1.5; hemi.intensity *= 1 + k * .9; hemi.color.lerp(MOON, k * .55); } scene.environmentIntensity = (flatEnv && scene.environment === flatEnv ? 1.35 * (1 - night) ** 1.5 + .2 : 1.5 + night * .8) * (1 - indoor * .45); hemi.intensity *= 1.6 * (1 - indoor * (.3 - night * .3)); hemi.color.lerp(WARM[0], Math.max(indoor * .7, (1 - night) * .38)); hemi.groundColor.lerp(WARM[1], indoor * .7); }
  sun.target.position.copy(P.pos); sun.target.updateMatrixWorld();
  if (scene.fog?.density !== undefined) scene.fog.density = Math.max(scene.fog.density, .0024) * (1 - indoor * .8) + world.storm.v * .02 * (1 - indoor * .9); if (world.region && scene.fog) { scene.fog.density = .0085; scene.fog.color.multiplyScalar(.86); sun.intensity *= .92; }
  world.update(paused ? 0 : dt, T, camera.position, night, P.pos, { sun, hemi, fog: scene.fog }); sound.update(T, world.storm.v); if (running) hudFrame(dt);
  if (paused && now - drawn < 500 && document.querySelector('dialog[open]')) return; drawn = now; // 選單開著時畫面是停的，一秒重畫兩次就夠
  vfx.light(sun, hemi, 0, scene.fog); if (tier() === 'low') renderer.render(scene, camera); else post.render(scene, camera, vfx.waves);
}

// ── 啟動 ──
/** 武器貼圖縮成一半：第三人稱畫面裡劍只有一百多像素高，省下約 24 MB 顯示記憶體 */
function slim(root, n = 512) {
  const seen = new Set(); root.traverse(o => { if (!o.isMesh || o.isSkinnedMesh) return; for (const m of [o.material].flat()) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
    const t = m[k], i = t?.image; if (!t || seen.has(t) || !(i?.width > n)) continue; seen.add(t); const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(i, 0, 0, n, n); t.dispose(); t.image = c; t.needsUpdate = true; } });
}
async function boot() {
  $('load-text').textContent = L('踏出轉移門之前，先繫好領巾', 'Tie your scarf before you step through the gate'); if (LANG === 'en') $('loading').querySelector('h1').textContent = 'Rustwind Wastes';
  scene.add(cast.mesh); for (const d of NPCS) { const n = createTownsfolk(d), pos = new THREE.Vector3(d.x, height(d.x, d.z), d.z), e = label(); e.textContent = `${tr(d.name)}・${tr(d.role)}`; n.group.position.copy(pos); n.group.rotation.y = d.face; scene.add(n.group); n.pose(T, 0); npcs.push({ ...d, g: n.group, person: n.person, habit: n.person.o.habit, pose: n.pose, pos, e, solid: { x: d.x, z: d.z, r: .45 } }); world.solids.push(npcs.at(-1).solid); }
  await progress(.5); applyHour(); life = createLife({ scene, world, pools, floorAt: world.floorAt, player: P, clock }); targets = createTargets({ scene, world, pools }); boards();
  MOBS.forEach(spawnMob); for (const id of save.bells) world.bells.find(b => b.id === id)?.ring(); world.bells.forEach(b => { b.swing = 0; });
  applyQuality(); applyHour(); sound.setVolume(prefs.volume); drawQuest();
  fps.set((fps.asked && !touch) || !!prefs.fps); /* 觸控介面遇到 ?fps=1 會自己顯示 */ await progress(.56); const data = loadSkyData(); sky = new AincradSky({ renderer, scene, camera, preset: await loadPreset(new URL('./sky.json', import.meta.url).href), quality: TIERS[tier()][2], reduceFlicker: prefs.reduce ? true : 'auto' }); data.catch?.(() => {}); sky.update(clock.tick(0), 0); flatEnv = firstEnv(renderer, scene, sky);
  await progress(.62); try { avatar = await loadHero(new URL('./assets/hero.glb', import.meta.url).href); } catch (e) { console.warn('[floor-033] 主角載入失敗，改用替身', e); }
  if (!avatar) { const f = createTownsfolk({ id: 'eli' }); avatar = { group: f.group, update: (dt, o) => f.pose(T + (o.walkPhase || 0), 0), playAction() {}, setForm() {}, triggerHitstop() {}, getState: () => ({ form: '' }) }; }
  await progress(.68); slim(avatar.group); avatar.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; for (const m of [o.material].flat()) lampLit(m, true); } }); shadowBody(avatar.group); scene.add(avatar.group); reach = createReach(avatar, scene); sheath = createSheath(avatar, reach); lair = createLair(HOOK, LAIR); quests = createQuests(HOOK, SIDE); drawQuest();
  P.pos.y = floorAt(P.pos.x, P.pos.z); avatar.group.position.copy(P.pos); avatar.group.rotation.y = P.yaw; camera.position.set(P.pos.x, P.pos.y + 3, P.pos.z + 7); look3.copy(P.pos).y += 1.5; last = performance.now(); requestAnimationFrame(frame);
  if (!(DEV && Q.get('skip') === '1')) { await progress(.75); while (drawn < 0) await breathe(); await progress(1); /* 先畫好第一格再進登入，跳過時立刻看得到場景 */ const login = launchLinkStartLogin({ floorNumber: 33, floorTitle: L('鏽風荒漠與沉沙廢都', 'Rustwind Wastes'), allowCustomId: true, muted: true }); $('loading').style.opacity = 0; setTimeout(() => { $('loading').remove(); veil = !running; }, 800); const done = loginKeys(touch ? '' : L('跳過 [Esc] ▸', 'SKIP [Esc] ▸')); playerId = (await login).playerId || playerId; veil = false; done(); } else $('loading').remove();
  $('pid').textContent = playerId; boards(); $('hud').hidden = false; mountTouch(); running = true; paused = false; canvas.focus({ preventScroll: true }); sound.start(); addEventListener('pointerdown', () => sound.start(), { once: true }); if (soft && !touch) toast(L('瀏覽器沒有用到顯示卡，畫面會慢。到瀏覽器設定開啟「硬體加速」會順很多', 'Your browser is not using the graphics card, so this will be slow. Turning on hardware acceleration in browser settings helps a lot'), 8);
  window.__demo = { renderer, scene, camera, setView(p, t) { if (p) camera.position.fromArray(p); if (t) camera.lookAt(...t); } };
  if (DEV) window.__f033 = { get lair() { return lair; }, get quests() { return quests; }, cards, journal, warp, foes, hurt, HOOK, input, floorAt, stage, life, targets, get reach() { return reach; }, get game() { return game; }, start: n => play({ beer: createBeer, range: createRange, duel: createDuel }[n]), quit, talk, chat, sit, feed, greet, yard, boards, HP, pools, THREE, avatar, vfx, post, freeze, ambience, camera, P, cam, save, mobs, boss, world, stats, prefs, clock, renderer, scene, sun, npcs, step, attack, parry, dodge, jump, interact, advance, drawQuest, get lock() { return lock; }, set lock(x) { lock = x; }, get target() { return target; }, get night() { return night; }, set paused(x) { paused = x; }, spawnMob, kill };
}
boot().catch(e => { console.error(e); $('load-text').textContent = L('載入失敗，請重新整理再試一次：', 'Loading failed. Please reload: ') + e.message; });
