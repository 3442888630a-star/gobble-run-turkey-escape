// 3D Turkey character builder with primary GLB model and procedural low-poly fallback
// sharing one unified procedural animation driver.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PALETTE } from './config.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function makeMat(THREE, color, roughness = 0.88) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.04,
    flatShading: true,
  });
}

function configureMeshes(root, receiveShadow = false) {
  const materials = [];
  const seenMats = new Set();
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = receiveShadow;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !seenMats.has(m)) {
          seenMats.add(m);
          materials.push(m);
        }
      }
    }
  });
  return materials;
}

function buildProceduralRig(THREE) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.52, 0);
  root.add(bodyPivot);

  const mats = {
    body: makeMat(THREE, PALETTE.turkeyBody),
    belly: makeMat(THREE, PALETTE.turkeyBelly),
    wing: makeMat(THREE, PALETTE.turkeyWing),
    wingTip: makeMat(THREE, PALETTE.tailAmber),
    head: makeMat(THREE, PALETTE.turkeyHead),
    beak: makeMat(THREE, PALETTE.turkeyBeak, 0.65),
    wattle: makeMat(THREE, PALETTE.turkeyWattle, 0.7),
    legs: makeMat(THREE, PALETTE.turkeyLegs, 0.75),
    eyeWhite: makeMat(THREE, 0xffffff, 0.4),
    eyeDark: makeMat(THREE, 0x111111, 0.3),
    tailRust: makeMat(THREE, PALETTE.tailRust),
    tailAmber: makeMat(THREE, PALETTE.tailAmber),
    tailTeal: makeMat(THREE, PALETTE.tailTeal),
    tailCream: makeMat(THREE, PALETTE.tailCream),
  };

  const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), mats.body);
  bodyMesh.scale.set(1.0, 0.88, 1.15);
  bodyPivot.add(bodyMesh);

  const bellyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 7), mats.belly);
  bellyMesh.position.set(0, -0.05, -0.14);
  bellyMesh.scale.set(0.9, 0.85, 0.9);
  bodyPivot.add(bellyMesh);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.06, 0.32);
  bodyPivot.add(tailPivot);

  const feathers = [];
  const featherCount = 9;
  for (let i = 0; i < featherCount; i++) {
    const t = i / (featherCount - 1);
    const baseAngle = (t - 0.5) * ((100 * Math.PI) / 180);
    const lengthScale = 1.0 - Math.abs(t - 0.5) * 0.28;

    const fPivot = new THREE.Group();
    fPivot.rotation.z = -baseAngle;
    fPivot.rotation.x = 0.22;

    const seg1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.28 * lengthScale, 0.035),
      i % 2 === 0 ? mats.tailRust : mats.tailAmber,
    );
    seg1.position.y = 0.16 * lengthScale;
    fPivot.add(seg1);

    const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.13 * lengthScale, 0.038), mats.tailTeal);
    seg2.position.y = 0.35 * lengthScale;
    fPivot.add(seg2);

    const seg3 = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.09 * lengthScale, 0.035), mats.tailCream);
    seg3.position.y = 0.45 * lengthScale;
    fPivot.add(seg3);

    tailPivot.add(fPivot);
    feathers.push({ pivot: fPivot, baseAngle, idx: i });
  }

  function buildWing(side) {
    const wPivot = new THREE.Group();
    wPivot.position.set(side * 0.34, 0.02, 0.02);

    for (let s = 0; s < 3; s++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.24 - s * 0.03, 0.055, 0.26 - s * 0.04),
        s === 2 ? mats.wingTip : mats.wing,
      );
      box.position.set(side * (0.12 + s * 0.05), -0.04 - s * 0.025, 0.06 + s * 0.07);
      box.rotation.y = side * -0.25;
      box.rotation.z = side * -0.18;
      wPivot.add(box);
    }

    bodyPivot.add(wPivot);
    return wPivot;
  }

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.18, -0.28);
  bodyPivot.add(headPivot);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 0.28, 7), mats.body);
  neckMesh.position.set(0, 0.1, -0.02);
  neckMesh.rotation.x = -0.22;
  headPivot.add(neckMesh);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 9, 8), mats.head);
  headMesh.position.set(0, 0.26, -0.06);
  headPivot.add(headMesh);

  const beakMesh = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 6), mats.beak);
  beakMesh.rotation.x = -Math.PI * 0.5;
  beakMesh.position.set(0, 0.24, -0.22);
  headPivot.add(beakMesh);

  const wattleMesh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), mats.wattle);
  wattleMesh.scale.set(0.85, 1.5, 0.85);
  wattleMesh.position.set(0.02, 0.15, -0.16);
  headPivot.add(wattleMesh);

  const eyes = [];
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.11, 0.29, -0.12);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), mats.eyeWhite);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), mats.eyeDark);
    pupil.position.set(side * 0.014, 0, -0.025);
    eyeGroup.add(white, pupil);
    headPivot.add(eyeGroup);
    eyes.push(eyeGroup);
  }

  function buildLeg(side) {
    const lPivot = new THREE.Group();
    lPivot.position.set(side * 0.16, 0.34, 0);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.3, 6), mats.legs);
    shin.position.set(0, -0.16, 0);
    lPivot.add(shin);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.18), mats.legs);
    foot.position.set(0, -0.32, -0.04);
    lPivot.add(foot);

    root.add(lPivot);
    return lPivot;
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  configureMeshes(root, false);

  return {
    type: 'procedural',
    root,
    bodyPivot,
    tailPivot,
    feathers,
    leftWing,
    rightWing,
    headPivot,
    eyes,
    leftLeg,
    rightLeg,
    legForwardSign: 1,
    allMaterials: Object.values(mats),
  };
}

