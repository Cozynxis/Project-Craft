import {isDoor,doorUpper,doorPanelFace,doorPanelUV} from "./World/Door.js?v=120";
import {WATER,LAKE_LEVEL,isWater,waterSurface} from "./World/Water.js?v=119";
import {plant,decorateGrass,plantMesh} from "./World/Vegetation.js?v=112";
import {partial,boxes} from "./World/BlockShapes.js?v=120";
// Deterministic voxel terrain. Coordinates are chunk-local only in storage.
export const SIZE=16, HEIGHT=128;
export const AIR=0, GRASS=1, DIRT=2, STONE=3;
export const key=(cx,cz)=>cx+","+cz;
export const chunkCoord=n=>Math.floor(n/SIZE);
export const local=n=>((n%SIZE)+SIZE)%SIZE;
export const index=(x,y,z)=>x+SIZE*(z+SIZE*y);
export const renderDistance=n=>Math.max(2,Math.min(8,Math.round(Number(n)||3)));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
export function createGenerator(seedText,version=2){
 let seed=2166136261;
 for(const ch of String(seedText))seed=Math.imul(seed^ch.charCodeAt(0),16777619);
 function hash(x,z,s=0){let n=Math.imul(x,374761393)^Math.imul(z,668265263)^seed^s;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
 function noise(x,z,s=0){const a=Math.floor(x),b=Math.floor(z),u=smooth(x-a),v=smooth(z-b);return mix(mix(hash(a,b,s),hash(a+1,b,s),u),mix(hash(a,b+1,s),hash(a+1,b+1,s),u),v);}
 function noise3(x,y,z){const a=Math.floor(y),t=smooth(y-a);return mix(noise(x,z,Math.imul(a,1597334677)^0x2451),noise(x,z,Math.imul(a+1,1597334677)^0x2451),t);}
 function oldHeight(x,z){return Math.floor(4+noise(x/18,z/18)*6+noise(x/7,z/7)*2);}
 const legacy=(x,z)=>version===1&&x>=-48&&x<48&&z>=-48&&z<48;
 function height(x,z){
  if(legacy(x,z))return oldHeight(x,z);
  const continent=noise(x/110,z/110,0x42), hills=noise(x/34,z/34,0x91), ridge=1-Math.abs(2*noise(x/56,z/56,0x99)-1);
  const mountains=smooth(Math.max(0,Math.min(1,(continent-.38)/.48)));
  const cliff=Math.max(0,Math.min(1,(noise(x/24,z/24,0x36)-.48)*8))*mountains*12;
  let h=19+continent*14+(hills-.5)*16+mountains*ridge*ridge*51+cliff+(noise(x/8,z/8,0x19)-.5)*5;
  if(version===1){const distance=Math.max(0,-48-x,x-47,-48-z,z-47);h=mix(oldHeight(x,z),h,smooth(Math.min(1,distance/24)));}
  if(version>=4){
   const basin=Math.max(0,(.46-noise(x/75,z/75,0x821))/.46);
   const pond=Math.max(0,(.27-noise(x/19,z/19,0x822))/.27);
   const depth=Math.max(basin*2.7,pond*1.6);
   if(depth>0)h=mix(h,LAKE_LEVEL-2-depth*10,Math.min(1,depth));
  }
  return Math.max(4,Math.min(HEIGHT-5,Math.floor(h)));
 }
 function columnBlock(x,y,z,h){
  if(y<0||y>=h)return AIR;
  if(legacy(x,z))return y===h-1?GRASS:DIRT;
  if(y>1&&y<h-2){
   const cave=noise3(x/13,y/9,z/13);
   const tunnelHeight=7+noise(x/30,z/30,0x71)*20;
   const tunnel=Math.abs(noise(x/19,z/19,0x53)-.5)<.065&&Math.abs(y-tunnelHeight)<2.4;
   if(cave>.73||tunnel)return AIR;
  }
  return y===h-1?GRASS:y>=h-4?DIRT:STONE;
 }
 function generate(cx,cz){
  const voxels=new Uint8Array(SIZE*SIZE*HEIGHT);
  for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
   const wx=cx*SIZE+x,wz=cz*SIZE+z,h=height(wx,wz);
   for(let y=0;y<h;y++)voxels[index(x,y,z)]=columnBlock(wx,y,wz,h);
   if(version>=3)for(let y=h;y<LAKE_LEVEL;y++)voxels[index(x,y,z)]=WATER;
  }
  // One candidate per 12-block cell; inspect neighboring cells for cross-chunk crowns.
  for(let gz=Math.floor((cz*SIZE-4)/12);gz<=Math.floor((cz*SIZE+SIZE+3)/12);gz++)for(let gx=Math.floor((cx*SIZE-4)/12);gx<=Math.floor((cx*SIZE+SIZE+3)/12);gx++){
   // Broad, seed-dependent woodland patches separated by open meadows.
   const woodland=smooth(Math.max(0,Math.min(1,(noise(gx/5,gz/5,0x781)-.25)/.50)));
   const density=mix(.09,.55,woodland);
   if(hash(gx,gz,901)>density)continue;
   const wx=gx*12+3+Math.floor(hash(gx,gz,902)*6),wz=gz*12+3+Math.floor(hash(gx,gz,903)*6),h=height(wx,wz);
   if((version>=3&&h<LAKE_LEVEL)||h>HEIGHT-10||Math.abs(height(wx+2,wz)-h)>4||Math.abs(height(wx,wz+2)-h)>4)continue;
   const tall=4+Math.floor(hash(gx,gz,904)*3);
   function put(x,y,z,id){const lx=x-cx*SIZE,lz=z-cz*SIZE;if(lx<0||lx>=SIZE||lz<0||lz>=SIZE||y<0||y>=HEIGHT)return;const i=index(lx,y,lz);if(voxels[i]===0||(id===4&&voxels[i]===5))voxels[i]=id;}
   // Classic oak silhouette: two broad lower layers, narrower upper layer, cross-shaped cap.
   for(let layer=-2;layer<=1;layer++){
    const rr=layer<0?2:1;
    for(let dz=-rr;dz<=rr;dz++)for(let dx=-rr;dx<=rr;dx++){
     const corner=Math.abs(dx)===rr&&Math.abs(dz)===rr;
     if(corner&&(layer===1||hash(wx+dx,wz+dz,906+layer)<.65))continue;
     put(wx+dx,h+tall-1+layer,wz+dz,5);
    }
   }
   for(let y=0;y<tall;y++)put(wx,h+y,wz,4);
  }
  decorateGrass({voxels,cx,cz,size:SIZE,height,index,hash,noise});
  return voxels;
 }
 // Original saves stored a whole column's height, not individual blocks.
 function migrate(entries){
  const chunks=new Map();
  for(const entry of entries||[]){
   if(!Array.isArray(entry)||typeof entry[0]!=="string")continue;
   const [x,z]=entry[0].split(",").map(Number),h=entry[1];
   if(!Number.isInteger(x)||!Number.isInteger(z)||!legacy(x,z)||!Number.isInteger(h))continue;
   if(h>HEIGHT)throw Error("Legacy column exceeds the V2 height limit; original save retained.");
   const k=key(chunkCoord(x),chunkCoord(z)), map=chunks.get(k)||new Map(),original=height(x,z),end=Math.max(1,h);
   for(let y=0;y<Math.max(original,end);y++){
    const before=y>=original?AIR:y===original-1?GRASS:DIRT;
    const after=y>=end?AIR:y===end-1?GRASS:DIRT;
    if(before!==after)map.set(index(local(x),y,local(z)),after);
   }
   if(map.size)chunks.set(k,map);
  }
  return chunks;
 }
 return {height,generate,migrate};
}

