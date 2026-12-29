// Grand multi-tiered Crimson Dragon Pagoda Temple & Level 1 Fight Arena
// Features:
//   - Walkable stone floor heights (getSurfaceHeight) so horse & samurai never sink!
//   - Broad stairs everywhere required: front gate, left/right flanks, rear overlook, & pagoda plinths
//   - Crisp botanical trees with individually drawn 5-pointed maple leaves, sakura petals & pine needles
//   - Real GLSL vertex-shader wind flutter on every single foliage branchlet card!
import * as THREE from 'three';

function makeShojiTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ffcb6e');
  grad.addColorStop(0.55, '#f09432');
  grad.addColorStop(1, '#a94816');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#24140e';
  ctx.lineWidth = 10;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.lineWidth = 5;
  for (let i = 1; i < 6; i++) {
    const p = (i / 6) * 256;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeSlateRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b2226';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? '#242f33' : '#161d21';
    ctx.fillRect(x, 0, 12, 256);
    ctx.fillStyle = '#0e1417';
    ctx.fillRect(x + 12, 0, 4, 256);
  }
  for (let y = 0; y < 256; y += 20) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, y, 256, 3);
    ctx.fillStyle = 'rgba(95,120,92,0.10)';
    if (Math.random() > 0.35) ctx.fillRect(Math.random() * 200, y + 3, 28 + Math.random() * 44, 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeMossStoneTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#47463e';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const off = ((y / 32) % 2) * 32;
    for (let x = -32; x < 256; x += 64) {
      const shade = 64 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${shade}, ${shade - 1}, ${shade - 8})`;
      ctx.fillRect(x + off + 2, y + 2, 60, 28);
    }
  }
  for (let i = 0; i < 55; i++) {
    ctx.fillStyle = `rgba(68, 88, 48, ${0.12 + Math.random() * 0.22})`;
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 20, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeMistTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 64, 10, 128, 64, 118);
  g.addColorStop(0, 'rgba(225,232,238,0.52)');
  g.addColorStop(0.55, 'rgba(205,216,226,0.22)');
  g.addColorStop(1, 'rgba(200,210,220,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGatePlaqueTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#180f0c';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#d4a648';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 172);
  ctx.strokeStyle = '#9c2419';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 212, 148);
  ctx.fillStyle = '#e5b858';
  ctx.font = 'bold 96px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('龍', 128, 102);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// High-res 512x512 individual maple leaf / sakura petal / pine needle branchlet textures
function drawMapleLeaf(ctx, x, y, size, ang, fill, vein) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = fill;
  ctx.beginPath();
  // Distinct 5-lobed serrated Japanese maple leaf silhouette
  const lobes = [
    [0, -1.0], [0.22, -0.45],
    [0.82, -0.58], [0.40, -0.10],
    [0.92, 0.25], [0.34, 0.28],
    [0.48, 0.72], [0.12, 0.45],
    [0, 0.62],
    [-0.12, 0.45], [-0.48, 0.72],
    [-0.34, 0.28], [-0.92, 0.25],
    [-0.40, -0.10], [-0.82, -0.58],
    [-0.22, -0.45],
  ];
  ctx.moveTo(lobes[0][0] * size, lobes[0][1] * size);
  for (let i = 1; i < lobes.length; i++) {
    ctx.lineTo(lobes[i][0] * size, lobes[i][1] * size);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = Math.max(0.8, size * 0.06);
  ctx.beginPath(); ctx.moveTo(0, size * 0.55); ctx.lineTo(0, -size * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, size * 0.1); ctx.lineTo(size * 0.65, -size * 0.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, size * 0.1); ctx.lineTo(-size * 0.65, -size * 0.4); ctx.stroke();
  ctx.restore();
}

function drawSakuraFlower(ctx, x, y, size, ang, fill, centerCol) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = fill;
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.52, size * 0.34, size * 0.50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = centerCol;
  ctx.beginPath(); ctx.arc(0, 0, size * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPineFan(ctx, x, y, size, ang, col1, col2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  for (let n = -7; n <= 7; n++) {
    const a = n * 0.16;
    ctx.strokeStyle = n % 2 === 0 ? col1 : col2;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(a) * size, -Math.cos(a) * size);
    ctx.stroke();
  }
  ctx.restore();
}

function makeBotanicalBranchTexture(kind) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Fine dark arching twigs branching from lower center
  ctx.strokeStyle = '#241812';
  ctx.lineCap = 'round';
  const twigs = [
    [[256, 480], [248, 320], [210, 180], [160, 75]],
    [[256, 460], [268, 300], [325, 175], [380, 90]],
    [[250, 340], [165, 270], [85, 215]],
    [[260, 320], [350, 260], [430, 210]],
    [[235, 230], [265, 145], [275, 65]],
  ];
  twigs.forEach((pts, ti) => {
    ctx.lineWidth = ti < 2 ? 7 : 4.5;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  });

  if (kind === 'maple') {
    const fills = ['#7e100c', '#a81e15', '#c82b1e', '#dc4624', '#921510'];
    for (let i = 0; i < 62; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.65) * 195;
      const x = 256 + Math.cos(a) * r;
      const y = 242 + Math.sin(a) * r * 0.86;
      const size = 20 + Math.random() * 20;
      const fill = fills[Math.floor(Math.random() * fills.length)];
      drawMapleLeaf(ctx, x, y, size, Math.random() * Math.PI * 2, fill, 'rgba(60,12,8,0.45)');
    }
  } else if (kind === 'sakura') {
    const fills = ['#d97494', '#ec9db7', '#f8c8d8', '#c65a7e'];
    for (let i = 0; i < 72; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.65) * 196;
      const x = 256 + Math.cos(a) * r;
      const y = 240 + Math.sin(a) * r * 0.86;
      const size = 14 + Math.random() * 14;
      drawSakuraFlower(ctx, x, y, size, Math.random() * Math.PI * 2, fills[Math.floor(Math.random() * fills.length)], '#f6d482');
    }
  } else {
    for (let i = 0; i < 48; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.62) * 185;
      const x = 256 + Math.cos(a) * r;
      const y = 246 + Math.sin(a) * r * 0.82;
      drawPineFan(ctx, x, y, 36 + Math.random() * 22, (Math.random() - 0.5) * 2.2, '#1b3822', '#2d5834');
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Graceful concave East-Asian pagoda roof with upturned corner eaves
function buildCurvedPagodaRoof(widthX, depthZ, height, flare = 0.24) {
  const segs = 4;
  const hw = widthX * 0.5;
  const hd = depthZ * 0.5;
  const pos = [];
  const uvs = [];
  const idx = [];

  for (let iy = 0; iy <= segs; iy++) {
    const v = iy / segs;
    const scale = 1.0 - v * 0.72;
    const yBase = Math.pow(v, 1.48) * height;
    const ring = [
      [-1, -1], [0, -1], [1, -1],
      [1, 0], [1, 1], [0, 1],
      [-1, 1], [-1, 0],
    ];
    for (let ir = 0; ir <= ring.length; ir++) {
      const [sx, sz] = ring[ir % ring.length];
      const isCorner = Math.abs(sx) + Math.abs(sz) === 2;
      const eaveLift = (1.0 - v) * (1.0 - v) * (isCorner ? flare * height * 2.2 : flare * height * 0.35);
      const flareOut = isCorner ? 1.0 + (1.0 - v) * 0.16 : 1.0;
      pos.push(sx * hw * scale * flareOut, yBase + eaveLift, sz * hd * scale * flareOut);
      uvs.push(ir / ring.length, v);
    }
  }
  const row = 9;
  for (let iy = 0; iy < segs; iy++) {
    for (let ir = 0; ir < row - 1; ir++) {
      const a = iy * row + ir;
      const b = a + 1;
      const c = (iy + 1) * row + ir;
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

// Custom GLSL animated wind material for temple maple/sakura/pine branchlet cards
function makeSwayingLeafMaterial(tex, windUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uTime: windUniforms.uTime,
      uWindDir: windUniforms.uWindDir,
      uGust: windUniforms.uGust,
      uSunDir: windUniforms.uSunDir,
      uFogColor: windUniforms.uFogColor,
      uFogNear: windUniforms.uFogNear,
      uFogFar: windUniforms.uFogFar,
    },
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform vec2 uWindDir;
      uniform float uGust;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vTip;
      void main() {
        vUv = uv;
        vTip = clamp(uv.y, 0.0, 1.0);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Individual branchlet sway + high-frequency leaf flutter ripple driven by Guiding Wind!
        float phase = wp.x * 0.42 + wp.z * 0.37 + uTime * (2.2 + uGust * 2.4);
        float sway = sin(phase) * (0.14 + uGust * 0.34) * vTip;
        float flutter = sin(phase * 3.8 + uv.x * 8.0) * (0.045 + uGust * 0.12) * vTip;
        vec2 wd = normalize(uWindDir);
        wp.xz += wd * (sway + flutter);
        wp.y += cos(phase * 1.6 + uv.x * 5.0) * (0.05 + uGust * 0.10) * vTip;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vTip;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        if (c.a < 0.42) discard;
        // Subtle sunlit leaf translucency at outer branch tips
        vec3 col = c.rgb * (0.76 + 0.34 * vTip);
        float dist = length(cameraPosition - vWorldPos);
        float fogF = smoothstep(uFogNear, uFogFar, dist);
        col = mix(col, uFogColor, fogF);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function buildTempleArena(scene, getTerrainHeight, addCollider, templeInfo) {
  const cx = templeInfo.x;
  const cz = templeInfo.z;
  const baseY = getTerrainHeight(cx, cz);
  const yaw = Math.atan2(2.0 - cx, 0.0 - cz);
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);

  const toWorld = (lx, lz) => ({
    x: cx + lx * cosY + lz * sinY,
    z: cz - lx * sinY + lz * cosY,
  });

  const toLocal = (wx, wz) => {
    const dx = wx - cx, dz = wz - cz;
    return {
      lx: dx * cosY - dz * sinY,
      lz: dx * sinY + dz * cosY,
    };
  };

  // =========================================================================
  // WALKABLE TEMPLE FLOOR & STAIRS HEIGHTFIELD (Stops player/horse submerging!)
  // =========================================================================
  const COURT_TOP = 0.18;          // Top surface of main stone courtyard
  const PLINTH_TOP = 1.62;         // Top surface of raised pagoda plinths

  function lerpRamp(v, v0, v1, y0, y1) {
    const t = Math.max(0, Math.min(1, (v - v0) / (v1 - v0)));
    return y0 + (y1 - y0) * t;
  }

  function getSurfaceHeight(wx, wz, terrainY) {
    const dx = wx - cx, dz = wz - cz;
    if (dx * dx + dz * dz > 38 * 38) return terrainY;
    const { lx, lz } = toLocal(wx, wz);

    let best = terrainY;

    // 1. Main Courtyard Stone Terrace (28m x 26m)
    if (Math.abs(lx) <= 14.2 && Math.abs(lz) <= 13.2) {
      best = Math.max(best, baseY + COURT_TOP);
    }

    // 2. Broad Front Approach Grand Stairs (lz: 13.0 -> 19.8)
    if (Math.abs(lx) <= 5.2 && lz >= 13.0 && lz <= 19.8) {
      best = Math.max(best, baseY + lerpRamp(lz, 19.8, 13.0, -1.35, COURT_TOP));
    }

    // 3. Left & Right Side Courtyard Stairs (meadow -> main courtyard)
    if (Math.abs(lz - 2.0) <= 3.6) {
      if (lx >= -19.2 && lx <= -13.8) {
        best = Math.max(best, baseY + lerpRamp(lx, -19.2, -13.8, -1.35, COURT_TOP));
      }
      if (lx >= 13.8 && lx <= 19.2) {
        best = Math.max(best, baseY + lerpRamp(lx, 19.2, 13.8, -1.35, COURT_TOP));
      }
    }

    // 4. Rear Escape / Overlook Stairs
    if (Math.abs(lx) <= 4.4 && lz >= -19.5 && lz <= -13.0) {
      best = Math.max(best, baseY + lerpRamp(lz, -19.5, -13.0, -1.35, COURT_TOP));
    }

    // 5. Central Main 4-Tier Pagoda Entrance Stairs & Plinth Landing
    if (Math.abs(lx) <= 3.8 && lz >= -4.8 && lz <= 0.4) {
      best = Math.max(best, baseY + lerpRamp(lz, 0.4, -4.8, COURT_TOP, PLINTH_TOP));
    }
    if (Math.abs(lx) <= 8.1 && lz >= -17.3 && lz <= -4.1) {
      best = Math.max(best, baseY + PLINTH_TOP);
    }

    // 6. Left Flanking 3-Tier Pagoda Terrace & Stairs
    if (Math.abs(lx + 15.5) <= 5.4 && Math.abs(lz + 7.2) <= 5.0) {
      best = Math.max(best, baseY + 1.2);
    }
    if (lx >= -13.6 && lx <= -9.2 && lz >= -5.2 && lz <= 0.0) {
      best = Math.max(best, baseY + lerpRamp(lz, 0.0, -5.2, COURT_TOP, 1.2));
    }

    // 7. Right Flanking 3-Tier Pagoda Terrace & Stairs
    if (Math.abs(lx - 15.8) <= 5.4 && Math.abs(lz + 8.5) <= 5.0) {
      best = Math.max(best, baseY + 1.0);
    }
    if (lx >= 9.4 && lx <= 13.8 && lz >= -5.4 && lz <= -0.2) {
      best = Math.max(best, baseY + lerpRamp(lz, -0.2, -5.4, COURT_TOP, 1.0));
    }

    // 8. NEW: Inter-Pagoda Side Walkways & Descending Gap Stairs (from user screenshot!)
    // Left bridge (between main pagoda & left pagoda) + stairs down to rear grass!
    if (lx >= -10.8 && lx <= -7.6 && lz >= -12.6 && lz <= -6.2) {
      best = Math.max(best, baseY + lerpRamp(lx, -10.8, -7.6, 1.2, PLINTH_TOP));
    }
    if (lx >= -11.4 && lx <= -7.4 && lz >= -18.5 && lz <= -12.2) {
      best = Math.max(best, baseY + lerpRamp(lz, -18.5, -12.2, -0.9, 1.35));
    }
    // Right bridge (between main pagoda & right pagoda) + stairs down to rear grass!
    if (lx >= 7.6 && lx <= 11.2 && lz >= -12.6 && lz <= -6.2) {
      best = Math.max(best, baseY + lerpRamp(lx, 11.2, 7.6, 1.0, PLINTH_TOP));
    }
    if (lx >= 7.4 && lx <= 11.6 && lz >= -18.5 && lz <= -12.2) {
      best = Math.max(best, baseY + lerpRamp(lz, -18.5, -12.2, -0.9, 1.25));
    }
    // Rear central gap descent stairs (behind main pagoda)
    if (Math.abs(lx) <= 4.0 && lz >= -22.8 && lz <= -17.0) {
      best = Math.max(best, baseY + lerpRamp(lz, -22.8, -17.0, -1.0, PLINTH_TOP));
    }

    return best;
  }

  // Exact local-space axis-aligned wall/plinth/balustrade solid boxes!
  // Prevents player OR horse from passing through ANY pagoda wall, rail, or solid stone drop.
  const localBoxes = [];
  function addLocalBox(x0, x1, z0, z1) {
    localBoxes.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
  }

  function resolveCollisions(obj, radius) {
    const dx = obj.x - cx, dz = obj.z - cz;
    if (dx * dx + dz * dz > 42 * 42) return false;
    let { lx, lz } = toLocal(obj.x, obj.z);
    let hit = false;

    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < localBoxes.length; i++) {
        const b = localBoxes[i];
        const cxBox = Math.max(b.x0, Math.min(lx, b.x1));
        const czBox = Math.max(b.z0, Math.min(lz, b.z1));
        const px = lx - cxBox;
        const pz = lz - czBox;
        const dSq = px * px + pz * pz;

        if (dSq < radius * radius) {
          hit = true;
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            lx = cxBox + (px / d) * radius;
            lz = czBox + (pz / d) * radius;
          } else {
            // Inside box: push out toward nearest face cleanly!
            const dl = Math.abs(lx - b.x0);
            const dr = Math.abs(b.x1 - lx);
            const db = Math.abs(lz - b.z0);
            const df = Math.abs(b.z1 - lz);
            const m = Math.min(dl, dr, db, df);
            if (m === dl) lx = b.x0 - radius;
            else if (m === dr) lx = b.x1 + radius;
            else if (m === db) lz = b.z0 - radius;
            else lz = b.z1 + radius;
          }
        }
      }
    }

    if (hit) {
      const w = toWorld(lx, lz);
      obj.x = w.x;
      obj.z = w.z;
    }
    return hit;
  }

  const root = new THREE.Group();
  root.name = 'TempleOfTheCrimsonDragon';
  root.position.set(cx, baseY, cz);
  root.rotation.y = yaw;
  scene.add(root);

  const windUniforms = {
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(0.7, 0.7) },
    uGust: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.8, 0.3) },
    uFogColor: { value: new THREE.Color(0x46515b) },
    uFogNear: { value: 90 },
    uFogFar: { value: 460 },
  };

  // Shared PBR materials
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x7a1c14, roughness: 0.56, metalness: 0.06 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x221612, roughness: 0.80 });
  const roofMat = new THREE.MeshStandardMaterial({ map: makeSlateRoofTexture(), roughness: 0.58, metalness: 0.16, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd0a246, roughness: 0.30, metalness: 0.88 });
  const shojiTex = makeShojiTexture();
  const shojiMat = new THREE.MeshStandardMaterial({
    map: shojiTex, emissiveMap: shojiTex, emissive: new THREE.Color(0xff9c3c),
    emissiveIntensity: 1.05, roughness: 0.72,
  });
  const stoneTex = makeMossStoneTexture();
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.90 });
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x3b3d35, map: stoneTex, roughness: 0.96 });
  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xff5a22 });
  const warmLanternMat = new THREE.MeshBasicMaterial({ color: 0xffbc5e });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x251a14, roughness: 0.95 });

  const mapleMat = makeSwayingLeafMaterial(makeBotanicalBranchTexture('maple'), windUniforms);
  const sakuraMat = makeSwayingLeafMaterial(makeBotanicalBranchTexture('sakura'), windUniforms);
  const pineMat = makeSwayingLeafMaterial(makeBotanicalBranchTexture('pine'), windUniforms);

  const lanternLights = [];
  const mistSprites = [];
  const spireBirds = [];

  function addHangingLantern(parent, x, y, z, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * scale, 0.02 * scale, 0.55 * scale, 5), darkWoodMat);
    cord.position.y = -0.25 * scale;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24 * scale, 8, 7), lanternGlowMat);
    body.scale.set(0.88, 1.28, 0.88);
    body.position.y = -0.68 * scale;
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.16 * scale, 0.08 * scale, 8), goldMat);
    capT.position.y = -0.38 * scale;
    const capB = capT.clone(); capB.position.y = -0.96 * scale;
    g.add(cord, body, capT, capB);
    parent.add(g);
  }

  function addGoldenFinial(parent, x, y, z, rotY = 0, s = 1.0) {
    const fin = new THREE.Group();
    fin.position.set(x, y, z);
    fin.rotation.y = rotY;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.32 * s, 0.45 * s, 0),
      new THREE.Vector3(0.12 * s, 0.92 * s, 0),
      new THREE.Vector3(-0.22 * s, 1.15 * s, 0),
    ]);
    fin.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.13 * s, 6, false), goldMat));
    parent.add(fin);
  }

  // Reusable stone staircase builder with side stone rails/balustrades
  function addStaircase(x, z, width, length, yTop, yBot, steps, rotY = 0) {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;
    const stepD = length / steps;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const y = yTop + (yBot - yTop) * t;
      const step = new THREE.Mesh(new THREE.BoxGeometry(width, Math.max(0.35, y - yBot + 0.45), stepD + 0.12), stoneMat);
      step.position.set(0, yBot - 0.22 + Math.max(0.35, y - yBot + 0.45) * 0.5, i * stepD);
      step.receiveShadow = true;
      sg.add(step);
    }
    // Sloped stone balustrades flanking each staircase
    [-width * 0.5 - 0.28, width * 0.5 + 0.28].forEach((rx) => {
      const slopeLen = Math.hypot(length, yTop - yBot);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, slopeLen), stoneMat);
      rail.position.set(rx, (yTop + yBot) * 0.5 + 0.25, length * 0.48);
      rail.rotation.x = Math.atan2(yTop - yBot, length);
      rail.castShadow = true; rail.receiveShadow = true;
      sg.add(rail);
    });
    root.add(sg);
  }

  function buildPagoda(tiers, baseW, baseD, tierH, posX, posY, posZ) {
    const pg = new THREE.Group();
    pg.position.set(posX, posY, posZ);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(baseW + 2.4, 1.6, baseD + 2.4), stoneMat);
    plinth.position.y = 0.8;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    pg.add(plinth);

    let y = 1.6;
    for (let t = 0; t < tiers; t++) {
      const ratio = 1.0 - t * 0.19;
      const w = baseW * ratio;
      const d = baseD * ratio;
      const h = tierH * (1.0 - t * 0.08);

      const core = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, h, d * 0.82), shojiMat);
      core.position.y = y + h * 0.5;
      core.castShadow = true;
      pg.add(core);

      const pGeo = new THREE.CylinderGeometry(0.24 * ratio + 0.08, 0.28 * ratio + 0.08, h + 0.3, 8);
      const px = w * 0.46, pz = d * 0.46;
      [[-px, -pz], [px, -pz], [-px, pz], [px, pz], [0, pz], [0, -pz]].forEach(([x, z]) => {
        const p = new THREE.Mesh(pGeo, crimsonMat);
        p.position.set(x, y + h * 0.5, z);
        pg.add(p);
      });

      const railF = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.55, 0.18), crimsonMat);
      railF.position.set(0, y + 0.48, d * 0.52);
      const railB = railF.clone(); railB.position.z = -d * 0.52;
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, d * 1.04), crimsonMat);
      railL.position.set(-w * 0.52, y + 0.48, 0);
      const railR = railL.clone(); railR.position.x = w * 0.52;
      pg.add(railF, railB, railL, railR);

      const roofW = w * 1.48;
      const roofD = d * 1.48;
      const roofH = 2.6 + (tiers - t) * 0.35;
      const roof = new THREE.Mesh(buildCurvedPagodaRoof(roofW, roofD, roofH, 0.28), roofMat);
      roof.position.y = y + h - 0.15;
      roof.castShadow = true;
      roof.receiveShadow = true;
      pg.add(roof);

      const lx = roofW * 0.49, lz = roofD * 0.49;
      addHangingLantern(pg, -lx, y + h + 0.25, lz, 0.95 * ratio + 0.3);
      addHangingLantern(pg, lx, y + h + 0.25, lz, 0.95 * ratio + 0.3);
      addHangingLantern(pg, -lx, y + h + 0.25, -lz, 0.95 * ratio + 0.3);
      addHangingLantern(pg, lx, y + h + 0.25, -lz, 0.95 * ratio + 0.3);

      if (t === 0 || t === tiers - 1 || t === 1) {
        addGoldenFinial(pg, lx * 0.96, y + h + roofH * 0.22, lz * 0.96, Math.PI * 0.25, 0.8 * ratio + 0.25);
        addGoldenFinial(pg, -lx * 0.96, y + h + roofH * 0.22, lz * 0.96, Math.PI * 0.75, 0.8 * ratio + 0.25);
        addGoldenFinial(pg, lx * 0.96, y + h + roofH * 0.22, -lz * 0.96, -Math.PI * 0.25, 0.8 * ratio + 0.25);
        addGoldenFinial(pg, -lx * 0.96, y + h + roofH * 0.22, -lz * 0.96, -Math.PI * 0.75, 0.8 * ratio + 0.25);
      }

      y += h + roofH * 0.52;
    }

    const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 4.8, 8), goldMat);
    spireBase.position.y = y + 2.6;
    pg.add(spireBase);
    for (let r = 0; r < 5; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55 - r * 0.06, 0.06, 6, 12), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y + 1.6 + r * 0.52;
      pg.add(ring);
    }
    root.add(pg);
  }

  // Lush airy trees with 10+ swaying individual leaf/blossom branchlet cards!
  const cardGeo = new THREE.PlaneGeometry(4.2, 4.2);
  function addOrnamentalTree(x, y, z, scale, mat, twist = 0.2) {
    const tg = new THREE.Group();
    tg.position.set(x, y, z);
    tg.scale.setScalar(scale);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(twist * 1.4, 2.2, 0.2),
      new THREE.Vector3(-twist * 0.7, 4.3, -0.3),
    ]);
    tg.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.30, 6, false), trunkMat));

    const branchClusters = [
      [0.0, 4.8, 0.0, 1.05],
      [1.8, 4.1, 0.6, 0.85],
      [-1.8, 4.2, -0.5, 0.88],
      [0.5, 4.3, 1.6, 0.78],
      [-0.6, 4.5, -1.4, 0.80],
      [1.1, 5.3, -0.5, 0.74],
      [-1.0, 5.2, 0.8, 0.76],
    ];
    branchClusters.forEach(([ox, oy, oz, os], i) => {
      const p1 = new THREE.Mesh(cardGeo, mat);
      p1.position.set(ox, oy, oz);
      p1.scale.setScalar(os);
      p1.rotation.set(-0.22 + (i % 3) * 0.14, (i * 1.05), (i % 2 === 0 ? 0.12 : -0.12));
      const p2 = p1.clone();
      p2.rotation.y += Math.PI * 0.52;
      tg.add(p1, p2);
    });
    root.add(tg);
  }

  // =========================================================================
  // 1. COURTYARD TERRACE + STAIRS EVERYWHERE REQUIRED
  // =========================================================================
  const court = new THREE.Mesh(new THREE.BoxGeometry(28, 3.6, 26), stoneMat);
  court.position.set(0, COURT_TOP - 1.8, 0); // EXACT top at y = +0.18!
  court.receiveShadow = true;
  root.add(court);

  const ringMat = new THREE.MeshStandardMaterial({ color: 0x625a4d, roughness: 0.88 });
  const arenaRing = new THREE.Mesh(new THREE.RingGeometry(6.8, 7.6, 32), ringMat);
  arenaRing.rotation.x = -Math.PI / 2;
  arenaRing.position.set(0, COURT_TOP + 0.015, 2.2);
  arenaRing.receiveShadow = true;
  root.add(arenaRing);

  // Broad Front Approach Grand Stairs (lz: 13.0 -> 19.8)
  addStaircase(0, 13.2, 9.8, 6.8, COURT_TOP, -1.35, 8, 0);
  // Left & Right Side Courtyard Stairs (meadow -> main courtyard)
  addStaircase(-14.0, 2.0, 6.6, 5.4, COURT_TOP, -1.35, 7, -Math.PI / 2);
  addStaircase(14.0, 2.0, 6.6, 5.4, COURT_TOP, -1.35, 7, Math.PI / 2);
  // Rear Escape / Overlook Stairs
  addStaircase(0, -13.2, 8.2, 6.2, COURT_TOP, -1.35, 7, Math.PI);
  // Central Main 4-Tier Pagoda Entrance Stairs (courtyard -> pagoda plinth!)
  addStaircase(0, -4.6, 7.0, 5.0, PLINTH_TOP, COURT_TOP, 7, 0);
  // Flanking 3-Tier Pagoda Entrance Stairs
  addStaircase(-11.4, -4.6, 4.4, 4.6, 1.2, COURT_TOP, 6, 0);
  addStaircase(11.6, -4.8, 4.4, 4.6, 1.0, COURT_TOP, 6, 0);

  // NEW: Inter-Pagoda Stone Bridges & Gap Descending Stairs (matching user screenshot!)
  const bridgeL = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 6.4), stoneMat);
  bridgeL.position.set(-9.2, 1.16, -9.4); bridgeL.rotation.z = 0.13; bridgeL.receiveShadow = true;
  root.add(bridgeL);
  const bridgeR = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.55, 6.4), stoneMat);
  bridgeR.position.set(9.4, 1.06, -9.4); bridgeR.rotation.z = -0.15; bridgeR.receiveShadow = true;
  root.add(bridgeR);

  // Descending staircases straight out of BOTH pagoda gaps into the rear meadow!
  addStaircase(-9.4, -12.4, 4.0, 6.2, 1.35, -0.9, 8, Math.PI);
  addStaircase(9.5, -12.4, 4.2, 6.2, 1.25, -0.9, 8, Math.PI);
  // Rear central stairs down from main pagoda back porch
  addStaircase(0, -17.2, 7.6, 5.6, PLINTH_TOP, -1.0, 8, Math.PI);

  // 4 Stone Lanterns & 2 Fire Braziers framing the Level 1 Battle Circle
  [[-6.2, 8.8], [6.2, 8.8], [-8.8, -1.2], [8.8, -1.2]].forEach(([lx, lz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.28, 1.65, 8), stoneMat);
    post.position.set(lx, COURT_TOP + 0.82, lz);
    const fire = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), warmLanternMat);
    fire.position.set(lx, COURT_TOP + 1.88, lz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.48, 4), roofMat);
    cap.rotation.y = Math.PI / 4; cap.position.set(lx, COURT_TOP + 2.34, lz);
    root.add(post, fire, cap);
    const w = toWorld(lx, lz);
    addCollider(w.x, w.z, 0.52);
  });
  [[-5.2, 1.8], [5.2, 1.8]].forEach(([bx, bz]) => {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.38, 0.72, 8), darkWoodMat);
    bowl.position.set(bx, COURT_TOP + 0.36, bz);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 7), lanternGlowMat);
    flame.position.set(bx, COURT_TOP + 1.02, bz);
    root.add(bowl, flame);
    const w = toWorld(bx, bz);
    addCollider(w.x, w.z, 0.72);
  });

  const arenaLight = new THREE.PointLight(0xff8e3c, 18.0, 58, 1.35);
  arenaLight.position.set(0, 6.2, -3.5);
  root.add(arenaLight);
  lanternLights.push({ light: arenaLight, base: 18.0, phase: 0.4 });

  const gateLight = new THREE.PointLight(0xff7432, 10.0, 38, 1.45);
  gateLight.position.set(0, 5.4, 15.2);
  root.add(gateLight);
  lanternLights.push({ light: gateLight, base: 10.0, phase: 2.1 });

  // =========================================================================
  // 2. ORNATE VERMILION DRAGON ARCHWAY GATE (with golden 龍 plaque!)
  // =========================================================================
  const gateZ = 15.8;
  const gPGeo = new THREE.CylinderGeometry(0.42, 0.52, 8.8, 10);
  [-4.4, 4.4].forEach((gx) => {
    const col = new THREE.Mesh(gPGeo, crimsonMat);
    col.position.set(gx, 4.1, gateZ);
    col.castShadow = true;
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 1.2, 8), stoneMat);
    plinth.position.set(gx, 0.35, gateZ);
    root.add(col, plinth);
    const w = toWorld(gx, gateZ);
    addCollider(w.x, w.z, 0.76);
  });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.55, 0.72), crimsonMat);
  lintel.position.set(0, 7.6, gateZ);
  const plaqueTex = makeGatePlaqueTexture();
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex, emissiveMap: plaqueTex, emissive: new THREE.Color(0xffc966),
    emissiveIntensity: 0.45, roughness: 0.45, metalness: 0.35,
  });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.4, 0.26), plaqueMat);
  plaque.position.set(0, 7.9, gateZ + 0.38);
  const gateRoof = new THREE.Mesh(buildCurvedPagodaRoof(14.2, 4.4, 2.5, 0.35), roofMat);
  gateRoof.position.set(0, 8.1, gateZ);
  gateRoof.castShadow = true;
  root.add(lintel, plaque, gateRoof);
  addHangingLantern(root, -3.2, 7.35, gateZ, 1.15);
  addHangingLantern(root, 3.2, 7.35, gateZ, 1.15);
  addGoldenFinial(root, 5.8, 9.2, gateZ, 0.1, 1.25);
  addGoldenFinial(root, -5.8, 9.2, gateZ, Math.PI - 0.1, 1.25);

  // =========================================================================
  // 3. GRAND 4-TIER MAIN PAGODA + 2 FLANKING 3-TIER PAGODAS
  // =========================================================================
  buildPagoda(4, 13.5, 11.2, 4.6, 0, 0.02, -10.5);
  buildPagoda(3, 7.8, 7.4, 3.6, -15.5, -0.4, -7.2);
  buildPagoda(3, 7.8, 7.4, 3.6, 15.8, -0.6, -8.5);

  // EXACT solid Oriented Box Colliders for ALL pagoda walls, shoji cores, & stair balustrades!
  // Zero walking through walls, red balcony railings, or stone stair railings!
  // Main 4-tier pagoda inner shoji building (front porch & side walkways stay walkable!)
  addLocalBox(-5.65, 5.65, -15.35, -5.90);
  // Left flanking 3-tier pagoda inner shoji building
  addLocalBox(-18.75, -12.25, -10.30, -4.15);
  // Right flanking 3-tier pagoda inner shoji building
  addLocalBox(12.55, 19.05, -11.60, -5.45);
  // Solid balustrades flanking main front stairs
  addLocalBox(-5.45, -4.90, 13.0, 19.8);
  addLocalBox(4.90, 5.45, 13.0, 19.8);
  // Solid balustrades flanking main central pagoda stairs
  addLocalBox(-4.05, -3.50, -4.6, 0.4);
  addLocalBox(3.50, 4.05, -4.6, 0.4);
  // Solid balustrades flanking BOTH pagoda gap rear staircases
  addLocalBox(-11.85, -11.30, -18.5, -12.2);
  addLocalBox(-7.45, -6.90, -18.5, -12.2);
  addLocalBox(7.05, 7.60, -18.5, -12.2);
  addLocalBox(11.45, 12.00, -18.5, -12.2);
  // Vermilion gate pillars (exact solid box footprints)
  addLocalBox(-4.95, -3.85, 15.25, 16.35);
  addLocalBox(3.85, 4.95, 15.25, 16.35);

  // =========================================================================
  // 4. TOWERING KARST CLIFF SPIRES + SWAYING MAPLES / SAKURA / BONSAI + BIRDS
  // =========================================================================
  const spires = [
    { x: -28, z: -24, r: 7.2, h: 46 },
    { x: -11, z: -34, r: 8.5, h: 58 },
    { x: 14,  z: -36, r: 7.8, h: 52 },
    { x: 34,  z: -24, r: 6.8, h: 44 },
    { x: -38, z: -8,  r: 5.5, h: 32 },
    { x: 38,  z: -10, r: 5.8, h: 30 },
    { x: -2,  z: -48, r: 9.8, h: 66 },
  ];

  const mistTex = makeMistTexture();
  spires.forEach((sp, idx) => {
    const geo = new THREE.CylinderGeometry(sp.r * 0.62, sp.r * 1.15, sp.h, 8, 5);
    const pArr = geo.attributes.position.array;
    for (let i = 0; i < pArr.length; i += 3) {
      const vx = pArr[i], vy = pArr[i + 1], vz = pArr[i + 2];
      const crag = 0.84 + 0.28 * Math.sin(vx * 0.35 + idx * 1.9 + vy * 0.14) * Math.cos(vz * 0.35 + vy * 0.11);
      pArr[i] = vx * crag;
      pArr[i + 2] = vz * crag;
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, cliffMat);
    rock.position.set(sp.x, sp.h * 0.5 - 8.5, sp.z);
    rock.castShadow = true;
    rock.receiveShadow = true;
    root.add(rock);

    const w = toWorld(sp.x, sp.z);
    addCollider(w.x, w.z, sp.r * 0.92);

    addOrnamentalTree(sp.x, sp.h - 9.2, sp.z, 1.35 + (idx % 3) * 0.3, pineMat, idx % 2 === 0 ? 0.8 : -0.7);

    const mMat = new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.42, depthWrite: false });
    const spr = new THREE.Sprite(mMat);
    spr.scale.set(28, 13, 1);
    spr.position.set(sp.x + (idx % 2 === 0 ? 4 : -4), sp.h * 0.38, sp.z + 5.5);
    root.add(spr);
    mistSprites.push({ spr, baseX: spr.position.x, phase: idx * 1.3, spd: 0.28 + (idx % 3) * 0.08 });
  });

  // Framing crimson maples & pink sakura blossoms (pushed wide clear of gate opening!)
  addOrnamentalTree(-15.5, 0.1, 11.4, 1.48, mapleMat, 0.7);
  addOrnamentalTree(15.6, 0.1, 10.6, 1.42, sakuraMat, -0.6);
  addOrnamentalTree(-20.2, -0.5, 3.8, 1.30, sakuraMat, 0.5);
  addOrnamentalTree(20.0, -0.5, 2.5, 1.45, mapleMat, -0.7);
  addOrnamentalTree(-11.8, -0.3, 21.4, 1.18, sakuraMat, 0.4);
  addOrnamentalTree(12.2, -0.3, 21.0, 1.22, mapleMat, -0.5);

  const birdMat = new THREE.MeshBasicMaterial({ color: 0x161b1f, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.9, 0.26);
  for (let i = 0; i < 16; i++) {
    const bg = new THREE.Group();
    const wL = new THREE.Mesh(wingGeo, birdMat); wL.position.x = -0.45;
    const wR = new THREE.Mesh(wingGeo, birdMat); wR.position.x = 0.45;
    bg.add(wL, wR);
    root.add(bg);
    spireBirds.push({
      bg, wL, wR,
      r: 14 + Math.random() * 20,
      h: 36 + Math.random() * 24,
      spd: 0.24 + Math.random() * 0.20,
      ph: Math.random() * Math.PI * 2,
      cz: -22 - Math.random() * 16,
    });
  }

  function update(elapsed, windDir2D, gustEnergy, sunDir, fogColor, fogNear, fogFar) {
    windUniforms.uTime.value = elapsed;
    if (windDir2D) windUniforms.uWindDir.value.copy(windDir2D);
    windUniforms.uGust.value = gustEnergy || 0;
    if (sunDir) windUniforms.uSunDir.value.copy(sunDir);
    if (fogColor) windUniforms.uFogColor.value.copy(fogColor);
    if (fogNear !== undefined) windUniforms.uFogNear.value = fogNear;
    if (fogFar !== undefined) windUniforms.uFogFar.value = fogFar;

    for (let i = 0; i < lanternLights.length; i++) {
      const l = lanternLights[i];
      l.light.intensity = l.base + Math.sin(elapsed * 4.5 + l.phase) * 2.2 + Math.sin(elapsed * 9.3 + l.phase) * 1.1;
    }
    for (let i = 0; i < mistSprites.length; i++) {
      const m = mistSprites[i];
      m.spr.position.x = m.baseX + Math.sin(elapsed * m.spd + m.phase) * 3.8;
    }
    for (let i = 0; i < spireBirds.length; i++) {
      const b = spireBirds[i];
      const a = elapsed * b.spd + b.ph;
      b.bg.position.set(Math.cos(a) * b.r, b.h + Math.sin(a * 2) * 1.8, b.cz + Math.sin(a) * b.r * 0.55);
      b.bg.rotation.y = -a;
      const flap = Math.sin(elapsed * 8.0 + b.ph * 3) * 0.52;
      b.wL.rotation.z = -flap;
      b.wR.rotation.z = flap;
    }
  }

  return { group: root, getSurfaceHeight, resolveCollisions, update };
}
