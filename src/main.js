import { createVoxelRenderer } from "./voxels.js";
const $ = (selector) => document.querySelector(selector);
const root = $("#intro");
const loading = $("#loading-scene");
let voxels; try { voxels = createVoxelRenderer($("#voxel-canvas")); } catch (error) { console.warn("WebGL unavailable", error); }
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
let audioContext, dryGain, wetGain;
function prepareReverb() {
  if (audioContext) { audioContext.resume().catch(()=>{}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    audioContext = new AC();
    const source = audioContext.createMediaElementSource(revealAudio);
    dryGain = audioContext.createGain();
    wetGain = audioContext.createGain();
    const reverb = audioContext.createConvolver();
    const rate = audioContext.sampleRate, length = Math.floor(rate * 4);
    const impulse = audioContext.createBuffer(2,length,rate);
    for(let ch=0;ch<2;ch++){
      const data=impulse.getChannelData(ch);
      for(let i=0;i<length;i++) data[i]=(Math.random()*2-1)*Math.pow(1-i/length,2.1);
    }
    reverb.buffer=impulse;
    dryGain.gain.value=.82;wetGain.gain.value=.95;
    const echo=audioContext.createDelay(1); echo.delayTime.value=.24;
    const feedback=audioContext.createGain(); feedback.gain.value=.42;
    const echoLevel=audioContext.createGain(); echoLevel.gain.value=.32;
    source.connect(echo); echo.connect(feedback).connect(echo); echo.connect(echoLevel).connect(wetGain);
    source.connect(dryGain).connect(audioContext.destination);
    source.connect(reverb).connect(wetGain).connect(audioContext.destination);
    audioContext.resume().catch(()=>{});
  } catch(error){console.warn("Reverb unavailable",error);}
}
function revealDuration(){return Math.max(5100,Number.isFinite(revealAudio.duration)?revealAudio.duration*1000+4000:9100);}
document.addEventListener("pointerdown",prepareReverb,{once:true});
document.addEventListener("keydown",prepareReverb,{once:true});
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
  if(wetGain) wetGain.gain.value=0;
  revealAudio.currentTime = 0;
  soundButton.hidden = true;
}
function playReveal() {
  if (revealPlayed || state !== "studio") return;
  revealPlayed = true;
  prepareReverb();
  if(wetGain) wetGain.gain.value=.95;
  revealAudio.currentTime = 0;
  Promise.resolve(audioContext?.resume()).then(() => revealAudio.play()).catch(() => {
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
replay.addEventListener("click", () => {
  // Prime the media element during a trusted click for autoplay-restricted browsers.
  revealAudio.muted = true;
  revealAudio.play().then(() => {
    revealAudio.pause();
    revealAudio.currentTime = 0;
    revealAudio.muted = false;
  }).catch(() => { revealAudio.muted = false; });
  start();
});
populateStars();
start();
