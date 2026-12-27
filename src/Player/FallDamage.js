export function fallDamage(distance){
 return Math.max(0,Math.ceil((distance-4)*0.6-0.001));
}
export function createFallDamage(onDamage){
 let distance=0;
 return {
  reset(){distance=0;},
  update(beforeY,afterY,landed){
   const delta=beforeY-afterY;
   if(delta>0)distance+=delta;
   else if(delta<0)distance=0;
   if(!landed)return;
   const damage=fallDamage(distance);
   distance=0;
   if(damage>0)onDamage(damage);
  }
 };
}
