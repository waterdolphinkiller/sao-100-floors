// ai_assisted: true, human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const three = new URL('../../../floor-041/three.module.min.js', import.meta.url).href;
const hook = registerHooks({resolve(id,ctx,next){return id==='three'?{url:three,shortCircuit:true}:next(id,ctx);}});
const THREE=await import(three);
const {createWings}=await import('../src/wings.mjs');
hook.deregister();
test('mechanical glider deploys, follows the hero, folds, and releases its resources',()=>{
 const scene=new THREE.Scene(), hero=new THREE.Group(); hero.position.set(3,12,8);
 const glider=createWings(scene); assert.equal(glider.root.visible,false);
 for(let i=0;i<120;i++)glider.update(1/60,hero,true,.2);
 assert.ok(glider.open>.999); assert.equal(glider.root.visible,true); assert.ok(glider.root.position.y>hero.position.y);
 const bounds=new THREE.Box3().setFromObject(glider.root); assert.ok(bounds.max.x-bounds.min.x>3.8);
 const seen=new Set(); let disposed=0;
 glider.root.traverse(o=>{if(o.isMesh){assert.equal(o.material.emissive.getHex(),0); for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v)); if(!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.addEventListener('dispose',()=>disposed++);}}});
 for(let i=0;i<120;i++)glider.update(1/60,hero,false);
 assert.ok(glider.open<.001);assert.equal(glider.root.visible,false);
 glider.dispose();assert.equal(disposed,seen.size);assert.equal(scene.children.length,0);
});
