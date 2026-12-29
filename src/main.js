import * as THREE from 'three';
import { loadHorseMesh, Horse } from './horse/Horse.js';
import { CELL } from './horse/bakefile.js';
import { Locomotion } from './horse/Locomotion.js';
import { Hair } from './horse/Hair.js';
import { COATS, setCoat } from './horse/coat.js';
import { addFacialHairs } from './horse/FacialHairs.js';
import { loadMountedSamurai } from './samurai/Rider.js';
import { createTsushimaWorld } from './world/TsushimaWorld.js';
import { createWarlordBoss } from './combat/WarlordBoss.js';
import { createBloodFX } from './combat/BloodFX.js';
import { createBossAudio } from './combat/BossMusic.js';

const loaderEl = document.getElementById('loader');
const loaderStatus = document.getElementById('loader-status');
const loaderBar = document.getElementById('loader-bar');
function setProgress(msg, pct) {
  if (loaderStatus) loaderStatus.textContent = msg;
  if (loaderBar) loaderBar.style.width = `${pct}%`;
}

// =========================================================================
// 1. RENDERER, SCENE, CAMERA & TSUSHIMA WORLD
// =========================================================================
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.2, 2600);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

setProgress('Forging valleys & mountains…', 14);
const world = createTsushimaWorld(scene, renderer, camera);
const { WATER_LEVEL, WEATHER_MODES, getTerrainHeight, getGroundHeight, resolveTempleCollisions, colliders, shrines } = world;

// =========================================================================
// 2. REAL SCULPTED THOROUGHBRED HORSE (CELL.low = 177k tris, fast 60 FPS!)
// =========================================================================
setProgress('Awakening Thoroughbred steed…', 26);
const baked = await loadHorseMesh(CELL.low, (p) => {
  setProgress('Awakening Thoroughbred steed…', Math.round(24 + (p || 0) * 18));
});

const COAT_KEYS = ['bay', 'black', 'chestnut', 'dappleGrey', 'palomino'].filter((k) => COATS[k]);
let coatIdx = 0;

const horse = new Horse(baked, { coat: COAT_KEYS[0] });
scene.add(horse.group);
const loco = new Locomotion(horse);
const hair = new Hair(horse, { color: '#17100c', density: 0.55 });
const facial = addFacialHairs(horse);
scene.add(hair.group);

// Initialize mselin/horse locomotion in pure flat (y=0) space facing the Temple of the Crimson Dragon!
const SPAWN_YAW = 0.14;
let locoX = 0, locoZ = 0, locoYaw = SPAWN_YAW - Math.PI / 2;
horse.group.position.set(locoX, 0, locoZ);
horse.group.rotation.set(0, locoYaw, 0);
loco.yaw = locoYaw;
loco.resetFeet();
horse.group.updateMatrixWorld(true);

// Warm up hair simulation so mane/tail sit naturally from frame 1
const initVel = new THREE.Vector3();
for (let i = 0; i < 24; i++) hair.update(1 / 60, initVel, world.getSunDir().clone().negate());

// =========================================================================
// 3. REAL AAA RIGGED 3D SAMURAI (tpose.fbx + textures.glb PBR!)
// =========================================================================
let rider = null;
try {
  rider = await loadMountedSamurai(horse, scene, setProgress);
} catch (err) {
  console.error('Samurai rider load failed:', err);
}

// =========================================================================
// 3B. LEVEL 1 BOSS (Khotun Khan), BLOOD VFX & INTENSE TAIKO BATTLE MUSIC
// =========================================================================
const templeShrine = shrines[0];
const tYaw = Math.atan2(2.0 - templeShrine.x, 0.0 - templeShrine.z);
const bCos = Math.cos(tYaw), bSin = Math.sin(tYaw);
// Seated inside the temple stone dueling ring facing straight out the vermilion gate!
const bossSpawnX = templeShrine.x + 0.0 * bCos + 1.8 * bSin;
const bossSpawnZ = templeShrine.z - 0.0 * bSin + 1.8 * bCos;
const warlord = createWarlordBoss(scene, bossSpawnX, bossSpawnZ, getGroundHeight(bossSpawnX, bossSpawnZ), tYaw);
const bloodFX = createBloodFX(scene);
const bossAudio = createBossAudio();

const bossHud = document.getElementById('boss-hud');
const bossHpFill = document.getElementById('boss-hp-fill');
const playerHpWrap = document.getElementById('player-hp-wrap');
const playerHpFill = document.getElementById('player-hp-fill');
const damageFlash = document.getElementById('damage-flash');
const retryWrap = document.getElementById('retry-wrap');
const btnRetry = document.getElementById('btn-retry');

