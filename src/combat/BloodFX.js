// Real-time arterial crimson blood spray droplets, persistent glistening
// stone-floor blood splatters, and bright golden metallic parry sparks!
import * as THREE from 'three';

function makeBloodPoolTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  // Soft irregular arterial blood pool with feathered organic dark crimson edge
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 46);
  g.addColorStop(0.0, 'rgba(64, 3, 6, 0.90)');
  g.addColorStop(0.52, 'rgba(98, 6, 9, 0.78)');
  g.addColorStop(1.0, 'rgba(84, 4, 7, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(64, 64, 46, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 24; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 14 + Math.random() * 44;
    const r = 2 + Math.random() * 8;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(80, 4, 8, 0.72)' : 'rgba(118, 8, 12, 0.62)';
    ctx.beginPath();
    ctx.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r * 1.4, r * 0.7, a, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBloodFX(scene) {
  // High-speed arterial blood droplet particles (Instanced/Points -> ultra fast!)
  const MAX_DROPS = 320;
  const dropPos = new Float32Array(MAX_DROPS * 3);
  const dropVel = new Float32Array(MAX_DROPS * 3);
  const dropLife = new Float32Array(MAX_DROPS);
  for (let i = 0; i < MAX_DROPS; i++) dropPos[i * 3 + 1] = -999;

  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
  const dropMat = new THREE.PointsMaterial({
    color: 0xa80b10,
    size: 0.16,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const dropPoints = new THREE.Points(dropGeo, dropMat);
  dropPoints.frustumCulled = false;
  scene.add(dropPoints);

  // Golden parry spark particles
  const MAX_SPARKS = 140;
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkVel = new Float32Array(MAX_SPARKS * 3);
  const sparkLife = new Float32Array(MAX_SPARKS);
  for (let i = 0; i < MAX_SPARKS; i++) sparkPos[i * 3 + 1] = -999;

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffd268,
    size: 0.18,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  scene.add(sparkPoints);

  // Persistent glistening crimson blood pools stamped onto temple courtyard stone
  const poolTex = makeBloodPoolTexture();
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
  });
  const poolGeo = new THREE.PlaneGeometry(0.88, 0.88);
  poolGeo.rotateX(-Math.PI / 2);
  const pools = [];
  const MAX_POOLS = 28;
  let poolCursor = 0;

  let dropCursor = 0;
  let sparkCursor = 0;

  function stampPool(x, y, z, scale = 1.0) {
    let mesh = pools[poolCursor];
    if (!mesh) {
      mesh = new THREE.Mesh(poolGeo, poolMat);
      scene.add(mesh);
      pools[poolCursor] = mesh;
    }
    mesh.position.set(x, y + 0.032 + Math.random() * 0.008, z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    mesh.scale.setScalar(scale * (0.75 + Math.random() * 0.65));
    poolCursor = (poolCursor + 1) % MAX_POOLS;
  }

  function spawnBloodBurst(x, y, z, dirX, dirZ, groundY, heavy = false) {
    const count = heavy ? 58 : 34;
    const baseLen = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / baseLen, nz = dirZ / baseLen;

    for (let i = 0; i < count; i++) {
      const idx = dropCursor;
      dropCursor = (dropCursor + 1) % MAX_DROPS;
      const spread = (Math.random() - 0.5) * 1.65;
      const spd = (heavy ? 5.2 : 3.8) + Math.random() * 4.8;
      dropPos[idx * 3] = x + (Math.random() - 0.5) * 0.28;
      dropPos[idx * 3 + 1] = y + (Math.random() - 0.5) * 0.35;
      dropPos[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.28;
      dropVel[idx * 3] = (nx + spread * nz) * spd;
      dropVel[idx * 3 + 1] = 1.2 + Math.random() * (heavy ? 4.8 : 3.4);
      dropVel[idx * 3 + 2] = (nz - spread * nx) * spd;
      dropLife[idx] = 0.55 + Math.random() * 0.55;
    }
    // Stamp glistening crimson blood pool(s) right on the temple stone!
    stampPool(x + nx * 0.6, groundY, z + nz * 0.6, heavy ? 1.45 : 0.95);
    if (heavy) stampPool(x + nx * 1.25 + (Math.random() - 0.5) * 0.6, groundY, z + nz * 1.25 + (Math.random() - 0.5) * 0.6, 0.85);
  }

  function spawnParrySparks(x, y, z) {
    for (let i = 0; i < 42; i++) {
      const idx = sparkCursor;
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      const a = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 6.5;
      sparkPos[idx * 3] = x;
      sparkPos[idx * 3 + 1] = y;
      sparkPos[idx * 3 + 2] = z;
      sparkVel[idx * 3] = Math.cos(a) * spd;
      sparkVel[idx * 3 + 1] = 1.5 + Math.random() * 4.5;
      sparkVel[idx * 3 + 2] = Math.sin(a) * spd;
      sparkLife[idx] = 0.28 + Math.random() * 0.30;
    }
  }

  function clearPools() {
    for (let i = 0; i < pools.length; i++) pools[i].position.y = -999;
  }

  function update(dt, getGroundHeight) {
    for (let i = 0; i < MAX_DROPS; i++) {
      if (dropLife[i] <= 0) continue;
      dropLife[i] -= dt;
      dropVel[i * 3 + 1] -= 13.5 * dt;
      dropPos[i * 3] += dropVel[i * 3] * dt;
      dropPos[i * 3 + 1] += dropVel[i * 3 + 1] * dt;
      dropPos[i * 3 + 2] += dropVel[i * 3 + 2] * dt;
      const gy = getGroundHeight(dropPos[i * 3], dropPos[i * 3 + 2]);
      if (dropPos[i * 3 + 1] <= gy + 0.03 || dropLife[i] <= 0) {
        dropLife[i] = 0;
        dropPos[i * 3 + 1] = -999;
      }
    }
    dropGeo.attributes.position.needsUpdate = true;

    for (let i = 0; i < MAX_SPARKS; i++) {
      if (sparkLife[i] <= 0) continue;
      sparkLife[i] -= dt;
      sparkVel[i * 3 + 1] -= 11.0 * dt;
      sparkPos[i * 3] += sparkVel[i * 3] * dt;
      sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
      sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
      if (sparkLife[i] <= 0) sparkPos[i * 3 + 1] = -999;
    }
    sparkGeo.attributes.position.needsUpdate = true;
  }

  return { spawnBloodBurst, spawnParrySparks, clearPools, update };
}
