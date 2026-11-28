// Three.js scene setup: level-themed worlds (Farm, Market Town, Forest Edge), lighting/fog lerp,
// scrolling tracks, recycled distance-driven props, knife drops, fireflies, finish arch, and endings.
import * as THREE from 'three';
import {
  BASE_SPEED,
  GOAL_DISTANCE,
  LANE_POSITIONS,
  LEVELS,
  LEVEL_THEMES,
  MAX_SPEED,
  PALETTE,
  TRACK_WIDTH,
  Z_DESPAWN,
  Z_SPAWN,
} from './config.js';
import { buildFarmer } from './farmer.js';
import { buildTurkey } from './turkey.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function createSkyCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function drawSkyGradient(ctx, tex, topHex, midHex, horizonHex) {
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.52, midHex);
  grad.addColorStop(1.0, horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  tex.needsUpdate = true;
}

function createRadialGlowTexture(innerColor, midColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.38, midColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 64);
  const puffs = [
    [42, 36, 22],
    [66, 28, 26],
    [88, 38, 19],
  ];
  for (const [cx, cy, r] of puffs) {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, 'rgba(255, 224, 194, 0.72)');
    g.addColorStop(1, 'rgba(255, 165, 120, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStripedAwningTexture(stripeA, stripeB) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const stripes = 8;
  const w = 128 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
    ctx.fillRect(i * w, 0, w, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCornKernelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d99b16';
  ctx.fillRect(0, 0, 128, 128);

  const shades = ['#ffd94d', '#f7bd27', '#ffe98a'];
  const rows = 8;
  const cols = 8;
  const rowH = 128 / rows;
  const colW = 128 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    const cy = r * rowH + rowH * 0.5;
    for (let c = -1; c <= cols; c++) {
      const cx = c * colW + offset + colW * 0.5;
      const shadeIdx = (r * 3 + ((c + cols) % cols)) % shades.length;
      ctx.fillStyle = shades[shadeIdx];
      ctx.beginPath();
      ctx.ellipse(cx, cy, colW * 0.4, rowH * 0.39, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 252, 224, 0.35)';
      ctx.beginPath();
      ctx.ellipse(cx - 1.5, cy - 1.6, colW * 0.16, rowH * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeScrollingTexture(canvas, repeatX, repeatY) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function createDirtRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7c4b2b';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 3 === 0 ? '#915935' : '#63391f';
    ctx.fillRect(x, y, 4 + (i % 5), 3 + (i % 4));
  }

  for (const lx of [42, 128, 214]) {
    ctx.fillStyle = 'rgba(74, 38, 18, 0.35)';
    ctx.fillRect(lx - 18, 0, 8, 256);
    ctx.fillRect(lx + 10, 0, 8, 256);
  }
  ctx.fillStyle = 'rgba(248, 200, 140, 0.22)';
  ctx.fillRect(84, 12, 4, 48);
  ctx.fillRect(84, 140, 4, 48);
  ctx.fillRect(168, 12, 4, 48);
  ctx.fillRect(168, 140, 4, 48);

  ctx.fillStyle = 'rgba(54, 28, 14, 0.28)';
  ctx.fillRect(8, 0, 240, 8);
  ctx.fillRect(8, 128, 240, 8);

  return makeScrollingTexture(canvas, 1, 24);
}

function createTownRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Lighter greyer-brown packed earth
  ctx.fillStyle = '#8b7b6b';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 480; i++) {
    const x = (i * 67) % 256;
    const y = (i * 149) % 256;
    ctx.fillStyle = i % 3 === 0 ? '#9e8f7f' : i % 3 === 1 ? '#766759' : '#6b6462';
    ctx.fillRect(x, y, 3 + (i % 4), 3 + (i % 3));
  }

  // Faint lane markers
  ctx.fillStyle = 'rgba(235, 222, 204, 0.16)';
  ctx.fillRect(84, 8, 4, 52);
  ctx.fillRect(84, 136, 4, 52);
  ctx.fillRect(168, 8, 4, 52);
  ctx.fillRect(168, 136, 4, 52);

  // Wooden planks across the packed earth track
  for (const py of [0, 64, 128, 192]) {
    ctx.fillStyle = '#6f5540';
    ctx.fillRect(6, py, 244, 14);
    ctx.fillStyle = '#82644b';
    ctx.fillRect(6, py + 2, 244, 6);
    ctx.fillStyle = 'rgba(40, 28, 20, 0.45)';
    ctx.fillRect(6, py + 12, 244, 2);
    for (const nx of [20, 86, 170, 232]) {
      ctx.fillRect(nx, py + 5, 4, 4);
    }
  }

  return makeScrollingTexture(canvas, 1, 24);
}

function createForestRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Darker leafy dirt track
  ctx.fillStyle = '#3f2e20';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = (i * 79) % 256;
    const y = (i * 131) % 256;
    ctx.fillStyle = i % 3 === 0 ? '#4d3826' : '#2f2116';
    ctx.fillRect(x, y, 4 + (i % 5), 3 + (i % 4));
  }

  // Moss & fallen leaf specks
  const leafColors = ['#6b4222', '#875c28', '#344723', '#52341b'];
  for (let i = 0; i < 180; i++) {
    const x = (i * 53 + 17) % 256;
    const y = (i * 97 + 11) % 256;
    ctx.fillStyle = leafColors[i % leafColors.length];
    ctx.fillRect(x, y, 4, 3);
  }

  for (const lx of [42, 128, 214]) {
    ctx.fillStyle = 'rgba(24, 16, 10, 0.35)';
    ctx.fillRect(lx - 16, 0, 7, 256);
    ctx.fillRect(lx + 9, 0, 7, 256);
  }

  return makeScrollingTexture(canvas, 1, 24);
}

function createFieldTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2c1917';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal banding at reduced contrast
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(58, 34, 28, 0.25)' : 'rgba(32, 18, 17, 0.25)';
    ctx.fillRect(0, y, 256, 8);
  }

  // Furrow lines running along the travel direction (vertical stripes in canvas space)
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? 'rgba(68, 41, 29, 0.45)' : 'rgba(30, 17, 14, 0.45)';
    ctx.fillRect(x, 0, 18, 256);
    ctx.fillStyle = 'rgba(22, 12, 10, 0.35)';
    ctx.fillRect(x + 28, 0, 4, 256);
  }

  // ~40 soft deterministic blotches across earth and muted green tones
  const blotchTones = [
    [84, 52, 34],
    [66, 44, 29],
    [50, 62, 32],
    [42, 54, 29],
    [94, 61, 36],
  ];
  for (let i = 0; i < 40; i++) {
    const bx = (i * 71 + 19) % 256;
    const by = (i * 113 + 37) % 256;
    const size = 12 + ((i * 19) % 33);
    const alpha = 0.06 + ((i * 13) % 9) * 0.01;
    const [r, g, b] = blotchTones[i % blotchTones.length];
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        if (bx + ox + size < 0 || bx + ox - size > 256 || by + oy + size < 0 || by + oy - size > 256) continue;
        ctx.beginPath();
        ctx.arc(bx + ox, by + oy, size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return makeScrollingTexture(canvas, 18, 26);
}

function createTownCobbleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Dark cobblestone mortar
  ctx.fillStyle = '#23222b';
  ctx.fillRect(0, 0, 256, 256);

  const shades = ['#383642', '#423f4d', '#2e2c37', '#494552'];
  const rowH = 32;
  const colW = 32;
  for (let r = 0; r < 8; r++) {
    const offset = (r % 2) * 16;
    for (let c = -1; c < 9; c++) {
      const idx = (r * 11 + c * 7 + 32) % shades.length;
      ctx.fillStyle = shades[idx];
      ctx.fillRect(c * colW + offset + 2, r * rowH + 2, colW - 4, rowH - 4);
    }
  }
  return makeScrollingTexture(canvas, 18, 26);
}

function createForestGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#192218';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 300; i++) {
    const x = (i * 83) % 256;
    const y = (i * 113) % 256;
    ctx.fillStyle = i % 3 === 0 ? '#23311f' : i % 3 === 1 ? '#131a12' : '#2d241b';
    ctx.fillRect(x, y, 6 + (i % 8), 5 + (i % 6));
  }
  return makeScrollingTexture(canvas, 18, 26);
}

function makeMat(color, roughness = 0.9, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.04,
    flatShading: true,
    ...extra,
  });
}

function setShadows(root, cast = true, receive = true) {
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
}

