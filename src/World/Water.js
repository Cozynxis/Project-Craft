// Fluid states occupy reserved permanent voxel IDs; only sources are inventory items.
export const WATER=19, FALLING_WATER=27;
export const WATER_TICK=.18, LAKE_LEVEL=29;
export const isWater=id=>Number.isInteger(id)&&id>=WATER&&id<=FALLING_WATER;
export const waterItem=id=>isWater(id)?WATER:id;
export const waterLevel=id=>isWater(id)?id===FALLING_WATER?0:id-WATER:Infinity;
export const waterHeight=id=>isWater(id)?id===FALLING_WATER?1:.92-waterLevel(id)*.11:0;
const horizontal=[[1,0],[-1,0],[0,1],[0,-1]];
const neighbors=[[0,0,0],[0,1,0],[0,-1,0],...horizontal.map(([x,z])=>[x,0,z])];

// Unknown cells (-1) are not air: freeze existing flow until its chunk neighbors load.
export function createWaterSimulation({get,set,replaceable=id=>id===0,minY=1,maxY=128}){
 const queue=new Map();
 function enqueue(x,y,z){if(y<minY||y>=maxY||get(x,y,z)===-1)return;queue.set(x+","+y+","+z,[x,y,z]);}
 function changed(x,y,z){for(const [dx,dy,dz] of neighbors)enqueue(x+dx,y+dy,z+dz);for(const [dx,dz] of horizontal)enqueue(x+dx,y+1,z+dz);}
 function supported(x,y,z){const below=get(x,y-1,z);return below!==-1&&(!replaceable(below)&&!isWater(below)||below===WATER);}
 function desired(x,y,z,id){
  if(id===WATER||(!isWater(id)&&!replaceable(id)))return id;
  const above=get(x,y+1,z);
  if(isWater(above))return FALLING_WATER;
  let best=Infinity,unknown=above===-1;
  for(const [dx,dz] of horizontal){
   const nx=x+dx,nz=z+dz,n=get(nx,y,nz);
   if(n===-1){unknown=true;continue;}
   if(isWater(n)&&supported(nx,y,nz))best=Math.min(best,waterLevel(n)+1);
  }
  if(best<=7)return WATER+best;
  if(unknown&&isWater(id))return id;
  return isWater(id)?0:id;
 }
 function seed(x,y,z){
  const id=get(x,y,z);
  if(!isWater(id))return;
  if(id!==WATER)changed(x,y,z);
  else {
   for(const [dx,dy,dz] of neighbors){if(dy>0||(!dx&&!dy&&!dz))continue;const n=get(x+dx,y+dy,z+dz);if(replaceable(n)||isWater(n)&&n!==WATER)enqueue(x+dx,y+dy,z+dz);}
  }
 }
 function tick(limit=384){
  const count=Math.min(limit,queue.size);
  for(let i=0;i<count;i++){
   const [key,[x,y,z]]=queue.entries().next().value;queue.delete(key);
   const id=get(x,y,z);if(id===-1)continue;
   const next=desired(x,y,z,id);
   if(next!==id&&set(x,y,z,next))changed(x,y,z);
  }
  return count;
 }
 return {changed,seed,tick,get pending(){return queue.size;}};
}
export function waterSurface(get,x,y,z){
 const id=get(x,y,z);
 return isWater(id)?(isWater(get(x,y+1,z))?1:waterHeight(id)):0;
}
export function submerged(get,x,y,z){
 const bx=Math.floor(x),by=Math.floor(y),bz=Math.floor(z);
 return y-by<waterSurface(get,bx,by,bz);
}
export function waterCurrent(get,x,y,z){
 const bx=Math.floor(x),by=Math.floor(y),bz=Math.floor(z),id=get(bx,by,bz),h=waterSurface(get,bx,by,bz);
 let vx=0,vz=0;
 if(!isWater(id))return {x:0,y:0,z:0};
 for(const [dx,dz] of horizontal){
  const n=get(bx+dx,by,bz+dz);
  const drop=isWater(n)?h-waterSurface(get,bx+dx,by,bz+dz):n===0&&get(bx+dx,by-1,bz+dz)===0?h:0;
  if(drop>0){vx+=dx*drop;vz+=dz*drop;}
 }
 return {x:vx,y:id===FALLING_WATER?-.7:0,z:vz};
}
