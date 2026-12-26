import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const url=path=>new URL(path,import.meta.url);
const hooks=registerHooks({resolve(id,ctx,next){
  return id==='three'?{url:url('../../../floor-041/three.module.min.js').href,shortCircuit:true}:next(id,ctx);
}});
const {GLTFLoader}=await import('../../../floor-010/vendor/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('../../../floor-010/vendor/libs/meshopt_decoder.module.js');
const {dress,outfit,bodies}=await import('../src/civic-dress.mjs');
const {DEFAULT_OUTFITS,hexToLinear}=await import('../../../../shared/town-life/looks.js');
const {loadTown}=await import('../../../../../floors/floor-074/tools/world/town-audit.mjs');
const {phys,world,Player}=await loadTown();
hooks.deregister();

test('inn door and tower approach have room, and the entrance bench is on the east side',()=>{
  const {bench}=JSON.parse(readFileSync(url('../data/placements.json')));
  assert.ok(bench.some(([x,,z])=>Math.hypot(x+639.4,z-842.6)<.05));
  assert.ok(!bench.some(([x,,z])=>Math.abs(x+644)<2.1&&z>840&&z<845));
  for(const x of [-644.35,-644,-643.65]){
    const p=new Player(phys,{x,z:846,yaw:0});
    for(let i=0;i<75;i++)p.step(0,1,1/30);
    assert.ok(p.p.z<839,JSON.stringify(p.p));
    for(let i=0;i<75;i++)p.step(0,-1,1/30);
    assert.ok(p.p.z>845.8,JSON.stringify(p.p));
  }
  const lamps=world.lamps.filter(([x,,z])=>Math.hypot(x+664.9,z-755.8)<4);
  assert.ok(lamps.length&&lamps.every(l=>l[3]<=.9)&&lamps.some(l=>l[3]===.3));
});
test('eleven Phase 4B shirt/coat combinations and four scarf colours on Opus bodies',()=>{
  const people=Array.from({length:34},(_,i)=>outfit(i));
  assert.equal(new Set(people.map(x=>x.body)).size,4);
  assert.equal(new Set(people.map(x=>x.scarfTint.join())).size,4);
  for(const [i,p] of people.entries()){
    assert.deepEqual([p.clothLight,p.clothDark],DEFAULT_OUTFITS[i%11].map(hexToLinear));
  }
});
// Node has no DOM image decoder. Parse the GLB with just image references removed
// in memory. The browser checks load the unmodified GLBs and their actual textures.
for(const name of bodies)test(name+' original skeleton fits animated trim on Walk and Idle',async()=>{
  const buf=readFileSync(url('../../../floor-024/'+name+'.glb'));
  const end=20+buf.readUInt32LE(12), json=JSON.parse(buf.toString('utf8',20,end));
  delete json.images;delete json.textures;
  json.materials=json.materials.map(()=>({}));
  const j=Buffer.from(JSON.stringify(json)), len=(j.length+3)&~3;
  const out=Buffer.concat([buf.subarray(0,20),j,Buffer.alloc(len-j.length,32),buf.subarray(end)]);
  out.writeUInt32LE(len,12);out.writeUInt32LE(out.length,8);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf=await loader.parseAsync(Uint8Array.from(out).buffer,'');
  const before=gltf.scene.getObjectByName('Body').geometry.attributes.position.count;
  const kit=await dress(gltf,name,18),m=kit.mesh;
  assert.equal(m.geometry.attributes.position.count,before+210);
  assert.equal(m.geometry.attributes.motion.itemSize,3);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <map_fragment>\n#include <color_fragment>'};
  m.material.onBeforeCompile(shader);
  for(const key of ['vat','restTex']){
    const {data,width,height}=shader.uniforms[key].value.image;
    assert.ok(data.every(Number.isFinite));
    const neck=4*before;
    const samples=Array.from({length:height},(_,f)=>data[4*width*f+neck+1]);
    assert.ok(samples.every(y=>y>1&&y<1.6));
    assert.ok(Math.max(...samples)-Math.min(...samples)>1e-5);
  }
  kit.dispose();
});
