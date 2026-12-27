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
