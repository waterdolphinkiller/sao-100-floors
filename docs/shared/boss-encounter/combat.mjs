export function createBossPoise({ limit, growth = 1, recovery = 0 }) {
  if (!Number.isFinite(limit) || limit <= 0 || !Number.isFinite(growth) || growth < 1
      || !Number.isFinite(recovery) || recovery < 0) throw new TypeError('Invalid boss poise configuration');
  let value = 0;
  let threshold = limit;
  return {
    get ratio() { return value / threshold; },
    add(amount) { if (Number.isFinite(amount) && amount > 0) value = Math.min(threshold, value + amount); },
    recover(dt) { if (Number.isFinite(dt) && dt > 0) value = Math.max(0, value - recovery * dt); },
    clear() { value = 0; },
    break() {
      if (value < threshold) return false;
      value = 0;
      threshold *= growth;
      return true;
    },
    reset() { value = 0; threshold = limit; },
  };
}

export function createBossParry({ window, cooldown }) {
  if (!Number.isFinite(window) || window <= 0 || !Number.isFinite(cooldown) || cooldown < window) {
    throw new TypeError('Invalid boss parry configuration');
  }
  let actor, started = -Infinity, ready = -Infinity;
  let active = false;
  return {
    get readyAt() { return ready; },
    start(who, time) {
      if (!Number.isFinite(time) || time < ready) return false;
      actor = who;
      started = time;
      ready = time + cooldown;
      active = true;
      return true;
    },
    hit({ who, time, parryable, facing }) {
      if (!active || who !== actor || !parryable || !facing || !Number.isFinite(time)
          || time < started || time >= started + window) return false;
      active = false;
      return true;
    },
    cancel() { active = false; },
    reset() { active = false; started = ready = -Infinity; },
  };
}

// Only the accepted hit that takes positive HP to zero earns the last attack.
export function bossLastAttack(before, after, attackerId, playerControlled) {
  if (!(before > 0 && after <= 0) || !attackerId) return null;
  return Object.freeze({ attackerId, playerControlled: playerControlled === true });
}

// Returns horizontal velocity in m/s. The caller owns collision and positions.
export function resolveBodyPush(player, boss, playerRadius, bossRadius, bossFacing) {
  const dx = player.x - boss.x, dz = player.z - boss.z;
  const distance = Math.hypot(dx, dz);
  const overlap = playerRadius + bossRadius - distance;
  if (!(overlap > 0)) return { x: 0, z: 0 };
  const speed = Math.min(6, overlap * 12);
  if (distance > 1e-6) return { x: speed * dx / distance, z: speed * dz / distance };
  const yaw = Number.isFinite(bossFacing) ? bossFacing : 0;
  return { x: speed * Math.sin(yaw), z: speed * Math.cos(yaw) };
}

export function stepBossMovement(x, z, vx, vz, dt, canMove) {
  const dx = vx * dt, dz = vz * dt;
  if (!Number.isFinite(dx) || !Number.isFinite(dz) || !(dt > 0)) return [x, z];
  const length = Math.hypot(dx, dz);
  if (!length) return [x, z];
  const steps = Math.ceil(length / 0.22);
  const a = dx / steps, b = dz / steps;
  for (let i = 0; i < steps; i++) {
    if (canMove(x, z, x + a, z + b)) { x += a; z += b; continue; }
    if (a && canMove(x, z, x + a, z)) x += a;
    if (b && canMove(x, z, x, z + b)) z += b;
  }
  return [x, z];
}