function buildGlbRig(THREE, gltfScene) {
  const wrapper = new THREE.Group();
  const squashRoot = new THREE.Group();
  wrapper.add(squashRoot);
  squashRoot.add(gltfScene);

  // Bind exact verified node names first, keeping substring fallback for safety
  let body = gltfScene.getObjectByName('Body') || null;
  let head = gltfScene.getObjectByName('Head') || null;
  let tail = gltfScene.getObjectByName('Tail') || null;
  let leftWing = gltfScene.getObjectByName('Wing_L') || null;
  let rightWing = gltfScene.getObjectByName('Wing_R') || null;
  let leftLeg = gltfScene.getObjectByName('Leg_L') || null;
  let rightLeg = gltfScene.getObjectByName('Leg_R') || null;
  let neck = gltfScene.getObjectByName('Head_Neck') || null;

  const wings = [];
  const legs = [];

  gltfScene.traverse((node) => {
    const name = (node.name || '').toLowerCase();
    if (!name) return;

    if (name.includes('wing')) {
      if (name.includes('left') || name.includes('_l') || name.includes('.l') || name.includes(' l')) {
        if (!leftWing) leftWing = node;
      } else if (name.includes('right') || name.includes('_r') || name.includes('.r') || name.includes(' r')) {
        if (!rightWing) rightWing = node;
      } else {
        wings.push(node);
      }
    } else if (name.includes('tail') || name.includes('fan') || name.includes('feather')) {
      if (!tail) tail = node;
    } else if (name.includes('head')) {
      if (!head) head = node;
    } else if (name.includes('neck')) {
      if (!neck) neck = node;
    } else if (name.includes('leg') || name.includes('foot')) {
      if (name.includes('left') || name.includes('_l') || name.includes('.l') || name.includes(' l')) {
        if (!leftLeg) leftLeg = node;
      } else if (name.includes('right') || name.includes('_r') || name.includes('.r') || name.includes(' r')) {
        if (!rightLeg) rightLeg = node;
      } else {
        legs.push(node);
      }
    } else if (name.includes('body') || name.includes('torso')) {
      if (!body) body = node;
    }
  });

  // Re-bake Head_Neck geometry from model space into Head-local space when it ships
  // with an identity local transform under an offset Head parent (prevents floating neck).
  if (head && neck?.geometry && neck.position.length() < 1e-3 && head.position.length() > 1) {
    if (!neck.geometry.boundingBox) neck.geometry.computeBoundingBox();
    const neckCenter = new THREE.Vector3();
    neck.geometry.boundingBox.getCenter(neckCenter);
    if (neckCenter.length() > 1) {
      const fixedGeo = neck.geometry.clone();
      fixedGeo.translate(-head.position.x, -head.position.y, -head.position.z);
      neck.geometry = fixedGeo;
    }
  }

  // Auto-orient: compute world positions of Head and Tail, project (Head - Tail) onto XZ,
  // and rotate gltfScene around Y so forward points to -Z (away from camera, tail fan facing camera).
  gltfScene.position.set(0, 0, 0);
  gltfScene.rotation.set(0, 0, 0);
  gltfScene.scale.set(1, 1, 1);
  wrapper.updateMatrixWorld(true);

  let legForwardSign = 1;
  const headNode = head || neck;
  if (headNode && tail) {
    const headPos = new THREE.Vector3();
    const tailPos = new THREE.Vector3();
    headNode.getWorldPosition(headPos);
    tail.getWorldPosition(tailPos);
    const forward = headPos.sub(tailPos);
    forward.y = 0;
    if (forward.lengthSq() > 1e-6) {
      forward.normalize();
      // Native forward dot -Z determines whether local +rotX swings legs forward (+1) or backward (-1)
      legForwardSign = forward.z <= 0 ? 1 : -1;
      const yaw = Math.atan2(forward.x, -forward.z);
      gltfScene.rotation.y = yaw;
    }
  } else {
    gltfScene.rotation.y = Math.PI;
    legForwardSign = -1;
  }
  wrapper.updateMatrixWorld(true);

  if ((!leftWing || !rightWing) && wings.length >= 2) {
    const sorted = wings.slice().sort((a, b) => {
      const va = new THREE.Vector3();
      const vb = new THREE.Vector3();
      a.getWorldPosition(va);
      b.getWorldPosition(vb);
      return va.x - vb.x;
    });
    leftWing = leftWing || sorted[0];
    rightWing = rightWing || sorted[sorted.length - 1];
  }
  if ((!leftLeg || !rightLeg) && legs.length >= 2) {
    const sorted = legs.slice().sort((a, b) => {
      const va = new THREE.Vector3();
      const vb = new THREE.Vector3();
      a.getWorldPosition(va);
      b.getWorldPosition(vb);
      return va.x - vb.x;
    });
    leftLeg = leftLeg || sorted[0];
    rightLeg = rightLeg || sorted[sorted.length - 1];
  }

  // Normalise bounding-box height to 0.82 units, feet at y=0, centered on XZ.
  // True model height is ~3.76 units after the Head_Neck re-bake; 0.82 is the
  // effective on-screen height all camera framing was tuned against (the old
  // 1.45 target was calibrated against the inflated 6.66-unit box that included
  // the floating neck).
  const box = new THREE.Box3().setFromObject(gltfScene);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.001 ? 0.82 / size.y : 1;
  gltfScene.scale.multiplyScalar(scale);
  wrapper.updateMatrixWorld(true);

  const normBox = new THREE.Box3().setFromObject(gltfScene);
  const normCenter = new THREE.Vector3();
  normBox.getCenter(normCenter);
  gltfScene.position.set(-normCenter.x, -normBox.min.y, -normCenter.z);
  wrapper.updateMatrixWorld(true);

  const allMaterials = configureMeshes(gltfScene, false);

  const tracked = [squashRoot, body, tail, headNode, leftWing, rightWing, leftLeg, rightLeg].filter(Boolean);
  for (const n of tracked) {
    n.userData.baseRot = n.rotation.clone();
    n.userData.basePos = n.position.clone();
    n.userData.baseScale = n.scale.clone();
  }

  return {
    type: 'glb',
    root: wrapper,
    bodyPivot: squashRoot,
    tailPivot: tail,
    feathers: [],
    leftWing,
    rightWing,
    headPivot: headNode,
    eyes: [],
    leftLeg,
    rightLeg,
    legForwardSign,
    allMaterials,
  };
}

