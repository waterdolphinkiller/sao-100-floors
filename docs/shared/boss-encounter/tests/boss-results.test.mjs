import assert from 'node:assert/strict';
import test from 'node:test';
import { bossReceiptView, bossResultView } from '../boss-results.mjs';

const item = { id: 'material', name: 'Membrane', qty: 3 };

test('the view uses the supplied roster, including empty, solo and larger parties', () => {
  for (const size of [0, 1, 2, 3, 12]) {
    const participants = Array.from({ length: size }, (_, n) => ({ id: `p${n}`, name: `Player ${n}`, damage: n + 1 }));
    const view = bossResultView({ lang: 'en', floor: 100, outcome: 'victory', participants });
    assert.equal(view.participants.length, size);
    assert.equal(view.floorLabel, 'Floor 100');
    assert.equal(view.participants.find(row => row.top)?.id, size ? `p${size - 1}` : undefined);
    assert.equal(view.receipt.visible, false);
  }
});

test('an AI last hit shows the actual participant, and omitted damage is not assigned a share', () => {
  const participants = [{ id: 'hero', name: 'Hero' }, { id: 'ally', name: 'Ally' }];
  const winner = { attackerId: 'ally', playerControlled: false };
  const view = bossResultView({ outcome: 'victory', participants, winner, stats: [{ label: 'Time', value: 0 }] });
  assert.equal(view.winner.name, 'Ally');
  assert.equal(view.winner.ai, true);
  assert.deepEqual(view.participants.map(row => row.share), [0, 0]);
  assert.equal(view.stats[0].value, 0);
  assert.equal(bossResultView({ outcome: 'victory', participants, winner: { attackerId: 'missing' } }).winner, null);
  assert.equal(bossResultView({ outcome: 'defeat', participants, winner }).winner, null);
});

test('only a committed receipt can render items or an unlock notice', () => {
  for (const status of [undefined, 'pending', 'claimed', 'failed', 'unavailable', 'replaced', 'practice']) {
    const view = bossReceiptView({ status, items: [item], unlockedFloor: 16, retry: true }, 'en');
    assert.deepEqual(view.items, []);
    assert.ok(!view.message.includes('16'));
    assert.equal(view.retry, status === 'failed');
  }
  assert.deepEqual(bossReceiptView({ status: 'committed', items: [item], unlockedFloor: 16 }, 'en'), {
    state: 'committed', items: [item], message: 'Floor 16 unlocked', retry: false, visible: true,
  });
  assert.equal(bossReceiptView({ status: 'committed', items: [] }).visible, false);
  assert.equal(bossResultView({ outcome: 'defeat', receipt: { status: 'committed', items: [item] } }).receipt.visible, false);
});
