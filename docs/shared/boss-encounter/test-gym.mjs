import { memoryAdapter, openSave } from '../aincrad-save/save.js';
import { createBossEncounter } from './encounter.mjs';
import { mountBossHud } from './boss-hud.mjs';
import { createBossResults } from './boss-results.mjs';
import { settleBossVictory } from './settlement.mjs';

const config = { max: 420000, bars: 7, phases: ['掠水試探', '花落滿湖', '彩翼狂舞'] };
const boss = createBossEncounter(config);
const hud = mountBossHud(document.querySelector('.mount'), { name: '漣漪蜻王' });
const receipt = document.getElementById('receipt');
const arena = document.querySelector('.arena');
let save = openDemoSave();
let pending = false;
const results = createBossResults({
  dialog: document.getElementById('results'),
  dismissAction: 'close',
  onAction: action => { results.hide(); if (action === 'again') { reset(); actions.enter(); } },
});

// 示範資料。獎勵在存檔確認後才亮，這裡用計時器代替。
function showResults() {
  results.show({
    floor: 61, outcome: 'victory', boss: '漣漪蜻王',
    participants: [{ id: 'hero', name: '玩家', damage: 231000 }, { id: 'ally', name: '隊友', role: '電腦隊友', damage: 189000 }],
    winner: { attackerId: 'hero', playerControlled: true },
    stats: [{ label: '用時', value: '3:52' }, { label: '最高一擊', value: '7,947' }, { label: '精準彈反', value: 6 }, { label: '倒下', value: 0 }],
    actions: [{ id: 'again', label: '再打一次', primary: true }, { id: 'close', label: '離開' }],
    receipt: { status: 'pending' },
  });
  setTimeout(() => results.receipt({
    status: 'committed', unlockedFloor: 62,
    items: [{ id: 'membrane', name: '漣漪膜翅片', qty: 3 }, { id: 'blade', name: '湖光', qty: 1, detail: '最後一擊獎勵' }],
  }), 1700);
}

function openDemoSave() {
  return openSave({ floor: 61, adapter: memoryAdapter(), channel: null, legacy: null, mirror: false });
}

function reset() {
  save.close();
  save = openDemoSave();
  hud.render(boss.reset());
  hud.setVisible(true);
  receipt.textContent = '結算尚未提交';
}

async function submit(fault = false) {
  if (!boss.view.defeated) { receipt.textContent = '擊破後才能提交結算'; return; }
  pending = true;
  try {
    const result = await settleBossVictory(save, {
      bossId: 'f061-ripplewing', defeated: boss.view.defeated, winner: 'player',
      award(w) {
        w.addCol(1);
        if (fault) throw new Error('test settlement failure');
      },
    });
    const { doc } = await save.load();
    if (!result.ok) {
      receipt.textContent = `結算未寫入，測試獎勵仍為 ${doc?.player.col ?? 0} 珂爾`;
      return;
    }
    receipt.textContent = result.firstClear ? `已提交，測試獎勵 ${doc.player.col} 珂爾`
      : `這筆結算已提交，測試獎勵仍為 ${doc.player.col} 珂爾`;
  } finally {
    pending = false;
  }
}

const actions = {
  enter: () => { hud.setVisible(false); hud.setVisible(true); },
  results: showResults,
  hit: () => hud.render(boss.set(boss.view.hp - 19000)),
  break: () => hud.render(boss.set(Math.max(0, (boss.view.left - 1) * config.max / config.bars))),
  phase: () => {
    if (boss.view.defeated || boss.view.phase === config.phases.length) return;
    const threshold = boss.view.phase === 1 ? .6 : .25;
    hud.render(boss.set(Math.min(boss.view.hp, config.max * threshold - 1), { phase: boss.view.phase + 1 }));
  },
  defeat: () => hud.render(boss.set(0)),
  settle: submit,
  fail: () => submit(true),
  reset,
};

document.querySelector('.actions').addEventListener('click', event => {
  const action = event.target.closest('[data-act]')?.dataset.act;
  if (!pending && Object.hasOwn(actions, action)) actions[action]();
});
for (const look of document.querySelectorAll('[data-look]')) {
  look.addEventListener('click', () => {
    document.documentElement.dataset.uiSkin = look.dataset.look;
    for (const other of document.querySelectorAll('[data-look]')) other.setAttribute('aria-pressed', other === look);
  });
}
document.querySelector('.lighting').addEventListener('click', event => {
  const light = arena.classList.toggle('light');
  event.currentTarget.setAttribute('aria-pressed', light);
  event.currentTarget.textContent = light ? '回到暗景' : '明亮背景';
});

reset();
