// 驗收用：以固定種子跑一段，逐行印出「相對整點的時刻、事件、重點欄位」，對照提案 §3 的排程表。
//   node docs/demos/floor-090/gameplay/kronos/timeline.mjs --phase 2 --seconds 48 [--jam 5.8] [--seed 7]
// --jam 5.8：在第一個整點後 5.8 秒完成一次插劍（P3 為上發條開始後 5.8 秒）。--seed 省略時每個週期都先出招式表的第一招。
// 測試也用這裡的 createDriver；遊戲本身不需要這個檔。
import { pathToFileURL } from 'node:url';
import { createKronosFight } from './index.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 測試用的迷你場景：玩家可瞬移，動作可預約時刻。party 人裡第一位 tank 吃仇恨，其餘 mule、mule2、p3… 站在場邊。 */
export function createDriver({ rng = () => 0, hpScale = 1, constants, party = 2, dt = 0.05, megaT = 0 } = {}) {
  const fight = createKronosFight({ rng, hpScale, constants });
  if (fight.ok === false) throw new Error(fight.reason);
  const ids = ['tank', 'mule', 'mule2'];
  const players = Array.from({ length: party }, (_, i) => ({ id: ids[i] ?? `p${i}`, x: i === 0 ? 0 : 27 - i * 0.1, z: i === 0 ? 6 : 0, alive: true, threat: i === 0 ? 10 : 0 }));
  const started = fight.start({ megaT, players });
  if (!started.ok) throw new Error(started.reason);
  let pending = [];
  const d = {
    fight, players, events: [], state: fight.state(), onStep: null, firstBeat: started.firstBeat,
    step(h, extra = []) {
      const t0 = d.state.megaT, now = pending.filter(a => a.at <= t0 + h);
      pending = pending.filter(a => a.at > t0 + h);
      const r = fight.step(h, { players, actions: [...extra, ...now] });
      if (!r.ok) throw new Error(r.reason);
      d.state = r.state; d.events.push(...r.events);
      d.onStep?.(r.state, r.events);
      return r;
    },
    /** 推進到 t（多走 2e-9 秒，確保落在 t 的邊界已處理）。 */
    run(t) { const end = t + 2e-9; while (d.state.megaT < end) d.step(Math.min(dt, end - d.state.megaT)); return d.state; },
    until(match, limit) {
      for (let i = d.events.length; d.state.megaT < limit; i = d.events.length) { d.step(dt); const e = d.events.slice(i).find(match); if (e) return e; }
      throw new Error(`until: nothing before ${limit}`);
    },
    at(t, action) { pending.push({ ...action, at: t }); },
    act(action) { return d.step(0, [action]); },
    set(id, patch) { Object.assign(players.find(p => p.id === id), patch); },
    setAll(patch) { for (const p of players) Object.assign(p, patch); },
    /** 瞬移到第 k 柄刻度劍拔起來，再回原位；花 1.01 秒。 */
    giveSword(id, k) {
      const p = players.find(q => q.id === id), { x, z } = p, sword = d.state.swords[k];
      Object.assign(p, { x: sword.x, z: sword.z });
      d.act({ type: 'pull_start', playerId: id, swordId: k });
      d.run(d.state.megaT + 1.01);
      Object.assign(p, { x, z });
      if (d.state.swords[k].by !== id) throw new Error(`giveSword: ${id} did not get ${k}`);
    },
    pickUpOwn(id, k) { const { x, z } = d.state.swords[k]; d.set(id, { x, z }); d.act({ type: 'pickup', playerId: id, swordId: k }); },
    /** 瞬移到巨像正後方 2.2 公尺（咬合點後 1.0 公尺）。 */
    placeBehind(id) { const b = d.state.boss; d.set(id, { x: b.x - b.fx * 2.2, z: b.z - b.fz * 2.2 }); },
  };
  return d;
}

function main(argv) {
  const opt = name => { const i = argv.indexOf(`--${name}`); return i < 0 ? null : Number(argv[i + 1]); };
  const phase = opt('phase') ?? 1, seconds = opt('seconds') ?? 24, jam = opt('jam'), seed = opt('seed');
  if (![1, 2, 3].includes(phase) || !(seconds > 0) || Number.isNaN(jam) || Number.isNaN(seed)) {
    console.error('用法：node timeline.mjs --phase 1|2|3 --seconds N [--jam 秒] [--seed N]');
    process.exitCode = 2;
    return;
  }
  // P3 用一人開戰，--jam 一柄就能看到反噬
  const d = createDriver({ rng: seed === null ? () => 0 : mulberry32(seed), party: phase === 3 ? 1 : 2 });
  const mule = phase === 3 ? 'tank' : 'mule', HP = d.state.hpMax;
  d.giveSword(mule, 0);
  if (phase >= 2) d.at(13, { type: 'damage', playerId: 'tank', amount: HP * 0.41 });
  if (phase === 3) d.at(41.9, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
  const anchor = { 1: 24, 2: 30, 3: 54 }[phase];                    // 該階段第一次落斧／上發條
  const end = anchor + seconds;
  if (jam !== null) {
    d.run(anchor + jam - 0.8);
    d.placeBehind(mule);
    d.act({ type: 'insert_start', playerId: mule });
  }
  d.run(end);
  console.log(`phase ${phase}，相對時刻 0 = megaT ${anchor}`);
  for (const e of d.events) {
    if (e.at < anchor - 1.6 || e.type === 'tick' || e.type === 'ratchet') continue;
    const { type, at, shapes, hits, ...rest } = e;
    const info = Object.entries(rest).map(([k, v]) => `${k}=${typeof v === 'number' ? +(['until', 'impactAt', 'hour', 'windStart'].includes(k) ? v - anchor : v).toFixed(3) : JSON.stringify(v)}`);
    if (hits) info.push(hits.map(h => `${h.shape.type} ${h.dmgPct.join('–')}%`).join(' + '));
    console.log(`${(at - anchor).toFixed(3).padStart(8)}  ${type.padEnd(18)} ${info.join(' ')}`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
