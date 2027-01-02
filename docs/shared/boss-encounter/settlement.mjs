// 實際發放由接入者提供；S06 在同一個交易核對 first-clear、寫入通關與發放獎勵。
const ALREADY = 'boss-reward-already-committed';
const BOSS_ID = /^[a-z0-9][a-z0-9_.-]{0,39}$/;

export async function settleBossVictory(save, { bossId, defeated, winner = null, award, awardLastAttack }) {
  if (defeated !== true || typeof bossId !== 'string' || !BOSS_ID.test(bossId) || typeof award !== 'function') {
    return { ok: false, reason: 'invalid-boss-result' };
  }
  const grant = (callback, w) => {
    const granted = callback(w, winner);
    if (granted === false) throw new Error('boss-reward-grant-refused');
    return granted;
  };
  const result = await save.patch(w => {
    const firstClear = w.claimReward('boss.' + bossId, () => {
      w.clearBoss();
      return grant(award, w);
    });
    const lastAttack = winner?.playerControlled === true && typeof awardLastAttack === 'function'
      && w.claimReward('boss-la.' + bossId, () => grant(awardLastAttack, w));
    if (!firstClear && !lastAttack) throw new Error(ALREADY);
    return { firstClear, lastAttack };
  });
  if (result.ok) return { ok: true, ...result.value, persistent: result.persistent };
  if (result.reason === ALREADY) return { ok: true, firstClear: false, lastAttack: false };
  return { ok: false, reason: result.reason || result.status };
}
