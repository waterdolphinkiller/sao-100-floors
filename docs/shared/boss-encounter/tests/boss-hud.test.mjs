import assert from 'node:assert/strict';
import test from 'node:test';
import { barShares } from '../boss-hud.mjs';
import { createBossEncounter } from '../encounter.mjs';

test('each life has its own bar and the first one empties first', () => {
  assert.deepEqual(barShares({ bars: 4, left: 4, share: 1 }), [1, 1, 1, 1]);
  assert.deepEqual(barShares({ bars: 4, left: 3, share: 0.25 }), [0, 0.25, 1, 1]);
  assert.deepEqual(barShares({ bars: 4, left: 1, share: 0.5 }), [0, 0, 0, 0.5]);
});

test('a defeated boss leaves every bar empty', () => {
  assert.deepEqual(barShares({ bars: 3, left: 0, share: 0 }), [0, 0, 0]);
});

test('the drawn bars always add up to the health that is left', () => {
  const encounter = createBossEncounter({ max: 700, bars: 7, phases: ['I'] });
  for (const hp of [700, 699, 600, 599, 350, 101, 100, 1, 0]) {
    const view = encounter.set(hp);
    const total = barShares(view).reduce((sum, share) => sum + share, 0);
    assert.ok(Math.abs(total / 7 - hp / 700) < 1e-9, `hp ${hp} drew ${total}`);
  }
});
