// 在 The Seed 裡：短句及接在任務、姓名前面的提示也要譯。AI-assisted；human_reviewed: false
import assert from 'node:assert/strict';
import { QUESTS } from './quests.js';

for (const lang of ['en', 'ja']) {
  globalThis.location = { search: '?lang=' + lang };
  const { t } = await import('./i18n.js?' + lang);
  const dict = (await import('./i18n-' + lang + '.js')).default;
  for (const s of ['本層任務', '就在附近', '載入中……', '前進', '說話', '已完成', '進城找凜', '旅店內・凜',
    '回鍛冶場，點「訂製」請托爾格打造逆鬃', '進洞，到最深處的舊巢石室找調查隊留下的東西']) {
    assert.ok(dict[s], lang + ': ' + s);
    assert.equal(t(s), dict[s]);
  }
  for (const s of ['一樓・凜', '二樓・凜']) assert.equal(t(s), dict[s]);
  const step = QUESTS[0].steps[0].text;
  for (const prefix of ['一樓・', '二樓・', '先出洞・']) {
    assert.equal(t(prefix + step), dict[prefix] + dict[step]);
  }
}
