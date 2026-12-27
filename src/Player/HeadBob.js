export function createHeadBob(THREE){
 const view=new THREE.PerspectiveCamera(),offset=new THREE.Vector3();let phase=0,amount=0;
 return {update(dt,moving,sprint){amount+=(Number(moving)-amount)*(1-Math.exp(-dt*12));phase+=dt*(sprint?13:9);},camera(source){view.copy(source,false);offset.set(Math.sin(phase)*.018*amount,Math.cos(phase*2)*.025*amount,0).applyQuaternion(source.quaternion);view.position.add(offset);view.rotateZ(Math.sin(phase)*.003*amount);view.updateMatrixWorld(true);return view;}};
}
