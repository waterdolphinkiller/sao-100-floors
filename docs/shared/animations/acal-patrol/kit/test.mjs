// Local isolated example — AI assisted, pending review. No web or model required.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {
  Bone, BufferGeometry, Float32BufferAttribute, Group, Matrix4, Quaternion,
  Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3,
} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clock,bindPatrol,preparePatrol} from './play.mjs'
const read=f=>readFileSync(new URL(f,import.meta.url))
const hash=b=>createHash('sha256').update(b).digest('hex')
const p=JSON.parse(read('profile.json')),b=read('patrol-46.glb')
const doc=b=>JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))
const motion=await new GLTFLoader().parseAsync(Uint8Array.from(b).buffer,'')
const clone=()=>motion.scene.clone()
const table=Object.entries(p.bones)
const names=table.map(([k])=>k)
const close=(v,n)=>assert(Math.abs(v-n)<1e-7,[v,n].join('!='))
function snapshot(track){return [...track.joints].map(([name,node])=>[name,...node.matrixWorld.toArray()])}
test('four motion files and one native clip collection, no appearance data',()=>{
  assert.equal(hash(b),p.nativeSHA256)
  assert.equal(p.human_reviewed,false)
  assert(p.ai_assisted&&p.status==='draft')
  assert.equal(motion.animations.length,4)
  for(const item of Object.values(p.clips)){
    const v=read(item.vrma)
    assert.equal(hash(v),item.sha256)
    const d=doc(v)
    assert.equal(d.extensions.VRMC_vrm_animation.specVersion,'1.0')
    assert.equal(d.animations.length,1)
    assert.equal(d.animations[0].name,item.name)
    for(const f of [doc(b),d]){
      assert(!f.meshes&&!f.skins&&!f.textures&&!f.images&&!f.materials&&!f.extensions?.VRMC_vrm)
      assert.equal(f.buffers.length,1);assert(!f.buffers[0].uri)
      assert(f.bufferViews.every(view=>view.buffer===0))
    }
  }
})
test('46 source names, 15 distinct required roles, optional expansion to 31 roles',()=>{
  assert.deepEqual(new Set(doc(b).nodes.map(x=>x.name)),new Set(names))
  assert.equal(names.length,46)
  const full=table.flatMap(([,m])=>m.targets),required=table.filter(([,m])=>m.role==='required').flatMap(([,m])=>m.targets)
  assert.equal(new Set(required).size,15);assert.equal(new Set(full).size,31)
  assert.deepEqual(new Set(required),new Set(p.required))
  assert.equal(table.filter(([,m])=>m.role==='garment_not_humanoid').length,18)
  assert.equal(table.filter(([,m])=>m.role==='auxiliary_no_standard_slot').length,2)
  assert.deepEqual(p.bones['Hand.R'].targets,['rightHand'])
  assert.deepEqual(p.bones.Pelvis.targets,['hips'])
})
test('six phases, five joins, 352 intervals and 353 endpoint-inclusive samples',()=>{
  const m=clock(p)
  assert.deepEqual(m.steps.map(x=>x.first),[0,60,116,180,244,292])
  assert.equal(m.durationS,352/60)
  for(const [i,f] of [0,60,116,180,244,292,352].entries()){
    const t=m.at(f/60)
    assert.equal(t.id,['M01','M09','M03','M03','M10','M01','M01'][i])
    assert.equal(t.frame,i===6?60:0)
    close(t.zM,[0,0,.6,1.8,3,3.3,3.3][i])
    if(i>0&&i<6)assert.equal(m.at((f-.01)/60).index,i-1)
  }
  close(m.at(1e4).zM,3.3)
  assert.equal(m.at(-5).frame,0)
  for(const t of [NaN,Infinity,'3',undefined])assert.throws(()=>m.at(t))
})
test('repeated seeking is deterministic, including the loop seam and final point',()=>{
  const root=clone(),a=bindPatrol(root,motion,p)
  const samples=[]
  for(let i=0;i<=352;i++){a.sample(i/60);samples.push(snapshot(a))}
  for(const i of [116,0,352,88,244,292,145,180,20,240,60,192,0]){
    a.sample(i/60);assert.deepEqual(snapshot(a),samples[i])
  }
  assert.deepEqual(samples[0],samples[292])
  assert.deepEqual(samples[116],samples[180])
  assert.equal(root.position.z,0)
  a.release();a.release()
  assert.throws(()=>a.sample(0),/Released/)
})
test('return control and release external attachment without changing its parent or offset',()=>{
  const root=clone(),wrist=root.getObjectByName('HandR'),socket=new Group()
  socket.position.set(.001,.03,.06)
  wrist.add(socket);root.updateMatrixWorld(true)
  const original=socket.matrixWorld.toArray()
  const t=bindPatrol(root,motion,p)
  t.sample(2.5)
  assert.notDeepEqual(original,socket.matrixWorld.toArray())
  t.release()
  assert.equal(socket.parent,wrist)
  assert.deepEqual(socket.position.toArray(),[.001,.03,.06])
  assert.deepEqual(socket.matrixWorld.toArray(),original)
})
test('incorrect rest pose, hierarchy, duplicate or missing target rejected before playback',()=>{
  for(const [edit,pattern] of [
    [r=>r.getObjectByName('ArmL').rotateX(.2),/Rest transform/],
    [r=>r.getObjectByName('Pelvis').add(r.getObjectByName('HandL')),/Invalid parent/],
    [r=>r.add(r.getObjectByName('HandR').clone()),/Duplicate/],
    [r=>r.getObjectByName('FootL').removeFromParent(),/Missing/]
  ]){
    const root=clone()
    edit(root);assert.throws(()=>bindPatrol(root,motion,p),pattern)
  }
})
test('example parent-first shoulder fold: Z times X, and A-pose calibration',()=>{
  const z=new Vector3(0,0,1),x=new Vector3(1,0,0),y=new Vector3(0,1,0)
  const shoulder=new Quaternion().setFromAxisAngle(z,Math.PI/2)
  const arm=new Quaternion().setFromAxisAngle(x,Math.PI/2)
  close(y.clone().applyQuaternion(shoulder.clone().multiply(arm)).distanceTo(z),0)
  close(y.clone().applyQuaternion(arm.clone().multiply(shoulder)).distanceTo(x.clone().negate()),0)
  close(x.clone().applyAxisAngle(z,-50*Math.PI/180).applyAxisAngle(z,50*Math.PI/180).distanceTo(x),0)
})

