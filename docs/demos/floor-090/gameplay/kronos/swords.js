// 刻度劍：24 柄的歸屬、拔劍、撿放，以及插劍的按住計時。
// 劍的狀態只會往前走：ring → carried ⇄ dropped → lodged → spent（單柄停擺直接到 spent）。
import { cycleOf } from './clock.js';
import { canReachMesh, dist } from './shapes.js';

const EPS = 1e-9;

export function createSwords(C) {
  return C.SWORD_SLOTS.map((slot, id) => {
    const angleDeg = slot * 360 / C.SWORD_RING_SLOTS, ang = slot / C.SWORD_RING_SLOTS * Math.PI * 2;
    const r = C.SWORD_RING_RADIUS + ((slot % 3) - 1) * C.SWORD_RING_STAGGER;
    return { id, slot, angleDeg, x: Math.sin(ang) * r, z: Math.cos(ang) * r, state: 'ring', by: null };
  });
}
export const swordsLeft = swords => swords.filter(w => w.state === 'ring' || w.state === 'carried' || w.state === 'dropped').length;
export const carriedBy = (s, id) => s.swords.find(w => w.state === 'carried' && w.by === id);

/** 拔劍、撿劍、插劍的操作。s 是戰鬥的內部狀態；emit(type, at, data) 發事件。 */
export function createSwordOps(s, C, emit) {
  const player = id => s.players.find(p => p.id === id);
  const failPull = (pull, reason, at) => {
    s.pulls = s.pulls.filter(p => p !== pull);
    emit('pull_fail', at, { playerId: pull.playerId, swordId: pull.swordId, reason });
  };
  const failInsert = (reason, at) => {
    const { playerId } = s.insert;
    s.insert = null;
    emit('insert_fail', at, { playerId, reason });
  };

  function startPull(p, sword, at) {
    const pull = { playerId: p.id, swordId: sword.id, x: p.x, z: p.z, end: at + C.PULL_S };
    const reason = !p.alive ? 'dead' : carriedBy(s, p.id) ? 'hands_full' : s.pulls.some(q => q.playerId === p.id) ? 'busy'
      : sword.state !== 'ring' ? 'not_in_ring' : dist(p, sword) > C.PULL_RANGE + EPS ? 'out_of_range' : null;
    if (reason) emit('pull_fail', at, { playerId: p.id, swordId: sword.id, reason });
    else s.pulls.push(pull);
  }
  function finishPulls(now, eps) {
    for (const pull of s.pulls.filter(p => p.end <= now + eps)) {
      if (!s.pulls.includes(pull)) continue;                       // 同一刻被別人先拔走
      const sword = s.swords[pull.swordId], p = player(pull.playerId);
      const block = !p?.alive ? 'dead' : carriedBy(s, p.id) ? 'hands_full' : null;   // 完成前再查一次，守住一人一柄
      if (block) { failPull(pull, block, pull.end); continue; }
      s.pulls = s.pulls.filter(q => q !== pull);
      Object.assign(sword, { state: 'carried', by: p.id, x: p.x, z: p.z });
      emit('pull_ok', pull.end, { playerId: p.id, swordId: sword.id });
      for (const q of s.pulls.filter(o => o.swordId === sword.id)) failPull(q, 'not_in_ring', pull.end);
    }
  }
  const drop = sword => Object.assign(sword, { state: 'dropped', by: null });

  /** 目前能不能插；可以回傳 null，否則回傳原因。 */
  function insertBlock(p, at) {
    const { state } = s.boss;
    if (!p.alive) return 'dead';
    if (!carriedBy(s, p.id)) return 'no_sword';
    if (state === 'TRANSITION_P2' || state === 'TRANSITION_P3') return 'transition';
    if (!s.gear.slotOpen) return 'slot_closed';
    const open = s.phase === 2 ? state === 'EMBEDDED' || state === 'STAGGER' : state === 'WINDING';
    if (!open) return 'not_jammable';
    if (s.phase === 2 && s.jamCycle === cycleOf(at, s.phase, C)) return 'cycle_limit';
    return canReachMesh(p, s.boss, C) ? null : 'out_of_range';
  }
  function startInsert(p, at) {
    const reason = insertBlock(p, at) ?? (s.insert ? 'busy' : null);
    if (reason) emit('insert_fail', at, { playerId: p.id, reason });
    else s.insert = { playerId: p.id, end: at + C.INSERT_S };
  }

  /** 每步開頭套用新的玩家位置：帶劍的人移動劍，死亡掉劍，位移或離開範圍取消。 */
  function follow(at) {
    for (const sword of s.swords) {
      if (sword.state !== 'carried') continue;
      const p = player(sword.by);
      if (p) Object.assign(sword, { x: p.x, z: p.z });
      if (!p?.alive) drop(sword);
    }
    for (const pull of [...s.pulls]) {
      const p = player(pull.playerId);
      if (!p?.alive) failPull(pull, 'dead', at);
      else if (dist(p, pull) > C.PULL_DRIFT + EPS) failPull(pull, 'moved', at);
    }
    if (s.insert) {
      const p = player(s.insert.playerId);
      if (!p?.alive) failInsert('dead', at);
      else if (!canReachMesh(p, s.boss, C)) failInsert('out_of_range', at);
    }
  }
  return { startPull, finishPulls, failPull, drop, startInsert, insertBlock, failInsert, follow };
}
