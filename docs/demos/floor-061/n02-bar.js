import * as THREE from 'three';
import { createBossEncounter } from '../../shared/boss-encounter/encounter.mjs';
import { mountBossHud } from '../../shared/boss-encounter/boss-hud.mjs';

const PHASES = {
  zh: ['掠水試探', '花落滿湖', '彩翼狂舞'],
  en: ['Skimming the lake', 'Petals over the lake', 'Stained-wing frenzy'],
};

export function buildN02Bar({ renderer, root, name, lang, skin }) {
  const doc = root.ownerDocument;
  for (const file of ['../../shared/ui-skin/skin.css', '../../shared/ui-skin/holo.css', '../../shared/boss-encounter/boss-hud.css', './n02-bar.css']) {
    const url = new URL(file, import.meta.url).href;
    if ([...doc.styleSheets].some(sheet => sheet.href === url)
        || [...doc.querySelectorAll('link[rel="stylesheet"]')].some(link => link.href === url)) continue;
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    doc.head.append(link);
  }
  root.dataset.uiSkin = skin === 'white' ? 'white' : 'holo';
  root.classList.add('n02-king');
  const english = lang === 'en';
  const phases = english ? PHASES.en : PHASES.zh;
  const boss = createBossEncounter({ max: 1, bars: name.bars, phases });
  const hud = mountBossHud(root, { name: english ? name.en + ', ' + name.sub : name.zh, locale: lang });
  const hard = doc.createElement('span');
  hard.className = 'n02-difficulty';
  hard.textContent = english ? 'Hard' : '困難';
  hud.root.querySelector('.n02-title').append(hard);
  hud.render(boss.reset());
  const at = new THREE.Vector4(-0.3, 0.8, 0.3, 0.9);
  let announced = false;

  function show(visible) {
    // 保留血環飛行的落點尺寸，即使平面的 HUD 還沒出現。
    hud.setVisible(visible, true);
    if (visible === announced) return;
    announced = visible;
    root.setAttribute('aria-hidden', String(!visible));
  }

  return {
    // 只在原本的登場血環飛行時讀定位。其餘時間 HUD 由 DOM 畫。
    get ndc() {
      const panel = hud.track.getBoundingClientRect();
      const screen = renderer.domElement.getBoundingClientRect();
      if (!screen.width || !screen.height || !panel.width) return at;
      return at.set(
        ((panel.left - screen.left) / screen.width) * 2 - 1,
        1 - ((panel.bottom - screen.top) / screen.height) * 2,
        ((panel.right - screen.left) / screen.width) * 2 - 1,
        1 - ((panel.top - screen.top) / screen.height) * 2,
      );
    },
    set(hp, clean = false) {
      hud.render(boss.set(hp, { phase: clean ? 1 : boss.view.phase, reset: clean }));
    },
    setPhase(phase) { hud.render(boss.set(boss.view.hp, { phase })); },
    step(_dt, visible) { show(visible); },
    hide() { show(false); },
    draw() {},
  };
}
