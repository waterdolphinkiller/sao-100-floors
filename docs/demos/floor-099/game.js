import * as THREE from 'three';
import { launchLinkStartLogin } from '../../shared/link-start-login.js';
import { initSaoVfx } from '../../sao-vfx.js';
import { loadSharedGlb } from '../floor-015/shared-rig-loader.js';
import { FLOOR, LANDMARKS, NPCS, QUEST_CHAIN, SKILLS, loadSave, storeSave } from './world-data.js';
import { buildWorld } from './world-assets.js';
import { createEngine, createControls } from './world-engine.js';
import { initAudio, bell, swing, hit } from './world-audio.js';

const EN=new URLSearchParams(location.search).get('lang')==='en';
const $=id=>document.getElementById(id);
const save=loadSave(); const flags=save.world_flags;
let questIdx=QUEST_CHAIN.findIndex(q=>!flags[q.flag]); if(questIdx<0) questIdx=QUEST_CHAIN.length;
const eng=createEngine($('scene')); const world=buildWorld(THREE,eng.scene);
try{ initSaoVfx(); }catch(e){}
const playerPos=new THREE.Vector3(0,0,80);
function figure(color,h=1.74){ const g=new THREE.Group();
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.34,h-0.68,6,12),
   new THREE.MeshStandardMaterial({color,roughness:0.7}));
 body.position.y=h/2; body.castShadow=true; g.add(body);
 const head=new THREE.Mesh(new THREE.SphereGeometry(0.27,14,12),
   new THREE.MeshStandardMaterial({color:0xe8c39a,roughness:0.65}));
 head.position.y=h+0.12; g.add(head); return g; }
const player=figure(0x2c3e57); player.position.copy(playerPos); eng.scene.add(player);
loadSharedGlb('player_swordsman.glb',{targetHeight:1.74,role:'player'}).then(r=>{
 if(r&&r.group){ player.clear(); player.add(r.group); player.userData.rig=r; } }).catch(()=>{});
const npcObjs=NPCS.map(n=>{ const o=figure(n.color); o.position.set(n.pos[0],0,n.pos[1]);
 eng.scene.add(o);
 loadSharedGlb(n.model,{targetHeight:1.7,role:'npc'}).then(r=>{ if(r&&r.group){ o.clear(); o.add(r.group); } }).catch(()=>{});
 return {...n,obj:o,line:0}; });
// enemies: quest-event gargoyle + broken-bridge knight (@chichen1211)
function enemy(zh,pos,color,hp,scale=1){ const o=figure(color,2.1*scale); o.position.set(pos[0],0,pos[1]);
 o.scale.setScalar(scale); eng.scene.add(o);
 return {zh,obj:o,hp,hpMax:hp,alive:hp>0,atkCd:0}; }
const gargoyle=enemy('風切石像鬼 Lv124',[-66,36],0x7a7f8a,flags.flag_f099_bells_repaired?0:9000,1.25);
const knight=enemy('斷橋騎士（@chichen1211 構想）',[-30,-14],0x3a3f4a,flags.flag_f099_bridge_segment_3?0:26000,1.55);
if(!gargoyle.alive) gargoyle.obj.visible=false;
if(!knight.alive) knight.obj.visible=false;
function applyFlags(){
 world.bridgeSegments.forEach((s,i)=>{ s.rotation.z=flags['flag_f099_bridge_segment_'+(i+1)]?0:0.5; });
 if(flags.flag_f099_return_bell_rung){ world.lampMat.emissive.set(0xffb84d); world.lampMat.color.set(0xffd9a0); }
 $('hud-col').textContent=save.player.col.toLocaleString()+' Col';
 $('hud-hp').textContent=Math.max(0,Math.round(save.player.hp)).toLocaleString()+' / '+save.player.hp_max.toLocaleString();
 const q=QUEST_CHAIN[questIdx];
 $('quest-text').textContent=q?(EN?q.en:q.zh):(EN?'Enter the Fivefold Arena → boss.html':'進入五連戰競技場 → boss.html');
 $('boss-link').style.display=questIdx>=QUEST_CHAIN.length?'inline-block':'none';
}
function toast(msg){ $('toast').textContent=msg; $('toast').style.opacity=1;
 setTimeout(()=>$('toast').style.opacity=0,3400); }
function completeQuest(){ const q=QUEST_CHAIN[questIdx]; if(!q) return;
 flags[q.flag]=true; save.player.exp+=120000; storeSave(save); questIdx++; applyFlags();
 toast((EN?'Quest complete: ':'任務完成：')+(EN?q.en:q.zh)); bell(659.25,0.18); }
function dialogue(n){ initAudio();
 const lines=EN?n.linesEn:n.lines; $('dlg-name').textContent=EN?n.en:n.zh;
 $('dlg-text').textContent=lines[n.line%lines.length]; n.line++;
 $('dialogue').style.display='block';
 const q=QUEST_CHAIN[questIdx];
 if(q&&q.npc===n.id){ if(q.id==='supplies'){ save.player.col+=0; save.inventory.push('healing_crystal','hot_meal'); }
   if(q.id==='bells'&&gargoyle.alive){ toast(EN?'Defeat the Wind-Cut Gargoyle first!':'先擊退風切石像鬼！'); return; }
   completeQuest(); } }