export function buildTurkey(THREE) {
  const group = new THREE.Group();
  let rig = null;
  let rigJustAttached = false;

  const loader = new GLTFLoader();
  const ready = new Promise((resolve) => {
    loader.load(
      'assets/models/turkey.glb',
      (gltf) => {
        if (gltf?.scene) {
          rig = buildGlbRig(THREE, gltf.scene);
          rigJustAttached = true;
          group.add(rig.root);
          resolve(rig);
          return;
        }
        rig = buildProceduralRig(THREE);
        rigJustAttached = true;
        group.add(rig.root);
        resolve(rig);
      },
      undefined,
      () => {
        rig = buildProceduralRig(THREE);
        rigJustAttached = true;
        group.add(rig.root);
        resolve(rig);
      },
    );
  });

  // Smoothed pose state
  const anim = {
    wingAngle: 0.15,
    leftLegX: 0,
    rightLegX: 0,
    bodyRotX: 0,
    bodyScaleY: 1,
    bodyScaleXZ: 1,
    headRotX: 0,
    headRotY: 0,
    headYOffset: 0,
    tailSpread: 1,
    tailRotY: 0,
    tailSwayVel: 0,
    tailScale: 1,
  };

  function setPose(state, dt = 1 / 60) {
    if (!rig) return;

    const {
      grounded = true,
      vy = 0,
      laneVel = 0,
      tilt = 0,
      runPhase = 0,
      wingPhase = 0,
      danger = false,
      ducking = false,
      elapsed = 0,
      landTimer = 0,
      hitFlash = 0,
      invulnTimer = 0,
    } = state;

    const mode = state.mode || (state.idle ? 'idle' : state.celebrate ? 'celebrate' : state.caught ? 'caught' : 'run');
    const snap = rigJustAttached || dt <= 0;
    rigJustAttached = false;
    const blend = snap ? 1 : Math.min(1, dt * 16);

    // Whole-body roll & facing into lane change
    group.rotation.z = mode === 'run' ? tilt : 0;
    if (mode === 'run') {
      group.rotation.y = snap ? -laneVel * 0.02 : lerp(group.rotation.y, -laneVel * 0.02, blend);
    }

    let targetWing = 0.15 + Math.sin(wingPhase) * 0.3;
    let targetLegL = Math.sin(runPhase) * 0.75;
    let targetLegR = -Math.sin(runPhase) * 0.75;
    let targetBodyRotX = 0;
    let targetScaleY = 1;
    let targetScaleXZ = 1;
    let targetHeadRotX = Math.sin(runPhase * 2) * 0.04;
    let targetHeadRotY = 0;
    let targetHeadYOffset = 0;
    let targetTailSpread = 1 + Math.sin(runPhase * 2) * 0.04;
    let targetTailRotY = Math.sin(runPhase * 2) * 0.06 + laneVel * -0.012;
    let targetTailScale = 1 + Math.sin(runPhase * 2) * 0.02;
    let bobY = grounded ? Math.abs(Math.sin(runPhase)) * 0.05 : 0;

    if (mode === 'idle') {
      // Title screen idle: gentle 1.6 Hz breathing bob, head look-around, wing stretch every ~4.5s
      const breath = Math.sin(elapsed * 1.6 * Math.PI * 2);
      bobY = breath * 0.02;
      targetScaleY = 1 + breath * 0.02;
      targetScaleXZ = 1 - breath * 0.01;
      targetLegL = 0;
      targetLegR = 0;
      targetHeadRotX = breath * 0.03;
      targetHeadRotY = Math.sin(elapsed * 0.35) * 0.4;
      targetTailRotY = Math.sin(elapsed * 1.3) * 0.06;
      targetTailScale = 1 + breath * 0.02;
      targetTailSpread = 1 + breath * 0.03;

      const stretchCycle = elapsed % 4.5;
      const stretch = stretchCycle < 0.9 ? Math.sin((stretchCycle / 0.9) * Math.PI) : 0;
      targetWing = lerp(0.15, 0.9, stretch);
    } else if (mode === 'celebrate') {
      // Won clearing: repeated small hops at 3 Hz * 0.12 + happy flapping + spread tail sway
      const hopY = Math.abs(Math.sin(elapsed * 3 * Math.PI)) * 0.12;
      group.position.y += hopY;
      bobY = 0;
      targetWing = 0.55 + Math.sin(wingPhase * 1.4) * 0.6;
      targetLegL = -0.2 * rig.legForwardSign * Math.abs(Math.sin(elapsed * 3 * Math.PI));
      targetLegR = -0.2 * rig.legForwardSign * Math.abs(Math.sin(elapsed * 3 * Math.PI));
      targetHeadRotX = -0.08 + Math.sin(elapsed * 6) * 0.05;
      targetHeadRotY = Math.sin(elapsed * 2.4) * 0.25;
      targetTailRotY = Math.sin(elapsed * 4.5) * 0.14;
      targetTailScale = 1.06 + Math.sin(elapsed * 4) * 0.02;
      targetTailSpread = 1.15;
    } else if (mode === 'caught') {
      // Lost stew pot: head droop, wings limp outward-down, slow sad tail sway, no leg motion
      bobY = Math.sin(elapsed * 1.2) * 0.01;
      targetHeadRotX = 0.45;
      targetHeadRotY = Math.sin(elapsed * 1.1) * 0.06;
      targetWing = -0.25;
      targetLegL = 0;
      targetLegR = 0;
      targetTailRotY = Math.sin(elapsed * 1.0) * 0.035;
      targetTailScale = 1 + Math.sin(elapsed * 1.2) * 0.015;
      targetTailSpread = 0.85;
    } else {
      // Gameplay run/jump/glide/duck/land/danger
      if (!grounded) {
        if (vy > 2) {
          targetWing = 1.1 + Math.sin(wingPhase) * 0.5;
          targetLegL = -0.6 * rig.legForwardSign;
          targetLegR = -0.6 * rig.legForwardSign;
          targetBodyRotX = -0.14;
        } else {
          targetWing = 0.85 + Math.sin(wingPhase * 0.6) * 0.12;
          targetLegL = 0.35 * rig.legForwardSign;
          targetLegR = 0.25 * rig.legForwardSign;
          targetBodyRotX = 0.1;
        }
      } else if (ducking) {
        targetBodyRotX = 0.5;
        targetScaleY = 0.62;
        targetScaleXZ = 1.12;
        targetTailSpread = 0.45;
        targetTailScale = 0.88;
        targetHeadYOffset = -0.16;
        targetWing = 0.25 + Math.sin(wingPhase) * 0.14;
        bobY *= 0.4;
      } else if (landTimer > 0) {
        const f = landTimer / 0.18;
        targetScaleY = lerp(1.0, 0.82, f);
        targetScaleXZ = lerp(1.0, 1.1, f);
        targetWing = lerp(targetWing, 1.05, f);
      }

      if (danger && !ducking) {
        const lookSide = Math.floor(elapsed / 0.5) % 2 === 0 ? 1 : -1;
        targetHeadRotY = lookSide * 0.55;
      }
    }

    anim.wingAngle = lerp(anim.wingAngle, targetWing, blend);
    anim.leftLegX = lerp(anim.leftLegX, targetLegL, blend);
    anim.rightLegX = lerp(anim.rightLegX, targetLegR, blend);
    anim.bodyRotX = lerp(anim.bodyRotX, targetBodyRotX, blend);
    anim.bodyScaleY = lerp(anim.bodyScaleY, targetScaleY, blend);
    anim.bodyScaleXZ = lerp(anim.bodyScaleXZ, targetScaleXZ, blend);
    anim.headRotX = lerp(anim.headRotX, targetHeadRotX, blend);
    anim.headRotY = lerp(anim.headRotY, targetHeadRotY, blend * 0.85);
    anim.headYOffset = lerp(anim.headYOffset, targetHeadYOffset, blend);
    anim.tailSpread = lerp(anim.tailSpread, targetTailSpread, blend);
    anim.tailScale = lerp(anim.tailScale, targetTailScale, blend);

    // Spring-lagged tail sway from laneVel and runPhase
    if (snap) {
      anim.tailRotY = targetTailRotY;
      anim.tailSwayVel = 0;
    } else {
      const spring = 95;
      const damp = 10;
      anim.tailSwayVel += (targetTailRotY - anim.tailRotY) * spring * dt;
      anim.tailSwayVel *= Math.exp(-damp * dt);
      anim.tailRotY += anim.tailSwayVel * dt;
    }

    const blinkHide =
      mode === 'run' && invulnTimer > 0 && Math.floor(invulnTimer * 18) % 2 === 1 && hitFlash <= 0;
    group.visible = !blinkHide;

    const flashMix = mode === 'run' && hitFlash > 0 ? 0.65 : 0;
    for (const m of rig.allMaterials) {
      if (m.emissive) {
        m.emissive.setHex(flashMix > 0 ? 0xff3b2b : 0x000000);
        m.emissiveIntensity = flashMix;
      }
    }

    if (rig.type === 'procedural') {
      rig.bodyPivot.position.y = 0.52 * anim.bodyScaleY + bobY;
      rig.bodyPivot.rotation.x = anim.bodyRotX;
      rig.bodyPivot.scale.set(anim.bodyScaleXZ, anim.bodyScaleY, anim.bodyScaleXZ);

      rig.leftWing.rotation.z = -anim.wingAngle;
      rig.rightWing.rotation.z = anim.wingAngle;

      rig.leftLeg.rotation.x = anim.leftLegX;
      rig.rightLeg.rotation.x = anim.rightLegX;
      rig.leftLeg.scale.y = ducking ? 0.65 : 1;
      rig.rightLeg.scale.y = ducking ? 0.65 : 1;

      rig.headPivot.rotation.x = anim.headRotX;
      rig.headPivot.rotation.y = anim.headRotY;
      rig.headPivot.position.y = 0.18 + anim.headYOffset;
      const eyeScale = danger ? 1.2 : 1.0;
      for (const eye of rig.eyes) {
        eye.scale.setScalar(eyeScale);
      }

      rig.tailPivot.rotation.y = anim.tailRotY;
      rig.tailPivot.rotation.z = -tilt * 0.5;
      for (const f of rig.feathers) {
        f.pivot.rotation.z = -f.baseAngle * anim.tailSpread;
        f.pivot.rotation.y = Math.sin(runPhase * 2 - f.idx * 0.45) * 0.08;
      }
    } else {
      const bp = rig.bodyPivot;
      if (bp?.userData.basePos) {
        bp.position.y = bp.userData.basePos.y + bobY;
        bp.rotation.x = bp.userData.baseRot.x + (mode === 'run' ? anim.bodyRotX * 0.35 : 0);
        bp.scale.set(
          bp.userData.baseScale.x * anim.bodyScaleXZ,
          bp.userData.baseScale.y * anim.bodyScaleY,
          bp.userData.baseScale.z * anim.bodyScaleXZ,
        );
      }
      if (rig.leftWing?.userData.baseRot) {
        rig.leftWing.rotation.z = rig.leftWing.userData.baseRot.z - anim.wingAngle;
      }
      if (rig.rightWing?.userData.baseRot) {
        rig.rightWing.rotation.z = rig.rightWing.userData.baseRot.z + anim.wingAngle;
      }
      if (rig.leftLeg?.userData.baseRot) {
        rig.leftLeg.rotation.x = rig.leftLeg.userData.baseRot.x + anim.leftLegX;
      }
      if (rig.rightLeg?.userData.baseRot) {
        rig.rightLeg.rotation.x = rig.rightLeg.userData.baseRot.x + anim.rightLegX;
      }
      if (rig.headPivot?.userData.baseRot) {
        rig.headPivot.rotation.x = rig.headPivot.userData.baseRot.x + anim.headRotX;
        rig.headPivot.rotation.y = rig.headPivot.userData.baseRot.y + anim.headRotY;
      }
      if (rig.tailPivot?.userData.baseRot) {
        rig.tailPivot.rotation.y = rig.tailPivot.userData.baseRot.y + anim.tailRotY;
        rig.tailPivot.rotation.z = rig.tailPivot.userData.baseRot.z - (mode === 'run' ? tilt * 0.5 : 0);
        rig.tailPivot.scale.setScalar(rig.tailPivot.userData.baseScale.x * anim.tailScale);
      }
    }
  }

  return {
    group,
    ready,
    get rig() {
      return rig;
    },
    setPose,
  };
}
