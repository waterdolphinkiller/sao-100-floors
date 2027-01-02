// Alpha.1 trajectories, Opus GLBs, Phase 4B dress. Story NPCs stay in people.mjs.
import * as T from 'three';
import {population} from './town-walk.mjs';
import {dress,bodies,outfit} from './civic-dress.mjs';

export async function citizens(group,phy,world,phone,low,load) {
  const sim=population(phy,world,phone),limit=phone?8:low?14:18;
  const names=phone?bodies.slice(0,2):bodies;
  const kits=await Promise.all(names.map(async name=>dress(await load(name),name,limit)));
  const meshes=new Map(kits.map(({mesh})=>[mesh.name,mesh]));
  for(const {mesh} of kits)group.add(mesh);
  const cast=sim.people.map((person,i)=>{
    const clothes=outfit(i,names);
    return {person,clothes,mesh:meshes.get(clothes.body),visible:false,
      scale:.96+(i*7%13)*.007,phase:(i*.63)%1,rest:(i*.37)%1,walk:0};
  });
  const shadow=new T.InstancedMesh(new T.CircleGeometry(.31,12).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({transparent:true,opacity:.23,color:0x301927,depthWrite:false}),limit);
  shadow.frustumCulled=false;shadow.count=0;group.add(shadow);
  const matrix=new T.Matrix4(),active=[],spot=new T.Object3D();
  function clear(){
    for(const {mesh} of kits){mesh.visible=false;mesh.count=0;}
    for(const a of cast)a.visible=false;
    shadow.count=0;
  }
  return {sim,cast,meshes,update(p,hours,dt,camera,view,ball) {
    clear();
    if(Math.abs(p.x-world.townOrigin[0])>165||Math.abs(p.z-world.townOrigin[1]+85)>165)return;
    dt=Math.min(.12,Math.max(0,dt));
    for(let t=dt;t>0;t-=1/30)sim.update(Math.min(1/30,t),hours,p);
    active.length=0;
    for(const a of cast) {
      const w=a.person,pace=w.mode&&w.mode!=='walk'?0:w.pace??w.speed??0;
      a.phase=(a.phase+dt*Math.min(2.3,pace)/1.42)%1;
      a.rest=(a.rest+dt/4)%1;
      a.walk+=(Math.min(1,pace/.64)-a.walk)*(1-Math.exp(-10*dt));
      a.dist=(w.x-p.x)**2+(-w.y-p.z)**2;
      if(w.fade<.025||a.dist>(phone?26:39)**2)continue;
      a.h=sim.at(w.x,w.y);
      ball.center.set(w.x,a.h+.9,-w.y);
      if(camera&&(!view.intersectsSphere(ball)||camera.position.distanceToSquared(ball.center)<.8))continue;
      active.push(a);
    }
    active.sort((a,b)=>a.dist-b.dist);
    for(const a of active) {
      if(shadow.count===limit)break;
      const {person:w,mesh,clothes}=a,slot=mesh.count++,attrs=mesh.geometry.attributes;
      mesh.visible=a.visible=true;
      spot.position.set(w.x,a.h,-w.y);spot.rotation.y=w.yaw;
      spot.scale.setScalar(a.scale*w.fade);spot.updateMatrix();
      mesh.setMatrixAt(slot,spot.matrix);
      attrs.motion.setXYZ(slot,a.phase,a.rest,a.walk);
      for(const k of ['clothLight','clothDark','hairTint','scarfTint'])attrs[k].setXYZ(slot,...clothes[k]);
      shadow.setMatrixAt(shadow.count++,matrix.makeScale(spot.scale.x,1,spot.scale.x*.75).setPosition(w.x,a.h+.022,-w.y));
    }
    for(const {mesh} of kits)if(mesh.count){
      mesh.instanceMatrix.needsUpdate=true;
      for(const attr of Object.values(mesh.geometry.attributes))if(attr.isInstancedBufferAttribute)attr.needsUpdate=true;
    }
    shadow.instanceMatrix.needsUpdate=true;
  },dispose() {
    for(const kit of kits)kit.dispose();
    shadow.removeFromParent();shadow.geometry.dispose();shadow.material.dispose();shadow.dispose();
  }};
}
