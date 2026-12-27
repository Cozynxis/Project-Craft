export function heldPlantGeometry(THREE,size){
 const g=new THREE.PlaneGeometry(size,size);g.rotateY(-.35);return g;
}
export function isHeldPlant(id){return id===17||id===18;}
