// 巨蜂、巨蜈與守層毒蠍。部位由 assets/bake-creatures.py 雕塑，動作由姿勢函式每幀計算。+Z 是正前方。
import * as THREE from 'three';
import { loadParts, sculptMat, limb, disposeCreature } from './sculpted.js';

const G = await loadParts(new URL('./assets/creatures.glb', import.meta.url).href);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .12, ...o });
const S = new THREE.SphereGeometry(1, 20, 14), C = new THREE.CylinderGeometry(.72, 1, 1, 9), K = new THREE.ConeGeometry(1, 1, 12); for (const g of [S, C, K]) g.userData.shared = true;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), tmp2 = v3();
function part(parent, geo, mat, p, s, r = [0, 0, 0]) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = true; parent.add(m); return m; }
function put(parent, name, mat, p = [0, 0, 0], s = 1, r = [0, 0, 0]) { return part(parent, G[name], mat, p, Array.isArray(s) ? s : [s, s, s], r); }
function bone(parent, name, mat, len) { const m = put(parent, name, mat); m.userData.len = len; return m; }
const share = m => { m.userData.shared = true; return m; };
const BOSS = share(sculptMat({ micro: 'chitin', bump: .035, rep: .55, metal: .12 })), SMALL = share(sculptMat({ micro: 'chitin', bump: .008, rep: 2.2, metal: .08 })), GLOW = share(std(0x160806, { roughness: .06, emissive: 0xff5a1a, emissiveIntensity: .75 })), AMBER = share(std(0x2a0d04, { roughness: .06, emissive: 0xff7a10, emissiveIntensity: .7 }));
let mirrored = null; const flip = n => { mirrored ??= {}; if (mirrored[n]) return mirrored[n]; const g = G[n].clone().scale(-1, 1, 1), i = g.index.array; for (let q = 0; q < i.length; q += 3) [i[q], i[q + 1]] = [i[q + 1], i[q]]; g.userData = { shared: true }; return mirrored[n] = g; };
function pair(parent, name, k, mat, p = [0, 0, 0], s = 1) { return part(parent, k > 0 ? G[name] : flip(name), mat, p, [s, s, s]); }

/** 複眼：六角小眼的凹凸紋 */
let facet = null; function compound() {
  if (facet) return facet; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 17; x++) { const X = x * 8 - (y % 2) * 4, r = g.createRadialGradient(X, y * 8 + 4, .5, X, y * 8 + 4, 4.4); r.addColorStop(0, '#fff'); r.addColorStop(1, '#222'); g.fillStyle = r; g.beginPath(); g.arc(X, y * 8 + 4, 4.2, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3); return facet = share(new THREE.MeshPhysicalMaterial({ color: 0x5a150a, roughness: .2, bumpMap: t, bumpScale: 1.5, emissive: 0x8a1c08, emissiveIntensity: .35, emissiveMap: t, iridescence: .7, iridescenceIOR: 1.6 }));
}
/** 翅膜與翅脈 */
let redWing = null, wing = null; function wingParts() {
  if (wing) return wing; const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d'), W = (x, y) => [x / 1.8 * 512, 96 - y * 210]; g.fillStyle = 'rgba(255,214,150,.30)'; g.fillRect(0, 0, 512, 192); const im = g.createLinearGradient(0, 0, 512, 0); im.addColorStop(0, 'rgba(120,60,20,.45)'); im.addColorStop(.3, 'rgba(200,130,60,.12)'); im.addColorStop(1, 'rgba(150,84,30,.3)'); g.fillStyle = im; g.fillRect(0, 0, 512, 192);
  g.strokeStyle = 'rgba(48,24,12,.95)'; g.lineCap = 'round'; const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(...W(...p[0])); g.bezierCurveTo(...W(...p[1]), ...W(...p[2]), ...W(...p[3])); g.stroke(); };
  line(7, [0, 0], [.5, .3], [1.4, .37], [1.74, .12]); line(4, [0, 0], [.5, .18], [1.1, .26], [1.5, .2]); line(3, [0, 0], [.5, .06], [1.1, .08], [1.66, .02]); line(3, [0, 0], [.4, -.04], [.9, -.1], [1.4, -.13]); line(3, [0, 0], [.3, -.1], [.6, -.18], [.9, -.2]);
  for (const [a, b] of [[[.55, .17], [.62, .06]], [[.85, .22], [.8, .07]], [[1.12, .23], [1.2, .06]], [[.7, .06], [.75, -.08]], [[1.02, .06], [1.0, -.1]], [[1.32, .05], [1.25, -.12]], [[.5, -.05], [.55, -.15]], [[.85, -.09], [.8, -.19]], [[1.4, .21], [1.45, .04]]]) { g.lineWidth = 2.2; g.beginPath(); g.moveTo(...W(...a)); g.lineTo(...W(...b)); g.stroke(); }
  g.fillStyle = 'rgba(60,28,12,.9)'; g.beginPath(); g.ellipse(...W(1.28, .27), 22, 6, .1, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.5, .32, 1.5, .4, 1.75, .1); sh.bezierCurveTo(1.6, -.24, .6, -.26, 0, 0); const geo = new THREE.ShapeGeometry(sh, 14), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / 1.8, .5 + p.getY(i) * 210 / 192); p.setZ(i, Math.sin(p.getX(i) * 1.6) * .06 - p.getY(i) ** 2 * .3); } geo.rotateX(-Math.PI / 2); geo.computeVertexNormals(); geo.userData.shared = true;
  return wing = [geo, share(new THREE.MeshPhysicalMaterial({ map: t, transparent: true, roughness: .18, side: THREE.DoubleSide, depthWrite: false, iridescence: .8, iridescenceIOR: 1.4 })), share(new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false }))];
}