const PLAYER_MAX_HP = 100;
let playerHP = PLAYER_MAX_HP;
let playerDead = false;
let parryWindow = 0;
let dodgeTimer = 0;
let dodgeDirX = 0, dodgeDirZ = 0;
let hitstopTimer = 0;
let shakeAmount = 0;
let swingHitChecked = false;
let activeSwingTimer = 0;
let wasEngaged = false;
let damageFlashTimer = 0;

function unlockAudioAuto() {
  initAudio();
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}
window.addEventListener('pointerdown', unlockAudioAuto, { once: true });
window.addEventListener('keydown', unlockAudioAuto, { once: true });

// =========================================================================
// 4. PROCEDURAL AUDIO (Rain, Wind, Hooves, Shrine Chime, Horse Whistle)
// =========================================================================
let audioCtx = null, audioEnabled = false;
let windGainNode = null, windFilterNode = null, rainGainNode = null;
let lastHoofPhase = 0;

function initAudio() {
  if (audioCtx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AC();
  const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
  const out = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
    out[i] = last;
  }
  const rainSrc = audioCtx.createBufferSource();
  rainSrc.buffer = buf; rainSrc.loop = true;
  const rf = audioCtx.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 1150;
  rainGainNode = audioCtx.createGain(); rainGainNode.gain.value = 0;
  rainSrc.connect(rf); rf.connect(rainGainNode); rainGainNode.connect(audioCtx.destination);
  rainSrc.start();

  const windSrc = audioCtx.createBufferSource();
  windSrc.buffer = buf; windSrc.loop = true;
  windFilterNode = audioCtx.createBiquadFilter();
  windFilterNode.type = 'bandpass'; windFilterNode.frequency.value = 260; windFilterNode.Q.value = 2.2;
  windGainNode = audioCtx.createGain(); windGainNode.gain.value = 0;
  windSrc.connect(windFilterNode); windFilterNode.connect(windGainNode); windGainNode.connect(audioCtx.destination);
  windSrc.start();
}

function playHoofbeat(intensity, inWater) {
  if (!audioEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = inWater ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(inWater ? 210 + Math.random() * 60 : 110 + Math.random() * 22, now);
  osc.frequency.exponentialRampToValueAtTime(inWater ? 70 : 36, now + 0.08);
  g.gain.setValueAtTime(0.14 * intensity, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(g); g.connect(audioCtx.destination);
  osc.start(now); osc.stop(now + 0.095);
}

function playWhistle() {
  if (!audioEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(980, now);
  osc.frequency.exponentialRampToValueAtTime(1480, now + 0.14);
  osc.frequency.setValueAtTime(1320, now + 0.22);
  osc.frequency.exponentialRampToValueAtTime(1120, now + 0.42);
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.085, now + 0.05);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
  osc.connect(g); g.connect(audioCtx.destination);
  osc.start(now); osc.stop(now + 0.48);
}

function playSwordDraw() {
  if (!audioEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const osc2 = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = 'triangle';
  osc2.type = 'sine';
  osc.frequency.setValueAtTime(1600, now);
  osc.frequency.exponentialRampToValueAtTime(3400, now + 0.16);
  osc2.frequency.setValueAtTime(2400, now);
  osc2.frequency.exponentialRampToValueAtTime(4800, now + 0.22);
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.09, now + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
  osc.connect(g); osc2.connect(g); g.connect(audioCtx.destination);
  osc.start(now); osc2.start(now);
  osc.stop(now + 0.36); osc2.stop(now + 0.36);
}

function playSwordSlash() {
  if (!audioEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;
  const len = Math.floor(audioCtx.sampleRate * 0.18);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const flt = audioCtx.createBiquadFilter();
  flt.type = 'bandpass';
  flt.frequency.setValueAtTime(950, now);
  flt.frequency.exponentialRampToValueAtTime(280, now + 0.16);
  flt.Q.value = 1.6;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.16, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  src.connect(flt); flt.connect(g); g.connect(audioCtx.destination);
  src.start(now);
}

function playShrineChime() {
  if (!audioEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;
  [220, 330, 554.37].forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.08);
    g.gain.setValueAtTime(0.001, now + idx * 0.08);
    g.gain.linearRampToValueAtTime(0.09 / (idx + 1), now + idx * 0.08 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 3.2);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now + idx * 0.08); osc.stop(now + 3.3);
  });
}

// =========================================================================
// 5. CONTROLS, MOUNT/DISMOUNT/WHISTLE, HUD & MAIN LOOP
// =========================================================================
const keys = {};
let weatherIdx = 0;
let gustEnergy = 0;
let lowSpecFoliage = false;
let activeShrineIdx = 0;
let shrinesHonored = 0;

const HORSE_COLLIDE_R = 0.80;
const FOOT_COLLIDE_R = 0.42;
const MOUNT_RANGE = 4.2;

const horseState = { x: 2.0, z: 0.0, yaw: SPAWN_YAW, speed: 0, y: getGroundHeight(2.0, 0.0) };
const footState = { x: 2.0, z: 0.0, yaw: SPAWN_YAW, speed: 0, steer: 0, elapsed: 0, y: getGroundHeight(2.0, 0.0) };
let isMounted = true;
let horseWhistling = false;

let camYaw = 0.32, camPitch = 0.12, camDist = 5.4;
let isDragging = false, lastMouseX = 0, lastMouseY = 0, userOrbitedRecently = 6.0;

const hudTarget = document.getElementById('hud-target');
const hudDist = document.getElementById('hud-distance');
const hudProg = document.getElementById('hud-progress');
const gaitLabel = document.getElementById('gait-label');
const weatherSub = document.getElementById('weather-sub');
const btnMount = document.getElementById('btn-mount');
const btnSword = document.getElementById('btn-sword');
const banner = document.getElementById('banner');
const bannerSub = document.getElementById('banner-sub');
const bannerMain = document.getElementById('banner-main');
let bannerTimeout = null;

function showBanner(sub, main, dur = 3600) {
  bannerSub.textContent = sub; bannerMain.textContent = main;
  banner.classList.add('show');
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => banner.classList.remove('show'), dur);
}

