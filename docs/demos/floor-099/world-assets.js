// Procedural white-stone / steel-arch Act X scenery. PBR textures referenced from floor-001 (CC0, zero duplicated binaries).
const PBR='../floor-001/textures/pbr/';
export function buildWorld(THREE, scene){
 const tex=new THREE.TextureLoader();
 const stone=new THREE.MeshStandardMaterial({map:tex.load(PBR+'castle_stone_diff.webp'),normalMap:tex.load(PBR+'castle_stone_nor.webp'),roughnessMap:tex.load(PBR+'castle_stone_rough.webp'),roughness:0.9,metalness:0});
 stone.map.wrapS=stone.map.wrapT=THREE.RepeatWrapping; stone.map.repeat.set(24,24);
 const cobble=new THREE.MeshStandardMaterial({map:tex.load(PBR+'cobble_diff.webp'),normalMap:tex.load(PBR+'cobble_nor.webp'),roughness:0.85});
 cobble.map.wrapS=cobble.map.wrapT=THREE.RepeatWrapping; cobble.map.repeat.set(30,30);
 const iron=new THREE.MeshStandardMaterial({map:tex.load(PBR+'dark_iron_diff.webp'),roughness:0.55,metalness:0.9});
 const plaster=new THREE.MeshStandardMaterial({map:tex.load(PBR+'plaster_diff.webp'),roughness:0.8});
 const roofM=new THREE.MeshStandardMaterial({map:tex.load(PBR+'roof_diff.webp'),roughness:0.75});
 const gold=new THREE.MeshStandardMaterial({color:0xc9a24d,roughness:0.35,metalness:1});
 const white=new THREE.MeshStandardMaterial({color:0xe8e4da,roughness:0.85});
 const ruby=new THREE.MeshStandardMaterial({color:0x9e1b32,emissive:0x5c0a1c,roughness:0.3,metalness:0.2});
 const g=new THREE.Group(); scene.add(g);
 const ground=new THREE.Mesh(new THREE.CircleGeometry(118,64),cobble);
 ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; g.add(ground);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(116,1.6,8,72),iron);
 rim.rotation.x=Math.PI/2; rim.position.y=1.2; g.add(rim);
 // cloud sea below rim
 const cloudM=new THREE.MeshStandardMaterial({color:0xf4f7fb,roughness:1,transparent:true,opacity:0.92});
 const clouds=new THREE.InstancedMesh(new THREE.SphereGeometry(9,10,8),cloudM,90);
 const m4=new THREE.Matrix4();
 for(let i=0;i<90;i++){ const a=i/90*Math.PI*2, r=128+((i*37)%40);
   m4.makeScale(1.6,0.42,1); m4.setPosition(Math.cos(a)*r,-7-((i*13)%8),Math.sin(a)*r); clouds.setMatrixAt(i,m4); }
 g.add(clouds);
 // town houses (instanced bodies + roofs), window lamps for return-bell event
 const houseGeo=new THREE.BoxGeometry(6,4.4,5.4), roofGeo=new THREE.ConeGeometry(4.6,2.4,4);
 const houses=new THREE.InstancedMesh(houseGeo,plaster,26), roofs=new THREE.InstancedMesh(roofGeo,roofM,26);
 const lampGeo=new THREE.SphereGeometry(0.32,8,8);
 const lampMat=new THREE.MeshStandardMaterial({color:0x554a33,emissive:0x000000});
 const lamps=new THREE.InstancedMesh(lampGeo,lampMat,52);
 let li=0;
 for(let i=0;i<26;i++){ const a=(i/26)*Math.PI*1.25-0.4, r=58+((i*29)%18);
   const x=Math.cos(a)*r*0.62, z=64+Math.sin(a)*16-((i*17)%10);
   m4.identity(); m4.setPosition(x,2.2,z); houses.setMatrixAt(i,m4);
   m4.makeRotationY(Math.PI/4); m4.setPosition(x,5.6,z); roofs.setMatrixAt(i,m4);
   for(let k=0;k<2;k++){ m4.identity(); m4.setPosition(x-1.4+k*2.8,2.4,z+2.75); lamps.setMatrixAt(li++,m4); } }
 houses.castShadow=roofs.castShadow=true; g.add(houses,roofs,lamps);
 // hanging bell city houses on canyon west
 for(let i=0;i<10;i++){ const h=new THREE.Mesh(houseGeo,white);
   h.position.set(-66+((i*23)%22),2.2+(i%3)*1.6,-18+((i*31)%26)); h.castShadow=true; g.add(h);
   const rf=new THREE.Mesh(roofGeo,roofM); rf.rotation.y=Math.PI/4; rf.position.copy(h.position); rf.position.y+=3.4; g.add(rf); }
 // windbell tower + 99 bells (instanced)
 const tower=new THREE.Mesh(new THREE.CylinderGeometry(3.4,4.4,30,10),stone);
 tower.position.set(-72,15,30); tower.castShadow=true; g.add(tower);
 const bells=new THREE.InstancedMesh(new THREE.ConeGeometry(0.42,0.8,8),gold,99);
 for(let i=0;i<99;i++){ const a=i/99*Math.PI*2, tier=Math.floor(i/33);
   m4.identity(); m4.setPosition(-72+Math.cos(a)*(4.6-tier*0.7),27-tier*3.2,30+Math.sin(a)*(4.6-tier*0.7)); bells.setMatrixAt(i,m4); }
 g.add(bells);
 // teleport gate + ruby palace silhouette above arena
 const gate=new THREE.Mesh(new THREE.TorusGeometry(4.4,0.5,10,32),gold);
 gate.position.set(0,4.6,86); g.add(gate);
 const palace=new THREE.Group();
 const pBase=new THREE.Mesh(new THREE.CylinderGeometry(16,22,10,8),ruby); palace.add(pBase);
 const pSpire=new THREE.Mesh(new THREE.ConeGeometry(7,26,8),ruby); pSpire.position.y=18; palace.add(pSpire);
 palace.position.set(0,86,-120); g.add(palace);
 // fivefold arena: ring wall, gold arches, stained-glass dome hint
 const arena=new THREE.Group(); arena.position.set(0,0,-52);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(30,48),stone);
 floor.rotation.x=-Math.PI/2; floor.position.y=0.06; floor.receiveShadow=true; arena.add(floor);
 for(let i=0;i<12;i++){ const a=i/12*Math.PI*2;
   const arch=new THREE.Mesh(new THREE.TorusGeometry(7,0.55,8,20,Math.PI),gold);
   arch.position.set(Math.cos(a)*29,0,Math.sin(a)*29); arch.rotation.y=-a+Math.PI/2; arch.castShadow=true; arena.add(arch);
   const pillar=new THREE.Mesh(new THREE.BoxGeometry(1.6,15,1.6),white);
   pillar.position.set(Math.cos(a)*29,7.5,Math.sin(a)*29); pillar.castShadow=true; arena.add(pillar); }
 const dome=new THREE.Mesh(new THREE.SphereGeometry(31,32,16,0,Math.PI*2,0,Math.PI/2.6),
   new THREE.MeshPhysicalMaterial({color:0xbcd6f2,transparent:true,opacity:0.20,roughness:0.12,metalness:0,side:THREE.DoubleSide}));
 dome.position.y=13; arena.add(dome); g.add(arena);
 // three-segment bridge (@chichen1211): segments start raised, lower on flags
 const bridgeSegments=[];
 for(let i=0;i<3;i++){ const seg=new THREE.Group();
   const deck=new THREE.Mesh(new THREE.BoxGeometry(15,0.7,6),stone); deck.castShadow=deck.receiveShadow=true; seg.add(deck);
   [-2.8,2.8].forEach(z=>{ const rail=new THREE.Mesh(new THREE.BoxGeometry(15,1.1,0.3),iron); rail.position.set(0,0.9,z); seg.add(rail); });
   seg.position.set(-44+i*15.4,3.2,-22); seg.rotation.z=0.5; g.add(seg); bridgeSegments.push(seg); }
 // canyon walls under bridge
 [-34,-10].forEach(x=>{ const wall=new THREE.Mesh(new THREE.BoxGeometry(8,16,34),stone);
   wall.position.set(x,-6,-22); g.add(wall); });
 // hall of names colonnade + stillwind court tree/well + silverleaf grass
 for(let i=0;i<8;i++){ const c=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.55,7,8),white);
   c.position.set(56+i*2.4,3.5,18); c.castShadow=true; g.add(c); }
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.5,4.4,7),
   new THREE.MeshStandardMaterial({color:0x6b4a30,roughness:0.9}));
 trunk.position.set(46,2.2,-16); g.add(trunk);
 const canopy=new THREE.Mesh(new THREE.SphereGeometry(3.1,12,10),
   new THREE.MeshStandardMaterial({color:0x5d8a52,roughness:0.9}));
 canopy.position.set(46,6.4,-16); canopy.castShadow=true; g.add(canopy);
 const silver=new THREE.InstancedMesh(new THREE.ConeGeometry(0.32,1.1,5),
   new THREE.MeshStandardMaterial({color:0xc9d4c2,roughness:0.6,metalness:0.25}),160);
 for(let i=0;i<160;i++){ const a=(i*2.399)%(Math.PI*2), r=34+((i*41)%76);
   m4.identity(); m4.setPosition(Math.cos(a)*r,0.55,Math.sin(a)*r); silver.setMatrixAt(i,m4); }
 g.add(silver);
 // white-wing giant birds (non-hostile wildlife, @chichen1211)
 const birds=[];
 const birdM=new THREE.MeshStandardMaterial({color:0xf2f4f6,roughness:0.8,side:THREE.DoubleSide});
 for(let i=0;i<7;i++){ const b=new THREE.Group();
   [-1,1].forEach(s=>{ const w=new THREE.Mesh(new THREE.PlaneGeometry(4.6,1.3),birdM);
     w.position.x=s*2.3; w.rotation.z=s*0.35; b.add(w); });
   b.userData={a:i*0.9,r:88+(i%3)*12,h:34+(i%4)*5}; g.add(b); birds.push(b); }
 // upper steel skeleton (Act X steel visibility) — dark trusses overhead
 for(let i=0;i<10;i++){ const beam=new THREE.Mesh(new THREE.BoxGeometry(210,2.2,2.2),iron);
   beam.position.set(0,64,-95+i*20); beam.rotation.y=(i%2)*0.22; g.add(beam); }
 return {group:g,lamps,lampMat,bridgeSegments,bells,birds,palace,gate};
}