export function createWasp({ red = false } = {}) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); put(body, 'w_body', SMALL); const abd = new THREE.Group(); abd.position.z = -.3; body.add(abd); put(abd, 'w_abd', SMALL);
  const drop = part(abd, S, share_VENOM(), [0, -.5, -1.9], [.03, .045, .03]); // 螫針上的毒液
  const feelers = [-1, 1].map(k => { part(body, S, compound(), [k * .215, .055, .735], [.105, .165, .118]); const a = new THREE.Group(); a.position.set(k * .07, .2, .82); body.add(a); part(a, C, SMALL_DARK(), [k * .03, .13, .05], [.022, .28, .022], [.35, 0, -k * .2]); part(a, S, SMALL_DARK(), [k * .058, .27, .1], [.026, .026, .026]); part(a, C, SMALL_DARK(), [k * .12, .3, .3], [.02, .42, .02], [1.45, 0, -k * .3]); return a; });
  // 翅膀拍得太快，肉眼看到的是殘影：每片翅疊兩片半透明的前後相位
  const [wg, ...wp] = wingParts(), [wm, wf] = red ? redWing ||= wp.map((q, i) => { const n = share(q.clone()); n.color.set(i ? 0xff3a1c : 0xff5a34); return n; }) : wp, wings = []; for (const k of [-1, 1]) for (const [z, s] of [[.24, 1], [-.05, .72]]) for (const ghost of [0, 1, 2]) { const w = new THREE.Group(); w.position.set(k * .18, .28, z); const m = new THREE.Mesh(wg, ghost ? wf : wm); m.scale.set(k * s, 1, s); m.rotation.y = k * .22; w.add(m); body.add(w); wings.push([w, k, ghost, z < 0 ? .5 : 0]); }
  const legs = []; for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const l = new THREE.Group(); l.position.set(k * .2, -.22, .32 - i * .22); const m = pair(l, 'w_leg', k, SMALL, [0, 0, 0], .85 + i * .1); m.rotation.y = k * (i - 1) * .5; body.add(l); legs.push([l, k, i]); }
  g.scale.setScalar(1.25); let lag = 0;
  return { group: g, height: 2.6, dispose: () => disposeCreature(g),
    pose(t, { move = 'dive', tell = 0, strike = 0, dead = 0, k = 0, flinch = 0, look = 0, slide = 0, speed = 0, dt = 0 }) {
      const dive = move === 'dive', gust = move === 'gust', sting = move === 'sting', live = 1 - dead, e = tell * tell * (3 - 2 * tell); lag += (speed - lag) * Math.min(1, dt * 4);
      // 拍翅：扇風時幅度變大、頻率變低，看得出一下一下的動作
      for (const [w, q, ghost, ph] of wings) { const slow = gust ? Math.max(e, strike) : 0, f = Math.sin(t * (95 - slow * 72) + ph - ghost * .55); w.rotation.z = q * (.15 + f * (.75 + slow * .3)) * live + q * dead * -.9; w.rotation.y = q * (gust ? strike * .5 - e * .35 : dive ? strike * -.55 : 0); w.visible = !ghost || dead < .2; }
      feelers.forEach((a, i) => { a.rotation.x = Math.sin(t * 4.3 + i * 2) * .16 - e * .45 + strike * .5 + flinch * .4; a.rotation.z = Math.sin(t * 2.9 + i) * .1; });
      const shiver = e > .55 ? Math.sin(t * 70) * .012 * e : 0, hover = Math.sin(t * 2.3) * .16 + Math.sin(t * 3.7) * .05;
      body.position.set(Math.sin(t * 1.3) * .1 * live + shiver, (1.75 + hover + e * (dive ? 1.05 : gust ? .7 : .3) - strike * (dive ? .7 : sting ? .1 : .1) - flinch * .12) * live + .35 * dead, (e * (dive ? -.7 : -.45) + strike * .35 - flinch * .3) * live);
      body.rotation.x = (.1 + lag * .14 - e * (gust ? .85 : dive ? .45 : .3) + strike * (dive ? -.35 : gust ? .25 : -.45) - flinch * .4) * live + dead * .3; body.rotation.y = look * .35 * (1 - e) + dead * 1.4; body.rotation.z = dead * 2.7 - slide * .38 + Math.sin(t * 1.7) * .08;
      abd.rotation.x = e * (sting ? -.8 : dive ? .55 : .1) - strike * (sting ? 1.9 : dive ? 1.6 : .2) + Math.sin(t * 5) * .04 + lag * .12 + dead * 1.2; abd.rotation.y = Math.sin(t * 1.9) * .06 - look * .2; drop.scale.set(.03, .045 * (1 + e * 1.4), .03);
      legs.forEach(([l, q, i]) => { l.rotation.x = Math.sin(t * 3 + i + q) * .12 - lag * .35 - (dive ? strike * .7 : sting ? -strike * .8 : 0) + e * .3 + dead * 1.1; l.rotation.z = q * (-dead * .9 + (sting ? (e + strike) * .3 : 0)); });
    } };
}
let venomMat = null; function share_VENOM() { return venomMat ??= share(std(0x6f7f16, { roughness: .1, emissive: 0x8fa81a, emissiveIntensity: .7 })); }
let darkMat = null; function SMALL_DARK() { return darkMat ??= share(std(0x2b1c14, { roughness: .4 })); }