function resolveColliders(obj, radius, fwdX, fwdZ, speedSign, extraCollider) {
  let hitHard = false;
  for (let pass = 0; pass < 3; pass++) {
    for (let ci = 0; ci < colliders.length; ci++) {
      const col = colliders[ci];
      const minD = col.r + radius;
      const dx = obj.x - col.x, dz = obj.z - col.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const dist = Math.sqrt(dSq) || 0.0001;
        const nx = dx / dist, nz = dz / dist;
        obj.x = col.x + nx * minD;
        obj.z = col.z + nz * minD;
        const inward = -(fwdX * speedSign * nx + fwdZ * speedSign * nz);
        if (inward > 0.62) hitHard = true;
      }
    }
    if (resolveTempleCollisions(obj, radius)) hitHard = true;
    if (extraCollider) {
      const minD = extraCollider.r + radius;
      const dx = obj.x - extraCollider.x, dz = obj.z - extraCollider.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const dist = Math.sqrt(dSq) || 0.0001;
        obj.x = extraCollider.x + (dx / dist) * minD;
        obj.z = extraCollider.z + (dz / dist) * minD;
      }
    }
  }
  return hitHard;
}

function toggleMount() {
  if (!rider) return;
  if (isMounted) {
    // Dismount safely to the horse's LEFT side
    const leftX = Math.cos(horseState.yaw);
    const leftZ = -Math.sin(horseState.yaw);
    footState.x = horseState.x + leftX * 1.18;
    footState.z = horseState.z + leftZ * 1.18;
    footState.yaw = horseState.yaw;
    footState.speed = 0;
    footState.steer = 0;
    resolveColliders(footState, FOOT_COLLIDE_R, 0, 1, 1, { x: horseState.x, z: horseState.z, r: 0.85 });
    footState.y = Math.max(WATER_LEVEL - 1.1, getGroundHeight(footState.x, footState.z));

    isMounted = false;
    horseWhistling = false;
    rider.setMounted(false);
    camDist = Math.min(camDist, 4.2);
    showBanner('On Foot', 'E near horse to Mount • E afar to Whistle', 2600);
  } else {
    const dist = Math.hypot(footState.x - horseState.x, footState.z - horseState.z);
    if (dist <= MOUNT_RANGE) {
      // Mount right back onto the saddle!
      isMounted = true;
      horseWhistling = false;
      rider.setMounted(true);
      camDist = Math.max(camDist, 5.0);
      showBanner('Mounted', 'Ride with WASD • Shift to Gallop', 2200);
    } else {
      // Whistle to call the horse over like Ghost of Tsushima!
      horseWhistling = true;
      playWhistle();
      showBanner('Calling Steed', 'Your horse is coming…', 2200);
    }
  }
  updateMountButton();
}

function updateMountButton() {
  if (!btnMount) return;
  if (isMounted) {
    btnMount.textContent = 'Dismount [E]';
  } else {
    const dist = Math.hypot(footState.x - horseState.x, footState.z - horseState.z);
    btnMount.textContent = dist <= MOUNT_RANGE ? 'Mount [E]' : `Whistle [E] (${Math.round(dist)}m)`;
  }
}

function toggleSword() {
  if (!rider) return;
  const next = !rider.isSwordDrawn();
  rider.setSwordDrawn(next);
  if (btnSword) btnSword.textContent = next ? 'Sheathe [Q]' : 'Draw Sword [Q]';
  playSwordDraw();
  showBanner(next ? 'Sandai Kitetsu Drawn' : 'Blade Sheathed', next ? 'Press F or Space to Slash' : 'Ready for travel', 2000);
}

