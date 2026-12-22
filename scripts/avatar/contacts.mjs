// ai_assisted: true, human_reviewed: false
// Diagnostic for in-place clips. A fitted velocity is not the floor controller's velocity.
import { decode, catalog, T } from './headless.mjs'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
const { adapt, rest, pilots, stancePreview } = await import('../../docs/shared/avatar/adapt.mjs')
const factor = process.argv.includes('--midpoints') ? 2 : 1
const folder = process.argv.slice(2).find((arg) => !arg.startsWith('--'))
const lib = await decode(catalog.library.path),
  src = rest(lib.scene)
const round = (x) => Math.round(x * 1000)
const report = {
  policy:
    'Relative to bind toe. At 60Hz take longest low interval on each foot, <=20mm from its minimum. Remove least-squares constant forward velocity. Investigate only; not a support label or game-floor pass.',
  records: [],
}
for (const id of ['player-run', ...pilots]) {
  const a = catalog.assets.find((a) => a.path.endsWith('/' + id + '.glb'))
  const { scene } = await decode(a.path)
  const target = rest(scene)
  for (const clip of lib.animations.filter((c) => ['Idle', 'Walk', 'Run', 'Sprint'].includes(c.name))) {
    const motion = adapt(src, target, clip).clip
    const preview = stancePreview(scene, target, motion)
    const mixer = new T.AnimationMixer(scene),
      action = mixer.clipAction(motion)
    action.play()
    const frames = Math.ceil(clip.duration * 60) * factor
    for (const side of ['L', 'R']) {
      const toe = target.get('Toe' + side),
        samples = []
      for (let i = 0; i < frames; i++) {
        mixer.setTime((clip.duration * i) / frames)
        const p = toe.node.getWorldPosition(new T.Vector3())
        samples.push({ i, x: p.x, y: p.y - toe.point.y, z: p.z })
      }
      const minimum = Math.min(...samples.map((p) => p.y))
      let span = [],
        best = []
      for (const p of [...samples, ...samples]) {
        if (p.y <= minimum + 0.02) {
          span.push(p)
          if (span.length > frames) span.shift()
        } else span = []
        if (span.length > best.length) best = span.slice()
      }
      const mid = (best.length - 1) / 2
      const slope =
        best.reduce((s, p, i) => s + (i - mid) * p.z, 0) /
        (best.reduce((s, p, i) => s + (i - mid) ** 2, 0) || 1)
      const speed = (-slope * frames) / clip.duration
      const drift = Math.max(...best.map((p, i) => Math.hypot(p.x - best[0].x, p.z - best[0].z - i * slope)))
      const gap = Math.max(...best.map((p) => Math.abs(p.y)))
      const adjusted = best.map((p) => {
        const o = preview?.offset((clip.duration * p.i) / frames) ?? new T.Vector3()
        return { x: p.x + o.x, y: p.y + o.y, z: p.z + o.z }
      })
      const postGap = Math.max(...adjusted.map((p) => Math.abs(p.y)))
      const postDrift = Math.max(
        ...adjusted.map((p, i) =>
          Math.hypot(
            p.x - adjusted[0].x,
            p.z - adjusted[0].z + (i * (preview?.speed ?? speed) * clip.duration) / frames,
          ),
        ),
      )
      report.records.push({
        previewGapMm: round(postGap),
        previewDriftMm: round(postDrift),
        previewReview: postGap > 0.02 || postDrift > 0.03 || best.length < 3,
        id,
        motion: clip.name,
        side,
        samples: best.length,
        gapMm: round(gap),
        driftMm: round(drift),
        fittedMmPerSec: round(speed),
        review: gap > 0.02 || drift > 0.03 || best.length < 3,
      })
    }
    mixer.stopAllAction()
  }
}
if (folder)
  writeFileSync(
    join(folder, factor === 2 ? 'contacts-midpoints.json' : 'contacts.json'),
    JSON.stringify(report, null, 2),
  )
console.log(
  report.records.length,
  'estimates',
  report.records.filter((r) => r.review).length,
  'raw /',
  report.records.filter((r) => r.previewReview).length,
  'preview to review',
)

if (process.argv.includes('--check')) {
  const failures = report.records.filter((r) => r.previewReview)
  if (report.records.length !== 24 || failures.length) {
    console.error(JSON.stringify({ expected: 24, observed: report.records.length, failures }, null, 2))
    process.exitCode = 1
  }
}