export function createCrawler() {
  const g = new THREE.Group(), N = 11, segs = [], jaws = [];
  for (let i = 0; i < N; i++) {
    const s = new THREE.Group(), w = i ? (.5 - Math.abs(i - 4) * .025) / .5 : 1; put(s, i ? 'c_seg' : 'c_head', SMALL, [0, 0, 0], [w, w * .5 + .5, 1]);
    if (i) s.userData.legs = [-1, 1].map(k => { const l = new THREE.Group(); l.position.set(k * w * .4, .3, 0); pair(l, 'c_leg', k, SMALL, [0, 0, 0], 1).rotation.z = i === N - 1 ? k * .3 : 0; s.add(l); return [l, k]; });
    g.add(s); segs.push(s);
  }
  for (const k of [-1, 1]) { part(segs[0], S, AMBER, [k * .238, .52, .285], [.062, .062, .062]); const j = new THREE.Group(); j.position.set(k * .24, .24, .32); pair(j, 'c_jaw', k, SMALL); segs[0].add(j); jaws.push([j, k]); }
  g.scale.setScalar(1.2); const TAIL = [-1, 1].map(k => { const h = new THREE.Group(); h.position.set(k * .16, .3, -.3); part(h, K, SMALL_DARK(), [k * .1, .04, -.42], [.045, .95, .045], [-Math.PI / 2 - .1, 0, k * -.22]); segs[N - 1].add(h); return [h, k]; });
  // 頭走過的路線：後面的體節沿著同一條路跟上，轉彎時身體才會真的彎過去
  const trail = [], GAP = .47 * 1.2, w = v3(), up = v3(), at = v3(); let mix = 0;
  const sample = (d, out) => { let a = trail[0]; for (let i = 1; i < trail.length; i++) { const b = trail[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l >= d) { const q = d / (l || 1); return out.set(a.x + (b.x - a.x) * q, 0, a.z + (b.z - a.z) * q); } d -= l; a = b; } return out.copy(a); };
  return { group: g, height: 1.9, dispose: () => disposeCreature(g),
    pose(t, { move = 'bite', tell = 0, strike = 0, dead = 0, speed = 0, k = 0, air = 0, vert = 0, flinch = 0, look = 0, dt = 0, ground = null }) {
      const s0 = g.scale.x, sy = Math.sin(g.rotation.y), cy = Math.cos(g.rotation.y), hx = g.position.x + sy * 1.7, hz = g.position.z + cy * 1.7, h0 = trail[0];
      if (!h0 || Math.hypot(h0.x - hx, h0.z - hz) > 3.5 || !ground) { trail.length = 0; for (let i = 0; i < 26; i++) trail.push({ x: hx - sy * i * .26, z: hz - cy * i * .26 }); } else { if (Math.hypot(trail[1].x - hx, trail[1].z - hz) > .24) trail.unshift({ x: hx, z: hz }); else { h0.x = hx; h0.z = hz; } if (trail.length > 34) trail.pop(); }
      const e = tell * tell * (3 - 2 * tell), coil = move === 'coil', c = coil ? Math.max(e, strike > .02 ? Math.min(1, strike * 1.6) : 0) : 0; mix += (c - mix) * Math.min(1, dt * 12); const rear = coil ? e * .25 : Math.max(e, strike * .45), spin = coil ? k * Math.PI * 2.6 * (strike > .02 ? 1 : 0) : 0, live = 1 - dead;
      segs.forEach((s, i) => {
        const lift = Math.max(0, 1 - i / 4.6) * rear, wave = Math.sin(t * (1.5 + speed * 2.6) - i * .75), d = i * GAP; sample(d, at); sample(Math.max(0, d - .3), up); let yaw = Math.atan2(up.x - at.x, up.z - at.z); if (i === 0) { sample(.3, up); yaw = Math.atan2(at.x - up.x, at.z - up.z); }
        const dx = at.x - g.position.x, dz = at.z - g.position.z, gy = ground ? (ground(at.x, at.z) - g.position.y + air * 1.4 * (move === 'lunge' ? 1 : 0)) / s0 : 0; let x = (dx * cy - dz * sy) / s0, z = (dx * sy + dz * cy) / s0, y = gy, ry = yaw - g.rotation.y;
        x += Math.cos(ry) * wave * .13 * Math.min(1, i / 2) * (1 - rear) * live; ry += Math.cos(t * (1.5 + speed * 2.6) - i * .75) * .13 * (1 - rear) * live;
        if (mix > .01) { const R = .78 + i * .075, a = Math.log(R / .78) / .075 * .5 + spin + .4, cx = Math.sin(a) * R, cz = Math.cos(a) * R + .1, m = mix; x += (cx - x) * m; z += (cz - z) * m; y += ((N - i) * .035 - e * .02) * m; ry += (((a - Math.PI / 2 - ry + Math.PI * 5) % (Math.PI * 2)) - Math.PI) * m; }
        // 立起前半身、撲咬、騰空時身體拱成一道弧
        const bow = air * Math.sin(Math.min(1, i / (N - 1)) * Math.PI) * .55; y += lift * lift * 1.75 - flinch * (i < 3 ? .1 : 0) + bow - (move === 'lunge' ? vert * air * (i / N - .25) * .9 : 0); const fwd = -lift * .55 + (coil ? 0 : strike * (1 - i / N) * (move === 'lunge' ? .3 : 1.2)) - flinch * .25 * (1 - i / N); x += Math.sin(ry) * fwd; z += Math.cos(ry) * fwd;
        if (dead) { const cu = i - N / 2; y += Math.sin(dead * Math.PI) * .7 + .55 * dead; ry += cu * .06 * dead; }
        s.position.set(x, y, z); s.rotation.order = 'YXZ'; s.rotation.set((-lift * .95 + (coil ? 0 : strike * .5 * (i < 3 ? 1 : 0)) - (move === 'lunge' ? vert * air * .5 * (1 - i / N) : 0)) * live, ry + (i < 2 ? look * .28 * (1 - e) : 0), dead * Math.PI + flinch * Math.sin(i * 1.7) * .12 + wave * .05);
        s.userData.legs?.forEach(([l, q]) => { const ph = t * (3 + speed * 9) - i * .9 + (q > 0 ? 0 : 1.6), paw = lift > .25 ? Math.sin(t * 16 + i * 1.3) * .3 * lift : 0; l.rotation.y = Math.sin(ph) * (.12 + Math.min(1, speed) * .42) * live + paw; l.rotation.z = q * (Math.max(0, Math.cos(ph)) * Math.min(1, speed) * .3 * live + lift * .55 + air * .3 - dead * (1.15 + Math.sin(i * 2.1) * .2)); });
      });
      for (const [j, q] of jaws) j.rotation.y = q * (.15 + e * .75 - strike * .45 + Math.sin(t * 2.1) * .05 * (1 - e) + (e > .6 ? Math.sin(t * 38) * .06 : 0)); for (const [h, q] of TAIL) h.rotation.y = q * (.1 + Math.sin(t * 2.4 + q) * .12 + e * .3);
    } };
}