// Build deterministic prop schedule across 0..1000 m so any distance jump or recycle matches its spawn distance.
function buildScenerySchedule() {
  const items = [];
  const add = (d, kind, side, x, opts = {}) => {
    items.push({
      d,
      kind,
      side,
      x,
      rotY: opts.rotY ?? 0,
      scale: opts.scale ?? 1,
      variant: opts.variant ?? 0,
    });
  };

  // LEVEL 1: FARM (-12 .. 349 m)
  for (let d = -12; d < 350; d += 6) {
    const idx = Math.abs(Math.round(d / 6));
    for (const side of [-1, 1]) {
      add(d, 'farm_fence', side, side * 3.15, { variant: side });
      if (idx % 3 === 0) {
        const isHay = (idx + (side > 0 ? 1 : 0)) % 2 === 0;
        add(d, isHay ? 'farm_hay' : 'farm_pumpkin', side, side * (4.6 + (idx % 3) * 0.9));
      }
      if (idx % 3 === 2) {
        const isHayBand2 = idx % 2 === 0;
        add(d, isHayBand2 ? 'farm_hay' : 'farm_pumpkin', side, side * (8.8 + (idx % 3) * 0.9));
      }
      if (idx % 2 === 0) {
        add(d, 'farm_corn', side, side * (6.1 + (idx % 2) * 0.6));
      }
      if (idx % 2 === 1) {
        add(d, 'farm_corn', side, side * (7.2 + (idx % 4) * 1.1));
      }
      if (idx % 3 === 1) {
        add(d, 'pine', side, side * (16.5 + (idx % 5) * 2.2), {
          scale: 1.25 + (idx % 3) * 0.25,
        });
      }
    }
    if (idx % 4 === 2) {
      const crateSide = Math.floor(idx / 4) % 2 === 0 ? -1 : 1;
      add(d, 'town_crates', crateSide, crateSide * (5.4 + (idx % 3) * 0.8), { rotY: idx * 0.7 });
    }
  }
  add(54, 'farm_well', -1, -9.5);
  add(68, 'farm_barn', -1, -20);
  add(88, 'farm_scarecrow', 1, 8.8);
  add(112, 'farm_windmill', 1, 19);
  add(142, 'farm_barn', 1, 22);
  add(160, 'farm_barn', -1, -13.5, { scale: 0.55 });
  add(188, 'farm_well', 1, 9.8);
  add(210, 'farm_barn', -1, -21);
  add(238, 'farm_scarecrow', -1, -9.2);
  add(255, 'farm_barn', 1, 13.5, { scale: 0.55 });
  add(268, 'farm_windmill', -1, -19);
  add(296, 'farm_well', -1, -10.5);
  add(312, 'farm_barn', 1, 21);
  add(330, 'farm_scarecrow', 1, 9.4);

  // LEVEL 2: MARKET TOWN (350 .. 699 m)
  let lampIdx = 0;
  for (let d = 356; d < 696; d += 14) {
    const side = lampIdx % 2 === 0 ? -1 : 1;
    add(d, 'town_lamp', side, side * 3.35, { variant: side });
    lampIdx += 1;
  }

  for (let d = 372; d < 695; d += 45) {
    add(d, 'town_bunting', 0, 0);
  }

  for (let d = 354; d < 696; d += 8) {
    const idx = Math.round((d - 354) / 8);
    for (const side of [-1, 1]) {
      const pick = (idx + (side > 0 ? 1 : 0)) % 3;
      const edgeKind = pick === 0 ? 'town_barrel' : pick === 1 ? 'town_crates' : 'town_sign';
      add(d, edgeKind, side, side * (3.65 + ((idx + (side > 0 ? 2 : 0)) % 3) * 0.35), {
        rotY: side * -0.25,
        variant: idx,
      });
    }
  }

  for (let d = 358; d < 696; d += 10) {
    const idx = Math.round((d - 358) / 10);
    for (const side of [-1, 1]) {
      const isStall = (idx + (side > 0 ? 1 : 0)) % 2 === 0;
      if (isStall) {
        add(d, 'town_stall', side, side * 6.5, {
          rotY: side * -Math.PI * 0.5,
          variant: idx + (side > 0 ? 1 : 0),
        });
      } else {
        add(d, 'town_house', side, side * (11.2 + (idx % 3) * 0.8), {
          rotY: side * -Math.PI * 0.5,
          variant: idx,
        });
      }
      if (idx % 2 === 0) {
        add(d + 4, 'town_house', side, side * (17.5 + (idx % 2) * 1.6), {
          rotY: side * -Math.PI * 0.5,
          variant: idx + 1,
          scale: 1.15,
        });
      }
    }
  }

  // LEVEL 3: FOREST EDGE (700 .. 992 m)
  for (let d = 702; d <= 990; d += 4) {
    const k = Math.round((d - 702) / 4);
    for (const side of [-1, 1]) {
      const jitter = (((k * 17 + (side > 0 ? 7 : 3)) % 5) - 2) * 0.25;
      const closeX = 4.5 + ((k * 31 + (side > 0 ? 11 : 5)) % 10) * 0.44;
      add(d + jitter, 'pine', side, side * closeX, {
        scale: 1.05 + ((k + (side > 0 ? 1 : 0)) % 4) * 0.16,
      });
      const outerX = 9.4 + ((k * 19 + (side > 0 ? 5 : 13)) % 8) * 0.85;
      add(d - jitter * 0.8, 'pine', side, side * outerX, {
        scale: 1.35 + ((k * 3 + (side > 0 ? 2 : 0)) % 4) * 0.18,
      });
    }
  }

  for (let d = 704; d <= 986; d += 6) {
    const k = Math.round((d - 704) / 6);
    for (const side of [-1, 1]) {
      const pick = (k + (side > 0 ? 1 : 0)) % 3;
      const fKind = pick === 0 ? 'forest_rock' : pick === 1 ? 'forest_log' : 'forest_mushrooms';
      add(d, fKind, side, side * (3.25 + (k % 3) * 0.35), {
        rotY: ((k * 37 + side * 13) % 10) * 0.3,
        variant: k,
      });
    }
  }

  items.sort((a, b) => a.d - b.d);
  return items;
}

