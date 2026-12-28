import test from "node:test";
import assert from "node:assert/strict";
import {createSwimMotion} from "../src/Player/Swimming.js";
import {collides,moveAxis,EYE} from "../src/world.js";
import {WATER,submerged,waterCurrent} from "../src/World/Water.js";

function fixture({bank=3,ceiling=false,sign=1,axis="x",fps=60}={}){
 const get=(x,y,z)=>{
  const land=sign>0?(axis==="x"?x:z)>=1:(axis==="x"?x:z)<0;
  if(y<2||land&&y<bank||ceiling&&y===4)return 3;
  return !land&&y===2?WATER:0;
 };
 const solid=(x,y,z)=>get(x,y,z)===3?3:0;
 const head=p=>submerged(get,p.x,p.y,p.z);
 const body=p=>head(p)||submerged(get,p.x,p.y-EYE+.15,p.z)||submerged(get,p.x,p.y-EYE*.55,p.z);
 const motion=createSwimMotion({moveAxis,solid,head,current:p=>waterCurrent(get,p.x,p.y-EYE+.3,p.z)});
 const p={x:.5,y:2.55+EYE,z:.5};
 const dt=1/fps;let vy=0,climbFrames=0,grounded=false;
 function step(jump=true,forward=true){
  const dx=axis==="x"&&forward?sign:0,dz=axis==="z"&&forward?sign:0;
  const climbing=motion.continuing(p,dx,dz,jump,false);
  const oldY=p.y;
  if(climbing)climbFrames++;
  if(body(p)||climbing){grounded=false;vy=motion.step(p,dt,{dx:dx*2.4,dz:dz*2.4,jump,dive:false,vy});}
  else{
   if(grounded&&jump&&!motion.landJumpBlocked()){vy=8.9;grounded=false;}
   vy-=30*dt;const hit=moveAxis(p,"y",vy*dt,solid);grounded=hit&&vy<0;if(hit)vy=0;
   moveAxis(p,"x",dx*4.3*dt,solid);moveAxis(p,"z",dz*4.3*dt,solid);
  }
  assert.equal(collides(p,solid),false,"never enter a block");
  assert.ok(p.y-oldY<=4.2*dt+1e-6,"no instant upward displacement");
 }
 return {p,step,motion,get climbFrames(){return climbFrames;}};
}

for(const fps of [30,60,144]){
 test("smooth climb over a one-block bank at "+fps+" FPS",()=>{
  for(const bank of [3,4])for(const axis of ["x","z"])for(const sign of [-1,1]){
   const f=fixture({bank,axis,sign,fps});
   for(let i=0;i<fps*1.1;i++)f.step();
   assert.ok(sign>0?f.p[axis]>1.3:f.p[axis]<-.3,"land reached");
   assert.ok(Math.abs(f.p.y-EYE-bank)<.03,"feet supported by bank");
   assert.ok(f.climbFrames>0,"ledge assist ran");
  }
 });
}
test("a tall bank cannot be climbed by a shore boost",()=>{
 const f=fixture({bank:5});
 for(let i=0;i<60;i++)f.step();
 assert.ok(f.p.x<.72);
 assert.equal(f.climbFrames,0);
});
test("an overhead solid prevents clipping or climbing",()=>{
 const f=fixture({bank:3,ceiling:true});
 // Enter under the low ceiling from a valid starting height.
 f.p.y=3.79;
 for(let i=0;i<60;i++)f.step();
 assert.ok(f.p.x<.72);
 assert.equal(f.climbFrames,0);
});
test("releasing movement cancels an active shore assist",()=>{
 const f=fixture();
 for(let i=0;i<60&&!f.motion.continuing(f.p,1,0,true,false);i++)f.step();
 assert.equal(f.motion.continuing(f.p,1,0,true,false),true);
 assert.equal(f.motion.continuing(f.p,0,0,true,false),false);
});

test("holding Space after climbing does not trigger a second jump",()=>{
 const f=fixture({bank:4});
 for(let i=0;i<60;i++)f.step();
 assert.equal(f.motion.landJumpBlocked(),true);
 f.motion.continuing(f.p,1,0,false,false);
 assert.equal(f.motion.landJumpBlocked(),false);
});
