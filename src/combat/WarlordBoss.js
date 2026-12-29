// Khotun Khan-inspired Mongol Warlord Boss sitting in meditation inside the
// Temple of the Crimson Dragon until approached, then rising for the Level 1 Duel!
// Features heavy iron lamellar armor, fur collar, plumed iron helm, stern bearded face,
// flowing dark war cape, and massive dragon-headed Guandao glaive with crimson tassel.
import * as THREE from 'three';

function makeWarlordFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  // Weathered olive-tan skin
  ctx.fillStyle = '#a87d5e';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle cheekbone / brow shading
  ctx.fillStyle = 'rgba(55,32,20,0.28)';
  ctx.fillRect(0, 72, 256, 24);
  // Fierce dark furrowed eyebrows
  ctx.fillStyle = '#181210';
  ctx.beginPath(); ctx.moveTo(46, 98); ctx.lineTo(114, 114); ctx.lineTo(110, 126); ctx.lineTo(42, 110); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(210, 98); ctx.lineTo(142, 114); ctx.lineTo(146, 126); ctx.lineTo(214, 110); ctx.closePath(); ctx.fill();
  // Piercing dark eyes
  ctx.fillStyle = '#eae6e0';
  ctx.beginPath(); ctx.ellipse(84, 126, 18, 9, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(172, 126, 18, 9, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#120d0a';
  ctx.beginPath(); ctx.arc(86, 126, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(170, 126, 7.5, 0, Math.PI * 2); ctx.fill();
  // Mustache & fierce goatee beard
  ctx.fillStyle = '#16110e';
  ctx.beginPath(); ctx.moveTo(128, 174); ctx.quadraticCurveTo(86, 170, 72, 224); ctx.lineTo(86, 226); ctx.quadraticCurveTo(100, 190, 128, 188);
  ctx.quadraticCurveTo(156, 190, 170, 226); ctx.lineTo(184, 224); ctx.quadraticCurveTo(170, 170, 128, 174); ctx.fill();
  ctx.beginPath(); ctx.ellipse(128, 226, 26, 28, 0, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeIronArmorTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d3336';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle riveted lamellar plates + gold edge trim
  for (let y = 0; y < 256; y += 24) {
    ctx.fillStyle = y % 48 === 0 ? '#3a4245' : '#262b2e';
    ctx.fillRect(0, y, 256, 20);
    ctx.fillStyle = '#141719';
    ctx.fillRect(0, y + 20, 256, 4);
    for (let x = 8; x < 256; x += 24) {
      ctx.fillStyle = '#707b7e';
      ctx.beginPath(); ctx.arc(x, y + 10, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeGuandaoBladeShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.05, 0.25);
  s.quadraticCurveTo(0.16, 0.55, 0.08, 0.92);
  s.quadraticCurveTo(0.02, 1.08, -0.02, 1.15); // sharp tip
  s.quadraticCurveTo(-0.08, 0.85, -0.05, 0.45);
  s.lineTo(-0.09, 0.34); // dorsal notch hook
  s.lineTo(-0.04, 0.22);
  s.lineTo(-0.03, 0);
  s.closePath();
  return s;
}

export function createWarlordBoss(scene, spawnX, spawnZ, spawnY, facingYaw) {
  const root = new THREE.Group();
  root.name = 'WarlordBoss';
  root.position.set(spawnX, spawnY, spawnZ);
  root.rotation.y = facingYaw;
  scene.add(root);

  const armorTex = makeIronArmorTexture();
  const ironMat = new THREE.MeshStandardMaterial({ map: armorTex, color: 0x9aa6a9, roughness: 0.44, metalness: 0.36, emissive: 0x161b1d, emissiveIntensity: 0.35 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x384044, roughness: 0.48, metalness: 0.38 });
  const furMat = new THREE.MeshStandardMaterial({ color: 0x3a3026, roughness: 0.96, metalness: 0.02 });
  const plumeMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.88 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4b164, roughness: 0.32, metalness: 0.72, emissive: 0x261d0a, emissiveIntensity: 0.25 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xa61c18, roughness: 0.62 });
  const faceMat = new THREE.MeshStandardMaterial({ map: makeWarlordFaceTexture(), roughness: 0.78 });
  const telegraphMat = new THREE.MeshBasicMaterial({ color: 0xff2820, transparent: true, opacity: 0.0, side: THREE.DoubleSide });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Towering 2.05m Khotun Khan proportions
  // Legs / Heavy Armored Skirt (tassets)
  const legL = new THREE.Group(); legL.position.set(0.20, 0.88, 0);
  const legR = new THREE.Group(); legR.position.set(-0.20, 0.88, 0);
  const thighGeo = new THREE.CylinderGeometry(0.16, 0.13, 0.46, 10);
  const shinGeo = new THREE.CylinderGeometry(0.12, 0.10, 0.46, 10);
  const bootGeo = new THREE.BoxGeometry(0.18, 0.12, 0.34);

  [legL, legR].forEach((lg) => {
    const th = new THREE.Mesh(thighGeo, darkIronMat); th.position.y = -0.22; th.castShadow = true;
    const sh = new THREE.Mesh(shinGeo, ironMat); sh.position.y = -0.62; sh.castShadow = true;
    const bt = new THREE.Mesh(bootGeo, darkIronMat); bt.position.set(0, -0.84, 0.06);
    lg.add(th, sh, bt);
    bodyPivot.add(lg);
  });

  // Torso & Broad Lamellar Cuirass
  const torso = new THREE.Group();
  torso.position.set(0, 0.90, 0);
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.68, 12), ironMat);
  chest.position.y = 0.34;
  chest.scale.set(1.18, 1.0, 0.78);
  chest.castShadow = true;
  torso.add(chest);

  // Heavy flared armored skirt/tassets with gold border
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.56, 0.72, 12, 1, true), ironMat);
  skirt.position.y = -0.18;
  skirt.scale.set(1.06, 1.0, 0.85);
  skirt.material.side = THREE.DoubleSide;
  skirt.castShadow = true;
  const skirtRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 6, 16), goldTrimMat);
  skirtRim.rotation.x = Math.PI / 2; skirtRim.position.y = -0.52; skirtRim.scale.set(1.06, 0.85, 1.0);
  torso.add(skirt, skirtRim);

  // Lion-head belt buckle & crimson waist tassel
  const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10), goldTrimMat);
  buckle.rotation.x = Math.PI / 2; buckle.position.set(0, 0.06, 0.26);
  const waistTassel = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 7), crimsonMat);
  waistTassel.position.set(0.12, -0.12, 0.30); waistTassel.rotation.x = Math.PI;
  torso.add(buckle, waistTassel);

  // Crossed iron chest straps
  const strap1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.09, 0.06), darkIronMat);
  strap1.position.set(0, 0.42, 0.26); strap1.rotation.z = 0.52;
  const strap2 = strap1.clone(); strap2.rotation.z = -0.52;
  torso.add(strap1, strap2);

  // Thick fur collar & billowing dark war cape
  const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 14), furMat);
  furCollar.rotation.x = Math.PI / 2; furCollar.position.set(0, 0.68, -0.02); furCollar.scale.set(1.22, 0.92, 0.88);
  const capeGeo = new THREE.PlaneGeometry(0.95, 1.48, 4, 5);
  const cape = new THREE.Mesh(capeGeo, furMat);
  cape.material.side = THREE.DoubleSide;
  cape.position.set(0, 0.02, -0.34);
  cape.rotation.x = 0.20;
  cape.castShadow = true;
  torso.add(furCollar, cape);

  // Huge winged Mongol Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pL = new THREE.Mesh(pauldronGeo, ironMat); pL.position.set(0.46, 0.62, 0); pL.rotation.z = -0.52; pL.scale.set(1.25, 0.85, 1.15);
  const pR = new THREE.Mesh(pauldronGeo, ironMat); pR.position.set(-0.46, 0.62, 0); pR.rotation.z = 0.52; pR.scale.set(1.25, 0.85, 1.15);
  pL.castShadow = pR.castShadow = true;
  torso.add(pL, pR);

  // Head + Stern Bearded Face + Plumed Iron Mongol Helm
  const head = new THREE.Group();
  head.position.set(0, 0.82, 0.02);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), faceMat);
  face.rotation.y = -Math.PI * 0.5;
  const helmDome = new THREE.Mesh(new THREE.SphereGeometry(0.215, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), ironMat);
  helmDome.position.y = 0.04; helmDome.castShadow = true;
  const helmBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.26, 0.08, 14), goldTrimMat);
  helmBrim.position.y = 0.05;
  const helmGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), crimsonMat);
  helmGem.position.set(0, 0.11, 0.22);
  const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.16), ironMat);
  cheekL.position.set(0.19, -0.05, -0.02);
  const cheekR = cheekL.clone(); cheekR.position.x = -0.19;
  // Layered flowing black horsehair plume (tapered locks fanning backward)
  const plumeGroup = new THREE.Group();
  plumeGroup.position.set(0, 0.22, -0.02);
  for (let i = 0; i < 4; i++) {
    const spread = (i - 1.5) * 0.055;
    const h = 0.28 + (i === 1 || i === 2 ? 0.07 : 0);
    const lock = new THREE.Mesh(new THREE.ConeGeometry(0.055, h, 7), plumeMat);
    lock.position.set(spread, 0.08, -0.14 - Math.abs(spread) * 0.5);
    lock.rotation.set(-2.05, spread * 0.9, 0);
    lock.castShadow = true;
    plumeGroup.add(lock);
  }
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 8), goldTrimMat);
  crest.position.set(0, 0.03, 0);
  plumeGroup.add(crest);
  head.add(face, helmDome, helmBrim, helmGem, cheekL, cheekR, plumeGroup);
  torso.add(head);

  // Arms
  const armL = new THREE.Group(); armL.position.set(0.46, 0.54, 0);
  const armR = new THREE.Group(); armR.position.set(-0.46, 0.54, 0);
  const uaGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.36, 9);
  const faGeo = new THREE.CylinderGeometry(0.09, 0.075, 0.36, 9);
  [armL, armR].forEach((ar) => {
    const ua = new THREE.Mesh(uaGeo, darkIronMat); ua.position.y = -0.18; ua.castShadow = true;
    const fa = new THREE.Mesh(faGeo, ironMat); fa.position.set(0, -0.48, 0.08); fa.rotation.x = -0.35; fa.castShadow = true;
    ar.add(ua, fa);
    torso.add(ar);
  });

  // Signature Massive Dragon-Headed GUANDAO / GLAIVE Polearm
  const weapon = new THREE.Group();
  weapon.name = 'WarlordGuandao';
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 2.35, 8), new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.78 }));
  shaft.castShadow = true;
  const dragonCollar = new THREE.Mesh(new THREE.SphereGeometry(0.09, 9, 8), darkIronMat);
  dragonCollar.position.y = 1.15; dragonCollar.scale.set(0.85, 1.35, 1.25);
  const bladeGeo = new THREE.ExtrudeGeometry(makeGuandaoBladeShape(), { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 1 });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, new THREE.MeshStandardMaterial({ color: 0xaab4ba, roughness: 0.24, metalness: 0.88 }));
  blade.position.set(0, 1.72, 0.01);
  blade.rotation.y = Math.PI * 0.5;
  blade.scale.set(1.35, 1.0, 1.0);
  blade.castShadow = true;
  const glaiveTassel = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.34, 7), crimsonMat);
  glaiveTassel.position.set(0, 1.04, 0.08); glaiveTassel.rotation.x = Math.PI;
  weapon.add(shaft, dragonCollar, blade, glaiveTassel);
  armR.add(weapon);

  // Subtle glowing attack telegraph ring under blade/feet during windup
  const teleRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 24), telegraphMat);
  teleRing.rotation.x = -Math.PI / 2;
  teleRing.position.y = 0.08;
  root.add(teleRing);

  // =========================================================================
  // COMBAT AI & STATE MACHINE
  // =========================================================================
  const MAX_HP = 140;
  const boss = {
    group: root,
    name: 'Khotun Khan',
    title: 'Warlord of the Crimson Dragon',
    x: spawnX,
    y: spawnY,
    z: spawnZ,
    yaw: facingYaw,
    hp: MAX_HP,
    maxHp: MAX_HP,
    state: 'meditating', // meditating | rising | idle | circle | windup | attack | recover | stagger | dead
    stateTimer: 0,
    attackKind: 0,       // 0 = cleave, 1 = sweep, 2 = thrust
    attackDidHit: false,
    alive: true,
    engaged: false,
    hitFlash: 0,
    stagger: 0,
    deathProgress: 0,
    knockVx: 0,
    knockVz: 0,
  };

  function reset() {
    boss.x = spawnX;
    boss.z = spawnZ;
    boss.y = spawnY;
    boss.yaw = facingYaw;
    boss.hp = MAX_HP;
    boss.state = 'meditating';
    boss.stateTimer = 0;
    boss.attackDidHit = false;
    boss.alive = true;
    boss.engaged = false;
    boss.hitFlash = 0;
    boss.stagger = 0;
    boss.deathProgress = 0;
    boss.knockVx = 0;
    boss.knockVz = 0;
    root.position.set(spawnX, spawnY, spawnZ);
    root.rotation.set(0, facingYaw, 0);
    bodyPivot.rotation.set(0, 0, 0);
    bodyPivot.position.set(0, 0, 0);
    telegraphMat.opacity = 0;
  }

  function takeDamage(amount, fromX, fromZ, stagger = false) {
    if (!boss.alive) return false;
    boss.hp = Math.max(0, boss.hp - amount);
    boss.hitFlash = 0.22;
    const dx = boss.x - fromX, dz = boss.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    boss.knockVx = (dx / d) * (stagger ? 5.2 : 2.8);
    boss.knockVz = (dz / d) * (stagger ? 5.2 : 2.8);

    if (boss.hp <= 0) {
      boss.alive = false;
      boss.state = 'dead';
      boss.stateTimer = 0;
      telegraphMat.opacity = 0;
      return 'killed';
    }
    if (stagger || boss.state === 'meditating' || (boss.state !== 'attack' && Math.random() < 0.6)) {
      boss.state = 'stagger';
      boss.stagger = stagger ? 1.35 : 0.48;
      telegraphMat.opacity = 0;
    }
    return 'hit';
  }

  function triggerParryStagger() {
    boss.state = 'stagger';
    boss.stagger = 1.5;
    boss.attackDidHit = true;
    telegraphMat.opacity = 0;
  }

  function update(dt, elapsed, playerX, playerZ, playerActive, getGroundHeight, resolveTempleCollisions, onBossHitPlayer) {
    const dx = playerX - boss.x;
    const dz = playerZ - boss.z;
    const dist = Math.hypot(dx, dz);
    const toPlayerYaw = Math.atan2(dx, dz);

    // Apply knockback velocity with solid temple wall collision!
    if (Math.hypot(boss.knockVx, boss.knockVz) > 0.05) {
      boss.x += boss.knockVx * dt;
      boss.z += boss.knockVz * dt;
      boss.knockVx *= Math.max(0, 1 - 8.5 * dt);
      boss.knockVz *= Math.max(0, 1 - 8.5 * dt);
      resolveTempleCollisions(boss, 0.72);
    }

    // Subtle red hit flash on iron cuirass
    if (boss.hitFlash > 0) {
      boss.hitFlash = Math.max(0, boss.hitFlash - dt);
      ironMat.emissive.setHex(0x9a1012);
      ironMat.emissiveIntensity = boss.hitFlash * 4.5;
    } else {
      ironMat.emissive.setHex(0x161b1d);
      ironMat.emissiveIntensity = 0.35;
    }

    // Cape flutter in the temple wind
    cape.rotation.x = 0.22 + Math.sin(elapsed * 2.8) * 0.08 + (boss.state === 'attack' ? 0.35 : 0);

    // State Machine
    boss.stateTimer += dt;
    let moveSpd = 0;
    let strafe = 0;

    if (boss.state === 'meditating') {
      // Dramatic seated meditation waiting for the samurai inside the temple!
      bodyPivot.position.y = -0.44 + Math.sin(elapsed * 1.4) * 0.015;
      legL.rotation.set(-1.35, 0.35, 0.2);
      legR.rotation.set(-1.35, -0.35, -0.2);
      torso.rotation.set(0.08, 0, 0);
      armL.rotation.set(-0.65, 0, 0.35);
      armR.rotation.set(-0.55, 0, -0.28);
      weapon.position.set(-0.22, -0.45, 0.38);
      weapon.rotation.set(0.18, 0, 0.12);
      telegraphMat.opacity = 0;

      if (playerActive && dist < 15.5) {
        boss.engaged = true;
        boss.state = 'rising';
        boss.stateTimer = 0;
      }
    } else if (boss.state === 'rising') {
      const t = Math.min(1, boss.stateTimer / 1.15);
      const ease = t * t * (3 - 2 * t);
      bodyPivot.position.y = -0.44 * (1 - ease);
      legL.rotation.set(-1.35 * (1 - ease), 0.35 * (1 - ease), 0.2 * (1 - ease));
      legR.rotation.set(-1.35 * (1 - ease), -0.35 * (1 - ease), -0.2 * (1 - ease));
      torso.rotation.set(0.08 * (1 - ease), 0, 0);
      armL.rotation.set(-0.65 * (1 - ease) - 0.3 * ease, 0, 0.35 * (1 - ease) + 0.15 * ease);
      armR.rotation.set(-0.55 * (1 - ease) - 0.85 * ease, 0, -0.28 * (1 - ease) - 0.22 * ease);
      weapon.position.set(-0.22 * (1 - ease), -0.45 * (1 - ease), 0.38 * (1 - ease) + 0.15 * ease);
      weapon.rotation.set(0.18 * (1 - ease) - 0.55 * ease, 0, 0.12 * (1 - ease));
      if (t >= 1) {
        boss.state = 'circle';
        boss.stateTimer = 0;
      }
    } else if (boss.state === 'dead') {
      boss.deathProgress = Math.min(1, boss.deathProgress + dt * 0.95);
      const p = boss.deathProgress;
      bodyPivot.position.y = -0.68 * p;
      bodyPivot.rotation.x = -1.35 * p * p;
      armR.rotation.set(-0.2, 0, -0.75 * p);
      telegraphMat.opacity = 0;
    } else {
      // Smoothly turn to face the samurai during combat
      let diff = toPlayerYaw - boss.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      boss.yaw += diff * Math.min(1, (boss.state === 'attack' ? 1.8 : 5.2) * dt);

      if (boss.state === 'stagger') {
        bodyPivot.position.y = -0.08;
        torso.rotation.set(-0.22, Math.sin(elapsed * 18) * 0.08, 0.1);
        armR.rotation.set(-0.2, 0, -0.75);
        armL.rotation.set(-0.3, 0, 0.55);
        telegraphMat.opacity = 0;
        boss.stagger -= dt;
        if (boss.stagger <= 0) {
          boss.state = 'circle';
          boss.stateTimer = 0;
        }
      }

      if (boss.state === 'circle') {
        bodyPivot.position.y = Math.abs(Math.sin(elapsed * 5.2)) * 0.04;
        legL.rotation.set(Math.sin(elapsed * 5.2) * 0.36, 0, 0);
        legR.rotation.set(-Math.sin(elapsed * 5.2) * 0.36, 0, 0);
        torso.rotation.set(0.12, -0.24, 0);
        armL.rotation.set(-0.35, 0, 0.22);
        armR.rotation.set(-0.95, 0, -0.22);
        weapon.position.set(0, -0.1, 0.24);
        weapon.rotation.set(0.92, 0, 0.18);
        telegraphMat.opacity = 0;

        if (dist > 3.6) moveSpd = dist > 8.5 ? 4.4 : 2.9;
        else strafe = Math.sin(elapsed * 1.1) > 0 ? 1.6 : -1.6;

        if (dist <= 4.1 && boss.stateTimer > 0.95) {
          boss.state = 'windup';
          boss.stateTimer = 0;
          boss.attackKind = Math.floor(Math.random() * 3);
          boss.attackDidHit = false;
        }
        // Reset engagement only if player leaves temple completely
        if (!playerActive || dist > 38) {
          boss.state = 'meditating';
          boss.engaged = false;
        }
      } else if (boss.state === 'windup') {
        // Dramatic telegraphed windup with glowing crimson ring (gives player time to Parry/Dodge!)
        const t = Math.min(1, boss.stateTimer / 0.62);
        telegraphMat.opacity = 0.25 + Math.sin(t * Math.PI * 5) * 0.25 + t * 0.35;
        teleRing.scale.setScalar(1.0 + t * 0.35);
        torso.rotation.set(-0.18 * t, -0.58 * t, 0);
        armR.rotation.set(-2.15 * t, 0, -0.45 * t);
        weapon.rotation.set(0.2 - 0.6 * t, 0, 0.25);
        if (boss.stateTimer >= 0.62) {
          boss.state = 'attack';
          boss.stateTimer = 0;
          moveSpd = 5.5;
        }
      } else if (boss.state === 'attack') {
        const t = Math.min(1, boss.stateTimer / 0.38);
        const s = Math.sin(t * Math.PI);
        telegraphMat.opacity = Math.max(0, 0.7 * (1 - t));
        torso.rotation.set(0.28 * s, 0.72 * (t - 0.3), 0);
        if (boss.attackKind === 0) {
          // Heavy Overhead Cleave
          armR.rotation.set(-2.2 + 2.4 * t, 0, -0.15);
          weapon.rotation.set(1.45 * t, 0, 0);
        } else {
          // Wide Crescent Sweep
          armR.rotation.set(-1.15, -1.2 + 2.4 * t, -0.4);
          weapon.rotation.set(1.5, 0, 0.3);
        }
        // Active hit window!
        if (!boss.attackDidHit && t > 0.22 && t < 0.72 && dist <= 3.7) {
          boss.attackDidHit = true;
          onBossHitPlayer?.(boss.x, boss.z, boss.attackKind === 0 ? 22 : 16);
        }
        if (boss.stateTimer >= 0.38) {
          boss.state = 'recover';
          boss.stateTimer = 0;
        }
      } else if (boss.state === 'recover') {
        telegraphMat.opacity = 0;
        torso.rotation.set(0.18, 0.22, 0);
        armR.rotation.set(-0.65, 0.15, -0.25);
        if (boss.stateTimer >= 0.58) {
          boss.state = 'circle';
          boss.stateTimer = 0;
        }
      }

      if (moveSpd !== 0 || strafe !== 0) {
        const fx = Math.sin(boss.yaw), fz = Math.cos(boss.yaw);
        const rx = Math.cos(boss.yaw), rz = -Math.sin(boss.yaw);
        boss.x += (fx * moveSpd + rx * strafe) * dt;
        boss.z += (fz * moveSpd + rz * strafe) * dt;
        resolveTempleCollisions(boss, 0.72);
      }
    }

    // Ground Khotun Khan cleanly on the exact temple courtyard floor!
    const targetY = getGroundHeight(boss.x, boss.z);
    boss.y += (targetY - boss.y) * Math.min(1, 18.0 * dt);
    root.position.set(boss.x, boss.y, boss.z);
    root.rotation.y = boss.yaw;
  }

  return {
    boss,
    group: root,
    reset,
    takeDamage,
    triggerParryStagger,
    update,
  };
}
