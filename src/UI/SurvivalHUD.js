export function createSurvivalHUD(hotbar,player={}){
 const root=document.createElement("div");root.className="survival-hud";
 const paths={health:"M1 3H3V1H7V3H9V1H13V3H15V8H13V10H11V12H9V14H7V12H5V10H3V8H1Z",hunger:"M8 1H12V2H14V4H15V8H13V10H9L6 13H4V15H2V13H1V11H3V9H5V5H6V3H8Z"};
 const rows={};let health=20,hunger=20;
 for(const type of ["health","hunger"]){const row=document.createElement("div");row.className="survival-meter "+type;rows[type]=row;root.append(row);for(let i=0;i<10;i++){const cell=document.createElement("div");cell.className="survival-icon";const path=paths[type];cell.innerHTML=`<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="${path}" fill="#383238" stroke="#181418" stroke-width="1"/></svg><div class="survival-fill"><svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="${path}" fill="${type==="health"?"#e73939":"#a96432"}" stroke="#21191b" stroke-width="1"/><path d="${type==="health"?"M3 4H5V6H3Z":"M8 3H11V5H8Z"}" fill="${type==="health"?"#ffaaaa":"#efbd79"}"/></svg></div>`;row.append(cell);}}
 hotbar.before(root);
 function set(type,value){value=Math.max(0,Math.min(20,Number.isFinite(value)?value:20));if(type==="health")health=value;else hunger=value;const row=rows[type];row.setAttribute("aria-label",type+" "+value+" / 20");[...row.children].forEach((cell,i)=>{const fill=Math.max(0,Math.min(1,(value-i*2)/2));cell.firstElementChild.nextElementSibling.style.clipPath="inset(0 "+(100-fill*100)+"% 0 0)";});}
 set("health",player.health);set("hunger",player.hunger);
 return {setHealth:v=>set("health",v),setHunger:v=>set("hunger",v),snapshot:()=>({health,hunger}),dispose:()=>root.remove()};
}
