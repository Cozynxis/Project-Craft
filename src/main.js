import {renderSkinMenu} from "./UI/SkinMenu.js?v=118";
import { createVoxelRenderer } from "./voxels.js";
const $ = (selector) => document.querySelector(selector);
const root = $("#intro");
const loading = $("#loading-scene");
let voxels; try { voxels = createVoxelRenderer($("#voxel-canvas")); } catch (error) { console.warn("WebGL unavailable", error); }
let menuVoxels; try { menuVoxels = createVoxelRenderer($("#menu-voxels"), "menu"); } catch(error) { console.warn(error); }
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const progress = $("#loading-track");
const fill = $("#loading-fill");
const percent = $("#loading-percent");
const message = $("#loading-message");
const studio = $("#studio-scene");
const next = $("#next-scene");
const skip = $("#skip");
const replay = $("#replay");
const stages = [
  [0, "Preparing your world"],
  [18, "Loading block textures"],
  [43, "Building the environment"],
  [70, "Shaping new adventures"],
  [91, "Almost ready"],
  [100, "Ready to explore"]
];
const revealAudio = new Audio(new URL("../Sounds/universfield-logo-reveal-199582.mp3", import.meta.url).href);
revealAudio.preload = "auto";
revealAudio.loop = false;
// Render a single audio buffer offline: dry original plus a late diffuse tail.
let renderedReveal = null;
const originalRevealUrl = revealAudio.src;
(async () => {
  try {
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!AC) return;
    const bytes = await fetch(originalRevealUrl).then(r => {if(!r.ok)throw Error("Audio fetch failed");return r.arrayBuffer()});
    const decoder = new AC(2, 1, 44100);
    const input = await decoder.decodeAudioData(bytes);
    const rate = input.sampleRate, tail = 2.8;
    const ctx = new AC(2, Math.ceil((input.duration+tail)*rate), rate);
    const source = ctx.createBufferSource(); source.buffer = input;
    const dry = ctx.createGain(); dry.gain.value=.86;
    source.connect(dry).connect(ctx.destination);
    const send = ctx.createGain();
    send.gain.setValueAtTime(0,0);
    send.gain.setValueAtTime(0,Math.max(0,input.duration-1.6));
    send.gain.linearRampToValueAtTime(.65,Math.max(.01,input.duration-.45));
    const convolver = ctx.createConvolver();
    const impulse = ctx.createBuffer(2,Math.ceil(tail*rate),rate);
    for(let ch=0;ch<2;ch++){
      const d=impulse.getChannelData(ch);let smooth=0;
      for(let i=0;i<d.length;i++){smooth=.58*smooth+.42*(Math.random()*2-1);d[i]=smooth*Math.min(1,i/(rate*.035))*Math.pow(1-i/d.length,2);}
    }
    convolver.buffer=impulse;
    const wet=ctx.createGain();wet.gain.value=.8;
    source.connect(send).connect(convolver).connect(wet).connect(ctx.destination);
    source.start();
    const out=await ctx.startRendering();
    const n=out.length, wav=new ArrayBuffer(44+n*4), v=new DataView(wav);
    const str=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
    str(0,"RIFF");v.setUint32(4,36+n*4,true);str(8,"WAVE");str(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);str(36,"data");v.setUint32(40,n*4,true);
    const a=out.getChannelData(0),b=out.getChannelData(1);let peak=1;for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(a[i]),Math.abs(b[i]));
    for(let i=0;i<n;i++){v.setInt16(44+i*4,a[i]/peak*32767,true);v.setInt16(46+i*4,b[i]/peak*32767,true)}
    renderedReveal={url:URL.createObjectURL(new Blob([wav],{type:"audio/wav"})),duration:out.duration};
  }catch(error){console.warn("Offline reverb unavailable; using original",error)}
})();
function revealDuration(){return Math.max(5100,((renderedReveal && revealAudio.src===renderedReveal.url)?renderedReveal.duration:Number.isFinite(revealAudio.duration)?revealAudio.duration:5.1)*1000+500);}
let revealPlayed = false;
let audioBlocked = false;
const soundButton = document.createElement("button");
soundButton.type = "button";
soundButton.className = "skip";
soundButton.style.cssText = "bottom:76px;right:28px";
soundButton.textContent = "ENABLE INTRO SOUND";
soundButton.hidden = true;
root.append(soundButton);
function stopReveal() {
  revealAudio.pause();
  revealAudio.currentTime = 0;
  soundButton.hidden = true;
}
function playReveal() {
  if (revealPlayed || state !== "studio") return;
  revealPlayed = true;
  if(renderedReveal && revealAudio.src!==renderedReveal.url) revealAudio.src=renderedReveal.url;
  revealAudio.currentTime = 0;
  revealAudio.play().catch(() => {
    if (state !== "studio") return;
    audioBlocked = true;
    soundButton.hidden = false;
    soundButton.textContent = "REPLAY WITH SOUND";
  });
}
soundButton.addEventListener("click", () => {
  // Restart the reveal in the user gesture, preserving audio/visual sync.
  cancelAll();
  stopReveal();
  studio.classList.remove("sound-restart");
  root.classList.remove("is-studio");
  void studio.offsetWidth;
  root.classList.add("is-studio");
  state = "studio";
  revealPlayed = false;
  audioBlocked = false;
  playReveal();
  schedule(showNext, revealDuration());
});
let animationFrame = 0;
let timers = [];
let state = "loading";
let startTime = 0;
const schedule = (fn, delay) => {const id = window.setTimeout(fn, delay); timers.push(id); return id;};
const cancelAll = () => {window.cancelAnimationFrame(animationFrame); timers.forEach(clearTimeout); timers = [];};
const setProgress = (value) => {
  const n = Math.min(100, Math.max(0, Math.round(value)));
  fill.style.width = n + "%";
  percent.textContent = n + "%";
  progress.setAttribute("aria-valuenow", String(n));
  const stage = [...stages].reverse().find(([threshold]) => n >= threshold);
  message.textContent = stage[1];
};
function showStudio() {
  if (state !== "loading") return;
  state = "transition";
  cancelAll();
  setProgress(100);
  root.classList.add("is-blackout");
  schedule(() => {
    voxels?.stop();
    loading.hidden = true;
    loading.setAttribute("aria-hidden", "true");
    studio.setAttribute("aria-hidden", "false");
    root.classList.add("is-studio");
    // Keep the black cover until the loading scene has been removed from layout.
    void loading.offsetHeight;
    root.classList.remove("is-blackout");
    state = "studio";
    playReveal();
    schedule(showNext, revealDuration());
  }, 850);
}
function showNext() {
  if (state === "next") return;
  cancelAll();
  state = "next";
  if (!reducedMotion && menuMotion) menuVoxels?.start();
  voxels?.stop();
  loading.hidden = true;
  loading.setAttribute("aria-hidden", "true");
  stopReveal();
  next.setAttribute("aria-hidden", "false");
  studio.setAttribute("aria-hidden", "true");
  root.classList.add("is-next");
  root.classList.remove("is-studio", "is-blackout");
  skip.hidden = true;
  replay.hidden = false;
}
function start() {
  cancelAll();
  state = "loading";
  menuVoxels?.stop();
  loading.hidden = false;
  loading.setAttribute("aria-hidden", "false");
  if (!reducedMotion) voxels?.start();
  stopReveal();
  revealPlayed = false;
  audioBlocked = false;
  setProgress(0);
  studio.setAttribute("aria-hidden", "true");
  next.setAttribute("aria-hidden", "true");
  root.classList.remove("is-next", "is-studio", "is-blackout");
  skip.hidden = false;
  replay.hidden = true;
  startTime = performance.now();
  const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 450 : 3900;
  function tick(now) {
    if (state !== "loading") return;
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 2.45);
    setProgress(eased * 100);
    if (t >= 1) schedule(showStudio, 260);
    else animationFrame = requestAnimationFrame(tick);
  }
  animationFrame = requestAnimationFrame(tick);
}
function populateStars() {
  const field = $("#stars");
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 38; i++) {
    const star = document.createElement("span");
    star.className = "star";
    star.style.left = ((i * 73.31 + 17) % 100) + "%";
    star.style.top = ((i * 41.79 + 9) % 100) + "%";
    star.style.animationDelay = ((i * 0.47) % 7) + "s";
    star.style.opacity = String(0.15 + (i % 5) * 0.09);
    fragment.append(star);
  }
  field.append(fragment);
}
skip.addEventListener("click", showNext);
replay.addEventListener("click", start);
let menuSound=localStorage.getItem("craft-ui-sound")!=="off";
let menuMotion=localStorage.getItem("craft-menu-motion")!=="off";
const clickAudio=new Audio(new URL("../Sounds/chisper-ui-click-wooden-634791.mp3",import.meta.url).href);
clickAudio.preload="auto";clickAudio.volume=.65;
const hoverAudio=new Audio(new URL("../Sounds/47313572-ui-sounds-pack-4-12-359738.mp3",import.meta.url).href);
hoverAudio.preload="auto";hoverAudio.volume=.35;
let lastHover=0;
function hoverSound(){if(!menuSound||(state!=="next"&&$("#game-screen").hidden)||performance.now()-lastHover<100)return;lastHover=performance.now();hoverAudio.pause();hoverAudio.currentTime=0;hoverAudio.volume=(window.craftSettings?.uiVolume??65)/100*.54;hoverAudio.play().catch(()=>{});}
next.addEventListener("pointerover",e=>{const b=e.target.closest(".craft-button");if(b&&!b.contains(e.relatedTarget)&&e.pointerType!=="touch")hoverSound();});
next.addEventListener("focusin",e=>{if(e.target.matches(".craft-button:focus-visible"))hoverSound();});
function clickSound(){hoverAudio.pause();hoverAudio.currentTime=0;if(menuSound){clickAudio.pause();clickAudio.currentTime=0;clickAudio.volume=(window.craftSettings?.uiVolume??65)/100;clickAudio.play().catch(()=>{});}}
function menuPanel(name){for(const id of ["skin-panel","menu-home","menu-play-panel","menu-settings-panel","world-loading-panel","world-list-panel"])$("#"+id).hidden=id!==name;next.classList.toggle("creating-world",name==="menu-play-panel"||name==="world-loading-panel"||name==="world-list-panel");next.classList.toggle("world-loading-active",name==="world-loading-panel");if(name==="menu-play-panel"){$("#world-status").hidden=true;selectWorldTab("game");}}
function updateMenuSettings(){$("#menu-sound").textContent="UI Sounds: "+(menuSound?"ON":"OFF");$("#menu-motion").textContent="Background Animation: "+(menuMotion?"ON":"OFF");}
const worldSettings={mode:"Survival",difficulty:"Normal",type:"Default",inventory:"OFF",daylight:"ON"};
const worldChoices={mode:["Survival","Creative"],difficulty:["Peaceful","Easy","Normal","Hard"],inventory:["OFF","ON"],daylight:["ON","OFF"]};
const worldLabels={mode:"Game Mode",difficulty:"Difficulty",commands:"Allow Commands",type:"World Type",structures:"Generate Structures",bonus:"Bonus Chest",inventory:"Keep Inventory",daylight:"Daylight Cycle"};
function selectWorldTab(tab){for(const b of next.querySelectorAll(".world-tab"))b.setAttribute("aria-selected",String(b.dataset.tab===tab));for(const p of next.querySelectorAll("[data-world-panel]"))p.hidden=p.dataset.worldPanel!==tab;}
function cycleWorld(key){const a=worldChoices[key];worldSettings[key]=a[(a.indexOf(worldSettings[key])+1)%a.length];for(const b of next.querySelectorAll(".world-cycle")){const k=b.dataset.setting;b.textContent=worldLabels[k]+": "+worldSettings[k];}$("#mode-hint").textContent=({Survival:"Explore, gather resources and survive.",Creative:"Build freely with unlimited resources."})[worldSettings.mode];}
const worldAssets=["../Assets/PROJECT-CRAFT-26-12-2026.png","../Assets/WEB-EDITION-26-12-2026.png","../Sounds/chisper-ui-click-wooden-634791.mp3"];
const assetCache=new Map();
async function preloadWorldAssets(){await Promise.all(worldAssets.map(async path=>{if(assetCache.has(path))return;let error;for(let attempt=0;attempt<2;attempt++){try{const r=await fetch(new URL(path,import.meta.url),{cache:attempt?"reload":"default"});if(!r.ok)throw Error("HTTP "+r.status);const blob=await r.blob();if(!blob.size)throw Error("Empty asset");if(path.endsWith(".png")){const image=await createImageBitmap(blob);image.close();}else{const AC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(AC)await new AC(1,1,44100).decodeAudioData(await blob.arrayBuffer());}assetCache.set(path,blob);return;}catch(e){error=e;}}throw error;}));}
let worldLoadRunning=false;
let activeGame=null;
const SAVE_KEY="craft-worlds-v1";let selectedWorld=null,currentWorld=null,autosave=0,hasEnteredGameplay=false;
 const deletedKey="craft-deleted-worlds";const deletedWorlds=()=>new Set(JSON.parse(localStorage.getItem(deletedKey)||"[]"));let deletingWorld=false;
 function worlds(){try{return JSON.parse(localStorage.getItem(SAVE_KEY)||"[]").filter(w=>!deletedWorlds().has(w.id));}catch{return [];}}
 function writeWorlds(list){localStorage.setItem(SAVE_KEY,JSON.stringify(list));}
 function saveCurrent(){if(!activeGame||!currentWorld||deletedWorlds().has(currentWorld.id))return;Object.assign(currentWorld,activeGame.snapshot(),{updated:Date.now()});const list=worlds().filter(w=>w.id!==currentWorld.id);list.push(currentWorld);writeWorlds(list);}
 function renderWorlds(){const list=worlds().sort((a,b)=>b.updated-a.updated);const q=$("#world-search").value.toLowerCase();const box=$("#saved-worlds");box.replaceChildren();for(const w of list.filter(w=>w.name.toLowerCase().includes(q))){const row=document.createElement("button");row.className="saved-world"+(w.id===selectedWorld?" selected":"");const icon=document.createElement("span");icon.className="world-thumb";const info=document.createElement("span");const title=document.createElement("strong");title.textContent=w.name;const meta=document.createElement("small");meta.textContent=w.mode+" · "+new Date(w.updated).toLocaleString();info.append(title,meta);row.append(icon,info);row.onclick=()=>{selectedWorld=w.id;for(const item of box.querySelectorAll(".saved-world"))item.classList.toggle("selected",item===row);for(const id of ["world-open","world-edit","world-delete"])$("#"+id).disabled=false;};row.ondblclick=()=>openWorld(w);box.append(row);}if(!box.children.length)box.textContent="No worlds found";const valid=list.some(w=>w.id===selectedWorld&&w.name.toLowerCase().includes(q));for(const id of ["world-open","world-edit","world-delete"])$("#"+id).disabled=!valid;}
 function openWorld(w){if(!w||deletingWorld||deletedWorlds().has(w.id))return;currentWorld=w;localStorage.setItem("craft-world-draft",JSON.stringify(w));beginWorldLoading(w.name);}
 $("#world-search").oninput=renderWorlds;$("#world-new").onclick=()=>menuPanel("menu-play-panel");$("#world-list-cancel").onclick=()=>menuPanel("menu-home");$("#world-open").onclick=()=>openWorld(worlds().find(w=>w.id===selectedWorld));const worldDialog=$("#world-dialog");let dialogWorld=null,dialogMode="";
 function showWorldDialog(mode){const w=worlds().find(w=>w.id===selectedWorld);if(!w||deletingWorld)return;dialogWorld=w.id;dialogMode=mode;$("#world-dialog-title").textContent=mode==="edit"?"Edit World":"Delete World";$("#world-dialog-message").textContent=mode==="edit"?"Change your world name.":"Permanently delete "+w.name+"? This cannot be undone.";$("#world-dialog-name").hidden=mode!=="edit";$("#world-dialog-name").value=w.name;$("#world-dialog-confirm").textContent=mode==="edit"?"Save":"Delete permanently";$("#world-dialog-error").textContent="";worldDialog.hidden=false;if(mode==="edit")$("#world-dialog-name").focus();}
 $("#world-edit").onclick=()=>showWorldDialog("edit");$("#world-delete").onclick=()=>showWorldDialog("delete");$("#world-dialog-cancel").onclick=()=>{if(!deletingWorld)worldDialog.hidden=true;};
 $("#world-dialog-confirm").onclick=async()=>{if(deletingWorld)return;const id=dialogWorld;const list=worlds(),w=list.find(w=>w.id===id);if(!w){worldDialog.hidden=true;renderWorlds();return;}try{if(dialogMode==="edit"){const name=$("#world-dialog-name").value.trim();if(!name)throw Error("Enter a world name.");w.name=name.slice(0,64);writeWorlds(list);try{const draft=JSON.parse(localStorage.getItem("craft-world-draft")||"null");if(draft?.id===id){draft.name=w.name;localStorage.setItem("craft-world-draft",JSON.stringify(draft));}}catch{} }else{deletingWorld=true;$("#world-dialog-confirm").disabled=true;$("#world-dialog-cancel").disabled=true;const m=await import("./chunk-store.js?v=118");await m.deleteWorldChunks(id);const deleted=deletedWorlds();deleted.add(id);localStorage.setItem(deletedKey,JSON.stringify([...deleted]));writeWorlds(worlds());try{if(JSON.parse(localStorage.getItem("craft-world-draft")||"null")?.id===id)localStorage.removeItem("craft-world-draft");}catch{localStorage.removeItem("craft-world-draft");}if(currentWorld?.id===id)currentWorld=null;selectedWorld=null;}worldDialog.hidden=true;renderWorlds();}catch(e){$("#world-dialog-error").textContent=e.message;}finally{deletingWorld=false;$("#world-dialog-confirm").disabled=false;$("#world-dialog-cancel").disabled=false;}};
 $("#world-dialog-name").addEventListener("keydown",e=>{if(e.key==="Enter")$("#world-dialog-confirm").click();});
 document.addEventListener("pointerlockchange",()=>{if(!activeGame||$("#game-screen").hidden)return;if(document.pointerLockElement===$("#game-canvas")){hasEnteredGameplay=true;resumePending=false;$("#pause-menu").hidden=true;}else if(hasEnteredGameplay&&(!$("#craft-inventory")||$("#craft-inventory").hidden)){$("#pause-menu").hidden=false;$("#capture-hint").hidden=true;}});
 let resumePending=false;
 function resumeGame(){if(!activeGame)return;$("#capture-hint").hidden=true;try{const result=activeGame.resume();$("#pause-menu").hidden=true;Promise.resolve(result).catch(()=>{if(document.pointerLockElement!==$("#game-canvas")&&$("#pause-menu").hidden)$("#capture-hint").hidden=false;});}catch{$("#pause-menu").hidden=true;$("#capture-hint").hidden=false;}}
 document.addEventListener("pointerlockerror",()=>{if(activeGame&&$("#pause-menu").hidden&&document.pointerLockElement!==$("#game-canvas"))$("#capture-hint").hidden=false;});
 document.addEventListener("pointerlockchange",()=>{if(document.pointerLockElement===$("#game-canvas"))$("#capture-hint").hidden=true;});
 window.addEventListener("keyup",e=>{if(($("#craft-inventory")&&!$("#craft-inventory").hidden)||e.code!=="Escape"||e.repeat||!activeGame||$("#game-screen").hidden||!$("#saving-screen").hidden)return;if(document.pointerLockElement===$("#game-canvas"))return;const settings=$("#global-settings");if(settings&&!settings.hidden){settings.hidden=true;return;}e.preventDefault();clickSound();if(!$("#pause-menu").hidden)resumeGame();else{$("#pause-menu").hidden=false;$("#capture-hint").hidden=true;}});
 for(const root of [$("#game-screen"),$("#global-settings")].filter(Boolean)){root.addEventListener("pointerover",e=>{const b=e.target.closest("button");if(b&&!b.closest("#craft-inventory")&&!b.disabled&&!b.contains(e.relatedTarget)&&e.pointerType!=="touch")hoverSound();});root.addEventListener("click",e=>{if(!e.target.closest("#craft-inventory")&&e.target.closest("button:not(:disabled)"))clickSound();});}
 window.addEventListener("keydown",e=>{if(($("#craft-inventory")&&!$("#craft-inventory").hidden)||e.code!=="KeyP"||e.repeat||!activeGame||$("#game-screen").hidden||!$("#saving-screen").hidden)return;const settings=$("#global-settings");if(settings&&!settings.hidden)return;e.preventDefault();clickSound();if(!$("#pause-menu").hidden){resumeGame();}else{$("#pause-menu").hidden=false;$("#capture-hint").hidden=true;if(document.pointerLockElement===$("#game-canvas"))document.exitPointerLock();}});
 $("#game-resume").addEventListener("pointerdown",e=>{if(e.button!==0)return;e.preventDefault();clickSound();resumeGame();});$("#game-resume").onclick=e=>{if(e.detail===0)resumeGame();};$("#game-settings").onclick=()=>openSettings("game");$("#game-settings-back").onclick=()=>$("#game-settings-panel").hidden=true;$("#game-sound").onclick=()=>{menuSound=!menuSound;localStorage.setItem("craft-ui-sound",menuSound?"on":"off");$("#game-sound").textContent="UI Sounds: "+(menuSound?"ON":"OFF");updateMenuSettings();};
 window.addEventListener("pagehide",()=>{try{saveCurrent();activeGame?.flush().catch(console.warn);}catch{}});
 $("#leave-game").addEventListener("click",async()=>{
  if(!activeGame||!$("#saving-screen").hidden)return;
  $("#save-error").textContent="";$("#pause-menu").hidden=true;$("#saving-screen").hidden=false;
  try{await Promise.all([activeGame.flush(),new Promise(r=>setTimeout(r,700))]);saveCurrent();}
  catch(e){$("#saving-screen").hidden=true;$("#pause-menu").hidden=false;$("#save-error").textContent="Unable to save: "+e.message;return;}
  clearInterval(autosave);activeGame.dispose();activeGame=null;currentWorld=null;$("#saving-screen").hidden=true;$("#game-screen").hidden=true;next.style.display="";menuPanel("menu-home");if(menuMotion&&!reducedMotion)menuVoxels?.start();
 });
