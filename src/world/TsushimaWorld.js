import * as THREE from 'three';
import { buildTempleArena } from './TempleArena.js';

export function createTsushimaWorld(scene, renderer, camera) {
    // =========================================================================
    // 1. RIVER VALLEY TERRAIN MATH (Mirrored identically in GLSL shaders)
    // =========================================================================
    const WATER_LEVEL = -2.2;

    function smoothstepJS(edge0, edge1, x) {
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    }

    function getRiverCenterX(z) {
      return Math.sin(z * 0.013) * 34.0 + Math.cos(z * 0.0052) * 20.0 + 24.0;
    }

    function getTerrainHeight(x, z) {
      let h = 0;
      h += Math.sin(x * 0.011) * Math.cos(z * 0.011) * 11.5;
      h += Math.sin(x * 0.025 + 1.3) * Math.sin(z * 0.022 - 0.7) * 4.2;
      h += Math.cos(x * 0.058 - z * 0.048) * 1.25;

      const rx = getRiverCenterX(z);
      const dRiver = Math.abs(x - rx);

      const valleySmooth = smoothstepJS(0.0, 56.0, dRiver);
      h = h * (0.28 + 0.72 * valleySmooth);

      const bankSmooth = smoothstepJS(8.0, 25.0, dRiver);
      h = -4.5 * (1.0 - bankSmooth) + h * bankSmooth;
      return h;
    }

    function getTerrainSlope(x, z) {
      const e = 0.65;
      const hx = getTerrainHeight(x + e, z) - getTerrainHeight(x - e, z);
      const hz = getTerrainHeight(x, z + e) - getTerrainHeight(x, z - e);
      return Math.sqrt(hx * hx + hz * hz) / (2 * e);
    }

    // =========================================================================
    // 2. PROCEDURAL PBR TEXTURES & ORGANIC GEOMETRY HELPERS
    // =========================================================================
    function makeCanvas(w, h) {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      return c;
    }

    function makeHorseCoatTextures() {
      const w = 512, h = 512;
      const colC = makeCanvas(w, h), bumpC = makeCanvas(w, h), roughC = makeCanvas(w, h);
      const cc = colC.getContext("2d"), bc = bumpC.getContext("2d"), rc = roughC.getContext("2d");

      // Rich matte warm dark bay / chestnut horsehide (ref: Image 2!)
      cc.fillStyle = "#3c1f10";
      cc.fillRect(0, 0, w, h);
      bc.fillStyle = "#7c7c7c";
      bc.fillRect(0, 0, w, h);
      rc.fillStyle = "#e2e2e2"; // high roughness -> soft velvety fur, zero plastic shine!
      rc.fillRect(0, 0, w, h);

      // Soft muscular tonal dapples + subtle Tsushima cream-white mottled rump flecks!
      for (let i = 0; i < 280; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const r = 10 + Math.random() * 26;
        const g = cc.createRadialGradient(x, y, 0, x, y, r);
        const roll = Math.random();
        if (roll > 0.96) {
          g.addColorStop(0, "rgba(218, 206, 188, 0.34)");
        } else if (roll > 0.45) {
          g.addColorStop(0, "rgba(104, 52, 22, 0.24)");
        } else {
          g.addColorStop(0, "rgba(20, 9, 5, 0.30)");
        }
        g.addColorStop(1, "rgba(0,0,0,0)");
        cc.fillStyle = g;
        cc.beginPath(); cc.arc(x, y, r, 0, Math.PI * 2); cc.fill();
      }

      // 26,000+ dense overlapping directional fur hair strokes for velvety matte coat!
      for (let i = 0; i < 26000; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const len = 5 + Math.random() * 11;
        const ang = (Math.random() - 0.5) * 0.28;
        const tone = Math.random();
        cc.strokeStyle = tone > 0.72
          ? `rgba(132, 68, 30, ${0.22 + Math.random() * 0.24})`
          : (tone > 0.34 ? `rgba(68, 33, 16, ${0.22 + Math.random() * 0.22})` : `rgba(18, 8, 4, ${0.24 + Math.random() * 0.24})`);
        cc.lineWidth = 0.8 + Math.random() * 0.7;
        cc.beginPath();
        cc.moveTo(x, y);
        cc.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        cc.stroke();

        const bv = Math.floor(85 + Math.random() * 110);
        bc.strokeStyle = `rgba(${bv},${bv},${bv},0.48)`;
        bc.lineWidth = 0.85;
        bc.beginPath();
        bc.moveTo(x, y);
        bc.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        bc.stroke();
      }

      const map = new THREE.CanvasTexture(colC);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 2);
      const bumpMap = new THREE.CanvasTexture(bumpC);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(2, 2);
      const roughnessMap = new THREE.CanvasTexture(roughC);
      roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.repeat.set(2, 2);
      return { map, bumpMap, roughnessMap };
    }

    function makeLamellarArmorTextures() {
      const w = 256, h = 256;
      const colC = makeCanvas(w, h), bumpC = makeCanvas(w, h);
      const cc = colC.getContext("2d"), bc = bumpC.getContext("2d");

      cc.fillStyle = "#171c22";
      cc.fillRect(0, 0, w, h);
      bc.fillStyle = "#505050";
      bc.fillRect(0, 0, w, h);

      const rows = 8;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rh;
        // Glossy iron plate gradient
        const grad = cc.createLinearGradient(0, y, 0, y + rh);
        grad.addColorStop(0.0, "#242c36");
        grad.addColorStop(0.55, "#14181e");
        grad.addColorStop(0.9, "#0b0d11");
        grad.addColorStop(1.0, "#313b47");
        cc.fillStyle = grad;
        cc.fillRect(0, y, w, rh - 1);

        const bgrad = bc.createLinearGradient(0, y, 0, y + rh);
        bgrad.addColorStop(0.0, "#d8d8d8");
        bgrad.addColorStop(0.85, "#808080");
        bgrad.addColorStop(1.0, "#222222");
        bc.fillStyle = bgrad;
        bc.fillRect(0, y, w, rh);

        // Odoshi silk lacing cords (crimson + gold accent every 4th row)
        const cols = 16;
        const cw = w / cols;
        for (let c = 0; c < cols; c++) {
          const cx = c * cw + cw * 0.3;
          cc.fillStyle = (r === rows - 1) ? "#9c7c38" : "#6e1b18";
          cc.fillRect(cx, y + rh * 0.14, cw * 0.42, rh * 0.62);
          bc.fillStyle = "#efefef";
          bc.fillRect(cx, y + rh * 0.14, cw * 0.42, rh * 0.62);
        }
      }

      const map = new THREE.CanvasTexture(colC);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 1.4);
      const bumpMap = new THREE.CanvasTexture(bumpC);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(2, 1.4);
      return { map, bumpMap };
    }

    function makeFabricTexture(baseHex, weaveHex, bottomDark) {
      const w = 256, h = 256;
      const colC = makeCanvas(w, h), bumpC = makeCanvas(w, h);
      const cc = colC.getContext("2d"), bc = bumpC.getContext("2d");
      cc.fillStyle = baseHex; cc.fillRect(0, 0, w, h);
      bc.fillStyle = "#808080"; bc.fillRect(0, 0, w, h);

      cc.strokeStyle = weaveHex; cc.lineWidth = 1;
      for (let i = 0; i < w; i += 4) {
        cc.beginPath(); cc.moveTo(i, 0); cc.lineTo(i, h); cc.stroke();
        cc.beginPath(); cc.moveTo(0, i); cc.lineTo(w, i); cc.stroke();
        bc.strokeStyle = (i % 8 === 0) ? "#9c9c9c" : "#686868";
        bc.beginPath(); bc.moveTo(i, 0); bc.lineTo(i, h); bc.stroke();
      }
      if (bottomDark) {
        const g = cc.createLinearGradient(0, h * 0.55, 0, h);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(1, "rgba(18, 15, 12, 0.55)");
        cc.fillStyle = g;
        cc.fillRect(0, 0, w, h);
      }
      const map = new THREE.CanvasTexture(colC);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      const bumpMap = new THREE.CanvasTexture(bumpC);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
      return { map, bumpMap };
    }

    function makeStrawTexture() {
      const w = 256, h = 256;
      const colC = makeCanvas(w, h), bumpC = makeCanvas(w, h);
      const cc = colC.getContext("2d"), bc = bumpC.getContext("2d");
      cc.fillStyle = "#6e5a38"; cc.fillRect(0, 0, w, h);
      bc.fillStyle = "#707070"; bc.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 5) {
        cc.fillStyle = (y % 10 === 0) ? "#7c6742" : "#564428";
        cc.fillRect(0, y, w, 4);
        bc.fillStyle = (y % 10 === 0) ? "#cfcfcf" : "#454545";
        bc.fillRect(0, y, w, 3);
      }
      for (let x = 0; x < w; x += 12) {
        cc.fillStyle = "rgba(40,30,16,0.38)";
        cc.fillRect(x, 0, 2, h);
      }
      const map = new THREE.CanvasTexture(colC);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 2);
      const bumpMap = new THREE.CanvasTexture(bumpC);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(3, 2);
      return { map, bumpMap };
    }

    function makeSaddleBlanketTexture() {
      const w = 256, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#5b1514";
      ctx.fillRect(0, 0, w, h);
      // Gold trim border
      ctx.strokeStyle = "#c89d47";
      ctx.lineWidth = 14;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 28, w - 56, h - 56);
      // Subtle woven diamond pattern
      ctx.strokeStyle = "rgba(210, 165, 76, 0.24)";
      ctx.lineWidth = 2;
      for (let i = -h; i < w + h; i += 24) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
      }
      // Clan Mon emblem on sides
      [w * 0.28, w * 0.72].forEach((cx) => {
        ctx.strokeStyle = "#d4a84f";
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cx, h * 0.5, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#d4a84f";
        ctx.beginPath(); ctx.arc(cx, h * 0.43, 8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx - 7, h * 0.54, 7, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 7, h * 0.54, 7, 0, Math.PI * 2); ctx.fill();
      });
      const stex = new THREE.CanvasTexture(c);
      stex.colorSpace = THREE.SRGBColorSpace;
      return stex;
    }

    function makeHairRibbonTexture() {
      const w = 128, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 48; i++) {
        const x = 10 + Math.random() * (w - 20);
        const lum = Math.floor(14 + Math.random() * 24);
        ctx.strokeStyle = `rgb(${lum + 4}, ${lum + 1}, ${lum})`;
        ctx.lineWidth = 3 + Math.random() * 4.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + (Math.random() - 0.5) * 18, h * 0.35, x + (Math.random() - 0.5) * 24, h * 0.7, x + (Math.random() - 0.5) * 14, h * (0.78 + Math.random() * 0.22));
        ctx.stroke();
      }
      const htex = new THREE.CanvasTexture(c);
      htex.colorSpace = THREE.SRGBColorSpace;
      return htex;
    }

    function makeGroundNoiseBump() {
      const w = 256, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) {
        const v = Math.floor(85 + Math.random() * 90);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(90, 90);
      return tex;
    }

    // Parametric organic loft along arbitrary cross-sections (key to real 3D anatomy!)
    function createLoftedGeometry(sections, radialSegs = 20, capEnds = true) {
      const positions = [];
      const uvs = [];
      const indices = [];

      const n = sections.length;
      for (let i = 0; i < n; i++) {
        const s = sections[i];
        const v = i / (n - 1);
        const cx = s.x || 0;
        const cy = s.y || 0;
        const cz = s.z || 0;
        const rx = s.rx;
        const ryTop = s.ryTop !== undefined ? s.ryTop : s.ry;
        const ryBot = s.ryBot !== undefined ? s.ryBot : s.ry;
        const tilt = s.tilt || 0; // pitch rotation of ring around X
        const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
        const square = s.square || 0; // 0 = ellipse, >0 = slightly squarer back/chest

        for (let j = 0; j <= radialSegs; j++) {
          const u = j / radialSegs;
          const theta = u * Math.PI * 2;
          let ct = Math.cos(theta);
          let st = Math.sin(theta);

          if (square > 0) {
            const p = 1.0 - square * 0.35;
            ct = Math.sign(ct) * Math.pow(Math.abs(ct), p);
            st = Math.sign(st) * Math.pow(Math.abs(st), p);
          }

          const ry = st >= 0 ? ryTop : ryBot;
          const lx = ct * rx;
          const ly = st * ry;
          const lyRot = ly * cosT;
          const lzRot = ly * sinT;

          // Subtle spine/ridge groove on very top
          const ridge = (s.ridge || 0) * Math.max(0, st - 0.72);
          positions.push(cx + lx, cy + lyRot - ridge, cz + lzRot);
          uvs.push(u, v);
        }
      }

      const stride = radialSegs + 1;
      for (let i = 0; i < n - 1; i++) {
        for (let j = 0; j < radialSegs; j++) {
          const a = i * stride + j;
          const b = a + 1;
          const c = (i + 1) * stride + j;
          const d = c + 1;
          // Outward CCW winding when advancing along +Z with theta from +X to +Y
          indices.push(a, b, c, b, d, c);
        }
      }

      if (capEnds) {
        const startC = positions.length / 3;
        positions.push(sections[0].x || 0, sections[0].y || 0, sections[0].z || 0);
        uvs.push(0.5, 0);
        for (let j = 0; j < radialSegs; j++) {
          indices.push(startC, j + 1, j);
        }
        const endC = positions.length / 3;
        const last = sections[n - 1];
        positions.push(last.x || 0, last.y || 0, last.z || 0);
        uvs.push(0.5, 1);
        const base = (n - 1) * stride;
        for (let j = 0; j < radialSegs; j++) {
          indices.push(endC, base + j, base + j + 1);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createHairStrip(length, widthBase, segs = 10, curveZ = -0.25, archY = -0.1) {
      const geo = new THREE.PlaneGeometry(widthBase, length, 2, segs);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const yRaw = pos.getY(i);
        const t = Math.max(0, Math.min(1, 1.0 - (yRaw + length * 0.5) / length));
        const taper = 1.0 - Math.pow(t, 1.35) * 0.78;
        pos.setX(i, pos.getX(i) * taper);
        pos.setY(i, -t * length + archY * Math.sin(t * Math.PI));
        pos.setZ(i, curveZ * t * t + Math.sin(t * Math.PI * 0.9) * -0.05);
      }
      geo.computeVertexNormals();
      return geo;
    }


    // =========================================================================
    // 3. SCENE, RENDERER, PMREM ENVIRONMENT & WEATHER PRESETS
    // =========================================================================

    const WEATHER_MODES = [
      {
        name: "Storm",
        sub: "Overcast Storm Valley",
        fogColor: new THREE.Color(0x283540),
        fogDensity: 0.0056,
        fogNear: 38.0,
        fogFar: 98.0,
        gloom: 1.0,
        golden: 0.0,
        hemiSky: 0x9ab4ca,
        hemiGround: 0x263224,
        hemiInt: 1.02,
        sunColor: 0xc2d4e4,
        sunInt: 1.55,
        rimColor: 0x8bb2d4,
        rimInt: 0.85,
        sunDir: new THREE.Vector3(0.32, 0.42, 0.85).normalize(),
        exposure: 1.18
      },
      {
        name: "Golden",
        sub: "Autumn Wind at Dusk",
        fogColor: new THREE.Color(0x8c7056),
        fogDensity: 0.0040,
        fogNear: 46.0,
        fogFar: 122.0,
        gloom: 0.0,
        golden: 1.0,
        hemiSky: 0xffc891,
        hemiGround: 0x3b2c1d,
        hemiInt: 0.95,
        sunColor: 0xffb36b,
        sunInt: 2.35,
        rimColor: 0xffd5a2,
        rimInt: 0.95,
        sunDir: new THREE.Vector3(0.62, 0.24, 0.74).normalize(),
        exposure: 0.96
      },
      {
        name: "Sunbreak",
        sub: "Misty Valley Sunbreak",
        fogColor: new THREE.Color(0x7d98ab),
        fogDensity: 0.0031,
        fogNear: 48.0,
        fogFar: 126.0,
        gloom: 0.0,
        golden: 0.0,
        hemiSky: 0xc9e0f2,
        hemiGround: 0x34462c,
        hemiInt: 1.25,
        sunColor: 0xfff0d8,
        sunInt: 2.35,
        rimColor: 0xaad0ee,
        rimInt: 0.85,
        sunDir: new THREE.Vector3(0.28, 0.48, 0.83).normalize(),
        exposure: 1.10
      }
    ];
    let weatherIdx = 0;

    scene.background = WEATHER_MODES[0].fogColor.clone();
    scene.fog = new THREE.FogExp2(WEATHER_MODES[0].fogColor.getHex(), WEATHER_MODES[0].fogDensity);












    // Procedural PMREM sky environment so iron armor, horse coat & wet eyes gleam realistically!
    function buildEnvMap() {
      const envScene = new THREE.Scene();
      const envGeo = new THREE.SphereGeometry(50, 24, 16);
      const envMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          varying vec3 vD;
          void main() {
            float h = clamp(vD.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 ground = vec3(0.08, 0.11, 0.08);
            vec3 horiz  = vec3(0.50, 0.56, 0.62);
            vec3 zenith = vec3(0.18, 0.26, 0.36);
            vec3 col = mix(ground, horiz, smoothstep(0.35, 0.52, h));
            col = mix(col, zenith, smoothstep(0.52, 0.95, h));
            float sun = pow(max(dot(vD, normalize(vec3(0.45, 0.42, 0.78))), 0.0), 18.0);
            col += vec3(1.1, 0.98, 0.82) * sun;
            float rim = pow(max(dot(vD, normalize(vec3(-0.6, 0.35, -0.7))), 0.0), 10.0);
            col += vec3(0.45, 0.62, 0.78) * rim;
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      envScene.add(new THREE.Mesh(envGeo, envMat));
      const pmrem = new THREE.PMREMGenerator(renderer);
      const rt = pmrem.fromScene(envScene, 0.04);
      scene.environment = rt.texture;
      pmrem.dispose();
    }
    buildEnvMap();

    const hemiLight = new THREE.HemisphereLight(0x9ab4ca, 0x263224, 1.02);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xc2d4e4, 1.55);
    dirLight.position.set(55, 78, 85);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 240;
    const sd = 42;
    dirLight.shadow.camera.left = -sd;
    dirLight.shadow.camera.right = sd;
    dirLight.shadow.camera.top = sd;
    dirLight.shadow.camera.bottom = -sd;
    dirLight.shadow.bias = -0.00035;
    dirLight.shadow.normalBias = 0.025;
    scene.add(dirLight);
    scene.add(dirLight.target);

    // Subtle crisp rim/backlight so horse & samurai silhouette separates dramatically
    const rimLight = new THREE.DirectionalLight(0x8bb2d4, 0.85);
    rimLight.position.set(-45, 34, -55);
    scene.add(rimLight);
    scene.add(rimLight.target);


    // =========================================================================
    // 4. SKY DOME (Storm Clouds, Golden Dusk & Sunbreak)
    // =========================================================================
    const skyUniforms = {
      uTime: { value: 0 },
      uWindDir: { value: new THREE.Vector2(0.7, 0.7) },
      uLightning: { value: 0 },
      uGloomMix: { value: 1.0 },
      uGoldenMix: { value: 0.0 },
      uSunDir: { value: WEATHER_MODES[0].sunDir.clone() }
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec2 uWindDir;
        uniform float uLightning;
        uniform float uGloomMix;
        uniform float uGoldenMix;
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p); p *= 2.04; a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);

          vec3 gloomHoriz = vec3(0.20, 0.25, 0.30);
          vec3 gloomZen   = vec3(0.08, 0.11, 0.15);
          vec3 sunHoriz   = vec3(0.56, 0.68, 0.78);
          vec3 sunZen     = vec3(0.14, 0.30, 0.54);
          vec3 goldHoriz  = vec3(0.84, 0.54, 0.30);
          vec3 goldZen    = vec3(0.18, 0.22, 0.36);

          vec3 horizCol = mix(mix(sunHoriz, goldHoriz, uGoldenMix), gloomHoriz, uGloomMix);
          vec3 zenCol   = mix(mix(sunZen, goldZen, uGoldenMix), gloomZen, uGloomMix);
          vec3 sky = mix(horizCol, zenCol, pow(h, 0.52));

          vec2 cloudUV = dir.xz / (h + 0.18) * 1.4 - uWindDir * uTime * 0.024;
          float c1 = fbm(cloudUV);
          float c2 = fbm(cloudUV * 2.15 + vec2(3.1, -2.4) - uWindDir * uTime * 0.042);
          float cloudDensity = smoothstep(0.30 - (1.0 - uGloomMix) * 0.14, 0.85, c1 * 0.7 + c2 * 0.35);

          vec3 gloomDark = vec3(0.085, 0.105, 0.13);
          vec3 gloomLit  = vec3(0.46, 0.52, 0.57);
          vec3 sunCloud  = vec3(0.92, 0.94, 0.97);
          vec3 goldCloud = vec3(0.96, 0.68, 0.42);

          vec3 clearCloud = mix(sunCloud, goldCloud, uGoldenMix);
          vec3 cloudCol = mix(clearCloud, mix(gloomLit, gloomDark, smoothstep(0.26, 0.78, cloudDensity)), uGloomMix);

          vec3 sunDir = normalize(uSunDir);
          float sunGlow = pow(max(dot(dir, sunDir), 0.0), 10.0);
          float sunCore = pow(max(dot(dir, sunDir), 0.0), 180.0);
          vec3 glowTint = mix(vec3(0.42, 0.44, 0.42), vec3(0.92, 0.56, 0.24), uGoldenMix);
          sky += glowTint * sunGlow * mix(1.0, 0.42, uGloomMix);
          sky += vec3(0.95, 0.88, 0.74) * sunCore * mix(1.4, 0.28, uGloomMix);

          cloudCol += vec3(0.38, 0.46, 0.58) * uLightning * (1.0 - c1 * 0.5);

          float cloudOpacity = mix(0.56, 0.90, uGloomMix) * smoothstep(0.01, 0.25, h);
          sky = mix(sky, cloudCol, cloudOpacity * cloudDensity);
          sky = mix(horizCol, sky, smoothstep(0.0, 0.12, h));

          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1850, 32, 20), skyMat);
    scene.add(skyDome);

    // =========================================================================
    // 5. TERRAIN & REFLECTIVE RIVER
    // =========================================================================
    const WORLD_SIZE = 1800;
    const TERRAIN_SEGS = 240;
    const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const tColors = new Float32Array(posAttr.count * 3);

    const colWetPebble = new THREE.Color(0x1f2526);
    const colDryPebble = new THREE.Color(0x313631);
    const colSoil      = new THREE.Color(0x1a2811);
    const colMeadow    = new THREE.Color(0x283e18);
    const colRock      = new THREE.Color(0x2e3437);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = getTerrainHeight(x, z);
      posAttr.setY(i, y);

      const slope = getTerrainSlope(x, z);
      const aboveWater = y - WATER_LEVEL;

      if (aboveWater < 0.25) {
        tmpCol.copy(colWetPebble);
      } else if (aboveWater < 1.35) {
        const t = (aboveWater - 0.25) / 1.1;
        tmpCol.copy(colWetPebble).lerp(colDryPebble, Math.min(1, t * 1.4));
        if (t > 0.65) tmpCol.lerp(colSoil, (t - 0.65) / 0.35);
      } else {
        const hNorm = THREE.MathUtils.clamp((y + 6) / 24, 0, 1);
        tmpCol.copy(colSoil).lerp(colMeadow, hNorm);
        if (slope > 0.28) {
          tmpCol.lerp(colRock, THREE.MathUtils.clamp((slope - 0.28) * 2.4, 0, 0.85));
        }
      }

      const speck = (Math.sin(x * 1.7) * Math.cos(z * 1.9)) * 0.03;
      tColors[i * 3]     = THREE.MathUtils.clamp(tmpCol.r + speck, 0, 1);
      tColors[i * 3 + 1] = THREE.MathUtils.clamp(tmpCol.g + speck, 0, 1);
      tColors[i * 3 + 2] = THREE.MathUtils.clamp(tmpCol.b + speck, 0, 1);
    }
    terrainGeo.setAttribute("color", new THREE.BufferAttribute(tColors, 3));
    terrainGeo.computeVertexNormals();

    function makeMeadowGroundTexture() {
      const w = 512, h = 512;
      const c = makeCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#26381a";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const r = Math.random();
        ctx.fillStyle = r > 0.62 ? "#355220" : (r > 0.28 ? "#1c2d13" : "#16210f");
        ctx.fillRect(x, y, 2 + Math.random() * 5, 1 + Math.random() * 3);
      }
      for (let i = 0; i < 2400; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const ang = Math.random() * Math.PI * 2;
        ctx.strokeStyle = Math.random() > 0.5 ? "rgba(74,108,34,0.35)" : "rgba(18,28,12,0.45)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * 7, y + Math.sin(ang) * 7); ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(65, 65);
      return tex;
    }

    const terrainBump = makeGroundNoiseBump();
    const terrainMap = makeMeadowGroundTexture();
    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: terrainMap,
        vertexColors: false,
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.06,
        bumpMap: terrainBump,
        bumpScale: 0.16
      })
    );
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    const sharedTerrainGLSL = `
      float getRiverCenterX(float z) {
        return sin(z * 0.013) * 34.0 + cos(z * 0.0052) * 20.0 + 24.0;
      }
      float getTerrainHeight(vec2 p) {
        float h = 0.0;
        h += sin(p.x * 0.011) * cos(p.y * 0.011) * 11.5;
        h += sin(p.x * 0.025 + 1.3) * sin(p.y * 0.022 - 0.7) * 4.2;
        h += cos(p.x * 0.058 - p.y * 0.048) * 1.25;
        float dRiver = abs(p.x - getRiverCenterX(p.y));
        float valleySmooth = smoothstep(0.0, 56.0, dRiver);
        h = h * (0.28 + 0.72 * valleySmooth);
        float bankSmooth = smoothstep(8.0, 25.0, dRiver);
        return -4.5 * (1.0 - bankSmooth) + h * bankSmooth;
      }
    `;

    const waterUniforms = {
      uTime: { value: 0 },
      uFogColor: { value: WEATHER_MODES[0].fogColor.clone() },
      uFogDensity: { value: WEATHER_MODES[0].fogDensity },
      uGloomMix: { value: 1.0 },
      uGoldenMix: { value: 0.0 },
      uSunDir: { value: WEATHER_MODES[0].sunDir.clone() }
    };

    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: waterUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vFogDepth;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          wp.y += sin(wp.x * 0.45 + uTime * 1.8) * 0.025 + cos(wp.z * 0.35 - uTime * 2.2) * 0.025;
          vWorldPos = wp.xyz;
          vec4 mv = viewMatrix * wp;
          vFogDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: sharedTerrainGLSL + `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uGloomMix;
        uniform float uGoldenMix;
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;
        varying float vFogDepth;

        void main() {
          float bedY = getTerrainHeight(vWorldPos.xz);
          float depth = ${WATER_LEVEL.toFixed(2)} - bedY;
          if (depth < -0.05) discard;

          vec2 uv1 = vWorldPos.xz * 0.26 + vec2(uTime * 0.08, -uTime * 0.42);
          vec2 uv2 = vec2(vWorldPos.x * 0.52 - vWorldPos.z * 0.34, vWorldPos.x * 0.34 + vWorldPos.z * 0.52) + vec2(uTime * 0.20, -uTime * 0.72);
          vec2 uv3 = vec2(vWorldPos.x * 0.88 + vWorldPos.z * 0.61, -vWorldPos.x * 0.61 + vWorldPos.z * 0.88) + vec2(-uTime * 0.31, -uTime * 0.94);
          float nx = sin(uv1.x * 2.1 + cos(uv1.y * 1.9)) * 0.06 + cos(uv2.x * 2.7 + uv2.y * 1.4) * 0.04 + sin(uv3.x * 3.1) * 0.025;
          float nz = cos(uv1.y * 2.4 + sin(uv1.x * 1.8)) * 0.06 + sin(uv2.y * 2.9 - uv2.x * 1.5) * 0.04 + cos(uv3.y * 3.3) * 0.025;
          vec3 N = normalize(vec3(nx, 1.0, nz));

          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = clamp(pow(1.0 - max(dot(N, V), 0.0), 3.2) * 0.92 + 0.12, 0.0, 1.0);

          vec3 deepCol = mix(mix(vec3(0.08, 0.21, 0.25), vec3(0.14, 0.13, 0.12), uGoldenMix), vec3(0.06, 0.11, 0.15), uGloomMix);
          vec3 reflDir = reflect(-V, N);
          vec3 skyReflClear = mix(vec3(0.55, 0.69, 0.80), vec3(0.82, 0.56, 0.34), uGoldenMix);
          vec3 skyRefl = mix(skyReflClear, vec3(0.26, 0.33, 0.39), uGloomMix);
          skyRefl = mix(skyRefl, vec3(0.10, 0.14, 0.19), clamp(reflDir.y * 1.4, 0.0, 1.0));

          vec3 H = normalize(normalize(uSunDir) + V);
          float spec = pow(max(dot(N, H), 0.0001), mix(95.0, 44.0, uGloomMix));
          vec3 specTint = mix(vec3(0.92, 0.95, 0.98), vec3(1.0, 0.78, 0.48), uGoldenMix);
          vec3 specCol = specTint * spec * mix(1.4, 0.58, uGloomMix);

          vec3 waterCol = mix(deepCol, skyRefl, fresnel) + specCol;
          waterCol += vec3(0.55, 0.60, 0.64) * (smoothstep(0.32, 0.02, depth) * 0.24);

          float alpha = smoothstep(0.0, 0.38, depth) * 0.92;
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          waterCol = mix(waterCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(waterCol, alpha);
        }
      `
    });
    const waterGeo = new THREE.PlaneGeometry(1600, 1600, 120, 120);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = WATER_LEVEL;
    scene.add(waterMesh);

    // =========================================================================
    // 6. DUAL-LAYER LUSH ARCHING GHOST OF TSUSHIMA GRASS SEA (InstancedMesh)
    // =========================================================================
    const NEAR_TUFT_COUNT = 18000;
    const NEAR_GRASS_RADIUS = 24.0;
    const NEAR_GRASS_PATCH = NEAR_GRASS_RADIUS * 2.0;

    const FAR_TUFT_COUNT = 13000;
    const FAR_GRASS_RADIUS = 78.0;
    const FAR_GRASS_PATCH = FAR_GRASS_RADIUS * 2.0;

    function buildTuftBaseGeometry(bladeCount = 5, widthScale = 1.0, heightScale = 1.0) {
      const pos = [];
      const uvs = [];
      const sideAttr = [];
      const idx = [];
      const SEGS = 5;
      let vOffset = 0;

      for (let b = 0; b < bladeCount; b++) {
        const ang = (b / bladeCount) * Math.PI * 2 + (b % 2) * 0.35 + (Math.random() - 0.5) * 0.25;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const radOff = (b === 0 ? 0.01 : 0.095);
        const xShift = ca * radOff;
        const zShift = sa * radOff;
        const lean = (0.34 + (b % 3) * 0.14) * heightScale; // graceful arching fountain droop!
        const hMax = (0.78 + (b % 3) * 0.18 + (b === 0 ? 0.12 : 0)) * heightScale;
        const baseW = (0.048 + (b % 2) * 0.012) * widthScale;

        for (let i = 0; i <= SEGS; i++) {
          const t = i / SEGS;
          // Broad lush base tapering cleanly into a razor-fine drooping arc tip
          const halfW = baseW * Math.pow(1.0 - t, 0.78);
          const outCurve = (t * t * 0.85 + Math.pow(t, 3.0) * 0.35) * lean;
          const py = t * hMax - Math.pow(t, 3.0) * lean * 0.28;

          if (i < SEGS) {
            // Blade perpendicular axis (-sa, ca) so blade fans radially outward
            const px = xShift + ca * outCurve;
            const pz = zShift + sa * outCurve;
            const xL = px - sa * halfW;
            const zL = pz + ca * halfW;
            const xR = px + sa * halfW;
            const zR = pz - ca * halfW;
            pos.push(xL, py, zL,  xR, py, zR);
            uvs.push(0, t, 1, t);
            sideAttr.push(-1.0, 1.0);
          } else {
            pos.push(xShift + ca * outCurve, py, zShift + sa * outCurve);
            uvs.push(0.5, 1.0);
            sideAttr.push(0.0);
          }
        }
        for (let i = 0; i < SEGS - 1; i++) {
          const row = vOffset + i * 2;
          idx.push(row, row + 1, row + 2, row + 1, row + 3, row + 2);
        }
        const last = vOffset + (SEGS - 1) * 2;
        idx.push(last, last + 1, last + 2);
        vOffset += SEGS * 2 + 1;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setAttribute("aSide", new THREE.Float32BufferAttribute(sideAttr, 1));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    }

    const grassUniforms = {
      uTime: { value: 0 },
      uHorsePos: { value: new THREE.Vector3() },
      uWindDir: { value: new THREE.Vector2(0.86, 0.51) },
      uSunDir: { value: WEATHER_MODES[0].sunDir.clone() },
      uGloomMix: { value: 1.0 },
      uGoldenMix: { value: 0.0 },
      uGustBoost: { value: 0.0 },
      uFoliageQuality: { value: 1.0 },
      uFogColor: { value: WEATHER_MODES[0].fogColor.clone() },
      uFogNear: { value: WEATHER_MODES[0].fogNear },
      uFogFar: { value: WEATHER_MODES[0].fogFar }
    };

    function makeGrassMaterial(radius, isFarLayer) {
      const patch = radius * 2.0;
      const mat = new THREE.ShaderMaterial({
        uniforms: Object.assign({}, grassUniforms, {
          uPatchRadius: { value: radius },
          uPatchSize: { value: patch },
          uHeightNorm: { value: isFarLayer ? 1.32 : 1.05 }
        }),
        side: THREE.DoubleSide,
        vertexShader: sharedTerrainGLSL + `
          attribute float aSide;

          uniform float uTime;
          uniform vec3 uHorsePos;
          uniform vec2 uWindDir;
          uniform float uGustBoost;
          uniform float uFoliageQuality;
          uniform float uPatchRadius;
          uniform float uPatchSize;
          uniform float uHeightNorm;

          varying float vHeight;
          varying float vClump;
          varying float vWave;
          varying float vSide;
          varying vec3 vWorldPos;
          varying vec3 vNormalW;

          float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          float noise2D(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
              mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }

          void main() {
            float h = clamp(position.y / uHeightNorm, 0.0, 1.0);
            vHeight = h;
            vSide = aSide;

            vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            vec4 localWorld = instanceMatrix * vec4(position, 1.0);
            vec3 offsetFromRoot = localWorld.xyz - instOrigin.xyz;

            vec2 wrapped = mod(instOrigin.xz - uHorsePos.xz + uPatchRadius, uPatchSize) - uPatchRadius;
            vec2 rootXZ = uHorsePos.xz + wrapped;

            float groundY = getTerrainHeight(rootXZ);
            float shoreFade = smoothstep(${(WATER_LEVEL + 0.50).toFixed(2)}, ${(WATER_LEVEL + 1.40).toFixed(2)}, groundY);
            float templeClear = smoothstep(14.5, 22.0, length(rootXZ - vec2(18.0, 122.0)));
            float edgeFade = 1.0 - smoothstep(uPatchRadius * 0.72, uPatchRadius * 0.99, length(wrapped));
            float clumpH = mix(0.76, 1.24, noise2D(rootXZ * 0.09 + vec2(3.4, -1.7)));
            offsetFromRoot *= shoreFade * templeClear * edgeFade * vec3(1.0, clumpH, 1.0);

            vec4 worldPos = vec4(rootXZ.x + offsetFromRoot.x, groundY - 0.06 + offsetFromRoot.y, rootXZ.y + offsetFromRoot.z, 1.0);

            vClump = noise2D(rootXZ * 0.13);

            vec2 windDir = normalize(uWindDir);
            float phase = dot(rootXZ, windDir) * 0.12 - uTime * (2.0 + uGustBoost * 1.9);
            float wave = sin(phase) * 0.5 + 0.5;
            float gustWave = wave * wave;
            vWave = gustWave;

            float curl = 0.0;
            if (uFoliageQuality > 0.5) {
              vec2 curlUv = rootXZ * 0.24 - windDir * (uTime * 0.62);
              curl = (noise2D(curlUv) - 0.5) * 0.78;
            }

            float sway = (0.14 + gustWave * 0.54 + uGustBoost * 0.50 + curl * 0.26) * (h * h) * shoreFade;
            worldPos.xz += windDir * sway;
            worldPos.y -= min(sway * sway * 0.30, h * 0.42);

            // Horse parting / trampling trail (computed from blade ROOT so vertices never split across origin!)
            vec2 away = rootXZ - uHorsePos.xz;
            float horseDist = length(away);
            if (horseDist < 2.25 && horseDist > 0.001) {
              float push = smoothstep(2.25, 0.45, horseDist);
              vec2 dir = away / horseDist;
              float sidePush = push * smoothstep(0.0, 0.72, horseDist) * 0.82 * h;
              worldPos.xz += dir * sidePush;
              worldPos.y -= push * 0.62 * h;
            }

            vWorldPos = worldPos.xyz;

            vec3 baseNormal = normalize(mat3(instanceMatrix) * vec3(0.0, 0.45, 1.0));
            vec3 bentWorld = normalize(vec3(-windDir.x * sway * 1.25, 1.0, -windDir.y * sway * 1.25));
            vNormalW = normalize(mix(baseNormal, bentWorld, 0.55 + 0.35 * h));

            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform float uGloomMix;
          uniform float uGoldenMix;
          uniform float uFoliageQuality;
          uniform vec3 uFogColor;
          uniform float uFogNear;
          uniform float uFogFar;

          varying float vHeight;
          varying float vClump;
          varying float vWave;
          varying float vSide;
          varying vec3 vWorldPos;
          varying vec3 vNormalW;

          void main() {
            // Deep lush root AO (reference image!)
            vec3 rootStorm = vec3(0.015, 0.042, 0.025);
            vec3 rootSun   = vec3(0.025, 0.068, 0.015);
            vec3 rootGold  = vec3(0.048, 0.038, 0.014);
            vec3 rootCol = mix(mix(rootSun, rootGold, uGoldenMix), rootStorm, uGloomMix);

            // Rich vibrant emerald-chartreuse grass sea (matching reference!)
            vec3 lushStorm = vec3(0.11, 0.27, 0.14);
            vec3 lushSun   = vec3(0.24, 0.52, 0.085);
            vec3 lushGold  = vec3(0.46, 0.38, 0.11);
            vec3 lushTip = mix(mix(lushSun, lushGold, uGoldenMix), lushStorm, uGloomMix);

            vec3 brightStorm = vec3(0.22, 0.36, 0.20);
            vec3 brightSun   = vec3(0.50, 0.74, 0.17);
            vec3 brightGold  = vec3(0.76, 0.56, 0.19);
            vec3 brightTip = mix(mix(brightSun, brightGold, uGoldenMix), brightStorm, uGloomMix);

            vec3 tipCol = mix(lushTip, brightTip, smoothstep(0.18, 0.86, vClump * 0.65 + vWave * 0.45));
            vec3 col = mix(rootCol, tipCol, pow(vHeight, 0.88));

            // Curved rounded V-rib highlight down each grass blade!
            float ribHighlight = 1.0 - abs(vSide) * 0.24;
            vec3 N = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
            vec3 L = normalize(uSunDir);
            vec3 V = normalize(cameraPosition - vWorldPos);

            float ndl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
            float ao = mix(0.26, 1.12, pow(vHeight, 0.92));
            col *= mix(0.52, 1.24, ndl) * ao * ribHighlight;

            // Sunlit rolling wind-wave crests
            col *= 1.0 + vWave * mix(0.26, 0.14, uGloomMix) * vHeight;

            if (uFoliageQuality > 0.5) {
              float sss = pow(max(dot(V, -L), 0.0001), 2.6) * pow(vHeight, 1.15);
              vec3 sssTint = mix(mix(vec3(0.58, 0.82, 0.16), vec3(0.98, 0.68, 0.20), uGoldenMix), vec3(0.32, 0.50, 0.36), uGloomMix);
              col += sssTint * sss * mix(0.68, 0.32, uGloomMix);

              vec3 H = normalize(L + V);
              float spec = pow(max(dot(N, H), 0.0001), 28.0) * smoothstep(0.32, 1.0, vHeight) * (1.0 - abs(vSide) * 0.45);
              col += vec3(0.86, 0.92, 0.80) * spec * mix(0.28, 0.42, uGloomMix);
            }

            float dist = length(cameraPosition - vWorldPos);
            float fogFactor = smoothstep(uFogNear, uFogFar, dist);
            col = mix(col, uFogColor, fogFactor);

            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      });
      return mat;
    }

    const dummy = new THREE.Object3D();
    function populateGrassLayer(mesh, count, patch) {
      for (let i = 0; i < count; i++) {
        dummy.position.set((Math.random() - 0.5) * patch, 0, (Math.random() - 0.5) * patch);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        const hS = 0.78 + Math.random() * 0.76;
        dummy.scale.set(1.02 + 0.34 * hS, hS, 1.02 + 0.34 * hS);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    const nearTuftGeo = buildTuftBaseGeometry(5, 1.0, 1.0);
    const grassMat = makeGrassMaterial(NEAR_GRASS_RADIUS, false);
    const grassMesh = new THREE.InstancedMesh(nearTuftGeo, grassMat, NEAR_TUFT_COUNT);
    grassMesh.frustumCulled = false;
    populateGrassLayer(grassMesh, NEAR_TUFT_COUNT, NEAR_GRASS_PATCH);
    scene.add(grassMesh);

    const farTuftGeo = buildTuftBaseGeometry(4, 1.45, 1.25);
    const grassFarMat = makeGrassMaterial(FAR_GRASS_RADIUS, true);
    const grassFarMesh = new THREE.InstancedMesh(farTuftGeo, grassFarMat, FAR_TUFT_COUNT);
    grassFarMesh.frustumCulled = false;
    populateGrassLayer(grassFarMesh, FAR_TUFT_COUNT, FAR_GRASS_PATCH);
    scene.add(grassFarMesh);

    // =========================================================================
    // 7. WILDFLOWER MEADOW CARPETS (Pink, Crimson Spider Lily & Golden Blooms)
    // =========================================================================
    const FLOWER_COUNT = 11000;
    const FLOWER_RADIUS = 74.0;
    const FLOWER_PATCH = FLOWER_RADIUS * 2.0;

    function buildFlowerGeometry() {
      const pos = [];
      const isPetal = [];
      const idx = [];
      pos.push(-0.022, 0.0, 0,  0.022, 0.0, 0,  0.016, 0.64, 0,  -0.016, 0.64, 0);
      isPetal.push(0, 0, 0, 0);
      idx.push(0, 1, 2, 0, 2, 3);

      const centerIdx = 4;
      pos.push(0, 0.64, 0);
      isPetal.push(0.4);
      for (let k = 0; k < 5; k++) {
        const a0 = (k / 5) * Math.PI * 2;
        const a1 = ((k + 0.35) / 5) * Math.PI * 2;
        const a2 = ((k + 0.7) / 5) * Math.PI * 2;
        const r = 0.16;
        const base = pos.length / 3;
        pos.push(
          Math.cos(a0) * r * 0.55, 0.67, Math.sin(a0) * r * 0.55,
          Math.cos(a1) * r,        0.70, Math.sin(a1) * r,
          Math.cos(a2) * r * 0.55, 0.67, Math.sin(a2) * r * 0.55
        );
        isPetal.push(1, 1, 1);
        idx.push(centerIdx, base, base + 1, centerIdx, base + 1, base + 2);
      }

      const geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("aIsPetal", new THREE.Float32BufferAttribute(isPetal, 1));
      geo.setIndex(idx);
      geo.instanceCount = FLOWER_COUNT;
      return geo;
    }

    const flowerGeo = buildFlowerGeometry();
    const flOffsets = new Float32Array(FLOWER_COUNT * 2);
    const flParams  = new Float32Array(FLOWER_COUNT * 4);
    for (let i = 0; i < FLOWER_COUNT; i++) {
      flOffsets[i * 2]     = (Math.random() - 0.5) * FLOWER_PATCH;
      flOffsets[i * 2 + 1] = (Math.random() - 0.5) * FLOWER_PATCH;
      flParams[i * 4]     = 0.78 + Math.random() * 0.85;
      flParams[i * 4 + 1] = Math.random() * Math.PI * 2;
      flParams[i * 4 + 2] = Math.random();
      flParams[i * 4 + 3] = Math.random() * 6.28;
    }
    flowerGeo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(flOffsets, 2));
    flowerGeo.setAttribute("aParams", new THREE.InstancedBufferAttribute(flParams, 4));

    const flowerMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: grassUniforms,
      vertexShader: sharedTerrainGLSL + `
        attribute vec2 aOffset;
        attribute vec4 aParams;
        attribute float aIsPetal;

        uniform float uTime;
        uniform vec3 uHorsePos;
        uniform vec2 uWindDir;
        uniform float uGustBoost;

        varying float vPetal;
        varying vec3 vFlowerCol;
        varying vec3 vWorldPos;

        float patchHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float patchNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(patchHash(i), patchHash(i + vec2(1.0, 0.0)), u.x),
            mix(patchHash(i + vec2(0.0, 1.0)), patchHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          float R = ${FLOWER_RADIUS.toFixed(1)};
          float P = ${FLOWER_PATCH.toFixed(1)};
          vec2 wrapped = mod(aOffset - uHorsePos.xz + R, P) - R;
          vec2 worldXZ = uHorsePos.xz + wrapped;

          float groundY = getTerrainHeight(worldXZ);
          float shoreFade = smoothstep(${(WATER_LEVEL + 0.85).toFixed(2)}, ${(WATER_LEVEL + 1.85).toFixed(2)}, groundY);
          float templeClear = smoothstep(14.5, 22.0, length(worldXZ - vec2(18.0, 122.0)));
          float edgeFade = 1.0 - smoothstep(R * 0.72, R * 0.98, length(wrapped));

          float densityNoise = patchNoise(worldXZ * 0.045 + vec2(1.2, 0.8));
          float zone = patchNoise(worldXZ * 0.025 + vec2(7.3, 2.1));
          float subZone = patchNoise(worldXZ * 0.065 - vec2(1.8, 5.2));
          float scale = aParams.x * shoreFade * templeClear * edgeFade * smoothstep(0.18, 0.50, densityNoise);

          vec3 pinkCol   = vec3(0.90, 0.64, 0.76);
          vec3 redCol    = vec3(0.84, 0.16, 0.18);
          vec3 whiteCol  = vec3(0.93, 0.91, 0.86);
          vec3 yellowCol = vec3(0.92, 0.78, 0.28);
          vec3 col = pinkCol;
          if (zone > 0.50) col = mix(pinkCol, redCol, smoothstep(0.50, 0.68, zone));
          if (subZone > 0.62) col = mix(col, whiteCol, smoothstep(0.62, 0.80, subZone));
          if (aParams.z > 0.82) col = yellowCol;
          vFlowerCol = col;
          vPetal = aIsPetal;

          vec3 localPos = position * scale;
          float c = cos(aParams.y), s = sin(aParams.y);
          vec3 rotated = vec3(localPos.x * c - localPos.z * s, localPos.y, localPos.x * s + localPos.z * c);

          float t = clamp(position.y / 0.70, 0.0, 1.0);
          vec2 windDir = normalize(uWindDir);
          float wave = sin(dot(worldXZ, windDir) * 0.10 - uTime * (1.8 + uGustBoost * 1.6));
          float bend = t * t * ((0.28 + 0.30 * wave) * (1.0 + uGustBoost)) * scale;
          rotated.x += windDir.x * bend;
          rotated.z += windDir.y * bend;

          vec2 away = worldXZ - uHorsePos.xz;
          float horseDist = length(away);
          if (horseDist < 2.6 && horseDist > 0.001) {
            float push = smoothstep(2.6, 0.35, horseDist);
            rotated.xz += (away / horseDist) * push * t * 1.2 * scale;
            rotated.y *= (1.0 - push * 0.55 * t);
          }

          vec3 finalWorld = vec3(worldXZ.x, groundY - 0.02, worldXZ.y) + rotated;
          vWorldPos = finalWorld;
          gl_Position = projectionMatrix * viewMatrix * vec4(finalWorld, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        uniform float uGloomMix;
        uniform vec3 uSunDir;
        uniform float uFoliageQuality;

        varying float vPetal;
        varying vec3 vFlowerCol;
        varying vec3 vWorldPos;

        void main() {
          vec3 stemCol = vec3(0.11, 0.22, 0.10);
          vec3 centerCol = vec3(0.78, 0.64, 0.22);

          vec3 col = stemCol;
          if (vPetal > 0.7) col = vFlowerCol;
          else if (vPetal > 0.2) col = centerCol;

          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(col, mix(vec3(lum), col, 0.78) * 0.88, uGloomMix);

          if (vPetal > 0.7 && uFoliageQuality > 0.5) {
            vec3 V = normalize(cameraPosition - vWorldPos);
            float backGlow = pow(max(dot(V, -normalize(uSunDir)), 0.0001), 2.5);
            col += vFlowerCol * backGlow * mix(0.45, 0.22, uGloomMix);
          }

          float dist = length(cameraPosition - vWorldPos);
          col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const flowerMesh = new THREE.Mesh(flowerGeo, flowerMat);
    flowerMesh.frustumCulled = false;
    scene.add(flowerMesh);

    // =========================================================================
    // 8. 360° FORESTED MOUNTAIN RANGES, CEDAR TREELINE & VALLEY MIST
    // =========================================================================
    function mountainNoise(ang, rad, seed) {
      let n = 0;
      n += Math.sin(ang * 3.0 + seed) * 0.42;
      n += Math.sin(ang * 7.0 - seed * 1.4) * 0.28;
      n += Math.cos(ang * 13.0 + seed * 0.7) * 0.16;
      n += Math.sin(ang * 23.0 + rad * 0.02 + seed * 2.1) * 0.08;
      return n * 0.5 + 0.5;
    }

    const mountainSharedUniforms = {
      uTime: grassUniforms.uTime,
      uSunDir: grassUniforms.uSunDir,
      uGloomMix: grassUniforms.uGloomMix,
      uGoldenMix: grassUniforms.uGoldenMix,
      uFogColor: grassUniforms.uFogColor
    };

    const mountainMat = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, mountainSharedUniforms, {
        uHazeStrength: { value: 0.34 }
      }),
      side: THREE.DoubleSide,
      fog: false,
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying float vRidgeT;
        attribute float aRidgeT;
        void main() {
          vRidgeT = aRidgeT;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uGloomMix;
        uniform float uGoldenMix;
        uniform vec3 uFogColor;
        uniform float uHazeStrength;

        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying float vRidgeT;

        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p); p *= 2.07; a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 N = normalize(vNormalW);
          vec3 L = normalize(uSunDir);
          float ndl = clamp(dot(N, L) * 0.65 + 0.35, 0.0, 1.0);

          float slope = 1.0 - clamp(N.y, 0.0, 1.0);
          // Multi-octave tree-crown stippling so slopes read like a carpet of 100,000 real trees (Tsushima Image 1!)
          float crownMacro = fbm(vWorldPos.xz * 0.045);
          float crownMed   = fbm(vWorldPos.xz * 0.16 + vec2(2.7, -4.1));
          float crownFine  = noise2(vWorldPos.xz * 0.48 + vec2(vWorldPos.y * 0.25, 1.3));
          float canopyBump = crownMed * 0.6 + crownFine * 0.4;
          float crownLit   = smoothstep(0.28, 0.78, canopyBump);

          // Rich lush dark-emerald forested hills (Storm slate-pine, Sunbreak Tsushima emerald, Golden olive-amber)
          vec3 darkStorm = vec3(0.045, 0.082, 0.070);
          vec3 litStorm  = vec3(0.115, 0.175, 0.135);
          vec3 darkSun   = vec3(0.042, 0.105, 0.048);
          vec3 litSun    = vec3(0.145, 0.265, 0.095);
          vec3 darkGold  = vec3(0.085, 0.072, 0.048);
          vec3 litGold   = vec3(0.24, 0.195, 0.11);

          vec3 cDark = mix(mix(darkSun, darkGold, uGoldenMix), darkStorm, uGloomMix);
          vec3 cLit  = mix(mix(litSun, litGold, uGoldenMix), litStorm, uGloomMix);
          vec3 forestCol = mix(cDark, cLit, crownLit * (0.65 + 0.35 * crownMacro));

          // Exposed rocky granite cliff faces on very steep flanks
          float cliffMask = smoothstep(0.52, 0.76, slope + (crownMacro - 0.5) * 0.32);
          vec3 rockStorm = vec3(0.26, 0.30, 0.31);
          vec3 rockSun   = vec3(0.46, 0.45, 0.40);
          vec3 rockGold  = vec3(0.52, 0.40, 0.29);
          vec3 cliffCol = mix(mix(rockSun, rockGold, uGoldenMix), rockStorm, uGloomMix) * (0.78 + crownFine * 0.42);
          vec3 col = mix(forestCol, cliffCol, cliffMask * smoothstep(0.08, 0.45, vRidgeT));

          // Subtle moving cloud shadows sweeping across forested mounds
          float cShadow = mix(0.68, 1.06, smoothstep(0.30, 0.76, noise2(vWorldPos.xz * 0.0075 - vec2(uTime * 0.014, uTime * 0.009))));
          col *= mix(0.44, 1.24, ndl) * cShadow;

          // Subtle valley mist at shoreline / foothills
          float valleyMist = smoothstep(32.0, -5.0, vWorldPos.y);
          vec3 mistCol = mix(uFogColor, mix(vec3(0.66, 0.78, 0.88), vec3(0.42, 0.49, 0.54), uGloomMix), 0.35);
          col = mix(col, mistCol, valleyMist * 0.52);

          // Azure-blue distant peak aerial perspective (real Tsushima archipelago!)
          vec3 azureHaze = mix(mix(vec3(0.38, 0.58, 0.78), vec3(0.62, 0.46, 0.36), uGoldenMix), vec3(0.22, 0.29, 0.36), uGloomMix);
          vec3 hazeTarget = mix(azureHaze, uFogColor, 0.32);
          col = mix(col, hazeTarget, clamp(uHazeStrength * (0.68 + 0.32 * (1.0 - vRidgeT)), 0.0, 0.82));

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });

    const farMountainMat = mountainMat.clone();
    farMountainMat.uniforms = Object.assign({}, mountainSharedUniforms, {
      uHazeStrength: { value: 0.72 }
    });

    // Procedural feathered Japanese cedar/pine tree silhouette texture for distant mountains
    function makeDistantCedarCardTexture(variant = 0) {
      const w = 256, h = 384;
      const c = makeCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, w, h);

      // Slightly gnarled dark trunk
      ctx.strokeStyle = variant === 2 ? "#c2bcb0" : "#1c1814";
      ctx.lineCap = "round";
      const lean = (variant - 0.5) * 18;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h);
      ctx.quadraticCurveTo(w * 0.5 + lean * 0.5, h * 0.55, w * 0.5 + lean, h * 0.14);
      ctx.stroke();

      // Irregular multi-tiered sweeping boughs & feathery needle clouds (with real sky gaps!)
      const tiers = variant === 1 ? 8 : 7;
      for (let t = 0; t < tiers; t++) {
        const tf = t / (tiers - 1); // 0 bottom .. 1 crown
        const cy = h * (0.80 - tf * 0.66);
        const spread = (1.0 - Math.pow(tf, 0.92) * 0.72) * (variant === 1 ? 94 : 108);
        const pads = t === tiers - 1 ? 1 : (2 + (t % 2));

        for (let p = 0; p < pads; p++) {
          const dir = pads === 1 ? 0 : (p === 0 ? -1 : (p === 1 ? 1 : (Math.random() > 0.5 ? 0.45 : -0.45)));
          const px = w * 0.5 + lean * tf + dir * spread * (0.55 + Math.random() * 0.35);
          const py = cy + (Math.random() - 0.5) * 18;

          // Subtle bough limb linking trunk to needle pad
          ctx.strokeStyle = variant === 2 ? "#9a9488" : "#1a1511";
          ctx.lineWidth = 4.5 * (1.0 - tf * 0.5);
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + lean * tf, cy + 8);
          ctx.lineTo(px, py + 4);
          ctx.stroke();

          // Feathery needle/leaf cluster composed of many overlapping fanning sprigs
          const sprigs = 14;
          const rPad = 24 + (1.0 - tf) * 18 + Math.random() * 10;
          for (let s = 0; s < sprigs; s++) {
            const sa = (s / sprigs) * Math.PI * 2 + Math.random() * 0.4;
            const sr = Math.random() * rPad * 0.62;
            const sx = px + Math.cos(sa) * sr * 1.25;
            const sy = py + Math.sin(sa) * sr * 0.52;
            const lw = 7 + Math.random() * 10;
            const lh = 4 + Math.random() * 6;
            const tone = Math.random();
            if (variant === 3) {
              ctx.fillStyle = tone > 0.5 ? "#7a1d17" : "#9c2d1b";
            } else if (variant === 2) {
              ctx.fillStyle = tone > 0.5 ? "#dcd6ca" : "#c6bfb2";
            } else {
              ctx.fillStyle = tone > 0.65 ? "#2e4c30" : (tone > 0.3 ? "#1f3723" : "#15281a");
            }
            ctx.beginPath();
            ctx.ellipse(sx, sy, lw, lh, sa * 0.35, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const distantCedarTexA = makeDistantCedarCardTexture(0);
    const distantCedarTexB = makeDistantCedarCardTexture(1);
    const distantMapleTex  = makeDistantCedarCardTexture(3);

    function makeDistantTreeCardMat(tex, tintScale) {
      return new THREE.ShaderMaterial({
        uniforms: Object.assign({}, mountainSharedUniforms, {
          uMap: { value: tex },
          uTintScale: { value: tintScale }
        }),
        side: THREE.DoubleSide,
        fog: false,
        vertexShader: `
          varying vec3 vWorldPos;
          varying vec2 vUv;
          varying float vTip;
          void main() {
            vUv = uv;
            vTip = clamp(uv.y, 0.0, 1.0);
            vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform float uTintScale;
          uniform float uGloomMix;
          uniform float uGoldenMix;
          uniform vec3 uFogColor;
          varying vec3 vWorldPos;
          varying vec2 vUv;
          varying float vTip;
          void main() {
            vec4 texel = texture2D(uMap, vUv);
            if (texel.a < 0.38) discard;
            vec3 stormTone = texel.rgb * vec3(0.46, 0.56, 0.52);
            vec3 sunTone   = texel.rgb * vec3(0.68, 0.78, 0.62);
            vec3 goldTone  = texel.rgb * vec3(0.76, 0.58, 0.42);
            vec3 col = mix(mix(sunTone, goldTone, uGoldenMix), stormTone, uGloomMix) * uTintScale;
            col *= 0.80 + vTip * 0.36;
            float haze = 0.24 + smoothstep(36.0, -4.0, vWorldPos.y) * 0.36;
            col = mix(col, uFogColor, clamp(haze, 0.0, 0.72));
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      });
    }

    const cedarMatA = makeDistantTreeCardMat(distantCedarTexA, 1.0);
    const cedarMatB = makeDistantTreeCardMat(distantCedarTexB, 0.92);
    const farMapleMat = makeDistantTreeCardMat(distantMapleTex, 0.95);

    // 3-plane crossed star billboard geometry (12 tris/tree — looks feathery from 360°!)
    function buildCrossedTreeCardGeo() {
      const planes = [];
      for (let p = 0; p < 3; p++) {
        const g = new THREE.PlaneGeometry(1.0, 1.0);
        g.translate(0, 0.46, 0);
        g.rotateY((p * Math.PI) / 3);
        planes.push(g);
      }
      return mergeGeometriesSimple(planes);
    }

    function buildMountainRing(innerR, outerR, baseH, peakH, segsAng, segsRad, seed, mat, spawnCedars) {
      const positions = [];
      const uvs = [];
      const ridgeTs = [];
      const indices = [];

      const ridgeProfile = [];
      for (let i = 0; i <= segsAng; i++) {
        const ang = (i / segsAng) * Math.PI * 2;
        const n = mountainNoise(ang, outerR, seed);
        let crestH = baseH + Math.pow(n, 1.15) * (peakH - baseH);
        // Carve a graceful low saddle right in front of Mount Yotei (ang ~1.09 rad) so the volcano rises cleanly!
        if (spawnCedars) {
          let dA = ang - 1.09;
          while (dA > Math.PI) dA -= Math.PI * 2;
          while (dA < -Math.PI) dA += Math.PI * 2;
          const saddle = Math.exp(-(dA * dA) / 0.22);
          crestH *= (1.0 - saddle * 0.58);
        }
        const crestR = innerR + (outerR - innerR) * (0.48 + 0.14 * Math.sin(ang * 5.0 + seed));
        ridgeProfile.push({ ang, crestH, crestR });
      }

      for (let i = 0; i <= segsAng; i++) {
        const { ang, crestH, crestR } = ridgeProfile[i];
        const ca = Math.cos(ang), sa = Math.sin(ang);
        for (let j = 0; j <= segsRad; j++) {
          const t = j / segsRad;
          const r = innerR + t * (outerR - innerR);
          const distFromCrest = Math.abs(r - crestR) / ((outerR - innerR) * 0.55);
          const shape = Math.max(0, 1.0 - Math.pow(distFromCrest, 1.35));
          const detail = (Math.sin(ang * 31.0 + t * 14.0 + seed) * Math.cos(ang * 19.0 - t * 9.0)) * 5.5 * shape;
          const y = -8.0 + shape * (crestH + 8.0) + detail;

          positions.push(ca * r, y, sa * r);
          uvs.push((i / segsAng) * 16.0, t);
          ridgeTs.push(shape);
        }
      }

      const stride = segsRad + 1;
      for (let i = 0; i < segsAng; i++) {
        for (let j = 0; j < segsRad; j++) {
          const a = i * stride + j;
          const b = a + 1;
          const c = (i + 1) * stride + j;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setAttribute("aRidgeT", new THREE.Float32BufferAttribute(ridgeTs, 1));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      scene.add(new THREE.Mesh(geo, mat));

      // Feathery crossed-card Japanese cedars, pines & crimson maple accents on slopes & ridges!
      if (spawnCedars) {
        const cardGeo = buildCrossedTreeCardGeo();
        const buckets = [
          { mat: cedarMatA, matrices: [] },
          { mat: cedarMatB, matrices: [] },
          { mat: farMapleMat, matrices: [] }
        ];
        const total = 4800;
        const dTmp = new THREE.Object3D();
        for (let k = 0; k < total; k++) {
          const i = Math.floor(Math.random() * segsAng);
          const { ang, crestH, crestR } = ridgeProfile[i];
          const aJit = ang + (Math.random() - 0.5) * 0.036;
          const flankBias = Math.random() < 0.34 ? 0.0 : -Math.pow(Math.random(), 0.72) * (crestR - innerR) * 0.88;
          const r = crestR + flankBias + (Math.random() - 0.5) * 10.0;
          const distFromCrest = Math.abs(r - crestR) / ((outerR - innerR) * 0.55);
          const shape = Math.max(0, 1.0 - Math.pow(distFromCrest, 1.35));
          if (shape < 0.14) continue;
          const y = -8.0 + shape * (crestH + 8.0);
          const w = 6.8 + Math.random() * 6.4;
          const h = 7.2 + Math.random() * 6.8;
          dTmp.position.set(Math.cos(aJit) * r, y - 2.2, Math.sin(aJit) * r);
          dTmp.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.08);
          dTmp.scale.set(w, h, w);
          dTmp.updateMatrix();
          const roll = Math.random();
          const bucketIdx = (shape < 0.55 && roll > 0.90) ? 2 : (roll > 0.5 ? 0 : 1);
          buckets[bucketIdx].matrices.push(dTmp.matrix.clone());
        }
        buckets.forEach((bk) => {
          if (!bk.matrices.length) return;
          const im = new THREE.InstancedMesh(cardGeo, bk.mat, bk.matrices.length);
          for (let j = 0; j < bk.matrices.length; j++) im.setMatrixAt(j, bk.matrices[j]);
          im.instanceMatrix.needsUpdate = true;
          im.frustumCulled = false;
          scene.add(im);
        });
      }
    }

    // Soft undulating forested Tsushima hills (ref: Image 1 Aso Bay!)
    buildMountainRing(245, 445, 36, 98, 220, 20, 1.1, mountainMat, true);
    // Distant hazy azure-blue mountain peaks (ref: Image 1 horizon!)
    buildMountainRing(465, 860, 74, 152, 160, 16, 3.8, farMountainMat, false);

    // =========================================================================
    // 8A. ICONIC SNOW-CAPPED MOUNT YOTEI VOLCANIC PEAK (ref: uploaded image!)
    // =========================================================================
    const volcanoMat = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, mountainSharedUniforms, {
        uPeakH: { value: 275.0 }
      }),
      side: THREE.DoubleSide,
      fog: false,
      vertexShader: `
        attribute float aHNorm;
        attribute float aGully;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying float vHNorm;
        varying float vGully;
        void main() {
          vHNorm = aHNorm;
          vGully = aGully;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uGloomMix;
        uniform float uGoldenMix;
        uniform vec3 uFogColor;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying float vHNorm;
        varying float vGully;

        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p); p *= 2.08; a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 N = normalize(vNormalW);
          vec3 L = normalize(uSunDir);
          float ndl = clamp(dot(N, L) * 0.62 + 0.38, 0.0, 1.0);

          float detail = fbm(vWorldPos.xz * 0.032 + vec2(vWorldPos.y * 0.015, 0.0));
          float micro  = noise2(vWorldPos.xz * 0.14);

          // Lower forested olive-emerald foothills -> dark volcanic slate rock
          vec3 forestStorm = vec3(0.085, 0.125, 0.095);
          vec3 forestSun   = vec3(0.11, 0.185, 0.095);
          vec3 forestGold  = vec3(0.16, 0.14, 0.095);
          vec3 forestCol = mix(mix(forestSun, forestGold, uGoldenMix), forestStorm, uGloomMix);

          vec3 rockStorm = vec3(0.19, 0.21, 0.205);
          vec3 rockSun   = vec3(0.28, 0.27, 0.25);
          vec3 rockGold  = vec3(0.32, 0.25, 0.20);
          vec3 rockCol = mix(mix(rockSun, rockGold, uGoldenMix), rockStorm, uGloomMix);
          rockCol *= 0.72 + micro * 0.52;

          float rockBand = smoothstep(0.20, 0.52, vHNorm + (detail - 0.5) * 0.14);
          vec3 baseCol = mix(forestCol, rockCol, rockBand);

          // Jagged volcanic streaked snowcap streaming down radial gullies!
          float screeBreak = fbm(vWorldPos.xz * 0.06 + vec2(vWorldPos.y * 0.04, 1.7));
          float snowLine = 0.72 - max(0.0, -vGully) * 0.25 + vGully * 0.08 + (screeBreak - 0.5) * 0.20;
          float snowMask = smoothstep(snowLine - 0.032, snowLine + 0.042, vHNorm);
          float summitSolid = smoothstep(0.86, 0.96, vHNorm + (screeBreak - 0.5) * 0.08);
          snowMask = max(snowMask, summitSolid);

          vec3 snowStorm = vec3(0.80, 0.84, 0.88);
          vec3 snowSun   = vec3(0.95, 0.97, 0.99);
          vec3 snowGold  = vec3(0.96, 0.86, 0.74);
          vec3 snowCol = mix(mix(snowSun, snowGold, uGoldenMix), snowStorm, uGloomMix);
          snowCol *= 0.78 + ndl * 0.34;

          vec3 col = mix(baseCol * mix(0.55, 1.25, ndl), snowCol, snowMask);

          // Low atmospheric valley mist clinging around the volcano base
          float baseMist = smoothstep(0.34, 0.0, vHNorm);
          vec3 mistCol = mix(uFogColor, mix(vec3(0.76, 0.82, 0.88), vec3(0.52, 0.57, 0.61), uGloomMix), 0.42);
          col = mix(col, mistCol, baseMist * 0.62);

          // Light aerial haze so the snow peak glows crisply against moody storm clouds!
          float summitClear = mix(0.32, 0.14, smoothstep(0.45, 0.88, vHNorm));
          col = mix(col, uFogColor, summitClear * mix(0.85, 1.0, uGloomMix));

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });

    function buildMountYotei(cx, cz, baseRadius, peakHeight, seed = 0) {
      const angSegs = 128;
      const radSegs = 44;
      const pos = [], uvs = [], hNorms = [], gullies = [], idx = [];

      for (let i = 0; i <= angSegs; i++) {
        const ang = (i / angSegs) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        for (let j = 0; j <= radSegs; j++) {
          const t = j / radSegs; // 0 = summit crater, 1 = flaring base
          const r = 12.0 + t * (baseRadius - 12.0);
          // Graceful sweeping concave stratovolcano silhouette
          let hNorm = Math.pow(1.0 - t, 1.48);
          // Slight flattened/notched volcanic caldera rim right at the top
          if (t < 0.075) {
            const rimT = t / 0.075;
            const notch = Math.sin(ang * 2.0 + seed) * 0.018 + Math.cos(ang * 3.0) * 0.012;
            hNorm = 0.94 + rimT * 0.06 - (1.0 - rimT) * 0.04 + notch;
          }
          // Deep radial volcanic erosion gullies running down the cone!
          const gEnv = Math.sin(t * Math.PI);
          const gully = (
            Math.sin(ang * 13.0 + t * 1.1 + seed) * 0.50 +
            Math.sin(ang * 27.0 - t * 2.4 + seed * 1.7) * 0.30 +
            Math.cos(ang * 49.0 + t * 1.8) * 0.16
          ) * gEnv;

          const y = -8.0 + (hNorm + gully * 0.048) * peakHeight;
          pos.push(cx + ca * r, y, cz + sa * r);
          uvs.push(i / angSegs, t);
          hNorms.push(Math.max(0, Math.min(1, hNorm)));
          gullies.push(gully);
        }
      }

      const stride = radSegs + 1;
      for (let i = 0; i < angSegs; i++) {
        for (let j = 0; j < radSegs; j++) {
          const a = i * stride + j;
          const b = a + 1;
          const c = (i + 1) * stride + j;
          const d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setAttribute("aHNorm", new THREE.Float32BufferAttribute(hNorms, 1));
      geo.setAttribute("aGully", new THREE.Float32BufferAttribute(gullies, 1));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      scene.add(new THREE.Mesh(geo, volcanoMat));
    }

    // Full 360° ring of varied snow-capped Mount Yotei-style volcanic peaks!
    [
      { x:  340, z:  680, r: 420, h: 215, seed: 0.4 },  // Hero Mount Yotei (centerpiece)
      { x: -280, z:  740, r: 340, h: 168, seed: 1.3 },  // Flanking NW sister peak
      { x:  760, z:  220, r: 350, h: 178, seed: 2.9 },  // Eastern riverbank peak
      { x:  660, z: -480, r: 310, h: 158, seed: 4.1 },  // Southeast ridge peak
      { x:  -80, z: -760, r: 380, h: 192, seed: 5.2 },  // Southern towering peak
      { x: -520, z: -440, r: 320, h: 175, seed: 2.2 },  // Southwest peak
      { x: -720, z:  140, r: 360, h: 184, seed: 3.6 }   // Western misty peak
    ].forEach((m) => buildMountYotei(m.x, m.z, m.r, m.h, m.seed));

    // Forested rounded Tsushima bay islets scattered along the distant river/bay horizon (Image 1!)
    [
      { x: 52,   z: 270, r: 22, h: 16 },
      { x: 112,  z: 305, r: 30, h: 21 },
      { x: -18,  z: 320, r: 19, h: 13 },
      { x: 168,  z: 255, r: 25, h: 18 },
      { x: -64,  z: 288, r: 28, h: 19 },
      { x: 88,   z: -280, r: 26, h: 17 }
    ].forEach((isl) => {
      const geo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
      const p = geo.attributes.position;
      const rt = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const lumpy = 1.0 + Math.sin(vx * 3.8 + vz * 2.5) * 0.14 + Math.cos(vz * 4.1 - vx * 2.2) * 0.10;
        p.setXYZ(i, vx * isl.r * lumpy, vy * isl.h * lumpy, vz * isl.r * 0.72 * lumpy);
        rt[i] = vy;
      }
      geo.setAttribute("aRidgeT", new THREE.BufferAttribute(rt, 1));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mountainMat);
      mesh.position.set(isl.x, WATER_LEVEL - 1.0, isl.z);
      scene.add(mesh);
    });

    // Soft drifting foothill mist banks separating meadow & mountain base
    function makeMistTexture() {
      const c = makeCanvas(256, 128);
      const ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(128, 64, 10, 128, 64, 120);
      g.addColorStop(0.0, "rgba(220,232,240,0.42)");
      g.addColorStop(0.5, "rgba(200,214,224,0.18)");
      g.addColorStop(1.0, "rgba(200,214,224,0.0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 128);
      return new THREE.CanvasTexture(c);
    }
    const mistBankMat = new THREE.MeshBasicMaterial({
      map: makeMistTexture(), transparent: true, opacity: 0.45,
      depthWrite: false, side: THREE.DoubleSide
    });
    const mistBanks = [];
    for (let m = 0; m < 18; m++) {
      const a = (m / 18) * Math.PI * 2;
      const dist = 195 + Math.random() * 65;
      const bank = new THREE.Mesh(new THREE.PlaneGeometry(140 + Math.random() * 90, 42 + Math.random() * 24), mistBankMat);
      bank.position.set(Math.cos(a) * dist, 12 + Math.random() * 14, Math.sin(a) * dist);
      bank.lookAt(0, bank.position.y, 0);
      scene.add(bank);
      mistBanks.push({ mesh: bank, ang: a, dist, spd: 0.004 + Math.random() * 0.005 });
    }

    const shrines = [
      { name: "Temple of the Crimson Dragon", x: 18, z: 122, discovered: false, isTemple: true },
      { name: "Torii of the River Mist",      x: 78, z: 175, discovered: false },
      { name: "Shrine of Blossom Ridge",      x: -145, z: 230, discovered: false },
      { name: "Lanterns of the Hollow",       x: -265, z: -135, discovered: false },
      { name: "Sunken Cedar Sanctuary",       x: 115, z: -290, discovered: false },
      { name: "Cliffside Inari Altar",        x: 310, z: -65, discovered: false }
    ];
    let activeShrineIdx = 0;
    let shrinesHonored = 0;
    // Solid world collision registry (trees, boulders, cliff crags, Torii pillars, altars, lanterns)
    const colliders = [];
    const HORSE_COLLIDE_R = 0.78;
    function addCollider(x, z, r) {
      colliders.push({ x, z, r });
    }
    function localToWorldXZ(cx, cz, yaw, lx, lz) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      return { x: cx + lx * c + lz * s, z: cz - lx * s + lz * c };
    }

    const shrineLights = [];
    let templeArena = null;

    shrines.forEach((shrine) => {
      if (shrine.isTemple) {
        templeArena = buildTempleArena(scene, getTerrainHeight, addCollider, shrine);
        return;
      }
      const group = new THREE.Group();
      const y = Math.max(WATER_LEVEL + 0.5, getTerrainHeight(shrine.x, shrine.z));
      const shrineYaw = Math.atan2(-shrine.x, -shrine.z);
      group.position.set(shrine.x, y, shrine.z);
      group.rotation.y = shrineYaw;

      // Register solid colliders for Torii pillars (open center!), altar & lanterns
      [
        { lx: -2.35, lz:  0.0, r: 0.48 },
        { lx:  2.35, lz:  0.0, r: 0.48 },
        { lx:  0.0,  lz: -5.5, r: 1.40 },
        { lx: -1.95, lz: -3.2, r: 0.34 },
        { lx:  1.95, lz: -3.2, r: 0.34 }
      ].forEach((part) => {
        const w = localToWorldXZ(shrine.x, shrine.z, shrineYaw, part.lx, part.lz);
        addCollider(w.x, w.z, part.r);
      });

      const woodMat = new THREE.MeshStandardMaterial({ color: 0x7b221a, roughness: 0.72 });
      const darkCapMat = new THREE.MeshStandardMaterial({ color: 0x16191c, roughness: 0.65, metalness: 0.15 });
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4f565b, roughness: 0.92 });
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xffc070 });

      const pGeo = new THREE.CylinderGeometry(0.28, 0.36, 6.8, 12);
      const lp = new THREE.Mesh(pGeo, woodMat); lp.position.set(-2.35, 3.1, 0); lp.castShadow = true;
      const rp = new THREE.Mesh(pGeo, woodMat); rp.position.set( 2.35, 3.1, 0); rp.castShadow = true;
      const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.44, 0.9, 12), stoneMat); lBase.position.set(-2.35, 0.45, 0);
      const rBase = lBase.clone(); rBase.position.x = 2.35;
      const nuki = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 0.32), woodMat); nuki.position.set(0, 5.1, 0);
      // Curved kasagi top beam
      const kasagiCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.4, 6.72, 0), new THREE.Vector3(-1.8, 6.32, 0),
        new THREE.Vector3(0, 6.26, 0), new THREE.Vector3(1.8, 6.32, 0), new THREE.Vector3(4.4, 6.72, 0)
      ]);
      const kasagiGeo = new THREE.TubeGeometry(kasagiCurve, 20, 0.30, 8, false);
      kasagiGeo.scale(1, 0.72, 1.05);
      const kasagi = new THREE.Mesh(kasagiGeo, darkCapMat);
      const shimaki = kasagi.clone(); shimaki.material = woodMat; shimaki.position.y = -0.34; shimaki.scale.set(0.92, 0.65, 0.85);
      const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.96, 0.16), darkCapMat); tablet.position.set(0, 5.65, 0.12);
      group.add(lp, rp, lBase, rBase, nuki, kasagi, shimaki, tablet);

      const altar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 2.2), stoneMat); altar.position.set(0, 0.4, -5.5);
      const altarBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.0), stoneMat); altarBody.position.set(0, 1.4, -5.5);
      const altarRoof = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.9, 4), darkCapMat);
      altarRoof.rotation.y = Math.PI / 4; altarRoof.position.set(0, 2.5, -5.5);
      group.add(altar, altarBody, altarRoof);

      [-1.95, 1.95].forEach((lx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.45, 8), stoneMat);
        post.position.set(lx, 0.72, -3.2);
        const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), glowMat);
        firebox.position.set(lx, 1.62, -3.2);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.42, 4), stoneMat);
        cap.rotation.y = Math.PI / 4; cap.position.set(lx, 2.0, -3.2);
        group.add(post, firebox, cap);
      });

      const pt = new THREE.PointLight(0xffa44c, 3.2, 34, 1.6);
      pt.position.set(0, 2.2, -3.2);
      group.add(pt);
      shrineLights.push({ light: pt, phase: Math.random() * 10 });
      scene.add(group);
    });

    // =========================================================================
    // 8B. GHOST OF TSUSHIMA BOTANICAL TREES (Tapered Recursive Branches + Cutouts)
    // =========================================================================
    function makeGnarledBarkTextures() {
      const w = 256, h = 512;
      const colC = makeCanvas(w, h), bumpC = makeCanvas(w, h);
      const cc = colC.getContext("2d"), bc = bumpC.getContext("2d");
      cc.fillStyle = "#26201b"; cc.fillRect(0, 0, w, h);
      bc.fillStyle = "#707070"; bc.fillRect(0, 0, w, h);
      // Deep vertical furrowed bark ridges
      for (let i = 0; i < 420; i++) {
        const x = Math.random() * w;
        const y0 = Math.random() * h;
        const len = 36 + Math.random() * 140;
        const dark = Math.random() > 0.35;
        cc.strokeStyle = dark ? `rgba(14,11,9,${0.4 + Math.random() * 0.4})` : `rgba(88,82,72,${0.2 + Math.random() * 0.25})`;
        cc.lineWidth = 1.5 + Math.random() * 3.8;
        cc.beginPath(); cc.moveTo(x, y0);
        cc.bezierCurveTo(x + (Math.random() - 0.5) * 14, y0 + len * 0.33, x + (Math.random() - 0.5) * 14, y0 + len * 0.66, x + (Math.random() - 0.5) * 10, y0 + len);
        cc.stroke();

        const bv = dark ? 25 : 210;
        bc.strokeStyle = `rgba(${bv},${bv},${bv},0.5)`;
        bc.lineWidth = 2.0 + Math.random() * 3.0;
        bc.beginPath(); bc.moveTo(x, y0);
        bc.lineTo(x + (Math.random() - 0.5) * 10, y0 + len);
        bc.stroke();
      }
      // Subtle weathered lichen / moss accents
      for (let i = 0; i < 45; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const r = 6 + Math.random() * 16;
        const g = cc.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(72, 82, 60, 0.26)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        cc.fillStyle = g;
        cc.beginPath(); cc.arc(x, y, r, 0, Math.PI * 2); cc.fill();
      }
      const map = new THREE.CanvasTexture(colC);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, 3);
      const bumpMap = new THREE.CanvasTexture(bumpC);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(1, 3);
      return { map, bumpMap };
    }

    function makeBirchBarkTextures() {
      const w = 256, h = 512;
      const colC = makeCanvas(w, h), bumpC = makeCanvas(w, h);
      const cc = colC.getContext("2d"), bc = bumpC.getContext("2d");
      cc.fillStyle = "#c9c4b8"; cc.fillRect(0, 0, w, h);
      bc.fillStyle = "#909090"; bc.fillRect(0, 0, w, h);
      // Soft vertical ivory shading variation
      for (let i = 0; i < 90; i++) {
        const x = Math.random() * w;
        cc.fillStyle = Math.random() > 0.5 ? "rgba(225,222,212,0.28)" : "rgba(145,140,128,0.25)";
        cc.fillRect(x, 0, 3 + Math.random() * 12, h);
      }
      // Iconic horizontal dark birch lenticel stripes & knots
      for (let i = 0; i < 240; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const lw = 8 + Math.random() * 44;
        const lh = 1.4 + Math.random() * 3.4;
        cc.fillStyle = `rgba(28, 25, 22, ${0.55 + Math.random() * 0.4})`;
        cc.fillRect(x, y, lw, lh);
        bc.fillStyle = "rgba(35,35,35,0.75)";
        bc.fillRect(x, y, lw, lh + 1);
      }
      // Diamond knot scars
      for (let i = 0; i < 16; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        cc.fillStyle = "#1d1a16";
        cc.beginPath(); cc.ellipse(x, y, 9 + Math.random() * 7, 5 + Math.random() * 4, 0, 0, Math.PI * 2); cc.fill();
      }
      // Dark fissured bark near bottom of trunk
      const bg = cc.createLinearGradient(0, h * 0.80, 0, h);
      bg.addColorStop(0, "rgba(35,30,24,0)");
      bg.addColorStop(1, "rgba(35,30,24,0.88)");
      cc.fillStyle = bg; cc.fillRect(0, h * 0.80, w, h * 0.20);

      const map = new THREE.CanvasTexture(colC);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, 2);
      const bumpMap = new THREE.CanvasTexture(bumpC);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(1, 2);
      return { map, bumpMap };
    }

    function drawMapleLeaf(ctx, x, y, size, ang, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, size * 0.35);
      const lobes = 5;
      for (let i = 0; i < lobes; i++) {
        const a = -Math.PI * 0.85 + (i / (lobes - 1)) * Math.PI * 1.7;
        const tipR = size * (i === 2 ? 1.0 : (i === 1 || i === 3 ? 0.82 : 0.56));
        ctx.lineTo(Math.sin(a) * tipR, -Math.cos(a) * tipR);
        if (i < lobes - 1) {
          const midA = a + (Math.PI * 1.7) / (2 * (lobes - 1));
          ctx.lineTo(Math.sin(midA) * size * 0.34, -Math.cos(midA) * size * 0.34);
        }
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function makeFoliageCardTexture(kind) {
      const s = 512;
      const c = makeCanvas(s, s);
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, s, s);

      // Subtle dark branching twig skeleton inside each card for crisp silhouette
      ctx.strokeStyle = kind === "blossom" ? "#3b2e26" : "#221a14";
      ctx.lineCap = "round";
      const twigPts = [];
      for (let b = 0; b < 5; b++) {
        const a = -Math.PI * 0.8 + (b / 4) * Math.PI * 1.6 + (Math.random() - 0.5) * 0.18;
        const len = 140 + Math.random() * 85;
        const x1 = s * 0.5 + Math.sin(a) * len;
        const y1 = s * 0.58 - Math.cos(a) * len;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(s * 0.5, s * 0.62); ctx.lineTo(x1, y1); ctx.stroke();
        twigPts.push({ x0: s * 0.5, y0: s * 0.62, x1, y1 });
      }

      if (kind === "maple") {
        const palette = ["#8f1812", "#b32316", "#cf371c", "#69100c", "#df5120"];
        for (let i = 0; i < 155; i++) {
          const tw = twigPts[i % twigPts.length];
          const t = 0.25 + Math.random() * 0.92;
          const bx = tw.x0 + (tw.x1 - tw.x0) * t + (Math.random() - 0.5) * 78;
          const by = tw.y0 + (tw.y1 - tw.y0) * t + (Math.random() - 0.5) * 78;
          if (Math.hypot(bx - s * 0.5, by - s * 0.5) > s * 0.45) continue;
          drawMapleLeaf(ctx, bx, by, 14 + Math.random() * 19, Math.random() * Math.PI * 2, palette[i % palette.length]);
        }
      } else if (kind === "blossom") {
        const palette = ["#f6f2e8", "#efe6d8", "#f9ebe6", "#e8d5cc", "#fcf9f2"];
        for (let i = 0; i < 190; i++) {
          const tw = twigPts[i % twigPts.length];
          const t = 0.18 + Math.random() * 0.96;
          const bx = tw.x0 + (tw.x1 - tw.x0) * t + (Math.random() - 0.5) * 86;
          const by = tw.y0 + (tw.y1 - tw.y0) * t + (Math.random() - 0.5) * 86;
          if (Math.hypot(bx - s * 0.5, by - s * 0.5) > s * 0.46) continue;
          const col = palette[i % palette.length];
          const r = 6 + Math.random() * 7;
          ctx.fillStyle = col;
          for (let p = 0; p < 5; p++) {
            const pa = (p / 5) * Math.PI * 2 + i;
            ctx.beginPath();
            ctx.arc(bx + Math.cos(pa) * r * 0.72, by + Math.sin(pa) * r * 0.72, r * 0.58, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#d9c298";
          ctx.beginPath(); ctx.arc(bx, by, r * 0.28, 0, Math.PI * 2); ctx.fill();
        }
      } else if (kind === "pine") {
        // Fanning horizontal Japanese Black Pine needle sprays
        const palette = ["#162b1b", "#1e3a23", "#26472a", "#112216", "#2f5231"];
        for (let i = 0; i < 95; i++) {
          const tw = twigPts[i % twigPts.length];
          const t = 0.15 + Math.random() * 0.92;
          const cx = tw.x0 + (tw.x1 - tw.x0) * t + (Math.random() - 0.5) * 90;
          const cy = tw.y0 + (tw.y1 - tw.y0) * t + (Math.random() - 0.5) * 70;
          if (Math.hypot(cx - s * 0.5, cy - s * 0.5) > s * 0.45) continue;
          const baseCol = palette[i % palette.length];
          ctx.strokeStyle = baseCol;
          for (let n = 0; n < 16; n++) {
            const na = -Math.PI * 0.85 + (n / 15) * Math.PI * 1.7 + (Math.random() - 0.5) * 0.18;
            const nLen = 18 + Math.random() * 20;
            ctx.lineWidth = 2.4 + Math.random() * 1.4;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.sin(na) * nLen, cy - Math.cos(na) * nLen);
            ctx.stroke();
          }
        }
      } else if (kind === "birch") {
        // Airy sunlit translucent green aspen/birch leaves with generous sky gaps!
        const palette = ["#3b5e24", "#547c2d", "#6d9634", "#2e4b1c", "#86ab3e"];
        for (let i = 0; i < 165; i++) {
          const tw = twigPts[i % twigPts.length];
          const t = 0.12 + Math.random() * 1.0;
          const bx = tw.x0 + (tw.x1 - tw.x0) * t + (Math.random() - 0.5) * 105;
          const by = tw.y0 + (tw.y1 - tw.y0) * t + (Math.random() - 0.5) * 105;
          if (Math.hypot(bx - s * 0.5, by - s * 0.5) > s * 0.47) continue;
          const sz = 9 + Math.random() * 11;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(Math.random() * Math.PI * 2);
          ctx.fillStyle = palette[i % palette.length];
          ctx.beginPath();
          ctx.moveTo(0, sz);
          ctx.quadraticCurveTo(sz * 0.85, 0, 0, -sz);
          ctx.quadraticCurveTo(-sz * 0.85, 0, 0, sz);
          ctx.fill();
          ctx.restore();
        }
      } else {
        // Golden autumn ginkgo fans
        const palette = ["#c28f22", "#daa62c", "#e8be3e", "#9e6f18", "#f0cb52"];
        for (let i = 0; i < 145; i++) {
          const tw = twigPts[i % twigPts.length];
          const t = 0.18 + Math.random() * 0.94;
          const bx = tw.x0 + (tw.x1 - tw.x0) * t + (Math.random() - 0.5) * 86;
          const by = tw.y0 + (tw.y1 - tw.y0) * t + (Math.random() - 0.5) * 86;
          if (Math.hypot(bx - s * 0.5, by - s * 0.5) > s * 0.45) continue;
          const sz = 14 + Math.random() * 14;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(Math.random() * Math.PI * 2);
          ctx.fillStyle = palette[i % palette.length];
          ctx.beginPath();
          ctx.moveTo(0, sz * 0.3);
          ctx.arc(0, sz * 0.3, sz, -Math.PI * 0.78, -Math.PI * 0.22);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const gnarledBarkTex = makeGnarledBarkTextures();
    const birchBarkTex   = makeBirchBarkTextures();

    const gnarledBarkMat = new THREE.MeshStandardMaterial({
      map: gnarledBarkTex.map, bumpMap: gnarledBarkTex.bumpMap, bumpScale: 0.16,
      roughness: 0.93, metalness: 0.02
    });
    const birchBarkMat = new THREE.MeshStandardMaterial({
      map: birchBarkTex.map, bumpMap: birchBarkTex.bumpMap, bumpScale: 0.06,
      roughness: 0.84, metalness: 0.02
    });

    const foliageMats = {
      maple:   new THREE.MeshStandardMaterial({ map: makeFoliageCardTexture("maple"),   alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.76, emissive: 0x260604, emissiveIntensity: 0.35 }),
      blossom: new THREE.MeshStandardMaterial({ map: makeFoliageCardTexture("blossom"), alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.72, emissive: 0x26221c, emissiveIntensity: 0.38 }),
      pine:    new THREE.MeshStandardMaterial({ map: makeFoliageCardTexture("pine"),    alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.82, emissive: 0x061008, emissiveIntensity: 0.25 }),
      birch:   new THREE.MeshStandardMaterial({ map: makeFoliageCardTexture("birch"),   alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.74, emissive: 0x101c08, emissiveIntensity: 0.32 }),
      ginkgo:  new THREE.MeshStandardMaterial({ map: makeFoliageCardTexture("ginkgo"),  alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.75, emissive: 0x261a04, emissiveIntensity: 0.32 })
    };
    // Live GLSL wind sway + individual leaf flutter on every tree in the valley!
    Object.values(foliageMats).forEach((fm) => {
      fm.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = grassUniforms.uTime;
        shader.uniforms.uWindDir = grassUniforms.uWindDir;
        shader.uniforms.uGustBoost = grassUniforms.uGustBoost;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform vec2 uWindDir;\nuniform float uGustBoost;`)
          .replace('#include <begin_vertex>', `
            #include <begin_vertex>
            vec4 leafWP = modelMatrix * vec4(transformed, 1.0);
            float lTip = clamp(uv.y, 0.0, 1.0);
            float lPh = leafWP.x * 0.38 + leafWP.z * 0.35 + uTime * (2.1 + uGustBoost * 2.5);
            float lSway = sin(lPh) * (0.14 + uGustBoost * 0.32) * lTip;
            float lFlut = sin(lPh * 4.1 + uv.x * 7.5) * (0.045 + uGustBoost * 0.11) * lTip;
            vec2 lWD = normalize(uWindDir);
            transformed.xz += lWD * (lSway + lFlut);
            transformed.y += cos(lPh * 1.8) * (0.04 + uGustBoost * 0.09) * lTip;
          `);
      };
    });
    // Moss-capped boulder material (dark weathered cliff rock + lush emerald moss on top!)
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.16,
      bumpMap: terrainBump,
      bumpScale: 0.22
    });
    boulderMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRockWorldNorm;\nvarying vec3 vRockWorldPos;")
        .replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nvRockWorldNorm = normalize(mat3(modelMatrix) * objectNormal);\nvRockWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;"
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRockWorldNorm;\nvarying vec3 vRockWorldPos;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           float hA = fract(sin(dot(floor(vRockWorldPos.xz * 0.9), vec2(127.1, 311.7))) * 43758.5453);
           float rNoise = sin(vRockWorldPos.x * 1.1 + hA * 3.0) * cos(vRockWorldPos.z * 1.3 - vRockWorldPos.y * 0.4) * 0.16 + sin(vRockWorldPos.y * 1.7 + vRockWorldPos.x * 0.6) * 0.08;
           float mossAmt = smoothstep(0.32, 0.72, vRockWorldNorm.y + rNoise * 0.65);
           vec3 rockCol = vec3(0.095, 0.092, 0.086) * (0.76 + rNoise * 0.9);
           vec3 mossCol = vec3(0.068, 0.135, 0.044) * (0.78 + rNoise * 0.9);
           diffuseColor.rgb *= mix(rockCol, mossCol, mossAmt);`
        );
    };

    // Clean geometry merger (keeps draw calls tiny: 1 bark mesh + 1 foliage mesh per tree!)
    function mergeGeometriesSimple(geos) {
      let totalVerts = 0, totalIdx = 0;
      for (const g of geos) {
        totalVerts += g.attributes.position.count;
        totalIdx += g.index ? g.index.count : g.attributes.position.count;
      }
      const pos = new Float32Array(totalVerts * 3);
      const norm = new Float32Array(totalVerts * 3);
      const uv = new Float32Array(totalVerts * 2);
      const idx = new Uint32Array(totalIdx);
      let vOff = 0, iOff = 0;
      for (const g of geos) {
        const p = g.attributes.position;
        const n = g.attributes.normal;
        const u = g.attributes.uv;
        pos.set(p.array, vOff * 3);
        norm.set(n.array, vOff * 3);
        uv.set(u.array, vOff * 2);
        if (g.index) {
          for (let k = 0; k < g.index.count; k++) idx[iOff + k] = g.index.array[k] + vOff;
          iOff += g.index.count;
        } else {
          for (let k = 0; k < p.count; k++) idx[iOff + k] = vOff + k;
          iOff += p.count;
        }
        vOff += p.count;
        g.dispose();
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      out.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
      out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      out.setIndex(new THREE.BufferAttribute(idx, 1));
      return out;
    }

    // Tapered organic curved branch builder using Frenet frames (twist-free!)
    function buildTaperedBranch(curve, rStart, rEnd, tSegs, rSegs, flareRoot = false) {
      const frames = curve.computeFrenetFrames(tSegs, false);
      const positions = [], normals = [], uvs = [], indices = [];
      const pTmp = new THREE.Vector3(), nTmp = new THREE.Vector3();

      for (let i = 0; i <= tSegs; i++) {
        const t = i / tSegs;
        curve.getPointAt(t, pTmp);
        const N = frames.normals[i];
        const B = frames.binormals[i];
        let r = rStart + (rEnd - rStart) * Math.pow(t, 0.85);
        if (flareRoot && t < 0.22) {
          const ft = 1.0 - t / 0.22;
          r *= 1.0 + ft * ft * 0.65;
        }
        for (let j = 0; j <= rSegs; j++) {
          const u = j / rSegs;
          const th = u * Math.PI * 2;
          const ct = Math.cos(th), st = Math.sin(th);
          // Slight gnarled bark fluting near trunk base
          const flute = flareRoot ? (1.0 + Math.sin(th * 5.0 + t * 6.0) * 0.08 * (1.0 - t)) : 1.0;
          nTmp.set(
            N.x * ct + B.x * st,
            N.y * ct + B.y * st,
            N.z * ct + B.z * st
          ).normalize();
          positions.push(
            pTmp.x + nTmp.x * r * flute,
            pTmp.y + nTmp.y * r * flute,
            pTmp.z + nTmp.z * r * flute
          );
          normals.push(nTmp.x, nTmp.y, nTmp.z);
          uvs.push(u, t * (flareRoot ? 1.8 : 1.0));
        }
      }
      const stride = rSegs + 1;
      for (let i = 0; i < tSegs; i++) {
        for (let j = 0; j < rSegs; j++) {
          const a = i * stride + j, b = a + 1, c = (i + 1) * stride + j, d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      return geo;
    }

    // Gently arched alpha-cutout foliage card cluster (no blobby dodecahedrons!)
    function addLeafPadCards(list, center, spreadXZ, spreadY, cardSize, count, flatBias = 0.35) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const pos = new THREE.Vector3();
      const scl = new THREE.Vector3();
      for (let k = 0; k < count; k++) {
        const g = new THREE.PlaneGeometry(cardSize, cardSize, 2, 2);
        // Gentle cup/arch so cards catch light naturally from any angle
        const gp = g.attributes.position;
        for (let v = 0; v < gp.count; v++) {
          const gx = gp.getX(v), gy = gp.getY(v);
          const dist2 = (gx * gx + gy * gy) / (cardSize * cardSize * 0.5);
          gp.setZ(v, -dist2 * cardSize * 0.22);
        }
        g.computeVertexNormals();

        const ang = Math.random() * Math.PI * 2;
        const rad = Math.pow(Math.random(), 0.7) * spreadXZ;
        pos.set(
          center.x + Math.cos(ang) * rad,
          center.y + (Math.random() - 0.4) * spreadY,
          center.z + Math.sin(ang) * rad
        );
        // Mix horizontal canopy fans with angled vertical fill cards for true 3D volume
        const isHoriz = Math.random() < flatBias;
        e.set(
          isHoriz ? (-Math.PI * 0.5 + (Math.random() - 0.5) * 0.62) : ((Math.random() - 0.5) * 1.15),
          Math.random() * Math.PI * 2,
          (Math.random() - 0.5) * 0.55
        );
        q.setFromEuler(e);
        const s = 0.78 + Math.random() * 0.48;
        scl.set(s, s, s);
        m.compose(pos, q, scl);
        g.applyMatrix4(m);
        list.push(g);
      }
    }

    function addButtressRoots(barkGeos, rootCount, reach, height, baseR) {
      for (let i = 0; i < rootCount; i++) {
        const ang = (i / rootCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const rLen = reach * (0.75 + Math.random() * 0.55);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(ang) * baseR * 0.25, height, Math.sin(ang) * baseR * 0.25),
          new THREE.Vector3(Math.cos(ang) * rLen * 0.5, height * 0.36, Math.sin(ang) * rLen * 0.5),
          new THREE.Vector3(Math.cos(ang) * rLen, -0.55, Math.sin(ang) * rLen)
        ]);
        barkGeos.push(buildTaperedBranch(curve, baseR * 0.52, 0.06, 6, 6, false));
      }
    }

    const fallenLeafMatrices = [];
    const fallenLeafColors = [];

    function spawnTree(x, z, style, heroScale = 1.0, forcedYaw = null, leanDir = null) {
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.8) return;
      if (Math.hypot(x - 2.0, z - 0.0) < 4.2) return; // keep spawn clear

      const tree = new THREE.Group();
      tree.position.set(x, y - 0.22, z);
      const scale = heroScale * (style === "birch" ? (0.95 + Math.random() * 0.45) : (0.85 + Math.random() * 0.55));
      tree.scale.setScalar(scale);
      tree.rotation.y = forcedYaw !== null ? forcedYaw : Math.random() * Math.PI * 2;

      // Register solid trunk collider (canopy remains rideable underneath!)
      const trunkBaseR = style === "maple" ? 0.62 : (style === "pine" ? 0.56 : (style === "ginkgo" ? 0.42 : (style === "blossom" ? 0.36 : 0.24)));
      addCollider(x, z, trunkBaseR * scale);

      const barkGeos = [];
      const leafGeos = [];

      if (style === "maple") {
        // Monumental gnarled S-curved Japanese Maple (ref: Image 1!)
        const lx = leanDir !== null ? leanDir.x : 1.0;
        const lz = leanDir !== null ? leanDir.z : 0.25;
        const trunkCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -0.4, 0),
          new THREE.Vector3(-0.7 * lx, 1.5, -0.3 * lz),
          new THREE.Vector3(0.65 * lx, 3.1, 0.35 * lz),
          new THREE.Vector3(1.55 * lx, 4.7, 0.25 * lz),
          new THREE.Vector3(2.95 * lx, 5.75, 0.1 * lz)
        ]);
        barkGeos.push(buildTaperedBranch(trunkCurve, 0.54, 0.16, 16, 9, true));
        addButtressRoots(barkGeos, 5, 2.2, 1.1, 0.52);

        // Sweeping horizontal boughs & delicate forked sub-branches
        const boughSpecs = [
          { t: 0.58, dir: new THREE.Vector3( 1.0,  0.22,  0.42), len: 4.8, r: 0.22 },
          { t: 0.66, dir: new THREE.Vector3( 0.85, 0.18, -0.62), len: 4.2, r: 0.20 },
          { t: 0.72, dir: new THREE.Vector3(-0.92, 0.34,  0.28), len: 3.9, r: 0.19 },
          { t: 0.82, dir: new THREE.Vector3( 0.35, 0.38,  0.90), len: 3.8, r: 0.17 },
          { t: 0.90, dir: new THREE.Vector3( 0.95, 0.28, -0.18), len: 4.4, r: 0.16 },
          { t: 0.96, dir: new THREE.Vector3(-0.35, 0.42, -0.78), len: 3.4, r: 0.14 }
        ];
        boughSpecs.forEach((bs) => {
          const start = trunkCurve.getPointAt(bs.t);
          const d = bs.dir.clone().normalize();
          const mid = start.clone().addScaledVector(d, bs.len * 0.52).add(new THREE.Vector3(0, 0.55, 0));
          const end = start.clone().addScaledVector(d, bs.len);
          const bc = new THREE.CatmullRomCurve3([start, mid, end]);
          barkGeos.push(buildTaperedBranch(bc, bs.r, 0.04, 8, 6, false));

          // Secondary twigs + airy layered crimson leaf pads
          for (let sub = 0; sub < 3; sub++) {
            const sp = bc.getPointAt(0.45 + sub * 0.25);
            const sd = d.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.25 + Math.random() * 0.35, (Math.random() - 0.5) * 1.1)).normalize();
            const se = sp.clone().addScaledVector(sd, 1.5 + Math.random() * 1.1);
            barkGeos.push(buildTaperedBranch(new THREE.CatmullRomCurve3([sp, se]), bs.r * 0.42, 0.025, 4, 4, false));
            addLeafPadCards(leafGeos, se, 1.55, 0.72, 2.35, 6, 0.62);
          }
          addLeafPadCards(leafGeos, end, 1.9, 0.85, 2.55, 7, 0.68);
        });

        // Scatter fallen crimson maple leaves on ground beneath tree (Image 1!)
        if (Math.hypot(x, z) < 120) {
          const dTmp = new THREE.Object3D();
          const count = heroScale > 1.05 ? 90 : 35;
          for (let f = 0; f < count; f++) {
            const a = Math.random() * Math.PI * 2;
            const r = 1.0 + Math.pow(Math.random(), 0.7) * 6.5 * scale;
            const fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
            const fy = getTerrainHeight(fx, fz);
            if (fy < WATER_LEVEL + 0.1) continue;
            dTmp.position.set(fx, fy + 0.03, fz);
            dTmp.rotation.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.25, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.25);
            const fs = 0.24 + Math.random() * 0.28;
            dTmp.scale.set(fs, fs, fs);
            dTmp.updateMatrix();
            fallenLeafMatrices.push(dTmp.matrix.clone());
            fallenLeafColors.push(Math.random() > 0.28 ? 0x9b1a14 : 0xc4311a);
          }
        }
      } else if (style === "pine") {
        // Windswept gnarled Japanese Black Pine (ref: Image 2 Arrow Peak Shrine!)
        const trunkCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -0.4, 0),
          new THREE.Vector3(-0.3, 1.3, 0.15),
          new THREE.Vector3(0.95, 2.75, 0.2),
          new THREE.Vector3(2.45, 4.15, -0.1),
          new THREE.Vector3(3.6, 5.2, -0.3),
          new THREE.Vector3(3.2, 6.4, -0.1)
        ]);
        barkGeos.push(buildTaperedBranch(trunkCurve, 0.48, 0.10, 18, 8, true));
        addButtressRoots(barkGeos, 4, 2.6, 1.35, 0.46);

        // Exposed dramatic windswept bare branches & horizontal needle cloud pads
        const limbs = [
          { t: 0.48, dx: -2.8, dy: 0.5,  dz:  0.8, pads: true },
          { t: 0.62, dx:  3.6, dy: 0.35, dz:  1.1, pads: true },
          { t: 0.72, dx: -1.9, dy: 0.75, dz: -1.9, pads: true },
          { t: 0.84, dx:  2.7, dy: 0.65, dz: -1.2, pads: true },
          { t: 0.90, dx: -0.9, dy: 1.35, dz:  1.0, pads: false }, // gnarled deadwood limb (jin)
          { t: 0.98, dx:  0.8, dy: 1.1,  dz:  0.2, pads: true }
        ];
        limbs.forEach((lm) => {
          const st = trunkCurve.getPointAt(lm.t);
          const mid = st.clone().add(new THREE.Vector3(lm.dx * 0.5, lm.dy * 0.2 - 0.15, lm.dz * 0.5));
          const en = st.clone().add(new THREE.Vector3(lm.dx, lm.dy, lm.dz));
          const bc = new THREE.CatmullRomCurve3([st, mid, en]);
          barkGeos.push(buildTaperedBranch(bc, 0.18, 0.032, 8, 6, false));
          if (lm.pads) {
            addLeafPadCards(leafGeos, en, 1.55, 0.48, 2.4, 7, 0.80);
            const midPad = bc.getPointAt(0.62);
            addLeafPadCards(leafGeos, midPad.add(new THREE.Vector3(0, 0.28, 0)), 1.05, 0.36, 1.9, 4, 0.80);
          }
        });
      } else if (style === "birch") {
        // Tall slender Silver Birch / Aspen (ref: Image 3!)
        const h = 9.5 + Math.random() * 4.2;
        const leanX = (Math.random() - 0.5) * 1.1;
        const leanZ = (Math.random() - 0.5) * 1.1;
        const trunkCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -0.3, 0),
          new THREE.Vector3(leanX * 0.3, h * 0.33, leanZ * 0.3),
          new THREE.Vector3(leanX * 0.75, h * 0.68, leanZ * 0.75),
          new THREE.Vector3(leanX, h, leanZ)
        ]);
        barkGeos.push(buildTaperedBranch(trunkCurve, 0.16, 0.035, 12, 7, false));

        // Ascending fine upper twigs + airy sunlit green leaf cards with open sky gaps
        for (let b = 0; b < 7; b++) {
          const bt = 0.42 + (b / 6) * 0.54;
          const st = trunkCurve.getPointAt(bt);
          const ang = b * 2.399 + Math.random() * 0.4;
          const len = (1.6 + Math.random() * 1.4) * (1.2 - bt * 0.55);
          const en = st.clone().add(new THREE.Vector3(Math.cos(ang) * len, len * 0.88, Math.sin(ang) * len));
          barkGeos.push(buildTaperedBranch(new THREE.CatmullRomCurve3([st, en]), 0.042, 0.014, 4, 4, false));
          addLeafPadCards(leafGeos, en, 1.15, 0.95, 2.05, 5, 0.32);
        }
        addLeafPadCards(leafGeos, trunkCurve.getPointAt(1.0), 1.0, 0.9, 2.0, 4, 0.35);
      } else if (style === "blossom") {
        // Graceful arching White Sakura / Plum Blossom Tree (ref: Image 1 flanks!)
        const stems = 2;
        for (let sIdx = 0; sIdx < stems; sIdx++) {
          const sAng = sIdx * Math.PI + 0.35;
          const spread = sIdx === 0 ? 1.0 : 0.78;
          const trunkCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, -0.35, 0),
            new THREE.Vector3(Math.cos(sAng) * 0.7 * spread, 1.8, Math.sin(sAng) * 0.7 * spread),
            new THREE.Vector3(Math.cos(sAng) * 1.7 * spread, 3.8, Math.sin(sAng) * 1.7 * spread),
            new THREE.Vector3(Math.cos(sAng) * 2.4 * spread, 5.2, Math.sin(sAng) * 2.4 * spread)
          ]);
          barkGeos.push(buildTaperedBranch(trunkCurve, 0.24, 0.07, 10, 7, sIdx === 0));
          for (let b = 0; b < 4; b++) {
            const st = trunkCurve.getPointAt(0.45 + b * 0.16);
            const ba = sAng + (b - 1.5) * 0.95;
            const en = st.clone().add(new THREE.Vector3(Math.cos(ba) * 2.2, 1.2 + Math.random() * 1.0, Math.sin(ba) * 2.2));
            barkGeos.push(buildTaperedBranch(new THREE.CatmullRomCurve3([st, en]), 0.09, 0.025, 5, 4, false));
            addLeafPadCards(leafGeos, en, 1.55, 1.05, 2.3, 6, 0.48);
          }
        }
        // Fallen white blossom petals
        if (Math.hypot(x, z) < 120) {
          const dTmp = new THREE.Object3D();
          for (let f = 0; f < 45; f++) {
            const a = Math.random() * Math.PI * 2;
            const r = 0.8 + Math.pow(Math.random(), 0.7) * 5.8 * scale;
            const fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
            const fy = getTerrainHeight(fx, fz);
            if (fy < WATER_LEVEL + 0.1) continue;
            dTmp.position.set(fx, fy + 0.03, fz);
            dTmp.rotation.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.2, Math.random() * Math.PI * 2, 0);
            const fs = 0.20 + Math.random() * 0.22;
            dTmp.scale.set(fs, fs, fs);
            dTmp.updateMatrix();
            fallenLeafMatrices.push(dTmp.matrix.clone());
            fallenLeafColors.push(0xeee8de);
          }
        }
      } else {
        // Golden Ginkgo tree
        const trunkCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -0.35, 0),
          new THREE.Vector3(0.25, 3.0, -0.15),
          new THREE.Vector3(-0.15, 6.2, 0.2),
          new THREE.Vector3(0.1, 8.2, 0.0)
        ]);
        barkGeos.push(buildTaperedBranch(trunkCurve, 0.34, 0.08, 12, 8, true));
        addButtressRoots(barkGeos, 4, 1.5, 0.85, 0.32);
        for (let b = 0; b < 6; b++) {
          const st = trunkCurve.getPointAt(0.45 + b * 0.09);
          const ba = b * 1.15 + Math.random() * 0.3;
          const len = (2.6 - b * 0.22);
          const en = st.clone().add(new THREE.Vector3(Math.cos(ba) * len, 1.5 + Math.random() * 0.7, Math.sin(ba) * len));
          barkGeos.push(buildTaperedBranch(new THREE.CatmullRomCurve3([st, en]), 0.10, 0.025, 5, 4, false));
          addLeafPadCards(leafGeos, en, 1.45, 1.0, 2.25, 6, 0.45);
        }
      }

      const barkMesh = new THREE.Mesh(mergeGeometriesSimple(barkGeos), style === "birch" ? birchBarkMat : gnarledBarkMat);
      barkMesh.castShadow = true;
      barkMesh.receiveShadow = true;
      tree.add(barkMesh);

      if (leafGeos.length > 0) {
        const leafMesh = new THREE.Mesh(mergeGeometriesSimple(leafGeos), foliageMats[style] || foliageMats.birch);
        leafMesh.castShadow = true;
        tree.add(leafMesh);
      }
      scene.add(tree);
    }

    // Hero spawn vista inspired directly by your 3 Ghost of Tsushima screenshots:
    // 1. Sweeping gnarled crimson maple + flanking white blossom trees (Image 1)
    spawnTree(-9, 17, "maple", 1.25, 0.45);
    spawnTree(-19, 25, "blossom", 1.05, 0.9);
    spawnTree(10, 26, "blossom", 0.98, 2.4);
    // 2. Dramatic windswept cliffside pine (Image 2)
    spawnTree(17, 15, "pine", 1.15, -1.6);
    // 3. Slender sunlit silver birch grove along the grassy hills (Image 3)
    [
      [-26, 36], [-23, 39], [-28, 43], [-21, 45], [-25, 48], [-19, 51],
      [25, 36],  [29, 40],  [24, 44],  [32, 47],  [27, 52],  [35, 50]
    ].forEach(([bx, bz]) => spawnTree(bx, bz, "birch", 1.08));

    // Frame every Torii shrine with an iconic leaning Windswept Pine (Image 2) + Crimson Maple (Image 1)
    shrines.forEach((shrine) => {
      const ang = Math.atan2(-shrine.x, -shrine.z);
      const px = shrine.x + Math.cos(ang) * 7.8;
      const pz = shrine.z - Math.sin(ang) * 7.8;
      spawnTree(px, pz, "pine", 1.22, ang + Math.PI);
      const mx = shrine.x - Math.cos(ang) * 9.5;
      const mz = shrine.z + Math.sin(ang) * 9.5;
      spawnTree(mx, mz, "maple", 1.18, ang);
    });

    // Riverbank maples, blossoms, pines & ginkgo
    for (let i = 0; i < 42; i++) {
      const rz = 45 + i * 7.2 + (Math.random() - 0.5) * 4;
      const roll = Math.random();
      const s = roll > 0.72 ? "maple" : (roll > 0.54 ? "blossom" : (roll > 0.36 ? "ginkgo" : "birch"));
      spawnTree(getRiverCenterX(rz) + 30 + Math.random() * 34, rz, s);
    }

    // Scattered natural forest groves across the valley (including birch groves!)
    for (let g = 0; g < 10; g++) {
      const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 240;
      const gx = Math.cos(a) * d, gz = Math.sin(a) * d;
      if (shrines.some(s => Math.hypot(s.x - gx, s.z - gz) < (s.isTemple ? 44 : 22))) continue;
      for (let t = 0; t < 6; t++) {
        spawnTree(gx + (Math.random() - 0.5) * 18, gz + (Math.random() - 0.5) * 18, "birch");
      }
    }
    for (let i = 0; i < 95; i++) {
      const a = Math.random() * Math.PI * 2, d = 38 + Math.random() * 440;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (shrines.some(s => Math.hypot(s.x - x, s.z - z) < (s.isTemple ? 44 : 20))) continue;
      const r = Math.random();
      spawnTree(x, z, r > 0.74 ? "maple" : (r > 0.58 ? "blossom" : (r > 0.42 ? "ginkgo" : (r > 0.22 ? "pine" : "birch"))));
    }

    // Instanced fallen maple/blossom leaf carpets under hero trees (ref: Image 1!)
    if (fallenLeafMatrices.length > 0) {
      const fGeo = new THREE.PlaneGeometry(1, 1);
      const fMat = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
      const fMesh = new THREE.InstancedMesh(fGeo, fMat, fallenLeafMatrices.length);
      const colTmp = new THREE.Color();
      for (let i = 0; i < fallenLeafMatrices.length; i++) {
        fMesh.setMatrixAt(i, fallenLeafMatrices[i]);
        colTmp.setHex(fallenLeafColors[i]);
        fMesh.setColorAt(i, colTmp);
      }
      fMesh.instanceMatrix.needsUpdate = true;
      fMesh.instanceColor.needsUpdate = true;
      scene.add(fMesh);
    }

    const rockGeo = new THREE.DodecahedronGeometry(1.0, 2);
    // Multi-frequency rocky crag displacement so boulders read rugged & chiseled!
    const rp = rockGeo.attributes.position;
    for (let v = 0; v < rp.count; v++) {
      const rx = rp.getX(v), ry = rp.getY(v), rz = rp.getZ(v);
      const n = 1.0 + Math.sin(rx * 3.1 + rz * 2.4) * 0.18 + Math.cos(ry * 4.2 - rx * 2.7) * 0.14 + Math.sin(rz * 5.8 + ry * 3.5) * 0.07;
      rp.setXYZ(v, rx * n, ry * n * 0.78, rz * n);
    }
    rockGeo.computeVertexNormals();

    // Hero dramatic moss-capped boulders nestled in the tall grass near spawn (ref: uploaded image!)
    [
      { x: 10.5, z: 11.5, sx: 3.1, sy: 2.0, sz: 2.4, ry: 0.55 },
      { x: -12.5, z: 13.0, sx: 2.6, sy: 1.7, sz: 2.1, ry: 1.8 }
    ].forEach((hb) => {
      const y = getTerrainHeight(hb.x, hb.z);
      const mesh = new THREE.Mesh(rockGeo, boulderMat);
      mesh.scale.set(hb.sx, hb.sy, hb.sz);
      mesh.position.set(hb.x, y + hb.sy * 0.32, hb.z);
      mesh.rotation.y = hb.ry;
      mesh.castShadow = true; mesh.receiveShadow = true;
      scene.add(mesh);
      addCollider(hb.x, hb.z, Math.max(hb.sx, hb.sz) * 0.88);
    });

    // Dramatic layered granite cliff crags & rocky massifs (ref: Image 2 Kamiagata Shrine Cliffs!)
    const cliffSlabGeo = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);
    const cp = cliffSlabGeo.attributes.position;
    for (let v = 0; v < cp.count; v++) {
      const vx = cp.getX(v), vy = cp.getY(v), vz = cp.getZ(v);
      const taper = 1.0 - (vy + 0.5) * 0.32; // narrower flat-topped crag crown
      const strata = Math.sin(vy * 11.0 + vx * 4.5) * 0.08;
      const frac = Math.cos(vx * 7.2 - vz * 6.4) * 0.12 + Math.sin(vz * 9.5 + vy * 5.0) * 0.06;
      cp.setXYZ(v, vx * taper + frac + strata, vy + (vy > 0 ? frac * 0.45 : 0), vz * taper + frac * 0.8);
    }
    cliffSlabGeo.computeVertexNormals();

    function spawnCliffOutcrop(x, z, scale, yaw = 0) {
      const baseY = getTerrainHeight(x, z);
      if (baseY < WATER_LEVEL - 1.5) return;
      const grp = new THREE.Group();
      grp.position.set(x, baseY - 0.8, z);
      grp.rotation.y = yaw;
      grp.scale.setScalar(scale);

      const blocks = [
        { ox: 0.0,  oy: 3.6, oz:  0.0, sx: 6.2, sy: 8.6, sz: 5.0, ry: 0.12 },
        { ox: -3.2, oy: 2.1, oz:  1.1, sx: 4.8, sy: 5.4, sz: 4.4, ry: -0.4 },
        { ox:  3.0, oy: 2.6, oz: -0.9, sx: 4.6, sy: 6.2, sz: 4.2, ry: 0.55 },
        { ox:  0.6, oy: 6.2, oz: -0.5, sx: 3.8, sy: 4.8, sz: 3.4, ry: 0.28 }
      ];
      blocks.forEach((b) => {
        const m = new THREE.Mesh(cliffSlabGeo, boulderMat);
        m.position.set(b.ox, b.oy, b.oz);
        m.scale.set(b.sx, b.sy, b.sz);
        m.rotation.set((Math.random() - 0.5) * 0.12, b.ry, (Math.random() - 0.5) * 0.10);
        m.castShadow = true; m.receiveShadow = true;
        grp.add(m);
        if (b.oy < 5.0) {
          const w = localToWorldXZ(x, z, yaw, b.ox * scale, b.oz * scale);
          addCollider(w.x, w.z, Math.max(b.sx, b.sz) * 0.48 * scale);
        }
      });
      scene.add(grp);
    }

    // Dramatic rocky crags flanking every Torii shrine gate (Image 2!)
    shrines.forEach((shrine) => {
      const ang = Math.atan2(-shrine.x, -shrine.z);
      spawnCliffOutcrop(shrine.x + Math.cos(ang) * 11.5, shrine.z - Math.sin(ang) * 11.5, 1.35, ang + 0.35);
      spawnCliffOutcrop(shrine.x - Math.cos(ang) * 12.0, shrine.z + Math.sin(ang) * 12.0, 1.15, ang - 0.5);
    });

    // Nearby dramatic rocky mountain crags framing the meadow & distant ridge transitions
    [
      { x: -48, z: 74,  s: 2.1, y: 0.4 },
      { x:  66, z: 96,  s: 2.4, y: 1.9 },
      { x: -96, z: 120, s: 2.9, y: 2.6 },
      { x: 118, z: 145, s: 2.6, y: 0.9 },
      { x: -82, z: -68, s: 2.5, y: 1.4 },
      { x:  92, z: -95, s: 2.8, y: 2.1 },
      { x:  14, z: 145, s: 2.0, y: 0.7 }
    ].forEach((co) => spawnCliffOutcrop(co.x, co.z, co.s, co.y));

    for (let i = 0; i < 160; i++) {
      const a = Math.random() * Math.PI * 2, d = 22 + Math.random() * 480;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.hypot(x - 2.0, z - 0.0) < 8.0) continue;
      if (shrines.some(s => Math.hypot(s.x - x, s.z - z) < (s.isTemple ? 34.0 : 10.0))) continue;
      const y = getTerrainHeight(x, z);
      if (Math.abs(x - getRiverCenterX(z)) < 14 && Math.random() > 0.25) continue;
      const rock = new THREE.Mesh(rockGeo, boulderMat);
      const sx = 0.8 + Math.random() * 2.8, sy = 0.5 + Math.random() * 1.5, sz = 0.8 + Math.random() * 2.4;
      rock.scale.set(sx, sy, sz);
      rock.position.set(x, y + sy * 0.24, z);
      rock.rotation.set(Math.random() * 0.3, Math.random() * 3, Math.random() * 0.3);
      rock.castShadow = true; rock.receiveShadow = true;
      scene.add(rock);
      addCollider(x, z, Math.max(sx, sz) * 0.86);
    }


    // =========================================================================
    // 11. GUIDING WIND RIBBONS, LEAVES/PETALS, BREATH VAPOR, BIRDS, RAIN, SPLASH
    // =========================================================================
    const RIBBON_COUNT = 34;
    const RIBBON_SEGMENTS = 14;
    const ribbons = [];
    const ribbonMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(0xe5f0f6) }, uGust: { value: 0 } },
      vertexShader: `
        attribute float aAlpha;
        varying float vAlpha;
        void main() { vAlpha = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform vec3 uColor; uniform float uGust; varying float vAlpha;
        void main() { gl_FragColor = vec4(uColor, clamp(vAlpha * 0.44 * (1.0 + uGust * 1.45), 0.0, 0.85)); }
      `
    });

    for (let i = 0; i < RIBBON_COUNT; i++) {
      const vertCount = RIBBON_SEGMENTS * 2;
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(vertCount * 3);
      const alphas = new Float32Array(vertCount);
      const indices = [];
      for (let k = 0; k < RIBBON_SEGMENTS - 1; k++) {
        const a = k * 2, b = a + 1, c = a + 2, d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));
      geo.setIndex(indices);
      const mesh = new THREE.Mesh(geo, ribbonMat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      ribbons.push({
        geo,
        originOffset: new THREE.Vector3((Math.random() - 0.5) * 38, 1.4 + Math.random() * 5.2, (Math.random() - 0.5) * 38),
        progress: Math.random(),
        speed: 0.46 + Math.random() * 0.42,
        swirlAmp: 0.35 + Math.random() * 0.72,
        swirlFreq: 2.0 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
        width: 0.042 + Math.random() * 0.048
      });
    }

    // Camera-Wrapped Swirling Maple Leaves & Sakura Petals
    const LEAF_COUNT = 340;
    const LEAF_SPAN = 88.0;
    const leafGeo = new THREE.BufferGeometry();
    const leafPos = new Float32Array(LEAF_COUNT * 3);
    const leafSeed = new Float32Array(LEAF_COUNT);
    for (let i = 0; i < LEAF_COUNT; i++) {
      leafPos[i * 3 + 0] = (Math.random() - 0.5) * LEAF_SPAN;
      leafPos[i * 3 + 1] = 0.6 + Math.random() * 14.0;
      leafPos[i * 3 + 2] = (Math.random() - 0.5) * LEAF_SPAN;
      leafSeed[i] = Math.random() * 6.28318;
    }
    leafGeo.setAttribute("position", new THREE.BufferAttribute(leafPos, 3));
    leafGeo.setAttribute("aSeed", new THREE.BufferAttribute(leafSeed, 1));

    const leafMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: grassUniforms.uTime,
        uWindDir: grassUniforms.uWindDir,
        uGloomMix: grassUniforms.uGloomMix,
        uGustBoost: grassUniforms.uGustBoost,
        uFogColor: grassUniforms.uFogColor,
        uFogNear: grassUniforms.uFogNear,
        uFogFar: grassUniforms.uFogFar
      },
      vertexShader: `
        attribute float aSeed;
        uniform float uTime;
        uniform vec2 uWindDir;
        uniform float uGustBoost;
        varying float vSpin;
        varying float vSeed;
        varying float vDist;

        void main() {
          float span = 88.0;
          float halfSpan = 44.0;
          vec2 windDir = normalize(uWindDir);
          float speed = 3.2 + uGustBoost * 3.4;

          vec2 drifted = position.xz + windDir * (uTime * speed) - cameraPosition.xz;
          vec3 p;
          p.xz = cameraPosition.xz + mod(drifted + halfSpan, span) - halfSpan;
          p.y = max(cameraPosition.y - 4.0, 0.0) + mod(position.y + sin(uTime * 2.1 + aSeed) * 0.72, 14.0);

          vSpin = uTime * (3.5 + fract(aSeed) * 2.5) + aSeed;
          vSeed = aSeed;
          vDist = length(cameraPosition - p);

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(185.0 / max(-mvPos.z, 1.0), 3.0, 20.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uGloomMix;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        varying float vSpin;
        varying float vSeed;
        varying float vDist;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vSpin), s = sin(vSpin);
          vec2 r = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);

          float x = r.x * 2.2;
          float halfWidth = max(0.0, 0.34 * (1.0 - x * x));
          if (abs(x) > 1.0 || abs(r.y) > halfWidth) discard;

          vec3 warmPetal = mix(vec3(0.92, 0.80, 0.74), vec3(0.82, 0.24, 0.16), step(2.6, vSeed));
          vec3 col = mix(warmPetal, warmPetal * 0.72, uGloomMix);

          float fogFactor = smoothstep(uFogNear, uFogFar, vDist);
          col = mix(col, uFogColor, fogFactor);
          float alpha = 0.92 * (1.0 - fogFactor);
          if (alpha < 0.01) discard;

          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    const leafPoints = new THREE.Points(leafGeo, leafMat);
    leafPoints.frustumCulled = false;
    scene.add(leafPoints);

    // Subtle horse breath steam puffs in cool storm air
    const BREATH_COUNT = 26;
    const breathGeo = new THREE.BufferGeometry();
    const breathPos = new Float32Array(BREATH_COUNT * 3);
    const breathState = Array.from({ length: BREATH_COUNT }, () => ({ vx: 0, vy: 0, vz: 0, life: 0 }));
    breathPos.fill(-999);
    breathGeo.setAttribute("position", new THREE.BufferAttribute(breathPos, 3));
    const breathPuffTex = (() => {
      const c = makeCanvas(64, 64), ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, "rgba(230,240,248,0.85)");
      g.addColorStop(0.5, "rgba(215,228,238,0.35)");
      g.addColorStop(1, "rgba(215,228,238,0.0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    const breathMat = new THREE.PointsMaterial({ map: breathPuffTex, color: 0xdce6ee, size: 0.42, transparent: true, opacity: 0.22, depthWrite: false });
    const breathPoints = new THREE.Points(breathGeo, breathMat);
    breathPoints.frustumCulled = false;
    scene.add(breathPoints);

    // Soaring Birds
    const birds = [];
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x161a1e, side: THREE.DoubleSide });
    for (let i = 0; i < 24; i++) {
      const bird = new THREE.Group();
      const wingGeo = new THREE.BufferGeometry();
      wingGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.22, 0, 0, -0.18, 0.55, 0.06, -0.05], 3));
      const wingR = new THREE.Mesh(wingGeo, birdMat);
      const wingL = wingR.clone(); wingL.scale.x = -1;
      bird.add(wingL, wingR);
      scene.add(bird);
      birds.push({
        group: bird, wingL, wingR,
        centerX: (Math.random() - 0.5) * 140, centerZ: 80 + Math.random() * 160,
        radius: 25 + Math.random() * 55, height: 28 + Math.random() * 28,
        speed: 0.16 + Math.random() * 0.14, phase: Math.random() * Math.PI * 2
      });
    }

    // Slanted Rain Streaks
    const RAIN_COUNT = 2200;
    const RAIN_BOX = 68;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(RAIN_COUNT * 6);
    const rainSeeds = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      rainSeeds[i * 3] = (Math.random() - 0.5) * RAIN_BOX;
      rainSeeds[i * 3 + 1] = Math.random() * 34;
      rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * RAIN_BOX;
    }
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xaabed0, transparent: true, opacity: 0.24 });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.frustumCulled = false;
    scene.add(rainLines);

    // River Splashes
    const SPLASH_COUNT = 90;
    const splashGeo = new THREE.BufferGeometry();
    const splashPos = new Float32Array(SPLASH_COUNT * 3);
    const splashVel = [];
    for (let i = 0; i < SPLASH_COUNT; i++) {
      splashPos[i * 3 + 1] = -999;
      splashVel.push({ vx: 0, vy: 0, vz: 0, life: 0 });
    }
    splashGeo.setAttribute("position", new THREE.BufferAttribute(splashPos, 3));
    const splashPoints = new THREE.Points(splashGeo, new THREE.PointsMaterial({
      color: 0xdbe9f2, size: 0.24, transparent: true, opacity: 0.78
    }));
    splashPoints.frustumCulled = false;
    scene.add(splashPoints);

  function setLowGrass(low) {
    grassUniforms.uFoliageQuality.value = low ? 0.0 : 1.0;
    grassMesh.count = low ? Math.floor(NEAR_TUFT_COUNT * 0.45) : NEAR_TUFT_COUNT;
    grassFarMesh.count = low ? Math.floor(FAR_TUFT_COUNT * 0.45) : FAR_TUFT_COUNT;
    flowerGeo.instanceCount = low ? Math.floor(FLOWER_COUNT * 0.45) : FLOWER_COUNT;
  }

  function updateWorld(dt, elapsed, horseX, horseZ, groundY, windDir2D, gustEnergy, weatherIdx, inWater, playSplash, speedAbs) {
    const wMode = WEATHER_MODES[weatherIdx];
    const lerpF = Math.min(1, 2.2 * dt);
    if (!updateWorld._init) {
      updateWorld._init = true;
      updateWorld.gloom = wMode.gloom;
      updateWorld.golden = wMode.golden;
      updateWorld.fogCol = wMode.fogColor.clone();
      updateWorld.sunCol = new THREE.Color(wMode.sunColor);
      updateWorld.rimCol = new THREE.Color(wMode.rimColor);
      updateWorld.hemiSky = new THREE.Color(wMode.hemiSky);
      updateWorld.hemiGnd = new THREE.Color(wMode.hemiGround);
      updateWorld.sunDir = wMode.sunDir.clone();
      updateWorld.lightTimer = 14;
      updateWorld.lightFlash = 0;
    }

    updateWorld.gloom += (wMode.gloom - updateWorld.gloom) * lerpF;
    updateWorld.golden += (wMode.golden - updateWorld.golden) * lerpF;
    updateWorld.fogCol.lerp(wMode.fogColor, lerpF);
    const curFogDen = THREE.MathUtils.lerp(scene.fog.density, wMode.fogDensity, lerpF);
    const curFogNear = THREE.MathUtils.lerp(grassUniforms.uFogNear.value, wMode.fogNear, lerpF);
    const curFogFar  = THREE.MathUtils.lerp(grassUniforms.uFogFar.value, wMode.fogFar, lerpF);

    scene.background.copy(updateWorld.fogCol);
    scene.fog.color.copy(updateWorld.fogCol);
    scene.fog.density = curFogDen;

    updateWorld.hemiSky.lerp(new THREE.Color(wMode.hemiSky), lerpF);
    updateWorld.hemiGnd.lerp(new THREE.Color(wMode.hemiGround), lerpF);
    hemiLight.color.copy(updateWorld.hemiSky);
    hemiLight.groundColor.copy(updateWorld.hemiGnd);
    hemiLight.intensity += (wMode.hemiInt - hemiLight.intensity) * lerpF;

    updateWorld.sunCol.lerp(new THREE.Color(wMode.sunColor), lerpF);
    dirLight.color.copy(updateWorld.sunCol);
    dirLight.intensity += (wMode.sunInt - dirLight.intensity) * lerpF;

    updateWorld.rimCol.lerp(new THREE.Color(wMode.rimColor), lerpF);
    rimLight.color.copy(updateWorld.rimCol);
    rimLight.intensity += (wMode.rimInt - rimLight.intensity) * lerpF;

    updateWorld.sunDir.lerp(wMode.sunDir, lerpF).normalize();
    renderer.toneMappingExposure += (wMode.exposure - renderer.toneMappingExposure) * lerpF;

    dirLight.position.set(horseX + updateWorld.sunDir.x * 110, groundY + updateWorld.sunDir.y * 110, horseZ + updateWorld.sunDir.z * 110);
    dirLight.target.position.set(horseX, groundY + 1.5, horseZ);
    rimLight.position.set(horseX - updateWorld.sunDir.x * 80, groundY + 38, horseZ - updateWorld.sunDir.z * 80);
    rimLight.target.position.set(horseX, groundY + 1.5, horseZ);

    rainMat.opacity = 0.24 * updateWorld.gloom;
    rainLines.visible = updateWorld.gloom > 0.05;

    updateWorld.lightTimer -= dt;
    if (updateWorld.lightTimer <= 0) {
      updateWorld.lightFlash = updateWorld.gloom > 0.5 ? (0.7 + Math.random() * 0.45) : 0;
      updateWorld.lightTimer = 14 + Math.random() * 18;
    }
    updateWorld.lightFlash = Math.max(0, updateWorld.lightFlash - dt * 2.8);

    skyDome.position.set(horseX, 0, horseZ);
    skyUniforms.uTime.value = elapsed;
    skyUniforms.uWindDir.value.copy(windDir2D);
    skyUniforms.uLightning.value = updateWorld.lightFlash;
    skyUniforms.uGloomMix.value = updateWorld.gloom;
    skyUniforms.uGoldenMix.value = updateWorld.golden;
    skyUniforms.uSunDir.value.copy(updateWorld.sunDir);

    mistBanks.forEach((mb) => {
      mb.ang += mb.spd * dt;
      mb.mesh.position.x = Math.cos(mb.ang) * mb.dist;
      mb.mesh.position.z = Math.sin(mb.ang) * mb.dist;
      mb.mesh.lookAt(horseX, mb.mesh.position.y, horseZ);
    });
    mistBankMat.color.copy(updateWorld.fogCol).lerp(new THREE.Color(0xc8d4dc), 0.32);
    mistBankMat.opacity = THREE.MathUtils.lerp(0.28, 0.48, updateWorld.gloom);

    grassUniforms.uTime.value = elapsed;
    grassUniforms.uHorsePos.value.set(horseX, groundY, horseZ);
    grassUniforms.uWindDir.value.copy(windDir2D);
    grassUniforms.uSunDir.value.copy(updateWorld.sunDir);
    grassUniforms.uGustBoost.value = gustEnergy;
    grassUniforms.uFogColor.value.copy(updateWorld.fogCol);
    grassUniforms.uFogNear.value = curFogNear;
    grassUniforms.uFogFar.value = curFogFar;
    grassUniforms.uGloomMix.value = updateWorld.gloom;
    grassUniforms.uGoldenMix.value = updateWorld.golden;

    waterUniforms.uTime.value = elapsed;
    waterUniforms.uFogColor.value.copy(updateWorld.fogCol);
    waterUniforms.uFogDensity.value = curFogDen;
    waterUniforms.uGloomMix.value = updateWorld.gloom;
    waterUniforms.uGoldenMix.value = updateWorld.golden;
    waterUniforms.uSunDir.value.copy(updateWorld.sunDir);

    ribbonMat.uniforms.uGust.value = gustEnergy;
    shrineLights.forEach((sl) => {
      sl.light.intensity = 2.8 + Math.sin(elapsed * 7.5 + sl.phase) * 0.42;
    });
    if (templeArena) {
      templeArena.update(elapsed, windDir2D, gustEnergy, updateWorld.sunDir, updateWorld.fogCol, curFogNear, curFogFar);
    }

    const rightX = -windDir2D.y, rightZ = windDir2D.x;
    for (let r = 0; r < RIBBON_COUNT; r++) {
      const rb = ribbons[r];
      rb.progress += dt * rb.speed * (1.0 + gustEnergy * 1.65);
      if (rb.progress > 1.0) {
        rb.progress -= 1.0;
        rb.originOffset.set((Math.random() - 0.5) * 42, 1.2 + Math.random() * 5.6, (Math.random() - 0.5) * 42);
      }
      const posA = rb.geo.attributes.position.array;
      const alphaA = rb.geo.attributes.aAlpha.array;
      const baseX = horseX + rb.originOffset.x - windDir2D.x * 22 + windDir2D.x * rb.progress * 52;
      const baseZ = horseZ + rb.originOffset.z - windDir2D.y * 22 + windDir2D.y * rb.progress * 52;
      for (let s = 0; s < RIBBON_SEGMENTS; s++) {
        const segFrac = s / (RIBBON_SEGMENTS - 1);
        const trailDist = segFrac * (5.5 + gustEnergy * 5.0);
        const wx = baseX - windDir2D.x * trailDist;
        const wz = baseZ - windDir2D.y * trailDist;
        const swirl = Math.sin(rb.progress * 8.0 - segFrac * rb.swirlFreq + rb.phase) * rb.swirlAmp;
        const lift  = Math.cos(rb.progress * 6.0 - segFrac * 2.5 + rb.phase) * rb.swirlAmp * 0.45;
        const px = wx + rightX * swirl, pz = wz + rightZ * swirl;
        const py = Math.max(getTerrainHeight(px, pz) + 0.8, groundY + rb.originOffset.y) + lift;
        const alpha = Math.sin(rb.progress * Math.PI) * Math.sin(segFrac * Math.PI);
        const idx = s * 6;
        posA[idx] = px - rightX * rb.width; posA[idx + 1] = py - rb.width * 0.5; posA[idx + 2] = pz - rightZ * rb.width;
        posA[idx + 3] = px + rightX * rb.width; posA[idx + 4] = py + rb.width * 0.5; posA[idx + 5] = pz + rightZ * rb.width;
        alphaA[s * 2] = alpha; alphaA[s * 2 + 1] = alpha;
      }
      rb.geo.attributes.position.needsUpdate = true;
      rb.geo.attributes.aAlpha.needsUpdate = true;
    }

    birds.forEach((b) => {
      const ang = elapsed * b.speed + b.phase;
      const bx = horseX * 0.4 + b.centerX + Math.cos(ang) * b.radius;
      const bz = horseZ * 0.4 + b.centerZ + Math.sin(ang) * b.radius;
      b.group.position.set(bx, b.height + Math.sin(ang * 2) * 2.5, bz);
      b.group.rotation.y = -ang;
      const flap = Math.sin(elapsed * 7.5 + b.phase * 4) * 0.55;
      b.wingR.rotation.z = flap;
      b.wingL.rotation.z = -flap;
    });

    if (rainLines.visible) {
      const rArr = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        rainSeeds[i * 3 + 1] -= 34.0 * dt;
        rainSeeds[i * 3]     += windDir2D.x * (4.5 + gustEnergy * 8.0) * dt;
        rainSeeds[i * 3 + 2] += windDir2D.y * (4.5 + gustEnergy * 8.0) * dt;
        if (rainSeeds[i * 3 + 1] < -6) rainSeeds[i * 3 + 1] += 34;
        if (rainSeeds[i * 3] > RAIN_BOX * 0.5) rainSeeds[i * 3] -= RAIN_BOX;
        if (rainSeeds[i * 3] < -RAIN_BOX * 0.5) rainSeeds[i * 3] += RAIN_BOX;
        if (rainSeeds[i * 3 + 2] > RAIN_BOX * 0.5) rainSeeds[i * 3 + 2] -= RAIN_BOX;
        if (rainSeeds[i * 3 + 2] < -RAIN_BOX * 0.5) rainSeeds[i * 3 + 2] += RAIN_BOX;
        const rx = camera.position.x + rainSeeds[i * 3];
        const ry = camera.position.y + rainSeeds[i * 3 + 1] - 12;
        const rz = camera.position.z + rainSeeds[i * 3 + 2];
        const idx = i * 6;
        rArr[idx] = rx; rArr[idx + 1] = ry; rArr[idx + 2] = rz;
        rArr[idx + 3] = rx - windDir2D.x * (0.22 + gustEnergy * 0.35);
        rArr[idx + 4] = ry + 0.95;
        rArr[idx + 5] = rz - windDir2D.y * (0.22 + gustEnergy * 0.35);
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    if (playSplash && inWater && speedAbs > 0.6) {
      for (let s = 0; s < 6; s++) {
        const slot = splashVel.findIndex(v => v.life <= 0);
        if (slot !== -1) {
          splashPos[slot * 3]     = horseX + (Math.random() - 0.5) * 1.1;
          splashPos[slot * 3 + 1] = WATER_LEVEL + 0.1;
          splashPos[slot * 3 + 2] = horseZ + (Math.random() - 0.5) * 1.1;
          splashVel[slot] = { vx: (Math.random() - 0.5) * 3.5, vy: 2.2 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 3.5, life: 0.65 };
        }
      }
    }
    for (let i = 0; i < SPLASH_COUNT; i++) {
      const sv = splashVel[i];
      if (sv.life > 0) {
        sv.life -= dt; sv.vy -= 9.5 * dt;
        splashPos[i * 3] += sv.vx * dt; splashPos[i * 3 + 1] += sv.vy * dt; splashPos[i * 3 + 2] += sv.vz * dt;
        if (sv.life <= 0) splashPos[i * 3 + 1] = -999;
      }
    }
    splashGeo.attributes.position.needsUpdate = true;
  }

  function getGroundHeight(x, z) {
    const ty = getTerrainHeight(x, z);
    return templeArena ? templeArena.getSurfaceHeight(x, z, ty) : ty;
  }

  function resolveTempleCollisions(obj, radius) {
    return templeArena ? templeArena.resolveCollisions(obj, radius) : false;
  }

  return {
    WATER_LEVEL,
    WEATHER_MODES,
    getTerrainHeight,
    getGroundHeight,
    resolveTempleCollisions,
    colliders,
    shrines,
    setLowGrass,
    updateWorld,
    getSunDir: () => (updateWorld.sunDir || WEATHER_MODES[0].sunDir),
  };
}