function resetDuel() {
  playerHP = PLAYER_MAX_HP;
  playerDead = false;
  if (retryWrap) retryWrap.classList.remove('show');
  if (playerHpFill) playerHpFill.style.width = '100%';
  if (bossHpFill) bossHpFill.style.width = '100%';
  bloodFX.clearPools();
  warlord.reset();
  bossAudio.stop();
  wasEngaged = false;
  // Respawn samurai cleanly inside the front of the courtyard facing Khotun Khan!
  const rx = templeShrine.x + 11.2 * bSin;
  const rz = templeShrine.z + 11.2 * bCos;
  footState.x = rx; footState.z = rz;
  footState.y = getGroundHeight(rx, rz);
  footState.yaw = Math.atan2(warlord.boss.x - rx, warlord.boss.z - rz);
  footState.speed = 0;
  if (isMounted && rider) {
    isMounted = false;
    rider.setMounted(false);
  }
  if (rider && !rider.isSwordDrawn()) toggleSword();
  showBanner('Level 1 Duel', 'Strike Down Khotun Khan', 2600);
}
if (btnRetry) btnRetry.addEventListener('click', resetDuel);

function triggerSlash() {
  if (!rider || playerDead) return;
  if (!rider.isSwordDrawn()) {
    toggleSword();
    return;
  }
  const hitStep = rider.triggerSlash();
  if (hitStep) {
    playSwordSlash();
    swingHitChecked = false;
    activeSwingTimer = 0.28;
    // Check immediate close-range hit if blade cuts straight through Khotun Khan!
    const px = isMounted ? horseState.x : footState.x;
    const pz = isMounted ? horseState.z : footState.z;
    const py = isMounted ? horseState.y + 1.4 : footState.y + 1.15;
    const pYaw = isMounted ? horseState.yaw : footState.yaw;
    const dist = Math.hypot(warlord.boss.x - px, warlord.boss.z - pz);
    if (warlord.boss.alive && dist <= 3.65) {
      const fx = Math.sin(pYaw), fz = Math.cos(pYaw);
      const dx = (warlord.boss.x - px) / (dist || 1), dz = (warlord.boss.z - pz) / (dist || 1);
      if (fx * dx + fz * dz > 0.15 || dist < 1.9) {
        swingHitChecked = true;
        const crit = warlord.boss.state === 'stagger';
        const dmg = crit ? (hitStep === 3 ? 42 : 30) : (hitStep === 3 ? 28 : 18);
        const res = warlord.takeDamage(dmg, px, pz, hitStep === 3 || crit);
        bloodFX.spawnBloodBurst(warlord.boss.x, py + 0.12, warlord.boss.z, dx, dz, getGroundHeight(warlord.boss.x, warlord.boss.z), hitStep === 3 || crit || res === 'killed');
        bossAudio.playBloodCut(audioCtx, hitStep === 3 || crit);
        hitstopTimer = hitStep === 3 ? 0.085 : 0.052;
        shakeAmount = hitStep === 3 ? 0.34 : 0.20;
        if (bossHpFill) bossHpFill.style.width = `${(warlord.boss.hp / warlord.boss.maxHp) * 100}%`;
        if (res === 'killed') {
          bossAudio.stop();
          playShrineChime();
          bossHud?.classList.remove('show');
          playerHpWrap?.classList.remove('show');
          showBanner('Duel Won', 'Khotun Khan Defeated', 6000);
        }
      }
    }
  }
}

function triggerParry() {
  if (!rider || playerDead) return;
  if (!rider.isSwordDrawn()) toggleSword();
  parryWindow = 0.42;
}

function triggerDodge() {
  if (playerDead || isMounted || dodgeTimer > 0.1) return;
  dodgeTimer = 0.26;
  const rx = Math.cos(footState.yaw), rz = -Math.sin(footState.yaw);
  const side = (keys.KeyA || keys.ArrowLeft) ? 1 : ((keys.KeyD || keys.ArrowRight) ? -1 : 1);
  dodgeDirX = rx * side;
  dodgeDirZ = rz * side;
}

