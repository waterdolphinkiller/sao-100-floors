// 戰鬥快照的檢查：每一層欄位都要在、型別要對，restore() 才會套用。
// 在 kronos-fight.js 或 swords.js 的內部狀態新增欄位時，這裡的表要一起加。

const num = Number.isFinite, int = Number.isInteger;
const bool = v => typeof v === 'boolean', str = v => typeof v === 'string';
const id = v => str(v) || num(v);
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const orNull = test => v => v === null || test(v);
const oneOf = (...list) => v => list.includes(v);
const list = test => v => Array.isArray(v) && v.every(test);
const has = fields => v => plain(v) && Object.keys(fields).every(k => fields[k](v[k]));

// 齒輪的每一種分段各有自己的欄位，見 clock.js
const SEGMENTS = {
  lattice: { end: orNull(num) }, frozen: { deg0: num, end: orNull(num) }, resync: { deg0: num, wait: bool, end: num },
  winding: { deg0: num, k: num, end: num }, release: { deg0: num, end: num }, coast: { deg0: num, w0: num, end: num },
};
const SHAPES = {
  capsule: { x0: num, z0: num, x1: num, z1: num, r: num }, circle: { x: num, z: num, r: num }, ring: { x: num, z: num, r0: num, r1: num },
  sector: { x: num, z: num, r: num, deg: num, fx: num, fz: num }, rect: { x: num, z: num, start: num, length: num, width: num, fx: num, fz: num },
};
const phase = oneOf(1, 2, 3);
const segment = v => plain(v) && Object.hasOwn(SEGMENTS, v.kind) && has({ t0: num, phase, ...SEGMENTS[v.kind] })(v);
const shape = v => plain(v) && Object.hasOwn(SHAPES, v.type) && has(SHAPES[v.type])(v);

const MOVE_STATES = ['TELEGRAPH', 'ACTIVE', 'RECOVERY', 'EMBEDDED', 'STAGGER', 'FULL_SWING'];       // 一定有招式在手
const P3_STATES = ['TRANSITION_P3', 'WINDING', 'BACKLASH', 'FULL_SWING'];
const UNTIMED = ['IDLE', 'TELEGRAPH', 'ACTIVE', 'TRANSITION_P2', 'DEAD'];                            // 沒有結束時刻；其餘一定有，而且還沒到
const STATES = ['INTRO', 'IDLE', 'ARMED', 'TRANSITION_P2', 'SEIZED', 'DEATH', 'DEAD', ...MOVE_STATES, ...P3_STATES];

const moveFields = has({
  t0: num, impact: num, hit: int, locked: bool, targetId: orNull(id), zones: orNull(list(shape)), struck: list(id),
  from: orNull(has({ x: num, z: num })), parried: bool, end: num,
});
function moveOk(m, C) {
  if (!moveFields(m) || !str(m.id) || !Object.hasOwn(C.MOVES, m.id)) return false;
  const { zones, hits } = C.MOVES[m.id];
  return m.hit >= 0 && m.hit <= hits.length && (m.zones !== null || (!m.locked && m.from === null))
    && (m.zones === null || (m.zones.length === zones.length && m.zones.every((z, i) => z.type === zones[i].shape.type)));
}

const FIELDS = {
  rngDraws: int, status: oneOf('idle', 'intro', 'fighting', 'dead'), t: num, phase, hp: num, pendingP2: bool, pendingP3: bool,
  players: list(has({ id, x: num, z: num, alive: bool, threat: num })), noTargets: bool, jamsNeeded: int,
  boss: has({ x: num, z: num, yaw: num, state: oneOf(...STATES), since: num, end: orNull(num), targetId: orNull(id) }),
  gear: has({ seg: segment, n: int, innerDeg: num, inSyncAt: orNull(num), slotOpen: bool, broken: list(int) }),
  hush: orNull(has({ reason: str, from: num, until: num })), hourNext: orNull(num), armedHour: orNull(num), script: orNull(has({ H: num, i: int })),
  grid: num, lastId: orNull(str), cycle: orNull(num), pick: orNull(oneOf(0, 1)), cycleMoves: int, jamCycle: orNull(num),
  parries: list(has({ playerId: id, at: num })),
  p3: orNull(has({ windStart: num, nextWind: num, hushAt: orNull(num), arriveAt: orNull(num) })),
  swords: list(has({ id: int, slot: num, angleDeg: num, x: num, z: num, state: oneOf('ring', 'carried', 'dropped', 'lodged', 'spent'), by: orNull(id) })),
  pulls: list(has({ playerId: id, swordId: int, x: num, z: num, end: num })),
  insert: orNull(has({ playerId: id, end: num })),
  outbox: list(has({ type: str, at: num })),
};

/** data 的版本、覆寫值與血量上限由呼叫端先比對；C 是這一場的常數。 */
export function validSnapshot(data, C) {
  if (!has(FIELDS)(data) || !(data.move === null || moveOk(data.move, C))) return false;
  const { boss, swords, pulls, players } = data;
  return new Set(players.map(p => p.id)).size === players.length
    && swords.length === C.SWORD_SLOTS.length && swords.every((w, i) => w.id === i) && pulls.every(p => p.swordId in swords)
    && (UNTIMED.includes(boss.state) ? boss.end === null : boss.end !== null && boss.end > data.t)
    && !(MOVE_STATES.includes(boss.state) && data.move === null)
    && !(P3_STATES.includes(boss.state) && data.phase !== 3) && !(data.phase === 3 && data.p3 === null)
    && !(data.cycle !== null && data.pick === null)
    && (data.script === null || data.script.i >= 0);
}
