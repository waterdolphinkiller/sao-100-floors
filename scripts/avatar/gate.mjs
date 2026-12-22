// ai_assisted: true, human_reviewed: false
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { basename } from 'node:path'
import { validate } from './standard.mjs'
import { catalog } from './headless.mjs'
import { sha } from './binary.mjs'
import assert from 'node:assert/strict'
const base = process.argv[2] || 'HEAD^'
const changed = execFileSync('git', ['diff', '--name-only', '--diff-filter=ACMR', '-z', base, 'HEAD'], {
  encoding: 'utf8',
})
  .split('\0')
  .filter(Boolean)
const metadata = (path) => path + '.avatar.json'
const candidates = new Set(
  changed
    .filter((p) => p.endsWith('.glb') || p.endsWith('.glb.avatar.json'))
    .map((p) => p.replace(/\.avatar\.json$/, '')),
)
const errors = [],
  claims = new Map()
for (const path of execFileSync('git', ['ls-files', '-z', '*.glb.avatar.json'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)) {
  try {
    const data = JSON.parse(readFileSync(path))
    assert(/^[a-zA-Z0-9_-]+$/.test(data.id) && typeof data.id === 'string', 'AVATAR-E302 ID')
    assert(
      !claims.has(data.id) && !catalog.assets.some((a) => basename(a.path, '.glb') === data.id),
      'AVATAR-E303 ID 衝突',
    )
    claims.set(data.id, path)
    assert(existsSync(path.slice(0, -12)), 'AVATAR-E304 缺少模型')
  } catch (e) {
    errors.push({ path, error: e.message })
  }
}
for (const path of candidates) {
  const required = path.startsWith('docs/shared/avatar/submissions/')
  if (!required && !existsSync(metadata(path))) {
    if (!catalog.assets.some((a) => a.path === path))
      console.log(JSON.stringify({ path, warning: '未分類 GLB，請人工核對是否為共用人形投稿' }))
    continue
  }
  try {
    assert(existsSync(metadata(path)), 'AVATAR-E300 需要 .glb.avatar.json')
    const r = JSON.parse(readFileSync(metadata(path)))
    const file = readFileSync(path)
    assert.equal(r.sha256, sha(file), 'AVATAR-E402 重新核對指紋')
    for (const key of ['source', 'license', 'owner', 'credit'])
      assert(typeof r[key] === 'string' && r[key].trim(), 'AVATAR-E401 缺少 ' + key)
    assert.equal(r.profile, 'standard-65-rc1', 'AVATAR-E306 未知範本，待審查')
    await validate(file)
  } catch (e) {
    errors.push({ path, error: e.message })
  }
}
console.log(
  JSON.stringify(
    { mode: 'advisory', candidates: candidates.size, errors, guide: 'docs/shared/avatar/P3.md' },
    null,
    2,
  ),
)
if (errors.length) process.exitCode = 1