function triggerGuidingWind() { gustEnergy = 1.0; }
function cycleWeather() {
  weatherIdx = (weatherIdx + 1) % WEATHER_MODES.length;
  const m = WEATHER_MODES[weatherIdx];
  document.getElementById('btn-weather').textContent = `Weather: ${m.name} [G]`;
  weatherSub.textContent = m.sub;
  if (rainGainNode && audioEnabled) rainGainNode.gain.value = m.gloom > 0.5 ? 0.14 : 0.015;
}
function cycleCoat() {
  coatIdx = (coatIdx + 1) % COAT_KEYS.length;
  const k = COAT_KEYS[coatIdx];
  setCoat(horse.material, k);
  horse.setCoatColors(k);
  const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
  document.getElementById('btn-coat').textContent = `Coat: ${label} [B]`;
}
function toggleFoliage() {
  lowSpecFoliage = !lowSpecFoliage;
  world.setLowGrass(lowSpecFoliage);
  document.getElementById('btn-quality').textContent = lowSpecFoliage ? 'Grass: Low [L]' : 'Grass: High [L]';
}
function toggleAudio() {
  initAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  audioEnabled = !audioEnabled;
  const m = WEATHER_MODES[weatherIdx];
  if (rainGainNode) rainGainNode.gain.value = audioEnabled ? (m.gloom > 0.5 ? 0.14 : 0.02) : 0.0;
  if (windGainNode) windGainNode.gain.value = audioEnabled ? 0.18 : 0.0;
  document.getElementById('btn-audio').textContent = audioEnabled ? 'Audio: On [M]' : 'Audio: Off [M]';
}
function resetCamera() {
  const refYaw = isMounted ? horseState.yaw : footState.yaw;
  camYaw = refYaw + 0.65; camPitch = 0.14; camDist = isMounted ? 5.4 : 4.0; userOrbitedRecently = 2.5;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyE') toggleMount();
  if (e.code === 'KeyQ') toggleSword();
  if (e.code === 'KeyF' || e.code === 'Space') triggerSlash();
  if (e.code === 'KeyZ') triggerParry();
  if (e.code === 'KeyX') triggerDodge();
  if (e.code === 'Enter' && playerDead) resetDuel();
  if (e.code === 'KeyV') triggerGuidingWind();
  if (e.code === 'KeyG') cycleWeather();
  if (e.code === 'KeyB') cycleCoat();
  if (e.code === 'KeyL') toggleFoliage();
  if (e.code === 'KeyR') resetCamera();
  if (e.code === 'KeyC') document.body.classList.toggle('cinematic');
  if (e.code === 'KeyM') toggleAudio();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

renderer.domElement.addEventListener('contextmenu', (e) => { e.preventDefault(); triggerParry(); });
renderer.domElement.addEventListener('mousedown', (e) => {
  if (e.button === 2) { triggerParry(); return; }
  isDragging = true; lastMouseX = e.clientX; lastMouseY = e.clientY;
});
window.addEventListener('mouseup', () => { isDragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!isDragging) return;
  camYaw -= (e.clientX - lastMouseX) * 0.0055;
  camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastMouseY) * 0.0045, 0.02, 0.85);
  lastMouseX = e.clientX; lastMouseY = e.clientY;
  userOrbitedRecently = 3.5;
});
window.addEventListener('wheel', (e) => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.006, 2.5, 16.0); }, { passive: true });

if (btnSword) btnSword.addEventListener('click', toggleSword);
if (btnMount) btnMount.addEventListener('click', toggleMount);
document.getElementById('btn-wind').addEventListener('click', triggerGuidingWind);
document.getElementById('btn-weather').addEventListener('click', cycleWeather);
document.getElementById('btn-coat').addEventListener('click', cycleCoat);
document.getElementById('btn-quality').addEventListener('click', toggleFoliage);
document.getElementById('btn-cinema').addEventListener('click', () => document.body.classList.toggle('cinematic'));
document.getElementById('btn-audio').addEventListener('click', toggleAudio);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

setProgress('Ready', 100);
setTimeout(() => loaderEl?.classList.add('hidden'), 150);
hudTarget.textContent = shrines[0].name;
hudProg.textContent = `Shrines Honored: 0 / ${shrines.length}`;
setTimeout(() => { triggerGuidingWind(); showBanner('Level 1 Arena • Follow the Wind', shrines[0].name); }, 650);