export function createGameScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const { ctx: skyCtx, tex: skyTex } = createSkyCanvas();
  drawSkyGradient(skyCtx, skyTex, LEVEL_THEMES[0].skyTop, LEVEL_THEMES[0].skyMid, LEVEL_THEMES[0].skyHorizon);
  scene.background = skyTex;
  scene.fog = new THREE.Fog(LEVEL_THEMES[0].fogColor, LEVEL_THEMES[0].fogNear, LEVEL_THEMES[0].fogFar);

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 260);
  camera.position.set(0, 1.58, 2.95);
  camera.lookAt(0, 0.92, -6.5);

  // Lights: warm low sunset backlight + dusk hemisphere + gentle ambient + hero fill
  const sunLight = new THREE.DirectionalLight(LEVEL_THEMES[0].sunColor, LEVEL_THEMES[0].sunIntensity);
  sunLight.position.set(-16, 10, -24);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 85;
  sunLight.shadow.camera.left = -15;
  sunLight.shadow.camera.right = 15;
  sunLight.shadow.camera.top = 15;
  sunLight.shadow.camera.bottom = -15;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(
    LEVEL_THEMES[0].hemiSky,
    LEVEL_THEMES[0].hemiGround,
    LEVEL_THEMES[0].hemiIntensity,
  );
  scene.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(0x4b2b38, 0.3);
  scene.add(ambientLight);

  const heroFillLight = new THREE.DirectionalLight(0xffd9b0, 0.55);
  scene.add(heroFillLight);
  scene.add(heroFillLight.target);

  // Sun / Moon disc + additive radial glow low at horizon (neutral textures tinted per level)
  const sunGlowTex = createRadialGlowTexture(
    'rgba(255,255,255,0.95)',
    'rgba(255,255,255,0.42)',
    'rgba(255,255,255,0)',
  );
  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunGlowTex,
      color: 0xffa855,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  sunGlow.position.set(0, 7.5, -142);
  sunGlow.scale.set(34, 34, 1);
  scene.add(sunGlow);

  const sunDiscTex = createRadialGlowTexture(
    'rgba(255,255,255,1)',
    'rgba(255,255,255,0.85)',
    'rgba(255,255,255,0)',
  );
  const sunDisc = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunDiscTex,
      color: 0xfff3c8,
      depthWrite: false,
      fog: false,
    }),
  );
  sunDisc.position.set(0, 7.5, -141);
  sunDisc.scale.set(14, 14, 1);
  scene.add(sunDisc);

  // Drifting dusk clouds
  const cloudTex = createCloudTexture();
  const clouds = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        fog: false,
      }),
    );
    sp.position.set(-55 + i * 22, 16 + (i % 3) * 4.5, -115 - (i % 2) * 14);
    sp.scale.set(22 + (i % 3) * 6, 10 + (i % 2) * 3, 1);
    scene.add(sp);
    clouds.push({ sprite: sp, speed: 0.7 + (i % 3) * 0.35 });
  }

  // Distant hills along horizon
  const hillMatFar = makeMat(PALETTE.hillFar, 1.0, { fog: false });
  const hillMatNear = makeMat(PALETTE.hillNear, 1.0);
  for (let i = -3; i <= 3; i++) {
    const hFar = new THREE.Mesh(new THREE.ConeGeometry(28 + (Math.abs(i) % 2) * 8, 15, 7), hillMatFar);
    hFar.position.set(i * 34, 4.5, -144);
    hFar.scale.set(1.8, 0.7, 0.5);
    scene.add(hFar);

    const hNear = new THREE.Mesh(new THREE.ConeGeometry(20, 10, 6), hillMatNear);
    hNear.position.set(i * 29 + 11, 2.5, -132);
    hNear.scale.set(1.6, 0.65, 0.45);
    scene.add(hNear);
  }

  // Track + side ground planes (base + crossfade overlay for smooth 60m level transitions)
  const roadTextures = [createDirtRoadTexture(), createTownRoadTexture(), createForestRoadTexture()];
  const fieldTextures = [createFieldTexture(), createTownCobbleTexture(), createForestGroundTexture()];

  const roadMat = new THREE.MeshStandardMaterial({ map: roadTextures[0], roughness: 0.95, flatShading: false });
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH, 180), roadMat);
  roadMesh.rotation.x = -Math.PI * 0.5;
  roadMesh.position.set(0, 0, -72);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  const roadOverlayMat = new THREE.MeshStandardMaterial({
    map: roadTextures[1],
    roughness: 0.95,
    flatShading: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const roadOverlayMesh = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH, 180), roadOverlayMat);
  roadOverlayMesh.rotation.x = -Math.PI * 0.5;
  roadOverlayMesh.position.set(0, 0.002, -72);
  roadOverlayMesh.receiveShadow = true;
  roadOverlayMesh.visible = false;
  scene.add(roadOverlayMesh);

  const fieldMat = new THREE.MeshStandardMaterial({ map: fieldTextures[0], roughness: 0.98 });
  const fieldPlane = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), fieldMat);
  fieldPlane.rotation.x = -Math.PI * 0.5;
  fieldPlane.position.set(0, -0.02, -72);
  fieldPlane.receiveShadow = true;
  scene.add(fieldPlane);

  const fieldOverlayMat = new THREE.MeshStandardMaterial({
    map: fieldTextures[1],
    roughness: 0.98,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const fieldOverlayPlane = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), fieldOverlayMat);
  fieldOverlayPlane.rotation.x = -Math.PI * 0.5;
  fieldOverlayPlane.position.set(0, -0.018, -72);
  fieldOverlayPlane.receiveShadow = true;
  fieldOverlayPlane.visible = false;
  scene.add(fieldOverlayPlane);

  // Shared materials for obstacles, corn, and scenery
  const awningRedMat = new THREE.MeshStandardMaterial({
    map: createStripedAwningTexture('#c8362c', '#f4e7cf'),
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const awningTealMat = new THREE.MeshStandardMaterial({
    map: createStripedAwningTexture('#247b74', '#f4e7cf'),
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const lampGlowTex = createRadialGlowTexture(
    'rgba(255,230,150,0.95)',
    'rgba(255,165,55,0.42)',
    'rgba(255,120,20,0)',
  );

  const cornKernelTex = createCornKernelTexture();
  const sharedMats = {
    woodDark: makeMat(PALETTE.woodDark),
    woodMid: makeMat(PALETTE.woodMid),
    woodLight: makeMat(PALETTE.woodLight),
    railWhite: makeMat(PALETTE.railWhite),
    hayGold: makeMat(PALETTE.hayGold),
    hayShade: makeMat(PALETTE.hayShade),
    ovenBody: makeMat(PALETTE.ovenBody),
    ovenTrim: makeMat(PALETTE.ovenTrim, 0.75),
    ovenGlow: new THREE.MeshStandardMaterial({
      color: PALETTE.ovenGlow,
      emissive: PALETTE.ovenGlow,
      emissiveIntensity: 1.4,
      roughness: 0.4,
    }),
    cleaverSteel: makeMat(PALETTE.cleaverSteel, 0.4),
    cleaverEdge: makeMat(PALETTE.cleaverEdge, 0.25),
    cornCob: new THREE.MeshStandardMaterial({
      map: cornKernelTex,
      bumpMap: cornKernelTex,
      bumpScale: 0.035,
      roughness: 0.5,
      emissive: 0xd99b16,
      emissiveIntensity: 0.18,
      flatShading: false,
    }),
    cornTip: new THREE.MeshStandardMaterial({
      color: 0xffe98a,
      roughness: 0.5,
      emissive: 0xd99b16,
      emissiveIntensity: 0.18,
      flatShading: false,
    }),
    cornHusk: makeMat(PALETTE.cornHusk),
    stoneGrey: makeMat(0x737982, 0.9),
    grassEdge: makeMat(PALETTE.grassEdge),
    pumpkin: makeMat(PALETTE.pumpkinOrange),
    pumpkinStem: makeMat(PALETTE.pumpkinStem),
    barn: makeMat(PALETTE.barnSilhouette),
    pineDark: makeMat(PALETTE.forestDark),
    pineMid: makeMat(PALETTE.forestMid),
    pineLight: makeMat(PALETTE.forestLight),
    // Town materials
    ironDark: makeMat(0x23242b, 0.55),
    lampBulb: new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xff9d2e,
      emissiveIntensity: 1.85,
      roughness: 0.3,
    }),
    plasterWarm: makeMat(0x9a8975),
    plasterMuted: makeMat(0x7d7066),
    roofSlate: makeMat(0x363847),
    roofClay: makeMat(0x5a302b),
    windowWarm: new THREE.MeshStandardMaterial({
      color: 0xffc66d,
      emissive: 0xff9b28,
      emissiveIntensity: 1.35,
      roughness: 0.4,
    }),
    signOchre: makeMat(0xd6963a),
    signTeal: makeMat(0x2e7872),
    signRust: makeMat(0xa83b2a),
    flagColors: [makeMat(0xe8932c), makeMat(0xc8362c), makeMat(0x287a6b), makeMat(0xf4e7cf)],
    // Forest materials
    rockGrey: makeMat(0x4b535e, 0.92),
    mossGreen: makeMat(0x304a26, 0.95),
    mushroomCap: new THREE.MeshStandardMaterial({
      color: 0xe6dfc8,
      emissive: 0x3a3d2b,
      emissiveIntensity: 0.45,
      roughness: 0.75,
      flatShading: true,
    }),
    mushroomStem: makeMat(0xc7bea6, 0.85),
  };

  // Shared prism roof geometry for town houses
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.5, 0);
  roofShape.lineTo(2.5, 0);
  roofShape.lineTo(0, 1.85);
  roofShape.closePath();
  const prismRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 4.9, bevelEnabled: false });
  prismRoofGeo.translate(0, 0, -2.45);

  // Scenery prop factories
  function makeFencePostAndGrass(side) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), sharedMats.woodDark);
    post.position.y = 0.47;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.2), sharedMats.woodMid);
    rail.position.set(0, 0.68, -2.0);
    g.add(post, rail);

    for (let t = 0; t < 2; t++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 5), sharedMats.grassEdge);
      tuft.position.set(side * -0.25 + (t - 0.5) * 0.25, 0.14, -t * 1.6);
      tuft.rotation.z = (t - 0.5) * 0.25;
      g.add(tuft);
    }
    setShadows(g, true, true);
    return g;
  }

  function makeHayBale() {
    const g = new THREE.Group();
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.15, 10), sharedMats.hayGold);
    bale.rotation.z = Math.PI * 0.5;
    bale.position.y = 0.58;
    g.add(bale);
    setShadows(g, true, true);
    return g;
  }

  function makePumpkin() {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 7), sharedMats.pumpkin);
      lobe.scale.set(1.05, 0.72, 0.85);
      lobe.rotation.y = (i * Math.PI) / 3;
      lobe.position.y = 0.22;
      g.add(lobe);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.16, 5), sharedMats.pumpkinStem);
    stem.position.y = 0.44;
    g.add(stem);
    setShadows(g, true, true);
    return g;
  }

  function makeCornStalkCluster() {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.9, 5), sharedMats.cornHusk);
      stalk.position.set((i - 1) * 0.35, 0.95, (i % 2) * 0.3);
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 5), sharedMats.hayGold);
      tassel.position.set(stalk.position.x, 1.95, stalk.position.z);
      g.add(stalk, tassel);
    }
    setShadows(g, true, false);
    return g;
  }

  function makePineTree(scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.3, 6), sharedMats.woodDark);
    trunk.position.y = 0.65;
    g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(1.4 - i * 0.3, 2.2 - i * 0.3, 7),
        i === 2 ? sharedMats.pineLight : i === 1 ? sharedMats.pineMid : sharedMats.pineDark,
      );
      cone.position.y = 1.9 + i * 1.15;
      g.add(cone);
    }
    g.scale.setScalar(scale);
    setShadows(g, false, false);
    return g;
  }

  function makeBarn() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.6, 7.2), sharedMats.barn);
    body.position.y = 1.8;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.5, 4), sharedMats.barn);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.y = 4.85;
    roof.scale.set(1, 1, 1.3);
    g.add(body, roof);
    return g;
  }

  function makeWindmill() {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.25, 7.2, 6), sharedMats.barn);
    tower.position.y = 3.6;
    g.add(tower);

    const hub = new THREE.Group();
    hub.position.set(0, 6.7, 0.7);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.4, 0.08), sharedMats.woodMid);
      blade.position.y = 1.2;
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      arm.add(blade);
      hub.add(arm);
    }
    g.add(hub);
    g.userData.windmillHub = hub;
    return g;
  }

  function makeFarmWell() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.5, 9), sharedMats.stoneGrey);
    ring.position.y = 0.25;
    g.add(ring);

    for (const sx of [-0.48, 0.48]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), sharedMats.woodDark);
      post.position.set(sx, 0.68, 0);
      g.add(post);
    }

    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.96, 6), sharedMats.woodMid);
    crossbar.rotation.z = Math.PI * 0.5;
    crossbar.position.y = 1.05;
    g.add(crossbar);

    const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), sharedMats.woodMid);
    bucket.position.set(0, 0.8, 0);
    g.add(bucket);

    for (const side of [-1, 1]) {
      const roofSlope = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.86), sharedMats.woodMid);
      roofSlope.position.set(side * 0.3, 1.48, 0);
      roofSlope.rotation.z = side * -0.52;
      g.add(roofSlope);
    }

    setShadows(g, true, true);
    return g;
  }

  function makeScarecrow() {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.0, 6), sharedMats.woodDark);
    post.position.y = 1.0;
    const arms = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.09, 0.09), sharedMats.woodMid);
    arms.position.y = 1.45;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.68, 7), sharedMats.hayGold);
    torso.position.y = 1.22;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 7), sharedMats.hayGold);
    head.position.y = 1.74;
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 8), sharedMats.woodDark);
    hatBrim.position.y = 1.9;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.34, 7), sharedMats.woodDark);
    hat.position.y = 2.08;
    g.add(post, arms, torso, head, hatBrim, hat);
    setShadows(g, true, true);
    return g;
  }

  // TOWN props
  function makeMarketStall(variant = 0) {
    const g = new THREE.Group();
    // 4 posts
    for (const px of [-1.25, 1.25]) {
      for (const pz of [-0.9, 0.9]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), sharedMats.woodDark);
        post.position.set(px, 1.2, pz);
        g.add(post);
      }
    }
    // Counter
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.85, 0.7), sharedMats.woodMid);
    counter.position.set(0, 0.43, 0.55);
    g.add(counter);

    // Striped awning (red/cream or teal/cream)
    const awningMat = variant % 2 === 0 ? awningRedMat : awningTealMat;
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 2.3), awningMat);
    awning.position.set(0, 2.35, 0.05);
    awning.rotation.x = 0.22;
    g.add(awning);

    // Crate boxes
    const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 0.58), sharedMats.woodLight);
    crateA.position.set(-0.65, 0.26, -0.3);
    const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.48), sharedMats.woodMid);
    crateB.position.set(0.6, 0.22, -0.25);
    const crateC = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), sharedMats.woodLight);
    crateC.position.set(0.6, 0.63, -0.25);
    g.add(crateA, crateB, crateC);

    setShadows(g, true, true);
    return g;
  }

  function makeTownHouse(variant = 0) {
    const g = new THREE.Group();
    const wallMat = variant % 2 === 0 ? sharedMats.plasterWarm : sharedMats.plasterMuted;
    const roofMat = variant % 2 === 0 ? sharedMats.roofClay : sharedMats.roofSlate;

    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 4.4), wallMat);
    body.position.y = 1.8;
    g.add(body);

    const roof = new THREE.Mesh(prismRoofGeo, roofMat);
    roof.position.y = 3.55;
    g.add(roof);

    // Door & emissive warm window planes facing road (+z in local space after rotY)
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.7, 0.1), sharedMats.woodDark);
    door.position.set(0, 0.85, 2.22);
    g.add(door);

    for (const wx of [-1.25, 1.25]) {
      const win1 = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.8), sharedMats.windowWarm);
      win1.position.set(wx, 1.35, 2.22);
      const win2 = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.8), sharedMats.windowWarm);
      win2.position.set(wx, 2.65, 2.22);
      g.add(win1, win2);
    }
    const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.85), sharedMats.windowWarm);
    sideWin.rotation.y = Math.PI * 0.5;
    sideWin.position.set(2.22, 2.2, 0);
    g.add(sideWin);

    setShadows(g, false, true);
    return g;
  }

  function makeStreetLamp(side = -1) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.6, 7), sharedMats.ironDark);
    pole.position.y = 1.8;
    g.add(pole);

    const armDir = side === 0 ? -1 : -side; // Reach inward toward track
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.08), sharedMats.ironDark);
    arm.position.set(armDir * 0.4, 3.52, 0);
    g.add(arm);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), sharedMats.ironDark);
    cap.position.set(armDir * 0.78, 3.45, 0);
    g.add(cap);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 7), sharedMats.lampBulb);
    bulb.position.set(armDir * 0.78, 3.26, 0);
    g.add(bulb);

    // Additive glow sprite (NO real PointLight)
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: lampGlowTex,
        color: 0xffb84d,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.set(armDir * 0.78, 3.26, 0);
    glow.scale.set(2.4, 2.4, 1);
    g.add(glow);
    g.userData.lampGlow = glow;

    setShadows(g, true, false);
    return g;
  }

  function makeBarrel() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.92, 9), sharedMats.woodMid);
    body.position.y = 0.46;
    const hoopTop = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.07, 9), sharedMats.ironDark);
    hoopTop.position.y = 0.72;
    const hoopBot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.07, 9), sharedMats.ironDark);
    hoopBot.position.y = 0.22;
    g.add(body, hoopTop, hoopBot);
    setShadows(g, true, true);
    return g;
  }

  function makeCrateCluster() {
    const g = new THREE.Group();
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.68, 0.7), sharedMats.woodLight);
    c1.position.set(-0.22, 0.34, 0);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.56), sharedMats.woodMid);
    c2.position.set(0.38, 0.26, 0.14);
    const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), sharedMats.woodDark);
    c3.position.set(-0.18, 0.9, -0.04);
    c3.rotation.y = 0.28;
    g.add(c1, c2, c3);
    setShadows(g, true, true);
    return g;
  }

  function makeSignPost() {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.15, 6), sharedMats.woodDark);
    post.position.y = 1.08;
    g.add(post);

    const plankMats = [sharedMats.signOchre, sharedMats.signTeal, sharedMats.signRust];
    for (let i = 0; i < 3; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.2, 0.08), plankMats[i]);
      plank.position.set((i % 2 === 0 ? 1 : -1) * 0.22, 1.45 + i * 0.26, 0);
      plank.rotation.y = (i - 1) * 0.35;
      g.add(plank);
    }
    setShadows(g, true, true);
    return g;
  }

  function makeBunting() {
    const g = new THREE.Group();
    for (const sx of [-3.35, 3.35]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.4, 7), sharedMats.woodDark);
      pole.position.set(sx, 2.2, 0);
      g.add(pole);
    }

    // Sagging line from x=-3.35..+3.35, lowest center point y = 3.55 (>= 3.2, well above turkey)
    const segs = 12;
    const span = 6.7;
    const lineY = (x) => 3.55 + 0.65 * Math.pow(x / 3.35, 2);
    for (let i = 0; i < segs; i++) {
      const x0 = -3.35 + (i / segs) * span;
      const x1 = -3.35 + ((i + 1) / segs) * span;
      const y0 = lineY(x0);
      const y1 = lineY(x1);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 5), sharedMats.woodLight);
      seg.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0);
      seg.rotation.z = Math.atan2(dy, dx) + Math.PI * 0.5;
      g.add(seg);

      if (i > 0) {
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.14, 0.28, 3),
          sharedMats.flagColors[i % sharedMats.flagColors.length],
        );
        flag.rotation.x = Math.PI;
        flag.position.set(x0, y0 - 0.15, 0);
        g.add(flag);
      }
    }
    setShadows(g, false, false);
    return g;
  }

  // FOREST props
  function makeRockCluster() {
    const g = new THREE.Group();
    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), sharedMats.rockGrey);
    r1.scale.set(1.2, 0.78, 1.0);
    r1.position.set(0, 0.28, 0);
    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), sharedMats.rockGrey);
    r2.position.set(0.45, 0.18, 0.2);
    g.add(r1, r2);
    setShadows(g, true, true);
    return g;
  }

  function makeFallenLog() {
    const g = new THREE.Group();
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.3, 8), sharedMats.woodDark);
    log.rotation.z = Math.PI * 0.5;
    log.rotation.y = 0.35;
    log.position.y = 0.28;
    const moss = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.36), sharedMats.mossGreen);
    moss.rotation.y = 0.35;
    moss.position.set(0.1, 0.54, 0);
    g.add(log, moss);
    setShadows(g, true, true);
    return g;
  }

  function makeMushroomCluster() {
    const g = new THREE.Group();
    const specs = [
      [0, 0, 0.18, 0.28],
      [-0.22, 0.16, 0.13, 0.2],
      [0.2, -0.12, 0.11, 0.17],
    ];
    for (const [mx, mz, capR, h] of specs) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(capR * 0.28, capR * 0.36, h, 6), sharedMats.mushroomStem);
      stem.position.set(mx, h * 0.5, mz);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(capR, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
        sharedMats.mushroomCap,
      );
      cap.position.set(mx, h, mz);
      g.add(stem, cap);
    }
    setShadows(g, false, true);
    return g;
  }

  const propFactories = {
    farm_fence: (variant) => makeFencePostAndGrass(variant || 1),
    farm_hay: () => makeHayBale(),
    farm_pumpkin: () => makePumpkin(),
    farm_corn: () => makeCornStalkCluster(),
    farm_barn: () => makeBarn(),
    farm_windmill: () => makeWindmill(),
    farm_well: () => makeFarmWell(),
    farm_scarecrow: () => makeScarecrow(),
    pine: () => makePineTree(1),
    town_stall: (variant) => makeMarketStall(variant),
    town_house: (variant) => makeTownHouse(variant),
    town_lamp: (variant) => makeStreetLamp(variant),
    town_barrel: () => makeBarrel(),
    town_crates: () => makeCrateCluster(),
    town_sign: () => makeSignPost(),
    town_bunting: () => makeBunting(),
    forest_rock: () => makeRockCluster(),
    forest_log: () => makeFallenLog(),
    forest_mushrooms: () => makeMushroomCluster(),
  };

  // Pooled distance-scheduled scenery
  const scenerySchedule = buildScenerySchedule();
  const propsGroup = new THREE.Group();
  scene.add(propsGroup);
  const propPools = new Map();
  const activeProps = new Map();

  function acquirePropMesh(item) {
    const key =
      item.kind === 'farm_fence' || item.kind === 'town_lamp' || item.kind === 'town_stall' || item.kind === 'town_house'
        ? `${item.kind}:${item.variant % 2}`
        : item.kind;
    let pool = propPools.get(key);
    if (!pool) {
      pool = [];
      propPools.set(key, pool);
    }
    let mesh = pool.pop();
    if (!mesh) {
      mesh = propFactories[item.kind](item.variant);
      propsGroup.add(mesh);
    }
    mesh.visible = true;
    mesh.scale.setScalar(item.scale);
    mesh.rotation.y = item.rotY;
    return { key, mesh };
  }

  function releasePropMesh(key, mesh) {
    mesh.visible = false;
    let pool = propPools.get(key);
    if (!pool) {
      pool = [];
      propPools.set(key, pool);
    }
    pool.push(mesh);
  }

  // Finish Vine Arch (at 1000 m, spawns when distance > 830)
  const finishArch = new THREE.Group();
  finishArch.visible = false;
  for (const side of [-1, 1]) {
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 2.5, 8), sharedMats.woodDark);
    seg1.position.set(side * 3.15, 1.2, 0);
    seg1.rotation.z = side * 0.14;
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 2.3, 8), sharedMats.woodDark);
    seg2.position.set(side * 2.55, 3.25, 0);
    seg2.rotation.z = side * 0.42;
    finishArch.add(seg1, seg2);
  }
  const archBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 4.6, 8), sharedMats.woodMid);
  archBeam.rotation.z = Math.PI * 0.5;
  archBeam.position.set(0, 4.3, 0);
  finishArch.add(archBeam);

  for (let i = -3; i <= 3; i++) {
    const blob = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.65 + (Math.abs(i) % 2) * 0.22, 0),
      i % 2 === 0 ? sharedMats.pineMid : sharedMats.pineLight,
    );
    blob.position.set(i * 0.72, 4.45 + (i % 2) * 0.18, (i % 2) * 0.25);
    finishArch.add(blob);
  }
  for (const vx of [-2.2, -1.0, 1.1, 2.2]) {
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.95, 5), sharedMats.pineLight);
    vine.position.set(vx, 3.85, 0.2);
    finishArch.add(vine);
  }

  // Vertical additive light pillar & clearing glow just beyond the arch
  const pillarOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4 * 0.7, 3.2 * 0.7, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe699,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  pillarOuter.position.set(0, 11, -5.5);
  finishArch.add(pillarOuter);

  const pillarCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95 * 0.7, 1.35 * 0.7, 22, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff6d0,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  pillarCore.position.set(0, 11, -5.5);
  finishArch.add(pillarCore);

  const clearingGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunGlowTex,
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  clearingGlow.position.set(0, 3.4, -5.5);
  clearingGlow.scale.set(22, 16, 1);
  finishArch.add(clearingGlow);
  scene.add(finishArch);

  // Fireflies (THREE.Points, ~40 additive sprites drifting during the last 120 m)
  const fireflyCount = 40;
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  const fireflySeeds = [];
  for (let i = 0; i < fireflyCount; i++) {
    const bx = (((i * 73) % 100) / 100 - 0.5) * 14;
    const by = 0.5 + (((i * 41) % 100) / 100) * 2.8;
    const bz = -(((i * 59) % 100) / 100) * 34 + 2;
    fireflySeeds.push({ bx, by, bz, phase: i * 0.77, sx: 0.6 + (i % 4) * 0.25, sy: 0.9 + (i % 3) * 0.3 });
    fireflyPositions[i * 3] = bx;
    fireflyPositions[i * 3 + 1] = by;
    fireflyPositions[i * 3 + 2] = bz;
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
  const fireflyTex = createRadialGlowTexture(
    'rgba(245,255,190,1)',
    'rgba(180,255,100,0.55)',
    'rgba(120,220,60,0)',
  );
  const fireflyMat = new THREE.PointsMaterial({
    map: fireflyTex,
    color: 0xd8ff7a,
    size: 0.46 * 0.6,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  fireflies.visible = false;
  scene.add(fireflies);

  // Obstacle, corn, and knife factories
  function createEntityMesh(type) {
    const g = new THREE.Group();
    if (type === 'fence') {
      for (const sx of [-0.62, 0.62]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), sharedMats.woodDark);
        post.position.set(sx, 0.48, 0);
        g.add(post);
      }
      const railLow = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 0.08), sharedMats.woodMid);
      railLow.position.set(0, 0.42, 0);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 0.1), sharedMats.railWhite);
      railTop.position.set(0, 0.84, 0);
      g.add(railLow, railTop);
    } else if (type === 'low_oven') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.92, 1.0), sharedMats.ovenBody);
      base.position.y = 0.46;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 1.06), sharedMats.ovenTrim);
      top.position.y = 0.92;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.46, 0.08), sharedMats.ovenGlow);
      door.position.set(0, 0.36, 0.51);
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.32, 7), sharedMats.ovenTrim);
      chimney.position.set(0.42, 1.05, -0.2);
      g.add(base, top, door, chimney);
    } else if (type === 'big_oven') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.54, 2.15, 1.55), sharedMats.ovenBody);
      base.position.y = 1.08;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.16, 1.65), sharedMats.ovenTrim);
      top.position.y = 2.18;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.08), sharedMats.ovenGlow);
      door.position.set(0, 0.85, 0.78);
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.75, 8), sharedMats.ovenTrim);
      chimney.position.set(0.45, 2.55, -0.25);
      g.add(base, top, door, chimney);
    } else if (type === 'hay_cart') {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.2, 1.9), sharedMats.woodMid);
      bed.position.y = 0.48;
      g.add(bed);
      for (const sx of [-0.76, 0.76]) {
        for (const sz of [-0.62, 0.62]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 10), sharedMats.woodDark);
          wheel.rotation.z = Math.PI * 0.5;
          wheel.position.set(sx, 0.32, sz);
          g.add(wheel);
        }
      }
      const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 1.65, 10), sharedMats.hayGold);
      hay.rotation.x = Math.PI * 0.5;
      hay.position.set(0, 1.24, 0);
      g.add(hay);
    } else if (type === 'gantry') {
      for (const sx of [-0.76, 0.76]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.14), sharedMats.woodDark);
        post.position.set(sx, 1.15, 0);
        g.add(post);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 0.18), sharedMats.woodMid);
      bar.position.set(0, 2.22, 0);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.24, 0.22), sharedMats.ovenBody);
      sign.position.set(0, 1.98, 0);
      g.add(bar, sign);

      for (const cx of [-0.42, 0, 0.42]) {
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 6), sharedMats.woodDark);
        handle.position.set(cx, 1.72, 0);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.86, 0.05), sharedMats.cleaverSteel);
        blade.position.set(cx, 1.16, 0);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.08, 0.06), sharedMats.cleaverEdge);
        edge.position.set(cx, 0.74, 0);
        g.add(handle, blade, edge);
      }
    } else if (type === 'corn') {
      const cobPivot = new THREE.Group();
      cobPivot.rotation.z = 0.22;

      const cob = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.165, 0.62, 10), sharedMats.cornCob);
      cobPivot.add(cob);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 8), sharedMats.cornTip);
      tip.position.y = 0.36;
      cobPivot.add(tip);

      const baseLeafGeo = new THREE.ConeGeometry(0.10, 0.42, 5);
      const leafAngles = [
        [0, 0.42],
        [1.6, 0.54],
        [3.1, 0.38],
        [4.7, 0.58],
      ];
      for (const [ry, rz] of leafAngles) {
        const leafWrap = new THREE.Group();
        leafWrap.rotation.y = ry;
        const leaf = new THREE.Mesh(baseLeafGeo, sharedMats.cornHusk);
        leaf.scale.set(1, 1, 0.3);
        leaf.position.set(-0.14, -0.17, 0);
        leaf.rotation.z = rz;
        leafWrap.add(leaf);
        cobPivot.add(leafWrap);
      }

      const sideLeaf = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.46, 5), sharedMats.cornHusk);
      sideLeaf.scale.set(1, 1, 0.3);
      sideLeaf.position.set(-0.16, 0.04, 0.04);
      sideLeaf.rotation.z = 0.08;
      sideLeaf.rotation.y = 0.35;
      cobPivot.add(sideLeaf);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: lampGlowTex,
          color: 0xffd24a,
          transparent: true,
          opacity: 0.3,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.scale.set(0.95 * 0.8, 1.05 * 0.8, 1);
      g.add(cobPivot, glow);
    } else if (type === 'knife') {
      // Ground warning decal (dark red ring + shrinking crimson disc)
      const decalGroup = new THREE.Group();
      decalGroup.position.y = 0.03;
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x991212,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.74, 24), ringMat);
      ring.rotation.x = -Math.PI * 0.5;
      const discMat = new THREE.MeshBasicMaterial({
        color: 0xff2b2b,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.58, 24), discMat);
      disc.rotation.x = -Math.PI * 0.5;
      disc.position.y = 0.005;
      decalGroup.add(ring, disc);
      g.add(decalGroup);

      // Plunging cleaver/knife mesh + glint
      const knifePivot = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.92, 0.06), sharedMats.cleaverSteel);
      blade.position.y = 0.52;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.07), sharedMats.cleaverEdge);
      edge.position.y = 0.11;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.13), sharedMats.ovenTrim);
      guard.position.y = 0.99;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.38, 7), sharedMats.woodDark);
      handle.position.y = 1.22;
      const glint = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sunGlowTex,
          color: 0xffffff,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glint.position.set(0.14, 0.32, 0.07);
      glint.scale.set(0.85, 0.85, 1);
      knifePivot.add(blade, edge, guard, handle, glint);
      g.add(knifePivot);

      g.userData.knife = { decalGroup, ringMat, disc, discMat, knifePivot, glint };
      setShadows(knifePivot, true, false);
      return g;
    }

    setShadows(g, true, type !== 'corn');
    return g;
  }

  // Characters
  const turkeyObj = buildTurkey(THREE);
  scene.add(turkeyObj.group);

  const farmerObj = buildFarmer(THREE);
  scene.add(farmerObj.group);

  // Ending 3D props (hidden unless won/lost)
  const wonSet = new THREE.Group();
  wonSet.visible = false;
  const logPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 2.8, 9), sharedMats.woodMid);
  logPedestal.rotation.z = Math.PI * 0.5;
  logPedestal.position.set(0, 0.32, 0);
  wonSet.add(logPedestal);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 1.4 - Math.PI * 0.7;
    const tree = makePineTree(1.4 + (i % 3) * 0.3);
    tree.position.set(Math.sin(ang) * 9.5, 0, -Math.cos(ang) * 9.5 - 2);
    wonSet.add(tree);
  }
  const wonPillarOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4 * 0.7, 3.2 * 0.7, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe699,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  wonPillarOuter.position.set(0, 11, -6.5);
  const wonPillarCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95 * 0.7, 1.35 * 0.7, 22, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff6d0,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  wonPillarCore.position.set(0, 11, -6.5);
  const wonGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunGlowTex,
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  wonGlow.position.set(0, 3.4, -6.5);
  wonGlow.scale.set(22, 16, 1);
  const wonLight = new THREE.PointLight(0xffca7a, 0.9, 20, 1.6);
  wonLight.position.set(0, 2.6, -2);
  wonSet.add(wonPillarOuter, wonPillarCore, wonGlow, wonLight);
  setShadows(wonSet, true, true);
  scene.add(wonSet);

  const lostSet = new THREE.Group();
  lostSet.visible = false;
  const potMat = makeMat(0x231c23, 0.55);
  const copperMat = makeMat(0xc77438, 0.4);
  const brothMat = new THREE.MeshStandardMaterial({
    color: 0xd98a2b,
    emissive: 0x552200,
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });
  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.88, 1.1, 14, 1, false), potMat);
  potBody.position.set(0, 0.62, 0);
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 8, 16), copperMat);
  potRim.rotation.x = Math.PI * 0.5;
  potRim.position.set(0, 1.17, 0);
  const broth = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.08, 14), brothMat);
  broth.position.set(0, 1.08, 0);
  lostSet.add(potBody, potRim, broth);

  const carrotMat = makeMat(0xff6a1a, 0.6);
  for (const [cx, cz] of [
    [-0.55, 0.32],
    [0.52, -0.28],
    [0.15, 0.55],
  ]) {
    const carrot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8), carrotMat);
    carrot.position.set(cx, 1.13, cz);
    lostSet.add(carrot);
  }
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a24 });
  for (let f = 0; f < 6; f++) {
    const ang = (f / 6) * Math.PI * 2;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 5), flameMat);
    flame.position.set(Math.cos(ang) * 0.55, 0.22, Math.sin(ang) * 0.55);
    lostSet.add(flame);
  }

  // Rising pot steam (THREE.Points with soft radial sprites)
  const steamCount = 22;
  const steamPositions = new Float32Array(steamCount * 3);
  const steamSeeds = [];
  for (let i = 0; i < steamCount; i++) {
    steamSeeds.push({
      ang: (i / steamCount) * Math.PI * 2 + (i % 3) * 0.4,
      rad: 0.15 + (i % 5) * 0.14,
      offset: (i * 0.17) % 1,
      speed: 0.32 + (i % 4) * 0.08,
    });
  }
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
  const steamTex = createRadialGlowTexture(
    'rgba(255,248,238,0.65)',
    'rgba(244,234,224,0.28)',
    'rgba(240,230,220,0)',
  );
  const steamMat = new THREE.PointsMaterial({
    map: steamTex,
    color: 0xfff5ea,
    size: 0.55,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const potSteam = new THREE.Points(steamGeo, steamMat);
  const lostLight = new THREE.PointLight(0xffca7a, 0.9, 20, 1.6);
  lostLight.position.set(0, 2.6, 0);
  lostSet.add(potSteam, lostLight);

  setShadows(lostSet, true, true);
  scene.add(lostSet);

  // Title foreground corner silhouettes (dark grass blades & fence posts near camera)
  const titleForeground = new THREE.Group();
  const silMat = makeMat(0x160a14, 1.0);
  for (const side of [-1, 1]) {
    const cluster = new THREE.Group();
    cluster.position.set(side * 2.6, 0, 2.5);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.16), silMat);
    post.position.set(side * 0.15, 0.45, 0);
    post.rotation.z = side * -0.14;
    cluster.add(post);
    for (let b = 0; b < 5; b++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65 + (b % 3) * 0.22, 5), silMat);
      blade.position.set((b - 2) * 0.15, 0.3, (b % 2) * 0.18 - 0.08);
      blade.rotation.z = (b - 2) * 0.16;
      cluster.add(blade);
    }
    titleForeground.add(cluster);
  }
  scene.add(titleForeground);

  // Active 3D entity & particle pools (soft radial sprites for dust/sparkles, smooth ellipsoids for feathers)
  const entitiesGroup = new THREE.Group();
  scene.add(entitiesGroup);
  const entityMeshes = new Map();

  const particlesGroup = new THREE.Group();
  scene.add(particlesGroup);
  const dustTex = createRadialGlowTexture(
    'rgba(232,196,154,1)',
    'rgba(216,174,126,0.48)',
    'rgba(198,154,108,0)',
  );
  const sparkleTex = createRadialGlowTexture(
    'rgba(255,250,210,1)',
    'rgba(255,212,72,0.55)',
    'rgba(255,180,32,0)',
  );
  const dustPool = [];
  const sparklePool = [];
  const featherPool = [];
  const featherGeo = new THREE.SphereGeometry(0.5, 6, 4);

  // Theme interpolation state
  const themeExtras = [
    {
      ambientColor: 0x4b2b38,
      ambientIntensity: 0.3,
      glowTint: 0xffa855,
      discTint: 0xfff3c8,
      hillFar: 0x32183a,
      hillNear: 0x231029,
    },
    {
      ambientColor: 0x362d4a,
      ambientIntensity: 0.26,
      glowTint: 0xe08a58,
      discTint: 0xffe0b5,
      hillFar: 0x201c38,
      hillNear: 0x1b182e,
    },
    {
      ambientColor: 0x1f2b3d,
      ambientIntensity: 0.22,
      glowTint: 0x8cb4f0,
      discTint: 0xe8f2ff,
      hillFar: 0x111a2b,
      hillNear: 0x0e1820,
    },
  ];

  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();
  const tmpColorC = new THREE.Color();
  let lastSkyScalar = 0;

  function lerpColorProp(targetColor, hexA, hexB, t) {
    tmpColorA.set(hexA);
    tmpColorB.set(hexB);
    targetColor.lerpColors(tmpColorA, tmpColorB, t);
  }

  function lerpHexString(hexA, hexB, t) {
    tmpColorA.set(hexA);
    tmpColorB.set(hexB);
    tmpColorC.lerpColors(tmpColorA, tmpColorB, t);
    return `#${tmpColorC.getHexString()}`;
  }

  function setThemeBlend(levelIndex, t = 0) {
    const idx = Math.max(0, Math.min(2, Math.floor(levelIndex)));
    const blend = idx >= 2 ? 0 : Math.max(0, Math.min(1, t));
    const nextIdx = idx >= 2 ? 2 : idx + 1;

    const a = LEVEL_THEMES[idx];
    const b = LEVEL_THEMES[nextIdx];
    const ea = themeExtras[idx];
    const eb = themeExtras[nextIdx];

    lerpColorProp(sunLight.color, a.sunColor, b.sunColor, blend);
    sunLight.intensity = lerp(a.sunIntensity, b.sunIntensity, blend);

    lerpColorProp(hemiLight.color, a.hemiSky, b.hemiSky, blend);
    lerpColorProp(hemiLight.groundColor, a.hemiGround, b.hemiGround, blend);
    hemiLight.intensity = lerp(a.hemiIntensity, b.hemiIntensity, blend);

    lerpColorProp(ambientLight.color, ea.ambientColor, eb.ambientColor, blend);
    ambientLight.intensity = lerp(ea.ambientIntensity, eb.ambientIntensity, blend);

    lerpColorProp(scene.fog.color, a.fogColor, b.fogColor, blend);
    scene.fog.near = lerp(a.fogNear, b.fogNear, blend);
    scene.fog.far = lerp(a.fogFar, b.fogFar, blend);

    lerpColorProp(sunGlow.material.color, ea.glowTint, eb.glowTint, blend);
    lerpColorProp(sunDisc.material.color, ea.discTint, eb.discTint, blend);
    lerpColorProp(hillMatFar.color, ea.hillFar, eb.hillFar, blend);
    lerpColorProp(hillMatNear.color, ea.hillNear, eb.hillNear, blend);

    // Track & side ground textures crossfade
    if (roadMat.map !== roadTextures[idx]) {
      roadMat.map = roadTextures[idx];
      roadMat.needsUpdate = true;
    }
    if (fieldMat.map !== fieldTextures[idx]) {
      fieldMat.map = fieldTextures[idx];
      fieldMat.needsUpdate = true;
    }
    if (idx < 2 && blend > 0.002) {
      if (roadOverlayMat.map !== roadTextures[nextIdx]) {
        roadOverlayMat.map = roadTextures[nextIdx];
        roadOverlayMat.needsUpdate = true;
      }
      if (fieldOverlayMat.map !== fieldTextures[nextIdx]) {
        fieldOverlayMat.map = fieldTextures[nextIdx];
        fieldOverlayMat.needsUpdate = true;
      }
      roadOverlayMat.opacity = blend;
      fieldOverlayMat.opacity = blend;
      roadOverlayMesh.visible = true;
      fieldOverlayPlane.visible = true;
    } else {
      roadOverlayMesh.visible = false;
      fieldOverlayPlane.visible = false;
    }

    const scalar = idx + blend;
    if (Math.abs(scalar - lastSkyScalar) > 0.02) {
      lastSkyScalar = scalar;
      drawSkyGradient(
        skyCtx,
        skyTex,
        lerpHexString(a.skyTop, b.skyTop, blend),
        lerpHexString(a.skyMid, b.skyMid, blend),
        lerpHexString(a.skyHorizon, b.skyHorizon, blend),
      );
    }
  }

  function updateTheme(distance) {
    const d = Math.max(0, distance);
    const b1 = LEVELS[1].startDist;
    const b2 = LEVELS[2].startDist;
    const transitionSpan = 60;

    if (d < b1) {
      setThemeBlend(0, 0);
    } else if (d < b1 + transitionSpan) {
      setThemeBlend(0, (d - b1) / transitionSpan);
    } else if (d < b2) {
      setThemeBlend(1, 0);
    } else if (d < b2 + transitionSpan) {
      setThemeBlend(1, (d - b2) / transitionSpan);
    } else {
      setThemeBlend(2, 0);
    }
  }

  let prevDist = 0;
  let titleScrollDist = 0;
  let lastPhase = 'title';
  let endLerpTimer = 0;
  const endStartCamPos = new THREE.Vector3(0, 1.58, 2.95);
  const endStartLookAt = new THREE.Vector3(0, 0.92, -6.5);
  const currentLookAt = new THREE.Vector3(0, 0.92, -6.5);

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function syncEntities(world) {
    const activeIds = new Set();
    for (const e of world.entities) {
      activeIds.add(e.id);
      let mesh = entityMeshes.get(e.id);
      if (!mesh) {
        mesh = createEntityMesh(e.type);
        entityMeshes.set(e.id, mesh);
        entitiesGroup.add(mesh);
      }
      const x = LANE_POSITIONS[e.lane + 1] ?? e.lane * 1.7;
      if (e.type === 'corn') {
        mesh.position.set(x, e.worldY + Math.sin(e.bobPhase) * 0.1, e.z);
        mesh.rotation.y = e.bobPhase * 0.7;
      } else if (e.type === 'knife') {
        mesh.position.set(x, 0, e.z);
        const k = mesh.userData.knife;
        if (e.knifeState === 'warning') {
          const warnFrac = Math.min(1, e.stateTimer / (e.warnDuration || 0.85));
          k.decalGroup.visible = true;
          k.ringMat.opacity = 0.65 + 0.3 * Math.sin(e.stateTimer * 18);
          k.disc.visible = true;
          k.disc.scale.setScalar(Math.max(0.12, 1 - warnFrac * 0.85));
          k.discMat.opacity = 0.35 + 0.3 * warnFrac;
          k.knifePivot.position.y = 5.8 + Math.sin(e.stateTimer * 10) * 0.12;
          k.knifePivot.rotation.set(0, 0, 0);
          k.glint.visible = true;
          const gs = 0.75 + 0.55 * Math.abs(Math.sin(e.stateTimer * 14));
          k.glint.scale.set(gs, gs, 1);
        } else if (e.knifeState === 'falling') {
          const fallFrac = Math.max(0, Math.min(1, e.knifeY / 9.0));
          k.decalGroup.visible = true;
          k.disc.visible = false;
          k.ringMat.opacity = 0.95;
          k.knifePivot.position.y = fallFrac * 5.8;
          k.knifePivot.rotation.set(0, 0, 0);
          k.glint.visible = true;
          k.glint.scale.set(1.1, 1.1, 1);
        } else {
          const stuckFrac = Math.min(1, e.stateTimer / (e.stuckDuration || 0.6));
          k.decalGroup.visible = stuckFrac < 0.75;
          k.disc.visible = false;
          k.ringMat.opacity = 0.7 * (1 - stuckFrac / 0.75);
          k.knifePivot.position.y = -0.22;
          k.knifePivot.rotation.set(0.16, 0, 0.24);
          k.glint.visible = false;
        }
      } else {
        mesh.position.set(x, 0, e.z);
      }
    }

    for (const [id, mesh] of entityMeshes.entries()) {
      if (!activeIds.has(id)) {
        entitiesGroup.remove(mesh);
        entityMeshes.delete(id);
      }
    }
  }

  function syncParticles(world) {
    let dustIdx = 0;
    let sparkleIdx = 0;
    let featherIdx = 0;

    for (const pt of world.particles) {
      const frac = Math.max(0, 1 - pt.life / pt.maxLife);
      if (pt.kind === 'feather') {
        if (featherIdx >= featherPool.length) {
          const m = new THREE.Mesh(featherGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
          particlesGroup.add(m);
          featherPool.push(m);
        }
        const mesh = featherPool[featherIdx++];
        mesh.visible = true;
        mesh.position.set(pt.x, pt.y, pt.z);
        mesh.material.color.setHex(pt.color);
        mesh.scale.set(pt.size * 1.4, pt.size * 0.28, pt.size * 0.7);
        mesh.rotation.set(pt.rot * 0.5, pt.rot, pt.rot * 0.3);
      } else if (pt.kind === 'sparkle') {
        if (sparkleIdx >= sparklePool.length) {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: sparkleTex,
              color: 0xffffff,
              transparent: true,
              opacity: 0.9,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          particlesGroup.add(sp);
          sparklePool.push(sp);
        }
        const sp = sparklePool[sparkleIdx++];
        sp.visible = true;
        sp.position.set(pt.x, pt.y, pt.z);
        sp.material.color.setHex(pt.color);
        sp.material.opacity = 0.95 * frac;
        const s = Math.max(0.08, pt.size * 1.5 * frac);
        sp.scale.set(s, s, 1);
      } else {
        // Dust: soft round radial-gradient sprite, size ~0.12-0.20, dusty tan with alpha <= 0.5
        if (dustIdx >= dustPool.length) {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: dustTex,
              color: 0xd4a373,
              transparent: true,
              opacity: 0.45,
              depthWrite: false,
            }),
          );
          particlesGroup.add(sp);
          dustPool.push(sp);
        }
        const sp = dustPool[dustIdx++];
        sp.visible = true;
        sp.position.set(pt.x, pt.y, pt.z);
        sp.material.color.setHex(0xd4a373);
        sp.material.opacity = Math.min(0.5, 0.48 * frac);
        const s = Math.min(0.2, Math.max(0.12, pt.size * 0.85)) * (0.65 + 0.35 * (1 - frac));
        sp.scale.set(s, s, 1);
      }
    }

    for (let i = dustIdx; i < dustPool.length; i++) dustPool[i].visible = false;
    for (let i = sparkleIdx; i < sparklePool.length; i++) sparklePool[i].visible = false;
    for (let i = featherIdx; i < featherPool.length; i++) featherPool[i].visible = false;
  }

  function syncScenery(currentDist, dt) {
    const minD = currentDist - Z_DESPAWN;
    const maxD = currentDist - Z_SPAWN + 4;

    for (const [idx, entry] of activeProps.entries()) {
      const item = scenerySchedule[idx];
      if (item.d < minD || item.d > maxD) {
        releasePropMesh(entry.key, entry.mesh);
        activeProps.delete(idx);
      }
    }

    for (let i = 0; i < scenerySchedule.length; i++) {
      const item = scenerySchedule[i];
      if (item.d < minD) continue;
      if (item.d > maxD) break;

      let entry = activeProps.get(i);
      if (!entry) {
        entry = acquirePropMesh(item);
        activeProps.set(i, entry);
      }
      const propZ = currentDist - item.d;
      entry.mesh.position.set(item.x, 0, propZ);
      if (entry.mesh.userData.windmillHub) {
        entry.mesh.userData.windmillHub.rotation.z += dt * 1.1;
      }
      if (entry.mesh.userData.lampGlow) {
        const fade = propZ <= -6 ? 1 : propZ >= -1 ? 0 : (-1 - propZ) / 5;
        entry.mesh.userData.lampGlow.material.opacity = fade;
        entry.mesh.userData.lampGlow.visible = fade > 0.01;
      }
    }
  }

  function render(world, dt) {
    let deltaDist = world.distance - prevDist;
    if (deltaDist < 0) deltaDist = 0; // Reset on restart
    prevDist = world.distance;

    if (world.phase === 'title') {
      deltaDist = dt * 6.5;
      titleScrollDist = (titleScrollDist + deltaDist) % 180;
    }

    for (const tex of roadTextures) {
      tex.offset.y = (tex.offset.y - deltaDist * 0.13) % 1;
    }
    for (const tex of fieldTextures) {
      tex.offset.y = (tex.offset.y - deltaDist * 0.14) % 1;
    }

    for (const c of clouds) {
      c.sprite.position.x += c.speed * dt;
      if (c.sprite.position.x > 70) c.sprite.position.x = -70;
    }

    const activeSceneryDist = world.phase === 'title' ? titleScrollDist : world.distance;
    syncScenery(activeSceneryDist, dt);

    // Finish vine arch appears when distance > 830 and arrives at z = 0 at 1000 m
    if (world.phase === 'playing' && world.distance > 830) {
      finishArch.visible = true;
      finishArch.position.set(0, 0, world.distance - GOAL_DISTANCE);
    } else {
      finishArch.visible = false;
    }

    // Fireflies during the last 120 m (and in won clearing)
    const showFireflies =
      world.phase === 'won' || (world.phase === 'playing' && world.distance >= GOAL_DISTANCE - 120);
    fireflies.visible = showFireflies;
    if (showFireflies) {
      const fade =
        world.phase === 'won'
          ? 0.9
          : Math.max(0, Math.min(0.9, ((world.distance - (GOAL_DISTANCE - 120)) / 35) * 0.9));
      fireflyMat.opacity = fade;
      const posAttr = fireflyGeo.getAttribute('position');
      for (let i = 0; i < fireflyCount; i++) {
        const s = fireflySeeds[i];
        const tSec = world.elapsed + s.phase;
        posAttr.setXYZ(
          i,
          s.bx + Math.sin(tSec * s.sx) * 0.9,
          s.by + Math.sin(tSec * s.sy + 1.2) * 0.45,
          s.bz + Math.cos(tSec * 0.7) * 1.1,
        );
      }
      posAttr.needsUpdate = true;
    }

    // Turkey & Farmer Hank positioning + title/end scene staging
    const t = world.turkey;
    const f = world.farmer;

    if (world.phase !== lastPhase) {
      if (world.phase === 'won' || world.phase === 'lost') {
        endLerpTimer = 0;
        endStartCamPos.copy(camera.position);
        endStartLookAt.copy(currentLookAt);
      }
      lastPhase = world.phase;
    }

    wonSet.visible = world.phase === 'won';
    lostSet.visible = world.phase === 'lost';
    titleForeground.visible = world.phase === 'title';
    entitiesGroup.visible = world.phase === 'playing' || world.phase === 'title';

    if (world.phase === 'title') {
      if (Math.abs(camera.fov - 60) > 0.1) {
        camera.fov = 60;
        camera.updateProjectionMatrix();
      }
      turkeyObj.group.position.set(-0.55, 0, -0.3);
      turkeyObj.group.rotation.set(0, 0.12, 0);
      turkeyObj.setPose(
        {
          mode: 'idle',
          grounded: true,
          elapsed: world.elapsed,
          runPhase: t.runPhase,
          wingPhase: t.wingPhase,
        },
        dt,
      );

      // Farmer peeks in from frame right edge
      farmerObj.setPoseMode('peek');
      farmerObj.group.visible = true;
      farmerObj.group.position.set(1.55, 0, -2.65);
      farmerObj.group.rotation.set(0, 0, 0);
      farmerObj.setShadowActive(true);
      farmerObj.setPose({ elapsed: world.elapsed });

      const swayX = Math.sin(world.elapsed * 0.22) * 0.25;
      const swayY = Math.sin(world.elapsed * 0.31) * 0.08;
      camera.position.set(0.1 + swayX, 0.9 + swayY, 1.12);
      currentLookAt.set(-0.28, 0.56, -0.3);
      camera.lookAt(currentLookAt);
    } else if (world.phase === 'won') {
      if (Math.abs(camera.fov - 60) > 0.1) {
        camera.fov = 60;
        camera.updateProjectionMatrix();
      }
      turkeyObj.group.position.set(0, 0.82, 0);
      turkeyObj.group.rotation.set(0, -Math.PI * 0.85, 0);
      turkeyObj.setPose(
        {
          mode: 'celebrate',
          grounded: true,
          runPhase: t.runPhase * 0.6,
          wingPhase: t.wingPhase,
          elapsed: world.elapsed,
        },
        dt,
      );

      farmerObj.setPoseMode('run');
      farmerObj.group.visible = true;
      farmerObj.group.position.set(-3.4, 0, -4.5);
      farmerObj.group.rotation.y = 0.45;
      farmerObj.setShadowActive(true);
      farmerObj.setPose({ runPhase: f.runPhase * 0.4, gap: 15, elapsed: world.elapsed, idle: true, raiseNet: true });

      endLerpTimer = dt <= 0 ? 1.2 : Math.min(1.2, endLerpTimer + dt);
      const u = endLerpTimer / 1.2;
      const smoothU = u * u * (3 - 2 * u);
      const targetPos = new THREE.Vector3(3.4, 2.4, 6.8);
      const targetLook = new THREE.Vector3(0, 1.0, -2);
      camera.position.lerpVectors(endStartCamPos, targetPos, smoothU);
      currentLookAt.lerpVectors(endStartLookAt, targetLook, smoothU);
      camera.lookAt(currentLookAt);
    } else if (world.phase === 'lost') {
      if (Math.abs(camera.fov - 60) > 0.1) {
        camera.fov = 60;
        camera.updateProjectionMatrix();
      }
      // Update rising pot steam
      const steamPosAttr = steamGeo.getAttribute('position');
      for (let i = 0; i < steamCount; i++) {
        const s = steamSeeds[i];
        const cycle = (world.elapsed * s.speed + s.offset) % 1;
        const drift = Math.sin(world.elapsed * 1.8 + i) * 0.14 * cycle;
        steamPosAttr.setXYZ(
          i,
          Math.cos(s.ang) * s.rad * (1 + cycle * 0.6) + drift,
          1.22 + cycle * 1.55,
          Math.sin(s.ang) * s.rad * (1 + cycle * 0.6),
        );
      }
      steamPosAttr.needsUpdate = true;

      turkeyObj.group.position.set(0, 0.52, 0);
      turkeyObj.group.rotation.set(0, -Math.PI * 0.85, 0);
      turkeyObj.setPose(
        {
          mode: 'caught',
          grounded: true,
          runPhase: t.runPhase * 0.4,
          wingPhase: t.wingPhase,
          elapsed: world.elapsed,
        },
        dt,
      );

      farmerObj.setPoseMode('run');
      farmerObj.group.visible = true;
      farmerObj.group.position.set(-1.65, 0, -0.35);
      farmerObj.group.rotation.y = 0.48;
      farmerObj.setShadowActive(true);
      farmerObj.setPose({ runPhase: f.runPhase * 0.3, gap: 15, elapsed: world.elapsed, idle: true, raiseCleaver: true });

      endLerpTimer = dt <= 0 ? 1.2 : Math.min(1.2, endLerpTimer + dt);
      const u = endLerpTimer / 1.2;
      const smoothU = u * u * (3 - 2 * u);
      const targetPos = new THREE.Vector3(3.0, 2.0, 5.6);
      const targetLook = new THREE.Vector3(0, 0.7, 0);
      camera.position.lerpVectors(endStartCamPos, targetPos, smoothU);
      currentLookAt.lerpVectors(endStartLookAt, targetLook, smoothU);
      camera.lookAt(currentLookAt);
    } else {
      const turkeyX = t.visualLane * 1.7;
      turkeyObj.group.position.set(turkeyX, t.y, 0);
      turkeyObj.setPose(
        {
          mode: 'run',
          grounded: t.grounded,
          vy: t.vy,
          y: t.y,
          laneVel: t.laneVel,
          tilt: t.tilt,
          runPhase: t.runPhase,
          wingPhase: t.wingPhase,
          danger: world.farmerGap < 6.5,
          ducking: t.duckTimer > 0 && t.y < 0.22,
          elapsed: world.elapsed,
          landTimer: t.landTimer,
          hitFlash: t.hitFlash,
          invulnTimer: t.invulnTimer,
        },
        dt,
      );

      // Farmer Hank looms behind turkey at z = 1.4 + gap * 0.34
      const farmerZ = 1.4 + f.visualGap * 0.34;
      const farmerVisible = farmerZ < 14.0;
      const farmerX = turkeyX * 0.8 + 0.55 + (f.visualGap < 5 ? 0.25 : 0);
      farmerObj.setPoseMode(farmerVisible ? 'run' : 'hidden');
      farmerObj.group.position.set(farmerX, 0, farmerZ);
      farmerObj.group.rotation.y = 0;
      farmerObj.group.visible = farmerVisible;
      farmerObj.setShadowActive(farmerZ < 9.0);
      farmerObj.setPose({
        runPhase: f.runPhase,
        gap: f.visualGap,
        elapsed: world.elapsed,
        idle: false,
      });

      // Third-person chase camera behind & above turkey
      const targetCamX = turkeyX * 0.7;
      const targetCamY = 1.58 + t.y * 0.3;
      const dangerDolly = Math.max(0, Math.min(1, (6.5 - f.visualGap) / 6.5)) * 1.45;
      const targetCamZ = 2.95 + dangerDolly;
      const camLerp = dt <= 0 ? 1 : Math.min(1, dt * 10);
      camera.position.x += (targetCamX - camera.position.x) * camLerp;
      camera.position.y += (targetCamY - camera.position.y) * camLerp;
      camera.position.z += (targetCamZ - camera.position.z) * camLerp;

      if (world.shakeTimer > 0) {
        const mag = world.shakeAmp * (world.shakeTimer / 0.36);
        camera.position.x += Math.sin(world.ticks * 2.7) * mag;
        camera.position.y += Math.cos(world.ticks * 3.3) * mag * 0.6;
      }

      const speedNorm = Math.max(0, Math.min(1, (world.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)));
      const targetFov = 56 + speedNorm * 5;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      currentLookAt.set(turkeyX * 0.7, 0.92, -6.5);
      camera.lookAt(currentLookAt);
      camera.rotateZ(-t.tilt * 0.25);
    }

    heroFillLight.position.set(camera.position.x, camera.position.y + 3, camera.position.z + 2);
    heroFillLight.target.position.copy(turkeyObj.group.position);
    heroFillLight.target.updateMatrixWorld();

    syncEntities(world);
    syncParticles(world);
    renderer.render(scene, camera);
  }

  resize();

  return {
    resize,
    render,
    setThemeBlend,
    updateTheme,
    ready: Promise.all([turkeyObj.ready, farmerObj.ready]),
    getGoalDistance: () => GOAL_DISTANCE,
  };
}
