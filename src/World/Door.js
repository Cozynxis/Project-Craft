// Permanent voxel states: 28..43 (4 directions x 2 swing states x 2 halves).
export const DOOR=28, DOOR_LAST=43, DOOR_THICKNESS=3/16;
export const isDoor=id=>Number.isInteger(id)&&id>=DOOR&&id<=DOOR_LAST;
export const doorDirection=id=>(id-DOOR)&3;
export const doorOpen=id=>!!((id-DOOR)&4);
export const doorUpper=id=>!!((id-DOOR)&8);
export const doorId=(direction=0,open=false,upper=false)=>DOOR+(direction&3)+(open?4:0)+(upper?8:0);
export const doorFacing=yaw=>((Math.round(yaw/(Math.PI/2))%4)+4)%4;
function rotate(x,z,dir){for(let i=0;i<dir;i++)[x,z]=[1-z,x];return [x,z];}
export function doorBox(id){
 const t=DOOR_THICKNESS,open=doorOpen(id),dir=doorDirection(id);
 const [a,b]=rotate(0,0,dir),[c,d]=rotate(open?t:1,open?1:t,dir);
 return [Math.min(a,c),0,Math.min(b,d),Math.max(a,c),1,Math.max(b,d)];
}
export function doorPanelFace(id,normal){
 const b=doorBox(id);
 return b[3]-b[0]<b[5]-b[2]?Math.abs(normal[0])===1:Math.abs(normal[2])===1;
}
export function doorPanelUV(id,x,y,z){
 const [u,v]=rotate(x,z,(4-doorDirection(id))%4);
 return [doorOpen(id)?v:u,y];
}
export function doorPair(get,x,y,z){
 const id=get(x,y,z);if(!isDoor(id))return null;
 const bottom=y-(doorUpper(id)?1:0),lower=get(x,bottom,z),upper=get(x,bottom+1,z);
 if(!isDoor(lower)||doorUpper(lower)||upper!==lower+8)return null;
 return {x,y:bottom,z,lower,upper};
}
export function planDoorPlace({get,x,y,z,yaw,maxY=128,replaceable,supported,blocked=()=>false}){
 if(y<1||y+1>=maxY||!supported(get(x,y-1,z))||!replaceable(get(x,y,z))||!replaceable(get(x,y+1,z)))return null;
 const lower=doorId(doorFacing(yaw));
 const changes=[[x,y,z,lower],[x,y+1,z,lower+8]];
 return blocked(changes)?null:changes;
}
export function planDoorToggle({get,x,y,z,blocked=()=>false}){
 const pair=doorPair(get,x,y,z);if(!pair)return null;
 const lower=doorId(doorDirection(pair.lower),!doorOpen(pair.lower));
 const changes=[[x,pair.y,z,lower],[x,pair.y+1,z,lower+8]];
 return blocked(changes)?null:changes;
}
export function planDoorRemove({get,x,y,z}){
 const id=get(x,y,z);if(!isDoor(id))return null;
 const pair=doorPair(get,x,y,z);
 return pair?[[x,pair.y,z,0],[x,pair.y+1,z,0]]:[[x,y,z,0]];
}
