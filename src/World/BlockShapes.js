import {DOOR,isDoor,doorBox} from "./Door.js?v=120";
export const stair=id=>id>=9&&id<=16;
export const partial=id=>id===8||stair(id)||isDoor(id);
export const itemId=id=>stair(id)?9:isDoor(id)?DOOR:id;
export function stairDirection(yaw){const x=-Math.sin(yaw),z=-Math.cos(yaw);return Math.abs(x)>Math.abs(z)?(x>0?10:12):(z>0?9:11);}
const directions=[[0,1],[1,0],[0,-1],[-1,0]];
export function boxes(id,neighbor){
 if(isDoor(id))return [doorBox(id)];
 if(id===8)return [[0,0,0,1,.5,1]];
 if(!stair(id))return [[0,0,0,1,1,1]];
 const inverted=id>=13;const [dx,dz]=directions[(id-9)%4],front=neighbor?.(dx,dz),back=neighbor?.(-dx,-dz);
 const perpendicular=n=>stair(n)&&(n>=13)===inverted&&((n-id+8)%2===1);
 const side=perpendicular(front)?directions[(front-9)%4]:perpendicular(back)?directions[(back-9)%4]:null;
 const result=[[0,0,0,1,.5,1]];
 for(let x=0;x<2;x++)for(let z=0;z<2;z++){
 const primary=(x-.5)*dx+(z-.5)*dz>0;
 const secondary=side&&(x-.5)*side[0]+(z-.5)*side[1]>0;
 if(side?(perpendicular(front)?primary&&secondary:primary||secondary):primary)result.push([x*.5,.5,z*.5,(x+1)*.5,1,(z+1)*.5]);
 }return inverted?result.map(([x,y,z,X,Y,Z])=>[x,1-Y,z,X,1-y,Z]):result;
}

