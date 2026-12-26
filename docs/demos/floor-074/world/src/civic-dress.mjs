// Tailor the original Floor 074 scarf, clasp and belt to the four Opus crowd rigs.
// All new vertices are bound BEFORE S28 bakes the walk and idle poses.
import * as T from 'three';
import {joinBody,bakeWalk,walkShader} from '../../../../shared/town-life/crowd.js';
import {crowdLook,DEFAULT_OUTFITS,hexToLinear} from '../../../../shared/town-life/looks.js';

export const bodies=['crowd_f1','crowd_m1','crowd_f2','crowd_m2'];
const hair=['1E1814','4A2F1E','7A5230','8C8478','2B2320','A9763E','5A3A2A'];
const scarfs=['21697D','B63D42','36558D','C47132'];
export function outfit(i,names=bodies) {
  const look=crowdLook(i,names,{hairs:hair.length});
  const [light,dark]=DEFAULT_OUTFITS[look.outfit];
  return {body:look.body,clothLight:hexToLinear(light),clothDark:hexToLinear(dark),
    hairTint:hexToLinear(hair[look.hair]),scarfTint:hexToLinear(scarfs[(i+Math.floor(i/4))%4])};
}

export function tailor(body,male) {
  const old=body.geometry,g=new T.BufferGeometry(), a=old.attributes;
  const points=[],idx=[],parts=[],bones=[],v=new T.Vector3();
  const inverse=body.matrixWorld.clone().invert();
  const n=a.position.count;
  const add=(bone,type,x,y,z)=>{
    v.set(x,y,z).applyMatrix4(inverse);
    points.push(v.x,v.y,v.z);parts.push(type);bones.push(bone);
    return n+parts.length-1;
  };
  function band(bone,type,rows) {
    const start=n+parts.length,N=20;
    for(const [j,[h,rx,rz,dip=0]] of rows.entries())for(let k=0;k<N;k++){
      const angle=k*2*Math.PI/N,c=Math.cos(angle);
      add(bone,type,rx*Math.sin(angle),h-dip*Math.max(0,c)**5,rz*c+.014);
      if(j) {
        const i=start+j*N+k,next=start+j*N+(k+1)%N;
        idx.push(i-N,next-N,i,next-N,next,i);
      }
    }
  }
  function clasp(bone,y,z,rx,ry){
    const i=add(bone,2,0,y,z+.018);
    for(const [x,h] of [[0,ry],[-rx,0],[0,-ry],[rx,0]])add(bone,2,x,y+h,z);
    for(let k=0;k<4;k++)idx.push(i,i+1+k,i+1+(k+1)%4);
  }
  const id=name=>body.skeleton.bones.findIndex(b=>b.name===name);
  const chest=id('Chest'),hips=id('Hips');
  if(chest<0||hips<0)throw Error('Kamdet outfit requires Chest and Hips');
  const h=male?1.47:1.31,w=male?.212:.184,b=male?1.025:.94;
  band(chest,1,[[h-.088,w,.133,.033],[h-.05,w+.005,.138,.023],
    [h-.018,.145,.115,.015],[h+.016,.103,.093],[h+.014,.052,.05]]);
  band(chest,2,[[h-.099,w,.134,.033],[h-.087,w+.002,.136,.033]]);
  clasp(chest,h-.08,.155,.027,.036);
  band(hips,3,[[b-.028,.166,.132],[b+.023,.163,.131],[b+.027,.112,.089]]);
  clasp(hips,b,.148,.039,.029);
  const extra=parts.length;
  for(const key of ['position','normal','uv','skinIndex','skinWeight']){
    const src=a[key],size=src.itemSize;
    const dst=key==='skinIndex'?new Uint16Array((n+extra)*size):new Float32Array((n+extra)*size);
    for(let j=0;j<n;j++)for(let k=0;k<size;k++)dst[j*size+k]=src.getComponent(j,k);
    if(key==='position')dst.set(points,n*3);
    if(key==='skinIndex'||key==='skinWeight')for(let j=0;j<extra;j++)dst[(j+n)*4]=key==='skinIndex'?bones[j]:1;
    g.setAttribute(key,new T.BufferAttribute(dst,size));
  }
  g.setIndex([...old.index.array,...idx]);
  g.computeVertexNormals();
  for(let j=0;j<n;j++)g.attributes.normal.setXYZ(j,a.normal.getX(j),a.normal.getY(j),a.normal.getZ(j));
  const tags=new Float32Array(n+extra);tags.set(parts,n);
  g.setAttribute('trim',new T.BufferAttribute(tags,1));body.geometry=g;old.dispose();
  return extra;
}

// The shared shader supplies body and hair shading. Mix in the actual Idle clip at stops.
export async function dress(gltf,name,cap) {
  const model=gltf.scene;model.updateMatrixWorld(true);
  const body=await joinBody(model),extra=tailor(body,name.startsWith('crowd_m'));
  function bake(clip,frames){
    const animation=gltf.animations.find(c=>c.name===clip);
    if(!animation)throw Error(name+' missing '+clip);
    return bakeWalk(model,body,animation,{frames,neck:.845});
  }
  const walk=bake('Walk',16), idle=bake('Idle',8);
  const geometry=body.geometry;
  geometry.deleteAttribute('skinWeight');geometry.deleteAttribute('skinIndex');
  geometry.setAttribute('head',new T.BufferAttribute(walk.head,1));
  for(const key of ['motion','clothLight','clothDark','hairTint','scarfTint']){
    const count=3;
    geometry.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(cap*count),count));
  }
  const material=body.material.clone();
  material.customProgramCacheKey=()=> 'kamdet-s28-tailored-2';
  material.onBeforeCompile=shader=>{
    walkShader(walk.vat,16)(shader);
    shader.uniforms.restTex={value:idle.vat};
    shader.vertexShader='uniform sampler2D restTex; attribute float trim; attribute vec3 motion, scarfTint; varying float vTrim; varying vec3 vScarf;\n'+
      shader.vertexShader.replace('attribute float cycle, head;', 'attribute float head;').replace('fract(cycle)', 'fract(motion.x)').replace('#include <project_vertex>',`
        float phase74=8.*fract(motion.y);
        int j74=int(phase74);
        vec3 rest74=mix(texelFetch(restTex,ivec2(gl_VertexID,j74),0).xyz,
          texelFetch(restTex,ivec2(gl_VertexID,(j74+1)%8),0).xyz,fract(phase74));
        transformed=mix(rest74,transformed,motion.z);
        vTrim=trim;vScarf=scarfTint;
        #include <project_vertex>`);
    shader.fragmentShader='varying float vTrim; varying vec3 vScarf;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(vTrim>.5) diffuseColor=vec4(vTrim<1.5?vScarf:(vTrim<2.5?vec3(1.,.6172,.1683):vec3(.1274,.0331,.0331)),1.);
      `);
  };
  const mesh=new T.InstancedMesh(geometry,material,cap);
  mesh.name=name;mesh.count=0;mesh.frustumCulled=false;
  mesh.userData.trimVertices=extra;
  body.skeleton.dispose();body.material.dispose();
  return {mesh,dispose(){
    mesh.removeFromParent();mesh.dispose();geometry.dispose();
    material.map?.dispose();material.dispose();walk.vat.dispose();idle.vat.dispose();
  }};
}