async function beginWorldLoading(name){
 if(worldLoadRunning)return;worldLoadRunning=true;menuPanel("world-loading-panel");menuVoxels?.stop();
 $("#world-loading-name").textContent=name;$("#world-loading-back").hidden=true;$("#world-loading-note").textContent="Preparing world data";
 const grid=$("#chunk-grid");grid.replaceChildren();const cells=[];
 for(let i=0;i<121;i++){const cell=document.createElement("span");grid.append(cell);cells.push(cell);}
 const order=Array.from({length:121},(_,i)=>i).sort((a,b)=>{const d=i=>Math.max(Math.abs(i%11-5),Math.abs(Math.floor(i/11)-5));return d(a)-d(b)||a-b;});
 function progress(p,label){$("#world-progress-fill").style.width=p+"%";$(".world-progress").setAttribute("aria-valuenow",String(Math.round(p)));$("#world-loading-percent").textContent=Math.round(p)+"%";$("#world-loading-stage").textContent=label;const count=Math.floor(p/100*121);for(let i=0;i<121;i++)cells[order[i]].className=i<count?"chunk-ready":i<count+5?"chunk-pending":"";}
 const animate=(from,to,ms,label)=>new Promise(resolve=>{const start=performance.now();function tick(now){const t=Math.min(1,(now-start)/ms);progress(from+(to-from)*t,label);if(t<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
 try{
  await animate(0,10,250,"Initializing world...");
  await Promise.all([preloadWorldAssets(),animate(10,30,500,"Loading assets...")]);
  const {prepareGame}=await import("./game.js?v=122");$("#world-loading-note").textContent="Generating and restoring voxel chunks";
  activeGame=await prepareGame($("#game-canvas"),currentWorld,p=>progress(30+p*65,"Generating terrain..."));
  await animate(95,100,250,"Preparing spawn...");
  saveCurrent(); // Register the world before gameplay can create chunk edits.
  navigator.storage?.persist?.().catch(()=>{});
  next.style.display="none";$("#game-screen").hidden=false;hasEnteredGameplay=false;activeGame.start();$("#pause-menu").hidden=true;$("#game-help")?.removeAttribute("hidden");
  clearInterval(autosave);autosave=setInterval(async()=>{try{saveCurrent();await activeGame?.flush();}catch(e){$("#save-error").textContent=e.message;}},15000);
 }catch(error){activeGame?.dispose();activeGame=null;$("#world-loading-stage").textContent="World loading failed";$("#world-loading-note").textContent=error.message+" — Return and retry.";console.warn(error);}
 finally{worldLoadRunning=false;$("#world-loading-back").hidden=false;}

}
function saveWorldDraft(){const name=$("#world-name").value.trim();const status=$("#world-status");status.hidden=false;if(!name){status.textContent="Enter a world name first.";$("#world-name").focus();return;}const seed=$("#world-seed").value.trim()||String(Math.floor(Math.random()*2147483647));currentWorld={id:crypto.randomUUID(),name,seed,generatorVersion:4,...worldSettings,updated:Date.now()};localStorage.setItem("craft-world-draft",JSON.stringify(currentWorld));beginWorldLoading(name);}
next.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;clickSound();if(b.dataset.tab)selectWorldTab(b.dataset.tab);else if(b.dataset.setting)cycleWorld(b.dataset.setting);else if(b.id==="world-create")saveWorldDraft();else if(b.id==="world-loading-back"){menuPanel("menu-play-panel");if(menuMotion&&!reducedMotion)menuVoxels?.start();}else if(b.id==="menu-play"){menuPanel("world-list-panel");renderWorlds();}else if(b.id==="menu-skins"){menuPanel("skin-panel");renderSkinMenu($("#skin-options"));}else if(b.id==="menu-settings")openSettings("main");else if(b.classList.contains("menu-back"))menuPanel("menu-home");else if(b.id==="menu-sound"){menuSound=!menuSound;localStorage.setItem("craft-ui-sound",menuSound?"on":"off");updateMenuSettings();}else if(b.id==="menu-motion"){menuMotion=!menuMotion;localStorage.setItem("craft-menu-motion",menuMotion?"on":"off");if(menuMotion&&!reducedMotion)menuVoxels?.start();else menuVoxels?.stop();updateMenuSettings();}});
updateMenuSettings();
populateStars();
start();

const settingDefaults={renderDistance:3,fov:75,resolution:100,fps:60,vsync:true,fog:true,particles:true,uiVolume:65,sensitivity:100,invertY:false,sprintFov:true,crosshair:true,showFPS:false,showCoords:false};
let prefs;try{prefs={...settingDefaults,...JSON.parse(localStorage.getItem("craft-settings")||"{}")};}catch{prefs={...settingDefaults};}
window.craftSettings=prefs;
const settingGroups={Video:[["renderDistance","Render Distance",2,8,1," chunks"],["fov","Field of View",60,100,1,"°"],["resolution","Render Resolution",50,100,10,"%"],["fps","Frame Rate Limit",30,240,6," FPS"],["vsync","VSync (display sync)"],["showFPS","Show FPS Counter"],["showCoords","Show Coordinates"],["fog","Distance Fog"],["particles","Block Particles"]],Audio:[["uiVolume","UI Volume",0,100,5,"%"],["menuSound","UI Sounds"]],Controls:[["sensitivity","Mouse Sensitivity",25,200,5,"%"],["invertY","Invert Mouse Y"]],Gameplay:[["sprintFov","Sprint FOV Effect"],["crosshair","Crosshair"]],Accessibility:[["menuMotion","Menu Background Animation"]]};
let settingsOrigin="main",settingsTab="Video";
function applyPrefs(){localStorage.setItem("craft-settings",JSON.stringify(prefs));window.craftSettings=prefs;document.querySelector(".game-crosshair").style.visibility=prefs.crosshair?"visible":"hidden";activeGame?.applySettings?.();updateMenuSettings();}
function openSettings(origin){settingsOrigin=origin;settingsTab="Video";$("#global-settings").hidden=false;renderSettings();}
const settingsDescriptions={renderDistance:"How far the world is loaded around you.",fov:"Adjust how much of the world fits on screen.",resolution:"Lower internal resolution for better performance.",fps:"Choose a frame limit or Device MAX.",vsync:"Synchronize rendering with your display.",showFPS:"Display actual rendered frames per second.",showCoords:"Display your current block position (X, Y, Z).",fog:"Blend distant terrain into the sky.",particles:"Show debris when breaking blocks.",uiVolume:"Adjust menu and interface sound volume.",menuSound:"Play sounds when interacting with menus.",sensitivity:"Adjust mouse look speed.",invertY:"Reverse vertical mouse movement.",sprintFov:"Widen the view while sprinting.",crosshair:"Show the aiming reticle.",menuMotion:"Animate the background of the main menu."};
const settingsIcons={Video:"▣",Audio:"♫",Controls:"⌖",Gameplay:"◇",Accessibility:"◉"};
function renderSettings(){
 const nav=$("#settings-tabs"),content=$("#settings-content");nav.replaceChildren();content.replaceChildren();
 for(const name of Object.keys(settingGroups)){const b=document.createElement("button");b.className="settings-tab"+(name===settingsTab?" selected":"");b.setAttribute("aria-pressed",String(name===settingsTab));const icon=document.createElement("span");icon.className="settings-icon";icon.textContent=settingsIcons[name];const label=document.createElement("span");label.textContent=name;b.append(icon,label);b.onclick=()=>{settingsTab=name;renderSettings();};nav.append(b);}
 const title=document.createElement("h3");title.textContent=settingsTab+" Settings";content.append(title);
 for(const [key,label,min,max,step,suffix] of settingGroups[settingsTab]){
  const row=document.createElement("div");row.className="setting-row";
  const info=document.createElement("div");info.className="setting-info";const name=document.createElement("label");name.textContent=label;const desc=document.createElement("small");desc.textContent=settingsDescriptions[key]||"";info.append(name,desc);row.append(info);
  if(min!==undefined){
   const control=document.createElement("div");control.className="setting-slider";
   const input=document.createElement("input");input.type="range";input.min=min;input.max=max;input.step=step;input.value=prefs[key];input.setAttribute("aria-label",label);
   const value=document.createElement("output");const refresh=()=>{value.textContent=key==="fps"&&prefs[key]===240?"Device MAX":prefs[key]+suffix;input.style.setProperty("--fill",((Number(input.value)-min)/(max-min)*100)+"%");};
   refresh();input.oninput=()=>{prefs[key]=Number(input.value);refresh();applyPrefs();};control.append(input,value);row.append(control);
  }else{
   const b=document.createElement("button");b.className="settings-switch";b.setAttribute("role","switch");b.setAttribute("aria-label",label);
   const get=()=>key==="menuSound"?menuSound:key==="menuMotion"?menuMotion:prefs[key];
   const refresh=()=>{b.setAttribute("aria-checked",String(!!get()));b.textContent="";const state=document.createElement("span");state.className="switch-state";state.textContent=get()?"ON":"OFF";b.append(state);};refresh();
   b.onclick=()=>{if(key==="menuSound"){menuSound=!menuSound;localStorage.setItem("craft-ui-sound",menuSound?"on":"off");}else if(key==="menuMotion"){menuMotion=!menuMotion;localStorage.setItem("craft-menu-motion",menuMotion?"on":"off");if(settingsOrigin==="main"){if(menuMotion&&!reducedMotion)menuVoxels?.start();else menuVoxels?.stop();}}else prefs[key]=!prefs[key];refresh();applyPrefs();};row.append(b);
  }content.append(row);
 }
}
$("#settings-done").onclick=()=>{$("#global-settings").hidden=true;};$("#settings-reset").onclick=()=>{prefs={...settingDefaults};menuSound=true;menuMotion=true;localStorage.setItem("craft-ui-sound","on");localStorage.setItem("craft-menu-motion","on");applyPrefs();renderSettings();};applyPrefs();


// Suppress browser menus and shortcuts when the browser permits cancellation.
document.addEventListener("contextmenu",e=>e.preventDefault(),true);
window.addEventListener("keydown",e=>{if(e.code==="F12"||(e.ctrlKey&&e.shiftKey&&["KeyI","KeyJ","KeyC"].includes(e.code))||(e.metaKey&&e.altKey&&["KeyI","KeyJ","KeyC"].includes(e.code))){e.preventDefault();e.stopPropagation();}},true);



