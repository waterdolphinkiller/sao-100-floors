// 鏽風鎮的日常：誰在哪裡、手上做什麼，依塔鐘與風暴改變。白天漢克在街上搬貨、朵特在馬欄刷馬、奈兒守著雜貨舖；
// 太陽下山，人都往乾井酒館走。活動（滿杯大賽等）可以用 hold() 借走一個人，結束再 free()。
// ai_assisted: true，human_reviewed: false。
import * as THREE from 'three';
import { createFolk, FOLK } from './townsfolk.js';
import { createHorse } from './horse.js';
import { DECK } from './town.js';
import { BAR } from './saloon.js';
import { CORRAL, tr } from './data.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = THREE.MathUtils.clamp;
export const PEOPLE = {
  owen: { name: { zh: '歐文', en: 'Owen' }, role: { zh: '乾井酒館老闆', en: 'Saloon keeper' }, lines: [
    { zh: '要參賽就靠過來，杯子我擦好了。', en: 'Come closer if you want in. The mugs are clean.' }, { zh: '龍頭別一次轉到底，泡沫會比酒先滿。', en: 'Do not open the tap all the way. Foam wins that race.' }, { zh: '這一桶沒酒精，仙人掌和烤麥煮的。警長值勤也喝。', en: 'No alcohol in this one. Cactus and roast barley. The sheriff drinks it on duty.' }] },
  lulu: { name: { zh: '露露', en: 'Lulu' }, role: { zh: '琴師', en: 'Pianist' }, lines: [
    { zh: '下一首要快的還是慢的？', en: 'Fast one next, or slow?' }, { zh: '沙子跑進琴裡，有三個鍵只肯在晴天出聲。', en: 'Sand got into the piano. Three keys only work on clear days.' }] },
  hank: { name: { zh: '漢克', en: 'Hank' }, role: { zh: '搬貨工', en: 'Hauler' }, lines: [
    { zh: '我喝得快，就是瞄不準。', en: 'I drink fast. I just cannot aim.' }, { zh: '吧台中段那塊油最滑，杯子一上去就停不住。', en: 'The middle of the bar is slick. A mug will not stop there.' }, { zh: '旅店那箱肥皂重得要命，誰家要洗那麼多澡。', en: 'That crate of soap for the inn weighs a ton. Who bathes that much?' }] },
  dot: { name: { zh: '朵特', en: 'Dot' }, role: { zh: '馬伕', en: 'Stable hand' }, lines: [
    { zh: '馬先認手，再認人。手心攤平。', en: 'A horse knows your hand before your face. Keep the palm flat.' }, { zh: '旗子往哪邊飄，刃就往哪邊偏。丟之前先看一眼。', en: 'Whichever way the flag blows, your blade drifts. Look before you throw.' }, { zh: '風大的日子馬會先靠到南邊去，比旗子還準。', en: 'On windy days the horses drift south first. Better than any flag.' }] },
  silas: { name: { zh: '賽拉斯', en: 'Silas' }, role: { zh: '退休信差', en: 'Retired courier' }, lines: [
    { zh: '送了三十年信，地址倒是一個都沒忘。', en: 'Thirty years of letters, and I still know every address.' }, { zh: '牌別給我看，我會忍不住說出來。', en: 'Do not show me your cards. I will say them out loud.' }, { zh: '鐵鏽味重了。再一個鐘頭，記得關窗。', en: 'The rust smell is heavier. Shut your windows within the hour.' }] },
  nell: { name: { zh: '奈兒', en: 'Nell' }, role: { zh: '雜貨舖老闆', en: 'Storekeeper' }, lines: [
    { zh: '水放陰影裡，繩子多買一捆。', en: 'Keep your water in the shade. Buy one more coil of rope.' }, { zh: '旗子一倒，我就收攤。', en: 'When the flag drops, I close.' }, { zh: '鞋裡那些沙，倒在門外。', en: 'Empty that sand out of your boots outside.' }] },
};
export const HORSES = [ // at：站的位置與方向；roam：在馬欄裡自己走動
  { id: 'wheat', name: { zh: '麥子', en: 'Wheat' }, coat: 'chestnut', saddled: true, blaze: true, socks: 5, seed: 1, at: [-7.35, 98.2, -Math.PI / 2] }, { id: 'ashline', name: { zh: '灰線', en: 'Ashline' }, coat: 'grey', saddled: true, seed: 4, socks: 0, at: [7.3, 91.2, Math.PI / 2] },
  { id: 'nail', name: { zh: '小釘', en: 'Little Nail' }, coat: 'bay', blaze: true, seed: 2, socks: 10, scale: .92, at: [CORRAL.x0 + 5.6, 37.4, .35], groomed: true }, { id: 'dusk', name: { zh: '晚班', en: 'Night Shift' }, coat: 'black', seed: 7, socks: 0, roam: [23, 41] }, { id: 'dune', name: { zh: '沙丘', en: 'Dune' }, coat: 'dun', blaze: true, seed: 5, socks: 3, roam: [20, 42.5] },
];

