// ai_assisted: true, human_reviewed: false
import { readFileSync, writeFileSync } from 'node:fs'
import { matrix } from '../../docs/shared/avatar/profile.mjs'
const m = JSON.parse(readFileSync('docs/shared/avatar/catalog.json'))
const e = JSON.parse(readFileSync(process.argv[2]))
if (process.argv[4]) e.contacts = JSON.parse(readFileSync(process.argv[4])).records
for (const a of Object.values(e.assets)) a.bones = a.bones.map((b) => b.id)
for (const list of Object.values(e.tests))
  for (const c of list) {
    delete c.maxStretch
    delete c.skipped
  }
writeFileSync('docs/shared/avatar/evidence.json', JSON.stringify(e) + '\n')
writeFileSync(process.argv[3], JSON.stringify(matrix(m, e), null, 2))
