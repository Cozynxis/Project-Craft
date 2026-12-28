import {DOOR} from "../World/Door.js?v=120";
import {skinPalette,selectedSkin} from "./Skins.js?v=117";
import {heldPlantGeometry,isHeldPlant} from "./HeldPlant.js?v=114";
export function createCharacter({THREE,scene,camera,cubeMaterials,solid,EYE}){
 const root=new THREE.Group();scene.add(root);root.visible=false;
 const view=new THREE.PerspectiveCamera(75,1,.05,110),materials=[],geometries=[];
 function mat(color){const m=new THREE.MeshLambertMaterial({color});materials.push(m);return m;}
 const palette=skinPalette();const skin=mat(0xb98465),hair=mat(palette.hair),shirt=mat(palette.shirt),pants=mat(palette.pants),shoe=mat(0x25292c),white=mat(0xe9e5db),eye=mat(0x354c56);
 function box(parent,w,h,d,x,y,z,m){const geo=new THREE.BoxGeometry(w,h,d);geometries.push(geo);const mesh=new THREE.Mesh(geo,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;}
 function joint(x,y,z){const g=new THREE.Group();g.position.set(x,y,z);root.add(g);return g;}
 box(root,.48,.62,.25,0,.91,0,shirt);
 const head=joint(0,1.22,0);box(head,.45,.45,.45,0,.225,0,skin);box(head,.46,.12,.46,0,.40,0,hair);box(head,.45,.22,.07,0,.28,.20,hair);
 for(const x of [-.105,.105]){box(head,.085,.045,.008,x,.23,-.229,white);box(head,.035,.045,.01,x,.23,-.235,eye);}
 const lip=mat(0x75483b),nose=mat(0xc89573),brow=mat(0x52382c),hairLight=mat(0x503b30),shirtDark=mat(palette.trim);
 box(head,.12,.028,.012,0,.105,-.23,lip);box(head,.055,.065,.035,0,.175,-.238,nose);
 for(const x of [-.105,.105])box(head,.09,.023,.012,x,.283,-.23,brow);
 for(const x of [-.19,.19])box(head,.07,.10,.10,x,.35,-.19,hair);
 box(head,.16,.025,.13,-.09,.466,.06,hairLight);
 const girl=selectedSkin()==="girl";
 if(girl){
 const collar=mat(0xc5afd9),button=mat(0xe4d8ec);
 box(root,.20,.045,.018,0,1.17,-.135,collar);
 box(root,.035,.49,.018,0,.88,-.135,shirtDark);
 for(const y of [.99,.87,.75])box(root,.025,.025,.022,0,y,-.149,button);
 box(root,.48,.055,.265,0,.635,0,shirtDark);
 }else{box(root,.14,.12,.012,-.12,1.02,-.13,shirtDark);box(root,.46,.045,.012,0,.625,-.13,shirtDark);}
 if(selectedSkin()==='girl'){box(head,.45,.43,.12,0,.12,.20,hair);for(const x of [-.205,.205])box(head,.085,.38,.20,x,.10,.08,hair);}
 const arms=[joint(-.36,1.20,0),joint(.36,1.20,0)],legs=[joint(-.125,.60,0),joint(.125,.60,0)];
 for(const a of arms){box(a,.23,.23,.24,0,-.115,0,shirt);box(a,.23,.37,.24,0,-.415,0,skin);if(girl)box(a,.235,.045,.245,0,-.215,0,shirtDark);}
 for(const l of legs){box(l,.24,.49,.25,0,-.245,0,pants);box(l,.24,.11,.29,0,-.545,-.02,shoe);}
 const held=box(arms[1],.25,.25,.25,0,-.65,-.13,cubeMaterials(1));held.visible=false;const heldCube=held.geometry,heldPlant=heldPlantGeometry(THREE,.36);geometries.push(heldPlant);
 const armPose=[0,0];let airTime=0,jumped=false;let mode=0,phase=0,amount=0,lastId=0,swing=0,distance=0;
 const dir=new THREE.Vector3(),pos=new THREE.Vector3(),test=new THREE.Vector3();
 function cycle(){mode=(mode+1)%3;distance=0;}
 function update(dt,{yaw,pitch,moving,sprint,flying,grounded,mining,id,verticalSpeed=0}){root.visible=mode!==0;root.position.copy(camera.position);root.position.y-=EYE;root.rotation.y=yaw;head.rotation.x=pitch;if(grounded||flying){airTime=0;jumped=false;}else{airTime+=dt;if(verticalSpeed>1)jumped=true;}const walking=grounded||flying||(!jumped&&airTime<.32);amount=THREE.MathUtils.lerp(amount,moving&&walking?1:0,1-Math.exp(-dt*12));phase+=dt*(sprint?15:9);const step=Math.sin(phase)*amount*(flying?.48:.65);const blend=1-Math.exp(-dt*13);const legTargets=flying?[step,-step]:!walking?(verticalSpeed>0?[-.32,.22]:[.16,-.16]):[step,-step];const armTargets=flying?[-step*.8,step*.8]:!walking?(verticalSpeed>0?[-.45,-.45]:[.15,.15]):[-step*.8,step*.8];for(let k=0;k<2;k++){legs[k].rotation.x=THREE.MathUtils.lerp(legs[k].rotation.x,legTargets[k],blend);armPose[k]=THREE.MathUtils.lerp(armPose[k],armTargets[k],blend);arms[k].rotation.x=armPose[k];}if(mining&&swing<=0)swing=.3;swing=Math.max(0,swing-dt);arms[1].rotation.x=THREE.MathUtils.lerp(arms[1].rotation.x,1.35,Math.sin(swing/.3*Math.PI));held.visible=!!id;if(id&&id!==lastId){const plant=isHeldPlant(id);held.geometry=plant?heldPlant:heldCube;held.material=plant?cubeMaterials(id)[0]:cubeMaterials(id);if(id===DOOR)held.scale.set(.75,1.5,.14);else held.scale.setScalar(1);lastId=id;}}
 function renderCamera(dt){if(!mode)return camera;camera.getWorldDirection(dir);dir.multiplyScalar(mode===1?-1:1);let max=4;for(let t=.15;t<=4;t+=.1){test.copy(camera.position).addScaledVector(dir,t);if(solid(Math.floor(test.x),Math.floor(test.y),Math.floor(test.z))){max=Math.max(.08,t-.2);break;}}distance=Math.min(max,THREE.MathUtils.lerp(distance,max,1-Math.exp(-dt*14)));pos.copy(camera.position).addScaledVector(dir,distance);view.position.copy(pos);view.fov=camera.fov;view.aspect=camera.aspect;view.far=camera.far;view.updateProjectionMatrix();view.lookAt(camera.position);return view;}
 return {previewModel(){const model=root.clone(true);model.visible=true;model.position.set(0,0,0);model.rotation.set(0,0,0);const h=model.children[root.children.indexOf(head)];for(const joint of [head,...arms,...legs])model.children[root.children.indexOf(joint)].rotation.set(0,0,0);model.children[root.children.indexOf(arms[1])].children[arms[1].children.indexOf(held)].visible=false;return {model,head:h};},cycle,update,renderCamera,isFirstPerson:()=>mode===0,swing(){swing=.3;},dispose(){scene.remove(root);for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}

