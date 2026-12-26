export function createCharacter({THREE,scene,camera,cubeMaterials,solid,EYE}){
 const root=new THREE.Group();scene.add(root);root.visible=false;
 const view=new THREE.PerspectiveCamera(75,1,.05,110),materials=[],geometries=[];
 function mat(color){const m=new THREE.MeshLambertMaterial({color});materials.push(m);return m;}
 const skin=mat(0xb98465),hair=mat(0x392b24),shirt=mat(0x397d83),pants=mat(0x39465d),shoe=mat(0x25292c),white=mat(0xe9e5db),eye=mat(0x354c56);
 function box(parent,w,h,d,x,y,z,m){const geo=new THREE.BoxGeometry(w,h,d);geometries.push(geo);const mesh=new THREE.Mesh(geo,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;}
 function joint(x,y,z){const g=new THREE.Group();g.position.set(x,y,z);root.add(g);return g;}
 box(root,.48,.62,.25,0,.91,0,shirt);
 const head=joint(0,1.22,0);box(head,.45,.45,.45,0,.225,0,skin);box(head,.46,.12,.46,0,.40,0,hair);box(head,.45,.22,.07,0,.28,.20,hair);
 for(const x of [-.105,.105]){box(head,.085,.045,.008,x,.23,-.229,white);box(head,.035,.045,.01,x,.23,-.235,eye);}
 const arms=[joint(-.36,1.20,0),joint(.36,1.20,0)],legs=[joint(-.125,.60,0),joint(.125,.60,0)];
 for(const a of arms){box(a,.23,.23,.24,0,-.115,0,shirt);box(a,.23,.37,.24,0,-.415,0,skin);}
 for(const l of legs){box(l,.24,.49,.25,0,-.245,0,pants);box(l,.24,.11,.29,0,-.545,-.02,shoe);}
 const held=box(arms[1],.25,.25,.25,0,-.65,-.13,cubeMaterials(1));held.visible=false;
 let mode=0,phase=0,amount=0,lastId=0,swing=0,distance=0;
 const dir=new THREE.Vector3(),pos=new THREE.Vector3(),test=new THREE.Vector3();
 function cycle(){mode=(mode+1)%3;distance=0;}
 function update(dt,{yaw,pitch,moving,sprint,flying,grounded,mining,id}){root.visible=mode!==0;root.position.copy(camera.position);root.position.y-=EYE;root.rotation.y=yaw;head.rotation.x=pitch;amount=THREE.MathUtils.lerp(amount,moving?1:0,1-Math.exp(-dt*12));phase+=dt*(sprint?13:9);const step=Math.sin(phase)*amount*(flying?.18:grounded?.65:.12);legs[0].rotation.x=step;legs[1].rotation.x=-step;arms[0].rotation.x=-step*.8;arms[1].rotation.x=step*.8;if(mining&&swing<=0)swing=.3;swing=Math.max(0,swing-dt);arms[1].rotation.x-=Math.sin(swing/.3*Math.PI)*1.2;held.visible=!!id;if(id&&id!==lastId){held.material=cubeMaterials(id);lastId=id;}}
 function renderCamera(dt){if(!mode)return camera;camera.getWorldDirection(dir);dir.multiplyScalar(mode===1?-1:1);let max=4;for(let t=.15;t<=4;t+=.1){test.copy(camera.position).addScaledVector(dir,t);if(solid(Math.floor(test.x),Math.floor(test.y),Math.floor(test.z))){max=Math.max(.08,t-.2);break;}}distance=Math.min(max,THREE.MathUtils.lerp(distance,max,1-Math.exp(-dt*14)));pos.copy(camera.position).addScaledVector(dir,distance);view.position.copy(pos);view.fov=camera.fov;view.aspect=camera.aspect;view.far=camera.far;view.updateProjectionMatrix();view.lookAt(camera.position);return view;}
 return {cycle,update,renderCamera,isFirstPerson:()=>mode===0,swing(){swing=.3;},dispose(){scene.remove(root);for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}