test('failed preparation retains the exact live player and its time',async()=>{
  const live={root:clone(),time:2.41,sample(t){this.time=t}}
  for(const [load,rx,options] of [
    [async()=>{throw Error('missing file')},/missing file/],
    [async()=>({root:clone(),motion,profile:p}),/No native skin/],
    [async()=>({root:live.root,motion,profile:p}),/active character/],
    [async()=>({root:clone(),motion,profile:{...p,required:p.required.slice(1)}}),/Wrong humanoid/],
    [async()=>{const root=clone();root.getObjectByName('FootL').removeFromParent();return{root,motion,profile:p}},/Missing/],
    [async()=>{const root=clone();root.getObjectByName('ArmR').rotateX(.1);return{root,motion,profile:p}},/Rest transform/,{requireSkin:false}],
    [async()=>{const root=clone();root.scale.setScalar(100);return{root,motion,profile:p}},/outer transform/]
  ]){
    const r=await preparePatrol(load,live,options)
    assert(!r.ok)
    assert.match(r.reason,rx)
    assert.equal(r.player,live)
    assert.equal(r.player.time,2.41)
  }
  const r=await preparePatrol(async()=>({root:clone(),motion,profile:p}),live,{requireSkin:false})
  assert(r.ok)
  assert.notEqual(r.player.root,live.root)
  r.player.sample(3);r.player.release();assert.equal(live.time,2.41)
})

