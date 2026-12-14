// Renderer + aincrad-lighting cinema pipeline (4xMSAA Contact AO + Bloom) + controls + quality tiers.
import * as THREE from 'three';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';
export function createEngine(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
 renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.06;
 const scene=new THREE.Scene();
 scene.background=new THREE.Color(0xcfe0f2); scene.fog=new THREE.Fog(0xd8e4f0,150,420);
 const camera=new THREE.PerspectiveCamera(58,1,0.1,900);
 const sun=new THREE.DirectionalLight(0xfff2dd,2.6); // ~6200K noon, eternal dawn tint
 sun.position.set(90,130,60); sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);
 sun.shadow.camera.left=-130; sun.shadow.camera.right=130; sun.shadow.camera.top=130; sun.shadow.camera.bottom=-130;
 scene.add(sun);
 scene.add(new THREE.HemisphereLight(0xdcebf8,0x8a7a66,0.85));
 const rubyGlow=new THREE.PointLight(0xff5a4a,1.4,260); rubyGlow.position.set(0,70,-110); scene.add(rubyGlow); // 2400K ruby afterglow
 let pipeline=null; try{ pipeline=createAincradCinemaPipeline(renderer,camera); if(pipeline) pipeline.setMood('dawn'); }catch(e){ pipeline=null; }
 const quality={tier:'balanced'};
 function resize(){ const w=innerWidth,h=innerHeight;
   renderer.setPixelRatio(Math.min(devicePixelRatio,quality.tier==='cinema'?2:quality.tier==='balanced'?1.5:1));
   renderer.setSize(w,h); camera.aspect=w/h; camera.updateProjectionMatrix(); }
 addEventListener('resize',resize); resize();
 function setQuality(t){ quality.tier=t; sun.castShadow=t!=='eco'; resize(); }
 function render(){ if(pipeline&&quality.tier!=='eco') pipeline.render(scene); else renderer.render(scene,camera); }
 return {renderer,scene,camera,sun,render,setQuality,quality};
}
export function createControls(getPos){
 const keys={}, joy={x:0,y:0,active:false}; let yaw=Math.PI, pitch=0.32, bird=false, dragging=false, lx=0, ly=0;
 addEventListener('keydown',e=>{ keys[e.code]=true; if(e.code==='KeyV') bird=!bird; });
 addEventListener('keyup',e=>keys[e.code]=false);
 addEventListener('pointerdown',e=>{ if(e.target.closest('button,.panel,#joystick')) return; dragging=true; lx=e.clientX; ly=e.clientY; });
 addEventListener('pointerup',()=>dragging=false);
 addEventListener('pointermove',e=>{ if(!dragging) return;
   yaw-=(e.clientX-lx)*0.005; pitch=Math.max(0.05,Math.min(1.25,pitch+(e.clientY-ly)*0.004)); lx=e.clientX; ly=e.clientY; });
 const joyEl=document.getElementById('joystick'), knob=document.getElementById('joy-knob');
 if(joyEl){ const move=e=>{ const r=joyEl.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
     let dx=(e.clientX-cx)/(r.width/2), dy=(e.clientY-cy)/(r.height/2);
     const m=Math.hypot(dx,dy); if(m>1){dx/=m;dy/=m;} joy.x=dx; joy.y=dy; joy.active=true;
     if(knob) knob.style.transform=`translate(${dx*30}px,${dy*30}px)`; };
   joyEl.addEventListener('pointerdown',e=>{e.preventDefault();move(e);});
   joyEl.addEventListener('pointermove',e=>{ if(joy.active) move(e); });
   const end=()=>{ joy.x=joy.y=0; joy.active=false; if(knob) knob.style.transform=''; };
   joyEl.addEventListener('pointerup',end); joyEl.addEventListener('pointercancel',end); }
 function update(dt,camera){
   const speed=(keys.ShiftLeft||keys.ShiftRight)?17:8.5;
   let fx=0,fz=0;
   if(keys.KeyW||keys.ArrowUp) fz-=1; if(keys.KeyS||keys.ArrowDown) fz+=1;
   if(keys.KeyA||keys.ArrowLeft) fx-=1; if(keys.KeyD||keys.ArrowRight) fx+=1;
   fx+=joy.x; fz+=joy.y;
   const m=Math.hypot(fx,fz); const pos=getPos(); let moving=false;
   if(m>0.05){ fx/=Math.max(1,m); fz/=Math.max(1,m);
     const sin=Math.sin(yaw), cos=Math.cos(yaw);
     pos.x+=(fx*cos-fz*sin)*speed*dt; pos.z+=(fz*cos+fx*sin)*speed*dt; moving=true;
     const rr=Math.hypot(pos.x,pos.z); if(rr>112){ pos.x*=112/rr; pos.z*=112/rr; } }
   const dist=bird?150:15, height=bird?120:6.5+pitch*9;
   camera.position.set(pos.x+Math.sin(yaw)*dist*Math.cos(pitch*0.6),height,pos.z+Math.cos(yaw)*dist*Math.cos(pitch*0.6));
   camera.lookAt(pos.x,2.2,pos.z);
   return moving;
 }
 return {update,keys,get yaw(){return yaw;}};
}
