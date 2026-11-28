// 3D Farmer Hank character: primary GLB model with procedural silhouette fallback.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PALETTE } from './config.js';

// Farmer faces +Z toward camera natively; flip to Math.PI if an export faces -Z.
export const FARMER_Y_ROT = 0;

function makeMat(THREE, color, roughness = 0.9, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.05,
    flatShading: true,
    ...extra,
  });
}

function buildProceduralRig(THREE) {
  const root = new THREE.Group();
  root.scale.setScalar(1.15);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.9, 0);
  root.add(bodyPivot);

  const coatMat = makeMat(THREE, PALETTE.farmerCoat);
  const hatMat = makeMat(THREE, PALETTE.farmerHat);
  const skinMat = makeMat(THREE, PALETTE.farmerSkin);
  const woodMat = makeMat(THREE, PALETTE.woodDark);
  const steelMat = makeMat(THREE, PALETTE.cleaverSteel, 0.45);
  const eyeMat = new THREE.MeshBasicMaterial({ color: PALETTE.farmerEye });
  const netMat = new THREE.MeshBasicMaterial({
    color: PALETTE.farmerNet,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
  });

  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 1.15, 8), coatMat);
  coat.position.y = 0.22;
  bodyPivot.add(coat);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.45, 0.42), coatMat);
  chest.position.y = 0.62;
  bodyPivot.add(chest);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.02, -0.02);
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), skinMat);
  headGroup.add(head);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat);
    eye.position.set(side * 0.08, 0.02, -0.19);
    headGroup.add(eye);
  }

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.05, 10), hatMat);
  brim.position.set(0, 0.14, 0);
  headGroup.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.24, 9), hatMat);
  crown.position.set(0, 0.26, 0);
  headGroup.add(crown);

  // Right arm (cleaver)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.44, 0.74, 0);
  bodyPivot.add(rightArmPivot);

  const rightUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), coatMat);
  rightUpper.position.set(0, -0.18, 0);
  rightArmPivot.add(rightUpper);

  const rightForearm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), coatMat);
  rightForearm.position.set(0, -0.45, 0.14);
  rightForearm.rotation.x = -0.65;
  rightArmPivot.add(rightForearm);

  const cleaverGroup = new THREE.Group();
  cleaverGroup.position.set(0, -0.58, 0.32);
  cleaverGroup.rotation.x = -0.4;
  const cleaverHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), woodMat);
  cleaverHandle.rotation.x = Math.PI * 0.5;
  const cleaverBlade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.34), steelMat);
  cleaverBlade.position.set(0, 0.05, 0.22);
  cleaverGroup.add(cleaverHandle, cleaverBlade);
  rightArmPivot.add(cleaverGroup);

  // Left arm (catching net)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.44, 0.74, 0);
  bodyPivot.add(leftArmPivot);

  const leftUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), coatMat);
  leftUpper.position.set(0, -0.18, 0);
  leftArmPivot.add(leftUpper);

  const leftForearm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), coatMat);
  leftForearm.position.set(0, -0.45, 0.16);
  leftForearm.rotation.x = -0.75;
  leftArmPivot.add(leftForearm);

  const netGroup = new THREE.Group();
  netGroup.position.set(0, -0.55, 0.34);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6), woodMat);
  stick.rotation.x = Math.PI * 0.5;
  stick.position.z = 0.42;
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 12), woodMat);
  hoop.position.z = 1.1;
  const netDisc = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.45, 10, 1, true), netMat);
  netDisc.rotation.x = Math.PI * 0.5;
  netDisc.position.z = 1.28;
  netGroup.add(stick, hoop, netDisc);
  leftArmPivot.add(netGroup);

  function buildLeg(side) {
    const lPivot = new THREE.Group();
    lPivot.position.set(side * 0.18, 0.85, 0);
    const legBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.85, 0.22), coatMat);
    legBox.position.y = -0.42;
    lPivot.add(legBox);
    root.add(lPivot);
    return lPivot;
  }

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  const shadowMeshes = [];
  root.traverse((obj) => {
    if (obj.isMesh && obj !== netDisc && obj.material !== eyeMat) {
      obj.castShadow = true;
      obj.receiveShadow = false;
      shadowMeshes.push(obj);
    }
  });

  return {
    type: 'procedural',
    root,
    animRoot: root,
    bodyPivot,
    head: headGroup,
    armLeft: leftArmPivot,
    armRight: rightArmPivot,
    leftLeg,
    rightLeg,
    shadowMeshes,
  };
}

