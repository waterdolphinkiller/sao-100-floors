// ai_assisted: true, human_reviewed: false
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { catalog as m, decode } from './headless.mjs'
import { brief, matrix, recommend, roles } from '../../docs/shared/avatar/profile.mjs'
import { inspectSkin } from './inspect.mjs'
import { validate, contract } from './standard.mjs'
import { reference } from './reference.mjs'
import { documentOf, sha } from './binary.mjs'
const [op, arg, b, c] = process.argv.slice(2)
const evidence = () =>
  JSON.parse(readFileSync(new URL('../../docs/shared/avatar/evidence.json', import.meta.url)))
async function run() {
  if (op === 'brief') return brief(m, evidence(), arg, b, c == null ? null : Number(c))
  if (op === 'inspect') {
    const bytes = readFileSync(arg)
    const { scene, animations } = await decode(bytes)
    const used = inspectSkin(scene)
    const joints = new Set()
    scene.traverse((o) => {
      if (o.isSkinnedMesh) for (const bone of o.skeleton.bones) joints.add(bone)
    })
    return {
      sha256: sha(bytes), joints: joints.size, weighted: used,
      names: [...joints].map((o) => o.name), clips: animations.map((clip) => clip.name),
      human_reviewed: false, status: '僅檢查蒙皮結構，須由製作者目視驗收',
    }
  }
  if (op === 'check') return validate(readFileSync(arg))
  if (op === 'matrix')
    return matrix(m, evidence()).filter((r) => (!arg || r.id === arg) && (!b || b === r.motion))
  if (op === 'choose') {
    const request = roles[arg] ?? JSON.parse(readFileSync(arg))
    return recommend(m, evidence(), { ...request, ...(b ? { family: b } : {}) })
  }
  if (op === 'kit') {
    mkdirSync(arg, { recursive: true })
    const glb = reference(false),
      bad = documentOf(glb)
    bad.d.nodes.find((o) => o.name === 'HandR').name = 'UnmappedHand'
    const files = {
      'standard.json': Buffer.from(JSON.stringify(contract, null, 2)),
      'valid.glb': glb,
      'missing-hand.glb': bad.pack(),
      'gauge110.glb': reference(),
    }
    const hashes = {}
    for (const [name, data] of Object.entries(files)) {
      writeFileSync(join(arg, name), data, { flag: 'wx' })
      hashes[name] = sha(data)
    }
    writeFileSync(join(arg, 'sha256.json'), JSON.stringify(hashes, null, 2), { flag: 'wx' })
    return hashes
  }
  throw Error(
    'Use kit DIR | check FILE | matrix [ID] [avatar@2/Run] | choose crowd|guard|talk|smith|REQUEST.json [ID] | brief ID add|reduce|bind [TARGET] | inspect FILE',
  )
}
try {
  console.log(JSON.stringify(await run(), null, 2))
} catch (e) {
  console.error(JSON.stringify({ error: e.message, fix: 'docs/shared/avatar/P3.md' }))
  process.exitCode = 1
}
