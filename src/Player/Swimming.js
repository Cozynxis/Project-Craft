import {submerged,waterCurrent} from "../World/Water.js?v=119";
export const MAX_AIR=15;
export function createSwimming({get,eye,player,creative,damage,hotbar}){
 let air=Number.isFinite(player?.oxygen)?Math.max(0,Math.min(MAX_AIR,player.oxygen)):MAX_AIR,damageTime=0;
 const row=document.createElement("div");
 row.setAttribute("role","meter");row.setAttribute("aria-label","Oxygen");
 row.setAttribute("aria-valuemin","0");row.setAttribute("aria-valuemax",String(MAX_AIR));
 Object.assign(row.style,{display:"none",justifyContent:"flex-end",gap:"3px",pointerEvents:"none",marginBottom:"4px"});
 const bubbles=Array.from({length:10},()=>{const el=document.createElement("span");Object.assign(el.style,{width:"13px",height:"13px",border:"2px solid #bceaff",background:"#4cbbdf",boxShadow:"inset 2px 2px #e4faff, 1px 2px #173a53",borderRadius:"50%",boxSizing:"border-box"});row.append(el);return el;});
 if(!creative)hotbar.before(row);
 const head=p=>submerged(get,p.x,p.y,p.z);
 const body=p=>head(p)||submerged(get,p.x,p.y-eye+.15,p.z)||submerged(get,p.x,p.y-eye*.55,p.z);
 function update(dt,p){
  if(creative)return;
  const under=head(p);
  if(under){air=Math.max(0,air-dt);if(air===0){damageTime+=dt;if(damageTime>=1){damageTime-=1;damage(2);}}}
  else {air=Math.min(MAX_AIR,air+dt*6);damageTime=0;}
  row.style.display=under||air<MAX_AIR?"flex":"none";
  row.setAttribute("aria-valuenow",String(Math.round(air*10)/10));
  bubbles.forEach((b,i)=>{b.style.opacity=air/MAX_AIR*10>i?"1":".2";});
 }
 return {head,body,update,current:p=>waterCurrent(get,p.x,p.y-eye+.3,p.z),reset(){air=MAX_AIR;damageTime=0;},snapshot:()=>({oxygen:air}),dispose:()=>row.remove()};
}


// A shore exit uses collision-checked movement every frame, never a position snap.
export function createSwimMotion({moveAxis,solid,head,current}){
 let climb=null,landJumpBlocked=false;
 function reset(){climb=null;landJumpBlocked=false;}
 function continuing(p,dx,dz,jump,dive){
  if(!jump)landJumpBlocked=false;
  if(climb&&(!jump||dive||Math.sign(climb.axis==="x"?dx:dz)!==climb.direction||
    Math.hypot(p.x-climb.x,p.z-climb.z)>.65||Math.abs(p.y-climb.y)>1.35))reset();
  return !!climb;
 }
 function tryClimb(p,axis,delta){
  const probe={x:p.x,y:p.y,z:p.z};
  moveAxis(probe,"y",1.3,solid);
  const ceiling=probe.y,rise=ceiling-p.y;
  if(rise<.005||moveAxis(probe,axis,Math.sign(delta)*Math.max(.05,Math.abs(delta)),solid))return;
  // Find the actual ledge height rather than always lifting a full block.
  if(!moveAxis(probe,"y",-rise,solid)||probe.y-p.y<.005)return;
  climb={axis,direction:Math.sign(delta),x:p.x,y:p.y,z:p.z,target:Math.min(ceiling,probe.y+.001)};
 }
 function step(p,dt,{dx,dz,jump,dive,vy}){
  if(dt<=0)return vy;
  const flow=current(p);
  const vertical=jump?3.3:dive?-2.8:head(p)?.65:-.35;
  const targetSpeed=climb?4.2:vertical+flow.y;
  vy+=(targetSpeed-vy)*(1-Math.exp(-dt*8));
  let finished=false;
  if(climb){
   const rise=Math.min(Math.max(0,vy)*dt,Math.max(0,climb.target-p.y));
   if(moveAxis(p,"y",rise,solid)){reset();vy=0;}
   else if(p.y>=climb.target-1e-5){finished=true;vy=0;}
  }else if(moveAxis(p,"y",vy*dt,solid))vy=0;
  for(const [axis,delta,intent] of [["x",(dx+flow.x)*dt,dx],["z",(dz+flow.z)*dt,dz]]){
   if(moveAxis(p,axis,delta,solid)&&!climb&&!finished&&jump&&!dive&&!head(p)&&Math.abs(intent)>1e-6&&Math.sign(intent)===Math.sign(delta)){
    tryClimb(p,axis,delta);
   }
  }
  if(finished){climb=null;landJumpBlocked=true;}
  return vy;
 }
 return {continuing,step,reset,landJumpBlocked:()=>landJumpBlocked};
}
