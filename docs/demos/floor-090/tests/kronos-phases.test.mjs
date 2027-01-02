// node --test "docs/demos/floor-090/tests/*.test.mjs"
// 階段與血量：規格 §2.12 P1–P8，加上規格外的驗證 (b) 兩種打法的策略腳本。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDriver, mulberry32 } from '../gameplay/kronos/timeline.mjs';
import { createKronosFight } from '../gameplay/kronos/index.js';
import { pointInShape } from '../gameplay/kronos/shapes.js';

const HP = 21_500_000;
const near = (a, b, eps = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} !~ ${b}`);
const of = (d, type) => d.events.filter(e => e.type === type);
const hit = (d, at, frac) => d.at(at, { type: 'damage', playerId: 'tank', amount: HP * frac });

test('P1：phase 不減；bar 等於 ceil(hp / (hpMax / 10))；bar_break 每條一次', () => {
  const d = createDriver();
  let phase = 1;
  d.onStep = s => {
    assert.ok(s.phase >= phase); phase = s.phase;
    assert.equal(s.bar, Math.ceil(s.hp / (s.hpMax / 10)));
  };
  for (let t = 13; t < 113; t += 1) hit(d, t + 0.1, 0.0101);
  d.run(140);
  assert.equal(d.state.status, 'dead');
  assert.deepEqual(of(d, 'bar_break').map(e => e.bar), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.deepEqual(of(d, 'phase_pending').map(e => e.to), [2, 3]);
});

test('P2：phase_change 2 在 P1 整點 + 3.5 秒；一次掉過兩個門檻也先落一記半拍再進 P3', () => {
  for (const at of [13, 23.1, 23.9]) {                 // 平時、安靜期、舉斧中：這一斧都照打
    const d = createDriver(); hit(d, at, 0.75); d.run(60);
    assert.deepEqual(of(d, 'phase_pending').map(e => [e.to, Math.round(e.at * 1e6) / 1e6]), [[2, at], [3, at]]);
    near(of(d, 'phase_change')[0].at, 24 + 3.5);
    assert.equal(of(d, 'phase_change')[0].to, 2);
    const half = of(d, 'strike').find(e => e.move === 'half_drop');
    near(half.at, 30);
    assert.equal(of(d, 'phase_change')[1].to, 3);
    near(of(d, 'phase_change')[1].at, 31);              // 嵌地 1.0 秒後
    near(of(d, 'transition_start')[1].at, 31);
    assert.equal(of(d, 'strike').filter(e => e.move === 'half_drop').length, 1);
  }
});

test('P2 → P3：打完手上這招才走回中央；windStart 落在 P3 整點，之後每 24 秒', () => {
  const d = createDriver(); hit(d, 13, 0.41); hit(d, 31.5, 0.3);   // 絞刃 31.0–36.2
  d.set('tank', { x: 10, z: 8 });                                 // 讓巨像在兩個軸上都離開中央
  d.run(36.2);
  const { x, z } = d.state.boss;
  assert.ok(Math.abs(x) > 1 && Math.abs(z) > 1, `進轉場時離開中央 ${x},${z}`);
  d.run(36.3);
  near(of(d, 'transition_start').at(-1).at, 36.2);
  assert.equal(of(d, 'gear_halt').length, 2);
  d.run(120);
  assert.deepEqual(of(d, 'wind_start').map(e => Math.round(e.at * 1e6) / 1e6), [42, 66, 90, 114]);
  const { shape } = d.events.find(e => e.type === 'strike' && e.move === 'full_swing').hits[0];
  assert.ok(Math.hypot(shape.x, shape.z) < 1e-9, `第一次全擺在場地中央 ${shape.x},${shape.z}`);
});

test('P3：停擺與反噬 ×1.3；INTRO、DEAD 不受傷', () => {
  const amount = 1000;
  const loss = d => { const before = d.state.hp; d.act({ type: 'damage', playerId: 'tank', amount }); return before - d.state.hp; };
  const d = createDriver({ party: 2 });
  assert.equal(d.state.status, 'intro'); assert.equal(loss(d), 0);
  d.giveSword('mule', 0); hit(d, 13, 0.41);
  d.run(20); near(loss(d), amount);
  d.run(26); assert.equal(d.state.boss.state, 'TRANSITION_P2'); near(loss(d), amount);
  d.run(30); d.placeBehind('mule'); d.act({ type: 'insert_start', playerId: 'mule' });
  d.run(31); assert.equal(d.state.boss.state, 'SEIZED'); near(loss(d), amount * 1.3);
  d.giveSword('mule', 1); d.giveSword('tank', 2);
  hit(d, 41.9, 0.3); d.run(54);
  for (const id of ['mule', 'tank']) { d.placeBehind(id); d.act({ type: 'insert_start', playerId: id }); d.run(d.state.megaT + 0.85); }
  assert.equal(d.state.boss.state, 'BACKLASH'); near(loss(d), amount * 1.3);
  d.run(62.5); near(loss(d), amount);
  d.act({ type: 'damage', playerId: 'tank', amount: HP });
  assert.equal(d.state.boss.state, 'DEATH'); assert.equal(loss(d), 0);
  d.run(85); assert.equal(d.state.status, 'dead'); assert.equal(loss(d), 0);
});

test('P4：血量歸零當步進 DEATH，之後沒有 strike、telegraph_start（轉場、停擺、上發條、前搖中）', () => {
  const kill = (state, at, prep = () => {}) => {
    const d = createDriver(); d.giveSword('mule', 0); hit(d, 13, 0.41); prep(d);
    d.run(at); assert.equal(d.state.boss.state, state);
    d.act({ type: 'damage', playerId: 'tank', amount: HP });
    assert.equal(d.state.boss.state, 'DEATH');
    near(of(d, 'death')[0].at, d.state.megaT);
    const i = d.events.findIndex(e => e.type === 'death');
    d.run(at + 40);
    assert.deepEqual([...new Set(d.events.slice(i + 1).map(e => e.type))], ['finale_align']);
  };
  kill('TRANSITION_P2', 29.3);
  kill('SEIZED', 32, d => { d.run(30); d.placeBehind('mule'); d.act({ type: 'insert_start', playerId: 'mule' }); });
  kill('WINDING', 65, d => hit(d, 41.9, 0.3));
  kill('TELEGRAPH', 31.5);
});

test('P5：第 4 條血在停擺中歸零，停擺跑滿後直接進 P3、不追拍', () => {
  const d = createDriver(); d.giveSword('mule', 0); hit(d, 13, 0.41);
  d.run(30); d.placeBehind('mule'); d.at(30.1, { type: 'insert_start', playerId: 'mule' });
  hit(d, 32, 0.25);
  d.run(45);
  near(of(d, 'seized_end')[0].at, 34.9);
  near(of(d, 'transition_start').find(e => e.to === 3).at, 34.9);
  assert.equal(of(d, 'resync_start').length, 0);
});

test('P6：snapshot 還原到新實例，續跑 60 秒事件相同', () => {
  for (const cut of [5, 23, 26, 31.7, 47, 60]) {
    const make = () => { const d = createDriver({ party: 2, rng: mulberry32(7) }); d.giveSword('mule', 0); hit(d, 13, 0.41); hit(d, 41.9, 0.3); return d; };
    const a = make();
    a.run(30); a.placeBehind('mule'); a.at(30.1, { type: 'insert_start', playerId: 'mule' });
    if (cut > 30) a.run(cut); else { const b = make(); b.run(cut); compare(b); continue; }
    compare(a);
  }
  function compare(d) {
    const json = JSON.stringify(d.fight.snapshot());
    const rng = mulberry32(7); for (let i = 0; i < JSON.parse(json).rngDraws; i++) rng();
    const copy = createKronosFight({ rng });
    assert.equal(copy.restore(JSON.parse(json)).ok, true);
    const go = f => { const out = []; for (let i = 0; i < 1200; i++) out.push(...f.step(0.05, i === 700 ? { actions: [{ type: 'damage', playerId: 'tank', amount: HP * 0.2 }] } : {}).events); return out; };
    const x = go(d.fight), y = go(copy);
    assert.ok(x.length > 50);
    assert.deepEqual(y, x);
    assert.deepEqual(copy.snapshot(), d.fight.snapshot());
  }
  const f = createKronosFight({ rng: () => 0 });
  assert.equal(f.restore(null).reason, 'bad_snapshot');
  assert.equal(f.restore({ v: 99 }).reason, 'bad_version');
  const other = createKronosFight({ rng: () => 0, constants: { SEIZE_S: 3 } });
  assert.equal(other.restore(createDriver().fight.snapshot()).reason, 'constants_mismatch');
});

test('P7：相同種子與輸入，結果相同', () => {
  const run = seed => { const d = createDriver({ rng: mulberry32(seed) }); hit(d, 60, 0.41); hit(d, 130, 0.3); d.run(200); return d.events; };
  assert.deepEqual(run(3), run(3));
  assert.notDeepEqual(run(3).map(e => e.move), run(4).map(e => e.move));
  // 場景已經跑了一天才開戰：時刻平移，序列不變
  const late = createDriver({ rng: mulberry32(3), megaT: 86_400 });
  hit(late, 86_460, 0.41); hit(late, 86_530, 0.3); late.run(86_600);
  const base = run(3);
  assert.deepEqual(late.events.map(e => e.type), base.map(e => e.type));
  late.events.forEach((e, i) => near(e.at - 86_400, base[i].at, 1e-6));
});

// ---------------------------------------------------------------------------
// P8 與 (b)：整場模擬。走位模型只用在測試：速度取層主 player-controller.js 的衝刺 10.2 m/s，
// 不用閃避無敵幀，受傷取傷害中間值，每秒回 1% 體力；每位輸出手的 DPS 是為了讓整場落在幾分鐘內而設的測試值。
// ---------------------------------------------------------------------------
const SPEED = 10.2;
/**
 * hourReader：坦克怎麼決定何時側閃直線落斧。
 *   'gear' 看零點齒（外輪角度、轉向、擒縱聲有沒有停）；'bell' 聽巨擺心跳（第一階段的經驗）。
 * 其他招式兩種打法都看地面預告，差別只在落斧。
 */
function play({ hourReader, seed = 11, jam = true, limit = 900 }) {
  const fight = createKronosFight({ rng: mulberry32(seed), hpScale: 0.05 });
  const mk = (id, role, x, z, threat) => ({ id, role, x, z, hp: 100, alive: true, threat });
  const bots = [mk('tank', 'tank', 0, 8, 10), mk('d1', 'dps', 5, 6, 0), mk('d2', 'dps', -5, 6, 0), mk('d3', 'dps', 6, 4, 0), mk('d4', 'dps', -6, 4, 0), mk('m1', 'mule', 20, 0, 0), mk('m2', 'mule', -20, 0, 0), mk('m3', 'mule', 0, -20, 0)];
  assert.equal(fight.start({ megaT: 0, players: bots }).ok, true);
  const events = [], taken = {}; let { state } = fight.step(0, {}), side = 1, p2Jams = 0;
  const dt = 0.05;
  const go = (b, x, z) => { const d = Math.hypot(x - b.x, z - b.z), m = Math.min(d, SPEED * dt); if (d > 1e-9) { b.x += (x - b.x) / d * m; b.z += (z - b.z) / d * m; } };
  const danger = (p, shapes) => shapes.some(s => { for (const [ox, oz] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) if (pointInShape({ x: p.x + ox, z: p.z + oz }, s)) return true; return false; });
  const escape = (b, shapes) => {
    let best = null;
    for (let i = 0; i < 24; i++) for (let r = 1; r <= 16; r++) {
      const p = { x: b.x + Math.sin(i / 24 * 2 * Math.PI) * r, z: b.z + Math.cos(i / 24 * 2 * Math.PI) * r };
      if (Math.hypot(p.x, p.z) < 46 && !danger(p, shapes)) { if (!best || r < best.r) best = { ...p, r }; break; }
    }
    if (best) go(b, best.x, best.z);
  };
  const secondsToHour = () => {
    if (hourReader === 'bell') { const m = state.megaT % 12; return 12 - m; }
    if (!state.gear.hush || !state.gear.inSync) return Infinity;             // 沒安靜或沒追上：這一斧不會來
    return (state.gear.outerRate > 0 ? 360 - state.gear.outerDeg : state.gear.outerDeg) / Math.abs(state.gear.outerRate);
  };
  while (state.status !== 'dead' && state.megaT < limit && bots.some(b => b.alive)) {
    const { boss, telegraph } = state, right = { x: boss.fz, z: -boss.fx }, actions = [];
    const hourly = ['hour_drop', 'half_drop'].includes(telegraph?.move);
    const eta = secondsToHour(), stepAside = eta <= 0.4 || (hourReader === 'bell' && eta > 11.9);
    for (const b of bots) {
      if (!b.alive) continue;
      b.hp = Math.min(100, b.hp + dt);
      const mine = state.swords.find(s => s.by === b.id);
      if (telegraph && !hourly && danger(b, telegraph.shapes)) { escape(b, telegraph.shapes); continue; }
      if (b.role === 'tank') {
        const lat = (b.x - boss.x) * right.x + (b.z - boss.z) * right.z;
        if (stepAside) { side = lat >= 0 ? 1 : -1; go(b, b.x + right.x * side * 5, b.z + right.z * side * 5); }
        else if (!telegraph || hourly) go(b, boss.x + boss.fx * 3.5, boss.z + boss.fz * 3.5);
      } else if (b.role === 'dps') {
        const k = { d1: 1, d2: -1, d3: 1, d4: -1 }[b.id], back = b.id > 'd2' ? 1.5 : 0.3;
        const p = { x: boss.x + right.x * k * 3 - boss.fx * back, z: boss.z + right.z * k * 3 - boss.fz * back };
        if (!telegraph || hourly || !danger(p, telegraph.shapes)) go(b, p.x, p.z);
      } else if (!mine) {
        if (b.pulling && state.megaT < b.pulling) continue;
        // 認定一柄最近、沒被別人認走的劍，不中途換目標
        const claimed = bots.filter(q => q !== b).map(q => q.goal);
        if (state.swords[b.goal]?.state !== 'ring') b.goal = state.swords.filter(w => w.state === 'ring' && !claimed.includes(w.id)).sort((u, v) => Math.hypot(u.x - b.x, u.z - b.z) - Math.hypot(v.x - b.x, v.z - b.z))[0]?.id;
        const free = state.swords[b.goal];
        if (!free) continue;
        if (Math.hypot(free.x - b.x, free.z - b.z) < 1.5) { actions.push({ type: 'pull_start', playerId: b.id, swordId: free.id }); b.pulling = state.megaT + 1.05; } else go(b, free.x, free.z);
      } else {
        const open = jam && (boss.state === 'WINDING' || (p2Jams < 2 && state.phase === 2 && (boss.state === 'EMBEDDED' || boss.state === 'STAGGER')));
        const reach = open ? 2.0 : 6.5, p = { x: boss.x - boss.fx * reach, z: boss.z - boss.fz * reach };
        if (open || !telegraph || hourly || !danger(p, telegraph.shapes)) go(b, p.x, p.z);
        if (open && Math.hypot(p.x - b.x, p.z - b.z) < 1) actions.push({ type: 'insert_start', playerId: b.id });
      }
      if (b.role !== 'mule' && Math.hypot(b.x - boss.x, b.z - boss.z) < 4.2) actions.push({ type: 'damage', playerId: b.id, amount: 1200 * dt });
    }
    const r = fight.step(dt, { players: bots, actions });
    state = r.state; events.push(...r.events);
    for (const e of r.events) {
      if (e.type === 'seized_start') p2Jams++;
      if (e.type !== 'strike') continue;
      for (const h of e.hits) for (const id of h.inside) {
        const b = bots.find(q => q.id === id);
        (taken[e.move] ??= []).push({ id, at: e.at });
        b.hp -= (h.dmgPct[0] + h.dmgPct[1]) / 2; if (b.hp <= 0) b.alive = false;
      }
    }
  }
  return { state, events, taken, bots };
}

test('P8：hpScale 0.001 的整場腳本從 INTRO 走到 DEAD，三個階段都出現', () => {
  const d = createDriver({ hpScale: 0.001, party: 3, rng: mulberry32(5) });
  const phases = new Set(), statuses = new Set(), max = 21_500;
  d.onStep = s => { phases.add(s.phase); statuses.add(s.status); };
  d.giveSword('mule', 0);
  assert.equal(d.state.hpMax, max);
  for (let t = 12.5; t < 250; t += 0.5) d.at(t, { type: 'damage', playerId: 'tank', amount: max / 340 });
  d.run(300);
  assert.deepEqual([...phases], [1, 2, 3]);
  assert.deepEqual([...statuses], ['intro', 'fighting', 'dead']);
});

test('(b) 看齒輪的隊伍能通關，而且一次落斧都沒吃到', () => {
  for (const seed of [11, 12, 13]) {
    const r = play({ hourReader: 'gear', seed });
    assert.equal(r.state.status, 'dead', `t=${r.state.megaT} hp=${r.state.hp} ${JSON.stringify(r.bots.map(b => [b.id, b.hp]))}`);
    assert.ok(r.bots.every(b => b.alive));
    assert.deepEqual(r.events.filter(e => e.type === 'phase_change').map(e => e.to), [2, 3]);
    assert.equal(r.taken.hour_drop, undefined); assert.equal(r.taken.half_drop, undefined);
    assert.ok(r.events.filter(e => e.type === 'strike' && e.move === 'half_drop').length >= 2);
    assert.ok(r.events.some(e => e.type === 'seized_start'), 'P2 有卡齒');
    assert.ok(r.events.some(e => e.type === 'backlash'), 'P3 有湊滿 3 柄');
  }
});

test('(b) 照鐘聲閃的隊伍在 P1 沒事，到 P2 第一記半拍就挨斧', () => {
  for (const seed of [11, 12, 13]) {
    const r = play({ hourReader: 'bell', seed });
    assert.ok(r.events.filter(e => e.type === 'strike' && e.move === 'hour_drop').length >= 3);
    assert.equal(r.taken.hour_drop, undefined, 'P1 的鐘聲可信');
    const drops = r.events.filter(e => e.type === 'strike' && e.move === 'half_drop');
    assert.ok(r.taken.half_drop?.length >= 1, 'P2 的鐘聲不可信');
    near(r.taken.half_drop[0].at, drops[0].at);
  }
});
