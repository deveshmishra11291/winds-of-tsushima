// Loads the real rigged 3D samurai (tpose.fbx + textures.glb PBR material library),
// mounts him cleanly onto mselin/horse using exact 2-bone analytical IK for the arms,
// carries the custom 3D Sandai Kitetsu katana & matching scabbard with Draw/Sheathe (Q)
// and Slash attack (F / Space) animations, and supports smooth Dismount / On-Foot / Remount!
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MaterialLibrary } from '../loaders/MaterialLibrary.js';
import { HEAD, headPt } from '../horse/rig.js';
import { buildSandaiKitetsu } from './SandaiKitetsu.js';

const BLANK_PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function normBoneName(name) {
  return String(name).split(':').pop().replace(/^mixamorig/i, '');
}

function stripGreenRunes(texture) {
  if (!texture || !texture.image || texture.userData?._greenStripped) return;
  try {
    const img = texture.image;
    const w = img.width || img.naturalWidth || 0;
    const h = img.height || img.naturalHeight || 0;
    if (!w || !h) return;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    let changed = false;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (g > 38 && g > r * 1.18 && g > b * 1.15) {
        const lum = r * 0.28 + g * 0.45 + b * 0.27;
        d[i] = Math.min(255, Math.round(lum * 0.34 + 14));
        d[i + 1] = Math.min(255, Math.round(lum * 0.27 + 11));
        d[i + 2] = Math.min(255, Math.round(lum * 0.22 + 9));
        changed = true;
      }
    }
    if (changed) {
      ctx.putImageData(id, 0, 0);
      texture.image = canvas;
      texture.needsUpdate = true;
    }
    texture.userData = { ...texture.userData, _greenStripped: true };
  } catch (e) {
    console.warn('Green rune filter skipped:', e);
  }
}

function makeSaddleBlanketTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4c1210';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#c89d47';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, 204, 204);
  ctx.strokeStyle = 'rgba(210,165,76,0.22)';
  ctx.lineWidth = 2;
  for (let i = -256; i < 512; i += 22) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 256, 0); ctx.lineTo(i, 256); ctx.stroke();
  }
  [72, 184].forEach((cx) => {
    ctx.strokeStyle = '#d4a84f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, 128, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#d4a84f';
    ctx.beginPath(); ctx.arc(cx, 121, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - 6, 132, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 6, 132, 6, 0, Math.PI * 2); ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createReinStrand(segments, radius, mat) {
  const geo = new THREE.CylinderGeometry(radius, radius, 1, 5, 1);
  geo.rotateX(Math.PI / 2);
  const meshes = [];
  const group = new THREE.Group();
  for (let i = 0; i < segments; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    group.add(m);
    meshes.push(m);
  }
  return { group, meshes, segments };
}

const _rMid = new THREE.Vector3(), _rDir = new THREE.Vector3(), _rPt0 = new THREE.Vector3(), _rPt1 = new THREE.Vector3();
function updateReinStrand(strand, p0, p1, sag) {
  const n = strand.segments;
  _rMid.addVectors(p0, p1).multiplyScalar(0.5);
  _rMid.y -= sag;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const inv0 = 1 - t0, inv1 = 1 - t1;
    _rPt0.set(
      inv0 * inv0 * p0.x + 2 * inv0 * t0 * _rMid.x + t0 * t0 * p1.x,
      inv0 * inv0 * p0.y + 2 * inv0 * t0 * _rMid.y + t0 * t0 * p1.y,
      inv0 * inv0 * p0.z + 2 * inv0 * t0 * _rMid.z + t0 * t0 * p1.z
    );
    _rPt1.set(
      inv1 * inv1 * p0.x + 2 * inv1 * t1 * _rMid.x + t1 * t1 * p1.x,
      inv1 * inv1 * p0.y + 2 * inv1 * t1 * _rMid.y + t1 * t1 * p1.y,
      inv1 * inv1 * p0.z + 2 * inv1 * t1 * _rMid.z + t1 * t1 * p1.z
    );
    const seg = strand.meshes[i];
    const len = _rDir.subVectors(_rPt1, _rPt0).length();
    seg.position.addVectors(_rPt0, _rPt1).multiplyScalar(0.5);
    seg.scale.set(1, 1, Math.max(0.001, len * 1.04));
    seg.lookAt(_rPt1);
  }
}

export async function loadMountedSamurai(horse, scene, onProgress) {
  onProgress?.('Loading PBR samurai materials…', 44);
  const gltfLoader = new GLTFLoader();

  const fbxManager = new THREE.LoadingManager();
  fbxManager.setURLModifier((url) => {
    if (/Image_\d+/i.test(url) && !url.startsWith('data:')) return BLANK_PIXEL;
    return url;
  });
  const fbxLoader = new FBXLoader(fbxManager);

  const [libGltf, fbx] = await Promise.all([
    gltfLoader.loadAsync('./models/textures.glb'),
    fbxLoader.loadAsync('./models/tpose.fbx'),
  ]);

  onProgress?.('Forging Sandai Kitetsu & mounting saddle…', 72);
  const matLib = new MaterialLibrary(libGltf.scene, { flipV: true });

  fbx.traverse((node) => {
    if (!node.isMesh && !node.isSkinnedMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    node.frustumCulled = false;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    const replaced = mats.map((m) => {
      const pbr = (m && matLib.resolve(m.name, node.name)) || m;
      if (pbr && pbr.isMeshStandardMaterial) {
        if (pbr.emissive) pbr.emissive.setHex(0x000000);
        pbr.emissiveIntensity = 0;
        if (pbr.emissiveMap) pbr.emissiveMap = null;
        if (pbr.map) stripGreenRunes(pbr.map);
        pbr.needsUpdate = true;
      }
      return pbr;
    });
    node.material = Array.isArray(node.material) ? replaced : replaced[0];
  });

  // Normalize samurai to real 1.72 m human height standing at origin, facing +Z
  fbx.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(fbx);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.01 ? 1.72 / size.y : 0.01;
  fbx.scale.setScalar(scale);
  fbx.updateMatrixWorld(true);

  const bones = {};
  const restWorldQ = {};
  const rootInvQ = new THREE.Quaternion();
  fbx.getWorldQuaternion(rootInvQ).invert();

  fbx.traverse((n) => {
    if (n.isBone) {
      const key = normBoneName(n.name);
      bones[key] = n;
      const wq = new THREE.Quaternion();
      n.getWorldQuaternion(wq);
      restWorldQ[key] = wq.premultiply(rootInvQ);
    }
  });

  const tmpV0 = new THREE.Vector3(), tmpV1 = new THREE.Vector3();
  const armLen = { L1: 0.28, L2: 0.25, R1: 0.28, R2: 0.25 };
  if (bones.LeftArm && bones.LeftForeArm && bones.LeftHand) {
    bones.LeftArm.getWorldPosition(tmpV0);
    bones.LeftForeArm.getWorldPosition(tmpV1);
    armLen.L1 = Math.max(0.18, tmpV0.distanceTo(tmpV1));
    bones.LeftHand.getWorldPosition(tmpV0);
    armLen.L2 = Math.max(0.16, tmpV1.distanceTo(tmpV0));
  }
  if (bones.RightArm && bones.RightForeArm && bones.RightHand) {
    bones.RightArm.getWorldPosition(tmpV0);
    bones.RightForeArm.getWorldPosition(tmpV1);
    armLen.R1 = Math.max(0.18, tmpV0.distanceTo(tmpV1));
    bones.RightHand.getWorldPosition(tmpV0);
    armLen.R2 = Math.max(0.16, tmpV1.distanceTo(tmpV0));
  }

  const tmpPQ = new THREE.Quaternion(), tmpDelta = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler(), tmpTargetWorldQ = new THREE.Quaternion(), tmpFbxWorldQ = new THREE.Quaternion();

  function refreshFbxWorldQ() {
    fbx.updateWorldMatrix(true, false);
    fbx.getWorldQuaternion(tmpFbxWorldQ);
  }

  function applyCharSpaceDelta(name, rx, ry, rz) {
    const b = bones[name];
    if (!b || !b.parent || !restWorldQ[name]) return;
    b.parent.updateWorldMatrix(true, false);
    b.parent.getWorldQuaternion(tmpPQ);
    tmpEuler.set(rx, ry, rz, 'XYZ');
    tmpDelta.setFromEuler(tmpEuler);
    tmpTargetWorldQ.copy(tmpFbxWorldQ).multiply(tmpDelta).multiply(restWorldQ[name]);
    b.quaternion.copy(tmpPQ).invert().multiply(tmpTargetWorldQ);
    b.updateMatrixWorld(false);
  }

  const _pB = new THREE.Vector3(), _pC = new THREE.Vector3();
  const _curDir = new THREE.Vector3(), _wantDir = new THREE.Vector3();
  const _qWDelta = new THREE.Quaternion(), _qBW = new THREE.Quaternion(), _qPW = new THREE.Quaternion();

  function aimBoneAt(bone, childBone, targetWorldPos) {
    if (!bone || !childBone || !bone.parent) return;
    bone.updateWorldMatrix(true, false);
    childBone.updateWorldMatrix(true, false);
    bone.getWorldPosition(_pB);
    childBone.getWorldPosition(_pC);
    _curDir.subVectors(_pC, _pB);
    _wantDir.subVectors(targetWorldPos, _pB);
    if (_curDir.lengthSq() < 1e-8 || _wantDir.lengthSq() < 1e-8) return;
    _curDir.normalize();
    _wantDir.normalize();
    _qWDelta.setFromUnitVectors(_curDir, _wantDir);
    bone.getWorldQuaternion(_qBW);
    bone.parent.getWorldQuaternion(_qPW);
    _qBW.premultiply(_qWDelta);
    bone.quaternion.copy(_qPW).invert().multiply(_qBW);
    bone.updateMatrixWorld(true);
  }

  const _sPos = new THREE.Vector3(), _toT = new THREE.Vector3(), _uDir = new THREE.Vector3();
  const _bendDir = new THREE.Vector3(), _ePos = new THREE.Vector3();

  function solveArmIK(upper, lower, hand, L1, L2, targetW, poleW) {
    if (!upper || !lower || !hand) return;
    upper.updateWorldMatrix(true, false);
    upper.getWorldPosition(_sPos);
    _toT.subVectors(targetW, _sPos);
    const maxR = (L1 + L2) * 0.992;
    const minR = Math.abs(L1 - L2) + 0.02;
    const dist = THREE.MathUtils.clamp(_toT.length(), minR, maxR);
    _uDir.copy(_toT).normalize();
    const cosA = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    _bendDir.subVectors(poleW, _sPos);
    _bendDir.addScaledVector(_uDir, -_bendDir.dot(_uDir));
    if (_bendDir.lengthSq() < 1e-6) _bendDir.set(0, -1, 0);
    _bendDir.normalize();
    _ePos.copy(_sPos).addScaledVector(_uDir, L1 * cosA).addScaledVector(_bendDir, L1 * sinA);
    aimBoneAt(upper, lower, _ePos);
    aimBoneAt(lower, hand, targetW);
  }

  // Build custom 3D Sandai Kitetsu sword & matching lacquered scabbard!
  const { sword, scabbard, tasselGroup } = buildSandaiKitetsu();

  // Hand-grip wrapper positioned directly on RightHand bone (in scene-scaled meters!)
  const swordHandAnchor = new THREE.Group();
  swordHandAnchor.name = 'SwordHandAnchor';
  scene.add(swordHandAnchor);
  swordHandAnchor.visible = false;

  // Crimson-white slash arc VFX
  const slashGeo = new THREE.RingGeometry(0.65, 1.38, 22, 1, -0.9, 1.85);
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0xff2b2e,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.rotation.x = Math.PI * 0.42;
  scene.add(slashArc);

  // Saddle assembly attached directly to horse.bones.body
  const saddleGroup = new THREE.Group();
  saddleGroup.name = 'SamuraiSaddle';
  saddleGroup.rotation.y = Math.PI / 2;
  saddleGroup.position.set(0.05, 0.23, 0.0);
  (horse.bones.body || horse.group).add(saddleGroup);

  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x24140d, roughness: 0.72, metalness: 0.06 });
  const lacquerMat = new THREE.MeshStandardMaterial({ color: 0x16110f, roughness: 0.34, metalness: 0.22 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc29540, roughness: 0.32, metalness: 0.86 });
  const blanketMat = new THREE.MeshStandardMaterial({ map: makeSaddleBlanketTexture(), roughness: 0.88, side: THREE.DoubleSide });

  const padGeo = new THREE.CylinderGeometry(0.32, 0.328, 0.68, 24, 1, true, -1.18, 2.36);
  padGeo.rotateZ(Math.PI / 2);
  padGeo.rotateY(Math.PI / 2);
  const pad = new THREE.Mesh(padGeo, blanketMat);
  pad.position.set(0, -0.255, 0.0);
  pad.scale.set(0.96, 1.02, 0.96);
  pad.castShadow = true; pad.receiveShadow = true;
  saddleGroup.add(pad);

  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.36, 14), lacquerMat);
  seat.rotation.x = Math.PI / 2;
  seat.scale.set(1.05, 1.0, 0.30);
  seat.position.set(0, 0.015, 0.0);
  const archShape = new THREE.Shape();
  archShape.moveTo(-0.155, -0.02);
  archShape.quadraticCurveTo(-0.14, 0.13, 0, 0.15);
  archShape.quadraticCurveTo(0.14, 0.13, 0.155, -0.02);
  archShape.lineTo(0.105, -0.02);
  archShape.quadraticCurveTo(0.08, 0.065, 0, 0.075);
  archShape.quadraticCurveTo(-0.08, 0.065, -0.105, -0.02);
  const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 });
  const pommel = new THREE.Mesh(archGeo, lacquerMat);
  pommel.position.set(0, -0.01, 0.155); pommel.rotation.x = 0.22;
  const cantle = new THREE.Mesh(archGeo, lacquerMat);
  cantle.position.set(0, -0.01, -0.175); cantle.rotation.x = -0.24;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.0065, 6, 16, Math.PI), goldMat);
  trim.position.set(0, 0.045, 0.19); trim.rotation.x = 0.22;
  const trimBack = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.0065, 6, 16, Math.PI), goldMat);
  trimBack.position.set(0, 0.045, -0.17); trimBack.rotation.x = -0.24;
  const girth = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.012, 6, 22), leatherMat);
  girth.position.set(0, -0.275, 0.03); girth.scale.set(0.92, 1.03, 0.85);
  saddleGroup.add(seat, pommel, cantle, trim, trimBack, girth);

  const hipsWorldY = new THREE.Vector3();
  if (bones.Hips) bones.Hips.getWorldPosition(hipsWorldY);
  else hipsWorldY.set(0, 0.92, 0);

  const riderRoot = new THREE.Group();
  riderRoot.name = 'SamuraiRiderRoot';
  const mountedOffsetY = -hipsWorldY.y + 0.055;
  riderRoot.position.set(0, mountedOffsetY, -0.01);
  riderRoot.add(fbx);

  // Scabbard mounted neatly at left hip (with sword protruding cleanly out front when sheathed!)
  scabbard.position.set(0.19, hipsWorldY.y + 0.03, 0.18);
  scabbard.rotation.set(0.24, -0.08, 0.0);
  riderRoot.add(scabbard);

  function dockSwordInScabbard() {
    scabbard.add(sword);
    sword.position.set(0, 0, 0.12);
    sword.rotation.set(0, Math.PI, 0); // hilt pokes out front (+Z), blade slides inside scabbard (-Z)
    swordHandAnchor.visible = false;
  }
  dockSwordInScabbard();

  saddleGroup.add(riderRoot);

  const footGroup = new THREE.Group();
  footGroup.name = 'SamuraiOnFoot';
  footGroup.visible = false;
  scene.add(footGroup);

  // 3D leather bridle & reins
  const bridleMat = new THREE.MeshStandardMaterial({ color: 0x26150c, roughness: 0.65, metalness: 0.08 });
  const bitMetalMat = new THREE.MeshStandardMaterial({ color: 0xc29540, roughness: 0.35, metalness: 0.88 });
  const bitLeftRest = headPt(0.45, 0.07, -0.072);
  const bitRightRest = headPt(0.45, 0.07, 0.072);
  const bitLeftLocal = new THREE.Vector3(bitLeftRest[0] - HEAD.joint[0], bitLeftRest[1] - HEAD.joint[1], bitLeftRest[2] - HEAD.joint[2]);
  const bitRightLocal = new THREE.Vector3(bitRightRest[0] - HEAD.joint[0], bitRightRest[1] - HEAD.joint[1], bitRightRest[2] - HEAD.joint[2]);

  if (horse.bones.head) {
    const bitGeo = new THREE.TorusGeometry(0.024, 0.0055, 6, 12);
    bitGeo.rotateY(Math.PI / 2);
    const ringL = new THREE.Mesh(bitGeo, bitMetalMat); ringL.position.copy(bitLeftLocal);
    const ringR = new THREE.Mesh(bitGeo, bitMetalMat); ringR.position.copy(bitRightLocal);
    const noseGeo = new THREE.TorusGeometry(0.072, 0.007, 6, 16);
    const noseMid = headPt(0.41, 0.005, 0);
    const noseband = new THREE.Mesh(noseGeo, bridleMat);
    noseband.position.set(noseMid[0] - HEAD.joint[0], noseMid[1] - HEAD.joint[1], 0);
    noseband.rotation.z = HEAD.angle; noseband.rotation.y = Math.PI / 2;
    noseband.scale.set(0.95, 1.32, 1.0);
    horse.bones.head.add(ringL, ringR, noseband);
  }

  const reinLeft = createReinStrand(6, 0.0085, bridleMat);
  const reinRight = createReinStrand(6, 0.0085, bridleMat);
  const reinLoop = createReinStrand(3, 0.0085, bridleMat);
  scene.add(reinLeft.group, reinRight.group, reinLoop.group);

  let isMounted = true;
  let swordDrawn = false;
  let slashTimer = 0;
  let slashDuration = 0.42;
  let comboStep = 0;
  let comboResetTimer = 0;
  let footPhase = 0;

  function setMounted(mounted) {
    isMounted = mounted;
    if (mounted) {
      riderRoot.position.set(0, mountedOffsetY, -0.01);
      riderRoot.rotation.set(0, 0, 0);
      saddleGroup.add(riderRoot);
      footGroup.visible = false;
      reinLoop.group.visible = !swordDrawn;
    } else {
      riderRoot.position.set(0, 0, 0);
      riderRoot.rotation.set(0, 0, 0);
      footGroup.add(riderRoot);
      footGroup.visible = true;
      reinLoop.group.visible = false;
    }
  }

  function setSwordDrawn(drawn) {
    swordDrawn = drawn;
    if (drawn) {
      swordHandAnchor.add(sword);
      sword.position.set(0, 0, 0);
      sword.rotation.set(-0.22, 0.0, 0.0);
      swordHandAnchor.visible = true;
      reinLoop.group.visible = false;
      comboStep = 0;
    } else {
      slashTimer = 0;
      comboStep = 0;
      slashMat.opacity = 0;
      dockSwordInScabbard();
      if (isMounted) reinLoop.group.visible = true;
    }
  }

  function triggerSlash() {
    if (!swordDrawn || slashTimer > 0.12) return false;
    comboStep = (comboStep % 3) + 1; // 1: downward cleave, 2: rising cut, 3: spinning finisher
    slashDuration = comboStep === 3 ? 0.50 : 0.38;
    slashTimer = slashDuration;
    comboResetTimer = 1.2;
    return comboStep;
  }

  function getSlashLungeSpeed() {
    if (slashTimer <= 0) return 0;
    const t = 1.0 - slashTimer / slashDuration;
    if (t > 0.55) return 0;
    return Math.sin((t / 0.55) * Math.PI) * (comboStep === 3 ? 5.2 : 3.2);
  }

  const _handTargetL = new THREE.Vector3(), _handTargetR = new THREE.Vector3();
  const _poleL = new THREE.Vector3(), _poleR = new THREE.Vector3();
  const _bitLW = new THREE.Vector3(), _bitRW = new THREE.Vector3();
  const _handLW = new THREE.Vector3(), _handRW = new THREE.Vector3();
  const _swordPos = new THREE.Vector3(), _anchorQ = new THREE.Quaternion();
  const _aimEuler = new THREE.Euler(), _baseRootQ = new THREE.Quaternion();

  function syncSwordToRightHand(refGroup, pitchOffset, yawOffset, rollOffset) {
    if (!swordDrawn || !bones.RightHand) return;
    bones.RightHand.getWorldPosition(_swordPos);
    swordHandAnchor.position.copy(_swordPos);
    refGroup.getWorldQuaternion(_baseRootQ);
    _aimEuler.set(pitchOffset, yawOffset, rollOffset, 'YXZ');
    _anchorQ.setFromEuler(_aimEuler);
    swordHandAnchor.quaternion.copy(_baseRootQ).multiply(_anchorQ);
  }

  function updateSlashVFX(dt, refGroup) {
    if (comboResetTimer > 0 && slashTimer <= 0) {
      comboResetTimer -= dt;
      if (comboResetTimer <= 0) comboStep = 0;
    }
    if (slashTimer > 0) {
      slashTimer = Math.max(0, slashTimer - dt);
      const t = 1.0 - slashTimer / slashDuration;
      slashArc.visible = true;
      slashMat.opacity = Math.sin(t * Math.PI) * (comboStep === 3 ? 0.95 : 0.85);
      slashArc.position.set(0, isMounted ? 0.45 : 1.24, 0.56).applyMatrix4(refGroup.matrixWorld);
      refGroup.getWorldQuaternion(_baseRootQ);
      const sDir = comboStep === 2 ? -1 : 1;
      const rollZ = comboStep === 3 ? 0.08 : (comboStep === 2 ? -0.62 : 0.62);
      _aimEuler.set(0.18 * sDir, 1.15 * (t - 0.5) * sDir, rollZ, 'YXZ');
      slashArc.quaternion.copy(_baseRootQ).multiply(_anchorQ.setFromEuler(_aimEuler));
      slashArc.scale.setScalar(comboStep === 3 ? 1.15 + t * 0.45 : 0.85 + t * 0.42);
    } else {
      slashArc.visible = false;
    }
  }

  function updateMounted(dt, loco) {
    const moveAmt = THREE.MathUtils.clamp(loco.speed / 12.0, 0, 1);
    const phase = loco.phase * Math.PI * 2;
    const leanFwd = moveAmt * 0.22 + (loco.gaitName === 'gallop' ? 0.14 : 0);
    const bobY = Math.sin(phase) * 0.015 * moveAmt;

    saddleGroup.rotation.x = loco.s?.pitch?.x ? -loco.s.pitch.x * 0.35 : 0;
    refreshFbxWorldQ();

    applyCharSpaceDelta('Hips', 0, 0, 0);
    applyCharSpaceDelta('LeftUpLeg', -0.82, 0.0, 0.46);
    applyCharSpaceDelta('RightUpLeg', -0.82, 0.0, -0.46);
    applyCharSpaceDelta('LeftLeg', 0.16, 0.0, 0.06);
    applyCharSpaceDelta('RightLeg', 0.16, 0.0, -0.06);
    applyCharSpaceDelta('LeftFoot', -0.08, 0.0, 0.0);
    applyCharSpaceDelta('RightFoot', -0.08, 0.0, 0.0);

    const slashProg = slashTimer > 0 ? 1.0 - slashTimer / slashDuration : 0;
    const sDir = comboStep === 2 ? -1 : 1;
    const torsoTwist = slashTimer > 0 ? Math.sin(slashProg * Math.PI) * 0.38 * sDir : (swordDrawn ? -0.14 : 0);

    applyCharSpaceDelta('Spine', 0.14 + leanFwd + Math.sin(phase) * 0.035 * moveAmt, torsoTwist, -loco.steer * 0.08 * moveAmt);
    applyCharSpaceDelta('Spine1', 0.06, 0, 0);
    applyCharSpaceDelta('Neck', -0.08 - leanFwd * 0.50, -torsoTwist * 0.5, 0);
    applyCharSpaceDelta('Head', -0.06 - leanFwd * 0.25 + Math.cos(phase) * 0.02 * moveAmt, -loco.steer * 0.14 - torsoTwist * 0.3, 0);

    _handTargetL.set(swordDrawn ? 0.02 : 0.085, 0.21 + bobY, 0.36 + leanFwd * 0.14).applyMatrix4(saddleGroup.matrixWorld);
    _poleL.set(0.32, 0.08, 0.04).applyMatrix4(saddleGroup.matrixWorld);
    solveArmIK(bones.LeftArm, bones.LeftForeArm, bones.LeftHand, armLen.L1, armLen.L2, _handTargetL, _poleL);

    if (!swordDrawn) {
      _handTargetR.set(-0.085, 0.21 + bobY, 0.36 + leanFwd * 0.14).applyMatrix4(saddleGroup.matrixWorld);
      _poleR.set(-0.32, 0.08, 0.04).applyMatrix4(saddleGroup.matrixWorld);
    } else if (slashTimer > 0) {
      const s = Math.sin(slashProg * Math.PI);
      _handTargetR.set(-0.36 + s * 0.65 * (sDir > 0 ? 1 : -0.4), 0.36 - s * 0.22, 0.42 + s * 0.18).applyMatrix4(saddleGroup.matrixWorld);
      _poleR.set(-0.48, 0.32, 0.04).applyMatrix4(saddleGroup.matrixWorld);
    } else {
      // Heroic mounted katana guard swept back/out ready to strike while riding!
      _handTargetR.set(-0.34, 0.26 + bobY, 0.18 - moveAmt * 0.18).applyMatrix4(saddleGroup.matrixWorld);
      _poleR.set(-0.46, 0.16, -0.14).applyMatrix4(saddleGroup.matrixWorld);
    }
    solveArmIK(bones.RightArm, bones.RightForeArm, bones.RightHand, armLen.R1, armLen.R2, _handTargetR, _poleR);

    if (swordDrawn) {
      const s = slashTimer > 0 ? Math.sin(slashProg * Math.PI) : 0;
      syncSwordToRightHand(saddleGroup, -0.35 + s * 1.15, -0.58 - moveAmt * 0.75 + s * 1.85 * sDir, 0.35);
    }
    updateSlashVFX(dt, saddleGroup);

    if (horse.bones.head && bones.LeftHand && bones.RightHand) {
      const hMat = horse.bones.head.matrixWorld;
      _bitLW.copy(bitLeftLocal).applyMatrix4(hMat);
      _bitRW.copy(bitRightLocal).applyMatrix4(hMat);
      bones.LeftHand.getWorldPosition(_handLW);
      if (swordDrawn) _handRW.copy(_handLW);
      else bones.RightHand.getWorldPosition(_handRW);
      const sag = 0.09 - moveAmt * 0.05;
      updateReinStrand(reinLeft, _bitLW, _handLW, sag);
      updateReinStrand(reinRight, _bitRW, _handRW, sag);
      if (!swordDrawn) updateReinStrand(reinLoop, _handLW, _handRW, 0.02);
    }
  }

  function updateOnFoot(dt, moveSpeed, steer, elapsed) {
    const absSpd = Math.abs(moveSpeed);
    const moving = Math.min(1, absSpd / 2.2);
    const sprinting = Math.min(1, Math.max(0, (absSpd - 3.6) / 3.0));
    const strideFreq = absSpd > 0.15 ? (swordDrawn ? 5.6 : 4.8) + absSpd * 1.15 : 0;
    footPhase += dt * strideFreq;

    const combatCrouch = swordDrawn ? 0.10 + sprinting * 0.08 : 0;
    const swing = Math.sin(footPhase) * (swordDrawn ? (0.34 + sprinting * 0.30) : (0.42 + sprinting * 0.28)) * moving;
    const kneeL = Math.max(0, Math.sin(footPhase + 0.6)) * (0.50 + sprinting * 0.45) * moving + (swordDrawn ? 0.22 : 0);
    const kneeR = Math.max(0, Math.sin(footPhase + Math.PI + 0.6)) * (0.50 + sprinting * 0.45) * moving + (swordDrawn ? 0.18 : 0);
    const hipBob = (Math.abs(Math.sin(footPhase)) * (swordDrawn ? 0.026 : 0.045) + sprinting * 0.025) * moving - combatCrouch * 0.5;
    const breath = Math.sin(elapsed * (swordDrawn ? 2.6 : 2.0)) * 0.014;
    const slashProg = slashTimer > 0 ? 1.0 - slashTimer / slashDuration : 0;
    const sDir = comboStep === 2 ? -1 : 1;
    const spinTwist = comboStep === 3 ? Math.sin(slashProg * Math.PI) * 1.15 : 0;
    const torsoTwist = slashTimer > 0 ? (Math.sin(slashProg * Math.PI) * 0.52 * sDir + spinTwist) : (swordDrawn ? -0.34 * (1 - sprinting * 0.5) : 0);

    riderRoot.position.y = hipBob;
    refreshFbxWorldQ();

    // Grounded samurai martial stance when sword is drawn vs relaxed stance when sheathed
    applyCharSpaceDelta('Hips', 0, -swing * 0.06 + torsoTwist * 0.35, 0);
    applyCharSpaceDelta('LeftUpLeg', -swing - (swordDrawn ? 0.28 : 0), 0, swordDrawn ? 0.11 : 0.04);
    applyCharSpaceDelta('RightUpLeg', swing + (swordDrawn ? 0.20 : 0), 0, swordDrawn ? -0.11 : -0.04);
    applyCharSpaceDelta('LeftLeg', kneeL, 0, 0);
    applyCharSpaceDelta('RightLeg', kneeR, 0, 0);
    applyCharSpaceDelta('LeftFoot', -kneeL * 0.38 + swing * 0.14, swordDrawn ? 0.18 : 0, 0);
    applyCharSpaceDelta('RightFoot', -kneeR * 0.38 - swing * 0.14, swordDrawn ? -0.22 : 0, 0);

    const lean = moving * (0.08 + sprinting * 0.28) + breath + (swordDrawn ? 0.14 : 0);
    applyCharSpaceDelta('Spine', lean, swing * 0.12 + torsoTwist, -steer * 0.06 * moving);
    applyCharSpaceDelta('Spine1', lean * 0.32, 0, 0);
    applyCharSpaceDelta('Neck', -lean * 0.45, -torsoTwist * 0.55, 0);
    applyCharSpaceDelta('Head', -lean * 0.32 - breath * 0.5, -steer * 0.15 - torsoTwist * 0.35, 0);

    const armSwing = swing * 0.28;
    if (!swordDrawn) {
      _handTargetL.set(0.24, 0.88 + Math.abs(armSwing) * 0.18 + hipBob, 0.06 + armSwing + sprinting * 0.14).applyMatrix4(footGroup.matrixWorld);
      _handTargetR.set(-0.24, 0.88 + Math.abs(armSwing) * 0.18 + hipBob, 0.06 - armSwing + sprinting * 0.14).applyMatrix4(footGroup.matrixWorld);
      _poleL.set(0.32, 1.12 + hipBob, -0.22).applyMatrix4(footGroup.matrixWorld);
      _poleR.set(-0.32, 1.12 + hipBob, -0.22).applyMatrix4(footGroup.matrixWorld);
    } else if (slashTimer > 0) {
      const s = Math.sin(slashProg * Math.PI);
      if (comboStep === 1) {
        // Hit 1: Diagonal downward cleave (kesa-giri)
        _handTargetR.set(-0.28 + s * 0.68, 1.44 - s * 0.52 + hipBob, 0.36 + s * 0.24).applyMatrix4(footGroup.matrixWorld);
        _handTargetL.set(0.16 + s * 0.12, 1.18 - s * 0.16 + hipBob, 0.32).applyMatrix4(footGroup.matrixWorld);
      } else if (comboStep === 2) {
        // Hit 2: Rising diagonal upward cut (gyaku-kesa)
        _handTargetR.set(0.30 - s * 0.68, 0.94 + s * 0.54 + hipBob, 0.38 + s * 0.20).applyMatrix4(footGroup.matrixWorld);
        _handTargetL.set(0.22 - s * 0.08, 1.06 + s * 0.16 + hipBob, 0.26).applyMatrix4(footGroup.matrixWorld);
      } else {
        // Hit 3: Wide sweeping horizontal finisher (nagi)
        _handTargetR.set(-0.44 + s * 0.92, 1.16 + hipBob, 0.28 + s * 0.32).applyMatrix4(footGroup.matrixWorld);
        _handTargetL.set(0.26 + s * 0.10, 1.12 + hipBob, 0.20).applyMatrix4(footGroup.matrixWorld);
      }
      _poleR.set(-0.48, 1.24 + hipBob, -0.06).applyMatrix4(footGroup.matrixWorld);
      _poleL.set(0.40, 1.08 + hipBob, -0.10).applyMatrix4(footGroup.matrixWorld);
    } else if (sprinting > 0.35) {
      // Iconic samurai battojutsu sprint: blade swept LOW & BACK along right flank!
      _handTargetR.set(-0.28, 0.96 + hipBob, -0.14).applyMatrix4(footGroup.matrixWorld);
      _handTargetL.set(0.28, 1.04 + hipBob, 0.24).applyMatrix4(footGroup.matrixWorld);
      _poleR.set(-0.40, 1.18 + hipBob, -0.26).applyMatrix4(footGroup.matrixWorld);
      _poleL.set(0.42, 1.08 + hipBob, -0.12).applyMatrix4(footGroup.matrixWorld);
    } else {
      // Heroic Chudan combat guard stance (idle & sliding combat walk!)
      _handTargetR.set(-0.14, 1.16 + hipBob + breath, 0.36).applyMatrix4(footGroup.matrixWorld);
      _handTargetL.set(0.10, 1.10 + hipBob + breath, 0.28).applyMatrix4(footGroup.matrixWorld);
      _poleR.set(-0.38, 1.04 + hipBob, -0.10).applyMatrix4(footGroup.matrixWorld);
      _poleL.set(0.34, 1.02 + hipBob, -0.10).applyMatrix4(footGroup.matrixWorld);
    }
    solveArmIK(bones.LeftArm, bones.LeftForeArm, bones.LeftHand, armLen.L1, armLen.L2, _handTargetL, _poleL);
    solveArmIK(bones.RightArm, bones.RightForeArm, bones.RightHand, armLen.R1, armLen.R2, _handTargetR, _poleR);

    if (swordDrawn) {
      const s = slashTimer > 0 ? Math.sin(slashProg * Math.PI) : 0;
      if (slashTimer > 0) {
        if (comboStep === 1) syncSwordToRightHand(footGroup, -0.45 + s * 1.65, 0.35 - s * 1.85, 0.35);
        else if (comboStep === 2) syncSwordToRightHand(footGroup, 0.65 - s * 1.55, -0.65 + s * 1.85, -0.35);
        else syncSwordToRightHand(footGroup, 0.15, -1.2 + s * 2.9, 1.35);
      } else if (sprinting > 0.35) {
        // Blade trailing sleekly backward along right side during samurai sprint!
        syncSwordToRightHand(footGroup, 0.42, -2.55, -0.22);
      } else {
        // Balanced diagonal forward guard!
        syncSwordToRightHand(footGroup, -0.26, 0.28, 0.22);
      }
    }
    updateSlashVFX(dt, footGroup);

    if (tasselGroup) tasselGroup.rotation.x = 0.08 + Math.sin(elapsed * 3.1) * 0.08 + moving * 0.22;

    if (horse.bones.head) {
      const hMat = horse.bones.head.matrixWorld;
      _bitLW.copy(bitLeftLocal).applyMatrix4(hMat);
      _bitRW.copy(bitRightLocal).applyMatrix4(hMat);
      _handLW.set(0.08, 0.14, 0.18).applyMatrix4(saddleGroup.matrixWorld);
      _handRW.set(-0.08, 0.14, 0.18).applyMatrix4(saddleGroup.matrixWorld);
      updateReinStrand(reinLeft, _bitLW, _handLW, 0.22);
      updateReinStrand(reinRight, _bitRW, _handRW, 0.22);
    }
  }

  function update(dt, loco, footState) {
    if (isMounted) updateMounted(dt, loco);
    else updateOnFoot(dt, footState.speed, footState.steer, footState.elapsed);
  }

  horse.group.updateMatrixWorld(true);
  updateMounted(1 / 60, { speed: 0, phase: 0, steer: 0, gaitName: 'walk', s: null });

  return {
    group: saddleGroup,
    footGroup,
    fbx,
    bones,
    setMounted,
    isMounted: () => isMounted,
    setSwordDrawn,
    isSwordDrawn: () => swordDrawn,
    triggerSlash,
    getSlashLungeSpeed,
    update,
  };
}