// Three points, each attached to a different joint. No character asset needed.
function makeSkin(dotted = false) {
  const root = new Group(), bones = []
  for (const name of names) {
    const source = motion.scene.getObjectByName(name.replaceAll('.', ''))
    const bone = new Bone()
    bone.name = dotted ? name : source.name
    bone.position.copy(source.position)
    bone.quaternion.copy(source.quaternion)
    bone.scale.copy(source.scale)
    bones.push(bone)
  }
  for (const [index, [, {parent}]] of table.entries()) {
    const owner = parent ? bones[names.indexOf(parent)] : root
    owner.add(bones[index])
  }
  root.updateMatrixWorld(true)
  const targets = ['Hand.R', 'Pelvis', 'Foot.L'].map(name => names.indexOf(name))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(
    targets.flatMap(i => bones[i].matrixWorld.elements.slice(12, 15)), 3))
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(targets.flatMap(i => [i,0,0,0]), 4))
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(targets.flatMap(() => [1,0,0,0]), 4))
  const mesh = new SkinnedMesh(geometry)
  root.add(mesh)
  mesh.bind(new Skeleton(bones))
  root.updateMatrixWorld(true)
  return {root, mesh, profile: p, motion}
}

test('real Three.js skin follows the wrist and returns to its rest surface, with either joint spelling', async () => {
  for (const dotted of [true, false]) {
    const loaded = makeSkin(dotted)
    const {root, mesh} = loaded
    const host = new Group()
    host.position.set(3, 0, 5)
    host.rotation.y = 0.3
    const vertex = () => mesh.getVertexPosition(0, new Vector3())
    const original = vertex()
    const result = await preparePatrol(async () => loaded, null)
    assert.equal(result.ok, true, result.reason)
    const actor = result.player
    host.add(root)
    const step = actor.sample(148 / 60)
    assert.equal(step.id, 'M03')
    assert.equal(step.frame, 32)
    close(step.zM, 1.2)
    const hand = actor.joints.get('Hand.R').getWorldPosition(new Vector3())
    assert(vertex().distanceTo(original) > 0.01)
    close(vertex().applyMatrix4(mesh.matrixWorld).distanceTo(hand), 0)
    actor.release()
    close(original.distanceTo(vertex()), 0)
    assert.equal(root.parent, host)
    assert.deepEqual(host.position.toArray(), [3,0,5])
    host.remove(root)
    const second = bindPatrol(root, motion, p, {requireSkin: true})
    second.sample(4)
    second.release()
    close(original.distanceTo(vertex()), 0)
  }
})

test('a bad skin fails before playback, discards only its own candidate, and keeps the live player', async () => {
  const live = {root: makeSkin().root, seconds: 1.6}
  for (const [edit, rx] of [
    [m => { m.skeleton.bones[1] = new Bone() }, /Foreign/],
    [m => { m.skeleton.bones[1] = m.skeleton.bones[2] }, /skin bone table/],
    [m => m.skeleton.boneInverses.pop(), /skin bone table/],
    [m => { m.skeleton.boneInverses[2].elements[12] += 0.01 }, /inverse bind/],
    [m => m.skeleton.boneInverses[0].makeScale(0,1,1), /inverse bind/],
    [m => m.geometry.deleteAttribute('skinWeight'), /skin attributes/],
    [m => m.geometry.attributes.skinIndex.setX(0, 46), /skin index/],
    [m => m.geometry.attributes.skinWeight.setX(0, NaN), /skin weight/],
    [m => m.geometry.attributes.skinWeight.setX(1, 0.8), /Unnormalized/],
    [m => { m.skeleton.bones[0].matrixAutoUpdate = false }, /Frozen joint/],
    [m => { m.skeleton.bones[0].quaternion.w = 2 }, /orientation/],
  ]) {
    const candidate = makeSkin()
    edit(candidate.mesh)
    let discarded = 0
    candidate.discard = async () => { ++discarded }
    const r = await preparePatrol(async () => candidate, live)
    assert(!r.ok)
    assert.equal(r.player, live)
    assert.equal(r.player.seconds, 1.6)
    assert.match(r.reason, rx)
    assert.equal(discarded, 1)
  }
})