function buildGlbRig(THREE, gltfScene) {
  const wrapper = new THREE.Group();
  const animRoot = new THREE.Group();
  wrapper.add(animRoot);
  animRoot.add(gltfScene);

  // Bind exact verified node names first, keeping substring fallback
  let body = gltfScene.getObjectByName('Body_Torso_And_Legs') || null;
  let head = gltfScene.getObjectByName('Head') || null;
  let hat = gltfScene.getObjectByName('Hat') || null;
  let armLeft = gltfScene.getObjectByName('Arm_Left') || null;
  let armRight = gltfScene.getObjectByName('Arm_Right') || null;

  gltfScene.traverse((node) => {
    const name = (node.name || '').toLowerCase();
    if (!name) return;
    if (!body && (name.includes('body') || name.includes('torso'))) body = node;
    else if (!head && name.includes('head')) head = node;
    else if (!hat && name.includes('hat')) hat = node;
    else if (!armLeft && name.includes('arm') && (name.includes('left') || name.includes('_l'))) armLeft = node;
    else if (!armRight && name.includes('arm') && (name.includes('right') || name.includes('_r'))) armRight = node;
  });

  // Normalise height ~1.95 units, feet at y=0, centered XZ
  gltfScene.position.set(0, 0, 0);
  gltfScene.rotation.set(0, 0, 0);
  gltfScene.scale.set(1, 1, 1);
  wrapper.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(gltfScene);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.001 ? 1.95 / size.y : 1;
  gltfScene.scale.multiplyScalar(scale);
  wrapper.updateMatrixWorld(true);

  const normBox = new THREE.Box3().setFromObject(gltfScene);
  const normCenter = new THREE.Vector3();
  normBox.getCenter(normCenter);
  gltfScene.position.set(-normCenter.x, -normBox.min.y, -normCenter.z);
  wrapper.updateMatrixWorld(true);

  const shadowMeshes = [];
  gltfScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = false;
      shadowMeshes.push(obj);
    }
  });

  for (const n of [animRoot, body, head, hat, armLeft, armRight].filter(Boolean)) {
    n.userData.baseRot = n.rotation.clone();
    n.userData.basePos = n.position.clone();
  }

  return {
    type: 'glb',
    root: wrapper,
    animRoot,
    bodyPivot: body || animRoot,
    head,
    hat,
    armLeft,
    armRight,
    leftLeg: null,
    rightLeg: null,
    shadowMeshes,
  };
}

