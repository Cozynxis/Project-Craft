const MAX = 20;
const ART = {
 health: {
  outline: "M1 3H3V1H7V3H9V1H13V3H15V8H13V10H11V12H9V14H7V12H5V10H3V8H1Z",
  color: "#e33139", shadow: "#9e1728", highlight: "#ff9c9c",
  shade: "M13 4H15V8H13V10H11V12H9V14H7V12H9V10H11V8H13Z",
  shine: "M3 3H6V4H7V5H5V7H3Z"
 },
 hunger: {
  outline: "M8 1H12V2H14V4H15V8H13V10H9L6 13H4V15H2V13H1V11H3V9H5V5H6V3H8Z",
  color: "#b86b32", shadow: "#71351d", highlight: "#f6c67f",
  shade: "M13 4H15V8H13V10H9V8H12V6H13Z",
  shine: "M8 3H12V4H10V6H7V4H8Z"
 }
};
function svg(type,filled){
 const a=ART[type];
 return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
 <path d="${a.outline}" fill="${filled?a.color:"#343036"}" stroke="#181418" stroke-width="1.2"/>
 <path d="${a.shade}" fill="${filled?a.shadow:"#211e23"}"/>
 <path d="${a.shine}" fill="${filled?a.highlight:"#61565b"}"/>
 ${type==="hunger"&&filled?'<path d="M5 9L7 11L4 14H2V12Z" fill="#e6d3ad" stroke="#785c43" stroke-width=".6"/>':""}
 </svg>`;
}
function normalize(value){return Number.isFinite(value)?Math.max(0,Math.min(MAX,value)):MAX;}
function createMeter(type){
 const row=document.createElement("div");
 row.className="survival-meter "+type;
 row.setAttribute("role","meter");
 row.setAttribute("aria-valuemin","0");
 row.setAttribute("aria-valuemax",String(MAX));
 row.setAttribute("aria-label",type==="health"?"Health":"Hunger");
 const icons=[];
 for(let i=0;i<10;i++){
  const cell=document.createElement("div");
  cell.className="survival-icon";
  cell.innerHTML=svg(type,false)+'<div class="survival-fill">'+svg(type,true)+'</div>';
  row.append(cell);
  icons.push({cell,fill:cell.lastElementChild});
 }
 let current=MAX;
 function set(value,animate=true){
  value=normalize(value);
  row.setAttribute("aria-valuenow",String(value));
  row.classList.toggle("survival-low",value<=6&&value>0);
  for(let i=0;i<icons.length;i++){
   const {cell,fill}=icons[i];
   const before=Math.max(0,Math.min(1,(current-i*2)/2));
   const after=Math.max(0,Math.min(1,(value-i*2)/2));
   const hidden=(1-after)*100;
   fill.style.clipPath=type==="hunger"?`inset(0 0 0 ${hidden}%)`:`inset(0 ${hidden}% 0 0)`;
   if(animate&&before!==after&&cell.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
    cell.getAnimations().forEach(a=>a.cancel());
    const gain=after>before;
    cell.animate(gain?[{transform:"scale(1)"},{transform:"translateY(-3px) scale(1.12)",filter:"brightness(1.5)"},{transform:"scale(1)"}]:[{transform:"scale(1)",filter:"brightness(1.8)"},{transform:"translateY(2px) scale(.92)"},{transform:"scale(1)"}],{duration:gain?320:240,easing:"ease-out"});
   }
  }
  current=value;
 }
 return {row,set,get value(){return current;}};
}
export function createSurvivalHUD(hotbar,player={}){
 const root=document.createElement("div");
 root.className="survival-hud";
 const health=createMeter("health"),hunger=createMeter("hunger");
 root.append(health.row,hunger.row);
 hotbar.before(root);
 health.set(player.health,false);
 hunger.set(player.hunger,false);
 return {
  setHealth(value){health.set(value);},
  setHunger(value){hunger.set(value);},
  snapshot(){return {health:health.value,hunger:hunger.value};},
  dispose(){root.remove();}
 };
}
