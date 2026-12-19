// MIT. AI-assisted, human_reviewed: false. Offline inspection view derived from the four-clip kit.
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'

const here = new URL('.', import.meta.url)
const local = name => readFile(new URL(name, here), 'utf8')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
export async function sample(kit = new URL('../kit/', here)) {
  const require = createRequire(new URL('package.json', kit))
  const {GLTFLoader} = await import(pathToFileURL(require.resolve('three/addons/loaders/GLTFLoader.js')))
  const {bindPatrol} = await import(new URL('play.mjs', kit))
  const data = name => readFile(new URL(name,kit))
  const profile = JSON.parse(await data('profile.json'))
  const bytes = await data('patrol-46.glb')
  assert.equal(hash(bytes),profile.nativeSHA256)
  assert.equal(profile.human_reviewed,false)
  const motion = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
  const actor = bindPatrol(motion.scene.clone(),motion,profile,{requireSkin:false})
  const names = Object.keys(profile.bones)
  const descriptions = Object.fromEntries((await data('bones.md')).toString().split('\n')
    .filter(s=>s.startsWith('| `')).map(s=>{
      const cols=s.split('|').map(t=>t.trim())
      return [cols[1].replaceAll('`',''),cols[2]]
    }))
  const bones=names.map(name=>{
    const {parent,targets,role}=profile.bones[name]
    assert.ok(descriptions[name],name)
    return {name,parent:names.indexOf(parent),role,targets,label:descriptions[name]}
  })
  const count = Math.round(actor.durationS*profile.fps)+1
  assert.equal(count,353)
  assert.equal(bones.length,46)
  // World position in the stationary rig and its unit quaternion. World travel is kept separate.
  const buf = Buffer.alloc(bones.length*count*7*4)
  const travel=[]
  let cursor=0
  try{
    for(let i=0;i<count;i++){
      const t=actor.sample(i/profile.fps)
      travel.push(Number(t.zM.toFixed(9)))
      for(const name of names){
        const n=actor.joints.get(name)
        const pos=n.position.clone(),q=n.quaternion.clone(),scale=n.scale.clone()
        n.matrixWorld.decompose(pos,q,scale)
        assert.ok(scale.distanceTo(scale.clone().setScalar(1)) < 0.00001)
        for(const val of [...pos.toArray(),...q.normalize().toArray()]){
          assert.ok(Number.isFinite(val)); cursor=buf.writeFloatLE(val,cursor)
        }
      }
    }
    assert.equal(cursor,buf.length)
    return {ai_assisted:true,human_reviewed:false,sha:hash(bytes),bones,travel,fps:profile.fps,
      steps:actor.steps.map(({id,first,end})=>({id,first,end})),poses:buf.toString('base64')}
  }finally{actor.release()}
}
export async function build(info){
  const reader=(await local('reader.mjs')).replace('export function readPoses', 'function readPoses')
  const js=reader+'\n'+await local('view.js')
  const css=await local('view.css')
  const html=await local('shell.html')
  const payload='const recording='+JSON.stringify(info).replaceAll('<','\\u003c')+';\n'+js
  const integrity=s=>"'sha256-"+createHash('sha256').update(s).digest('base64')+"'"
  assert.ok(!payload.toLowerCase().includes('</script'))
  return html.replace('<!--code-->',()=>payload).replace('/*css*/',()=>css)
      .replace('JS_HASH',integrity(payload)).replace('CSS_HASH',integrity(css))
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const out=process.argv[2]??'patrol.html'
  const html=await build(await sample())
  await writeFile(out,html,{flag:'wx'})
  console.log(out,Buffer.byteLength(html),hash(html))
}