test('one common dequantization transform per skin is valid', () => {
  const {root, mesh} = makeSkin()
  const decode = new Matrix4().makeScale(.85, .85, .85).setPosition(0,.85,0)
  for (const matrix of mesh.skeleton.boneInverses) matrix.multiply(decode)
  const player = bindPatrol(root, motion, p, {requireSkin: true})
  player.sample(1.3)
  player.release()
})

test('shallow clones that share active bones cannot take over the controller', async () => {
  const live = makeSkin()
  const first = await preparePatrol(async () => live, null)
  assert(first.ok)
  const player = first.player
  player.sample(1.3)
  const pose = snapshot(player)
  const reject = await preparePatrol(async () => ({...live, root: live.root.clone()}), player)
  assert.equal(reject.ok, false)
  assert.match(reject.reason, /Foreign skeleton|Rest transform/)
  assert.equal(reject.player, player)
  assert.deepEqual(snapshot(player), pose)
  player.release()
  const invalid = await preparePatrol(async () => ({...live, root: live.root.clone()}), null)
  assert.equal(invalid.ok, false)
  assert.match(invalid.reason, /Foreign skeleton/)
})

test('same rig cannot have two owners, aborting never discards a live or mounted character', async () => {
  const first = makeSkin()
  let count = 0
  first.discard = () => { count++ }
  const r = await preparePatrol(async () => first, null)
  assert(r.ok)
  const saved = snapshot(r.player)
  assert.throws(() => bindPatrol(first.root, motion, p), /Already bound/)
  for (const old of [r.player, null]) {
    const failed = await preparePatrol(async () => first, old)
    assert.equal(failed.player, old)
    assert.match(failed.reason, /active character/)
  }
  const other = makeSkin()
  new Group().add(other.root)
  const skip = await preparePatrol(async () => ({...other, discard: first.discard}), r.player)
  assert.match(skip.reason, /unmounted/)
  assert.deepEqual(snapshot(r.player), saved)
  assert.equal(count, 0)
  r.player.release()
  const second = await preparePatrol(async () => first, null)
  assert(second.ok)
  second.player.release()
})

test('failed cleanup cannot hide the original error or lose the fallback', async () => {
  const live = {root: new Group()}
  const failed = await preparePatrol(async () => ({
    root: clone(), motion, profile: p,
    async discard() { throw Error('cleanup error') },
  }), live)
  assert.equal(failed.player, live)
  assert.match(failed.reason, /No native skin/)
  assert.equal(failed.discardError, 'cleanup error')
  const loadError = await preparePatrol(async () => {throw null}, live)
  assert.equal(loadError.player, live)
  assert.equal(loadError.reason, 'null')
})

test('partial clips, duplicate channels and invalid values fail before touching the candidate', async () => {
  for (const [edit, rx] of [
    [c => c.tracks.pop(), /Missing track/],
    [c => c.tracks.push(c.tracks[0].clone()), /duplicate track/],
    [c => { c.tracks[0].name = 'Pelvis.position[x]' }, /Unexpected/],
    [c => { c.tracks[0].values[0] = NaN }, /Invalid keyframes/],
    [c => { c.tracks[1].values.fill(0) }, /Invalid keyframes/],
    [c => { c.tracks[0].times[2] = 0 }, /Invalid keyframes/],
  ]) {
    const candidate = makeSkin()
    const tracks = motion.animations.map(c => c.clone())
    edit(tracks.find(t => t.name === 'Walk'))
    const original = candidate.mesh.getVertexPosition(0, new Vector3())
    const r = await preparePatrol(async () => ({
      ...candidate, motion: {scene: motion.scene, animations: tracks},
    }), null)
    assert.equal(r.ok, false)
    assert.match(r.reason, rx)
    assert.deepEqual(candidate.mesh.getVertexPosition(0, new Vector3()), original)
  }
  const source = {root: motion.scene, motion, profile: p}
  const error = await preparePatrol(async () => source, null, {requireSkin: false})
  assert.match(error.reason, /motion source/)
})

