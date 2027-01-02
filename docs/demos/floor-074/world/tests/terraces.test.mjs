// Run on Node 24+. Inspect the packed game data, not just the design constants.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTown,audit} from '../../../../../floors/floor-074/tools/world/town-audit.mjs';
import {grade} from '../../../../../floors/floor-074/tools/world/grades.mjs';

const {world,phys,Player}=await loadTown();
const [ox,oz]=world.townOrigin;
const player=(u,n)=>new Player(phys,{x:ox+u,z:oz-n});
const {pool,stairs,deck,beds}=world.terraces;

test('baked heights at the shops, inn, gardens, central square, bell and ridge',()=>{
  for (const [u,n,h] of [[0,8,0],[6,43,0],[-36,55,2.25],[35,58,3.45],[-4,92,5.4],[-4,123,9.5],[-8,153,13.4]]) {
    assert.ok(Math.abs(grade(u,-n)-h)<.06);
    assert.ok(Math.abs(phys.hf.at(ox+u,oz-n)-h)<.06);
  }
  assert.equal(new Set(beds.map(b=>b[4])).size,4);
  assert.equal(stairs.flights*stairs.count,27);
});

test('S28 centre and both edges fit the delivered GLB on all 13 routes',()=>{
  const {report}=audit(phys,world);
  assert.equal(report.length,13);
  for(const r of report){
    assert.equal(r.blocked,0,r.route);
    assert.ok(r.limit>=.5 && r.jump<.16,JSON.stringify(r));
  }
});
for(const phone of [false,true])test((phone?'phone':'desktop')+' – 180 s of turns, pairs, lanes and shop stops',()=>{
  const {sim}=audit(phys,world,phone);
  const p={x:ox,z:oz-10},ps=sim.people.map(o=>[o.x,o.y]);
  const paired=sim.people.filter(w=>w.leader);
  let max=0,close=0,stops=0,turns=0;
  assert.equal(sim.people.length,phone?17:34);
  assert.ok(paired.length>=2);
  for(let i=0;i<5400;i++){
    p.x=ox+Math.sin(i*.003)*35;p.z=oz-10-i/40;
    const dirs=sim.people.map(w=>w.dir);
    sim.update(1/30,14,p);
    for(const [k,w] of sim.people.entries()){
      const d=Math.hypot(w.x-ps[k][0],w.y-ps[k][1]);ps[k]=[w.x,w.y];
      assert.ok(Number.isFinite(w.yaw)&&d<.15,w.route.id);
      max=Math.max(max,d);
      if(i%4===0)assert.ok(sim.free(w.x,w.y),w.route.id);
      if(w.dir!==dirs[k])turns++;
      if(w.mode==='stop')stops++;
      if(w.leader&&Math.hypot(w.x-w.leader.x,w.y-w.leader.y)<1.65)close++;
    }
  }
  const near=close/(5400*paired.length);
  console.log({phone,pairs:paired.length,near,max,turns,stops});
  assert.ok(near>.90&&turns>5&&stops>10);
});

for(const sign of [-1,1]){
  test('walk up/down flower steps, direction '+sign,()=>{
    const p=player(-8,sign===1?51:73);
    for(let i=0;i<210;i++)p.step(0,sign,1/30);
    assert.ok(Math.abs(p.p.z-(oz-(sign===1?73.4:50.6)))<.1,JSON.stringify(p.p));
    assert.ok(Math.abs(p.p.y-(sign===1?5.4:0))<.12);
  });
  test('cross the elevated walk dry, direction '+sign,()=>{
    const p=player(pool.u-13*sign,-pool.v);
    for(let i=0;i<245;i++){
      p.step(sign,0,1/30);
      if(Math.abs(p.p.x-ox-pool.u)<6.85){
        assert.ok(Math.abs(p.p.y-deck)<.05&&p.p.y>pool.level,JSON.stringify(p.p));
      }
    }
    assert.ok((p.p.x-ox-pool.u)*sign>12.85,JSON.stringify(p.p));
  });
}
test('stone balustrades keep a sprint on the bridge',()=>{
  const p=player(pool.u-13,-pool.v);
  for(let i=0;i<122;i++)p.step(1,0,1/30);
  for(let i=0;i<60;i++)p.step(0,1,1/30,{run:true});
  assert.ok(p.p.z-oz-pool.v > -1.35&&Math.abs(p.p.y-deck)<.05,JSON.stringify(p.p));
});

test('default gate and four selectable starts are clear in the packed world',()=>{
  assert.deepEqual(Object.keys(world.spawns).filter(k=>world.spawns[k].default),['south-gate']);
  for(const name of ['south-gate','flower-steps','water-court','east-garden','north-ridge']){
    const s=world.spawns[name];
    const p=new Player(phys,s);
    for(let i=0;i<30;i++)p.step(0,0,1/30);
    assert.ok(Math.hypot(p.p.x-s.x,p.p.z-s.z)<.02,name);
    assert.ok(Number.isFinite(p.p.y)&&Math.abs(p.p.y-phys.hf.at(s.x,s.z))<.24,name);
  }
});
