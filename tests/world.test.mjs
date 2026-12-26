import test from "node:test";
import assert from "node:assert/strict";
import {SIZE,HEIGHT,index,local,chunkCoord,createGenerator,meshChunk,collides,moveAxis,raycast,intersectsPlayer,renderDistance,EYE} from "../src/world.js";

test("negative coordinates and distance limits",()=>{
 for(const n of [-1025,-17,-16,-1,0,15,16,2048])assert.equal(chunkCoord(n)*SIZE+local(n),n);
 assert.equal(renderDistance(0),3);assert.equal(renderDistance(999),6);
});
test("seeded chunks are deterministic, distinct and contain terrain and caves",()=>{
 const gen=createGenerator("test-123"),a=gen.generate(-15,8);
 assert.deepEqual(a,gen.generate(-15,8));assert.notDeepEqual(a,createGenerator("other").generate(-15,8));
 assert.equal(a.length,SIZE*SIZE*HEIGHT);
 let low=Infinity,high=-Infinity,caves=0;
 for(let cz=-6;cz<=6;cz++)for(let cx=-6;cx<=6;cx++){
  const data=gen.generate(cx,cz);
  for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
   const h=gen.height(cx*SIZE+x,cz*SIZE+z);low=Math.min(low,h);high=Math.max(high,h);
   assert.equal(data[index(x,h-1,z)],1);assert.equal(data[index(x,0,z)],3);
   for(let y=2;y<h-2;y++)if(data[index(x,y,z)]===0)caves++;
  }
 }
 assert.ok(high-low>=25);assert.ok(caves>100);
});
test("old column heights migrate to exact grass/dirt/air changes including negative coordinates",()=>{
 const gen=createGenerator("legacy",1);
 const changes=gen.migrate([["-1,-1",2],["1,1",18]]);
 for(const [x,z,h] of [[-1,-1,2],[1,1,18]]){
  const cx=chunkCoord(x),cz=chunkCoord(z),data=gen.generate(cx,cz);
  for(const [i,id] of changes.get(cx+","+cz))data[i]=id;
  for(let y=0;y<HEIGHT;y++)assert.equal(data[index(local(x),y,local(z))],y>=h?0:y===h-1?1:2);
 }
});
test("mesh suppresses internal and cross-chunk faces, preserves bottom and outward winding",()=>{
 const a=new Uint8Array(SIZE*SIZE*HEIGHT);a[index(15,1,1)]=1;a[index(14,1,1)]=1;
 const groups=meshChunk(a,(x,y,z)=>+(x===16&&y===1&&z===1),()=>0),g=groups.get(0);
 assert.equal(g.i.length,9*6);assert.equal(g.p.length,9*4*3);
 for(let i=0;i<g.i.length;i+=6){
  const [a,b,c]=g.i.slice(i,i+3).map(j=>g.p.slice(j*3,j*3+3));
  const u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
  const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  assert.ok(cross.reduce((t,v,j)=>t+v*g.n[g.i[i]*3+j],0)>0);
 }
});
test("collision handles floors, walls, ceilings, overhangs and placement",()=>{
 const solid=(x,y,z)=>y<1||(x===2&&y<=2)||(y===4&&x===0);
 const p={x:.5,y:2+EYE,z:.5};
 assert.equal(moveAxis(p,"y",-4,solid),true);assert.ok(Math.abs(p.y-(1+EYE))<.001);
 assert.equal(moveAxis(p,"y",5,solid),true);assert.ok(Math.abs(p.y-(4-.18))<.001);
 moveAxis(p,"y",-3,solid);assert.equal(moveAxis(p,"x",5,solid),true);assert.ok(Math.abs(p.x-1.71)<.001);assert.equal(collides(p,solid),false);
 assert.equal(intersectsPlayer(p,1,1,0),true);assert.equal(intersectsPlayer(p,1,4,0),false);
});
test("raycast hits side and underside, including negative chunk crossing",()=>{
 const hit=raycast({x:-.5,y:2.5,z:.5},{x:-1,y:0,z:0},(x,y,z)=>x===-3);
 assert.deepEqual(hit,{p:{x:-3,y:2,z:0},n:{x:1,y:0,z:0}});
 assert.deepEqual(raycast({x:.5,y:.5,z:.5},{x:0,y:1,z:0},(x,y,z)=>y===2).n,{x:0,y:-1,z:0});
 assert.equal(raycast({x:0,y:0,z:0},{x:1,y:0,z:0},x=>x===8),null);
});
