export function createItemDrops({THREE,scene,camera,cubeMaterials,chunkAt,solid,collect,EYE}){
 const drops=[],dropGeometry=new THREE.BoxGeometry(.27,.27,.27);
 function spawnDrop(p,id,velocity=null,delay=.45){const mesh=new THREE.Mesh(dropGeometry,cubeMaterials(id));const pos=velocity?p.clone():p.clone().addScalar(.5);mesh.position.copy(pos);scene.add(mesh);drops.push({id,mesh,pos,velocity:velocity||new THREE.Vector3(0,1.6,0),age:0,delay,rest:false,picking:false});}
 function updateDrops(dt){const p=camera.position;for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.age+=dt;
 if(d.picking){const dest=p.clone().add(new THREE.Vector3(0,-.55,0));d.mesh.position.lerp(dest,1-Math.exp(-dt*17));d.mesh.scale.multiplyScalar(Math.exp(-dt*5));d.pickTime+=dt;if(d.pickTime>.23){scene.remove(d.mesh);drops.splice(i,1);}continue;}
 const x=Math.floor(d.pos.x),z=Math.floor(d.pos.z);if(!chunkAt(x,z)){d.mesh.visible=false;continue;}d.mesh.visible=true;
 if(d.rest&&!solid(x,Math.floor(d.pos.y-.15),z))d.rest=false;
 if(!d.rest){d.velocity.y-=12*dt;for(const axis of ["x","z"]){const next=d.pos.clone();next[axis]+=d.velocity[axis]*dt;if(!solid(Math.floor(next.x),Math.floor(next.y),Math.floor(next.z)))d.pos[axis]=next[axis];else d.velocity[axis]=0;}const next=d.pos.y+d.velocity.y*dt;if(d.velocity.y<0&&solid(Math.floor(d.pos.x),Math.floor(next-.14),Math.floor(d.pos.z))){d.pos.y=Math.floor(next-.14)+1+.14;d.velocity.set(0,0,0);d.rest=true;}else d.pos.y=next;}
 d.mesh.position.copy(d.pos);if(d.rest)d.mesh.position.y+=.13+Math.sin(d.age*3)*.06;d.mesh.rotation.y+=dt*1.7;
 if(d.age>d.delay&&Math.hypot(p.x-d.pos.x,p.y-EYE+.65-d.pos.y,p.z-d.pos.z)<1.5&&collect(d.id)){d.picking=true;d.pickTime=0;}else if(d.age>300){scene.remove(d.mesh);drops.splice(i,1);}
 }}

 return {spawnDrop,updateDrops,dispose(){for(const d of drops)scene.remove(d.mesh);drops.length=0;dropGeometry.dispose();}};
}
