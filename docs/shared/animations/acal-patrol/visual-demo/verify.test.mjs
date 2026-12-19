// MIT. AI-assisted. Verification only, never loads a character or a network resource.
import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {sample,build} from './build.mjs'
import {readPoses} from './reader.mjs'
const root = new URL('../kit/',import.meta.url)
const require=createRequire(new URL('package.json',root))
const source=file=>readFile(new URL(file,root))
const {GLTFLoader}=await import(pathToFileURL(require.resolve('three/addons/loaders/GLTFLoader.js')))
const T=await import(pathToFileURL(require.resolve('three/addons/loaders/GLTFLoader.js').replace(/examples[\\/]jsm[\\/]loaders[\\/]GLTFLoader.js$/,'build/three.module.js')))
const recording=await sample()
const {point,timing}=readPoses(recording)
test('353 timed samples, including both endpoints and the two walk cycles',()=>{
  assert.deepEqual([0,60,116,148,180,244,292,352].map(timing).map(t=>[t.id,t.local,t.distance]),[
    ['M01',0,0],['M09',0,0],['M03',0,.6],['M03',32,1.2],['M03',0,1.8],['M10',0,3],['M01',0,3.3],['M01',60,3.3]])
  assert.throws(()=>point(353,0),RangeError)
  assert.throws(()=>point(-1,1),RangeError)
  assert.throws(()=>point(1,46),RangeError)
  assert.throws(()=>readPoses({...recording,poses:''}))
})
test('every joint and socket matches raw Three.js mixer playback',async()=>{
  const profile=JSON.parse(await source('profile.json'))
  const raw=await new GLTFLoader().parseAsync(Uint8Array.from(await source('patrol-46.glb')).buffer,'')
  const parents=recording.bones.map(b=>raw.scene.getObjectByName(T.PropertyBinding.sanitizeNodeName(b.name)))
  let worst=0,checked=0
  for(const [i,step] of recording.steps.entries()){
    const mixer=new T.AnimationMixer(raw.scene)
    const clip=T.AnimationClip.findByName(raw.animations,profile.clips[step.id].name)
    const action=mixer.clipAction(clip).setLoop(T.LoopOnce,1)
    action.clampWhenFinished=true;action.play()
    const end=i===5?step.end:step.end-1
    for(let frame=step.first;frame<=end;frame++){
      const t=timing(frame)
      mixer.setTime(clip.duration*t.local/(step.end-step.first))
      raw.scene.updateMatrixWorld(true)
      assert.equal(t.index,i)
      for(const [index,node] of parents.entries()){
        if(index)assert.equal(node.parent,parents[recording.bones[index].parent])
        for(const [mm,world] of [[[0,0,0],false],[[-4,21,7],true],[[132,72,50],true],[[500,-500,500],false]]){
          const expected=new T.Vector3(...mm).multiplyScalar(.001).applyMatrix4(node.matrixWorld)
          if(world)expected.z+=t.distance
          const actual=new T.Vector3(...point(frame,index,mm,world))
          const diff=expected.distanceTo(actual)
          assert.ok(diff<.000005,[frame,node.name,diff].join(' '))
          worst=Math.max(worst,diff);checked++
        }
      }
    }
    mixer.stopAllAction();mixer.uncacheRoot(raw.scene)
  }
  assert.equal(checked,64952)
  console.log({checked,worstMM:worst*1000})
})
test('reproducible standalone page with integrity policy and no external references',async()=>{
  const html=await build(recording)
  assert.equal(html,await build(await sample()))
  for(const tag of ['script','style']){
    const block=html.split('<'+tag+'>')[1].split('</'+tag+'>')[0]
    const h=createHash('sha256').update(block).digest('base64')
    assert.ok(html.includes(tag+"-src 'sha256-"+h+"'"))
  }
  assert.ok(html.includes("default-src 'none'"))
  assert.doesNotMatch(html,/<(?:audio|link|video|iframe|img|object)\b|\b(?:src|action)=|\b(?:fetch|import)\(/i)
  assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['https://creativecommons.org/licenses/by-sa/4.0/','https://github.com/waterdolphinkiller/sao-100-floors/pull/216'])
  assert.doesNotMatch(html,/\/Users\/|\.planning\/|player[_-][a-z0-9]+|\.png\b|\.jpg\b|\.webp\b|localhost/i)
  assert.ok(Buffer.byteLength(html)<700000)
})
