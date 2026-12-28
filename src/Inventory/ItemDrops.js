import {DOOR} from "../World/Door.js?v=120";
import {partial,boxes} from "../World/BlockShapes.js?v=120";
export function createItemDrops({THREE,scene,camera,cubeMaterials,chunkAt,solid,collect,EYE}){
 const drops=[],dropGeometry=new THREE.BoxGeometry(.27,.27,.27);
 const shapeGeometries=new Map();
 function geometryParts(id){if(!partial(id))return [dropGeometry];if(id===DOOR){if(!shapeGeometries.has(id))shapeGeometries.set(id,[new THREE.BoxGeometry(.20,.40,.0375)]);return shapeGeometries.get(id);}if(!shapeGeometries.has(id)){shapeGeometries.set(id,boxes(id).map(([x,y,z,X,Y,Z])=>{const g=new THREE.BoxGeometry((X-x)*.27,(Y-y)*.27,(Z-z)*.27);g.translate(((x+X)/2-.5)*.27,((y+Y)/2-.5)*.27,((z+Z)/2-.5)*.27);return g;}));}return shapeGeometries.get(id);}
 function visuals(d){const n=d.count===1?1:d.count<=16?2:d.count<=32?3:d.count<=48?4:5;d.mesh.clear();for(let i=0;i<n;i++){const m=new THREE.Group();for(const geometry of geometryParts(d.id))m.add(new THREE.Mesh(geometry,cubeMaterials(d.id)));m.position.set(i===0?0:Math.cos(i*2.4)*.085,i*.035,i===0?0:Math.sin(i*2.4)*.085);m.rotation.y=i*.32;d.mesh.add(m);}}
 function spawnDrop(p,id,velocity=null,delay=.45,count=1){const mesh=new THREE.Group();const pos=velocity?p.clone():p.clone().addScalar(.5);mesh.position.copy(pos);scene.add(mesh);const d={id,count,mesh,pos,velocity:velocity||new THREE.Vector3(0,1.6,0),age:0,delay,rest:false,picking:false};visuals(d);drops.push(d);}
 function updateDrops(dt){const p=camera.position;for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.age+=dt;
 if(d.picking){const dest=p.clone().add(new THREE.Vector3(0,-.55,0));d.mesh.position.lerp(dest,1-Math.exp(-dt*17));d.mesh.scale.multiplyScalar(Math.exp(-dt*5));d.pickTime+=dt;if(d.pickTime>.23){scene.remove(d.mesh);drops.splice(i,1);}continue;}
 const x=Math.floor(d.pos.x),z=Math.floor(d.pos.z);if(!chunkAt(x,z)){d.mesh.visible=false;continue;}d.mesh.visible=true;
 if(d.rest&&!solid(x,Math.floor(d.pos.y-.15),z))d.rest=false;
 if(!d.rest){d.velocity.y-=12*dt;for(const axis of ["x","z"]){const next=d.pos.clone();next[axis]+=d.velocity[axis]*dt;if(!solid(Math.floor(next.x),Math.floor(next.y),Math.floor(next.z)))d.pos[axis]=next[axis];else d.velocity[axis]=0;}const next=d.pos.y+d.velocity.y*dt;if(d.velocity.y<0&&solid(Math.floor(d.pos.x),Math.floor(next-.14),Math.floor(d.pos.z))){d.pos.y=Math.floor(next-.14)+1+.14;d.velocity.set(0,0,0);d.rest=true;}else d.pos.y=next;}
 d.mesh.position.copy(d.pos);if(d.rest)d.mesh.position.y+=.13+Math.sin(d.age*3)*.06;d.mesh.rotation.y+=dt*1.7;if(d.rest&&!d.picking&&d.age>d.delay&&d.count<64){for(let j=i-1;j>=0;j--){const o=drops[j];if(o.id!==d.id||!o.rest||o.picking||o.age<o.delay||o.count>=64||o.pos.distanceToSquared(d.pos)>.45*.45)continue;const n=Math.min(64-d.count,o.count);d.count+=n;o.count-=n;visuals(d);if(!o.count){scene.remove(o.mesh);drops.splice(j,1);i--;}else visuals(o);break;}}
 if(d.age>d.delay&&Math.hypot(p.x-d.pos.x,p.y-EYE+.65-d.pos.y,p.z-d.pos.z)<1.5 ){const n=collect(d.id,d.count);if(n===d.count){d.picking=true;d.pickTime=0;}else if(n>0){d.count-=n;visuals(d);}}if(!d.picking&&d.age>300){scene.remove(d.mesh);drops.splice(i,1);}
 }}

 return {spawnDrop,updateDrops,dispose(){for(const d of drops)scene.remove(d.mesh);drops.length=0;dropGeometry.dispose();for(const parts of shapeGeometries.values())for(const geometry of parts)geometry.dispose();shapeGeometries.clear();}};
}