test('a bad route is rejected and changing the source later cannot move a bound player', () => {
  for (const edit of [
    c => { c.M03.frames = 65; c.M10.frames = 46 },
    c => { c.M09.travelZM[4] = -1 },
    c => { c.M10.travelZM[48] = 25 },
    c => { c.M01.name = 'Start' },
  ]) {
    const input = structuredClone(p)
    edit(input.clips)
    assert.throws(() => clock(input))
  }
  const input = structuredClone(p)
  const copy = {scene: motion.scene, animations: motion.animations.map(a => a.clone())}
  const player = bindPatrol(clone(), copy, input)
  const expected = player.sample(148 / 60)
  const first = snapshot(player)
  input.clips.M03.frames = 0
  input.clips.M03.travelZM[32] = -100
  copy.animations.flatMap(a => a.tracks).forEach(t => t.values.fill(NaN))
  player.sample(.5)
  assert.deepEqual(player.sample(148 / 60), expected)
  assert.deepEqual(snapshot(player), first)
  player.release()
})

test('binary payloads only contain referenced animation data, with provenance and review flags', () => {
  for (const file of [b, ...Object.values(p.clips).map(c => read(c.vrma))]) {
    const d = doc(file)
    assert.equal(file.toString('ascii', 0, 4), 'glTF')
    assert.equal(file.readUInt32LE(4), 2)
    assert.equal(file.readUInt32LE(8), file.length)
    assert.equal(d.asset.extras.ai_assisted, true)
    assert.equal(d.asset.extras.human_reviewed, false)
    assert.match(d.asset.copyright, /CyberNovaPixelPulse.*CC BY-SA 4.0/)
    const used = new Set(d.animations.flatMap(a => a.samplers.flatMap(s => [s.input, s.output])))
    assert.deepEqual(used, new Set(d.accessors.keys()))
    const views = new Set(d.accessors.map(a => a.bufferView))
    assert.deepEqual(views, new Set(d.bufferViews.keys()))
    let end = 0
    for (const v of [...d.bufferViews].sort((a,b) => (a.byteOffset ?? 0) - (b.byteOffset ?? 0))) {
      assert.equal(v.byteOffset ?? 0, end)
      end += v.byteLength
    }
    assert.equal(d.buffers[0].byteLength, end)
    assert.equal(file.readUInt32LE(12) + 28 + end, file.length)
  }
})

test('all VRMA map 31 distinct profile slots and only animate rotations plus hips translation', () => {
  const slots = [...p.required, ...p.optional]
  for (const [id, def] of Object.entries(p.clips)) {
    const d = doc(read(def.vrma)), ext = d.extensions.VRMC_vrm_animation
    assert.deepEqual(d.extensionsUsed, ['VRMC_vrm_animation'])
    const roles = ext.humanoid.humanBones
    assert.deepEqual(new Set(Object.keys(roles)), new Set(slots))
    const joints = new Set(Object.values(roles).map(v => v.node))
    assert.equal(joints.size, 31)
    for (const n of joints) assert(d.nodes[n])
    const anim = d.animations[0]
    assert.equal(anim.extras.id, id)
    const rot = [], shift = []
    for (const {target} of anim.channels) {
      assert(joints.has(target.node))
      if (target.path === 'rotation') rot.push(target.node)
      else {
        assert.equal(target.path, 'translation')
        shift.push(target.node)
      }
    }
    assert.equal(rot.length, 31)
    assert.deepEqual(new Set(rot), joints)
    assert.deepEqual(shift, [roles.hips.node])
  }
})