export function buildFarmer(THREE) {
  const group = new THREE.Group();
  let rig = null;
  let poseMode = 'run'; // 'run' | 'peek' | 'hidden'
  let shadowActive = true;

  function applyShadowFlag() {
    if (!rig) return;
    for (const m of rig.shadowMeshes) {
      m.castShadow = shadowActive;
    }
  }

  const loader = new GLTFLoader();
  const ready = new Promise((resolve) => {
    loader.load(
      'assets/models/farmer.glb',
      (gltf) => {
        if (gltf?.scene) {
          rig = buildGlbRig(THREE, gltf.scene);
          rig.root.rotation.y = FARMER_Y_ROT;
          group.add(rig.root);
          applyShadowFlag();
          resolve(rig);
          return;
        }
        rig = buildProceduralRig(THREE);
        rig.root.rotation.y = FARMER_Y_ROT;
        group.add(rig.root);
        applyShadowFlag();
        resolve(rig);
      },
      undefined,
      () => {
        rig = buildProceduralRig(THREE);
        rig.root.rotation.y = FARMER_Y_ROT;
        group.add(rig.root);
        applyShadowFlag();
        resolve(rig);
      },
    );
  });

  function setShadowActive(active) {
    shadowActive = Boolean(active);
    applyShadowFlag();
  }

  function setPoseMode(mode) {
    poseMode = mode;
    if (mode === 'hidden') {
      group.visible = false;
    }
  }

  function setPose(state = {}) {
    if (!rig) return;
    if (poseMode === 'hidden') {
      group.visible = false;
      return;
    }

    const {
      runPhase = 0,
      gap = 15,
      elapsed = 0,
      idle = false,
      raiseNet = false,
      raiseCleaver = false,
    } = state;

    const animRoot = rig.animRoot;
    const baseRootPos = animRoot.userData.basePos || { x: 0, y: 0, z: 0 };
    const baseRootRot = animRoot.userData.baseRot || { x: 0, y: 0, z: 0 };

    if (poseMode === 'peek') {
      // Title screen peek at frame right: body mostly still, lean in/out, face angled toward turkey
      const lean = Math.sin(elapsed * 0.9) * 0.5 + 0.5; // 0..1
      const bob = Math.abs(Math.sin(elapsed * 1.4)) * 0.02;

      rig.root.rotation.y = FARMER_Y_ROT - 0.3;
      animRoot.position.y = baseRootPos.y + bob;
      animRoot.rotation.x = baseRootRot.x + 0.04;
      animRoot.rotation.z = baseRootRot.z + lean * 0.06;

      if (rig.head) {
        const b = rig.head.userData.baseRot || { x: 0, y: 0, z: 0 };
        rig.head.rotation.x = b.x + Math.sin(elapsed * 1.4) * 0.03;
        rig.head.rotation.y = b.y - 0.12;
        rig.head.rotation.z = b.z + lean * 0.04;
      }
      if (rig.armLeft) {
        const b = rig.armLeft.userData.baseRot || { x: 0, y: 0, z: 0 };
        rig.armLeft.rotation.x = b.x - 0.52 + Math.sin(elapsed * 2.1) * 0.06;
        rig.armLeft.rotation.z = b.z;
      }
      if (rig.armRight) {
        const b = rig.armRight.userData.baseRot || { x: 0, y: 0, z: 0 };
        rig.armRight.rotation.x = b.x - 0.12;
        rig.armRight.rotation.z = b.z;
      }
      return;
    }

    // Standard run / end-scene pose
    rig.root.rotation.y = FARMER_Y_ROT;
    animRoot.rotation.z = baseRootRot.z;

    const runFactor = idle ? 0.25 : 1.0;
    const bob = Math.abs(Math.sin(runPhase)) * (idle ? 0.025 : 0.06);
    animRoot.position.y = baseRootPos.y + bob;

    // Farmer faces +Z toward camera: positive rotX tips his top forward toward +Z/camera (0.04 -> 0.20)
    const closeness = Math.max(0, Math.min(1, 1 - gap / 14));
    const leanForward = idle ? 0.04 : 0.04 + closeness * 0.16;
    animRoot.rotation.x = baseRootRot.x + leanForward;

    if (rig.head) {
      const b = rig.head.userData.baseRot || { x: 0, y: 0, z: 0 };
      rig.head.rotation.z = b.z + Math.sin(runPhase) * 0.05 * runFactor;
      rig.head.rotation.x = b.x + Math.sin(runPhase * 2) * 0.04 * runFactor;
      rig.head.rotation.y = b.y;
    }

    const swing = Math.sin(runPhase) * 0.55 * runFactor;
    if (rig.armLeft) {
      const b = rig.armLeft.userData.baseRot || { x: 0, y: 0, z: 0 };
      if (raiseNet) {
        // Won clearing: net arm raised and waving
        rig.armLeft.rotation.x = b.x - 0.95 + Math.sin(elapsed * 5.0) * 0.22;
        rig.armLeft.rotation.z = b.z + 0.12;
      } else if (gap < 5 && !idle) {
        // Looming close: raise catching net forward (negative rotX lifts +Z net arm up/forward)
        rig.armLeft.rotation.x = b.x - 0.9 + Math.sin(elapsed * 7) * 0.25;
        rig.armLeft.rotation.z = b.z + Math.cos(elapsed * 7) * 0.08;
      } else {
        rig.armLeft.rotation.x = b.x + swing;
        rig.armLeft.rotation.z = b.z;
      }
    }

    if (rig.armRight) {
      const b = rig.armRight.userData.baseRot || { x: 0, y: 0, z: 0 };
      if (raiseCleaver) {
        // Lost pot scene: cleaver arm raised menacingly
        rig.armRight.rotation.x = b.x - 1.05 + Math.sin(elapsed * 3.8) * 0.18;
        rig.armRight.rotation.z = b.z - 0.12;
      } else if (gap < 5 && !idle) {
        // Cleaver pumps +/-0.4 when close
        rig.armRight.rotation.x = b.x - 0.25 + Math.sin(elapsed * 7 + Math.PI) * 0.4;
        rig.armRight.rotation.z = b.z;
      } else {
        rig.armRight.rotation.x = b.x - swing;
        rig.armRight.rotation.z = b.z;
      }
    }

    if (rig.leftLeg && rig.rightLeg) {
      const legStride = Math.sin(runPhase) * 0.72 * runFactor;
      rig.leftLeg.rotation.x = legStride;
      rig.rightLeg.rotation.x = -legStride;
    }
  }

  return {
    group,
    ready,
    get rig() {
      return rig;
    },
    setPose,
    setPoseMode,
    setShadowActive,
  };
}
