import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import {BLOCKS,blockCanvas} from "../Game/Blocks/registry.js?v=63";
import {SIZE,HEIGHT,GRASS,chunkCoord,local,index,key,renderDistance,createGenerator,meshChunk,EYE,collides,moveAxis,intersectsPlayer,raycast} from "./world.js?v=53";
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
 const mats=[],materialIds=new Map(),textureIds=new Map();
 for(const block of BLOCKS){
  const ids={};for(const face of ["top","side","bottom"]){
   const url=block.textures[face]||block.textures.all;
   if(!textureIds.has(url.href)){
    const tex=new THREE.CanvasTexture(await blockCanvas(url));tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.NearestMipmapNearestFilter;tex.colorSpace=THREE.SRGBColorSpace;
    textureIds.set(url.href,mats.length);mats.push(new THREE.MeshLambertMaterial({map:tex,alphaTest:block.cutout?.5:0,side:block.cutout?THREE.DoubleSide:THREE.FrontSide}));
   }ids[face]=textureIds.get(url.href);
  }materialIds.set(block.numericId,ids);
 }
 const materialFor=(id,dy)=>{const m=materialIds.get(id);if(!m)throw Error('Missing block material '+id);return m[dy>0?"top":dy<0?"bottom":"side"];};
 const terrain=new THREE.Group();scene.add(terrain);
 const chunks=new Map(),dirtyMeshes=new Set(),pending=new Set();
 let loading=false,streamStopped=false,storageError=null,streamError=null,distance=renderDistance(window.craftSettings?.renderDistance);
 function chunkAt(x,z){return chunks.get(key(chunkCoord(x),chunkCoord(z)));}
 function blockAt(x,y,z){if(y<0||y>=HEIGHT)return 0;return chunkAt(x,z)?.voxels[index(local(x),y,local(z))]||0;}
 function solid(x,y,z){return y<0||(!chunkAt(x,z))||!!blockAt(x,y,z);}
 function mark(cx,cz){for(const [dx,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const k=key(cx+dx,cz+dz);if(chunks.has(k))dirtyMeshes.add(k);}}
 function removeMesh(c){if(c.mesh){terrain.remove(c.mesh);c.mesh.geometry.dispose();c.mesh=null;}}
 function rebuild(c){
  const groups=meshChunk(c.voxels,(x,y,z)=>blockAt(c.cx*SIZE+x,y,c.cz*SIZE+z),materialFor);
  const p=[],n=[],uv=[],indices=[],g=new THREE.BufferGeometry();
  for(const [mat,data] of groups){const start=p.length/3,offset=indices.length;for(const value of data.p)p.push(value);for(const value of data.n)n.push(value);for(const value of data.uv)uv.push(value);for(const i of data.i)indices.push(i+start);g.addGroup(offset,data.i.length,mat);}
  removeMesh(c);
  if(indices.length){g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(n,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();c.mesh=new THREE.Mesh(g,mats);c.mesh.position.set(c.cx*SIZE,0,c.cz*SIZE);terrain.add(c.mesh);}else g.dispose();
 }
 async function load(cx,cz){
  const k=key(cx,cz);if(chunks.has(k)||streamStopped)return;
  const edits=await readChunk(db,config.id,k);if(streamStopped||chunks.has(k))return;
  const base=generator.generate(cx,cz),voxels=base.slice();
  for(const [i,id] of edits)if(Number.isInteger(i)&&i>=0&&i<voxels.length&&(id===0||materialIds.has(id)))voxels[i]=id;
  chunks.set(k,{cx,cz,base,voxels,edits,revision:0,saved:0,mesh:null});mark(cx,cz);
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
 function setBlock(x,y,z,id){
  const c=chunkAt(x,z);if(!c||y<0||y>=HEIGHT)return false;
  const i=index(local(x),y,local(z));if(c.voxels[i]===id)return false;
  c.voxels[i]=id;if(c.base[i]===id)c.edits.delete(i);else c.edits.set(i,id);
  c.revision++;saveChunk(c);
  const lx=local(x),lz=local(z);
  for(const [dx,dz] of [[lx===0?-1:0,0],[lx===SIZE-1?1:0,0],[0,lz===0?-1:0],[0,lz===SIZE-1?1:0]])if(dx||dz){const k=key(c.cx+dx,c.cz+dz);if(chunks.has(k))dirtyMeshes.add(k);}
  // Immediate rebuild for the edited chunk; adjacent boundary meshes follow.
  rebuild(c);dirtyMeshes.delete(key(c.cx,c.cz));return true;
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
 const outline=new THREE.Group();const edgeMaterial=new THREE.MeshBasicMaterial({color:0x101010,transparent:true,opacity:.9,depthWrite:false});const edgeGeometry=new THREE.BoxGeometry(1.012,.014,.014);for(let axis=0;axis<3;axis++){for(const a of [-.503,.503])for(const b of [-.503,.503]){const edge=new THREE.Mesh(edgeGeometry,edgeMaterial);if(axis===0)edge.position.set(0,a,b);if(axis===1){edge.rotation.z=Math.PI/2;edge.position.set(a,0,b);}if(axis===2){edge.rotation.y=Math.PI/2;edge.position.set(a,b,0);}edge.renderOrder=2;outline.add(edge);}}scene.add(outline);outline.visible=false;
 const crackCanvas=document.createElement("canvas");crackCanvas.width=crackCanvas.height=16;const ctx=crackCanvas.getContext("2d");const crackTex=new THREE.CanvasTexture(crackCanvas);crackTex.magFilter=THREE.NearestFilter;crackTex.minFilter=THREE.NearestFilter;crackTex.generateMipmaps=false;const crack=new THREE.Mesh(new THREE.BoxGeometry(1.008,1.008,1.008),new THREE.MeshBasicMaterial({map:crackTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));scene.add(crack);crack.visible=false;
 let target=null,held=false,breaking=0,lastBlock="";
 const dir=new THREE.Vector3();
 function pick(){camera.updateMatrixWorld(true);camera.getWorldDirection(dir);const hit=raycast(camera.position,dir,blockAt);if(hit){target={p:new THREE.Vector3(hit.p.x,hit.p.y,hit.p.z),n:new THREE.Vector3(hit.n.x,hit.n.y,hit.n.z)};outline.position.copy(target.p).addScalar(.5);outline.visible=true;}else{target=null;outline.visible=false;}}
 const debris=[];const debrisGeometry=new THREE.BoxGeometry(.085,.085,.085);
 function burst(p,id){if(window.craftSettings?.particles===false)return;for(let i=0;i<28;i++){const kind=materialFor(id,i%3===0?1:0);const tex=mats[kind].map;const c=tex.image.getContext("2d");const x=Math.floor(Math.random()*16),y=Math.floor(Math.random()*16);const rgba=c.getImageData(x,y,1,1).data;const material=new THREE.MeshLambertMaterial({color:new THREE.Color().setRGB(rgba[0]/255,rgba[1]/255,rgba[2]/255,THREE.SRGBColorSpace)});const mesh=new THREE.Mesh(debrisGeometry,material);mesh.position.set(p.x+.15+Math.random()*.7,p.y+.15+Math.random()*.7,p.z+.15+Math.random()*.7);mesh.scale.setScalar(.6+Math.random()*.9);scene.add(mesh);debris.push({mesh,v:new THREE.Vector3((Math.random()-.5)*3.8,1+Math.random()*3,(Math.random()-.5)*3.8),spin:new THREE.Vector3(Math.random()*9,Math.random()*9,Math.random()*9),age:0,life:.45+Math.random()*.35});}while(debris.length>224){const d=debris.shift();scene.remove(d.mesh);d.mesh.material.dispose();}}
 function updateDebris(dt){for(let i=debris.length-1;i>=0;i--){const d=debris[i];d.age+=dt;d.v.y-=12*dt;d.mesh.position.addScaledVector(d.v,dt);d.mesh.rotation.x+=d.spin.x*dt;d.mesh.rotation.y+=d.spin.y*dt;const p=d.mesh.position;const y=Math.floor(p.y-.045);if(blockAt(Math.floor(p.x),y,Math.floor(p.z))&&d.v.y<0){p.y=y+1.045;d.v.y*=-.2;d.v.x*=.6;d.v.z*=.6;}if(d.age>d.life*.65)d.mesh.scale.multiplyScalar(Math.exp(-dt*8));if(d.age>=d.life){scene.remove(d.mesh);d.mesh.material.dispose();debris.splice(i,1);}}}
 const hotbar=document.getElementById("game-hotbar"),hotbarName=document.getElementById("hotbar-name");
 const creative=config.mode==="Creative",savedSlots=config.player?.hotbar;
 const slots=Array.from({length:9},(_,i)=>{const s=savedSlots?.[i];if(s&&materialIds.has(s.id)&&Number.isInteger(s.count)&&s.count>0)return {id:s.id,count:Math.min(64,s.count)};return creative&&BLOCKS[i]?{id:BLOCKS[i].numericId,count:64}:null;});
 let selectedSlot=Math.max(0,Math.min(8,Number.isInteger(config.player?.selectedSlot)?config.player.selectedSlot:0));
 const blockInfo=id=>BLOCKS.find(b=>b.numericId===id);
 const drops=[],dropGeometry=new THREE.BoxGeometry(.27,.27,.27),iconCache=new Map();
 function cubeMaterials(id){const m=materialIds.get(id);return [mats[m.side],mats[m.side],mats[m.top],mats[m.bottom],mats[m.side],mats[m.side]];}
 function blockIcon(id){if(iconCache.has(id))return iconCache.get(id);const b=blockInfo(id),side=(b.textures.side||b.textures.all).href,top=(b.textures.top||b.textures.all).href;const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 48 48");const faces=[[top,"matrix(1.25 .625 -1.25 .625 24 2)",1],[side,"matrix(1.25 .625 0 1.25 4 12)",.78],[side,"matrix(1.25 -.625 0 1.25 24 22)",.94]];for(const [url,transform,brightness] of faces){const img=document.createElementNS(svg.namespaceURI,"image");img.setAttribute("href",url);img.setAttribute("width","16");img.setAttribute("height","16");img.setAttribute("transform",transform);img.style.filter="brightness("+brightness+")";svg.append(img);}svg.classList.add("hotbar-cube");iconCache.set(id,svg);return svg;}
 function spawnDrop(p,id,velocity=null,delay=.45){const mesh=new THREE.Mesh(dropGeometry,cubeMaterials(id));const pos=velocity?p.clone():p.clone().addScalar(.5);mesh.position.copy(pos);scene.add(mesh);drops.push({id,mesh,pos,velocity:velocity||new THREE.Vector3(0,1.6,0),age:0,delay,rest:false,picking:false});}
 function updateDrops(dt){const p=camera.position;for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.age+=dt;
 if(d.picking){const dest=p.clone().add(new THREE.Vector3(0,-.55,0));d.mesh.position.lerp(dest,1-Math.exp(-dt*17));d.mesh.scale.multiplyScalar(Math.exp(-dt*5));d.pickTime+=dt;if(d.pickTime>.23){scene.remove(d.mesh);drops.splice(i,1);}continue;}
 const x=Math.floor(d.pos.x),z=Math.floor(d.pos.z);if(!chunkAt(x,z)){d.mesh.visible=false;continue;}d.mesh.visible=true;
 if(d.rest&&!solid(x,Math.floor(d.pos.y-.15),z))d.rest=false;
 if(!d.rest){d.velocity.y-=12*dt;for(const axis of ["x","z"]){const next=d.pos.clone();next[axis]+=d.velocity[axis]*dt;if(!solid(Math.floor(next.x),Math.floor(next.y),Math.floor(next.z)))d.pos[axis]=next[axis];else d.velocity[axis]=0;}const next=d.pos.y+d.velocity.y*dt;if(d.velocity.y<0&&solid(Math.floor(d.pos.x),Math.floor(next-.14),Math.floor(d.pos.z))){d.pos.y=Math.floor(next-.14)+1+.14;d.velocity.set(0,0,0);d.rest=true;}else d.pos.y=next;}
 d.mesh.position.copy(d.pos);if(d.rest)d.mesh.position.y+=.13+Math.sin(d.age*3)*.06;d.mesh.rotation.y+=dt*1.7;
 if(d.age>d.delay&&Math.hypot(p.x-d.pos.x,p.y-EYE+.65-d.pos.y,p.z-d.pos.z)<1.5&&collect(d.id)){d.picking=true;d.pickTime=0;}else if(d.age>300){scene.remove(d.mesh);drops.splice(i,1);}
 }}
 function dropSelected(){const s=slots[selectedSlot];if(!s)return;const dir=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const pos=camera.position.clone().addScaledVector(dir,.55);pos.y-=.45;spawnDrop(pos,s.id,dir.multiplyScalar(2.1).add(new THREE.Vector3(0,1.2,0)),1.25);if(!creative){if(--s.count===0)slots[selectedSlot]=null;renderHotbar();}swingTime=.22;}
 const handScene=new THREE.Scene(),handCamera=new THREE.PerspectiveCamera(55,1,.01,10),handRig=new THREE.Group();
 handScene.add(handRig,new THREE.HemisphereLight(0xffffff,0xaaa090,2.4));const handLight=new THREE.DirectionalLight(0xffffff,1.3);handLight.position.set(-2,4,3);handScene.add(handLight);
 const skinCanvas=document.createElement("canvas");skinCanvas.width=skinCanvas.height=16;const skinCtx=skinCanvas.getContext("2d");skinCtx.fillStyle="#b98465";skinCtx.fillRect(0,0,16,16);for(const [x,y,w,h,c] of [[1,1,3,4,"#c79575"],[9,2,4,3,"#aa7458"],[4,7,3,5,"#c18c6b"],[11,10,3,4,"#a87357"],[0,13,4,3,"#b17d60"]]){skinCtx.fillStyle=c;skinCtx.fillRect(x,y,w,h);}const skinTex=new THREE.CanvasTexture(skinCanvas);skinTex.magFilter=skinTex.minFilter=THREE.NearestFilter;skinTex.colorSpace=THREE.SRGBColorSpace;
 const armGeo=new THREE.BoxGeometry(.30,.88,.30),skinMat=new THREE.MeshLambertMaterial({map:skinTex}),sleeveMat=new THREE.MeshLambertMaterial({color:0x397d83});
 const armFaces=[0xc9c9c9,0xeeeeee,0xffffff,0x999999,0xffffff,0xb0b0b0].map(color=>new THREE.MeshLambertMaterial({map:skinTex,color}));const arm=new THREE.Mesh(armGeo,armFaces);arm.position.set(0,-.44,0);handRig.add(arm);const sleeve=new THREE.Mesh(new THREE.BoxGeometry(.305,.20,.305),sleeveMat);sleeve.position.set(0,-.79,0);handRig.add(sleeve);
 const heldGeo=new THREE.BoxGeometry(.46,.46,.46),heldMesh=new THREE.Mesh(heldGeo,cubeMaterials(1));heldMesh.position.set(-.025,.265,-.025);heldMesh.rotation.set(.04,.40,.04);handRig.add(heldMesh);
 let handReady=false;let flying=false,lastSpace=-Infinity;const flightVelocity=new THREE.Vector3();
 let swingTime=0,walkPhase=0,heldId=0,equipOffset=0,bobAmount=0;
 function updateHand(dt){const moving=keys.has("KeyW")||keys.has("KeyA")||keys.has("KeyS")||keys.has("KeyD");if(moving&&grounded)walkPhase+=dt*9;bobAmount=THREE.MathUtils.lerp(bobAmount,moving&&grounded?1:0,1-Math.exp(-dt*12));const bob=Math.sin(walkPhase)*.025*bobAmount;const idle=performance.now()*.0018;if(held&&swingTime<=0)swingTime=.3;swingTime=Math.max(0,swingTime-dt);const swing=Math.sin(Math.PI*Math.min(1,swingTime/.3));const id=slots[selectedSlot]?.id||0;if(id!==heldId){equipOffset=.22;if(id)heldMesh.material=cubeMaterials(id);heldId=id;}equipOffset*=Math.exp(-dt*13);heldMesh.visible=!!id;const edge=Math.max(.35,handCamera.aspect*.43);handRig.position.set(edge+bob-swing*.24+Math.sin(idle)*.006,-.26+Math.abs(bob)*.5-equipOffset+swing*.12,-1.15-swing*.20);handRig.rotation.set(-.52-swing*.85+Math.sin(idle)*.012,.18-swing*.30+Math.cos(idle)*.008,.34+swing*.25);if(id){handRig.position.y-=.14;handRig.position.x-=.10;}}
 function renderHand(){if(!handReady)return;handCamera.aspect=camera.aspect;handCamera.updateProjectionMatrix();renderer.autoClear=false;renderer.clearDepth();renderer.render(handScene,handCamera);renderer.autoClear=true;}
 function renderHotbar(){hotbar.replaceChildren();slots.forEach((s,i)=>{const cell=document.createElement("div");cell.className="hotbar-slot"+(i===selectedSlot?" selected":"");const num=document.createElement("small");num.textContent=i+1;cell.append(num);if(s){cell.append(blockIcon(s.id).cloneNode(true));if(!creative){const count=document.createElement("span");count.textContent=s.count;cell.append(count);}}hotbar.append(cell);});hotbarName.textContent=slots[selectedSlot]?blockInfo(slots[selectedSlot].id).name:"";}
 function selectSlot(i){selectedSlot=(i+9)%9;renderHotbar();}
 function wheel(e){if(document.pointerLockElement!==canvas||!e.deltaY)return;e.preventDefault();selectSlot(selectedSlot+(e.deltaY>0?1:-1));}
 function collect(id){let s=slots.find(s=>s&&s.id===id&&s.count<64);if(s)s.count++;else{const i=slots.indexOf(null);if(i<0)return false;slots[i]={id,count:1};}renderHotbar();return true;}
 renderHotbar();
 function edit(place){if(!target)return;const p=target.p.clone();if(place)p.add(target.n);const {x,y,z}=p;if(!chunkAt(x,z)||y<1||y>=HEIGHT)return;
  if(place){if(!target.n.lengthSq()||blockAt(x,y,z)||intersectsPlayer(camera.position,x,y,z))return;const s=slots[selectedSlot];if(!s)return;if(setBlock(x,y,z,s.id)){swingTime=.3;if(!creative){if(--s.count===0)slots[selectedSlot]=null;renderHotbar();}}}
  else{const id=blockAt(x,y,z);if(id&&setBlock(x,y,z,0)){burst(p,id);if(!creative)spawnDrop(p,id);}}
 }
 function mouseDown(e){if(document.pointerLockElement!==canvas)return;if(e.button===0){held=true;breaking=0;if(creative){pick();edit(false);swingTime=.3;}}if(e.button===2&&slots[selectedSlot]){pick();edit(true);}}
 function mouseUp(e){if(e.button===0){held=false;breaking=0;crack.visible=false;}}
 function context(e){e.preventDefault();}
 // Original 16px branching crack artwork, revealed in ten damage stages.
 const crackPaths=[
 [[7,8],[8,9]],
 [[8,9],[8,11],[7,12]],
 [[7,8],[6,7],[6,5]],
 [[8,9],[9,8],[11,8]],
 [[6,5],[7,4],[7,2]],
 [[6,7],[4,7],[3,8],[2,8]],
 [[9,8],[10,6],[10,4],[12,3]],
 [[8,11],[10,12],[12,12],[13,14]],
 [[4,7],[4,5],[2,4],[0,4]],
 [[7,12],[5,12],[4,14],[2,15]],
 [[10,6],[12,6],[13,5],[15,5]],
 [[7,4],[9,3],[10,1],[10,0]],
 [[10,12],[10,10],[12,9],[14,9],[15,10]],
 [[3,8],[3,10],[1,11],[0,13]],
 [[12,12],[14,11],[15,12]]
 ];
 let crackStage=-1;
 function drawCrack(t){
  const stage=Math.max(1,Math.min(10,Math.ceil(t*10)));if(stage===crackStage)return;crackStage=stage;
  ctx.clearRect(0,0,16,16);
  const pixels=new Set();
  for(const path of crackPaths.slice(0,Math.ceil(stage*crackPaths.length/10))){
   for(let i=1;i<path.length;i++){const [x,y]=path[i-1],[a,b]=path[i],steps=Math.max(Math.abs(a-x),Math.abs(b-y));for(let n=0;n<=steps;n++)pixels.add(Math.round(x+(a-x)*n/steps)+","+Math.round(y+(b-y)*n/steps));}
  }
  ctx.fillStyle="rgba(65,65,65,.65)";
  for(const p of pixels){const [x,y]=p.split(",").map(Number);if(y<15)ctx.fillRect(x,y+1,1,1);}
  ctx.fillStyle="rgba(0,0,0,1)";
  for(const p of pixels){const [x,y]=p.split(",").map(Number);ctx.fillRect(x,y,1,1);}
  crackTex.needsUpdate=true;
 }
 const keys=new Set();let lastRender=0;let yaw=0,pitch=0,vy=0,grounded=false,active=false,raf=0,last=0;
 function safeSpawn(){let y=HEIGHT;while(y>0&&!blockAt(Math.floor(spawnX),y-1,Math.floor(spawnZ)))y--;camera.position.set(spawnX,y+EYE,spawnZ);while(collides(camera.position,solid)&&camera.position.y<HEIGHT+EYE+2)camera.position.y+=1;}
 safeSpawn();if(validPosition){camera.position.fromArray(savedPosition);if(camera.position.y<1||camera.position.y>HEIGHT+100||collides(camera.position,solid))safeSpawn();yaw=Number(config.player.yaw)||0;pitch=Number(config.player.pitch)||0;}
 camera.rotation.set(pitch,yaw,0);camera.updateMatrixWorld(true);
 function resize(){distance=renderDistance(window.craftSettings?.renderDistance);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)*(window.craftSettings?.resolution??100)/100);const far=distance*SIZE;scene.fog=window.craftSettings?.fog===false?null:new THREE.Fog(0x89b8e8,far*.84,far*1.04);camera.far=(distance+3)*SIZE*1.5;const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 function down(e){if(!active||document.pointerLockElement!==canvas)return;if(creative&&e.code==="Space"&&!e.repeat){const now=performance.now();if(now-lastSpace<300){flying=!flying;flightVelocity.set(0,0,0);vy=0;grounded=false;lastSpace=-Infinity;}else lastSpace=now;}if(e.code==="KeyQ"){e.preventDefault();if(!e.repeat)dropSelected();return;}if(/^Digit[1-9]$/.test(e.code)){e.preventDefault();selectSlot(Number(e.code.slice(-1))-1);return;}if(e.code==="KeyF"){e.preventDefault();if(e.repeat)return;const p=camera.position,x=Math.floor(p.x),z=Math.floor(p.z);if(!chunkAt(x,z))return;let y=HEIGHT-1;while(y>0&&![1,2,3].includes(blockAt(x,y,z)))y--;p.set(x+.5,y+1+EYE+.001,z+.5);while(collides(p,solid)&&p.y<HEIGHT+EYE+2)p.y+=1;vy=0;grounded=false;return;}if(["KeyW","KeyA","KeyS","KeyD","Space","ShiftLeft","ControlLeft"].includes(e.code)){e.preventDefault();keys.add(e.code);}}
 function up(e){keys.delete(e.code);}
 function look(e){if(document.pointerLockElement!==canvas)return;const sensitivity=(window.craftSettings?.sensitivity??100)/100;yaw-=e.movementX*.002*sensitivity;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.002*sensitivity*(window.craftSettings?.invertY?-1:1),-1.55,1.55);camera.rotation.set(pitch,yaw,0);}
 function lock(){if(document.pointerLockElement!==canvas)return canvas.requestPointerLock();}
 function clear(){keys.clear();held=false;breaking=0;crack.visible=false;}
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
 function frame(now){
  if(!active)return;
  const dt=Math.min(.035,(now-last)/1000||0);last=now;
  if(document.pointerLockElement===canvas){
   const p=camera.position,x=(keys.has("KeyD")?1:0)-(keys.has("KeyA")?1:0),z=(keys.has("KeyS")?1:0)-(keys.has("KeyW")?1:0),len=Math.hypot(x,z)||1;
   const sprint=(keys.has("ControlLeft")||(!flying&&keys.has("ShiftLeft")))&&keys.has("KeyW"),speed=flying?(sprint?15:8):(sprint?6.2:4.3);
   const baseFov=window.craftSettings?.fov??75,fov=baseFov+(sprint&&window.craftSettings?.sprintFov!==false?5:0);
   camera.fov=THREE.MathUtils.lerp(camera.fov,fov,1-Math.exp(-dt*12));camera.updateProjectionMatrix();
   const dx=(x*Math.cos(yaw)+z*Math.sin(yaw))/len*speed,dz=(-x*Math.sin(yaw)+z*Math.cos(yaw))/len*speed;
   if(flying){
    vy=0;grounded=false;
    const vertical=(keys.has("Space")?1:0)-(keys.has("ShiftLeft")?1:0);
    const blend=1-Math.exp(-dt*(x||z?8:5.5)),verticalBlend=1-Math.exp(-dt*(vertical?10:7));
    flightVelocity.x=THREE.MathUtils.lerp(flightVelocity.x,dx,blend);
    flightVelocity.z=THREE.MathUtils.lerp(flightVelocity.z,dz,blend);
    flightVelocity.y=THREE.MathUtils.lerp(flightVelocity.y,vertical*(sprint?10:6),verticalBlend);
    for(const axis of ["y","x","z"]){if(Math.abs(flightVelocity[axis])<.025)flightVelocity[axis]=0;if(moveAxis(p,axis,flightVelocity[axis]*dt,solid))flightVelocity[axis]=0;}
   }else{
    if(grounded&&keys.has("Space")){vy=8.9;grounded=false;}
    vy-=30*dt;const verticalHit=moveAxis(p,"y",vy*dt,solid);grounded=verticalHit&&vy<0;if(verticalHit)vy=0;
    moveAxis(p,"x",dx*dt,solid);moveAxis(p,"z",dz*dt,solid);
   }
   pick();const id=target?target.p.toArray().join(","):"";if(id!==lastBlock){breaking=0;lastBlock=id;}
   if(held&&target&&creative){breaking+=dt;crack.visible=false;if(breaking>=.12){breaking=0;edit(false);}}else if(held&&target){breaking+=dt/((blockInfo(blockAt(target.p.x,target.p.y,target.p.z))?.breakSeconds??.75));crack.visible=true;crack.position.copy(outline.position);drawCrack(Math.min(1,breaking));if(breaking>=1){breaking=0;edit(false);}}else crack.visible=false;
   updateDebris(dt);updateDrops(dt);
  }
  handCamera.aspect=camera.aspect;updateHand(dt);handReady=true;
  const prefs=window.craftSettings||{},limit=prefs.fps??60,interval=1000/Math.max(1,limit);
  if(limit>=240||now-lastRender>=interval-0.5){renderer.render(scene,camera);renderHand();lastRender=(limit>=240||!lastRender||now-lastRender>interval*2)?now:lastRender+interval;hudFrames++;}updateHUD(now);stream(now);scheduleFrame();
 }
 resize();renderer.compile(scene,camera);renderer.render(scene,camera);
 return {flush,applySettings(){resize();},snapshot(){return {generatorVersion,edits:[],player:{position:camera.position.toArray(),yaw,pitch,hotbar:slots.map(s=>s?{...s}:null),selectedSlot}};},resume(){return lock();},start(){active=true;resize();last=performance.now();window.addEventListener("resize",resize);window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",clear);document.addEventListener("mousemove",look);document.addEventListener("pointerlockchange",clear);canvas.addEventListener("click",lock);canvas.addEventListener("mousedown",mouseDown);window.addEventListener("mouseup",mouseUp);canvas.addEventListener("contextmenu",context);canvas.addEventListener("wheel",wheel,{passive:false});scheduleFrame();},dispose(){streamStopped=true;db.close();active=false;cancelAnimationFrame(raf);clearTimeout(frameTimer);if(document.pointerLockElement===canvas)document.exitPointerLock();window.removeEventListener("resize",resize);window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",clear);document.removeEventListener("mousemove",look);document.removeEventListener("pointerlockchange",clear);canvas.removeEventListener("click",lock);canvas.removeEventListener("mousedown",mouseDown);window.removeEventListener("mouseup",mouseUp);canvas.removeEventListener("contextmenu",context);canvas.removeEventListener("wheel",wheel);for(const d of drops)scene.remove(d.mesh);drops.length=0;dropGeometry.dispose();armGeo.dispose();heldGeo.dispose();sleeve.geometry.dispose();skinTex.dispose();for(const m of armFaces)m.dispose();skinMat.dispose();sleeveMat.dispose();edgeMaterial.dispose();crack.material.dispose();crackTex.dispose();for(const d of debris){scene.remove(d.mesh);d.mesh.material.dispose();}debris.length=0;debrisGeometry.dispose();scene.traverse(o=>o.geometry?.dispose());for(const m of mats){m.map.dispose();m.dispose();}renderer.dispose();}};
 }catch(error){db?.close();renderer.dispose();throw error;}
}