let skillCd=0, allyCd=0;
function attack(skill){ if(skillCd>0) return; initAudio(); swing();
 skillCd=(skill.startup+skill.active+skill.recovery)/60;
 player.rotation.y+=0.6;
 [gargoyle,knight].forEach(e=>{ if(!e.alive) return;
   if(playerPos.distanceTo(e.obj.position)<5.2){ e.hp-=Math.round(2600*skill.dmg); hit();
     toast(e.zh+' HP '+Math.max(0,e.hp).toLocaleString());
     if(e.hp<=0){ e.alive=false; e.obj.visible=false; bell(392,0.25);
       if(e===gargoyle){ const q=QUEST_CHAIN[questIdx]; if(q&&q.id==='bells') dialogue(npcObjs[2]); }
       if(e===knight){ [1,2,3].forEach(i=>flags['flag_f099_bridge_segment_'+i]=true);
         storeSave(save); applyFlags();
         const q=QUEST_CHAIN[questIdx]; if(q&&q.id==='bridge') completeQuest(); } } } }); }
function nearestNpc(){ let best=null,bd=7;
 npcObjs.forEach(n=>{ const d=playerPos.distanceTo(n.obj.position); if(d<bd){bd=d;best=n;} }); return best; }
function interact(){ initAudio(); const n=nearestNpc(); if(n){ dialogue(n); return; }
 const q=QUEST_CHAIN[questIdx];
 if(q&&q.id==='return_bell'&&Math.hypot(playerPos.x+16,playerPos.z+22)<12){
   bell(523.25,0.3); setTimeout(()=>bell(659.25,0.25),500); completeQuest(); return; }
 if(q&&q.id==='raid'&&Math.hypot(playerPos.x,playerPos.z+30)<16){ completeQuest(); return; }
 const lm=LANDMARKS.find(l=>Math.hypot(playerPos.x-l.pos[0],playerPos.z-l.pos[1])<l.r);
 toast(lm?(EN?lm.en:lm.zh):(EN?'Wind, bells, stillness.':'風、鐘、靜。')); }
addEventListener('keydown',e=>{ if(e.code==='KeyE') interact();
 if(e.code==='KeyJ') attack(SKILLS[0]);
 if(e.code==='Digit1') attack(SKILLS[0]); if(e.code==='Digit2') attack(SKILLS[1]); if(e.code==='Digit3') attack(SKILLS[2]);
 if(e.code==='KeyQ'&&allyCd<=0){ allyCd=6; toast(EN?'Switch! Ally strike.':'Switch！隊友接招。');
   [gargoyle,knight].forEach(en=>{ if(en.alive&&playerPos.distanceTo(en.obj.position)<8){ en.hp-=4200; hit(); } }); } });
$('btn-interact').onclick=interact;
$('btn-attack').onclick=()=>attack(SKILLS[0]);
$('btn-skill').onclick=()=>attack(SKILLS[2]);
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>eng.setQuality(b.dataset.q));
const controls=createControls(()=>playerPos);
let last=performance.now(), frames=0, fpsT=0, started=false;
function loop(now){ requestAnimationFrame(loop); const dt=Math.min(0.05,(now-last)/1000); last=now;
 if(!started) return;
 skillCd=Math.max(0,skillCd-dt); allyCd=Math.max(0,allyCd-dt);
 const moving=controls.update(dt,eng.camera);
 player.position.copy(playerPos); player.position.y=moving?Math.abs(Math.sin(now*0.012))*0.14:0;
 if(player.userData.rig&&player.userData.rig.updatePose) player.userData.rig.updatePose(moving?1:0,dt);
 world.birds.forEach(b=>{ b.userData.a+=dt*0.07;
   b.position.set(Math.cos(b.userData.a)*b.userData.r,b.userData.h+Math.sin(now*0.001+b.userData.r)*2,Math.sin(b.userData.a)*b.userData.r);
   b.rotation.y=-b.userData.a; });
 world.gate.rotation.z+=dt*0.4;
 [gargoyle,knight].forEach(e=>{ if(!e.alive) return; e.atkCd-=dt;
   const d=playerPos.distanceTo(e.obj.position);
   if(d<16&&d>3.4){ const dir=playerPos.clone().sub(e.obj.position).setY(0).normalize();
     e.obj.position.addScaledVector(dir,dt*(e===knight?3.2:4.4)); e.obj.lookAt(playerPos.x,0,playerPos.z); }
   if(d<=3.6&&e.atkCd<=0){ e.atkCd=1.8; save.player.hp-=e===knight?2400:1300; hit(); applyFlags();
     toast(e.zh+(EN?' hits you!':' 命中！'));
     if(save.player.hp<=0){ save.player.hp=save.player.hp_max; playerPos.set(0,0,80);
       toast(EN?'You wake at the Town of Endings.':'你在終焉之鎮醒來。'); }
     storeSave(save); } });
 frames++; fpsT+=dt; if(fpsT>=0.5){ $('hud-fps').textContent=Math.round(frames/fpsT)+' FPS'; frames=0; fpsT=0; }
 const n=nearestNpc(); $('prompt').textContent=n?((EN?'E: talk to ':'E：與 ')+(EN?n.en:n.zh)):'';
 eng.render(); }
requestAnimationFrame(loop);
applyFlags();
launchLinkStartLogin({floorNumber:99,floorTitle:EN?'The Zenith Gate':'天頂之門',
 onComplete:()=>{ started=true; initAudio(); bell(523.25,0.15); }});
