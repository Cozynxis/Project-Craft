import {DOOR,isDoor,doorUpper,doorPanelFace,planDoorPlace,planDoorToggle,planDoorRemove} from "./World/Door.js?v=120";
import {WATER,WATER_TICK,isWater,waterItem,waterHeight,createWaterSimulation} from "./World/Water.js?v=119";
import {createSwimming} from "./Player/Swimming.js?v=119";
import {plant} from "./World/Vegetation.js?v=112";
import {createLeafDecay} from "./World/LeafDecay.js?v=110";
import {stairDirection,itemId,partial,boxes} from "./World/BlockShapes.js?v=120";
import {createHunger} from "./Player/Hunger.js?v=97";
import {createFallDamage} from "./Player/FallDamage.js?v=96";
import {createSurvivalHUD} from "./UI/SurvivalHUD.js?v=98";
import {createHeadBob} from "./Player/HeadBob.js?v=92";
import {createPlayerPreview} from "./Inventory/PlayerPreview.js?v=91";
import {createCharacter} from "./Player/Character.js?v=120";
import {createInventory} from "./Inventory/Inventory.js?v=121";
import {createItemDrops} from "./Inventory/ItemDrops.js?v=120";
import {createFirstPersonArm} from "./Player/FirstPersonArm.js?v=120";
import {createBlockCracks} from "./World/BlockCracks.js?v=74";
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import {BLOCKS,blockCanvas} from "../Game/Blocks/registry.js?v=121";
import {SIZE,HEIGHT,GRASS,chunkCoord,local,index,key,renderDistance,createGenerator,meshChunk,EYE,collides,moveAxis,intersectsPlayer,raycast} from "./world.js?v=121";
import {openChunkDB,migrateChunks,readChunk,writeChunk} from "./chunk-store.js?v=43";
export async function prepareGame(canvas, config, onProgress=()=>{}) {
 const renderer=new THREE.WebGLRenderer({canvas,antialias:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x89b8e8);scene.fog=new THREE.Fog(0x89b8e8,35,85);
 const camera=new THREE.PerspectiveCamera(75,1,.05,110);camera.rotation.order="YXZ";
 scene.add(new THREE.HemisphereLight(0xffffff,0x9b8669,2.1));const sun=new THREE.DirectionalLight(0xffffff,1.5);sun.position.set(-30,60,25);scene.add(sun);
 const generatorVersion=config.generatorVersion??1, generator=createGenerator(config.seed,generatorVersion);
 let db;
 try {
 db=await openChunkDB();
 await migrateChunks(db,config.id,generator.migrate(config.edits));
 let waterTexture=null;
 const mats=[],materialIds=new Map(),textureIds=new Map();
 for(const block of BLOCKS){
  const ids={};for(const face of ["top","side","bottom",...(block.numericId===DOOR?["upper","edge","item"]:[])]){
   const url=block.textures[face]||block.textures.all;
   if(!textureIds.has(url.href)){
    const tex=new THREE.CanvasTexture(await blockCanvas(url,face==="item"?32:16));tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.NearestMipmapNearestFilter;tex.colorSpace=THREE.SRGBColorSpace;
    textureIds.set(url.href,mats.length);
    if(block.fluid){waterTexture=tex;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;mats.push(new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:.72,depthWrite:false,side:THREE.FrontSide}));}
    else mats.push(new (plant(block.numericId)?THREE.MeshBasicMaterial:THREE.MeshLambertMaterial)({map:tex,alphaTest:block.cutout?.5:0,side:block.cutout?THREE.DoubleSide:THREE.FrontSide}));
   }ids[face]=textureIds.get(url.href);
  }materialIds.set(block.numericId,ids);
 }
 const materialFor=(id,dy,normal)=>{const m=materialIds.get(waterItem(itemId(id)));if(!m)throw Error('Missing block material '+id);if(isDoor(id))return normal&&!doorPanelFace(id,normal)?m.edge:doorUpper(id)?m.upper:m.side;return m[dy>0?"top":dy<0?"bottom":"side"];};
 const terrain=new THREE.Group();scene.add(terrain);
 const chunks=new Map(),dirtyMeshes=new Set(),pending=new Set();
 let loading=false,streamStopped=false,storageError=null,streamError=null,distance=renderDistance(window.craftSettings?.renderDistance);
 function chunkAt(x,z){return chunks.get(key(chunkCoord(x),chunkCoord(z)));}
 function blockAt(x,y,z){if(y<0||y>=HEIGHT)return 0;return chunkAt(x,z)?.voxels[index(local(x),y,local(z))]||0;}
 function solid(x,y,z){const id=blockAt(x,y,z);return y<0||!chunkAt(x,z)?1:plant(id)||isWater(id)?0:id;}
 const fluidWrites=new Set();
 const fluid=createWaterSimulation({get:(x,y,z)=>y<1?1:y>=HEIGHT?0:chunkAt(x,z)?blockAt(x,y,z):-1,set:(x,y,z,id)=>setBlock(x,y,z,id,true),replaceable:id=>id===0||plant(id),maxY:HEIGHT});
 let waterClock=0;
 function updateWater(dt){
  waterClock+=dt;if(waterClock<WATER_TICK)return;waterClock%=WATER_TICK;
  fluid.tick(384);
  for(const c of fluidWrites)saveChunk(c);fluidWrites.clear();
 }
 function seedFluid(c){
  // Revisit both sides of a newly available boundary, including saved waterfall states.
  for(let y=1;y<HEIGHT;y++)for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
   if(isWater(c.voxels[index(x,y,z)]))fluid.seed(c.cx*SIZE+x,y,c.cz*SIZE+z);
  }
  for(let y=1;y<HEIGHT;y++)for(let i=0;i<SIZE;i++){
   const x=c.cx*SIZE,z=c.cz*SIZE;
   for(const [a,b] of [[x-1,z+i],[x+SIZE,z+i],[x+i,z-1],[x+i,z+SIZE]])if(isWater(blockAt(a,y,b)))fluid.seed(a,y,b);
  }
 }
 function mark(cx,cz){for(const [dx,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const k=key(cx+dx,cz+dz);if(chunks.has(k))dirtyMeshes.add(k);}}
 function removeMesh(c){for(const name of ["mesh","waterMesh"]){if(c[name]){terrain.remove(c[name]);c[name].geometry.dispose();c[name]=null;}}}
 function rebuild(c){
  const groups=meshChunk(c.voxels,(x,y,z)=>blockAt(c.cx*SIZE+x,y,c.cz*SIZE+z),materialFor);
  removeMesh(c);
  const waterMat=materialFor(WATER,0);
  for(const water of [false,true]){
   const p=[],n=[],uv=[],indices=[],g=new THREE.BufferGeometry();
   for(const [mat,data] of groups){if((mat===waterMat)!==water)continue;const start=p.length/3,offset=indices.length;for(const value of data.p)p.push(value);for(const value of data.n)n.push(value);for(const value of data.uv)uv.push(value);for(const i of data.i)indices.push(i+start);g.addGroup(offset,data.i.length,mat);}
   if(indices.length){g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(n,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();const mesh=new THREE.Mesh(g,mats);mesh.position.set(c.cx*SIZE,0,c.cz*SIZE);c[water?"waterMesh":"mesh"]=mesh;terrain.add(mesh);}else g.dispose();
  }
 }
 async function load(cx,cz){
  const k=key(cx,cz);if(chunks.has(k)||streamStopped)return;
  const edits=await readChunk(db,config.id,k);if(streamStopped||chunks.has(k))return;
  const base=generator.generate(cx,cz),voxels=base.slice();
  for(const [i,id] of edits)if(Number.isInteger(i)&&i>=0&&i<voxels.length&&(id===0||materialIds.has(waterItem(itemId(id)))))voxels[i]=id;
  chunks.set(k,{cx,cz,base,voxels,edits,revision:0,saved:0,mesh:null,waterMesh:null});mark(cx,cz);seedFluid(chunks.get(k));
 }
 function saveChunk(c){
  const revision=c.revision;
  let task;
  task=writeChunk(db,config.id,key(c.cx,c.cz),c.edits).then(()=>{c.saved=Math.max(c.saved,revision);},error=>{storageError=error;document.getElementById("save-error").textContent="Chunk save failed: "+error.message;}).finally(()=>pending.delete(task));
  pending.add(task);
 }
 async function flush(){
  storageError=null;
  for(const c of chunks.values())if(c.saved!==c.revision)saveChunk(c);
  await Promise.all([...pending]);
  if(storageError||[...chunks.values()].some(c=>c.saved!==c.revision))throw storageError||Error("Chunk changes not saved.");
 }
 function setBlock(x,y,z,id,defer=false){
  const c=chunkAt(x,z);if(!c||y<0||y>=HEIGHT)return false;
  const i=index(local(x),y,local(z));if(c.voxels[i]===id)return false;
  c.voxels[i]=id;if(c.base[i]===id)c.edits.delete(i);else c.edits.set(i,id);
  c.revision++;if(defer)fluidWrites.add(c);else{saveChunk(c);fluid.changed(x,y,z);}
  const lx=local(x),lz=local(z);
  for(const [dx,dz] of [[lx===0?-1:0,0],[lx===SIZE-1?1:0,0],[0,lz===0?-1:0],[0,lz===SIZE-1?1:0]])if(dx||dz){const k=key(c.cx+dx,c.cz+dz);if(chunks.has(k))dirtyMeshes.add(k);}
  // Immediate rebuild for the edited chunk; adjacent boundary meshes follow.
  if(defer)dirtyMeshes.add(key(c.cx,c.cz));else{rebuild(c);dirtyMeshes.delete(key(c.cx,c.cz));}return true;
 }
 // Both halves share one chunk. Update them before writing or rebuilding it.
 function applyDoorChanges(changes){
  if(!changes||changes.some(([x,y,z])=>!chunkAt(x,z)||y<1||y>=HEIGHT))return false;
  const touched=new Set();
  for(const [x,y,z,id] of changes)if(setBlock(x,y,z,id,true)){
   fluid.changed(x,y,z);touched.add(chunkAt(x,z));
  }
  for(const c of touched){fluidWrites.delete(c);saveChunk(c);rebuild(c);dirtyMeshes.delete(key(c.cx,c.cz));}
  return touched.size>0;
 }
 function doorBlocked(changes){
  return collides(camera.position,(x,y,z)=>changes.find(([a,b,c])=>a===x&&b===y&&c===z)?.[3]||0);
 }
 function positions(cx,cz,r){const list=[];for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++)list.push([cx+dx,cz+dz]);return list.sort((a,b)=>Math.max(Math.abs(a[0]-cx),Math.abs(a[1]-cz))-Math.max(Math.abs(b[0]-cx),Math.abs(b[1]-cz))||Math.hypot(a[0]-cx,a[1]-cz)-Math.hypot(b[0]-cx,b[1]-cz));}
 const savedPosition=config.player?.position;
 const validPosition=Array.isArray(savedPosition)&&savedPosition.length===3&&savedPosition.every(Number.isFinite)&&Math.abs(savedPosition[0])<1e8&&Math.abs(savedPosition[2])<1e8;
 const spawnX=validPosition?savedPosition[0]:.5,spawnZ=validPosition?savedPosition[2]:.5;
 const initial=positions(chunkCoord(spawnX),chunkCoord(spawnZ),distance+1);
 let sliceStart=performance.now();
 async function yieldLoading(){if(performance.now()-sliceStart>=10){await new Promise(r=>requestAnimationFrame(r));sliceStart=performance.now();}}
 for(let i=0;i<initial.length;i+=4){await Promise.all(initial.slice(i,i+4).map(([x,z])=>load(x,z)));onProgress(Math.min(1,(i+4)/initial.length)*.65);await yieldLoading();}
 let built=0;for(const c of chunks.values()){rebuild(c);dirtyMeshes.delete(key(c.cx,c.cz));onProgress(.65+(++built/chunks.size)*.35);await yieldLoading();}
 let streamCenter="",loadQueue=[];
 let nextStream=0;
 function stream(now){
  if(streamStopped||now<nextStream)return;
  const cx=chunkCoord(camera.position.x),cz=chunkCoord(camera.position.z),center=key(cx,cz)+":"+distance;
  if(streamCenter!==center){
   streamCenter=center;loadQueue=positions(cx,cz,distance+1).filter(([x,z])=>!chunks.has(key(x,z)));streamError=null;
  }
  // Keep a small buffer to avoid unloading/reloading at chunk borders.
  for(const [k,c] of chunks)if(Math.max(Math.abs(c.cx-cx),Math.abs(c.cz-cz))>distance+2&&c.saved===c.revision){removeMesh(c);chunks.delete(k);dirtyMeshes.delete(k);mark(c.cx,c.cz);break;}
  if(dirtyMeshes.size){
   let nearest=null,best=Infinity;
   for(const k of dirtyMeshes){const c=chunks.get(k);if(!c){dirtyMeshes.delete(k);continue;}const d=Math.hypot(c.cx-cx,c.cz-cz)+(c.mesh?2:0);if(d<best){best=d;nearest=k;}}
   if(nearest!==null){dirtyMeshes.delete(nearest);rebuild(chunks.get(nearest));nextStream=now+8;return;}
  }
  if(!loading&&!streamError&&loadQueue.length){
   const coords=loadQueue.shift();loading=true;nextStream=now+12;
   load(...coords).catch(error=>{streamError=error;document.getElementById("save-error").textContent="Chunk load failed: "+error.message;}).finally(()=>{loading=false;});
  }
 }
 const outline=new THREE.Group();const edgeMaterial=new THREE.MeshBasicMaterial({color:0x101010,transparent:true,opacity:.9,depthWrite:false});scene.add(outline);outline.visible=false;
 const crackCanvas=document.createElement("canvas");crackCanvas.width=crackCanvas.height=16;const ctx=crackCanvas.getContext("2d");const crackTex=new THREE.CanvasTexture(crackCanvas);crackTex.magFilter=THREE.NearestFilter;crackTex.minFilter=THREE.NearestFilter;crackTex.generateMipmaps=false;const crack=new THREE.Mesh(new THREE.BoxGeometry(1.008,1.008,1.008),new THREE.MeshBasicMaterial({map:crackTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));scene.add(crack);crack.visible=false;
 let target=null,held=false,breaking=0,lastBlock="";
 const dir=new THREE.Vector3();
 let shapeKey="",stepVisual=0;
 function updateTargetShape(p){
 const id=blockAt(p.x,p.y,p.z),parts=isDoor(id)?boxes(id).map(b=>[b[0],doorUpper(id)?-1:0,b[2],b[3],doorUpper(id)?1:2,b[5]]):isWater(id)?[[0,0,0,1,isWater(blockAt(p.x,p.y+1,p.z))?1:waterHeight(id),1]]:plant(id)?[[.08,0,.08,.92,id===18?1.36:.372,.92]]:boxes(id,(dx,dz)=>blockAt(p.x+dx,p.y,p.z+dz)),key=JSON.stringify(parts);if(key===shapeKey)return;shapeKey=key;
 for(const child of [...outline.children]){child.geometry.dispose();outline.remove(child);}
 if(plant(id)||isWater(id)||isDoor(id)){const b=parts[0];for(let axis=0;axis<3;axis++){const other=[0,1,2].filter(i=>i!==axis);for(let a=0;a<2;a++)for(let c=0;c<2;c++){const size=[.014,.014,.014],pos=[0,0,0];size[axis]=b[axis+3]-b[axis]+.008;pos[axis]=(b[axis]+b[axis+3])/2-.5;pos[other[0]]=b[other[0]+a*3]-.5;pos[other[1]]=b[other[1]+c*3]-.5;const edge=new THREE.Mesh(new THREE.BoxGeometry(...size),edgeMaterial);edge.position.set(...pos);edge.renderOrder=2;outline.add(edge);}}if(isDoor(id)){crack.geometry.dispose();crack.geometry=new THREE.BoxGeometry(b[3]-b[0]+.008,b[4]-b[1]+.008,b[5]-b[2]+.008);crack.geometry.translate((b[0]+b[3])/2-.5,(b[1]+b[4])/2-.5,(b[2]+b[5])/2-.5);}crack.visible=false;return;}
 const occupied=(x,y,z)=>parts.some(b=>x>=b[0]&&x<b[3]&&y>=b[1]&&y<b[4]&&z>=b[2]&&z<b[5]);
 const positions=[],normals=[],uvs=[],indices=[],edges=new Map();
 const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 const vertices=[[[1,0,1],[1,0,0],[1,1,0],[1,1,1]],[[0,0,0],[0,0,1],[0,1,1],[0,1,0]],[[0,1,1],[1,1,1],[1,1,0],[0,1,0]],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]],[[1,0,0],[0,0,0],[0,1,0],[1,1,0]]];
 for(let x=0;x<2;x++)for(let y=0;y<2;y++)for(let z=0;z<2;z++){
 if(!occupied((x+.5)/2,(y+.5)/2,(z+.5)/2))continue;
 for(let d=0;d<6;d++){
 const n=dirs[d];if(occupied((x+.5+n[0])/2,(y+.5+n[1])/2,(z+.5+n[2])/2))continue;
 const vs=vertices[d].map(v=>[(x+v[0])/2,(y+v[1])/2,(z+v[2])/2]),base=positions.length/3;
 for(const v of vs){positions.push(...v.map((q,j)=>q-.5+n[j]*.004));normals.push(...n);uvs.push(...(d===0?[1-v[2],v[1]]:d===1?[v[2],v[1]]:d===2?[v[0],1-v[2]]:d===3?[v[0],v[2]]:d===4?[v[0],v[1]]:[1-v[0],v[1]]));}
 indices.push(base,base+1,base+2,base,base+2,base+3);
 for(let i=0;i<4;i++){const a=vs[i],b=vs[(i+1)%4],k=[a.join(","),b.join(",")].sort().join("|");if(!edges.has(k))edges.set(k,{a,b,faces:[]});edges.get(k).faces.push(d);}
 }}
 for(const {a,b,faces} of edges.values()){
 if(faces.length===2&&faces[0]===faces[1])continue;
 const start=new THREE.Vector3(...a).addScalar(-.5),end=new THREE.Vector3(...b).addScalar(-.5),delta=end.clone().sub(start);
 const edge=new THREE.Mesh(new THREE.BoxGeometry(.014,delta.length()+.008,.014),edgeMaterial);edge.position.copy(start).add(end).multiplyScalar(.5);edge.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());edge.renderOrder=2;outline.add(edge);
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));geo.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));geo.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));geo.setIndex(indices);crack.geometry.dispose();crack.geometry=geo;
 }
 function pick(){camera.updateMatrixWorld(true);camera.getWorldDirection(dir);const hit=raycast(camera.position,dir,(x,y,z)=>{const id=blockAt(x,y,z);return isWater(id)&&!(creative&&slots[selectedSlot]?.id===WATER&&id===WATER)?0:id;});if(hit){target={p:new THREE.Vector3(hit.p.x,hit.p.y,hit.p.z),n:new THREE.Vector3(hit.n.x,hit.n.y,hit.n.z),point:hit.point};updateTargetShape(target.p);outline.position.copy(target.p).addScalar(.5);outline.visible=true;}else{target=null;outline.visible=false;}}
 const debris=[];const debrisGeometry=new THREE.BoxGeometry(.085,.085,.085);
 function burst(p,id){if(window.craftSettings?.particles===false)return;for(let i=0;i<28;i++){const kind=materialFor(id,i%3===0?1:0);const tex=mats[kind].map;const c=tex.image.getContext("2d");const x=Math.floor(Math.random()*16),y=Math.floor(Math.random()*16);const rgba=c.getImageData(x,y,1,1).data;const material=new THREE.MeshLambertMaterial({color:new THREE.Color().setRGB(rgba[0]/255,rgba[1]/255,rgba[2]/255,THREE.SRGBColorSpace)});const mesh=new THREE.Mesh(debrisGeometry,material);mesh.position.set(p.x+.15+Math.random()*.7,p.y+.15+Math.random()*.7,p.z+.15+Math.random()*.7);mesh.scale.setScalar(.6+Math.random()*.9);scene.add(mesh);debris.push({mesh,v:new THREE.Vector3((Math.random()-.5)*3.8,1+Math.random()*3,(Math.random()-.5)*3.8),spin:new THREE.Vector3(Math.random()*9,Math.random()*9,Math.random()*9),age:0,life:.45+Math.random()*.35});}while(debris.length>224){const d=debris.shift();scene.remove(d.mesh);d.mesh.material.dispose();}}
 function updateDebris(dt){for(let i=debris.length-1;i>=0;i--){const d=debris[i];d.age+=dt;d.v.y-=12*dt;d.mesh.position.addScaledVector(d.v,dt);d.mesh.rotation.x+=d.spin.x*dt;d.mesh.rotation.y+=d.spin.y*dt;const p=d.mesh.position;const y=Math.floor(p.y-.045);if(solid(Math.floor(p.x),y,Math.floor(p.z))&&d.v.y<0){p.y=y+1.045;d.v.y*=-.2;d.v.x*=.6;d.v.z*=.6;}if(d.age>d.life*.65)d.mesh.scale.multiplyScalar(Math.exp(-dt*8));if(d.age>=d.life){scene.remove(d.mesh);d.mesh.material.dispose();debris.splice(i,1);}}}
 const hotbar=document.getElementById("game-hotbar"),hotbarName=document.getElementById("hotbar-name");
 const creative=config.mode==="Creative",savedSlots=config.player?.hotbar;
 const survivalHUD=creative?null:createSurvivalHUD(hotbar,config.player);
 const slots=Array.from({length:9},(_,i)=>{const s=savedSlots?.[i];if(s&&materialIds.has(s.id)&&Number.isInteger(s.count)&&s.count>0)return {id:s.id,count:Math.min(64,s.count)};return !Array.isArray(savedSlots)&&creative&&BLOCKS[i]?{id:BLOCKS[i].numericId,count:64}:null;});
 const storage=Array.from({length:27},(_,i)=>{const s=config.player?.inventory?.[i];return s&&materialIds.has(s.id)&&Number.isInteger(s.count)&&s.count>0?{id:s.id,count:Math.min(64,s.count)}:null;});
 let selectedSlot=Math.max(0,Math.min(8,Number.isInteger(config.player?.selectedSlot)?config.player.selectedSlot:0));
 const blockInfo=id=>BLOCKS.find(b=>b.numericId===itemId(id));
 const iconCache=new Map();
 function cubeMaterials(id){const m=materialIds.get(id);if(id===DOOR)return [mats[m.edge],mats[m.edge],mats[m.edge],mats[m.edge],mats[m.item],mats[m.item]];return [mats[m.side],mats[m.side],mats[m.top],mats[m.bottom],mats[m.side],mats[m.side]];}
 function blockIcon(id){if(iconCache.has(id))return iconCache.get(id);if(plant(id)||id===DOOR){const img=document.createElement('img');img.src=(id===DOOR?blockInfo(id).textures.item:blockInfo(id).textures.all).href;if(id===DOOR){img.style.objectFit="contain";img.style.position="absolute";img.style.inset="11%";img.style.width="78%";img.style.height="78%";}img.className='hotbar-cube';img.style.imageRendering='pixelated';iconCache.set(id,img);return img;}const b=blockInfo(id),side=(b.textures.side||b.textures.all).href,top=(b.textures.top||b.textures.all).href;const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 48 46");if(partial(id)){const project=(x,y,z)=>[24+22*(x-z),23+11*(x+z)-22*y];const face=(points,color)=>{const el=document.createElementNS(svg.namespaceURI,"polygon");el.setAttribute("points",points.map(p=>project(...p).join(",")).join(" "));el.setAttribute("fill",color);el.setAttribute("stroke","#795632");el.setAttribute("stroke-width",".7");svg.append(el);};for(const b of boxes(id===9?11:id)){const [x,y,z,X,Y,Z]=b;face([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],"#d0aa70");face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],"#a77d45");face([[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]],"#b99056");}svg.classList.add("hotbar-cube");iconCache.set(id,svg);return svg;}const faces=[[top,"matrix(1.375 .6875 -1.375 .6875 24 1)",1],[side,"matrix(1.375 .6875 0 1.375 2 12)",.78],[side,"matrix(1.375 -.6875 0 1.375 24 23)",.94]];for(const [url,transform,brightness] of faces){const img=document.createElementNS(svg.namespaceURI,"image");img.setAttribute("href",url);img.setAttribute("width","16");img.setAttribute("height","16");img.setAttribute("transform",transform);img.style.filter="brightness("+brightness+")";img.style.imageRendering="pixelated";svg.append(img);}svg.classList.add("hotbar-cube");iconCache.set(id,svg);return svg;}
 function throwStack(id,count){const dir=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const pos=camera.position.clone().addScaledVector(dir,.55);pos.y-=.45;spawnDrop(pos,id,dir.multiplyScalar(2.1).add(new THREE.Vector3(0,1.2,0)),1.25,count);}
 function dropSelected(){const s=slots[selectedSlot];if(!s)return;const dir=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const pos=camera.position.clone().addScaledVector(dir,.55);pos.y-=.45;spawnDrop(pos,s.id,dir.multiplyScalar(2.1).add(new THREE.Vector3(0,1.2,0)),1.25);if(--s.count===0)slots[selectedSlot]=null;renderHotbar();hand.swing(.22);}
 function renderHotbar(){hotbar.replaceChildren();slots.forEach((s,i)=>{const cell=document.createElement("div");cell.className="hotbar-slot"+(i===selectedSlot?" selected":"");const num=document.createElement("small");num.textContent=i+1;cell.append(num);if(s){cell.append(blockIcon(s.id).cloneNode(true));if(!creative||s.count>1){const count=document.createElement("span");count.textContent=s.count;cell.append(count);}}hotbar.append(cell);});hotbarName.textContent=slots[selectedSlot]?blockInfo(slots[selectedSlot].id).name:"";}
 function selectSlot(i){selectedSlot=(i+9)%9;renderHotbar();}
 function wheel(e){if(document.pointerLockElement!==canvas||!e.deltaY)return;e.preventDefault();selectSlot(selectedSlot+(e.deltaY>0?1:-1));}
 function collect(id,count=1){let remaining=count;for(const dest of [slots,storage])for(const s of dest){if(s?.id===id&&s.count<64){const n=Math.min(64-s.count,remaining);s.count+=n;remaining-=n;}}for(const dest of [slots,storage])for(let i=0;i<dest.length&&remaining;i++){if(!dest[i]){const n=Math.min(64,remaining);dest[i]={id,count:n};remaining-=n;}}if(remaining!==count){renderHotbar();inventory.refresh();}return count-remaining;}
 renderHotbar();
 function edit(place){
  if(!target)return;const p=target.p.clone();if(place)p.add(target.n);
  const {x,y,z}=p;if(!chunkAt(x,z)||y<1||y>=HEIGHT)return;
  if(place){
   const s=slots[selectedSlot],existing=blockAt(x,y,z);
   if(!s||!target.n.lengthSq()||(existing&&!plant(existing)&&!isWater(existing))||(!creative&&s.id===WATER))return;
   let placed=false;
   if(s.id===DOOR){
    const changes=planDoorPlace({get:blockAt,x,y,z,yaw,maxY:HEIGHT,
     replaceable:id=>id===0||plant(id)||isWater(id),
     supported:id=>!!id&&!plant(id)&&!isWater(id)&&!partial(id)&&id!==5,
     blocked:doorBlocked});
    placed=applyDoorChanges(changes);
   }else{
    if(s.id!==WATER&&intersectsPlayer(camera.position,x,y,z))return;
    if(plant(s.id)&&((blockAt(x,y-1,z)!==1&&blockAt(x,y-1,z)!==2)||plant(existing)||plant(blockAt(target.p.x,target.p.y,target.p.z))))return;
    placed=setBlock(x,y,z,s.id===9?stairDirection(yaw)+(target.n.y<0||(target.n.y===0&&target.point&&target.point.y-target.p.y>.5)?4:0):s.id);
   }
   if(placed){hand.swing();character.swing();if(!creative){if(--s.count===0)slots[selectedSlot]=null;renderHotbar();}}
  }else{
   const id=blockAt(x,y,z);if(!id)return;
   if(isDoor(id)){
    const changes=planDoorRemove({get:blockAt,x,y,z});
    if(applyDoorChanges(changes)){burst(p,id);if(!creative)spawnDrop(new THREE.Vector3(x,changes[0][1],z),DOOR);}
    return;
   }
   // Removing the supporting block also removes both halves and yields only one door.
   const above=blockAt(x,y+1,z);
   const doorChanges=isDoor(above)&&!doorUpper(above)?planDoorRemove({get:blockAt,x,y:y+1,z}):null;
   const removed=doorChanges?applyDoorChanges([[x,y,z,0],...doorChanges]):setBlock(x,y,z,0);
   if(removed){
    if(doorChanges&&!creative)spawnDrop(new THREE.Vector3(x,y+1,z),DOOR);
    if(!isWater(id))burst(p,id);if(!creative&&id!==5&&!plant(id)&&!isWater(id))spawnDrop(p,itemId(id));
    if(id===4||id===5)leafDecay.changed(x,y,z);
   }
  }
 }
 const leafDecay=createLeafDecay({blockAt,loaded:(x,z)=>!!chunkAt(x,z),remove:(x,y,z)=>{if(setBlock(x,y,z,0))burst(new THREE.Vector3(x,y,z),5);}});
 function mouseDown(e){if(document.pointerLockElement!==canvas)return;if(e.button===0){held=true;breaking=0;pick();if(creative||(target&&plant(blockAt(target.p.x,target.p.y,target.p.z)))){edit(false);hand.swing();}}if(e.button===2){pick();if(target&&!keys.has("ShiftLeft")&&isDoor(blockAt(target.p.x,target.p.y,target.p.z))){const {x,y,z}=target.p;if(applyDoorChanges(planDoorToggle({get:blockAt,x,y,z,blocked:doorBlocked}))){hand.swing();character.swing();pick();}return;}if(target&&blockAt(target.p.x,target.p.y,target.p.z)===7&&!keys.has("ShiftLeft")){inventory.open(true);return;}if(slots[selectedSlot])edit(true);}}
 function mouseUp(e){if(e.button===0){held=false;breaking=0;crack.visible=false;}}
 function context(e){e.preventDefault();}
 const drawCrack=createBlockCracks(ctx,crackTex);
 const character=createCharacter({THREE,scene,camera,cubeMaterials,solid,EYE});
 const playerPreview=createPlayerPreview({THREE,character});
 const inventory=createInventory({canvas,slots,storage,blockIcon,blockInfo,blocks:BLOCKS,creative,playerPreview,onChange:renderHotbar,onDrop:throwStack,onResume:()=>{try{Promise.resolve(lock()).catch(()=>{});}catch{}}});

 const keys=new Set();let flying=false,lastSpace=-Infinity,lastForward=-Infinity,doubleSprint=false;const flightVelocity=new THREE.Vector3();
 const hand=createFirstPersonArm({THREE,renderer,camera,cubeMaterials,keys});
 const itemDrops=createItemDrops({THREE,scene,camera,cubeMaterials,chunkAt,solid,collect,EYE});const {spawnDrop,updateDrops}=itemDrops;let lastRender=0;let yaw=0,pitch=0,vy=0,grounded=false,active=false,raf=0,last=0;
 function safeSpawn(){let y=HEIGHT;while(y>0&&!blockAt(Math.floor(spawnX),y-1,Math.floor(spawnZ)))y--;camera.position.set(spawnX,y+EYE,spawnZ);while(collides(camera.position,solid)&&camera.position.y<HEIGHT+EYE+2)camera.position.y+=1;}
 safeSpawn();if(validPosition){camera.position.fromArray(savedPosition);if(camera.position.y<1||camera.position.y>HEIGHT+100||collides(camera.position,solid))safeSpawn();yaw=Number(config.player.yaw)||0;pitch=Number(config.player.pitch)||0;}
 camera.rotation.set(pitch,yaw,0);camera.updateMatrixWorld(true);
 let underwater=false;
 function updateWaterView(force=false){const under=swimming.head(camera.position);if(!force&&under===underwater)return;underwater=under;const far=distance*SIZE;scene.background.set(under?0x285e78:0x89b8e8);scene.fog=under?new THREE.Fog(0x285e78,.3,13):window.craftSettings?.fog===false?null:new THREE.Fog(0x89b8e8,far*.84,far*1.04);}
 function resize(){distance=renderDistance(window.craftSettings?.renderDistance);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)*(window.craftSettings?.resolution??100)/100);updateWaterView(true);camera.far=(distance+3)*SIZE*1.5;const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 function down(e){if(!active)return;if(inventory.isOpen()){if((e.code==="KeyE"||e.code==="Escape")&&!e.repeat){e.preventDefault();inventory.close();}return;}if(document.pointerLockElement!==canvas)return;if(e.code==="KeyE"&&!e.repeat){e.preventDefault();inventory.open();return;}if(e.code==="KeyW"&&!e.repeat){const now=performance.now();doubleSprint=now-lastForward<300;lastForward=now;}if(creative&&e.code==="Space"&&!e.repeat&&(flying||!swimming.body(camera.position))){const now=performance.now();if(now-lastSpace<300){flying=!flying;flightVelocity.set(0,0,0);vy=0;grounded=false;lastSpace=-Infinity;}else lastSpace=now;}if(e.code==="Digit0"||e.code==="Numpad0"){e.preventDefault();if(!e.repeat)character.cycle();return;}if(e.code==="KeyQ"){e.preventDefault();if(!e.repeat)dropSelected();return;}if(/^Digit[1-9]$/.test(e.code)){e.preventDefault();selectSlot(Number(e.code.slice(-1))-1);return;}if(e.code==="KeyF"){e.preventDefault();if(e.repeat)return;const p=camera.position,x=Math.floor(p.x),z=Math.floor(p.z);if(!chunkAt(x,z))return;let y=HEIGHT-1;while(y>0&&![1,2,3].includes(blockAt(x,y,z))&&!isWater(blockAt(x,y,z)))y--;p.set(x+.5,y+1+EYE+.001,z+.5);while(collides(p,solid)&&p.y<HEIGHT+EYE+2)p.y+=1;vy=0;grounded=false;fallTracker.reset();return;}if(["KeyW","KeyA","KeyS","KeyD","Space","ShiftLeft","AltLeft"].includes(e.code)){e.preventDefault();keys.add(e.code);}}
 function up(e){keys.delete(e.code);if(e.code==='KeyW')doubleSprint=false;}
 function look(e){if(document.pointerLockElement!==canvas)return;const sensitivity=(window.craftSettings?.sensitivity??100)/100;yaw-=e.movementX*.002*sensitivity;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.002*sensitivity*(window.craftSettings?.invertY?-1:1),-1.55,1.55);camera.rotation.set(pitch,yaw,0);}
 function lock(){if(document.pointerLockElement!==canvas)return canvas.requestPointerLock();}
 function clear(){keys.clear();doubleSprint=false;lastForward=-Infinity;held=false;breaking=0;crack.visible=false;}
 const fpsLabel=document.getElementById("game-fps"),coordsLabel=document.getElementById("game-coords");
 let hudFrames=0,hudStart=0,hudLast=0,measuredFPS=null;
 function updateHUD(now){
  const prefs=window.craftSettings||{};
  fpsLabel.hidden=!prefs.showFPS;coordsLabel.hidden=!prefs.showCoords;
  if(!hudStart)hudStart=now;
  const elapsed=now-hudStart;
  if(elapsed>=500){measuredFPS=Math.round(hudFrames*1000/elapsed);hudFrames=0;hudStart=now;}
  if(now-hudLast<100)return;hudLast=now;
  if(prefs.showFPS)fpsLabel.textContent="FPS: "+(measuredFPS??"—");
  if(prefs.showCoords){const p=camera.position;coordsLabel.textContent="XYZ: "+Math.floor(p.x)+" / "+Math.floor(p.y-EYE)+" / "+Math.floor(p.z);}
 }
 let frameTimer=0;
 function scheduleFrame(){
  if(!active)return;
  if(window.craftSettings?.vsync===false&&!document.hidden){
   const limit=window.craftSettings?.fps??60;
   const wait=limit>=240?0:Math.max(0,1000/limit-(performance.now()-lastRender));
   frameTimer=setTimeout(()=>frame(performance.now()),wait);
  }else raf=requestAnimationFrame(frame);
 }
 const headBob=createHeadBob(THREE);
 const damageFlash=document.createElement("div");
 damageFlash.className="fall-damage-flash";
 if(!creative)canvas.parentElement.append(damageFlash);
 let damageAnimation;
 function applySurvivalDamage(amount){
  if(creative||!survivalHUD)return;
  const hp=Math.max(0,survivalHUD.snapshot().health-amount);
  survivalHUD.setHealth(hp);
  damageAnimation?.cancel();
  damageAnimation=damageFlash.animate([{opacity:.32},{opacity:0}],{duration:380,easing:"ease-out"});
  if(hp===0){
   // Respawn on the current loaded surface until the death screen is implemented.
   const x=Math.floor(camera.position.x),z=Math.floor(camera.position.z);
   let y=HEIGHT;
   while(y>0&&!blockAt(x,y-1,z))y--;
   camera.position.set(x+.5,y+EYE+.01,z+.5);
   while(collides(camera.position,solid)&&camera.position.y<HEIGHT+EYE+2)camera.position.y+=1;
   vy=0;grounded=false;
   fallTracker.reset();
   survivalHUD.setHealth(20);survivalHUD.setHunger(20);hungerSystem?.reset();swimming.reset();
  }
 }
 const fallTracker=createFallDamage(applySurvivalDamage);
 const hungerSystem=creative?null:createHunger({hud:survivalHUD,damage:applySurvivalDamage,player:config.player});
 const swimming=createSwimming({get:blockAt,eye:EYE,player:config.player,creative,damage:applySurvivalDamage,hotbar});
 function frame(now){
  if(!active)return;
  const dt=Math.min(.035,(now-last)/1000||0);last=now;
  if(document.pointerLockElement===canvas){
   const p=camera.position,x=(keys.has("KeyD")?1:0)-(keys.has("KeyA")?1:0),z=(keys.has("KeyS")?1:0)-(keys.has("KeyW")?1:0),len=Math.hypot(x,z)||1;
   const wet=swimming.body(p);
   const sprint=((doubleSprint||keys.has("AltLeft"))||(!flying&&!wet&&keys.has("ShiftLeft")))&&keys.has("KeyW")&&(creative||hungerSystem.canSprint()),speed=flying?(sprint?15:8):wet?(sprint?3.5:2.4):(sprint?6.2:4.3);
   const baseFov=window.craftSettings?.fov??75,fov=baseFov+(sprint&&window.craftSettings?.sprintFov!==false?5:0);
   camera.fov=THREE.MathUtils.lerp(camera.fov,fov,1-Math.exp(-dt*12));camera.updateProjectionMatrix();
   const dx=(x*Math.cos(yaw)+z*Math.sin(yaw))/len*speed,dz=(-x*Math.sin(yaw)+z*Math.cos(yaw))/len*speed;
   if(flying){
    fallTracker.reset();
    vy=0;grounded=false;
    const vertical=(keys.has("Space")?1:0)-(keys.has("ShiftLeft")?1:0);
    const blend=1-Math.exp(-dt*(x||z?8:5.5)),verticalBlend=1-Math.exp(-dt*(vertical?10:7));
    flightVelocity.x=THREE.MathUtils.lerp(flightVelocity.x,dx,blend);
    flightVelocity.z=THREE.MathUtils.lerp(flightVelocity.z,dz,blend);
    flightVelocity.y=THREE.MathUtils.lerp(flightVelocity.y,vertical*(sprint?10:6),verticalBlend);
    for(const axis of ["y","x","z"]){if(Math.abs(flightVelocity[axis])<.025)flightVelocity[axis]=0;if(moveAxis(p,axis,flightVelocity[axis]*dt,solid))flightVelocity[axis]=0;}
   }else if(wet){
    fallTracker.reset();grounded=false;
    const current=swimming.current(p),vertical=keys.has("Space")?3.3:keys.has("ShiftLeft")?-2.8:swimming.head(p)?.65:-.35;
    vy=THREE.MathUtils.lerp(vy,vertical+current.y,1-Math.exp(-dt*8));
    if(moveAxis(p,"y",vy*dt,solid))vy=0;
    for(const [axis,delta] of [["x",(dx+current.x)*dt],["z",(dz+current.z)*dt]]){
     const start=p[axis],height=p.y;
     if(moveAxis(p,axis,delta,solid)&&keys.has("Space")&&!swimming.head(p)&&Math.abs(delta)>1e-6){
      const stopped=p[axis];p[axis]=start;
      if(!moveAxis(p,"y",1.05,solid)&&!moveAxis(p,axis,delta,solid)){vy=3.8;}
      else{p[axis]=stopped;p.y=height;}
     }
    }
    hungerSystem?.update(dt,{sprinting:false,distance:0});
   }else{
    if(grounded&&keys.has("Space")){vy=8.9;grounded=false;}
    const beforeY=p.y;
    vy-=30*dt;const verticalHit=moveAxis(p,"y",vy*dt,solid);grounded=verticalHit&&vy<0;if(verticalHit)vy=0;
    if(!creative)fallTracker.update(beforeY,p.y,grounded);
    const oldX=p.x,oldZ=p.z;
    for(const [axis,delta] of [["x",dx*dt],["z",dz*dt]]){
 const start=p[axis],height=p.y;
 if(moveAxis(p,axis,delta,solid)&&grounded&&Math.abs(delta)>1e-6){
 const stopped=p[axis];p[axis]=start;
 if(!moveAxis(p,"y",.501,solid)&&!moveAxis(p,axis,delta,solid)){moveAxis(p,"y",-.501,solid);stepVisual+=height-p.y;}
 else{p[axis]=stopped;p.y=height;}
 }
 }
    hungerSystem?.update(dt,{sprinting:sprint,distance:Math.hypot(p.x-oldX,p.z-oldZ)});
   }
   swimming.update(dt,p);updateWater(dt);
   pick();const id=target?target.p.toArray().join(","):"";if(id!==lastBlock){breaking=0;lastBlock=id;}
   if(held&&target&&creative){breaking+=dt;crack.visible=false;if(breaking>=.12){breaking=0;edit(false);}}else if(held&&target&&plant(blockAt(target.p.x,target.p.y,target.p.z))){breaking=0;crack.visible=false;edit(false);}else if(held&&target){breaking+=dt/((blockInfo(blockAt(target.p.x,target.p.y,target.p.z))?.breakSeconds??.75));crack.visible=true;crack.position.copy(outline.position);drawCrack(Math.min(1,breaking));if(breaking>=1){breaking=0;edit(false);}}else crack.visible=false;
   updateDebris(dt);updateDrops(dt);
  }
  updateWaterView();if(waterTexture)waterTexture.offset.set((now*.000035)%1,(now*.000021)%1);
  headBob.update(dt,document.pointerLockElement===canvas&&grounded&&!flying&&["KeyW","KeyA","KeyS","KeyD"].some(k=>keys.has(k)),(doubleSprint||keys.has("AltLeft"))||keys.has("ShiftLeft"));
  character.update(dt,{yaw,pitch,moving:document.pointerLockElement===canvas&&["KeyW","KeyA","KeyS","KeyD"].some(k=>keys.has(k)),sprint:(doubleSprint||keys.has("AltLeft")),flying,grounded,verticalSpeed:vy,mining:held,id:slots[selectedSlot]?.id||0});
  hand.updateHand(dt,{grounded,held,id:slots[selectedSlot]?.id||0});
  const prefs=window.craftSettings||{},limit=prefs.fps??60,interval=1000/Math.max(1,limit);
  if(limit>=240||now-lastRender>=interval-0.5){const viewCamera=character.isFirstPerson()?headBob.camera(camera):character.renderCamera(dt);stepVisual*=Math.exp(-dt*15);viewCamera.position.y+=stepVisual;renderer.render(scene,viewCamera);viewCamera.position.y-=stepVisual;if(character.isFirstPerson())hand.renderHand();lastRender=(limit>=240||!lastRender||now-lastRender>interval*2)?now:lastRender+interval;hudFrames++;}leafDecay.update(now);updateHUD(now);stream(now);scheduleFrame();
 }
 resize();renderer.compile(scene,camera);renderer.render(scene,camera);
 return {flush,applySettings(){resize();},snapshot(){return {generatorVersion,edits:[],player:{...survivalHUD?.snapshot(),...hungerSystem?.snapshot(),...swimming.snapshot(),position:camera.position.toArray(),yaw,pitch,hotbar:slots.map(s=>s?{...s}:null),inventory:storage.map(s=>s?{...s}:null),selectedSlot}};},resume(){return lock();},start(){active=true;resize();last=performance.now();window.addEventListener("resize",resize);window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",clear);document.addEventListener("mousemove",look);document.addEventListener("pointerlockchange",clear);canvas.addEventListener("click",lock);canvas.addEventListener("mousedown",mouseDown);window.addEventListener("mouseup",mouseUp);canvas.addEventListener("contextmenu",context);canvas.addEventListener("wheel",wheel,{passive:false});scheduleFrame();},dispose(){streamStopped=true;db.close();active=false;cancelAnimationFrame(raf);clearTimeout(frameTimer);if(document.pointerLockElement===canvas)document.exitPointerLock();window.removeEventListener("resize",resize);window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",clear);document.removeEventListener("mousemove",look);document.removeEventListener("pointerlockchange",clear);canvas.removeEventListener("click",lock);canvas.removeEventListener("mousedown",mouseDown);window.removeEventListener("mouseup",mouseUp);canvas.removeEventListener("contextmenu",context);canvas.removeEventListener("wheel",wheel);damageAnimation?.cancel();damageFlash.remove();swimming.dispose();survivalHUD?.dispose();inventory.dispose();itemDrops.dispose();hand.dispose();character.dispose();edgeMaterial.dispose();crack.material.dispose();crackTex.dispose();for(const d of debris){scene.remove(d.mesh);d.mesh.material.dispose();}debris.length=0;debrisGeometry.dispose();scene.traverse(o=>o.geometry?.dispose());for(const m of mats){m.map.dispose();m.dispose();}renderer.dispose();}};
 }catch(error){db?.close();renderer.dispose();throw error;}
}


