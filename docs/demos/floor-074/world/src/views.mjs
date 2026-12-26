// High places to look out from: names over what can be seen, the bell of Kamdet, and a count of the places already climbed.
// Places come from data/world.json (`views`). ai_assisted: true, human_reviewed: true
import * as THREE from 'three';
const SEEN = [['迷宮塔', 'Labyrinth Tower', 600, 235, -840], ['迷宮入口', 'Labyrinth Entrance', 564, 66, -780], ['藍花草甸', 'Blue Meadow', 300, 44, -590], ['林地測繪區', 'Woodland Survey Way', -140, 48, -280], ['沉柱遺跡', 'Sunken Colonnade', -336, 46, -468], ['風車丘', 'Windmill Knoll', -396, 50, 268], ['鏡灣湖', 'Mirrorbay Lake', -40, 8, 330], ['風脊望台', 'Windridge Lookout', -940, 84, -60], ['丘陵路口', 'Hillway Crossing', -520, 28, 190], ['鐘樓', 'Bell Tower', -664.9, 33, 755.8], ['中央廣場', 'Central Plaza', -654, 9, 786], ['南城門', 'South Gate', -650, 17, 878], ['琥珀鑰匙旅店', 'Amber Key Inn', -644, 14, 835]];
export function createViews({ world, kit, sound, onSwing = () => {} }) {
  const box = document.createElement('div'); box.id = 'views'; box.hidden = true; box.setAttribute('aria-hidden', 'true'); const tags = SEEN.map(() => { const t = document.createElement('span'); t.append(document.createElement('b'), document.createElement('small')); box.append(t); return t; }); document.querySelector('#hud').append(box);
  const bell = kit.moving.bell?.[0], base = bell?.matrix.clone(), M = new THREE.Matrix4(), v = new THREE.Vector3(), list = world.views; let open = null, start = null, swing = 0, speed = 0, t = 0;
  return {
    list, get open() { return open; }, bellAt: base ? new THREE.Vector3().setFromMatrixPosition(base) : null,
    at: p => list.find(o => Math.abs(p.y - o.y) < 1.6 && Math.hypot(p.x - o.at[0], p.z - o.at[1]) < 4.2) ?? null,
    look(o, p) { open = o; start = { x: p.x, z: p.z }; box.hidden = false; t = 0; }, close() { open = null; box.hidden = true; },
    ring() { speed += 1.9; sound.ui('bell-kamdet', { gain: 1 }); onSwing(); },
    update(dt, p, camera, en, w, h) {
      if (bell && (Math.abs(swing) > 1e-3 || Math.abs(speed) > 1e-3)) { speed += (-swing * 9.5 - speed * .42) * dt; swing += speed * dt; bell.set(M.copy(base).multiply(new THREE.Matrix4().makeRotationX(swing))); }
      if (!open) return; if (Math.hypot(p.x - start.x, p.z - start.z) > 3.2 || Math.abs(p.y - open.y) > 2.5) { this.close(); return; } t += dt; camera.updateMatrixWorld(); const put = [];
      SEEN.forEach(([zh, e, x, y, z], i) => { const d = Math.hypot(x - camera.position.x, z - camera.position.z), tag = tags[i]; v.set(x, y, z).project(camera); if (v.z > 1 || Math.abs(v.x) > .94 || v.y > .86 || v.y < -.8 || d < 22 || (v.x * .5 + .5) * w < 270 && (-v.y * .5 + .5) * h < 190 || (v.x * .5 + .5) * w > w - 190 && (-v.y * .5 + .5) * h < 220) { tag.style.opacity = 0; return; } put.push({ tag, x: (v.x * .5 + .5) * w, y: (-v.y * .5 + .5) * h, d, name: en ? e : zh }); });
      put.sort((a, b) => a.d - b.d); const done = []; for (const o of put) { let y = o.y - 16; while (done.some(q => Math.abs(q.x - o.x) < 120 && Math.abs(q.y - y) < 36)) y -= 38; done.push({ x: o.x, y }); o.tag.children[0].textContent = o.name; o.tag.children[1].textContent = o.d > 999 ? `${(o.d / 1000).toFixed(1)} km` : `${Math.round(o.d / 10) * 10} m`; o.tag.style.transform = `translate(${o.x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; o.tag.style.opacity = Math.min(1, t * 2.5); }
    }, dispose() { box.remove(); },
  };
}
