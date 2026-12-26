// Kamdet gardens and public works. Metres, local to the south gate.
// Mesh.box takes a bottom elevation, not a centre. Match each walkable part
// with a continuous proxy so the third-person camera doesn't bob on risers.
import {Mesh} from './geo.mjs';
import {TOWN, wall, garden, plazas} from './plan.mjs';
import {pool, grade, stairs, stairAt} from './grades.mjs';
import {rng, nearest, inPoly, polyDist} from './lib.mjs';
import {flowerRow} from './arch.mjs';

export function landscape({out,props,taken,st,views}) {
  const rand=rng(740401), canopy=[], beds=[], lamps=[];
  const m=new Mesh('garden-public-works'), c=new Mesh('paths');
  const blossoms=new Mesh('garden-blooms');
  const solid=(mat,x,y,z,w,h,d,opt={})=>{
    m.box(mat,x,y,z,w,h,d,opt);
    c.box('col',x,y,z,w,h,d,{skip:''});
  };
  function wallTop(x,y,z,w,d,h) {
    solid('castle',x,y-h,z,w,h,d,{ao:.56});
    m.box('ashlar',x,y-.08,z,w+.12,.13,d+.12);
  }
  // Base foliage uses Opus' existing atlas. Additional flowers are low-poly
  // cups, lavender spikes or white stars, with an individual golden centre.
  function flowers(x,y,z,length,kind,angle=0) {
    beds.push([x,y,z,length,kind,angle]);
    m.at({x,y,z,ry:angle},()=>flowerRow(m,0,.02,0,length,rand));
    const tints=[[1,.09,.135],[.49,.33,1],[1,1,.82],[1,.60,.055]];
    blossoms.at({x,y,z,ry:angle},()=>{
      const n=Math.ceil(length*3.5);
      for(let i=0;i<n;i++) {
        const u=length*((i+.5)/n-.5),v=rand.r(-.13,.13),h=rand.r(.27,.44),a=rand.r(-2,2);
        const petal=tints[kind];
        blossoms.beam('cloth',[u,-.04,v],[u,h,v],.016,.016,{tint:[.19,.5,.08],skip:'bt'});
        if(kind===1) {
          blossoms.at({x:u,y:h-.09,z:v},()=>blossoms.lathe('cloth',[[.015,0],[.057,.09],[.012,.25]],4,{tint:petal}));
        } else {
          const front=[u,h,v],r=kind===0?.114:.103,k=kind===0?5:7;
          const at=(j,s,t)=>[u+s*Math.cos(a+j*2*Math.PI/k),h+t,v+s*Math.sin(a+j*2*Math.PI/k)];
          for(let j=0;j<k;j++) blossoms.quad('cloth',front,at(j+.9,r*.63,.02),
            at(j+.48,r,kind===0?.083:.045),at(j,r*.66,.02),{tint:petal});
          blossoms.box('cloth',u,h,v,.066,.041,.064,{tint:[1,.52,.04]});
        }
      }
    });
  }
  function planter(x,z,length,kind,angle=0) {
    const y=grade(x,z);
    for(const obj of [m,c]) obj.at({x,y,z,ry:angle},()=>{
      obj.box(obj===m?'castle':'col',0,-.52,0,length+.26,1.02,.87,{skip:''});
      if(obj===m) {
        m.box('ashlar',0,.43,0,length+.34,.12,.97);
        m.box('dirt',0,.55,0,length,.03,.68);
      }
    });
    flowers(x,y+.58,z,length,kind,angle);
  }
  // Processional stair. The central 5.6 metres are always clear.
  const a=stairs, u=a.u;
  for(let f=0;f<a.flights;f++) {
    const start=a.start+f*(a.run+a.landing), rise=a.rise/a.count;
    for(let j=0;j<a.count;j++) {
      const z=-start-(j+.5)*a.run/a.count, y=f*a.rise+(j+1)*rise+.04;
      m.box('ashlar',u,y-1.04,z,5.96,1.04,a.run/a.count+.012,{ao:.82});
      m.box('brick',u,y-.064,z+a.run/a.count/2,5.9,.034,.035);
    }
    const h=f*a.rise+.04;
    c.quad('col',[u-3,h,-start],[u+3,h,-start],[u+3,h+a.rise,-start-a.run],[u-3,h+a.rise,-start-a.run]);
    if(f<a.flights-1) solid('cobble',u,h+a.rise-.86,-start-a.run-a.landing/2,6,.86,a.landing);
    for(const side of [-1,1]) {
      const x=u+side*3.28;
      for(let j=0;j<4;j++) {
        const n=start+(j+.5)*a.run/4;
        wallTop(x,stairAt(n)+.66,-n,.62,a.run/4,1.96);
      }
      const n=start+a.run;
      solid('castle',x,h+a.rise-1,-n,.92,2.28,.92);
      m.box('ashlar',x,h+a.rise+1.25,-n,1.08,.15,1.08);
      m.box('iron',x,h+a.rise+1.4,-n,.42,.1,.42);
      m.box('window',x,h+a.rise+1.5,-n,.32,.54,.32);
      m.box('iron',x,h+a.rise+2.04,-n,.53,.11,.53);
      lamps.push([x,h+a.rise+1.78,-n,.78]);
      if(f<2) {
        wallTop(x,h+a.rise+.68,-n-.7,.74,1.4,1.74);
        flowers(x,h+a.rise+.72,-n-.88,.74,f,Math.PI/2);
      }
    }
  }
  // Finish the top step on a paved apron instead of an exposed heightfield edge.
  solid('cobble',u,4.91,-70.5,6,.53,3.05);
  // Parallel garden walls on the lower bank of Bell Hall frame its central approach.
  // The west tower and the eastern fork each keep a clear lane around the beds.
  for (const side of [-1,1]) {
    for (let j=0;j<3;j++) {
      const n=110+j*2.25,x=-4+side*(6.65-j*.47),z=-n;
      const h=grade(x,z)+.77;
      wallTop(x,h,z,4.35,1.25,1.42);
      m.box('dirt',x,h+.05,z,4.05,.04,.89);
      flowers(x,h+.09,z,4,side<0?[1,2,1][j]:[0,3,0][j]);
    }
  }
  // West water court. Wading basin under a walkable arcade, with two flights.
  const {u:X,v:Z,hw:A,hd:B}=pool, base=grade(X,Z),deck=base+1.88;
  for(const s of [-1,1]) {
    wallTop(X,base+.61,Z+s*B,2*A+.45,.46,1);
    for(const q of [-1,1]) {
      wallTop(X+s*A,base+.61,Z+q*3.24,.42,3.52,1);
      flowers(X+s*4.5,base+.67,Z+q*B,4.5,q===1?0:1);
      // Water pours down short stone weirs; animated with the fountain material.
      const x=X+s*4.8,z=Z+q*B;
      solid('castle',x,base-.25,z+q*.65,1.35,1.77,1);
      m.box('ashlar',x,base+1.44,z+q*.41,1.63,.16,1.55);
      m.quad('water',[x-.43,base+1.54,z-q*.37],[x+.43,base+1.54,z-q*.37],
        [x+.47,base+.33,z-q*.69],[x-.47,base+.33,z-q*.69],{uv:[[0,1],[1,1],[1,0],[0,0]]});
    }
    for(let i=0;i<10;i++) {
      const x=X+s*(11.5-(i+.5)*.45);
      m.box('ashlar',x,base-.55,Z,.458,.55+1.88*(i+1)/10,3.2);
    }
    const l=X+s*11.5, r=X+s*A;
    const ends=s===1?[[r,deck],[l,base]]:[[l,base],[r,deck]];
    const [[x0,y0],[x1,y1]]=ends;
    c.quad('col',[x0,y0,Z+1.6],[x1,y1,Z+1.6],[x1,y1,Z-1.6],[x0,y0,Z-1.6]);
    for(const side of [-1,1]) {
      const z=Z+side*1.54;
      m.beam('timber',[l,base+.9,z],[r,deck+.9,z],.14,.13);
      for(let j=0;j<=5;j++) {
        const x=l+(r-l)*j/5,y=base+(deck-base)*j/5;
        m.box('timber',x,y-.19,z,.18,1.13,.18);
        c.box('col',x,base-.2,z,.91,y-base+1.12,.16,{skip:''});
      }
    }
  }
  solid('ashlar',X,deck-.35,Z,A*2,.35,3.2,{skip:''});
  for(let j=-2;j<=2;j++) solid('castle',X+j*3.42,base-.23,Z,.59,deck-base,3.06);
  for(const side of [-1,1]) {
    const z=Z+side*1.52;
    for(let j=0;j<4;j++) {
      const mid=X+(j-1.5)*3.42;
      for(let i=0;i<10;i++) {
        const t=i*Math.PI/10,b=t+Math.PI/10;
        m.beam('ashlar',[mid+1.57*Math.cos(t),base+.47+Math.sin(t),z],
          [mid+1.57*Math.cos(b),base+.47+Math.sin(b),z],.34,.24);
      }
    }
    for(let i=0;i<=16;i++) {
      const x=X-A+i*.875;
      m.box('castle',x,deck,z,.19,.86,.21);
      m.box('ashlar',x,deck+.78,z,.28,.17,.29);
    }
    m.box('ashlar',X,deck+.91,z,A*2+.25,.13,.3,{skip:''});
    c.box('col',X,deck-.06,z,A*2,1.09,.25,{skip:''});
  }
  // Promenade and planted edges. Keep street centres, spawn points and doors clear.
  for(const s of [-1,1]) {
    for(const n of [8.5,16.9]) planter(4.65*s,-n,3.7,s<0?3:0,Math.PI/2);
    planter(4.1*s,3.8,3.4,1,Math.PI/2);
    for(const t of [-1,1]) {
      planter(X+s*9.9,Z+t*4.35,3.4,t<0?2:3,Math.PI/2);
      canopy.push([X+s*10,Z+t*6.95,.76,1]);
    }
    planter(-4+s*12.4,-92,4.6,2,Math.PI/2);
    canopy.push([-4+s*12.4,-88.65,.9,5],[-4+s*12.4,-95.5,.74,3]);
    canopy.push([s*5.3,8,.8,1],[s*9.9,6.8,.84,3],[s*18,7,.88,5]);
    for(const t of [-1,1]) flowers(35+s*5,3.74,-58+t*4.1,6.2,s===t?1:3);
  }
  const occupied=(x,z,r)=>taken.some(t=>{
    const a=x-t.u,b=z-t.v,h=Math.cos(t.ry),k=Math.sin(t.ry);
    return Math.abs(a*h-b*k)<t.w/2+r&&Math.abs(a*k+b*h)<t.d/2+r;
  });
  function free(x,z,r) {
    if(!inPoly(wall,x,z)||polyDist(wall,x,z)<4.8||occupied(x,z,r))return false;
    if(st.some(s=>nearest(s.line,x,z)[0]<s.w/2+r*.7))return false;
    if(views.some(v=>v.route?.some(([a,b])=>Math.hypot(a-TOWN[0]-x,b-TOWN[1]-z)<r+1)))return false;
    if(props.some(([,a,,b])=>Math.hypot(a-TOWN[0]-x,b-TOWN[1]-z)<r+.7))return false;
    if(Math.abs(x-garden.u)<14&&Math.abs(z-garden.v)<11)return false;
    if(Math.abs(x-X)<14&&Math.abs(z-Z)<9)return false;
    if(Math.abs(x)<17&&z>-73||Math.hypot(x+4,z+92)<25)return false;
    return canopy.every(([a,b])=>Math.hypot(a-x,b-z)>r+2.7);
  }
  for(let i=0;i<2300 && canopy.length<103;i++){
    const x=rand.r(-84,88),z=rand.r(-157,-11),sp=rand.pick([1,3,3,5,5,2]);
    if(!free(x,z,sp===3?1.5:2.75))continue;
    canopy.push([x,z,rand.r(.58,.93),sp]);
    if(i%3===0)canopy.push([x+.91,z+.34,.74,6]);
  }
  out.push({id:'garden-arcade',m,c,x:TOWN[0],y:0,z:TOWN[1],ry:0,lamps});
  out.push({id:'garden-flowers',m:blossoms,x:TOWN[0],y:0,z:TOWN[1],ry:0,near:94});
  return {canopy,terraces:{pool,stairs,deck,beds,trees:canopy.length}};
}
