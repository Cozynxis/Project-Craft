import test from "node:test";
import assert from "node:assert/strict";
import {WATER,FALLING_WATER,LAKE_LEVEL,isWater,waterHeight,waterLevel,waterItem,createWaterSimulation,submerged,waterCurrent} from "../src/World/Water.js";
import {SIZE,HEIGHT,index,createGenerator,meshChunk,collides,raycast,EYE} from "../src/world.js";
import {BLOCKS} from "../Game/Blocks/registry.js";
function fixture({floor=1,loaded=()=>true,cells=new Map()}={}){
 const key=(x,y,z)=>[x,y,z].join(",");
 const get=(x,y,z)=>y<1?3:y>=HEIGHT?0:!loaded(x,z)?-1:cells.get(key(x,y,z))??(y<=floor?3:0);
 const set=(x,y,z,id)=>{if(get(x,y,z)===id||get(x,y,z)===-1)return false;cells.set(key(x,y,z),id);return true;};
 const sim=createWaterSimulation({get,set,replaceable:id=>id===0||id===17||id===18});
 const change=(x,y,z,id)=>{set(x,y,z,id);sim.changed(x,y,z);};
 const settle=()=>{let t=0;while(sim.pending&&t++<250)sim.tick();assert.equal(sim.pending,0,"fluid must settle");};
 return {get,set,change,settle,sim,cells};
}
test("eight levels, stable source and bounded spread",()=>{
 const f=fixture();f.change(0,2,0,WATER);f.settle();
 for(let i=0;i<8;i++){assert.equal(f.get(i,2,0),WATER+i);assert.equal(waterLevel(WATER+i),i);assert.equal(waterItem(WATER+i),WATER);assert.ok(waterHeight(WATER+i)>0);}
 assert.equal(f.get(8,2,0),0);assert.equal(f.get(0,3,0),0);
 f.change(0,2,0,0);f.settle();assert.ok([...f.cells.values()].every(id=>!isWater(id)));
});
test("waterfalls descend, spread at the floor, and drain after source removal",()=>{
 const f=fixture();f.change(0,8,0,WATER);f.settle();
 for(let y=2;y<8;y++)assert.equal(f.get(0,y,0),FALLING_WATER);
 assert.equal(f.get(1,8,0),0);assert.equal(f.get(1,2,0),WATER+1);
 f.change(0,8,0,0);f.settle();assert.ok([...f.cells.values()].every(id=>!isWater(id)));
});
test("placing/removing obstacles and support recalculates flow",()=>{
 const f=fixture();f.change(0,2,0,WATER);f.settle();
 f.change(1,2,0,3);f.settle();assert.equal(f.get(1,2,0),3);
 f.change(1,2,0,0);f.settle();assert.equal(f.get(1,2,0),WATER+1);
 f.change(0,1,0,0);f.settle();assert.equal(f.get(0,1,0),FALLING_WATER);assert.equal(f.get(1,2,0),0);
});
test("cross-chunk flow, unloaded boundary, persisted state round-trip",()=>{
 let right=false;const f=fixture({loaded:x=>x<16||right});f.change(15,2,0,WATER);f.settle();assert.equal(f.get(16,2,0),-1);
 right=true;f.sim.seed(15,2,0);f.settle();assert.equal(f.get(16,2,0),WATER+1);
 const restored=fixture({cells:new Map(JSON.parse(JSON.stringify([...f.cells])))});restored.sim.seed(15,2,0);restored.settle();assert.equal(restored.get(16,2,0),WATER+1);
 restored.change(15,2,0,0);restored.settle();assert.equal(restored.get(16,2,0),0);
});
test("negative chunks and deterministic V3 lakes without changing V1/V2",()=>{
 const old=createGenerator("water-test",2),fresh=createGenerator("water-test",3);let count=0;
 for(let cz=-4;cz<=4;cz++)for(let cx=-4;cx<=4;cx++){
  const a=old.generate(cx,cz),b=fresh.generate(cx,cz);assert.deepEqual(b,fresh.generate(cx,cz));assert.ok(!a.some(isWater));
  for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
   const h=fresh.height(cx*SIZE+x,cz*SIZE+z);assert.equal(h,old.height(cx*SIZE+x,cz*SIZE+z));
   for(let y=h;y<LAKE_LEVEL;y++){assert.equal(b[index(x,y,z)],WATER);count++;}
  }
 }
 assert.ok(count>0);assert.ok(!createGenerator("water-test",1).generate(-1,-1).some(isWater));
});
test("transparent mesh has lowered surfaces, no same-height side seams, and solid faces behind water",()=>{
 const a=new Uint8Array(SIZE*SIZE*HEIGHT);a[index(15,2,1)]=WATER;a[index(14,2,1)]=3;
 const groups=meshChunk(a,(x,y,z)=>x===16&&y===2&&z===1?WATER:0,id=>isWater(id)?WATER:id);
 const g=groups.get(WATER);assert.equal(g.i.length,4*6);
 assert.ok(g.p.some((v,i)=>i%3===1&&Math.abs(v-(2+waterHeight(WATER)))<1e-8));
 assert.equal(groups.get(3).i.length,36);
});
test("fluid is not a collider and surface detection respects partial height",()=>{
 const get=(x,y,z)=>y<2?3:y===2&&x===0&&z===0?WATER:y===2&&x===1&&z===0?WATER+2:0;
 assert.equal(submerged(get,.5,2.4,.5),true);assert.equal(submerged(get,.5,2.99,.5),false);
 assert.equal(collides({x:.5,y:2+EYE,z:.5},get),false);assert.ok(waterCurrent(get,.5,2.4,.5).x>0);
 assert.equal(raycast({x:.5,y:3.5,z:.5},{x:0,y:-1,z:0},get).p.y,2);
 assert.equal(BLOCKS.find(b=>b.numericId===WATER).solid,false);
});
test("swimming samples actual fluid surface and restores oxygen on exit",async()=>{
 const {createSwimming,MAX_AIR}=await import("../src/Player/Swimming.js");
 const el=()=>({style:{},children:[],setAttribute(){},append(child){this.children.push(child);},remove(){}});
 const oldDocument=globalThis.document;globalThis.document={createElement:el};
 try{
  const get=(x,y,z)=>y>=1&&y<=3?WATER:0;
  let damage=0;const state=createSwimming({get,eye:EYE,player:{oxygen:1},creative:false,damage:n=>damage+=n,hotbar:{before(){}}});
  const p={x:.5,y:2.5,z:.5};
  assert.ok(state.body(p));assert.ok(state.head(p));
  state.update(1,p);assert.equal(state.snapshot().oxygen,0);
  p.y=4.5;assert.equal(state.head(p),false);assert.equal(state.body(p),true);
  state.update(3,p);assert.equal(state.snapshot().oxygen,MAX_AIR);
  state.dispose();
  const creative=createSwimming({get,eye:EYE,creative:true,damage:()=>assert.fail("creative damage"),hotbar:{before(){}}});
  creative.update(30,{x:.5,y:2.5,z:.5});assert.equal(creative.snapshot().oxygen,MAX_AIR);creative.dispose();
 }finally{globalThis.document=oldDocument;}
});