const clock = new THREE.Clock();
const windDir2D = new THREE.Vector2(0.7, 0.7);
const velVec = new THREE.Vector3();
const camTargetPos = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  // Juicy impact hitstop freeze on heavy blade cuts!
  if (hitstopTimer > 0) {
    hitstopTimer = Math.max(0, hitstopTimer - rawDt);
    renderer.render(scene, camera);
    return;
  }
  const dt = rawDt;

  if (parryWindow > 0) parryWindow = Math.max(0, parryWindow - dt);
  if (activeSwingTimer > 0) activeSwingTimer = Math.max(0, activeSwingTimer - dt);
  if (damageFlashTimer > 0) {
    damageFlashTimer = Math.max(0, damageFlashTimer - dt);
    if (damageFlash) damageFlash.style.opacity = `${Math.min(1, damageFlashTimer * 3.0)}`;
  }

  const fwdIn = playerDead ? 0 : (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const turnIn = playerDead ? 0 : (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
  const sprinting = !playerDead && !!(keys.ShiftLeft || keys.ShiftRight);

  // Determine horse's commanded speed/steer (player if mounted, whistle AI or idle if on foot)
  const horseCurY = getTerrainHeight(horseState.x, horseState.z);
  const horseInWater = horseCurY < WATER_LEVEL - 0.15;
  const horseWaterDrag = horseInWater ? 0.65 : 1.0;

  let desiredHorseSpeed = 0;
  let horseSteer = 0;
  let horseBacking = false;

  if (isMounted) {
    if (fwdIn > 0) desiredHorseSpeed = (sprinting ? 12.5 : 4.2) * horseWaterDrag;
    else if (fwdIn < 0) horseBacking = true;
    horseSteer = THREE.MathUtils.clamp(turnIn, -1, 1);
  } else if (horseWhistling) {
    const dx = footState.x - horseState.x;
    const dz = footState.z - horseState.z;
    const d = Math.hypot(dx, dz);
    if (d <= 2.7) {
      horseWhistling = false;
      desiredHorseSpeed = 0;
    } else {
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - horseState.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      horseSteer = THREE.MathUtils.clamp(diff * 2.2, -1, 1);
      desiredHorseSpeed = (d > 9 ? 9.5 : 4.8) * horseWaterDrag;
    }
  }

  // Step mselin/horse's biomechanical Locomotion in pure flat (y=0, rotZ=0) space!
  horse.group.position.set(locoX, 0, locoZ);
  horse.group.rotation.set(0, locoYaw, 0);
  horse.group.updateMatrixWorld(true);
  loco.yaw = locoYaw;
  loco.targetSpeed = desiredHorseSpeed;
  loco.steer = horseSteer;
  loco.update(dt);

  const stepDX = horse.group.position.x - locoX;
  const stepDZ = horse.group.position.z - locoZ;
  locoX = horse.group.position.x;
  locoZ = horse.group.position.z;
  locoYaw = loco.yaw;

  horseState.yaw = locoYaw + Math.PI / 2;
  let moveDX = stepDX;
  let moveDZ = stepDZ;
  const hFwdX = Math.sin(horseState.yaw), hFwdZ = Math.cos(horseState.yaw);
  if (horseBacking && loco.speed < 0.25) {
    const backSpd = 1.6 * horseWaterDrag;
    moveDX -= hFwdX * backSpd * dt;
    moveDZ -= hFwdZ * backSpd * dt;
    horseState.speed = -backSpd;
  } else {
    horseState.speed = loco.speed;
  }

  horseState.x = THREE.MathUtils.clamp(horseState.x + moveDX, -820, 820);
  horseState.z = THREE.MathUtils.clamp(horseState.z + moveDZ, -820, 820);
  const horseHitHard = resolveColliders(horseState, HORSE_COLLIDE_R, hFwdX, hFwdZ, horseState.speed >= 0 ? 1 : -1, null);
  if (horseHitHard) {
    loco.speed *= Math.max(0.0, 1.0 - 12.0 * dt);
    if (loco.speed < 0.3) loco.speed = 0;
    horseState.speed = loco.speed;
  }

  const targetHorseY = Math.max(WATER_LEVEL - 1.15, getGroundHeight(horseState.x, horseState.z));
  horseState.y += (targetHorseY - horseState.y) * Math.min(1, 18.0 * dt);
  const horseGroundY = horseState.y;
  const hFront = getGroundHeight(horseState.x + hFwdX * 1.1, horseState.z + hFwdZ * 1.1);
  const hBack = getGroundHeight(horseState.x - hFwdX * 1.1, horseState.z - hFwdZ * 1.1);
  const slopePitch = THREE.MathUtils.clamp(Math.atan2(hFront - hBack, 2.2) * 0.72, -0.35, 0.35);
  horse.group.position.set(horseState.x, horseGroundY, horseState.z);
  horse.group.rotation.set(0, locoYaw, slopePitch);

  horse.eyes.update(dt, loco);
  horse.group.updateMatrixWorld(true);
  velVec.set(hFwdX * horseState.speed, 0, hFwdZ * horseState.speed);
  hair.update(dt, velVec, world.getSunDir().clone().negate(), camera, renderer.domElement.height);
  facial.update(camera);

  // Update samurai on foot when dismounted
  let activeX = horseState.x, activeZ = horseState.z, activeGroundY = horseGroundY;
  let activeYaw = horseState.yaw, activeSpeed = Math.abs(horseState.speed), activeInWater = horseInWater;

  if (!isMounted && rider) {
    footState.elapsed = elapsed;
    const fGround = getGroundHeight(footState.x, footState.z);
    const fInWater = fGround < WATER_LEVEL - 0.15;
    const fDrag = fInWater ? 0.65 : 1.0;

    let wantFootSpd = 0;
    if (fwdIn > 0) wantFootSpd = (sprinting ? 6.2 : 2.6) * fDrag;
    else if (fwdIn < 0) wantFootSpd = -1.6 * fDrag;

    footState.speed += (wantFootSpd - footState.speed) * Math.min(1, 9.0 * dt);
    if (Math.abs(footState.speed) < 0.04 && fwdIn === 0) footState.speed = 0;
    footState.steer = THREE.MathUtils.clamp(turnIn, -1, 1);
    footState.yaw += footState.steer * dt * 2.2 * (footState.speed < -0.2 ? -1 : 1);

    const fFwdX = Math.sin(footState.yaw), fFwdZ = Math.cos(footState.yaw);
    const lungeSpd = rider.getSlashLungeSpeed ? rider.getSlashLungeSpeed() : 0;
    const totalFootMove = footState.speed + lungeSpd;
    footState.x = THREE.MathUtils.clamp(footState.x + fFwdX * totalFootMove * dt, -820, 820);
    footState.z = THREE.MathUtils.clamp(footState.z + fFwdZ * totalFootMove * dt, -820, 820);
    if (dodgeTimer > 0) {
      dodgeTimer = Math.max(0, dodgeTimer - dt);
      footState.x += dodgeDirX * 11.5 * dt;
      footState.z += dodgeDirZ * 11.5 * dt;
    }
    resolveColliders(footState, FOOT_COLLIDE_R, fFwdX, fFwdZ, totalFootMove >= 0 ? 1 : -1, { x: horseState.x, z: horseState.z, r: 0.85 });
    // Solid fighter-vs-boss collision so you don't walk through Khotun Khan!
    if (warlord.boss.alive) {
      const bdx = footState.x - warlord.boss.x, bdz = footState.z - warlord.boss.z;
      const bd = Math.hypot(bdx, bdz);
      if (bd < 1.25 && bd > 0.001) {
        footState.x = warlord.boss.x + (bdx / bd) * 1.25;
        footState.z = warlord.boss.z + (bdz / bd) * 1.25;
      }
    }

    const targetFootY = Math.max(WATER_LEVEL - 1.1, getGroundHeight(footState.x, footState.z));
    footState.y += (targetFootY - footState.y) * Math.min(1, 20.0 * dt);
    const footY = footState.y;
    rider.footGroup.position.set(footState.x, footY, footState.z);
    rider.footGroup.rotation.set(0, footState.yaw, 0);
    rider.footGroup.updateMatrixWorld(true);

    activeX = footState.x; activeZ = footState.z; activeGroundY = footY;
    activeYaw = footState.yaw; activeSpeed = Math.abs(footState.speed); activeInWater = fInWater;
    updateMountButton();
  }

  if (rider) rider.update(dt, loco, footState);

  // Update Level 1 Warlord Boss, Blood VFX, & Intense Battle Music!
  warlord.update(
    dt, elapsed, activeX, activeZ, !playerDead, getGroundHeight, resolveTempleCollisions,
    (bx, bz, dmg) => {
      if (playerDead || dodgeTimer > 0) return; // Clean dodge i-frames!
      if (parryWindow > 0) {
        // PERFECT PARRY! Sparks + steel clang + boss stagger!
        bossAudio.playParryClang(audioCtx);
        bloodFX.spawnParrySparks((bx + activeX) * 0.5, activeGroundY + 1.35, (bz + activeZ) * 0.5);
        warlord.triggerParryStagger();
        hitstopTimer = 0.075;
        shakeAmount = 0.25;
        showBanner('Parry!', 'Strike Now!', 1100);
        return;
      }
      // Player takes glaive cut + blood spray + damage flash!
      playerHP = Math.max(0, playerHP - dmg);
      if (playerHpFill) playerHpFill.style.width = `${(playerHP / PLAYER_MAX_HP) * 100}%`;
      damageFlashTimer = 0.36;
      shakeAmount = 0.32;
      hitstopTimer = 0.055;
      bloodFX.spawnBloodBurst(activeX, activeGroundY + 1.2, activeZ, activeX - bx, activeZ - bz, activeGroundY, true);
      bossAudio.playBloodCut(audioCtx, true);
      if (playerHP <= 0) {
        playerDead = true;
        bossAudio.stop();
        if (retryWrap) retryWrap.classList.add('show');
      }
    }
  );
  bloodFX.update(dt, getGroundHeight);

  // Show/hide Boss Duel HUD & Intense Taiko Music cleanly
  if (warlord.boss.engaged && warlord.boss.alive && !playerDead) {
    if (!wasEngaged) {
      wasEngaged = true;
      bossHud?.classList.add('show');
      playerHpWrap?.classList.add('show');
      unlockAudioAuto();
      bossAudio.start(audioCtx);
      showBanner('Level 1 Duel', 'Khotun Khan Awaits', 3000);
    }
  } else if (wasEngaged && !warlord.boss.engaged) {
    wasEngaged = false;
    bossHud?.classList.remove('show');
    playerHpWrap?.classList.remove('show');
    bossAudio.stop();
  }

  // Shrine guiding wind target tracks the active player
  const targetShrine = shrines[activeShrineIdx];
  const toX = targetShrine.x - activeX;
  const toZ = targetShrine.z - activeZ;
  const distToTarget = Math.hypot(toX, toZ);
  if (distToTarget > 0.1) windDir2D.set(toX / distToTarget, toZ / distToTarget);

  const arriveRadius = targetShrine.isTemple ? 22.0 : 15.0;
  if (!targetShrine.discovered && distToTarget < arriveRadius) {
    targetShrine.discovered = true;
    shrinesHonored++;
    hudProg.textContent = `Shrines Honored: ${shrinesHonored} / ${shrines.length}`;
    showBanner(targetShrine.isTemple ? 'Level 1 Fight Arena Reached' : 'Sanctuary Honored', targetShrine.name, 4600);
    playShrineChime();
    const nextIdx = shrines.findIndex((s) => !s.discovered);
    if (nextIdx !== -1) {
      activeShrineIdx = nextIdx;
      hudTarget.textContent = shrines[activeShrineIdx].name;
      setTimeout(triggerGuidingWind, 1500);
    } else {
      hudTarget.textContent = 'All Shrines Honored — Free Roam';
    }
  }
  hudDist.textContent = shrinesHonored < shrines.length
    ? `${targetShrine.isTemple ? 'Level 1 Arena' : 'Follow the wind'} • ${Math.round(distToTarget)} m`
    : `Roam Tsushima • ${Math.round(distToTarget)} m to ${targetShrine.name}`;

  if (isMounted) {
    gaitLabel.textContent = loco.standing ? 'Standing' : (horseInWater ? 'Wading' : loco.gaitName);
  } else {
    gaitLabel.textContent = activeSpeed < 0.15 ? 'On Foot • Idle' : (activeSpeed > 4.2 ? 'Sprinting' : 'Walking');
  }

  if (!loco.standing && Math.abs(horseState.speed) > 0.6) {
    const np = loco.phase % 1;
    if ((lastHoofPhase < 0.25 && np >= 0.25) || (lastHoofPhase < 0.72 && np >= 0.72)) {
      playHoofbeat(0.4 + Math.min(1, Math.abs(horseState.speed) / 12) * 0.6, horseInWater);
    }
    lastHoofPhase = np;
  }

  if (userOrbitedRecently > 0) userOrbitedRecently -= dt;
  if (!isDragging && userOrbitedRecently <= 0 && activeSpeed > 0.4) {
    let diff = activeYaw - camYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    camYaw += diff * Math.min(1, 2.6 * dt);
  }
  const camH = Math.cos(camPitch) * camDist;
  const camV = Math.sin(camPitch) * camDist;
  const tCamX = activeX - Math.sin(camYaw) * camH;
  const tCamZ = activeZ - Math.cos(camYaw) * camH;
  const lookH = isMounted ? 1.65 : 1.25;
  const tCamY = Math.max(activeGroundY + (isMounted ? 1.35 : 1.05) + camV, getGroundHeight(tCamX, tCamZ) + 1.15);
  camTargetPos.set(tCamX, tCamY, tCamZ);
  camera.position.lerp(camTargetPos, Math.min(1, 9.0 * dt));
  if (shakeAmount > 0.004) {
    camera.position.x += (Math.random() - 0.5) * shakeAmount;
    camera.position.y += (Math.random() - 0.5) * shakeAmount * 0.7;
    shakeAmount *= Math.max(0, 1 - 12.0 * dt);
  }
  camera.lookAt(activeX + Math.sin(activeYaw) * 0.3, activeGroundY + lookH, activeZ + Math.cos(activeYaw) * 0.3);

  gustEnergy = Math.max(0, gustEnergy - dt * 0.34);
  if (audioEnabled && windGainNode && windFilterNode) {
    windGainNode.gain.setTargetAtTime(0.16 + gustEnergy * 0.35 + Math.min(1, activeSpeed / 12) * 0.08, audioCtx.currentTime, 0.1);
    windFilterNode.frequency.setTargetAtTime(250 + gustEnergy * 380 + Math.min(1, activeSpeed / 12) * 90, audioCtx.currentTime, 0.2);
  }

  world.updateWorld(dt, elapsed, activeX, activeZ, activeGroundY, windDir2D, gustEnergy, weatherIdx, activeInWater, isMounted && !loco.standing, activeSpeed);
  renderer.render(scene, camera);
}

animate();
