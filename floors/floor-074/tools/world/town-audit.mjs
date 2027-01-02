// Offline inspection of the actual delivered GLB. No NPM install required on Node 22.15+.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import {heightAt} from './height-read.mjs';
import {population} from '../../../../docs/demos/floor-074/world/src/town-walk.mjs';
import {sample} from '../../../../docs/shared/town-life/walk.js';
const local=p=>new URL(p,import.meta.url);
const read=p=>fs.readFileSync(local('../../../../docs/demos/floor-074/world/'+p));
export async function loadTown(){
  const hooks=registerHooks({resolve(id,c,next){
    return id==='three'?{url:local('../../../../docs/demos/floor-041/three.module.min.js').href,shortCircuit:true}:next(id,c);
  }});
  const {Physics,Player}=await import('../../../../docs/demos/floor-074/world/src/physics.mjs');
  const {GLTFLoader}=await import('../../../../docs/demos/floor-010/vendor/loaders/GLTFLoader.js');
  const {MeshoptDecoder}=await import('../../../../docs/demos/floor-010/vendor/libs/meshopt_decoder.module.js');
  hooks.deregister();
  const world=JSON.parse(read('data/world.json'));
  const at=heightAt(world.heightfield,gunzipSync(read('data/height.bin')));
  const hf={at,slope:(x,z)=>[at(x+.5,z)-at(x-.5,z),at(x,z+.5)-at(x,z-.5)]};
  const buf=gunzipSync(read('data/trees.bin')), trees={n:buf.length/8,x:[],z:[],s:[],sp:[]};
  for(let i=0;i<buf.length;i+=8){
    trees.x.push(buf.readUInt16LE(i)*2800/65535-1400);
    trees.z.push(buf.readUInt16LE(i+2)*2800/65535-1400);
    trees.s.push(buf[i+4]/100);trees.sp.push(buf[i+6]);
  }
  const phys=new Physics(hf,world,trees,()=>-Infinity);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for(const f of world.models.collision){
    const {scene}=await loader.parseAsync(Uint8Array.from(read('models/'+f)).buffer,'');
    scene.updateMatrixWorld(true);phys.addMesh(scene);
  }
  return {world,phys,Player};
}
export function audit(phys,world,phone=false){
  const sim=population(phys,world,phone);
  const report=[];
  for (const r of [...sim.lanes,...sim.browsers.map(w=>w.route)]){
    let last, jump=0, blocked=0, first=null;
    for(let s=0;s<r.length;s+=.16){
      const a=sample(r,s), h=sim.at(a.x,a.y);
      if(last!=null)jump=Math.max(jump,Math.abs(last-h));
      last=h;
      for(const edge of [-1,0,1]){
        const x=a.x-a.ty*r.limit*edge, y=a.y+a.tx*r.limit*edge;
        if(!sim.free(x,y)){blocked++; first??=[x+650,y+878].map(v=>+v.toFixed(1));}
      }
    }
    report.push({route:r.id,limit:+r.limit.toFixed(1),jump:+jump.toFixed(3),blocked,first});
  }
  return {sim,report};
}
if(import.meta.main){
  const {world,phys}=await loadTown();
  const {sim,report}=audit(phys,world);
  console.table(report);
  console.log(sim.walkers.map(m=>m.route.id+(m.leader?'*':'')).join(' '));
}