// Exposed faces only, indexed quads, grouped by registry texture.
const faces=[
 [[1,0,0],[[1,0,1],[1,0,0],[1,1,0],[1,1,1]]],
 [[-1,0,0],[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]],
 [[0,0,1],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]],
 [[0,0,-1],[[1,0,0],[0,0,0],[0,1,0],[1,1,0]]],
 [[0,1,0],[[0,1,1],[1,1,1],[1,1,0],[0,1,0]]],
 [[0,-1,0],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]]
];
export function meshChunk(voxels,neighbor,materialFor){
 const groups=new Map();
 const get=(x,y,z)=>y<0?1:y>=HEIGHT?0:x>=0&&x<SIZE&&z>=0&&z<SIZE?voxels[index(x,y,z)]:neighbor(x,y,z);
 for(let y=0;y<HEIGHT;y++)for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
  const id=voxels[index(x,y,z)];if(!id)continue;
  if(isWater(id)){
   const h=waterSurface(get,x,y,z);
   for(const [normal,verts] of faces){
    const [dx,dy,dz]=normal,adj=get(x+dx,y+dy,z+dz);
    if(dy>0&&isWater(adj)||dy<0&&(isWater(adj)||adj&&!plant(adj)&&!partial(adj)))continue;
    if(!dy&&adj&&!isWater(adj)&&!plant(adj)&&!partial(adj))continue;
    const low=!dy&&isWater(adj)?waterSurface(get,x+dx,y,z+dz):0;
    if(!dy&&low>=h)continue;
    const mat=materialFor(WATER,dy),g=groups.get(mat)||{p:[],n:[],uv:[],i:[]},base=g.p.length/3;
    for(const v of verts){g.p.push(x+v[0],y+(v[1]?h:low),z+v[2]);g.n.push(...normal);}
    g.uv.push(0,0,1,0,1,1,0,1);g.i.push(base,base+1,base+2,base,base+2,base+3);groups.set(mat,g);
   }continue;
  }
  if(plant(id)){plantMesh(id,x,y,z,materialFor,groups);continue;}
  if(isDoor(id)){
   const b=boxes(id)[0];
   for(const [normal,verts] of faces){
    const dy=normal[1];
    if(dy===1&&!doorUpper(id)&&get(x,y+1,z)===id+8||dy===-1&&doorUpper(id)&&get(x,y-1,z)===id-8)continue;
    const panel=doorPanelFace(id,normal),mat=materialFor(id,dy,normal),g=groups.get(mat)||{p:[],n:[],uv:[],i:[]},base=g.p.length/3;
    for(const v of verts){
     const u=b[0]+v[0]*(b[3]-b[0]),h=b[1]+v[1]*(b[4]-b[1]),w=b[2]+v[2]*(b[5]-b[2]);
     g.p.push(x+u,y+h,z+w);g.n.push(...normal);
     if(panel)g.uv.push(...doorPanelUV(id,u,h,w));
    }
    if(!panel)g.uv.push(0,0,1,0,1,1,0,1);
    g.i.push(base,base+1,base+2,base,base+2,base+3);groups.set(mat,g);
   }continue;
  }
  if(partial(id)){for(const b of boxes(id,(dx,dz)=>neighbor(x+dx,y,z+dz)))for(const [normal,verts] of faces){const mat=materialFor(id,normal[1]),g=groups.get(mat)||{p:[],n:[],uv:[],i:[]},base=g.p.length/3;for(const v of verts){g.p.push(x+b[0]+v[0]*(b[3]-b[0]),y+b[1]+v[1]*(b[4]-b[1]),z+b[2]+v[2]*(b[5]-b[2]));g.n.push(...normal);}g.uv.push(0,0,1,0,1,1,0,1);g.i.push(base,base+1,base+2,base,base+2,base+3);groups.set(mat,g);}continue;}
  for(const [normal,verts] of faces){
   const [dx,dy,dz]=normal,xx=x+dx,yy=y+dy,zz=z+dz;
   if(yy<0)continue;
   const adjacent=yy<HEIGHT?(xx>=0&&xx<SIZE&&zz>=0&&zz<SIZE?voxels[index(xx,yy,zz)]:neighbor(xx,yy,zz)):0;
   if(adjacent&&!isWater(adjacent)&&!plant(adjacent)&&!partial(adjacent)&&(adjacent!==5||id===5))continue;
   const mat=materialFor(id,dy),g=groups.get(mat)||{p:[],n:[],uv:[],i:[]};
   const base=g.p.length/3;
   for(const v of verts){g.p.push(x+v[0],y+v[1],z+v[2]);g.n.push(...normal);}
   g.uv.push(0,0,1,0,1,1,0,1);g.i.push(base,base+1,base+2,base,base+2,base+3);groups.set(mat,g);
  }
 }
 return groups;
}
export const EYE=1.62, RADIUS=.29, HEAD=.18;
export function intersectsPlayer(p,x,y,z){
 return p.x+RADIUS>x&&p.x-RADIUS<x+1&&p.z+RADIUS>z&&p.z-RADIUS<z+1&&p.y+HEAD>y&&p.y-EYE<y+1;
}
export function collides(p,solid){
 const e=1e-6;
 for(let y=Math.floor(p.y-EYE+e);y<=Math.floor(p.y+HEAD-e);y++)
 for(let z=Math.floor(p.z-RADIUS+e);z<=Math.floor(p.z+RADIUS-e);z++)
 for(let x=Math.floor(p.x-RADIUS+e);x<=Math.floor(p.x+RADIUS-e);x++){const id=solid(x,y,z);if(id&&!isWater(id)){for(const b of boxes(id,(dx,dz)=>solid(x+dx,y,z+dz)))if(p.x+RADIUS>x+b[0]+e&&p.x-RADIUS<x+b[3]-e&&p.y+HEAD>y+b[1]+e&&p.y-EYE<y+b[4]-e&&p.z+RADIUS>z+b[2]+e&&p.z-RADIUS<z+b[5]-e)return true;}}
 return false;
}
export function moveAxis(p,axis,delta,solid){
 const steps=Math.max(1,Math.ceil(Math.abs(delta)/.12)),step=delta/steps;
 for(let i=0;i<steps;i++){
  const start=p[axis];p[axis]+=step;
  if(collides(p,solid)){
   let lo=0,hi=1;
   for(let j=0;j<14;j++){const mid=(lo+hi)/2;p[axis]=start+step*mid;if(collides(p,solid))hi=mid;else lo=mid;}
   p[axis]=start+step*lo;return true;
  }
 }
 return false;
}
// Grid traversal gives exact hit face even when looking diagonally.
export function raycast(origin,dir,solid,max=5){
 const p={x:Math.floor(origin.x),y:Math.floor(origin.y),z:Math.floor(origin.z)};
 const axes=["x","y","z"],step={},next={},delta={};
 for(const a of axes){step[a]=Math.sign(dir[a]);delta[a]=dir[a]?Math.abs(1/dir[a]):Infinity;next[a]=dir[a]?((p[a]+(step[a]>0?1:0))-origin[a])/dir[a]:Infinity;}
 let t=0,n={x:0,y:0,z:0};
 while(t<=max){
  const id=solid(p.x,p.y,p.z);
  if(id){let best=null;for(const b of isWater(id)?[[0,0,0,1,isWater(solid(p.x,p.y+1,p.z))?1:waterSurface(solid,p.x,p.y,p.z),1]]:boxes(id,(dx,dz)=>solid(p.x+dx,p.y,p.z+dz))){
   let lo=0,hi=max,normal={x:0,y:0,z:0};
   for(let j=0;j<3;j++){const a=axes[j],min=p[a]+b[j],maxA=p[a]+b[j+3];if(!dir[a]){if(origin[a]<min||origin[a]>maxA){hi=-1;break;}continue;}const t1=(min-origin[a])/dir[a],t2=(maxA-origin[a])/dir[a],near=Math.min(t1,t2);if(near>lo){lo=near;normal={x:0,y:0,z:0};normal[a]=-Math.sign(dir[a]);}hi=Math.min(hi,Math.max(t1,t2));}
   if(lo<=hi&&lo<=max&&(!best||lo<best.t))best={t:lo,n:normal};
  }if(best)return {p:{...p},n:best.n,point:{x:origin.x+dir.x*best.t,y:origin.y+dir.y*best.t,z:origin.z+dir.z*best.t}};}
  const a=axes.reduce((a,b)=>next[a]<=next[b]?a:b);t=next[a];if(!Number.isFinite(t))break;
  p[a]+=step[a];next[a]+=delta[a];n={x:0,y:0,z:0};n[a]=-step[a];
 }
 return null;
}


