// Foldable canvas-and-wood glider, original procedural geometry.
// ai_assisted: true, human_reviewed: false
import * as THREE from 'three';

export function createWings(scene) {
  const root = new THREE.Group(); root.name = 'mechanical-glider';
  const canvas = new THREE.MeshStandardMaterial({color: 0xd6ba87, roughness: .92, side: THREE.DoubleSide});
  const trim = new THREE.MeshStandardMaterial({color: 0x876044, roughness: .9});
  const metal = new THREE.MeshStandardMaterial({color: 0x685d4b, metalness: .45, roughness: .68});
  const leather = new THREE.MeshStandardMaterial({color: 0x563c2a, roughness: 1});
  const geos = new Set(), mats = [canvas, trim, metal, leather];
  const V = (x,y,z) => new THREE.Vector3(x,y,z);
  function mesh(parent, g, m) {
    geos.add(g); const obj = new THREE.Mesh(g,m); parent.add(obj); return obj;
  }
  function bar(parent,a,b,r,m=trim) {
    const vec=b.clone().sub(a); const obj=mesh(parent,new THREE.CylinderGeometry(r,r,vec.length(),8),m);
    obj.position.copy(a).add(b).multiplyScalar(.5); obj.quaternion.setFromUnitVectors(V(0,1,0),vec.normalize());
  }
  const halves=[];
  // The sail's leading and trailing edges are supported by wooden spars and ribs.
  for (const sign of [-1,1]) {
    const hinge = new THREE.Group(); hinge.position.set(sign*.09, .10, 0); root.add(hinge); halves.push({hinge,sign});
    const leading=[], trailing=[];
    for (let i=0;i<=7;i++) {
      const t=i/7, x=sign*2.02*t;
      leading.push(V(x,.14+.23*Math.sin(t*Math.PI/2),-.10+.38*t*t));
      trailing.push(V(x,.10+.26*t, .88-.72*t*t));
      bar(hinge,leading[i],trailing[i],.016);
      if(i) {
        bar(hinge,leading[i-1],leading[i],.035);
        bar(hinge,trailing[i-1],trailing[i],.022);
        const a=leading[i-1], b=leading[i], c=trailing[i], d=trailing[i-1];
        const center=a.clone().add(b).add(c).add(d).multiplyScalar(.25); center.y+=.06;
        const arr=[a,b,center,b,c,center,c,d,center,d,a,center].flatMap(v=>v.toArray());
        const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3)); g.computeVertexNormals();
        mesh(hinge,g,canvas);
      }
    }
    bar(hinge,V(0,-.32,0),leading[4],.025,metal);
    bar(hinge,V(0,-.32,0),trailing[4],.018,metal);
  }
  const pack=mesh(root,new THREE.BoxGeometry(.28,.44,.16),leather); pack.position.set(0,-.18,-.015);
  bar(root,V(-.18,.1,0),V(.18,.1,0),.05,metal);
  root.visible=false; scene.add(root);
  let open=0; const up=new THREE.Vector3();
  return {
    root, get open(){return open;},
    update(dt,hero,on,pull=0) {
      open+=((on?1:0)-open)*Math.min(1,Math.max(0,dt)*(on?7:11));
      root.visible=open>.03&&hero.visible;
      if(!root.visible)return;
      for(const {hinge,sign} of halves) {
        hinge.rotation.y=-sign*(1-open)*1.43;
        hinge.rotation.z=sign*(-(1-open)*.18+open*Math.min(1,Math.max(0,pull))*.035);
      }
      root.quaternion.copy(hero.quaternion);
      up.set(0,1.30,.17).applyQuaternion(hero.quaternion); root.position.copy(hero.position).add(up);
    },
    dispose(){root.removeFromParent(); geos.forEach(g=>g.dispose()); mats.forEach(m=>m.dispose());}
  };
}
