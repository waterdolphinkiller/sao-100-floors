// AI-assisted · human_reviewed: false. Run locally with Node and three.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {preparePatrol} from './play.mjs'
const read=name=>readFileSync(new URL(name,import.meta.url))
const active={sample(){console.log('Keep native idle or the safe rest pose.')}}
const result=await preparePatrol(async()=>{
  const profile=JSON.parse(read('profile.json'))
  const bytes=read('patrol-46.glb')
  if(createHash('sha256').update(bytes).digest('hex')!==profile.nativeSHA256)throw Error('Invalid GLB')
  const motion=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
  // A model-free test ONLY. For an actual character, keep the default requireSkin=true.
  return {root:motion.scene.clone(),motion,profile}
},active,{requireSkin:false})
if(!result.ok){
  console.error(result.reason)
  result.player.sample(0)
  process.exitCode=1
}else{
  const actor=result.player
  try{
    for(const f of [0,60,116,148,180,244,292,352]){
      const {id,frame,zM}=actor.sample(f/60)
      const wrist=actor.joints.get('Hand.R')
      console.log(id,frame,'z (m)',zM.toFixed(3),'Hand.R (m, in place)',
        wrist.matrixWorld.elements.slice(12,15).map(x=>x.toFixed(4)).join(' '))
    }
  }finally{actor.release()}
}
