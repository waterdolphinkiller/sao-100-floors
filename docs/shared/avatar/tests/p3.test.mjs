// ai_assisted: true, human_reviewed: false
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog as m, decode } from '../../../../scripts/avatar/headless.mjs'
import { contract, validate } from '../../../../scripts/avatar/standard.mjs'
import { reference } from '../../../../scripts/avatar/reference.mjs'
import { inspectSkin } from '../../../../scripts/avatar/inspect.mjs'
import { documentOf } from '../../../../scripts/avatar/binary.mjs'
import { brief, matrix, recommend, roles } from '../profile.mjs'
const e = JSON.parse(readFileSync(new URL('../evidence.json', import.meta.url)))
test('65 reference and negative controls', async () => {
  const bytes = reference(false)
  assert.equal((await validate(bytes)).used, 65)
  assert.equal(contract.bones.length, 65)
  for (const [code, fn] of [
    [/E103/, (o) => (o.name = 'NoHand')],
    [/E116/, (o) => (o.translation[0] += 0.06)],
    [/E117/, (o) => (o.rotation = [0, 0, 1, 0])],
    [/E118/, (o) => (o.scale = [1, 1, 2])],
  ]) {
    const doc = documentOf(bytes)
    fn(doc.d.nodes.find((n) => n.name === 'HandR'))
    await assert.rejects(validate(doc.pack()), code)
  }
  const { scene } = await decode(bytes),
    mesh = scene.getObjectByName('Gauge')
  mesh.geometry.attributes.skinIndex.setX(0, 99)
  assert.throws(() => inspectSkin(scene), /E111/)
  mesh.geometry.attributes.skinIndex.setX(0, 0)
  mesh.geometry.attributes.skinWeight.setX(0, 0)
  assert.throws(() => inspectSkin(scene), /E112/)
})
test('matrix covers all models and distinguishes observed motion', () => {
  const rows = matrix(m, e)
  assert.equal(rows.filter((r) => !r.low).length, 1846)
  assert.equal(rows.filter((r) => r.low).length, 213)
  assert.equal(rows.filter((r) => r.frames).length, 84)
  assert(!rows.some((r) => r.motion.startsWith('legacy')))
  assert(!matrix(m, { ...e, library: 'expired' }).some((r) => r.frames))
})
test('selection respects family, hard cap, optional budget and unknown sockets', () => {
  const r = roles.talk
  assert.equal(recommend(m, e, { ...r, cap: 40, family: 'hero_asuna' }).preview, null)
  assert.match(recommend(m, e, { ...r, cap: 40, hard: false, family: 'hero_asuna' }).preview, /hero_asuna/)
  assert.equal(recommend(m, e, roles.guard).preview, null)
  assert.equal(recommend(m, e, roles.smith).preview, null)
  assert.equal(recommend(m, e, roles.crowd).preview, null)
  assert.throws(() => recommend(m, e, { ...r, motions: ['M11'] }), /E301/)
})

test('rig briefs describe additive, reduced and first-time rigs without granting acceptance', () => {
  for (const [id, mode, target, title] of [
    ['hero_asuna', 'reduce', 40, '減骨'],
    ['hero_kirito', 'add', 65, '加骨'],
    ['npc_female_blacksmith_classic', 'bind', 46, '初次綁骨'],
  ]) {
    const task = brief(m, e, id, mode, target, '近景')
    assert.equal(task.task, title)
    assert.equal(task.human_reviewed, false)
    assert.equal(task.sha256, e.assets[id].sha)
    assert.equal(task.context, '近景')
    assert.equal(task.target, target)
    assert.ok(!('output' in task))
  }
})
test('rig tasks reject stale sources, wrong directions and invented targets', () => {
  for (const [mode, target] of [['add', 40], ['reduce', 65], ['add', 55], ['bind', 30], ['reduce', -3]])
    assert.throws(() => brief(m, e, 'hero_asuna', mode, target))
  assert.throws(() => brief(m, e, 'npc_town_gate_guard', 'reduce', 10))
  assert.throws(() => brief(m, { ...e, assets: {} }, 'hero_kirito', 'add', 65))
})
test('historical runtime skin measurements cannot qualify a static NPC', () => {
  const id = 'npc_town_gate_guard'
  const old = { ...e, tests: { ...e.tests, [id]: roles.crowd.motions.map((name) => ({ name, frames: 60 })) } }
  assert.equal(recommend(m, old, roles.crowd).preview, null)
  assert.ok(matrix(m, old).filter((r) => r.id === id).every((r) => r.mode === 'unverified'))
})

test('unknown target requests a proposal before editing', () => {
  const task = brief(m, e, 'hero_asuna', 'reduce', null, '30 人同屏巡邏')
  assert.equal(task.target, null)
  assert.match(task.scope, /取得確認/)
  assert.throws(() => brief(m, e, 'hero_asuna', 'reduce', NaN))
})

test('unknown crowd budget stays unknown and cannot bypass a hard limit', () => {
  const { cap, ...scene } = roles.crowd
  const result = recommend(m, e, scene)
  assert.equal(result.preview, null)
  assert.ok(result.ranked.every((r) => r.warnings.some((w) => w.includes('未指定骨數'))))
  for (const bad of [{ hard: true }, { cap: 0 }, { cap: -1 }, { cap: '30' }])
    assert.throws(() => recommend(m, e, { ...scene, ...bad }), /E301/)
})
