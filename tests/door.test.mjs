import test from "node:test";
import assert from "node:assert/strict";
import {DOOR,DOOR_LAST,DOOR_THICKNESS,isDoor,doorId,doorBox,doorOpen,doorUpper,doorDirection,doorPair,doorPanelFace,doorPanelUV,planDoorPlace,planDoorToggle,planDoorRemove} from "../src/World/Door.js";
import {partial,itemId,boxes} from "../src/World/BlockShapes.js";
import {SIZE,HEIGHT,index,meshChunk,collides,raycast,EYE} from "../src/world.js";
import {matchRecipe} from "../src/Inventory/Recipes.js";
import {BLOCKS} from "../Game/Blocks/registry.js";
function fixture(){
 const map=new Map(),get=(x,y,z)=>map.get([x,y,z].join(","))??(y===1?3:0);
 const apply=changes=>{for(const [x,y,z,id] of changes)map.set([x,y,z].join(","),id);};
 return {map,get,apply};
}
test("16 permanent states round-trip without overlapping water or stair IDs",()=>{
 for(let direction=0;direction<4;direction++)for(const open of [false,true])for(const upper of [false,true]){
  const id=doorId(direction,open,upper);assert.ok(id>=DOOR&&id<=DOOR_LAST&&isDoor(id));
  assert.equal(doorDirection(id),direction);assert.equal(doorOpen(id),open);assert.equal(doorUpper(id),upper);
  assert.equal(itemId(id),DOOR);assert.equal(partial(id),true);
  const b=doorBox(id);assert.deepEqual(boxes(id),[b]);assert.equal((b[3]-b[0])*(b[5]-b[2]),DOOR_THICKNESS);
 }
 assert.equal(isDoor(27),false);assert.equal(itemId(16),9);
 assert.equal(BLOCKS.filter(b=>isDoor(b.numericId)).length,1);
});
test("placement checks height, both cells, support and exact future collision",()=>{
 const f=fixture(),args={get:f.get,x:15,y:2,z:-1,yaw:Math.PI/2,replaceable:id=>id===0,supported:id=>id===3};
 const changes=planDoorPlace(args);assert.deepEqual(changes,[[15,2,-1,29],[15,3,-1,37]]);
 assert.equal(planDoorPlace({...args,y:127}),null);assert.equal(planDoorPlace({...args,y:3}),null);
 assert.equal(planDoorPlace({...args,blocked:()=>true}),null);
 f.apply([[15,3,-1,3]]);assert.equal(planDoorPlace(args),null);
});
test("click either half, toggle both states, and preserve through snapshot",()=>{
 const f=fixture();f.apply([[0,2,0,DOOR],[0,3,0,DOOR+8]]);
 f.apply(planDoorToggle({get:f.get,x:0,y:3,z:0}));assert.equal(f.get(0,2,0),DOOR+4);assert.equal(f.get(0,3,0),DOOR+12);
 const saved=JSON.parse(JSON.stringify([...f.map]));const restored=new Map(saved);const get=(x,y,z)=>restored.get([x,y,z].join(","))??0;
 assert.ok(doorOpen(doorPair(get,0,2,0).lower));assert.equal(planDoorToggle({get,x:0,y:2,z:0,blocked:()=>true}),null);
 f.apply(planDoorToggle({get:f.get,x:0,y:2,z:0}));assert.equal(f.get(0,2,0),DOOR);
 f.apply(planDoorRemove({get:f.get,x:0,y:3,z:0}));assert.equal(f.get(0,2,0),0);assert.equal(f.get(0,3,0),0);
});
test("real collision and raycast allow passage when open and still hit thin panel",()=>{
 const fixture=()=>{let open=false;const get=(x,y,z)=>x===0&&z===0&&(y===2||y===3)?doorId(0,open,y===3):0;return {get,setOpen(){open=true;}};};
 const f=fixture(),p={x:.62,y:2+EYE,z:.2};
 assert.equal(collides(p,f.get),true);f.setOpen();assert.equal(collides(p,f.get),false);
 assert.equal(collides({...p,x:.2},f.get),true);
 assert.equal(raycast({x:.6,y:2.5,z:-2},{x:0,y:0,z:1},f.get),null);
 assert.equal(raycast({x:.05,y:3.5,z:-2},{x:0,y:0,z:1},f.get).p.y,3);
});
test("mesh joins two halves, preserves solid neighbors and uses separate panel textures",()=>{
 const a=new Uint8Array(SIZE*SIZE*HEIGHT);a[index(15,2,1)]=DOOR;a[index(15,3,1)]=DOOR+8;a[index(14,2,1)]=3;
 const groups=meshChunk(a,()=>0,(id,dy,normal)=>isDoor(id)?doorPanelFace(id,normal)?doorUpper(id)?102:101:103:id);
 assert.equal(groups.get(101).i.length,12);assert.equal(groups.get(102).i.length,12);assert.equal(groups.get(103).i.length,36);
 assert.equal(groups.get(3).i.length,36);
 assert.equal(Math.max(...groups.get(101).p.filter((_,i)=>i%3===2))-1,DOOR_THICKNESS);
 for(let d=0;d<4;d++)for(const open of [false,true]){
  const id=doorId(d,open),b=doorBox(id);
  const u=[doorPanelUV(id,b[0],0,b[2])[0],doorPanelUV(id,b[3],1,b[5])[0]];
  assert.deepEqual(u.sort(),[0,1]);
 }
});
test("six planks craft three doors in either side of the crafting grid",()=>{
 for(const ids of [[0,1,3,4,6,7],[1,2,4,5,7,8]]){
  const grid=Array(9).fill(null);for(const id of ids)grid[id]={id:6,count:1};assert.deepEqual(matchRecipe(grid),{id:DOOR,count:3,indices:ids});
 }
 assert.equal(matchRecipe(Array(4).fill({id:6,count:1})).id,7);
});