/** 守層 Boss。身長約 9 公尺（不含尾）。+Z 是正前方。 */
export function createScorpion() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); put(body, 's_body', BOSS);
  for (const k of [-1, 1]) { part(body, S, GLOW, [k * .26, 3.13, 2.56], [.155, .155, .155]); for (let i = 0; i < 3; i++) part(body, S, GLOW, [k * (1.04 + i * .13), 2.6 - i * .06, 3.2 - i * .24], [.095, .095, .095]); }
  // 八足：腳掌釘在世界座標上，超過步幅才抬腳
  const legs = []; for (const k of [-1, 1]) for (let i = 0; i < 4; i++) legs.push({ k, i, m: [bone(g, 's_leg1', BOSS, 2.4), bone(g, 's_leg2', BOSS, 2.2), bone(g, 's_leg3', BOSS, 1.7)], hip: v3(k * 1.25, 1.95, 2 - i * .95), home: v3(k * (3.7 + (i === 1 || i === 2 ? .45 : 0)), 0, 3.3 - i * 2.05), foot: null, from: v3(), to: v3(), s: 1 });
  // 螯肢
  const claws = [-1, 1].map(k => {
    const h = new THREE.Group(); g.add(h); put(h, 's_palm', BOSS); const mk = (n, side) => { const f = new THREE.Group(); f.position.set(side * .42, 0, 1.55); pair(f, n, side, BOSS); h.add(f); return f; };
    return { k, seg: [bone(g, 's_arm1', BOSS, 1.7), bone(g, 's_arm2', BOSS, 1.6)], h, fix: mk('s_fix', k), mov: mk('s_mov', -k), pos: v3(k * 3.1, 1.7, 5), tgt: v3(), open: .3 };
  });
  // 尾：貝茲曲線取樣
  const tail = Array.from({ length: 7 }, (_, i) => { const s = new THREE.Group(), r = 1 - i * .055; put(s, 's_tail', BOSS, [0, 0, 0], [r, r, 1]); g.add(s); return s; });
  const venom = sculptMat({ bump: .02, rep: 1, emissive: 0x6f8410, emissiveIntensity: 1, transparent: true, opacity: .9 }), sting = new THREE.Group(); g.add(sting); put(sting, 's_sting', BOSS); part(sting, S, std(0x5c6a14, { emissive: 0x8fa81a, emissiveIntensity: .8 }), [0, 0, .12], [.34, .34, .38]); put(sting, 's_venom', venom).renderOrder = 1;
  const base = v3(0, 2.35, -3.9), c1 = v3(), c2 = v3(), tip = v3(0, 6.6, 1.2), idleTip = v3(), inv = new THREE.Matrix4(), w = v3(), bez = new THREE.CubicBezierCurve3(base, c1, c2, tip);
  const jaws = [-1, 1].map(k => { const j = new THREE.Group(); j.position.set(k * .34, 2.05, 3.62); pair(j, 'c_jaw', k, BOSS, [0, 0, 0], 1.7); body.add(j); return [j, k]; }); // 螯肢旁的口器
  let sway = 0, yaw0 = null, slope = v3();
  const state = { sweep: 0, slam: 0, tailTo: null, strike: 0, coil: 0, clawSide: 1 };

  return {
    group: g, state, feet: legs, tipWorld: v3(), venom, dispose: () => disposeCreature(g),
    resetFeet() { for (const l of legs) l.foot = null; },
    /** groundY(x,z) 給腳掌貼地；p.dead 0→1 收腳翻倒 */
    pose(dt, t, groundY, { dead = 0, sink = 0, moving = 0, look = 0, roar = 0, flinch = 0, pitch = 0, stuck = 0 } = {}) {
      const gait = Math.min(1, moving / 4.6), spin = yaw0 === null ? 0 : (((g.rotation.y - yaw0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / Math.max(dt, .001); yaw0 = g.rotation.y; sway += (Math.max(-1.6, Math.min(1.6, -spin)) - sway) * Math.min(1, dt * 5); const strain = stuck * Math.sin(t * 17) * .05, on = state.clawSide;
      body.position.set(state.mode === 'sweep' ? on * (state.coil * .25 - state.sweep * .45) : 0, Math.sin(t * 1.6) * .07 + Math.sin(t * 9) * .05 * gait - dead * 1.2 - state.slam * .3 - (state.mode === 'sting' ? state.coil * .28 : 0) + roar * .35, -state.coil * .35 + (state.sweep + state.slam) * .35 - flinch * .3 - stuck * (.35 + strain * 2));
      // 腳掌釘在地上，身體隨出招前傾、扭轉、後坐，重量才看得出來
      const lean = (groundY(g.position.x + Math.sin(g.rotation.y) * 2.5, g.position.z + Math.cos(g.rotation.y) * 2.5) - groundY(g.position.x - Math.sin(g.rotation.y) * 2.5, g.position.z - Math.cos(g.rotation.y) * 2.5)) / 5; slope.x += (lean - slope.x) * Math.min(1, dt * 4);
      body.rotation.set(-state.coil * .1 + state.strike * .13 + state.slam * .1 - roar * .2 - pitch * .55 - flinch * .09 - slope.x * (1 - sink), look * .12 + (state.mode === 'sweep' ? on * (state.coil * .2 - state.sweep * .42) : 0) + strain, Math.sin(t * .9) * .015 + Math.sin(t * 4.5) * .025 * gait + flinch * Math.sin(t * 40) * .03 + (state.mode === 'slam' ? -on * state.coil * .07 : 0) + dead * .12);
      for (const [j, k] of jaws) { j.rotation.y = k * (.1 + roar * .55 + state.coil * .3 + Math.max(0, Math.sin(t * 3.1 + k)) * .16); j.rotation.x = Math.sin(t * 5 + k) * .06; }
      g.updateMatrixWorld(); inv.copy(g.matrixWorld).invert();
      for (const l of legs) {
        w.copy(l.home).applyMatrix4(g.matrixWorld); w.y = groundY(w.x, w.z); if (!l.foot) l.foot = w.clone();
        const other = legs.some(o => o !== l && o.s < 1 && (o.i + (o.k > 0 ? 1 : 0)) % 2 !== (l.i + (l.k > 0 ? 1 : 0)) % 2);
        if (l.s >= 1 && !other && l.foot.distanceTo(w) > .85) { l.s = 0; l.from.copy(l.foot); l.to.copy(w).addScaledVector(tmp2.subVectors(w, l.foot), .35); }
        if (l.s < 1) { l.s = Math.min(1, l.s + dt * (6.2 + moving * 1.15)); l.foot.lerpVectors(l.from, l.to, l.s); l.foot.y = groundY(l.foot.x, l.foot.z) + Math.sin(l.s * Math.PI) * (l.i === 0 ? 1.05 : .8); }
        const f = l.foot.clone().applyMatrix4(inv), hip = l.hip.clone().applyEuler(body.rotation).add(body.position); if (dead) f.lerp(tmp2.set(l.k * 1.6, 1.3, l.hip.z), dead); if (sink) f.y = Math.max(f.y, 0);
        const kn = hip.clone().lerp(f, .42); kn.y += 1.75 - dead * .6 + (l.s < 1 ? Math.sin(l.s * Math.PI) * .35 : 0); kn.x += l.k * .35; const an = kn.clone().lerp(f, .62); an.x += l.k * .3; an.y += .2;
        limb(l.m[0], hip, kn); limb(l.m[1], kn, an); limb(l.m[2], an, f);
      }
      for (const c of claws) {
        const on = state.clawSide === c.k ? 1 : 0, sw = state.sweep * on, sl = state.slam * on, coil = state.coil;
        c.tgt.set(c.k * (3.1 + Math.sin(t * 1.1 + c.k) * .15), 1.75 + Math.sin(t * 1.3 + c.k) * .15, 5.1);
        if (on && state.mode === 'sweep') c.tgt.set(c.k * (4.4 - sw * 6.8), 1.6 + coil * 1.2, 4.3 + Math.sin(sw * Math.PI) * 2.6);
        if (on && state.mode === 'slam') c.tgt.set(c.k * 1.5, 1.7 + coil * 1.7 - sl * 1.3, 5 + coil * .5 + sl * .6);
        if (roar > .01) c.tgt.lerp(tmp2.set(c.k * 4.7, 4.3 + Math.sin(t * 13 + c.k) * .12, 5), roar); if (stuck) c.tgt.set(c.k * 3.6, .7 + strain, 4.6 + strain * 2); if (on !== 1 && state.mode && state.mode !== 'rain' && !dead) c.tgt.add(tmp2.set(c.k * .5 * state.coil, .55 * state.coil, -.5 * state.coil)); // 沒出招的那隻螯收起來護身
        c.tgt.x += look * 1.1; if (gait > .05) c.tgt.y += Math.sin(t * 9 + c.k * 1.5) * .12 * gait; if (dead) c.tgt.set(c.k * 2.6, .5, 4.4); c.pos.lerp(c.tgt, Math.min(1, dt * (sw || sl ? 24 : 7)));
        const sh = v3(c.k * 1.3, 2.05, 3).applyEuler(body.rotation).add(body.position), el = sh.clone().lerp(c.pos, .5); el.x += c.k * 1.15; el.y += .45; limb(c.seg[0], sh, el); limb(c.seg[1], el, c.pos);
        c.h.position.copy(c.pos); c.h.rotation.set(state.mode === 'slam' && on ? -coil * .45 + sl * .4 : .05, -c.k * .32 - (state.mode === 'sweep' && on ? c.k * sw * .9 : 0), 0); const o = .16 + Math.max(0, Math.sin(t * 2 + c.k)) * .12 + (on ? coil * .45 - (sw + sl) * .12 : 0) + roar * (.35 + Math.max(0, Math.sin(t * 19 + c.k)) * .3); /* 威嚇時雙螯喀喀開合 */ c.fix.rotation.y = c.k * o * .4; c.mov.rotation.y = -c.k * o;
      }
      idleTip.set(Math.sin(t * .8) * .55 + sway * 1.5 + look * .8 + (state.mode === 'sweep' ? -on * state.coil * .9 : 0), 6.5 + Math.sin(t * 1.4) * .22 + state.coil * (state.mode === 'sting' ? 1.5 : 0), 1.5 - (state.mode === 'sting' ? state.coil * 2.4 : 0) - pitch * 2 + flinch * .5); if (roar > .01) { idleTip.y += roar * 1.1; idleTip.x += Math.sin(t * 24) * .22 * roar; } if (state.mode === 'sting' && state.coil > .6 && !state.strike) idleTip.x += Math.sin(t * 46) * .06; if (state.mode === 'rain') { idleTip.y += state.coil * 1.4; idleTip.z += state.coil * 1.2; }
      if (state.tailTo) { w.copy(state.tailTo).applyMatrix4(inv); w.y += 1.05; idleTip.lerp(w, state.strike); } if (dead) idleTip.lerp(w.set(3.5, .6, -7), dead);
      tip.lerp(idleTip, Math.min(1, dt * (state.strike > 0 ? 34 : 8)));
      const reach = Math.max(0, tip.z - 1); base.set(0, 2.35, -3.9).applyEuler(body.rotation).add(body.position); c1.set(base.x + (tip.x - base.x) * .1 - sway * .9 + strain * 6, 5.4 - dead * 4 + strain * 4, -7.2 + reach * .2); c2.set(tip.x * .7, Math.max(tip.y + 2.4, 8.2 - state.strike * 1.6) - dead * 7, -2.4 + reach * .55);
      const p = bez.getPoints(8); tail.forEach((s, i) => { s.position.copy(p[i]).lerp(p[i + 1], .5); s.lookAt(tmp2.copy(p[i + 1]).applyMatrix4(g.matrixWorld)); s.scale.z = Math.max(.7, p[i].distanceTo(p[i + 1]) / 1.25); });
      sting.position.copy(tip); const down = Math.max(state.strike, state.mode === 'sting' ? state.coil * .3 : 0); tmp2.set(tip.x, tip.y - .45 - down * 2.4, tip.z + 1.3 - down * .5).applyMatrix4(g.matrixWorld); sting.lookAt(tmp2); venom.emissiveIntensity = 1 + state.coil * 2.6;
      this.tipWorld.copy(tip).applyMatrix4(g.matrixWorld);
    },
  };
}
