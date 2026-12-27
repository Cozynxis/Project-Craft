import {skins,selectedSkin,selectSkin} from "../Player/Skins.js?v=117";
export function renderSkinMenu(host){
 host.replaceChildren();
 for(const id of ["boy","girl"]){
 const p=skins[id],color=n=>"#"+n.toString(16).padStart(6,"0");
 const b=document.createElement("button");b.className="skin-choice";b.setAttribute("aria-pressed",String(selectedSkin()===id));
 b.innerHTML='<svg viewBox="0 0 64 96" shape-rendering="crispEdges" aria-hidden="true"><rect x="20" y="5" width="24" height="24" fill="#b98465"/><path d="M19 4h26v9H19z" fill="'+color(p.hair)+'"/>'+(id==="girl"?'<path d="M17 9h5v29h-5zM42 9h5v29h-5z" fill="'+color(p.hair)+'"/>':'')+'<path d="M25 17h4v3h-4zM35 17h4v3h-4z" fill="#354c56"/><path d="M29 24h6v2h-6z" fill="#75483b"/><path d="M19 30h26v30H19zM7 30h11v12H7zM46 30h11v12H46z" fill="'+color(p.shirt)+'"/><path d="M7 42h11v19H7zM46 42h11v19H46z" fill="#b98465"/><path d="M20 60h11v26H20zM33 60h11v26H33z" fill="'+color(p.pants)+'"/><path d="M20 86h11v7H20zM33 86h11v7H33z" fill="#25292c"/>'+(id==='girl'?'<path d="M26 30h12v3H26z" fill="#c5afd9"/><path d="M31 33h2v24h-2zM19 57h26v3H19zM7 40h11v2H7zM46 40h11v2H46z" fill="#694e88"/><path d="M31 37h2v2h-2zM31 44h2v2h-2zM31 51h2v2h-2z" fill="#e4d8ec"/>':'')+'</svg><strong>'+ (id==="boy"?"Boy":"Girl")+'</strong><span>'+ (selectedSkin()===id?"Selected":"Select")+'</span>';
 b.onclick=()=>{selectSkin(id);renderSkinMenu(host);};host.append(b);
 }
}
