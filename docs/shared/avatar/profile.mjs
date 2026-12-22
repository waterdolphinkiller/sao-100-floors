// ai_assisted: true, human_reviewed: false
export const keyOf = (a) => a.path.split('/').at(-1).slice(0, -4)
export const roles = {
  crowd: {
    match: 'guard',
    title: '廣場巡邏',
    count: 30,
    cap: 30,
    hard: false,
    motions: ['Idle', 'Walk', 'StopBrake'],
    detail: '中遠景，優先檢查同屏成本',
  },
  guard: {
    match: 'shield_guard',
    title: '近景盾衛',
    count: 1,
    cap: 65,
    hard: true,
    motions: ['ShieldGuard', 'Walk'],
    detail: '要求左前臂、盾面與握點實測',
    socket: true,
  },
  talk: {
    title: '近景交談',
    count: 2,
    cap: 60,
    hard: true,
    motions: ['Idle', 'TalkPoint'],
    detail: '要求保留眨眼與微笑',
    face: true,
  },
  smith: {
    match: 'blacksmith',
    title: '工坊鐵匠',
    count: 1,
    cap: 35,
    hard: true,
    motions: ['BlacksmithHammer'],
    detail: '要求打擊點與工具定位',
    socket: true,
  },
}
export function matrix(catalog, evidence) {
  const rows = []
  for (const a of catalog.assets.filter((a) => ['players', 'npcs'].includes(a.type))) {
    const id = keyOf(a)
    for (const c of catalog.clips) {
      const record = evidence.assets[id]
      const fresh = record?.sha === a.sha256 && evidence.library === catalog.library.sha256
      const e = fresh && a.check !== 'needs-rig' && evidence.tests[id]?.find((x) => x.name === c.name)
      const reason = !fresh
        ? '版本已變，需重測'
        : e
          ? '已測變形，待視覺與接地檢查'
          : a.check === 'needs-rig'
            ? '原始檔未綁骨'
            : a.check === 'procedural-11'
              ? '11 骨程序降級，另查 smoke'
              : a.check === 'needs-retarget-review'
                ? '尚無本組轉換證據'
                : '尚未逐幀檢查'
      rows.push({
        id,
        low: !!a.low,
        motion: c.key,
        mode: e ? (id === 'player-run' ? 'reference' : 'mapped') : 'unverified',
        reason,
        frames: e?.frames ?? 0,
      })
    }
  }
  return rows
}
export function recommend(m, e, request) {
  const { cap, hard, motions, count, face, socket, family } = request
  if (
    (cap == null ? hard === true : !Number.isSafeInteger(cap) || cap < 1) ||
    !Number.isInteger(count) ||
    count < 1 ||
    !motions?.length ||
    motions.some((name) => !m.clips.some((c) => c.name === name))
  )
    throw Error('AVATAR-E301 請提供正整數人數及主線動作原名，硬上限需填正整數骨數')
  const ranked = []
  for (const a of m.assets.filter((x) => ['players', 'npcs'].includes(x.type))) {
    const id = keyOf(a)
    if (family && id.replace(/_low$/, '') !== family) continue
    const block = [],
      warnings = []
    if (request.match && !id.includes(request.match)) block.push('職責不符')
    const record = e.assets[id],
      tests = a.check === 'needs-rig' ? [] : e.tests[id] ?? []
    const joints = record?.bones.length || (a.check === 'procedural-11' ? 11 : null)
    if (a.check === 'needs-rig' || !joints) block.push('缺少蒙皮')
    if (record?.sha !== a.sha256 || m.library.sha256 !== e.library) block.push('來源已變，需重驗')
    if (!a.license || !/^CC BY-SA 4\.0$/.test(a.license)) block.push('來源權利待查')
    if (cap == null) warnings.push('未指定骨數，先依場景評估')
    if (cap != null && joints > cap) (hard ? block : warnings).push('超過 ' + cap + ' 骨')
    if (face && !['Blink', 'Smile'].every((n) => a.expressions.includes(n))) block.push('缺表情')
    if (socket) block.push('工具或盾牌掛點未驗')
    const missing = motions.filter((n) => !tests.some((c) => c.name === n))
    if (missing.length) block.push('動作未測 ' + missing.join('、'))
    ranked.push({
      id,
      title: a.zh + (a.low ? ' · 遠距' : ''),
      path: a.path,
      sha: a.sha256,
      joints,
      triangles: a.triangles * count,
      block,
      warnings,
    })
  }
  ranked.sort(
    (a, b) =>
      a.block.length - b.block.length ||
      a.warnings.length - b.warnings.length ||
      a.triangles - b.triangles ||
      a.id.localeCompare(b.id),
  )
  return {
    request,
    preview: ranked.find((r) => !r.block.length)?.id ?? null,
    ranked,
    status: '僅供試看，目標裝置效能、視覺與權利未實機核准',
  }
}

// A brief describes work for a creator. It never changes a model or grants approval.
export function brief(m, e, id, operation, target, context = '') {
  const asset = m.assets.find((a) => keyOf(a) === id && ['players', 'npcs'].includes(a.type))
  const record = e.assets[id]
  if (!asset || record?.sha !== asset.sha256) throw Error('請先核對角色來源與版本')
  const count = record.bones.length
  if (target != null && (!Number.isSafeInteger(target) || target < 1))
    throw Error('請輸入正整數目標骨數，或留白由 AI 評估')
  if (asset.check === 'procedural-11') throw Error('程序骨架請先核對原始角色與播放入口')
  const valid = count
    ? (operation === 'reduce' && (target == null || target < count)) ||
      (operation === 'add' && (target == null || target > count))
    : operation === 'bind'
  if (!valid)
    throw Error('請確認來源骨數與製作方向。骨數相同時先檢查權重與動作')
  return {
    skill: '.agents/skills/avatar-rig/SKILL.md',
    task: { add: '加骨', reduce: '減骨', bind: '初次綁骨' }[operation],
    id, source: asset.path, sha256: asset.sha256, credit: asset.contributor,
    license: asset.license || '待查', sourceBones: count, target: target ?? null,
    scope: target == null ? '先依場景提出骨數與能力取捨，取得確認再動工' : '先核對骨數限制與必備能力',
    context: context.trim() || '待補場景、限制、必要動作與保留能力，勿猜測',
    status: '待製作與本人目視驗收', human_reviewed: false,
    deliverables: ['可編輯副本及 GLB', '逐骨對照與能力損失', '同鏡位動作比較及真人驗收單'],
  }
}
