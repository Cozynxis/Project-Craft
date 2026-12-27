// Minecraft-inspired exhaustion: sprinting consumes 0.1 exhaustion per block.
export function createHunger({hud,damage,player={}}){
 let exhaustion=Math.max(0,Math.min(4,Number(player.exhaustion)||0));
 let saturation=Math.max(0,Math.min(5,Number(player.saturation??5)||0));
 let starvation=0;
 return {
  update(dt,{sprinting,distance}){
   if(sprinting)exhaustion+=Math.max(0,distance)*.1;
   let hunger=hud.snapshot().hunger;
   while(exhaustion>=4){
    exhaustion-=4;
    if(saturation>0)saturation=Math.max(0,saturation-1);
    else if(hunger>0){hunger=Math.max(0,hunger-1);hud.setHunger(hunger);}
   }
   if(hunger===0){
    starvation+=dt;
    if(starvation>=8){starvation-=8;damage(1);}
   }else starvation=0;
  },
  canSprint(){return hud.snapshot().hunger>6;},
  reset(){exhaustion=0;saturation=5;starvation=0;},
  snapshot(){return {exhaustion,saturation};}
 };
}
