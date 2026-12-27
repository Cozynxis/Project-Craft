export function createPlayerPreview({THREE,character}){
 const {model,head}=character.previewModel(),scene=new THREE.Scene();scene.add(model);scene.add(new THREE.HemisphereLight(0xffffff,0x777777,2));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(-3,5,-4);scene.add(light);
 const camera=new THREE.OrthographicCamera(-.65,.65,.95,-.95,.1,20);camera.position.set(0,1.05,-5);camera.lookAt(0,.86,0);
 const renderer=new THREE.WebGLRenderer({alpha:true,antialias:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);renderer.domElement.className="inventory-player-canvas";
 let host=null,frame=0,last=0,tx=0,ty=0;
 function move(e){if(!host?.isConnected)return;const r=host.getBoundingClientRect();tx=Math.atan((e.clientX-r.left-r.width/2)/100);ty=Math.atan((e.clientY-r.top-r.height*.32)/100);}
 function tick(now){if(!host?.isConnected||!host.getClientRects().length){frame=0;return;}const dt=Math.min(.05,(now-last)/1000||.016);last=now;const blend=1-Math.exp(-dt*15);model.rotation.y+=(tx*.3-model.rotation.y)*blend;head.rotation.y+=(tx*.65-head.rotation.y)*blend;head.rotation.x+=(-ty*.65-head.rotation.x)*blend;renderer.render(scene,camera);frame=requestAnimationFrame(tick);}
 function detach(){cancelAnimationFrame(frame);frame=0;host=null;window.removeEventListener("pointermove",move);}
 return {attach(el){detach();host=el;el.replaceChildren(renderer.domElement);const w=el.clientWidth||104,h=el.clientHeight||144;renderer.setSize(w,h,false);camera.left=-.95*w/h;camera.right=.95*w/h;camera.updateProjectionMatrix();window.addEventListener("pointermove",move);last=performance.now();frame=requestAnimationFrame(tick);},detach,dispose(){detach();renderer.dispose();}};
}
