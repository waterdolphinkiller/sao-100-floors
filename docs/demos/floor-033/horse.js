// 馬：站、低頭吃草、慢步，零件由 assets/bake-horse.py 雕塑。毛色用乘色調整。+Z 為正前方，原點在地面。
import * as THREE from 'three';
import { loadParts, sculptMat } from './sculpted.js';
import { elbow } from './folk.js';

const G = await loadParts(new URL('./assets/horse.glb', import.meta.url).href), mat = sculptMat({ bump: .0008, rep: 7 }); mat.userData.shared = true;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep, ex = v3(), ey = v3(), ez = v3(), mm = new THREE.Matrix4();
/** 栗、棗、沙灰、黑、淡金 */
export const COATS = { chestnut: 0xffe0cc, bay: 0xc89a80, grey: 0xe8f0ff, black: 0x5c5658, dun: 0xffffe0 };
function bone(m, a, b, hint) { ey.subVectors(a, b).normalize(); ez.copy(hint).addScaledVector(ey, -hint.dot(ey)).normalize(); ex.crossVectors(ey, ez); mm.makeBasis(ex, ey, ez); m.quaternion.setFromRotationMatrix(mm); m.position.copy(a); }
const LEGS = [['fu', 1, .17, .95, .47, .47, 0], ['fu', -1, .17, .95, .47, .47, .5], ['hu', 1, .15, .95, -.52, -.58, .75], ['hu', -1, .15, .95, -.52, -.58, .25]]; // 零件、左右、根部 x y z、落腳 z、步相
export function createHorse({ coat = 'bay', saddled = false, blaze = false, socks = 0, seed = 1, scale = 1 } = {}) {
  const g = new THREE.Group(), trunk = new THREE.Group(), add = (p, n) => { const q = new THREE.Mesh(G['horse_' + n], mat); q.castShadow = q.receiveShadow = true; p.add(q); return q; }; g.add(trunk); g.scale.setScalar(scale); add(trunk, saddled ? 'saddled' : 'body');
  const neck = new THREE.Group(); neck.position.set(0, 1.3, .56); trunk.add(neck); add(neck, 'neck'); const head = new THREE.Group(); head.position.set(0, .56, .41); neck.add(head); add(head, blaze ? 'blaze' : 'head'); const tail = new THREE.Group(); tail.position.set(0, 1.26, -.84); trunk.add(tail); add(tail, 'tail');
  const legs = LEGS.map(([n, k, x, y, z, f, u], i) => ({ n, k, u, up: add(g, n), low: add(g, socks & (1 << i) ? 'sock' : 'low'), root: v3(k * x, y, z), foot: v3(k * (x - .02), 0, f), home: f, p: v3(k * (x - .02), 0, f) })), s = v3(), h = v3(), e = v3(), pole = v3(); let low = 0;
  const o = { group: g, base: 'stand', speed: 0, phase: seed * .31, coat: COATS[coat],
    /** 合批後才能染色 */
    dye() { g.traverse(q => q.userData.tint?.(new THREE.Color(o.coat))); },
    update(t, dt) {
      const T = t + seed * 5.3, walk = o.base === 'walk', want = o.base === 'graze' ? smooth(Math.sin(T * .16), -.55, -.2) : o.base === 'drink' ? .8 : 0; low += (want - low) * (1 - Math.exp(-dt * 1.6)); const L = 1.75, duty = .64, reach = L * duty / 2, a = o.phase * Math.PI * 2; if (walk) o.phase += o.speed * dt / L;
      trunk.position.set(0, walk ? Math.sin(a * 2) * .014 : Math.sin(T * 1.1) * .004, 0); trunk.rotation.set(walk ? Math.sin(a * 2 + .6) * .012 : 0, 0, walk ? Math.sin(a) * .016 : Math.sin(T * .33) * .012);
      const nod = walk ? Math.sin(a * 2 + 1.2) * .05 : 0, chew = low > .7 ? Math.sin(T * 5) * .02 : 0; neck.rotation.set(low * 1.72 + nod + Math.sin(T * .5) * .03, Math.sin(T * .27) * .16 * (1 - low * .6), 0); head.rotation.set(-low * .82 - nod * .6 + chew + Math.sin(T * .7) * .04, Math.sin(T * .43) * .1, Math.sin(T * .9) ** 9 * .12);
      const sw = Math.sin(T * .8), flick = Math.max(0, Math.sin(T * .21 + 1)) ** 3; tail.rotation.set(.08 + (walk ? .1 : 0), 0, Math.sin(T * 2.6) * (.08 + flick * .34) + sw * .04);
      for (const l of legs) {
        if (walk) { const u = (o.phase + l.u) % 1; if (u < duty) l.p.set(l.foot.x * .9, 0, l.home + lerp(reach, -reach, u / duty)); else { const q = (u - duty) / (1 - duty); l.p.set(l.foot.x * .9, Math.sin(q * Math.PI) * .15, l.home + lerp(-reach, reach, q * q * (3 - 2 * q))); } }
        else { const rest = l.n === 'hu' && l.k * Math.sin(T * .11) > .55; h.set(l.foot.x, rest ? .045 : 0, l.home + (rest ? .1 : 0)); l.p.lerp(h, 1 - Math.exp(-dt * 4)); }
        s.copy(l.root).applyEuler(trunk.rotation).add(trunk.position); h.copy(l.p); const back = l.n === 'hu' ? -1 : 1; pole.set(0, 0, back); elbow(e, s, h, .47, .5, pole); bone(l.up, s, e, pole.set(0, 0, 1)); bone(l.low, e, h, pole.set(0, 0, 1));
      }
    } };
  return o;
}