export function createLife({ scene, world, pools, floorAt, player, clock }) {
  const S = world.spots.saloon, Y = -S.side * Math.PI / 2, loc = (x, z, y = DECK) => S.at(x, y, z), folk = {}, horses = []; let mode = '', cheerT = 0, busy = false, T = 0;
  const inn = (x, z, phi, sec, arms, o, base = 'stand') => ({ p: loc(x, z), yaw: phi + Y, sec, arms, o, base }), out = (x, z, yaw, sec, arms, o = {}, base = 'stand') => ({ p: v3(x, floorAt(x, z, 1), z), yaw, sec, arms, o, base });
  const seat = (i, arms, o) => { const s = world.spots.seats[i]; return { p: s.p.clone(), yaw: s.yaw, sec: 1e9, arms, o: { seat: .47, top: .79, far: .37, ...o }, base: 'sit' }; }, stool = (i, arms, o) => inn(world.spots.stools[i], BAR.z + .82, Math.PI, 1e9, arms, { seat: .745, feet: .27, reach: .2, top: BAR.top - DECK, far: .48, ...o }, 'sit');
  const keep = [inn(1.1, -9.8, 0, 9, 'wipe', { top: BAR.top - DECK }), inn(2.55, -10.38, Math.PI, 5, 'pour', {}), inn(-2.2, -10.25, Math.PI, 6, 'polish', {}), inn(-3.4, -9.8, 0, 8, 'rest', { top: BAR.top - DECK, far: .4 }), inn(-1, -9.8, 0, 7, 'wipe', { top: BAR.top - DECK })];
  const piano = [{ p: world.spots.piano.p.clone(), yaw: world.spots.piano.yaw, sec: 1e9, arms: 'piano', o: { seat: .52, top: .76, far: .42, beat: 2.4 }, base: 'sit' }], brush = HORSES[2].at;
  const PLAN = {
    day: { owen: keep, lulu: piano, silas: [seat(1, 'cards')], hank: [out(5.4, 63, -2.4, 4, 'belt'), out(-5.8, 79, -1.6, 7, 'hip'), out(-2.2, 99.5, 0, 1, 'relax'), out(5.6, 109.4, .9, 8, 'shade'), out(3.4, 96, 2.6, 2, 'relax'), out(4.6, 76, 1.5, 6, 'belt')], dot: [out(brush[0] - .95, brush[1] + .1, Math.PI / 2 - .1, 26, 'wipe', { top: 1.2 }), out(brush[0] - 1.25, brush[1] + 1.3, .8, 9, 'hip')], nell: [out(-11.6, 88.9, Math.PI / 2, 22, 'cross'), out(-11.4, 84.2, Math.PI / 2 + .3, 12, 'shade')] },
    eve: { owen: keep, lulu: piano, silas: [seat(1, 'cards')], dot: [seat(3, 'cards')], hank: [stool(4, 'drink')], nell: [seat(12, 'drink', { cycle: 12 })] },
    storm: { owen: keep, lulu: piano, silas: [seat(1, 'cards')], dot: [seat(3, 'cards')], hank: [stool(4, 'drink')], nell: [seat(12, 'drink', { cycle: 12 })] },
  };
  for (const id of FOLK) { const q = createFolk(id), s = { x: 0, z: 0, r: .34, off: true }; Object.assign(q, { pos: q.group.position, yaw: 0, stops: [], i: 0, leg: false, wait: 0, held: false, solid: s, tell: 0 }); world.solids.push(s); scene.add(q.group); q.snap(1); folk[id] = q; }
  for (const d of HORSES) { const h = createHorse(d), [x, z] = d.at || d.roam; h.group.position.set(x, floorAt(x, z, 1), z); h.group.rotation.y = d.at ? d.at[2] : d.seed; h.update(1, .016); scene.add(h.group); pools.adopt(h.group, { near: 17, max: 130 }); h.dye(); Object.assign(h, { d, pos: h.group.position, yaw: h.group.rotation.y, goal: null, wait: 4 + d.seed, love: 0, solid: { x, z, r: .62 } }); world.solids.push(h.solid); horses.push(h); }
  const ease = (q, s) => { q.leg = false; q.wait = s.sec * (.75 + Math.random() * .5); q.base = s.base; q.arms = s.arms; q.o = { ...s.o }; };
  const place = (q, s) => { q.pos.copy(s.p); q.yaw = s.yaw; q.group.rotation.y = q.yaw; ease(q, s); q.snap(T + 3); };
  function arrange(m) { mode = m; for (const id of FOLK) { const q = folk[id]; q.stops = PLAN[m][id]; q.i = 0; if (!q.held) place(q, q.stops[0]); } }
  const wants = () => (world.storm.v > .5 ? 'storm' : clock.time.hours > 6.4 && clock.time.hours < 17.4 ? 'day' : 'eve');
  const hidden = q => { const d = Math.hypot(q.pos.x - player.pos.x, q.pos.z - player.pos.z), room = world.roomAt(q.pos.x, q.pos.z), mine = world.roomAt(player.pos.x, player.pos.z); return d > 34 || room !== mine; };
  const head = v3(), far = v3();
  const api = {
    folk, horses, PEOPLE, get mode() { return mode; },
    /** 換時段：平常等玩家看不到才換位置，now 為立刻換 */
    arrange(now) { const m = wants(); if (m !== mode && (now || !mode || (!busy && Object.values(folk).every(hidden)))) arrange(m); },
    hold(id) { const q = folk[id]; q.held = true; q.leg = false; q.look = null; return q; },
    put(q, p, yaw, base, arms, o = {}) { q.pos.copy(p); q.yaw = yaw; q.group.rotation.y = yaw; q.base = base; q.arms = arms; q.o = o; q.snap(T + 3); },
    free(id) { const q = folk[id]; if (!q.held) return; q.held = false; q.joy = 0; q.look = null; q.i = 0; place(q, q.stops[0]); }, set busy(b) { busy = b; },
    /** 屋裡的人一起叫好 */
    cheer(sec = 2.4, big = false) { cheerT = sec; for (const id of FOLK) { const q = folk[id]; if (q.held || id === 'lulu' || q.pos.distanceTo(player.pos) > 16) continue; if (!q.was) q.was = { arms: q.arms, o: q.o }; q.joy = 1; q.arms = big || q.seed % 2 > 1 ? 'cheer' : 'clap'; if (q.base === 'sit') q.o = { ...q.o, one: false }; } },
    /** 靠得最近、能說話的人或能摸的馬 */
    near(max = 2.6) { let best = null, d0 = max; for (const id of FOLK) { const q = folk[id]; if (q.held) continue; const reach = id === 'owen' ? 2.3 : 0, d = Math.hypot(q.pos.x - player.pos.x, q.pos.z - player.pos.z) - reach * .5; if (d < d0 && Math.abs(q.pos.y - player.pos.y) < 1.2) { d0 = d; best = { kind: 'folk', id, q }; } } for (const h of horses) { const x = h.pos.x + Math.sin(h.yaw) * .9, z = h.pos.z + Math.cos(h.yaw) * .9, d = Math.hypot(x - player.pos.x, z - player.pos.z); if (d < d0 - .2) { d0 = d; best = { kind: 'horse', id: h.d.id, h }; } } return best; },
    say(id) { const q = folk[id], P = PEOPLE[id]; q.n = ((q.n ?? -1) + 1) % P.lines.length; q.tell = 4.6; return { q, name: tr(P.name), text: tr(P.lines[q.n]) }; },
    pet(h) { h.love = 6; h.base = 'stand'; h.wait = 7; h.goal = null; },
    update(t, dt, cam) {
      T = t; if ((api.tick = (api.tick || 0) - dt) < 0) { api.tick = 1.2; api.arrange(false); }
      if (cheerT > 0 && (cheerT -= dt) <= 0) for (const q of Object.values(folk)) if (q.was) { q.arms = q.was.arms; q.o = q.was.o; q.joy = 0; q.was = null; }
      const inside = !!world.roomAt(player.pos.x, player.pos.z);
      for (const q of Object.values(folk)) {
        const dx = q.pos.x - cam.x, dz = q.pos.z - cam.z, d = Math.hypot(dx, dz), room = q.pos.x < -12.6 && q.pos.y > .2; q.group.visible = d < (room && !inside ? 34 : 90); q.solid.off = q.base === 'sit' || !q.group.visible || q.held; q.solid.x = q.pos.x; q.solid.z = q.pos.z; if (!q.group.visible) continue;
        if (!q.held && q.stops.length) {
          const s = q.stops[q.i]; if (q.leg) { far.subVectors(s.p, q.pos).setY(0); const l = far.length(), a = Math.atan2(far.x, far.z), e = wrap(a - q.yaw); q.yaw += e * Math.min(1, dt * 5); const blocked = Math.hypot(player.pos.x - q.pos.x, player.pos.z - q.pos.z) < 1 && Math.abs(wrap(Math.atan2(player.pos.x - q.pos.x, player.pos.z - q.pos.z) - q.yaw)) < 1; q.speed += ((blocked ? 0 : Math.min(1.25, l * 2 + .2) * clamp(1.2 - Math.abs(e), .1, 1)) - q.speed) * Math.min(1, dt * 5); if (l < .09) ease(q, s); else { q.base = q.speed > .12 ? 'walk' : 'stand'; q.pos.x += Math.sin(q.yaw) * q.speed * dt; q.pos.z += Math.cos(q.yaw) * q.speed * dt; q.pos.y = floorAt(q.pos.x, q.pos.z, q.pos.y); } }
          else { q.yaw += wrap(s.yaw - q.yaw) * Math.min(1, dt * 5); if (q.tell <= 0 && q.stops.length > 1 && (q.wait -= dt) < 0) { q.i = (q.i + 1) % q.stops.length; q.leg = true; q.arms = 'relax'; q.o = {}; q.speed = 0; } }
        }
        q.group.rotation.y = q.yaw; q.tell = Math.max(0, q.tell - dt); q.talk = q.tell > 1 ? 1 : 0; const pd = q.pos.distanceTo(player.pos); if (!q.held) q.look = (q.tell > 0 || (pd < 3.4 && !['piano', 'pour', 'cards'].includes(q.arms))) ? head.copy(player.pos).setY(player.pos.y + 1.62) : null;
        if (d < 30 || (q.skip = !q.skip)) q.update(t, d < 30 ? dt : dt * 2);
      }
      const C = CORRAL; for (const h of horses) {
        const d = Math.hypot(h.pos.x - cam.x, h.pos.z - cam.z); h.group.visible = d < 125; if (!h.group.visible) continue; h.love = Math.max(0, h.love - dt);
        if (h.d.roam && !h.out && !h.held) { if (h.goal) { far.set(h.goal.x - h.pos.x, 0, h.goal.z - h.pos.z); const l = far.length(), e = wrap(Math.atan2(far.x, far.z) - h.yaw); h.yaw += clamp(e, -.75 * dt, .75 * dt); h.speed += ((Math.min(.95, l * .7 + .1) * clamp(1.15 - Math.abs(e) * .8, .22, 1)) - h.speed) * Math.min(1, dt * 2.4); h.pos.x += Math.sin(h.yaw) * h.speed * dt; h.pos.z += Math.cos(h.yaw) * h.speed * dt; h.pos.x = clamp(h.pos.x, C.x0 + 1.5, C.x1 - 1.5); h.pos.z = clamp(h.pos.z, C.z0 + 1.4, C.z1 - 1.4); for (const o of horses) if (o !== h) { const ax = h.pos.x - o.pos.x, az = h.pos.z - o.pos.z, m = Math.hypot(ax, az); if (m < 2.2 && m > .01) { h.pos.x += ax / m * (2.2 - m) * dt * 2; h.pos.z += az / m * (2.2 - m) * dt * 2; } } h.pos.y = floorAt(h.pos.x, h.pos.z, 1); h.base = 'walk'; if (l < .5 || (h.wait -= dt) < 0) { h.goal = null; h.base = Math.random() < .75 ? 'graze' : 'stand'; h.wait = 9 + Math.random() * 14; h.speed = 0; } }
          else if ((h.wait -= dt) < 0) { h.goal = { x: C.x0 + 2.6 + Math.random() * (C.x1 - C.x0 - 6.4), z: C.z0 + 5 + Math.random() * (C.z1 - C.z0 - 7) }; h.wait = 24; } }
        h.group.rotation.y = h.yaw; h.solid.x = h.pos.x; h.solid.z = h.pos.z; if (d < 40 || (h.skip = !h.skip)) h.update(t, d < 40 ? dt : dt * 2);
      }
    },
  };
  /** 把馬牽著走；free() 後回到馬欄 */
  api.lead = id => { const h = horses.find(q => q.d.id === id), [x, z] = h.d.at || h.d.roam; h.held = true; h.solid.off = true; h.speed = 0; return { pos: h.pos, g: h.group, home: { x, y: h.pos.y, z, h: 2.6 }, turn(a) { h.yaw = a; }, p: { arms: '', o: {}, get base() { return h.base; }, set base(v) { h.base = v === 'stand' ? 'stand' : 'walk'; }, get speed() { return h.speed; }, set speed(v) { h.speed = v; } }, free() { h.held = false; h.solid.off = false; h.out = null; back(h); } }; };
  /** 跑出馬欄的馬：s 為 { id, x, z }；沒有就全部回到馬欄 */
  api.stray = s => { for (const h of horses) { if (h.held) continue; if (s && h.d.id === s.id) { if (!h.out) { h.out = s; h.goal = null; h.speed = 0; h.base = 'stand'; h.yaw = 2.2; h.pos.set(s.x, floorAt(s.x, s.z, 1), s.z); } } else if (h.out) { h.out = null; back(h); } } };
  function back(h) { const [x, z] = h.d.at || h.d.roam; h.pos.set(x, floorAt(x, z, 1), z); h.goal = null; h.base = 'stand'; h.speed = 0; h.wait = 6; }
  api.arrange(true); return api;
}
