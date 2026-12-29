// Custom 3D Sandai Kitetsu-inspired katana & matching lacquered scabbard
// Built directly from the user's reference image:
//   - Curved blade with glossy black spine, vivid crimson flame-wave hamon, bright silver edge
//   - Brushed gold habaki collar & notched circular gold tsuba handguard
//   - Glossy black hilt with two crimson bands, gold menuki emblem & gold kashira cap
//   - Matching black scabbard with 3 gold plum-blossom crests, crimson wraps & hanging red tassels
import * as THREE from 'three';

function makeBladeTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');

  // Bright polished steel cutting edge (bottom half -> +Y edge after mapping)
  const steelGrad = ctx.createLinearGradient(0, 0, 0, 128);
  steelGrad.addColorStop(0.0, '#101215');
  steelGrad.addColorStop(0.32, '#14161b');
  steelGrad.addColorStop(0.68, '#d4dbe2');
  steelGrad.addColorStop(1.0, '#f4f7fa');
  ctx.fillStyle = steelGrad;
  ctx.fillRect(0, 0, 512, 128);

  // Vivid crimson flame-wave hamon (midare-ba) dividing black spine & silver edge
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 68);
  for (let x = 512; x >= 0; x -= 8) {
    const t = x / 512;
    const wave =
      Math.sin(t * Math.PI * 22) * 14 +
      Math.sin(t * Math.PI * 46 + 1.1) * 7 +
      Math.cos(t * Math.PI * 11) * 5;
    ctx.lineTo(x, 60 + wave);
  }
  ctx.closePath();
  ctx.fillStyle = '#c4161c';
  ctx.fill();

  // Dark obsidian-black mune/spine covering upper ~34px with wavy border inside the red
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 42);
  for (let x = 512; x >= 0; x -= 8) {
    const t = x / 512;
    const wave = Math.sin(t * Math.PI * 22) * 7 + Math.cos(t * Math.PI * 44) * 3;
    ctx.lineTo(x, 38 + wave);
  }
  ctx.closePath();
  ctx.fillStyle = '#0d0f12';
  ctx.fill();

  // Crisp bright highlight line along the silver cutting edge
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(0, 118, 512, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeScabbardTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  // Glossy black lacquer base
  ctx.fillStyle = '#0c0e11';
  ctx.fillRect(0, 0, 512, 128);

  // Subtle vertical lacquer sheen
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.12)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);

  // 3 Golden 7-dot plum-blossom *mon* crests spaced neatly along the scabbard
  const crestXs = [105, 255, 405];
  crestXs.forEach((cx) => {
    const cy = 64;
    ctx.fillStyle = '#e5b93a';
    ctx.beginPath(); ctx.arc(cx, cy, 4.6, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 10.5, cy + Math.sin(a) * 10.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCurvedGeometry(length, segs, curveAmt, heightFn, widthFn) {
  const pos = [];
  const uvs = [];
  const idx = [];
  const ringPts = 6; // hex cross-section (sharp edge at bottom, flat spine at top)

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * length;
    // Authentic katana upward sori curve
    const yOff = t * t * curveAmt;
    const h = heightFn(t);
    const w = widthFn(t);

    // Cross-section from spine (top, v=0) around both sides to sharp edge (bottom, v=1)
    const profile = [
      [0, h * 0.5, 0.0],          // spine top
      [w * 0.5, h * 0.12, 0.35],  // right ridge
      [0.001, -h * 0.5, 1.0],     // sharp edge
      [-0.001, -h * 0.5, 1.0],    // sharp edge back
      [-w * 0.5, h * 0.12, 0.35], // left ridge
      [0, h * 0.5, 0.0],          // close spine
    ];
    for (let p = 0; p < ringPts; p++) {
      pos.push(profile[p][0], yOff + profile[p][1], z);
      uvs.push(t, 1.0 - profile[p][2]);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let p = 0; p < ringPts - 1; p++) {
      const a = i * ringPts + p;
      const b = a + 1;
      const c = (i + 1) * ringPts + p;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildSandaiKitetsu() {
  const lacquerBlack = new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.22, metalness: 0.28 });
  const crimsonCord = new THREE.MeshStandardMaterial({ color: 0xc2141a, roughness: 0.65, metalness: 0.04 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd8ae48, roughness: 0.28, metalness: 0.88 });
  const bladeMat = new THREE.MeshStandardMaterial({
    map: makeBladeTexture(),
    roughness: 0.16,
    metalness: 0.82,
    side: THREE.DoubleSide,
  });
  const sayaMat = new THREE.MeshStandardMaterial({
    map: makeScabbardTexture(),
    roughness: 0.22,
    metalness: 0.22,
  });

  // =========================================================================
  // 1. SWORD (Origin at center of hilt grip; blade extends along +Z)
  // =========================================================================
  const sword = new THREE.Group();
  sword.name = 'SandaiKitetsuSword';

  // Glossy black hilt (tsuka)
  const hiltGeo = new THREE.CylinderGeometry(0.017, 0.019, 0.25, 10);
  hiltGeo.rotateX(Math.PI / 2);
  hiltGeo.scale(0.82, 1.18, 1.0);
  const hilt = new THREE.Mesh(hiltGeo, lacquerBlack);
  hilt.position.z = -0.02;
  hilt.castShadow = true;
  sword.add(hilt);

  // Two bright crimson collar bands on hilt
  [-0.09, 0.06].forEach((bz) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.022, 12), crimsonCord);
    band.rotation.x = Math.PI / 2;
    band.scale.set(0.85, 1.22, 1.0);
    band.position.z = bz;
    sword.add(band);
  });

  // Small gold menuki emblem on both sides of the hilt
  [-0.016, 0.016].forEach((mx) => {
    const menuki = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), goldMat);
    menuki.scale.set(0.4, 1.0, 1.4);
    menuki.position.set(mx, 0, -0.015);
    sword.add(menuki);
  });

  // Gold kashira pommel cap
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.019, 0.032, 10), goldMat);
  pommel.rotation.x = Math.PI / 2;
  pommel.scale.set(0.84, 1.22, 1.0);
  pommel.position.z = -0.145;
  sword.add(pommel);

  // Ornate notched circular gold tsuba handguard
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.012, 16), goldMat);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.z = 0.108;
  const tsubaRim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.009, 6, 12), goldMat);
  tsubaRim.position.z = 0.108;
  sword.add(tsuba, tsubaRim);

  // Brushed gold habaki blade collar
  const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.040, 0.034), goldMat);
  habaki.position.z = 0.130;
  sword.add(habaki);

  // Curved katana blade with crimson flame-wave hamon & mirror silver edge
  const bladeGeo = buildCurvedGeometry(
    0.84,
    20,
    0.048,
    (t) => (t < 0.88 ? 0.034 - t * 0.006 : (0.034 - 0.88 * 0.006) * (1.0 - (t - 0.88) / 0.125)),
    (t) => (t < 0.88 ? 0.0085 - t * 0.002 : 0.003)
  );
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.z = 0.142;
  blade.castShadow = true;
  sword.add(blade);

  // =========================================================================
  // 2. MATCHING SCABBARD (Origin at mouth; body extends along -Z)
  // =========================================================================
  const scabbard = new THREE.Group();
  scabbard.name = 'SandaiKitetsuScabbard';

  const sayaGeo = buildCurvedGeometry(
    0.88,
    18,
    0.052,
    () => 0.046,
    () => 0.026
  );
  sayaGeo.rotateY(Math.PI); // extend along -Z behind the hip
  const saya = new THREE.Mesh(sayaGeo, sayaMat);
  saya.castShadow = true;
  scabbard.add(saya);

  // Gold koiguchi mouth collar & kojiri end cap
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.050, 0.032), goldMat);
  mouth.position.set(0, 0, -0.016);
  const endCap = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.050, 0.056), goldMat);
  endCap.position.set(0, 0.050, -0.86);
  endCap.rotation.x = 0.11;
  scabbard.add(mouth, endCap);

  // Two bright crimson sageo cord wraps around the scabbard
  [[-0.14, 0.002, 0.088], [-0.58, 0.023, 0.046]].forEach(([cz, cy, len]) => {
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, len, 12), crimsonCord);
    wrap.rotation.x = Math.PI / 2;
    wrap.scale.set(0.68, 1.0, 1.02);
    wrap.position.set(0, cy, cz);
    scabbard.add(wrap);
  });

  // Dangling dual crimson tassels hanging from upper cord wrap
  const tasselGroup = new THREE.Group();
  tasselGroup.position.set(0.018, -0.01, -0.17);
  [-0.016, 0.016].forEach((ox) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 5), crimsonCord);
    cord.position.set(ox, -0.12, -0.03);
    cord.rotation.x = 0.20;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.095, 7), crimsonCord);
    tuft.position.set(ox, -0.26, -0.06);
    tasselGroup.add(cord, tuft);
  });
  scabbard.add(tasselGroup);

  return { sword, scabbard, tasselGroup };
}
