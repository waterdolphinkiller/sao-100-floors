// Phase 4B walking policy on the v0.4 street plan. Coordinates below are local (east, north).
// S28 uses north-positive map metres; convert to Three's -Z only at the boundary.
import * as S28 from '../../../../shared/town-life/walk.js';
import {spline} from './spline.mjs';
export const routes = [
  ['avenue', [[-1.85,3],[1.85,3],[1.85,21],[-1.85,21]],true,1.2,4],
  ['waystone', [[2.45,22],[2.45,32.4],[-2.45,32.4],[-2.45,22]],true,.8,2],
  ['amber-key', [[.3,10],[.3,21],[2.4,22],[2.4,30],[3.2,32],[6.6,32],[6.6,35.1]],false,.8,2],
  ['stairs', [[-5.8,28],[-7,33],[-9.7,44],[-8,53],[-8,68],[-9,74],[-10,80]],false,1.2,3],
  ['west', [[-5.8,28],[-8,31.8],[-15,31.8],[-24,31],[-40,34],[-55,42],[-63,54],[-65,70],[-58,82],[-42,89],[-25,92],[-18,92]],false,1,3],
  ['east', [[6,27.7],[14,27.7],[22,28.4],[36,31],[54,43],[59,55],[63,69],[57,81],[42,86],[17,90]],false,1,3],
  ['arcade', [[-63,54],[-50,55],[-36,55],[-22,55],[-16,51],[-9.5,47]],false,.6,2],
  ['fountain', Array.from({length:16},(_,i)=>[-4+6.0*Math.cos(i*Math.PI/8),92+6.0*Math.sin(i*Math.PI/8)]),true,.8,3],
  ['ridge', [[-24,102],[-46,112],[-52,128],[-34,142],[-8,148],[14,148],[32,138],[34,118]],false,.8,2],
  ['hill', [[14,104],[34,118],[53,128],[66,146.6]],false,1,2],
  ['garden', [[46.8,58],[51,58.5],[56,57],[60,57]],false,.8,1]
];
export function population(phy,world,phone=false) {
  let seed=74263;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const [ox,oz]=world.townOrigin,{pool}=world.terraces;
  const map=([u,n])=>[ox+u,n-oz];
  const at=(x,y)=>{
    const z=-y,h=phy.hf.at(x,z);
    const bridge=Math.abs(x-ox-pool.u)<pool.hw+4.6&&Math.abs(z-oz-pool.v)<1.38;
    const floor=phy.ground(x,h,z,h+(bridge?2.04:.68))[0];
    return Number.isFinite(floor)&&floor>-100 ? floor : h;
  };
  const free=(x,y)=>{
    const p={x,y:at(x,y),z:-y};
    phy.resolve(p,.37);
    return Math.hypot(p.x-x,p.z+y)<.015;
  };
  function route([id,pts,loop,width,weight]) {
    const r=S28.routeFrom([],{id,points:(['ridge','east','west'].includes(id)?spline(pts,2):pts).map(map),loop,weight},{round:1.6});
    S28.fit(r,free,width);
    return r;
  }
  const lanes=routes.map(route);
  // Separate the short market circuits from the longer hill walks so both districts stay active.
  const options={rng:random,pairs:.38,room:1.05,meander:.29};
  const market=S28.createCrowd(lanes.slice(0,3),phone?6:13,options);
  const hill=S28.createCrowd(lanes.slice(3),phone?9:19,options);
  const browsers=[-1,1].map((sign,i)=>{
    const r=route(['supplies'+i,[[sign*3.16,5],[sign*3.16,19]],false,.6,1]);
    const stops=S28.stopsFor(r,[8.4,17.4].map(n=>({kind:'cart',center:map([sign*7,n])})),{gap:6});
    return S28.createWalker(r,{rng:random,start:i?7:1,lane:0,stops,speed:1.05});
  });
  const walkers=[...market.members,...hill.members], people=[...walkers,...browsers];
  const othersA=[...hill.members,...browsers],othersB=[...market.members,...browsers];
  const pl={x:0,y:0},target=[0,0];
  // S28 offsets are relative to *direction of travel*. A U-turn changes the sign
  // instantly. Smooth in route space (including the loop seam), not through walls
  // in world space. Keep the independent S28 goal for each member of a pair.
  const tracks=people.map(w=>({s:w.s,side:w.dir*w.off,x:w.x,y:w.y,pace:0}));
  const a={};
  function followLane(w,i,dt){
    const t=tracks[i],r=w.route,L=r.length;
    let along=w.s-t.s;
    if(r.loop)along-=Math.round(along/L)*L;
    let across=w.dir*w.off-t.side;
    const k=Math.min(1,2.35*dt/(Math.hypot(along,across)||1));
    t.s+=along*k; t.side+=across*k;
    if(r.loop)t.s=(t.s+L)%L;
    S28.sampleInto(r,t.s,a);
    const x=a.x-a.ty*t.side, y=a.y+a.tx*t.side;
    const moved=Math.hypot(x-t.x,y-t.y);
    t.pace+=(moved/Math.max(.001,dt)-t.pace)*Math.min(1,dt*6);
    w.pace=t.pace;
    w.x=t.x=x;w.y=t.y=y;
  }
  return {people,walkers,browsers,at,free,lanes,
    update(dt,hours,p) {
      target[0]=pl.x=p.x; target[1]=pl.y=-p.z;
      market.update(dt,hours,pl,othersA); hill.update(dt,hours,pl,othersB);
      for(const w of browsers)w.update(dt,target,free,walkers);
      S28.chat(browsers,random);
      for(let i=0;i<people.length;i++)followLane(people[i],i,dt);
      for(const w of walkers) if(w.leader) w.fade=w.leader.fade;
    }};
}
