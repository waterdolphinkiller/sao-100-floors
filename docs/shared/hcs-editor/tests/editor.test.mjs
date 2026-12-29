import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { assetId, characterId, commitLook, decode, editorKey, outfits, verifyLook } from '../outfit.mjs'

const asset = name => readFileSync(new URL('../assets/' + name, import.meta.url))
const digest = b => createHash('sha256').update(b).digest('hex')
const saved = { schemaVersion: 1, id: characterId, assetId, rev: 2, look: { wear: '披風', hat: true } }

test('fixture matches the public 056 sample and the bundled motion tracks', () => {
  const reference = JSON.parse(readFileSync(new URL(
    '../../../demos/floor-056/hcs-share/npc-examples.json', import.meta.url)))
  const sample = reference.characters.find(row => row.id === characterId)
  assert.equal(sample.rawOptions.seed, 61)
  assert.equal(sample.body.scale, 0.94)
  const file = asset('leader.glb')
  assert.equal(file.readUInt32LE(0), 0x46546c67)
  assert.equal(file.readUInt32LE(4), 2)
  assert.equal(file.readUInt32LE(8), file.length)
  assert.equal(file.readUInt32LE(16), 0x4e4f534a)
  const glb = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)))
  assert.equal(glb.nodes.find(n => n.name === 'Leader1692').extras.actor, characterId)
  assert.equal(glb.skins[0].joints.length, 52)
  assert.ok(glb.buffers.every(b => !b.uri))
  assert.equal(glb.images?.length ?? 0, 0)
  const triangles = glb.meshes.flatMap(m => m.primitives)
    .reduce((n, p) => n + glb.accessors[p.indices].count / 3, 0)
  assert.equal(triangles, 62456)
  // Three sanitizes the colon in Mixamo joint names when binding tracks.
  const names = new Set(glb.nodes.map(n => n.name.replaceAll(':', '')))
  assert.equal(names.size, glb.nodes.length)
  for (const name of ['Body', 'Rig', 'socket_weapon_l', 'socket_weapon_r', 'socket_cape_root',
    'socket_back_sheath', 'socket_hip_sheath', 'Pin_Jade', 'Hat_Voyager', 'Coat_Tide',
    'Cape_Dusk', 'Dress_Market']) assert.ok(names.has(name), name)
  const motions = asset('motions.json')
  const { clips } = JSON.parse(motions)
  assert.equal(new Set(clips.map(c => c.uuid)).size, 8)
  for (const clip of clips) {
    assert.equal(clip.tracks.length, 53)
    for (const track of clip.tracks) {
      assert.ok(names.has(track.name.split('.')[0]), track.name)
      assert.ok(track.times.every((t, i) => i === 0 || t > track.times[i - 1]))
      assert.ok(track.values.every(Number.isFinite))
    }
  }
  for (const name of ['Idle', 'Walk', 'Run', 'Turn', 'StopBrake', 'Hold']) {
    assert.ok(clips.some(c => c.name === name), name)
  }
  const code = readFileSync(new URL('../stage.js', import.meta.url), 'utf8')
  assert.ok(code.includes(digest(file)) && code.includes(digest(motions)))
  assert.ok(assetId.endsWith(digest(file).slice(0, 12)))
  assert.ok(file.length < 3 * 1024 * 1024)
  for (const name of ['market', 'coat', 'cape']) {
    const image = asset(name + '.jpg')
    assert.equal(image.readUInt16BE(0), 0xffd8)
    assert.ok(image.length < 500 * 1024)
  }
})

test('the preview owns just one key and round-trips all six looks', () => {
  const store = new Map([['other', 'untouched']])
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  let raw = null, rev = 0
  assert.deepEqual(decode(raw), { rev: 0, look: { wear: '底裝', hat: false } })
  for (const wear of outfits) {
    for (const hat of [false, true]) {
      raw = commitLook(storage, raw, { wear, hat })
      assert.equal(decode(raw).rev, ++rev)
      assert.deepEqual(verifyLook(storage, raw, { wear, hat }), { wear, hat })
    }
  }
  assert.equal(store.get('other'), 'untouched')
  assert.deepEqual([...store.keys()], ['other', editorKey])
})

test('malformed, incompatible and out-of-range records cannot be used for writes', () => {
  for (const patch of [{ id: 'unknown' }, { assetId: 'other' }, { schemaVersion: 2 },
    { extra: 1 }, { rev: -1 }, { rev: 1.5 }, { rev: 2 ** 53 }, { look: null },
    { look: { wear: '長衣', hat: 1 } }, { look: { wear: 'other', hat: false } },
    { look: { ...saved.look, extra: [] } }, { look: ['披風', true] }]) {
    assert.throws(() => decode(JSON.stringify({ ...saved, ...patch })))
  }
  for (const raw of ['{', 'null', '{}', 'false', '[]']) assert.throws(() => decode(raw))
  const full = JSON.stringify({ ...saved, rev: Number.MAX_SAFE_INTEGER })
  let writes = 0
  assert.throws(() => commitLook({ getItem: () => full, setItem: () => writes++ }, full, saved.look))
  assert.equal(writes, 0)
})

test('detects stale tabs and failed readback without writing twice', () => {
  let raw = null, writes = 0
  const storage = { getItem: () => raw, setItem(k, v) { writes++; raw = v } }
  const receipt = commitLook(storage, null, saved.look)
  assert.throws(() => commitLook(storage, null, { wear: '底裝', hat: false }), /紀錄已改變/)
  raw = null
  assert.throws(() => verifyLook(storage, receipt, saved.look), /待查/)
  raw = receipt
  assert.deepEqual(verifyLook(storage, receipt, saved.look), saved.look)
  assert.equal(writes, 1)
})
